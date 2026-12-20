"""Render only the new spoken ending; retain the existing document tour."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import types

ROOT = Path(__file__).resolve().parent
WORK = ROOT / "sources-voice-work"
WORK.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(WORK / "hf-cache"))
os.environ.setdefault("HF_HUB_CACHE", str(WORK / "hf-cache"))
model_override = os.environ.get("SILMA_MODEL_DIR")
if model_override:
    model_root = Path(model_override).resolve()
    cached_path = types.ModuleType("cached_path")
    def resolve_cached(uri, cache_dir=None, **kwargs):
        candidate = model_root / uri.rsplit("/", 1)[-1]
        if not candidate.is_file():
            raise FileNotFoundError(candidate)
        return candidate
    cached_path.cached_path = resolve_cached
    sys.modules["cached_path"] = cached_path

import numpy as np
import soundfile as sf
import torch
from silma_tts.api import SilmaTTS

torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
ref = WORK / "silma-ref-voice-commercial.wav"
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
source = ROOT / "document-tour-sources-preview.mp4"
output = ROOT / "document-tour-sources-narrated.mp4"
marker = ROOT / ".document-sources-voice-ready"
fingerprint = hashlib.sha256(Path(__file__).read_bytes() + hashlib.sha256(source.read_bytes()).digest()).hexdigest()
if marker.exists() and marker.read_text().strip() == fingerprint and output.exists():
    print("Verified revision already rendered")
    sys.exit(0)

scenes = [
    (64.5, "لِمُرَاجَعَةِ مَصَادِرِ الْقِسْمِ، اضْغَطْ زِرَّ «الْمَصَادِرِ» أَسْفَلَ الشَّاشَةِ. اِخْتَرْ هٰذَا الْقِسْمَ أَوِ الْوَثِيقَةَ كَامِلَةً، وَابْحَثْ عَنِ الْمَادَّةِ الَّتِي تَحْتَاجُهَا."),
    (75.5, "تَنَقَّلْ بَيْنَ الْمَرَاجِعِ وَالْأَدِلَّةِ وَالشَّوَاهِدِ الْمُخَالِفَةِ. اِفْتَحِ الْمَرْجِعَ وَاقْرَأْ سِيَاقَهُ لِتَفْهَمَ دَلَالَتَهُ وَحُدُودَهُ."),
    (87.5, "وَمِنْ رَأْسِ الْمَكْتَبَةِ، اضْغَطْ «دَلِيلَ الِاسْتِخْدَامِ» لِتَعْرِفَ وَظِيفَةَ كُلِّ تَصْنِيفٍ مَعَ مِثَالٍ. بَعْدَهَا عُدْ إِلَى الْمَكْتَبَةِ."),
    (100.5, "يُمْكِنُكَ الْعَوْدَةُ إِلَى الْوَثِيقَةِ وَمُتَابَعَةُ الْقِرَاءَةِ بِالضَّغْطِ عَلَى زِرِّ «الْعَوْدَةِ إِلَى الْوَثِيقَةِ» أَدْنَاهُ.")
]
tts = SilmaTTS(hf_cache_dir=str(WORK / "hf-cache"), enable_normalizer=False, force_tashkeel=False)
def run(args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *map(str,args)], check=True)
enc = ["-c:v","libx264","-preset","fast","-crf","21","-pix_fmt","yuv420p","-r","25","-c:a","aac","-b:a","160k","-ar","48000","-ac","2"]
segments = []
first = WORK / "scene-00.mp4"
run(["-i",source,"-t","63.96","-vf","fps=25,setsar=1,format=yuv420p",*enc,first])
segments.append(first)
timings = []
cursor = 64.0
for i, (frame_time, text) in enumerate(scenes, 1):
    wav = WORK / f"voice-{i:02d}.wav"
    side = wav.with_suffix(".json")
    key = hashlib.sha256((text + ref_text + hashlib.sha256(ref.read_bytes()).hexdigest() + "silma-1.0.5-nfe16").encode()).hexdigest()
    if not (wav.exists() and side.exists() and json.loads(side.read_text()).get("key") == key):
        samples, sr, _ = tts.infer(ref_file=str(ref), ref_text=ref_text, gen_text=text, seed=20261220+i, speed=1.0, nfe_step=16, force_tashkeel=False, normalize_numbers=False)
        sf.write(wav, np.asarray(samples,dtype=np.float32).reshape(-1), sr, subtype="PCM_16")
        side.write_text(json.dumps({"key":key,"text":text},ensure_ascii=False))
    samples, sr = sf.read(wav, dtype="float32")
    assert sr == 24000 and len(samples) > sr // 2 and np.max(np.abs(samples)) > 0.01
    duration = np.ceil((len(samples)/sr + 0.65)*25)/25
    frame = WORK / f"frame-{i:02d}.png"
    run(["-ss",str(frame_time),"-i",source,"-frames:v","1",frame])
    clip = WORK / f"scene-{i:02d}.mp4"
    run(["-loop","1","-framerate","25","-i",frame,"-i",wav,"-af","adelay=300:all=1,apad","-t",str(duration),"-vf","setsar=1,format=yuv420p",*enc,clip])
    segments.append(clip)
    timings.append({"start":round(cursor,3),"speech_start":round(cursor+0.3,3),"end":round(cursor+duration,3),"text":text,"speech_seconds":round(len(samples)/sr,3)})
    cursor += duration
listing = WORK / "concat.txt"
listing.write_text("".join(f"file '{p.resolve()}'\n" for p in segments))
run(["-f","concat","-safe","0","-i",listing,"-c","copy","-movflags","+faststart",output])
probe = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(output)]))
assert {s["codec_type"] for s in probe["streams"]} == {"video","audio"}
assert abs(float(probe["format"]["duration"])-cursor) < 1.0
(ROOT / "document-tour-sources-voice-timing.json").write_text(json.dumps({"generator":"SILMA 1.0.5","segments":timings,"duration":float(probe["format"]["duration"]),"sha256":hashlib.sha256(output.read_bytes()).hexdigest()},ensure_ascii=False,indent=2))
marker.write_text(fingerprint+"\n")
print("Rendered and verified", output.name, probe["format"]["duration"])
