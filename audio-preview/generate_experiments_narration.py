"""Render the approved, fully vocalized experiments-guide script with local SILMA."""
from __future__ import annotations

import hashlib
import json
import os
import re
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
SCRIPT = ROOT / "experiments-guide-narration.md"
OUT = ROOT / "generated-experiments-guide"
OUT.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(OUT / "hf-cache"))
os.environ.setdefault("HF_HUB_CACHE", str(OUT / "hf-cache"))


def chapter_key(title: str) -> str | None:
    rules = [
        ("الِافْتِتَاحِيُّ", "opening"),
        ("التَّعْرِيفِيَّةُ الْأُولَى", "intro1"),
        ("التَّعْرِيفِيَّةُ الثَّانِيَة", "intro2"),
        ("التَّعْرِيفِيَّةُ الثَّالِثَة", "intro3"),
        ("الْبِدَايَةُ", "beginning"),
        ("الْمَعْلُومَاتُ", "information"),
        ("الْقَوَاعِدُ", "rules"),
        ("التَّنْظِيمُ الذَّاتِيُّ", "self_organization"),
        ("الْغَايَةُ وَالنَّمَاذِجُ", "purpose"),
        ("مَا الَّذِي يَبْقَى", "what_remains"),
        ("السُّرْعَةُ", "speed"),
        ("النَّقْلُ", "transfer"),
        ("الْخُلَاصَةُ", "summary"),
    ]
    return next((key for needle, key in rules if needle in title), None)


def read_segments() -> list[dict]:
    segments: list[dict] = []
    chapter = None
    paragraph: list[str] = []
    index = 0

    def flush() -> None:
        nonlocal paragraph, index
        text = " ".join(part.strip() for part in paragraph if part.strip()).strip()
        if chapter and text:
            segments.append({"chapter": chapter, "paragraph": index, "text": text})
            index += 1
        paragraph = []

    for line in SCRIPT.read_text(encoding="utf-8").splitlines() + ["## END"]:
        if line.startswith("## "):
            flush()
            chapter = chapter_key(line[3:])
            index = 0
            continue
        if chapter is None:
            continue
        if line.startswith("> "):
            paragraph.append(line[2:])
        elif line == ">":
            flush()
        else:
            flush()
    return segments


segments = read_segments()
expected = {
    "opening": 2, "intro1": 3, "intro2": 6, "intro3": 3, "beginning": 4,
    "information": 3, "rules": 3, "self_organization": 3, "purpose": 3,
    "what_remains": 7, "speed": 6, "transfer": 3, "summary": 4,
}
actual = {key: sum(row["chapter"] == key for row in segments) for key in expected}
if actual != expected:
    raise RuntimeError(f"Approved script paragraph check failed: {actual}")

import torch
from silma_tts.api import SilmaTTS

torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
tts = SilmaTTS(hf_cache_dir=str(OUT / "hf-cache"), enable_normalizer=False, force_tashkeel=False)
ref = OUT / "silma-ref-voice-commercial.wav"
if not ref.is_file():
    raise FileNotFoundError(f"Official pinned SILMA reference audio is missing: {ref}")
ref_sha = hashlib.sha256(ref.read_bytes()).hexdigest()
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."

timings = {"generator": "SILMA TTS 1.0.5 local CPU", "sample_rate": 24000, "segments": []}
cursor = 0.0
chunks = []
seed_base = 20261214

for i, row in enumerate(segments):
    text = row["text"]
    action = round(cursor, 3)
    speech_start = action + 1.15
    path = OUT / f"experiments-guide-part-{i + 1:03d}.wav"
    sidecar = path.with_suffix(".json")
    key = hashlib.sha256(json.dumps({
        "text": text, "ref_text": ref_text, "ref_sha256": ref_sha,
        "seed": seed_base + i, "model": "silma-tts==1.0.5", "nfe_step": 16,
    }, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
    print(f"[{i + 1}/{len(segments)}] {row['chapter']} paragraph {row['paragraph'] + 1}", flush=True)
    if path.exists() and sidecar.exists() and json.loads(sidecar.read_text(encoding="utf-8")).get("cache_key") == key:
        wav, sample_rate = sf.read(path, dtype="float32")
        print("  reused saved checkpoint", flush=True)
    else:
        wav, sample_rate, _ = tts.infer(
            ref_file=str(ref), ref_text=ref_text, gen_text=text,
            seed=seed_base + i, speed=1.0, nfe_step=16,
            force_tashkeel=False, normalize_numbers=False,
        )
        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        sf.write(path, wav, sample_rate, subtype="PCM_16")
        sidecar.write_text(json.dumps({"cache_key": key, "text": text, "sample_rate": sample_rate}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if sample_rate != 24000:
        raise RuntimeError(f"Unexpected SILMA sample rate {sample_rate} in segment {i + 1}")
    duration = len(wav) / sample_rate
    end = speech_start + duration
    timings["segments"].append({
        **row, "action": action, "start": round(speech_start, 3),
        "duration": round(duration, 3), "end": round(end, 3),
    })
    chunks.append((speech_start, wav))
    cursor = end + 0.65

end = max(start + len(wav) / 24000 for start, wav in chunks)
mix = np.zeros(int(np.ceil(end * 24000)), dtype=np.float32)
for start, wav in chunks:
    offset = int(round(start * 24000))
    mix[offset:offset + len(wav)] = wav
peak = float(np.max(np.abs(mix))) if len(mix) else 0.0
if peak <= 1e-4:
    raise RuntimeError("The generated narration is silent")
if peak > 0.92:
    mix *= 0.92 / peak
sf.write(OUT / "experiments-guide-narration.wav", mix, 24000, subtype="PCM_16")
timings["duration"] = round(len(mix) / 24000, 3)
(OUT / "experiments-guide-timing.json").write_text(json.dumps(timings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Rendered {len(segments)} Arabic narration segments, {timings['duration']:.1f}s total", flush=True)
