"""Update only the Bayan opening narration cue."""
import hashlib
import json
import re
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from silma_tts.api import SilmaTTS

root = Path("bayan-v4")
work = Path("/tmp/bayan-sync")
work.mkdir(parents=True, exist_ok=True)
media = root / "media"
script = json.loads((root / "script.json").read_text(encoding="utf-8"))
timing = json.loads((media / "timing.json").read_text(encoding="utf-8"))
cues = {c["key"]: c for c in timing["cues"]}
texts = dict(script["main"])
assert "جَرِّبْ أَنْتَ" not in texts["nav"] + texts["end"]
ref = work / "reference.wav"
assert subprocess.check_output(["git", "hash-object", str(ref)], text=True).strip() == "6a61f9aee76744c5ffca46d377eb13cabafedecf"
torch.set_num_threads(4)
tts = SilmaTTS(hf_cache_dir=str(work / "hf"), enable_normalizer=False, force_tashkeel=False)

def run(args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL)

source = media / "main.mp4"
raw = work / "original.wav"
run(["ffmpeg","-v","error","-y","-i",str(source),"-map","0:a:0","-ac","1","-ar","24000",str(raw)])
track, rate = sf.read(raw, dtype="float32")
assert rate == 24000
report = {"method": "SILMA 1.0.5 local CPU; original video stream retained", "cues": []}
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
for index, key in enumerate(("intro",)):
    cue = cues[key]
    start = round(cue["start"] * rate)
    count = round(cue["duration"] * rate)
    chunks = []
    for sentence in re.split(r"(?<=[.؟!])\s+", texts[key]):
        sentence = sentence.strip()
        if not sentence:
            continue
        wav, sr, _ = tts.infer(ref_file=str(ref), ref_text=ref_text, gen_text=sentence, seed=20261216+index, speed=1.0, nfe_step=16, force_tashkeel=False, normalize_numbers=False)
        assert sr == rate
        chunks.append(np.asarray(wav, dtype=np.float32).reshape(-1))
        chunks.append(np.zeros(int(rate * .18), dtype=np.float32))
    wav = np.concatenate(chunks)
    assert np.max(np.abs(wav)) > .001
    inp, fitted = work / (key+".wav"), work / (key+"-fit.wav")
    sf.write(inp, wav, rate)
    factor = len(wav) / count
    filters = []
    while factor > 2:
        filters.append("atempo=2")
        factor /= 2
    while factor < .5:
        filters.append("atempo=0.5")
        factor /= .5
    filters.append("atempo="+str(factor))
    run(["ffmpeg","-v","error","-y","-i",str(inp),"-af",",".join(filters),"-ar",str(rate),str(fitted)])
    fitted_wav, _ = sf.read(fitted, dtype="float32")
    segment = np.zeros(count, dtype=np.float32)
    segment[:min(count,len(fitted_wav))] = fitted_wav[:count]
    fade = min(240, count // 2)
    segment[:fade] *= np.linspace(0,1,fade)
    segment[-fade:] *= np.linspace(1,0,fade)
    track[start:start+count] = segment
    report["cues"].append({"key": key, "start": cue["start"], "duration": cue["duration"], "rms": float(np.sqrt(np.mean(segment**2)))})
out = work / "updated.wav"
sf.write(out, np.clip(track,-.98,.98), rate)
result = work / "main.mp4"
run(["ffmpeg","-v","error","-y","-i",str(source),"-i",str(out),"-map","0:v:0","-map","1:a:0","-c:v","copy","-c:a","aac","-b:a","160k","-metadata:s:a:0","language=ara","-movflags","+faststart",str(result)])
def video_hash(path):
    return subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-map","0:v:0","-c","copy","-f","hash","-hash","sha256","-"],text=True).strip()
assert video_hash(source) == video_hash(result)
info = json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(result)],text=True))
assert {s["codec_name"] for s in info["streams"]} == {"h264","aac"}
assert abs(float(info["format"]["duration"]) - timing["duration"]) < 1
report["script_sha256"] = hashlib.sha256((root / "script.json").read_bytes()).hexdigest()
report["video_stream"] = video_hash(result)
report["file_sha256"] = hashlib.sha256(result.read_bytes()).hexdigest()
report["duration"] = float(info["format"]["duration"])
result.replace(media / "main.mp4")
(root / "intro-sync-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print(json.dumps(report,ensure_ascii=False))
