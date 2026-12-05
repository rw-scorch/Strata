import type { EarthLoaders } from '../../src/core/earth/EarthData';
import { tileURL } from '../../src/core/earth/loaders';

export function serverLoaders(assets: Fetcher): EarthLoaders {
  return {
    tile: async (z, x, y) => {
      const u = tileURL(z, x, y);
      if (!u) return null;
      const r = await fetch(u, { cf: { cacheTtl: 2592000, cacheEverything: true } } as RequestInit);
      return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
    },
    asset: async (name) => {
      const r = await assets.fetch(new Request(`https://assets.local/earth/${name}`));
      if (!r.ok) throw new Error(`Map data ${name} is missing from the build.`);
      return new Uint8Array(await r.arrayBuffer());
    },
  };
}
