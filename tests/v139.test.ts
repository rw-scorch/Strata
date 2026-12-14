import { describe, it, expect } from 'vitest';
import { planMonument, buildMonument, roomIndex, ROOF, LEFT_WING, RIGHT_WING, Room } from '../src/core/worldgen/monumentJava';
import { compileLandmark, LandmarkPlan, MONUMENT_RISE } from '../src/core/worldgen/landmarks';
import { MONUMENT2_LEVEL, GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, MONUMENT_HALF, Box3 } from '../src/core/sim/WorldSim';
import { B, NB, makeBlock, blockId } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION } from '../src/core/constants';
import { Rng } from '../src/core/rng';

const K = { gray: 1, light: 2, black: 3, lamp: 4, gold: 5, sponge: 6, air: 0 };
function build(seed: number) {
  const m = new Map<string, number>(), fills: [number, number, number][] = [], mobs: [number, number, number, string][] = [];
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const plan = buildMonument({ set: (x, y, z, v) => { m.set(key(x, y, z), v); }, get: (x, y, z) => m.get(key(x, y, z)), found: (x, y, z) => { fills.push([x, y, z]); }, mob: (x, y, z, t) => { mobs.push([x, y, z, t]); } }, K, new Rng(seed));
  const count = (v: number) => [...m.values()].filter((q) => q === v).length;
  return { m, fills, mobs, plan, count, at: (x: number, y: number, z: number) => m.get(key(x, y, z)) };
}

