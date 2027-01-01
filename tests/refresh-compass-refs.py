from pathlib import Path
import hashlib
p=Path('assets/site/companion.js')
new=('journey-'+hashlib.sha256(p.read_bytes()).hexdigest()[:10]).encode()
old=b'journey-d9a6656939'
files=['annex/index.html','books/executive-annex-intro.html','books/index.html','books/project-build-record-intro.html','case-route-12-13.html','creative-gallery.html','development/build-record.html','development/index.html','explore.html','guide.html','index.html','innovation/example.html','innovation/timing/index.html','map.html','mas02-reader.html','national-readiness/index.html','national-readiness/institutional.html','national-readiness/lab.html','observatory/index.html','original-reader.html','reading-12-13.html','references/index.html']
for name in files:
    p=Path(name);data=p.read_bytes()
    assert data.count(old)==1,name
    p.write_bytes(data.replace(old,new))
print('Updated 22 cache keys')
