// Deterministic Arabic speech normalizer for Wathiqa / Eliaa-Zero.
// Converts numbers, years, percentages, section/move codes, and technical tokens
// into natural spoken Arabic BEFORE phonemization, without ever altering displayed text
// or changing the meaning of any answer. Zero network calls, zero dependencies.
//
// Also compatible with a future optional Workers AI normalization hook (when authorized),
// while remaining 100% self-contained and reproducible locally.

const DIGIT_MAP = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const toAsciiDigits = s => String(s ?? '').replace(/[٠-٩]/g, ch => DIGIT_MAP[ch]);

const ONES_M = ['', 'واحد', 'اثنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية', 'تسعة'];
const TEENS = ['عشرة', 'إحدعش', 'اتنعش', 'تلتعش', 'أربعتعش', 'خمستعش', 'ستعش', 'سبعتعش', 'تمنتعش', 'تسعتعش'];
const TENS = ['', 'عشرة', 'عشرين', 'تلاتين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'تمانين', 'تسعين'];
const HUNDREDS = ['', 'مية', 'ميتين', 'تلتمية', 'أربعمية', 'خمسمية', 'ستمية', 'سبعمية', 'تمنمية', 'تسعمية'];

function numberUnder1000(n) {
  if (n === 0) return 'صفر';
  const out = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) out.push(HUNDREDS[h]);
  if (r >= 10 && r <= 19) {
    out.push(TEENS[r - 10]);
  } else {
    const o = r % 10;
    const t = Math.floor(r / 10);
    if (o) out.push(ONES_M[o]);
    if (t) out.push(TENS[t]);
  }
  return out.join(' و');
}

export function numberToArabic(raw) {
  const s = toAsciiDigits(raw).replaceAll(',', '').trim();
  if (!/^\d+$/.test(s)) return raw;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n > 999999999) return s.split('').map(d => numberUnder1000(Number(d))).join(' ');
  if (n === 0) return 'صفر';
  if (n < 1000) return numberUnder1000(n);
  const parts = [];
  const millions = Math.floor(n / 1000000);
  const thousands = Math.floor((n % 1000000) / 1000);
  const rest = n % 1000;
  if (millions) {
    parts.push(millions === 1 ? 'مليون' : millions === 2 ? 'مليونين' : `${numberUnder1000(millions)} ${millions <= 10 ? 'ملايين' : 'مليون'}`);
  }
  if (thousands) {
    parts.push(thousands === 1 ? 'ألف' : thousands === 2 ? 'ألفين' : `${numberUnder1000(thousands)} ${thousands <= 10 ? 'آلاف' : 'ألف'}`);
  }
  if (rest) parts.push(numberUnder1000(rest));
  return parts.join(' و');
}

// Wathiqa letter-prefixed codes (e.g. س12, ف24, ب1, ص46, د7, ش30)
const CODE_PREFIX = {
  'س': 'سين',
  'ص': 'صفحة',
  'ف': 'فاء',
  'ب': 'باء',
  'ت': 'تاء',
  'ش': 'شين',
  'خ': 'خاء',
  'غ': 'غين',
  'د': 'دال',
  'ج': 'جيم',
  'ع': 'عين',
  'ن': 'نون',
  'م': 'ميم',
  'أ': 'ألف',
  'ا': 'ألف',
  'و': 'واو',
  'ل': 'لام',
  'ر': 'راء',
};

const LATIN_TERMS = {
  'X-tee': 'إكس تي',
  'PR': 'طلب',
  'PDF': 'بي دي إف',
  'JSON': 'جيسون',
  'API': 'إيه بي آي',
  'CPU': 'المعالج',
  'GPU': 'كرت الشاشة',
  'MiB': 'ميجابايت',
  'MB': 'ميجابايت',
  'KB': 'كيلوبايت',
  'Eliaa': 'إيليا',
  'Sofelia': 'صوفيليا',
  'Wathiqa': 'الوثيقة',
};

