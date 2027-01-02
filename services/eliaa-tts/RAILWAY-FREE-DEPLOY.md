# ملف تجهيز نشر Eliaa-Zero على Railway

المشروع الحالي على **Trial: رصيد إجمالي $5 لمدة 30 يومًا، بلا بطاقة** وفق إفادة المؤلف. لا تثبت هذه الحالة رصيدًا شهريًا دائمًا بعد انتهاء التجربة. لا يُفعّل مسار التوليد الحي على الموقع الرسمي قبل إثبات خطة Free التالية وحدودها، وقياس استهلاك الحاوية الكاملة، وضبط سقف استخدام يمنع تجاوز رصيدها.

## 1. ميزانية تحتاج إلى تحقق قبل النشر

تُؤخذ الأسعار والحدود المعمول بها من حساب Railway عند النشر؛ تعذّر التحقق منها من هذه البيئة بسبب رفض الاتصال بصفحة التسعير.

- يجب قراءة صفحة Usage وPlan في حساب المؤلف بعد الانتقال من Trial، لا استنتاج الرصيد الدائم من تجربة الـ30 يومًا.
- أرقام RSS القديمة تخص عملية Python، ولا تشمل بالضرورة Node وffmpeg وpage cache. أضاف الخادم قياس `memory.current` و`memory.peak` من cgroup؛ حد القبول هو ذروة الحاوية كاملة تحت سقف الخطة الفعلي.
- عدادات الطلبات في `server.py` مؤقتة داخل العملية وتُصفّر عند النوم أو إعادة التشغيل. هي حاجز أولي، وليست سقفًا ماليًا شهريًا مستدامًا. يلزم عداد دائم أو حد إنفاق من Railway مثبت قبل فتح الخدمة لجميع القراء.
- عند وضع Cloudflare Worker أمام Railway، يُضبط `ELIAA_UPSTREAM_BEARER` سرًا متطابقًا في الخدمتين. عندئذ يرفض Railway الطلب المباشر حتى لو زوّر المرسل ترويسة `Origin`. يبقى حد الإنفاق الدائم شرطًا مستقلًا.

## 2. إعدادات النشر المقترحة بعد اجتياز البوابات

1. في مشروعك على Railway اختر **New → GitHub Repo → `LDSH-dksdl/wathiqa`**.
2. اختر الفرع: `feat/eliaa-zero-voice` (أو `main` بعد الدمج).
3. من **Settings**:
   - **Root Directory:** اتركه فارغًا (جذر المستودع، لأن الـDockerfile ينسخ أصول `assets/site/eliaa/`).
   - **Dockerfile Path:** `services/eliaa-tts/Dockerfile.railway-free`
   - **Config File Path** (اختياري): `services/eliaa-tts/railway.json`
   - **Serverless / App Sleeping:** فعّل **Enable Serverless (Sleep when idle)** (إلزامي لخطة Free).
   - **Replicas:** `1` فقط.
   - **Healthcheck Path:** `/health`
4. من **Networking → Generate Domain**: ولّد رابط `https://<service>.up.railway.app` (على المنفذ `8080` أو `$PORT` التلقائي).
5. تحقّق بفتح `https://<service>.up.railway.app/health`: يجب أن ترى:
   - `"ok": true`
   - `"mode": "low-mem-512mb"`
   - `"container_peak_mb"` دون حد ذاكرة الخطة الفعلي، مع هامش كافٍ للطلبات المتتابعة

## 3. الانتقال من Trial إلى Free

لا يمكن ضمان توافر Free أو بقاء الرابط أو الحدود والرصيد بعد Trial من ملف الإعداد وحده. يُتحقق من شاشة Plans/Usage في حساب المؤلف، ثم يُعاد النشر فقط إذا كانت الخطة لا تستلزم بطاقة أو دفعًا ويقع الاستهلاك المقاس ضمن حدودها.

## 4. طبقة التخزين الذكي على Cloudflare Workers Free (اختيارية ومجانية)

- `services/eliaa-tts/cf-free-proxy/worker.mjs` (`wathiqa-eliaa-edge-cache`) — معزول تمامًا عن الـWorkers الأربعة القائمة:
  - ضع رابط Railway في `ELIAA_UPSTREAM_URL` (عبر `wrangler secret put ELIAA_UPSTREAM_URL`).
  - العبارات غير الشخصية المتكررة تُحفظ في **Cloudflare Edge Cache** بمفتاح `SHA-256` فقط (`X-Wathiqa-Cacheable: 1`)، فلا توقظ حاوية Railway أصلًا عند تكرارها!
  - الردود الحرة الشخصية لا تُخزَّن في الكاش المشترك (`retention: "zero-raw-text"`).
- ضع رابط الـWorker (أو رابط Railway مباشرةً) في:
  - `assets/site/eliaa-zero/manifest.json` (`"dynamicEndpoint"`) أو `<meta name="eliaa-endpoint" content="...">`.
  - `connect-src` ضمن ترويسة CSP في الصفحات السبع المحمية.

## 5. الخصوصية والحدود الصادقة

- **الطبقة الأولى (927 مقطعًا على GitHub Pages):** خاصة 100% — صفر إرسال لأي خادم.
- **الطبقة الحية (Railway Free):** لا يسجّل الخادم ولا يحفظ أي نص على القرص أو الذاكرة بعد إغلاق الطلب (`retention: "zero"`). وتُظهر الواجهة إشعارًا صريحًا عند الاتصال بخدمة خارجية.
- **زمن الاستيقاظ البارد (`Cold Start`):** بعد نوم الحاوية (5–10 دقائق خمول)، يستغرق أول طلب نحو `10–25` ثانية للاستيقاظ وتحميل النموذج (`0.28 s` لتحميل `eliaa_fp16w_f32.onnx`)؛ والطلبات التالية في الجلسة نفسها تبدأ خلال ~`2–6` ثوانٍ على نواة واحدة (`RTF ≈ 0.695`).
