import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { B, makeBlock, bedId, BED_HEAD, bedPartner } from '../src/core/blocks';
import { I } from '../src/core/items';
import { MOBS } from '../src/core/sim/mobs';
import { giveItem, heldStack } from '../src/core/inventory';
import { convertChance, wantsGolem, foodPoints, curedCost, cureTicks, SLEPT_WINDOW, GOLEM_COOLDOWN, CURE_MIN, CURE_MAX, BABY_TICKS, BREED_COOLDOWN } from '../src/core/sim/village';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

type P = ReturnType<typeof newPlayer>;
const G = 64, NIGHT = 14000, DAY = 3000, MEET = 9500;

function world(seed = 1010, difficulty: 'easy' | 'normal' | 'hard' = 'normal') {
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
  const villager = (x: number, z: number, prof = 0): Entity => { const v = sim.spawnMob('villager', x, G + 1, z); v.prof = prof; v.persistent = true; return v; };
  const pen = (x: number, z: number, r = 1) => { for (let dx = -r - 1; dx <= r + 1; dx++) for (let dz = -r - 1; dz <= r + 1; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r + 1) for (let y = G + 1; y <= G + 3; y++) sim.setBlock(x + dx, y, z + dz, B.STONE); };
  const count = (t: string) => [...sim.entities.values()].filter((e) => e.type === t).length;
  return { sim, add, ticks, events, store, bed, villager, pen, count };
}

describe('village rules', () => {
  it('converts villagers by difficulty: never on easy, half on normal, always on hard', () => {
    expect([convertChance('easy'), convertChance('normal'), convertChance('hard'), convertChance('peaceful')]).toEqual([0, 0.5, 1, 0]);
  });

  it('wants a golem only after sleeping in the last 20 minutes and 30 seconds after the last golem', () => {
    expect(SLEPT_WINDOW).toBe(24000); expect(GOLEM_COOLDOWN).toBe(600);
    expect(wantsGolem({}, 1000)).toBe(false);
    expect(wantsGolem({ slept: 1000 }, 2000)).toBe(true);
    expect(wantsGolem({ slept: 1000 }, 1000 + 24000)).toBe(false);
    expect(wantsGolem({ slept: 1000, golemAt: 1900 }, 2000)).toBe(false);
    expect(wantsGolem({ slept: 1000, golemAt: 1400 }, 2000)).toBe(true);
  });

  it('counts bread as four food points and carrots, potatoes and beetroot as one', () => {
    expect([I.BREAD, I.CARROT, I.POTATO, I.BEETROOT, I.APPLE].map(foodPoints)).toEqual([4, 1, 1, 1, 0]);
  });

  it('takes five emeralds off a cured villager\'s prices, never below one', () => {
    expect(curedCost(12, 5)).toBe(7);
    expect(curedCost(3, 5)).toBe(1);
    expect(curedCost(12, 0)).toBe(12);
    expect(cureTicks(0)).toBe(CURE_MIN); expect(cureTicks(0.999999)).toBe(CURE_MAX);
  });
});

describe('beds and sleep', () => {
  it('lets a villager claim a nearby bed, one villager to a bed', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const head = w.bed(3, 0);
    const a = w.villager(0.5, 0.5), b = w.villager(1.5, 2.5);
    w.ticks(700);
    const owners = [a, b].filter((v) => v.bedAt);
    expect(owners.length).toBe(1);
    expect(owners[0].bedAt).toEqual(head);
  });

  it('walks to its bed at night, sleeps, and remembers when', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const head = w.bed(8, 0);
    const v = w.villager(0.5, 0.5);
    w.ticks(700);
    expect(v.slept).toBeUndefined();
    w.sim.time = NIGHT;
    w.ticks(400);
    expect(Math.hypot(v.x - head[0] - 0.5, v.z - head[2] - 0.5)).toBeLessThan(2);
    expect(v.asleep).toBe(true);
    expect(v.slept).toBeGreaterThan(0);
    w.sim.time = DAY;
    w.ticks(40);
    expect(v.asleep).toBeFalsy();
  });

  it('gives the bed up when it is broken', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const head = w.bed(3, 0);
    const v = w.villager(0.5, 0.5);
    w.ticks(700);
    expect(v.bedAt).toEqual(head);
    w.sim.setBlock(head[0], head[1], head[2], 0);
    w.ticks(700);
    expect(v.bedAt).toBeUndefined();
  });
});

