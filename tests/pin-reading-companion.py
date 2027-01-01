"""Refresh the shared script's exact CSP and SRI pins after changes. Never loosen the page's policy."""
import base64
import hashlib
from pathlib import Path
import re
import sys

root=Path(__file__).resolve().parents[1]
script=(root/'assets/site/companion.js').read_bytes()
digest=b'sha256-'+base64.b64encode(hashlib.sha256(script).digest())
for name in ['creative-gallery.html','reading-12-13.html','national-readiness/index.html',
             'national-readiness/institutional.html','national-readiness/lab.html']:
    path=root/name
    source=path.read_bytes()
    old=re.search(rb'assets/site/companion.js(?:\?[^"\s]*)?" integrity="(sha256-[^"]+)"',source)[1]
    if source.count(old)!=2 or b"'"+old+b"'" not in source:
        raise ValueError(f'Check script and policy in {name}')
    if old!=digest:
        if '--check' in sys.argv:
            raise ValueError(f'Stale companion pin in {name}')
        path.write_bytes(source.replace(old,digest))
