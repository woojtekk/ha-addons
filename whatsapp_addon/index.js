import express from "express";
import cors from "cors";
import axios from "axios";
import fs from "node:fs";
import log4js from "log4js";
import qrimage from "qr-image";
import { WhatsappClient } from "./whatsapp.js";

const logger = log4js.getLogger();
logger.level = "info";

const DATA_DIR = process.env.DATA_DIR || "/data";
const OPTIONS_FILE = `${DATA_DIR}/options.json`;
const port = 3000;

const supervisor = axios.create({
  baseURL: "http://supervisor/core/api",
  headers: { Authorization: `Bearer ${process.env.SUPERVISOR_TOKEN}` },
  timeout: 15000,
});

// Calls to Home Assistant must never crash the add-on.
const callHomeAssistant = (path, data) =>
  supervisor.post(path, data).catch((err) => {
    logger.warn(`Home Assistant call ${path} failed: ${err.message}`);
  });

const readOptions = () => {
  try {
    return JSON.parse(fs.readFileSync(OPTIONS_FILE, "utf8"));
  } catch (err) {
    logger.error(`Cannot read ${OPTIONS_FILE}: ${err.message}`);
    return { clients: ["default"] };
  }
};

const options = readOptions();
const logLevel = options.baileys_log_level || "silent";

// Default disappearing timer for sent messages, in seconds (WhatsApp accepts
// only these three values).
const DISAPPEARING = { off: 0, "24h": 86400, "7d": 604800, "90d": 7776000 };
const ephemeralExpiration = DISAPPEARING[options.disappearing_messages] ?? 0;
if (ephemeralExpiration) {
  logger.info(`Sent messages disappear after ${options.disappearing_messages}.`);
}

const clients = {};

const onReady = (key) => {
  logger.info(key, "client is ready.");
  callHomeAssistant("/services/persistent_notification/dismiss", {
    notification_id: `whatsapp_addon_qrcode_${key}`,
  });
};

const onQr = (qr, key) => {
  logger.info(key, "require authentication over QRCode, please see your notifications...");

  const imgString = qrimage.imageSync(qr, { type: "png" }).toString("base64");
  callHomeAssistant("/services/persistent_notification/create", {
    title: `Whatsapp QRCode (${key})`,
    message: `Please scan the following QRCode for **${key}** client... ![QRCode](data:image/png;base64,${imgString})`,
    notification_id: `whatsapp_addon_qrcode_${key}`,
  });
};

const onMsg = (msg, key) => {
  callHomeAssistant("/events/new_whatsapp_message", { clientId: key, ...msg });
  logger.debug(`New message event fired from ${key}.`);
};

const onPresenceUpdate = (presence, key) => {
  callHomeAssistant("/events/whatsapp_presence_update", { clientId: key, ...presence });
  logger.debug(`New presence event fired from ${key}.`);
};

const onLogout = (key) => {
  logger.info(`Client ${key} was logged out. Removing its session and restarting...`);
  clients[key]?.removeAllListeners();

  try {
    fs.rmSync(`${DATA_DIR}/${key}`, { recursive: true, force: true });
  } catch (err) {
    logger.error(`Cannot remove session of ${key}: ${err.message}`);
  }

  init(key);
};

const init = (key) => {
  const client = new WhatsappClient({
    path: `${DATA_DIR}/${key}`,
    logLevel,
    ephemeralExpiration,
  });
  clients[key] = client;

  client.on("restart", () => logger.debug(`${key} client restarting...`));
  client.on("qr", (qr) => onQr(qr, key));
  client.on("ready", () => onReady(key));
  client.on("msg", (msg) => onMsg(msg, key));
  client.on("logout", () => onLogout(key));
  client.on("presence_update", (presence) => onPresenceUpdate(presence, key));
  client.on("warning", (message) => logger.warn(`${key}: ${message}`));
  client.on("disconnected", ({ code, message }) =>
    logger.warn(`${key} disconnected (${code ?? "no code"}: ${message}), reconnecting...`)
  );
};

for (const key of options.clients) init(key);

const app = express();
app.use(cors());
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "20mb" }));

// Every endpoint takes a clientId, runs one call on that client and answers
// "OK" or "KO" (the Home Assistant component only reads that word).
const route = (path, action, run) =>
  app.post(path, async (req, res) => {
    const { clientId } = req.body ?? {};

    if (!clientId) {
      logger.error(`Error in ${action}. Please specify client ID.`);
      return res.send("KO");
    }

    const client = clients[clientId];
    if (!client) {
      logger.error(`Error in ${action}. Client ID "${clientId}" not found.`);
      return res.send("KO");
    }

    try {
      await run(client, req.body);
      res.send("OK");
      logger.debug(`${action} done for ${clientId}.`);
    } catch (err) {
      logger.error(`${clientId}: ${err.message}`);
      res.send("KO");
    }
  });

route("/sendMessage", "sending message", (client, body) =>
  client.sendMessage(body.to, body.body, body.options)
);

route("/setStatus", "set status", (client, body) => client.updateProfileStatus(body.status));

route("/presenceSubscribe", "subscribe presence", (client, body) =>
  client.presenceSubscribe(body.userId)
);

route("/sendPresenceUpdate", "presence update", (client, body) =>
  client.sendPresenceUpdate(body.type, body.to)
);

route("/sendInfinityPresenceUpdate", "presence update", async (client, body) =>
  client.setSendPresenceUpdateInterval(body.type, body.to)
);

app.listen(port, () => logger.info("Whatsapp Addon started."));

process.on("unhandledRejection", (err) => {
  logger.error(`Unhandled error: ${err?.stack || err}`);
});
