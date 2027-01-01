#!/usr/bin/env node
// Isolated GPL-3.0-only Arabic phonemizer subprocess for Eliaa-Zero dynamic server.
// Communicates strictly via plain-text JSON lines on stdin/stdout.
// No direct linking into server.py or the browser player.
globalThis.self = globalThis;
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const eliaaDir = process.argv[2] || path.resolve(process.cwd(), '../../assets/site/eliaa');
const baseUrl = pathToFileURL(path.resolve(eliaaDir) + '/').href;
const { normalizeArabicSpeech, splitSpeechUnits, speechUnitKey } = await import(baseUrl + 'ar-speech-norm.mjs');
const { initializeArabic, phonemizeArabic } = await import(baseUrl + 'arabic-frontend.mjs');

await initializeArabic(baseUrl);
process.stdout.write(JSON.stringify({ ready: true }) + '\n');

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of rl) {
  if (!line.trim()) continue;
  try {
    const req = JSON.parse(line);
    const text = String(req.text || '');
    const parts = req.split === false ? [text] : splitSpeechUnits(text);
    const units = [];
    for (const part of parts) {
      const { key, norm } = await speechUnitKey(part);
      if (!norm || !/[\p{L}\p{N}]/u.test(norm)) continue;
      let phones = phonemizeArabic(norm);
      if (!phones) continue;
      if (phones.length > 508) {
        // Safe recursive midpoint split for extra-long numbers/phrases
        const stack = [norm];
        while (stack.length) {
          const cur = stack.shift();
          const ph = phonemizeArabic(cur);
          if (ph && ph.length <= 508) {
            const { key: ck } = await speechUnitKey(cur);
            units.push({ key: ck, text: cur, phones: ph });
          } else if (cur.length > 2) {
            const mid = Math.floor(cur.length / 2);
            const sp = cur.lastIndexOf(' ', mid);
            const cut = sp > 0 ? sp : mid;
            stack.unshift(cur.slice(cut).trim());
            stack.unshift(cur.slice(0, cut).trim());
          }
        }
      } else {
        units.push({ key, text: norm, phones });
      }
    }
    process.stdout.write(JSON.stringify({ id: req.id ?? 0, ok: true, units }) + '\n');
  } catch (err) {
    process.stdout.write(JSON.stringify({ ok: false, error: String(err?.message || err) }) + '\n');
  }
}
