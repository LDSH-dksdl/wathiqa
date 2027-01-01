#!/usr/bin/env python3
"""Stateless off-browser streaming TTS server for real Eliaa (Sofelia-TTS-82M, Apache-2.0).

Zero retention: never logs or persists reader text.
Clean GPL-3.0 isolation: communicates with phonemize_daemon.mjs over stdin/stdout plain text.
Streams NDJSON chunks sentence-by-sentence as soon as each sentence is synthesized so the
browser starts playing chunk #0 immediately while remaining chunks generate concurrently.

Endpoints:
  GET  /health  -> { ok, model, load_s, threads, sample_rate, bitrate, license }
  POST /speech  -> { text, rate? } -> application/x-ndjson stream:
                   {"type":"meta","total":N,"normalizer":"ar-speech-norm/v1"}
                   {"type":"chunk","index":i,"total":N,"key":...,"duration":s,"gen_ms":ms,"audio_b64":...}
                   {"type":"done","total":N,"total_gen_ms":ms,"total_audio_s":s,"rtf":r}
"""
import argparse
import base64
import http.server
import json
import os
import pathlib
import socketserver
import subprocess
import threading
import time
import numpy as np
import onnxruntime as ort

ALLOWED_ORIGINS = {
    "https://ldsh-dksdl.github.io",
}


def is_allowed_origin(origin: str) -> bool:
    if not origin:
        return False
    if origin in ALLOWED_ORIGINS:
        return True
    if origin.startswith("http://127.0.0.1:") or origin.startswith("http://localhost:"):
        return True
    return False


def trim_silence(audio: np.ndarray, sr: int = 24000, thresh: float = 0.008,
                 lead_ms: int = 35, tail_ms: int = 60) -> np.ndarray:
    if audio.size == 0:
        return audio
    idx = np.where(np.abs(audio) > thresh)[0]
    if idx.size == 0:
        return audio
    start = max(0, int(idx[0]) - int(sr * lead_ms / 1000))
    end = min(audio.size, int(idx[-1]) + int(sr * tail_ms / 1000))
    return audio[start:end]


def normalize_peak(audio: np.ndarray, target_db: float = -1.5) -> np.ndarray:
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak < 1e-5:
        return audio
    return (audio * ((10.0 ** (target_db / 20.0)) / peak)).astype(np.float32)


def encode_mp3(audio: np.ndarray, sr: int = 24000, bitrate: str = "32k") -> bytes:
    proc = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-loglevel", "error",
            "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0",
            "-c:a", "libmp3lame", "-b:a", bitrate, "-ac", "1", "-ar", str(sr),
            "-f", "mp3", "pipe:1",
        ],
        input=audio.astype(np.float32).tobytes(),
        stdout=subprocess.PIPE,
        check=True,
    )
    return proc.stdout


