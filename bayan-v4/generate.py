from pathlib import Path
import hashlib, json, os
import numpy as np
import soundfile as sf
import torch
from silma_tts.api import SilmaTTS
root=Path(__file__).resolve().parent
cache=root/'.cache'; cache.mkdir(exist_ok=True)
media=root/'media'; media.mkdir(exist_ok=True)
os.environ.setdefault('HF_HOME',str(cache/'hf'))
torch.set_num_threads(min(4,os.cpu_count() or 1))
tts=SilmaTTS(hf_cache_dir=str(cache/'hf'),enable_normalizer=False,force_tashkeel=False)
ref=cache/'reference.wav'
ref_text="ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
refhash=hashlib.sha256(ref.read_bytes()).hexdigest()
script=json.loads((root/'script.json').read_text(encoding='utf-8'))
rate=24000
def synth(key,text,seed):
    digest=hashlib.sha256(json.dumps([text,seed,refhash,'silma-tts==1.0.5',16],ensure_ascii=False).encode()).hexdigest()
    p=cache/(digest+'.wav')
    if p.exists():
        wav,sr=sf.read(p,dtype='float32')
        print('Reused',key,flush=True)
    else:
        wav,sr,_=tts.infer(ref_file=str(ref),ref_text=ref_text,gen_text=text,seed=seed,
             speed=1.0,nfe_step=16,force_tashkeel=False,normalize_numbers=False)
        wav=np.asarray(wav,dtype=np.float32).reshape(-1)
        if sr!=rate or not len(wav) or not np.isfinite(wav).all() or np.max(np.abs(wav))<.0001:
            raise ValueError('Invalid audio '+key)
        sf.write(p,wav,sr,subtype='PCM_16')
        print('Generated',key,flush=True)
    if sr!=rate: raise ValueError('Unexpected rate')
    return wav
parts=[]; cues=[]; t=0; spoken={}
for i,(key,text) in enumerate(script['main']):
    wav=synth(key,text,2026121600+i)
    cues.append({'key':key,'start':round(t,3),'duration':round(len(wav)/rate,3)})
    parts.append(wav); t+=len(wav)/rate
    if key.startswith('e'): spoken[key]=wav
    if i<len(script['main'])-1:
        parts.append(np.zeros(int(rate*.25),dtype=np.float32)); t+=.25
mix=np.concatenate(parts)
if not 180<=len(mix)/rate<=300: raise ValueError('Main duration outside 3–5 min: '+str(len(mix)/rate))
peak=np.max(np.abs(mix))
if peak>.92: mix*=.92/peak
sf.write(cache/'main.wav',mix,rate,subtype='PCM_16')
(media/'timing.json').write_text(json.dumps({'duration':round(len(mix)/rate,3),'cues':cues},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
for i,(key,text) in enumerate(sorted(script['details'].items())):
    wav=spoken[key] if key in spoken else synth(key,text,2026121650+i)
    sf.write(cache/(key+'.wav'),wav,rate,subtype='PCM_16')
sf.write(cache/'summary.wav',synth('summary',script['summary'],2026121699),rate,subtype='PCM_16')
print('Main duration',len(mix)/rate,flush=True)
