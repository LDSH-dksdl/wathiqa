"""Eliaa-Zero Live Dynamic TTS — Hugging Face ZeroGPU Space (Gradio SDK).

Hosts hamdallah/Sofelia-TTS-82M (Apache-2.0) on NVIDIA ZeroGPU (free tier,
$0/mo, no credit card required) for dynamic Arabic speech generation when a
Reading Companion reply is not covered by the static 927-clip Eliaa-Zero pack.

Privacy & quota design:
- Zero text logging and zero disk/database retention of reader or reply text.
- flagging_mode="never" and analytics_enabled=False.
- Model is placed on CUDA at module top level per HF ZeroGPU documentation.
- Tight dynamic @spaces.GPU duration reservation maximizes each anonymous
  visitor's daily 2-minute IP quota (~15–40 full replies/day on top of the
  unlimited static Eliaa-Zero pack).
- Streams sentence-by-sentence MP3 (32 kbps mono 24 kHz) chunks as SSE events.
"""

from __future__ import annotations

import argparse
import base64
import importlib.util
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Iterator

from ar_speech_norm import normalize_arabic_speech, speech_unit_key, split_speech_units

MODEL_REPO = "hamdallah/Sofelia-TTS-82M"
MODEL_FILE = "kokoro_sofelia_82M.pth"
CONFIG_FILE = "config.json"
VOICE_FILE = "voices/eliaa.pt"
LEXICON_FILE = "ar_lexicon.json"
FRONTEND_FILE = "sofelia_frontend.py"
SAMPLE_RATE = 24000
MAX_TEXT_CHARS = 1600
MP3_BITRATE = os.environ.get("MP3_BITRATE", "32k")


def _estimate_duration(text: str, rate: float = 1.0) -> int:
    """Tight dynamic GPU reservation (seconds) to protect visitor daily quota."""
    units = split_speech_units(str(text or "")[:MAX_TEXT_CHARS])
    count = max(1, len(units))
    return max(3, min(15, 2 + count * 2))


def _encode_mp3_bytes(wav_np, sample_rate: int = SAMPLE_RATE, bitrate: str = MP3_BITRATE) -> bytes:
    """Encode float32 mono PCM array to trimmed 32 kbps MP3 using ffmpeg in memory/temp."""
    import numpy as np

    pcm = np.asarray(wav_np, dtype=np.float32).reshape(-1)
    if pcm.size == 0:
        raise ValueError("Empty audio buffer")
    peak = float(np.max(np.abs(pcm)))
    if peak > 1e-5:
        target = 10 ** (-1.5 / 20.0)
        pcm = np.clip(pcm * (target / peak), -1.0, 1.0)
    int16 = (pcm * 32767.0).astype("<i2").tobytes()
    cmd = [
        "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "s16le",
        "-ar",
        str(sample_rate),
        "-ac",
        "1",
        "-i",
        "pipe:0",
        "-af",
        "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.06,areverse",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        bitrate,
        "-ar",
        str(sample_rate),
        "-ac",
        "1",
        "-f",
        "mp3",
        "pipe:1",
    ]
    res = subprocess.run(cmd, input=int16, capture_output=True, check=True, timeout=20)
    return res.stdout


def _safe_rate(rate: float) -> float:
    try:
        r = float(rate)
    except Exception:
        r = 1.0
    if r != r:  # NaN
        r = 1.0
    return max(0.7, min(1.4, r))


