"""Generate logical page 84 and its continuation from the reader's end template.
Run from the repo root, passing the original f4ba115 PDF and an output path.
Dependencies: Playwright, Chromium and pikepdf. No external assets are loaded.
"""
from io import BytesIO
from pathlib import Path
import hashlib, os, re, sys
import pikepdf as pdf
from playwright.sync_api import sync_playwright

base, target = map(Path, sys.argv[1:3])
assert hashlib.sha256(base.read_bytes()).hexdigest() == '30943fa64adc247d5ca5a87bdfa6f844624aa8985938c2ed3cae22af6e83f0b3'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page = browser.new_page()
    page.route('**/*', lambda route: route.abort())
    markup = Path('index.html').read_text()
    page.set_content(re.sub(r'<script\b.*?</script>', '', markup, flags=re.S|re.I),wait_until='domcontentloaded')
    page.emulate_media(media='print')
    page.add_style_tag(content="""
      @page {size:210mm 297mm;margin:0}
      html,body,#app,#pages,.vw-stage{display:block!important;width:210mm!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important;min-width:0!important}
      #pages>.page{display:block!important;zoom:1!important;content-visibility:visible!important;
        width:210mm!important;height:297mm!important;min-height:0!important;box-shadow:none!important;
        margin:0!important;break-after:page;break-inside:avoid}
      #pages>.page:last-child{break-after:auto}
      #pages .pc{overflow:visible!important}
      #pages .pc sup{font-size:8pt}
      #pages .pc sup a{color:#07545a}
    """)
    page.evaluate("""() => {
      const first=document.getElementById('tpl-end').content.querySelector('#h2-381').closest('.page').cloneNode(true);
      if(!first.querySelector('footer .pg').innerText.includes('84'))throw Error('wrong source');
      const host=document.getElementById('pages'), stage=host.parentElement, app=document.getElementById('app');
      document.head.append(...document.body.querySelectorAll('style'));
      document.body.replaceChildren(app);app.replaceChildren(stage);stage.replaceChildren(host);
      host.replaceChildren(first);
      first.querySelectorAll('a[href="#wq-kb-fab"]').forEach(a=>a.remove());
      const second=first.cloneNode(true),pc=first.querySelector('.pc'),rest=second.querySelector('.pc');
      const split=[...pc.children].findIndex(x=>x.textContent.includes('الحركات المتبادلة معًا'));
      if(split<=0)throw Error('missing break');
      const source=pc.textContent;
      rest.replaceChildren(...[...pc.children].slice(split));
      if(source!==pc.textContent+rest.textContent)throw Error('text loss');
      second.querySelector('.loc2 small').append(' · تابع');
      second.querySelector('footer .pg').textContent='ص 84 · تابع';
      host.append(second);
      for(const a of host.querySelectorAll('a[href^="#"]'))a.href='https://ldsh-dksdl.github.io/wathiqa/'+a.getAttribute('href');
    }""")
    page.evaluate('document.fonts.ready')
    gaps=page.evaluate("""()=>[...document.querySelectorAll('#pages>.page')].map(e=>{
      const pc=e.querySelector('.pc'), f=e.querySelector('footer');
      return [pc.offsetHeight,pc.scrollHeight,f.getBoundingClientRect().top-pc.lastElementChild.getBoundingClientRect().bottom];
    })""")
    assert len(gaps)==2 and all(gap>6 and scroll<=height for height,scroll,gap in gaps),gaps
    heads=page.evaluate("""()=>['h2-381','h2-12m'].map(k=>[k,document.getElementById(k).getBoundingClientRect().top])""")
    data=page.pdf(width='210mm',height='297mm',prefer_css_page_size=True,print_background=True,tagged=True)
    browser.close()

# Preserve the original page objects, outlines and incoming links.
book=pdf.open(base)
pair=pdf.open(BytesIO(data))
assert len(book.pages)==132 and len(pair.pages)==2
tree=book.Root.StructTreeRoot
def parents(t):
    nums=list(t.ParentTree.Nums)
    return dict(zip(nums[::2],nums[1::2]))
def group(page, entries, length):
    item=next(el for el in entries[page.StructParents] if el is not None)
    while '/P' in item:
        item=item.P
        if isinstance(item.K,pdf.Array) and len(item.K)==length:
            return item
    raise ValueError('Missing sheet structure')
def flatten_ids(node):
    if '/Kids' in node:
        for kid in node.Kids:
            yield from flatten_ids(kid)
    else:
        items=list(node.Names)
        yield from zip(items[::2],items[1::2])
def walk(node):
    if isinstance(node,pdf.Array):
        for child in node:
            yield from walk(child)
    elif isinstance(node,pdf.Dictionary):
        yield node
        if '/K' in node:
            yield from walk(node.K)
old=parents(tree)
new=parents(pair.Root.StructTreeRoot)
sheets=group(book.pages[84],old,132)
replacement=group(pair.pages[0],new,2)
assert sheets.objgen==group(book.pages[85],old,132).objgen
stale={n.objgen for i in [84,85] for n in walk(sheets.K[i]) if n.is_indirect}
ids={str(k):v for k,v in flatten_ids(tree.IDTree) if v.objgen not in stale}
# Detach both accessibility subtrees before importing.
for node in replacement.K:
    del node.P
for pg in pair.pages:
    del pg.obj.Parent
serial=tree.ParentTreeNextKey
for i in [0,1]:
    dst,src=book.pages[i+84],pair.pages[i]
    for a in dst.Annots:
        del old[a.StructParent]
    root=book.copy_foreign(replacement.K[i])
    root.P=sheets
    sheets.K[i+84]=root
    for node in walk(root):
        if '/Pg' in node:
            node.Pg=dst.obj
        if '/ID' in node:
            name='p84-'+str(i)+'-'+str(node.ID)
            node.ID=pdf.String(name)
            ids[name]=node
        if '/A' in node and isinstance(node.A,pdf.Dictionary) and '/Headers' in node.A:
            node.A.Headers=pdf.Array([pdf.String('p84-'+str(i)+'-'+str(v)) for v in node.A.Headers])
    dst.obj.Contents=book.copy_foreign(src.obj.Contents)
    dst.obj.Resources=book.copy_foreign(pair.make_indirect(src.obj.Resources))
    dst.obj.Annots=book.copy_foreign(pair.make_indirect(src.obj.Annots))
    old[dst.StructParents]=book.copy_foreign(pair.make_indirect(new[src.StructParents]))
    for a in dst.Annots:
        uri=str(a.A.URI)
        if uri.startswith('https://ldsh-dksdl.github.io/wathiqa/#'):
            key='/'+uri.split('#')[1]
            assert key in book.Root.Dests
            del a.A
            a.Dest=pdf.Name(key)
        old[serial]=book.copy_foreign(new[a.StructParent])
        a.StructParent=serial
        serial+=1
tree.ParentTreeNextKey=serial
tree.ParentTree.Nums=pdf.Array([x for k in sorted(old) for x in (k,old[k])])
tree.IDTree=book.make_indirect(pdf.Dictionary(Names=pdf.Array([x for k in sorted(ids) for x in (pdf.String(k),ids[k])])))
for key,top in heads:
    dest=book.Root.Dests['/'+key]
    assert dest[0].objgen==book.pages[84].objgen
    dest[3]=round(float(book.pages[84].MediaBox[3])-0.75*top,3)
book.save(target,object_stream_mode=pdf.ObjectStreamMode.generate,deterministic_id=True)
