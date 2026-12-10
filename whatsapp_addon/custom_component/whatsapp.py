import logging

import requests
from url_normalize import url_normalize

HOST = 'http://{{HOSTNAME}}:3000/'
TIMEOUT = 120

_LOGGER = logging.getLogger(__name__)


def _post(path, data):
    try:
        response = requests.post(url_normalize(f'{HOST}/{path}'), json=data, timeout=TIMEOUT)
    except requests.RequestException as err:
        _LOGGER.error('Whatsapp add-on is not reachable: %s', err)
        return False
    if response.text != 'OK':
        _LOGGER.warning('Whatsapp add-on could not run %s, see the add-on log', path)
        return False
    return True

class Whatsapp:
    def send_message(self, data):
        return _post('sendMessage', data)

    def set_status(self, data):
        return _post('setStatus', data)

    def presence_subscribe(self, data):
        return _post('presenceSubscribe', data)

    def send_presence_update(self, data):
        return _post('sendPresenceUpdate', data)

    def send_infinity_presence_update(self, data):
        return _post('sendInfinityPresenceUpdate', data)
