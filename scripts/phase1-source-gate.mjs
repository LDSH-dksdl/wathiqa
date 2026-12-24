import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const [input, output, report] = process.argv.slice(2);
assert(input && output && report, 'usage: source-index candidate-index report-json');
const hash = s => createHash('sha256').update(s).digest('hex');
const original = fs.readFileSync(input, 'utf8');
assert.equal(hash(original), '2ab54f1bbcf7d1e927f94c102c9dce6dc74747c293ed604aecb17015c989f367');
let html = original;
function replaceOnce(a,b) { assert.equal(html.split(a).length-1,1,'anchor drift'); html=html.replace(a,b); }
const m=html.match(/const practicalCards=(\[[^\n]*\]);\nconst tabNames=/);
assert(m,'cards missing');
const cards=JSON.parse(m[1]);
assert.equal(cards.length,12);
assert.deepEqual(cards.reduce((x,c)=>(x[c.kind]=(x[c.kind]||0)+1,x),{}),{alternatives:4,applications:4,validation:4});
replaceOnce(m[0],'const practicalCards=[];\nconst tabNames=');
replaceOnce(',["alternatives","البدائل والحلول"],["applications","التطبيقات والنماذج العملية"],["validation","الاختبارات والتحقق والنتائج"]','');
for(const name of ['البدائل والحلول','التطبيقات والنماذج العملية','الاختبارات والتحقق والنتائج']){
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const found=html.match(new RegExp('\\{"title":"'+escaped+'","key":"(?:alternatives|applications|validation)"[^}]*\\},'));
  assert(found,'guide entry drift');replaceOnce(found[0],'');
}
for(const name of ['البدائل والحلول','التطبيقات والنماذج العملية','الاختبارات والتحقق والنتائج']){
  assert(!html.includes(name),'visible label remains');
}
const oldData=original.match(/<script id="wq-kb-data" type="application\/json">([\s\S]*?)<\/script>/);
const newData=html.match(/<script id="wq-kb-data" type="application\/json">([\s\S]*?)<\/script>/);
assert(oldData && newData && oldData[1]===newData[1]);
for(const token of ['<style','<script','<a ','href=','<button'])assert.equal(original.split(token).length,html.split(token).length,token);
fs.writeFileSync(output,html);
fs.writeFileSync(report,JSON.stringify({input:hash(original),output:hash(html),suppressed:cards.map(c=>c.id),underlyingLibraryUnchanged:true,externalSourcesAdded:0,publication:'private candidate only'},null,2)+'\n');
