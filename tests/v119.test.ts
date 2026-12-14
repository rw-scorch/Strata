import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { B, WB, OB, makeBlock, blockId, blockMeta, bedId, BED_HEAD, bedPartner, BAMBOO_DONE } from '../src/core/blocks';
import { I } from '../src/core/items';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { invCount, breadToBake, compostPlan, villagerWants, halfStack } from '../src/core/sim/village';

type P = ReturnType<typeof newPlayer>;
const G = 64, NIGHT = 14000, DAY = 3000, WORK = 4000, MEET = 9500, ASLEEP = 1 << 19;

function world(seed = 1020, difficulty: 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = DAY;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5, mode: 'survival' | 'creative' = 'creative'): P => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const bed = (x: number, z: number) => { const foot = makeBlock(bedId('red'), 0); const [hx, hy, hz] = bedPartner(x, G + 1, z, foot); sim.setBlock(x, G + 1, z, foot); sim.setBlock(hx, hy, hz, makeBlock(bedId('red'), BED_HEAD)); return [hx, hy, hz] as [number, number, number]; };
  const villager = (x: number, z: number, prof = 1): Entity => { const v = sim.spawnMob('villager', x, G + 1, z); v.prof = prof; v.persistent = true; return v; };
  const pen = (x: number, z: number, r = 1) => { for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r + 1) for (let y = G + 1; y <= G + 3; y++) sim.setBlock(x + dx, y, z + dz, B.STONE); };
  const count = (t: string) => [...sim.entities.values()].filter((e) => e.type === t).length;
  const flagsOf = (e: Entity) => { const ev = [...events].reverse().find((q) => q.e === 'entity' && (q as unknown as { ent: Entity }).ent === e) as unknown as { flags?: number } | undefined; return ev?.flags ?? e.flags ?? 0; };
  return { sim, add, ticks, events, store, bed, villager, pen, count, flagsOf };
}


const inv = (...s: ({ id: number; count: number } | null)[]) => Array.from({ length: 8 }, (_, i) => s[i] ?? null);
const items = (w: ReturnType<typeof world>) => [...w.sim.entities.values()].filter((e) => e.kind === 'item' && e.item);

describe('villager inventories, from Java', () => {
  it('bake up to 3 bread from wheat, 3 wheat each, unless carrying more than 36 bread', () => {
    expect(breadToBake(inv({ id: I.WHEAT, count: 10 }))).toBe(3);
    expect(breadToBake(inv({ id: I.WHEAT, count: 5 }))).toBe(1);
    expect(breadToBake(inv({ id: I.WHEAT, count: 9 }, { id: I.BREAD, count: 37 }))).toBe(0);
  });

  it('compost seeds above 10 of each kind, at most 20 a visit, taking from the last slot first', () => {
    expect(compostPlan(inv({ id: I.SEEDS, count: 15 }))).toEqual([0, 0, 0, 0, 0]);
    expect(compostPlan(inv({ id: I.SEEDS, count: 40 }, { id: I.BEETROOT_SEEDS, count: 12 })).length).toBe(20);
    expect(compostPlan(inv({ id: I.SEEDS, count: 9 }))).toEqual([]);
  });

  it('only pick up seeds, crops and food; farmers also want bone meal', () => {
    const empty = inv();
    expect(villagerWants(0, empty, I.SEEDS, 64)).toBe(true);
    expect(villagerWants(3, empty, I.BREAD, 64)).toBe(true);
    expect(villagerWants(3, empty, I.BONE_MEAL, 64)).toBe(false);
    expect(villagerWants(0, empty, I.BONE_MEAL, 64)).toBe(true);
    expect(villagerWants(0, empty, B.DIRT, 64)).toBe(false);
    const full = Array.from({ length: 8 }, () => ({ id: I.STICK, count: 64 }));
    expect(villagerWants(0, full, I.SEEDS, 64)).toBe(false);
  });

  it('throw half a stack only when it is over half full or over 24', () => {
    const max = () => 64;
    expect(halfStack(inv({ id: I.WHEAT, count: 40 }), (id) => id === I.WHEAT, max)).toEqual({ slot: 0, count: 20 });
    expect(halfStack(inv({ id: I.BREAD, count: 30 }), (id) => id === I.BREAD, max)).toEqual({ slot: 0, count: 6 });
    expect(halfStack(inv({ id: I.BREAD, count: 20 }), (id) => id === I.BREAD, max)).toBe(null);
  });
});

