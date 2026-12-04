import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { B, PB, BLOCKS, blockId, blockMeta, makeBlock, litterCount, SHELF_GROWN, isLogLike, logAxis, AXIS_X, SHAPE_MATS, slabItem, stairsItem, isWoodFence, isGate, POPLAR_LEAVES, CAVE_TEX } from '../src/core/blocks';
import { I, getItem, toolId, isSpecial, ITEM_BY_KEY } from '../src/core/items';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { BIOMES } from '../src/core/worldgen/biomes';
import { craftResult, emptyInv, type ItemStack } from '../src/core/inventory';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';

function world() {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * 160)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { store.setBlock(x, 63, z, B.STONE); store.setBlock(x, 64, z, B.GRASS); }
  const events: SimEvent[] = [];
  let now = 1000;
  const sim = new WorldSim({ seed: 56, store, gen: new WorldGenerator(56), difficulty: 'peaceful', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0, y: 65, z: 0 } });
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 65, z: 0.5 });
  sim.addPlayer(p);
  p.x = 0.5; p.y = 65; p.z = 0.5; p.op = true;
  const run = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (st: ItemStack | null) => { p.inv.slots[0] = st; p.inv.selected = 0; };
  const dig = (x: number, y: number, z: number) => { sim.digStart(p, x, y, z); now += 30000; sim.setNow(now); return sim.digFinish(p, x, y, z); };
  return { sim, store, events, p, run, hold, dig };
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

describe('v56 terrain levels', () => {
  it('leaves every older generator level untouched', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(18);
    expect(hashLevels([1, 5, 9, 12, 13, 16, 17])).toBe('1:3598353780 5:925723092 9:2709883817 12:3148338079 13:248255297 16:1559380760 17:399685742');
  });
  it('appends the dappled forest biome without moving older indexes', () => {
    expect(BIOMES[24].id).toBe('warm_ocean');
    expect(BIOMES[25].id).toBe('dappled_forest');
    expect(BIOMES[25].name).toBe('Amberglade');
  });
  it('grows poplars, leaf litter and shelf mushrooms in new terrain only', () => {
    const g = new WorldGenerator(777);
    expect(g.biomeAt(-256, -1216, 18).id).toBe('dappled_forest');
    expect(g.biomeAt(-256, -1216, 17).id).not.toBe('dappled_forest');
    const count = (lv: number) => {
      const t: Record<number, number> = {};
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        const b = g.generate(-16 + dx, -76 + dz, lv).blocks;
        for (let i = 0; i < b.length; i++) { const id = blockId(b[i]); if (id >= PB.POPLAR_LOG && id <= PB.SHELF_MUSHROOM) t[id] = (t[id] ?? 0) + 1; }
      }
      return t;
    };
    const n = count(18);
    expect(n[PB.POPLAR_LOG]).toBeGreaterThan(50);
    for (const l of POPLAR_LEAVES) expect(n[l]).toBeGreaterThan(100);
    expect(n[PB.LEAF_LITTER]).toBeGreaterThan(50);
    expect(n[PB.SHELF_MUSHROOM]).toBeGreaterThan(3);
    expect(Object.keys(count(17)).length).toBe(0);
  });
});

