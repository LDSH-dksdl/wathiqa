/* Shared pure-DOM interactive modules for Wathiqa (Items 01 & 06 R4).
 * Exact parity with original innovation/example.html and creative-gallery.html manifests.
 * Zero network calls, zero localStorage, zero external dependencies.
 */
(function (global) {
  'use strict';

  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text') n.textContent = v;
        else if (k === 'class') n.className = v;
        else if (k === 'on' && typeof v === 'object') {
          for (const [ev, fn] of Object.entries(v)) n.addEventListener(ev, fn);
        } else if (v !== null && v !== undefined) n.setAttribute(k, String(v));
      }
    }
    for (const c of children) if (c !== null && c !== undefined) n.append(c);
    return n;
  }

  // ---------- 01: Value of Information (exact solve(p,q,d,b)) ----------
  function solveVoi(p, q, d, b) {
    const acts = [['none', 0, [0, 0]], ['R', 8, [14, 2]], ['A', 8, [2, 14]]];
    const val = (a, w) => a[2][0] * w + a[2][1] * (1 - w);
    const best = (list, w) => list.reduce((x, y) => (val(y, w) > val(x, w) ? y : x));
    const fixed = best(acts.filter(a => a[1] <= b), p);
    let gross = 0;
    const policy = [];
    if (b >= 2) {
      for (let j = 0; j < 2; j++) {
        const r = p * (j === 0 ? q : 1 - q);
        const a = (1 - p) * (j === 0 ? 1 - q : q);
        const prob = r + a;
        if (!prob) continue;
        const act = best(acts.filter(x => x[1] + 2 <= b), r / prob);
        gross += prob * val(act, r / prob);
        policy.push([j, act[0]]);
      }
    }
    const net = b >= 2 ? gross - d : null;
    return { fixed: fixed[0], value: val(fixed, p), net, policy, prefer: net !== null && net > val(fixed, p) + 1e-9 };
  }

  function mountVoi(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const labels = { none: 'عدم التدخل', R: 'الاعتراف بالمهارة', A: 'إتاحة الفرصة' };
    const fmt = x => Number(x.toFixed(2)).toLocaleString('ar');
    const mkRange = (label, min, max, step, val) => {
      const inp = el('input', { type: 'range', min, max, step, value: val });
      const out = el('output', { text: '' });
      const wrap = el('label', { class: 'wq-m-ctrl' }, el('span', { class: 'wq-m-head' }, el('span', { text: label }), out), inp);
      return { inp, out, wrap };
    };
    const pC = mkRange('احتمال أن يكون الاعتراف هو القيد', 0, 1, 0.01, 0.5);
    const qC = mkRange('دقة الفحص المفترضة', 0, 1, 0.01, 0.8);
    const dC = mkRange('خسارة التأخير', 0, 8, 0.1, 1);
    const bC = mkRange('الميزانية المتاحة', 0, 16, 1, 10);
    const verdict = el('p', { class: 'wq-m-verdict', role: 'status', 'aria-live': 'polite' });
    const details = el('p', { class: 'wq-m-sub' });
    const barD = el('div', { class: 'wq-m-fill' });
    const barV = el('div', { class: 'wq-m-fill violet' });
    const lblD = el('span');
    const lblV = el('span');
    const pol = el('p', { class: 'wq-m-sub' });
    const reset = el('button', { type: 'button', class: 'wq-m-btn', text: 'إعادة القيم الافتراضية' });
    function render() {
      const p = +pC.inp.value, q = +qC.inp.value, d = +dC.inp.value, b = +bC.inp.value;
      pC.out.textContent = fmt(p * 100) + '٪';
      qC.out.textContent = fmt(q * 100) + '٪';
      dC.out.textContent = fmt(d);
      bC.out.textContent = fmt(b);
      const r = solveVoi(p, q, d, b);
      const diff = r.net === null ? null : r.net - r.value;
      verdict.textContent = r.net === null
        ? 'الفحص خارج الميزانية (' + fmt(b) + ' أقل من 2) — القرار المباشر: ' + labels[r.fixed]
        : (r.prefer ? 'يرجح الفحص قبل التدخل (\u2066+' + fmt(diff) + '\u2069 صافي)' : 'يرجح القرار المباشر: ' + labels[r.fixed]);
      details.textContent = 'المباشر: ' + labels[r.fixed] + ' (' + fmt(r.value) + ') · الفحص بعد التأخير: ' + (r.net === null ? 'غير متاح' : fmt(r.net));
      lblD.textContent = '\u2066' + fmt(r.value) + ' / 14\u2069';
      lblV.textContent = r.net === null ? 'غير متاح' : '\u2066' + fmt(r.net) + ' / 14\u2069';
      barD.style.width = Math.max(0, Math.min(100, (r.value / 14) * 100)) + '%';
      barV.style.width = r.net === null ? '0%' : Math.max(0, Math.min(100, (r.net / 14) * 100)) + '%';
      pol.textContent = r.policy.map(([j, a]) => 'عند إشارة ' + (j === 0 ? 'الاعتراف' : 'الإتاحة') + ' نختار ' + labels[a]).join(' · ');
    }
    [pC, qC, dC, bC].forEach(c => c.inp.addEventListener('input', render));
    reset.addEventListener('click', () => { pC.inp.value = 0.5; qC.inp.value = 0.8; dC.inp.value = 1; bC.inp.value = 10; render(); });
    host.replaceChildren(
      el('div', { class: 'wq-m-box' },
        el('div', { class: 'wq-m-grid' }, pC.wrap, qC.wrap, dC.wrap, bC.wrap),
        verdict, details,
        el('div', { class: 'wq-m-bar' }, el('div', { class: 'wq-m-head' }, el('span', { text: 'القرار المباشر' }), lblD), el('div', { class: 'wq-m-track' }, barD)),
        el('div', { class: 'wq-m-bar' }, el('div', { class: 'wq-m-head' }, el('span', { text: 'الفحص بعد التأخير' }), lblV), el('div', { class: 'wq-m-track' }, barV)),
        pol,
        el('div', { class: 'wq-m-actions' }, reset, el('a', { href: '../innovation/example.html', text: 'فتح الصفحة الكاملة والبروتوكول ←' }))
      )
    );
    render();
  }

  // ---------- 06a: story (mature 3-scene insight, zero cartoon framing) ----------
  function mountStory(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const scenes = [
      { title: 'المشهد 1 · المورد القائم قد لا يكون ظاهرًا للجميع', body: 'مورد متاح لدى جهة (دراجة/أداة/قدرة) لا يتحول إلى منفعة لمجرد وجوده، بل يحتاج إلى من يرصد إمكانيته ويحدد قيده الفعلي.' },
      { title: 'المشهد 2 · التعاون يربط بين من يملك الأداة ومن يملك المهارة', body: 'الالتقاء الطوعي بين طرف يملك المورد وآخر يملك الفحص أو المهارة (المضخة والخبرة) يفتح إمكانية لم تكن مطروحة لدى كل طرف منفردًا.' },
      { title: 'المشهد 3 · التحقق قبل التعميم (لا ضمان مسبق)', body: 'تجربة الإصلاح وفحص صلاحيتها يقللان المخاطرة، لكنهما لا يضمنان النجاح في كل حالة. يبقى القرار مشروطًا بقبول الأطراف وسلامة المورد.' }
    ];
    let idx = 0;
    const h = el('h4', { class: 'wq-m-title' });
    const p = el('p', { class: 'wq-m-sub' });
    const tabs = scenes.map((_, i) => el('button', { type: 'button', class: 'wq-m-pill', text: 'مشهد ' + (i + 1) }));
    function show(i) {
      idx = i;
      h.textContent = scenes[idx].title;
      p.textContent = scenes[idx].body;
      tabs.forEach((b, j) => b.setAttribute('aria-pressed', String(j === idx)));
    }
    tabs.forEach((b, i) => b.addEventListener('click', () => show(i)));
    host.replaceChildren(
      el('div', { class: 'wq-m-box' },
        el('div', { class: 'wq-m-actions', role: 'group', 'aria-label': 'مشاهد الدرس الثلاثة' }, ...tabs),
        h, p,
        el('a', { href: '../creative-gallery.html#work-story', text: 'معاينة الأصل المحفوظ وحكم R4 ←' })
      )
    );
    show(0);
  }

  // ---------- 06b: lens (exact 2-toggle 4-state availability vs existence) ----------
  function mountLens(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const state = [false, false];
    const messages = [
      'ترى موارد محتملة، لكنك لا تعرف بعد إن كانت متاحة. لا يكفي وجودها لاتخاذ القرار.',
      'اتضحت إمكانية استعمال الطاولة لمدة ساعة. ما زالت إتاحة الكتب مجهولة؛ قد تحتاج إلى الاستفسار.',
      'اتضح أن الكتب غير متاحة لهذه الجلسة. ما زالت إتاحة الطاولة مجهولة؛ قد تبحث عن كتب أخرى أو تستفسر.',
      'الطاولة متاحة بشروطها، والكتب غير متاحة. قد تفكر في جلسة بكتبك أو كتب المشاركين، إن توافرت بقية الشروط، أو تختار بديلًا أو تؤجل.'
    ];
    const b1 = el('button', { type: 'button', class: 'wq-m-btn', 'aria-expanded': 'false', text: '١ · ماذا عن الطاولة؟' });
    const b2 = el('button', { type: 'button', class: 'wq-m-btn', 'aria-expanded': 'false', text: '٢ · ماذا عن الكتب؟' });
    const f1 = el('p', { class: 'wq-m-sub', hidden: '' }, el('strong', { text: 'المسؤولة تسمح باستعمال الطاولة اليوم لمدة ساعة. ' }));
    const f2 = el('p', { class: 'wq-m-sub', hidden: '' }, el('strong', { text: 'الكتب محجوزة لشخص آخر ليست متاحة لهذه الجلسة.' }));
    const meaning = el('p', { class: 'wq-m-verdict', role: 'status', 'aria-live': 'polite' });
    const reset = el('button', { type: 'button', class: 'wq-m-btn', text: 'إعادة ضبط الحالتين' });
    function render() {
      b1.setAttribute('aria-expanded', String(state[0]));
      b2.setAttribute('aria-expanded', String(state[1]));
      f1.hidden = !state[0];
      f2.hidden = !state[1];
      meaning.textContent = messages[Number(state[0]) + 2 * Number(state[1])];
    }
    b1.addEventListener('click', () => { state[0] = !state[0]; render(); });
    b2.addEventListener('click', () => { state[1] = !state[1]; render(); });
    reset.addEventListener('click', () => { state[0] = false; state[1] = false; render(); b1.focus(); });
    host.replaceChildren(
      el('div', { class: 'wq-m-box' },
        el('div', { class: 'wq-m-actions' }, b1, b2, reset),
        f1, f2, meaning,
        el('a', { href: '../creative-gallery.html#work-lens', text: 'معاينة الأصل المحفوظ ←' })
      )
    );
    render();
  }

  // ---------- 06c: production (exact evaluate(g,h,b,q) cost=10+3*q) ----------
  function mountProduction(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const labels = [
      'استيفاء خ14 وتبعياتها واتفاق الجهات دون إضرار بوقت العاملين',
      'جرد المبنى القائم وتحقق إتاحته وموافقة مالكه',
      'سلامة المكان وإتاحته وملاءمته للنشاط',
      'جرد المعدات وإذن مالكها والتدريب والإشراف والمسؤولية',
      'حجز متزامن للمكان والمعدات دون تعطيل الاستخدام القائم',
      'معرفة كلفة التشغيل والصيانة وتغطيتها والمواد والمتطلبات التنظيمية اللازمة'
    ];
    function evaluate(g, h, b, q) {
      const cost = 10 + 3 * q;
      const missing = labels.filter((_, i) => !g[i]);
      const reasons = missing.map(s => 'شرط لم يُفترض تحققه: ' + s);
      if (h < q) reasons.push('تحتاج إلى ' + (q - h) + ' ساعات إضافية.');
      if (b < cost) reasons.push('ينقصك ' + (cost - b) + ' وحدة من الميزانية.');
      return { cost, possible: reasons.length === 0, reasons };
    }
    const boxes = labels.map((s, i) => {
      const inp = el('input', { type: 'checkbox' });
      const lab = el('label', { class: 'wq-m-check' }, inp, el('span', { text: s }));
      return { inp, lab };
    });
    const hours = el('input', { type: 'range', min: 0, max: 10, value: 4 });
    const budget = el('input', { type: 'range', min: 0, max: 40, value: 20 });
    const hOut = el('output');
    const bOut = el('output');
    const cnt = el('p', { class: 'wq-m-sub' });
    const plans = el('div', { class: 'wq-m-grid' });
    const smallBtn = el('button', { type: 'button', class: 'wq-m-btn', text: 'سيناريو دفعة صغيرة (6 ساعات · 20 وحدة)' });
    const largeBtn = el('button', { type: 'button', class: 'wq-m-btn', text: 'سيناريو دفعة كبيرة (8 ساعات · 32 وحدة)' });
    const resetBtn = el('button', { type: 'button', class: 'wq-m-btn', text: 'إعادة الضبط' });
    function render() {
      const g = boxes.map(x => x.inp.checked), h = +hours.value, b = +budget.value;
      hOut.textContent = h + ' س';
      bOut.textContent = b + ' وحدة';
      cnt.textContent = 'الشروط المفترضة: ' + g.filter(Boolean).length + ' من 6 (لا افتراض طلب أو بيع أو ربح)';
      plans.replaceChildren();
      for (const q of [2, 6]) {
        const r = evaluate(g, h, b, q);
        const ul = el('ul', { class: 'wq-m-list' }, ...(r.reasons.length ? r.reasons.map(t => el('li', { text: t })) : [el('li', { text: 'كل شروط هذا المثال متوفرة افتراضيًا (ليس إثبات طلب أو ربح).' })]));
        plans.append(el('article', { class: 'wq-m-plan ' + (r.possible ? 'ok' : 'no') },
          el('strong', { text: 'دفعة ' + q + ' وحدة · الكلفة ' + r.cost + ' (10 + 3×' + q + ')' }),
          el('p', { class: 'wq-m-sub', text: r.possible ? 'ممكنة افتراضيًا' : 'متوقفة (' + r.reasons.length + ' أسباب)' }),
          ul
        ));
      }
    }
    boxes.forEach(x => x.inp.addEventListener('change', render));
    hours.addEventListener('input', render);
    budget.addEventListener('input', render);
    smallBtn.addEventListener('click', () => { boxes.forEach(x => x.inp.checked = true); hours.value = 6; budget.value = 20; render(); });
    largeBtn.addEventListener('click', () => { boxes.forEach(x => x.inp.checked = true); hours.value = 8; budget.value = 32; render(); });
    resetBtn.addEventListener('click', () => { boxes.forEach(x => x.inp.checked = false); hours.value = 4; budget.value = 20; render(); });
    host.replaceChildren(
      el('div', { class: 'wq-m-box' },
        el('div', { class: 'wq-m-actions' }, smallBtn, largeBtn, resetBtn),
        el('div', { class: 'wq-m-grid' },
          el('label', { class: 'wq-m-ctrl' }, el('span', { class: 'wq-m-head' }, el('span', { text: 'الساعات المتاحة' }), hOut), hours),
          el('label', { class: 'wq-m-ctrl' }, el('span', { class: 'wq-m-head' }, el('span', { text: 'الميزانية' }), bOut), budget)
        ),
        el('div', { class: 'wq-m-checks' }, ...boxes.map(x => x.lab)),
        cnt, plans,
        el('a', { href: '../creative-gallery.html#work-production', text: 'معاينة الأصل المحفوظ (مس04) ←' })
      )
    );
    render();
  }

  // ---------- 06d: choice (5-stage human decision flow, ms03, free to defer/decline) ----------
  function mountChoice(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const parties = {
      work: ['صاحب العمل', 'قد يدرس تعديل الساعات بعد شرح، دون موافقة مسبقة.'],
      training: ['مركز التدريب', 'قد تتاح جلسة تعريفية في عطلة الأسبوع أو لا توجد مقاعد.'],
      family: ['الأسرة', 'قد تساعد في الأعمال المنزلية، لكنها لا تعد بذلك.'],
      advisor: ['مستشار مستقل', 'يقترح سؤالًا تدريبيًا دون دفع الشخص لقرار.']
    };
    const priorities = { urgent: 'أحتاج دخلًا فوريًا', limited: 'أتحمل انخفاضًا مؤقتًا', flex: 'لدي مساحة لتجربة التدريب' };
    const decisions = { job: 'أختار العمل الآن', trial: 'أستكشف تجربة محدودة', training: 'أدرس التدريب بعد التحقق', other: 'أبحث عن فرصة أخرى', defer: 'أؤجل القرار' };
    let s;
    const panel = el('div', { class: 'wq-m-box' });
    const titles = ['ما الذي تحتاجه الآن؟', 'ممن تريد الاستفسار؟', 'ما الذي عرفته؟', 'قرارك أنت', 'خطوتك التالية (اختيارية)', 'انتهت التجربة'];
    function invalidate() { if (s.action || s.condition) s.notice = true; s.action = ''; s.condition = ''; }
    function reset() { s = { step: 1, priority: '', contacts: [], decision: '', action: '', condition: '', notice: false, done: false }; render(); }
    function render() {
      panel.replaceChildren();
      panel.append(el('p', { class: 'wq-m-sub', text: s.done ? 'ملخص نهائي قابل للمراجعة · مس03 (س5 · خ11 · خ23)' : 'المرحلة ' + s.step + ' من 5 · مس03 (س5 · خ11 · خ23) — يبقى حق التأجيل أو عدم الاختيار محفوظًا.' }));
      panel.append(el('h4', { class: 'wq-m-title', text: s.done ? titles[5] : titles[s.step - 1] }));
      if (s.done) {
        panel.append(el('p', { class: 'wq-m-verdict', text: decisions[s.decision] || 'لم يُحدد قرار' }));
        if (s.action.trim()) panel.append(el('p', { class: 'wq-m-sub', text: 'خطوتك: ' + s.action.trim() }));
        if (s.condition.trim()) panel.append(el('p', { class: 'wq-m-sub', text: 'شرطك: ' + s.condition.trim() }));
        panel.append(
          el('p', { class: 'wq-m-sub', text: 'هذا قرار أولي قابل للمراجعة، لا وعد بنتيجة.' }),
          el('div', { class: 'wq-m-actions' },
            el('button', { type: 'button', class: 'wq-m-btn', text: 'مراجعة القرار', on: { click: () => { s.done = false; s.step = 4; render(); } } }),
            el('button', { type: 'button', class: 'wq-m-btn', text: 'بداية جديدة', on: { click: reset } }),
            el('a', { href: '../creative-gallery.html#work-choice', text: 'الأصل المحفوظ ←' })
          )
        );
        return;
      }
      if (s.step === 1) {
        for (const [v, t] of Object.entries(priorities)) {
          const i = el('input', { type: 'radio', name: 'wqc-p', value: v });
          i.checked = s.priority === v;
          i.addEventListener('change', () => { if (s.priority !== v) invalidate(); s.priority = v; render(); });
          panel.append(el('label', { class: 'wq-m-check' }, i, el('span', { text: t })));
        }
        panel.append(el('div', { class: 'wq-m-actions' }, el('button', { type: 'button', class: 'wq-m-btn primary', text: 'التالي ←', disabled: !s.priority ? '' : null, on: { click: () => { s.step = 2; render(); } } })));
      } else if (s.step === 2) {
        panel.append(el('p', { class: 'wq-m-sub', text: 'اختر أي عدد من الأطراف، أو لا تختر أحدًا. الاستفسار ليس اتفاقًا.' }));
        for (const [v, [name]] of Object.entries(parties)) {
          const i = el('input', { type: 'checkbox', value: v });
          i.checked = s.contacts.includes(v);
          i.addEventListener('change', () => { invalidate(); s.contacts = i.checked ? [...s.contacts, v] : s.contacts.filter(x => x !== v); });
          panel.append(el('label', { class: 'wq-m-check' }, i, el('span', { text: name })));
        }
        panel.append(el('div', { class: 'wq-m-actions' },
          el('button', { type: 'button', class: 'wq-m-btn primary', text: 'عرض المعطيات ←', on: { click: () => { s.step = 3; render(); } } }),
          el('button', { type: 'button', class: 'wq-m-btn', text: 'رجوع', on: { click: () => { s.step = 1; render(); } } })
        ));
      } else if (s.step === 3) {
        panel.append(el('p', { class: 'wq-m-sub', text: 'العائق: ساعات التدريب تتعارض مع العمل.' }));
        for (const [k, [name, msg]] of Object.entries(parties)) {
          panel.append(el('p', { class: 'wq-m-sub', text: name + ' — ' + (s.contacts.includes(k) ? 'رد افتراضي: ' + msg : 'لم تستفسر من هذا الطرف؛ ما يمكن أن يقدمه غير متحقق.') }));
        }
        panel.append(el('div', { class: 'wq-m-actions' },
          el('button', { type: 'button', class: 'wq-m-btn primary', text: 'اختيار القرار ←', on: { click: () => { s.step = 4; render(); } } }),
          el('button', { type: 'button', class: 'wq-m-btn', text: 'رجوع', on: { click: () => { s.step = 2; render(); } } })
        ));
      } else if (s.step === 4) {
        panel.append(el('p', { class: 'wq-m-sub', text: 'كل الخيارات متاحة للتفكير؛ لا يُعد أحدها أفضل تلقائيًا.' }));
        for (const [v, t] of Object.entries(decisions)) {
          const i = el('input', { type: 'radio', name: 'wqc-d', value: v });
          i.checked = s.decision === v;
          i.addEventListener('change', () => { if (s.decision !== v) invalidate(); s.decision = v; render(); });
          panel.append(el('label', { class: 'wq-m-check' }, i, el('span', { text: t })));
        }
        if (s.priority === 'urgent' && ['trial', 'training', 'other'].includes(s.decision)) {
          panel.append(el('p', { class: 'wq-m-sub', text: 'تحقق من استمرار تغطية احتياجاتك الأساسية قبل أي التزام مالي.' }));
        }
        panel.append(el('div', { class: 'wq-m-actions' },
          el('button', { type: 'button', class: 'wq-m-btn primary', text: 'متابعة ←', disabled: !s.decision ? '' : null, on: { click: () => { s.step = 5; render(); } } }),
          el('button', { type: 'button', class: 'wq-m-btn', text: 'رجوع', on: { click: () => { s.step = 3; render(); } } })
        ));
      } else {
        panel.append(el('p', { class: 'wq-m-verdict', text: 'قرارك: ' + (decisions[s.decision] || 'لم يُحدد') }));
        if (s.notice) panel.append(el('p', { class: 'wq-m-sub', text: 'تغيرت المعطيات أو القرار؛ أُزيلت الخطة السابقة. يمكنك مراجعة خطتك أو تركها فارغة.' }));
        panel.append(el('p', { class: 'wq-m-sub', text: 'ما عرفته وما بقي مجهولًا:' }));
        for (const [k, [name, msg]] of Object.entries(parties)) {
          panel.append(el('p', { class: 'wq-m-sub', text: name + ' — ' + (s.contacts.includes(k) ? msg : 'غير متحقق') }));
        }
        if (s.decision !== 'defer') {
          for (const [key, title] of [['action', 'خطوة تحقق صغيرة'], ['condition', 'شرط قبل الالتزام']]) {
            const ta = el('textarea', { rows: '2', name: 'wqc-' + key, 'aria-label': title });
            ta.value = s[key];
            ta.addEventListener('input', () => { s[key] = ta.value; });
            panel.append(el('label', { class: 'wq-m-ctrl' }, el('span', { text: title }), ta));
          }
        }
        panel.append(
          el('p', { class: 'wq-m-sub', text: 'يمكنك الاكتفاء بقرارك أو تأجيله. لا نتيجة مضمونة.' }),
          el('div', { class: 'wq-m-actions' },
            el('button', { type: 'button', class: 'wq-m-btn primary', text: 'إنهاء التجربة', on: { click: () => { s.done = true; render(); } } }),
            el('button', { type: 'button', class: 'wq-m-btn', text: 'رجوع', on: { click: () => { s.step = 4; render(); } } }),
            el('button', { type: 'button', class: 'wq-m-btn', text: 'بداية جديدة', on: { click: reset } }),
            el('a', { href: '../creative-gallery.html#work-choice', text: 'الأصل المحفوظ ←' })
          )
        );
      }
    }
    host.replaceChildren(panel);
    reset();
  }

  // ---------- 06e: service (exact match/oneSlot/outcomes) ----------
  function mountService(host) {
    if (!host || host.dataset.mounted === '1') return;
    host.dataset.mounted = '1';
    const people = ['ندى', 'عمر'];
    const slotNames = { am: 'صباح 9–11', pm: 'مساء 17–19' };
    const match = (slot, person, flex) => (!['am', 'pm'].includes(slot) ? null : flex || slot === (person === 0 ? 'am' : 'pm'));
    const oneSlot = choice => (choice === 'hold' ? 'am' : choice === 'none' ? null : choice);
    const outcomes = (slots, flex) => people.map((name, i) => ({
      name,
      days: slots.map((s, j) => (match(s, i, flex) === true ? j + 1 : null)).filter(x => x !== null),
      unknown: slots.some(s => !['am', 'pm'].includes(s))
    }));
    const describe = p => (p.days.length
      ? 'موعد مناسب في ' + p.days.map(d => 'اليوم ' + d).join(' و') + (p.unknown ? '؛ بقية الفترة غير محددة' : '')
      : p.unknown ? 'لم يظهر موعد مناسب في الأيام المحددة؛ الفترة غير مكتملة' : 'لا موعد مناسب خلال الفترة المحددة');

    let flex = false, one = 'am', d1 = 'am', d2 = 'pm', expanded = false;
    const flexChk = el('input', { type: 'checkbox' });
    const oneSel = el('select', {}, el('option', { value: 'am', text: 'صباح 9–11' }), el('option', { value: 'pm', text: 'مساء 17–19' }), el('option', { value: 'hold', text: 'إبقاء الموعد الحالي (صباح)' }), el('option', { value: 'none', text: 'غير محدد / تعذّر الفتح' }));
    const twoChk = el('input', { type: 'checkbox' });
    const d1Sel = el('select', {}, el('option', { value: 'am', text: 'صباح' }), el('option', { value: 'pm', text: 'مساء' }), el('option', { value: 'unknown', text: 'غير محدد' }));
    const d2Sel = el('select', {}, el('option', { value: 'pm', text: 'مساء' }), el('option', { value: 'am', text: 'صباح' }), el('option', { value: 'unknown', text: 'غير محدد' }));
    const twoWrap = el('div', { class: 'wq-m-actions', hidden: '' }, el('label', {}, 'اليوم 1: ', d1Sel), el('label', {}, 'اليوم 2: ', d2Sel));
    const out = el('div', { role: 'status', 'aria-live': 'polite' });
    const resetBtn = el('button', { type: 'button', class: 'wq-m-btn', text: 'إعادة الضبط' });

    function render() {
      twoWrap.hidden = !expanded;
      const slots = expanded ? [d1, d2] : (oneSlot(one) ? [oneSlot(one)] : ['unknown']);
      const res = outcomes(slots, flex);
      const tbl = el('table', { class: 'wq-m-table' },
        el('thead', {}, el('tr', {}, el('th', { text: 'الفترة' }), ...people.map(n => el('th', { text: n })))),
        el('tbody', {}, ...slots.map((s, idx) => el('tr', {},
          el('td', { text: (expanded ? 'يوم ' + (idx + 1) + ': ' : '') + (slotNames[s] || 'غير محدد') }),
          ...people.map((_, i) => {
            const m = match(s, i, flex);
            return el('td', { text: m === null ? 'غير معروف' : (m ? 'موعد مناسب' : 'لا يناسب') });
          })
        )))
      );
      out.replaceChildren(
        el('p', { class: 'wq-m-verdict', text: res.map(p => p.name + ': ' + describe(p)).join(' · ') }),
        el('p', { class: 'wq-m-sub', text: 'تنبيه: تحمي الحالات العاجلة أولًا ولا يُلغى حق مستحق بسبب جدول تجريبي.' }),
        tbl
      );
    }
    flexChk.addEventListener('change', () => { flex = flexChk.checked; render(); });
    oneSel.addEventListener('change', () => { one = oneSel.value; render(); });
    twoChk.addEventListener('change', () => { expanded = twoChk.checked; render(); });
    d1Sel.addEventListener('change', () => { d1 = d1Sel.value; render(); });
    d2Sel.addEventListener('change', () => { d2 = d2Sel.value; render(); });
    resetBtn.addEventListener('click', () => { flex = false; one = 'am'; d1 = 'am'; d2 = 'pm'; expanded = false; flexChk.checked = false; oneSel.value = 'am'; twoChk.checked = false; d1Sel.value = 'am'; d2Sel.value = 'pm'; render(); });
    host.replaceChildren(
      el('div', { class: 'wq-m-box' },
        el('div', { class: 'wq-m-actions' },
          el('label', {}, 'يوم واحد: ', oneSel),
          el('label', { class: 'wq-m-check' }, flexChk, el('span', { text: 'مرونة كاملة (يناسب الجميع)' })),
          el('label', { class: 'wq-m-check' }, twoChk, el('span', { text: 'مقارنة يومين (استكشافي)' })),
          resetBtn
        ),
        twoWrap, out,
        el('a', { href: '../creative-gallery.html#work-service', text: 'معاينة الأصل المحفوظ ←' })
      )
    );
    render();
  }

  global.WathiqaIntegrated = { solveVoi, mountVoi, mountStory, mountLens, mountProduction, mountChoice, mountService };
})(window);
