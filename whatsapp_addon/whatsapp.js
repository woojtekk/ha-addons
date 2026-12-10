import EventEmitter2 from "eventemitter2";
import pino from "pino";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestWaWebVersion,
  useMultiFileAuthState,
} from "baileys";

export const MessageType = {
  text: "conversation",
  location: "locationMessage",
  liveLocation: "liveLocationMessage",
  image: "imageMessage",
  video: "videoMessage",
  document: "documentMessage",
  contact: "contactMessage",
};

// JID suffixes that are passed through untouched. Everything else is treated
// as a phone number and gets "@s.whatsapp.net" appended.
const JID_SUFFIXES = ["@s.whatsapp.net", "@g.us", "@broadcast", "@lid", "@newsletter"];

const hasJidSuffix = (id) => JID_SUFFIXES.some((suffix) => id.endsWith(suffix));

// Turn any error thrown by Baileys into a readable "code: message" pair.
// Baileys wraps most failures in a Boom error whose status code is 500 even
// when the session is fine, so the original message is what actually matters.
const describeError = (err) => {
  const code = err?.output?.statusCode ?? err?.output?.payload?.statusCode;
  const message = err?.message || String(err);
  return { code: Number.isInteger(code) ? code : undefined, message };
};

export class WhatsappClient extends EventEmitter2 {
  #conn;
  #path;
  #logger;
  #refreshInterval;
  #sendPresenceUpdateInterval;
  #reconnectTimer;
  #timeout;
  #attempts;
  #offline;
  #refreshMs;
  #ephemeralExpiration;

