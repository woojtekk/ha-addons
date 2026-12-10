[![Open your Home Assistant instance and show the add add-on repository dialog with a specific repository URL pre-filled.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fwoojtekk%2Fha-addons)

# woojtekk add-ons: Whatsapp add-on

_Send and receive WhatsApp messages from Home Assistant_

<img src="whatsapp_addon/logo.png" width="400"/>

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

## Credits

This add-on was created by **[Giuseppe Castaldo](https://github.com/giuseppecastaldo)** ([original repository](https://github.com/giuseppecastaldo/ha-addons)). This repository is a fork maintained by [woojtekk](https://github.com/woojtekk) that moves the add-on to Baileys 7 and fixes sending and stability problems. All credit for the original idea and design goes to the original author.

If you want to support the original author: [![Buy Me a Coffee](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/zkfpkdwyhyq)

## What is new in 2.0.0

- Baileys 7.2 installed from npm (no bundled copy), so WhatsApp protocol changes can be picked up with a rebuild.
- Support for LID recipients (`...@lid`) that WhatsApp now uses for some contacts.
- Send errors show the real cause in the log instead of a generic "500: Bad Session".
- No more crash when a client is logged out; automatic, gradual reconnects.

See the [changelog](whatsapp_addon/CHANGELOG.md) for details.

## Installation

1. If you have the original Whatsapp add-on installed, uninstall it first. Both install the same `whatsapp` integration and cannot run side by side.
2. Add this repository to Home Assistant (button above, or **Settings → Apps → App store → ⋮ → Repositories**):
   ```
   https://github.com/woojtekk/ha-addons
   ```
3. Install the **Whatsapp** add-on and start it. The first start builds the image and takes a few minutes.
4. A notification with a QR code appears in Home Assistant. Scan it in the WhatsApp app: **Linked devices → Link a device**.
5. Add this to `configuration.yaml` and restart Home Assistant:
   ```yaml
   whatsapp:
   ```
6. The `whatsapp.send_message` action is now available.

The add-on documentation (configuration, examples, troubleshooting) is in [whatsapp_addon/DOCS.md](whatsapp_addon/DOCS.md) and on the add-on's **Documentation** tab in Home Assistant.

## Warning

WhatsApp does not allow bots or unofficial clients. There is no guarantee your number will not be blocked; use it at your own risk, ideally for notifications and not for bulk messaging.