describe('panic and iron golems', () => {
  const rested = (w: ReturnType<typeof world>, n: number) => { const vs: Entity[] = []; for (let i = 0; i < n; i++) { const v = w.villager(0.5 + (i % 3), 0.5 + Math.floor(i / 3)); v.slept = w.sim.tickCount; vs.push(v); } return vs; };

  it('panics only at a zombie it can see', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(0, 0);
    const v = w.villager(0.5, 0.5);
    const z = w.sim.spawnMob('hollowed', 5.5, G + 1, 0.5);
    w.sim.time = NIGHT;
    w.ticks(30);
    expect(v.panic ?? 0).toBe(0);
    for (let y = G + 1; y <= G + 3; y++) w.sim.setBlock(2, y, 0, 0);
    z.x = 4.5; z.z = 0.5;
    w.ticks(30);
    expect(v.panic ?? 0).toBeGreaterThan(0);
  });

  it('spawns an iron golem when three rested villagers panic together', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = NIGHT;
    rested(w, 3);
    w.sim.spawnMob('hollowed', 6.5, G + 1, 0.5).persistent = true;
    w.ticks(260);
    expect(w.count('ironward')).toBe(1);
  });

  it('spawns none for two villagers, or for villagers that have not slept', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = NIGHT;
    rested(w, 2);
    w.sim.spawnMob('hollowed', 6.5, G + 1, 0.5);
    w.ticks(260);
    expect(w.count('ironward')).toBe(0);
    const w2 = world(); w2.add('ann', 30.5, 30.5);
    w2.sim.time = NIGHT;
    for (let i = 0; i < 4; i++) w2.villager(0.5 + i, 0.5);
    w2.sim.spawnMob('hollowed', 7.5, G + 1, 0.5);
    w2.ticks(260);
    expect(w2.count('ironward')).toBe(0);
  });

  it('waits 30 seconds after a golem appears before another can spawn', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const vs = rested(w, 4);
    expect(w.sim.spawnGolemIfNeeded(vs[0], 3)).toBe(true);
    expect(w.sim.spawnGolemIfNeeded(vs[1], 3)).toBe(false);
    for (const e of [...w.sim.entities.values()]) if (e.type === 'ironward') w.sim.entities.delete(e.id);
    for (const v of vs) v.golemAt = w.sim.tickCount - GOLEM_COOLDOWN;
    expect(w.sim.spawnGolemIfNeeded(vs[1], 3)).toBe(true);
  });

  it('spawns one from gossip when five rested villagers meet', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(1, 1, 2);
    rested(w, 5);
    w.sim.time = MEET;
    w.ticks(500);
    expect(w.count('ironward')).toBe(1);
    const w2 = world(); w2.add('ann', 30.5, 30.5);
    w2.pen(1, 1, 2);
    rested(w2, 4);
    w2.sim.time = MEET;
    w2.ticks(500);
    expect(w2.count('ironward')).toBe(0);
  });
});

