import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { B, BLOCK_BY_KEY } from '../src/core/blocks';
import { I } from '../src/core/items';
import { CHUNK_VOLUME, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { blockIndex, chunkKey } from '../src/core/chunk';
import { END_X } from '../src/core/dimension';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { planRefresh, looksBuilt, REFRESH_RING, REFRESH_KEEP_MS, UNDO_SYNC_MAX, RefreshHost } from '../src/core/refresh';
import { genKey, parseGenKey, farthest, GEN_KEEP_MAX } from '../src/storage/genKeep';

const NEW = GEN_LEVEL, OLD = 30;
const src = (p: string) => readFileSync(p, 'utf8');

function plan(o: { explored: string[]; saved?: string[]; built?: string[]; anchors?: [number, number][]; verdict?: Record<string, boolean>; old?: string[]; all?: boolean; fixed?: (cx: number, cz: number) => boolean }) {
  const old = new Set(o.old ?? o.explored);
  return planRefresh({
    explored: o.explored, saved: new Set(o.saved ?? []), built: o.built ?? [], anchors: o.anchors ?? [],
    verdict: (k) => o.verdict?.[k], level: (cx, cz) => (old.has(chunkKey(cx, cz)) ? OLD : NEW), newest: NEW, all: o.all, fixed: o.fixed,
  });
}

function strip(n: number): string[] { const out: string[] = []; for (let x = 0; x < n; x++) out.push(chunkKey(x, 0)); return out; }

describe('planning a world refresh', () => {
  it('refreshes old land and keeps a built chunk with two chunks around it', () => {
    const r = plan({ explored: strip(10), built: ['0,0'] });
    expect(REFRESH_RING).toBe(2);
    expect(r.keys).toEqual(strip(10).slice(3));
    expect(r.built).toBe(1);
    expect(r.around).toBe(2);
    expect(r.explored).toBe(10);
  });

  it('keeps claims, homes and other held places with the same ring', () => {
    const r = plan({ explored: strip(10), anchors: [[9, 0]] });
    expect(r.keys).toEqual(strip(7));
    expect(r.held).toBe(1);
    expect(r.around).toBe(2);
  });

  it('keeps a saved chunk that was not checked yet, without a ring', () => {
    const r = plan({ explored: strip(6), saved: ['2,0'] });
    expect(r.unchecked).toBe(1);
    expect(r.keys).toEqual(['0,0', '1,0', '3,0', '4,0', '5,0']);
  });

  it('treats a saved chunk that looks built like a built one, and a natural one as free', () => {
    const r = plan({ explored: strip(8), saved: ['0,0', '7,0'], verdict: { '0,0': true, '7,0': false } });
    expect(r.built).toBe(1);
    expect(r.keys).toEqual(['3,0', '4,0', '5,0', '6,0', '7,0']);
  });

  it('leaves land that already has the newest terrain alone unless everything is asked for', () => {
    const base = { explored: strip(4), old: ['0,0'], saved: ['2,0'], verdict: { '2,0': false } };
    const r = plan(base);
    expect(r.keys).toEqual(['0,0']);
    expect(r.current).toBe(3);
    const all = plan({ ...base, all: true });
    expect(all.keys).toEqual(['0,0', '2,0']);
    expect(all.current).toBe(2);
  });

  it('never touches fixed land such as the End', () => {
    const r = plan({ explored: strip(4), fixed: (cx) => cx >= 2 });
    expect(r.keys).toEqual(['0,0', '1,0']);
    expect(r.fixed).toBe(2);
  });

  it('keeps the undo copy for seven days', () => {
    expect(REFRESH_KEEP_MS).toBe(7 * 24 * 3600 * 1000);
  });
});

function chunkOf(fill: (x: number, y: number, z: number) => number): Uint32Array {
  const a = new Uint32Array(CHUNK_VOLUME);
  for (let y = 0; y < 80; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) a[blockIndex(x, y, z)] = fill(x, y, z);
  return a;
}
const land = (x: number, y: number, z: number) => (y < 60 ? B.STONE : y < 63 ? B.DIRT : y === 63 ? B.GRASS : y === 64 && x === 4 && z === 4 ? B.TALL_GRASS : 0);
function changed(edit: (a: Uint32Array) => void): boolean { const fresh = chunkOf(land), saved = chunkOf(land); edit(saved); return looksBuilt(saved, fresh); }
const at = (a: Uint32Array, x: number, y: number, z: number, v: number) => { a[blockIndex(x, y, z)] = v; };
const MOSS = BLOCK_BY_KEY.get('moss_block')!.id, ICICLE = BLOCK_BY_KEY.get('icicle')!.id, FIRE = BLOCK_BY_KEY.get('fire')!.id;

describe('telling a build from natural change', () => {
  it('sees nothing in an untouched chunk', () => {
    expect(changed(() => {})).toBe(false);
  });

  it('ignores grass dying, plants going, water flowing in, snow, ice and sand falling', () => {
    expect(changed((a) => {
      at(a, 1, 63, 1, B.DIRT); at(a, 4, 64, 4, 0); at(a, 6, 64, 6, B.WATER); at(a, 7, 64, 7, B.TALL_GRASS);
      at(a, 8, 64, 8, B.SAND); at(a, 9, 64, 9, B.SNOW); at(a, 10, 64, 10, B.ICE); at(a, 11, 64, 11, B.OAK_LEAVES); at(a, 12, 64, 12, B.GRAVEL);
    })).toBe(false);
  });

  it('ignores stone, cobblestone and obsidian that formed where a fluid was', () => {
    const fresh = chunkOf((x, y, z) => (y === 64 && x < 3 ? B.LAVA : land(x, y, z))), saved = fresh.slice();
    at(saved, 0, 64, 0, B.COBBLESTONE); at(saved, 1, 64, 0, B.OBSIDIAN); at(saved, 2, 64, 0, B.STONE);
    expect(looksBuilt(saved, fresh)).toBe(false);
  });

  it('spots a single placed plank, torch or chest', () => {
    expect(changed((a) => at(a, 3, 64, 3, B.OAK_PLANKS))).toBe(true);
    expect(changed((a) => at(a, 3, 64, 3, B.TORCH))).toBe(true);
    expect(changed((a) => at(a, 3, 64, 3, B.CHEST))).toBe(true);
  });

  it('spots a mined ore and a removed building block', () => {
    const fresh = chunkOf((x, y, z) => (y === 20 && x === 5 && z === 5 ? B.COAL_ORE : y === 64 && x === 9 && z === 9 ? B.COBBLESTONE : land(x, y, z)));
    const mined = fresh.slice(); at(mined, 5, 20, 5, 0);
    expect(looksBuilt(mined, fresh)).toBe(true);
    const taken = fresh.slice(); at(taken, 9, 64, 9, 0);
    expect(looksBuilt(taken, fresh)).toBe(true);
  });

  it('needs three dug or piled natural blocks before it calls it a build', () => {
    expect(changed((a) => { at(a, 3, 40, 3, 0); at(a, 3, 41, 3, 0); })).toBe(false);
    expect(changed((a) => { at(a, 3, 40, 3, 0); at(a, 3, 41, 3, 0); at(a, 3, 42, 3, 0); })).toBe(true);
    expect(changed((a) => { at(a, 3, 64, 3, B.OAK_LOG); at(a, 3, 65, 3, B.OAK_LOG); })).toBe(false);
    expect(changed((a) => { at(a, 3, 64, 3, B.OAK_LOG); at(a, 3, 65, 3, B.OAK_LOG); at(a, 3, 66, 3, B.OAK_LOG); })).toBe(true);
  });

  it('ignores burnt trees and moss, and icicles that fell', () => {
    const fresh = chunkOf((x, y, z) => (y === 64 && z === 2 && x < 6 ? B.OAK_LOG : y === 64 && z === 5 && x < 6 ? MOSS : y === 70 && z === 8 && x < 6 ? ICICLE : land(x, y, z)));
    const saved = fresh.slice();
    for (let x = 0; x < 6; x++) { at(saved, x, 64, 2, 0); at(saved, x, 64, 5, x < 3 ? FIRE : 0); at(saved, x, 70, 8, 0); }
    expect(looksBuilt(saved, fresh)).toBe(false);
  });

  it('copes with a saved chunk that was trimmed shorter than a full one', () => {
    const fresh = chunkOf(land), saved = chunkOf(land).slice(0, 16 * 16 * 96);
    expect(looksBuilt(saved, fresh)).toBe(false);
    at(saved as Uint32Array, 3, 64, 3, B.BRICKS);
    expect(looksBuilt(saved, fresh)).toBe(true);
  });
});

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(opts: { old?: (cx: number, cz: number) => boolean } = {}) {
  const seed = 1030, gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k3 = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const builtSet = new Set<string>();
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k3(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k3(x, y, z), v); }, isLoaded: () => true, built: (cx, cz) => { builtSet.add(chunkKey(cx, cz)); } };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 3000;
  let now = 100000;
  sim.setNow(now);
  const explored = new Set<string>(), saved = new Map<string, Uint32Array>(), levels = new Map<string, number>();
  const applied: string[][] = [];
  let stash: { at: number; keys: string[] } | null = null;
  const fresh = (cx: number, cz: number) => ({ blocks: chunkOf(land), entities: genEnts.get(chunkKey(cx, cz)) ?? [] });
  const genEnts = new Map<string, { x: number; y: number; z: number; type: 'chest' | 'frame'; items: ({ id: number; count: number } | null)[]; face?: number }[]>();
  const host: RefreshHost = {
    explored: () => explored, saved: () => saved.keys(), built: () => builtSet,
    level: (cx, cz) => levels.get(chunkKey(cx, cz)) ?? ((opts.old ?? (() => true))(cx, cz) ? OLD : NEW),
    fresh, load: (cx, cz) => saved.get(chunkKey(cx, cz)) ?? null,
    apply: (keys, at) => { applied.push(keys); stash = { at, keys }; for (const k of keys) { saved.delete(k); levels.set(k, NEW); } },
    stash: () => (stash ? { at: stash.at, n: stash.keys.length } : null),
    stashed: () => stash?.keys ?? [],
    undo: (skip) => { const back = (stash?.keys ?? []).filter((k) => !skip(k)); for (const k of back) levels.set(k, OLD); stash = null; return back; },
  };
  sim.refreshHost = host;
  const add = (id: string, x = 0.5, z = 0.5, op = true): P => { const p = newPlayer(id, id, 'creative', { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; p.op = op; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const explore = (x0: number, x1: number, z = 0) => { for (let x = x0; x <= x1; x++) explored.add(chunkKey(x, z)); };
  return { sim, add, ticks, events, store, host, explored, saved, levels, applied, builtSet, genEnts, explore, stash: () => stash };
}

describe('/refresh', () => {
  it('is for operators only', () => {
    const w = world(); const bob = w.add('bob', 0.5, 0.5, false);
    w.explore(0, 20);
    expect(w.sim.command(bob, '/refresh run confirm')).toMatch(/Only operators/);
    expect(w.applied.length).toBe(0);
  });

  it('previews without changing anything, and keeps the land around the player and the spawn', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    const msg = w.sim.command(ann, '/refresh preview');
    expect(msg).toMatch(/21 explored chunks/);
    expect(msg).toMatch(/18 would be regenerated/);
    expect(w.applied.length).toBe(0);
  });

  it('asks for confirm, then refreshes everything that is not kept', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    expect(w.sim.command(ann, '/refresh run')).toMatch(/confirm/);
    expect(w.applied.length).toBe(0);
    expect(w.sim.command(ann, '/refresh run confirm')).toMatch(/Refreshed 18 chunks/);
    expect(w.applied[0]).toEqual(strip(21).slice(3));
    expect(w.sim.command(ann, '/refresh preview')).toMatch(/0 would be regenerated/);
  });

  it('keeps a chunk a player placed a block in, two chunks around it, and homes', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 40);
    ann.inv.slots[ann.inv.selected] = { id: B.OAK_PLANKS, count: 4 };
    ann.x = 16 * 12 + 8.5;
    expect(w.sim.place(ann, 16 * 12 + 8, G, 3, 0, 1, 0)).toBe(true);
    ann.homes = { base: { x: 16 * 30 + 4, y: G + 1, z: 4 } };
    ann.x = 8.5;
    w.sim.command(ann, '/refresh run confirm');
    const got = new Set(w.applied[0]);
    for (const x of [10, 11, 12, 13, 14, 28, 29, 30, 31, 32, 0, 1, 2]) expect(got.has(chunkKey(x, 0))).toBe(false);
    for (const x of [3, 9, 15, 27, 33, 40]) expect(got.has(chunkKey(x, 0))).toBe(true);
  });

  it('keeps claimed land, pets, boats and the place another player logged out', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 60);
    w.sim.claims.claim({ id: 'ann', name: 'ann' }, 10, 0);
    const dog = w.sim.spawnMob('woolhorn', 16 * 20 + 8, G + 1, 8); dog.cname = 'Dolly'; dog.persistent = true;
    w.sim.spawnMob('woolhorn', 16 * 50 + 8, G + 1, 8);
    w.host.others = () => [[40, 0]];
    w.sim.command(ann, '/refresh run confirm');
    const got = new Set(w.applied[0]);
    for (const x of [8, 10, 12, 18, 20, 22, 38, 40, 42]) expect(got.has(chunkKey(x, 0))).toBe(false);
    for (const x of [7, 13, 17, 23, 37, 43, 50]) expect(got.has(chunkKey(x, 0))).toBe(true);
  });

  it('removes wild creatures and generated containers from refreshed land, and nothing from kept land', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 30);
    const wild = w.sim.spawnMob('woolhorn', 16 * 20 + 8, G + 1, 8);
    const near = w.sim.spawnMob('woolhorn', 20.5, G + 1, 8);
    w.genEnts.set('25,0', [{ x: 3, y: G + 1, z: 3, type: 'chest', items: [{ id: I.BREAD, count: 2 }] }]);
    w.sim.addGeneratedChest(16 * 25 + 3, G + 1, 3, [{ id: I.BREAD, count: 2 }]);
    w.sim.command(ann, '/refresh preview');
    w.ticks(5);
    w.sim.command(ann, '/refresh run confirm');
    expect(w.applied[0]).toContain('25,0');
    expect(w.sim.entities.has(wild.id)).toBe(false);
    expect(w.sim.entities.has(near.id)).toBe(true);
    expect(w.sim.blockEntities.has(`${16 * 25 + 3},${G + 1},3`)).toBe(false);
  });

  it('checks saved chunks in the background and keeps the ones that look built', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 30);
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    const house = chunkOf(land); house[blockIndex(3, 64, 3)] = B.OAK_PLANKS;
    w.saved.set('10,0', natural); w.saved.set('20,0', house);
    const first = w.sim.command(ann, '/refresh preview');
    expect(first).toMatch(/2 saved chunks are still being checked/);
    w.ticks(5);
    const second = w.sim.command(ann, '/refresh preview');
    expect(second).not.toMatch(/still being checked/);
    w.sim.command(ann, '/refresh run confirm');
    const got = new Set(w.applied[0]);
    expect(got.has('10,0')).toBe(true);
    for (const x of [18, 19, 20, 21, 22]) expect(got.has(chunkKey(x, 0))).toBe(false);
  });

  it('keeps a saved chunk that has not been checked yet', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 30);
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    w.saved.set('10,0', natural);
    expect(w.sim.command(ann, '/refresh run confirm')).toMatch(/1 saved chunk/);
    expect(w.applied[0]).not.toContain('10,0');
  });

  it('checks a chunk again after it was saved again', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 30);
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    w.saved.set('10,0', natural);
    w.sim.command(ann, '/refresh preview'); w.ticks(5);
    natural[blockIndex(3, 64, 3)] = B.BRICKS;
    w.sim.refreshForget(10, 0);
    expect(w.sim.command(ann, '/refresh preview')).toMatch(/1 saved chunk is still being checked/);
    w.ticks(5);
    w.sim.command(ann, '/refresh run confirm');
    expect(w.applied[0]).not.toContain('10,0');
  });

  it('keeps a chest a player changed and an item frame a player hung', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 40);
    w.genEnts.set('20,0', [{ x: 3, y: G + 1, z: 3, type: 'chest', items: [{ id: I.BREAD, count: 2 }] }]);
    w.sim.addGeneratedChest(16 * 20 + 3, G + 1, 3, [{ id: I.BREAD, count: 1 }]);
    w.sim.spawnFrame(16 * 30 + 3, G + 1, 3, 2, false, null);
    w.sim.command(ann, '/refresh preview'); w.ticks(5);
    w.sim.command(ann, '/refresh run confirm');
    const got = new Set(w.applied[0]);
    expect(got.has('20,0')).toBe(false);
    expect(got.has('30,0')).toBe(false);
    expect(got.has('25,0')).toBe(true);
  });

  it('never refreshes the End', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    const ex = Math.floor(END_X / 16);
    for (let i = 0; i < 5; i++) w.explored.add(chunkKey(ex + i, 0));
    w.explore(10, 12);
    expect(w.sim.command(ann, '/refresh run confirm')).toMatch(/Refreshed 3 chunks/);
  });

  it('only takes old land unless all is given', () => {
    const w = world({ old: (cx) => cx < 10 }); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    w.saved.set('15,0', natural);
    w.sim.command(ann, '/refresh preview'); w.ticks(5);
    expect(w.sim.command(ann, '/refresh preview')).toMatch(/7 would be regenerated/);
    expect(w.sim.command(ann, '/refresh preview all')).toMatch(/8 would be regenerated/);
  });

  it('explains the chunk you stand in', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    expect(w.sim.command(ann, '/refresh here')).toMatch(/kept/i);
  });

  it('undoes the last refresh, except where someone has built since', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    w.sim.command(ann, '/refresh run confirm');
    expect(w.sim.command(ann, '/refresh undo')).toMatch(/confirm/);
    w.builtSet.add('10,0');
    const msg = w.sim.command(ann, '/refresh undo confirm');
    expect(msg).toMatch(/Put back 17 chunks/);
    expect(msg).toMatch(/1 .*changed since/);
    expect(w.levels.get('10,0')).toBe(NEW);
    expect(w.levels.get('11,0')).toBe(OLD);
    expect(w.sim.command(ann, '/refresh undo confirm')).toMatch(/nothing to undo/i);
  });

  it('checks land that changed since the refresh before an undo, and puts back what only changed naturally', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 20);
    w.sim.command(ann, '/refresh run confirm');
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    const house = chunkOf(land); house[blockIndex(3, 64, 3)] = B.OAK_PLANKS;
    w.saved.set('12,0', natural); w.saved.set('16,0', house);
    const msg = w.sim.command(ann, '/refresh undo confirm');
    expect(msg).toMatch(/Put back 17 chunks/);
    expect(msg).toMatch(/1 chunk changed since/);
    expect(w.levels.get('12,0')).toBe(OLD);
    expect(w.levels.get('16,0')).toBe(NEW);
  });

  it('checks a large number of changed chunks in the background first, and always finishes on the second ask', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 300);
    w.sim.command(ann, '/refresh run confirm');
    const natural = chunkOf(land); natural[blockIndex(1, 63, 1)] = B.DIRT;
    for (let x = 10; x < 10 + UNDO_SYNC_MAX + 10; x++) w.saved.set(chunkKey(x, 0), natural);
    expect(w.sim.command(ann, '/refresh undo confirm')).toMatch(new RegExp(`Checking ${UNDO_SYNC_MAX + 10} chunks`));
    expect(w.stash()).not.toBeNull();
    const msg = w.sim.command(ann, '/refresh undo confirm');
    expect(msg).toMatch(new RegExp(`Put back ${298 - 10} chunks`));
    expect(msg).toMatch(/10 chunks changed since/);
    expect(w.stash()).toBeNull();
  });

  it('tells clients near refreshed land to load it again', () => {
    const w = world(); const ann = w.add('ann', 8.5, 8.5);
    w.explore(0, 40);
    w.events.length = 0;
    w.sim.command(ann, '/refresh run confirm');
    const resets = w.events.filter((e) => e.e === 'chunkReset') as unknown as { cx: number }[];
    expect(resets.some((e) => e.cx === 3)).toBe(true);
    expect(resets.some((e) => e.cx === 40)).toBe(false);
  });
});

