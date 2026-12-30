/* Interactive Arabic UI panels for shared deterministic engines E01-E06 inside existing lab.html anchors.
 * Zero innerHTML, zero eval, zero network, zero mandatory file downloads. Preserves all existing lab.html widgets.
 */
(function () {
  'use strict';
  const E = window.wqReadinessEngines;
  if (!E) return;

  let reqSeq = 0;
  const engineURL = new URL('readiness-engines.js', document.currentScript.src);
  const pending = new Map();
  function stop(out) {
    const job = pending.get(out);
    if (!job) return;
    pending.delete(out);
    clearTimeout(job.timer);
    job.worker.terminate();
  }
  window.addEventListener('pagehide', () => { for (const out of pending.keys()) stop(out); });

  function el(tag, attrs, ...children) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text') n.textContent = v;
        else if (k === 'class') n.className = v;
        else if (k === 'checked') n.checked = Boolean(v);
        else if (v !== null && v !== undefined) n.setAttribute(k, String(v));
      }
    }
    for (const c of children) {
      if (c !== null && c !== undefined) n.append(c);
    }
    return n;
  }

  function makeStatusLine(resp, summary) {
    const map = {
      candidate: ['wq-eng-ok', 'مرشح حسابي افتراضي'],
      existing: ['wq-eng-ok', 'يكفي الموجود'],
      hold: ['wq-eng-warn', 'موقوف لحماية الشرط'],
      unresolved: ['wq-eng-warn', 'غير ممكن ضمن القيود'],
      invalid: ['wq-eng-err', 'مدخل غير صالح'],
      limit: ['wq-eng-warn', 'توقف الحساب دون نتيجة'],
      cancelled: ['wq-eng-warn', 'أُلغي الطلب'],
    };
    const [cls, label] = map[resp.status] || ['wq-eng-warn', resp.status];
    return el('p', { class: 'wq-eng-status ' + cls, role: 'status', 'aria-live': 'polite' },
      el('strong', { text: label + ': ' }),
      summary
    );
  }

  function makeBox(id, title, subtitle) {
    const body = el('div', { class: 'wq-eng-body' });
    const out = el('div', { class: 'wq-eng-out', 'aria-live': 'polite' });
    const box = el('div', { id, class: 'wq-eng-panel' },
      el('h3', { text: title }),
      el('p', { class: 'wq-eng-sub', text: subtitle }),
      body,
      out
    );
    return { box, body, out };
  }

  function makeActions(onRun, onReset, onCancel) {
    return el('div', { class: 'wq-eng-actions' },
      el('button', { type: 'button', class: 'wq-eng-primary', text: 'احسب الآن' }),
      el('button', { type: 'button', text: 'إعادة ضبط المثال' }),
      el('button', { type: 'button', text: 'إلغاء' })
    );
  }

  function bindActions(actions, onRun, onReset, onCancel) {
    const btns = actions.querySelectorAll('button');
    btns[0].addEventListener('click', onRun);
    btns[1].addEventListener('click', onReset);
    btns[2].addEventListener('click', () => {stop(actions.closest('.wq-eng-panel').querySelector('.wq-eng-out')); onCancel();});
  }

  function makeJsonDetails(label, getInitial, onApply) {
    const ta = el('textarea', { class: 'wq-eng-json', rows: 6, dir: 'ltr', 'aria-label': label });
    ta.value = JSON.stringify(getInitial(), null, 2);
    const btn = el('button', { type: 'button', text: 'طبّق المدخلات المعدلة وأعد الحساب' });
    const msg = el('span', { class: 'wq-eng-sub' });
    btn.addEventListener('click', () => {
      try {
        if (ta.value.length > 65536) throw Error('تجاوز حجم المدخل المسموح');
        const parsed = JSON.parse(ta.value);
        msg.textContent = '';
        onApply(parsed);
      } catch (e) {
        msg.textContent = ' صيغة JSON غير صحيحة: ' + e.message;
      }
    });
    return {
      node: el('details', { class: 'wq-eng-adv' },
        el('summary', { text: label }),
        ta,
        el('div', { class: 'wq-eng-actions' }, btn, msg)
      ),
      sync: obj => { ta.value = JSON.stringify(obj, null, 2); },
    };
  }

  // ---------- Style injected once safely via <style> inside lab.html (no inline style attr!) ----------
  function runWithGuard(engine, fixture, inputs, options, out, render) {
    const id = ++reqSeq;
    stop(out);
    out.textContent = 'جارٍ الحساب…';
    function failed(reason) {
      stop(out);
      out.replaceChildren(makeStatusLine({status:'limit'},reason));
    }
    try {
      const worker = new Worker(engineURL);
      const job = {worker,timer:setTimeout(() => failed('انتهت مهلة الحساب.'),2500)};
      pending.set(out,job);
      worker.onerror = () => { if (pending.get(out) === job) failed('تعذر تشغيل المحرك المحلي.'); };
      worker.onmessage = ({data:resp}) => {
        if (pending.get(out) !== job || resp.requestId !== id) return;
        stop(out);
        out.replaceChildren();
        if (resp.status === 'invalid' || resp.status === 'limit') out.append(makeStatusLine(resp,resp.reasons.join(' · ')));
        else render(resp,out);
      };
      worker.postMessage({engine,fixture,inputs,options,requestId:id,release:E.RELEASE});
    } catch { failed('تعذر بدء الحساب المحلي.'); }
  }

  // ---------- E01: discover.py inside #composition ----------
  function mountE01(host) {
    const { box, body, out } = makeBox(
      'eng-e01',
      'اكتشف مسارًا من العروض (E01)',
      'يفحص تقاطع عروض البحث والمراجعة المستقلة والاستلام قبل أي حجز فعلي. تعديل المدة أو سحب عرض المراجعة يغيّر النتيجة فورًا.'
    );
    const keepReviewer = el('input', { type: 'checkbox', id: 'e01-rev', checked: true });
    const dueInp = el('input', { type: 'number', id: 'e01-due', min: 1, max: 12, value: 4 });
    const resDur = el('input', { type: 'number', id: 'e01-dur', min: 1, max: 6, value: 2 });
    const form = el('div', { class: 'wq-eng-grid' },
      el('label', { class: 'wq-eng-chk' }, keepReviewer, ' إبقاء عرض المراجعة المستقلة (مركز ب / م1)'),
      el('label', {}, 'الأجل الأقصى للسؤال: ', dueInp),
      el('label', {}, 'مدة البحث (فترات): ', resDur)
    );
    let customData = null;
    const buildInput = () => {
      if (customData) return customData;
      const d = JSON.parse(JSON.stringify(E.FIXTURES.network));
      if (!keepReviewer.checked) d.offers = d.offers.filter(o => o.role !== 'review');
      const due = Number(dueInp.value), dur = Number(resDur.value);
      for (const q of d.questions) { q.due = due; q.duration.research = dur; }
      return d;
    };
    const jsonBox = makeJsonDetails('للمختص: حرّر بيانات الشبكة JSON', buildInput, obj => { customData = obj; runNow(); });
    const runNow = () => runWithGuard('E01', null, buildInput(), {}, out, (resp, node) => {
      const totalCands = resp.result.questions.reduce((s, q) => s + q.candidates.length, 0);
      node.append(makeStatusLine(resp, `${resp.result.questions.length} سؤال · ${totalCands} مسار مرشح · ${resp.result.competing_slots.length} تعارض مواعيد`));
      for (const q of resp.result.questions) {
        const txt = q.candidates.length
          ? q.candidates.map(ch => ch.map(s => `${s.offer} (${s.start}–${s.end})`).join(' ← ')).join(' | ')
          : 'لا مسار كامل متاح';
        node.append(el('p', { class: 'wq-eng-row', text: `${q.question} — ${txt}` }));
      }
      if (resp.result.competing_slots.length) {
        node.append(el('p', { class: 'wq-eng-sub', text: 'تداخل على مورد مشترك: ' + resp.result.competing_slots.map(c => c.questions.join(' × ') + ' [' + c.overlap.map(o => `${o[0]}:${o[1]}-${o[2]}`).join(', ') + ']').join('؛ ') }));
      }
    });
    const actions = makeActions();
    bindActions(actions, runNow, () => {
      customData = null; keepReviewer.checked = true; dueInp.value = 4; resDur.value = 2;
      jsonBox.sync(buildInput()); runNow();
    }, () => {

      out.replaceChildren(makeStatusLine({ status: 'cancelled' }, 'توقف العرض المؤقت دون تغيير الأصل.'));
    });
    for (const c of [keepReviewer, dueInp, resDur]) c.addEventListener('input', () => { customData = null; jsonBox.sync(buildInput()); runNow(); });
    body.append(form, actions, jsonBox.node);
    host.append(box);
    runNow();
  }

  // ---------- E03: portfolio.py inside #composition ----------
  function mountE03(host) {
    const { box, body, out } = makeBox(
      'eng-e03',
      'وازن المحلي والمشترك (E03)',
      'يجمع القضايا ضمن ميزانية وتقويم واحد ويحمي الحجوزات القائمة، مع احتساب العمل المشترك مرة واحدة فقط.'
    );
    const budgetInp = el('input', { type: 'number', id: 'e03-budget', min: 0, max: 30, value: E.FIXTURES.portfolio.budget });
    const horizonInp = el('input', { type: 'number', id: 'e03-horizon', min: 1, max: 16, value: E.FIXTURES.portfolio.horizon });
    let customData = null;
    const buildInput = () => {
      if (customData) return customData;
      const d = JSON.parse(JSON.stringify(E.FIXTURES.portfolio));
      d.budget = Number(budgetInp.value);
      d.horizon = Number(horizonInp.value);
      return d;
    };
    const jsonBox = makeJsonDetails('للمختص: حرّر بيانات المحفظة JSON', buildInput, obj => { customData = obj; runNow(); });
    const runNow = () => runWithGuard('E03', null, buildInput(), {}, out, (resp, node) => {
      const f = resp.result.feasible;
      node.append(makeStatusLine(resp, f.length
        ? `${f.length} بديل ممكن · أقل كلفة ${f[0].cost} · أبكر انتهاء ${f[0].finish} · distinct_tasks=${resp.result.distinct_tasks}`
        : 'لا بديل يحقق الميزانية والآجال والحجوزات المحمية.'));
      for (const item of f.slice(0, 6)) {
        node.append(el('p', { class: 'wq-eng-row', text: `الخيارات [${item.options.join('، ')}] — الكلفة ${item.cost}، الانتهاء ${item.finish}: ${item.schedule.map(s => `${s.task} (${s.start}–${s.end})`).join(' · ')}` }));
      }
      if (f.length > 6) node.append(el('p', { class: 'wq-eng-sub', text: `يُعرض أول 6 بدائل من أصل ${f.length}.` }));
    });
    const actions = makeActions();
    bindActions(actions, runNow, () => {
      customData = null; budgetInp.value = E.FIXTURES.portfolio.budget; horizonInp.value = E.FIXTURES.portfolio.horizon;
      jsonBox.sync(buildInput()); runNow();
    }, () => out.replaceChildren(makeStatusLine({ status: 'cancelled' }, 'توقف الحساب.')));
    for (const c of [budgetInp, horizonInp]) c.addEventListener('input', () => { customData = null; jsonBox.sync(buildInput()); runNow(); });
    body.append(el('div', { class: 'wq-eng-grid' },
      el('label', {}, 'الميزانية: ', budgetInp),
      el('label', {}, 'الأفق (فترات): ', horizonInp)
    ), actions, jsonBox.node);
    host.append(box);
    runNow();
  }

  // ---------- E06: renewal.py inside #composition ----------
  function mountE06(host) {
    const { box, body, out } = makeBox(
      'eng-e06',
      'جرّب تجديد قدرة من الموجود (E06)',
      'يربط 178 حركة مع عقود (المنتج، السياق، المقياس، الإصدار) ويحسب البدائل أو المفقودات أو التعارض مع بصمة مرجعية مطابقة لـ Python.'
    );
    const scenLabels = {
      renewal_example: 'مثال المعرفة والمكتبة (renewal-example)',
      renewal_heat: 'مثال الحرارة والموارد (renewal-heat)',
      renewal_reuse: 'مثال إعادة الاستخدام والبلدية (renewal-reuse)',
    };
    const scenKeys = Object.keys(scenLabels);
    const scenSel = el('select', { id: 'e06-scenario', 'aria-label': 'السيناريو' },
      ...scenKeys.map(k => el('option', { value: k, text: scenLabels[k] }))
    );
    const appealChk = el('input', { type: 'checkbox', id: 'e06-appeal', checked: true });
    const permChk = el('input', { type: 'checkbox', id: 'e06-perm', checked: true });
    const permName = el('span', { id: 'e06-perm-action', class: 'wq-eng-sub' });
    const budgetInp = el('input', { type: 'number', id: 'e06-budget', min: 0, max: 40, value: E.FIXTURES.renewal_example.budget });
    const syncPermLabel = () => {
      const acts = E.FIXTURES[scenSel.value].actions || [];
      const last = acts[acts.length - 1];
      permName.textContent = last ? `(${last.id}${last.movement ? ' · ' + last.movement : ''})` : '';
    };
    let customData = null;
    const buildInput = () => {
      if (customData) return customData;
      const d = JSON.parse(JSON.stringify(E.FIXTURES[scenSel.value]));
      d.budget = Number(budgetInp.value);
      if (!appealChk.checked) d.safeguards.appeal = false;
      if (!permChk.checked) {
        const last = d.actions[d.actions.length - 1];
        if (last) last.permission = false;
      }
      return d;
    };
    const jsonBox = makeJsonDetails('للمختص: حرّر عقد التجديد JSON', buildInput, obj => { customData = obj; runNow(); });
    const runNow = () => runWithGuard('E06', null, buildInput(), {}, out, (resp, node) => {
      const r = resp.result;
      if (r.status === 'hold') {
        node.append(makeStatusLine(resp, 'الضمانات الناقصة: ' + r.missing.join('، ')));
        return;
      }
      const sig16 = E.signature(r).slice(0, 16);
      node.append(makeStatusLine(resp, `الحركات: ${r.catalog_count} · المرشحات: ${r.variant_count} · محفظة كاملة: ${r.portfolio.length} · جزئية: ${r.partial_portfolios.length} · مرفوض: ${r.rejected.length} · فجوات: ${r.route_gaps.length} · بصمة: ${sig16}`));
      for (const o of r.opportunities) {
        node.append(el('p', { class: 'wq-eng-row', text: `${o.purpose} (${o.recipient}) — ${o.alternatives.length ? `${o.alternatives.length} بديل (أقل كلفة ${o.alternatives[0].cost}، انتهاء ${o.alternatives[0].finish})` : 'لا بديل مكتمل'}` }));
      }
      if (r.rejected.length) {
        node.append(el('p', { class: 'wq-eng-sub', text: 'إجراءات/إيصالات مستبعدة: ' + r.rejected.map(x => `${x.action || x.asset}: ${x.reason}`).join('؛ ') }));
      }
      if (r.route_gaps.length) {
        node.append(el('p', { class: 'wq-eng-sub', text: 'فجوات مسار: ' + r.route_gaps.slice(0, 3).map(g => `${g.receiver}: ${g.reason}`).join('؛ ') }));
      }
      node.append(el('p', { class: 'wq-eng-sub', text: 'حد النموذج: ' + r.limitation }));
    });
    const selectScenario = key => {
      scenSel.value = key;
      customData = null;
      appealChk.checked = true;
      permChk.checked = true;
      budgetInp.value = E.FIXTURES[key].budget;
      syncPermLabel();
      jsonBox.sync(buildInput());
      runNow();
    };
    const moveParam = new URLSearchParams(location.search).get('move');
    if (moveParam) {
      const ctx = el('div', { id: 'lab-move-context', role: 'region', 'aria-label': 'سياق الحركة الواردة من المستكشف' });
      const validMove = Boolean(E.MOVES && Object.hasOwn(E.MOVES, moveParam));
      if (!validMove) {
        ctx.append(
          el('p', { class: 'wq-eng-status wq-eng-err' },
            el('strong', { text: 'معرّف غير معروف: ' }),
            `الحركة «${moveParam}» غير موجودة في سجل الـ178 حركة؛ لم يُفترض أي ارتباط أو مرشح تجديد.`
          ),
          el('p', { class: 'wq-eng-sub' },
            'الأمثلة المعروضة أدناه مستقلة تمامًا. ',
            el('a', { href: '../explore.html', text: 'العودة إلى مستكشف العلاقات' })
          )
        );
      } else {
        const moveTitle = E.MOVES[moveParam];
        const enc = encodeURIComponent(moveParam);
        const matches = scenKeys.map(k => ({
          key: k,
          label: scenLabels[k],
          actions: (E.FIXTURES[k].actions || []).filter(a => a.movement === moveParam),
        })).filter(m => m.actions.length > 0);
        const navLinks = el('p', { class: 'wq-eng-sub' },
          el('a', { href: `../explore.html#move=${enc}`, text: `العودة إلى ${moveParam} في المستكشف` }),
          ' · ',
          el('a', { href: `../annex/#move=${enc}`, text: 'بطاقة الحركة في الملحق' }),
          ...(moveParam !== 'د7' ? [' · ', el('a', { href: `institutional.html#move=${enc}`, text: 'فحص العرض والموعد في المؤسسات' })] : [])
        );
        if (matches.length) {
          scenSel.value = matches[0].key;
          budgetInp.value = E.FIXTURES[scenSel.value].budget;
          jsonBox.sync(buildInput());
          ctx.append(
            el('p', { class: 'wq-eng-status' },
              el('strong', { text: `سياق الحركة: ${moveParam} · ${moveTitle} — ` }),
              `تطابق مباشر في ${matches.length} ${matches.length === 1 ? 'مثال تجديد' : 'أمثلة تجديد'} ضمن العقود الثلاثة المنشورة.`
            ),
            el('div', { class: 'wq-eng-actions' },
              ...matches.map(m => {
                const btn = el('button', { type: 'button', text: `${m.label}: ${m.actions.map(a => a.id).join('، ')}` });
                btn.addEventListener('click', () => selectScenario(m.key));
                return btn;
              })
            ),
            el('p', { class: 'wq-eng-sub', text: 'حالة المورد والتوقف: قابل للاستكشاف ضمن مثال حسابي مشروط؛ لا يثبت توفر مورد أو إذن أو أثر ميداني.' }),
            navLinks
          );
        } else {
          ctx.append(
            el('p', { class: 'wq-eng-status wq-eng-warn' },
              el('strong', { text: `سياق الحركة: ${moveParam} · ${moveTitle} — ` }),
              'لا يتوفر مرشح تجديد جاهز للحركة ضمن الأمثلة الثلاثة المحدودة — لم نولّد علاقة بلا شاهد.'
            ),
            el('p', { class: 'wq-eng-sub', text: moveParam === 'د7'
              ? 'د7: لا طرف مسمى في الفهرس؛ لا إسناد للتنفيذ. المثال المعروض أدناه مستقل.'
              : 'المثال المعروض أدناه مستقل ولم يُربط بهذه الحركة. يمكن للمختص تحرير عقد JSON أو الرجوع لبطاقة الحركة.' }),
            navLinks
          );
        }
      }
      box.insertBefore(ctx, body);
      setTimeout(() => box.scrollIntoView({ block: 'start' }), 60);
    }
    syncPermLabel();
    const actions = makeActions();
    bindActions(actions, runNow, () => {
      customData = null; appealChk.checked = true; permChk.checked = true;
      budgetInp.value = E.FIXTURES[scenSel.value].budget;
      syncPermLabel();
      jsonBox.sync(buildInput()); runNow();
    }, () => out.replaceChildren(makeStatusLine({ status: 'cancelled' }, 'أُلغي تشغيل التجديد.')));
    scenSel.addEventListener('change', () => {
      customData = null;
      budgetInp.value = E.FIXTURES[scenSel.value].budget;
      syncPermLabel();
      jsonBox.sync(buildInput());
      runNow();
    });
    for (const c of [appealChk, permChk, budgetInp]) c.addEventListener('input', () => { customData = null; jsonBox.sync(buildInput()); runNow(); });
    body.append(el('div', { class: 'wq-eng-grid' },
      el('label', {}, 'السيناريو: ', scenSel),
      el('label', {}, 'الميزانية: ', budgetInp),
      el('label', { class: 'wq-eng-chk' }, appealChk, ' حق الاعتراض سارٍ'),
      el('label', { class: 'wq-eng-chk' }, permChk, ' إذن الفعل الأخير سارٍ ', permName)
    ), actions, jsonBox.node);
    host.append(box);
    runNow();
  }

  // ---------- E04: windows.py inside #orders (reuses E03 assess!) ----------
  function mountE04(host) {
    const { box, body, out } = makeBox(
      'eng-e04-panel',
      'بدّل جولات المحطة — 16 شاهدًا (E04 فوق نواة E03)',
      'يولّد الجداول الزمنية الستة عشر من نواة المحفظة المشتركة نفسها (دون محرك مستقل).'
    );
    const resp = E.run({ engine: 'E04', requestId: ++reqSeq });
    const w = resp.result;
    const keys = [['12', 'الأولى والثانية'], ['13', 'الأولى والثالثة'], ['1', 'الأولى فقط'], ['3', 'الثالثة فقط']];
    const cols = ['صنع', 'تعلم', 'صنع فقط', 'تعلم فقط'];
    const tbl = el('table', { class: 'wq-eng-tbl' },
      el('thead', {}, el('tr', {}, el('th', { text: 'الجولات' }), ...cols.map(c => el('th', { text: c })))),
      el('tbody', {}, ...keys.map(([k, lbl]) => el('tr', {},
        el('td', { text: lbl }),
        ...cols.map(c => {
          const sched = w[k][c];
          return el('td', { text: sched.length ? sched.map(x => `${x.task} ${x.start}`).join(' · ') : 'متعذّر' });
        })
      )))
    );
    out.append(makeStatusLine(resp, '16 نتيجة محسوبة حيًا فوق نواة E03.'), el('div', { class: 'wq-eng-scroll' }, tbl));
    body.append(box.querySelector('.wq-eng-sub'));
    box.append(out);
    host.append(box);
  }

  // ---------- E02: plan.py inside #record ----------
  function mountE02(host) {
    const { box, body, out } = makeBox(
      'eng-e02-panel',
      'أصغر تغيير يبلغ الهدف (E02)',
      'يفحص أقل مجموعات التغيير المأذونة بالاحتواء ضمن الميزانية والأجل، ويتوقف فور غياب أي ضمانة.'
    );
    const budgetInp = el('input', { type: 'number', id: 'e02-budget', min: 0, max: 30, value: E.FIXTURES.case.budget });
    const deadInp = el('input', { type: 'number', id: 'e02-deadline', min: 1, max: 16, value: E.FIXTURES.case.deadline });
    const revChk = el('input', { type: 'checkbox', id: 'e02-review', checked: true });
    const existChk = el('input', { type: 'checkbox', id: 'e02-exist', checked: false });
    let customData = null;
    const buildInput = () => {
      if (customData) return customData;
      const d = JSON.parse(JSON.stringify(E.FIXTURES.case));
      d.budget = Number(budgetInp.value);
      d.deadline = Number(deadInp.value);
      if (!revChk.checked) d.safeguards.independent_review = '';
      if (existChk.checked && !d.given.includes('نسخة مقبولة')) d.given.push('نسخة مقبولة');
      return d;
    };
    const jsonBox = makeJsonDetails('للمختص: حرّر حالة الخطة JSON', buildInput, obj => { customData = obj; runNow(); });
    const runNow = () => runWithGuard('E02', null, buildInput(), {}, out, (resp, node) => {
      const r = resp.result;
      if (r.status === 'hold') {
        node.append(makeStatusLine(resp, 'موقوف لغياب الضمانة: ' + r.missing.join('، ')));
        return;
      }
      node.append(makeStatusLine(resp, `${r.alternatives.length} بديل أصغري · صاحب الهدف: ${r.selected_by} · قاعدة الإيقاف: ${r.stop_rule}`));
      for (const a of r.alternatives) {
        node.append(el('p', { class: 'wq-eng-row', text: `كلفة ${a.cost} · انتهاء ${a.finish}: ${a.schedule.map(s => `${s.change} (${s.start})`).join(' ← ')}` }));
      }
    });
    const actions = makeActions();
    bindActions(actions, runNow, () => {
      customData = null; budgetInp.value = E.FIXTURES.case.budget; deadInp.value = E.FIXTURES.case.deadline;
      revChk.checked = true; existChk.checked = false; jsonBox.sync(buildInput()); runNow();
    }, () => out.replaceChildren(makeStatusLine({ status: 'cancelled' }, 'أُلغي حساب الخطة.')));
    for (const c of [budgetInp, deadInp, revChk, existChk]) c.addEventListener('input', () => { customData = null; jsonBox.sync(buildInput()); runNow(); });
    body.append(el('div', { class: 'wq-eng-grid' },
      el('label', {}, 'الميزانية: ', budgetInp),
      el('label', {}, 'الأجل (1–16): ', deadInp),
      el('label', { class: 'wq-eng-chk' }, revChk, ' مراجعة مستقلة متوفرة'),
      el('label', { class: 'wq-eng-chk' }, existChk, ' الهدف متحقق سلفًا')
    ), actions, jsonBox.node);
    host.append(box);
    runNow();
  }

  // ---------- E05: handover.py inside #reuse ----------
  function mountE05(host) {
    const { box, body, out } = makeBox(
      'eng-e05-panel',
      'جرّب الدليل ثم افصله (E05)',
      'يختبر قاعدة التوجيه على بطاقات محجوزة لكل فئة على حدة؛ أي تراجع في فئة واحدة يوقف التعديل.'
    );
    const useRes = el('input', { type: 'checkbox', id: 'e05-research', checked: true });
    const accepted = el('input', { type: 'checkbox', id: 'e05-accepted', checked: true });
    const roundInp = el('input', { type: 'number', id: 'e05-round', min: 1, max: 10, value: E.FIXTURES.receipt.decision_round });
    const edSel = el('select', { id: 'e05-edition', 'aria-label': 'إصدار الدليل' },
      el('option', { value: 'نموذج 1', text: 'نموذج 1 (مطابق)' }),
      el('option', { value: 'نموذج 2', text: 'نموذج 2 (إصدار مختلف)' })
    );
    let customData = null;
    const buildInput = () => {
      if (customData) return customData;
      const d = JSON.parse(JSON.stringify(E.FIXTURES.receipt));
      d.receipt.accepted = accepted.checked;
      d.decision_round = Number(roundInp.value);
      d.receipt.edition = edSel.value;
      return d;
    };
    const jsonBox = makeJsonDetails('للمختص: حرّر إيصال التسلّم JSON', buildInput, obj => { customData = obj; runNow(); });
    const runNow = () => runWithGuard('E05', null, buildInput(), { useResearch: useRes.checked }, out, (resp, node) => {
      const r = resp.result;
      const grp = Object.keys(r.baseline).map(g => `${g}: ${r.baseline[g][0]}/${r.baseline[g][1]} ← ${r.trial[g][0]}/${r.trial[g][1]}`).join(' | ');
      node.append(makeStatusLine(resp, `${r.decision} · ${grp}`));
      if (r.reasons.length) node.append(el('p', { class: 'wq-eng-sub', text: 'أسباب التوقف: ' + r.reasons.join(' · ') }));
      node.append(el('p', { class: 'wq-eng-sub', text: `المختار: ${JSON.stringify(r.selected)} · سند المراجعة: ${r.evidence}` }));
    });
    const actions = makeActions();
    bindActions(actions, runNow, () => {
      customData = null; useRes.checked = true; accepted.checked = true; roundInp.value = E.FIXTURES.receipt.decision_round; edSel.value = 'نموذج 1';
      jsonBox.sync(buildInput()); runNow();
    }, () => out.replaceChildren(makeStatusLine({ status: 'cancelled' }, 'توقف الفحص.')));
    for (const c of [useRes, accepted, roundInp, edSel]) c.addEventListener('input', () => { customData = null; jsonBox.sync(buildInput()); runNow(); });
    body.append(el('div', { class: 'wq-eng-grid' },
      el('label', { class: 'wq-eng-chk' }, useRes, ' وصلة البحث مفعّلة'),
      el('label', { class: 'wq-eng-chk' }, accepted, ' سند الاستلام مقبول'),
      el('label', {}, 'جولة القرار: ', roundInp),
      el('label', {}, 'إصدار الدليل: ', edSel)
    ), actions, jsonBox.node);
    host.append(box);
    runNow();
  }

  const cHost = document.getElementById('eng-e01-e03-e06');
  if (cHost) { mountE01(cHost); mountE03(cHost); mountE06(cHost); }
  const oHost = document.getElementById('eng-e04');
  if (oHost) mountE04(oHost);
  const rHost = document.getElementById('eng-e02');
  if (rHost) mountE02(rHost);
  const uHost = document.getElementById('eng-e05');
  if (uHost) mountE05(uHost);
})();
