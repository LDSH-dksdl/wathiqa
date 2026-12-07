import asyncio, json, pathlib, subprocess
import edge_tts

base = pathlib.Path('observatory/tour')
base.mkdir(parents=True, exist_ok=True)
texts = json.loads((base / 'narration.json').read_text(encoding='utf-8'))

async def main():
    lengths = []
    for i, text in enumerate(texts):
        dest = base / f'voice-{i+1:02}.mp3'
        await edge_tts.Communicate(text, 'ar-EG-SalmaNeural', rate='+5%').save(str(dest))
        if dest.stat().st_size < 1000:
            raise RuntimeError(f'No spoken audio for scene {i+1}')
        length = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(dest)]))
        lengths.append(round(length,2))
    (base / 'voice-durations.json').write_text(json.dumps(lengths), encoding='utf-8')
    print('VOICE', lengths)

asyncio.run(main())
