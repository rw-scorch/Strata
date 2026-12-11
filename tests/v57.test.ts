import { describe, it, expect } from 'vitest';
import { BLOCKS, SU, WALL_MATS, wallId, isWall, SHAPE_MATS, slabItem, stairsItem, CAVE_TEX } from '../src/core/blocks';
import { getItem, ITEM_BY_KEY } from '../src/core/items';
import { craftResult, emptyInv } from '../src/core/inventory';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';

describe('v57 sulfur and cinnabar blocks', () => {
  it('defines both full block sets with walls, slabs and stairs', () => {
    for (const k of ['sulfur', 'potent_sulfur', 'polished_sulfur', 'sulfur_bricks', 'chiseled_sulfur', 'cinnabar', 'polished_cinnabar', 'cinnabar_bricks', 'chiseled_cinnabar', 'sulfur_spike']) expect(ITEM_BY_KEY.get(k), k).toBeTruthy();
    for (const k of ['sulfur', 'polished_sulfur', 'sulfur_brick', 'cinnabar', 'polished_cinnabar', 'cinnabar_brick']) {
      const i = SHAPE_MATS.findIndex((m) => m.key === k);
      expect(getItem(slabItem(i))?.key).toBe(`${k}_slab`);
      expect(getItem(stairsItem(i))?.key).toBe(`${k}_stairs`);
      const w = WALL_MATS.findIndex(([wk]) => wk === k);
      expect(BLOCKS[wallId(w)]?.key).toBe(`${k}_wall`);
      expect(isWall(wallId(w))).toBe(true);
    }
    expect(BLOCKS[wallId(0)].key).toBe('cobblestone_wall');
    const inv = emptyInv();
    for (const i of [0, 1, 2, 3]) inv.craft[i] = { id: SU.SULFUR, count: 1 };
    inv.craftSize = 2;
    expect(craftResult(inv)?.stack).toMatchObject({ id: SU.POLISHED_SULFUR, count: 4 });
  });
  it('has fallback textures for every new face', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (let id = SU.SULFUR; id <= SU.SULFUR_SPIKE; id++) for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key}:${f}`).toBe(true);
    for (const t of CAVE_TEX.filter((t) => t.startsWith('sulfur_spike'))) expect(keys.has(t), t).toBe(true);
    expect(CAVE_TEX.filter((t) => t.startsWith('sulfur_spike')).length).toBe(10);
    expect(defaultItemTexture('sulfur_spike')).toBeTruthy();
  });
});

import { WorldSim, WorldStore, newPlayer, SimEvent, entExtra } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { B, blockId, makeBlock } from '../src/core/blocks';
import { I, toolId } from '../src/core/items';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { bubbleColumn } from '../src/core/physics';
import { inSulfurGas, geyserAt } from '../src/core/geyser';
import { archetypeOf } from '../src/core/sim/sulfurCube';
import type { ItemStack } from '../src/core/inventory';

function world() {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * 160)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { store.setBlock(x, 63, z, B.STONE); store.setBlock(x, 64, z, B.GRASS); }
  const events: SimEvent[] = [];
  let now = 1000;
  const sim = new WorldSim({ seed: 57, store, gen: new WorldGenerator(57), difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0, y: 65, z: 0 } });
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 65, z: 0.5 });
  sim.addPlayer(p);
  p.x = 0.5; p.y = 65; p.z = 0.5; p.op = true;
  const run = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (st: ItemStack | null) => { p.inv.slots[0] = st; p.inv.selected = 0; };
  return { sim, store, events, p, run, hold };
}

function hashLevels(lvs: number[]): string {
  const g = new WorldGenerator(777);
  const out: string[] = [];
  for (const lv of lvs) {
    let h = 2166136261;
    for (const [cx, cz] of [[0, 0], [-3, -3], [5, 9], [26, -26], [40, 12], [-60, 33], [100, -80], [7, 200], [-150, 90], [300, 300]]) {
      const b = g.generate(cx, cz, lv).blocks;
      for (let i = 0; i < b.length; i++) { if (i >= 40960) { if (b[i]) h ^= 0xdead; continue; } h ^= b[i]; h = Math.imul(h, 16777619) >>> 0; }
    }
    out.push(`${lv}:${h}`);
  }
  return out.join(' ');
}

describe('v57 sulfur caves', () => {
  it('leaves older terrain levels untouched', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(19);
    expect(hashLevels([1, 9, 13, 16, 17, 18])).toBe('1:3598353780 9:2709883817 13:248255297 16:1559380760 17:399685742 18:3132565204');
  });
  it('generates sulfur, cinnabar, spikes and potent sulfur pools in new terrain', () => {
    const g = new WorldGenerator(777);
    expect(g.caveBiomeName(-72, 30, -696, 19)).toBe('Brimstone Hollows');
    expect(g.caveBiomeName(-72, 30, -696, 18)).not.toBe('Brimstone Hollows');
    const t: Record<number, number> = {};
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const b = g.generate(-5 + dx, -44 + dz, 19).blocks;
      for (let i = 0; i < b.length; i++) { const id = blockId(b[i]); if (id >= SU.SULFUR && id <= SU.SULFUR_SPIKE) t[id] = (t[id] ?? 0) + 1; }
    }
    expect(t[SU.SULFUR]).toBeGreaterThan(500);
    expect(t[SU.CINNABAR]).toBeGreaterThan(200);
    expect(t[SU.SULFUR_SPIKE]).toBeGreaterThan(50);
    expect(t[SU.POTENT_SULFUR]).toBeGreaterThan(10);
  });
});

describe('v57 potent sulfur', () => {
  it('gives off gas over water and drives a geyser over magma', () => {
    const w = world();
    w.store.setBlock(3, 64, 3, makeBlock(SU.POTENT_SULFUR));
    for (let y = 65; y <= 67; y++) w.store.setBlock(3, y, 3, B.WATER);
    expect(inSulfurGas(w.store, 3.5, 67, 3.5, 1.8)).toBe(true);
    expect(inSulfurGas(w.store, 9.5, 67, 9.5, 1.8)).toBe(false);
    expect(bubbleColumn(w.store, 3.5, 66, 3.5)).toBe(0);
    w.store.setBlock(3, 63, 3, B.MAGMA_BLOCK);
    expect(bubbleColumn(w.store, 3.5, 66, 3.5)).toBe(0);
    expect(geyserAt(w.store, 3, 64, 3)?.heat).toBe(1);
  });
  it('makes a player in the gas nauseous', () => {
    const w = world();
    w.store.setBlock(0, 64, 0, makeBlock(SU.POTENT_SULFUR));
    w.store.setBlock(0, 65, 0, B.WATER);
    w.run(25);
    expect(w.p.nauseaT ?? 0).toBeGreaterThan(40);
    expect(w.events.some((e) => e.e === 'effect' && e.k === 'nausea')).toBe(true);
  });
});

describe('v57 sulfur cube', () => {
  it('sorts blocks into archetypes', () => {
    expect(archetypeOf(B.OAK_PLANKS)?.k).toBe('bouncy');
    expect(archetypeOf(B.STONE)?.k).toBe('slow_bouncy');
    expect(archetypeOf(B.ICE)?.k).toBe('fast_sliding');
    expect(archetypeOf(B.TNT)?.k).toBe('explosive');
    expect(archetypeOf(B.MAGMA_BLOCK)?.k).toBe('hot');
    expect(archetypeOf(B.WHITE_WOOL)?.k).toBe('light');
    expect(archetypeOf(SU.SULFUR)?.k).toBe('slow_bouncy');
    expect(archetypeOf(B.CHEST)).toBeNull();
    expect(archetypeOf(B.GLASS)).toBeNull();
  });
  it('swallows a block, gets punched around without taking damage, and gives it back to shears', () => {
    const w = world();
    const e = w.sim.spawnMob('sulfur_cube', 2.5, 65, 0.5);
    w.hold({ id: B.OAK_PLANKS, count: 3 });
    expect(w.sim.useEntity(w.p, e.id)).toBe(true);
    expect(e.cube).toBe(B.OAK_PLANKS);
    expect(w.p.inv.slots[0]?.count).toBe(2);
    expect(entExtra(e) >> 8).toBe(B.OAK_PLANKS);
    const hp = e.health;
    w.hold({ id: toolId(1, 3), count: 1 });
    w.p.yaw = -Math.PI / 2; w.p.pitch = -0.3;
    w.run(2);
    e.x = 2.5; e.z = 0.5; e.vx = e.vz = 0;
    w.sim.attack(w.p, e.id);
    expect(e.health).toBe(hp);
    w.run(1);
    expect(Math.hypot(e.vx, e.vz)).toBeGreaterThan(3);
    const x0 = e.x;
    w.run(10);
    expect(Math.abs(e.x - x0)).toBeGreaterThan(1);
    w.hold({ id: I.SHEARS, count: 1 });
    e.x = 2.5; e.z = 0.5;
    expect(w.sim.useEntity(w.p, e.id)).toBe(true);
    expect(e.cube).toBeUndefined();
    expect([...w.sim.entities.values()].some((o) => o.kind === 'item' && o.item?.id === B.OAK_PLANKS)).toBe(true);
  });
  it('goes into a bucket with its block and comes back out', () => {
    const w = world();
    const e = w.sim.spawnMob('sulfur_cube', 2.5, 65, 0.5);
    e.cube = B.ICE;
    w.hold({ id: I.BUCKET, count: 1 });
    expect(w.sim.useEntity(w.p, e.id)).toBe(true);
    expect(w.sim.entities.has(e.id)).toBe(false);
    expect(w.p.inv.slots[0]).toMatchObject({ id: I.SULFUR_CUBE_BUCKET, cb: B.ICE });
    expect(w.sim.use(w.p, 3, 64, 3, 0, 1, 0)).toBe(true);
    const back = [...w.sim.entities.values()].find((o) => o.type === 'sulfur_cube');
    expect(back?.cube).toBe(B.ICE);
    expect(w.p.inv.slots[0]?.id).toBe(I.BUCKET);
  });
  it('splits into two small cubes when beaten, and small ones grow on sulfur', () => {
    const w = world();
    const e = w.sim.spawnMob('sulfur_cube', 2.5, 65, 0.5);
    w.sim.hurtMob(e, 50, w.p.id, 0, 0);
    const small = [...w.sim.entities.values()].filter((o) => o.type === 'sulfur_cube');
    expect(small.length).toBe(2);
    expect(small.every((o) => o.size === 1)).toBe(true);
    const s0 = small[0];
    s0.x = 2.5; s0.z = 0.5;
    w.hold({ id: SU.SULFUR, count: 4 });
    for (let i = 0; i < 4; i++) w.sim.useEntity(w.p, s0.id);
    w.run(2);
    expect(s0.size).toBe(2);
  });
  it('a TNT cube lit with flint and steel blows up and leaves no cubes', () => {
    const w = world();
    const e = w.sim.spawnMob('sulfur_cube', 4.5, 65, 0.5);
    e.cube = B.TNT;
    w.hold({ id: I.FLINT_AND_STEEL, count: 1 });
    w.p.x = 3.5;
    expect(w.sim.useEntity(w.p, e.id)).toBe(true);
    w.run(130);
    expect([...w.sim.entities.values()].some((o) => o.type === 'sulfur_cube')).toBe(false);
    expect(w.events.some((ev) => ev.e === 'explode' || ev.e === 'boom' as never)).toBe(true);
  });
  it('a magma cube burns whoever touches it', () => {
    const w = world();
    const e = w.sim.spawnMob('sulfur_cube', 0.5, 65, 0.5);
    e.cube = B.MAGMA_BLOCK;
    w.run(25);
    expect(w.p.health).toBeLessThan(20);
  });
});

describe('v57 sulfur cube spawning', () => {
  it('spawns groups of large cubes on sulfur cave floors only', () => {
    const w = world();
    const sp = w.sim as unknown as { spawnSulfurCubes(x: number, y: number, z: number): number };
    w.p.x = 100; w.p.z = 100;
    expect(sp.spawnSulfurCubes(10, 65, 10)).toBe(0);
    for (let x = 5; x <= 15; x++) for (let z = 5; z <= 15; z++) w.store.setBlock(x, 64, z, makeBlock(SU.SULFUR));
    const n = sp.spawnSulfurCubes(10, 66, 10);
    expect(n).toBeGreaterThanOrEqual(2);
    expect([...w.sim.entities.values()].filter((o) => o.type === 'sulfur_cube').every((o) => o.size === 2)).toBe(true);
  });
});