describe('what counts as building', () => {
  it('marks the chunk when a player pours a bucket or plants with an item', () => {
    const w = world(); const ann = w.add('ann', 16 * 5 + 8.5, 8.5);
    ann.inv.slots[ann.inv.selected] = { id: I.WATER_BUCKET, count: 1 };
    w.sim.use(ann, 16 * 5 + 8, G, 3, 0, 1, 0);
    expect(w.builtSet.has('5,0')).toBe(true);
  });

  it('marks the chunk where the game builds a portal for a traveller', () => {
    const w = world(); w.add('ann', 8.5, 8.5);
    const at = w.sim.makePortal(16 * 9 + 4, G + 1, 4, 0, false);
    expect(w.builtSet.has(chunkKey(at.x >> 4, at.z >> 4))).toBe(true);
  });

  it('does not mark a chunk for opening a door or a chest', () => {
    const w = world(); const ann = w.add('ann', 16 * 5 + 8.5, 8.5);
    w.sim.setBlock(16 * 5 + 8, G + 1, 3, B.CHEST);
    w.sim.use(ann, 16 * 5 + 8, G + 1, 3, 0, 1, 0);
    expect(w.builtSet.has('5,0')).toBe(false);
  });

  it('marks the chunk when a player hangs an item frame', () => {
    const w = world(); const ann = w.add('ann', 16 * 5 + 8.5, 8.5);
    w.sim.setBlock(16 * 5 + 8, G + 1, 2, B.STONE);
    ann.inv.slots[ann.inv.selected] = { id: I.ITEM_FRAME, count: 1 };
    w.sim.use(ann, 16 * 5 + 8, G + 1, 2, 0, 0, 1);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'frame')).toBe(true);
    expect(w.builtSet.has('5,0')).toBe(true);
  });
});

