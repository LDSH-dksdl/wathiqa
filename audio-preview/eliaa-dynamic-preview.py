"""Private local preview server for Eliaa freeform speech. No prompt logging."""
import io
import json
import os
import re
import sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
import wave

import numpy as np
import torch
from kokoro import KModel
from misaki import espeak

ROOT = Path(__file__).resolve().parents[1]
MODEL_DIR = Path(os.environ.get("SOFELIA_MODEL_DIR", "/tmp/eliaa-model"))
sys.path.insert(0,str(MODEL_DIR))
HOST = os.environ.get("ELIAA_PREVIEW_HOST", "0.0.0.0")
PORT = int(os.environ.get("ELIAA_PREVIEW_PORT", "3000"))
LIMIT = 1600
RATE = 24000
lock = threading.Lock()
request_lock = threading.Lock()
active_requests = {}
cancelled_total = 0
model = voice = phonemize = None


def load_model():
    global model, voice, phonemize
    if model is not None:
        return
    from sofelia_frontend import text_to_phonemes
    from pathlib import Path
    import hashlib
    expected = {
        "kokoro_sofelia_82M.pth": "1c71009bc5390634b6ceff6009bb8f2ba47530d39c489914f37dff99576655c3",
        "voices/eliaa.pt": "6c37b9d77b5b7439cabe50e60417cc590c2190b0859933ebf2daa60ee9a94546",
    }
    for name, digest in expected.items():
        path=MODEL_DIR/name
        if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
            raise RuntimeError("Sofelia asset fingerprint mismatch")
    torch.set_num_threads(min(4, os.cpu_count() or 1))
    model = KModel(repo_id="hexgrad/Kokoro-82M", config=str(MODEL_DIR/"config.json"),
                   model=str(MODEL_DIR/"kokoro_sofelia_82M.pth")).to("cpu").eval()
    voice = torch.load(MODEL_DIR/"voices/eliaa.pt", map_location="cpu", weights_only=True)
    g2p = espeak.EspeakG2P(language="ar")
    phonemize = lambda text: text_to_phonemes(text, g2p)


def generate(text, speed, request_id, cancel_event):
    phrases=[]
    for phrase in re.split(r"(?<=[.!?؟؛])\s*", text):
        phrase=phrase.strip()
        while phrase:
            words=phrase.split()
            if not words: break
            take=min(len(words),22)
            while take and len(phonemize(" ".join(words[:take])))>510:take-=1
            if not take:raise ValueError("Speech segment too long")
            phrases.append(phonemize(" ".join(words[:take])))
            phrase=" ".join(words[take:])
    chunks=[]
    with torch.inference_mode():
        for index, phones in enumerate(phrases):
            if cancel_event.is_set():
                raise InterruptedError("Synthesis cancelled")
            with request_lock:
                state=active_requests.get(request_id)
                if state is None or state["cancel"].is_set():
                    raise InterruptedError("Synthesis cancelled")
                state["done"]=index
                state["total"]=len(phrases)
            chunks.append(model(phones,voice[len(phones)-1],speed,return_output=False).cpu().numpy().reshape(-1))
        if cancel_event.is_set():
            raise InterruptedError("Synthesis cancelled")
    samples=np.concatenate([np.concatenate((chunk,np.zeros(RATE//8,dtype=np.float32))) for chunk in chunks])
    stream=io.BytesIO()
    with wave.open(stream,"wb") as out:
        out.setnchannels(1);out.setsampwidth(2);out.setframerate(RATE)
        out.writeframes((np.clip(samples,-1,1)*32767).astype("<i2").tobytes())
    return stream.getvalue()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path=="/__eliaa/status":
            with request_lock:
                active=[{"segments_done":item["done"],"segments_total":item["total"]} for item in active_requests.values()]
                cancelled=cancelled_total
            body=json.dumps({"ready":model is not None,"voice":"Eliaa","scope":"local preview","active_synthesis":active,"cancelled_total":cancelled}).encode()
            self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body);return
        return super().do_GET()
    def do_POST(self):
        if self.path not in ("/__eliaa/speech","/__eliaa/cancel"):self.send_error(404);return
        if self.headers.get_content_type()!="application/json":self.send_error(415);return
        size=int(self.headers.get("Content-Length","0"))
        if not 1<=size<=10000:self.send_error(413);return
        registered=False
        try:
            payload=json.loads(self.rfile.read(size))
            request_id=str(payload.get("requestId", ""))
            if not re.fullmatch(r"[a-f0-9-]{36}",request_id):raise ValueError
            if self.path=="/__eliaa/cancel":
                global cancelled_total
                with request_lock:
                    state=active_requests.get(request_id)
                    if state:
                        state["cancel"].set()
                        cancelled_total+=1
                body=json.dumps({"cancelled":bool(state)}).encode()
                self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body);return
            text=payload["text"]
            speed=float(payload.get("rate",1))
            if not isinstance(text,str) or not text.strip() or len(text)>LIMIT or speed not in (.82,1,1.12):raise ValueError
            cancel_event=threading.Event()
            with request_lock:
                active_requests[request_id]={"cancel":cancel_event,"done":0,"total":None}
                registered=True
            with lock:
                load_model();wav=generate(text,speed,request_id,cancel_event)
        except InterruptedError:
            self.send_response(409);self.send_header("Cache-Control","no-store");self.send_header("Content-Length","0");self.end_headers();return
        except Exception:
            self.send_error(422,"Local Eliaa synthesis failed");return
        finally:
            if registered:
                with request_lock:active_requests.pop(request_id,None)
        self.send_response(200);self.send_header("Content-Type","audio/wav");self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(wav)));self.end_headers()
        try:self.wfile.write(wav)
        except BrokenPipeError:pass


if __name__=="__main__":
    print(f"Loading verified Eliaa locally. Preview http://127.0.0.1:{PORT}/",flush=True)
    load_model()
    ThreadingHTTPServer((HOST,PORT),Handler).serve_forever()
