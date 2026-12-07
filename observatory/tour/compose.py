import array, json, math, pathlib, struct, subprocess, wave

base=pathlib.Path('observatory/tour')
data=json.loads((base/'timing.json').read_text(encoding='utf-8'))
raw=base/'observatory-tour.webm'
duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(raw)]))
rate=48000
sound=array.array('h',[0])*math.ceil((duration+0.2)*rate)
for i,chapter in enumerate(data['chapters']):
    begin=chapter['time']+0.45
    audio=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(base/f'voice-{i+1:02}.mp3'),'-ac','1','-ar',str(rate),'-f','s16le','-'])
    samples=array.array('h');samples.frombytes(audio)
    end=begin+len(samples)/rate
    if i+1<len(data['chapters']) and end>data['chapters'][i+1]['time']-0.25:
        raise RuntimeError(f'Voice {i+1} overlaps next scene: {end:.2f}')
    offset=int(begin*rate)
    for j,value in enumerate(samples):
        if offset+j>=len(sound):raise RuntimeError('Voice exceeds video')
        sound[offset+j]=max(-32768,min(32767,sound[offset+j]+int(value*.86)))
for t in data['clicks']:
    offset=int(t*rate)
    for j in range(min(int(.12*rate),len(sound)-offset)):
        v=int(5700*math.sin(2*math.pi*660*j/rate)*math.exp(-38*j/rate))
        sound[offset+j]=max(-32768,min(32767,sound[offset+j]+v))
with wave.open(str(base/'narration.wav'),'wb') as f:
    f.setnchannels(1);f.setsampwidth(2);f.setframerate(rate);f.writeframes(sound.tobytes())
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(raw),'-i',str(base/'narration.wav'),'-c:v','libx264','-preset','fast','-crf','27','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-shortest','-movflags','+faststart',str(base/'observatory-tour.mp4')],check=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(base/'narration.wav'),'-c:a','aac','-b:a','128k',str(base/'narration.m4a')],check=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss','7','-i',str(base/'observatory-tour.mp4'),'-frames:v','1',str(base/'poster.jpg')],check=True)
print('VIDEO_SECONDS',duration,'VOICE',len(data['chapters']),'CLICKS',len(data['clicks']))
