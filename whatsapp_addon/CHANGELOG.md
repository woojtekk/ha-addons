## 2.1.0

- New option `disappearing_messages` (`off`, `24h`, `7d`, `90d`): a default disappearing timer for every sent message. An action can override it with `options.ephemeralExpiration` (`0` sends a normal message). Reactions, deletes and changes of a chat's timer are never affected.

## 2.0.1

- Keep WhatsApp's initial sync enabled (only the full chat history is skipped). Disabling it hid the LID mappings and could cause session errors.

## 2.0.0

- Updated the WhatsApp library to Baileys 7.2 (installed from npm instead of a bundled copy). Should fix the sending failures ("Bad Session", "disconnected") caused by WhatsApp protocol changes.
- Requires Node.js 20 or newer (the add-on image provides it).
- Recipients can now also be LID addresses (`...@lid`) and channels (`...@newsletter`). Incoming messages may report the sender as `@lid`; replying to `key.remoteJid` works for both forms.
- Send errors now show the real cause in the log instead of a generic "500: Bad Session".
- Fixed the add-on crashing when a client is logged out (`callback is not a function`).
- Fixed `send_infinity_presence_update` always failing.
- Reconnects back off gradually and no longer stop after a failed connection setup.
- Image thumbnails are generated again (jimp).
- New optional option `baileys_log_level` for troubleshooting.
- Existing sessions are kept; no new QR scan should be needed.

## 1.4.0

- Updated whatsapp library
- Changed session saving method
- Special functions such as sending buttons, sending lists, etc., are no longer available.

## 1.3.5

- Revert [(Pull request)](https://github.com/giuseppecastaldo/ha-addons/pull/33)

## 1.3.4

- Bug fixed [(Pull request)](https://github.com/giuseppecastaldo/ha-addons/pull/33)
- Bug fixed [(Pull request)](https://github.com/giuseppecastaldo/ha-addons/pull/55)

## 1.3.3

- Added donation button.

## 1.3.2

- Bug fixed.

## 1.3.0

- Bug fixed.

## 1.2.4

- Bug fixed.
- Added patch for receive button on iOS (Attention! iOS receive buttons only if app is open (it seems to be a iOS app bug))

## 1.2.2

- Added the ability to always be online or offline. This could lead to not receiving notifications on other devices. (**Restard required**)
- Bug fixed.

## 1.2.1

- Fixed bug that did not allow the reception of push notifications on other devices.
- Added event presence update.
- Added two more services like subscribe presence and send presence update.

## 1.2.0

- **Changed radically command and events. Please refer to doc and developer tools for change your automations.**
- **Performance boost! (Required re-authentication)**
- Bug fixed on send location.
- Bug fixed on send mulitple buttons.

## 1.1.2

- Bug fixed.
- Performance improvements.

## 1.1.1

- Migration from Home Assistant base image to Debian image

## 1.1.0

- Added the ability to manage multiple whatsapp sessions (re-authentication required)
- Buttons bug fixed (better visibility on android devices)
- Message options bug fixed
- Bug fixed.

**NOTE:** If you have problems with the custom components being updated, please follow this steps:

- Remove Whatsapp configuration in _configuration.yaml_
- Restart Home Assistant
- Add Whatsapp configuration in _configuration.yaml_
- Restart Home Assistant

## 1.0.2

- Addedd message revoke event.
- Added buttons message type (view documentation) (may not work properly on some devices)
- Added set status service (for sets the current user's status message)
- Bug fixed.

## 1.0.1

- Initial release
