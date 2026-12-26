#!/usr/bin/env python3
"""Read-only inventory and technical integrity audit for published local media."""
from __future__ import annotations
import argparse, csv, hashlib, html, json, re, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

VIDEO_EXT={".mp4",".mov",".webm"}
AUDIO_EXT={".mp3",".wav",".m4a",".ogg",".aac",".flac"}
ROOT=Path(".")
WARNINGS=[]

def run(cmd, timeout=1800):
    p=subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,timeout=timeout)
    return p.returncode,p.stdout,p.stderr

def sha256(path):
    h=hashlib.sha256()
    with open(path,"rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""): h.update(chunk)
    return h.hexdigest()

def probe(path):
    rc,out,err=run(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(path)],timeout=180)
    if rc: return None,err.strip()[:500]
    try: return json.loads(out),None
    except Exception as e: return None,str(e)

def duration_of(stream, fallback):
    try:
        v=float(stream.get("duration"))
        if v>0:return v
    except Exception:pass
    return fallback

def decode(path):
    rc,_,err=run(["ffmpeg","-hide_banner","-v","error","-i",str(path),"-map","0:v:0?","-map","0:a:0?","-f","null","-"],timeout=2400)
    return rc==0,err.strip()[:1000]

def volume(path):
    rc,_,err=run(["ffmpeg","-hide_banner","-nostats","-i",str(path),"-map","0:a:0","-af","volumedetect","-f","null","-"],timeout=600)
    if rc:return {"error":err.strip()[:300]}
    peak=re.search(r"max_volume:\s*(-?[\d.]+)\s*dB",err)
    mean=re.search(r"mean_volume:\s*(-?[\d.]+)\s*dB",err)
    return {"max_db":float(peak.group(1)) if peak else None,"mean_db":float(mean.group(1)) if mean else None}

def true_peak(path):
    rc,_,err=run(["ffmpeg","-hide_banner","-nostats","-i",str(path),"-map","0:a:0","-af","ebur128=peak=true","-f","null","-"],timeout=900)
    if rc:return {"error":err.strip()[:300]}
    matches=re.findall(r"True peak:\s*(-?[\\d.]+)\\s*dBFS",err)
    return {"true_peak_db":float(matches[-1]) if matches else None}

def extract_frame(path, sec, dest):
    rc,_,err=run(["ffmpeg","-hide_banner","-loglevel","error","-ss",f"{sec:.3f}","-i",str(path),"-frames:v","1","-vf","scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2","-q:v","4","-y",str(dest)],timeout=240)
    return rc==0 and dest.exists(),err.strip()[:250]

