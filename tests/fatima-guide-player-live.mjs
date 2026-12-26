import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const out=process.argv[2]||'guide-player-live';
await mkdir(out,{recursive:true});
const url='https://ldsh-dksdl.github.io/wathiqa/guide.html#1';
const chapters=Array.from({length:11},(_,i)=>'guide-'+String(i+1).padStart(2,'0')+'.mp4');
const results=[];
const browser=await chromium.launch({headless:true});

async function runDevice(viewport){
  const result={viewport:viewport.name,checks:{},chapters:[],status:'pending'};
  const context=await browser.newContext({viewport:{width:viewport.width,height:viewport.height},isMobile:viewport.isMobile,hasTouch:viewport.isMobile});
  try{
    const page=await context.newPage();
    const errors=[];
    const mediaResponses={};
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',resp=>{
      const match=resp.url().match(/audio-guide-media\/(guide-\d\d\.mp4)$/);
      if(match)mediaResponses[match[1]]={status:resp.status(),type:resp.headers()['content-type']||null};
    });
    const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
    result.http_status=response?.status()??null;
    assert.ok(response&&response.ok(),'guide.html HTTP response not OK');
    const video=page.locator('#v');
    assert.equal(await video.count(),1);
    assert.equal(await page.locator('video').count(),2);
    assert.equal(await page.locator('video:visible').count(),1);
    const experimentsDetails=page.locator('details.wq-tour-entry');
    assert.equal(await experimentsDetails.count(),1);
    assert.equal(await experimentsDetails.evaluate(el=>el.open),false);
    assert.ok((await experimentsDetails.locator('summary').innerText()).includes('التجارب العملية'));
    assert.ok((await experimentsDetails.locator('video source').getAttribute('src')).endsWith('experiments-guide-narrated-preview.mp4'));
    await experimentsDetails.locator('summary').click();
    assert.equal(await page.locator('video:visible').count(),2);
    await experimentsDetails.locator('summary').click();
    assert.equal(await page.locator('video:visible').count(),1);
    assert.equal(await page.locator('#list .ch').count(),11);
    assert.equal(await page.locator('#list .ch:visible').count(),11);
    assert.ok(await page.locator('#big').isVisible());
    assert.equal(await page.locator('#originalGuideLink').getAttribute('target'),'_blank');
    const allChapters=viewport.name==='desktop'?chapters:[chapters[0],chapters[3],chapters[7],chapters[10]];
    for(let i=0;i<allChapters.length;i++){
      const filename=allChapters[i];
      const chapterNumber=chapters.indexOf(filename)+1;
      await page.evaluate(n=>{location.hash='#'+n;},chapterNumber);
      await page.waitForFunction(n=>{
        const v=document.getElementById('v');
        return v&&v.readyState>=1&&Number.isFinite(v.duration)&&v.videoWidth>0&&v.currentSrc.endsWith('audio-guide-media/guide-'+String(n).padStart(2,'0')+'.mp4');
      },chapterNumber,{timeout:30000});
      const media=await video.evaluate(v=>({src:v.currentSrc,duration:v.duration,width:v.videoWidth,height:v.videoHeight,muted:v.muted,controls:v.controls,readyState:v.readyState,paused:v.paused}));
      assert.ok(media.duration>60);
      assert.equal(media.muted,false);
      assert.equal(media.controls,true);
      // The published chapter frame is 1366:960, not a 16:9 player.
      assert.ok(Math.abs(media.width/media.height-1366/960)<0.01, 'Unexpected native chapter aspect ratio: '+media.width+'x'+media.height);
      assert.ok(mediaResponses[filename]&&[200,206].includes(mediaResponses[filename].status),'No successful media response for '+filename);
      const original=await page.locator('#originalGuideLink').getAttribute('href');
      assert.equal(original,filename);
      const nowText=await page.locator('#now').innerText();
      assert.ok(nowText.trim().length>4);
      const layout=await video.evaluate(v=>{const r=v.getBoundingClientRect();return{x:r.x,right:r.right,width:r.width,height:r.height,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth}});
      assert.ok(layout.x>=-1&&layout.right<=viewport.width+1&&layout.scrollWidth<=layout.clientWidth+1,JSON.stringify(layout));
      const playbackExpected=(chapterNumber===1||chapterNumber===11||viewport.name==='phone'&&chapterNumber===4);
      if(playbackExpected){
        await video.evaluate(v=>v.play());
        await page.waitForFunction(()=>{const v=document.getElementById('v');return v&&v.currentTime>0.25&&!v.paused},{},{timeout:15000});
        await video.evaluate(v=>v.pause());
      }
      if(chapterNumber===1||chapterNumber===11){
        await page.screenshot({path:join(out,viewport.name+'-'+filename.replace('.mp4','.png')),fullPage:false});
      }
      result.chapters.push({chapter:chapterNumber,file:filename,media,mediaResponse:mediaResponses[filename],originalLink:original,layout,playbackChecked:playbackExpected});
    }
    const firstButton=page.locator('#list .ch').first();
    const lastButton=page.locator('#list .ch').last();
    await page.evaluate(()=>{location.hash='#1'});
    await page.waitForFunction(()=>document.getElementById('prevB').disabled);
    assert.equal(await page.locator('#prevB').isDisabled(),true);
    assert.equal(await page.locator('#nextB').isDisabled(),false);
    await page.evaluate(()=>{location.hash='#11'});
    await page.waitForFunction(()=>document.getElementById('nextB').disabled);
    assert.equal(await page.locator('#nextB').isDisabled(),true);
    assert.equal(await page.locator('#prevB').isDisabled(),false);
    const auto=page.locator('#autoB');
    const initial=await auto.getAttribute('aria-pressed');
    await auto.click();
    assert.notEqual(await auto.getAttribute('aria-pressed'),initial);
    assert.deepEqual(errors,[]);
    result.checks={oneVisibleChapterPlayer:true,separateExperimentsPlayerCollapsedByDefault:true,experimentsPlayerDisclosureWorks:true,elevenChapters:true,allDesktopChapterMediaLoaded:viewport.name==='desktop',representativePhoneChaptersLoaded:viewport.name==='phone',originalLinksMatch:true,boundaryNavigation:true,autoPlayToggle:true,responsiveLayout:true,noPageErrors:true};
    result.status='PASS';
  }catch(e){
    result.status='FAIL';
    result.error=String(e?.stack||e);
  }finally{
    await context.close();
    results.push(result);
  }
}
await runDevice({name:'desktop',width:1440,height:900,isMobile:false});
await runDevice({name:'phone',width:390,height:844,isMobile:true});
await browser.close();
const passed=results.filter(x=>x.status==='PASS').length;
const failed=results.length-passed;
await writeFile(join(out,'guide-player-live.json'),JSON.stringify(results,null,2));
await writeFile(join(out,'REPORT.md'),'# Live 11-chapter guide player check\n\n- Device cases: '+results.length+'; passed '+passed+'; failed '+failed+'.\n- The page has two distinct video elements: the active chapter player and a separate experiments-guide player inside a collapsed details section. Only the chapter player is visible by default; expanding the details reveals the second player, then collapsing it restores the single visible chapter player.\n- Desktop: all 11 chapter MP4s loaded metadata from the deployed site; phone: chapters 1, 4, 8 and 11 loaded.\n- Checked media responses, original-source links, native 1366:960 ratio, boundaries, continuous-play toggle, responsive layout and short playback for representative chapters.\n- This is a reader/player technical check, not human listening or pronunciation approval.\n');
console.log(JSON.stringify({passed,failed,results},null,2));
if(failed)process.exitCode=1;
