import { describe, it, expect } from 'vitest';
import { readResetBackup, bytesToBase64, areaKeys } from '../src/core/chunkReset';
import { encodeRLE } from '../src/core/chunk';
import { CHUNK_VOLUME, GAME_VERSION, SEA_LEVEL } from '../src/core/constants';
import { localDifficulty, phantomDelay, phantomGroupMax } from '../src/core/sim/night';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, type BlockEntity } from '../src/core/sim/WorldSim';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { B } from '../src/core/blocks';
import { Rng } from '../src/core/rng';

function chunkB64(fill: number): string {
  const a = new Uint32Array(CHUNK_VOLUME);
  a.fill(B.STONE, 0, 16 * 16 * 40);
  a[5] = fill;
  const rle = encodeRLE(a);
  return bytesToBase64(new Uint8Array(rle.buffer, rle.byteOffset, rle.byteLength));
}

function backup(over: Record<string, unknown> = {}) {
  const area = { cx: 3, cz: -2, r: 1 };
  const chunkData = areaKeys(area).map((k, i) => ({ k, lv: i === 0 ? null : 40, d: i % 2 ? chunkB64(B.DIRT) : null }));
  return { at: 1700000000000, code: 'ABCDE', cx: 3, cz: -2, r: 1, chunks: 9, x: 56, z: -20, from: '', players: [], x0: 32, z0: -48, x1: 79, z1: -1, chunkData, be: [['40,30,-30', { type: 'chest', items: [] }]], ...over };
}

describe('restoring a chunk backup', () => {
  it('reads a backup made by the reset tool into a plan for the same chunks', () => {
    const plan = readResetBackup(backup(), 'abcde', GEN_LEVEL);
    if (typeof plan === 'string') throw new Error(plan);
    expect(plan.area).toEqual({ cx: 3, cz: -2, r: 1 });
    expect(plan.chunks).toHaveLength(9);
    expect(plan.chunks[0].lv).toBeNull();
    expect(plan.chunks[1].lv).toBe(40);
    expect(plan.chunks[1].d).toBeInstanceOf(Uint8Array);
    expect(plan.chunks[0].d).toBeNull();
    expect(plan.be).toEqual([['40,30,-30', { type: 'chest', items: [] }]]);
  });

  it('refuses a backup from another world', () => {
    expect(readResetBackup(backup({ code: 'ZZZZZ' }), 'ABCDE', GEN_LEVEL)).toMatch(/another world|ZZZZZ/);
  });

  it('refuses a backup with a missing, extra or repeated chunk', () => {
    const b = backup();
    expect(readResetBackup({ ...b, chunkData: b.chunkData.slice(1) }, 'ABCDE', GEN_LEVEL)).toMatch(/chunk/i);
    expect(readResetBackup({ ...b, chunkData: [...b.chunkData.slice(1), b.chunkData[1]] }, 'ABCDE', GEN_LEVEL)).toMatch(/chunk/i);
    expect(readResetBackup({ ...b, chunkData: [...b.chunkData.slice(1), { k: '99,99', lv: 40, d: null }] }, 'ABCDE', GEN_LEVEL)).toMatch(/chunk/i);
  });

  it('refuses a radius past the reset limit, damaged chunk data and unknown generator levels', () => {
    expect(readResetBackup(backup({ r: 3 }), 'ABCDE', GEN_LEVEL)).toMatch(/radius|chunk/i);
    const b = backup();
    const bad = b.chunkData.map((c, i) => (i === 1 ? { ...c, d: 'AAAA' } : c));
    expect(readResetBackup({ ...b, chunkData: bad }, 'ABCDE', GEN_LEVEL)).toMatch(/damaged/i);
    const lv = b.chunkData.map((c, i) => (i === 2 ? { ...c, lv: GEN_LEVEL + 1 } : c));
    expect(readResetBackup({ ...b, chunkData: lv }, 'ABCDE', GEN_LEVEL)).toMatch(/level/i);
  });

  it('refuses block entities outside the backed up chunks or without a type', () => {
    expect(readResetBackup(backup({ be: [['900,30,900', { type: 'chest', items: [] }]] }), 'ABCDE', GEN_LEVEL)).toMatch(/outside/i);
    expect(readResetBackup(backup({ be: [['40,30,-30', { items: [] }]] }), 'ABCDE', GEN_LEVEL)).toMatch(/type/i);
  });

  it('refuses things that are not backups at all', () => {
    expect(typeof readResetBackup(null, 'ABCDE', GEN_LEVEL)).toBe('string');
    expect(typeof readResetBackup({ code: 'ABCDE' }, 'ABCDE', GEN_LEVEL)).toBe('string');
    expect(typeof readResetBackup([], 'ABCDE', GEN_LEVEL)).toBe('string');
  });
});

