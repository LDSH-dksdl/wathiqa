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

export function mountTiming(timingHost, opts = {}) {
  if (!timingHost || timingHost.dataset.mounted === '1') return;
  timingHost.dataset.mounted = '1';
  const idPrefix = opts.prefix || 'tm';
  const modeSel = el('select', { id: `${idPrefix}-mode`, 'aria-label': 'نموذج التوقيت' },
    el('option', { value: 'corrected', text: 'التوقيت المصحح (المطابق للوصف)' }),
    el('option', { value: 'original', text: 'التوقيت الأصلي (للمقارنة)' }),
  );
  const critSel = el('select', { id: `${idPrefix}-crit`, 'aria-label': 'معيار الاختيار' },
    el('option', { value: 'nominal', text: 'أفضل نتيجة للفقد المتوسط' }),
    el('option', { value: 'robust', text: 'أفضل أسوأ نتيجة بين السيناريوهات' }),
  );
  const btn = el('button', { type: 'button', id: `${idPrefix}-run`, class: 'wq-m-btn primary', text: 'احسب الخطة المثلى (19,647 خطة)' });
  const out = el('div', { id: `${idPrefix}-out`, role: 'status', 'aria-live': 'polite' });
  const controls = el('div', { class: 'ctrl-row wq-m-actions' },
    el('label', {}, 'التوقيت: ', modeSel),
    el('label', {}, 'المعيار: ', critSel),
    btn,
  );
  timingHost.replaceChildren(controls, out);

  const renderTiming = () => {
    const plans = getPlans();
    const corrected = modeSel.value === 'corrected';
    const robust = critSel.value === 'robust';
    const nom = selectBest(plans, [SCENARIOS[1]], false, corrected);
    const rob = selectBest(plans, SCENARIOS, true, corrected);
    const r = robust ? rob : nom;

    // Derive option labels directly from live engine outputs for the selected timing mode.
    critSel.options[0].textContent = `أفضل نتيجة للفقد المتوسط (${nom.totals.join('/')})`;
    critSel.options[1].textContent = `أفضل أسوأ نتيجة بين السيناريوهات (${rob.totals.join('/')})`;

    const planText = r.plan.map(([u, v], i) => `ف${i + 1}: تكوين ${u}، إتاحة ${v}`).join(' · ');
    const tbl = el('table', { class: 'wq-m-table' },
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
    const maxTotal = Math.max(130, ...nom.totals, ...rob.totals);
    const bars = el('div', { class: 'tm-bars', role: 'img', 'aria-label': 'مقارنة النتائج تحت درجات الفقد الثلاث' },
      ...r.totals.map((val, i) => el('div', { class: 'tm-bar-card' },
        el('div', { class: 'lbl' }, el('span', { text: labelsSc[i] }), el('b', { text: String(val) })),
        el('div', { class: 'tm-track' }, el('div', { class: barClasses[i], style: `width:${Math.round((val / maxTotal) * 100)}%` })),
      )),
    );
    const modeLabel = corrected ? 'توقيت مصحح مطابق للوصف' : 'توقيت أصلي للمقارنة البرمجية فقط';
    const whyText = robust
      ? `السبب (${modeLabel}): معيار «أفضل أسوأ نتيجة» يرفع النتيجة الدنيا (${rob.totals[2]} مقابل ${nom.totals[2]} عند الفقد العالي) على حساب ذروة الفقد الضعيف (${rob.totals[0]} مقابل ${nom.totals[0]}) والمتوسط (${rob.totals[1]} مقابل ${nom.totals[1]}).`
      : `السبب (${modeLabel}): معيار «الفقد المتوسط» يحقق أعلى حصيلة متوسطة (${nom.totals[1]} مقابل ${rob.totals[1]}) وذروة ضعيف (${nom.totals[0]} مقابل ${rob.totals[0]})، لكنه أكثر حساسية عند الفقد العالي (${nom.totals[2]} مقابل ${rob.totals[2]}).`;
    out.replaceChildren(
      el('p', { class: 'res-line wq-m-sub', text: `الخطة المختارة (${r.planCount.toLocaleString('en-US')} خطة، الميزانية الأصلية ${ORIGINAL_BUDGET}، الكلفة ${r.cost}): ${planText}` }),
      el('p', { class: 'res-totals wq-m-verdict', text: `النتائج (فقد ضعيف / متوسط / عالٍ): ${r.totals.join(' / ')}` }),
      bars,
      el('p', { class: 'tm-why wq-m-sub', text: whyText }),
      el('div', { class: 'scroll' }, tbl),
    );
  };
  btn.addEventListener('click', renderTiming);
  modeSel.addEventListener('change', renderTiming);
  critSel.addEventListener('change', renderTiming);
  renderTiming();
}

export function mountComplements(compHost, opts = {}) {
  if (!compHost || compHost.dataset.mounted === '1') return;
  compHost.dataset.mounted = '1';
  const idPrefix = opts.prefix || 'cp';
  const num = (id, label, val, attrs = {}) => {
    const inp = el('input', { id, type: 'number', value: String(val), ...attrs });
    return { inp, wrap: el('label', {}, label + ' ', inp) };
  };
  const b = num(`${idPrefix}-budget`, 'الميزانية', 30, { min: 0, max: 500, step: 1 });
  const tr = num(`${idPrefix}-training`, 'كلفة التدريب', 2, { min: 0, max: 50, step: 1 });
  const ac = num(`${idPrefix}-access`, 'كلفة الإتاحة', 3, { min: 0, max: 50, step: 1 });
  const md = num(`${idPrefix}-mandatory`, 'الإلزامي', 4, { min: 0, max: 40, step: 1 });
  const aOut = el('div', { id: `${idPrefix}-alloc-out`, role: 'status', 'aria-live': 'polite' });

  const u = num(`${idPrefix}-u`, 'تكوين (u)', 5, { min: 0, max: 50, step: 1 });
  const s = num(`${idPrefix}-s`, 'دعم (s)', 10, { min: 0, max: 50, step: 1 });
  const eff = num(`${idPrefix}-eff`, 'الفعالية', 1, { min: 0, max: 2, step: 0.1 });
  const per = num(`${idPrefix}-per`, 'الفترات', 5, { min: 1, max: 12, step: 1 });
  const sOut = el('div', { id: `${idPrefix}-supp-out`, role: 'status', 'aria-live': 'polite' });

  const renderAlloc = () => {
    const r = allocation(Number(b.inp.value), Number(tr.inp.value), Number(ac.inp.value), Number(md.inp.value));
    if (r.status !== 'candidate') {
      aOut.replaceChildren(el('p', { class: 'res-warn wq-m-sub', text: `${r.status === 'invalid' ? 'مدخل غير صالح' : 'غير ممكن'}: ${r.reason}` }));
      return;
    }
    aOut.replaceChildren(el('p', { class: 'res-line wq-m-verdict', text: `أقصى مستفيدين: ${r.count} · الكلفة: ${r.cost} · (تدريب فقط: ${r.x}، إتاحة فقط: ${r.y}، الاثنان معًا: ${r.z})` }));
  };
  const renderSupport = () => {
    const r = support(Number(u.inp.value), Number(s.inp.value), Number(eff.inp.value), Number(per.inp.value));
    if (r.status !== 'candidate') {
      sOut.replaceChildren(el('p', { class: 'res-warn wq-m-sub', text: `مدخل غير صالح: ${r.reason}` }));
      return;
    }
    const tbl = el('table', { class: 'wq-m-table' },
      el('thead', {}, el('tr', {},
        el('th', { text: 'الفترة' }),
        el('th', { text: 'القدرة الأولية' }),
        el('th', { text: 'التكوين' }),
        el('th', { text: 'الدعم' }),
        el('th', { text: 'الوصول' }),
      )),
      el('tbody', {}, ...r.rows.map(row => el('tr', {},
        el('td', { text: String(row.period) }),
        el('td', { text: String(row.kStart) }),
        el('td', { text: String(row.U) }),
        el('td', { text: String(row.S) }),
        el('td', { text: String(row.reached) }),
      ))),
    );
    sOut.replaceChildren(
      el('p', { class: 'res-line wq-m-verdict', text: `مجموع الوصول خلال ${r.rows.length} فترات: ${r.total} · الرصيد النهائي للقدرة المحلية: ${r.finalK}` }),
      el('div', { class: 'scroll' }, tbl),
    );
  };

  for (const x of [b, tr, ac, md]) x.inp.addEventListener('input', renderAlloc);
  for (const x of [u, s, eff, per]) x.inp.addEventListener('input', renderSupport);

  compHost.replaceChildren(
    el('h3', { class: 'wq-m-title', text: 'توزيع التدريب والإتاحة ضمن ميزانية' }),
    el('div', { class: 'ctrl-row wq-m-actions' }, b.wrap, tr.wrap, ac.wrap, md.wrap),
    aOut,
    el('h3', { class: 'wq-m-title', text: 'مقارنة الدعم والتكوين عبر الفترات' }),
    el('div', { class: 'ctrl-row wq-m-actions' }, u.wrap, s.wrap, eff.wrap, per.wrap),
    sOut,
  );
  renderAlloc();
  renderSupport();
}

const timingHost = document.getElementById('timing-interactive');
if (timingHost) mountTiming(timingHost, { prefix: 'tm' });

const compHost = document.getElementById('complements-interactive');
if (compHost) mountComplements(compHost, { prefix: 'cp' });

const labTimingHost = document.getElementById('lab-timing-host');
if (labTimingHost) {
  const wrap = el('div', { class: 'wq-m-box' });
  const tBox = el('div', { id: 'lab-tm-section' });
  const cFold = el('details', { class: 'wq-m-comp-fold' },
    el('summary', { text: 'المكملات: توزيع التدريب والإتاحة + مقارنة الدعم والتكوين عبر الفترات' }),
  );
  const cBox = el('div', { id: 'lab-cp-section' });
  cFold.append(cBox);
  wrap.append(tBox, cFold);
  labTimingHost.replaceChildren(wrap);
  mountTiming(tBox, { prefix: 'lab-tm' });
  mountComplements(cBox, { prefix: 'lab-cp' });
}
