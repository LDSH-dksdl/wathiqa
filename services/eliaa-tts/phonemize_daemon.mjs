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
    const maxPhones = Math.max(60, Math.min(508, Number(req.maxPhones) || 508));
    const firstMaxPhones = Math.max(48, Math.min(maxPhones, Number(req.firstMaxPhones) || maxPhones));
    const splitByLimit = (textStr, limit, firstLimit = limit) => {
      const out = [];
      const stack = [textStr];
      while (stack.length) {
        const cur = stack.shift();
        const activeLimit = out.length === 0 ? firstLimit : limit;
        const ph = phonemizeArabic(cur);
        if (ph && ph.length <= activeLimit) {
          out.push({ text: cur, phones: ph });
        } else if (cur.length > 2) {
          const mid = Math.floor(cur.length / 2);
          let cut = -1;
          for (let d = 0; d <= Math.floor(cur.length / 3); d++) {
            const r = mid + d, l = mid - d;
            if (r < cur.length && /[،؛;:,]/.test(cur[r])) { cut = r + 1; break; }
            if (l > 0 && /[،؛;:,]/.test(cur[l])) { cut = l + 1; break; }
          }
          if (cut <= 0 || cut >= cur.length) {
            const sp = cur.lastIndexOf(' ', mid);
            const sp2 = cur.indexOf(' ', mid);
            cut = sp > 0 ? sp : (sp2 > 0 ? sp2 : mid);
          }
          const left = cur.slice(0, cut).trim();
          const right = cur.slice(cut).trim();
          if (right) stack.unshift(right);
          if (left) stack.unshift(left);
        }
      }
      return out;
    };
    for (const part of parts) {
      const { key, norm } = await speechUnitKey(part);
      if (!norm || !/[\p{L}\p{N}]/u.test(norm)) continue;
      const limit = units.length === 0 ? firstMaxPhones : maxPhones;
      let phones = phonemizeArabic(norm);
      if (!phones) continue;
      if (phones.length > limit) {
        // First split cleanly at clause boundary when splitting chunk 0 for fast TTFA; never truncates speech.
        const pieces = splitByLimit(norm, maxPhones, limit);
        for (const p of pieces) {
          const { key: ck } = await speechUnitKey(p.text);
          units.push({ key: ck, text: p.text, phones: p.phones });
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
