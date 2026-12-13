"""Extend chapter holds in an existing tour so natural narration can finish."""
import json
import subprocess
import sys
from pathlib import Path

src, timings_path, tour, output = sys.argv[1:]
rows = json.loads(Path(timings_path).read_text(encoding="utf-8"))["tours"][tour]["segments"]
base = {
    "development": [0.94, 15.32, 34.45, 52.71, 70.56, 89.88, 106.3, 123.45, 140.15],
    "explorer": [0, 10.52, 23.08, 36.96, 57.44, 67.84, 76.28, 86.92, 98.16],
}[tour]
duration = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", src], text=True))
assert len(rows) == len(base), (tour, len(rows), len(base))
boundaries = [0.0, *base, duration]
new_actions = [float(r["action"]) for r in rows]
extra = [0.0] * (len(boundaries) - 1)
# Preserve the initial lead-in. Each held frame extends the preceding scene
# until the next original interaction can occur at its shifted natural time.
for i in range(len(rows) - 1):
    old_span = base[i + 1] - base[i]
    new_span = new_actions[i + 1] - new_actions[i]
    extra[i + 1] = max(0.0, new_span - old_span)
carry = sum(extra)
desired_end = max(duration + carry, float(rows[-1]["end"]) + 0.25)
extra[-1] += desired_end - (duration + carry)

filters = []
labels = []
for i, (start, end) in enumerate(zip(boundaries, boundaries[1:])):
    label = f"v{i}"
    filters.append(f"[0:v]trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration={extra[i]:.3f}[{label}]")
    labels.append(f"[{label}]")
filters.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=0[vout]")
subprocess.run(["ffmpeg", "-y", "-i", src, "-filter_complex", ";".join(filters), "-map", "[vout]", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", output], check=True)
print(f"{tour}: inserted scene holds {extra}; video length target {desired_end:.2f}s")
