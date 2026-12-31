"""Render the official reader companion's fixed cues with Sofelia 82M / Eliaa."""

import os
import re
import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from kokoro import KModel
from misaki import espeak
import sys

ROOT = Path(__file__).resolve().parents[1]
MODEL = Path(os.environ.get('SOFELIA_MODEL_DIR', '/workspace/models/Sofelia-TTS-82M'))
READER = ROOT / 'assets/site/companion.js'
OUTPUT = Path(os.environ.get('ELIAA_OUTPUT_DIR', '/workspace/scratch/eliaa-audio'))
sys.path.insert(0, str(MODEL))
from sofelia_frontend import text_to_phonemes

route_to_cue = {
    '#idea': 'idea', '#full': 'full', '#short': 'short',
    '#sec-12': 'bundles', '#sec-13': 'roles',
    'explore.html': 'explore', 'annex/': 'annex',
    'observatory/': 'monitor', '#decision': 'decision',
    'references/': 'references', '#wq-kb-fab': 'sources',
    'national-readiness/lab.html': 'lab',
}
special = {
    'choice': 'اختر طريق القراءة الذي يناسب وقتك: الفكرة في صفحة، أو المسار القصير، أو الوثيقة كاملة.',
    'assistant': 'إن احتجت إلى جواب أوسع، راجع مسودة سؤالك قبل نقلها إلى المساعد.',
    'summary': 'دوّنت خلاصتك. قارنها بالنص، ثم اختر ما تحتاج إلى مراجعته.',
    'clarify': 'هل تخبرني بما قرأته أو فهمته حتى أقترح خطوة مناسبة؟',
    'back': 'لنعد إلى آخر موضع في رحلتك، وتابع القراءة من هناك.',
    'review': 'لنراجع هذه الخطوة. ما الذي بقي غير واضح لك؟',
    'continue': 'تابع القراءة بالوتيرة التي تناسبك، ثم أخبرني بما فهمته.',
}

source = READER.read_text()
texts = {}
for route, cue in route_to_cue.items():
    pattern = re.compile(r"^\s*'" + re.escape(route) + r"':\['([^']+)'\s*,\s*'([^']+)'\]", re.M)
    match = pattern.search(source)
    if not match:
        raise RuntimeError(f'Missing official route text: {route}')
    texts[cue] = ' '.join(match.groups())
texts.update(special)

OUTPUT.mkdir(parents=True, exist_ok=True)
torch.set_num_threads(4)
model = KModel(repo_id='hexgrad/Kokoro-82M', config=str(MODEL / 'config.json'),
               model=str(MODEL / 'kokoro_sofelia_82M.pth')).to('cpu').eval()
voice = torch.load(MODEL / 'voices/eliaa.pt', map_location='cpu', weights_only=True)
g2p = espeak.EspeakG2P(language='ar')

for cue, text in texts.items():
    pieces = []
    for chunk in [c.strip() for c in re.split(r'(?<=[.!؟?:])\s+', text) if c.strip()]:
        phonemes = text_to_phonemes(chunk, g2p)
        if not phonemes or len(phonemes) > 510:
            raise RuntimeError(f'Invalid phonemes for {cue}: {len(phonemes)}')
        with torch.no_grad():
            audio = model(phonemes, voice[len(phonemes) - 1], 1.0, return_output=False)
        pieces.append(audio.cpu().numpy().squeeze())
        pieces.append(np.zeros(6000, dtype=np.float32))
    if not pieces:
        raise RuntimeError(f'No audio for {cue}')
    wav = OUTPUT / f'{cue}.wav'
    waveform = np.concatenate(pieces[:-1])
    sf.write(wav, waveform, 24000)
    sf.write(OUTPUT / f'{cue}.flac', waveform, 24000, subtype='PCM_16')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                    '-codec:a', 'libmp3lame', '-b:a', '64k', str(OUTPUT / f'{cue}.mp3')], check=True)
    print(cue, round(sf.info(wav).duration, 1), flush=True)
