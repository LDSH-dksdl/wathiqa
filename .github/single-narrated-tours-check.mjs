import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const cases=[
  {name:'annex',path:'/annex/',media:'annex-narrated-preview.mp4',entry:true},
  {name:'development',path:'/development/build-record.html',media:'development-narrated-preview.mp4',entry:false}
];
const sizes=[{name:'desktop',width:1440,height:900},{name:'phone',width:390,height:844},{name:'phone-landscape',width:844,height:390}];
await mkdir('tour-check-evidence',{recursive:true});
const browser=await chromium.launch({headless:true});
try{
 for(const c of cases)for(const size of sizes){
  const context=await browser.newContext({viewport:{width:size.width,height:size.height},isMobile:size.name.startsWith('phone'),hasTouch:size.name.startsWith('phone')});
  try{
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',e=>{if(/tour\.js/.test(e.stack||''))errors.push(String(e))});
   await page.goto('http://127.0.0.1:8765'+c.path,{waitUntil:'domcontentloaded'});
   const dialog=page.locator('dialog.wq-tour-open'),video=dialog.locator('video'),reopen=page.locator('.wq-tour-reopen');
   await dialog.waitFor({state:'visible'});
   assert.equal(await dialog.count(),1);
   assert.equal(await video.count(),1);
   assert.equal(await page.locator('video').count(),1,'one player in the entire page DOM');
   assert.equal(await page.locator('video:visible').count(),1,'one visible player');
   assert.equal(await dialog.locator('.screen').count(),1,'one video stage');
   assert.equal(await page.locator('video:has(source[src$="'+c.media+'"])').count(),1);
   assert.equal(await page.locator('.original-tour,.original-video,[data-chapters]').count(),0);
   assert.equal(await video.evaluate(v=>v.paused&&!v.muted&&v.controls&&v.playsInline&&!v.autoplay),true);
   assert.ok((await video.locator('source').getAttribute('src')).endsWith('/'+c.media));
   await video.evaluate(v=>v.play());
   await page.waitForFunction(()=>{const v=document.querySelector('dialog.wq-tour-open video');return v.currentTime>0.3&&v.videoWidth>0&&!v.paused},{},{timeout:20000});
   const layout=await video.evaluate(v=>{const r=v.getBoundingClientRect(),s=v.parentElement.getBoundingClientRect(),d=v.closest('dialog');return{width:r.width,height:r.height,ratio:v.videoWidth/v.videoHeight,x:r.x,right:r.right,screenWidth:s.width,viewport:d.clientWidth,scrollWidth:d.scrollWidth,muted:v.muted,volume:v.volume}});
   assert.ok(layout.width>=Math.min(280,size.width-30),JSON.stringify(layout));
   assert.ok(Math.abs(layout.width/layout.height-layout.ratio)<0.05,JSON.stringify(layout));
   assert.ok(layout.x>=-1&&layout.right<=layout.viewport+1&&layout.scrollWidth<=layout.viewport+1,JSON.stringify(layout));
   assert.ok(!layout.muted&&layout.volume>0);
   const caption=dialog.locator('.caption');
   const palette=await caption.evaluate(el=>{
    const fg=[...el.querySelectorAll('h2,p:not([hidden]),a')].map(e=>({color:getComputedStyle(e).color,size:parseFloat(getComputedStyle(e).fontSize)}));
    return {foreground:fg,background:getComputedStyle(el).backgroundColor};
   });
   assert.equal(palette.background,'rgb(24, 44, 53)');
   assert.ok(palette.foreground.length>=3&&palette.foreground.every(v=>v.color==='rgb(255, 241, 210)'&&v.size>=16),JSON.stringify(palette));
   function lum(rgb){return rgb.map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
   const contrast=(lum([255,241,210])+.05)/(lum([24,44,53])+.05);
   assert.ok(contrast>=7,contrast);
   await page.screenshot({path:'tour-check-evidence/'+c.name+'-'+size.name+'.png'});
   if(size.name==='phone-landscape'){
    await caption.scrollIntoViewIfNeeded();
    await page.screenshot({path:'tour-check-evidence/'+c.name+'-'+size.name+'-caption.png'});
   }
   console.log(c.name,size.name,'SINGLE_PLAYER_AND_CREAM_CAPTION',JSON.stringify({contrast,palette}));
   await dialog.locator('[data-close]').click();
   await dialog.waitFor({state:'hidden'});
   assert.equal(await video.evaluate(v=>v.paused),true);
   for(let i=0;i<2;i++){
    await reopen.click();await dialog.waitFor({state:'visible'});
    assert.equal(await dialog.locator('video').count(),1);
    assert.equal(await video.evaluate(v=>v.paused),true);
    if(i===0)await page.keyboard.press('Escape');else await dialog.locator('[data-close]').click();
    await dialog.waitFor({state:'hidden'});
    assert.equal(await reopen.evaluate(b=>document.activeElement===b),true);
   }
   if(c.entry){
    const entry=page.locator('details.wq-tour-entry').filter({has:page.locator('.wq-tour-entry-launch')});
    assert.equal(await entry.count(),1);
    assert.equal(await entry.locator('video').count(),0);
    if(!(await entry.evaluate(e=>e.open)))await entry.locator('summary').click();
    const launch=entry.locator('.wq-tour-entry-launch');
    await launch.click();await dialog.waitFor({state:'visible'});
    await dialog.locator('[data-close]').click();await dialog.waitFor({state:'hidden'});
    assert.equal(await launch.evaluate(b=>document.activeElement===b),true);
   }
   await page.goto('http://127.0.0.1:8765'+c.path+'?tour-check=1',{waitUntil:'domcontentloaded'});
   await reopen.waitFor({state:'visible'});
   assert.equal(await dialog.evaluate(d=>d.open),false);
   await reopen.click();await dialog.waitFor({state:'visible'});
   assert.equal(await video.count(),1);
   assert.equal(await page.locator('video').count(),1);
   assert.deepEqual(errors,[]);
   console.log(c.name,size.name,'PASS',JSON.stringify(layout));
  }finally{await context.close()}
 }
}finally{await browser.close()}
