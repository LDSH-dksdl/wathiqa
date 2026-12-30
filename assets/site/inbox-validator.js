/* Shared same-origin validator & one-shot sessionStorage transfer for annex/#inbox (T1).
 * Preserves all original wq-integration-1 / wq-review-49.1 rules without weakening. No network. */
(function (root) {
  'use strict';

  const MAX_BYTES = 90000;
  const PREFIX = 'wq-inbox-draft:';

  const VERSIONS = {
    guide: {
      permission: 'simulation-review',
      producer: 'guide',
      release: 'c62a5beff6001d1ab0fa92083c8b2eb20a73572e',
      schema: 'wq-integration-1',
      simulation_only: true,
      version: '07964d3e9126a1492899ec2e529b15c08420573860d742a82a7ef3beae0bb2c5',
      withdrawn: false,
    },
    inquiry: {
      permission: 'simulation-review',
      producer: 'inquiry',
      release: 'c62a5beff6001d1ab0fa92083c8b2eb20a73572e',
      schema: 'wq-integration-1',
      simulation_only: true,
      version: '39004396753ee877ecf20b4df9efd508f9254d3e5130bd3e05778b302e4f351f',
      withdrawn: false,
    },
  };

  const ALLOWED = {
    guide: {
      'م07': ['الخيار ومصدره', 'عائق الوصول', 'موافقة المشاركة ونطاقها', 'طريقة الوصول البديلة', 'موعد جواب متفق', 'مآل الإحالة'],
      'م09': ['المورد والموقع', 'الفترة المتاحة', 'حدود الاستخدام والمسؤولية', 'الكلفة والتشغيل والصيانة'],
      'م11': ['نوع التجربة', 'السند والمخول', 'الفرضية والنتيجة المرغوبة', 'خط أساس ومعيار نجاح', 'حدود الخطر وقاعدة الإيقاف', 'نتيجة وقيود الدليل'],
      'م12': ['مصدر الدرس ورمزه', 'السياق والمشكلة', 'دليل التحقق ونسخته', 'ما جُرب', 'ما ظهر من دليل', 'ما لم ينجح أو بقي مجهولًا', 'شروط نقل الدرس', 'تكييف محلي ومآل', 'حماية الخصوصية'],
      'م13': ['سؤال القرار', 'النتيجة', 'دليل مخالف أو تفسير منافس', 'حدود الثقة والتعميم'],
      'م14': ['مسودة التغيير وسببه', 'موعد مراجعة ومعيار'],
    },
    inquiry: {
      'م08': ['الإجراء والشرط', 'الغاية التي يحميها', 'الخطر عند تغييره', 'الخيار المقترح'],
      'م11': ['نوع التجربة', 'الفرضية والنتيجة المرغوبة', 'خط أساس ومعيار نجاح', 'حدود الخطر وقاعدة الإيقاف', 'نتيجة وقيود الدليل'],
      'م13': ['سؤال القرار', 'مصدر الدليل وتاريخه', 'طريقة الجمع والعينة', 'النتيجة', 'دليل مخالف أو تفسير منافس', 'حدود الثقة والتعميم', 'الإفصاح وإعادة النتائج', 'موعد تحديث المعرفة'],
      'م14': ['مسودة التغيير وسببه', 'فئات المتأثرين وقنوات الوصول', 'موعد مراجعة ومعيار'],
    },
  };

  const INQUIRY_HASHES = [
    'bcd6652fc503be7e364d59f84ea8193c8722a1dee030e23deb3a594b860ffb52',
    'e412891eaf11a08e4ef2397882cd676e054d39b2f618820c3f9d09f629a52159',
    '9cba666750f281ba4417374428ec5af1936a048827b7a630b0078c0e0b07b7dc',
    '089a519e760ef0249bf28e3d3f9dfc182c24e041048b4a219f127702927cdc1d',
    'aa4ea4e4789ef4d1bac223104028e338788af5a25111eaeef7f6c2fcb76fc986',
    '2b8b54dd6e4ecbe69707e0aa921d35c38ae803595d6bdd63938eda8803e00839',
    '48d5e17d2b67dcfaf251884d59715b86b8cf446fd6a142f8e12da19858df01b4',
    'fb0954081de6a72c915f5e4202005180b24a689529a5ee96e54adc1a5f5a903f',
    'eab6f0290954ae4019dbc51dfa7161034e92786e56fda5ed3777a26277ae7703',
  ];

  async function validateEnvelope(q, rawByteLength) {
    if (typeof rawByteLength === 'number' && rawByteLength > MAX_BYTES) {
      throw new Error('size');
    }
    if (!q || !Array.isArray(q.forms) || q.simulation_only !== true || !q.forms.length || q.forms.length > 6) {
      throw new Error('envelope');
    }
    const old = q.schema === 'wq-review-49.1' && !Object.hasOwn(q, 'producer');
    const src = old ? 'guide' : q.producer;
    if (typeof src !== 'string' || !Object.hasOwn(VERSIONS, src) || !['LOCAL', 'REVIEW', 'HOLD'].includes(q.status)) {
      throw new Error('producer_or_status');
    }
    const spec = VERSIONS[src];
    if (q.release !== spec.release || (!old && Object.keys(spec).some(k => q[k] !== spec[k]))) {
      throw new Error('version_mismatch');
    }
    if (!old && (q.withdrawn !== false || q.permission !== 'simulation-review')) {
      throw new Error('permission_or_withdrawn');
    }
    if (old && Object.keys(q).some(k => !['schema', 'release', 'simulation_only', 'status', 'forms'].includes(k))) {
      throw new Error('legacy_extra_key');
    }
    if (!old && Object.keys(q).some(k => !Object.hasOwn(spec, k) && !['status', 'forms'].includes(k) && !(src === 'guide' && k === 'lessonAllowed'))) {
      throw new Error('extra_key');
    }
    if (src === 'inquiry') {
      const bytes = new TextEncoder().encode(JSON.stringify(q.forms));
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
      if (!INQUIRY_HASHES.includes(hex)) throw new Error('inquiry_hash');
    }
    const keys = new Set();
    const entries = [];
    for (const a of q.forms) {
      if (!a || typeof a.code !== 'string' || !Object.hasOwn(ALLOWED[src], a.code) || keys.has(a.code) || a.draft !== true || !a.values || Array.isArray(a.values)) {
        throw new Error('form_invalid');
      }
      keys.add(a.code);
      let filled = 0;
      for (const [name, v] of Object.entries(a.values)) {
        if (v === null) continue;
        if (!ALLOWED[src][a.code].includes(name)) throw new Error('field_disallowed');
        if (typeof v !== 'string' || !v.trim() || v.length > 1500) throw new Error('field_value');
        entries.push({ code: a.code, name, value: v, label: a.code + ' · ' + name });
        filled++;
      }
      if (!filled) throw new Error('form_empty');
    }
    const required = src === 'inquiry' ? ['م08', 'م11', 'م13', 'م14'] : ['م07', 'م09', 'م11', 'م13'];
    if (required.some(k => !keys.has(k)) || (src === 'inquiry' && q.status === 'LOCAL')) {
      throw new Error('required_missing');
    }
    if (src === 'guide' && !old && (q.lessonAllowed !== keys.has('م12') || (q.status !== 'HOLD') !== keys.has('م14'))) {
      throw new Error('guide_contract');
    }
    const reviewOnly = old || q.status === 'HOLD';
    const label = old ? 'مسودة سابقة دون تعريف موثّق للمنشئ' : src === 'guide' ? 'دليل العاملين' : 'تمرين الاستقصاء من نموذج المرصد';
    const summary = label + ' · ' + q.schema + (old ? '' : ' · إصدار الأداة ⁦' + q.version.slice(0, 12) + '⁩') + ' · الأصل ⁦' + q.release + '⁩ · ' + q.status + ' . ' + (reviewOnly ? 'للقراءة فقط. يتوقف النقل إلى الخانات.' : 'تطابقت هوية المصدر المعلنة ونسخته. راجع الأصل والإذن الساري وعدم السحب قبل النقل. لا اعتماد أو توقيع إلكتروني هنا.');
    return { src, old, reviewOnly, status: q.status, schema: q.schema, release: q.release, version: q.version, summary, entries, forms: q.forms };
  }

  function makeToken() {
    if (root.crypto?.randomUUID) return root.crypto.randomUUID();
    const arr = new Uint8Array(16);
    root.crypto.getRandomValues(arr);
    return Array.from(arr, n => n.toString(16).padStart(2, '0')).join('');
  }

  let generation = 0;
  async function stageDraft(obj) {
    clearAllDrafts();
    const epoch = generation;
    let raw;
    try {
      raw = JSON.stringify(obj);
    } catch {
      return { ok: false, reason: 'invalid', message: 'تعذر تجهيز المسودة للمراجعة.' };
    }
    const byteLen = new TextEncoder().encode(raw).length;
    let validated;
    try {
      validated = await validateEnvelope(obj, byteLen);
    } catch {
      if (epoch !== generation) return {ok:false,reason:'cancelled'};
      return { ok: false, reason: 'invalid', message: 'تعذرت مطابقة المصدر أو الإصدار أو الحقول أو إذن المراجعة.' };
    }
    if (epoch !== generation) return {ok:false,reason:'cancelled'};
    const token = makeToken();
    try {
      root.sessionStorage.setItem(PREFIX + token, raw);
      return { ok: true, token, validated, epoch };
    } catch {
      return {
        ok: false,
        reason: 'storage_denied', epoch,
        validated,
        message: 'تعذّر استخدام التخزين المؤقت للمتصفح؛ تُعرض المسودة أدناه للمراجعة المحلية دون إلزامك بتنزيل ملف.',
      };
    }
  }

  function consumeDraft(token) {
    if (!token || typeof token !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(token)) return null;
    const key = PREFIX + token;
    try {
      const raw = root.sessionStorage.getItem(key);
      root.sessionStorage.removeItem(key);
      return raw;
    } catch {
      return null;
    }
  }

  function cancelDraft(token) {
    if (!token || typeof token !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(token)) return false;
    try {
      root.sessionStorage.removeItem(PREFIX + token);
      return true;
    } catch {
      return false;
    }
  }

  function clearAllDrafts() {
    generation++;
    try {
      const toDrop = [];
      for (let i = 0; i < root.sessionStorage.length; i++) {
        const k = root.sessionStorage.key(i);
        if (k && k.startsWith(PREFIX)) toDrop.push(k);
      }
      for (const k of toDrop) root.sessionStorage.removeItem(k);
      return toDrop.length;
    } catch {
      return 0;
    }
  }

  function renderInlinePreview(host, validated, message) {
    host.replaceChildren();
    const head = document.createElement('p');
    head.textContent = message + ' — ' + validated.summary;
    host.append(head);
    for (const item of validated.entries) {
      const p = document.createElement('p');
      p.textContent = item.label + ' — ' + item.value;
      host.append(p);
    }
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = 'أغلق المعاينة المؤقتة';
    closeBtn.onclick = () => host.replaceChildren();
    host.append(closeBtn);
  }

  root.addEventListener('pagehide', () => { generation++; });

  root.wqInboxValidator = Object.freeze({
    MAX_BYTES,
    VERSIONS,
    ALLOWED,
    INQUIRY_HASHES,
    validateEnvelope,
    stageDraft,
    isCurrent: epoch => epoch === generation,
    consumeDraft,
    cancelDraft,
    clearAllDrafts,
    renderInlinePreview,
  });
})(window);