describe('v56 poplar wood', () => {
  it('defines the full wood set with items and recipes', () => {
    for (const k of ['poplar_log', 'poplar_wood', 'stripped_poplar_log', 'stripped_poplar_wood', 'poplar_planks', 'poplar_sapling', 'poplar_fence', 'poplar_fence_gate', 'orange_poplar_leaves', 'yellow_poplar_leaves', 'red_poplar_leaves', 'leaf_litter', 'red_shrub', 'shelf_mushroom']) expect(ITEM_BY_KEY.get(k), k).toBeTruthy();
    expect(isWoodFence(PB.POPLAR_FENCE)).toBe(true);
    expect(isGate(PB.POPLAR_FENCE_GATE)).toBe(true);
    const i = SHAPE_MATS.findIndex((m) => m.key === 'poplar');
    expect(getItem(slabItem(i))?.key).toBe('poplar_slab');
    expect(getItem(stairsItem(i))?.key).toBe('poplar_stairs');
    const inv = emptyInv();
    inv.craft[0] = { id: PB.POPLAR_LOG, count: 1 };
    expect(craftResult(inv)?.stack).toMatchObject({ id: PB.POPLAR_PLANKS, count: 4 });
    expect(isLogLike(makeBlock(PB.POPLAR_LOG, AXIS_X))).toBe(true);
    expect(logAxis(makeBlock(PB.POPLAR_LOG, AXIS_X))).toBe(AXIS_X);
  });
  it('strips a poplar log with an axe and keeps its axis', () => {
    const w = world();
    w.store.setBlock(2, 65, 0, makeBlock(PB.POPLAR_LOG, AXIS_X));
    w.hold({ id: toolId(2, 1), count: 1 });
    w.sim.use(w.p, 2, 65, 0, -1, 0, 0);
    const v = w.store.getBlock(2, 65, 0);
    expect(blockId(v)).toBe(PB.STRIPPED_POPLAR_LOG);
    expect(logAxis(v)).toBe(AXIS_X);
  });
  it('grows a poplar from a sapling with bone meal', () => {
    const w = world();
    w.store.setBlock(3, 65, 3, makeBlock(PB.POPLAR_SAPLING));
    for (let k = 0; k < 40 && blockId(w.store.getBlock(3, 65, 3)) === PB.POPLAR_SAPLING; k++) w.sim.applyBoneMeal(3, 65, 3);
    expect(blockId(w.store.getBlock(3, 65, 3))).toBe(PB.POPLAR_LOG);
    let leaves = 0;
    for (let y = 66; y < 82; y++) for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) if ((POPLAR_LEAVES as readonly number[]).includes(blockId(w.store.getBlock(x, y, z)))) leaves++;
    expect(leaves).toBeGreaterThan(40);
  });
});