class PhonemizerClient:
    def __init__(self, daemon_path: str, eliaa_dir: str):
        self.lock = threading.Lock()
        self.seq = 0
        self.proc = subprocess.Popen(
            ["node", daemon_path, eliaa_dir],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        ready_line = self.proc.stdout.readline()
        if not ready_line or not json.loads(ready_line).get("ready"):
            raise RuntimeError(f"Phonemizer daemon failed to start: {ready_line!r}")

    def phonemize(self, text: str, split: bool = True) -> list:
        with self.lock:
            self.seq += 1
            payload = json.dumps({"id": self.seq, "text": text, "split": split}, ensure_ascii=False)
            self.proc.stdin.write(payload + "\n")
            self.proc.stdin.flush()
            resp_line = self.proc.stdout.readline()
            if not resp_line:
                raise RuntimeError("Phonemizer daemon closed unexpectedly")
            resp = json.loads(resp_line)
            if not resp.get("ok"):
                raise RuntimeError(resp.get("error", "phonemize error"))
            return resp.get("units", [])


class EliaaEngine:
    def __init__(self, model_path: str, config_path: str, voice_path: str,
                 daemon_path: str, eliaa_dir: str, threads: int = 4, bitrate: str = "32k"):
        self.threads = threads
        self.bitrate = bitrate
        self.cfg = json.loads(pathlib.Path(config_path).read_text(encoding="utf-8"))
        self.vocab = self.cfg["vocab"]
        self.voice = np.fromfile(voice_path, dtype=np.float32).reshape(-1, 256)
        self.infer_lock = threading.Lock()
        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.inter_op_num_threads = 1
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        t0 = time.perf_counter()
        self.sess = ort.InferenceSession(model_path, sess_options=so, providers=["CPUExecutionProvider"])
        self.load_s = round(time.perf_counter() - t0, 3)
        self.phonemizer = PhonemizerClient(daemon_path, eliaa_dir)

    def synthesize_unit(self, phones: str, rate: float = 1.0):
        ids = [0] + [self.vocab[c] for c in phones if c in self.vocab] + [0]
        if len(ids) < 3 or len(phones) > 510:
            raise ValueError("Invalid phoneme sequence length")
        ref = self.voice[len(phones) - 1:len(phones)]
        speed = float(max(0.7, min(1.3, rate)))
        t0 = time.perf_counter()
        with self.infer_lock:
            raw = self.sess.run(None, {
                "input_ids": np.array([ids], dtype=np.int64),
                "ref_s": ref,
                "speed": np.array(speed, dtype=np.float32),
            })[0].squeeze().astype(np.float32)
        trimmed = normalize_peak(trim_silence(raw, 24000))
        mp3 = encode_mp3(trimmed, 24000, self.bitrate)
        gen_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        dur_s = round(trimmed.size / 24000.0, 3)
        return mp3, dur_s, gen_ms


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def make_handler(engine: EliaaEngine):
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            # Privacy: never log request bodies or reader text.
            pass

        def _cors(self):
            origin = self.headers.get("Origin", "")
            if is_allowed_origin(origin):
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
                if origin.startswith("http://127.0.0.1:") or origin.startswith("http://localhost:"):
                    self.send_header("Access-Control-Allow-Private-Network", "true")
                self.send_header("Access-Control-Max-Age", "600")

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors()
            self.end_headers()

        def do_GET(self):
            if self.path.rstrip("/") == "/health":
                body = json.dumps({
                    "ok": True,
                    "model": "Eliaa (Sofelia-TTS-82M, ONNX FP32 CPU)",
                    "license": "Apache-2.0",
                    "load_s": engine.load_s,
                    "threads": engine.threads,
                    "sample_rate": 24000,
                    "bitrate": engine.bitrate,
                    "retention": "zero",
                }).encode("utf-8")
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            self.send_response(404)
            self.end_headers()

        def do_POST(self):
            if self.path.rstrip("/") != "/speech":
                self.send_response(404)
                self.end_headers()
                return
            origin = self.headers.get("Origin", "")
            if origin and not is_allowed_origin(origin):
                self.send_response(403)
                self.end_headers()
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 8192:
                    raise ValueError("Invalid body size")
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                text = data.get("text", "")
                if not isinstance(text, str) or not text.strip() or len(text) > 1600:
                    raise ValueError("text must be a non-empty string <= 1600 chars")
                rate = float(data.get("rate", 1.0))
                split = bool(data.get("split", True))
                units = engine.phonemizer.phonemize(text, split=split)
                if not units:
                    raise ValueError("No speakable Arabic units")
            except Exception as exc:
                body = json.dumps({"ok": False, "error": str(exc)}, ensure_ascii=False).encode("utf-8")
                self.send_response(400)
                self._cors()
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return

            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()

            def emit(obj):
                line = (json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
                self.wfile.write(line)
                self.wfile.flush()

            try:
                total = len(units)
                emit({"type": "meta", "total": total, "normalizer": "ar-speech-norm/v1"})
                total_gen_ms = 0.0
                total_audio_s = 0.0
                for idx, u in enumerate(units):
                    mp3, dur_s, gen_ms = engine.synthesize_unit(u["phones"], rate=rate)
                    total_gen_ms += gen_ms
                    total_audio_s += dur_s
                    emit({
                        "type": "chunk",
                        "index": idx,
                        "total": total,
                        "key": u["key"],
                        "duration": dur_s,
                        "gen_ms": gen_ms,
                        "bytes": len(mp3),
                        "audio_b64": base64.b64encode(mp3).decode("ascii"),
                    })
                rtf = round((total_gen_ms / 1000.0) / max(total_audio_s, 1e-6), 3)
                emit({
                    "type": "done",
                    "total": total,
                    "total_gen_ms": round(total_gen_ms, 1),
                    "total_audio_s": round(total_audio_s, 3),
                    "rtf": rtf,
                })
            except (BrokenPipeError, ConnectionResetError):
                # Client aborted/muted mid-stream: stop synthesizing immediately.
                return
            except Exception as exc:
                try:
                    emit({"type": "error", "error": str(exc)})
                except Exception:
                    pass

    return Handler


def main() -> int:
    ap = argparse.ArgumentParser(description="Stateless streaming Eliaa-Zero dynamic TTS server")
    ap.add_argument("--model", default=os.environ.get("ELIAA_MODEL", "/app/model/eliaa.onnx"))
    ap.add_argument("--eliaa-dir", default=os.environ.get("ELIAA_DIR", "/app/eliaa"))
    ap.add_argument("--daemon", default=str(pathlib.Path(__file__).with_name("phonemize_daemon.mjs")))
    ap.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    ap.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8788")))
    ap.add_argument("--threads", type=int, default=int(os.environ.get("ORT_THREADS", "4")))
    ap.add_argument("--bitrate", default=os.environ.get("MP3_BITRATE", "32k"))
    args = ap.parse_args()

    eliaa_dir = pathlib.Path(args.eliaa_dir)
    engine = EliaaEngine(
        model_path=args.model,
        config_path=str(eliaa_dir / "config.json"),
        voice_path=str(eliaa_dir / "eliaa.f32"),
        daemon_path=args.daemon,
        eliaa_dir=str(eliaa_dir),
        threads=args.threads,
        bitrate=args.bitrate,
    )
    print(f"Eliaa dynamic server ready on http://{args.host}:{args.port} (load={engine.load_s}s, threads={args.threads})", flush=True)
    with ThreadingHTTPServer((args.host, args.port), make_handler(engine)) as srv:
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
