export function buildPublicIndex(html){
 const match=html.match(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/);
 if(!match)throw Error("public data absent");
 const d=JSON.parse(match[1]);
 const spec=[["moves","move",178,["title","capacity","work","bundle","action","role","condition","evidence","proposedCheck","dep"]],["works","work",54,["title","steps","output","accept","scope","level","remaining","moves","tools"]],["templates","tool",34,["title","guide","ref","guard"]],["actors","actor",46,["label","desc","moves"]],["paths","path",7,["title","condition","goal","limit","main","support"]]];
 const records=[];
 for(const [group,kind,count,fields] of spec){
  if(Object.keys(d[group]).length!==count)throw Error("source count "+group);
  for(const [id,row] of Object.entries(d[group])){
   if(!/^[\p{L}\d-]{1,24}$/u.test(id))throw Error("invalid id");
   const title=row.title||row.label;
   if(typeof title!=="string"||!title.trim())throw Error("title");
   const text=fields.map(k=>Array.isArray(row[k])?row[k].join("، "):typeof row[k]==="string"?row[k]:"").filter(Boolean).join(" · ");
   records.push({id,kind,title,text,target:"annex/#"+kind+"="+encodeURIComponent(id)});
  }
 }
 return {format:"wathiqa-public-annex-search-v1",source:{commit:"abd7e85e9f087065f824857ce2dc31cca69f8ca8",path:"annex/index.html",blob:"2e3bbee96bf9a3ff669fc7a90508b23d1bd73a32"},records};
}

export function normalizePublic(s){return String(s).normalize("NFKC").replace(/[ً-ْـ]/g,"").replace(/[إأآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).toLowerCase().replace(/\s+/g," ").trim();}

export function searchPublic(index,query,limit=12){
 const q=normalizePublic(query).slice(0,200);if(!q)return [];
 const words=[...new Set(q.split(/[^\p{L}\p{N}-]+/u).filter(x=>x.length>1))];
 const cap=Math.max(1,Math.min(30,Number.isInteger(limit)?limit:12));
 // Single-character actor codes are valid exact identifiers, not broad text queries.
 if(!words.length)return index.records.filter(r=>normalizePublic(r.id)===q).slice(0,cap);
 return index.records.map(r=>{const id=normalizePublic(r.id),t=normalizePublic(r.title),body=normalizePublic(r.text);let score=id===q?1000:0;
 if(t.includes(q))score+=70;if(body.includes(q))score+=20;
 for(const w of words){if(id===w)score+=25;if(t.includes(w))score+=10;else if(body.includes(w))score+=2;}
 return {r,score};}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,cap).map(x=>x.r);
}
