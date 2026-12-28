مختبر الجاهزية الوطنية — مشروع الوثيقة الجامعة

فك الضغط مع الحفاظ على المجلدات. يحتاج التجديد إلى moves.csv بجانب مجلد engines.
من داخل engines شغّل باستخدام Python 3 حديث ومكتبته القياسية فقط.

python discover.py network.json
python plan.py case.json
python portfolio.py portfolio.json
python windows.py
python handover.py receipt.json
python handover.py receipt.json --disconnect
python run_renewal.py renewal-example.json
python run_renewal.py renewal-heat.json
python run_renewal.py renewal-reuse.json

كل الوقائع والأدوار والأوقات والوحدات افتراضية. احتفظ بنسخة من المثال قبل تعديل المدخلات.
في network.json اسحب عرض المراجعة وافحص الفرص المتبقية. اكتشاف مسار لا يعني حجز المورد.
في case.json وportfolio.json غيّر سقف المورد أو موعد توفره. افحص الجدول والكلفة والأعمال المتعذرة.
في windows.py قارن ترتيب التصنيع والتعلم باختلاف خانات المحطة.
في receipt.json غيّر القبول أو الصلاحية وقارن بالمسار المفصول عن الدليل. افحص مآل كل فئة على حدة.
في renewal-example.json اسحب قبول النشر من المكتبة وشاهد ما يبقى للتعلّم والبحث.
في renewal-heat.json اختبر أثر غياب أحد الموارد على إمكان فحص البدائل.
الفحص محدود بالبدائل والشروط المصرح بها وحجم الأمثلة الصغيرة. لا يُدخل أحد بيانات حقيقية أو شخصية.
تقدير الاختصاص والحق والقبول والتكافؤ مهمة أصحاب الاختصاص. يلزم إذن مستقل قبل أي تطبيق فعلي.
