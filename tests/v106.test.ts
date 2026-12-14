import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ruinChunk, placeRuin, RUIN_REGION, RUIN_MIN_DEPTH } from '../src/core/worldgen/ruin';
import { wreckChunk } from '../src/core/worldgen/wreck';
import { B, getBlock, makeBlock, isWaterPlant } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, RUIN_LEVEL } from '../src/core/worldgen/genLevel';
import { offThread } from '../src/resources/importOffThread';
import { warmer, WARM_MAX_MS } from '../src/storage/warm';
import { lazy } from '../src/core/lazy';

const src = (p: string) => readFileSync(p, 'utf8');

function sea(depth: number) {
  const floor = SEA_LEVEL - depth, cells = new Map<string, number>();
  const get = (x: number, y: number, z: number) => cells.get(`${x},${y},${z}`) ?? (y <= floor ? B.SAND : y <= SEA_LEVEL ? B.WATER : 0);
  const set = (x: number, y: number, z: number, v: number) => { cells.set(`${x},${y},${z}`, v); };
  const keys = () => [...cells.values()].map((v) => getBlock(v).key);
  return { get, set, cells, floor, keys };
}
type Ent = { x: number; y: number; z: number; type: string; items: ({ id: number; count: number } | null)[] };

describe('ocean ruins', () => {
  it('picks at most one chunk in each region and never a shipwreck chunk', () => {
    let regions = 0, found = 0;
    for (let rz = -5; rz < 5; rz++) for (let rx = -5; rx < 5; rx++) {
      let n = 0;
      for (let z = 0; z < RUIN_REGION; z++) for (let x = 0; x < RUIN_REGION; x++) {
        const cx = rx * RUIN_REGION + x, cz = rz * RUIN_REGION + z;
        if (ruinChunk(11, cx, cz)) { n++; expect(wreckChunk(11, cx, cz)).toBe(false); }
      }
      expect(n).toBeLessThanOrEqual(1);
      regions++; found += n;
    }
    expect(found).toBeGreaterThan(regions * 0.35);
    expect(found).toBeLessThan(regions);
  });

  it('builds broken stone brick walls with a chest in a cold sea', () => {
    const w = sea(10), ents: Ent[] = [];
    expect(placeRuin(11, 3, 4, w.set, w.get, ents as never, () => 'ocean')).toBe(true);
    const keys = w.keys();
    expect(keys.filter((k) => /stone_bricks$/.test(k)).length).toBeGreaterThan(20);
    expect(keys.some((k) => k === 'mossy_stone_bricks')).toBe(true);
    expect(keys.some((k) => k === 'cracked_stone_bricks')).toBe(true);
    expect(keys.some((k) => /sandstone/.test(k))).toBe(false);
    expect(ents.length).toBe(1);
    expect(ents[0].type).toBe('chest');
    expect(ents[0].items.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    expect(getBlock(w.get(ents[0].x, ents[0].y, ents[0].z)).key).toBe('chest');
    for (const k of w.cells.keys()) { const [x, y, z] = k.split(',').map(Number); expect(x >= 0 && x < 16 && z >= 0 && z < 16 && y >= w.floor && y < SEA_LEVEL).toBe(true); }
  });

  it('leaves no kelp or seagrass sitting on its blocks, and none cut off from the sea floor', () => {
    const w = sea(10);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      if ((x + z) % 3 === 0) { for (let y = w.floor + 1; y < w.floor + 5; y++) w.cells.set(`${x},${y},${z}`, B.KELP_PLANT); w.cells.set(`${x},${w.floor + 5},${z}`, makeBlock(B.KELP, 12)); }
      else if ((x + z) % 3 === 1) w.cells.set(`${x},${w.floor + 1},${z}`, B.SEAGRASS);
    }
    const before = new Map(w.cells);
    expect(placeRuin(11, 3, 4, w.set, w.get, [], () => 'ocean')).toBe(true);
    const plant = (v: number) => isWaterPlant(v & 0xffff ? getBlock(v).id : 0);
    let ruin = 0, kept = 0;
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = w.floor; y < SEA_LEVEL; y++) {
      const v = w.get(x, y, z), k = getBlock(v).key;
      if (/stone_bricks|mossy_cobblestone|chest|gravel/.test(k)) { ruin++; expect(plant(w.get(x, y + 1, z)), `plant on ${k} at ${x},${y},${z}`).toBe(false); }
      if (plant(v)) { kept++; const below = getBlock(w.get(x, y - 1, z)).key; expect(below === 'water' || below === 'air', `plant over ${below} at ${x},${y},${z}`).toBe(false); }
    }
    expect(ruin).toBeGreaterThan(20);
    expect(kept).toBeGreaterThan(40);
    let outside = 0;
    for (const [k, v] of before) { const [x, , z] = k.split(',').map(Number); if (x < 2 || x > 13 || z < 2 || z > 13) { outside++; expect(w.cells.get(k)).toBe(v); } }
    expect(outside).toBeGreaterThan(20);
  });

  it('stands on the sea floor where the ground dips, with nothing left hanging over water', () => {
    for (const side of [0, 1]) {
      const w = sea(10), ents: Ent[] = [];
      const low = (x: number) => (side ? x < 8 : x >= 8);
      const get = (x: number, y: number, z: number) => w.cells.get(`${x},${y},${z}`) ?? (y <= w.floor - (low(x) ? 2 : 0) ? B.SAND : y <= SEA_LEVEL ? B.WATER : 0);
      expect(placeRuin(11, 3, 4, w.set, get, ents as never, () => 'ocean')).toBe(true);
      let n = 0;
      for (const [k, v] of w.cells) {
        const [x, y, z] = k.split(',').map(Number), key = getBlock(v).key;
        if (key === 'water') continue;
        n++;
        const below = getBlock(get(x, y - 1, z)).key;
        expect(below === 'water' || below === 'air', `${key} hangs over ${below} at ${x},${y},${z}`).toBe(false);
      }
      expect(n).toBeGreaterThan(30);
      expect(getBlock(get(ents[0].x, ents[0].y, ents[0].z)).key).toBe('chest');
      expect(getBlock(get(ents[0].x, ents[0].y + 1, ents[0].z)).key).toBe('water');
    }
  });

  it('builds in sandstone in a warm sea', () => {
    const w = sea(8);
    expect(placeRuin(11, 3, 4, w.set, w.get, [], () => 'warm_ocean')).toBe(true);
    const keys = w.keys();
    expect(keys.filter((k) => /sandstone/.test(k)).length).toBeGreaterThan(20);
    expect(keys.some((k) => /stone_bricks$/.test(k))).toBe(false);
  });

  it('is never the same ruin twice in a row of chunks, and is the same each time for one chunk', () => {
    const shape = (cx: number) => { const w = sea(10); placeRuin(11, cx, 4, w.set, w.get, [], () => 'ocean'); return [...w.cells.keys()].sort().join(';'); };
    expect(shape(3)).toBe(shape(3));
    expect(shape(3)).not.toBe(shape(12));
  });

  it('stays out of shallow water, dry land and steep ground', () => {
    const shallow = sea(RUIN_MIN_DEPTH - 1);
    expect(placeRuin(11, 3, 4, shallow.set, shallow.get, [], () => 'ocean')).toBe(false);
    const land = sea(10);
    expect(placeRuin(11, 3, 4, land.set, land.get, [], () => 'forest')).toBe(false);
    const steep = sea(10);
    const get = (x: number, y: number, z: number) => (x < 6 && y <= steep.floor + 6 ? B.STONE : steep.get(x, y, z));
    expect(placeRuin(11, 3, 4, steep.set, get, [], () => 'ocean')).toBe(false);
    expect(shallow.cells.size + land.cells.size + steep.cells.size).toBe(0);
  });

  it('only appears in newly generated land', () => {
    expect(RUIN_LEVEL).toBe(42);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
    expect(src('src/core/worldgen/WorldGenerator.ts')).toMatch(/this\.lv >= RUIN_LEVEL[^\n]*ruinChunk\(/);
  });
});

