// SPDX-License-Identifier: GPL-3.0-only
// 2027-01-01. Arabic text filter adapted from Sofelia (Apache-2.0).
import {initialize,setVoice,getPhonemes} from './espeak/espeak.mjs';
let ready;
let lexicon;
const taaCache=new Map();
const fixups=[['aɪ','I'],['aʊ','W'],['dʒ','ʤ'],['dz','ʣ'],['eɪ','A'],['oʊ','O'],['əʊ','Q'],['ss','S'],['ts','ʦ'],['tʃ','ʧ'],['ɔɪ','Y']];
function raw(text){return getPhonemes(text).map(({phonemes,terminator})=>phonemes+(terminator||'')).join(' ').replace(/\((?:[a-z]{2}(?:-[a-z]+)?)\)/gi,'').trim()}
export async function initializeArabic(base='./'){
 if(!ready) ready=(async()=>{
  await initialize();
  await setVoice('ar');
  const lexiconUrl=new URL('ar_lexicon.json',new URL(base,import.meta.url));
  let entries;
  if(lexiconUrl.protocol==='file:'){
    const {readFile}=await import('node:fs/promises');entries=JSON.parse(await readFile(lexiconUrl,'utf8'));
  }else{
    const r=await fetch(lexiconUrl);if(!r.ok)throw Error('Arabic lexicon unavailable');entries=await r.json();
  }
  lexicon=Object.fromEntries(Object.entries(entries).filter(([k])=>!k.startsWith('_')));
 })();
 return ready;
}
export function phonemizeArabic(input){
 if(!lexicon)throw Error('Arabic frontend not initialized');
 let text=input.replaceAll('،',',').replaceAll('؛',';').replaceAll('؟','?');
 const keys=Object.keys(lexicon).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
 if(keys.length){const re=new RegExp('(?<![ؠ-يـ])('+keys.join('|')+')(?![ؠ-يـ])','gu');text=text.replace(re,m=>lexicon[m])}
 text=text.replace(/([ؠ-يـ]+ة)(?![ؠ-ي])/gu,word=>{
  if(!taaCache.has(word))taaCache.set(word,raw(word).replace(/[.?!]+$/,'').endsWith('t')?word.slice(0,-1)+'َ':word);
  return taaCache.get(word);
 });
 let phones=raw(text).replaceAll('̪','').replaceAll('[','').replaceAll(']','');
 for(const [oldWord,newWord] of fixups)phones=phones.replaceAll(oldWord,newWord);
 return phones.trim();
}
// Standalone text filter. One string per message in each direction.
self.onmessage=async({data})=>{
 try{
  if(typeof data!=='string'||data.length>1600)throw Error();
  await initializeArabic();
  postMessage(phonemizeArabic(data));
 }catch{postMessage(null)}
};
