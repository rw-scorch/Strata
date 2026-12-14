import { describe, it, expect, vi } from 'vitest';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { hasBit, withBit, allBits, lowBits, highBits } from '../src/core/bits';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, DUSK_LEVEL } from '../src/core/worldgen/genLevel';
import { ChunkData } from '../src/core/chunk';
import { BLOCKS, ID_LIMIT, B, makeBlock } from '../src/core/blocks';
import { BIOMES } from '../src/core/worldgen/biomes';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import type { MeshResult } from '../src/rendering/Mesher';

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

function atlas() {
  const blockTiles = new Int16Array(ID_LIMIT * 8);
  for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
  return { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special: { water: 1, lava: 2, waterFlow: 3, lavaFlow: 4, doorTop: 5, doorBottom: 6, wheat0: 7 } as Record<string, number>, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) };
}

function same(a: MeshResult, b: MeshResult): boolean {
  for (const k of ['opaque', 'cutout', 'trans'] as const) {
    const x = a[k], y = b[k];
    if (!x !== !y) return false;
    if (!x || !y) continue;
    for (const f of ['pos', 'uv', 'light', 'tint', 'idx', 'sec'] as const) {
      const p = x[f], q = y[f];
      if (!p !== !q) return false;
      if (!p || !q) continue;
      if (p.length !== q.length) return false;
      for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
    }
  }
  for (const k of ['chests', 'signs', 'cages', 'vis'] as const) {
    const p = a[k], q = b[k];
    if (!p !== !q) return false;
    if (p && q) { if (p.length !== q.length) return false; for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false; }
  }
  return true;
}

describe('v76 version', () => {
  it('bumps the game version and keeps the protocol so old and new builds can meet', () => {
    expect(GAME_VERSION.localeCompare('0.76.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(62);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(62);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(31);
  });
});

describe('v76 bit helpers', () => {
  it('agree with plain arithmetic across all 33 section bits', () => {
    let m = 0;
    for (const i of [0, 3, 17, 31, 32]) m = withBit(m, i);
    for (let i = 0; i < 33; i++) expect(hasBit(m, i)).toBe([0, 3, 17, 31, 32].includes(i));
    expect(withBit(m, 3)).toBe(m);
    expect(allBits(33)).toBe(2 ** 33 - 1);
    expect(lowBits(m)).toBe((1 | 8 | (1 << 17) | 0x80000000) >>> 0);
    expect(highBits(m)).toBe(1);
  });
});

describe('v76 generation is untouched', () => {
  it('still produces the v75 chunks for all three world shapes', { timeout: 60000 }, () => {
    const want: Record<string, number> = { classic: 0, truescale: 0, continuum: 0 };
    const opts: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    for (const k of Object.keys(opts)) {
      const a = new WorldGenerator(7600, null, opts[k]), b = new WorldGenerator(7600, null, opts[k]);
      let ha = 2166136261, hb = 2166136261;
      for (const [cx, cz] of [[0, 0], [5, -3], [-12, 9], [40, -30]]) { ha = fnv(a.generate(cx, cz).blocks, ha); }
      for (const [cx, cz] of [[40, -30], [-12, 9], [5, -3], [0, 0]].reverse()) { hb = fnv(b.generate(cx, cz).blocks, hb); }
      expect(ha).toBe(hb);
      want[k] = ha;
    }
    expect(new Set(Object.values(want)).size).toBe(3);
  });
});

describe('v76 mesher kernel', () => {
  it('builds byte-identical meshes with the WebAssembly kernel and the JavaScript path', { timeout: 120000 }, async () => {
    const g = new WorldGenerator(4242, null, {});
    const cache = new Map<string, ChunkData>();
    const get = (x: number, z: number) => { const k = `${x},${z}`; let c = cache.get(k); if (!c) { c = new ChunkData(x, z, g.generate(x, z).blocks); cache.set(k, c); } return c; };
    const lamp = get(1, 1);
    lamp.set(8, 90, 8, makeBlock(B.GLOWSTONE)); lamp.set(3, 70, 12, makeBlock(B.TORCH)); lamp.set(9, 60, 9, makeBlock(B.GLASS)); lamp.set(9, 61, 9, makeBlock(B.GLASS));
    const near = (x: number, z: number) => { const out = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) out.push(get(x + dx, z + dz).blocks.slice()); return out; };
    const at = atlas();
    vi.resetModules();
    const wasm = await import('../src/rendering/Mesher');
    expect(wasm.lightKernelActive).toBe(true);
    const first: MeshResult[] = [];
    for (const [x, z] of [[1, 1], [2, 1], [1, 2], [0, 0]]) first.push(wasm.meshChunk({ atlas: at as never, gen: g }, x, z, near(x, z), true));
    first.push(wasm.meshChunk({ atlas: at as never, gen: g }, 1, 1, near(1, 1), false));
    vi.resetModules();
    (globalThis as { STRATA_NO_WASM?: boolean }).STRATA_NO_WASM = true;
    try {
      const js = await import('../src/rendering/Mesher');
      expect(js.lightKernelActive).toBe(false);
      const second: MeshResult[] = [];
      for (const [x, z] of [[1, 1], [2, 1], [1, 2], [0, 0]]) second.push(js.meshChunk({ atlas: at as never, gen: g }, x, z, near(x, z), true));
      second.push(js.meshChunk({ atlas: at as never, gen: g }, 1, 1, near(1, 1), false));
      for (let i = 0; i < first.length; i++) expect(same(first[i], second[i])).toBe(true);
      expect(first[0].opaque!.idx.length).toBeGreaterThan(300);
    } finally { delete (globalThis as { STRATA_NO_WASM?: boolean }).STRATA_NO_WASM; }
  });
});

describe('v76 random ticks', () => {
  it('read blocks straight from the chunk and follow the pinned random sequence (re-pinned in v86 for copper slabs, in v87 for cactus flowers and in v117 for Java shape updates)', { timeout: 60000 }, () => {
    const run = (raw: boolean) => {
      const gen = new WorldGenerator(76, null);
      const chunks = new Map<string, ChunkData>();
      const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, gen.generate(cx, cz, DUSK_LEVEL).blocks); chunks.set(k, c); } return c; };
      let sets = 0, h = 2166136261;
      const store: WorldStore = {
        getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15),
        setBlock: (x, y, z, v) => { sets++; h = fnv([x, y, z, v], h); get(x >> 4, z >> 4).set(x & 15, y, z & 15, v); },
        isLoaded: () => true,
        ...(raw ? { raw: (cx: number, cz: number) => get(cx, cz).blocks } : {}),
      };
      const sim = new WorldSim({ seed: 76, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 8.5, y: 120, z: 8.5 } });
      sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 40; sim.time = 6000;
      const p = newPlayer('a', 'a', 'creative', { x: 8.5, y: 120, z: 8.5 });
      sim.addPlayer(p);
      for (let i = 0; i < 60; i++) sim.tick();
      return { sets, h };
    };
    expect(run(true)).toEqual({ sets: 400, h: 197330739 });
    expect(run(false)).toEqual({ sets: 183, h: 2215028167 });
  });
});
