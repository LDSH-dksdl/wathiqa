import * as ort from './ort.wasm.bundle.min.mjs';
// The replaceable text filter receives one Arabic string and returns IPA.
let filter;
function phonemizeArabic(text){
  filter??=new Worker(new URL('./arabic-frontend.mjs',import.meta.url),{type:'module'});
  return new Promise((resolve,reject)=>{
    filter.onerror=reject;
    filter.onmessage=({data})=>typeof data==='string'?resolve(data):reject(Error('phonemes'));
    filter.postMessage(text);
  });
}
function tokenIds(phones,vocab){return [0,...Array.from(phones).map(p=>vocab[p]).filter(x=>x!==undefined),0]}
const MODEL_SHA='2a254af1cee85c3b7b3753ff1e6cd7263e1a95c5d19b6b434bad38d4f6f370fd';
const CACHE_NAME='eliaa-onnx-'+MODEL_SHA;
ort.env.wasm.wasmPaths=new URL('./',import.meta.url).href;
ort.env.wasm.numThreads=1;
let session,voice,vocab;
const report=(type,extra={})=>postMessage({type,...extra});
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function verifiedModel(){
 const root=new URL('./model/',import.meta.url),res=await fetch(new URL('manifest.json',root),{cache:'no-store'});
 if(!res.ok)throw Error('بيان النموذج غير متاح');
 const m=await res.json();
 if(m.sha256!==MODEL_SHA||m.bytes!==325736702||m.parts?.length!==7)throw Error('بيان النموذج غير مطابق');
 let cache;try{cache=await caches.open(CACHE_NAME)}catch{}
 const joined=new Uint8Array(m.bytes);let offset=0,cached=!!cache;
 for(let i=0;i<m.parts.length;i++){
  const p=m.parts[i];
  if(p.file!=='eliaa.onnx.part.'+String(i).padStart(2,'0')||!Number.isSafeInteger(p.bytes)||p.bytes<=0||p.bytes>50331648||offset+p.bytes>m.bytes||!(/^[a-f0-9]{64}$/).test(p.sha256))throw Error('جزء غير صالح');
  const url=new URL(p.file,root);let b;
  try{const c=await cache?.match(url);if(c){const v=await c.arrayBuffer();if(v.byteLength===p.bytes&&await hex(v)===p.sha256)b=v;else await cache.delete(url)}}catch{}
  if(!b){
   report('status',{message:'ينزّل صوت Eliaa: الجزء '+(i+1)+' من 7 (311 MiB إجمالًا)'});
   const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('تعذّر تنزيل جزء من النموذج');
   b=await r.arrayBuffer();
   if(b.byteLength!==p.bytes||await hex(b)!==p.sha256)throw Error('بصمة الجزء غير مطابقة');
   try{if(cache)await cache.put(url,new Response(b));else cached=false}catch{cached=false}
  }
  joined.set(new Uint8Array(b),offset);offset+=p.bytes;
 }
 if(offset!==m.bytes||await hex(joined)!==MODEL_SHA)throw Error('بصمة النموذج الكاملة غير مطابقة');
 report('storage',{cached,bytes:offset});return joined.buffer;
}