describe('zombie villagers', () => {
  it('exists as a hostile undead that burns by day and makes up one in twenty zombie spawns', () => {
    const d = MOBS.hollowkin;
    expect(d.name).toBe('Zombie Villager');
    expect(d.hostile).toBe(true);
    expect(d.burnsInDay).toBe(true);
    expect(d.spawn!.weight / (d.spawn!.weight + MOBS.hollowed.spawn!.weight)).toBeCloseTo(0.05, 5);
  });

  it('is what a villager becomes when a zombie kills it on hard, keeping its trade', () => {
    const w = world(1010, 'hard'); w.add('ann', 30.5, 30.5);
    w.sim.time = NIGHT;
    w.pen(1, 0, 1);
    const v = w.villager(0.5, 0.5, 3); v.vxp = 40; v.tseed = 777;
    w.sim.spawnMob('hollowed', 1.5, G + 1, 0.5).persistent = true;
    w.ticks(400);
    expect(w.count('villager')).toBe(0);
    const zv = [...w.sim.entities.values()].find((e) => e.type === 'hollowkin')!;
    expect(zv).toBeTruthy();
    expect([zv.prof, zv.vxp, zv.tseed]).toEqual([3, 40, 777]);
  });

  it('never rises on easy: the villager just dies', () => {
    const w = world(1010, 'easy'); w.add('ann', 30.5, 30.5);
    w.sim.time = NIGHT;
    w.pen(1, 0, 1);
    w.villager(0.5, 0.5, 3);
    w.sim.spawnMob('hollowed', 1.5, G + 1, 0.5).persistent = true;
    w.ticks(600);
    expect(w.count('villager')).toBe(0);
    expect(w.count('hollowkin')).toBe(0);
  });

  it('is cured by a golden apple while weakened, and comes back with its trade and a discount for the healer', () => {
    const w = world(); const a = w.add('ann', 3.5, 0.5, 'survival');
    w.sim.time = NIGHT;
    w.pen(0, 0, 0);
    const zv = w.sim.spawnMob('hollowkin', 0.5, G + 1, 0.5); zv.persistent = true; zv.prof = 5; zv.vxp = 10; zv.tseed = 42;
    giveItem(a.inv, { id: I.GOLDEN_APPLE, count: 2 });
    a.inv.selected = a.inv.slots.findIndex((s) => s?.id === I.GOLDEN_APPLE);
    expect(w.sim.useEntity(a, zv.id)).toBe(false);
    expect(heldStack(a.inv)!.count).toBe(2);
    zv.fx = { weakness: [1800, 0] };
    expect(w.sim.useEntity(a, zv.id)).toBe(true);
    expect(heldStack(a.inv)!.count).toBe(1);
    expect(zv.cure).toBeGreaterThanOrEqual(CURE_MIN);
    expect(zv.cure).toBeLessThanOrEqual(CURE_MAX);
    expect(w.sim.useEntity(a, zv.id)).toBe(false);
    zv.cure = 5;
    w.ticks(10);
    expect(w.count('hollowkin')).toBe(0);
    const v = [...w.sim.entities.values()].find((e) => e.type === 'villager')!;
    expect([v.prof, v.vxp, v.tseed]).toEqual([5, 10, 42]);
    expect(v.rep!.ann[0]).toBe(20);
    expect(w.sim.tradeCut(a, v)).toBeGreaterThan(0);
    const b = w.add('bob', 3.5, 2.5, 'survival');
    expect(w.sim.tradeCut(b, v)).toBe(0);
  });
});

describe('villager breeding', () => {
  const feed = (w: ReturnType<typeof world>, x: number, z: number, n = 3) => w.sim.spawnItem(x, G + 1.2, z, { id: I.BREAD, count: n });

  it('picks up food thrown to it', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(0, 0, 0);
    const v = w.villager(0.5, 0.5);
    feed(w, 0.5, 0.5, 3);
    w.ticks(60);
    expect(w.sim.villFood(v)).toBe(12);
    expect(v.vinv?.find((s) => s)?.id).toBe(I.BREAD);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item')).toBe(false);
  });

  it('makes a baby when two fed villagers have a spare bed, then waits five minutes', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(1, 1, 3);
    const a = w.villager(0.5, 0.5), b = w.villager(1.5, 0.5);
    w.bed(-1, 3); w.bed(1, 3); w.bed(3, 3);
    a.food = 12; b.food = 12;
    w.ticks(1500);
    expect(w.count('villager')).toBe(3);
    const baby = [...w.sim.entities.values()].find((e) => e.type === 'villager' && e.baby)!;
    expect(baby.baby).toBeGreaterThan(BABY_TICKS - 1600);
    expect((a.food ?? 0) + (b.food ?? 0)).toBe(0);
    expect(a.breedCd).toBeGreaterThan(BREED_COOLDOWN - 1600);
    a.food = 12; b.food = 12;
    w.ticks(600);
    expect(w.count('villager')).toBe(3);
  });

  it('makes none without a spare bed, or without enough food', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.pen(1, 1, 3);
    const a = w.villager(0.5, 0.5), b = w.villager(1.5, 0.5);
    w.bed(-1, 3); w.bed(1, 3);
    a.food = 12; b.food = 12;
    w.ticks(1500);
    expect(w.count('villager')).toBe(2);
    w.bed(3, 3);
    a.food = 12; b.food = 4;
    w.ticks(1500);
    expect(w.count('villager')).toBe(2);
  });
});

