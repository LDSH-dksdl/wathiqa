(function(){
'use strict';
const normalize = s => String(s).normalize('NFKC').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).toLowerCase().replace(/\s+/g,' ').trim();
const code = s => normalize(s).replace(/\s+/g,'').replace(/[‐‑–—]/g,'-');
const tokens = s => normalize(s).match(/[\p{L}\p{N}]+/gu)||[];
function search(records,q,scope='all'){
  const query=normalize(q); if(!query||query.length>200||!['all','section','decision','record','guard'].includes(scope))return [];
  const pool=records.filter(r=>scope==='all'||r.kind===scope), c=code(query);
  const exact=pool.filter(r=>r.codes.some(x=>code(x)===c));
  if(exact.length)return exact;
  // Unknown exact codes must not be interpreted as fuzzy terms or another identifier.
  if(/^(?:p\d+|c1[23]-\d+|[حصم]\d+|(?:تخ|مت)\d+|p\d+-(?:م|تخ|مت)\d+)$/u.test(c))return [];
  const words=[...new Set(tokens(query))];if(!words.length)return [];
  return pool.map((r,i)=>{const title=normalize(r.title),text=normalize(r.text), tt=new Set(tokens(title)),bt=new Set(tokens(text));
    if(!words.every(w=>tt.has(w)||bt.has(w)))return null;
    return {r,i,score: (title.includes(query)?40:0)+(text.includes(query)?15:0)+words.filter(w=>tt.has(w)).length*5};
  }).filter(Boolean).sort((a,b)=>b.score-a.score||a.i-b.i).map(x=>x.r);
}
if(typeof module!=='undefined'&&module.exports)module.exports={search,normalize};
if(typeof document==='undefined')return;
const root=document.getElementById('r17-search');if(!root)return;
const q=root.querySelector('input'), scope=root.querySelector('select'), status=root.querySelector('[role=status]'), results=root.querySelector('ol');
let records;try{records=JSON.parse(document.getElementById('r17-search-data').textContent);if(!Array.isArray(records)||records.length!==45)throw Error('index');}catch(e){status.textContent='تعذر تحميل فهرس المراجعة. اقرأ المقاطع أدناه.';return;}
const el=(tag,text)=>{const x=document.createElement(tag);x.textContent=text;return x;};
function run(){results.replaceChildren();if(!q.value.trim()){status.textContent='اكتب كلمة أو عبارة أو رمزًا للبحث في مواد المراجعة.';return;}const found=search(records,q.value,scope.value);status.textContent=found.length?`${found.length} نتيجة في مواد المراجعة غير المعتمدة.`:'لا توجد نتيجة مطابقة في فهرس المراجعة. لا يدل ذلك على غيابها من بقية المشروع.';
for(const r of found){const li=el('li',''),title=el('a',r.title);title.href=r.target;li.append(title,el('small','مقترح غير معتمد · '+r.location),el('p',r.text.length>420?r.text.slice(0,420)+'…':r.text));results.append(li);}}
root.querySelector('form').addEventListener('submit',e=>{e.preventDefault();run();});scope.addEventListener('change',()=>{if(q.value.trim())run();});root.querySelector('[data-clear]').addEventListener('click',()=>{q.value='';results.replaceChildren();status.textContent='تم مسح البحث.';q.focus();});
})();
