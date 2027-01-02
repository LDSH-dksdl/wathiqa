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
import ctypes
import gc
import http.server
import hashlib
import hmac
import math
import json
import os
import pathlib
import socketserver
import select
import socket
import subprocess
import threading
import time
from collections import defaultdict, deque
import numpy as np
import onnxruntime as ort

try:
    _LIBC = ctypes.CDLL("libc.so.6")
except OSError:
    _LIBC = None


def _mem_mb() -> dict:
    out = {}
    try:
        for line in pathlib.Path("/proc/self/status").read_text().splitlines():
            if line.startswith(("VmRSS:", "VmHWM:")):
                k, v = line.split(":", 1)
                out["rss_mb" if k == "VmRSS" else "hwm_mb"] = round(int(v.strip().split()[0]) / 1024.0, 1)
    except OSError:
        pass
    # cgroup includes the Node phonemizer, ffmpeg and native allocations.
    for key, name in (("memory.current", "container_mb"), ("memory.peak", "container_peak_mb")):
        try:
            out[name] = round(int(pathlib.Path('/sys/fs/cgroup', key).read_text()) / 1048576, 1)
        except (OSError, ValueError):
            pass
    try:
        cap = pathlib.Path('/sys/fs/cgroup/memory.max').read_text().strip()
        out['container_limit_mb'] = None if cap == 'max' else round(int(cap) / 1048576, 1)
        for row in pathlib.Path('/sys/fs/cgroup/memory.stat').read_text().splitlines():
            key, value = row.split()
            if key in ('file', 'anon', 'inactive_file', 'kernel'):
                out[key + '_mb'] = round(int(value) / 1048576, 1)
    except (OSError, ValueError):
        pass
    return out


def _malloc_trim() -> None:
    gc.collect()
    if _LIBC is not None and hasattr(_LIBC, "malloc_trim"):
        try:
            _LIBC.malloc_trim(0)
        except Exception:
            pass

