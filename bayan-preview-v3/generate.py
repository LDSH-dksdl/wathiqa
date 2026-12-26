"""Generate new, isolated preview audio with the project's pinned local SILMA model."""
import hashlib, json, os
from pathlib import Path
import numpy as np
import soundfile as sf

root = Path(__file__).resolve().parent
cache = root / ".cache"
media = root / "media"
cache.mkdir(exist_ok=True)
media.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(cache / "hf"))
import torch
from silma_tts.api import SilmaTTS
torch.set_num_threads(min(4, os.cpu_count() or 1))
tts = SilmaTTS(hf_cache_dir=str(cache / "hf"), enable_normalizer=False, force_tashkeel=False)
ref = cache / "silma-reference.wav"
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
ref_hash = hashlib.sha256(ref.read_bytes()).hexdigest()
script = json.loads((root / "script.json").read_text(encoding="utf-8"))

def synthesize(label, text, seed):
    key = hashlib.sha256(json.dumps([text, seed, ref_hash, "silma-tts==1.0.5", 16], ensure_ascii=False).encode()).hexdigest()
    wav_path = cache / (key + ".wav")
    if wav_path.exists():
        wav, rate = sf.read(wav_path, dtype="float32")
        print("Reused", label, flush=True)
    else:
        wav, rate, _ = tts.infer(ref_file=str(ref), ref_text=ref_text, gen_text=text,
            seed=seed, speed=1.0, nfe_step=16, force_tashkeel=False, normalize_numbers=False)
        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        if rate != 24000 or not len(wav) or not np.isfinite(wav).all() or float(np.max(np.abs(wav))) < .0001:
            raise RuntimeError("Invalid generated audio: " + label)
        sf.write(wav_path, wav, rate, subtype="PCM_16")
    if rate != 24000: raise RuntimeError("Unexpected sample rate")
    return wav

rate = 24000
chunks = [synthesize("main-" + str(i), s, 2026121500+i) for i,s in enumerate(script["main"])]
segments, pieces, cursor = [], [], 0.0
for i, wav in enumerate(chunks):
    duration = len(wav)/rate
    segments.append({"index":i,"start":round(cursor,3),"duration":round(duration,3),"text":script["main"][i]})
    pieces.append(wav)
    cursor += duration
    if i < len(chunks)-1:
        pieces.append(np.zeros(int(rate*.3), dtype=np.float32))
        cursor += .3
mix = np.concatenate(pieces)
if len(mix)/rate >= 118:
    raise RuntimeError("Main narration exceeds the 118-second safety margin; review text before rendering")
peak = float(np.max(np.abs(mix)))
if peak > .92: mix *= .92/peak
sf.write(cache / "main.wav", mix, rate, subtype="PCM_16")
(media / "timing.json").write_text(json.dumps({"duration":round(len(mix)/rate,3),"segments":segments}, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
for i,(name, text) in enumerate(script["context"].items()):
    wav = synthesize(name, text, 2026121510+i)
    if len(wav)/rate >= 120: raise RuntimeError("Context audio exceeds limit: " + name)
    sf.write(cache / (name+".wav"), wav, rate, subtype="PCM_16")
print(f"Main narration {len(mix)/rate:.2f}s; {len(script['context'])} contextual audio tracks", flush=True)