async function initializeEngine(){
  if(session)return;
  const bytes=await verifiedModel();
  report('status',{message:'يجهّز محرك الصوت العربي على جهازك…'});
  const [configRes,voiceRes]=await Promise.all([fetch(new URL('./config.json',import.meta.url)),fetch(new URL('./eliaa.f32',import.meta.url))]);
  if(!configRes.ok||!voiceRes.ok)throw Error('أصول الصوت العربي ناقصة');
  vocab=(await configRes.json()).vocab;
  voice=new Float32Array(await voiceRes.arrayBuffer());
  session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});
  if(navigator.deviceMemory>=16 && navigator.hardwareConcurrency>=4 &&
     !navigator.userAgentData?.mobile && bytes.byteLength)spareBytes=bytes;
  report('ready');
}
// Prefer complete sentences. Keep the last phrase with its sentence when it
// fits, and use clause boundaries only if the sentence needs a second breath.
function parts(text){
  const words=text.trim().split(/\s+/u),out=[];
  for(let i=0;i<words.length;){
    let end=i,clause=0,chars=0;
    while(end<words.length && end-i<13){
      const word=words[end];
      if(end>i && chars+word.length>80)break;
      chars+=word.length+1;
      end++;
      if(/[.!؟!?][»"”)]*$/u.test(word))break;
      if(end-i>=4 && /[،؛,:;]$/u.test(word))clause=end;
    }
    if(end<words.length && !/[.!؟!?][»"”)]*$/u.test(words[end-1])){
      if(clause)end=clause;
      else if(words.length-end<3 && end-i>=6)end-=3-(words.length-end);
    }
    out.push(words.slice(i,end).join(' '));
    i=end;
  }
  return out;
}
async function synthesize(phones,rate){
  const ids=tokenIds(phones,vocab);
  const style=voice.slice((phones.length-1)*256,phones.length*256);
  if(style.length!==256)throw Error('مرجع Eliaa غير متاح لهذا المقطع');
  const start=performance.now();
  const result=await session.run({
    input_ids:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),
    ref_s:new ort.Tensor('float32',style,[1,256]),
    speed:new ort.Tensor('float32',new Float32Array([rate]),[])
  });
  return {samples:result.audio.data.buffer,generationMs:performance.now()-start};
}

// A second WASM session costs substantial RAM. Restrict it to large desktops,
// transfer the already verified bytes once, and fall back to serial inference.
let spareBytes,helper;
function runHelper(message,transfer=[]){
  return new Promise((resolve,reject)=>{
    helper.onerror=event=>{event.preventDefault();reject(Error('worker'))};
    helper.onmessage=({data})=>data.type==='error'?reject(Error('worker')):resolve(data);
    helper.postMessage(message,transfer);
  }).catch(()=>{
    helper.terminate();
    helper=null;
    return null;
  });
}
async function prepareHelper(){
  // Give the child time to load its module before the parent enters blocking
  // WASM. Without a handshake, the first pair can run entirely in series.
  const bytes=spareBytes;
  spareBytes=null;
  try{
    helper=new Worker(import.meta.url,{type:'module',name:'eliaa-phrase'});
    await runHelper({bytes,voice,vocab},[bytes]);
  }catch{
    helper?.terminate();
    helper=null;
  }
}
async function speak(text,rate){
  const segments=parts(text);
  // Release the language worker before inference.
  async function transcribe(){
    const lines=[];
    try{
      async function add(segment){
        const phones=await phonemizeArabic(segment);
        if(phones.length<=510){
          if(phones)lines.push(phones);
          else if(/[\p{L}\p{N}]/u.test(segment))throw Error('تعذّر نطق المقطع');
          return;
        }
        // Long numbers and abbreviations can expand far beyond the word count.
        const chars=Array.from(segment);
        if(chars.length<2)throw Error('المقطع الصوتي طويل جدًا');
        const mid=Math.floor(chars.length/2);
        const space=chars.lastIndexOf(' ',mid);
        const cut=space>0?space:mid;
        await add(chars.slice(0,cut).join('').trim());
        await add(chars.slice(cut).join('').trim());
      }
      for(const segment of segments)await add(segment);
      return lines;
    }finally{filter?.terminate();filter=null}
  }
  const [,lines]=await Promise.all([initializeEngine(),transcribe()]);
  if(!lines.length)throw Error('لا يوجد نص للنطق');
  for(let index=0;index<lines.length;){
    if(index+1<lines.length&&spareBytes){
      report('status',{message:'يجهّز رفيق القراءة معالجة الجمل على جهازك…'});
      await prepareHelper();
    }
    const paired=index+1<lines.length && !!helper;
    report('generating',{index,total:lines.length,paired});
    const pending=paired?runHelper({phones:lines[index+1],rate}):null;
    const first=await synthesize(lines[index],rate);
    const second=await pending;
    // A failed helper leaves the next index for the primary session.
    for(const result of second?[first,second]:[first]){
      postMessage({type:'segment',index,total:lines.length,...result},[result.samples]);
      index++;
    }
  }
  report('done');
}
if(self.name==='eliaa-phrase'){
  onmessage=async({data})=>{
    try{
      if(!session){
        voice=data.voice;vocab=data.vocab;
        session=await ort.InferenceSession.create(data.bytes,{executionProviders:['wasm']});
        report('ready');
        return;
      }
      const result=await synthesize(data.phones,data.rate);
      postMessage(result,[result.samples]);
    }catch{report('error')}
  };
}else onmessage=async({data})=>{
  if(data?.type!=='speak'||typeof data.text!=='string'||data.text.length>1600)return;
  try{await speak(data.text,Number(data.rate)||1)}catch(error){report('error',{message:String(error?.message||error)})}
};
