(() => {
const video=document.getElementById('document-tour-video'), toggle=document.getElementById('sources-voice'), status=document.getElementById('sources-status'), caption=document.getElementById('sources-caption'), finish=document.getElementById('sources-finish');
if(!video) return;
const cues=[
[63.96,74.96,'وَلِمُرَاجَعَةِ مَصَادِرِ الْقِسْمِ، اضْغَطْ زِرَّ «الْمَصَادِرِ» أَسْفَلَ يَمِينِ الشَّاشَةِ. اِخْتَرْ هٰذَا الْقِسْمَ أَوِ الْوَثِيقَةَ كَامِلَةً، وَاسْتَخْدِمِ الْبَحْثَ لِلْوُصُولِ إِلَى الْمَادَّةِ الْمَطْلُوبَةِ.'],
[74.96,86.96,'تَجِدُ مَرَاجِعَ وَرَوَابِطَ، وَأَدِلَّةً دَاعِمَةً، وَشَوَاهِدَ مُخَالِفَةً وَحُدُودًا. اِفْتَحِ الْمَرْجِعَ وَاقْرَأْ سِيَاقَهُ، فَظُهُورُهُ وَحْدَهُ لَا يَحْسِمُ قُوَّةَ الدَّلِيلِ.'],
[86.96,99.96,'اضْغَطْ «دَلِيلَ الِاسْتِخْدَامِ» لِتَعْرِفَ وَظِيفَةَ كُلِّ تَصْنِيفٍ مَعَ نَمُوذَجٍ. تَنَقَّلْ بِزِرَّيْ «السَّابِقِ» وَ«التَّالِي»، ثُمَّ اخْتَرْ «الْعَوْدَةَ إِلَى الْمَكْتَبَةِ».'],
[99.96,106.8,'يُمْكِنُكَ الْعَوْدَةُ إِلَى الْوَثِيقَةِ مِنْ خِلَالِ الضَّغْطِ عَلَى الزِّرِّ أَدْنَاهُ.']];
let voice=null, enabled=false, seen=new Set(), speaking=false, token=0, resume=false;
const synth=window.speechSynthesis;
function cancel(){token++;speaking=false;resume=false;if(synth)synth.cancel();}
toggle.onclick=()=>{
 if(enabled){cancel();enabled=false;toggle.setAttribute('aria-pressed','false');toggle.textContent='تفعيل صوت الجهاز للإضافة';status.textContent='تم إيقاف صوت الجهاز.';return;}
 voice=synth && synth.getVoices().find(v=>v.localService && /^ar([-_]|$)/i.test(v.lang));
 if(!voice){status.textContent='لا يتوفر صوت عربي محلي الآن. يبقى النص ظاهرًا أثناء الإضافة.';return;}
 enabled=true;seen.clear();toggle.setAttribute('aria-pressed','true');toggle.textContent='إيقاف صوت الجهاز';status.textContent='صوت الجهاز مفعّل للإضافة.';
};
document.getElementById('sources-jump').onclick=()=>{cancel();seen.clear();finish.hidden=true;video.currentTime=63.96;video.play().catch(()=>{});};
video.addEventListener('timeupdate',()=>{
 const t=video.currentTime,i=cues.findIndex(c=>t>=c[0]&&t<c[1]);
 caption.hidden=i<0;if(i>=0)caption.textContent=cues[i][2];
 if(!enabled||speaking||video.paused||i<0||seen.has(i))return;
 seen.add(i);speaking=true;resume=true;video.pause();const session=++token;
 const u=new SpeechSynthesisUtterance(cues[i][2]);u.voice=voice;u.lang=voice.lang;u.rate=.93;
 const done=()=>{if(session!==token)return;speaking=false;if(resume){resume=false;video.currentTime=cues[i][1]-.02;video.play().catch(()=>{});}};
 u.onend=done;u.onerror=()=>{if(session!==token)return;enabled=false;toggle.setAttribute('aria-pressed','false');toggle.textContent='تفعيل صوت الجهاز للإضافة';status.textContent='تعذر تشغيل صوت الجهاز. النص متاح.';done();};synth.speak(u);
});
video.addEventListener('seeking',()=>{if(speaking)return;for(let i=0;i<cues.length;i++)if(video.currentTime<cues[i][0])seen.delete(i);});
video.addEventListener('play',()=>{finish.hidden=true;});
video.addEventListener('ended',()=>{finish.hidden=false;cancel();});
window.addEventListener('pagehide',cancel);
})();