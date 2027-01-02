"""Refresh the shared companion.js cache-buster (?v=) and exact CSP/SRI pins across ALL 22 HTML files.
Never loosen any page's policy."""
import base64
import hashlib
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
script = (root / 'assets/site/companion.js').read_bytes()
sha256_raw = hashlib.sha256(script).digest()
digest = b'sha256-' + base64.b64encode(sha256_raw)
version = b'eliaa-' + hashlib.sha256(script).hexdigest()[:10].encode('ascii')

SRI_PAGES = {
    'creative-gallery.html',
    'reading-12-13.html',
    'national-readiness/index.html',
    'national-readiness/institutional.html',
    'national-readiness/lab.html',
}

ALL_COMPANION_PAGES = [
    'annex/index.html',
    'books/executive-annex-intro.html',
    'books/index.html',
    'books/project-build-record-intro.html',
    'case-route-12-13.html',
    'creative-gallery.html',
    'development/build-record.html',
    'development/index.html',
    'explore.html',
    'guide.html',
    'index.html',
    'innovation/example.html',
    'innovation/timing/index.html',
    'map.html',
    'mas02-reader.html',
    'national-readiness/index.html',
    'national-readiness/institutional.html',
    'national-readiness/lab.html',
    'observatory/index.html',
    'original-reader.html',
    'reading-12-13.html',
    'references/index.html',
]

SRC_RE = re.compile(rb'(assets/site/companion\.js)(\?v=[^"\s>]*)?(")')
SRI_RE = re.compile(rb'(assets/site/companion\.js(?:\?v=[^"\s>]*)?"\s+integrity=")(sha256-[^"]+)(")')
check_only = '--check' in sys.argv
stale = []
updated = []

for name in ALL_COMPANION_PAGES:
    path = root / name
    if not path.exists():
        raise FileNotFoundError(f'Missing companion page: {name}')
    source = path.read_bytes()
    out = source

    # 1. Check / refresh ?v=eliaa-<10hex> cache-buster on every page
    m_src = SRC_RE.search(out)
    if not m_src:
        raise ValueError(f'Missing companion.js script tag in {name}')
    cur_v = (m_src.group(2) or b'').removeprefix(b'?v=')
    if cur_v != version:
        if check_only:
            stale.append(f'{name}: ?v={cur_v.decode("ascii", "replace")} != {version.decode()}')
        else:
            out = SRC_RE.sub(lambda m: m.group(1) + b'?v=' + version + m.group(3), out, count=1)

    # 2. Check / refresh integrity + CSP sha256 pin on SRI/CSP-pinned pages
    if name in SRI_PAGES:
        m_sri = SRI_RE.search(out)
        if not m_sri:
            raise ValueError(f'Missing SRI integrity attribute in {name}')
        old = m_sri.group(2)
        if out.count(old) != 2 or (b"'" + old + b"'") not in out:
            raise ValueError(f'Check script integrity and CSP policy in {name} (found count={out.count(old)})')
        if old != digest:
            if check_only:
                stale.append(f'{name}: SRI {old.decode()} != {digest.decode()}')
            else:
                out = out.replace(old, digest)

    if out != source:
        path.write_bytes(out)
        updated.append(name)

if stale:
    raise ValueError('Stale companion pins/versions:\n  ' + '\n  '.join(stale))

if check_only:
    print(f'ALL_22_COMPANION_PINS_OK v={version.decode()} sri={digest.decode()}')
else:
    print(f'UPDATED_{len(updated)}_OF_22_PAGES v={version.decode()} sri={digest.decode()}')