describe('importing a resource pack off the main thread', () => {
  type Msg = { ok: boolean; res?: unknown; error?: string };
  function fake(behave: (post: (m: Msg) => void, fail: () => void) => void) {
    let made = 0, killed = 0;
    const make = () => {
      made++;
      const w = { onmessage: null as ((e: { data: Msg }) => void) | null, onerror: null as ((e: unknown) => void) | null, postMessage: () => { queueMicrotask(() => behave((m) => w.onmessage?.({ data: m }), () => w.onerror?.({}))); }, terminate: () => { killed++; } };
      return w as unknown as Worker;
    };
    return { make, made: () => made, killed: () => killed };
  }
  const pack = { manifest: { id: 'p' }, files: {}, icon: null } as never;

  it('uses the worker and never touches the main thread importer when it answers', async () => {
    const f = fake((post) => post({ ok: true, res: pack }));
    let direct = 0;
    const run = offThread(f.make, async () => { direct++; return pack; });
    expect(await run('a.zip', new Uint8Array(4))).toBe(pack);
    expect(run.last()).toBe('worker');
    expect(direct).toBe(0);
    expect(f.killed()).toBe(1);
  });

  it('passes a real import error on without retrying on the main thread', async () => {
    const f = fake((post) => post({ ok: false, error: 'This file is not a resource pack' }));
    let direct = 0;
    const run = offThread(f.make, async () => { direct++; return pack; });
    await expect(run('a.zip', new Uint8Array(4))).rejects.toThrow(/not a resource pack/);
    expect(direct).toBe(0);
  });

  it('falls back to the main thread when the worker cannot start or crashes', async () => {
    const crash = fake((_post, fail) => fail());
    let direct = 0;
    const a = offThread(crash.make, async () => { direct++; return pack; });
    expect(await a('a.zip', new Uint8Array(4))).toBe(pack);
    expect(a.last()).toBe('direct');
    const b = offThread(() => { throw new Error('no workers here'); }, async () => { direct++; return pack; });
    expect(await b('a.zip', new Uint8Array(4))).toBe(pack);
    expect(direct).toBe(2);
  });

  it('is what the pack manager calls, for imports and for rebuilds', () => {
    const m = src('src/resources/ResourcePackManager.ts');
    expect(m).not.toMatch(/await importPack\(/);
    expect(m.match(/await importOff\(/g)?.length).toBe(2);
    expect(src('src/workers/PackWorker.ts')).toMatch(/importPack\(/);
  });
});

describe('a smaller download', () => {
  it('keeps the 3D library in its own file, so an update does not fetch it again', () => {
    expect(src('vite.config.ts')).toMatch(/manualChunks/);
    expect(src('vite.config.ts')).toMatch(/node_modules\/three/);
  });

  it('loads a part once however often it is asked for, and tries again after a failed download', async () => {
    let n = 0, fail = true;
    const part = lazy(async () => { n++; if (fail) throw new Error('offline'); return { v: n }; });
    part.warm();
    await new Promise((r) => setTimeout(r, 5));
    await expect(part.get()).rejects.toThrow('offline');
    fail = false;
    const [a, b] = await Promise.all([part.get(), part.get()]);
    expect(a).toBe(b);
    expect(a.v).toBe(3);
    expect((await part.get()).v).toBe(3);
  });

  it('shows the menu without the in-world code, fetches that code behind the menu, and says so plainly if it cannot', () => {
    const m = src('src/main.ts');
    expect(m).not.toMatch(/^import \{ Game \} from/m);
    expect(m).toMatch(/lazy\(\(\) => import\('\.\/game\/Game'\)\)/);
    expect(m).toMatch(/gameCode\.warm\(\)/);
    expect(m.match(/await this\.loadGame\(\)/g)?.length).toBe(2);
    expect(m).toMatch(/could not be downloaded/);
  });
});

describe('reading a world before Play is pressed', () => {
  function fake() {
    const calls: string[] = [];
    const src = {
      load: async (id: string) => { calls.push('load ' + id); return { id }; },
      chunkKeys: async (id: string) => { calls.push('keys ' + id); return new Set([id]); },
      genKeys: async (id: string) => { calls.push('gen ' + id); return new Map([[id, 1]]); },
    };
    return { src, calls };
  }

  it('reads the world once when it is selected and hands that read to the next start', async () => {
    const f = fake(); let now = 0;
    const w = warmer(f.src, () => now);
    w.start('a'); w.start('a');
    expect(f.calls).toEqual(['load a', 'keys a', 'gen a']);
    const got = w.take('a');
    expect(await got!.rec).toEqual({ id: 'a' });
    expect((await got!.keys).has('a')).toBe(true);
    expect((await got!.gen).get('a')).toBe(1);
    expect(w.take('a')).toBeNull();
  });

  it('never hands one world a read made for another, or one that has gone stale', () => {
    const f = fake(); let now = 0;
    const w = warmer(f.src, () => now);
    w.start('a');
    expect(w.take('b')).toBeNull();
    expect(w.take('a')).toBeNull();
    w.start('a'); w.start(null);
    expect(w.take('a')).toBeNull();
    w.start('a'); now = WARM_MAX_MS + 1;
    expect(w.take('a')).toBeNull();
  });

  it('does not leave an unhandled failure behind when the early read fails', async () => {
    const w = warmer({ load: async () => { throw new Error('disk'); }, chunkKeys: async () => { throw new Error('disk'); }, genKeys: async () => { throw new Error('disk'); } }, () => 0);
    w.start('a');
    await new Promise((r) => setTimeout(r, 5));
    await expect(w.take('a')!.rec).rejects.toThrow('disk');
  });

  it('is started from the world list, before any game exists, and used when the world opens', () => {
    expect(src('src/ui/WorldListScreen.ts')).toMatch(/host\.prewarm\?\.\(/);
    expect(src('src/main.ts')).toMatch(/prewarmWorld: \(m\) => worldWarm\.start\(m\?\.id \?\? null\)/);
    expect(src('src/game/Game.ts')).toMatch(/worldWarm\.take\(meta\.id\)/);
  });
});

describe('ocean ruins in a real world', () => {
  it('appear only in land generated at the new level, so explored chunks stay as they were', () => {
    const gen = new WorldGenerator(7, null);
    const census = (level: number) => {
      const g = gen.generate(12, 4, level, null);
      let bricks = 0, chests = 0;
      for (const v of g.blocks) { if (!v) continue; const k = getBlock(v).key; if (/stone_bricks$/.test(k)) bricks++; else if (k === 'chest') chests++; }
      return { bricks, chests, ents: g.entities.filter((e) => e.type === 'chest').length };
    };
    expect(census(41)).toEqual({ bricks: 0, chests: 0, ents: 0 });
    const now = census(RUIN_LEVEL);
    expect(now.bricks).toBeGreaterThan(20);
    expect(now).toMatchObject({ chests: 1, ents: 1 });
  }, 60000);
});

describe('v106 release', () => {
  it('is version 1.6.0 or later on protocol 91 or later, because new land generates differently', () => {
    expect(GAME_VERSION.localeCompare('1.6.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
