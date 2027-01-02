import { SCENARIOS, ORIGINAL_BUDGET, generatePlans, selectBest, allocation, support } from './engine.mjs';

const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') n.textContent = v;
    else n.setAttribute(k, String(v));
  }
  for (const c of children) n.append(c);
  return n;
};

let cachedPlans = null;
const getPlans = () => (cachedPlans ||= generatePlans(ORIGINAL_BUDGET));

const timingHost = document.getElementById('timing-interactive');
if (timingHost) {
  const modeSel = el('select', { id: 'tm-mode', 'aria-label': 'نموذج التوقيت' },
    el('option', { value: 'corrected', text: 'التوقيت المصحح (المطابق للوصف)' }),
    el('option', { value: 'original', text: 'التوقيت الأصلي (للمقارنة)' }),
  );
  const critSel = el('select', { id: 'tm-crit', 'aria-label': 'معيار الاختيار' },
    el('option', { value: 'nominal', text: 'أفضل نتيجة للفقد المتوسط' }),
    el('option', { value: 'robust', text: 'أفضل أسوأ نتيجة بين السيناريوهات' }),
  );
  const btn = el('button', { type: 'button', id: 'tm-run', text: 'احسب الخطة المثلى (19,647 خطة)' });
  const out = el('div', { id: 'tm-out', role: 'status', 'aria-live': 'polite' });
  const controls = el('div', { class: 'ctrl-row' },
    el('label', {}, 'التوقيت: ', modeSel),
    el('label', {}, 'المعيار: ', critSel),
    btn,
  );
  timingHost.replaceChildren(controls, out);

  const renderTiming = () => {
    const corrected = modeSel.value === 'corrected';
    const robust = critSel.value === 'robust';
    const scenarios = robust ? SCENARIOS : [SCENARIOS[1]];
    const r = selectBest(getPlans(), scenarios, robust, corrected);
    const planText = r.plan.map(([u, v], i) => `ف${i + 1}: تكوين ${u}، إتاحة ${v}`).join(' · ');
    const tbl = el('table', {},
      el('thead', {}, el('tr', {},
        el('th', { text: 'السيناريو (فقد القدرة/الفرص)' }),
        el('th', { text: 'المجموع' }),
        el('th', { text: 'ف1 (قدرة/فرص/نتيجة)' }),
        el('th', { text: 'ف2' }),
        el('th', { text: 'ف3' }),
        el('th', { text: 'ف4' }),
      )),
      el('tbody', {}, ...SCENARIOS.map((sc, idx) => {
        const ps = r.perScenario[idx];
        return el('tr', {},
          el('td', { text: `${sc[0]}% / ${sc[1]}%` }),
          el('td', { text: String(ps.total) }),
          ...ps.rows.map(([k, a, y]) => el('td', { text: `${k}/${a}/${y}` })),
        );
      })),
    );
    const labelsSc = ['فقد ضعيف (0%/0%)', 'فقد متوسط (10%/5%)', 'فقد عالٍ (20%/10%)'];
    const barClasses = ['tm-fill', 'tm-fill mid', 'tm-fill hi'];
    const maxTotal = Math.max(120, ...r.totals);
    const bars = el('div', { class: 'tm-bars', role: 'img', 'aria-label': 'مقارنة النتائج تحت درجات الفقد الثلاث' },
      ...r.totals.map((val, i) => el('div', { class: 'tm-bar-card' },
        el('div', { class: 'lbl' }, el('span', { text: labelsSc[i] }), el('b', { text: String(val) })),
        el('div', { class: 'tm-track' }, el('div', { class: barClasses[i], style: `width:${Math.round((val / maxTotal) * 100)}%` })),
      )),
    );
    const whyText = robust
      ? 'السبب: معيار «أفضل أسوأ نتيجة» يمزج الإتاحة المبكرة بالتكوين لتعويض الفقد العالي، فيرفع النتيجة الدنيا (85 مقابل 81) على حساب ذروة الفقد الضعيف.'
      : 'السبب: معيار «الفقد المتوسط» يفضّل الإتاحة السريعة (وصول في الفترة التالية) لتحقيق أعلى حصيلة متوسطة (100)، لكنه أكثر حساسية عند الفقد العالي (81).';
    out.replaceChildren(
      el('p', { class: 'res-line', text: `الخطة المختارة (${r.planCount.toLocaleString('en-US')} خطة، الميزانية الأصلية ${ORIGINAL_BUDGET}، الكلفة ${r.cost}): ${planText}` }),
      el('p', { class: 'res-totals', text: `النتائج (فقد ضعيف / متوسط / عالٍ): ${r.totals.join(' / ')}` }),
      bars,
      el('p', { class: 'tm-why', text: whyText + (corrected ? ' (توقيت مصحح مطابق للوصف).' : ' (توقيت أصلي للمقارنة البرمجية فقط).') }),
      el('div', { class: 'scroll' }, tbl),
    );
  };
  btn.addEventListener('click', renderTiming);
  modeSel.addEventListener('change', renderTiming);
  critSel.addEventListener('change', renderTiming);
  renderTiming();
}

