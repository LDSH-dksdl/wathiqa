// Capture the real document source library, preserving the input audio track.
// Requires Playwright Chromium and ffmpeg. Input and output must be distinct.
const {chromium}=require('playwright');
const fs=require('fs/promises');
const {performance}=require('perf_hooks');
const os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const [input,output]=process.argv.slice(2);
if(!input||!output||path.resolve(input)===path.resolve(output))throw Error('Usage: node record_sources_live.cjs input.mp4 output.mp4');
let out;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 out=await fs.mkdtemp(path.join(os.tmpdir(),'wathiqa-sources-'));
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1000,height:625},deviceScaleFactor:1});
 p.setDefaultTimeout(15000);
 await p.goto(process.env.WATHIQA_SITE || 'https://ldsh-dksdl.github.io/wathiqa/',{waitUntil:'domcontentloaded'});
 await p.locator('#wq-kb-fab').waitFor();
 const skip=p.locator('#document-tour-auto .document-tour-auto-skip').first();
 if(await skip.isVisible())await skip.click();
 await p.evaluate(async()=>{if(document.fonts)await document.fonts.ready});
 await p.evaluate(()=>{let el=document.createElement('div');el.id='record-pointer';el.style.cssText='position:fixed;z-index:2147483647;width:20px;height:20px;border:3px solid #d5a74a;border-radius:50%;background:#fff5;box-shadow:0 0 0 2px #fff9;pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px';document.body.append(el);document.addEventListener('mousemove',e=>{el.style.left=e.clientX+'px';el.style.top=e.clientY+'px'});document.addEventListener('mousedown',()=>el.style.background='#d5a74aaa');document.addEventListener('mouseup',()=>el.style.background='#fff5')});
 const move=async loc=>{let box=await loc.boundingBox();if(!box)throw Error('Missing target');await p.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:10})};
 const click=async loc=>{await move(loc);await loc.click()};
 await click(p.locator('#wq-kb-fab'));
 await p.locator('#wq-kb-panel').waitFor({state:'visible'});
 await p.locator('#wq-kb-section').selectOption('1');
 await click(p.locator('#wq-kb-close'));
 await move(p.locator('#wq-kb-fab'));
 const t0=performance.now(),events=[];
 const at=async (sec,fn)=>{await sleep(Math.max(0,t0+sec*1000-performance.now()));await fn();events.push({sec,actual:(performance.now()-t0)/1000})};
 const actions=(async()=>{
  await at(0.45,()=>click(p.locator('#wq-kb-fab')));
  await at(1.2,()=>move(p.locator('#wq-kb-section')));
  await at(2.2,async()=>{await p.locator('#wq-kb-section').evaluate(el=>{const r=el.getBoundingClientRect();el.size=9;Object.assign(el.style,{position:'fixed',left:r.left+'px',top:(r.bottom-2)+'px',width:r.width+'px',maxWidth:'none',height:'260px',padding:'4px',zIndex:'2147483000',borderRadius:'4px',boxShadow:'0 6px 16px #0004'});el.focus()});// The expanded native select shows the actual section options.
  });
  await at(5.6,()=>p.locator('#wq-kb-section').selectOption('7'));
  await at(6.7,()=>p.locator('#wq-kb-section').evaluate(el=>{el.size=1;el.removeAttribute('style');el.blur()}));
  await at(8.1,async()=>{await move(p.locator('#wq-kb-scope-select'));await p.locator('#wq-kb-scope-select').selectOption('all')});
  await at(9.8,async()=>{await click(p.locator('#wq-kb-search'));await p.locator('#wq-kb-search').fill('التربية')});
  await at(12.0,async()=>{await p.locator('#wq-kb-search').fill('');await p.locator('#wq-kb-scope-select').selectOption('current')});
  await at(12.5,()=>move(p.locator('#wq-kb-tabs button').first()));
  await at(14.2,()=>click(p.locator('#wq-kb-tabs button').filter({hasText:'مراجع وروابط'})));
  await at(16.0,()=>click(p.locator('#wq-kb-tabs button').filter({hasText:'أدلة داعمة'})));
  await at(19.2,()=>click(p.locator('#wq-kb-tabs button').filter({hasText:'شواهد مخالفة وحدود'})));
  await at(23.8,()=>move(p.locator('#wq-kb-guide-open')));
  await at(25.5,()=>click(p.locator('#wq-kb-guide-open')));
  await at(29.5,()=>click(p.locator('.wq-kb-guide-next')));
  await at(33.0,()=>click(p.locator('.wq-kb-guide-next')));
  await at(36.8,()=>click(p.locator('.wq-kb-guide-back')));
  await at(38.0,()=>click(p.locator('#wq-kb-close')));
  await at(39.2,()=>move(p.locator('#wq-kb-fab')));
 })();
 let frames=[];
 while(performance.now()-t0<47500){
   let t=(performance.now()-t0)/1000, name='frame-'+String(frames.length).padStart(5,'0')+'.jpg';
   await p.screenshot({path:out+'/'+name,type:'jpeg',quality:91,animations:'disabled'});
   frames.push({name,t});await sleep(110);
 }
 await actions;
 const duration=(performance.now()-t0)/1000;
 let lines=[];
 for(let i=0;i<frames.length;i++){let d=(i+1<frames.length?frames[i+1].t:duration)-frames[i].t;lines.push("file '"+out+'/'+frames[i].name+"'","duration "+Math.max(.04,d).toFixed(4))}
 lines.push("file '"+out+'/'+frames.at(-1).name+"'");
 await fs.writeFile(path.join(out,'frames.txt'),lines.join('\n')+'\n');
 await fs.writeFile(path.join(out,'events.json'),JSON.stringify({duration,frames:frames.length,events},null,2));
 await b.close();
 const filter='[0:v]trim=duration=64,setpts=PTS-STARTPTS,fps=25,setsar=1,format=yuv420p[a];[1:v]fps=25,scale=1440:900,setsar=1,format=yuv420p,trim=duration=47.18,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[v]';
 const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-f','concat','-safe','0','-i',path.join(out,'frames.txt'),'-filter_complex_threads','2','-filter_complex',filter,'-map','[v]','-map','0:a:0','-c:v','libx264','-threads','4','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-c:a','copy','-t','111.181333','-movflags','+faststart',output],{stdio:'inherit'});
 if(result.status!==0)throw Error('ffmpeg failed; capture retained at '+out);
 console.log({duration,frames:frames.length,output});
 await fs.rm(out,{recursive:true,force:true});
})().catch(e=>{console.error(e);process.exit(1)});