describe('v139 Java ocean monuments', () => {
  it('lays out a room graph like Java: 5 by 5 by 3 grid, entry at the front, a 2 by 2 by 2 core, every room reachable', () => {
    for (let s = 1; s <= 40; s++) {
      const p = planMonument(new Rng(s));
      const grid = p.rooms.filter((q) => !q.special);
      expect(grid.length).toBe(46);
      expect(p.rooms.filter((q) => q.special).map((q) => q.index).sort()).toEqual([LEFT_WING, RIGHT_WING, ROOF]);
      expect(p.source.index).toBe(roomIndex(2, 0, 0));
      expect(Math.floor(p.core.index / 5) % 5).toBe(2);
      expect(grid.every((q) => q.claimed)).toBe(true);
      let scan = 100000;
      for (const q of grid) expect(q.reaches(scan++)).toBe(true);
      const kinds = p.placed.map((x) => x.kind);
      expect(kinds[0]).toBe('entry');
      expect(kinds[1]).toBe('core');
      expect(kinds.every((k) => ['entry', 'core', 'xy', 'yz', 'z', 'x', 'y', 'top', 'simple'].includes(k))).toBe(true);
    }
  });

  it('closes some doorways but never cuts a room off', () => {
    let closed = 0;
    for (let s = 1; s <= 20; s++) { const p = planMonument(new Rng(s)); for (const q of p.rooms) if (!q.special) for (let d = 0; d < 6; d++) if (q.links[d] && !q.open[d]) closed++; }
    expect(closed).toBeGreaterThan(100);
  });

  it('builds the 58 by 58 building with a gold core, three elder guardians and its pillars', () => {
    const w = build(7);
    expect(w.count(K.gold)).toBe(8);
    expect(w.mobs.filter((q) => q[3] === 'elderwarden').length).toBe(3);
    expect(w.mobs).toContainEqual([28, 14, 28, 'elderwarden']);
    let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [k, v] of w.m) { if (v === K.air) continue; const [x, y] = k.split(',').map(Number); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    expect([x0, x1]).toEqual([0, 57]);
    expect(y1).toBeLessThanOrEqual(22);
    expect(w.fills.length).toBe(16 * 23);
    expect(w.at(0, 0, 0)).toBe(K.light);
    expect(w.at(28, 21, 27)).toBe(K.gray);
    expect(w.at(28, 21, 28)).toBe(K.air);
    expect(w.count(K.lamp)).toBeGreaterThan(40);
  });

  it('puts wet sponges in some rooms, as in Java', () => {
    let sponge = 0;
    for (let s = 1; s <= 12; s++) sponge += build(s).count(K.sponge);
    expect(sponge).toBeGreaterThan(0);
  });

  it('uses the Java layout only for monuments in newly explored land', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(MONUMENT2_LEVEL);
    const plan: LandmarkPlan = { kind: 'ocean_monument', id: 'ocean_monument:9,9', x: 1000, y: SEA_LEVEL - 26, z: 1000, rot: 1, seed: 1234, variant: 0, wet: true, bounds: { x0: 964, y0: 0, z0: 964, x1: 1036, y1: 60, z1: 1036 }, biome: 'deep_ocean' };
    const gold = (lv: number) => { let n = 0; for (const a of compileLandmark(plan, lv).vox.values()) for (let i = 0; i < a.length; i += 4) if (a[i + 3] === B.GOLD_BLOCK) n++; return n; };
    const elders = (lv: number) => [...compileLandmark(plan, lv).ents.values()].flat().filter((e) => e.mob === 'elderwarden').length;
    expect(gold(MONUMENT2_LEVEL)).toBe(8);
    expect(elders(MONUMENT2_LEVEL)).toBe(3);
    expect(gold(MONUMENT2_LEVEL - 1)).not.toBe(8);
    expect(compileLandmark(plan, MONUMENT2_LEVEL - 1)).toBe(compileLandmark(plan, 20));
    expect(MONUMENT_RISE).toBe(2);
  });

  it('spawns guardians in packs of two to four anywhere in the monument, and nothing in peaceful', () => {
    const blocks = new Map<string, number>();
    const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y < 10 ? B.STONE : y <= SEA_LEVEL ? B.WATER : 0), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
    const sim = new WorldSim({ seed: 3, store, gen: new WorldGenerator(3, null), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 80, z: 0.5 } });
    for (let x = -40; x <= 40; x++) for (let z = -40; z <= 40; z++) store.setBlock(x, SEA_LEVEL - 4, z, makeBlock(NB.PRISMARINE));
    const priv = sim as unknown as { spawnGuardians(x: number, y: number, z: number, b: Box3): number; monumentAt(x: number, y: number, z: number): Box3 | null; gen: { landmarksNear: unknown } };
    const box: Box3 = { x0: -MONUMENT_HALF, x1: MONUMENT_HALF, y0: 20, y1: 50, z0: -MONUMENT_HALF, z1: MONUMENT_HALF };
    let total = 0;
    for (let i = 0; i < 30; i++) {
      const n = priv.spawnGuardians(0, 30, 0, box);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(4);
      total += n;
    }
    const gs = [...sim.entities.values()].filter((e) => e.type === 'spinewarden');
    expect(gs.length).toBe(total);
    expect(gs.every((e) => Math.abs(e.x) <= MONUMENT_HALF + 1 && e.y >= 20 && e.y <= 51)).toBe(true);
    (sim as unknown as { difficulty: string }).difficulty = 'peaceful';
    expect(priv.spawnGuardians(0, 30, 0, box)).toBe(0);
    const p = { kind: 'ocean_monument', x: 0, y: SEA_LEVEL - 26, z: 0 };
    priv.gen.landmarksNear = () => [p];
    store.setBlock(0, SEA_LEVEL - 26, 0, makeBlock(NB.PRISMARINE_BRICKS));
    expect(priv.monumentAt(10, SEA_LEVEL - 20, 10)).toBeTruthy();
    expect(priv.monumentAt(40, SEA_LEVEL - 20, 10)).toBe(null);
    store.setBlock(0, SEA_LEVEL - 26, 0, B.WATER);
    expect(priv.monumentAt(10, SEA_LEVEL - 20, 10)).toBe(null);
  });

  it('rarely spawns guardians under open sky, like Java', () => {
    const blocks = new Map<string, number>();
    const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y < 10 ? B.STONE : y <= SEA_LEVEL ? B.WATER : 0), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
    const sim = new WorldSim({ seed: 4, store, gen: new WorldGenerator(4, null), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 80, z: 0.5 } });
    const priv = sim as unknown as { guardianSpot(x: number, y: number, z: number): boolean };
    let ok = 0;
    for (let i = 0; i < 2000; i++) if (priv.guardianSpot(0, 30, 0)) ok++;
    expect(ok / 2000).toBeGreaterThan(0.02);
    expect(ok / 2000).toBeLessThan(0.09);
    store.setBlock(0, SEA_LEVEL - 2, 0, makeBlock(NB.PRISMARINE));
    expect(priv.guardianSpot(0, 30, 0)).toBe(true);
    expect(priv.guardianSpot(0, 10, 0)).toBe(false);
  });

  it('is Strata 1.39.0 or later', () => { expect(GAME_VERSION.localeCompare('1.39.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
void Room;