const compHost = document.getElementById('complements-interactive');
if (compHost) {
  const num = (id, label, val, attrs = {}) => {
    const inp = el('input', { id, type: 'number', value: String(val), ...attrs });
    return { inp, wrap: el('label', {}, label + ' ', inp) };
  };
  const b = num('cp-budget', 'الميزانية', 30, { min: 0, max: 500, step: 1 });
  const tr = num('cp-training', 'كلفة التدريب', 2, { min: 0, max: 50, step: 1 });
  const ac = num('cp-access', 'كلفة الإتاحة', 3, { min: 0, max: 50, step: 1 });
  const md = num('cp-mandatory', 'الإلزامي', 4, { min: 0, max: 40, step: 1 });
  const aOut = el('div', { id: 'cp-alloc-out', role: 'status', 'aria-live': 'polite' });

  const u = num('cp-u', 'تكوين (u)', 5, { min: 0, max: 50, step: 1 });
  const s = num('cp-s', 'دعم (s)', 10, { min: 0, max: 50, step: 1 });
  const eff = num('cp-eff', 'الفعالية', 1, { min: 0, max: 2, step: 0.1 });
  const per = num('cp-per', 'الفترات', 5, { min: 1, max: 12, step: 1 });
  const sOut = el('div', { id: 'cp-supp-out', role: 'status', 'aria-live': 'polite' });

  const renderAlloc = () => {
    const r = allocation(Number(b.inp.value), Number(tr.inp.value), Number(ac.inp.value), Number(md.inp.value));
    if (r.status !== 'candidate') {
      aOut.replaceChildren(el('p', { class: 'res-warn', text: `${r.status === 'invalid' ? 'مدخل غير صالح' : 'غير ممكن'}: ${r.reason}` }));
      return;
    }
    aOut.replaceChildren(el('p', { class: 'res-line', text: `أقصى مستفيدين: ${r.count} · الكلفة: ${r.cost} · (تدريب فقط: ${r.x}، إتاحة فقط: ${r.y}، الاثنان معًا: ${r.z})` }));
  };
  const renderSupport = () => {
    const r = support(Number(u.inp.value), Number(s.inp.value), Number(eff.inp.value), Number(per.inp.value));
    if (r.status !== 'candidate') {
      sOut.replaceChildren(el('p', { class: 'res-warn', text: `مدخل غير صالح: ${r.reason}` }));
      return;
    }
    sOut.replaceChildren(el('p', { class: 'res-line', text: `مجموع الوصول خلال ${r.rows.length} فترات: ${r.total} · الرصيد النهائي للقدرة المحلية: ${r.finalK}` }));
  };

  for (const x of [b, tr, ac, md]) x.inp.addEventListener('input', renderAlloc);
  for (const x of [u, s, eff, per]) x.inp.addEventListener('input', renderSupport);

  compHost.replaceChildren(
    el('h3', { text: 'توزيع التدريب والإتاحة ضمن ميزانية' }),
    el('div', { class: 'ctrl-row' }, b.wrap, tr.wrap, ac.wrap, md.wrap),
    aOut,
    el('h3', { text: 'مقارنة الدعم والتكوين عبر الفترات' }),
    el('div', { class: 'ctrl-row' }, u.wrap, s.wrap, eff.wrap, per.wrap),
    sOut,
  );
  renderAlloc();
  renderSupport();
}
