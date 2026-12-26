(function(){'use strict';const $=id=>document.getElementById(id),raw=window.SAMIA_DATA,fields=window.WQDiscoveryText;
const box=$('wq-lens');if(!raw||!fields||!window.WQDiscoveryCore){$('wq-lens-status').textContent='تعذر تحميل العدسة؛ تبقى وظائف المستكشف الأصلية متاحة.';return;}
const D=Object.fromEntries(Object.entries(raw.moves).map(([k,v])=>[k,{...v,...fields[k]}]));const {G,CAPS,matrix,hubs,compare,loopOf}=window.WQDiscoveryCore(D);
const E=(tag,t)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;return n;};
const a=$('wq-lens-a'),b=$('wq-lens-b'),out=$('wq-lens-result'),status=$('wq-lens-status'),back=$('wq-lens-back'),trail=[];
const name=k=>D[k]?.title||k;
const current=()=>new URLSearchParams(location.hash.slice(1)).get('move')||'';
function updateBack(){back.hidden=trail.length===0;}
function snapshot(){return {a:a.value,b:b.value,move:current(),opened:Array.from(out.querySelectorAll('details')).map(x=>x.open),lens:box.open};}
function restoreLens(s){a.value=s.a;b.value=s.b;box.open=s.lens;draw();Array.from(out.querySelectorAll('details')).forEach((x,i)=>x.open=!!s.opened[i]);}
back.onclick=()=>{const s=trail.pop();if(!s)return;restoreLens(s);updateBack();document.dispatchEvent(new CustomEvent('wq-discovery-open-move',{detail:s.move}));};
for(const k of G.ids)for(const sel of [a,b]){const op=E('option',name(k));op.value=k;sel.append(op);}
function link(k){const n=E('a',name(k));const p=new URLSearchParams(location.hash.slice(1));p.delete('q');p.set('move',k);n.href='#'+p.toString();n.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();if(k!==current()||k!==a.value){trail.push(snapshot());updateBack();}const opened=Array.from(out.querySelectorAll('details')).map(x=>x.open);a.value=k;draw();Array.from(out.querySelectorAll('details')).forEach((x,i)=>x.open=!!opened[i]);document.dispatchEvent(new CustomEvent('wq-discovery-open-move',{detail:k}));};return n;}
function chips(ids){const n=E('div');n.className='chips';for(const k of ids)n.append(link(k));return n;}
function marked(text,k){const p=document.createDocumentFragment();let at=0;const re=/(^|[^\p{L}\p{N}])و?([فغشختدأعسجبمن])(\d+)(?![\p{N}])/gu;for(const m of text.matchAll(re)){if(m[2]+m[3]!==k)continue;const i=m.index+m[0].length-k.length;p.append(document.createTextNode(text.slice(at,i)),E('mark',k));at=i+k.length;}p.append(document.createTextNode(text.slice(at)));return p;}
function details(title){const n=E('details');n.append(E('summary',title));return n;}
function section(title,levels){const n=details(title+' · '+levels.flat().length);levels.forEach((v,i)=>{n.append(E('h4',i===0?'مباشر':'على بعد '+(i+1)+' إحالات'),chips(v));});if(!levels.length)n.append(E('p','لا امتداد في هذا الاتجاه.'));return n;}
function draw(){out.replaceChildren();const k=a.value,j=b.value;if(!D[k]){status.textContent='اختر حركة لاستكشافها.';return;}status.textContent='عدسة '+name(k);
const reach=E('div');reach.className='compare-grid';reach.append(section('ما تحيل إليه الحركة',G.reach(k,'down')),section('من يحيل إلى الحركة',G.reach(k,'up')));out.append(reach);
const mutual=details('المجموعة المتبادلة · '+(loopOf(k).length?loopOf(k).length+1:0));mutual.append(chips(loopOf(k)));out.append(mutual);
const mention=details('الذكر النصي خارج حقل الاحتياج');for(const [title,ls,own] of [['في نص الحركة',G.mOut.get(k),true],['في نصوص حركات أخرى',G.mIn.get(k),false]]){mention.append(E('h4',title+' · '+ls.length));for(const x of ls){const p=E('p');p.append(link(x.id),E('span',' — '+x.label+' في '+name(own?k:x.id)),E('br'),marked(D[own?k:x.id][x.field]||'',own?x.id:k));mention.append(p);}}mention.append(E('p','الذكر النصي آلي وقد يخطئ؛ لا يُنشئ إحالة.'));out.append(mention);
if(D[j]&&j!==k){const c=compare(k,j),n=E('article');n.id='wq-lens-path';n.append(E('h3','أقصر سلسلة إحالات بين الحركتين'),E('p',c.ab||c.ba?'إحالة مباشرة موجودة.':c.kind==='forward'?'سلسلة موجهة من '+name(k)+' إلى '+name(j):c.kind==='reverse'?'سلسلة موجهة من '+name(j)+' إلى '+name(k):c.kind==='mixed'?'سلسلة تتبدل فيها الاتجاهات (مع تجاهل الاتجاه في البحث).':'لا سلسلة مسجلة بينهما.'));
if(c.path){n.append(E('p',(c.path.length-1)+' إحالة'));const line=E('div');line.className='chips';line.setAttribute('aria-label','رسم سلسلة الإحالات');line.append(link(c.path[0]));for(let i=0;i<c.steps.length;i++){const t=c.steps[i],ar=E('span',t.forward?' ← تحيل إلى ← ':' → يحيل إليها → ');ar.setAttribute('aria-label',name(t.from)+' تحيل إلى '+name(t.to));line.append(ar,link(c.path[i+1]));}n.append(line);const ol=E('ol');for(const t of c.steps)ol.append(E('li',name(t.from)+' تحيل إلى '+name(t.to)));n.append(ol);}
const cond=details('شروط البدء الأصلية');for(const id of [k,j])cond.append(E('h4',name(id)),E('p',D[id].condition));n.append(cond);
if(k!=='د7'&&j!=='د7'){
 const handoff=E('a','افحص الحركتين في المسار التطبيقي');
 handoff.href='case-route-12-13.html#'+new URLSearchParams({move:k,with:j});
 n.append(E('p','اختبر ما يضيفه الجمع حتى إن غابت الإحالة. ما الذي يضيع بفصل العملين؟ وهل يتزاحمان على وقت شخص واحد؟'),handoff);
}
out.append(n);}
}
const matrixBox=$('wq-lens-matrix'),table=E('table'),caption=E('caption','الصف: القدرة المحيلة؛ العمود: القدرة المحال إليها');table.append(caption);const head=E('thead'),hr=E('tr');hr.append(E('th',''));for(const c of CAPS){const h=E('th',c);h.scope='col';hr.append(h);}head.append(hr);table.append(head);const tbody=E('tbody');matrix.forEach((row,i)=>{const tr=E('tr'),h=E('th',CAPS[i]);h.scope='row';tr.append(h);for(const n of row)tr.append(E('td',String(n)));tbody.append(tr);});table.append(tbody);matrixBox.append(table);
const hubsBox=$('wq-lens-hubs');hubsBox.append(E('p',hubs.length+' مجموعة متبادلة تضم '+hubs.reduce((s,x)=>s+x.grp.length,0)+' حركة.'));for(const h of hubs.slice(0,3)){const n=E('article');n.append(E('h4',h.up+' حركة خارج المجموعة تصل إليها الإحالات'),chips(h.grp));hubsBox.append(n);}
a.onchange=b.onchange=draw;
$('wq-lens-current').onclick=()=>{const k=current();if(D[k])a.value=k;box.open=true;draw();a.focus();box.scrollIntoView({block:'start'});};
$('wq-lens-compare-current').onclick=()=>{if($('compare-kind').value==='moves'){a.value=$('compare-a').value;b.value=$('compare-b').value;}box.open=true;draw();a.focus();box.scrollIntoView({block:'start'});};
draw();
})();
