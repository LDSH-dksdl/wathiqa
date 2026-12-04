"""Strict byte-level candidate generation; never overwrite source."""
import argparse
import hashlib
import json
from pathlib import Path
import tempfile

MAX_BYTES = 64 * 1024 * 1024
MAX_EDIT = 4096

def candidate(data, old, new, expected_sha):
    if len(data) > MAX_BYTES or not old or len(old) > MAX_EDIT or len(new) > MAX_EDIT or old == new:
        raise ValueError("invalid edit bounds")
    if hashlib.sha256(data).hexdigest() != expected_sha:
        raise ValueError("stale source fingerprint")
    pos = data.find(old)
    if pos < 0 or data.find(old, pos + 1) >= 0:
        raise ValueError("expected exactly one occurrence")
    out = data[:pos] + new + data[pos + len(old):]
    if len(out) > MAX_BYTES:
        raise ValueError("candidate exceeds limit")
    assert out[:pos] == data[:pos]
    assert out[pos + len(new):] == data[pos + len(old):]
    return out, {"before_sha256": expected_sha,
                 "after_sha256": hashlib.sha256(out).hexdigest(),
                 "before_bytes": len(data), "after_bytes": len(out),
                 "replacements": 1}

def main():
    a = argparse.ArgumentParser()
    a.add_argument("--path", required=True)
    a.add_argument("--sha256", required=True)
    a.add_argument("--old", required=True)
    a.add_argument("--new", required=True)
    args = a.parse_args()
    root = Path.cwd().resolve()
    p = (root / args.path).resolve()
    if not p.is_relative_to(root) or not p.is_file() or p.suffix not in {".html", ".md", ".txt"}:
        raise ValueError("invalid source")
    if p.stat().st_size > MAX_BYTES:
        raise ValueError("source exceeds limit")
    out, report = candidate(p.read_bytes(), args.old.encode(), args.new.encode(), args.sha256)
    with tempfile.NamedTemporaryFile(prefix="barq-candidate-", delete=False) as f:
        f.write(out)
        report["candidate_path"] = f.name
    print("BARQ_RESULT " + json.dumps(report, separators=(",", ":")))

if __name__ == "__main__":
    try:
        main()
    except ValueError as exc:
        raise SystemExit(str(exc))
