from pathlib import Path
import re,json,subprocess,math,sys
from innovation_model import solve,tests
root=Path(__file__).resolve().parents[1] if Path(__file__).parent.name=='innovation' else Path('unified-innovation')
s=(root/'index.html').read_text()
base=Path('unified-base/index.html').read_text() if Path('unified-base/index.html').exists() else None
for tpl in ['tpl-end','tpl-ip']:
 a=s.index('<template id="'+tpl+'">');b=s.index('</template>',a);seg=s[a:b]
 assert seg.count('data-innovation=')==2
 assert seg.count('href="innovation/example.html"')==1
 assert len(set(re.findall(r'data-(?:source-)?sec="sec-(\d+)"',seg)))==21
 if base:
  x=base.index('<template id="'+tpl+'">');y=base.index('</template>',x);old=base[x:y]
  for token in ['<table','<div class="page',' id="']:
   assert seg.count(token)==old.count(token),(tpl,token)
 print(tpl,'21 sections, 2 additions')
m=re.search(r'<script id="wq-kb-data" type="application/json">([\s\S]*?)</script>',s)
assert len(json.loads(m[1]))==21
assert tests()
example=(root/'innovation/example.html').read_text()
js=re.search(r'<script>([\s\S]*?)</script>',example)[1].split('const labels=')[0]
cases=[(p,q,d,b) for p in (0,.2,.5,.9,1) for q in (0,.3,.5,.8,1) for d in (0,1,5) for b in (0,2,8,10,16)]
program=js+'\nconst cases='+json.dumps(cases)+';console.log(JSON.stringify(cases.map(c=>solve(...c))));'
results=json.loads(subprocess.check_output(['node','-e',program],text=True))
for c,j in zip(cases,results):
 r=solve(*c)
 assert math.isclose(r['fixed_value'],j['value'],abs_tol=1e-8),(c,r,j)
 if r['diagnostic_net'] is None: assert j['net'] is None
 else: assert math.isclose(r['diagnostic_net'],j['net'],abs_tol=1e-8),(c,r,j)
 assert (r['preferred']=='diagnostic')==j['prefer'],(c,r,j)
print(len(cases),'Python/JavaScript scenarios agree')
