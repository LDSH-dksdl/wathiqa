// Run with: node --test assistant/feedback-cancellation.test.cjs
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'shared-engine.js'),'utf8');
const start=src.indexOf('const feedback=$(');
const end=src.indexOf('function post(messages,signal)');
assert.ok(start>=0&&end>start,'feedback handler found');
const block=src.slice(start,end);
function element(){return {value:'',hidden:true,disabled:false,style:{},handlers:{},parentNode:{insertBefore(){}},setAttribute(){},focus(){},addEventListener(n,f){this.handlers[n]=f}}}
function setup(fetcher,release=true){
 const els=Object.fromEntries(['ai-fbtn','fb-box','fb-text','fb-msg','fb-cancel','fb-send'].map(k=>[k,element()])),created=[],calls=[];
 const ctx={$:s=>els[s.slice(1)]||null,document:{createElement:()=>{const e=element();created.push(e);return e}},window:{WQ:{release,fold(){}}},canRestoreFocus:()=>false,aiTpanel:null,aiTbtn:null,fab:null,AbortController,setTimeout:()=>1,clearTimeout(){},fetch:async(url,opt)=>{calls.push(JSON.parse(opt.body));return fetcher(calls.length,opt)}};
 vm.runInNewContext(block,ctx);els['ai-fbtn'].handlers.click();
 els['fb-text'].value='فكرة اصطناعية';created[1].value='synthetic';
 return {els,calls,code:created[1],send:()=>els['fb-send'].handlers.click({preventDefault(){}})};
}
const ok=()=>({ok:true,json:async()=>({ok:true})});
test('cancel during verification cannot send the idea',async()=>{
 let resolve;const t=setup(()=>new Promise(r=>resolve=r));const p=t.send();
 t.els['fb-cancel'].handlers.click();resolve(ok());await p;
 assert.equal(t.calls.length,1);assert.equal(t.code.value,'');assert.equal(t.els['fb-box'].hidden,true);
});
test('successful send follows verification',async()=>{
 const t=setup(()=>ok());await t.send();
 assert.equal(t.calls.length,2);assert.equal(t.calls[0].check,true);assert.equal(t.calls[1].fb,true);
 assert.equal(t.code.value,'');assert.equal(t.els['fb-text'].value,'');
});
test('rejected code retains the idea',async()=>{
 const t=setup(()=>({ok:true,json:async()=>({ok:false,error:'code'})}));await t.send();
 assert.equal(t.calls.length,1);assert.equal(t.els['fb-text'].value,'فكرة اصطناعية');
});
test('in-flight submission cannot be cancelled as if unsent',async()=>{
 let finish;const t=setup(n=>n===1?ok():new Promise(r=>finish=r));const p=t.send();
 await new Promise(r=>setImmediate(r));assert.equal(t.els['fb-cancel'].disabled,true);
 t.els['fb-cancel'].handlers.click();assert.equal(t.els['fb-box'].hidden,false);
 finish(ok());await p;assert.equal(t.els['fb-cancel'].disabled,false);
});
test('uncertain delivery preserves text and warns before retry',async()=>{
 const t=setup(n=>n===1?ok():Promise.reject(Error('offline')));await t.send();
 assert.match(t.els['fb-msg'].textContent,/قد تكون/);assert.equal(t.els['fb-text'].value,'فكرة اصطناعية');
});
test('preview never sends',async()=>{
 const t=setup(()=>ok(),false);await t.send();assert.equal(t.calls.length,0);
});
