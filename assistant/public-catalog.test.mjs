import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,webcrypto} from 'node:crypto';
import {adaptCatalog} from './catalog-adapter.mjs';
import {PUBLIC_CATALOG_SHA256,verifyPublicCatalog} from './catalog-integrity.mjs';

const bytes=await readFile(new URL('./public-catalog-index.json',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),PUBLIC_CATALOG_SHA256,'pinned public catalog digest');
const catalog=await verifyPublicCatalog(bytes,webcrypto);
assert.equal(catalog.records.length,425,'public catalog record count');
const counts=Object.fromEntries([...new Set(catalog.records.map(r=>r.kind))].sort().map(k=>[k,catalog.records.filter(r=>r.kind===k).length]));
assert.deepEqual(counts,{actor:46,move:178,page:106,path:7,tool:34,work:54},'preserved public categories');
assert.deepEqual(catalog.sources.map(s=>s.path),['annex/index.html','index.html'],'only approved public source files remain');
assert.ok(catalog.records.every(r=>r.kind!=='file'),'development file metadata excluded');
assert.ok(catalog.records.every(r=>!r.target.includes('development')),'no development target remains');
const adapted=adaptCatalog(catalog);
assert.equal(adapted.records.length,425,'adapter accepts the reduced public index');
assert.equal(adapted.records.some(r=>r.id.startsWith('file-')),false,'no file citations are exposed');
assert.equal(adapted.search('تتبع ش12 من المصدر',{scope:'development'}).results.length,0,'development scope cannot retrieve removed file metadata');
const legacy={...catalog,sources:[...catalog.sources,{path:'development/index.html',blob:'redacted',commit:'redacted'}],records:[...catalog.records,{id:'file-01',kind:'file',target:'development/#file=1',title:'redacted',text:'redacted'}]};
assert.throws(()=>adaptCatalog(legacy),/catalog provenance/,'legacy file records fail closed');
const altered=Uint8Array.from(bytes);altered[0]^=1;
await assert.rejects(verifyPublicCatalog(altered,webcrypto),/catalog integrity mismatch/,'tampered catalog is rejected');
const ui=await readFile(new URL('./unified.mjs',import.meta.url),'utf8');
assert.ok(ui.includes("public-catalog-index.json?v=${PUBLIC_CATALOG_SHA256}"),'catalog URL is versioned by its digest');
assert.ok(ui.includes("requested==='development'"),'development scope routes to the public log instead of removed file metadata');
assert.ok(ui.includes('من 425 سجلًا'),'public help text matches the reduced index');
assert.ok(!ui.includes('449 سجلًا'),'obsolete total is absent');
assert.ok(ui.includes("catalog-adapter.mjs?v=13f4831dbbdef384fe4b364c9607f42956a4f1d21d6b8eae00618bd3ac4dd0f9"),'adapter import is versioned');
assert.ok(ui.includes("catalog-integrity.mjs?v=13f4831dbbdef384fe4b364c9607f42956a4f1d21d6b8eae00618bd3ac4dd0f9"),'integrity import is versioned');
const adapterSource=await readFile(new URL('./catalog-adapter.mjs',import.meta.url),'utf8');
assert.ok(adapterSource.includes("retrieve.mjs?v=13f4831dbbdef384fe4b364c9607f42956a4f1d21d6b8eae00618bd3ac4dd0f9"),'retrieval import is versioned');
for(const path of ['../index.html','../annex/index.html','../map.html','../guide.html','../observatory/index.html','../books/index.html','../references/index.html']){
 const html=await readFile(new URL(path,import.meta.url),'utf8');
 assert.ok(html.includes(`assistant/unified.mjs?v=${PUBLIC_CATALOG_SHA256}`),`cache-busted assistant entry point: ${path}`);
}
console.log('Public catalog privacy, compatibility, cache, and integrity checks passed (425 records).');
