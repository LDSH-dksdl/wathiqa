const {chromium}=require('playwright-core');
const edge='https://wathiqa-eliaa-edge-cache.dbyan5919.workers.dev',rail='https://wathiqa-production.up.railway.app';
const health=async host=>{let r=await fetch(host+'/health',{signal:AbortSignal.timeout(15000)});let {enabled,calls,chars,container_limit_mb,container_peak_mb,container_mb,inactive_file_mb,kernel_mb,busy}=await r.json();console.log('health',JSON.stringify({enabled,calls,chars,container_limit_mb,container_peak_mb,container_mb,inactive_file_mb,kernel_mb,busy}))};
(async()=>{
console.log('Sleep evidence:',/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(process.env.SLEEP_EVIDENCE||'')?process.env.SLEEP_EVIDENCE:'unconfirmed');
await health(edge);
const fs=require('node:fs'),assert=require('node:assert/strict');
const manifest=JSON.parse(fs.readFileSync('assets/site/eliaa-zero/manifest.json'));
assert.ok(manifest.count>=975);
const checks=Object.values(JSON.parse(fs.readFileSync('assets/site/reading-guidance/checks.json')));
const script=fs.readFileSync('assets/site/companion.js','utf8');
const parts=script.slice(script.indexOf('const ezDigits'),script.indexOf('function ezLoadManifest'));
const match=script.slice(script.indexOf('async function ezResolveKeys'),script.indexOf('function ezPrefetchNextCard'));
const resolve=new Function(parts+'\n'+match+'\nreturn ezResolveKeys')();
for(const c of checks){
 const q=await resolve(c.prompt,'',manifest);assert.equal(q.note,'يقرأ بصوت Eliaa…');
 for(const k of q.keys)assert.equal(fs.statSync('assets/site/eliaa-zero/audio/'+k+'.mp3').size,manifest.clips[k][1]);
}
console.log('PASS 29 complete practice prompts');
const browser=await chromium.launch({channel:'chrome',ignoreDefaultArgs:['--mute-audio']});
try{
for(const width of [1280,390]){
 const p=await browser.newPage({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390});
 p.setDefaultTimeout(12000);
 p.on('dialog',d=>d.message().includes('Railway')?d.accept():d.dismiss());
 p.on('pageerror',e=>console.log('error',e.message.slice(0,100)));
 let frames=[],posts=0;
 p.on('request',r=>{if(r.url().endsWith('/speech'))posts++});
 p.on('response',async r=>{if(r.url().endsWith('/speech')){
 console.log('HTTP',r.status(),r.request().postDataJSON().text.length);
 try{frames=(await r.text()).trim().split('\n').map(x=>{let o=JSON.parse(x);return o.error||o.type});console.log('frames',frames.join(','))}catch{}
 }});
 await p.addInitScript(cue=>{
 window.reset=()=>window.stats={start:0,end:0,peak:0,local:0,first:0,gap:0,last:0,t:performance.now()};reset();
 const excluded=new WeakSet(),decode=AudioContext.prototype.decodeAudioData;
 AudioContext.prototype.decodeAudioData=async function(data){
 const prompt=data.byteLength===cue.length&&new Uint8Array(data).every((x,i)=>x===cue[i]);
 const b=await decode.call(this,data);if(prompt)excluded.add(b);return b
 };
 const original=AudioNode.prototype.connect;
 AudioNode.prototype.connect=function(dest,...args){
 if(this instanceof AudioBufferSourceNode&&excluded.has(this.buffer))excluded.add(dest);
 if(!excluded.has(this)&&dest instanceof AudioDestinationNode&&this instanceof GainNode){
 const z=stats,m=this.context.createAnalyser();original.call(this,m);
 let ar=new Float32Array(2048),t=setInterval(()=>{if(m.context.state==='closed')return clearInterval(t);m.getFloatTimeDomainData(ar);let v=Math.max(...ar);z.peak=Math.max(z.peak,v);if(v>.005){let now=Math.round(performance.now()-z.t);if(!z.first)z.first=now;if(z.last)z.gap=Math.max(z.gap,now-z.last);z.last=now}},30)}
 return original.call(this,dest,...args)};
 let a=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){const z=stats;if(excluded.has(this.buffer)){console.log('local cue excluded');return a.apply(this,args)}(z.durations??=[]).push(Math.round(this.buffer.duration*1000));z.start++;this.addEventListener('ended',()=>z.end++);return a.apply(this,args)};
 const s=speechSynthesis.speak.bind(speechSynthesis);speechSynthesis.speak=x=>{stats.local++;s(x)};
 },[...fs.readFileSync('assets/site/eliaa-zero/audio/22c5a8963ba60529.mp3')]);
 const long='كيف نعرف أن التدريب أفاد الطالب؟ نطلب منه أن يشرح الحل بلغته، ثم نعرض عليه مسألة جديدة. إذا نجح في التطبيق نسأله عن الدليل الذي غيّر رأيه. وإذا تعثّر نراجع معه موضع الصعوبة ونجرّب طريقة أخرى. يدوّن المعلم ما تعلّمه من المحاولة، وينقل المثال إلى زميله ليتحقق من إمكان استعماله في سياق مختلف. هذه تجربة تعليمية مقترحة، ولا تثبت أثرًا ميدانيًا.';
 if(width===390)await p.addInitScript(answer=>sessionStorage.setItem('wathiqa.reading-journey.tab',JSON.stringify({version:1,id:'sample',dialogue:'example',goal:'',pending:'long',visits:[],messages:[{context:JSON.stringify(['#cover','cover',null,null,null,null]),q:'مثال للتجربة',answer,id:'long',at:Date.now(),place:'الغلاف'}]})),long);
 await p.route('https://ldsh-dksdl.github.io/wathiqa/**',r=>{
  const path=new URL(r.request().url()).pathname.slice('/wathiqa/'.length)||'index.html';
  if(path==='assets/site/companion.js'||path.startsWith('assets/site/eliaa-zero/')||path==='index.html')return r.fulfill({path});
  if(path.includes('eliaa/model/'))throw Error('model download');
  return r.continue()
 });
 await p.goto('https://ldsh-dksdl.github.io/wathiqa/',{waitUntil:'domcontentloaded',timeout:45000});
 await p.locator('#document-tour-auto[open]').waitFor({timeout:5000}).catch(()=>{});
 await p.keyboard.press('Escape');
 await p.locator('#jr-toggle').click();
 const q=p.locator('#jr-question');
 p.on('console',m=>{if(m.text()==='local cue excluded')console.log(m.text())});
 const stop=p.locator('#jr-stop'),enable=p.locator('#jr-enable');
 await p.waitForTimeout(1400);assert.equal(posts,0);assert.equal(await enable.getAttribute('aria-pressed'),'false');
 await enable.click();await stop.waitFor({state:'visible'});await stop.waitFor({state:'hidden',timeout:22000});
 console.log('welcome',width,await p.evaluate(()=>stats));assert.equal(posts,0);assert.ok(await p.evaluate(()=>stats.peak>.01&&stats.start===stats.end));
 await p.evaluate(()=>window.dispatchEvent(new Event('resize')));await p.waitForTimeout(1400);assert.equal(await stop.isVisible(),false);
 await p.evaluate(()=>reset());
 if(width===1280){
 await q.fill('أريد تمرين');await q.press('Enter');await stop.waitFor({state:'visible'});await stop.waitFor({state:'hidden',timeout:15000});
 const trial=await p.evaluate(()=>stats);
 console.log('practice output',trial,posts);assert.equal(posts,0);assert.ok(trial.peak>.01&&trial.start===trial.end&&!trial.local);
 if(await p.locator('.jr-practice').isVisible())await p.locator('.jr-practice').getByText('تخطّي',{exact:true}).click();
 await p.evaluate(()=>reset());
 }
 if(width===390)await p.locator('[data-eliaa]').first().click();else {await q.fill('ما الخطوة التالية؟');await q.press('Enter')}
 for(let i=0;i<110;i++){
 await p.waitForTimeout(1000);
 const v=await p.locator('#jr-notice').evaluate(el=>({...stats,msg:el.textContent.slice(0,80),idle:el.getRootNode().getElementById('jr-stop').hidden}));
 if(i%8===0||v.idle||v.local) console.log(width,JSON.stringify(v));
 if(v.local||(i>1&&v.idle)){if(frames.includes('quota'))throw Error('quota before audio: stop without further requests');if(!v.peak||v.local||!v.start||v.start!==v.end||frames.at(-1)!=='done'||v.start!==frames.length-2||posts!==1)throw Error('playback');break}
 if(i===109)throw Error('timeout')
 }
 assert.equal(await p.evaluate(()=>caches.has('wathiqa-eliaa-dyn-v1')),false);
 await p.locator('#jr-replay').click();await stop.waitFor({state:'visible'});await p.waitForTimeout(700);assert.equal(posts,1);
 await enable.click();assert.equal(await stop.isVisible(),false);assert.equal(await p.evaluate(()=>stats.local),0);
 console.log('PASS replay mute privacy',width);
 if(width===1280){await p.close();continue}
 await enable.click();await p.waitForTimeout(300);
 await q.fill('ما الخطوة التالية؟');const req=p.waitForResponse(r=>r.url().endsWith('/speech'));await q.press('Enter');assert.equal((await req).status(),200);
 await stop.click();await p.waitForTimeout(4500);
 assert.equal(await stop.isVisible(),false);assert.equal(posts,2);
 assert.equal((await (await fetch(rail+'/health')).json()).busy,false);console.log('PASS live cancellation',await p.evaluate(()=>stats.local));
 await p.close()
}
}finally{await browser.close();await health(edge)}
})()