describe('v56 leaf litter and shelf mushrooms', () => {
  it('stacks leaf litter up to four and drops every layer', () => {
    const w = world();
    w.hold({ id: PB.LEAF_LITTER, count: 10 });
    expect(w.sim.use(w.p, 1, 64, 1, 0, 1, 0, true)).toBe(true);
    expect(litterCount(w.store.getBlock(1, 65, 1))).toBe(1);
    for (let k = 0; k < 3; k++) expect(w.sim.use(w.p, 1, 65, 1, 0, 1, 0, true)).toBe(true);
    expect(litterCount(w.store.getBlock(1, 65, 1))).toBe(4);
    expect(w.sim.use(w.p, 1, 65, 1, 0, 1, 0, true)).toBe(false);
    expect(w.sim.blockDrops(w.store.getBlock(1, 65, 1), null, false)).toEqual([{ id: PB.LEAF_LITTER, count: 4 }]);
  });
  it('only attaches shelf mushrooms to logs and bone meal makes them bigger', () => {
    const w = world();
    w.store.setBlock(2, 65, 0, makeBlock(PB.POPLAR_LOG));
    w.store.setBlock(-2, 65, 0, B.STONE);
    w.hold({ id: PB.SHELF_MUSHROOM, count: 4 });
    expect(w.sim.use(w.p, -2, 65, 0, 1, 0, 0, true)).toBe(false);
    expect(w.sim.use(w.p, 2, 65, 0, -1, 0, 0, true)).toBe(true);
    const v = w.store.getBlock(1, 65, 0);
    expect(blockId(v)).toBe(PB.SHELF_MUSHROOM);
    expect(w.sim.supported(1, 65, 0, v)).toBe(true);
    w.sim.applyBoneMeal(1, 65, 0);
    expect(blockMeta(w.store.getBlock(1, 65, 0)) & SHELF_GROWN).toBe(SHELF_GROWN);
    w.store.setBlock(2, 65, 0, 0);
    expect(w.sim.supported(1, 65, 0, w.store.getBlock(1, 65, 0))).toBe(false);
  });
  it('has fallback textures for every new block face', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (let id = PB.POPLAR_LOG; id <= PB.SHELF_MUSHROOM; id++) for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key}:${f}`).toBe(true);
    for (const t of ['shelf_mushroom_stage0', 'shelf_mushroom_stage1', 'weeping_vines', 'weeping_vines_plant', 'twisting_vines', 'twisting_vines_plant']) { expect(CAVE_TEX).toContain(t); expect(keys.has(t), t).toBe(true); }
    expect(defaultItemTexture('leaf_litter')).toBeTruthy();
    expect(defaultItemTexture('shelf_mushroom')).toBeTruthy();
  });
});

describe('v56 vines and special items', () => {
  it('weeping vines grow downward from the tip', () => {
    const w = world();
    w.store.setBlock(0, 80, 0, B.STONE);
    w.store.setBlock(0, 79, 0, B.WEEPING_VINES);
    const rt = (w.sim as unknown as { randomTick(x: number, y: number, z: number, v: number, id: number): void });
    for (let k = 0; k < 400; k++) rt.randomTick(0, 79, 0, w.store.getBlock(0, 79, 0), B.WEEPING_VINES);
    expect(blockId(w.store.getBlock(0, 78, 0))).toBe(B.WEEPING_VINES);
  });
  it('special tools are netherite in name and look', () => {
    for (const id of [I.AMETHYST_PICKAXE, I.AMETHYST_AXE, I.AMETHYST_SHOVEL, I.AMETHYST_HOE, I.AMETHYST_SWORD]) {
      const it = getItem(id)!;
      expect(isSpecial(id)).toBe(true);
      expect(it.name).toMatch(/^Netherite /);
      expect(it.texture).toMatch(/^cinderite_/);
      expect(defaultItemTexture(it.texture)).toBeTruthy();
    }
  });
});

describe('v56 teleporting into unloaded terrain', () => {
  it('does not suffocate a player whose chunk the server has not loaded yet', () => {
    const chunks = new Map<string, ChunkData>();
    const loaded = new Set<string>();
    const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * 160)); chunks.set(k, c); } return c; };
    const isL = (x: number, z: number) => loaded.has(`${x >> 4},${z >> 4}`);
    const store: WorldStore = { getBlock: (x, y, z) => (isL(x, z) ? get(x >> 4, z >> 4).get(x & 15, y, z & 15) : B.STONE), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: isL, raw: (cx, cz) => (loaded.has(`${cx},${cz}`) ? get(cx, cz).blocks : null) };
    for (let cx = -2; cx <= 2; cx++) for (let cz = -2; cz <= 2; cz++) loaded.add(`${cx},${cz}`);
    for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) store.setBlock(x, 64, z, B.STONE);
    let now = 1000;
    const sim = new WorldSim({ seed: 56, store, gen: new WorldGenerator(56), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 65, z: 0 } });
    const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 65, z: 0.5 });
    sim.addPlayer(p);
    sim.teleportTo(p, 5000.5, 70, 5000.5, true);
    for (let i = 0; i < 400; i++) { now += 50; sim.setNow(now); sim.tick(); }
    expect(p.dead).toBeFalsy();
    expect(p.health).toBe(20);
    for (let x = 4990; x <= 5010; x++) for (let z = 4990; z <= 5010; z++) for (let y = 0; y <= 74; y++) store.setBlock(x, y, z, B.STONE);
    loaded.add(`${5000 >> 4},${5000 >> 4}`);
    for (let i = 0; i < 40; i++) { now += 50; sim.setNow(now); sim.tick(); }
    expect(p.y).toBeGreaterThanOrEqual(75);
    expect(p.health).toBe(20);
  });
});
