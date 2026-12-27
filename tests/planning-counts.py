"""Reconcile the cited movement counts against the row-level workbook."""
import csv, hashlib, json
from pathlib import Path
import openpyxl

out=Path('artifacts')
out.mkdir(exist_ok=True)
annex=Path('annex/index.html').read_text()
moves=json.loads(annex.split('id="data">',1)[1].split('</script>',1)[0])['moves']
source=next(Path('development').glob('02 */الخطوة_03_*.xlsx'))
book=openpyxl.load_workbook(source,read_only=True,data_only=True)
sheet=list(book['الإحالات'].values)
assert sheet[3][:2]==('الحركة','تحتاج')
edges=[(i,r[0],r[1],r[8],r[9],r[10]) for i,r in enumerate(sheet[4:],5)]
expected={(a,b,int(v['bundle']),int(moves[b]['bundle'])) for a,v in moves.items() for b in v['dep']}
assert len(moves)==178 and len(edges)==len(expected)==327
assert {row[1:5] for row in edges}==expected
assert list(book['قضايا الحسم الجديدة'].values)[6][0]=='ح43'
later=[r for r in edges if 1<=r[3]<r[4]<=5]
rights=[r for r in edges if 1<=r[3]<=5 and r[4] in (6,7)]
def sources(rows):
    return {r[1] for r in rows}
assert len(later)==len({(r[1],r[4]) for r in later})==24
assert len(sources(later))==22
assert {x for x in sources(later) if sum(r[1]==x for r in later)>1}=={'خ14','ف25'}
assert sum(r[5]=='داخل مجموعة دائرية' for r in later)==7
assert len(rights)==len({(r[1],r[2]) for r in rights})==11 and len(sources(rights))==9
with (out/'movement-rows.csv').open('w',encoding='utf-8-sig',newline='') as fp:
    w=csv.writer(fp)
    w.writerow(['النطاق','صف الإحالات','من حركة','إلى حركة','حزمة المصدر','حزمة الهدف','نوع العلاقة في الجدول','موضع dep ابتداء من 1'])
    for scope,rows in [('22 حركة في 24 موضعًا',later),('11 زوجًا من 9 حركات',rights)]:
        for r in rows:
            w.writerow([scope,*r,moves[r[1]]['dep'].index(r[2])+1])
pdf=hashlib.sha256(Path('wathiqa.pdf').read_bytes()).hexdigest()
assert json.loads(Path('books/editions.json').read_text())['document']['sha256']==pdf
for p in ['books/index.html','references/guide.js']:
    assert pdf in Path(p).read_text()
summary={'source':str(source),'worksheet':'الإحالات','decision':'ح43','edges':len(edges),
         'laterPositions':len(later),'laterMovements':len(sources(later)),
         'toRightsPairs':len(rights),'toRightsMovements':len(sources(rights)),'pdf':pdf}
(out/'counts.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2))
print(summary)
