import { lookupLocal } from '../data/placeDict.js';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const RATE_MS = 1100; // 严格 < 1 req/s
const cache = new Map();
let nextAt = 0;
let queue = Promise.resolve();

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('aborted', 'AbortError'));
    const t = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(t); reject(new DOMException('aborted', 'AbortError')); };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function nominatim(query, signal) {
  if (cache.has(query)) return cache.get(query);
  // 串行化，保证全局速率
  const run = queue.then(async () => {
    const wait = nextAt - Date.now();
    if (wait > 0) await sleep(wait, signal);
    nextAt = Date.now() + RATE_MS;
    const url = new URL(NOMINATIM);
    url.search = new URLSearchParams({
      q: query, format: 'jsonv2', limit: '1', 'accept-language': 'zh-CN',
    });
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const [hit] = await res.json();
    const out = hit ? { lon: parseFloat(hit.lon), lat: parseFloat(hit.lat), h: 1800, name: hit.display_name.split(',')[0], kind: 'place' } : null;
    cache.set(query, out);
    return out;
  });
  queue = run.catch(() => {});
  return run;
}

// 统一入口：先查内置词典，未命中走 Nominatim
export async function resolvePlace(query, signal) {
  const local = lookupLocal(query);
  if (local) return { ...local, source: '本地词典' };
  const remote = await nominatim(query.trim(), signal);
  if (remote) return { ...remote, source: 'Nominatim' };
  return null;
}
