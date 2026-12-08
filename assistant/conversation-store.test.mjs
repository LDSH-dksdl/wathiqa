import assert from 'node:assert/strict';
import {createConversationStore} from './conversation-store.mjs';
function disk(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
const a=disk(),b=disk();
let s=createConversationStore(a,'document');const id=s.create();s.append(id,'user','علامة أ');s.append(id,'assistant','جواب أ');
assert.equal(createConversationStore(b,'document').snapshot().conversations.length,0);
s=createConversationStore(a,'document');assert.equal(s.snapshot().conversations[0].messages[0].content,'علامة أ');
assert.equal(createConversationStore(a,'annex').snapshot().conversations.length,0);
s.setSaving(false);assert.equal(s.snapshot().conversations.length,0);const tmp=s.create();s.append(tmp,'user','مؤقت');
assert.equal(createConversationStore(a,'document').snapshot().conversations[0].messages.length,2);
s=createConversationStore(a,'document');s.remove(id);assert.equal(createConversationStore(a,'document').snapshot().conversations.length,0);
s.create();s.clear();assert.equal(createConversationStore(a,'document').snapshot().current,null);
a.setItem('wq-public-conversations-v1:document','{"schema":1,"conversations":[{"messages":[{"role":"system","content":"bad"}]}]}');
assert.equal(createConversationStore(a,'document').snapshot().conversations.length,0);
console.log('PASS: independent browsers, reopen, scopes, no-save, delete, clear, malformed storage');
