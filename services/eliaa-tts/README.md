# خادم البث الديناميكي لصوت Eliaa (`services/eliaa-tts`)

خادم بث صوتي عديم الحالة (stateless، صفر احتفاظ بنصوص القراء) يشغّل نموذج **Eliaa (`hamdallah/Sofelia-TTS-82M`, Apache-2.0)** الحقيقي على المعالج (CPU) خارج المتصفح:

- **بث NDJSON جملةً بجملة (`POST /speech`):** يبدأ المتصفح تشغيل الجملة الأولى فور توليدها (~1–2 ثانية)، بينما يولّد الخادم الجمل التالية بالتوازي ويبثّها قبل انتهاء الجملة الحالية — دون انتظار كامل الرد ودون أي تنزيل للنموذج على جهاز القارئ (`0 B`).
- **عزل نظيف للترخيص GPL-3.0:** يعمل `phonemize_daemon.mjs` (`espeak-ng.wasm`) كعملية Node.js منفصلة عبر نصوص JSON مجردة على `stdin/stdout`.
- **تطبيع عربي حتمي موحّد:** يستعمل `assets/site/eliaa/ar-speech-norm.mjs` نفسه في العميل والخادم.
- **إلغاء فوري:** عند إغلاق المتصفح أو كتم الصوت أو طرح سؤال جديد يُقطع البث (`AbortController`) ويتوقف الخادم فورًا بين الجمل (`BrokenPipeError`).
- **صفر خصوصية مهدورة:** لا يُسجّل أو يُحفظ نص القارئ على القرص أو في الذاكرة بعد إغلاق الطلب، وقائمة CORS مقصورة على `https://ldsh-dksdl.github.io` والاختبار المحلي.

## التشغيل المحلي

```bash
python3 services/eliaa-tts/server.py \
  --model /path/to/eliaa.onnx \
  --eliaa-dir assets/site/eliaa \
  --host 127.0.0.1 --port 8788 --threads 4
```

## البناء والتشغيل عبر Docker (يعمل دون تغيير على Cloudflare Containers أو Cloud Run أو Hugging Face Spaces)

```bash
docker build -f services/eliaa-tts/Dockerfile -t eliaa-zero-tts .
docker run --rm -p 8080:8080 eliaa-zero-tts
```
