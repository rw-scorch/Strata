import { EarthData } from '../core/earth/EarthData';
import { browserLoaders } from '../core/earth/loaders';
import type { EarthSpec } from '../core/earth/projection';
import type { ArenaKind } from '../core/labs/minigames/arena';
import { WorldGenerator } from '../core/worldgen/WorldGenerator';
import { LodMesher, LodTileReq } from '../rendering/lod/LodMesher';

type InMsg =
  | { t: 'init'; seed: number; arena?: ArenaKind | null; colors: Uint8Array; climate?: number; studio?: boolean; realistic?: boolean; earth?: EarthSpec | null; continuum?: boolean }
  | { t: 'colors'; colors: Uint8Array }
  | { t: 'surf'; cx: number; cz: number; h: Uint16Array; id: Uint16Array }
  | ({ t: 'tile'; id: number } & LodTileReq);

const scope = self as unknown as { postMessage(m: unknown, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<InMsg>) => void) | null };
let gen: WorldGenerator | null = null;
let mesher: LodMesher | null = null;

let earth: EarthData | null = null;
let booting: Promise<void> = Promise.resolve();

scope.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'init') {
    booting = (async () => {
      earth = m.earth ? await EarthData.load(m.earth, browserLoaders(), 64) : null;
      gen = new WorldGenerator(m.seed, m.arena ?? null, m.climate === undefined && !m.studio && !m.realistic && !earth && !m.continuum ? undefined : { climate: m.climate, studio: m.studio, ...(m.realistic ? { realistic: true } : {}), ...(earth ? { earth } : {}), ...(m.continuum ? { continuum: true } : {}) });
      mesher = new LodMesher(gen, m.colors);
    })();
    booting.catch((err) => scope.postMessage({ t: 'error', id: -1, message: String((err as Error)?.message ?? err) }));
    return;
  }
  void (async () => {
    try {
      await booting;
      if (m.t === 'colors') { if (gen) { const old = mesher; mesher = new LodMesher(gen, m.colors); if (old) mesher.surf = old.surf; } return; }
      if (m.t === 'surf') { mesher?.surf.set(`${m.cx},${m.cz}`, { h: m.h, id: m.id }); return; }
      if (!mesher) throw new Error('lod worker not initialised');
      if (earth) await earth.ensureBlocks(m.x0, m.z0, m.x0 + m.size, m.z0 + m.size, earth.proj.zoomFor(Math.max(4, m.size / m.n)));
      const r = mesher.build(m);
      scope.postMessage({ t: 'tile', id: m.id, mesh: r }, [r.pos.buffer, r.col.buffer, r.idx.buffer]);
    } catch (err) {
      scope.postMessage({ t: 'error', id: (m as { id?: number }).id ?? -1, message: String((err as Error)?.message ?? err) });
    }
  })();
};
