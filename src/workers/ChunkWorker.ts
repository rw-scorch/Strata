import { EarthData } from '../core/earth/EarthData';
import { browserLoaders } from '../core/earth/loaders';
import type { EarthSpec } from '../core/earth/projection';
import type { Era } from '../core/worldgen/era';
import { compactBlocks, trimBlocks, type BlockArray } from '../core/chunk';
import type { ArenaKind } from '../core/labs/minigames/arena';
import { WorldGenerator } from '../core/worldgen/WorldGenerator';
import { meshChunk, MeshBuffers } from '../rendering/Mesher';
import type { AtlasData } from '../resources/TextureAtlas';

let gen: WorldGenerator | null = null;
let atlas: AtlasData | null = null;

type InMsg =
  | { t: 'init'; seed: number; arena?: ArenaKind | null; atlas: AtlasData; client?: boolean; climate?: number; studio?: boolean; secret?: number; realistic?: boolean; earth?: EarthSpec | null; era?: Era; continuum?: boolean; heritage?: boolean }
  | { t: 'atlas'; atlas: AtlasData }
  | { t: 'warm'; atlas: AtlasData | null }
  | { t: 'gen'; id: number; cx: number; cz: number; level?: number; old?: Uint8Array | null }
  | { t: 'mesh'; id: number; cx: number; cz: number; chunks: (BlockArray | null)[]; smooth: boolean; opts?: { glass: boolean; grass: 'off' | 'fast' | 'fancy'; leaves?: boolean }; lv?: number; range?: [number, number] };

const scope = self as unknown as { postMessage(m: unknown, transfer?: Transferable[]): void; onmessage: ((e: MessageEvent<InMsg>) => void) | null };

function transfers(b: MeshBuffers | null, out: Transferable[]): void {
  if (!b) return;
  out.push(b.pos.buffer, b.uv.buffer, b.light.buffer, b.tint.buffer, b.idx.buffer);
}

let earth: EarthData | null = null;
let booting: Promise<void> = Promise.resolve();

let warmRun = 0;

function warm(a: AtlasData | null): void {
  const run = ++warmRun, N = 8, I = N - 2;
  const g = new WorldGenerator(0x51a7e, null);
  const made: BlockArray[] = [];
  let i = 0;
  const step = (): void => {
    if (run !== warmRun) return;
    if (i < N * N) made.push(compactBlocks(trimBlocks(g.generate(i % N, Math.floor(i / N)).blocks)));
    else if (a && i < N * N + I * I) {
      const k = i - N * N, x = 1 + (k % I), z = 1 + Math.floor(k / I), near: BlockArray[] = [];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) near.push(made[(z + dz) * N + x + dx]);
      meshChunk({ atlas: a, gen: g }, x, z, near, true);
    } else return;
    i++;
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

scope.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'warm') { try { warm(m.atlas); } catch { /* optional */ } return; }
  if (m.t === 'init') {
    warmRun++;
    atlas = m.atlas;
    booting = (async () => {
      const rf = { ...(m.realistic ? { realistic: true } : {}), ...(m.continuum ? { continuum: true } : {}) };
      earth = m.earth ? await EarthData.load(m.earth, browserLoaders(), 40) : null;
      const ef = { ...(earth ? { earth } : {}), ...(m.era ? { era: m.era } : {}), ...(m.heritage ? { heritage: true } : {}) };
      gen = new WorldGenerator(m.seed, m.arena ?? null, m.client ? { secret: null, climate: m.climate, ...rf, ...ef } : m.climate === undefined && !m.studio && m.secret === undefined && !m.realistic && !earth && !m.era && !m.continuum ? undefined : { climate: m.climate, studio: m.studio, ...rf, ...ef, ...(m.secret === undefined ? {} : { secret: m.secret }) });
    })();
    booting.catch((err) => scope.postMessage({ t: 'error', id: -1, message: String((err as Error)?.message ?? err) }));
    return;
  }
  void (async () => {
    try {
      await booting;
      if (m.t === 'atlas') { atlas = m.atlas; return; }
      if (!gen || !atlas) throw new Error('worker not initialised');
      if (m.t === 'gen') {
        if (earth) await earth.ensureChunks(m.cx, m.cz, m.cx, m.cz);
        const g = gen.generate(m.cx, m.cz, m.level, m.old ?? null);
        const blocks = compactBlocks(trimBlocks(g.blocks));
        scope.postMessage({ t: 'gen', id: m.id, cx: m.cx, cz: m.cz, blocks, entities: g.entities }, [blocks.buffer]);
        return;
      }
      if (m.t === 'mesh') {
        if (earth) await earth.ensureChunks(m.cx, m.cz, m.cx, m.cz);
        const t0 = performance.now();
        const r = meshChunk({ atlas, gen, opts: m.opts, lv: m.lv }, m.cx, m.cz, m.chunks, m.smooth, m.range);
        const tr: Transferable[] = [];
        transfers(r.opaque, tr); transfers(r.cutout, tr); transfers(r.trans, tr);
        scope.postMessage({ t: 'mesh', id: m.id, cx: m.cx, cz: m.cz, result: r, ms: performance.now() - t0 }, tr);
      }
    } catch (err) {
      scope.postMessage({ t: 'error', id: (m as { id?: number }).id ?? -1, message: String((err as Error)?.message ?? err) });
    }
  })();
};