  #status = {
    attempt: 0,
    connected: false,
    connecting: false,
    disconnected: false,
    reconnecting: false,
  };

  #toMilliseconds = (hrs, min, sec) => (hrs * 60 * 60 + min * 60 + sec) * 1000;

  constructor({
    path,
    timeout = 5e3,
    attempts = Infinity,
    offline = true,
    refreshMs,
    logLevel = "silent",
    ephemeralExpiration = 0,
  }) {
    super();
    this.#path = path;
    this.#timeout = timeout;
    this.#attempts = attempts;
    this.#offline = offline;
    this.#refreshMs = refreshMs || this.#toMilliseconds(6, 0, 0);
    this.#logger = pino({ level: logLevel });
    this.#ephemeralExpiration = ephemeralExpiration;
    this.connect();
  }

  get connected() {
    return this.#status.connected;
  }

  connect = async () => {
    if (this.#status.connected || this.#status.connecting) return;
    this.#status.connecting = true;

    try {
      const { version, isLatest, error } = await fetchLatestWaWebVersion();
      if (!isLatest) {
        this.emit(
          "warning",
          `Could not fetch the latest WhatsApp Web version (${
            error?.message || "unknown error"
          }), using the bundled one.`
        );
      }

      const { state, saveCreds } = await useMultiFileAuthState(this.#path);

      this.#conn = makeWASocket({
        version,
        auth: state,
        logger: this.#logger,
        browser: Browsers.ubuntu("Home Assistant"),
        markOnlineOnConnect: !this.#offline,
        // Do not ask the phone for the full chat history. The small initial
        // sync stays on (Baileys' default filter): it carries the LID
        // mappings, and turning it off leads to session errors.
        syncFullHistory: false,
        // Sent messages are kept in Baileys' recent message cache, which
        // answers retry receipts. Nothing older is stored here.
        getMessage: async () => undefined,
      });

      this.#conn.ev.on("creds.update", async () => {
        await saveCreds();

        const me = this.#conn?.authState?.creds?.me;
        if (me?.id) {
          this.emit("pair", { phone: me.id.split(":")[0], name: me.name });
        }
      });

      this.#conn.ev.on("connection.update", this.#onConnectionUpdate);

      this.#conn.ev.on("messages.upsert", ({ messages, type }) => {
        if (type !== "notify") return;

        for (const msg of messages) {
          if (!msg.message || msg.key.fromMe) continue;

          delete msg.message.messageContextInfo;
          const messageType = Object.keys(msg.message)[0];
          this.emit("msg", { type: messageType, ...msg });
        }
      });

      this.#conn.ev.on("presence.update", (presence) => {
        this.emit("presence_update", presence);
      });
    } catch (err) {
      this.#status.connecting = false;
      this.emit("warning", `Connection setup failed: ${describeError(err).message}`);
      this.#reconnect();
    }
  };

  disconnect = (reconnect) => {
    if (this.#status.disconnected) return;

    this.#status.connected = false;
    this.#status.disconnected = !reconnect;
    this.#status.reconnecting = !!reconnect;

    return this.#conn?.end(undefined);
  };

  restart = () => {
    this.emit("restart");
    return this.disconnect(true);
  };

  #toId = (phone) => {
    const id = String(phone ?? "").trim().replace(/^\+/, "");
    if (!id) throw new WhatsappError(400, "Invalid recipient");

    return hasJidSuffix(id) ? id : `${id}@s.whatsapp.net`;
  };

  #reconnect = () => {
    if (this.#status.disconnected) {
      this.#status.reconnecting = false;
      return;
    }

    if (this.#status.attempt++ >= this.#attempts) {
      this.#status.reconnecting = false;
      this.#status.disconnected = true;
      return;
    }

    // Back off a little on repeated failures, up to one minute.
    const delay = Math.min(this.#timeout * this.#status.attempt, 60e3);
    clearTimeout(this.#reconnectTimer);
    this.#reconnectTimer = setTimeout(this.connect, delay);
  };

  #onConnectionUpdate = (event) => {
    if (event.qr) this.emit("qr", event.qr);
    if (event.connection === "open") this.#onConnected();
    else if (event.connection === "close") this.#onDisconnected(event);
  };

  #onConnected = () => {
    this.#status.attempt = 0;
    this.#status.connected = true;
    this.#status.connecting = false;
    this.#status.disconnected = false;
    this.#status.reconnecting = false;

    clearInterval(this.#refreshInterval);
    this.#refreshInterval = setInterval(() => this.restart(), this.#refreshMs);
    if (this.#offline) this.setSendPresenceUpdateInterval("unavailable");

    this.emit("ready");
  };

  #onDisconnected = ({ lastDisconnect }) => {
    this.#status.connected = false;
    this.#status.connecting = false;

    clearInterval(this.#refreshInterval);
    this.setSendPresenceUpdateInterval();

    const { code, message } = describeError(lastDisconnect?.error);

    if (code === DisconnectReason.loggedOut) {
      this.#status.reconnecting = false;
      this.#status.disconnected = true;

      this.emit("logout");
      return;
    }

    // 515 is expected right after pairing: WhatsApp asks for a fresh socket.
    if (code !== DisconnectReason.restartRequired && !this.#status.reconnecting) {
      this.emit("disconnected", { code, message });
    }

    this.#reconnect();
  };

  setSendPresenceUpdateInterval = (status, id) => {
    clearInterval(this.#sendPresenceUpdateInterval);
    if (!status) return;

    const update = () =>
      this.sendPresenceUpdate(status, id).catch(() =>
        clearInterval(this.#sendPresenceUpdateInterval)
      );

    update();
    this.#sendPresenceUpdateInterval = setInterval(update, 10000);
  };

  #ensureConnected = () => {
    if (this.#status.disconnected || !this.#status.connected) {
      throw new WhatsappDisconnectedError();
    }
  };

  // For a phone number, ask WhatsApp whether it exists. LIDs, groups,
  // broadcasts and channels are sent as given (onWhatsApp cannot check them).
  #resolveRecipient = async (phone) => {
    const id = this.#toId(phone);
    if (!id.endsWith("@s.whatsapp.net")) return id;

    let results;
    try {
      results = await this.#conn.onWhatsApp(id);
    } catch (err) {
      // A failed lookup should not block a message to a known number.
      this.emit("warning", `Number lookup failed for ${id}: ${describeError(err).message}`);
      return id;
    }

    const [result] = results ?? [];
    if (results && !result?.exists) throw new WhatsappNumberNotFoundError(phone);

    return result?.jid || id;
  };

  // Apply the add-on's default disappearing timer, unless the action sets its
  // own ephemeralExpiration (0 sends a normal message) or the message is a
  // reaction, a delete or a change of the chat's disappearing setting.
  #withDefaultExpiration = (msg, options) => {
    if (!this.#ephemeralExpiration) return options;
    if (options && options.ephemeralExpiration !== undefined) return options;
    if (msg && ["react", "delete", "disappearingMessagesInChat"].some((k) => k in msg)) {
      return options;
    }
    return { ...options, ephemeralExpiration: this.#ephemeralExpiration };
  };

  sendMessage = async (phone, msg, options) => {
    this.#ensureConnected();
    const id = await this.#resolveRecipient(phone);

    try {
      return await this.#conn.sendMessage(id, msg, this.#withDefaultExpiration(msg, options));
    } catch (err) {
      const { code, message } = describeError(err);
      throw new WhatsappError(code, message);
    }
  };

  waitForMessage(from, callback) {
    this.once("msg", (msg) => {
      if (msg.key.remoteJid === this.#toId(from)) callback(msg);
    });
  }

  sendPresenceUpdate = async (type, id) => {
    this.#ensureConnected();

    try {
      await this.#conn.sendPresenceUpdate(type, id ? this.#toId(id) : undefined);
    } catch (err) {
      const { code, message } = describeError(err);
      throw new WhatsappError(code, message);
    }
  };

  presenceSubscribe = async (phone) => {
    this.#ensureConnected();
    const id = await this.#resolveRecipient(phone);

    try {
      await this.#conn.presenceSubscribe(id);
    } catch (err) {
      const { code, message } = describeError(err);
      throw new WhatsappError(code, message);
    }
  };

  updateProfileStatus = async (status) => {
    this.#ensureConnected();

    try {
      await this.#conn.updateProfileStatus(status);
    } catch (err) {
      const { code, message } = describeError(err);
      throw new WhatsappError(code, message);
    }
  };
}

export class WhatsappNumberNotFoundError extends Error {
  constructor(phone = "") {
    super(`Send message failed. Number ${phone} is not on Whatsapp.`);
    this.name = "WhatsappNumberNotFoundError";
    this.code = 404;
  }
}

export class WhatsappDisconnectedError extends Error {
  constructor() {
    super("Send message failed. Whatsapp disconnected error.");
    this.name = "WhatsappDisconnectedError";
    this.code = 401;
  }
}

export class WhatsappError extends Error {
  // No DisconnectReason lookup here on purpose: when sending, a 500 only
  // means "something went wrong", not "bad session".
  constructor(code, detail = "") {
    super(`Send failed. Whatsapp error${code ? ` ${code}` : ""}: ${detail || "unknown error"}`);
    this.name = "WhatsappError";
    this.code = code;
  }
}
