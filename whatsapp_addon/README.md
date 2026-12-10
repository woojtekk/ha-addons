# Home Assistant Add-on: Whatsapp add-on

_Send and receive WhatsApp messages from Home Assistant_

<img src="https://github.com/woojtekk/ha-addons/blob/main/whatsapp_addon/logo.png?raw=true" width="400"/>

![Supports aarch64 Architecture][aarch64-shield]
![Supports amd64 Architecture][amd64-shield]
![Supports armhf Architecture][armhf-shield]
![Supports armv7 Architecture][armv7-shield]
![Supports i386 Architecture][i386-shield]

[aarch64-shield]: https://img.shields.io/badge/aarch64-yes-green.svg
[amd64-shield]: https://img.shields.io/badge/amd64-yes-green.svg
[armhf-shield]: https://img.shields.io/badge/armhf-yes-green.svg
[armv7-shield]: https://img.shields.io/badge/armv7-yes-green.svg
[i386-shield]: https://img.shields.io/badge/i386-yes-green.svg

A WhatsApp client for Home Assistant that connects as a linked device (like WhatsApp Web), built on [Baileys](https://github.com/WhiskeySockets/Baileys) 7.

Originally created by **[Giuseppe Castaldo](https://github.com/giuseppecastaldo/ha-addons)**; this fork by [woojtekk](https://github.com/woojtekk/ha-addons) updates it to Baileys 7. Support the original author: [Buy Me a Coffee](https://www.buymeacoffee.com/zkfpkdwyhyq).

**NOTE:** WhatsApp does not allow bots or unofficial clients. There is no guarantee your number will not be blocked, so use it at your own risk.

# Installation guide

1. Uninstall the original Whatsapp add-on if you have it: both install the same `whatsapp` integration.
2. Add this repository to Home Assistant:

   ```
   https://github.com/woojtekk/ha-addons
   ```

3. Install and start the add-on. In a few seconds a notification with a QR code appears; scan it with the WhatsApp app (**Linked devices → Link a device**).
4. Add this to _configuration.yaml_ and restart Home Assistant:

   ```yaml
   whatsapp:
   ```

5. If all went well you will see the _whatsapp.send_message_ action.

See the **Documentation** tab for configuration, examples and troubleshooting.
