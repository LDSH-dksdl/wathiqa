import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const BASE=process.env.BASE_URL||"http://127.0.0.1:8765";
const read=(p)=>readFile(path.join(ROOT,p),"utf8");
const html=await read("index.html");
const pageMap=JSON.parse(await read("books/page-map.json"));
const editions=JSON.parse(await read("books/editions.json"));
const config=JSON.parse(await read("assistant/config.json"));
const unified=await read("assistant/unified.mjs");
const store=await read("assistant/conversation-store.mjs");
const privacy=await read("privacy/index.html");
const guide=await read("references/guide.js");
const pdfBytes=await readFile(path.join(ROOT,"wathiqa.pdf"));
const docEdition=editions.document||Object.values(editions).find(x=>x.file==="wathiqa.pdf");
assert.ok(docEdition&&docEdition.sha256,"selected document PDF edition has a SHA-256");
const actualSha=createHash("sha256").update(pdfBytes).digest("hex");
assert.equal(actualSha,docEdition.sha256,"actual PDF bytes match the selected edition");
assert.ok(guide.includes("var PDF_EDITION = "+JSON.stringify(docEdition.sha256)),"explorer generator is pinned to selected PDF edition");

function plain(v){
 return String(v||"").replace(/<script\b[\s\S]*?<\/script>/gi," ")
  .replace(/<style\b[\s\S]*?<\/style>/gi," ").replace(/<[^>]*>/g," ")
  .replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
  .replace(/&apos;|&#39;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
  .replace(/\s+/g," ").trim();
}
function normalize(v){
 return String(v||"").normalize("NFKC").replace(/[\u064b-\u065f\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")
  .replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim().toLowerCase();
}
function normalizePdfText(v){
 const compact=normalize(v).replace(/\s+/g,"");
 return {forward:compact,reverse:[...compact].reverse().join("")};
}
function pdfContainsTitle(text,title){
 const body=normalizePdfText(text),expected=normalizePdfText(title).forward;
 return body.forward.includes(expected)||body.reverse.includes(expected);
}
function templatePages(source,order){
 const start=source.indexOf('<template id="tpl-'+order+'">');
 const end=source.indexOf("</template>",start);
 assert.ok(start>=0&&end>start,"template "+order+" exists");
 const tpl=source.slice(start,end);
 const re=/<div\b[^>]*class="[^"]*\bpage\b[^"]*"[^>]*>/g;
 const starts=[...tpl.matchAll(re)].map(m=>({at:m.index,tag:m[0]}));
 const map=new Map();
 for(let i=0;i<starts.length;i++){
  const segment=tpl.slice(starts[i].at,starts[i+1]?.at||tpl.length);
  const fs=[...segment.matchAll(/<footer\b[^>]*>([\s\S]*?)<\/footer>/gi)];
  const footer=plain(fs.at(-1)?.[1]||"");
  const fm=footer.match(/ص\s*(\d+)\s*·/);
  const page=Number(fm?.[1]||0);
  if(!page)continue;
  const h=segment.match(/<(h[1-6])\b([^>]*)>([\s\S]*?)<\/\1>/i);
  const id=starts[i].tag.match(/\bid="([^"]+)"/)?.[1]||"";
  map.set(page,{page,id,title:plain(h?.[3]||""),section:starts[i].tag.match(/\bdata-sec="([^"]+)"/)?.[1]||""});
 }
 return map;
}
const templates={end:templatePages(html,"end"),ip:templatePages(html,"ip")};
const report={baseCommit:"664bdebda0eda5d207f444be47a6d737bdb0f6cc",pageRouting:[],pdfLinks:[],pdfPages:[],focus:[],privacy:null};
const browser=await chromium.launch({headless:true,channel:"chrome"});
let pdf=null;
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.goto(BASE+"/index.html",{waitUntil:"domcontentloaded"});
 const routeCases=[...Array.from({length:55},(_,i)=>({order:"end",n:64+i})),...[51,56,65,96,97,116].map(n=>({order:"ip",n}))];
 for(const {order,n} of routeCases){
  const expected=templates[order].get(n);
  assert.ok(expected,"template has printed page "+order+"/"+n);
  const hash="page="+n+(order==="ip"?"&order=ip":"");
  await page.evaluate(h=>{location.hash=h;},hash);
  await page.waitForFunction(n=>{
   const target=[...document.querySelectorAll("#pages > .page")].find(p=>{
    if(p.hidden)return false;
    const f=p.querySelector("footer .pg");
    const m=f&&f.textContent.match(/ص\s*(\d+)\s*·/);
    return m&&Number(m[1])===n;
   });
   return !!target&&target.getBoundingClientRect().top<190&&target.getBoundingClientRect().top>-100;
  },n,{timeout:6000});
  const actual=await page.evaluate(n=>{
   const p=[...document.querySelectorAll("#pages > .page")].find(p=>{
    if(p.hidden)return false;
    const m=p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/);
    return m&&Number(m[1])===n;
   });
   const h=p?.querySelector("h1,h2,h3,h4,h5,h6");
   return {footer:Number(p?.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0),id:p?.id||"",title:(h?.textContent||"").replace(/\s+/g," ").trim(),top:p?.getBoundingClientRect().top??null,hidden:!!p?.hidden,shortRoute:p?.dataset.shortRoute||""};
  },n);
  assert.equal(actual.footer,n,"printed footer number "+order+"/"+n);
  assert.equal(actual.title,expected.title,"page title "+order+"/"+n);
  assert.equal(actual.id,expected.id,"page wrapper id "+order+"/"+n);
  assert.equal(actual.hidden,false,"target page visible "+order+"/"+n);
  assert.ok(actual.top<190&&actual.top>-100,"reader scroll lands on correct page "+order+"/"+n+"; observed "+JSON.stringify(actual));
  report.pageRouting.push({order,page:n,title:actual.title,id:actual.id,top:actual.top});
 }
 // The old route from the short reading path must resolve to the full-document page.
 await page.evaluate(()=>{location.hash="sec-sp";});
 await page.waitForFunction(()=>[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&p.dataset.shortRoute==="expanded"),null,{timeout:5000});
 await page.evaluate(()=>{location.hash="page=84";});
 await page.waitForFunction(()=>[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===84&&p.getBoundingClientRect().top<190),null,{timeout:6000});
 const shortToFull=await page.evaluate(()=>({shortVisible:[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&p.dataset.shortRoute==="expanded"),id:[...document.querySelectorAll("#pages > .page")].find(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===84)?.id||""}));
 assert.equal(shortToFull.shortVisible,false,"full page reference exits short route");
 report.shortToFull=shortToFull;

 // Decision page 65 is independent of the 84–118 PDF conversion.
 await page.evaluate(()=>{location.hash="page=65";});
 await page.waitForFunction(()=>{const p=document.querySelector("#p-dec");return !!p&&!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===65;},null,{timeout:5000});
 report.decision65=await page.evaluate(()=>({id:document.querySelector("#p-dec")?.id||"",page:Number(document.querySelector("#p-dec footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)}));
 assert.equal(report.decision65.page,65,"decision destination is p-dec page 65");
 await page.evaluate(()=>{location.hash="page=65&order=ip";});
 await page.waitForFunction(()=>[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===65&&p.id!=="p-dec"),null,{timeout:5000});
 const ip65=await page.evaluate(()=>{
  const page=[...document.querySelectorAll("#pages > .page")].find(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===65);
  const decision=document.querySelector("#p-dec");
  return {page:Number(page?.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0),id:page?.id||"",decisionPage:Number(decision?.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)};
 });
 assert.equal(ip65.page,65,"in-place page 65 remains a separate page");
 assert.notEqual(ip65.id,"p-dec","in-place page 65 is not the decision destination");
 assert.equal(ip65.decisionPage,116,"the decision page moves to page 116 in in-place order");
 await page.evaluate(()=>{location.hash="page=116&order=ip";});
 await page.waitForFunction(()=>{const p=document.querySelector("#p-dec");return !!p&&!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===116;},null,{timeout:5000});
 report.decision65.inPlacePage65=ip65;

 // Semantic citations resolve to the right original locations in both appendix orders.
 for(const item of [
  {hash:"h2-381",order:"end",page:84},
  {hash:"h2-381",order:"ip",page:51},
  {hash:"page=84&order=end",order:"end",page:84},
  {hash:"page=51&order=ip",order:"ip",page:51},
  {hash:"wq-reader-end-decision",order:"end",page:65},
  {hash:"wq-reader-ip-decision",order:"ip",page:116}
 ]){
  if(item.hash==="h2-381"){
   await page.evaluate(({order,page})=>{location.hash="page="+page+"&order="+order;},item);
   await page.waitForFunction(n=>[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===n&&p.getBoundingClientRect().top<190),item.page,{timeout:5000});
  }
  await page.evaluate(h=>{location.hash=h;},item.hash);
  await page.waitForFunction(n=>[...document.querySelectorAll("#pages > .page")].some(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===n&&p.getBoundingClientRect().top<190),item.page,{timeout:6000});
  report.semanticTargets=report.semanticTargets||[];
  report.semanticTargets.push(item);
 }

 // Verify the 35 converted explorer routes, pages 84–118. Page 83 is outside this conversion set.
 const explorer=await browser.newPage({viewport:{width:1366,height:900}});
 await explorer.goto(BASE+"/references/#v=print&bk=document&pg=84",{waitUntil:"domcontentloaded"});
 await explorer.waitForSelector("#gd-print-res .gd-ph a[data-pdf-book='document']",{timeout:12000});
 const pdfPageMismatches=[];
 for(let n=84;n<=118;n++){
  const rec=pageMap.find(x=>x.print?.book==="document"&&Number(x.code)===n);
  assert.ok(rec,"page map record "+n);
  const physical=Number(String(rec.print.route).match(/#page=(\d+)/)?.[1]||0);
  await explorer.evaluate(n=>{location.hash="#v=print&bk=document&pg="+n;},n);
  await explorer.waitForFunction(n=>{const a=document.querySelector("#gd-print-res .gd-ph a[data-pdf-book='document']");return a&&a.dataset.pdfLogicalPage===String(n);},n,{timeout:6000});
  const actual=await explorer.locator("#gd-print-res .gd-ph a[data-pdf-book='document']").evaluate(a=>({href:a.href,logical:Number(a.dataset.pdfLogicalPage),physical:Number(a.dataset.pdfPage),title:a.dataset.pdfTitle,edition:a.dataset.pdfEdition,linkTitle:a.title}));
  assert.equal(actual.logical,n,"generated explorer logical page "+n);
  assert.equal(actual.physical,physical,"generated explorer physical PDF page "+n);
  assert.equal(actual.title,rec.title,"generated explorer title "+n);
  assert.equal(actual.edition,docEdition.sha256,"generated explorer edition "+n);
  assert.equal(new URL(actual.href).hash,"#page="+physical,"actual href "+n);
  report.pdfLinks.push({logical:n,physical,title:actual.title,href:actual.href});
 }
 await explorer.evaluate(()=>{location.hash="#v=print&bk=document&pg=65";});
 await explorer.waitForFunction(()=>{const a=document.querySelector("#gd-print-res .gd-ph a[data-pdf-book='document']");return a&&a.dataset.pdfLogicalPage==="65";},null,{timeout:6000});
 const pdf65=await explorer.locator("#gd-print-res .gd-ph a[data-pdf-book='document']").evaluate(a=>({physical:Number(a.dataset.pdfPage),title:a.dataset.pdfTitle,href:a.href}));
 assert.equal(pdf65.physical,65,"decision page 65 remains a raw PDF destination");
 assert.equal(pdf65.title,"","decision page 65 is not included in the 35 converted explorer routes");
 report.pdf65=pdf65;
 await explorer.close();

 // Verify the actual PDF page text, not only page-map JSON or generated hrefs.
 pdf=await getDocument({data:new Uint8Array(pdfBytes),useSystemFonts:true,disableFontFace:true,isEvalSupported:false,verbosity:0}).promise;
 assert.ok(pdf.numPages>=132,"selected PDF contains all mapped physical pages");
 for(let n=84;n<=118;n++){
  const rec=pageMap.find(x=>x.print?.book==="document"&&Number(x.code)===n);
  const physical=Number(String(rec.print.route).match(/#page=(\d+)/)?.[1]||0);
  const p=await pdf.getPage(physical);
  const content=await p.getTextContent();
  const actualText=content.items.map(x=>x.str||"").join(" ");
  const matches=pdfContainsTitle(actualText,rec.title);
  const neighbors=[];
  if(!matches){
   for(let candidate=Math.max(1,physical-2);candidate<=Math.min(pdf.numPages,physical+2);candidate++){
    const cp=await pdf.getPage(candidate);
    const cc=await cp.getTextContent();
    if(pdfContainsTitle(cc.items.map(x=>x.str||"").join(" "),rec.title))neighbors.push(candidate);
   }
  }
  if(!matches)pdfPageMismatches.push({logical:n,expectedPhysical:physical,title:rec.title,nearbyTitlePages:neighbors,firstText:actualText.slice(0,160)});
  report.pdfPages.push({logical:n,physical,title:rec.title,firstText:actualText.slice(0,240),titleMatch:matches});
 }
 assert.equal(pdfPageMismatches.length,0,"PDF page-title route mismatches: "+JSON.stringify(pdfPageMismatches));
 await pdf.destroy();pdf=null;

 // Focus-only return tests. No highlight/color assertions are performed.
 async function focusCase(viewport,sections){
  const context=await browser.newContext({viewport,isMobile:viewport.width<=430,hasTouch:viewport.width<=430});
  const p=await context.newPage();
  await p.goto(BASE+"/index.html#full",{waitUntil:"domcontentloaded"});
  await p.waitForSelector(".wq-link-mark[data-wq-link-section]",{timeout:12000});
  for(const section of sections){
   const marker=p.locator('.wq-link-mark[data-wq-link-section="'+section+'"]').first();
   await marker.waitFor({state:"visible",timeout:6000});
   await marker.focus();
   await p.keyboard.press("Enter");
   const card=p.locator("#wq-kb-results .wq-kb-card[aria-current='true']").first();
   await card.waitFor({state:"visible",timeout:6000});
   const location=card.locator(".wq-link-location").first();
   const expectedKey=await location.getAttribute("data-wq-link-key");
   assert.ok(expectedKey,"selected source card exposes its return key");
   await location.focus();
   await p.keyboard.press("Enter");
   await p.waitForFunction(key=>document.activeElement?.classList?.contains("wq-link-mark")&&document.activeElement.dataset.wqPreferredKey===key,expectedKey,{timeout:6000});
   const info=await p.evaluate(()=>{const a=document.activeElement;const target=a?.closest("p,li,td,blockquote")||a?.parentElement;return {tag:a?.tagName||"",className:a?.className||"",key:a?.dataset?.wqPreferredKey||"",scrollY:window.scrollY,targetTop:target?.getBoundingClientRect().top??null,panelHidden:document.querySelector("#wq-kb-panel")?.hidden!==false};});
   assert.equal(info.tag,"BUTTON","focus is restored to a button in section "+section);
   assert.ok(String(info.className).includes("wq-link-mark"),"focus is restored to the citation marker in section "+section);
   assert.equal(info.key,expectedKey,"focus is restored to the selected citation in section "+section);
   assert.equal(info.panelHidden,true,"library panel is closed in section "+section);
   assert.ok(info.targetTop!==null&&info.targetTop<viewport.height&&info.targetTop> -viewport.height,"reader target remains in viewport in section "+section);
   await p.waitForTimeout(120);
   const afterScroll=await p.evaluate(()=>window.scrollY);
   assert.ok(Math.abs(afterScroll-info.scrollY)<=2,"focus does not disturb reader scroll in section "+section);
   await p.keyboard.press("Tab");
   const next=await p.evaluate(()=>({body:document.activeElement===document.body,hiddenPanel:!!document.activeElement?.closest("#wq-kb-panel[hidden]")}));
   assert.equal(next.body,false,"keyboard tab continues from restored focus in section "+section);
   assert.equal(next.hiddenPanel,false,"keyboard tab does not enter closed panel in section "+section);
   report.focus.push({width:viewport.width,section,key:info.key,scrollY:info.scrollY,next});
  }
  await context.close();
 }
 await focusCase({width:1366,height:900},[1,2,5,11,12,16,18]);
 await focusCase({width:390,height:844},[1,12,18]);

 // Privacy link and disclosure must match the live UI and active Worker configuration.
 const endpoint="https://wathiqa-assistant-public-test.dbyan5919.workers.dev/chat";
 assert.equal(config.live,true,"assistant live flag");
 assert.equal(config.publicRelease,true,"assistant public release flag");
 assert.ok(unified.includes("const publicEndpoint='"+endpoint+"'"),"UI endpoint points to the active public Worker");
 assert.ok(unified.includes("const privacyURL=new URL('../privacy/',base).href"),"UI privacy link resolves to /privacy/");
 assert.ok(unified.includes("const chatPrivacy="),"UI discloses request processing beside chat");
 assert.ok(unified.includes("425 بطاقة"),"UI local search count is 425");
 assert.ok(store.includes("localStorage"),"saved conversations use browser-local storage");
 assert.ok(privacy.includes("425 سجلًا")&&!privacy.includes("449 سجلًا"),"privacy count matches UI");
 assert.ok(privacy.includes("Cloudflare Workers AI"),"privacy names the active AI processor");
 assert.ok(privacy.includes("لا يوجد في الإصدار الحالي مخزن خادمي لسجل المحادثة"),"privacy matches no server-side conversation-history binding");
 assert.ok(privacy.includes("لا يُرسل نص البحث المحلي"),"privacy distinguishes local search from assistant requests");
 report.privacy={endpoint,live:config.live,publicRelease:config.publicRelease,searchCount:425,privacyPath:"../privacy/",browserLocalStorage:true};

 report.outcome="PASS";
 await mkdir(path.join(ROOT,"artifacts"),{recursive:true});
 await writeFile(path.join(ROOT,"artifacts/planning-targeted-regressions.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify({outcome:report.outcome,routes:report.pageRouting.length,pdfLinks:report.pdfLinks.length,pdfPages:report.pdfPages.length,focus:report.focus.length,privacy:report.privacy},null,2));
 await page.close();
} catch(error){
 await mkdir(path.join(ROOT,"artifacts"),{recursive:true});
 await writeFile(path.join(ROOT,"artifacts/planning-targeted-regressions-failure.json"),JSON.stringify({error:String(error),stack:error?.stack||"",partial:report},null,2));
 throw error;
} finally {
 if(pdf)await pdf.destroy().catch(()=>{});
 await browser.close();
}