# SHA-256 of a 256-bit random credential held only by the SQLite binding.
# A public fingerprint cannot authorize an upstream request.
EDGE_FINGERPRINT = "8279ba2e5df84a2614e522b0c80c8f3f44a13f99f94bec834ed7c0bb3d2141e7"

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
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-threads", "1",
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
    def __init__(self, daemon_path: str, eliaa_dir: str, on_demand: bool = False):
        self.lock = threading.Lock()
        self.seq = 0
        self.daemon_path = daemon_path
        self.eliaa_dir = eliaa_dir
        self.on_demand = on_demand
        self.proc = None
        if not on_demand:
            self._start()

    def _start(self):
        proc = subprocess.Popen(
            ["node", self.daemon_path, self.eliaa_dir],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        ready_line = proc.stdout.readline()
        if not ready_line or not json.loads(ready_line).get("ready"):
            proc.kill()
            proc.wait(timeout=5)
            raise RuntimeError(f"Phonemizer daemon failed to start: {ready_line!r}")
        self.proc = proc

    def phonemize(self, text: str, split: bool = True, max_phones: int = 508, first_max_phones: int = 0) -> list:
        with self.lock:
            self.seq += 1
            msg = {"id": self.seq, "text": text, "split": split, "maxPhones": max_phones}
            if first_max_phones:
                msg["firstMaxPhones"] = first_max_phones
            payload = json.dumps(msg, ensure_ascii=False)
            if self.on_demand:
                # Spawn transiently (~115 ms, ~58 MB) and exit BEFORE ONNX inference runs -> 0 MB overlap.
                proc = subprocess.Popen(
                    ["node", self.daemon_path, self.eliaa_dir],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    text=True,
                    encoding="utf-8",
                    bufsize=1,
                )
                try:
                    ready_line = proc.stdout.readline()
                    if not ready_line or not json.loads(ready_line).get("ready"):
                        raise RuntimeError(f"Phonemizer daemon failed to start: {ready_line!r}")
                    proc.stdin.write(payload + "\n")
                    proc.stdin.flush()
                    resp_line = proc.stdout.readline()
                    if not resp_line:
                        raise RuntimeError("Phonemizer daemon closed unexpectedly")
                    resp = json.loads(resp_line)
                    if not resp.get("ok"):
                        raise RuntimeError(resp.get("error", "phonemize error"))
                    return resp.get("units", [])
                finally:
                    try:
                        proc.stdin.close()
                    except Exception:
                        pass
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                        proc.wait(timeout=3)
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
                 daemon_path: str, eliaa_dir: str, threads: int = 4, bitrate: str = "32k",
                 low_mem: bool = False, max_phones: int = 508):
        self.threads = threads
        self.bitrate = bitrate
        self.low_mem = low_mem
        self.max_phones = max_phones
        self.model_label = "Eliaa (Sofelia-TTS-82M, FP16W-FP32 CPU low-mem)" if low_mem else "Eliaa (Sofelia-TTS-82M, ONNX FP32 CPU)"
        self.cfg = json.loads(pathlib.Path(config_path).read_text(encoding="utf-8"))
        self.vocab = self.cfg["vocab"]
        self.voice = np.fromfile(voice_path, dtype=np.float32).reshape(-1, 256)
        self.infer_lock = threading.Lock()
        so = ort.SessionOptions()
        so.intra_op_num_threads = threads
        so.inter_op_num_threads = 1
        so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        self.run_opts = ort.RunOptions()
        if low_mem:
            # Earlier measurements cover this process's RSS only. Full cgroup
            # memory, including the phonemizer and page cache, needs a live gate.
            so.enable_cpu_mem_arena = True
            so.add_session_config_entry("session.cpu_mem_arena_extend_strategy", "kSameAsRequested")
            self.run_opts.add_run_config_entry("memory.enable_memory_arena_shrinkage", "cpu:0")
            so.enable_mem_pattern = False
            so.enable_mem_reuse = True
            so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_DISABLE_ALL
        else:
            so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        t0 = time.perf_counter()
        self.sess = ort.InferenceSession(model_path, sess_options=so, providers=["CPUExecutionProvider"])
        if low_mem:
            # The session has read the weights. Release the duplicate page cache.
            try:
                with open(model_path, 'rb') as model:
                    os.posix_fadvise(model.fileno(), 0, 0, os.POSIX_FADV_DONTNEED)
            except (OSError, AttributeError):
                pass
            _malloc_trim()
        self.load_s = round(time.perf_counter() - t0, 3)
        self.phonemizer = PhonemizerClient(daemon_path, eliaa_dir, on_demand=low_mem)

    def synthesize_unit(self, phones: str, rate: float = 1.0):
        ids = [0] + [self.vocab[c] for c in phones if c in self.vocab] + [0]
        if len(ids) < 3 or len(phones) > 510:
            raise ValueError("Invalid phoneme sequence length")
        ref = self.voice[min(len(phones) - 1, self.voice.shape[0] - 1):min(len(phones), self.voice.shape[0])]
        speed = float(max(0.7, min(1.3, rate)))
        t0 = time.perf_counter()
        with self.infer_lock:
            raw = self.sess.run(None, {
                "input_ids": np.array([ids], dtype=np.int64),
                "ref_s": ref,
                "speed": np.array(speed, dtype=np.float32),
            }, run_options=self.run_opts)[0].squeeze().astype(np.float32)
            if self.low_mem:
                _malloc_trim()
        trimmed = normalize_peak(trim_silence(raw, 24000))
        dur_s = round(trimmed.size / 24000.0, 3)
        mp3 = encode_mp3(trimmed, 24000, self.bitrate)
        del raw, trimmed
        if self.low_mem:
            _malloc_trim()
        gen_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        return mp3, dur_s, gen_ms


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def make_handler(engine: EliaaEngine):
    slots = threading.BoundedSemaphore(1)
    generating = threading.Event()
    quota_lock = threading.Lock()
    recent_by_ip = defaultdict(deque)
    recent_all = deque()
    max_per_hour = int(os.environ.get('ELIAA_MAX_PER_IP_HOUR', '12'))
    max_total_hour = int(os.environ.get('ELIAA_MAX_TOTAL_HOUR', '120'))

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
                self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Wathiqa-Cacheable")
                if origin.startswith("http://127.0.0.1:") or origin.startswith("http://localhost:"):
                    self.send_header("Access-Control-Allow-Private-Network", "true")
                self.send_header("Access-Control-Max-Age", "600")

        def do_OPTIONS(self):
            self.send_response(204)
            self._cors()
            self.end_headers()

        def do_GET(self):
            if self.path.rstrip("/") == "/health":
                payload = {
                    "ok": True,
                    "model": engine.model_label,
                    "edge_required": True,
                    "busy": generating.is_set(),
                    "edge_configured": bool(EDGE_FINGERPRINT),
                    "mode": "low-mem-512mb" if engine.low_mem else "standard",
                    "max_phones": engine.max_phones,
                    "license": "Apache-2.0",
                    "load_s": engine.load_s,
                    "threads": engine.threads,
                    "sample_rate": 24000,
                    "bitrate": engine.bitrate,
                    "retention": "zero",
                }
                payload.update(_mem_mb())
                body = json.dumps(payload).encode("utf-8")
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
            # Origin is a browser hint, never a credential. Fail closed even
            # during the first deployment, restarts or secret rotation.
            supplied = self.headers.get_all('Authorization', [])
            token = supplied[0][7:] if len(supplied)==1 and supplied[0].startswith('Bearer ') else ''
            if len(token)!=64 or not hmac.compare_digest(hashlib.sha256(token.encode()).hexdigest(), EDGE_FINGERPRINT):
                self.send_response(403)
                self.end_headers()
                return
            self.connection.settimeout(15)
            if not slots.acquire(blocking=False):
                self.send_response(503)
                self.send_header('Retry-After', '10')
                self._cors()
                self.end_headers()
                return
            try:
                client = self.client_address[0]
                now = time.monotonic()
                with quota_lock:
                    if len(recent_by_ip) > 2048:
                        for address, visits in list(recent_by_ip.items()):
                            if not visits or visits[-1] < now - 3600:
                                del recent_by_ip[address]
                    per_ip = recent_by_ip[client]
                    while per_ip and per_ip[0] < now - 3600: per_ip.popleft()
                    while recent_all and recent_all[0] < now - 3600: recent_all.popleft()
                    if len(per_ip) >= max_per_hour or len(recent_all) >= max_total_hour:
                        self.send_response(429)
                        self.send_header('Retry-After', '3600')
                        self._cors()
                        self.end_headers()
                        return
                    per_ip.append(now)
                    recent_all.append(now)
                generating.set()
                self._speech()
            finally:
                generating.clear()
                slots.release()

        def _speech(self):
            mem = _mem_mb()
            # In cgroup v2, memory.peak and memory.current include reclaimable clean
            # file page cache (inactive_file). Gate on real non-reclaimable working set
            # (container_mb - inactive_file_mb) plus a safe floor so 512 MiB Free containers work safely.
            cap = mem.get('container_limit_mb') or 0
            cur = mem.get('container_mb', cap)
            reclaimable = mem.get('inactive_file_mb', 0.0)
            working_set = max(0.0, cur - reclaimable)
            if engine.low_mem and cap and (cap < 480 or working_set > cap - 110):
                self.send_response(503)
                self.send_header('Retry-After', '10')
                self._cors()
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
                if not math.isfinite(rate) or not 0.7 <= rate <= 1.3:
                    raise ValueError("Invalid rate")
                split = True
                first_max = int(os.environ.get("ELIAA_FIRST_MAX_PHONES", "68")) if engine.low_mem else 0
                units = engine.phonemizer.phonemize(text, split=split, max_phones=engine.max_phones, first_max_phones=first_max)
                if not units or len(units) > 80:
                    raise ValueError("No speakable Arabic units")
            except Exception as exc:
                body = json.dumps({"ok": False, "error": "invalid-request"}, ensure_ascii=False).encode("utf-8")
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
                deadline = time.monotonic() + 180
                for idx, u in enumerate(units):
                    if select.select([self.connection], [], [], 0)[0] and not self.connection.recv(1, socket.MSG_PEEK):
                        return
                    if time.monotonic() > deadline:
                        emit({"type": "error", "error": "time-limit"})
                        return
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
                    emit({"type": "error", "error": "synthesis-failed"})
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
    ap.add_argument("--low-mem", action="store_true", default=os.environ.get("ELIAA_LOW_MEM", "0") == "1")
    ap.add_argument("--max-phones", type=int, default=int(os.environ.get("ELIAA_MAX_PHONES", "508")))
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
        low_mem=args.low_mem,
        max_phones=args.max_phones,
    )
    print(f"Eliaa dynamic server ready on http://{args.host}:{args.port} (load={engine.load_s}s, threads={args.threads}, low_mem={args.low_mem}, max_phones={args.max_phones}, mem={_mem_mb()})", flush=True)
    with ThreadingHTTPServer((args.host, args.port), make_handler(engine)) as srv:
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