describe('farmers at work, from Java', () => {
  it('bake bread and compost seeds at their composter, and take out the bone meal', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = WORK;
    w.sim.setBlock(3, G + 1, 0, makeBlock(B.COMPOSTER, 8));
    const f = w.villager(0.5, 0.5, 0);
    f.job = [3, G + 1, 0];
    f.vinv = inv({ id: I.WHEAT, count: 9 }, { id: I.SEEDS, count: 15 });
    f.wkGo = true; f.wkAt = Number.MAX_SAFE_INTEGER;
    w.ticks(200);
    expect(invCount(f.vinv!, I.BREAD)).toBe(3);
    expect(invCount(f.vinv!, I.WHEAT)).toBe(0);
    expect(invCount(f.vinv!, I.SEEDS)).toBe(10);
    expect(blockMeta(w.store.getBlock(3, G + 1, 0)) & 15).toBeGreaterThan(0);
    expect(items(w).some((e) => e.item!.id === I.BONE_MEAL) || invCount(f.vinv!, I.BONE_MEAL) > 0).toBe(true);
  });

  it('use bone meal on growing crops next to them', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = WORK;
    w.sim.setBlock(1, G, 0, B.FARMLAND); w.sim.setBlock(1, G + 1, 0, makeBlock(B.WHEAT, 0));
    w.pen(0, 0, 1);
    const f = w.villager(0.5, 0.5, 0);
    f.vinv = inv({ id: I.BONE_MEAL, count: 5 });
    w.ticks(200);
    expect(invCount(f.vinv!, I.BONE_MEAL)).toBeLessThan(5);
    expect(blockMeta(w.store.getBlock(1, G + 1, 0))).toBeGreaterThan(0);
  });

  it('a farmer carrying more than 32 wheat throws half of it to villagers it meets', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = MEET;
    w.pen(1, 1, 2);
    const f = w.villager(0.5, 0.5, 0), o = w.villager(2.5, 1.5, 3);
    f.vinv = inv({ id: I.WHEAT, count: 40 });
    w.ticks(400);
    expect(invCount(f.vinv!, I.WHEAT)).toBe(20);
    expect(invCount(o.vinv ?? [], I.WHEAT) + items(w).filter((e) => e.item!.id === I.WHEAT).reduce((n, e) => n + e.item!.count, 0)).toBe(20);
  });

  it('other villagers hand seeds and bone meal on to a farmer', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = MEET;
    w.pen(1, 1, 2);
    const o = w.villager(0.5, 0.5, 3), f = w.villager(2.5, 1.5, 0);
    o.vinv = inv({ id: I.SEEDS, count: 40 });
    w.ticks(400);
    expect(invCount(o.vinv!, I.SEEDS)).toBe(20);
    expect(invCount(f.vinv ?? [], I.SEEDS)).toBe(20);
  });

  it('walk over to wanted items within 4 blocks, and ignore other items', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = 1000;
    const v = w.villager(0.5, 0.5, 3);
    w.sim.spawnItem(3.5, G + 1.2, 0.5, { id: I.BREAD, count: 2 }, 0, 0, 0, 0);
    w.sim.spawnItem(-2.5, G + 1.2, 0.5, { id: B.DIRT, count: 2 }, 0, 0, 0, 0);
    w.ticks(200);
    expect(invCount(v.vinv!, I.BREAD)).toBe(2);
    expect(items(w).some((e) => e.item!.id === B.DIRT)).toBe(true);
  });

  it('breed using bread they carry, eating it as Java does', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(1, 1, 3);
    const a = w.villager(0.5, 0.5, 3), b = w.villager(1.5, 0.5, 3);
    w.bed(-1, 3); w.bed(1, 3); w.bed(3, 3);
    a.vinv = inv({ id: I.BREAD, count: 3 }); b.vinv = inv({ id: I.BREAD, count: 3 });
    w.ticks(1500);
    expect(w.count('villager')).toBe(3);
    expect(invCount(a.vinv!, I.BREAD) + invCount(b.vinv!, I.BREAD)).toBe(0);
  });

  it('keep their inventory across a save', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const v = w.villager(0.5, 0.5, 0);
    v.vinv = inv({ id: I.SEEDS, count: 7 }, null, { id: I.BREAD, count: 2 });
    const saved = JSON.parse(JSON.stringify(w.sim.villagersSave()));
    const w2 = world(); w2.add('ann', 30.5, 30.5);
    w2.sim.villagersLoad(saved);
    const v2 = [...w2.sim.entities.values()].find((e) => e.type === 'villager')!;
    expect(v2.vinv).toEqual(inv({ id: I.SEEDS, count: 7 }, null, { id: I.BREAD, count: 2 }));
  });
});

