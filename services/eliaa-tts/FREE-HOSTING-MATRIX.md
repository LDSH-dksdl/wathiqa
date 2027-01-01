# مصفوفة استضافة التوليد الصوتي الحي المجاني (`$0.00/mo`) — تحقق يناير 2027

مرجع عملي موثّق من المصادر الرسمية لكل منصة، لقرار المؤلف: **استكمال Eliaa-Zero v2 دون أي دفع أو اشتراك جديد ودون إبقاء حاسوب المؤلف مشغّلًا ودون فرض تنزيل النموذج على القارئ**.

| الخيار | التكلفة | بطاقة ائتمان؟ | الموارد والحدود الرسمية | التوافق مع سوريا / الشروط | ملاءمته لـEliaa-Zero |
|---|---|---|---|---|---|
| **GitHub Pages (الطبقة 1)** | `$0` (مفعّل) | لا | استضافة ثابتة، 927 مقطع MP3 (`14.46 MiB`) | متاح وعامل حاليًا | **معتمد ومنفّذ** — صفر تأخير وخصوصية 100% للبطاقات الـ414 والتنبيهات الـ71 |
| **Hugging Face ZeroGPU (الطبقة 3)** | **`$0/mo`** | **لا** | حساب شخصي مجاني (بريد موثّق، عمر >30 يومًا) يستضيف حتى **مساحتَين مجانيتَين** · **نصف NVIDIA RTX Pro 6000 Blackwell (48 GB VRAM)** · حصة الزائر المجهول **دقيقتان/يوم لكل IP** (5 دقائق لحساب HF مجاني، تتجدد بعد 24 ساعة) · Gradio فقط + PyTorch ≥ 2.8 | لا تتضمن شروط HF حظرًا بالاسم على سوريا، مع بند امتثال عام لضوابط التصدير (يُلزم التحقق من الحساب الفعلي) | **أفضل خيار مجاني حي ومستدام** — يعمل مباشرةً من المتصفح (`credentials: "omit"`) بحصة مستقلة لكل قارئ (**15–40 ردًا جديدًا يوميًا** بفضل الحجز المشدود 3–15 ثانية) |
| **Cloudflare Workers Free + DO SQLite Free** | `$0/mo` | لا | 100,000 طلب/يوم · 10 ms CPU/طلب · 128 MB RAM · DO SQLite مجاني (5 GB تخزين، 5M قراءة/يوم، 100k كتابة/يوم) | متاح (حساب المؤلف مؤكد على Free) | **ممتاز كدرع وكاش عبارات مشترك** (مفاتيح SHA-256) أمام خادم ذاتي لاحقًا، **لا** يشغّل نموذج 311 MiB، و**لا** يوضع كوسيط مجهول أمام ZeroGPU حتى لا يشترك القراء في IP واحد |
| **Render Free** | `$0` | لا | `0.1 CPU` · `512 MB RAM` · نوم بعد 15 دقيقة | **مستبعد قانونيًا:** البند `1.7 Export Control` في شروط Render (يوليو 2026) يحظر سوريا صراحةً مع إنهاء فوري للحساب | **مرفوض** (مانع قانوني + ذاكرة/معالج غير كافيين لنموذج FP32 بحجم 311 MiB) |
| **Railway Free** | `$0` (رصيد $5/شهر) | لا | `1 vCPU` · `512 MB RAM` كحد أقصى · نوم بعد 5–10 دقائق | لا يذكر سوريا بالاسم؛ امتثال عام | **غير كافٍ حاليًا** لنسخة ONNX FP32 (`311 MiB`) دون ضغط/تحقق FP16 مستقل لم يُنجَز بعد |
| **Oracle Cloud Always Free (ARM)** | `$0` دائم | **نعم** | 2–4 OCPU ARM · 12–24 GB RAM | تحقق بطاقة صارم ومخاطر رفض/قيود إقليمية | **غير متاح دون بطاقة مقبولة** |
| **Google Cloud Run Free** | `$0` ضمن الحصة | **نعم** | 180k vCPU-s · 360k GiB-s · 2M طلب/شهر | يتطلب حساب فوترة وبطاقة | **غير متاح دون بطاقة** |
| **Koyeb / Fly.io Free** | `$0` محدود | **نعم** | يطلب بطاقة للتحقق أو بعد فترة تجربة قصيرة | غير ملائم لقرار صفر بطاقة | **مستبعد** |
| **Colab / Kaggle / Lightning AI** | `$0` | لا | دفاتر تفاعلية / إعادة تشغيل كل 4 ساعات | غير مصممة كنقطة API عامة دائمة | **غير مستدامة لخادم ويب عام** |

## القرار المعماري النهائي (`A2+ Eliaa-Zero Free`)

1. **الطبقة 1 (GitHub Pages — خاصة 100%):** حزمة `927` مقطعًا حقيقية لـEliaa (`14.46 MiB`) + جلب استباقي تكيفي + `Cache Storage`.
2. **الطبقة 2 (كاش Cloudflare Workers Free الاختياري — `cf-free-proxy/`):** جاهز ومفصول تمامًا عن الـWorkers الأربعة القائمة؛ لا يُستخدم كوسيط مجهول أمام ZeroGPU، ويُستخدم عند ربط خادم Docker ذاتي.
3. **الطبقة 3 (التوليد الحي — `hf-zerogpu/`):** مسار **Gradio SSE** رسمي على **Hugging Face ZeroGPU** (نموذج `hamdallah/Sofelia-TTS-82M` برخصة Apache-2.0 يُحمّل من HF Hub مباشرةً دون تضخيم المستودع)، مدعوم مباشرةً داخل `assets/site/companion.js` مع إفصاح خصوصية واضح في إشعار التشغيل («خدمة خارجية»).
4. **الطبقة 4 (تراجع صادق دون تنزيل قسري):** مطابقة النواة المحفوظة ← نطق المتصفح المحلي العربي (`Web Speech API` موسوم «ليس Eliaa») ← خيار تنزيل محلي طوعي (`344 MiB` غير مفعّل افتراضيًا) ← المتابعة نصيًا بسلاسة.

## المصادر الرسمية المتحقّق منها (يناير 2027)

- Hugging Face Spaces Overview & ZeroGPU: `https://huggingface.co/docs/hub/spaces-overview` · `https://huggingface.co/docs/hub/spaces-zerogpu`
- Hugging Face Terms of Service: `https://huggingface.co/terms-of-service`
- Sofelia-TTS-82M Model Card (Apache-2.0): `https://huggingface.co/hamdallah/Sofelia-TTS-82M`
- Cloudflare Workers Limits & Durable Objects Free: `https://developers.cloudflare.com/workers/platform/limits/` · `https://developers.cloudflare.com/durable-objects/platform/pricing/`
- Render Free & Updated Terms (July 2026): `https://render.com/docs/free` · `https://render.com/docs/compute-plans` · `https://render.com/terms-update`
- Railway Free Plan & Terms: `https://docs.railway.com/pricing/free-plan` · `https://railway.com/legal/terms`
