"""Strict JSON task protocol for the experimental BARQ engine."""
import json
import re
import hashlib
from pathlib import Path
from barq_engine import inspect
from barq_candidate import candidate, MAX_BYTES

MAX_TASK_BYTES = 16384
ROOT = Path.cwd().resolve()
OPS = {"inspect_link", "candidate_replace"}

def unique_object(pairs):
    out = {}
    for k,v in pairs:
        if k in out:
            raise ValueError("duplicate task field")
        out[k] = v
    return out

def parse_task(raw):
    if len(raw) > MAX_TASK_BYTES:
        raise ValueError("task exceeds limit")
    t = json.loads(raw, object_pairs_hook=unique_object)
    if not isinstance(t, dict) or type(t.get("version")) is not int or t["version"] != 1:
        raise ValueError("unsupported task version")
    op = t.get("operation")
    if not isinstance(op, str) or op not in OPS:
        raise ValueError("unsupported operation")
    required = {"version","task_id","operation","path"} | ({"label","href"} if op == "inspect_link" else {"sha256","old","new"})
    if set(t) != required:
        raise ValueError("invalid task fields")
    if any(not isinstance(t[k],str) for k in required - {"version"}):
        raise ValueError("invalid field type")
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}",t["task_id"]):
        raise ValueError("invalid task id")
    path = t["path"]
    p = Path(path)
    if p.is_absolute() or "\\" in path or ".." in p.parts or any(x.startswith(".") for x in p.parts):
        raise ValueError("invalid path")
    if op == "inspect_link":
        if p.suffix != ".html" or not all(0 < len(t[k]) <= 4096 for k in ("label","href")):
            raise ValueError("invalid inspection")
    else:
        if p.suffix not in {".html",".md",".txt"} or not re.fullmatch(r"[a-f0-9]{64}",t["sha256"]):
            raise ValueError("invalid replacement")
        if not 0 < len(t["old"].encode()) <= 4096 or len(t["new"].encode()) > 4096:
            raise ValueError("invalid edit bounds")
    return t

def execute(t):
    p = (ROOT / t["path"]).resolve()
    if not p.is_relative_to(ROOT) or not p.is_file() or p.stat().st_size > MAX_BYTES:
        raise ValueError("invalid source")
    if t["operation"] == "inspect_link":
        result = inspect(t["path"],t["label"],t["href"])
    else:
        _, result = candidate(p.read_bytes(),t["old"].encode(),t["new"].encode(),t["sha256"])
        result["pass"] = True
        result["mode"] = "preview_only"
    return {"version":1,"task_id":t["task_id"],"operation":t["operation"],**result}

if __name__ == "__main__":
    import sys
    try:
        report = execute(parse_task(sys.stdin.buffer.read(MAX_TASK_BYTES+1)))
        print("BARQ_RESULT " + json.dumps(report,separators=(",",":")))
        raise SystemExit(0 if report["pass"] else 1)
    except (ValueError, OSError, UnicodeError):
        print('BARQ_RESULT {"version":1,"pass":false,"error":"task_rejected"}')
        raise SystemExit(1)