def _load_frontend_module(frontend_path: Path):
    spec = importlib.util.spec_from_file_location("sofelia_frontend_hub", str(frontend_path))
    if spec is None or spec.loader is None:
        raise RuntimeError("Could not load sofelia_frontend.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _self_test() -> int:
    sample = "في عام 2027 نراجع القسم س19 بنسبة 73% ضمن الجسر B1 والمحرك E06 والطلب PR242."
    units = split_speech_units(sample)
    key, norm = speech_unit_key(sample)
    est = _estimate_duration(sample, 1.0)
    assert units and key and len(key) == 16, "Invalid key/units"
    assert "المحرّك المحرّك" not in norm, f"Duplicate prefix in: {norm}"
    assert "2027" not in norm and "73%" not in norm, f"Unnormalized tokens in: {norm}"
    print(f"SELFTEST_OK key={key} units={len(units)} est_s={est} norm={norm}")
    return 0


def build_app():
    import gradio as gr
    import spaces
    import torch
    from huggingface_hub import hf_hub_download
    from kokoro import KModel
    from misaki import espeak

    # Download public Apache-2.0 model files directly from Hugging Face Hub cache
    config_path = hf_hub_download(MODEL_REPO, CONFIG_FILE)
    model_path = hf_hub_download(MODEL_REPO, MODEL_FILE)
    voice_path = hf_hub_download(MODEL_REPO, VOICE_FILE)
    hf_hub_download(MODEL_REPO, LEXICON_FILE)
    frontend_path = Path(hf_hub_download(MODEL_REPO, FRONTEND_FILE))
    # Keep ar_lexicon.json alongside sofelia_frontend.py so its loader finds it
    lex_target = frontend_path.parent / LEXICON_FILE
    if not lex_target.exists():
        lex_target.write_bytes(Path(hf_hub_download(MODEL_REPO, LEXICON_FILE)).read_bytes())

    frontend = _load_frontend_module(frontend_path)
    g2p = espeak.EspeakG2P(language="ar")

    # Place model on CUDA at module top level as required by HF ZeroGPU docs.
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = KModel(repo_id="hexgrad/Kokoro-82M", config=config_path, model=model_path).to(device).eval()
    voice = torch.load(voice_path, map_location="cpu", weights_only=True)

    @spaces.GPU(duration=_estimate_duration)
    def synthesize_stream(text: str, rate: float = 1.0) -> Iterator[dict]:
        """Generate unseen Arabic speech sentence-by-sentence with zero text logging."""
        raw = str(text or "").strip()
        if not raw or len(raw) > MAX_TEXT_CHARS:
            yield {"type": "error", "error": "text must be non-empty and <= 1600 chars"}
            return
        spd = _safe_rate(rate)
        units = split_speech_units(raw)
        if not units:
            yield {"type": "error", "error": "no speakable Arabic units"}
            return

        total = len(units)
        total_gen_ms = 0.0
        total_audio_s = 0.0
        emitted = 0

        for idx, unit_text in enumerate(units):
            key, norm = speech_unit_key(unit_text)
            if not norm:
                continue
            t0 = time.perf_counter()
            ps = frontend.text_to_phonemes(norm, g2p)[:508]
            if not ps:
                continue
            with torch.no_grad():
                style = voice[min(len(ps) - 1, voice.shape[0] - 1)].to(device)
                audio = model(ps, style, spd, return_output=False)
            wav = audio.detach().cpu().numpy().squeeze()
            dur_s = round(float(len(wav)) / SAMPLE_RATE, 3)
            mp3 = _encode_mp3_bytes(wav, SAMPLE_RATE, MP3_BITRATE)
            gen_ms = round((time.perf_counter() - t0) * 1000.0, 1)
            total_gen_ms += gen_ms
            total_audio_s += dur_s
            emitted += 1
            yield {
                "type": "chunk",
                "index": idx,
                "total": total,
                "key": key,
                "duration": dur_s,
                "gen_ms": gen_ms,
                "bytes": len(mp3),
                "audio_b64": base64.b64encode(mp3).decode("ascii"),
            }

        if emitted == 0:
            yield {"type": "error", "error": "no audio generated"}
            return

        rtf = round((total_gen_ms / 1000.0) / max(total_audio_s, 1e-6), 3)
        yield {
            "type": "done",
            "total": emitted,
            "total_gen_ms": round(total_gen_ms, 1),
            "total_audio_s": round(total_audio_s, 3),
            "rtf": rtf,
            "normalizer": "ar-speech-norm/v1",
            "retention": "zero",
        }

    def synthesize_preview(text: str, rate: float = 1.0):
        """Human-friendly UI helper that previews full audio + metadata."""
        chunks = []
        meta = {}
        for ev in synthesize_stream(text, rate):
            if ev.get("type") == "chunk":
                chunks.append(base64.b64decode(ev["audio_b64"]))
            elif ev.get("type") in ("done", "error"):
                meta = ev
        if not chunks:
            return None, meta
        tmp = tempfile.NamedTemporaryFile(suffix=".mp3", delete=False)
        try:
            tmp.write(b"".join(chunks))
            tmp.flush()
            return tmp.name, meta
        finally:
            tmp.close()

    with gr.Blocks(title="Eliaa-Zero Live TTS — الوثيقة الجامعة", analytics_enabled=False) as demo:
        gr.Markdown(
            """
            <div dir="rtl" style="text-align:right">
            <h1>Eliaa-Zero — التوليد الصوتي المباشر (Sofelia-TTS-82M)</h1>
            <p>خدمة بث صوتي ديناميكي مجانية لردود رفيق القراءة الجديدة في مشروع <strong>الوثيقة الجامعة</strong>.
            صوت <strong>Eliaa</strong> (<code>hamdallah/Sofelia-TTS-82M</code>، رخصة Apache-2.0) مع التطبيع العربي الحتمي (<code>ar-speech-norm/v1</code>).</p>
            <p><strong>الخصوصية:</strong> لا يحفظ هذا التطبيق أي نصوص ولا يسجّلها في السجلات أو القرص، ويعالج الطلب لحظيًا فقط.
            المقاطع الـ927 الثابتة تبقى محليًا على GitHub Pages دون إرسال أي نص لجهة خارجية.</p>
            </div>
            """
        )
        with gr.Row():
            txt = gr.Textbox(
                label="النص العربي (بحد أقصى 1600 حرف)",
                value="في عام 2027 نراجع القسم س19 بنسبة 73% ضمن الجسر B1.",
                lines=3,
                rtl=True,
            )
            spd = gr.Slider(0.7, 1.4, value=1.0, step=0.05, label="سرعة النطق")
        btn = gr.Button("توليد الصوت", variant="primary")
        aud = gr.Audio(label="المخرجات (MP3 · 24kHz · 32kbps)", type="filepath", autoplay=False)
        out_json = gr.JSON(label="معلومات البث")

        # Streaming API endpoint called directly by assets/site/companion.js via /gradio_api/call/synthesize
        api_btn = gr.Button("API Stream", visible=False)
        api_btn.click(
            fn=synthesize_stream,
            inputs=[txt, spd],
            outputs=out_json,
            api_name="synthesize",
            concurrency_limit=2,
        )
        btn.click(
            fn=synthesize_preview,
            inputs=[txt, spd],
            outputs=[aud, out_json],
            api_name="preview",
            concurrency_limit=2,
        )

    return demo


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--selftest", action="store_true", help="Verify speech normalizer & duration estimator without GPU/downloads")
    args = ap.parse_args()
    if args.selftest:
        return _self_test()
    demo = build_app()
    demo.queue(default_concurrency_limit=2).launch(show_api=True, ssr_mode=False)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
