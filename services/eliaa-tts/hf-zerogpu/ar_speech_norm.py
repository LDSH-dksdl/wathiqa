"""Deterministic Python port of assets/site/eliaa/ar-speech-norm.mjs (v1).

Converts numbers (0–999,999,999), years, decimals, percentages, ranges,
Wathiqa codes (س12, ص46, ف24, ب1, وب1, E06, C09, B3, PR242), and known Latin
terms into natural spoken Arabic BEFORE phonemization, without altering meaning.
Zero network calls, zero third-party dependencies.
"""

from __future__ import annotations

import hashlib
import re
import unicodedata

DIGIT_MAP = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")

ONES_M = ["", "واحد", "اثنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة"]
TEENS = ["عشرة", "إحدعش", "اتنعش", "تلتعش", "أربعتعش", "خمستعش", "ستعش", "سبعتعش", "تمنتعش", "تسعتعش"]
TENS = ["", "عشرة", "عشرين", "تلاتين", "أربعين", "خمسين", "ستين", "سبعين", "تمانين", "تسعين"]
HUNDREDS = ["", "مية", "ميتين", "تلتمية", "أربعمية", "خمسمية", "ستمية", "سبعمية", "تمنمية", "تسعمية"]

CODE_PREFIX = {
    "س": "سين",
    "ص": "صفحة",
    "ف": "فاء",
    "ب": "باء",
    "ت": "تاء",
    "ش": "شين",
    "خ": "خاء",
    "غ": "غين",
    "د": "دال",
    "ج": "جيم",
    "ع": "عين",
    "ن": "نون",
    "م": "ميم",
    "أ": "ألف",
    "ا": "ألف",
    "و": "واو",
    "ل": "لام",
    "ر": "راء",
}

LATIN_TERMS = {
    "X-tee": "إكس تي",
    "PR": "طلب",
    "PDF": "بي دي إف",
    "JSON": "جيسون",
    "API": "إيه بي آي",
    "CPU": "المعالج",
    "GPU": "كرت الشاشة",
    "MiB": "ميجابايت",
    "MB": "ميجابايت",
    "KB": "كيلوبايت",
    "Eliaa": "إيليا",
    "Sofelia": "صوفيليا",
    "Wathiqa": "الوثيقة",
}

