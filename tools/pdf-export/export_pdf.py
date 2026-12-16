#!/usr/bin/env python3
"""توليد PDF للوثيقة من الموقع (قراءة فقط؛ لا يعدّل الموقع ولا يرفع شيئًا).

الاستخدام:
  python3 export_pdf.py --url https://ldsh-dksdl.github.io/wathiqa/index.html --out wathiqa-new.pdf
  خيارات: --order end|ip  (في آخر الوثيقة أو في أماكنها، الافتراضي end)
          --chrome /usr/bin/google-chrome  (مسار متصفح كروم إن لزم)

يتطلب: pip install playwright ثم playwright install chromium (أو مسار كروم عبر --chrome).
ملاحظة: الروابط تبقى كما هي في الموقع المنشور، لأن التوليد من الرابط العام نفسه.
"""
import argparse
from playwright.sync_api import sync_playwright

PRINT_CSS = """
@page { size: 210mm 297mm; margin: 0 }
.vw-bar, .vw-next, .vw-reading-order, .web-pill { display: none !important }
body { margin: 0 !important }
.vw-stage { padding: 0 !important; overflow: visible !important }
.vw-sheets { display: block !important; width: auto !important; min-width: 0 !important; gap: 0 !important }
#pages .page { zoom: 1 !important }
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--order", choices=["end", "ip"], default="end")
    ap.add_argument("--chrome", default=None)
    a = ap.parse_args()
    with sync_playwright() as p:
        launch = {"args": ["--no-sandbox"]}
        if a.chrome:
            launch["executable_path"] = a.chrome
        b = p.chromium.launch(**launch)
        pg = b.new_context(viewport={"width": 1280, "height": 900}).new_page()
        pg.add_init_script("try{localStorage.setItem('tour-v1','1')}catch(e){}")
        pg.goto(a.url, wait_until="load")
        pg.wait_for_selector("#pages .page", state="attached", timeout=60000)
        pg.click(".vw-tabs .vw-btn[data-m=full]")
        pg.click(f".vw-btn[data-o={a.order}]")
        pg.wait_for_timeout(1500)
        pg.add_style_tag(content=PRINT_CSS)
        pg.emulate_media(media="print")
        pg.wait_for_timeout(500)
        n = pg.evaluate("document.querySelectorAll('#pages .page').length")
        print(f"pages in DOM: {n}")
        pg.pdf(path=a.out, width="210mm", height="297mm", print_background=True,
               margin={"top": "0", "bottom": "0", "left": "0", "right": "0"},
               prefer_css_page_size=True)
        b.close()
    print(f"written: {a.out}")

if __name__ == "__main__":
    main()
