// One SQLite object arbitrates all regions. No text, audio or raw client address in storage.
const SITE='https://ldsh-dksdl.github.io';
const RAILWAY='https://wathiqa-production.up.railway.app/speech';
const encoder=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const headers={
  'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff'
};
const reply=(body,status=200)=>Response.json(body,{status,headers});

export class SpeechMeter {
  constructor(ctx){
    this.storage=ctx.storage;
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meter (id TEXT PRIMARY KEY, calls INTEGER NOT NULL, chars INTEGER NOT NULL, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS credential (id INTEGER PRIMARY KEY, token TEXT NOT NULL)');
    this.sql.exec('INSERT OR IGNORE INTO credential VALUES(1,?)',hex(crypto.getRandomValues(new Uint8Array(32))));
    this.token=this.sql.exec('SELECT token FROM credential WHERE id=1').one().token;
  }
  usage(key){
    return this.sql.exec('SELECT calls,chars FROM meter WHERE id=?',key).toArray()[0]||{calls:0,chars:0};
  }
  reserve(person,chars,now){
    const hour=Math.floor(now/3600000),day=Math.floor(hour/24);
    const month=new Date(now).toISOString().slice(0,7);
    // UTC windows plus a non-resetting trial ceiling. Failures still consume the reservation.
    const windows=[
      ['trial',100,40000,0],
      ['month:'+month,100,40000,now+35*86400000],
      ['day:'+day,20,9000,(day+1)*86400000],
      ['hour:'+hour,8,4800,(hour+1)*3600000],
      ['client:'+person,4,3200,(hour+1)*3600000]
    ];
    return this.storage.transactionSync(()=>{
      for(const [key,calls,limit] of windows){
        const used=this.usage(key);
        if(used.calls>=calls||used.chars+chars>limit)return false;
      }
      this.sql.exec('DELETE FROM meter WHERE expires>0 AND expires<=?',now);
      for(const [key,,,expiry] of windows)
        this.sql.exec('INSERT INTO meter VALUES(?,1,?,?) ON CONFLICT(id) DO UPDATE SET calls=calls+1,chars=chars+excluded.chars',key,chars,expiry);
      return true;
    });
  }
  refund(person,chars,now){
    const hour=Math.floor(now/3600000),day=Math.floor(hour/24);
    const month=new Date(now).toISOString().slice(0,7);
    const keys=['trial','month:'+month,'day:'+day,'hour:'+hour,'client:'+person];
    this.storage.transactionSync(()=>{
      for(const key of keys)
        this.sql.exec('UPDATE meter SET calls=MAX(0,calls-1),chars=MAX(0,chars-?) WHERE id=?',chars,key);
    });
  }
  async fetch(req){
    if(req.method==='GET')return reply({fingerprint:await digest(this.token),...this.usage('trial')});
    const url=new URL(req.url);
    const {client,chars,at}=await req.json();
    const now=Number.isFinite(at)?at:Date.now();
    const person=await digest(this.token+'|'+Math.floor(now/3600000)+'|'+client);
    if(url.pathname==='/refund'){
      this.refund(person,chars,now);
      return reply({ok:true});
    }
    if(!this.reserve(person,chars,now))return reply({error:'quota'},429);
    // Only the internal binding receives this response.
    return reply({token:this.token,at:now});
  }
}

export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname;
    const enabled=env.PUBLIC_SPEECH==='on';
    try{
      const meter=env.METER.get(env.METER.idFromName('railway-v1'));
      if(path==='/health'&&req.method==='GET'){
        const data=await (await meter.fetch('https://meter/')).json();
        return reply({enabled,fingerprint:data.fingerprint,calls:data.calls,chars:data.chars});
      }
      if(path!=='/speech')return reply({error:'route'},404);
      if(req.headers.get('Origin')!==SITE)return reply({error:'origin'},403);
      if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
      if(req.method!=='POST')return reply({error:'method'},405);
      // A one-run acceptance key is deployed only while public access is closed.
      if(!enabled&&(!env.PROBE_KEY||req.headers.get('Authorization')!=='Bearer '+env.PROBE_KEY))
        return reply({error:'closed'},403);
      const client=req.headers.get('CF-Connecting-IP');
      if(!client)return reply({error:'address'},403);
      const bytes=Number(req.headers.get('Content-Length'));
      if(!Number.isInteger(bytes)||bytes<0||bytes>8192)return reply({error:'size'},413);
      if(req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply({error:'format'},415);
      if(!req.body)return reply({error:'body'},400);
      const reader=req.body.getReader(),raw=new Uint8Array(8192);
      let offset=0;
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        if(offset+value.length>raw.length){await reader.cancel();return reply({error:'size'},413)}
        raw.set(value,offset);offset+=value.length;
      }
      let data;
      try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw.subarray(0,offset)))}
      catch{return reply({error:'format'},400)}
      const text=typeof data?.text==='string'?data.text.trim():'',rate=data?.rate??1;
      if(!text||text.length>1600||!Number.isFinite(rate)||rate<0.7||rate>1.3)return reply({error:'input'},400);
      const grant=await meter.fetch('https://meter/reserve',{method:'POST',body:JSON.stringify({client,chars:text.length})});
      if(grant.status===429)return Response.json({error:'quota'},{status:429,headers:{...headers,'Retry-After':'3600'}});
      if(!grant.ok)throw Error('meter');
      const {token,at}=await grant.json();
      if(!/^[a-f0-9]{64}$/.test(token))throw Error('credential');
      const refundSafe=async()=>{try{await meter.fetch('https://meter/refund',{method:'POST',body:JSON.stringify({client,chars:text.length,at})})}catch{}};
      if(req.signal.aborted){await refundSafe();return reply({error:'cancelled'},499);}
      const res=await fetch(RAILWAY,{method:'POST',redirect:'manual',signal:req.signal,
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
        body:JSON.stringify({text,rate})});
      if(!res.ok||!res.body||!res.headers.get('Content-Type')?.startsWith('application/x-ndjson')){
        await res.body?.cancel();
        if(res.status===503)await refundSafe();
        const extra=[429,503].includes(res.status)&&res.headers.get('Retry-After')?{'Retry-After':res.headers.get('Retry-After')}:{};
        return Response.json({error:'unavailable'},{status:[429,503].includes(res.status)?res.status:502,headers:{...headers,...extra}});
      }
      return new Response(res.body,{headers:{...headers,'Content-Type':'application/x-ndjson; charset=utf-8'}});
    }catch{return reply({error:'unavailable'},503)}
  }
};
