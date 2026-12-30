/* Shared deterministic browser engines E01-E06 (PR56 G1).
 * Exact semantic port of national-readiness/engines/{discover,plan,portfolio,windows,handover,renewal}.py
 * Zero external dependencies, zero network, zero eval. Safe under strict CSP/SRI.
 */
(function (root) {
  'use strict';

  const RELEASE = 'e024c30a525f9730c48c00a1e7c99e56cf5289bd';
  const MOVES = {"ت1":"ما يُطلب في التقويم","ت2":"ما يُحكم به على المعلم والمدرسة","ت3":"تدريب المعلم","ت4":"مادة التعلّم","ت5":"ما يجري في الصف","ت6":"ما تتوقعه الأسرة من المدرسة","ت7":"ما تقبله المرحلة التالية","ت8":"ربط التعلّم بالواقع","أ1":"ما تسأل عنه الأسرة طفلها","أ2":"الأمر الذي يُعطى معه سببه","أ3":"الخطأ داخل البيت","أ4":"اختيار صغير ونتيجته","أ5":"إرشاد قبل قرار مفصلي","أ6":"ما يرثه الوالد من أسلوب تربيته","ع1":"علامة الصنف","ع2":"من أين جاء الخبر","ع3":"من دفع","ع4":"أكثر من رواية للحدث نفسه","ع5":"تصحيح الخطأ المعلن","ع6":"ما يكافأ في الإعلام","د1":"صياغة القرار","د2":"صيغة نشر الفرص والخدمات","د3":"المسؤولية عن صحة المعلومة","د4":"جهة المراجعة عند الاختلاف","د5":"ما لم يفهم","د6":"التعارض بين جهتين","د7":"على من عبء الفهم","د8":"شرح يرافق القاعدة","س1":"وصف المهنة بصيغة واحدة","س2":"المهارات المطلوبة","س3":"الأجور","س4":"المسارات والانتقالات","س5":"الإرشاد قبل الدخول","س6":"تعرف المتعلم على المهن","م1":"ورقة الالتزام المالي","م2":"التوقيع بعد الفهم","م3":"الديون بالحساب","م4":"من أسأل","م5":"ما جرى لمن سبق","ن1":"ما تجمعه المنصة عني","ن2":"لماذا يظهر لي هذا","ن3":"علامة الصنف على المنصة","ن4":"خطوات التحقق في يد المستعمل","ن5":"اختيار الترتيب وسحب البيانات","ج1":"السؤال الذي يطرحه صاحب المقام","ج2":"اعتراف صاحب المقام بخطئه","ج3":"تغيير القرار بسبب معلن","ج4":"من يكافأ في الجماعة","ج5":"الرأي المخالف قبل القرار","ج6":"ما تحكيه الجماعة","ب1":"ما يحتاج صاحب القرار والناس أن يعرفوه","ب2":"ملخص للمجتمع وصاحب القرار","ب3":"حدود ما نعرفه","ب4":"من يترجم","ب5":"ما اتفقت عليه الدراسات وما اختلفت فيه","ب6":"أين توجد المعرفة","خ1":"صورة المسارات","خ2":"ما يوجّه الطالب إلى مسار","خ3":"تجربة المسار قبل الالتزام به","خ4":"الجسور بين المسارات","خ5":"تعلم الحرفة عند أهلها","خ6":"ما يطلبه إعلان الوظيفة","خ7":"الاختبار العملي","خ8":"اتفاق على معنى وسائل الإثبات","خ9":"لماذا رفضت","خ10":"دفع الرسوم على مراحل","خ11":"مواعيد تناسب من يعمل","خ12":"مدخل واحد للدعم","خ13":"كيف أصل إليها","خ14":"الخدمة تأتي إلى الناس","خ15":"الحضور حيث يلزم فقط","خ16":"مبان قائمة تستعمل","خ17":"مراجعة شروط الدخول","خ18":"ما لا نملك إسقاطه","خ19":"استثناء بمعيار معلن","خ20":"حين تختلف الأسرة والشاب","خ21":"ما يقال عمن اختار مختلفا","خ22":"الثمن الاجتماعي قبل أن يختار","خ23":"ما جرى لمن سبق في كل مسار","خ24":"الكلفة الكاملة لمن يدخل","خ25":"ما يخسره من خرج","خ26":"سجل الجهات المرخصة","خ27":"نقاط مراجعة في المسار","خ28":"مهلة تجربة معلنة","خ29":"سؤال بعد القرار بثلاثة أشهر","ف1":"مشروع يسلم لمن يستعمله","ف2":"تدريب حقيقي موزع على الدراسة","ف3":"ما يحسب من إنتاج الدارس","ف4":"ممارس يشارك في التعليم","ف5":"أول خبرة بمرشد","ف6":"تدريب بأجر معلن","ف7":"وظائف بداية معلنة","ف8":"الشواغر تعلن داخليا أولا","ف9":"اعتراف الوظيفة بما تعلمه الموظف في عمله","ف10":"ما يتوقع من المبتدئ في أشهره الأولى","ف11":"وقت للتعلم داخل العمل","ف12":"ما يحسب نجاحا للمدير","ف13":"ما يقبل ضمانا","ف14":"أول تمويل صغير ثم أكبر","ف15":"سجل من أي مصدر","ف16":"حصر خطوات البدء","ف17":"الإجراء على قدر الخطر","ف18":"جهة تدل وتتابع","ف19":"تجربة بحدود","ف20":"حصص أصغر","ف21":"جدول المشتريات المعلن","ف22":"دفع الصغار في موعده","ف23":"ربط الصغير بالمشتري","ف24":"أدوات ومعامل مشتركة","ف25":"كل خدمة رقمية لها طريق بديل","ف26":"مكان عمل لمن لا يملكه","ف27":"هامش تصرف مكتوب","ف28":"حق التجربة","ف29":"ما يكافأ في المؤسسة","ف30":"ما ينقل بين الوحدات","ف31":"مرشدون من خارج الدائرة","ف32":"من يقبل أن يسأل","ف33":"فتح الأندية والروابط المهنية","غ1":"العودة بما أنجزته","غ2":"اعتراف بما تعلمته خارج الصف","غ3":"قائمة بما يحتسب بين التخصصات","غ4":"تعلم لمن غادر المدرسة أو كبر","غ5":"ما تحمله خبرتي إلى مهنة أخرى","غ6":"تأهيل أثناء العمل","غ7":"مسار انتقال معلن داخل المؤسسة","غ8":"وثيقة بما أنجزته عند المغادرة","غ9":"أول تسعين يوما بعد فقد العمل","غ10":"اختبار عملي لمن لديه خبرة","غ11":"ما ينقصني فقط","غ12":"تجديد المؤهل بعد انقطاع","غ13":"اعتماد مؤقت بإشراف","غ14":"إثبات الكفاءة لمن فقد أوراقه","غ15":"ما أخسره وما يبقى إن غيرت","غ16":"انقطاع الدعم تدريجيا","غ17":"تجربة مع بقاء المكان","غ18":"ما يتبعني وما يبقى عند صاحب العمل","غ19":"استمرار التغطية مدة الانتقال","غ20":"سنوات الخدمة تنتقل معي","غ21":"التبليغ المبكر عن التعثر","غ22":"جدولة بمعيار معلن للفشل المعقول","غ23":"بداية جديدة بتاريخ معلوم","غ24":"جرد ما يعاقب به من خرج","غ25":"شروط الخروج مكتوبة قبل الدخول","غ26":"عقوبة الخروج بقدر الكلفة","غ27":"باب نظامي للانتقال","غ28":"قصص من عادوا وكلفتها","غ29":"السؤال عن تغيير المسار في المقابلة","غ30":"ما يقال عمن فشل مشروعه","ش1":"مسودة تعرض قبل الاعتماد","ش2":"من يسأل قبل القرار","ش3":"ما أخذ وما لم يؤخذ","ش4":"تجربة محدودة قبل التعميم","ش5":"مراجعة بعد سنة بمن مر بها","ش6":"قرارات صغيرة بيد الصف","ش7":"مشكلة في بيئة التعلّم لها جواب","ش8":"ما يقوله المعلمون عن التعلّم","ش9":"لقاء دوري بين الطرفين","ش10":"قاعدة تجرب في مهنة واحدة","ش11":"صوت الصغار في الغرفة","ش12":"باب اعتراض مستقل","ش13":"كل رفض يكتب سببه","ش14":"مدة للجواب وللمراجعة","ش15":"اعتراض آمن ويمكن الوصول إليه","ش16":"وسيلة إنصاف حين يظهر الخطأ","ش17":"إخطار بسيط للمبادرات الصغيرة","ش18":"ترتيب أولويات الحي مع أهله","ش19":"من لا يحضر عادة","ش20":"من يفعل ماذا في المنطقة","ش21":"الشكوى تسجل مع سببها","ش22":"حد يفتح المراجعة","ش23":"من يملك تعديل القاعدة","ش24":"تسجيل الخطأ ومشاركته دون عقاب","ش25":"نقل الدرس بين الوحدات","ش26":"ما يثبت ضرره يعدل أو يوقف","ش27":"القرار ومعه أدلته","ش28":"النتائج تعود إلى من أعطى بياناته","ش29":"نشر بلا كشف","ش30":"ما الذي تغير بسببكم"};
  const FIXTURES = {"network":{"offers":[{"id":"ج1","institution":"جامعة أ","role":"research","slots":[1,2],"serves":["أ","ب"],"reserved":[],"topics":["إتاحة"]},{"id":"م1","institution":"مركز ب","role":"review","slots":[3],"serves":["أ","ب"],"reserved":[],"topics":["إتاحة"]},{"id":"ق1","institution":"بلدية أ","role":"receive","slots":[4],"serves":["أ"],"reserved":[],"topics":["إتاحة"]},{"id":"ق2","institution":"معهد ب","role":"receive","slots":[4],"serves":["ب"],"reserved":[],"topics":["إتاحة"]}],"questions":[{"id":"بلاغ","site":"أ","owner":"بلدية أ","topic":"إتاحة","decision":"تغيير تصنيف بلاغ أم إبقاء الطريق القائم؟","proposer":"مستعمل الطريق الورقي","due":4,"duration":{"research":2,"review":1,"receive":1}},{"id":"تدريب","site":"ب","owner":"معهد ب","topic":"إتاحة","decision":"اختبار مهمة جديدة قبل تبدل الواجهة؟","proposer":"باحثة تعرض ساعات غير مستثمرة","due":4,"duration":{"research":2,"review":1,"receive":1}}]},"case":{"selected_by":"ممثل المستعملين في بروفة افتراضية، طلب مساراً صالحاً عند تغير ترميز البلاغات","goal":["نسخة مقبولة"],"stop_rule":"تغلق التجربة عند الجولة الرابعة أو انسحاب المستلم، ويستمر استقبال البلاغات القائم.","deadline":4,"budget":5,"given":["بلاغات تدريب","شاهد ممارس"],"safeguards":{"mandate":"تمرين فقط","appeal":"مراجع التمرين","independent_review":"مراجع غير واضع الدليل","protected_service":"حجز قائم موضح في التقويم"},"reservations":[{"resource":"المعمل","slots":[2],"case":"معايرة قائمة"}],"changes":[{"id":"ب5 · فحص الشواهد","owner":"الجامعة","needs":["بلاغات تدريب"],"produces":["دليل مراجع"],"cost":1,"resources":["مراجع بحث"],"duration":1},{"id":"ف4 · مراجعة الممارسة","owner":"المعهد","needs":["شاهد ممارس"],"produces":["مهمة تدريب"],"cost":1,"resources":[],"duration":1},{"id":"ف1 · تعديل المهمة","owner":"المعهد","needs":["دليل مراجع","مهمة تدريب"],"produces":["نسخة مختبرة"],"cost":1,"resources":["المعمل"],"duration":1},{"id":"ف1 · اختبار محمول","owner":"المعهد","needs":["دليل مراجع","مهمة تدريب"],"produces":["نسخة مختبرة"],"cost":2,"resources":["حقيبة متنقلة"],"duration":1},{"id":"قبول المستلم","owner":"البلدية","needs":["نسخة مختبرة"],"produces":["نسخة مقبولة"],"cost":1,"resources":["ممثل المستخدمين"],"duration":1}],"permitted":["ب5 · فحص الشواهد","ف4 · مراجعة الممارسة","ف1 · تعديل المهمة","ف1 · اختبار محمول","قبول المستلم"],"calendar":{"الجامعة":[1,2,3,4],"مراجع بحث":[1,2,3,4],"المعهد":[1,2,3,4],"المعمل":[1,2,3,4],"حقيبة متنقلة":[1,2,3,4],"البلدية":[1,2,3,4],"ممثل المستخدمين":[1,2,3,4]},"opportunity":{"قدرة معروضة":"وقت مراجع جامعي وحقيبة معهد متنقلة","إشارة":"تبدل واجهة البلاغات في دورة لاحقة","إزاحة":"النقل أغلى بوحدة افتراضية، والمعمل محجوز في الجولة الثانية","سؤال مضاد":"هل تكفي مهمة قائمة لدى البلدية؟ سجّل شاهدها في given إن ثبت قبولها."}},"portfolio":{"horizon":6,"budget":10,"calendar":{"جامعة":[1,2,3,4,5,6],"مركز":[1,2,3,4,5,6],"معهد":[1,2,3,4,5,6],"بلدية":[1,2,3,4,5,6],"مصنع":[1,2,3,4,5,6],"مراجع مستقل":[1,2,3,4,5,6],"معمل":[1,2,3,4,5,6],"حقيبة":[1,2,3,4,5,6]},"reservations":[{"resource":"معمل","slots":[2],"case":"تعليم قائم"}],"tasks":[{"id":"سؤال المجتمع","owner":"بلدية","depends":[],"resources":["بلدية"],"cost":1,"duration":1},{"id":"بحث قابل للاستعمال","owner":"جامعة","depends":["سؤال المجتمع"],"resources":["جامعة"],"cost":1,"duration":1},{"id":"مراجعة مستقلة","owner":"مراجع مستقل","depends":["بحث قابل للاستعمال"],"resources":["مراجع مستقل"],"cost":1,"duration":1},{"id":"تصميم مهمة","owner":"معهد","depends":["مراجعة مستقلة"],"resources":["معهد"],"cost":1,"duration":1},{"id":"تجربة المعمل","owner":"معهد","depends":["تصميم مهمة"],"resources":["معهد","معمل"],"cost":1,"duration":1},{"id":"تجربة متنقلة","owner":"معهد","depends":["تصميم مهمة"],"resources":["معهد","حقيبة"],"cost":2,"duration":1},{"id":"قبول البلدية","owner":"بلدية","depends":["تجربة المعمل"],"resources":["بلدية"],"cost":1,"duration":1},{"id":"قبول البلدية المحمول","owner":"بلدية","depends":["تجربة متنقلة"],"resources":["بلدية"],"cost":1,"duration":1},{"id":"تهيئة خط إنتاج","owner":"مصنع","depends":["مراجعة مستقلة"],"resources":["مصنع","معمل"],"cost":1,"duration":1},{"id":"تهيئة محمولة","owner":"مصنع","depends":["مراجعة مستقلة"],"resources":["مصنع","حقيبة"],"cost":2,"duration":1},{"id":"قبول الصناعة","owner":"مركز","depends":["تهيئة خط إنتاج"],"resources":["مركز"],"cost":1,"duration":1},{"id":"قبول الصناعة المحمول","owner":"مركز","depends":["تهيئة محمولة"],"resources":["مركز"],"cost":1,"duration":1}],"cases":[{"id":"تكوين قدرة تعليمية","deadline":6,"options":[{"id":"معمل","tasks":["قبول البلدية"]},{"id":"محمول","tasks":["قبول البلدية المحمول"]}]},{"id":"تطوير إنتاج","deadline":6,"options":[{"id":"معمل","tasks":["قبول الصناعة"]},{"id":"محمول","tasks":["قبول الصناعة المحمول"]}]}],"shared_prerequisites":["سؤال المجتمع","بحث قابل للاستعمال","مراجعة مستقلة","تصميم مهمة","تجربة المعمل","تجربة متنقلة","تهيئة خط إنتاج","تهيئة محمولة"]},"receipt":{"edition":"نموذج 1","decision_round":3,"receipt":{"issuer":"المعهد عن الجامعة","receiver":"مسؤول فرز البلدية","edition":"نموذج 1","observed":1,"known":2,"expires":3,"accepted":true,"record":"بطاقة تدريب ر1، سؤال المستعمل عن البلاغ الورقي"},"prior":{"س":"صيانة","م":"متابعة"},"observations":[{"id":"ت1","code":"م","destination":"معاينة"},{"id":"ت2","code":"م","destination":"معاينة"}],"holdout":[{"id":"ف1","group":"ورقي","code":"م","destination":"معاينة"},{"id":"ف2","group":"ورقي","code":"س","destination":"صيانة"},{"id":"ف3","group":"هاتفي","code":"س","destination":"صيانة"},{"id":"ف4","group":"هاتفي","code":"م","destination":"معاينة"}]},"renewal_example":{"actions":[{"conditions":true,"cost":1,"duration":1,"id":"تركيب المعرفة","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ب5","needs":[["أرشيف مفهرس","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],["روايات مرخصة للبحث","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],["منهج نقد الرواية","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"]],"new_function":null,"output":["خريطة ذاكرة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"جامعة","permission":true,"receivers":["مركز مراجعة"],"resources":[],"reviewer":"مراجع خارجي"},{"conditions":true,"cost":1,"duration":1,"id":"فحص الخريطة","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ب3","needs":[["خريطة ذاكرة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"]],"new_function":null,"output":["خريطة مراجعة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"مركز مراجعة","permission":true,"receivers":["مدرسة","مكتبة","جامعة"],"resources":[],"reviewer":"مراجع خارجي"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":6,"duration":1,"id":"تصميم مهمة تعليمية","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ت8","needs":[["خريطة مراجعة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"]],"new_function":null,"output":["مهمة تعلم محلية","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"مدرسة","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"تعلم من معرفة المكان","receivers":["جامعة","متعلمون"],"recipient":"متعلمون","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":6,"duration":1,"id":"إرجاع المعرفة","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ش30","needs":[["خريطة مراجعة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],["موافقة نشر مستقلة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"]],"new_function":null,"output":["إرجاع معرفي عام","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"مكتبة","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"إتاحة معرفة نافعة لأصحابها","receivers":["أصحاب الروايات"],"recipient":"أصحاب الروايات","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":6,"duration":1,"id":"اشتقاق سؤال جديد","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ب1","needs":[["خريطة مراجعة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],["مهمة تعلم محلية","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"]],"new_function":null,"output":["سؤال بحث جديد","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"جامعة","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"بحث جديد من ملاحظات التعلم","receivers":["باحثون"],"recipient":"باحثون","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"}],"assets":[{"contract":["أرشيف مفهرس","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"id":"الأرشيف","issuer":"أرشيف محلي","observed":0,"receipts":[{"accepted":true,"contract":["أرشيف مفهرس","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"expires":6,"known":0,"receiver":"جامعة","record":"الأرشيف / جامعة","reviewer":"مراجع مستقل عن الطرفين","source":"أرشيف محلي"}],"record":"شاهد اصطناعي الأرشيف","state":"offer"},{"contract":["روايات مرخصة للبحث","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"id":"الروايات","issuer":"جمعية","observed":0,"receipts":[{"accepted":true,"contract":["روايات مرخصة للبحث","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"expires":6,"known":0,"receiver":"جامعة","record":"الروايات / جامعة","reviewer":"مراجع مستقل عن الطرفين","source":"جمعية"}],"record":"شاهد اصطناعي الروايات","state":"offer"},{"contract":["منهج نقد الرواية","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"id":"منهج","issuer":"مركز علمي","observed":0,"receipts":[{"accepted":true,"contract":["منهج نقد الرواية","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"expires":6,"known":0,"receiver":"جامعة","record":"منهج / جامعة","reviewer":"مراجع مستقل عن الطرفين","source":"مركز علمي"}],"record":"شاهد اصطناعي منهج","state":"offer"},{"contract":["موافقة نشر مستقلة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"id":"النشر","issuer":"أصحاب الروايات","observed":0,"receipts":[{"accepted":true,"contract":["موافقة نشر مستقلة","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"expires":6,"known":0,"receiver":"مكتبة","record":"النشر / مكتبة","reviewer":"مراجع مستقل عن الطرفين","source":"أصحاب الروايات"}],"record":"شاهد اصطناعي النشر","state":"offer"}],"budget":12,"calendar":{"جامعة":[1,2,3,4,5,6],"مدرسة":[1,2,3,4,5,6],"مركز مراجعة":[1,2,3,4,5,6],"مكتبة":[1,2,3,4,5,6]},"horizon":6,"mode":"synthetic","reservations":[],"safeguards":{"appeal":true,"independent_review":true,"mandate":true,"protected_service":true}},"renewal_heat":{"actions":[{"conditions":true,"cost":2,"duration":2,"id":"دمج قياس تقليدي","mapping":"","movement":null,"needs":[["قياسات حرارة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],["خرائط مواقع","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"]],"new_function":"وظيفة تخصصية مقترحة: دمج قياس تقليدي","output":["خريطة تعرض","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"owner":"جامعة هندسية","permission":true,"receivers":["مركز مراجعة"],"resources":[],"reviewer":"مراجع خارجي"},{"conditions":true,"cost":1,"duration":1,"id":"دمج قياس بأداة جديدة","mapping":"","movement":null,"needs":[["قياسات حرارة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],["خرائط مواقع","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],["أداة قياس جديدة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"]],"new_function":"وظيفة تخصصية مقترحة: دمج قياس بأداة جديدة","output":["خريطة تعرض","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"owner":"جامعة هندسية","permission":true,"receivers":["مركز مراجعة"],"resources":[],"reviewer":"مراجع خارجي"},{"conditions":true,"cost":1,"duration":1,"id":"فحص تفسير التعرض","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ب3","needs":[["خريطة تعرض","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],["إرشاد صحي","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"]],"new_function":null,"output":["خريطة مراجعة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"owner":"مركز مراجعة","permission":true,"receivers":["إدارة محلية"],"resources":[],"reviewer":"مراجع خارجي"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":4,"duration":1,"id":"تصميم بدائل الظل","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ش18","needs":[["خريطة مراجعة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"]],"new_function":null,"output":["بدائل ظل قابلة للفحص","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"owner":"إدارة محلية","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"فحص حماية المشاة من التعرض","receivers":["لجنة محلية"],"recipient":"لجنة محلية","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"}],"assets":[{"contract":["قياسات حرارة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"id":"قياس","issuer":"مرفق أرصاد","observed":0,"receipts":[{"accepted":true,"contract":["قياسات حرارة","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"expires":6,"known":0,"receiver":"جامعة هندسية","record":"قياس / جامعة هندسية","reviewer":"مراجع مستقل عن الطرفين","source":"مرفق أرصاد"}],"record":"شاهد اصطناعي قياس","state":"offer"},{"contract":["إرشاد صحي","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"id":"صحة","issuer":"جهة صحة","observed":0,"receipts":[{"accepted":true,"contract":["إرشاد صحي","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"expires":6,"known":0,"receiver":"مركز مراجعة","record":"صحة / مركز مراجعة","reviewer":"مراجع مستقل عن الطرفين","source":"جهة صحة"}],"record":"شاهد اصطناعي صحة","state":"offer"},{"contract":["خرائط مواقع","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"id":"مواقع","issuer":"مساحة محلية","observed":0,"receipts":[{"accepted":true,"contract":["خرائط مواقع","حي افتراضي","صلاحية للمقارنة المكانية","إصدار 1"],"expires":6,"known":0,"receiver":"جامعة هندسية","record":"مواقع / جامعة هندسية","reviewer":"مراجع مستقل عن الطرفين","source":"مساحة محلية"}],"record":"شاهد اصطناعي مواقع","state":"offer"}],"budget":4,"calendar":{"إدارة محلية":[1,2,3,4],"جامعة هندسية":[1,2,3,4],"مركز مراجعة":[1,2,3,4]},"horizon":4,"mode":"synthetic","reservations":[],"safeguards":{"appeal":true,"independent_review":true,"mandate":true,"protected_service":true}},"renewal_reuse":{"actions":[{"conditions":true,"cost":2,"duration":2,"id":"إعادة بحث مستقلة","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ب1","needs":[],"new_function":null,"output":["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"],"owner":"جامعة","permission":true,"receivers":["معهد","بلدية"],"resources":[],"reviewer":"مراجع خارجي"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":4,"duration":1,"id":"تدريب خلف","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ش25","needs":[["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"]],"new_function":null,"output":["مسار تدريب خلف","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"معهد","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"تجربة انتقال القدرة إلى خلف","receivers":["متدربون"],"recipient":"متدربون","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"},{"beneficiary":"فئة مستفيدة افتراضية تختار الغاية","conditions":true,"cost":1,"deadline":4,"duration":1,"id":"فحص الاستعمال المحلي","mapping":"اقتراح توظيف وظيفي؛ يلزم فحص المختص لشرط الأصل","movement":"ف30","needs":[["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"]],"new_function":null,"output":["بدائل استقبال بلاغات","سياق تدريبي واحد","معيار مراجعة محدد","إصدار 1"],"owner":"بلدية","permission":true,"proposer":"أصحاب الغاية في التمرين","purpose":"اختبار تطبيق محلي جديد","receivers":["مستخدمون"],"recipient":"مستخدمون","resources":[],"reviewer":"مراجع خارجي","stop_rule":"وقف عند نقص الحق أو صلاحية المورد أو عدم قبول المستلم"}],"assets":[{"contract":["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"],"id":"درس دورة سابقة","issuer":"فريق سابق","observed":0,"receipts":[{"accepted":true,"contract":["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"],"expires":3,"known":1,"receiver":"معهد","record":"درس دورة سابقة / معهد","reviewer":"مراجع مستقل عن الطرفين","source":"فريق سابق"},{"accepted":false,"contract":["درس فرز بلاغات","سياق خدمة تجريبي","صواب القرار لكل فئة","إصدار 1"],"expires":3,"known":1,"receiver":"بلدية","record":"درس دورة سابقة / بلدية","reviewer":"مراجع مستقل عن الطرفين","source":"فريق سابق"}],"record":"شاهد اصطناعي درس دورة سابقة","state":"observed"}],"budget":5,"calendar":{"بلدية":[1,2,3,4],"جامعة":[1,2,3,4],"معهد":[1,2,3,4]},"horizon":4,"mode":"synthetic","reservations":[],"safeguards":{"appeal":true,"independent_review":true,"mandate":true,"protected_service":true}}};

  // Exact Python-style strict int check (rejects booleans and floats)
  const isStrictInt = v => typeof v === 'number' && Number.isInteger(v) && Number.isSafeInteger(v);
  const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const cmpNum = (a, b) => a - b;
  const cmpStrArr = (a, b) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) {
      const c = cmpStr(a[i], b[i]);
      if (c !== 0) return c;
    }
    return a.length - b.length;
  };
  const deepClone = v => JSON.parse(JSON.stringify(v));

  let remaining = Infinity;
  class CalculationLimit extends Error {}
  function spend(amount = 1) {
    remaining -= amount;
    if (remaining < 0) throw new CalculationLimit('توقف الحساب عند حد العمل أو التخزين الوسيط.');
  }
  function product(arrays) {
    if (!arrays.length) return [[]];
    let acc = [[]];
    for (const arr of arrays) {
      spend(acc.length * arr.length * (1 + (acc[0]?.length || 0)));
      const next = [];
      for (const prev of acc) {
        for (const item of arr) next.push(prev.concat([item]));
      }
      acc = next;
    }
    return acc;
  }

  function combinations(arr, k) {
    const out = [];
    const pick = [];
    function rec(start) {
      spend();
      if (pick.length === k) { out.push(pick.slice()); return; }
      for (let i = start; i <= arr.length - (k - pick.length); i++) {
        pick.push(arr[i]);
        rec(i + 1);
        pick.pop();
      }
    }
    rec(0);
    return out;
  }

  // Exact Python json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
  function canonicalJson(value) {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) throw new Error('non-finite number');
      return JSON.stringify(value);
    }
    if (typeof value === 'string') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
    if (typeof value === 'object') {
      const keys = Object.keys(value).sort(cmpStr);
      return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
    }
    throw new Error('unsupported type for canonical JSON');
  }

  // Pure synchronous FIPS 180-4 SHA-256 (exact match with Python hashlib.sha256)
  const SHA_K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);

  function sha256Hex(str) {
    const bytes = new TextEncoder().encode(str);
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    view.setUint32(padLen - 8, hi, false);
    view.setUint32(padLen - 4, lo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map(n => n.toString(16).padStart(8, '0')).join('');
  }

  const signature = value => sha256Hex(canonicalJson(value));

  // ---------- E01: discover.py ----------
  function discover(network) {
    if (!network || !Array.isArray(network.offers) || !Array.isArray(network.questions)) {
      throw new Error('invalid network');
    }
    const offers = network.offers;
    if (new Set(offers.map(o => o.id)).size !== offers.length) {
      throw new Error('duplicate offer');
    }
    const out = [];
    for (const question of network.questions) {
      const choices = ['research', 'review', 'receive'].map(role =>
        offers.filter(o =>
          o.role === role &&
          Array.isArray(o.topics) && o.topics.includes(question.topic) &&
          Array.isArray(o.serves) && o.serves.includes(question.site) &&
          (role !== 'receive' || o.institution === question.owner)
        )
      );
      const candidates = [];
      for (const [author, reviewer, recipient] of product(choices)) {
        if (author.institution === reviewer.institution) continue;
        const chain = [];
        let end = 0;
        const pair = [[author, 'research'], [reviewer, 'review'], [recipient, 'receive']];
        for (const [offer, role] of pair) {
          const reservedSet = new Set(offer.reserved || []);
          const free = new Set((offer.slots || []).filter(t => !reservedSet.has(t)));
          const duration = question.duration?.[role];
          if (!isStrictInt(duration) || duration < 1) {
            throw new Error('invalid duration');
          }
          const sortedFree = Array.from(free).sort(cmpNum);
          let start = null;
          for (const t of sortedFree) {
            if (t <= end) continue;
            if (t + duration - 1 > question.due) continue;
            let ok = true;
            for (let k = t; k < t + duration; k++) {
              if (!free.has(k)) { ok = false; break; }
            }
            if (ok) { start = t; break; }
          }
          if (start === null) break;
          end = start + duration - 1;
          chain.push({ offer: offer.id, start, end });
        }
        if (chain.length === 3) candidates.push(chain);
      }
      out.push({
        question: question.id,
        choice: question.decision,
        proposed_by: question.proposer,
        candidates,
      });
    }
    const conflicts = [];
    for (let i = 0; i < out.length; i++) {
      const first = out[i];
      for (let j = i + 1; j < out.length; j++) {
        const second = out[j];
        for (const a of first.candidates) {
          for (const b of second.candidates) {
            spend();
            const common = [];
            for (const x of a) {
              for (const y of b) {
                if (x.offer === y.offer) {
                  const lo = Math.max(x.start, y.start);
                  const hi = Math.min(x.end, y.end);
                  if (lo <= hi) common.push([x.offer, lo, hi]);
                }
              }
            }
            if (common.length) {
              conflicts.push({ questions: [first.question, second.question], overlap: common });
            }
          }
        }
      }
    }
    return { questions: out, competing_slots: conflicts };
  }

  // ---------- E02: plan.py ----------
  function validatePlan(c) {
    if (!c || typeof c !== 'object') throw new Error('invalid case');
    const horizon = c.deadline;
    if (!isStrictInt(horizon) || horizon < 1 || horizon > 16) {
      throw new Error('deadline must be 1..16');
    }
    if (!isStrictInt(c.budget) || c.budget < 0) {
      throw new Error('invalid budget');
    }
    const calendar = c.calendar;
    if (!calendar || typeof calendar !== 'object') throw new Error('invalid calendar');
    for (const slots of Object.values(calendar)) {
      if (!Array.isArray(slots) || new Set(slots).size !== slots.length || slots.some(t => !isStrictInt(t) || t < 1)) {
        throw new Error('invalid calendar');
      }
    }
    for (const item of c.reservations || []) {
      if (!Object.hasOwn(calendar, item.resource) || !item.case || !item.slots || !item.slots.length) {
        throw new Error('invalid reservation');
      }
    }
    const tasks = c.changes || [];
    if (tasks.length > 12 || new Set(tasks.map(t => t.id)).size !== tasks.length) {
      throw new Error('at most 12 distinct changes');
    }
    for (const t of tasks) {
      if (!isStrictInt(t.cost) || t.cost < 0 || !isStrictInt(t.duration) || t.duration < 1) {
        throw new Error('invalid cost or duration');
      }
      const resources = [t.owner, ...(t.resources || [])];
      if (new Set(resources).size !== resources.length || resources.some(r => !Object.hasOwn(calendar, r))) {
        throw new Error('unknown or repeated resource: ' + t.id);
      }
    }
    if (!c.goal || !c.goal.length || !c.selected_by || !c.stop_rule) {
      throw new Error('record the goal, its proposer and the stopping rule');
    }
  }

  function plan(c) {
    validatePlan(c);
    const guards = ['mandate', 'appeal', 'independent_review', 'protected_service'];
    const missing = guards.filter(k => !c.safeguards?.[k]);
    if (missing.length) return { status: 'hold', missing, alternatives: [] };

    const horizon = c.deadline;
    const blocked = new Set();
    for (const r of c.reservations || []) {
      for (const t of r.slots) blocked.add(r.resource + '\x00' + t);
    }
    const facts = new Set(c.given || []);
    const goal = new Set(c.goal);
    const permittedSet = new Set(c.permitted || []);
    let pool = (c.changes || []).filter(t => permittedSet.has(t.id));
    const relevant = new Set(goal);
    for (let i = 0; i < pool.length; i++) {
      for (const t of pool) {
        if ((t.produces || []).some(p => relevant.has(p))) {
          for (const n of t.needs || []) relevant.add(n);
        }
      }
    }
    pool = pool.filter(t => (t.produces || []).some(p => relevant.has(p)));

    const calSets = {};
    for (const [k, v] of Object.entries(c.calendar)) calSets[k] = new Set(v);

    const isSubset = (sub, sup) => {
      for (const x of sub) if (!sup.has(x)) return false;
      return true;
    };

    const answers = [];
    const minimal = [];
    for (let n = 0; n <= pool.length; n++) {
      for (const subset of combinations(pool, n)) {
        const ids = new Set(subset.map(t => t.id));
        if (minimal.some(prev => isSubset(prev, ids))) continue;
        const cost = subset.reduce((acc, t) => acc + t.cost, 0);
        if (cost > c.budget) continue;

        let options = null;
        const produced = [];
        for (const task of subset) {
          for (const f of task.produces || []) if (!facts.has(f)) produced.push(f);
        }
        const overlapping = produced.length !== new Set(produced).size;

        const schedule = (left, known, busy, trace) => {
          spend();
          if (!left.length) {
            for (const g of goal) if (!Object.hasOwn(known, g)) return;
            const finish = trace.reduce((m, x) => Math.max(m, x.end), 0);
            if (!options || finish < options.finish) {
              options = { finish, schedule: trace.slice().sort((a, b) => a.start - b.start) };
            }
            return;
          }
          const ready = left.filter(t => (t.needs || []).every(k => Object.hasOwn(known, k)));
          const iter = overlapping ? ready : ready.slice(0, 1);
          for (const task of iter) {
            let earliest = 1;
            for (const k of task.needs || []) earliest = Math.max(earliest, known[k] + 1);
            for (let start = earliest; start <= horizon - task.duration + 1; start++) {
              const end = start + task.duration - 1;
              const resList = [task.owner, ...(task.resources || [])];
              let clash = false;
              const slots = [];
              for (const r of resList) {
                for (let t = start; t <= end; t++) {
                  const key = r + '\x00' + t;
                  if (busy.has(key) || !calSets[r].has(t)) { clash = true; break; }
                  slots.push(key);
                }
                if (clash) break;
              }
              if (clash) continue;
              const updated = Object.assign({}, known);
              for (const f of task.produces || []) {
                updated[f] = Object.hasOwn(updated, f) ? Math.min(updated[f], end) : end;
              }
              const nextBusy = new Set(busy);
              for (const sk of slots) nextBusy.add(sk);
              const entry = { change: task.id, owner: task.owner, start, end };
              schedule(left.filter(x => x !== task), updated, nextBusy, trace.concat([entry]));
            }
          }
        };

        const initKnown = {};
        for (const f of facts) initKnown[f] = 0;
        schedule(subset, initKnown, blocked, []);
        if (options) {
          minimal.push(ids);
          answers.push({
            cost,
            changes: Array.from(ids).sort(cmpStr),
            finish: options.finish,
            schedule: options.schedule,
          });
        }
      }
    }
    answers.sort((a, b) => (a.cost - b.cost) || (a.finish - b.finish));
    const goalInFacts = Array.from(goal).every(g => facts.has(g));
    return {
      status: goalInFacts ? 'existing' : answers.length ? 'candidate' : 'unresolved',
      selected_by: c.selected_by,
      goal: c.goal,
      stop_rule: c.stop_rule,
      reservations: c.reservations,
      alternatives: answers,
    };
  }

  // ---------- E03: portfolio.py ----------
  function assess(data) {
    if (!data || typeof data !== 'object' || !Array.isArray(data.tasks) || !Array.isArray(data.cases)) {
      throw new Error('invalid portfolio');
    }
    const tasks = {};
    for (const t of data.tasks) tasks[t.id] = t;
    if (Object.keys(tasks).length !== data.tasks.length) throw new Error('duplicate task');
    const calendar = {};
    for (const [r, times] of Object.entries(data.calendar || {})) calendar[r] = new Set(times);
    const protectedSet = new Set();
    for (const row of data.reservations || []) {
      for (const n of row.slots || []) {
        if (!Object.hasOwn(calendar, row.resource) || !calendar[row.resource].has(n)) {
          throw new Error('reservation outside calendar');
        }
        protectedSet.add(row.resource + '\x00' + n);
      }
    }
    const cases = data.cases;
    if (!cases.length || cases.length > 5 || data.tasks.length > 16) {
      throw new Error('small rehearsal only');
    }
    for (const t of Object.values(tasks)) {
      if ((t.resources || []).some(r => !Object.hasOwn(calendar, r)) || !isStrictInt(t.duration) || t.duration < 1) {
        throw new Error('invalid resources or duration');
      }
      if ((t.depends || []).some(d => !Object.hasOwn(tasks, d)) || (t.depends || []).includes(t.id)) {
        throw new Error('invalid dependency');
      }
    }
    for (const c of cases) {
      if (!isStrictInt(c.deadline) || c.deadline < 1 || !Array.isArray(c.options) || !c.options.length) {
        throw new Error('invalid case');
      }
      for (const option of c.options) {
        if ((option.tasks || []).some(id => !Object.hasOwn(tasks, id))) {
          throw new Error('unknown task');
        }
      }
    }

    const sharedPrereqs = new Set(data.shared_prerequisites || []);
    const outcomes = [];

    const cmpCandidateKey = (aFinish, aTrace, bFinish, bTrace) => {
      if (aFinish !== bFinish) return aFinish - bFinish;
      const n = Math.min(aTrace.length, bTrace.length);
      for (let i = 0; i < n; i++) {
        if (aTrace[i].start !== bTrace[i].start) return aTrace[i].start - bTrace[i].start;
        const tc = cmpStr(aTrace[i].task, bTrace[i].task);
        if (tc !== 0) return tc;
      }
      return aTrace.length - bTrace.length;
    };

    for (const selected of product(cases.map(c => c.options))) {
      const chosen = new Set();
      for (const o of selected) for (const id of o.tasks) chosen.add(id);
      const needed = new Set(chosen);
      for (let i = 0; i < data.tasks.length; i++) {
        for (const t of Array.from(needed)) {
          for (const d of tasks[t].depends || []) needed.add(d);
        }
      }
      const allowed = new Set(chosen);
      for (const sp of sharedPrereqs) allowed.add(sp);
      let missingAllowed = false;
      for (const id of needed) if (!allowed.has(id)) { missingAllowed = true; break; }
      if (missingAllowed) continue;

      let totalCost = 0;
      for (const id of needed) totalCost += tasks[id].cost;
      if (totalCost > data.budget) continue;

      const neededSorted = Array.from(needed).sort(cmpStr);
      let best = null;

      const visit = (placed, busy, trace) => {
        spend();
        if (placed.size === needed.size) {
          const ends = {};
          let finish = 0;
          for (const x of trace) { ends[x.task] = x.end; if (x.end > finish) finish = x.end; }
          for (let i = 0; i < cases.length; i++) {
            const cMax = selected[i].tasks.reduce((m, tid) => Math.max(m, ends[tid]), 0);
            if (cMax > cases[i].deadline) return;
          }
          const sortedTrace = trace.slice().sort((a, b) => (a.start - b.start) || cmpStr(a.task, b.task));
          if (!best || cmpCandidateKey(finish, sortedTrace, best.finish, best.schedule) < 0) {
            best = { finish, schedule: sortedTrace };
          }
          return;
        }
        for (const name of neededSorted) {
          if (placed.has(name)) continue;
          const task = tasks[name];
          if ((task.depends || []).some(d => !placed.has(d))) continue;
          let earliest = 1;
          for (const d of task.depends || []) {
            const depEntry = trace.find(x => x.task === d);
            if (depEntry && depEntry.end + 1 > earliest) earliest = depEntry.end + 1;
          }
          const sharedDeadlines = [];
          for (let i = 0; i < cases.length; i++) {
            if (selected[i].tasks.includes(name)) sharedDeadlines.push(cases[i].deadline);
          }
          const latest = sharedDeadlines.length ? Math.min(...sharedDeadlines) : data.horizon;
          const maxStart = Math.min(latest, data.horizon) - task.duration + 1;
          for (let start = earliest; start <= maxStart; start++) {
            const end = start + task.duration - 1;
            let clash = false;
            const slots = [];
            for (const r of task.resources || []) {
              for (let n = start; n <= end; n++) {
                const key = r + '\x00' + n;
                if (busy.has(key) || protectedSet.has(key) || !calendar[r].has(n)) {
                  clash = true; break;
                }
                slots.push(key);
              }
              if (clash) break;
            }
            if (clash) continue;
            const nextPlaced = new Set(placed); nextPlaced.add(name);
            const nextBusy = new Set(busy); for (const sk of slots) nextBusy.add(sk);
            visit(nextPlaced, nextBusy, trace.concat([{ task: name, start, end }]));
          }
        }
      };

      visit(new Set(), new Set(), []);
      if (best) {
        outcomes.push({
          options: selected.map(o => o.id),
          cost: totalCost,
          finish: best.finish,
          schedule: best.schedule,
          tasks: neededSorted,
        });
      }
    }

    outcomes.sort((a, b) => (a.cost - b.cost) || (a.finish - b.finish) || cmpStrArr(a.options, b.options));
    return {
      status: outcomes.length ? 'candidate' : 'unresolved',
      feasible: outcomes,
      distinct_tasks: outcomes.reduce((acc, x) => acc + x.tasks.length, 0),
      note: 'كل خيار في الجدول مرشح تدريب، ويحدد أصحاب الولاية المستفيد والتوزيع',
    };
  }

  // ---------- E04: windows.py (built strictly on E03 assess()) ----------
  function timingWindows(slots, first, routes = ['صنع', 'تعلم']) {
    const tasks = [];
    const cases = [];
    for (const route of routes) {
      const owner = route === 'صنع' ? 'ورشة' : 'معهد';
      const accept = 'مستلم ' + route;
      tasks.push(
        { id: route, owner, depends: [], resources: [owner, 'محطة'], duration: 1, cost: 1 },
        { id: accept, owner: accept, depends: [route], resources: [accept], duration: 1, cost: 1 }
      );
      cases.push({
        id: route,
        deadline: route === 'صنع' ? 3 : 4,
        options: [{ id: route, tasks: [accept] }],
      });
    }
    const calendar = {};
    for (const t of tasks) for (const r of t.resources) calendar[r] = [1, 2, 3, 4];
    calendar['محطة'] = slots.slice();
    if (first) {
      calendar[first === 'صنع' ? 'ورشة' : 'معهد'] = [Math.min(...slots)];
    }
    const result = assess({
      horizon: 4,
      tasks,
      cases,
      calendar,
      budget: 4,
      shared_prerequisites: routes.slice(),
      reservations: [],
    });
    return result.feasible.length ? result.feasible[0].schedule : [];
  }

  function windowsWitnesses() {
    const result = {};
    for (const slots of [[1, 2], [1, 3], [1], [3]]) {
      const key = slots.join('');
      result[key] = {
        'صنع': timingWindows(slots, 'صنع'),
        'تعلم': timingWindows(slots, 'تعلم'),
        'صنع فقط': timingWindows(slots, null, ['صنع']),
        'تعلم فقط': timingWindows(slots, null, ['تعلم']),
      };
    }
    return result;
  }

  // ---------- E05: handover.py ----------
  function handover(c, useResearch = true) {
    const decision = c.decision_round;
    const receipt = c.receipt;
    const current = Object.assign({}, c.prior);
    const reasons = [];
    if (!useResearch) reasons.push('حُذفت وصلة البحث في تجربة المقارنة');
    if (!receipt.issuer || !receipt.receiver || receipt.issuer === receipt.receiver) {
      reasons.push('تعذر تمييز المرسل والمستلم');
    }
    if (!receipt.accepted || !receipt.record) {
      reasons.push('ينقص سند الاستلام');
    }
    if (!(1 <= receipt.observed && receipt.observed <= receipt.known && receipt.known <= decision && decision <= receipt.expires)) {
      reasons.push('الدليل خارج نافذة القرار');
    }
    if (receipt.edition !== c.edition) {
      reasons.push('تغير معنى الرمز في إصدار الموقع');
    }
    const seen = new Set();
    for (const row of [...(c.observations || []), ...(c.holdout || [])]) {
      if (seen.has(row.id)) throw new Error('duplicate or leaked ticket ' + row.id);
      seen.add(row.id);
    }
    if (!c.holdout || !c.holdout.length) throw new Error('empty held-out comparison');

    const support = {};
    for (const row of c.observations || []) {
      if (!Object.hasOwn(support, row.code)) support[row.code] = new Map();
      const m = support[row.code];
      m.set(row.destination, (m.get(row.destination) || 0) + 1);
    }
    if (!reasons.length) {
      for (const [code, votes] of Object.entries(support)) {
        const total = Array.from(votes.values()).reduce((a, b) => a + b, 0);
        if (votes.size === 1 && total >= 2) {
          current[code] = votes.keys().next().value;
        }
      }
    }
    const score = rule => {
      const byGroup = {};
      for (const row of c.holdout) {
        if (!Object.hasOwn(byGroup, row.group)) byGroup[row.group] = [0, 0];
        byGroup[row.group][0] += rule[row.code] === row.destination ? 1 : 0;
        byGroup[row.group][1] += 1;
      }
      return byGroup;
    };
    const before = score(c.prior);
    const after = score(current);
    const groups = Object.keys(before);
    const improved = groups.some(g => after[g][0] > before[g][0]);
    const harm = groups.some(g => after[g][0] < before[g][0]);
    const acceptable = improved && !harm && !reasons.length;
    return {
      owner: receipt.receiver,
      edition: c.edition,
      baseline: before,
      trial: after,
      evidence: receipt.record,
      reasons,
      decision: acceptable ? 'احتفظ بالتعديل في التمرين' : 'احتفظ بالمسار السابق وأعد الفحص',
      selected: acceptable ? current : Object.assign({}, c.prior),
      trial_rules: current,
    };
  }

  // ---------- E06: renewal.py ----------
  function contractKey(value) {
    if (!Array.isArray(value) || value.length !== 4 || value.some(x => typeof x !== 'string' || !x.trim())) {
      throw new Error('contract needs product, context, metric and edition');
    }
    return value.join('\x1f');
  }

  function analyzeRenewal(data, movesCatalog = MOVES) {
    if (!data || data.mode !== 'synthetic') {
      throw new Error('only synthetic rehearsal; actual validation remains with owners');
    }
    const guards = ['mandate', 'appeal', 'independent_review', 'protected_service'];
    const missing = guards.filter(g => data.safeguards?.[g] !== true);
    if (missing.length) {
      return { status: 'hold', missing, opportunities: [], portfolio: [] };
    }
    const actions = data.actions;
    const assets = data.assets;
    if (!Array.isArray(actions) || actions.length < 1 || actions.length > 24 || !Array.isArray(assets) || assets.length > 24) {
      throw new Error('bounded pilot: at most 24 actions and assets');
    }
    if (new Set(actions.map(a => a.id)).size !== actions.length || new Set(assets.map(a => a.id)).size !== assets.length) {
      throw new Error('duplicate identity');
    }
    const horizon = data.horizon;
    if (!isStrictInt(horizon) || horizon < 1 || horizon > 16 || !isStrictInt(data.budget) || data.budget < 0) {
      throw new Error('invalid horizon or budget');
    }

    const rejected = [];
    const gaps = [];
    const variants = {};
    const byOutput = new Map();
    const goals = new Map();

    for (const a of actions) {
      const k = contractKey(a.output);
      if (!isStrictInt(a.cost) || a.cost < 0 || !isStrictInt(a.duration) || a.duration < 1) {
        throw new Error('invalid cost or duration');
      }
      for (const n of a.needs || []) contractKey(n);
      if (!a.owner || !a.reviewer || a.owner === a.reviewer) {
        throw new Error('separate accountable owner and reviewer');
      }
      if (a.movement) {
        if (!Object.hasOwn(movesCatalog, a.movement) || !a.mapping) {
          throw new Error('untraceable movement mapping');
        }
      } else if (!a.new_function) {
        throw new Error('explain new function instead of inventing movement code');
      }
      if (a.purpose) {
        const g = [a.purpose, a.beneficiary, a.proposer, a.stop_rule, a.deadline, a.recipient];
        if (g.some(x => !x) || !isStrictInt(g[4]) || g[4] < 1 || g[4] > horizon || !(a.receivers || []).includes(a.recipient)) {
          throw new Error('incomplete proposed opportunity');
        }
        const gSig = canonicalJson(g);
        if (goals.has(k) && goals.get(k).sig !== gSig) {
          throw new Error('inconsistent goal contract');
        }
        goals.set(k, { contract: a.output.slice(), g, sig: gSig });
      }
      if (a.permission !== true || a.conditions !== true) {
        rejected.push({ action: a.id, reason: 'permission or condition not established in scenario' });
        continue;
      }
      if (!byOutput.has(k)) byOutput.set(k, []);
      byOutput.get(k).push(a);
    }
    for (const asset of assets) contractKey(asset.contract);

    function supplied(cKey, receiver) {
      const out = [];
      for (const asset of assets) {
        if (contractKey(asset.contract) !== cKey) continue;
        for (const receipt of asset.receipts || []) {
          if (receipt.receiver !== receiver) continue;
          const valid = (
            ['offer', 'observed', 'transferred'].includes(asset.state) &&
            Boolean(asset.record) &&
            receipt.accepted === true &&
            Boolean(receipt.record) &&
            Boolean(asset.issuer) &&
            receipt.source === asset.issuer &&
            receipt.source !== receiver &&
            !['', receiver, asset.issuer].includes(receipt.reviewer ?? '') &&
            receipt.reviewer !== null && receipt.reviewer !== undefined &&
            canonicalJson(receipt.contract) === canonicalJson(asset.contract) &&
            isStrictInt(receipt.known) && isStrictInt(receipt.expires) && isStrictInt(asset.observed) &&
            0 <= asset.observed && asset.observed <= receipt.known && receipt.known <= receipt.expires &&
            asset.revoked !== true && receipt.revoked !== true
          );
          if (valid) {
            out.push(['asset', asset.id, receipt.record, receipt.known, receipt.expires]);
          } else {
            rejected.push({ asset: asset.id, receiver, reason: 'reuse receipt invalid' });
          }
        }
      }
      return out;
    }

    function routes(cArr, cKey, receiver, stack, allowAsset) {
      spend();
      const out = [];
      let found = false;
      if (allowAsset) {
        for (const src of supplied(cKey, receiver)) {
          found = true;
          out.push(src);
        }
      }
      if (stack.includes(cKey)) {
        if (!found) gaps.push({ contract: cArr.slice(), receiver, reason: 'circular dependency without an accepted initial asset' });
        return out;
      }
      for (const a of byOutput.get(cKey) || []) {
        if (!(a.receivers || []).includes(receiver)) continue;
        const alternatives = (a.needs || []).map(n => routes(n, contractKey(n), a.owner, stack.concat([cKey]), true));
        if (alternatives.some(x => !x.length)) continue;
        for (const dependencies of product(alternatives)) {
          const ident = signature([a.id, dependencies]).slice(0, 24);
          const deps = Array.from(new Set(dependencies.filter(x => x[0] === 'task').map(x => x[1]))).sort(cmpStr);
          const windows = dependencies.filter(x => x[0] === 'asset').map(x => [x[3], x[4]]);
          const win = [];
          for (let t = 1; t <= horizon; t++) {
            if (windows.every(([lo, hi]) => t >= Math.max(1, lo + 1) && t <= hi)) win.push(t);
          }
          const guard = 'window:' + ident;
          const resSeen = new Set();
          const resources = [];
          for (const r of [a.owner, ...(a.resources || []), guard]) {
            if (!resSeen.has(r)) { resSeen.add(r); resources.push(r); }
          }
          variants[ident] = {
            id: ident,
            owner: a.owner,
            depends: deps,
            resources,
            cost: a.cost,
            duration: a.duration,
            action: a.id,
            inputs: dependencies,
            output: a.output,
            window: win,
            guard,
            movement: a.movement ?? null,
            title: a.movement ? movesCatalog[a.movement] : a.new_function,
          };
          if (Object.keys(variants).length > 64) {
            throw new Error('candidate bound exceeded: narrow explicitly');
          }
          found = true;
          out.push(['task', ident]);
        }
      }
      if (!found) {
        gaps.push({ contract: cArr.slice(), receiver, reason: 'no accepted initial asset or eligible producer chain' });
      }
      return out;
    }

    const roots = new Map();
    for (const [k, info] of goals.entries()) {
      const uniqueIds = [];
      const seen = new Set();
      for (const r of routes(info.contract, k, info.g[5], [], false)) {
        if (!seen.has(r[1])) { seen.add(r[1]); uniqueIds.push(r[1]); }
      }
      roots.set(k, uniqueIds);
    }

    function closure(ids) {
      const sel = new Set(ids);
      while (true) {
        const before = sel.size;
        for (const t of Array.from(sel)) {
          for (const d of variants[t].depends) sel.add(d);
        }
        if (sel.size === before) return sel;
      }
    }

    function scheduleKeys(keys) {
      let combos = 1;
      for (const k of keys) combos *= roots.get(k).length;
      if (combos > 256) throw new Error('portfolio bound exceeded: narrow explicitly');
      const feasible = [];
      for (const chosen of product(keys.map(k => roots.get(k)))) {
        const needed = closure(chosen);
        if (needed.size > 16) throw new Error('existing portfolio bound exceeded');
        const neededSorted = Array.from(needed).sort(cmpStr);
        const selected = neededSorted.map(id => variants[id]);
        if (new Set(selected.map(v => v.action)).size !== selected.length) continue;
        const calendar = {};
        for (const [ck, cv] of Object.entries(data.calendar)) calendar[ck] = cv.slice();
        for (const v of selected) calendar[v.guard] = v.window;
        const cases = keys.map((k, idx) => ({
          id: goals.get(k).contract[0],
          deadline: goals.get(k).g[4],
          options: [{ id: chosen[idx], tasks: [chosen[idx]] }],
        }));
        const inp = {
          horizon,
          budget: data.budget,
          calendar,
          reservations: data.reservations,
          tasks: selected.map(v => ({
            id: v.id, owner: v.owner, depends: v.depends, resources: v.resources, cost: v.cost, duration: v.duration,
          })),
          cases,
          shared_prerequisites: neededSorted,
        };
        for (const ans of assess(inp).feasible) {
          const trace = ans.schedule.map(row => {
            const v = variants[row.task];
            return {
              task: row.task, start: row.start, end: row.end,
              action: v.action, output: v.output[0], owner: v.owner, movement: v.title, inputs: v.inputs,
            };
          });
          feasible.push({
            cost: ans.cost,
            finish: ans.finish,
            roots: chosen.slice(),
            actions: selected.map(v => v.action).sort(cmpStr),
            trace,
          });
        }
      }
      feasible.sort((a, b) => (a.cost - b.cost) || (a.finish - b.finish) || cmpStrArr(a.actions, b.actions) || cmpStrArr(a.roots, b.roots));
      return feasible;
    }

    const goalKeys = Array.from(goals.keys());
    const opportunities = goalKeys.map(k => {
      const info = goals.get(k);
      return {
        contract: info.contract,
        purpose: info.g[0],
        beneficiary: info.g[1],
        proposer: info.g[2],
        stop_rule: info.g[3],
        recipient: info.g[5],
        alternatives: scheduleKeys([k]),
      };
    });
    if (goalKeys.length > 5) throw new Error('existing five-case portfolio bound');
    const portfolio = goalKeys.length ? scheduleKeys(goalKeys) : [];
    const partial = [];
    if (!portfolio.length && goalKeys.length > 1) {
      for (let n = 1; n < goalKeys.length; n++) {
        for (const keys of combinations(goalKeys, n)) {
          const alts = scheduleKeys(keys);
          if (alts.length) {
            partial.push({ goals: keys.map(k => goals.get(k).contract.slice()), alternatives: alts });
          }
        }
      }
    }
    const uniqueBySig = rows => {
      const m = new Map();
      for (const x of rows) m.set(signature(x), x);
      return Array.from(m.values());
    };
    return {
      status: opportunities.some(o => o.alternatives.length) ? 'candidate' : 'unresolved',
      opportunities,
      portfolio,
      partial_portfolios: partial,
      rejected: uniqueBySig(rejected),
      route_gaps: uniqueBySig(gaps),
      catalog_count: Object.keys(movesCatalog).length,
      variant_count: Object.keys(variants).length,
      limitation: 'synthetic conditional candidates only; no observed benefit, actual consent or transfer asserted',
    };
  }

  // ---------- Unified typed request dispatcher (§4 CLOSURE-AR.md) ----------
  function run(req) {
    const { engine, release: requestedRelease = RELEASE, fixture = null, inputs = null, requestId = 0, options = {} } = req || {};
    const release = RELEASE;
    if (requestedRelease !== release) return {status:'invalid', reasons:['إصدار غير مدعوم'], result:null, release, requestId};
    const sourceMap = {
      E01: 'national-readiness/engines/discover.py',
      E02: 'national-readiness/engines/plan.py',
      E03: 'national-readiness/engines/portfolio.py',
      E04: 'national-readiness/engines/windows.py',
      E05: 'national-readiness/engines/handover.py',
      E06: 'national-readiness/engines/renewal.py',
    };
    if (!Object.hasOwn(sourceMap, engine)) {
      return { status: 'invalid', result: null, reasons: ['معرّف المحرك غير معروف'], source: null, release, requestId };
    }
    try {
      remaining = 100000;
      const data = inputs !== null ? inputs : (fixture ? deepClone(FIXTURES[fixture]) : null);
      let result;
      if (engine === 'E01') result = discover(data);
      else if (engine === 'E02') result = plan(data);
      else if (engine === 'E03') result = assess(data);
      else if (engine === 'E04') result = windowsWitnesses();
      else if (engine === 'E05') result = handover(data, options.useResearch !== false);
      else if (engine === 'E06') result = analyzeRenewal(data);
      const st = result && typeof result.status === 'string'
        ? result.status
        : engine === 'E01' ? (result.questions.some(q => q.candidates.length) ? 'candidate' : 'unresolved')
        : engine === 'E05' ? (result.reasons.length ? 'hold' : 'candidate')
        : 'candidate';
      return { status: st, result, reasons: result?.reasons || result?.missing || [], source: sourceMap[engine], release, requestId };
    } catch (e) {
      return { status: e instanceof CalculationLimit ? 'limit' : 'invalid', result: null, reasons: [e?.message || String(e)], source: sourceMap[engine], release, requestId };
    }
    finally { remaining = Infinity; }
  }

  const api = Object.freeze({
    RELEASE,
    MOVES: Object.freeze(MOVES),
    FIXTURES: Object.freeze(FIXTURES),
    canonicalJson,
    sha256Hex,
    signature,
    discover,
    plan,
    assess,
    timingWindows,
    windowsWitnesses,
    handover,
    analyzeRenewal,
    run,
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.wqReadinessEngines = api;
  if (typeof DedicatedWorkerGlobalScope !== 'undefined' && root instanceof DedicatedWorkerGlobalScope) {
    root.onmessage = event => root.postMessage(run(event.data));
  }
})(typeof window !== 'undefined' ? window : globalThis);
