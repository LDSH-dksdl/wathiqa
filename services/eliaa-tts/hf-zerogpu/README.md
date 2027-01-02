---
title: Eliaa-Zero Live TTS (Wathiqa)
emoji: 🎙️
colorFrom: blue
colorTo: indigo
sdk: gradio
sdk_version: 5.49.1
python_version: "3.12"
app_file: app.py
pinned: false
license: apache-2.0
short_description: Live Arabic TTS (Eliaa / Sofelia-TTS-82M) for Wathiqa Reading Companion
models:
- hamdallah/Sofelia-TTS-82M
---

# Eliaa-Zero Live TTS — Hugging Face ZeroGPU Space

مسار التوليد الصوتي الديناميكي **المجاني (`$0/mo`، دون بطاقة ائتمان)** لردود رفيق القراءة الجديدة في مشروع **الوثيقة الجامعة**.

## خطوات التفعيل (3 دقائق، حساب شخصي مجاني)

1. أنشئ **Space** جديدًا على Hugging Face (يتطلب حسابًا شخصيًا مجانيًا موثّق البريد وأقدم من 30 يومًا — يسمح بمساحتَين مجانيتَين على ZeroGPU).
2. اختر:
   - **SDK:** `Gradio`
   - **Hardware:** `ZeroGPU` (نصف NVIDIA RTX Pro 6000 Blackwell، ذاكرة 48 GB VRAM)
   - **Visibility:** `Public` (مطلوب لاستدعاء API مجهول دون تضمين أي مفتاح سري في الواجهة الأمامية)
3. ارفع محتويات هذا المجلد إلى جذر الـSpace:
   - `app.py`
   - `ar_speech_norm.py`
   - `requirements.txt`
   - `packages.txt`
   - `README.md`
4. انتظر اكتمال البناء، ثم افتح الـSpace واختبر توليد جملة عربية جديدة للتأكد من صحة الصوت.
5. أضف رابط الـSpace المباشر (`https://<owner>-<space>.hf.space`) في:
   - `assets/site/eliaa-zero/manifest.json` تحت `"dynamicEndpoint"` (أو `<meta name="eliaa-endpoint" content="...">`).
   - `connect-src` ضمن ترويسات CSP في الصفحات السبع المحمية بـCSP.

## لماذا يستدعي المتصفح `hf.space` مباشرةً (`credentials: "omit"`) دون وسيط؟

لأن **ZeroGPU** يحتسب الحصة اليومية (**دقيقتان يوميًا** للزائر المجهول، **5 دقائق** لحساب HF مجاني، تتجدد بعد 24 ساعة من أول استخدام) **لكل عنوان IP متصل**. لو مرّت الطلبات عبر وسيط واحد (مثل Cloudflare Worker مجهول)، لاشترك جميع القراء في حصة عنوان IP واحد! الاستدعاء المباشر `credentials: "omit"` يحافظ على حصة مستقلة لكل قارئ ويعمل دون أي مفتاح سري.

- بفضل الحجز الديناميكي المشدود `@spaces.GPU(duration=_estimate_duration)` (`3–15` ثانية بدل الافتراضي `60` ثانية)، يحصل الزائر المجهول على **15–40 ردًا ديناميكيًا جديدًا يوميًا** فوق حزمة الـ**927 مقطعًا الثابتة** غير المحدودة.

## الخصوصية والتراخيص

- **الطبقة الأولى (927 مقطعًا على GitHub Pages):** خاصة 100% — لا يُرسَل أي نص لجهة خارجية.
- **هذه الطبقة (التوليد الحي للردود الجديدة فقط):** يُرسَل نص الرد المطلوب نطقه إلى هذا الـSpace. كودنا **لا يسجّل ولا يخزّن** أي نصوص (`flagging_mode="never"`، `analytics_enabled=False`)، وتنطبق سياسات بنية Hugging Face الأساسية؛ لذا تُظهر واجهة رفيق القراءة إشعارًا صريحًا: «توليد مباشر — خدمة خارجية».
- **التراخيص:** نموذج `hamdallah/Sofelia-TTS-82M` و`kokoro` برخصة **Apache-2.0**. يعمل `espeak-ng` (GPL-3.0-only) و`ffmpeg` كاعتماديات نظام معزولة.
