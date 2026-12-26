import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile, appendFile } from 'node:fs/promises';
import { join } from 'node:path';

const out=process.argv[2]||'media-audit/live';
await mkdir(out,{recursive:true});
const pages=[
  {name:'annex',url:'https://ldsh-dksdl.github.io/wathiqa/annex/',media:'annex-narrated-preview.mp4'},
  {name:'development',url:'https://ldsh-dksdl.github.io/wathiqa/development/build-record.html',media:'development-narrated-preview.mp4'}
];
const viewports=[
  {name:'desktop',width:1440,height:900,isMobile:false},
  {name:'phone',width:390,height:844,isMobile:true}
];
const browser=await chromium.launch({headless:true});
const results=[];
for(const item of pages)for(const vp of viewports){
  const result={page:item.name,viewport:vp.name,url:item.url,checks:{},status:'pending'};
  const context=await browser.newContext({viewport:{width:vp.width,height:vp.height},isMobile:vp.isMobile,hasTouch:vp.isMobile});
  try{
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const response=await page.goto(item.url,{waitUntil:'domcontentloaded',timeout:45000});
    result.http_status=response?.status()??null;
    assert.ok(response&&response.ok(),'HTTP response not OK: '+result.http_status);
    const dialog=page.locator('dialog.wq-tour-open');
    await dialog.waitFor({state:'visible',timeout:30000});
    const video=dialog.locator('video');
    assert.equal(await dialog.count(),1);
    assert.equal(await video.count(),1);
    assert.equal(await page.locator('video').count(),1);
    assert.equal(await page.locator('video:visible').count(),1);
    assert.equal(await dialog.locator('.screen').count(),1);
    assert.equal(await page.locator('.original-tour,.original-video,[data-chapters]').count(),0);
    const source=await video.locator('source').getAttribute('src');
    assert.ok(source?.endsWith('/'+item.media),'Unexpected source: '+source);
    const mediaUrl=new URL(source,page.url()).toString();
    const mediaResponse=await page.request.get(mediaUrl,{headers:{Range:'bytes=0-1023'},timeout:30000});
    result.media_http_status=mediaResponse.status();
    result.media_content_type=mediaResponse.headers()['content-type']||null;
    assert.ok(mediaResponse.ok(),'Narrated media URL failed: '+result.media_http_status);
    await video.evaluate(v=>{v.preload='metadata';v.load();});
    await page.waitForFunction(()=>{const v=document.querySelector('dialog.wq-tour-open video');return v&&v.readyState>=1&&Number.isFinite(v.duration)&&v.videoWidth>0},{},{timeout:30000});
    const mediaState=await video.evaluate(v=>({currentSrc:v.currentSrc,readyState:v.readyState,duration:v.duration,width:v.videoWidth,height:v.videoHeight,paused:v.paused,muted:v.muted,controls:v.controls,playsInline:v.playsInline}));
    assert.ok(mediaState.duration>30);
    assert.equal(mediaState.muted,false);
    assert.equal(mediaState.controls,true);
    const caption=dialog.locator('.caption');
    const palette=await caption.evaluate(el=>{
      const fg=[...el.querySelectorAll('h2,p:not([hidden]),a')].map(e=>({color:getComputedStyle(e).color,size:parseFloat(getComputedStyle(e).fontSize)}));
      return {foreground:fg,background:getComputedStyle(el).backgroundColor};
    });
    assert.equal(palette.background,'rgb(24, 44, 53)');
    assert.ok(palette.foreground.length>=3&&palette.foreground.every(v=>v.color==='rgb(255, 241, 210)'&&v.size>=16),JSON.stringify(palette));
    const layout=await video.evaluate(v=>{const r=v.getBoundingClientRect(),d=v.closest('dialog');return{x:r.x,right:r.right,width:r.width,height:r.height,ratio:r.width/r.height,videoRatio:v.videoWidth/v.videoHeight,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth}});
    assert.ok(layout.x>=-1&&layout.right<=vp.width+1&&layout.scrollWidth<=layout.clientWidth+1,JSON.stringify(layout));
    await video.evaluate(v=>v.play());
    await page.waitForFunction(()=>{const v=document.querySelector('dialog.wq-tour-open video');return v&&v.currentTime>0.25&&!v.paused},{},{timeout:15000});
    await video.evaluate(v=>v.pause());
    assert.deepEqual(errors,[]);
    const screenshot=join(out,item.name+'-'+vp.name+'.png');
    await page.screenshot({path:screenshot,fullPage:false});
    result.checks={singlePlayer:true,expectedSource:true,loadedMetadata:true,playback:true,captionPalette:true,captionFont:true,layout:true,noPageErrors:true};
    result.media=mediaState;
    result.caption=palette;
    result.layout=layout;
    result.screenshot=screenshot;
    result.status='PASS';
  }catch(e){
    result.status='FAIL';
    result.error=String(e?.stack||e);
  }finally{
    await context.close();
    results.push(result);
  }
}
await browser.close();
await writeFile(join(out,'live-a11.json'),JSON.stringify(results,null,2));
const passed=results.filter(x=>x.status==='PASS').length;
const failed=results.length-passed;
await appendFile('media-audit/REPORT.md','\n\n## A11 live production check\n- Live page/viewports: '+results.length+'; passed '+passed+'; failed '+failed+'.\n- The check opens the deployed Annex and Development tour dialogs, confirms one video node/source, metadata, short playback, cream caption styling and no horizontal overflow.\n- This is a deployment smoke check, not a human listening assessment.\n');
console.log(JSON.stringify({passed,failed,results},null,2));
if(failed)process.exitCode=1;
