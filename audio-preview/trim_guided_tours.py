"""Trim only the picture streams of the published narrated previews to the existing speech tracks."""
import hashlib
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

FILES = {
    "annex": ("audio-preview/annex-narrated-preview.mp4", 1),
    "development": ("audio-preview/development-narrated-preview.mp4", 2),
    "explorer": ("audio-preview/explorer-narrated-preview.mp4", 2),
    "document": ("audio-preview/document-tour-narrated-preview.mp4", 1),
}

def probe(path):
    return json.loads(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)],
        text=True,
    ))

def stream_hash(path, index):
    return subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-map", f"0:a:{index}",
         "-f", "hash", "-hash", "sha256", "-"],
        text=True,
    ).strip()

def stream_duration(stream, fallback):
    value = stream.get("duration")
    if value not in (None, "", "N/A"):
        return float(value)
    return float(fallback)

with tempfile.TemporaryDirectory(prefix="wathiqa-tour-trim-") as temp_dir:
    for name, (relative_path, expected_audio_tracks) in FILES.items():
        path = Path(relative_path)
        before = probe(path)
        videos = [s for s in before["streams"] if s["codec_type"] == "video"]
        audios = [s for s in before["streams"] if s["codec_type"] == "audio"]
        assert len(videos) == 1 and len(audios) == expected_audio_tracks, (name, len(videos), len(audios))
        target = stream_duration(audios[0], before["format"]["duration"])
        hashes = [stream_hash(path, i) for i in range(len(audios))]
        current_video_duration = float(videos[0].get("duration", 0))
        if abs(current_video_duration - target) <= 0.08:
            assert [stream_hash(path, i) for i in range(len(audios))] == hashes, name
            print(f"{name}: already aligned, video={current_video_duration:.3f}s, narration={target:.3f}s; audio preserved")
            continue
        output = Path(temp_dir) / f"{name}-trimmed.mp4"
        filters = f"trim=duration={target:.6f},setpts=PTS-STARTPTS,fps=25"
        args = [
            "ffmpeg", "-v", "error", "-y", "-i", str(path),
            "-map", "0:v:0",
        ]
        for i in range(len(audios)):
            args.extend(["-map", f"0:a:{i}"])
        args.extend([
            "-vf", filters, "-t", f"{target:.6f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
            "-c:a", "copy", "-map_metadata", "0", "-map_chapters", "0",
            "-movflags", "+faststart", str(output),
        ])
        subprocess.run(args, check=True)
        after = probe(output)
        videos_after = [s for s in after["streams"] if s["codec_type"] == "video"]
        audios_after = [s for s in after["streams"] if s["codec_type"] == "audio"]
        assert len(videos_after) == 1 and len(audios_after) == expected_audio_tracks, name
        video_duration = float(videos_after[0]["duration"])
        speech_duration = stream_duration(audios_after[0], after["format"]["duration"])
        assert abs(video_duration - speech_duration) <= 0.08, (name, video_duration, speech_duration)
        assert [stream_hash(output, i) for i in range(len(audios_after))] == hashes, name + " audio stream changed"
        shutil.move(output, path)
        print(f"{name}: video={video_duration:.3f}s, narration={speech_duration:.3f}s, delta={video_duration-speech_duration:+.3f}s; audio preserved")

def update_sha_file(sha_path, targets):
    lines = Path(sha_path).read_text(encoding="utf-8").splitlines()
    by_path = {}
    for rel in targets:
        by_path[rel] = hashlib.sha256(Path(rel).read_bytes()).hexdigest()
    updated = []
    for line in lines:
        parts = line.split(maxsplit=1)
        if len(parts) == 2 and parts[1] in by_path:
            updated.append(f"{by_path[parts[1]]}  {parts[1]}")
            del by_path[parts[1]]
        else:
            updated.append(line)
    if by_path:
        updated.extend(f"{digest}  {rel}" for rel, digest in by_path.items())
    Path(sha_path).write_text("\n".join(updated) + "\n", encoding="utf-8")

update_sha_file(
    "audio-preview/generated/preview-sha256.txt",
    [FILES[name][0] for name in ("annex", "development", "explorer", "document")],
)
update_sha_file(
    "audio-preview/document-tour-sha256.txt",
    [FILES["document"][0]],
)