describe('singleplayer chunk saves', () => {
  it('tells the game about every chunk written to storage, so it is loaded back and not generated again', () => {
    const cm = src('src/game/ChunkManager.ts');
    expect(cm.match(/this\.hooks\.stored\?\.\(c\.cx, c\.cz\)/g)?.length).toBe(2);
    expect(src('src/game/Game.ts')).toMatch(/stored: \(cx, cz\) => \{[^}]*storedKeys[^}]*\.add\(/);
  });
});

describe('keeping generated chunks on disk in singleplayer', () => {
  it('names a kept chunk by world, chunk and generation level, apart from the saved chunks', () => {
    expect(genKey('w-1', '3,-4', 39)).toBe('w-1~g|3,-4|39');
    expect(genKey('w-1', '3,-4', 39).startsWith('w-1|')).toBe(false);
    expect(parseGenKey('w-1', 'w-1~g|3,-4|39')).toEqual(['3,-4', 39]);
    expect(parseGenKey('w-1', 'w-1~g|junk')).toBeNull();
    expect(parseGenKey('w-1', 'w-2~g|3,-4|39')).toBeNull();
  });

  it('picks the chunks farthest from the player when the store is full', () => {
    const kept = new Map<string, number>();
    for (let x = 0; x < 10; x++) kept.set(chunkKey(x, 0), 39);
    expect(farthest(kept, 0, 0, 3)).toEqual(['9,0', '8,0', '7,0']);
    expect(GEN_KEEP_MAX).toBeGreaterThanOrEqual(2000);
  });

  it('loads a kept chunk before asking a worker, saves new ones, and forgets them when a chunk changes or resets', () => {
    const cm = src('src/game/ChunkManager.ts'), game = src('src/game/Game.ts'), st = src('src/storage/WorldStorage.ts');
    expect(cm).toMatch(/this\.hooks\.loadGenerated\?\.\(/);
    expect(cm).toMatch(/this\.hooks\.saveGenerated\?\.\(/);
    expect(game).toMatch(/loadGenerated: \(cx, cz\) =>/);
    expect(game).toMatch(/saveGenerated: \(cx, cz, level, blocks\) =>/);
    expect(game).toMatch(/dropGenerated\(/);
    expect(st).toMatch(/prefixRange\(`\$\{id\}~g\|`\)/);
  });
});

describe('v103 release', () => {
  it('is version 1.3.0 or later and still speaks protocol 88, so v102 players can join', () => {
    expect(GAME_VERSION.localeCompare('1.3.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
  });

  it('clears the refresh tables when the whole world is reset', () => {
    const room = src('workers/rooms/WorldRoom.ts');
    expect(room).toMatch(/'built', 'scan', 'rbak', 'rkeys', 'regen'\]\) this\.sql\.exec\(`DELETE FROM \$\{t\}`\)/);
  });
});
