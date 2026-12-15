"""Lay natural-speed local SILMA clips onto the live-interaction recording timeline."""
import json
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "generated"
timing = json.loads((OUT / "document-tour-timing.json").read_text(encoding="utf-8"))
segments = json.loads((OUT / "document-segments.json").read_text(encoding="utf-8"))["segments"]
rate = 24000
if len(timing["segments"]) != len(segments) or len(segments) != 5:
    raise SystemExit("The recorded timeline does not match all five home-only narration clips")
total = int(np.ceil((timing["duration"] + 0.1) * rate))
mix = np.zeros(total, dtype=np.float32)
previous_end = 0.0
max_gap = 0.0
for row, audio in zip(timing["segments"], segments):
    path = OUT / audio["file"]
    samples, sr = sf.read(path, dtype="float32")
    if sr != rate or samples.ndim != 1 or not len(samples):
        raise SystemExit(f"Invalid speech asset: {path.name}")
    start = float(row["speech_start"])
    end = start + len(samples) / sr
    if start < previous_end - 0.05:
        raise SystemExit(f"Overlapping narration at segment {row['index'] + 1}")
    gap = start - previous_end
    max_gap = max(max_gap, gap)
    if gap > 4.0:
        raise SystemExit(f"Narration pause exceeds four seconds at segment {row['index'] + 1}: {gap:.2f}s")
    if abs((len(samples) / sr) - float(audio["duration"])) > 0.03:
        raise SystemExit(f"Speech duration changed after generation: {path.name}")
    left = int(round(start * sr))
    right = left + len(samples)
    if right > len(mix):
        raise SystemExit(f"Clip extends beyond the recorded video: {path.name}")
    mix[left:right] += samples
    row["end"] = round(end, 3)
    previous_end = end

peak = float(np.max(np.abs(mix)))
if peak > 0.98:
    mix *= 0.98 / peak
out = ROOT / "document-tour-narration.wav"
sf.write(out, mix, rate, subtype="PCM_16")
if timing["duration"] > 54.5 or previous_end > timing["duration"]:
    raise SystemExit(f"The narrated home-only tour exceeds its 55-second limit: {timing['duration']:.2f}s")
print(f"Mixed {len(segments)} home-only scenes; narration {previous_end:.2f}s; max pause {max_gap:.2f}s; peak {peak:.3f}")