_DECOR_RE = re.compile(r"[«»\"\"„‟•·]+")
_DASH_RE = re.compile(r"\s*[—–]\s*")
_ENG_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?محرّ?ك\s+)E0?(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_ENG_RE = re.compile(r"(?<![A-Za-z0-9_])E0?(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_CASE_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?حال[ةه]\s+)C0?(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_CASE_RE = re.compile(r"(?<![A-Za-z0-9_])C0?(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_BRIDGE_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?جسر\s+)B(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_BRIDGE_RE = re.compile(r"(?<![A-Za-z0-9_])B(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_PR_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?طلب\s+)PR(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_PR_RE = re.compile(r"(?<![A-Za-z0-9_])PR(\d+)(?![A-Za-z0-9_])", re.IGNORECASE)
_LATIN_RES = [(re.compile(rf"(?<![A-Za-z0-9_]){re.escape(k)}(?![A-Za-z0-9_])"), v) for k, v in LATIN_TERMS.items()]
_SEC_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?قسم\s+)س(\d+)(?=$|[\s)،؛:.,!?؟])")
_SEC_RE = re.compile(r"(^|[\s(،؛:.,!?؟])(و)?س(\d+)(?=$|[\s)،؛:.,!?؟])")
_PAGE_PRE_RE = re.compile(r"((?:و|ف|ب|ل|ك)?(?:ال)?صفح[ةه]\s+)ص(\d+)(?=$|[\s)،؛:.,!?؟])")
_PAGE_RE = re.compile(r"(^|[\s(،؛:.,!?؟])(و)?ص(\d+)(?=$|[\s)،؛:.,!?؟])")
_CODE_RE = re.compile(r"(^|[\s(،؛:.,!?؟])(و)?([أابجدسشفغخنتمعلور])(\d+)(?=$|[\s)،؛:.,!?؟])")
_RANGE_RE = re.compile(r"(\d+)\s*[-–/]\s*(\d+)")
_PCT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*%")
_DEC_RE = re.compile(r"(\d+)\.(\d+)")
_INT_RE = re.compile(r"(?<![A-Za-z0-9_])\d+(?![A-Za-z0-9_])")
_SPACES_RE = re.compile(r"\s+")
_PUNCT_SPACE_RE = re.compile(r"\s+([،؛:.,!?؟])")
_SENT_SPLIT_RE = re.compile(r"(?<=[.!?؟])\s+")
_CLAUSE_SPLIT_RE = re.compile(r"(?<=[،؛;:])\s+")


def to_ascii_digits(s: str) -> str:
    return ("" if s is None else str(s)).translate(DIGIT_MAP)


def _number_under_1000(n: int) -> str:
    if n == 0:
        return "صفر"
    out = []
    h = n // 100
    r = n % 100
    if h:
        out.append(HUNDREDS[h])
    if 10 <= r <= 19:
        out.append(TEENS[r - 10])
    else:
        o = r % 10
        t = r // 10
        if o:
            out.append(ONES_M[o])
        if t:
            out.append(TENS[t])
    return " و".join(out)


def number_to_arabic(raw: str) -> str:
    s = to_ascii_digits(raw).replace(",", "").strip()
    if not s.isdigit():
        return raw
    n = int(s)
    if n > 999_999_999:
        return " ".join(_number_under_1000(int(d)) for d in s)
    if n == 0:
        return "صفر"
    if n < 1000:
        return _number_under_1000(n)
    parts = []
    millions = n // 1_000_000
    thousands = (n % 1_000_000) // 1000
    rest = n % 1000
    if millions:
        if millions == 1:
            parts.append("مليون")
        elif millions == 2:
            parts.append("مليونين")
        else:
            parts.append(f"{_number_under_1000(millions)} {'ملايين' if millions <= 10 else 'مليون'}")
    if thousands:
        if thousands == 1:
            parts.append("ألف")
        elif thousands == 2:
            parts.append("ألفين")
        else:
            parts.append(f"{_number_under_1000(thousands)} {'آلاف' if thousands <= 10 else 'ألف'}")
    if rest:
        parts.append(_number_under_1000(rest))
    return " و".join(parts)


def normalize_arabic_speech(text: str) -> str:
    if not isinstance(text, str):
        return ""
    out = unicodedata.normalize("NFC", text)
    out = to_ascii_digits(out)
    out = _DECOR_RE.sub(" ", out)
    out = _DASH_RE.sub("، ", out)

    out = _ENG_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _ENG_RE.sub(lambda m: f"المحرّك {number_to_arabic(m.group(1))}", out)
    out = _CASE_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _CASE_RE.sub(lambda m: f"الحالة {number_to_arabic(m.group(1))}", out)
    out = _BRIDGE_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _BRIDGE_RE.sub(lambda m: f"الجسر {number_to_arabic(m.group(1))}", out)
    out = _PR_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _PR_RE.sub(lambda m: f"الطلب {number_to_arabic(m.group(1))}", out)

    for rx, repl in _LATIN_RES:
        out = rx.sub(repl, out)

    out = _SEC_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _SEC_RE.sub(lambda m: f"{m.group(1)}{'و' if m.group(2) else ''}القسم {number_to_arabic(m.group(3))}", out)
    out = _PAGE_PRE_RE.sub(lambda m: f"{m.group(1)}{number_to_arabic(m.group(2))}", out)
    out = _PAGE_RE.sub(lambda m: f"{m.group(1)}{'و' if m.group(2) else ''}صفحة {number_to_arabic(m.group(3))}", out)
    out = _CODE_RE.sub(
        lambda m: f"{m.group(1)}{'و' if m.group(2) else ''}{CODE_PREFIX.get(m.group(3), m.group(3))} {number_to_arabic(m.group(4))}",
        out,
    )

    out = _RANGE_RE.sub(lambda m: f"{number_to_arabic(m.group(1))} إلى {number_to_arabic(m.group(2))}", out)

    def _pct(m: re.Match[str]) -> str:
        num = m.group(1)
        if "." in num:
            w, f = num.split(".", 1)
            return f"{number_to_arabic(w)} فاصلة {number_to_arabic(f)} بالمية"
        return f"{number_to_arabic(num)} بالمية"

    out = _PCT_RE.sub(_pct, out)
    out = _DEC_RE.sub(lambda m: f"{number_to_arabic(m.group(1))} فاصلة {number_to_arabic(m.group(2))}", out)
    out = _INT_RE.sub(lambda m: number_to_arabic(m.group(0)), out)
    out = _SPACES_RE.sub(" ", out)
    out = _PUNCT_SPACE_RE.sub(r"\1", out)
    return out.strip()


def split_speech_units(text: str, max_len: int = 150) -> list[str]:
    cleaned = _SPACES_RE.sub(" ", str(text or "")).strip()
    if not cleaned:
        return []
    sentences = [s.strip() for s in _SENT_SPLIT_RE.split(cleaned) if s.strip()]
    out: list[str] = []
    for s in sentences:
        if len(s) <= max_len:
            out.append(s)
            continue
        clauses = [c.strip() for c in _CLAUSE_SPLIT_RE.split(s) if c.strip()]
        buf = ""
        for c in clauses:
            if buf and len(buf) + 1 + len(c) > max_len:
                out.append(buf)
                buf = c
            else:
                buf = f"{buf} {c}" if buf else c
        if buf:
            out.append(buf)
    return out


def speech_unit_key(text: str) -> tuple[str, str]:
    norm = normalize_arabic_speech(text)
    key = hashlib.sha256(norm.encode("utf-8")).hexdigest()[:16]
    return key, norm