describe('villagers that last', () => {
  it('saves a player\'s villagers with their trade, bed, food and cure, and loads them back', () => {
    const w = world(); const a = w.add('ann', 30.5, 30.5);
    const head = w.bed(3, 0);
    const v = w.villager(0.5, 0.5, 4); v.vxp = 70; v.tseed = 99; v.uses = [1, 0, 2]; v.food = 8; v.rep = { [a.id]: [20, 25, 0] }; v.cname = 'Odo';
    const wild = w.sim.spawnMob('villager', 120.5, G + 1, 120.5);
    const zv = w.sim.spawnMob('hollowkin', 60.5, G + 1, 60.5); zv.persistent = true; zv.prof = 2; zv.cure = 900; zv.curer = a.id;
    w.ticks(300);
    w.sim.time = NIGHT;
    w.ticks(300);
    expect(v.bedAt).toEqual(head);
    expect(v.slept).toBeGreaterThan(0);
    const saved = JSON.parse(JSON.stringify(w.sim.villagersSave()));
    expect(saved.length).toBe(2);
    expect(wild.persistent).toBeFalsy();
    const w2 = world(); w2.add('ann', 30.5, 30.5);
    w2.bed(3, 0);
    w2.sim.villagersLoad(saved);
    const v2 = [...w2.sim.entities.values()].find((e) => e.type === 'villager')!, z2 = [...w2.sim.entities.values()].find((e) => e.type === 'hollowkin')!;
    expect([v2.prof, v2.vxp, v2.tseed, v2.uses, v2.food, v2.rep, v2.cname, v2.bedAt]).toEqual([4, 70, 99, [1, 0, 2], 8, { ann: [20, 25, 0] }, 'Odo', head]);
    expect(v2.persistent).toBe(true);
    expect(v2.slept).toBeDefined();
    expect(w2.sim.tickCount - v2.slept!).toBeLessThan(700);
    expect([z2.prof, z2.curer]).toEqual([2, 'ann']);
    expect(z2.cure).toBeGreaterThan(0);
    expect(z2.cure).toBeLessThanOrEqual(900);
    w2.sim.villagersLoad([{ t: 9 }, null, 'x', { t: 0, x: 'a' }] as never);
    expect(w2.count('villager')).toBe(1);
  });

  it('keeps a villager a player has fed, bred, cured or named, even when its chunk unloads', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const kept = w.villager(0.5, 0.5), wild = w.sim.spawnMob('villager', 4.5, G + 1, 0.5);
    kept.persistent = false; kept.food = 4;
    w.ticks(30);
    expect(kept.persistent).toBe(true);
    (w.store as { isLoaded: (x: number, z: number) => boolean }).isLoaded = (x, z) => !(x >> 4 === 0 && z >> 4 === 0);
    w.ticks(60);
    expect(w.sim.entities.has(kept.id)).toBe(true);
    expect(w.sim.entities.has(wild.id)).toBe(false);
  });
});

describe('v101 release', () => {
  it('is version 1.1.0 on protocol 87', () => {
    expect(GAME_VERSION.localeCompare('1.1.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(87);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(87);
  });
});