const G = 64;
function world(seed = 100) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true,
    reset: () => true,
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.randomTickSpeed = 0; sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5, mode: 'survival' | 'creative' = 'survival') => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const phantoms = () => [...sim.entities.values()].filter((e) => e.type === 'nightwing');
  const clear = () => { for (const e of phantoms()) sim.entities.delete(e.id); };
  return { sim, add, ticks, events, blocks, phantoms, clear };
}

describe('sim chunk restore', () => {
  it('swaps every chunk, puts block entities back and clears what was there', () => {
    const w = world();
    w.add('ann', 500.5, 500.5);
    w.sim.blockEntities.set('40,30,-30', { type: 'furnace', items: [] } as unknown as BlockEntity);
    w.sim.blockEntities.set('41,30,-31', { type: 'chest', items: [] } as unknown as BlockEntity);
    const swapped: string[] = [];
    const n = w.sim.restoreChunks(2, -2, 0, [['40,31,-30', { type: 'chest', items: [{ id: B.DIRT, count: 3 }] } as unknown as BlockEntity]], (cx, cz) => { swapped.push(`${cx},${cz}`); });
    expect(n).toBe(1);
    expect(swapped).toEqual(['2,-2']);
    expect(w.sim.blockEntities.has('40,30,-30')).toBe(false);
    expect(w.sim.blockEntities.has('41,30,-31')).toBe(false);
    expect(w.sim.blockEntities.get('40,31,-30')?.items[0]?.count).toBe(3);
    expect(w.events.some((e) => e.e === 'chunkReset')).toBe(true);
    expect(w.events.some((e) => e.e === 'container' && (e as { key: string }).key === '40,31,-30')).toBe(true);
  });

  it('lifts a player out when restored blocks fill the spot they stand in', () => {
    const w = world();
    const p = w.add('ann', 8.5, 8.5);
    w.sim.restoreChunks(0, 0, 0, [], () => { for (let y = G + 1; y < G + 6; y++) w.blocks.set(`8,${y},8`, B.STONE); });
    expect(p.y).toBeGreaterThanOrEqual(G + 6);
  });
});

describe('local difficulty', () => {
  it('follows the Java formula', () => {
    expect(localDifficulty('peaceful', 9e9, 9e9, 1)).toBe(0);
    expect(localDifficulty('normal', 0, 0, 1)).toBeCloseTo(1.5, 5);
    expect(localDifficulty('easy', 0, 0, 1)).toBeCloseTo(0.75, 5);
    expect(localDifficulty('hard', 0, 0, 1)).toBeCloseTo(2.25, 5);
    expect(localDifficulty('hard', 2e6, 4e6, 1)).toBeCloseTo(6.75, 5);
    expect(localDifficulty('normal', 2e6, 4e6, 1)).toBeCloseTo(2 * (1 + 0.75 + 0.25), 5);
    expect(localDifficulty('easy', 2e6, 4e6, 1)).toBeCloseTo(1 + 0.5, 5);
    expect(localDifficulty('normal', 2e6, 0, 0)).toBeCloseTo(2, 5);
  });
});

