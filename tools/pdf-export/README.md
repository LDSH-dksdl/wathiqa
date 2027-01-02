# توليد PDF للوثيقة ومقارنته

- `export_pdf.py`: يطبع الوثيقة من الموقع المنشور إلى PDF بمقاس A4، في وضع «في آخر الوثيقة» أو «في أماكنها».
- `compare_pdf.py`: يقارن PDF جديدًا بالمنشور، صفحةً صفحة، ويعدّ الروابط.

## التشغيل
1. `pip install playwright pypdf` ثم `playwright install chromium`
2. `python3 tools/pdf-export/export_pdf.py --url https://ldsh-dksdl.github.io/wathiqa/index.html --out /tmp/wathiqa-new.pdf`
3. `python3 tools/pdf-export/compare_pdf.py wathiqa.pdf /tmp/wathiqa-new.pdf`

## حدود معروفة (لم تُحل بعد)
- الحجم: الملف الناتج أكبر بكثير من المنشور (نحو 36 ميغابايت مقابل 7.7). يلزم خطوة ضغط بـ `qpdf` أو غيرها قبل النشر.
- الخطوط: يظهر خطان احتياطيان في الملف الناتج. يلزم تحديد السبب.
- الغلاف: لم يُحسم هل الغلاف يطابق الموقع أم القديم.
- لم يُولَّد PDF منشور من هذه الأداة بعد، ولا يجوز نشر الناتج قبل اعتماد الإخراج الورقي.
