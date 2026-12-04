import argparse, hashlib, json
from pathlib import Path
from html.parser import HTMLParser

MAX_BYTES = 64 * 1024 * 1024
ROOT = Path.cwd().resolve()
class Links(HTMLParser):
    def __init__(self, label, href):
        super().__init__()
        self.label, self.href = label, href
        self.current = None
        self.count = 0
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.current = (dict(attrs).get("href"), [])
    def handle_data(self, data):
        if self.current is not None:
            self.current[1].append(data)
    def handle_endtag(self, tag):
        if tag == "a" and self.current is not None:
            href, parts = self.current
            if href == self.href and " ".join("".join(parts).split()) == self.label:
                self.count += 1
            self.current = None

def inspect(path, label, href):
    p = (ROOT / path).resolve()
    if not p.is_relative_to(ROOT) or not p.is_file() or p.suffix != ".html":
        raise ValueError("invalid input path")
    if p.stat().st_size > MAX_BYTES:
        raise ValueError("file exceeds limit")
    data = p.read_bytes()
    parser = Links(label, href)
    parser.feed(data.decode("utf-8"))
    parser.close()
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "matches": parser.count, "expected": 1, "pass": parser.count == 1}

if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--path", required=True)
    a.add_argument("--label", required=True)
    a.add_argument("--href", required=True)
    args = a.parse_args()
    result = inspect(args.path, args.label, args.href)
    print("BARQ_RESULT " + json.dumps(result, separators=(",", ":")))
    raise SystemExit(0 if result["pass"] else 1)
