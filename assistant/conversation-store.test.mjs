import assert from 'node:assert/strict';
import {createConversationStore} from './conversation-store.mjs';

function disk() {
  const values = new Map(), pending = new Map();
  return {
    storage:{
      getItem:key=>values.get(key)??null,
      setItem:(key,value)=>values.set(key,value),
      removeItem:key=>values.delete(key)
    },
    locks:{request(key, action) {
      const next = (pending.get(key)??Promise.resolve()).then(action);
      pending.set(key,next.catch(()=>{}));
      return next;
    }}
  };
}
const a = disk(), b = disk();
const make = (disk,scope='document') => createConversationStore(disk.storage,scope,{locks:disk.locks});
const first = make(a), second = make(a);
const old = await first.saveTurn(null,0,'أ','جواب أ');
const [left,right] = await Promise.all([
  first.saveTurn(null,0,'التبويب الأول','جواب'),
  second.saveTurn(null,0,'التبويب الثاني','جواب')
]);
assert.equal(make(b).snapshot().conversations.length,0);
assert.equal(make(a,'annex').snapshot().conversations.length,0);
assert.equal(make(a).snapshot().conversations.length,3);
await first.setSaving(false);
const tmp = await first.saveTurn(null,0,'مؤقت','لا تحفظ');
await first.select(tmp);
assert.equal(first.snapshot().conversations.length,1);
await first.clear();
assert.equal(make(a).snapshot().conversations.length,3);
await Promise.all([first.setSaving(true), first.discardTemporary()]);
assert.equal(first.snapshot().conversations.length,3);
await first.select(old);
await second.remove(old);
await assert.rejects(first.saveTurn(old,0,'رد متأخر','لا تستعد المحذوف'), /missing/);
assert.equal(first.snapshot().current,null);
await second.saveTurn(left,0,'متابعة','جواب');
await assert.rejects(first.saveTurn(left,0,'تعديل متزامن','لا تكتب فوقه'), /conflict/);
const before = a.storage.getItem(first.key);
const blocked = createConversationStore({...a.storage,setItem(){throw Error('QuotaExceededError')}},'document',{locks:a.locks});
await assert.rejects(blocked.saveTurn(right,0,'متابعة','رد'),/unavailable/);
assert.equal(a.storage.getItem(first.key),before);
await blocked.setSaving(false);
await blocked.saveTurn(null,0,'متابعة مؤقتة','رد');
assert.equal(blocked.snapshot().conversations.length,1);
a.storage.setItem(first.key,'invalid');
assert.throws(()=>first.snapshot(),/unavailable/);
await assert.rejects(first.saveTurn(null,0,'لا تكتب فوق السجل','رد'),/unavailable/);
assert.equal(a.storage.getItem(first.key),'invalid');
await first.clear();
assert.equal(make(a).snapshot().conversations.length,0);
console.log('PASS history: isolation, concurrent updates, mode switches, deletion, storage errors');
