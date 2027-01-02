import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {SpeechMeter} from '../services/eliaa-tts/cf-free-proxy/worker.mjs';
const dir=mkdtempSync(join(tmpdir(),'reader-meter-'));
let db,m;
const start=name=>{
  db?.close();db=new DatabaseSync(join(dir,name));
  const sql={exec(q,...args){
    const rows=db.prepare(q).all(...args);
    return {one:()=>rows[0],toArray:()=>rows};
  }};
  m=new SpeechMeter({storage:{sql,transactionSync(fn){
    db.exec('BEGIN');try{const ok=fn();db.exec('COMMIT');return ok}
    catch(e){db.exec('ROLLBACK');throw e}
  }}});
};
const h=3600000, t=Date.UTC(2027,0,1);
try{
  start('trial');
  for(let i=0;i<100;i++)assert.equal(m.reserve('test',29,t+i*24*h),true);
  start('trial');
  assert.equal(m.reserve('test',1,t+101*24*h),false);
  assert.equal(m.usage('trial').calls,100);
  assert.equal(m.usage('trial').chars,2900);
  start('chars');
  for(let i=0;i<25;i++)assert.equal(m.reserve('test',1600,t+i*24*h),true);
  start('chars');assert.equal(m.reserve('test',1,t+26*24*h),false);
  start('windows');
  for(let i=0;i<4;i++)assert.equal(m.reserve('a',800,t),true);
  assert.equal(m.reserve('a',1,t),false);
  m.refund('a',800,t);assert.equal(m.reserve('a',800,t),true);
  assert.equal(m.reserve('b',1600,t),true);
  assert.equal(m.reserve('b',1,t),false);
  assert.equal(m.usage('trial').chars,4800);
  for(let i=0;i<15;i++)assert.equal(m.reserve('c'+i,29,t+(1+Math.floor(i/8))*h),true);
  assert.equal(m.reserve('more',1,t+4*h),false);
  assert.equal(m.reserve('more',1,t+24*h),true);
  console.log('PASS SQLite restart, 100 calls, 40000 chars, client, hour, day and refund');
}finally{db?.close();rmSync(dir,{recursive:true,force:true})}
