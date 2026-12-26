#!/usr/bin/env python3
"""Apply the recovered twelve-slide source-library guide idempotently."""
from pathlib import Path
import json

path = Path("index.html")

def transform(html):
    existing = ".wq-kb-guide-devices{" in html and "function addGuidePractical(parent)" in html
    
    pages = [
        {"title":"ابدأ من مكتبة المصادر","visual":"devices","text":"افتح المكتبة من زر «المصادر» المثبت أسفل الوثيقة، ثم اختر «دليل الاستخدام» في رأس اللوحة. يشرح هذا الدليل طريقة قراءة المواد والتنقل بينها، ولا يغيّر متن الوثيقة أو بيانات المكتبة.","note":"على الحاسوب تظهر المكتبة لوحة عائمة فوق الوثيقة؛ وعلى الهاتف تتمدد إلى معظم الشاشة مع تمرير داخلي. زر × يغلق اللوحة ويعيدك إلى موضع القراءة."},
        {"title":"اختر نطاق القراءة","visual":"scope","text":"«هذا القسم» يحصر البطاقات والبحث والعدادات في القسم الذي تقرؤه. «الوثيقة كاملة» يوسّع النتائج إلى الأقسام الـ21 ويعطّل اختيار قسم منفرد لأن النطاق يشملها كلها.","note":"النطاق يحدد مساحة البحث والعرض فقط؛ ولا يغيّر متن الوثيقة أو يصنع تصنيفًا جديدًا للمواد."},
        {"title":"ابحث وافهم العدادات","visual":"search","text":"اكتب كلمة أو اسم مرجع في خانة البحث؛ تُصفّى البطاقات داخل التصنيف والنطاق الحاليين. تتغير الأعداد بحسب النطاق والتصنيف، وهي أعداد للمواد المصنفة وليست درجات جودة أو قوة دليل.","note":"إذا لم تظهر نتيجة، امسح عبارة البحث أو وسّع النطاق. الصفر لا يعني غياب المعرفة من الوثيقة."},
        {"title":"مراجع وروابط","key":"sources","text":"تسجل الكتب والدراسات والوثائق والروابط الخارجية التي يمكن الرجوع إلى أصلها. اقرأ بيانات المصدر وسياق موضعه قبل الاستشهاد به.","note":"وجود المرجع أو ارتباطه بالقسم لا يثبت وحده أنه يسند العبارة؛ ميّز الموضع المحال إليه من مجرد الارتباط الموضوعي."},
        {"title":"مواد للاستدلال","key":"evidence","text":"تعرض مواد مرتبطة بفكرة أو موضع محدد لتعين على فحص ما يسندها. انظر إلى نوع المادة ومنهجها ونتيجتها ومدى انطباقها على الادعاء المقصود.","note":"التصنيف وظيفي؛ وليس تحكيمًا مستقلًا لقوة الدليل، ولا يثبت وحده الأثر أو السببية."},
        {"title":"شواهد مخالفة وحدود","key":"limits","text":"تجمع شواهد معاكسة وحدودًا وشروطًا تقيد التعميم، مثل نتيجة مخالفة أو فجوة في التغطية أو شرط لم يتحقق.","note":"عدم ثبوت الادعاء لا يثبت نقيضه؛ اعرض الحد كما هو ولا تحوّله إلى حكم أوسع."},
        {"title":"ملاحظات توثيقية","key":"notes","text":"توضح مسائل الإسناد والمصطلحات ودرجة الاطلاع وما لم تتم مراجعته، لتعرف حدود ما يمكن استخلاصه من المادة.","note":"الملاحظة التوثيقية تضبط القراءة؛ وليست بذاتها نتيجة تجريبية."},
        {"title":"مقارنات ونظريات","key":"comparisons","text":"تضع النظريات والتجارب والأطر المقارنة بجانب طرح الوثيقة لتحديد نقاط الالتقاء والاختلاف وشروط صلاحية المقارنة.","note":"التشابه لا يعني التطابق، ولا يكفي لإثبات الأصالة أو التأثر أو التفوق."},
        {"title":"إضافات مقترحة","key":"contributions","text":"تجمع أفكارًا أو إضافات تحريرية ومعرفية مرشحة للنظر، مع بيان صلتها المحتملة بموضوع القسم.","note":"الإضافة المقترحة لا تصبح جزءًا من المتن ولا معتمدة بمجرد إدراجها في المكتبة."},
        {"title":"نص مقترح","key":"text","text":"تعرض صياغات تحريرية مرشحة لتُقرأ وتُقارن بالنص الرسمي؛ وقد تتضمن أكثر من صياغة أو متابعة لنص مقترح.","note":"النص الرسمي وحده هو المعتمد؛ لا تستبدل الصياغة المقترحة المتن ولا تعاملها كمرجع علمي."},
        {"title":"مساحات العمل العملية","visual":"practical","text":"إلى جانب التصنيفات السبعة، تعرض المكتبة ثلاث مساحات تشغيلية أضيفت في التكامل الأخير: البدائل والحلول، والتطبيقات والنماذج العملية، والاختبارات والتحقق والنتائج.","note":"تساعد هذه المواد على المقارنة والتصميم والتحقق المكتبي. افصل المثال الاصطناعي والبروتوكول ونتيجة الاختبار المكتبي عن القياس الميداني؛ ولا تدّعِ تنفيذًا أو أثرًا لم يثبت."},
        {"title":"التنقل بين المتن والمكتبة","visual":"navigation","text":"اضغط رمز الكتاب بجانب الإحالة في المتن؛ تفتح المكتبة وتعرض التصنيفات المرتبطة. اختر التصنيف المناسب لتظهر بطاقاته وتبرز المطابقة. ومن البطاقة استخدم زر الانتقال الذي يصف نوع علاقتها للعودة إلى موضع الإحالة أو النص الأصلي أو المرجع المرتبط أو القسم.","note":"عند وجود وجهة دقيقة تُبرز؛ وعند الارتباط العام يظهر ذلك صراحة. فتح اللوحة يبقي موضع القراءة خلفها، وإغلاقها يعيدك إليه. لا تخلط بين ارتباط القسم وإحالة دقيقة."}
    ]
    array_source = "const guidePages=" + json.dumps(pages, ensure_ascii=False, separators=(",", ":")) + ";"
    start = html.find("const guidePages=[")
    end = html.find("];", start)
    if start < 0 or end < 0:
        raise SystemExit("Cannot locate the existing guidePages array.")
    html = html[:start] + array_source + html[end + 2:]
    
    css = r'''
    #wq-kb-guide-open{border:1px solid #b7c8c3!important;border-radius:9px!important;background:#f8f6ed!important;color:#164b4d!important;padding:7px 12px!important;font:inherit!important;font-size:11px!important;cursor:pointer}
    #wq-kb-guide-open:hover{background:#efe8d4!important}
    #wq-kb-guide-open:focus-visible{outline:2px solid #b77a21;outline-offset:2px}
    .wq-kb-guide-page{direction:ltr;unicode-bidi:isolate}
    .wq-kb-guide-flow{display:flex;align-items:stretch;gap:6px;margin:12px 0;padding:12px;border:1px solid #d5e2de;border-radius:12px;background:#fff}
    .wq-kb-guide-flow-step{display:flex;flex:1;min-width:0;flex-direction:column;gap:5px;padding:8px;border-radius:9px;background:#f5f8f7;color:#174b4d}
    .wq-kb-guide-flow-number{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#07575a;color:#fff;font-size:11px;font-weight:700}
    .wq-kb-guide-flow-step strong{font-size:12px;line-height:1.55}.wq-kb-guide-flow-step small{color:#536c69;font-size:10px;line-height:1.55}
    .wq-kb-guide-flow-arrow{align-self:center;color:#98743a;font-size:20px;font-weight:700}
    .wq-kb-guide-devices{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(130px,.75fr);gap:10px;margin:12px 0}
    .wq-kb-guide-device{min-width:0;padding:9px;border:1px solid #d5e2de;border-radius:12px;background:#fff}
    .wq-kb-guide-device-title{display:block;margin-bottom:7px;color:#174b4d;font-size:11px;font-weight:700}
    .wq-kb-guide-screen{position:relative;display:flex;gap:5px;min-height:110px;padding:7px;border:1px solid #b6ceca;border-radius:8px;background:#f5f8f7;overflow:hidden}
    .wq-kb-guide-screen-top{position:absolute;inset:7px 7px auto;height:12px;border-radius:4px;background:#dce7e3}
    .wq-kb-guide-screen-document{flex:1;min-width:0;margin-top:20px;padding:7px;border-radius:5px;background:repeating-linear-gradient(to bottom,#fff 0 7px,#edf2ef 7px 9px);color:#536c69;font-size:9px}
    .wq-kb-guide-screen-panel{width:43%;min-width:0;margin-top:20px;padding:7px;border:1px solid #b6ceca;border-radius:6px;background:#fff}
    .wq-kb-guide-screen-panel b{display:block;margin-bottom:5px;color:#174b4d;font-size:9px}
    .wq-kb-guide-screen-tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px}
    .wq-kb-guide-screen-tabs i{height:8px;border-radius:3px;background:#dce7e3}
    .wq-kb-guide-screen-tabs i:nth-child(1){background:#07545a}.wq-kb-guide-screen-tabs i:nth-child(2){background:#277985}.wq-kb-guide-screen-tabs i:nth-child(3){background:#3f7e73}.wq-kb-guide-screen-tabs i:nth-child(4){background:#ead9a5}
    .wq-kb-guide-screen-phone{width:100%;max-width:118px;min-height:145px;margin-inline:auto;flex-direction:column;padding:7px 6px;border-radius:15px}
    .wq-kb-guide-screen-phone .wq-kb-guide-screen-top{inset:6px 24px auto;height:5px;border-radius:5px}
    .wq-kb-guide-screen-phone .wq-kb-guide-screen-document{display:none}
    .wq-kb-guide-screen-phone .wq-kb-guide-screen-panel{width:100%;margin-top:13px;padding:7px}
    .wq-kb-guide-screen-phone .wq-kb-guide-screen-panel b{font-size:8px}
    .wq-kb-guide-screen-phone .wq-kb-guide-screen-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}
    .wq-kb-guide-scope-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}
    .wq-kb-guide-scope-option{padding:10px;border:1px solid #d5e2de;border-radius:10px;background:#fff}
    .wq-kb-guide-scope-option.is-active{border-color:#07575a;box-shadow:0 0 0 2px #07575a22}
    .wq-kb-guide-scope-option b{display:block;color:#174b4d;font-size:12px}
    .wq-kb-guide-scope-option p{margin:5px 0 0;color:#536c69;font-size:10px;line-height:1.6}
    .wq-kb-guide-search-demo{display:grid;gap:7px;margin:10px 0;padding:11px;border:1px solid #d5e2de;border-radius:12px;background:#fff}
    .wq-kb-guide-scope-pill{justify-self:start;padding:4px 9px;border-radius:999px;background:#e8f1ef;color:#17575a;font-size:10px;font-weight:700}
    .wq-kb-guide-input-demo{padding:9px 11px;border:1px solid #bfd2ce;border-radius:9px;color:#788b86;font-size:11px}
    .wq-kb-guide-chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
    .wq-kb-guide-chip{min-width:0;padding:6px 8px;border:1px solid #d9e5e1;border-inline-start:4px solid var(--card-color);border-radius:8px;background:#fff;color:#314b49;font-size:10px;line-height:1.5}
    .wq-kb-guide-empty-demo{padding:8px 10px;border:1px dashed #b6ceca;border-radius:8px;background:#f7faf9;color:#58716d;font-size:10px;line-height:1.6}
    .wq-kb-guide-preview-tab{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:5px 9px;font-size:10px;font-weight:700;white-space:nowrap}
    .wq-kb-guide-preview-tab .count{display:inline-grid;place-items:center;min-width:17px;height:17px;border-radius:999px;background:#ffffff55;color:inherit;font-size:9px}
    
    .wq-kb-guide-preview-tab[data-kind="sources"]{--card-color:#07545a;background:#07545a!important;border-color:#07545a!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="sources"]{--card-color:#07545a;background:#07545a;color:#fff}
    .wq-kb-guide-preview-tab[data-kind="evidence"]{--card-color:#277985;background:#277985!important;border-color:#277985!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="evidence"]{--card-color:#277985;background:#277985;color:#fff}
    .wq-kb-guide-preview-tab[data-kind="limits"]{--card-color:#3f7e73;background:#3f7e73!important;border-color:#3f7e73!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="limits"]{--card-color:#3f7e73;background:#3f7e73;color:#fff}
    .wq-kb-guide-preview-tab[data-kind="notes"]{--card-color:#82642f;background:#82642f!important;border-color:#82642f!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="notes"]{--card-color:#82642f;background:#82642f;color:#fff}
    .wq-kb-guide-preview-tab[data-kind="comparisons"]{--card-color:#ead9a5;background:#ead9a5!important;border-color:#ead9a5!important;color:#163f43!important}
    .wq-kb-guide-chip[data-kind="comparisons"]{--card-color:#ead9a5;background:#ead9a5;color:#163f43}
    .wq-kb-guide-preview-tab[data-kind="contributions"]{--card-color:#84aaa2;background:#84aaa2!important;border-color:#84aaa2!important;color:#123f42!important}
    .wq-kb-guide-chip[data-kind="contributions"]{--card-color:#84aaa2;background:#84aaa2;color:#123f42}
    .wq-kb-guide-preview-tab[data-kind="text"]{--card-color:#bfdcd7;background:#bfdcd7!important;border-color:#bfdcd7!important;color:#0c4549!important}
    .wq-kb-guide-chip[data-kind="text"]{--card-color:#bfdcd7;background:#bfdcd7;color:#0c4549}
    .wq-kb-guide-preview-tab[data-kind="alternatives"]{--card-color:#694878;background:#694878!important;border-color:#694878!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="alternatives"]{--card-color:#694878;background:#694878;color:#fff}
    .wq-kb-guide-practical-card[data-kind="alternatives"]{--card-color:#694878}
    .wq-kb-guide-preview-tab[data-kind="applications"]{--card-color:#315f96;background:#315f96!important;border-color:#315f96!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="applications"]{--card-color:#315f96;background:#315f96;color:#fff}
    .wq-kb-guide-practical-card[data-kind="applications"]{--card-color:#315f96}
    .wq-kb-guide-preview-tab[data-kind="validation"]{--card-color:#9b4c35;background:#9b4c35!important;border-color:#9b4c35!important;color:#fff!important}
    .wq-kb-guide-chip[data-kind="validation"]{--card-color:#9b4c35;background:#9b4c35;color:#fff}
    .wq-kb-guide-practical-card[data-kind="validation"]{--card-color:#9b4c35}
    .wq-kb-guide-sample-citation{direction:auto;unicode-bidi:plaintext;text-align:start;overflow-wrap:anywhere}
    .wq-kb-guide-practical-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:10px 0}
    .wq-kb-guide-practical-card:last-child{grid-column:1/-1}
    .wq-kb-guide-practical-card{min-width:0;padding:9px;border:1px solid #d5e2de;border-inline-start:4px solid var(--card-color);border-radius:10px;background:#fff;color:#314b49}
    .wq-kb-guide-practical-card .wq-kb-guide-preview-tab{margin-bottom:7px}
    .wq-kb-guide-practical-card strong{display:block;color:#174b4d;font-size:11px;line-height:1.55}
    .wq-kb-guide-practical-card p{margin:6px 0 0;color:#536c69;font-size:10px;line-height:1.65;overflow-wrap:anywhere}
    .wq-kb-guide-precision{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:10px 0}
    .wq-kb-guide-precision div{padding:8px;border:1px solid #d5e2de;border-radius:9px;background:#fff}
    .wq-kb-guide-precision b{display:block;color:#174b4d;font-size:10px}
    .wq-kb-guide-precision small{display:block;margin-top:4px;color:#536c69;font-size:9px;line-height:1.55}
    @media(max-width:520px){
     .wq-kb-guide-flow{flex-direction:column;padding:8px;gap:3px}
     .wq-kb-guide-flow-step{padding:7px}
     .wq-kb-guide-flow-arrow{font-size:15px;transform:rotate(-90deg)}
     .wq-kb-guide-devices{grid-template-columns:1fr}
     .wq-kb-guide-screen{min-height:100px}
     .wq-kb-guide-practical-grid{grid-template-columns:1fr}
     .wq-kb-guide-precision{grid-template-columns:1fr}
     .wq-kb-guide-scope-options{grid-template-columns:1fr}
     .wq-kb-guide-chips{grid-template-columns:repeat(2,minmax(0,1fr))}
    }
    '''
    css_start_marker = "/* WQ_SOURCE_LIBRARY_GUIDE_CSS_START */"
    css_end_marker = "/* WQ_SOURCE_LIBRARY_GUIDE_CSS_END */"
    css_marker = '</style><style id="assistant-button-embossed">'
    if css_marker not in html:
        raise SystemExit("Cannot locate the style insertion point.")
    if css_start_marker in html and css_end_marker in html:
        old_start = html.index(css_start_marker)
        old_end = html.index(css_end_marker, old_start) + len(css_end_marker)
        if html[old_end:old_end + 1] == "\\n":
            old_end += 1
        html = html[:old_start] + html[old_end:]
    else:
        # Remove legacy guide CSS from earlier generator runs, including duplicated
        # entry-button and page-counter rules, without touching the base library CSS.
        legacy_start = html.find("\n#wq-kb-guide-open{")
        if legacy_start < 0:
            legacy_start = html.find("\n.wq-kb-guide-flow{")
        if legacy_start >= 0:
            legacy_end = html.find(css_marker, legacy_start)
            if legacy_end < 0:
                raise SystemExit("Cannot locate the end of legacy guide CSS.")
            html = html[:legacy_start] + html[legacy_end:]
    css = "/* WQ_SOURCE_LIBRARY_GUIDE_CSS_START */\n" + css + "\n/* WQ_SOURCE_LIBRARY_GUIDE_CSS_END */"
    html = html.replace(css_marker, css + css_marker, 1)
    
    helpers = r'''
    function guideCounts(){
     const chosen=data.find(x=>x.id===section)||data[0];
     if(scope.value!=='all')return sourceSet(chosen);
     return data.reduce((sum,s)=>{const n=sourceSet(s);for(const k of Object.keys(n))sum[k]=(sum[k]||0)+n[k];return sum},{});
    }
    function guideExample(key,preferred=[]){
     const order=[...preferred.map(id=>data.find(x=>x.id===id)),data.find(x=>x.id===section),...data].filter(Boolean);
     const seen=new Set();
     for(const s of order){
      if(seen.has(s.id))continue;seen.add(s.id);
      let items=recordsFor(s,key);
      if(key==='sources')items=items.filter(x=>x.title&&!/^https?:/i.test(x.title));
      if(key==='notes')items=items.filter(x=>x.excerpt&&/[\u0600-\u06ff]/u.test(x.excerpt)&&!/JSON\.parse|HTML\.match|^JS:|^Python:|^SQL:/i.test(x.excerpt));
      if(items.length)return {section:s,items}
     }
     return null;
    }
    function addGuideFlow(parent,steps){
     const flow=document.createElement('div');flow.className='wq-kb-guide-flow';
     for(let i=0;i<steps.length;i++){
      const item=document.createElement('div');item.className='wq-kb-guide-flow-step';
      const n=document.createElement('span');n.className='wq-kb-guide-flow-number';n.textContent=String(i+1);
      const label=document.createElement('strong');label.textContent=steps[i][0];
      const detail=document.createElement('small');detail.textContent=steps[i][1];
      item.append(n,label,detail);flow.appendChild(item);
      if(i<steps.length-1){const arrow=document.createElement('span');arrow.className='wq-kb-guide-flow-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='←';flow.appendChild(arrow)}
     }
     parent.appendChild(flow);
    }
    function addGuideDevices(parent){
     const wrap=document.createElement('div');wrap.className='wq-kb-guide-devices';
     const desktop=document.createElement('div');desktop.className='wq-kb-guide-device';
     const dt=document.createElement('strong');dt.className='wq-kb-guide-device-title';dt.textContent='الحاسوب · لوحة عائمة فوق الوثيقة';desktop.appendChild(dt);
     const ds=document.createElement('div');ds.className='wq-kb-guide-screen';
     const top=document.createElement('span');top.className='wq-kb-guide-screen-top';
     const doc=document.createElement('div');doc.className='wq-kb-guide-screen-document';doc.textContent='صفحات المتن تبقى خلف اللوحة';
     const panel=document.createElement('div');panel.className='wq-kb-guide-screen-panel';
     const label=document.createElement('b');label.textContent='مكتبة المصادر';
     const tabs=document.createElement('div');tabs.className='wq-kb-guide-screen-tabs';for(let i=0;i<4;i++)tabs.appendChild(document.createElement('i'));
     panel.append(label,tabs);ds.append(top,doc,panel);desktop.appendChild(ds);
     const phone=document.createElement('div');phone.className='wq-kb-guide-device';
     const pt=document.createElement('strong');pt.className='wq-kb-guide-device-title';pt.textContent='الهاتف · لوحة شبه كاملة العرض';phone.appendChild(pt);
     const ps=document.createElement('div');ps.className='wq-kb-guide-screen wq-kb-guide-screen-phone';
     const ptop=document.createElement('span');ptop.className='wq-kb-guide-screen-top';
     const pp=document.createElement('div');pp.className='wq-kb-guide-screen-panel';
     const pl=document.createElement('b');pl.textContent='مكتبة المصادر';
     const ptab=document.createElement('div');ptab.className='wq-kb-guide-screen-tabs';for(let i=0;i<6;i++)ptab.appendChild(document.createElement('i'));
     pp.append(pl,ptab);ps.append(ptop,pp);phone.appendChild(ps);
     wrap.append(desktop,phone);parent.appendChild(wrap);
    }
    function addGuideScope(parent){
     const wrap=document.createElement('div');wrap.className='wq-kb-guide-scope-options';
     const options=[['current','هذا القسم','مواد القسم المختار فقط، مع عداداته ونتائجه.'],['all','الوثيقة كاملة','مواد الأقسام الـ21، مع عدادات مجمّعة وتعطيل اختيار قسم منفرد.']];
     for(const [value,title,description] of options){const card=document.createElement('div');card.className='wq-kb-guide-scope-option'+(scope.value===value?' is-active':'');const b=document.createElement('b');b.textContent=title;const p=document.createElement('p');p.textContent=description;card.append(b,p);wrap.appendChild(card)}
     parent.appendChild(wrap);
    }
    function addGuideSearch(parent){
     const counts=guideCounts(),wrap=document.createElement('div');wrap.className='wq-kb-guide-search-demo';
     const scopeLabel=document.createElement('span');scopeLabel.className='wq-kb-guide-scope-pill';scopeLabel.textContent=scope.value==='all'?'الوثيقة كاملة · 21 قسمًا':'هذا القسم · '+section;wrap.appendChild(scopeLabel);
     const input=document.createElement('div');input.className='wq-kb-guide-input-demo';input.textContent='⌕  اكتب كلمة أو اسم مرجع';wrap.appendChild(input);
     const chips=document.createElement('div');chips.className='wq-kb-guide-chips';
     for(const [key,label] of tabNames){const chip=document.createElement('span');chip.className='wq-kb-guide-chip';chip.dataset.kind=key;chip.textContent=label+' · '+(counts[key]||0);chips.appendChild(chip)}
     wrap.appendChild(chips);const empty=document.createElement('div');empty.className='wq-kb-guide-empty-demo';empty.textContent='عند غياب المطابقة: لا توجد نتائج تطابق عبارة البحث في هذا النطاق.';wrap.appendChild(empty);parent.appendChild(wrap);
    }
    function addGuideCategory(parent,page){
     const preferred={sources:[12,3,6],evidence:[12],limits:[15],notes:[2,3,4],comparisons:[12],contributions:[12],text:[15]};
     const example=guideExample(page.key,preferred[page.key]||[]);
     const preview=document.createElement('div');preview.className='wq-kb-guide-preview';
     const label=document.createElement('span');label.textContent=example?'مثال فعلي من القسم '+example.section.id+' · '+example.section.title:'لا توجد مادة متاحة لهذا التصنيف في البيانات الحالية';
     const tab=document.createElement('span');tab.className='wq-kb-guide-preview-tab';tab.dataset.kind=page.key;tab.textContent=tabNames.find(t=>t[0]===page.key)?.[1]||page.title;
     const count=document.createElement('span');count.className='count';count.textContent=String(example?(sourceSet(example.section)[page.key]||0):0);tab.appendChild(count);preview.append(label,tab);parent.appendChild(preview);
     const sample=document.createElement('div');sample.className='wq-kb-guide-sample';
     if(example){
      const item=example.items[0];
      const sampleLabel=document.createElement('span');sampleLabel.className='wq-kb-guide-sample-label';sampleLabel.textContent=page.key==='sources'?'بيانات مرجع من السجل المنشور':'مثال من القسم '+example.section.id+' · '+example.section.title;sample.appendChild(sampleLabel);
      const title=document.createElement('strong');title.textContent=item.title||item.label||page.title;title.dir='auto';sample.appendChild(title);
      if(item.type){const type=document.createElement('span');type.className='wq-kb-guide-sample-type';type.textContent=item.type;sample.appendChild(type)}
      let excerpt=item.excerpt||'';
      if(page.key==='sources'&&!excerpt){const linked=(example.section.records||[]).find(r=>(r.links||[]).some(l=>l.url===item.url));excerpt=linked?.text||'تتضمن بطاقة المرجع بيانات المصدر ورابط الرجوع إلى أصله.'}
      if(excerpt){const p=document.createElement('p');p.textContent=excerpt.slice(0,250)+(excerpt.length>250?'…':'');sample.appendChild(p)}
      if(item.url){const a=document.createElement('a');a.className='wq-kb-guide-sample-link';a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='فتح المرجع الأصلي ↗';sample.appendChild(a)}
     }else{const p=document.createElement('p');p.textContent='لا توجد مادة مصنفة بهذا النوع في السجل الحالي.';sample.appendChild(p)}
     parent.appendChild(sample);
    }
    function addGuidePractical(parent){
     const keys=['alternatives','applications','validation'],grid=document.createElement('div');grid.className='wq-kb-guide-practical-grid';
     for(const key of keys){
      const example=guideExample(key,key==='alternatives'?[9,11]:key==='applications'?[12,13]:[19,20]);
      const card=document.createElement('div');card.className='wq-kb-guide-practical-card';card.dataset.kind=key;
      const tab=document.createElement('span');tab.className='wq-kb-guide-preview-tab';tab.dataset.kind=key;tab.textContent=tabNames.find(t=>t[0]===key)?.[1]||key;card.appendChild(tab);
      if(example){
       const item=example.items[0],label=document.createElement('small');label.className='wq-kb-guide-sample-label';label.textContent='مثال من القسم '+example.section.id;card.appendChild(label);
       const title=document.createElement('strong');title.textContent=item.title||'مادة عملية';card.appendChild(title);
       if(item.type){const type=document.createElement('p');type.textContent=item.type;card.appendChild(type)}
       if(item.excerpt){const excerpt=document.createElement('p');excerpt.textContent=item.excerpt.slice(0,155)+(item.excerpt.length>155?'…':'');card.appendChild(excerpt)}
      }else{const p=document.createElement('p');p.textContent='لا توجد مادة من هذا النوع في البيانات الحالية.';card.appendChild(p)}
      grid.appendChild(card);
     }
     parent.appendChild(grid);
    }
    '''
    show = r'''
    function showGuide(){
     libraryBody.hidden=true;guide.hidden=false;guideOpen.setAttribute('aria-expanded','true');guide.replaceChildren();
     const back=document.createElement('button');back.type='button';back.className='wq-kb-guide-back';back.textContent='العودة إلى المكتبة';back.onclick=hideGuide;guide.appendChild(back);
     const page=guidePages[guideIndex],scroll=document.createElement('div');scroll.className='wq-kb-guide-scroll';
     const step=document.createElement('p');step.className='wq-kb-guide-step';step.textContent='دليل المكتبة · '+(guideIndex+1)+' من '+guidePages.length;scroll.appendChild(step);
     const title=document.createElement('h3');title.className='wq-kb-guide-title';title.textContent=page.title;scroll.appendChild(title);
     if(page.visual==='devices')addGuideDevices(scroll);
     if(page.visual==='scope')addGuideScope(scroll);
     if(page.visual==='search')addGuideSearch(scroll);
     if(page.key)addGuideCategory(scroll,page);
     if(page.visual==='practical')addGuidePractical(scroll);
     if(page.visual==='navigation'){
      addGuideFlow(scroll,[['رمز الكتاب في المتن','افتح المواد المرتبطة'],['قائمة التصنيفات','اختر النوع الذي تريد قراءته'],['البطاقة المطابقة','تُفعّل وتُبرز داخل المكتبة'],['زر الانتقال','يعرض موضع العلاقة في الوثيقة']]);
      const precision=document.createElement('div');precision.className='wq-kb-guide-precision';
      for(const item of [['إحالة دقيقة','موضع إحالة أو نص أصلي مطابق.'],['مرجع مرتبط','صلة غير مباشرة بمرجع ظاهر.'],['ارتباط عام','عودة إلى القسم، لا إلى فقرة محددة.']]){
       const box=document.createElement('div');const b=document.createElement('b');b.textContent=item[0];const small=document.createElement('small');small.textContent=item[1];box.append(b,small);precision.appendChild(box)
      }
      scroll.appendChild(precision);
     }
     const body=document.createElement('div');body.className='wq-kb-guide-detail';const p=document.createElement('p');p.textContent=page.text;body.appendChild(p);
     const note=document.createElement('p');note.className='wq-kb-guide-note';note.textContent=page.note;body.appendChild(note);scroll.appendChild(body);guide.appendChild(scroll);
     const nav=document.createElement('div');nav.className='wq-kb-guide-nav';const prev=document.createElement('button');prev.type='button';prev.textContent='السابق';prev.disabled=guideIndex===0;prev.setAttribute('aria-label','الانتقال إلى شرح الصفحة السابقة');prev.onclick=()=>{guideIndex--;showGuide()};
     const status=document.createElement('span');status.className='wq-kb-guide-page';status.dir='ltr';status.textContent=(guideIndex+1)+' / '+guidePages.length;
     const next=document.createElement('button');next.type='button';next.className='wq-kb-guide-next';next.textContent=guideIndex===guidePages.length-1?'إنهاء الدليل':'التالي';next.setAttribute('aria-label',guideIndex===guidePages.length-1?'إنهاء الدليل والعودة إلى المكتبة':'الانتقال إلى شرح الصفحة التالية');next.onclick=()=>{if(guideIndex===guidePages.length-1)hideGuide();else{guideIndex++;showGuide()}};nav.append(prev,status,next);guide.appendChild(nav)
    }
    '''
    at = html.find("function showGuide(){")
    if at < 0:
        raise SystemExit("Cannot locate showGuide for helper insertion.")
    if existing:
        old_helpers = html.index("function guideCounts(){")
        # Keep the original separator preceding the guide functions, not duplicate it.
        html = html[:old_helpers].rstrip("\n") + helpers + html[at:]
    else:
        html = html[:at] + helpers + html[at:]
    show_start = html.find("function showGuide(){")
    hide_start = html.find("\nfunction hideGuide(){", show_start)
    if show_start < 0 or hide_start < 0:
        raise SystemExit("Cannot locate showGuide replacement range.")
    html = html[:show_start] + show + html[hide_start:]
    
    if "window.wqLibrary={data,recordsFor,openAt" not in html:
        raise SystemExit("Latest library API is missing; refusing to write.")
    if html.count("const guidePages=") != 1 or len(pages) != 12:
        raise SystemExit("Guide array validation failed.")
    
    return html

original = path.read_text(encoding="utf-8")
updated = transform(original)
reapplied = transform(updated)
if reapplied != updated:
    import difflib
    diff = list(difflib.unified_diff(updated.splitlines(), reapplied.splitlines(), fromfile="first-application", tofile="second-application", lineterm=""))
    print("\\n".join(diff[:100]))
    raise SystemExit("Guide generator is not idempotent; refusing to write.")
path.write_text(updated, encoding="utf-8")
print("Updated index.html with a twelve-slide guide; current library engine preserved; second application is byte-identical.")
