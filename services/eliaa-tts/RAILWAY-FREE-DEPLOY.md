# دليل نشر Eliaa-Zero الحي على Railway Free (`$0/mo` · `512 MB RAM` · `1 vCPU`)

صُمِّم هذا المسار منذ البداية وفق حدود **خطة Railway Free الدائمة** (لا يعتمد على أي امتياز تجريبي ينتهي بعد 30 يومًا، ولا يرتّب أي التزام مالي أو بطاقة ائتمان، ولا يُبقي حاسوب المؤلف مشغّلًا).

## 1. الميزانية الحسابية المؤكّدة (لماذا `< $5/شهر`؟)

الأسعار الرسمية من `https://docs.railway.com/pricing` (`RAM: $10/GB/mo` · `CPU: $20/vCPU/mo` · `Egress: $0.05/GB`):

- عند **الخمول** (`sleepApplication: true` دون أي اتصالات أو استطلاع خارجي خلفي): الحاوية تنام بعد **5–10 دقائق** → **تكلفة الخمول = `$0.00`**.
- عند **الاستيقاظ والعمل** (`~0.23–0.43 GB RAM`، واستهلاك `1 vCPU` أثناء التوليد فقط):
  - تكلفة ساعة يقظة فعلية واحدة: `≈ $0.003–$0.015` (أقل من سنت ونصف!).
  - **100 ساعة استجابة نشطة شهريًا** (مئات إلى آلاف الردود الجديدة فوق الـ927 مقطعًا الثابتة) تستهلك نحو **`$0.60–$1.50/شهر`** فقط — أي **أقل بكثير من رصيد `$5/شهر` المجاني الدائم**.
- **نقل البيانات (`Egress`):** كل رد MP3 (`32 kbps`) مدته 10 ثوانٍ = `40 KB` فقط → `1 GB` (`$0.05`) يكفي نحو **25,000 مقطع صوتي**.

## 2. خطوات النشر من لوحة Railway (3 دقائق)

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
   - `"rss_mb"` نحو `230–250 MB`

## 3. الانتقال السلس من Trial إلى Free بعد 30 يومًا

لأننا بنينا كل شيء داخل `Dockerfile.railway-free` ومتغيرات `ENV` القياسية (بلا cron، بلا دومين مخصّص على الحاوية، بلا volume دائم، وبنسخة `1 replica` واحدة):
1. عند انتهاء الـTrial، بدّل الخطة إلى **Free** من صفحة **Plans**.
2. اضغط **Redeploy** على الخدمة نفسها — ستعمل فورًا بنفس الرابط `*.up.railway.app` وبنفس حدود `512 MB / 1 vCPU` دون أي تعديل في الكود.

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
