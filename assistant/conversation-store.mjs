// Browser-only public conversations. Never used as identity or server authorization.
export function createConversationStore(storage, scope, {persistent = true} = {}) {
 const key = 'wq-public-conversations-v1:' + scope;
 let state = {schema:1, current:null, conversations:[]};
 let saving = persistent;
 const valid = v => v?.schema===1 && Array.isArray(v.conversations) && v.conversations.length<=50 &&
 v.conversations.every(c=>typeof c.id==='string' && typeof c.title==='string' && Number.isFinite(c.updated) &&
 Array.isArray(c.messages) && c.messages.length<=100 && c.messages.every(m=>['user','assistant'].includes(m.role) && typeof m.content==='string' && m.content.length<=20000));
 if(saving) { try { const v=JSON.parse(storage.getItem(key)); if(valid(v)) state=v; } catch {} }
 function commit() { if(saving) storage.setItem(key,JSON.stringify(state)); }
 function snapshot(){return JSON.parse(JSON.stringify(state));}
 return {
 snapshot, get saving(){return saving;},
 create(){const id=globalThis.crypto.randomUUID();state.current=id;state.conversations.unshift({id,title:'محادثة جديدة',updated:Date.now(),messages:[]});state.conversations=state.conversations.slice(0,50);commit();return id;},
 select(id){if(!state.conversations.some(c=>c.id===id))throw Error('unknown conversation');state.current=id;commit();},
 append(id,role,content){if(!['user','assistant'].includes(role)||typeof content!=='string'||content.length>20000)throw Error('invalid message');const c=state.conversations.find(c=>c.id===id);if(!c)throw Error('unknown conversation');c.messages.push({role,content});c.messages=c.messages.slice(-100);if(role==='user'&&c.messages.length===1)c.title=content.slice(0,60);c.updated=Date.now();commit();},
 remove(id){state.conversations=state.conversations.filter(c=>c.id!==id);if(state.current===id)state.current=state.conversations[0]?.id||null;commit();},
 clear(){state={schema:1,current:null,conversations:[]};storage.removeItem(key);},
 setSaving(enabled){if(enabled===saving)return;if(!enabled){saving=false;state={schema:1,current:null,conversations:[]};}else{saving=true;state={schema:1,current:null,conversations:[]};commit();}}
 };
}
