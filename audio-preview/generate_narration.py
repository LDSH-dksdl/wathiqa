"""Render chapter-aligned Arabic narration with local SILMA; no hosted TTS API."""
from __future__ import annotations

import json
import hashlib
import os
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "generated"
OUT.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(OUT / "hf-cache"))
os.environ.setdefault("HF_HUB_CACHE", str(OUT / "hf-cache"))

import torch
from silma_tts.api import SilmaTTS

torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
source = json.loads((ROOT / "tour-narration.json").read_text(encoding="utf-8"))
tts = SilmaTTS(hf_cache_dir=str(OUT / "hf-cache"), enable_normalizer=False, force_tashkeel=False)
ref = str(OUT / "reference" / "silma-ref-voice-commercial.wav")
if not Path(ref).is_file():
    raise FileNotFoundError(f"Pinned official SILMA reference audio is missing: {ref}")
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."

timings = {"generator": "SILMA TTS 1.0.5 local CPU", "sample_rate": 24000, "tours": {}}
fixed_starts = {
    "development": [0.94, 15.32, 34.45, 52.71, 70.56, 89.88, 106.3, 123.45, 140.15],
    "explorer": [0, 10.52, 23.08, 36.96, 57.44, 67.84, 76.28, 86.92, 98.16],
}
video_ends = {"annex": None, "development": 160.12, "explorer": 114.60}

for name, data in source["tours"].items():
    print(f"\nGenerating {name} narration", flush=True)
    starts = []
    if name == "annex":
        cursor = 0.0
        for _ in data["segments"]:
            starts.append(cursor)
            cursor += 0.5
    else:
        starts = fixed_starts[name]
    chunks = []
    rendered = []
    for i, (action_start, text) in enumerate(zip(starts, data["segments"])):
        speech_start = action_start + 0.35
        print(f"  {i + 1}/{len(starts)} action {action_start:.2f}s, speech {speech_start:.2f}s: {text}", flush=True)
        path = OUT / f"{name}-part-{i + 1:02d}.wav"
        key = hashlib.sha256(json.dumps({"text": text, "ref_text": ref_text, "ref_sha256": hashlib.sha256(Path(ref).read_bytes()).hexdigest(), "seed": 20261213 + (1000 if name == "annex" else 2000 if name == "development" else 3000) + i, "model": "silma-tts==1.0.5", "nfe_step": 16}, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
        sidecar = path.with_suffix(".json")
        if path.exists() and sidecar.exists() and json.loads(sidecar.read_text()).get("cache_key") == key:
            wav, sr = sf.read(path, dtype="float32")
            print(f"    reused saved segment {path.name}", flush=True)
        else:
            wav, sr, _ = tts.infer(ref_file=ref, ref_text=ref_text, gen_text=text,
                seed=20261213 + (1000 if name == "annex" else 2000 if name == "development" else 3000) + i,
                speed=1.0, nfe_step=16, force_tashkeel=False, normalize_numbers=False)
            wav = np.asarray(wav, dtype=np.float32).reshape(-1)
            sf.write(path, wav, sr, subtype="PCM_16")
            sidecar.write_text(json.dumps({"cache_key": key, "text": text, "sample_rate": sr}, ensure_ascii=False, indent=2) + "\n")
        if sr != 24000:
            raise RuntimeError(f"Unexpected sample rate: {sr}")
        length = len(wav) / sr
        length = len(wav) / sr
        if name == "annex":
            cursor = speech_start + length + 0.2
            if i + 1 < len(starts):
                starts[i + 1] = cursor
        elif i + 1 < len(starts):
            # Keep natural speech speed. Extend this scene with a held frame when
            # its narration runs past the original cue, then shift later actions.
            starts[i + 1] = max(starts[i + 1], speech_start + length + 0.55 - 0.35)
        chunks.append((speech_start, wav))
        rendered.append({"action": round(action_start, 3), "start": round(speech_start, 3), "duration": round(length, 3), "end": round(speech_start + length, 3), "text": text})
        print(f"    duration {length:.2f}s", flush=True)

    if name != "annex":
        for i, part in enumerate(rendered[:-1]):
            gap = rendered[i + 1]["action"] - part["end"]
            if gap < -0.01:
                raise RuntimeError(f"{name} segment {i + 1} overlaps next chapter by {-gap:.2f}s")
            if gap > 2.3:
                raise RuntimeError(f"{name} segment {i + 1} leaves a long pause of {gap:.2f}s")

    end = max(start + len(wav) / 24000 for start, wav in chunks)
    mix = np.zeros(int(np.ceil(end * 24000)), dtype=np.float32)
    for start, wav in chunks:
        at = int(round(start * 24000))
        mix[at : at + len(wav)] += wav
    peak = float(np.max(np.abs(mix))) if len(mix) else 0.0
    if peak > 0.95:
        mix *= 0.95 / peak
    sf.write(OUT / f"{name}-narration.wav", mix, 24000, subtype="PCM_16")
    timings["tours"][name] = {"duration": round(len(mix) / 24000, 3), "segments": rendered}

(OUT / "timings.json").write_text(json.dumps(timings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Wrote chapter-aligned WAV files and generated/timings.json", flush=True)
