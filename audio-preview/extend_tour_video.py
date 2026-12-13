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
has_leadin = base[0] > 0
boundaries = ([0.0] if has_leadin else []) + base + [duration]
new_actions = [float(r["action"]) for r in rows]
extra = [0.0] * (len(boundaries) - 1)
# Preserve the initial lead-in. Each held frame extends the preceding scene
# until the next original interaction can occur at its shifted natural time.
for i in range(len(rows) - 1):
    old_span = base[i + 1] - base[i]
    new_span = new_actions[i + 1] - new_actions[i]
    extra[i + (1 if has_leadin else 0)] = max(0.0, new_span - old_span)
carry = sum(extra)
desired_end = max(duration + carry, float(rows[-1]["end"]) + 0.25)
extra[-1] += desired_end - (duration + carry)

work = Path(output).parent / "extended-segments"
work.mkdir(exist_ok=True)
segment_files = []
for i, (start, end) in enumerate(zip(boundaries, boundaries[1:])):
    segment = work / f"{tour}-{i:02d}.mp4"
    filt = f"trim=start={start:.3f}:end={end:.3f},setpts=PTS-STARTPTS,fps=25,tpad=stop_mode=clone:stop_duration={extra[i]:.3f}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", filt, "-an", "-fps_mode", "passthrough", "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000", str(segment)], check=True)
    segment_files.append(segment)
manifest = work / f"{tour}-concat.txt"
manifest.write_text("\n".join(f"file '{p.resolve()}'" for p in segment_files) + "\n")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(manifest), "-c", "copy", output], check=True)
actual = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", output], text=True))
if actual < desired_end - 0.1:
    raise RuntimeError(f"{tour}: extension lost during encoding ({actual:.2f}s < {desired_end:.2f}s)")
print(f"{tour}: inserted scene holds {extra}; video length target {desired_end:.2f}s")
