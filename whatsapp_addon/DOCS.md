# Home Assistant Add-on: Whatsapp add-on

Originally created by [Giuseppe Castaldo](https://github.com/giuseppecastaldo/ha-addons). This fork ([woojtekk/ha-addons](https://github.com/woojtekk/ha-addons)) runs on Baileys 7.

## Setup

1. Start the add-on. A notification with a QR code appears in Home Assistant for every client that is not paired yet.
2. In the WhatsApp app open **Linked devices → Link a device** and scan the code.
3. Wait until the add-on log shows `<client> client is ready.` Give the phone a few minutes online after pairing before sending the first message.
4. Make sure `configuration.yaml` contains:

   ```yaml
   whatsapp:
   ```

   and restart Home Assistant once. The add-on copies its integration to `custom_components/whatsapp` on every start.

## Configuration

```yaml
clients:
  - default
disappearing_messages: "off"
baileys_log_level: silent
```

| Option              | Description                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `clients`           | One entry per WhatsApp account (session). The name is the `clientId` you use in actions. Each client is paired with its own QR code.           |
| `disappearing_messages` | Optional. Default timer for every sent message: `off` (default), `24h`, `7d` or `90d`. See [Disappearing messages](#disappearing-messages). |
| `baileys_log_level` | Optional. Log level of the WhatsApp library: `silent` (default), `fatal`, `error`, `warn`, `info`, `debug`. Raise it only to troubleshoot. |

Sessions are stored in the add-on's own data folder, so they survive restarts and updates. Uninstalling the add-on deletes them.

## Recipient IDs

The `to` field accepts:

| Form                        | Example                        | Meaning                                         |
| --------------------------- | ------------------------------ | ----------------------------------------------- |
| Phone number                | `48123456789` or `+48123456789` | Country code + number; `@s.whatsapp.net` is added |
| `...@s.whatsapp.net`        | `48123456789@s.whatsapp.net`   | A user, by phone number                         |
| `...@g.us`                  | `1203630xxxxxxxx@g.us`         | A group                                         |
| `...@lid`                   | `115054137630783@lid`          | A user, by LID (WhatsApp's newer anonymous ID)  |
| `...@newsletter`            | `1203630xxxxxxxx@newsletter`   | A channel                                       |

WhatsApp now reports some senders by LID instead of phone number. When an automation replies to an incoming message, use `{{ trigger.event.data.key.remoteJid }}` as `to`: it works for both forms. If you need the phone number of such a sender, it is in `trigger.event.data.key.remoteJidAlt` when WhatsApp provides it.

For a phone number the add-on first checks that it is on WhatsApp; LIDs, groups and channels are sent as given.

## Actions

### Send a text message

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    text: Hi, it's a simple text message
```

### Send an image

`url` can be an `http(s)` address or a file path inside Home Assistant's config folder, for example a camera snapshot:

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    image:
      url: /config/www/snapshots/door.jpg
    caption: Someone is at the door
```

### Send an audio message

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    audio:
      url: "https://github.com/woojtekk/ha-addons/blob/main/whatsapp_addon/examples/hello_world.mp3?raw=true"
    ptt: true # send as a voice note
```

### Send a location

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    location:
      degreesLatitude: 52.2297
      degreesLongitude: 21.0122
```

### Disappearing messages

With the `disappearing_messages` option set, every message the add-on sends disappears after that time. An action can choose its own timer, or send a normal message with `0`:

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    text: This one stays
  options:
    ephemeralExpiration: 0 # 86400 = 24 h, 604800 = 7 days, 7776000 = 90 days
```

To switch disappearing messages on or off for a whole chat (both sides see the change):

```yaml
action: whatsapp.send_message
data:
  clientId: default
  to: 48123456789@s.whatsapp.net
  body:
    disappearingMessagesInChat: 604800 # or false to turn it off
```

Disappearing messages are removed from the chat history on every device, so they cannot be looked up later.

### React to a message

```yaml
action: whatsapp.send_message
data:
  clientId: "{{ trigger.event.data.clientId }}"
  to: "{{ trigger.event.data.key.remoteJid }}"
  body:
    react:
      text: "👍🏻" # an empty string removes the reaction
      key: "{{ trigger.event.data.key }}"
```

### Set your status

```yaml
action: whatsapp.set_status
data:
  clientId: default
  status: Available
```

### Subscribe to presence updates

```yaml
action: whatsapp.presence_subscribe
data:
  clientId: default
  userId: 48123456789@s.whatsapp.net
```

---

## Events

| Event type                 | Description                                                                 |
| -------------------------- | --------------------------------------------------------------------------- |
| `new_whatsapp_message`     | A message was received. Data: `clientId`, `type`, `key`, `message`, `pushName`, ... |
| `whatsapp_presence_update` | Presence of a subscribed contact changed. Data: `clientId`, `id`, `presences` |

Useful fields of `new_whatsapp_message`:

- `trigger.event.data.clientId`: the client that received the message.
- `trigger.event.data.key.remoteJid`: the chat to reply to.
- `trigger.event.data.message.conversation`: the text of a plain text message.
- `trigger.event.data.pushName`: the sender's display name.

---

## Sample automations

### Ping pong

```yaml
alias: Ping pong
triggers:
  - trigger: event
    event_type: new_whatsapp_message
conditions:
  - condition: template
    value_template: "{{ trigger.event.data.message.conversation == '!ping' }}"
actions:
  - action: whatsapp.send_message
    data:
      clientId: "{{ trigger.event.data.clientId }}"
      to: "{{ trigger.event.data.key.remoteJid }}"
      body:
        text: pong
mode: single
```

### Arrive at home

```yaml
alias: Arrive at home
triggers:
  - trigger: zone
    entity_id: person.john
    zone: zone.home
    event: enter
actions:
  - action: whatsapp.send_message
    data:
      clientId: default
      to: 48123456789@s.whatsapp.net
      body:
        text: Hi, I'm at home
mode: single
```

### Driving mode (quoted auto-reply)

```yaml
alias: Driving mode
triggers:
  - trigger: event
    event_type: new_whatsapp_message
actions:
  - action: whatsapp.send_message
    data:
      clientId: "{{ trigger.event.data.clientId }}"
      to: "{{ trigger.event.data.key.remoteJid }}"
      body:
        text: Sorry, I'm driving, I will contact you soon
      options:
        quoted: "{{ trigger.event.data }}"
mode: single
```

### Contact came online (subscribe first)

```yaml
alias: Contact online
triggers:
  - trigger: event
    event_type: whatsapp_presence_update
conditions:
  - condition: template
    value_template: >-
      {{ trigger.event.data.presences['48123456789@s.whatsapp.net'].lastKnownPresence
         == 'available' }}
actions:
  - action: persistent_notification.create
    data:
      message: Contact is online!
mode: single
```

---

## Troubleshooting

| Log message                                         | What to do                                                                                                                                     |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `require authentication over QRCode`                | The client is not paired. Scan the QR code from the Home Assistant notification.                                                               |
| `Send message failed. Whatsapp disconnected error.` | The client is not connected right now. Check the log for a `disconnected` line above it; the add-on reconnects on its own.                     |
| `Client ID "..." not found`                         | The `clientId` in the action does not match any name in the `clients` option.                                                                  |
| `Number ... is not on Whatsapp`                     | WhatsApp does not know that phone number. Check the country code.                                                                              |
| `Send failed. Whatsapp error ...: <reason>`         | WhatsApp refused the message; the reason after the colon is the real cause. Set `baileys_log_level: warn` and restart for more detail.         |
| `<client> was logged out`                           | The linked device was removed on the phone. The add-on deletes that session and shows a new QR code.                                           |

If a client keeps failing after pairing: remove it under **Linked devices** on the phone, stop the add-on, start it again and scan the new QR code. To reset every session at once, uninstall and reinstall the add-on.