describe('phantoms spawn the Java way', () => {
  it('tries every 60 to 119 seconds', () => {
    const r = new Rng(5);
    let lo = Infinity, hi = 0;
    for (let i = 0; i < 2000; i++) { const d = phantomDelay(r); lo = Math.min(lo, d); hi = Math.max(hi, d); expect(d % 20).toBe(0); }
    expect(lo).toBe(1200);
    expect(hi).toBe(2380);
  });

  it('sizes groups by difficulty: up to 2, 3 and 4', () => {
    expect(phantomGroupMax('easy')).toBe(2);
    expect(phantomGroupMax('normal')).toBe(3);
    expect(phantomGroupMax('hard')).toBe(4);
  });

  it('never spawns until three days without rest, then more often the longer you stay up', () => {
    const w = world();
    w.sim.settings.mobSpawning = true;
    w.sim.difficulty = 'hard';
    w.sim.time = 18000;
    const p = w.add('ann');
    const rate = (awake: number) => { let hits = 0; for (let i = 0; i < 400; i++) { p.awake = awake; w.clear(); w.sim.phantomAttempt(); if (w.phantoms().length) hits++; } return hits / 400; };
    expect(rate(72000)).toBe(0);
    const four = rate(96000), eight = rate(192000);
    expect(four).toBeGreaterThan(0.05);
    expect(eight).toBeGreaterThan(four);
  });

  it('keeps groups within the difficulty size and spawns 20 to 34 blocks overhead', () => {
    const w = world();
    w.sim.settings.mobSpawning = true;
    w.sim.difficulty = 'normal';
    w.sim.time = 18000;
    const p = w.add('ann');
    let most = 0;
    for (let i = 0; i < 400; i++) {
      p.awake = 10 * 72000; w.clear(); w.sim.phantomAttempt();
      const ph = w.phantoms();
      most = Math.max(most, ph.length);
      for (const e of ph) { expect(e.y - p.y).toBeGreaterThanOrEqual(20); expect(e.y - p.y).toBeLessThan(35); expect(Math.abs(e.x - p.x)).toBeLessThanOrEqual(11); }
    }
    expect(most).toBe(3);
  });

  it('needs the sky overhead, the surface, night or a thunderstorm and the insomnia rule', () => {
    const w = world();
    w.sim.settings.mobSpawning = true;
    w.sim.difficulty = 'hard';
    const p = w.add('ann');
    const any = () => { for (let i = 0; i < 200; i++) { p.awake = 20 * 72000; w.clear(); w.sim.phantomAttempt(); if (w.phantoms().length) return true; } return false; };
    w.sim.time = 6000;
    expect(any()).toBe(false);
    w.sim.weather = 'thunder';
    expect(any()).toBe(true);
    w.sim.weather = 'clear';
    w.sim.time = 18000;
    expect(any()).toBe(true);
    w.sim.setBlock(0, G + 4, 0, B.STONE);
    expect(any()).toBe(false);
    w.sim.setBlock(0, G + 4, 0, 0);
    expect(w.sim.command(Object.assign(p, { op: true }), '/gamerule doInsomnia false')).toMatch(/false/i);
    expect(any()).toBe(false);
    expect(w.sim.command(p, '/gamerule spawnPhantoms true')).toMatch(/true/i);
    expect(any()).toBe(true);
    p.y = SEA_LEVEL - 4;
    expect(any()).toBe(false);
  });

  it('spawns over creative players too, but the phantoms leave them alone', () => {
    const w = world();
    w.sim.settings.mobSpawning = true;
    w.sim.difficulty = 'hard';
    w.sim.time = 18000;
    const p = w.add('cre', 0.5, 0.5, 'creative');
    for (let i = 0; i < 200 && !w.phantoms().length; i++) { p.awake = 20 * 72000; w.sim.phantomAttempt(); }
    expect(w.phantoms().length).toBeGreaterThan(0);
    for (const e of w.phantoms()) expect(e.target).not.toBe(p.id);
  });

  it('counts time awake in every dimension and runs attempts from the tick loop', () => {
    const w = world();
    const p = w.add('ann');
    p.x = 440000.5;
    const before = p.awake ?? 0;
    w.ticks(20);
    expect((p.awake ?? 0) - before).toBe(20);
    p.x = 0.5;
    w.sim.phantomNext = 1;
    w.ticks(1);
    expect(w.sim.phantomNext).toBeGreaterThanOrEqual(1200);
    expect(w.sim.phantomNext).toBeLessThan(2400);
  });

  it('tracks how long players stay near each chunk and keeps it across saves', () => {
    const w = world();
    w.add('ann', 8.5, 8.5);
    w.ticks(40);
    expect(w.sim.inhabitedAt(0, 0)).toBeGreaterThanOrEqual(40);
    expect(w.sim.inhabitedAt(5, 5)).toBeGreaterThanOrEqual(40);
    expect(w.sim.inhabitedAt(40, 40)).toBe(0);
    const saved = w.sim.inhabitedSave(true);
    const w2 = world();
    w2.sim.inhabitedLoad(JSON.parse(JSON.stringify(saved)));
    expect(w2.sim.inhabitedAt(0, 0)).toBe(w.sim.inhabitedAt(0, 0));
  });

  it('is version 1.42.0 or later', () => {
    expect(GAME_VERSION.localeCompare('1.42.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
  });
});
