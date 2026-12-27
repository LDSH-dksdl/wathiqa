import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const BASE=process.env.BASE_URL||"http://127.0.0.1:8765";
const report={assistant:[],readerRoutes:{full:[],section:[],missingSection:[]},library:[],explorer:[],privacy:{},manualReview:[]};
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1366,height:900}});
const page=await context.newPage();
const browserErrors=[];page.on("pageerror",e=>browserErrors.push(String(e)));page.on("console",m=>{if(m.type()==="error")browserErrors.push(m.text())});
function waitForPage(n,order){
 return page.waitForFunction(({n,order})=>[...document.querySelectorAll("#pages > .page")].some(p=>{
  const f=p.querySelector("footer .pg")?.textContent||"";
  return !p.hidden&&Number(f.match(/ص\s*(\d+)\s*·/)?.[1]||0)===n&&location.hash.includes("page="+n)&&(!order||(order==="end"?!location.hash.includes("order=ip"):location.hash.includes("order=ip")));
 }),{n,order},{timeout:9000});
}
async function route(n,order="end"){
 await page.evaluate(({n,order})=>{location.hash=order==="end"?"page="+n:"page="+n+"&order="+order},{n,order});
 await waitForPage(n,order);
 return page.evaluate(n=>{const p=[...document.querySelectorAll("#pages > .page")].find(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===n);return {title:(p?.querySelector("h1,h2,h3,h4")?.textContent||"").replace(/\s+/g," ").trim(),id:p?.id||"",footer:p?.querySelector("footer")?.textContent.trim()||"",scrollY:scrollY}},n);
}
async function openLocalSearch(query,title,pageNo){
 await page.waitForFunction(()=>!!window.WQ?.toolScope&&!document.querySelector("#ai-fab")?.hidden,{timeout:20000});
 await page.locator("#ai-tbtn").click();
 await page.locator("#wq-source-tool").waitFor({state:"visible",timeout:10000});
 await page.locator("#wq-source-tool").click();
 const field=page.locator("#wq-q");
 await field.waitFor({state:"visible",timeout:5000});
 await field.fill(query);
 await page.locator("#wq-form").evaluate(f=>f.requestSubmit());
 const result=page.locator("#wq-results article").filter({hasText:title}).first();
 await result.waitFor({state:"visible",timeout:8000});
 const link=result.locator("a[href*='#page=']");
 const href=await link.getAttribute("href");
 assert.ok(href,"assistant search result has a reader destination for "+title);
 assert.ok(new URL(href,BASE).hash.includes("page="+pageNo),"assistant result exact page for "+title+" "+href);
 const target=await link.getAttribute("target");
 await link.click();
 await page.waitForTimeout(100);
 const observed=await page.evaluate(()=>({url:location.href,hash:location.hash,scope:window.WQ?.toolScope}));
 if(!observed.hash.includes("page="+pageNo))throw new Error("assistant click did not route to requested page "+JSON.stringify({query,title,pageNo,href,target,observed,browserErrors}));
 await waitForPage(pageNo,"end");
 return {query,title,page:pageNo,href,target,observed};
}
try{
 await page.goto(BASE+"/#page=87",{waitUntil:"domcontentloaded"});
 await waitForPage(87,"end");
 await page.evaluate(()=>{const p=[...document.querySelectorAll("#pages > .page")].find(x=>!x.hidden&&Number(x.querySelector("footer .pg")?.textContent.match(/ص\\s*(\\d+)\\s*·/)?.[1]||0)===87);p?.scrollIntoView({block:"start",behavior:"instant"})});
 const initial=await page.evaluate(()=>{
  const p=[...document.querySelectorAll("#pages > .page")].find(x=>!x.hidden&&Number(x.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===87);
  const c=p;if(!c.hasAttribute("tabindex"))c.setAttribute("tabindex","-1");
  c.focus({preventScroll:true});return {scrollY,marker:c,id:c.id||"",pageTitle:p.querySelector("h1,h2,h3")?.textContent||""};
 });
 const originMarker=await page.evaluate(()=>document.activeElement);
 const originMarkerId=initial.id;
 const originScroll=initial.scrollY;
 const link84=await openLocalSearch("ترتيب الحزم","ترتيب الحزم",84);
 const savedOrigin=await page.evaluate(()=>sessionStorage.getItem("wq-reader-return"));
 await page.goBack({waitUntil:"domcontentloaded"});
 try{await waitForPage(87,"end")}catch(e){const state=await page.evaluate(()=>({hash:location.hash,visible:[...document.querySelectorAll("#pages > .page")].filter(p=>!p.hidden).map(p=>p.querySelector("footer .pg")?.textContent.trim()).slice(0,8)}));throw new Error("reader return route failed "+JSON.stringify({state,link84,savedOrigin})+" "+e.message)}
 try{await page.waitForFunction(()=>document.activeElement?.classList?.contains("page"),null,{timeout:8000})}catch(e){const focus=await page.evaluate(()=>({id:document.activeElement?.id||"",tag:document.activeElement?.tagName||"",className:document.activeElement?.className||"",hash:location.hash,scrollY,storage:sessionStorage.getItem("wq-reader-return")}));throw new Error("reader focus not restored "+JSON.stringify({originMarkerId,focus,browserErrors})+" "+e.message)}
 const restored=await page.evaluate(()=>({focusClass:document.activeElement.className,page:location.hash,focusedPage:Number(document.activeElement.querySelector("footer .pg")?.textContent.match(/ص\\s*(\\d+)\\s*·/)?.[1]||0),scrollY,marker:document.activeElement.dataset.wqLinkKinds||""}));
 assert.notEqual(await page.evaluate(()=>document.activeElement),await page.evaluate(()=>document.body),"assistant return does not focus BODY");
 assert.equal(restored.focusedPage,87,"assistant return focuses the original reader page");
 assert.ok(Math.abs(restored.scrollY-originScroll)<=2,"assistant return restores original scroll position");
 assert.equal(restored.focusClass,await page.evaluate(id=>document.getElementById(id)?.className,originMarkerId),"assistant return focuses the matching reader element");
 report.assistant.push({reference:84,...link84,return:restored,exactElement:true});

 for(const item of [{query:"الحزم السبع",title:"الحزم السبع",page:83},{query:"ثلاثة ثوابت",title:"ثلاثة ثوابت",page:68}]){
  await page.goto(BASE+"/#page=87",{waitUntil:"domcontentloaded"});await waitForPage(87,"end");
  const found=await openLocalSearch(item.query,item.title,item.page);
  const observed=await page.evaluate(n=>{const p=[...document.querySelectorAll("#pages > .page")].find(p=>!p.hidden&&Number(p.querySelector("footer .pg")?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0)===n);return {title:(p?.querySelector("h1,h2,h3,h4")?.textContent||"").replace(/\s+/g," ").trim(),footer:p?.querySelector("footer")?.textContent.trim()||""}},item.page);
  assert.match(observed.title,new RegExp(item.title),"assistant reference title");
  report.assistant.push({...item,...found,observed});
  await page.goBack({waitUntil:"domcontentloaded"});await waitForPage(87,"end");
 }

 // Exercise full-document and section-mode destinations for all 55 end pages.
 for(let n=64;n<=118;n++){
  const full=await route(n,"end");
  await page.evaluate(n=>{const p=[...document.querySelectorAll("#pages > .page")].find(x=>!x.hidden&&Number(x.querySelector("footer .pg")?.textContent.match(/ص\\s*(\\d+)\\s*·/)?.[1]||0)===n);p?.scrollIntoView({block:"start",behavior:"instant"})},n);
  assert.match(full.footer,new RegExp("ص\s*"+n+"\s*·"),"full document footer "+n);
  report.readerRoutes.full.push({page:n,...full});
  const marker=page.locator("#pages > .page:not([hidden]) .wq-link-mark:visible").first();
  if(await marker.count()){
   const beforeLibrary=await page.evaluate(()=>scrollY);
   await marker.click();
   await page.locator("#wq-kb-panel:not([hidden])").waitFor({state:"visible",timeout:5000});
   await page.waitForFunction(()=>document.querySelector("#wq-kb-results .wq-link-card-selected[aria-current='true']"),null,{timeout:5000});
   const card=await page.locator("#wq-kb-results .wq-link-card-selected").first().evaluate(c=>({title:c.querySelector("h3,h4,b")?.textContent?.trim()||"",kind:c.dataset.kind||"",section:c.dataset.section||""}));
   await page.locator("#wq-kb-close").click();
   await page.waitForFunction(()=>document.activeElement?.classList?.contains("wq-link-mark"),null,{timeout:4000});
   const afterLibrary=await page.evaluate(()=>({focused:document.activeElement.classList.contains("wq-link-mark"),scrollY}));
   assert.equal(afterLibrary.focused,true,"library close restores real marker focus "+n);
   assert.ok(Math.abs(afterLibrary.scrollY-beforeLibrary)<=2,"library close restores scroll "+n);
   report.library.push({page:n,card,beforeScrollY:beforeLibrary,...afterLibrary});
  }else report.manualReview.push({item:"library card interaction",page:n,reason:"No source marker is rendered in the visible page"});
  try{
   const section=await route(n,"ip");
   await page.evaluate(n=>{const p=[...document.querySelectorAll("#pages > .page")].find(x=>!x.hidden&&Number(x.querySelector("footer .pg")?.textContent.match(/ص\\s*(\\d+)\\s*·/)?.[1]||0)===n);p?.scrollIntoView({block:"start",behavior:"instant"})},n);
   assert.match(section.footer,new RegExp("ص\s*"+n+"\s*·"),"section reader footer "+n);
   report.readerRoutes.section.push({page:n,...section});
  }catch(error){
   if(n!==66)throw error;
   report.readerRoutes.missingSection.push({page:n,reason:"No matching in-place template exists on this branch"});
   report.manualReview.push({item:"section-mode counterpart",page:66,reason:"Missing counterpart requires an editorial decision"});
   await route(n,"end");
  }
 }
 assert.equal(report.readerRoutes.full.length,55,"all 55 full-document targets");
 assert.equal(report.readerRoutes.section.length,54,"54 available section-mode targets");
 assert.equal(report.readerRoutes.missingSection.length,1,"only the known page 66 section counterpart is absent");

 // Click every generated Explorer conversion link and observe the actual PDF destination.
 const explorer=await context.newPage();
 await explorer.goto(BASE+"/references/#v=print&bk=document&pg=84",{waitUntil:"domcontentloaded"});
 for(let n=84;n<=118;n++){
  await explorer.evaluate(n=>{location.hash="#v=print&bk=document&pg="+n},n);
  const a=explorer.locator("#gd-print-res .gd-ph a[data-pdf-book='document']");
  await a.waitFor({state:"visible",timeout:8000});
  await explorer.waitForFunction(n=>document.querySelector("#gd-print-res .gd-ph a[data-pdf-book='document']")?.dataset.pdfLogicalPage===String(n),n,{timeout:8000});
  const meta=await a.evaluate(a=>({href:a.href,logical:Number(a.dataset.pdfLogicalPage),physical:Number(a.dataset.pdfPage),title:a.dataset.pdfTitle,edition:a.dataset.pdfEdition,text:a.textContent.trim()}));
  assert.equal(meta.logical,n,"Explorer generated logical route "+n);
  assert.ok(meta.physical>0,"Explorer physical PDF page "+n);
  assert.ok(meta.title,"Explorer title "+n);
  const popupPromise=explorer.waitForEvent("popup",{timeout:8000});
  await a.click();
  const pdfTab=await popupPromise;
  await pdfTab.waitForLoadState("domcontentloaded",{timeout:15000}).catch(()=>{});
  assert.equal(new URL(pdfTab.url()).hash,"#page="+meta.physical,"clicked PDF opens mapped page "+n);
  await pdfTab.close();
  report.explorer.push(meta);
 }
 assert.equal(report.explorer.length,35,"35 actual Explorer conversions opened");
 report.manualReview.push({item:"PDF visual matching",reason:"Chromium PDF viewer page rendering requires author-side visual review of the pinned PDF"});
 await explorer.close();

 // Match the reader disclosure and privacy page against current source and behavior.
 await page.goto(BASE+"/#page=87",{waitUntil:"domcontentloaded"});
 await page.locator("#ai-fab").click();
 const disclosure=await page.locator("#ai-chat .wq-chat-privacy").textContent();
 assert.match(disclosure,/يُرسل السؤال وبعض الرسائل الأخيرة/,"reader disclosure states actual assistant request behavior");
 const privacyTabPromise=page.waitForEvent("popup",{timeout:5000});
 await page.locator("#ai-gate .wq-privacy-link").click();
 const privacyTab=await privacyTabPromise;await privacyTab.waitForLoadState("domcontentloaded");
 const privacyText=await privacyTab.locator("body").innerText();
 assert.match(privacyText,/425 سجلًا/,"privacy active index count");
 assert.match(privacyText,/319 بطاقة من الملحق و106 صفحات مختارة/,"privacy count composition");
 assert.match(privacyText,/Cloudflare Workers AI/,"privacy names actual processor");
 assert.match(privacyText,/لا يوجد في الإصدار الحالي مخزن خادمي لسجل المحادثة/,"privacy server history statement");
 assert.match(privacyText,/لا يُرسل نص البحث المحلي/,"local search behavior disclosure");
 report.privacy={readerDisclosure:disclosure.trim(),pageCount:425,composition:"319 + 106",privacyLink:privacyTab.url(),storage:"browser local storage disclosed",workerRetention:"not independently observable from the repository"};
 await privacyTab.close();

 report.outcome="PASS_WITH_REVIEW_ITEMS";
 await mkdir(path.join(ROOT,"artifacts"),{recursive:true});
 await writeFile(path.join(ROOT,"artifacts/planning-closeout-regressions.json"),JSON.stringify(report,null,2));
 console.log(JSON.stringify({outcome:report.outcome,assistant:report.assistant.length,full:report.readerRoutes.full.length,section:report.readerRoutes.section.length,missingSection:report.readerRoutes.missingSection.length,library:report.library.length,explorer:report.explorer.length,privacy:report.privacy,manualReview:report.manualReview},null,2));
}catch(error){
 await mkdir(path.join(ROOT,"artifacts"),{recursive:true});
 await writeFile(path.join(ROOT,"artifacts/planning-closeout-regressions-failure.json"),JSON.stringify({error:String(error),stack:error?.stack||"",partial:report},null,2));
 throw error;
}finally{await browser.close()}