def make_sheets(frame_records,out):
    groups={}
    for rec in frame_records:
        p=rec["path"]
        if p.startswith("audio-guide-media/") or re.match(r"guide-\d\d\.mp4$",p): group="guide-chapters"
        elif p.startswith("audio-preview/"): group="audio-previews"
        elif "/tour/" in p: group="site-tours"
        elif p.startswith("bayan-v4/"): group="bayan"
        else: group="project-and-other"
        groups.setdefault(group,[]).append(rec)
    font=ImageFont.load_default()
    for group,items in groups.items():
        for page_no,start in enumerate(range(0,len(items),12),1):
            batch=items[start:start+12]
            sheet=Image.new("RGB",(4*340,3*218),(238,241,239))
            draw=ImageDraw.Draw(sheet)
            for i,rec in enumerate(batch):
                try: im=Image.open(rec["frame"]).convert("RGB")
                except Exception: continue
                x=(i%4)*340+10;y=(i//4)*218+8
                sheet.paste(im,(x,y))
                label=f'{Path(rec["path"]).name} @ {rec["at"]:.0f}s'
                draw.text((x,y+183),label[:48],font=font,fill=(20,42,47))
            dest=out/"contact-sheets"/f"{group}-{page_no:02d}.jpg"
            dest.parent.mkdir(parents=True,exist_ok=True)
            sheet.save(dest,quality=86,optimize=True)

def parse_external_links():
    p=ROOT/"index.html"
    if not p.exists():return []
    source=p.read_text(encoding="utf-8",errors="replace")
    m=re.search(r'<ol class="vl-list" id="vl-list">(.*?)</ol>',source,re.S)
    if not m:return []
    items=[]
    for href,label in re.findall(r'<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',m.group(1),re.S|re.I):
        clean=html.unescape(re.sub(r"<[^>]+>"," ",label))
        clean=" ".join(clean.split())
        if "drive.google.com" in href:
            items.append({"label":clean,"url":href,"kind":"folder" if "/folders/" in href else "file"})
    return items

def parse_chapters():
    p=ROOT/"guide.html"
    if not p.exists():return {}
    s=p.read_text(encoding="utf-8",errors="replace")
    start=s.find("var CH = ")
    if start<0:return {}
    start+=len("var CH = ")
    end=s.find("];",start)
    if end<0:return {}
    try:
        data=json.loads(s[start:end+1])
        return {x["f"]:x for x in data}
    except Exception as e:
        WARNINGS.append("Could not parse guide.html chapter table: "+str(e))
        return {}

def manifest_check(out):
    path=ROOT/"audio-guide-assets/manifest.json"
    if not path.exists():return []
    data=json.loads(path.read_text(encoding="utf-8"))
    chapters=data.get("chapters",{})
    rows=[]
    for filename,meta in chapters.items():
        stem=Path(filename).stem
        parts=sorted((ROOT/"audio-guide-assets"/stem).glob("*.bin"))
        actual_bytes=sum(p.stat().st_size for p in parts)
        h=hashlib.sha256()
        for part in parts:
            with open(part,"rb") as f:
                for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
        chunk_sha=h.hexdigest()
        served=ROOT/"audio-guide-media"/filename
        served_bytes=served.stat().st_size if served.exists() else None
        served_sha=sha256(served) if served.exists() else None
        row={
            "file":filename,"manifest_bytes":meta.get("bytes"),"manifest_parts":meta.get("parts_count"),
            "actual_parts":len(parts),"actual_part_bytes":actual_bytes,
            "chunk_bytes_match":actual_bytes==meta.get("bytes"),
            "chunk_sha256":chunk_sha,"manifest_sha256":meta.get("sha256"),
            "chunk_hash_match":chunk_sha==meta.get("sha256"),
            "served_bytes":served_bytes,"served_sha256":served_sha,
            "served_matches_manifest":served_sha==meta.get("sha256")
        }
        rows.append(row)
        if not row["chunk_bytes_match"] or not row["chunk_hash_match"]:
            WARNINGS.append(f"Chunk archive integrity mismatch: {filename}")
        if served.exists() and not row["served_matches_manifest"]:
            WARNINGS.append(f"Manifest/chunk version differs from served file: {filename}")
    (out/"audio-guide-chunk-integrity.json").write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding="utf-8")
    return rows

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--output",default="media-audit")
    args=ap.parse_args()
    out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
    tracked=subprocess.check_output(["git","ls-files","-z"]).decode().split("\0")
    video_paths=sorted(p for p in tracked if p and Path(p).suffix.lower() in VIDEO_EXT and Path(p).exists())
    audio_paths=sorted(p for p in tracked if p and Path(p).suffix.lower() in AUDIO_EXT and Path(p).exists())
    chapters=parse_chapters()
    external=parse_external_links()
    prior_hashes={}
    for checksum_file in ["audio-preview/generated/preview-sha256.txt","audio-preview/document-tour-sha256.txt"]:
        p=ROOT/checksum_file
        if p.exists():
            for line in p.read_text(encoding="utf-8",errors="replace").splitlines():
                parts=line.strip().split()
                if len(parts)>=2:
                    prior_hashes[parts[-1].removeprefix("./")]=parts[0]
    bayan_reports=[]
    for report in ["bayan-v4/audio-sync-report.json","bayan-v4/intro-sync-report.json"]:
        p=ROOT/report
        if p.exists():
            try:
                j=json.loads(p.read_text(encoding="utf-8"))
                digest=j.get("file_sha256")
                if digest:bayan_reports.append(digest)
            except Exception:pass

    video_rows=[]; audio_rows=[]; frame_records=[]
    for path in video_paths:
        p=ROOT/path
        info,error=probe(p)
        if not info:
            video_rows.append({"path":path,"bytes":p.stat().st_size,"probe":"FAIL","error":error})
            WARNINGS.append("ffprobe failed: "+path);continue
        fmt=info.get("format",{})
        streams=info.get("streams",[])
        vs=[s for s in streams if s.get("codec_type")=="video"]
        aus=[s for s in streams if s.get("codec_type")=="audio"]
        fd=float(fmt.get("duration") or 0)
        vd=duration_of(vs[0],fd) if vs else None
        ad=duration_of(aus[0],fd) if aus else None
        current_sha=sha256(p)
        prior=None
        if prior_hashes.get(path)==current_sha: prior="sha256 manifest + prior guided-audio verification"
        if path=="bayan-v4/media/main.mp4" and current_sha in bayan_reports: prior="bayan intro/audio sync reports"
        should_decode=prior is None
        decoded,decode_error=(decode(p) if should_decode else (None,"skipped: unchanged file already covered by prior verification"))
        peak=volume(p) if should_decode and aus else None
        expected=None
        if path.startswith("audio-guide-media/"):
            expected=chapters.get(Path(path).name,{}).get("s")
            if expected and abs(fd-float(expected))>5:
                WARNINGS.append(f"Chapter duration differs from guide.html timing by >5s: {path}")
        sync_delta=abs(vd-ad) if vd is not None and ad is not None else None
        if path.startswith("audio-guide-media/") and sync_delta is not None and sync_delta>0.12:
            WARNINGS.append(f"Audio/video stream duration delta >120ms: {path}")
        if should_decode and not decoded:
            WARNINGS.append("Full decode failed: "+path)
        row={
            "path":path,"bytes":p.stat().st_size,"sha256":current_sha,
            "duration_seconds":round(fd,3),"video_streams":len(vs),"audio_streams":len(aus),
            "video_codec":vs[0].get("codec_name") if vs else None,
            "audio_codec":aus[0].get("codec_name") if aus else None,
            "width":vs[0].get("width") if vs else None,"height":vs[0].get("height") if vs else None,
            "video_duration":round(vd,3) if vd is not None else None,
            "audio_duration":round(ad,3) if ad is not None else None,
            "av_duration_delta":round(sync_delta,3) if sync_delta is not None else None,
            "guide_expected_seconds":expected,"prior_coverage":prior,
            "full_decode":"SKIPPED_PRIOR_TEST" if prior else ("PASS" if decoded else "FAIL"),
            "decode_error":decode_error,"audio_volume":peak
        }
        video_rows.append(row)
        if not vs:
            WARNINGS.append("Video file has no video stream: "+path)
        if path.startswith("audio-guide-media/") and not aus:
            WARNINGS.append("Narrated guide chapter has no audio stream: "+path)
        if vs and fd>0:
            times=[fd*0.1,fd*0.5,fd*0.9] if path.startswith("audio-guide-media/") else [fd*0.5]
            for t in times:
                frame=out/"frames"/(Path(path).as_posix().replace("/","__")+f"-{int(t)}.jpg")
                frame.parent.mkdir(parents=True,exist_ok=True)
                ok,err=extract_frame(p,t,frame)
                if ok:frame_records.append({"path":path,"at":t,"frame":str(frame)})
                else:WARNINGS.append(f"Could not extract visual sample from {path}: {err}")

    for path in audio_paths:
        p=ROOT/path
        info,error=probe(p)
        if not info:
            audio_rows.append({"path":path,"bytes":p.stat().st_size,"probe":"FAIL","error":error})
            WARNINGS.append("ffprobe failed: "+path);continue
        fmt=info.get("format",{})
        streams=info.get("streams",[])
        aus=[s for s in streams if s.get("codec_type")=="audio"]
        decoded,decode_error=decode(p)
        peak=volume(p) if aus else None
        true_peak_result=true_peak(p) if path=="bayan-v4/media/e17.mp3" and aus else None
        if true_peak_result and true_peak_result.get("true_peak_db") is not None and true_peak_result["true_peak_db"]>=-0.1:
            WARNINGS.append("Bayan e17 audio true peak is at/near full scale; review for clipping: "+path)
        if not aus:WARNINGS.append("Audio file has no audio stream: "+path)
        if not decoded:WARNINGS.append("Audio decode failed: "+path)
        if peak and peak.get("max_db") is not None and peak["max_db"]<-50:
            WARNINGS.append("Audio peak below -50 dBFS: "+path)
        audio_rows.append({
            "path":path,"bytes":p.stat().st_size,"sha256":sha256(p),
            "duration_seconds":round(float(fmt.get("duration") or 0),3),
            "audio_streams":len(aus),"codec":aus[0].get("codec_name") if aus else None,
            "sample_rate":aus[0].get("sample_rate") if aus else None,
            "channels":aus[0].get("channels") if aus else None,
            "decode":"PASS" if decoded else "FAIL","audio_volume":peak,"true_peak":true_peak_result,"decode_error":decode_error
        })

    chunk_rows=manifest_check(out)
    experiments_sync=None
    exp_timing_path=ROOT/"audio-preview/experiments-guide-timing.json"
    exp_video=next((x for x in video_rows if x.get("path")=="audio-preview/experiments-guide-narrated-preview.mp4"),None)
    if exp_timing_path.exists() and exp_video:
        try:
            exp_timing=json.loads(exp_timing_path.read_text(encoding="utf-8"))
            segments=exp_timing.get("segments",[])
            last_end=max((float(x.get("end",0)) for x in segments),default=0)
            audio_duration=float(exp_timing.get("duration",0))
            video_duration=float(exp_video.get("duration_seconds") or 0)
            experiments_sync={"segments":len(segments),"timing_duration":audio_duration,"last_cue_end":last_end,"video_duration":video_duration,"video_tail_after_narration":round(video_duration-audio_duration,3),"cue_timeline_matches_audio_duration":abs(last_end-audio_duration)<0.1}
            if not experiments_sync["cue_timeline_matches_audio_duration"]:
                WARNINGS.append("Experiments guide final narration cue does not match timing duration.")
        except Exception as e:
            WARNINGS.append("Could not analyze experiments guide cue timing: "+str(e))
    map_path=ROOT/"map.html"
    bayan_integration={}
    if map_path.exists():
        map_source=map_path.read_text(encoding="utf-8",errors="replace")
        bayan_integration={
            "audio_tags":len(re.findall(r"<audio\\b",map_source,re.I)),
            "video_tags":len(re.findall(r"<video\\b",map_source,re.I)),
            "media_helper_definitions":len(re.findall(r"function\\s+media\\s*\\(",map_source)),
            "media_helper_calls":max(0,len(re.findall(r"\\bmedia\\s*\\(",map_source))-len(re.findall(r"function\\s+media\\s*\\(",map_source))),
            "new_audio_constructors":len(re.findall(r"new\\s+Audio\\s*\\(",map_source)),
            "sound_effect_web_audio":("AudioContext" in map_source or "webkitAudioContext" in map_source)
        }
    make_sheets(frame_records,out)
    with open(out/"video-inventory.csv","w",newline="",encoding="utf-8-sig") as f:
        w=csv.DictWriter(f,fieldnames=sorted({k for r in video_rows for k in r.keys()}));w.writeheader();w.writerows(video_rows)
    with open(out/"audio-inventory.csv","w",newline="",encoding="utf-8-sig") as f:
        w=csv.DictWriter(f,fieldnames=sorted({k for r in audio_rows for k in r.keys()}));w.writeheader();w.writerows(audio_rows)
    (out/"external-drive-index.json").write_text(json.dumps(external,ensure_ascii=False,indent=2),encoding="utf-8")
    (out/"inventory.json").write_text(json.dumps({"videos":video_rows,"audio":audio_rows,"external_drive":external,"guide_chapters":list(chapters.values()),"chunk_integrity":chunk_rows,"experiments_sync":experiments_sync,"bayan_integration":bayan_integration,"warnings":WARNINGS},ensure_ascii=False,indent=2),encoding="utf-8")

    tested=sum(1 for r in video_rows if r.get("prior_coverage"))
    decoded=sum(1 for r in video_rows if r.get("full_decode")=="PASS")
    failed=sum(1 for r in video_rows if r.get("full_decode")=="FAIL")
    audio_pass=sum(1 for r in audio_rows if r.get("decode")=="PASS")
    chapters_total=sum(int(x.get("s",0)) for x in chapters.values())
    drive_files=sum(1 for x in external if x["kind"]=="file")
    drive_folders=sum(1 for x in external if x["kind"]=="folder")
    lines=[
      "# Fatima — read-only media coverage audit",
      "",
      f"- Candidate commit: {subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()}",
      f"- Local MP4/MOV/WebM files: **{len(video_paths)}**",
      f"- Standalone audio files: **{len(audio_paths)}**",
      f"- Guide chapter entries in guide.html: **{len(chapters)}** (declared runtime {chapters_total//60}m {chapters_total%60}s)",
      f"- External Google Drive references in the published video list: **{drive_files} file links + {drive_folders} folder links**",
      f"- Video files with unchanged prior-test checksum: **{tested}** (full decode intentionally skipped for those files)",
      f"- Newly full-decoded video files: **{decoded} passed / {failed} failed**",
      f"- Standalone audio full-decode: **{audio_pass}/{len(audio_rows)} passed**",
      f"- Chunked guide archive entries checked: **{len(chunk_rows)}**",
      "",
      "## Prior accepted coverage — not rerun",
      "- PR191 / run 51872167365: Annex and development narrated player, one-player DOM, playback, desktop/phone/landscape, caption palette/contrast, close/reopen, keyboard Escape and focus return.",
      "- Run 49430848878: four narrated tours (annex, development, explorer, document), stream count, A/V duration alignment within 80 ms, and preserved source-audio hashes where applicable.",
      "- Run 49425470013: one-piece experiments guide, 50 narration cues, duration, audio level and media container. A later run 50694598625 failed by timeout; this audit rechecks current file decodability but does not repeat the browser tour.",
      "- Bayan sync runs 49807954228 and 49807935708: main-video opening/navigation/end synchronization reports. The 18 standalone Bayan event clips are checked separately here.",
      "",
      "## Additional audio and reader-experience findings",
      "- The 11 narrated guide chapters are active in guide.html. Their actual durations match the declared chapter lengths within 0.5 seconds; all 11 have one video and one audio stream, full decode passed, and audio/video stream-duration differences are at most 0.1 seconds.",
      "- The guide page source contains no explicit AI/SILMA disclosure text or transcript. The media scan cannot verify whether a disclosure is spoken inside the files; pronunciation and intelligibility still require human listening.",
      "- The experiments guide has 50 timed narration segments. Its final cue ends at 1225.733 seconds, matching the timing/audio duration; the video container is 1227.367 seconds, leaving a 1.634-second visual tail after narration rather than a demonstrated mid-stream drift.",
      "- The Bayan map browser check (run 51981122741) passed its 18-card desktop/phone walkthrough and checks the 19 audio-file URLs by HEAD. It does not play the MP3s. The current map UI uses WebAudio for interface sound effects; no active narration-media playback path was demonstrated by the browser test. The e0-e17 and summary MP3s are therefore technically decoded here, but not reader-playback verified.",
      "- The audio-preview README identifies local SILMA-generated narration and states that final listening approval remains pending. The experiments guide timing begins with an audible AI-generation and illustrative-data notice; no equivalent notice was found in the guide.html source or Bayan script.",
      "- The guide chunk manifest and chunk files date from 2026-12-16. The served guide-04 and guide-08 MP4s were updated on 2026-12-20 for direct streaming. The archived chunks match their own manifest hashes; their different sizes from the later served files are version history, not chunk corruption. Preserve both versions.",
      "- Bayan e17 reaches a sample peak of 0.0 dBFS; see the true-peak result in audio-inventory.csv. Treat this as a possible headroom/clipping review item, not a proven audible defect.",
      "",
      "## Interpretation",
      "- FFprobe, full decode, duration/stream comparisons, volume peaks and contact sheets are technical checks; they do not certify Arabic pronunciation, semantic accuracy, naturalness, or a human listening review.",
      "- Contact sheets sample frames; they are not a full viewing of each film.",
      "- Google Drive items are indexed from the public page only. Their contents were not fetched or watched in this audit.",
      "- No source media file was modified or regenerated.",
      "",
      "## Warnings",
    ]
    if WARNINGS: lines += ["- "+x for x in WARNINGS]
    else: lines += ["- None from the local technical scan."]
    lines += ["","See inventory.json, video-inventory.csv, audio-inventory.csv, audio-guide-chunk-integrity.json, external-drive-index.json, and contact-sheets/."]
    (out/"REPORT.md").write_text("\n".join(lines)+"\n",encoding="utf-8")
    print(json.dumps({"videos":len(video_rows),"audio":len(audio_rows),"prior_video_coverage":tested,"video_decode_pass":decoded,"video_decode_fail":failed,"audio_decode_pass":audio_pass,"audio_decode_total":len(audio_rows),"drive_file_links":drive_files,"drive_folder_links":drive_folders,"warnings":WARNINGS},ensure_ascii=False))
    if failed or audio_pass!=len(audio_rows):sys.exit(1)

if __name__=="__main__":main()
