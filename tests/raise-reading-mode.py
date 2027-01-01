from pathlib import Path
p=Path("index.html")
s=p.read_bytes()
old=b'.vw-reading-order{display:flex;align-items:center;justify-content:flex-start;flex:none;margin:0}'
new=b'.vw-reading-order{display:flex;align-items:center;justify-content:flex-start;flex:none;margin:0;position:relative;top:-5px}'
assert s.count(old)==1
p.write_bytes(s.replace(old,new,1))
print("Raised reading mode control 5px, no other changes")