describe('farm plants, from Java', () => {
  const rt = (w: ReturnType<typeof world>, x: number, y: number, z: number, n = 1) => { const priv = w.sim as unknown as Record<string, (...a: unknown[]) => unknown>; for (let i = 0; i < n; i++) { const v = w.store.getBlock(x, y, z); priv.randomTick(x, y, z, v, blockId(v)); } };
  const loose = (w: ReturnType<typeof world>, id: number) => items(w).filter((e) => e.item!.id === id).reduce((n, e) => n + e.item!.count, 0);

  it('a cactus that grows next to a block breaks off into an item, which is how cactus farms work', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.store.setBlock(0, G, 0, B.SAND);
    w.store.setBlock(0, G + 1, 0, makeBlock(B.CACTUS, 15));
    w.store.setBlock(1, G + 2, 0, B.STONE);
    rt(w, 0, G + 1, 0);
    expect(blockId(w.store.getBlock(0, G + 2, 0))).toBe(0);
    expect(blockMeta(w.store.getBlock(0, G + 1, 0)) & 15).toBe(0);
    expect(loose(w, B.CACTUS)).toBe(1);
  });

  it('a cactus keeps aging after it sprouts a flower', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.store.setBlock(0, G, 0, B.SAND);
    for (let i = 0; i < 40; i++) {
      w.store.setBlock(0, G + 2, 0, 0);
      w.store.setBlock(0, G + 1, 0, makeBlock(B.CACTUS, 8));
      rt(w, 0, G + 1, 0);
      expect(blockMeta(w.store.getBlock(0, G + 1, 0)) & 15).toBe(9);
    }
  });

  it('bamboo stops between 12 and 16 tall, by Java\'s 25% stop chance from 11 up', () => {
    const heights: number[] = [];
    for (let trial = 0; trial < 30; trial++) {
      const w = world(1000 + trial); w.add('ann', 30.5, 30.5);
      w.sim.setBlock(0, G + 1, 0, makeBlock(WB.BAMBOO, 0));
      for (let i = 0; i < 40; i++) w.sim.growBamboo(0, G + 1, 0);
      let h = 0; while (blockId(w.store.getBlock(0, G + 1 + h, 0)) === WB.BAMBOO) h++;
      heights.push(h);
      expect(blockMeta(w.store.getBlock(0, G + h, 0)) & BAMBOO_DONE).toBe(BAMBOO_DONE);
    }
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(12);
    expect(Math.max(...heights)).toBeLessThanOrEqual(16);
    expect(new Set(heights).size).toBeGreaterThan(1);
  });

  it('crops grow at Java\'s speed: 1 + 3 for wet farmland below + 3/4 for each wet farmland around, halved in rows', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.store.setBlock(5, G, 5, makeBlock(B.WATER, 0));
    for (let x = 1; x <= 3; x++) for (let z = 1; z <= 3; z++) w.store.setBlock(x, G, z, B.FARMLAND);
    const speed = (x: number, z: number, id: number) => (w.sim as unknown as { cropSpeed: (x: number, y: number, z: number, id: number) => number }).cropSpeed(x, G + 1, z, id);
    w.store.setBlock(2, G + 1, 2, makeBlock(B.WHEAT, 0));
    expect(speed(2, 2, B.WHEAT)).toBe(10);
    w.store.setBlock(1, G + 1, 2, makeBlock(B.WHEAT, 0)); w.store.setBlock(2, G + 1, 1, makeBlock(B.WHEAT, 0));
    expect(speed(2, 2, B.WHEAT)).toBe(5);
    w.store.setBlock(2, G + 1, 1, 0);
    w.store.setBlock(1, G + 1, 1, makeBlock(B.WHEAT, 0));
    expect(speed(2, 2, B.WHEAT)).toBe(5);
  });

  it('a melon stem fruits onto open ground beside it and turns to face it', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.store.setBlock(0, G, 0, B.FARMLAND);
    w.store.setBlock(0, G + 1, 0, makeBlock(OB.MELON_STEM, 7));
    for (let i = 0; i < 400 && blockId(w.store.getBlock(0, G + 1, 0)) === OB.MELON_STEM; i++) rt(w, 0, G + 1, 0);
    expect(blockId(w.store.getBlock(0, G + 1, 0))).toBe(OB.ATTACHED_MELON_STEM);
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => blockId(w.store.getBlock(dx, G + 1, dz)) === B.MELON);
    expect(around.length).toBe(1);
  });
});

describe('v119 release', () => {
  it('is version 1.19.0 on protocol 93, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.19.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(GAME_VERSION.localeCompare('1.18.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
