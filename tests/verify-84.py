"""Verify that replacing logical 84 preserved the rest of the reading edition."""
import sys
from pathlib import Path
import fitz
import pikepdf
old,new,output=map(Path,sys.argv[1:4])
a,b=fitz.open(old),fitz.open(new)
assert len(a)==len(b)==132 and a.get_toc()==b.get_toc()
for i in range(len(a)):
    s,t=a[i],b[i]
    assert s.rect==t.rect
    if i not in (84,85):
        assert s.read_contents()==t.read_contents(),i
        assert s.get_pixmap().digest==t.get_pixmap().digest,i
    else:
        t.get_pixmap(matrix=fitz.Matrix(1.7,1.7)).save(output/f'sheet-{i+1}.png')
        def targets(page):
            return {x.get('nameddest',x.get('uri')) for x in page.get_links()}
        assert targets(s)<=targets(t)
        assert not any('file:' in str(x) for x in targets(t))
        assert len(t.get_text())>600
dest=b.resolve_names()
assert {k:v['page'] for k,v in a.resolve_names().items()}=={k:v['page'] for k,v in dest.items()}
assert dest['h2-381']['page']==dest['h2-12m']['page']==84
d=pikepdf.open(new)
assert not d.check_pdf_syntax()
nums=list(d.Root.StructTreeRoot.ParentTree.Nums)
parents=dict(zip(nums[::2],nums[1::2]))
for i in (84,85):
    pg=d.pages[i]
    for x in pg.Annots:
        tag=parents[x.StructParent]
        kids=tag.K if isinstance(tag.K,pikepdf.Array) else [tag.K]
        assert any(isinstance(k,pikepdf.Dictionary) and k.get('/Obj') and k.Obj.objgen==x.objgen for k in kids)
    for v in parents[pg.StructParents]:
        if v is not None and '/Pg' in v:
            assert v.Pg.objgen==pg.objgen
print('132 sheets, 130 unchanged, destinations and tags verified')
