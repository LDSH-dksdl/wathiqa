// Review-only adapter: the public catalog contains no private Worker reference positions.
import {createSearch,scopeForQuery} from './retrieve.mjs';
import {searchPublic,normalizePublic} from './public-search.mjs';
const pinned={'annex/index.html':'2e3bbee96bf9a3ff669fc7a90508b23d1bd73a32','index.html':'916c4a02ad4e78cb9291588bc7fb2cf3b950ccf4','development/index.html':'35878bd35f134d13c375f87c758be7714a897a69'};
const omitted=[1,4,5,10,22,35,48,57,66,73,98,118];
const ref='abd7e85e9f087065f824857ce2dc31cca69f8ca8';
export function adaptCatalog(b){
 if(b?.format!=='wathiqa-public-catalog-search-v1'||!Array.isArray(b.records)||b.records.length!==449||!Array.isArray(b.sources)||b.sources.length!==3||Object.entries(pinned).some(([p,h])=>!b.sources.some(s=>s.path===p&&s.blob===h&&s.commit===ref))||JSON.stringify(b.omittedPages)!==JSON.stringify(omitted))throw Error('catalog provenance');
 const ids={},links=Object.create(null),records=[],mapping=new Map(),seen=new Set();
 const counts={move:178,work:54,tool:34,actor:46,path:7,page:106,file:24};const actual={};
 for(const r of b.records){
  if(!r||Object.keys(r).sort().join(',')!=='id,kind,target,text,title'||Object.values(r).some(v=>typeof v!=='string')||!Object.hasOwn(counts,r.kind)||!r.title.trim()||!r.text.trim())throw Error('catalog record');
  let id,scope,location,codes=[],title=r.title,target;
  if(r.kind==='page'){
   if(!/^ص(?:[1-9]\d{0,2})$/.test(r.id))throw Error('page id');const n=Number(r.id.slice(1));if(n>118||omitted.includes(n))throw Error('excluded page');id=`doc-${n}:1`;scope='document';location=`الوثيقة الجامعة · ص ${n}`;title=`ص ${n} — ${r.title}`;target=`index.html#page=${n}`;
  }else if(r.kind==='file'){
   if(!/^ملف-(?:[1-9]|1\d|2[0-4])$/.test(r.id))throw Error('file id');const n=Number(r.id.slice(4));id=`file-${String(n).padStart(2,'0')}:1`;scope='development';location='سجل البناء · العنوان وأسماء الأوراق';title=`ملف ${String(n).padStart(2,'0')} — ${r.title}`;target=`development/#file=${n}`;
  }else{
   if(!/^[\p{L}\d-]{1,24}$/u.test(r.id))throw Error('annex id');id=`${r.kind}-${r.id}:1`;scope='annex';location='الملحق التنفيذي';title=`${r.id} — ${r.title}`;target=`annex/#${r.kind}=${encodeURIComponent(r.id)}`;codes=[r.id];(ids[r.kind]??=[]).push(r.id);
  }
  if(r.target!==target||seen.has(id))throw Error('catalog target');seen.add(id);actual[r.kind]=(actual[r.kind]||0)+1;links[id]=target;
  const item={id,title,text:r.text,scope,location,status:'مرجع عام مثبت · تصميم مقترح',codes};records.push(item);mapping.set(r.kind+':'+r.id,item);
 }
 if(Object.keys(counts).some(k=>counts[k]!==actual[k]))throw Error('catalog counts');
 const oldSearch=createSearch({records});
 function search(q,opts={}){
  // Retain existing project boundary/unknown-ID guards and precision ranking. Barq ranks exact codes and ties among eligible results only.
  const guarded=oldSearch(q,opts);if(guarded.status!=='found')return guarded;
  const requested=scopeForQuery(q,opts.scope||'all');const pool=b.records.filter(r=>requested==='all'||requested==='current'&&r.kind!=='file'||requested==='document'&&r.kind==='page'||requested==='development'&&r.kind==='file'||requested==='annex'&&!['page','file'].includes(r.kind));
  const barq=searchPublic({records:pool},q,30),rank=new Map(barq.map((r,i)=>[mapping.get(r.kind+':'+r.id)?.id,i]));
  const query=normalizePublic(q).replace(/^(?:الحركه|حركه|الاداه|اداه|العمل|عمل|المسار|مسار)\s+/u,'').replace(/\s+/g,'');const exact=barq.find(r=>normalizePublic(r.id).replace(/\s+/g,'')===query);const exactId=exact&&mapping.get(exact.kind+':'+exact.id)?.id;
  const results=[...guarded.results].sort((a,c)=>Number(c.id===exactId)-Number(a.id===exactId)||(c.score||0)-(a.score||0)||(rank.get(a.id)??999)-(rank.get(c.id)??999));
  return {...guarded,results};
 }
 return {search,records,ids,links,omittedPages:omitted};
}
