// SPDX-License-Identifier: GPL-3.0-or-later
// Small independently built wrapper for pinned eSpeak NG public API.
import createModule from './espeak-ng.mjs';
let M,phonemes,setVoiceByName;
export async function initialize(){
 if(M)return;
 const node=typeof process!=='undefined'&&!!process.versions?.node;
 const toPath=node?(await import('node:url')).fileURLToPath:null;
 M=await createModule({locateFile:name=>{const url=new URL(name,import.meta.url);return node?toPath(url):url.href}});
 const init=M.cwrap('espeak_Initialize','number',['number','number','string','number']);
 if(init(2,0,'/espeak-ng-data',0x8000)<0)throw Error('eSpeak init failed');
 setVoiceByName=M.cwrap('espeak_SetVoiceByName','number',['string']);
 phonemes=M.cwrap('espeak_TextToPhonemesWithTerminator','string',['number','number','number','number']);
}
export async function setVoice(name){if(setVoiceByName(name)!==0)throw Error('Unknown voice '+name)}
const punctuation=new Map([[0x00080028,'.'],[0x00082028,'?'],[0x0008302d,'!'],[0x00041014,','],[0x0004001e,':'],[0x0004101e,';']]);
export function getPhonemes(text){
 const bytes=M.lengthBytesUTF8(text)+1,p=M._malloc(bytes),q=M._malloc(4),t=M._malloc(4);
 try{
 M.stringToUTF8(text,p,bytes);M.setValue(q,p,'i32');
 const out=[];
 while(M.getValue(q,'i32')!==0){
 const before=M.getValue(q,'i32');
 const s=phonemes(q,0,2,t),v=M.getValue(t,'i32')&0xfffff;
 out.push({phonemes:s??'',terminator:punctuation.get(v)??'',isSentenceEnd:(v&0x80000)===0x80000});
 if(M.getValue(q,'i32')===before)throw Error('eSpeak did not advance');
 }
 return out;
 }finally{M._free(p);M._free(q);M._free(t)}
}
