"""Generate cached, natural-speed Arabic narration segments locally with SILMA."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import sys
import types

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "generated"
OUT.mkdir(exist_ok=True)
os.environ.setdefault("HF_HOME", str(OUT / "hf-cache"))
os.environ.setdefault("HF_HUB_CACHE", str(OUT / "hf-cache"))

# A locally mounted, previously verified SILMA model may be used for a rerun.
# In GitHub Actions the package resolves the same official model normally.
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

import torch
from silma_tts.api import SilmaTTS

torch.set_num_threads(max(1, min(4, os.cpu_count() or 1)))
source = json.loads((ROOT / "document-tour-narration.json").read_text(encoding="utf-8"))
segments = source["tour"]["segments"]
if len(segments) != 5:
    raise SystemExit(f"The home-only guide requires exactly five narrated scenes; found {len(segments)}")
tts = SilmaTTS(hf_cache_dir=str(OUT / "hf-cache"), enable_normalizer=False, force_tashkeel=False)
ref = OUT / "reference" / "silma-ref-voice-commercial.wav"
if not ref.is_file():
    raise FileNotFoundError(f"Pinned official SILMA reference audio is missing: {ref}")
ref_hash = hashlib.sha256(ref.read_bytes()).hexdigest()
ref_text = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
rows = []

for i, text in enumerate(segments):
    path = OUT / f"document-part-{i + 1:02d}.wav"
    sidecar = path.with_suffix(".json")
    seed = 20261214 + i
    key = hashlib.sha256(json.dumps({
        "text": text, "ref_text": ref_text, "ref_sha256": ref_hash,
        "seed": seed, "model": "silma-tts==1.0.5", "nfe_step": 16,
        "speed": 1.0, "sample_rate": 24000,
    }, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()
    if path.is_file() and sidecar.is_file() and json.loads(sidecar.read_text(encoding="utf-8")).get("cache_key") == key:
        wav, sr = sf.read(path, dtype="float32")
        print(f"Reused {path.name}", flush=True)
    else:
        print(f"Generating segment {i + 1}/{len(segments)}", flush=True)
        wav, sr, _ = tts.infer(
            ref_file=str(ref), ref_text=ref_text, gen_text=text,
            seed=seed, speed=1.0, nfe_step=16,
            force_tashkeel=False, normalize_numbers=False,
        )
        wav = np.asarray(wav, dtype=np.float32).reshape(-1)
        sf.write(path, wav, sr, subtype="PCM_16")
        sidecar.write_text(json.dumps({"cache_key": key, "text": text, "sample_rate": sr}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if sr != 24000 or not len(wav):
        raise RuntimeError(f"Invalid SILMA output for {path.name}: sample_rate={sr}, samples={len(wav)}")
    if len(wav) / sr > 60:
        raise RuntimeError(f"Unexpectedly long narration segment {i + 1}: {len(wav) / sr:.2f}s")
    rows.append({"index": i, "file": path.name, "duration": round(len(wav) / sr, 3), "text": text})

(OUT / "document-segments.json").write_text(json.dumps({
    "generator": "SILMA TTS 1.0.5 local CPU", "sample_rate": 24000,
    "speed": 1.0, "nfe_step": 16, "reference_sha256": ref_hash,
    "segments": rows,
}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Generated/reused {len(rows)} segments; speech total {sum(r['duration'] for r in rows):.2f}s", flush=True)
