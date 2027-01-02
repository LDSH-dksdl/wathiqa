"""Exercise the request gate without loading or rebuilding Eliaa weights."""
import importlib.util
import json
import os
import threading
import urllib.error
import urllib.request

spec = importlib.util.spec_from_file_location('eliaa_server', __file__.replace('test_admission.py', 'server.py'))
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)
server._mem_mb = lambda: {'container_mb': 200, 'container_limit_mb': 512, 'container_peak_mb': 250}

class Stub:
    phonemizer = None
    model_label = 'test'
    low_mem = True
    max_phones = 125
    load_s = 0
    threads = 1
    bitrate = '32k'

stub = Stub()
http = server.ThreadingHTTPServer(('127.0.0.1', 0), server.make_handler(stub))
thread = threading.Thread(target=http.serve_forever, daemon=True)
thread.start()
base = f'http://127.0.0.1:{http.server_port}'

def post(origin=None, bearer=None):
    headers = {'Content-Type': 'application/json'}
    if origin:
        headers['Origin'] = origin
    if bearer:
        headers['Authorization'] = 'Bearer ' + bearer
    req = urllib.request.Request(base + '/speech', data=json.dumps({'text': 'اختبار'}).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code

import hashlib
official = 'https://ldsh-dksdl.github.io'
assert post() == post(official) == post('http://localhost:8787') == 403
assert post(official,server.EDGE_FINGERPRINT) == 403
assert post(official, 'short') == 403
secret = os.urandom(32).hex()
server.EDGE_FINGERPRINT = hashlib.sha256(secret.encode()).hexdigest()
assert post(official) == post(official, 'wrong') == 403
stub.phonemizer = type('Filter', (), {'phonemize': lambda self, *a, **k: []})()
assert post(bearer=secret) == 503
server._mem_mb = lambda: {'container_mb': 522, 'container_limit_mb': 953, 'container_peak_mb': 820}
for i in range(11):
    assert post(bearer=secret) == 400
assert post(bearer=secret) == 429
assert post(official) == 403
http.shutdown()
print('PASS closed by default, forged origin, missing/short/wrong bearer, admission and quota')
