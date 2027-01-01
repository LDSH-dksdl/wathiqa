// Optional Cloudflare Workers Free edge shield & shared phrase cache for Eliaa-Zero.
// Limits verified Jan 2027: 100,000 req/day, 10 ms CPU/req, 128 MB RAM ($0/mo).
//
// IMPORTANT ARCHITECTURE RULE:
// - DO use this Worker in front of a self-hosted Docker CPU server (services/eliaa-tts/Dockerfile)
//   or a dedicated paid host, where shared caching cuts origin CPU usage dramatically.
// - DO NOT route anonymous public traffic to Hugging Face ZeroGPU through this Worker:
//   ZeroGPU enforces its 2 min/day anonymous quota per caller IP. Proxying through Cloudflare
//   would pool every reader into Cloudflare's shared exit IP bucket!
//   For HF ZeroGPU, assets/site/companion.js calls https://<owner>-<space>.hf.space directly
//   with credentials: "omit" so each reader keeps an independent daily quota.
//
// Privacy: Zero text logging. Shared cache keys are SHA-256 hashes of canonicalized phrases
// (only when X-Wathiqa-Cacheable: 1 is explicitly sent for non-personal companion lines).

const ALLOWED_ORIGINS = new Set([
  'https://ldsh-dksdl.github.io',
  'http://127.0.0.1:8787',
  'http://localhost:8787',
]);

const MAX_BODY_BYTES = 4096;
const MAX_TEXT_CHARS = 1600;
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function corsHeaders(origin) {
  const h = new Headers();
  if (ALLOWED_ORIGINS.has(origin)) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Vary', 'Origin');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    h.set('Access-Control-Allow-Headers', 'Content-Type, X-Wathiqa-Cacheable');
    h.set('Access-Control-Max-Age', '600');
  }
  return h;
}

function jsonResponse(body, status, origin, extra = {}) {
  const h = corsHeaders(origin);
  h.set('Content-Type', 'application/json; charset=utf-8');
  h.set('Cache-Control', 'no-store');
  h.set('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Response(JSON.stringify(body), { status, headers: h });
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function normalizeCacheKeyText(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ ok: false, error: 'origin-not-allowed' }, 403, '');
    }

    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/health') {
      return jsonResponse(
        {
          ok: true,
          role: 'eliaa-zero-edge-cache',
          configured: Boolean(env && env.ELIAA_UPSTREAM_URL),
          retention: 'zero-raw-text',
          plan_target: 'workers-free',
        },
        200,
        origin
      );
    }

    if (request.method !== 'POST' || url.pathname.replace(/\/+$/, '') !== '/speech') {
      return jsonResponse({ ok: false, error: 'not-found' }, 404, origin);
    }

    const upstreamBase = String(env?.ELIAA_UPSTREAM_URL || '').replace(/\/+$/, '');
    if (!upstreamBase) {
      return jsonResponse({ ok: false, error: 'upstream-not-configured' }, 503, origin);
    }

    const contentLength = Number(request.headers.get('Content-Length') || '0');
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'payload-too-large' }, 413, origin);
    }

    let payload;
    try {
      const raw = await request.text();
      if (!raw || raw.length > MAX_BODY_BYTES) {
        return jsonResponse({ ok: false, error: 'invalid-body-size' }, 400, origin);
      }
      payload = JSON.parse(raw);
    } catch {
      return jsonResponse({ ok: false, error: 'invalid-json' }, 400, origin);
    }

    const text = normalizeCacheKeyText(payload?.text);
    const rateNum = Number(payload?.rate ?? 1.0);
    const rate = Number.isFinite(rateNum) ? Math.max(0.7, Math.min(1.4, rateNum)) : 1.0;
    if (!text || text.length > MAX_TEXT_CHARS) {
      return jsonResponse({ ok: false, error: 'invalid-text' }, 400, origin);
    }

    // Shared edge caching is OPT-IN per request for non-personal canonical phrases only.
    const cacheable = request.headers.get('X-Wathiqa-Cacheable') === '1' && typeof caches !== 'undefined';
    const cacheKey = cacheable
      ? new Request(`https://eliaa-cache.invalid/v1/${rate.toFixed(2)}/${await sha256Hex(text)}`, { method: 'GET' })
      : null;

    if (cacheKey) {
      const hit = await caches.default.match(cacheKey);
      if (hit) {
        const h = corsHeaders(origin);
        h.set('Content-Type', hit.headers.get('Content-Type') || 'application/x-ndjson; charset=utf-8');
        h.set('Cache-Control', 'no-store');
        h.set('X-Eliaa-Cache', 'HIT');
        h.set('X-Content-Type-Options', 'nosniff');
        return new Response(hit.body, { status: 200, headers: h });
      }
    }

    let upstreamResp;
    try {
      const headers = new Headers({ 'Content-Type': 'application/json' });
      if (env?.ELIAA_UPSTREAM_BEARER) {
        headers.set('Authorization', `Bearer ${env.ELIAA_UPSTREAM_BEARER}`);
      }
      upstreamResp = await fetch(`${upstreamBase}/speech`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, rate, split: payload?.split !== false }),
        signal: request.signal,
      });
    } catch {
      return jsonResponse({ ok: false, error: 'upstream-unreachable' }, 502, origin);
    }

    if (!upstreamResp.ok || !upstreamResp.body) {
      return jsonResponse({ ok: false, error: 'upstream-error', status: upstreamResp.status }, 502, origin);
    }

    const outHeaders = corsHeaders(origin);
    outHeaders.set('Content-Type', upstreamResp.headers.get('Content-Type') || 'application/x-ndjson; charset=utf-8');
    outHeaders.set('Cache-Control', 'no-store');
    outHeaders.set('X-Eliaa-Cache', 'MISS');
    outHeaders.set('X-Content-Type-Options', 'nosniff');

    if (cacheKey && ctx?.waitUntil) {
      const [clientBody, cacheBody] = upstreamResp.body.tee();
      const toStore = new Response(cacheBody, {
        status: 200,
        headers: {
          'Content-Type': outHeaders.get('Content-Type'),
          'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
        },
      });
      ctx.waitUntil(caches.default.put(cacheKey, toStore));
      return new Response(clientBody, { status: 200, headers: outHeaders });
    }

    return new Response(upstreamResp.body, { status: 200, headers: outHeaders });
  },
};
