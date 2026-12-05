import type { EarthLoaders } from './EarthData';

export const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const CACHE = 'strata-earth-1';
const KEEP = 4000;
let puts = 0;

async function prune(cache: Cache): Promise<void> {
  const keys = await (cache as Cache & { keys(): Promise<readonly Request[]> }).keys();
  if (keys.length <= KEEP) return;
  for (const k of keys.slice(0, keys.length - KEEP)) await cache.delete(k);
}

export function browserLoaders(): EarthLoaders {
  return {
    tile: async (z, x, y) => {
      const url = `/api/earth/tile/${z}/${x}/${y}`;
      let cache: Cache | null = null;
      try {
        cache = await caches.open(CACHE);
        const hit = await cache.match(url);
        if (hit) return new Uint8Array(await hit.arrayBuffer());
      } catch { cache = null; }
      const r = await fetch(url);
      if (!r.ok) return null;
      const buf = await r.arrayBuffer();
      if (cache) {
        try {
          await cache.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'image/png' } }));
          if (++puts % 200 === 0) void prune(cache);
        } catch { /* storage full */ }
      }
      return new Uint8Array(buf);
    },
    asset: async (name) => {
      const r = await fetch(`/earth/${name}`);
      if (!r.ok) throw new Error(`Could not load map data (${name}).`);
      return new Uint8Array(await r.arrayBuffer());
    },
  };
}

export function tileURL(z: number, x: number, y: number): string | null {
  if (![z, x, y].every(Number.isInteger) || z < 0 || z > 15) return null;
  const n = 2 ** z;
  if (x < 0 || x >= n || y < 0 || y >= n) return null;
  return `${TERRARIUM}/${z}/${x}/${y}.png`;
}