export function normalizeArabicSpeech(input) {
  if (typeof input !== 'string') return '';
  let text = input.normalize('NFC');
  // Convert Arabic-Indic digits for uniform matching
  text = toAsciiDigits(text);
  // Strip decorative quote marks / bullets that can cause odd pauses
  text = text.replace(/[«»""„‟•·]+/g, ' ');
  // Preserve natural Arabic sentence/clause punctuation
  text = text.replace(/\s*[—–]\s*/g, '، ');
  // Handle engine/case/bridge/PR codes without duplicating an already-present noun
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?محرّ?ك\s+)E0?(\d+)\b/gi, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/\bE0?(\d+)\b/g, (_, d) => `المحرّك ${numberToArabic(d)}`);
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?حال[ةه]\s+)C0?(\d+)\b/gi, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/\bC0?(\d+)\b/g, (_, d) => `الحالة ${numberToArabic(d)}`);
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?جسر\s+)B(\d+)\b/gi, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/\bB(\d+)\b/g, (_, d) => `الجسر ${numberToArabic(d)}`);
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?طلب\s+)PR(\d+)\b/gi, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/\bPR(\d+)\b/gi, (_, d) => `الطلب ${numberToArabic(d)}`);
  // Known Latin terms
  for (const [k, v] of Object.entries(LATIN_TERMS)) {
    text = text.replace(new RegExp(`\\b${k.replace('-', '\\-')}\\b`, 'g'), v);
  }
  // Handle "س12" / "ص46" without duplicating preceding "القسم"/"صفحة" (incl. leading conjunction و)
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?قسم\s+)س(\d+)(?=$|[\s)،؛:.,!?؟])/gu, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/(^|[\s(،؛:.,!?؟])(و)?س(\d+)(?=$|[\s)،؛:.,!?؟])/gu, (_, pre, wa, d) => `${pre}${wa ? 'و' : ''}القسم ${numberToArabic(d)}`);
  text = text.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?صفح[ةه]\s+)ص(\d+)(?=$|[\s)،؛:.,!?؟])/gu, (_, pre, d) => `${pre}${numberToArabic(d)}`);
  text = text.replace(/(^|[\s(،؛:.,!?؟])(و)?ص(\d+)(?=$|[\s)،؛:.,!?؟])/gu, (_, pre, wa, d) => `${pre}${wa ? 'و' : ''}صفحة ${numberToArabic(d)}`);
  // Other single-letter Wathiqa move codes (ف24, ب1, وب1, ت8, ش30, د7, ...)
  text = text.replace(/(^|[\s(،؛:.,!?؟])(و)?([أابجدسشفغخنتمعلور])(\d+)(?=$|[\s)،؛:.,!?؟])/gu, (_, pre, wa, ch, d) => {
    const label = CODE_PREFIX[ch] || ch;
    return `${pre}${wa ? 'و' : ''}${label} ${numberToArabic(d)}`;
  });
  // Ranges like 12-13 or 12–13
  text = text.replace(/(\d+)\s*[-–/]\s*(\d+)/g, (_, a, b) => `${numberToArabic(a)} إلى ${numberToArabic(b)}`);
  // Percentages
  text = text.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, num) => {
    if (num.includes('.')) {
      const [w, f] = num.split('.');
      return `${numberToArabic(w)} فاصلة ${numberToArabic(f)} بالمية`;
    }
    return `${numberToArabic(num)} بالمية`;
  });
  // Decimal numbers
  text = text.replace(/(\d+)\.(\d+)/g, (_, w, f) => `${numberToArabic(w)} فاصلة ${numberToArabic(f)}`);
  // Standalone integers (including 4-digit years)
  text = text.replace(/\b\d+\b/g, d => numberToArabic(d));
  // Collapse accidental repeated spaces or duplicate adjacent words like "والمحرك المحرّك"
  text = text.replace(/\s+/g, ' ').replace(/\s+([،؛:.,!?؟])/g, '$1').trim();
  return text;
}

// Split an Arabic reply into concise, natural-cadence spoken units suitable for
// both cache lookup AND gapless Web Audio stitching.
export function splitSpeechUnits(text) {
  const cleaned = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  // Primary split at sentence endings keeping punctuation attached
  const sentences = cleaned.split(/(?<=[.!?؟!])\s+/u).map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const s of sentences) {
    if (s.length <= 150) {
      out.push(s);
      continue;
    }
    // Secondary split on Arabic/Latin clause boundaries for long sentences
    const clauses = s.split(/(?<=[،؛;:])\s+/u).map(c => c.trim()).filter(Boolean);
    let buf = '';
    for (const c of clauses) {
      if (buf && buf.length + 1 + c.length > 150) {
        out.push(buf);
        buf = c;
      } else {
        buf = buf ? `${buf} ${c}` : c;
      }
    }
    if (buf) out.push(buf);
  }
  return out;
}

// Stable 16-hex SHA-256 key prefix of normalized spoken text (browser + Node safe)
export async function speechUnitKey(text) {
  const norm = normalizeArabicSpeech(text);
  const bytes = new TextEncoder().encode(norm);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const arr = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 8; i++) hex += arr[i].toString(16).padStart(2, '0');
  return { key: hex, norm };
}
