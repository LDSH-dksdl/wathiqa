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
server._mem_mb = lambda: {'container_mb': 200}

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

assert post() == 403
assert post('https://unrelated.example') == 403
assert post('https://ldsh-dksdl.github.io') == 400  # admitted, stub lacks phonemizer
stub.phonemizer = type('Filter', (), {'phonemize': lambda self, *a, **k: []})()
assert post('https://ldsh-dksdl.github.io') == 400
for i in range(10):
    status = post('https://ldsh-dksdl.github.io')
    assert status == 400, (i, status)
assert post('https://ldsh-dksdl.github.io') == 429
os.environ['ELIAA_UPSTREAM_BEARER'] = 'test-secret'
assert post('https://ldsh-dksdl.github.io') == 403
assert post('https://unrelated.example', bearer='test-secret') == 429  # authorized, quota exhausted
os.environ.pop('ELIAA_UPSTREAM_BEARER')
http.shutdown()
print('origin, proxy bearer, and hourly quota gates passed')
