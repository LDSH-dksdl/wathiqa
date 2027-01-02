#!/usr/bin/env python3
"""مقارنة PDF بآخر نسخة: عدد الصفحات، ونسبة تطابق النص لكل صفحة، وعدد روابط كل نوع.
للقراءة فقط. يتطلب pdftotext (poppler) وpypdf.

الاستخدام: python3 compare_pdf.py old.pdf new.pdf
"""
import re, sys, subprocess, unicodedata, collections
import pypdf

DROP = set('اأإآلىيئءؤةه')

def norm(t):
    t = unicodedata.normalize('NFKC', t)
    t = re.sub(r'[‎‏‪-‮⁦-⁩ً-ْـ]', '', t)
    t = re.sub(r'[^؀-ۿ0-9]', '', t)
    return ''.join(c for c in t if c not in DROP)

def pages_text(path):
    out = subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True).stdout.decode('utf8')
    return out.split('\f')

def shingles(s, k=7):
    return {s[i:i + k] for i in range(len(s) - k + 1)}

def links(path):
    r = pypdf.PdfReader(path)
    ext, internal = collections.Counter(), 0
    for p in r.pages:
        for a in (p.get('/Annots') or []):
            a = a.get_object()
            if a.get('/Subtype') != '/Link':
                continue
            A = a.get('/A')
            if A and A.get('/URI'):
                ext[str(A['/URI'])] += 1
            else:
                internal += 1
    return ext, internal

def main(old, new):
    o, n = pages_text(old), pages_text(new)
    print(f"pages: old={len(o)-1} new={len(n)-1}")
    changed = []
    for i in range(min(len(o), len(n)) - 1):
        A, B = shingles(norm(o[i])), shingles(norm(n[i]))
        if not A or not B:
            continue
        inter = len(A & B)
        score = min(inter / len(A), inter / len(B))
        if score < 0.97:
            changed.append((i + 1, round(score, 3)))
    print(f"pages below 0.97 text match: {len(changed)}")
    for pg, s in changed:
        print(f"  page {pg}: {s}")
    eo, io = links(old)
    en, ino = links(new)
    print(f"external links: old={sum(eo.values())} new={sum(en.values())}")
    print(f"internal links: old={io} new={ino}")
    for u in eo:
        if u not in en:
            print("  only in old:", u)
    for u in en:
        if u not in eo:
            print("  only in new:", u)

if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
