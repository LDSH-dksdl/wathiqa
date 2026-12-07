(function(global){'use strict';
function make(moves){const D={moves};const CAPS=['يفهم','يختار','يفعل وينتج','يغيّر ويعيد المحاولة','يشارك في صناعة واقعه'];
const lensCmp=(a,b)=>a.localeCompare(b,'ar',{numeric:true});
const lensRe=/(^|[^\p{L}\p{N}])و?([فغشختدأعسجبمن])(\d+)(?![\p{N}])/gu;
const lensN=(n,f)=>n===0?f[0]:n===1?f[1]:n===2?f[2]:n<=10?n+' '+f[3]:n+' '+f[4];
const lensMove=['لا حركة','حركة واحدة','حركتان','حركات','حركة'],lensSpot=['لا موضع','موضع واحد','موضعان','مواضع','موضعًا'],lensStep=['لا خطوة','خطوة واحدة','خطوتان','خطوات','خطوة'];
let lensG=null;

function graph(){
  if(lensG)return lensG;
  const ids=Object.keys(D.moves).sort(lensCmp),out=new Map(),inn=new Map(),mOut=new Map(),mIn=new Map();
  for(const k of ids){out.set(k,[]);inn.set(k,[]);mOut.set(k,[]);mIn.set(k,[])}
  for(const k of ids)for(const x of new Set(D.moves[k].dep||[]))if(D.moves[x]){out.get(k).push(x);inn.get(x).push(k)}
  for(const k of ids){out.get(k).sort(lensCmp);inn.get(k).sort(lensCmp)}
  const fields=[['condition','شرط البدء'],['action','الحركة'],['evidence','دليل الإنجاز']];
  for(const k of ids)for(const [f,lab] of fields){const seen=new Set();for(const m of String(D.moves[k][f]||'').matchAll(lensRe)){const x=m[2]+m[3];if(x===k||!D.moves[x]||out.get(k).includes(x)||seen.has(x))continue;seen.add(x);mOut.get(k).push({id:x,field:f,label:lab});mIn.get(x).push({id:k,field:f,label:lab})}}
  const reachCache=new Map();
  lensG={ids,out,inn,mOut,mIn,reach(k,dir){const key=dir+k;if(!reachCache.has(key))reachCache.set(key,lensHops(k,dir==='up'?inn:out));return reachCache.get(key)}};
  return lensG;
}
function lensHops(start,adj){const seen=new Set([start]),levels=[];let front=[start];while(front.length){const next=[];for(const x of front)for(const y of adj.get(x))if(!seen.has(y)){seen.add(y);next.push(y)}if(next.length)levels.push(next.sort(lensCmp));front=next}return levels}
function lensPath(a,b,neighbors){const prev=new Map([[a,null]]);let front=[a];while(front.length&&!prev.has(b)){const next=[];for(const x of front)for(const y of neighbors(x))if(!prev.has(y)){prev.set(y,x);next.push(y)}front=next}if(!prev.has(b))return null;const path=[];for(let x=b;x!==null;x=prev.get(x))path.unshift(x);return path}
function loopOf(k){const G=graph(),up=new Set(G.reach(k,'up').flat());return G.reach(k,'down').flat().filter(x=>up.has(x)).sort(lensCmp)}

const G=graph(),dep=k=>G.out.get(k)||[],incoming=k=>G.inn.get(k)||[];
function compare(a,b){if(!moves[a]||!moves[b]||a===b)return null;const ab=dep(a).includes(b),ba=dep(b).includes(a);const directed=lensPath(a,b,dep),reversed=lensPath(b,a,dep);const path=directed&&(!reversed||directed.length<=reversed.length)?directed:reversed||lensPath(a,b,k=>[...new Set([...dep(k),...incoming(k)])]);return {ab,ba,path,kind:!path?'none':path===directed?'forward':path===reversed?'reverse':'mixed',steps:path?path.slice(0,-1).map((k,i)=>({from:dep(k).includes(path[i+1])?k:path[i+1],to:dep(k).includes(path[i+1])?path[i+1]:k,forward:dep(k).includes(path[i+1])})):[]};}
const matrix=CAPS.map(a=>CAPS.map(b=>G.ids.filter(k=>moves[k].capacity===a).reduce((s,k)=>s+dep(k).filter(x=>moves[x].capacity===b).length,0)));
const seen=new Set(),hubs=[];for(const k of G.ids){if(seen.has(k))continue;const lp=loopOf(k);if(!lp.length)continue;const grp=[k,...lp].sort(lensCmp);grp.forEach(x=>seen.add(x));const up=new Set();for(const x of grp)for(const y of G.reach(x,'up').flat())up.add(y);grp.forEach(x=>up.delete(x));hubs.push({grp,up:up.size});}hubs.sort((a,b)=>b.up-a.up);
return {G,CAPS,matrix,hubs,compare,loopOf};}
global.WQDiscoveryCore=make;
})(typeof window==='undefined'?globalThis:window);
