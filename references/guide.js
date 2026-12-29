/* مستكشف الوثيقة — واجهة الفهرس الجديدة (references/)
   كل شيء هنا يُشتق من البيانات المضمّنة في الصفحة (#gd-data): المداخل الـ639 وعلاقاتها. لا شبكة، لا خادم.
   الحالة كلها في hash قابل للمشاركة: #t=move&cap=0&b=2&q=...&e=move-ت1&v=print&bk=annex&pg=110 */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var raw = $('gd-data'); if (!raw) return;
  var D = JSON.parse(raw.textContent);
  var CANON = 'https://ldsh-dksdl.github.io/wathiqa/';
  var KI = {}; D.K.forEach(function (k, i) { k.o = i; KI[k.k] = k; });
  var ENT = [], BY = {};
  var BOOKNAME = { document: 'الوثيقة', annex: 'الملحق', development: 'السجل' };
  var BOOKFULL = { document: 'الوثيقة الجامعة', annex: 'الملحق التنفيذي', development: 'سجل بناء المشروع' };
  var BOOKCOLOR = { document: 'doc', annex: 'annex', development: 'log' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s).normalize('NFKC').replace(/[ً-ْـ]/g, '').replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, function (x) { return String(x.charCodeAt(0) - 1632); }).replace(/[۰-۹]/g, function (x) { return String(x.charCodeAt(0) - 1776); }).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function cnt(n) { return n === 0 ? 'لا مدخل' : n === 1 ? 'مدخل واحد' : n === 2 ? 'مدخلان' : n <= 10 ? n + ' مداخل' : n + ' مدخلًا'; }
  function codeLabel(e) { return e.k === 'doc' ? 'ص ' + e.c : e.k === 'file' ? 'ملف ' + (+e.c) : e.c; }

  D.E.forEach(function (r, i) {
    var e = { i: i, k: r[0], c: r[1], t: r[2], r: r[3], o: r[4], b: r[5], p: r[6], s: D.PS[r[7]] };
    e.id = e.k + '-' + e.c; e.rel = D.R[e.id] || {};
    ENT.push(e); BY[e.id] = e;
  });
  // نص البحث: الرمز والعنوان والملاحظة ثم ما تحمله العلاقات (الإجراء، المخرج، الوصف، الغاية، القدرة، المحطة)
  ENT.forEach(function (e) {
    var x = e.rel.x || '';
    if (e.k === 'move') x += ' ' + D.CAP[e.rel.cap] + ' ' + D.BUN[e.rel.bun - 1];
    if (e.k === 'doc') x += ' ' + D.ST[e.rel.st][0];
    e.h = norm(e.c + ' ' + e.t + ' ' + e.o + ' ' + x); e.n = norm(e.t); e.cn = norm(e.c);
  });

  /* ——— الروابط: نفس قاعدة الفهرس القديم (داخل الموقع فقط) ——— */
  var ROOT = new URL('../', location.href);
  function dest(route) {
    var u = new URL(route, ROOT);
    if (['http:', 'https:', 'file:'].indexOf(u.protocol) < 0 || u.href.indexOf(ROOT.href) !== 0) throw Error('link');
    return u.href;
  }
  function openHref(e) { return dest(e.r.replace(/^index\.html#/, 'index.html#').replace(/^#/, 'index.html#')); }
  var PDF_EDITION = "213e01c82161b7528f453483af8eda0f206c6e17b2323c02fec9db637ef9c28f";
  var PDF_PAGE_MAP = Object.freeze({
  "83": {
    "page": 83,
    "title": "الحزم السبع"
  },
  "84": {
    "page": 85,
    "title": "ترتيب الحزم"
  },
  "85": {
    "page": 87,
    "title": "القسم 12: الحزم السبع"
  },
  "86": {
    "page": 89,
    "title": "ما تعنيه الحزم في النوافذ"
  },
  "87": {
    "page": 91,
    "title": "القسم 12: الحزم السبع"
  },
  "88": {
    "page": 93,
    "title": "القسم 12: الحزم السبع"
  },
  "89": {
    "page": 95,
    "title": "القسم 12: الحزم السبع"
  },
  "90": {
    "page": 97,
    "title": "القسم 12: الحزم السبع"
  },
  "91": {
    "page": 99,
    "title": "القسم 12: الحزم السبع"
  },
  "92": {
    "page": 101,
    "title": "القسم 12: الحزم السبع"
  },
  "93": {
    "page": 103,
    "title": "الحزم على الأنظمة الحاكمة"
  },
  "94": {
    "page": 104,
    "title": "الجهات ونصيب كل جهة"
  },
  "95": {
    "page": 106,
    "title": "العصب، ثم بقية الجهات"
  },
  "96": {
    "page": 107,
    "title": "ما نقوله ونسلّمه لكل جهة"
  },
  "97": {
    "page": 108,
    "title": "القسم 13: الجهات ونصيب كل جهة"
  },
  "98": {
    "page": 110,
    "title": "القسم 13: الجهات ونصيب كل جهة"
  },
  "99": {
    "page": 112,
    "title": "ما يتسلّمه صاحب القضية"
  },
  "100": {
    "page": 114,
    "title": "القسم 13: الجهات ونصيب كل جهة"
  },
  "101": {
    "page": 115,
    "title": "ما ينتجه المشروع"
  },
  "102": {
    "page": 116,
    "title": "ما يُعرض على الجهات"
  },
  "103": {
    "page": 117,
    "title": "المعرفة الإنسانية في صفحة واحدة"
  },
  "104": {
    "page": 118,
    "title": "التعلّم من المعرفة الإنسانية وتجارب العالم"
  },
  "105": {
    "page": 119,
    "title": "خريطة حيّة لتجارب العالم: أين يتغيّر الواقع؟"
  },
  "106": {
    "page": 120,
    "title": "القسم 16: التعلّم من تجارب العالم"
  },
  "107": {
    "page": 121,
    "title": "حقول المعرفة التي يُقارن بها"
  },
  "108": {
    "page": 122,
    "title": "التراث: اجتهاد بشري لا نص"
  },
  "109": {
    "page": 123,
    "title": "هكذا نضجت الفكرة"
  },
  "110": {
    "page": 124,
    "title": "القسم 20: هكذا نضجت الفكرة"
  },
  "111": {
    "page": 125,
    "title": "أسئلة مفتوحة يُعمل عليها"
  },
  "112": {
    "page": 126,
    "title": "عن المفاهيم وموضع المشروع"
  },
  "113": {
    "page": 127,
    "title": "قاموس مبسّط"
  },
  "114": {
    "page": 128,
    "title": "قاموس مبسّط"
  },
  "115": {
    "page": 129,
    "title": "مثالان يوضّحان الطريقة"
  },
  "116": {
    "page": 130,
    "title": "مثالان يوضّحان الطريقة"
  },
  "117": {
    "page": 131,
    "title": "مشاركة محلية في قرار خدمي"
  },
  "118": {
    "page": 132,
    "title": "أين تجد المشروع ووثائقه"
  }
});
  function pdfMeta(book,page){var n=Number(page),m=book==='document'?PDF_PAGE_MAP[n]:null;return m?{page:m.page,title:m.title,version:PDF_EDITION}:{page:n,title:'',version:book==='document'?PDF_EDITION:''};}
  function pdfHref(book,page){var m=pdfMeta(book,page);return dest(D.B[book][2]+'#page='+m.page);}
  function pdfAttrs(book,page){var m=pdfMeta(book,page);return ' data-pdf-book="'+esc(book)+'" data-pdf-logical-page="'+esc(page)+'" data-pdf-page="'+m.page+'" data-pdf-title="'+esc(m.title)+'" data-pdf-edition="'+esc(m.version)+'"';}
  function traceOf(e) { return e.k === 'move' ? BY['trace-' + e.c] : null; }

  /* ——— الحالة ↔ hash ——— */
  var S = { v: 'browse', t: '', q: '', cap: '', b: '', a: '', p: '', x: '', e: '', bk: 'document', pg: '' };
  var KEYS = ['v', 't', 'q', 'cap', 'b', 'a', 'p', 'x', 'e', 'bk', 'pg'];
  function parseHash() {
    var o = {}; location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var i = kv.indexOf('='); if (i < 1) return;
      try { o[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (err) { /* قيمة تالفة: تُتجاهل */ }
    }); return o;
  }
  function fromHash() {
    var o = parseHash(); KEYS.forEach(function (k) { S[k] = o[k] != null ? o[k] : (k === 'v' ? 'browse' : k === 'bk' ? 'document' : ''); });
    if (['browse', 'grid', 'print', 'audit'].indexOf(S.v) < 0) S.v = 'browse';
    if (S.t && !KI[S.t]) S.t = '';
    if (!D.B[S.bk]) S.bk = 'document';
  }
  function toHash() {
    var p = []; KEYS.forEach(function (k) {
      var v = S[k]; if (!v || (k === 'v' && v === 'browse') || (k === 'bk' && v === 'document' && S.v !== 'print')) return;
      p.push(k + '=' + encodeURIComponent(v));
    }); return p.length ? '#' + p.join('&') : location.pathname + location.search;
  }
  function go(patch, replace) {
    Object.keys(patch).forEach(function (k) { S[k] = patch[k]; });
    var h = toHash();
    if (replace) { try { history.replaceState(null, '', h); } catch (err) { /* بعض الإطارات تمنعها */ } render(); }
    else { if (h === (location.hash || location.pathname + location.search)) render(); else location.hash = h.charAt(0) === '#' ? h : ''; if (h.charAt(0) !== '#') render(); }
  }
  window.addEventListener('hashchange', function () { var m = location.hash === '#main'; if (m) return; fromHash(); render(); });

  /* ——— التصفية ——— */
  function facetsOn() { return !!(S.cap !== '' || S.b || S.a || S.p || S.x); }
  var moveSet = null;
  function computeMoveSet() {
    if (!facetsOn()) { moveSet = null; return; }
    moveSet = {};
    ENT.forEach(function (e) {
      if (e.k !== 'move') return; var r = e.rel;
      if (S.cap !== '' && r.cap !== +S.cap) return;
      if (S.b && r.bun !== +S.b) return;
      if (S.a && r.a.indexOf(S.a) < 0) return;
      if (S.p && !r.p.some(function (z) { return z[0] === S.p; })) return;
      if (S.x === 'nopath' && r.p.length) return;
      if (S.x === 'noactor' && r.a.length) return;
      moveSet[e.c] = 1;
    });
  }
  function anyIn(list) { return (list || []).some(function (m) { return moveSet[m]; }); }
  function passFacets(e) {
    if (!moveSet) return true; var r = e.rel;
    switch (e.k) {
      case 'move': return !!moveSet[e.c];
      case 'trace': return !!moveSet[r.mv];
      case 'work': return anyIn(r.mv);
      case 'tool': return r.wk.some(function (w) { var x = D.R['work-' + w]; return x && anyIn(x.mv); });
      case 'actor': return S.a ? e.c === S.a : anyIn(r.mv);
      case 'path': return S.p ? e.c === S.p : anyIn(r.main) || anyIn(r.sup);
      default: return false;
    }
  }
  /* المداخل المباشرة بحسب وصف الإجراء. تبقى الأعمال المرتبطة في رتبة تالية. */
  var appeals = ['move-ش21','move-ش12','move-ش14','move-ش22','move-ش23'];
  var oversight = ['move-ن4','move-ش27','move-ش26','move-ج5'];
  var SECTOR_SYNONYMS = {
    'توظيف الخريجين': ['move-خ6', 'move-خ7', 'move-خ8', 'move-ف5', 'move-ف7', 'move-س1', 'move-س2', 'move-س4', 'move-س5', 'actor-Z', 'path-مس03'],
    'تشغيل الشباب': ['move-خ6', 'move-ف5', 'move-ف7', 'actor-Z', 'path-مس03'],
    'النافذه الواحده': ['move-ف16','move-ف17','move-ف18','move-خ12'],
    'تحويل الشكاوي': appeals,
    'احاله الشكاوي': appeals,
    'هدر التدريب': ['move-غ11','move-ف9','move-ف2','actor-T'],
    'تحديد المواعيد': ['move-خ11','move-ش14','move-ف21','move-خ27'],
    'الرقابه البشريه': oversight,
    'الاشراف البشري': oversight,
    'المراجعه البشريه': oversight
  };
  function collectSynonyms(q) {
    var syn = {};
    if (!q) return syn;
    Object.keys(SECTOR_SYNONYMS).forEach(function (phrase) {
      if ((' ' + q + ' ').indexOf(' ' + phrase + ' ') > -1 ||
          (q.length >= 5 && phrase.indexOf(q) > -1 && q !== 'البشري' && q !== 'البشريه')) {
        SECTOR_SYNONYMS[phrase].forEach(function (id) { syn[id] = 1; });
      }
    });
    return syn;
  }
  function score(e, q, words, syn) {
    if (!q) return 1;
    if (e.cn === q) return 1000;
    var s = 0, matchedSyn = false;
    if (syn && syn[e.id]) { s += 450; matchedSyn = true; }
    if (syn && e.k === 'work' && e.rel && Array.isArray(e.rel.mv) && e.rel.mv.some(function (m) { return syn['move-' + m]; })) { s += 150; matchedSyn = true; }
    if (syn && e.k === 'trace' && e.rel && e.rel.mv && syn['move-' + e.rel.mv]) { s += 150; matchedSyn = true; }
    if (e.cn.indexOf(q) === 0) s += 200;
    if (e.n.indexOf(q) > -1) s += 100;
    var all = true;
    words.forEach(function (w) { if (e.h.indexOf(w) < 0) all = false; else s += e.n.indexOf(w) > -1 ? 10 : 2; });
    if (!all && !matchedSyn) return 0;
    return s || 1;
  }
  /* «ص20» صفحة من الوثيقة، و«ملف 3» أو «ملف-3» ملف من سجل البناء: اختصاران يعرفهما القارئ من الكتاب */
  function alias(q) {
    var m = q.match(/^ص\s*(\d{1,3})$/); if (m) return { q: m[1], k: 'doc' };
    m = q.match(/^ملف[\s-]*(\d{1,2})$/); if (m) return { q: ('0' + m[1]).slice(-2), k: 'file' };
    return { q: q, k: '' };
  }
  function filtered(ignoreType) {
    var al = alias(norm(S.q).slice(0, 120)), q = al.q, words = q.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
    var syn = al.k ? {} : collectSynonyms(q);
    var out = [];
    ENT.forEach(function (e) {
      if (al.k && (e.k !== al.k || e.cn !== q)) return;
      if (!ignoreType && S.t && e.k !== S.t) return;
      if (!passFacets(e)) return;
      var s = score(e, q, words, syn); if (s > 0) out.push([s, e]);
    });
    if (q) out.sort(function (a, b) { return b[0] - a[0] || a[1].i - b[1].i; });
    return out.map(function (x) { return x[1]; });
  }

  /* ——— مكوّنات ——— */
  var LIM = 40, GLIM = 5;
  function meta(e) {
    var r = e.rel;
    switch (e.k) {
      case 'move': return D.CAP[r.cap] + ' · الحزمة ' + r.bun + ' — ' + D.BUN[r.bun - 1];
      case 'work': return (r.lv ? r.lv + ' · ' : '') + r.mv.length + ' حركات · ' + r.tl.length + ' أدوات';
      case 'tool': return 'تذكرها ' + r.wk.length + ' أعمال';
      case 'actor': return r.mv.length + ' حركة';
      case 'path': return r.main.length + ' رئيسية · ' + r.sup.length + ' داعمة';
      case 'doc': return D.ST[r.st][0];
      case 'trace': return e.o;
      default: return e.o;
    }
  }
  function actions(e) {
    var h = '<a class="gd-go" href="' + esc(openHref(e)) + '">افتح الموضع</a>';
    var t = traceOf(e); if (t) h += '<a href="' + esc(openHref(t)) + '">كيف بُني</a>';
    var pm=pdfMeta(e.b,e.p); h += '<a' + pdfAttrs(e.b,e.p) + ' href="' + esc(pdfHref(e.b,e.p)) + '" title="' + esc(pm.title||e.s) + '">' + BOOKNAME[e.b] + ' ص' + e.p + '</a>';
    return h;
  }
  function row(e) {
    return '<article class="gd-row" data-k="' + e.k + '"><div class="gd-main"><h3><a data-e="' + esc(e.id) + '" href="#e=' + encodeURIComponent(e.id) + '"><span class="gd-code">' + esc(codeLabel(e)) + '</span>' + esc(e.t) + '</a></h3>'
      + '<p>' + esc(meta(e)) + '</p></div><div class="gd-acts">' + actions(e) + '<a class="gd-rel" data-e="' + esc(e.id) + '" href="#e=' + encodeURIComponent(e.id) + '">العلاقات</a><button type="button" class="atlas-map-direct" data-map-e="' + esc(e.id) + '" aria-haspopup="dialog">خريطة العلاقات</button></div></article>';
  }
  function chip(id, suffix) {
    var e = BY[id]; if (!e) return '';
    return '<li><a class="gd-chip" data-k="' + e.k + '" data-e="' + esc(id) + '" href="#e=' + encodeURIComponent(id) + '"><b>' + esc(codeLabel(e)) + '</b><span>' + esc(e.t) + '</span>' + (suffix ? '<em>' + esc(suffix) + '</em>' : '') + '</a></li>';
  }
  function group(title, items, cap) {
    if (!items.length) return '';
    cap = cap || 10;
    var lis = items.map(function (h, i) { return h.replace('<li>', i >= cap ? '<li class="gd-more">' : '<li>'); }).join('');
    return '<section class="gd-rg"><h4>' + esc(title) + ' <small>' + items.length + '</small></h4><ul>' + lis + '</ul>'
      + (items.length > cap ? '<button type="button" class="gd-expand">عرض الكل (' + items.length + ')</button>' : '') + '</section>';
  }
  function chips(kind, codes, suffixFn) { return codes.map(function (c) { return chip(kind + '-' + c, suffixFn ? suffixFn(c) : ''); }).filter(Boolean); }

  /* ——— لوحة العلاقات ——— */
  function printTable(e) {
    var rows = [[e.b, e.p, e.k === 'trace' ? 'سجل البناء' : KI[e.k].s, e.s]], t = traceOf(e);
    if (t) rows.push([t.b, t.p, 'تتبّعها', t.s]);
    return '<section class="gd-rg"><h4>مواضعها في الكتب <small>نسخة مراجعة</small></h4><ul class="gd-books">' + rows.map(function (r) {
      var pm=pdfMeta(r[0],r[1]); return '<li><a' + pdfAttrs(r[0],r[1]) + ' href="' + esc(pdfHref(r[0],r[1])) + '" title="' + esc(pm.title||r[3]) + '"><b>' + BOOKFULL[r[0]] + '</b><span>ص ' + r[1] + '</span><em>' + esc(r[2]) + '</em></a></li>';
    }).join('') + '</ul><p class="gd-fine">' + esc(e.s) + '.</p></section>';
  }
  function capBadge(i) { return '<span class="gd-cap" data-c="' + i + '"><i></i>' + esc(D.CAP[i]) + '</span>'; }
  function detail(e) {
    var r = e.rel, k = KI[e.k], h = '', body = '';
    h += '<div class="gd-dhead" data-bk="' + k.bk + '"><span class="gd-kind">' + esc(k.s) + '</span><span class="gd-code big">' + esc(codeLabel(e)) + '</span></div>';
    h += '<h2 id="gd-dt" tabindex="-1">' + esc(e.t) + '</h2>';
    if (e.k === 'move') {
      h += '<div class="gd-badges">' + capBadge(r.cap) + '<span class="gd-bun">الحزمة ' + r.bun + ' — ' + esc(D.BUN[r.bun - 1]) + '</span></div>';
      if (r.x) h += '<p class="gd-x"><b>الإجراء:</b> ' + esc(r.x) + '</p>';
      body += group('العمل الذي ينفّذها', chips('work', r.w));
      body += group('تعتمد على', chips('move', r.d));
      body += group('تعتمد عليها', chips('move', r.by));
      body += group('الأطراف', chips('actor', r.a));
      body += group('مسارات الحياة', r.p.map(function (z) { return chip('path-' + z[0], z[1] === 'm' ? 'رئيسية' : 'داعمة'); }));
      var same = ENT.filter(function (x) { return x.k === 'move' && x.rel.cap === r.cap && x.rel.bun === r.bun; }).length;
      body += '<p class="gd-same"><a href="#t=move&cap=' + r.cap + '&b=' + r.bun + '">كل حركات «' + esc(D.CAP[r.cap]) + '» في الحزمة ' + r.bun + ' (' + same + ')</a></p>';
    } else if (e.k === 'work') {
      if (r.lv) h += '<div class="gd-badges"><span class="gd-bun">المستوى: ' + esc(r.lv) + '</span></div>';
      if (r.x) h += '<p class="gd-x"><b>المخرج:</b> ' + esc(r.x) + '</p>';
      body += group('الحركات التي ينفّذها', chips('move', r.mv));
      body += group('الأدوات', chips('tool', r.tl));
    } else if (e.k === 'tool') {
      if (r.x) h += '<p class="gd-x">' + esc(r.x) + '</p>';
      body += group('تذكرها هذه الأعمال', chips('work', r.wk));
      body += group('مرجعها من الحركات', chips('move', r.rm));
      body += group('مرجعها من الأعمال', chips('work', r.rw));
    } else if (e.k === 'actor') {
      if (r.x) h += '<p class="gd-x">' + esc(r.x) + '</p>';
      var by = D.CAP.map(function () { return []; });
      r.mv.forEach(function (c) { var m = D.R['move-' + c]; if (m) by[m.cap].push(c); });
      h += '<div class="gd-capbar" role="img" aria-label="' + esc(D.CAP.map(function (n, i) { return n + ' ' + by[i].length; }).join('، ')) + '">' + by.map(function (l, i) { return l.length ? '<i data-c="' + i + '" style="flex:' + l.length + '" title="' + esc(D.CAP[i] + ': ' + l.length) + '"></i>' : ''; }).join('') + '</div>';
      by.forEach(function (l, i) { body += group(D.CAP[i], chips('move', l), 8); });
    } else if (e.k === 'path') {
      if (r.x) h += '<p class="gd-x"><b>الغاية:</b> ' + esc(r.x) + '</p>';
      if (r.cd) h += '<p class="gd-x"><b>الشرط:</b> ' + esc(r.cd) + '</p>';
      body += group('حركات رئيسية', chips('move', r.main));
      body += group('حركات داعمة', chips('move', r.sup));
    } else if (e.k === 'doc') {
      var st = D.ST[r.st], n = +e.c;
      h += '<p class="gd-x"><b>المحطة:</b> ' + esc(st[0]) + ' (ص ' + st[1] + '–' + st[2] + ')</p>';
      var near = []; if (BY['doc-' + (n - 1)]) near.push(chip('doc-' + (n - 1), 'السابقة')); if (BY['doc-' + (n + 1)]) near.push(chip('doc-' + (n + 1), 'التالية'));
      body += group('الصفحتان المجاورتان', near);
    } else if (e.k === 'trace') {
      h += '<p class="gd-x">' + esc(e.o) + '</p>';
      body += group('الحركة', chips('move', [r.mv]));
    } else if (e.k === 'file') {
      var m = +e.c, nb = []; if (BY['file-' + ('0' + (m - 1)).slice(-2)] && m > 1) nb.push(chip('file-' + ('0' + (m - 1)).slice(-2), 'السابق')); if (BY['file-' + ('0' + (m + 1)).slice(-2)]) nb.push(chip('file-' + ('0' + (m + 1)).slice(-2), 'التالي'));
      h += '<p class="gd-x">' + esc(e.o) + '</p>'; body += group('الملفان المجاوران', nb);
    }
    var acts = '<div class="gd-dacts"><a class="gd-go" href="' + esc(openHref(e)) + '">افتح الموضع</a>';
    var t = traceOf(e); if (t) acts += '<a href="' + esc(openHref(t)) + '">كيف بُني</a>';
    acts += '<button type="button" data-copy="link">نسخ الرابط</button><button type="button" data-copy="cite">نسخ الإحالة</button><button type="button" data-copy="here">رابط هذه الصفحة</button></div><div class="gd-copied" id="gd-copied" role="status" aria-live="polite"></div>';
    return h + acts + body + printTable(e);
  }
  function citation(e) {
    var b = e.b === 'document' ? BOOKFULL.document : BOOKFULL.document + ' — ' + BOOKFULL[e.b];
    return b + ' (نسخة مراجعة غير معتمدة)، ص ' + e.p + ': ' + KI[e.k].s + ' ' + codeLabel(e) + ' «' + e.t + '». ' + CANON + e.r;
  }
  function copyText(text, msg) {
    var note = $('gd-copied');
    function ok() { if (note) note.textContent = msg; }
    function fail() { if (note) { note.innerHTML = '<label>انسخ يدويًا: <input readonly dir="ltr" value="' + esc(text) + '"></label>'; var i = note.querySelector('input'); i.focus(); i.select(); } }
    try { navigator.clipboard.writeText(text).then(ok, fail); } catch (err) { fail(); }
  }

  /* ——— العرض ——— */
  var lastFocus = null;
  function renderSide() {
    var side = $('gd-side'), e = S.e && BY[S.e];
    if (!e) {
      var was = !side.hidden; side.removeAttribute('data-open'); side.hidden = true; document.documentElement.classList.remove('gd-lock');
      if (was && lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (err) { /* ok */ } }
      lastFocus = null; atlasMapSync(null); return;
    }
    var wasHidden = side.hidden || side.getAttribute('data-id') !== e.id;
    side.hidden = false; side.setAttribute('data-open', '1'); side.setAttribute('data-id', e.id);
    $('gd-sbody').innerHTML = detail(e);
    document.documentElement.classList.add('gd-lock');
    if (wasHidden) { var t = $('gd-dt'); if (t) { try { t.focus({ preventScroll: true }); } catch (err) { /* ok */ } } $('gd-sbody').scrollTop = 0; }
    atlasMapSync(e);
  }
  function tilesHtml(all) {
    var c = {}; ENT.forEach(function (e) { c[e.k] = (c[e.k] || 0) + 1; });
    return '<div class="gd-tiles">' + D.K.map(function (k) {
      return '<a class="gd-tile" data-bk="' + k.bk + '" href="#t=' + k.k + '"><b>' + esc(k.p) + '</b><span class="n">' + c[k.k] + '</span><span class="q">' + esc(k.q) + '</span></a>';
    }).join('') + '</div>';
  }
  function renderBrowse() {
    computeMoveSet();
    var all = filtered(true), res = S.t ? all.filter(function (e) { return e.k === S.t; }) : all;
    var c = {}; all.forEach(function (e) { c[e.k] = (c[e.k] || 0) + 1; });
    var chipsEl = $('gd-types');
    chipsEl.innerHTML = '<button type="button" data-t="" aria-pressed="' + (!S.t) + '">الكل <small>' + all.length + '</small></button>' + D.K.map(function (k) {
      return '<button type="button" data-t="' + k.k + '" data-bk="' + k.bk + '" aria-pressed="' + (S.t === k.k) + '">' + esc(k.p) + ' <small>' + (c[k.k] || 0) + '</small></button>';
    }).join('');
    // التصفية
    $('gd-cap').value = S.cap; $('gd-bun').value = S.b; $('gd-act').value = S.a; $('gd-path').value = S.p;
    var fx = $('gd-facets'); if (facetsOn()) fx.open = true;
    $('gd-xnote').textContent = S.x === 'nopath' ? 'تُعرض الحركات التي لا تقع في أي مسار حياة.' : S.x === 'noactor' ? 'تُعرض الحركات التي لا طرف لها في بيانات الملحق.' : '';
    $('gd-clear').hidden = !(facetsOn() || S.q || S.t);
    var list = $('gd-list'), more = $('gd-more'), tiles = !S.q && !S.t && !facetsOn();
    $('gd-count').textContent = tiles ? 'اختر نوعًا من الأنواع الثمانية، أو اكتب في خانة البحث.' : (res.length ? cnt(res.length) : 'لا مدخل مطابق');
    $('gd-csv').hidden = tiles || !res.length;
    more.hidden = true;
    if (tiles) { list.innerHTML = tilesHtml(); return; }
    if (!res.length) { list.innerHTML = '<p class="gd-empty">لا مدخل مطابق. جرّب الرمز أو جزءًا من العنوان، أو امسح التصفية.</p>'; return; }
    if (S.t) {
      list.innerHTML = res.slice(0, LIM).map(row).join(''); more.hidden = res.length <= LIM; more.textContent = 'عرض مزيد (' + (res.length - LIM) + ')';
      more.onclick = function () { LIM += 40; renderBrowse(); };
    } else {
      list.innerHTML = D.K.map(function (k) {
        var g = res.filter(function (e) { return e.k === k.k; }); if (!g.length) return '';
        var lim = k.k === 'trace' ? 3 : GLIM;
        return '<section class="gd-grp" data-bk="' + k.bk + '"><h3>' + esc(k.p) + ' <small>' + g.length + '</small></h3>' + g.slice(0, lim).map(row).join('')
          + (g.length > lim ? '<a class="gd-all" href="#t=' + k.k + toQuery() + '">عرض كل ' + esc(k.p) + ' (' + g.length + ')</a>' : '') + '</section>';
      }).join('');
    }
  }
  function toQuery() { var p = []; ['q', 'cap', 'b', 'a', 'p', 'x'].forEach(function (k) { if (S[k] !== '') p.push('&' + k + '=' + encodeURIComponent(S[k])); }); return p.join(''); }

  function renderGrid() {
    var cells = D.CAP.map(function () { return D.BUN.map(function () { return 0; }); });
    ENT.forEach(function (e) { if (e.k === 'move') cells[e.rel.cap][e.rel.bun - 1]++; });
    var colT = D.BUN.map(function (_, j) { return cells.reduce(function (s, r) { return s + r[j]; }, 0); }), tot = colT.reduce(function (a, b) { return a + b; }, 0);
    var h = '<div class="gd-scroll"><table class="gd-grid"><caption class="sr">عدد الحركات بحسب القدرة (صفوف) والحزمة (أعمدة)</caption><thead><tr><td></td>' + D.BUN.map(function (n, j) { return '<th scope="col"><a href="#t=move&b=' + (j + 1) + '"><b>' + (j + 1) + '</b><span>' + esc(n) + '</span></a></th>'; }).join('') + '<th scope="col" class="tot">المجموع</th></tr></thead><tbody>';
    D.CAP.forEach(function (c, i) {
      var rt = cells[i].reduce(function (a, b) { return a + b; }, 0);
      h += '<tr><th scope="row"><a href="#t=move&cap=' + i + '"><span class="gd-cap" data-c="' + i + '"><i></i>' + esc(c) + '</span></a></th>' + cells[i].map(function (n, j) {
        var op = Math.min(1, n / 25);
        return n ? '<td><a class="gd-cell" style="--o:' + op.toFixed(2) + '" href="#t=move&cap=' + i + '&b=' + (j + 1) + '" aria-label="' + esc(c + '، الحزمة ' + (j + 1) + ': ' + n + ' حركة') + '">' + n + '</a></td>' : '<td><span class="gd-cell zero" aria-label="' + esc(c + '، الحزمة ' + (j + 1) + ': لا حركة') + '">0</span></td>';
      }).join('') + '<td class="tot">' + rt + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><th scope="row">المجموع</th>' + colT.map(function (n) { return '<td class="tot">' + n + '</td>'; }).join('') + '<td class="tot">' + tot + '</td></tr></tfoot></table></div>'
      + '<p class="gd-fine">كل حركة تنتمي إلى قدرة واحدة وحزمة واحدة. الخلية التي فيها 0 تعني أنه لا توجد حركة مسجّلة هناك.</p>';
    $('gd-grid-box').innerHTML = h;
  }

  function renderPrint() {
    var b = D.B[S.bk], sel = $('gd-bk'); sel.value = S.bk; var pg = $('gd-pg'); pg.max = b[1]; pg.value = S.pg;
    $('gd-bk-note').textContent = b[0] + ': ' + b[1] + ' صفحة.';
    var box = $('gd-print-res'), n = parseInt(S.pg, 10);
    if (!S.pg) { box.innerHTML = ''; return; }
    if (!(n >= 1 && n <= b[1])) { box.innerHTML = '<p class="gd-empty">رقم الصفحة خارج النطاق: من 1 إلى ' + b[1] + '.</p>'; return; }
    var on = ENT.filter(function (e) { return e.b === S.bk && e.p === n; });
    var pm=pdfMeta(S.bk,n); var h = '<h3 class="gd-ph">' + esc(b[0]) + ' — ص ' + n + ' <a' + pdfAttrs(S.bk,n) + ' href="' + esc(pdfHref(S.bk,n)) + '" title="' + esc(pm.title||b[0]+' — ص '+n) + '">افتح الصفحة في PDF</a></h3>';
    if (on.length) { h += '<p class="gd-count">' + cnt(on.length) + ' في هذه الصفحة</p>' + on.map(row).join(''); }
    else {
      var prev = null, next = null;
      ENT.forEach(function (e) { if (e.b !== S.bk) return; if (e.p < n && (!prev || e.p > prev.p)) prev = e; if (e.p > n && (!next || e.p < next.p)) next = e; });
      h += '<p class="gd-empty">لا مدخل في هذه الصفحة. أقرب المداخل:</p>' + (prev ? '<p class="gd-near">قبلها (ص ' + prev.p + ')</p>' + ENT.filter(function (e) { return e.b === S.bk && e.p === prev.p; }).map(row).join('') : '')
        + (next ? '<p class="gd-near">بعدها (ص ' + next.p + ')</p>' + ENT.filter(function (e) { return e.b === S.bk && e.p === next.p; }).map(row).join('') : '');
    }
    box.innerHTML = h + '<p class="gd-fine">أرقام الصفحات لنسخة المراجعة المعروضة في المكتبة، وقد تتغير عند اعتماد الطباعة.</p>';
  }

  function renderAudit() {
    var mv = ENT.filter(function (e) { return e.k === 'move'; }), wk = ENT.filter(function (e) { return e.k === 'work'; }), tl = ENT.filter(function (e) { return e.k === 'tool'; });
    var rows = [
      ['مداخل لها موضع على الشاشة', ENT.filter(function (e) { return !!e.r; }).length, ENT.length, ''],
      ['مداخل لها صفحة في كتاب (نسخة مراجعة)', ENT.filter(function (e) { return e.b && e.p; }).length, ENT.length, ''],
      ['حركات لها تتبّع في سجل البناء', mv.filter(function (e) { return traceOf(e); }).length, mv.length, ''],
      ['حركات يربطها الملحق بعمل', mv.filter(function (e) { return e.rel.w.length; }).length, mv.length, ''],
      ['حركات لها طرف مسمّى', mv.filter(function (e) { return e.rel.a.length; }).length, mv.length, '#t=move&x=noactor'],
      ['حركات تقع في مسار من مسارات الحياة السبعة', mv.filter(function (e) { return e.rel.p.length; }).length, mv.length, '#t=move&x=nopath'],
      ['أدوات تذكرها الأعمال', tl.filter(function (e) { return e.rel.wk.length; }).length, tl.length, '']
    ];
    var h = '<div class="gd-scroll"><table class="gd-audit"><thead><tr><th scope="col">العلاقة</th><th scope="col">لها</th><th scope="col">من</th><th scope="col"></th></tr></thead><tbody>' + rows.map(function (r) {
      var rest = r[2] - r[1];
      return '<tr class="' + (rest ? 'part' : 'full') + '"><th scope="row">' + esc(r[0]) + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + (rest ? (r[3] ? '<a href="' + r[3] + '">اعرض الباقي (' + rest + ')</a>' : '') : '<span class="ok">كاملة</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    var lv = {}; wk.forEach(function (e) { var l = e.rel.lv || 'غير مذكور'; lv[l] = (lv[l] || 0) + 1; });
    h += '<p class="gd-x"><b>مستوى الأعمال في الملحق:</b> ' + Object.keys(lv).map(function (l) { return esc(l) + ' ' + lv[l]; }).join(' · ') + '.</p>';
    h += '<p class="gd-fine">أرقام من بيانات الملحق والفهرس وقت البناء. تعدّ الصلات الموجودة ولا تحكم على جودة المضمون.</p>';
    $('gd-audit-box').innerHTML = h;
  }

  function csv() {
    var res = (function () { computeMoveSet(); return filtered(false); })();
    var rows = [['النوع', 'الرمز', 'العنوان', 'ملاحظة', 'الرابط', 'الكتاب', 'الصفحة']].concat(res.map(function (e) { return [KI[e.k].s, e.c, e.t, e.o, CANON + e.r, BOOKFULL[e.b], e.p]; }));
    var txt = '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'دليل-المعرفة-والمراجع.csv';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (err) { $('gd-count').textContent = 'تعذّر التنزيل في هذا المتصفح.'; }
  }

  function renderTabs() {
    ['browse', 'grid', 'print', 'audit'].forEach(function (v) {
      var t = $('t-' + v), on = S.v === v; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('v-' + v).hidden = !on;
    });
  }
  var lastVK = null;
  function render() {
    renderTabs();
    var vk = [S.v, S.t, S.q, S.cap, S.b, S.a, S.p, S.x, S.bk, S.pg, LIM].join('|');
    if (vk !== lastVK) {
      if (S.v === 'browse') renderBrowse(); else if (S.v === 'grid') renderGrid(); else if (S.v === 'print') renderPrint(); else renderAudit();
      lastVK = vk;
    }
    renderSide();
    var q = $('gd-q'); if (document.activeElement !== q) q.value = S.q;
    document.title = (S.e && BY[S.e] ? BY[S.e].t + ' — ' : '') + 'مستكشف الوثيقة | الوثيقة الجامعة';
  }

  /* ——— ربط الأحداث ——— */
  function fill(sel, items) { sel.insertAdjacentHTML('beforeend', items.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>'; }).join('')); }
  fill($('gd-cap'), D.CAP.map(function (c, i) { return [i, c]; }));
  fill($('gd-bun'), D.BUN.map(function (c, i) { return [i + 1, (i + 1) + ' — ' + c]; }));
  fill($('gd-act'), ENT.filter(function (e) { return e.k === 'actor'; }).map(function (e) { return [e.c, e.t]; }));
  fill($('gd-path'), ENT.filter(function (e) { return e.k === 'path'; }).map(function (e) { return [e.c, e.t]; }));
  fill($('gd-bk'), ['document', 'annex', 'development'].map(function (b) { return [b, D.B[b][0] + ' (' + D.B[b][1] + ' صفحة)']; }));

  var qTimer;
  $('gd-q').addEventListener('input', function () { var v = this.value; clearTimeout(qTimer); qTimer = setTimeout(function () { LIM = 40; go({ q: v.slice(0, 120), e: S.e }, true); }, 120); });
  $('gd-form').addEventListener('submit', function (ev) { ev.preventDefault(); });
  $('gd-types').addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; LIM = 40; go({ t: b.dataset.t }); });
  [['gd-cap', 'cap'], ['gd-bun', 'b'], ['gd-act', 'a'], ['gd-path', 'p']].forEach(function (p) { $(p[0]).addEventListener('change', function () { var o = { x: '' }; o[p[1]] = this.value; LIM = 40; go(o); }); });
  $('gd-clear').addEventListener('click', function () { LIM = 40; go({ q: '', t: '', cap: '', b: '', a: '', p: '', x: '' }); });
  $('gd-csv').addEventListener('click', csv);
  $('gd-tabs').addEventListener('click', function (ev) { var b = ev.target.closest('[role=tab]'); if (b) go({ v: b.dataset.v, e: '' }); });
  $('gd-tabs').addEventListener('keydown', function (ev) {
    var order = ['browse', 'grid', 'print', 'audit'], i = order.indexOf(S.v), n = ev.key === 'ArrowLeft' ? 1 : ev.key === 'ArrowRight' ? -1 : 0; // اتجاه RTL
    if (!n) return; ev.preventDefault(); i = (i + n + order.length) % order.length; go({ v: order[i], e: '' }); $('t-' + order[i]).focus();
  });
  $('gd-printform').addEventListener('submit', function (ev) { ev.preventDefault(); go({ bk: $('gd-bk').value, pg: $('gd-pg').value }); });
  $('gd-bk').addEventListener('change', function () { go({ bk: this.value }, true); });
  $('gd-close').addEventListener('click', function () { go({ e: '' }); });
  document.addEventListener('click', function (ev) {
    var mb=ev.target.closest && ev.target.closest('button[data-map-e]');if(mb&&BY[mb.dataset.mapE]){ev.preventDefault();atlasMapPending=mb.dataset.mapE;if(!S.e)lastFocus=mb;go({e:atlasMapPending});return;}
    var a = ev.target.closest && ev.target.closest('a[data-e]');
    if (!a || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault(); if (!S.e) lastFocus = a; go({ e: a.dataset.e });
  });
  $('gd-side').addEventListener('click', function (ev) {
    var x = ev.target.closest('.gd-expand'); if (x) { x.parentNode.classList.add('open'); x.remove(); return; }
    var c = ev.target.closest('[data-copy]'); if (!c || !S.e || !BY[S.e]) return; var e = BY[S.e], w = c.dataset.copy;
    if (w === 'link') copyText(CANON + e.r, 'نُسخ رابط الموضع.');
    else if (w === 'cite') copyText(citation(e), 'نُسخت الإحالة.');
    else copyText(new URL('#e=' + encodeURIComponent(e.id), location.href.split('#')[0]).href, 'نُسخ رابط هذه الصفحة من الدليل.');
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && S.e && !(atlasMapDialog && atlasMapDialog.open) && !document.querySelector('.sx-dlg[data-open]') && !document.querySelector('.sx-menu[data-open]')) { go({ e: '' }); } });

  /* ——— الإحالات القديمة: ?q= و?id= (روابط QR المطبوعة). السلوك كالصفحة القديمة، وsource-map.json يبقى مصدرها الوحيد ——— */
  function legacy() {
    var P = new URLSearchParams(location.search), id = P.get('id');
    if (P.has('q') && !parseHash().q) S.q = P.get('q').slice(0, 120);
    if (!id) return;
    var box = $('gd-specific'); box.hidden = false;
    function el(t, x) { var n = document.createElement(t); n.textContent = x; return n; }
    function head() { box.replaceChildren(el('h2', 'الموضع المرجعي المطلوب')); }
    head(); box.append(el('p', 'جارٍ التحقق من معرّف المصدر…'));
    fetch('source-map.json').then(function (r) { if (!r.ok) throw Error('load'); return r.json(); }).then(function (m) {
      head();
      if (!Object.prototype.hasOwnProperty.call(m, id)) {
        if (id === 'role-ت1-E:1') {
          var alt = el('a', 'افتح الحركة ت1 في سياق الطرف E'); alt.href = dest('annex/#move=%D8%AA1&actor=E');
          box.append(el('p', 'الموضع المرجعي القديم غير متاح. يمكنك متابعة القراءة من الحركة والطرف المرتبط بها.'), alt);
          return;
        }
        box.append(el('p', 'هذا المعرّف غير موجود في الفهرس الحالي. استخدم البحث أدناه.')); return;
      }
      var a = el('a', 'افتح المصدر المحدد'); a.href = dest(m[id]); box.append(el('p', id), a);
      var mm = id.replace(/:\d+$/, '').match(/^([a-z]+)-(.+)$/);
      var ent = mm && (BY[mm[0]] || (mm[1] === 'file' ? BY['file-' + ('0' + mm[2]).slice(-2)] : null));
      if (ent) { var rel = el('a', 'علاقات هذا الموضع في الدليل'); rel.href = '#e=' + encodeURIComponent(ent.id); rel.dataset.e = ent.id; rel.className = 'gd-second'; box.append(rel); }
    }).catch(function () { head(); box.append(el('p', 'تعذّر تحميل خريطة المصادر. استخدم الفهرس أدناه.')); });
  }

  /* Samia: optional visual lens of existing rendered relationships. No new knowledge or storage. */
  var atlasMapDialog = null, atlasMapId = '', atlasMapGroup = 0, atlasMapPending = '';
  function atlasEl(tag, cls, text) {
    var el = document.createElement(tag); if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text; return el;
  }
  function atlasBtn(cls, label, fn) { var b = atlasEl('button',cls,label); b.type='button'; b.addEventListener('click',fn); return b; }
  function atlasMapIcon(label) {
    var name = /كتاب|صفحة|مواضع/.test(label) ? 'book' : /أدوات/.test(label) ? 'tool' : /عمل|أعمال/.test(label) ? 'work' : /طرف|أطراف/.test(label) ? 'people' : /مسار|مسارات/.test(label) ? 'path' : 'link';
    var paths={book:'M3 5c4-2 7-1 9 2 2-3 5-4 9-2v14c-4-2-7-1-9 2-2-3-5-4-9-2z M12 7v14',tool:'M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-4 4-4-4z',work:'M4 8h16v12H4z M8 8V4h8v4 M4 13h16 M10 13v3h4v-3',people:'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M5 21v-3a7 7 0 0 1 14 0v3 M2 13a3 3 0 0 0 1-6 M22 13a3 3 0 0 1-1-6',path:'M6 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M18 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M8 6h7a4 4 0 0 1 0 8H9a4 4 0 0 0 0 8h7',link:'M4 12h16 M12 4v16 M4 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M20 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 1a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 17a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'};
    var svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(svg.namespaceURI,'path'); svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');p.setAttribute('d',paths[name]);svg.append(p);return svg;
  }
  function atlasMapClose() { if (atlasMapDialog && atlasMapDialog.open) atlasMapDialog.close(); }
  function atlasMapInit() {
    var d=atlasEl('dialog','atlas-map-dialog'); d.id='atlas-map-dialog';d.setAttribute('aria-labelledby','atlas-map-title');
    var header=atlasEl('header','am-header'),heading=atlasEl('div','am-heading'); heading.append(atlasEl('span','am-kicker','أطلس المعرفة · مستكشف الوثيقة'),atlasEl('h2','', 'خريطة العلاقات'));heading.lastChild.id='atlas-map-title';
    var close=atlasBtn('am-close','العودة إلى التفاصيل',atlasMapClose);close.id='atlas-map-close';header.append(heading,close);d.append(header,atlasEl('div','am-content'));document.body.append(d);
    d.addEventListener('cancel',function(ev){ev.preventDefault();atlasMapClose();});
    d.addEventListener('close',function(){atlasMapId='';atlasMapGroup=0;if(d._observer)d._observer.disconnect();var b=$('atlas-map-open');if(b&&!$('gd-side').hidden)b.focus({preventScroll:true});});
    atlasMapDialog=d;
  }
  function atlasMapGroups() {
    return Array.from($('gd-sbody').querySelectorAll('.gd-rg')).map(function(g){
      var heading=g.querySelector('h4').cloneNode(true);heading.querySelectorAll('small').forEach(function(n){n.remove();});
      return {title:heading.textContent.trim(), links:Array.from(g.querySelectorAll('li a')),note:g.querySelector('.gd-fine')};
    }).filter(function(g){return g.links.length;});
  }
  function atlasMapDraw(e) {
    var d=atlasMapDialog, groups=atlasMapGroups(), body=d.querySelector('.am-content');
    atlasMapGroup=Math.min(atlasMapGroup,Math.max(0,groups.length-1));
    body.replaceChildren();
    var lead=atlasEl('div','am-lead');lead.append(atlasEl('p','','اختر مجموعة، ثم انتقل إلى أي مدخل مرتبط. تُعرض الصلات المسجّلة فقط.'),atlasEl('span','am-count',groups.length+' مجموعات مرتبطة'));body.append(lead);
    var grid=atlasEl('div','am-grid'), scene=atlasEl('section','am-scene'), panel=atlasEl('section','am-panel');panel.setAttribute('aria-label','محتويات المجموعة المختارة');
    var orbit=atlasEl('div','am-orbit');orbit.setAttribute('aria-hidden','true');scene.append(orbit);
    var ns='http://www.w3.org/2000/svg', wires=document.createElementNS(ns,'svg');wires.setAttribute('class','am-wires');wires.setAttribute('aria-hidden','true');scene.append(wires);
    var center=atlasEl('div','am-center');center.append(atlasEl('span','am-kind',KI[e.k].s),atlasEl('span','am-code',codeLabel(e)),atlasEl('h3','',e.t));center.id='atlas-map-center';center.tabIndex=-1;scene.append(center);
    var links=atlasEl('div','am-nodes');links.dataset.count=String(groups.length);scene.append(links);
    var nodes=[], live=atlasEl('div','am-live');live.setAttribute('role','status');live.setAttribute('aria-live','polite');
    function select(i,focus) {
      atlasMapGroup=i;nodes.forEach(function(n,j){n.setAttribute('aria-pressed',String(i===j));});
      var g=groups[i];panel.replaceChildren(); if(!g){panel.append(atlasEl('p','','لا توجد مجموعة صلات مدرجة لهذا المدخل.'));return;}
      var ph=atlasEl('div','am-panel-head');ph.append(atlasEl('span','am-kicker','استكشف الصلات'),atlasEl('h3','',g.title),atlasEl('p','',g.links.length+' مداخل مسجّلة'));panel.append(ph);
      var ul=atlasEl('ul','am-list');g.links.forEach(function(a){var li=atlasEl('li'),copy=a.cloneNode(true);copy.className='am-relation';li.append(copy);ul.append(li);});panel.append(ul);
      if(g.note)panel.append(atlasEl('p','am-note',g.note.textContent));
      live.textContent=g.title+'، '+g.links.length+' مداخل';if(focus)nodes[i].focus({preventScroll:true});
    }
    groups.forEach(function(g,i){var n=atlasBtn('am-node','',function(){select(i,false);if(innerWidth<=620)panel.scrollIntoView({block:'nearest',behavior:'auto'});});var art=atlasEl('span','am-island');art.setAttribute('aria-hidden','true');art.dataset.art=/كتاب|صفحة|مواضع/.test(g.title)?'book':/أدوات/.test(g.title)?'tool':/عمل|أعمال/.test(g.title)?'work':/طرف|أطراف/.test(g.title)?'people':/مسار|مسارات/.test(g.title)?'path':'link';var label=atlasEl('span','am-node-label');label.append(atlasEl('span','am-node-title',g.title),atlasEl('span','am-node-number',String(g.links.length)));n.append(art,label);n.setAttribute('aria-label',g.title+'، '+g.links.length+' مداخل');nodes.push(n);links.append(n);});
    if(groups.length)select(atlasMapGroup,false);else panel.append(atlasEl('p','','لا توجد صلات مسجّلة. يمكنك فتح الموضع الأصلي.'));
    grid.append(scene,panel);body.append(grid,live);
    function drawWires(){if(!d.open||!scene.isConnected)return;var r=scene.getBoundingClientRect(),c=center.getBoundingClientRect(),x=c.x+c.width/2-r.x,y=c.y+c.height/2-r.y;wires.setAttribute('viewBox','0 0 '+r.width+' '+r.height);wires.replaceChildren();nodes.forEach(function(n){var a=n.getBoundingClientRect(),nx=a.x+a.width/2-r.x,ny=a.y+a.height/2-r.y,path=document.createElementNS(ns,'path');path.setAttribute('d','M'+x+' '+y+' C'+((x+nx)/2)+' '+y+' '+((x+nx)/2)+' '+ny+' '+nx+' '+ny);wires.append(path);});}
    if(atlasMapDialog._observer)atlasMapDialog._observer.disconnect();atlasMapDialog._observer=new ResizeObserver(drawWires);atlasMapDialog._observer.observe(scene);requestAnimationFrame(drawWires);
    var foot=atlasEl('footer','am-footer');var source=atlasEl('a','am-source','افتح الموضع الأصلي');source.href=openHref(e);foot.append(atlasEl('p','','خريطة عرض للصلات في الفهرس، لا إثبات للسببية أو التطبيق الميداني.'),source);body.append(foot);
    atlasMapId=e.id;
  }
  function atlasMapSync(e) {
    if(e&&atlasMapPending===e.id){atlasMapPending='';atlasMapShow(e);return;}
    if(!atlasMapDialog||!atlasMapDialog.open)return;
    if(!e){atlasMapClose();return;}
    if(atlasMapId!==e.id){atlasMapGroup=0;atlasMapDraw(e);$('atlas-map-center').focus({preventScroll:true});}
  }
  function atlasMapShow(e){if(!e)return;if(!atlasMapDialog)atlasMapInit();atlasMapGroup=0;atlasMapDraw(e);if(!atlasMapDialog.open)atlasMapDialog.showModal();$('atlas-map-close').focus({preventScroll:true});}
  var atlasMapButton=atlasBtn('atlas-map-open','استكشف خريطة العلاقات',function(){atlasMapShow(S.e&&BY[S.e]);});atlasMapButton.id='atlas-map-open';atlasMapButton.setAttribute('aria-haspopup','dialog');$('gd-close').parentNode.append(atlasMapButton);

  fromHash(); legacy();
  render();
})();
