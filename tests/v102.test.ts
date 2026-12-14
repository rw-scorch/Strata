import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { B, TB, makeBlock, blockId, blockMeta, bedId, BED_HEAD, bedPartner } from '../src/core/blocks';
import { I } from '../src/core/items';
import { eggCrackChance } from '../src/core/sim/tide';
import { repDiscount, curedCost, BED_RANGE, REP_MAJOR_CURE, REP_MINOR_CURE, REP_SHARE_LOSS } from '../src/core/sim/village';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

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

describe('beds at Java range', () => {
  it('claims a bed up to 48 blocks away and no further', () => {
    expect(BED_RANGE).toBe(48);
    const w = world(); w.add('ann', 80.5, 80.5);
    const near = w.bed(40, 0);
    const a = w.villager(0.5, 0.5);
    w.ticks(300);
    expect(a.bedAt).toEqual(near);
    const w2 = world(); w2.add('ann', 80.5, 80.5);
    w2.bed(60, 0);
    const b = w2.villager(0.5, 0.5);
    w2.ticks(700);
    expect(b.bedAt).toBeUndefined();
  });

  it('lies down in the bed while asleep and gets up in the morning', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const head = w.bed(5, 0);
    const v = w.villager(0.5, 0.5);
    w.ticks(300);
    w.sim.time = NIGHT;
    w.ticks(300);
    expect(v.asleep).toBe(true);
    expect([Math.floor(v.x), Math.floor(v.z)]).toEqual([head[0], head[2]]);
    expect(v.y).toBeGreaterThan(G + 1.3);
    expect((v.flags ?? 0) & ASLEEP).toBe(ASLEEP);
    w.sim.time = DAY;
    w.ticks(40);
    expect((v.flags ?? 0) & ASLEEP).toBe(0);
  });
});

describe('curing, the Java way', () => {
  it('goes faster with iron bars and beds close by', () => {
    const w = world(); w.add('ann', 30.5, 30.5, 'creative');
    w.sim.time = NIGHT;
    const plain = w.sim.spawnMob('hollowkin', 0.5, G + 1, 0.5), barred = w.sim.spawnMob('hollowkin', 20.5, G + 1, 0.5);
    for (const z of [plain, barred]) { z.persistent = true; z.cure = 5000; z.curer = 'ann'; }
    w.pen(0, 0, 0); w.pen(20, 0, 0);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) w.sim.setBlock(20 + dx, G + 1, dz, B.IRON_BARS);
    w.ticks(3000);
    expect(plain.cure).toBe(2000);
    expect(barred.cure!).toBeLessThan(1960);
  });

  it('prices trades from reputation: twenty major and twenty-five minor for a cure', () => {
    expect([REP_MAJOR_CURE, REP_MINOR_CURE, REP_SHARE_LOSS]).toEqual([20, 25, 5]);
    expect(repDiscount(20, 25, 0)).toBe(6);
    expect(repDiscount(0, 20, 0)).toBe(1);
    expect(repDiscount(0, 0, 25)).toBe(1);
    expect(repDiscount(0, 0, 0)).toBe(0);
    expect(curedCost(12, 6)).toBe(6);
    expect(curedCost(3, 6)).toBe(1);
    expect(curedCost(12, 0)).toBe(12);
  });

  it('gives the healer six emeralds off, and lets the news spread to neighbours as a smaller discount', () => {
    const w = world(); const a = w.add('ann', 30.5, 30.5, 'survival');
    w.pen(1, 0, 1);
    const zv = w.sim.spawnMob('hollowkin', 0.5, G + 1, 0.5); zv.persistent = true; zv.prof = 5; zv.cure = 3; zv.curer = 'ann';
    w.sim.time = MEET;
    w.ticks(10);
    const v = [...w.sim.entities.values()].find((e) => e.type === 'villager')!;
    expect(w.sim.tradeCut(a, v)).toBe(6);
    const friend = w.villager(1.5, 0.5);
    expect(w.sim.tradeCut(a, friend)).toBe(0);
    w.ticks(400);
    expect(w.sim.tradeCut(a, friend)).toBe(1);
    expect(w.sim.tradeCut(a, v)).toBe(6);
    const b = w.add('bob', 30.5, 32.5, 'survival');
    expect(w.sim.tradeCut(b, v)).toBe(0);
  });

  it('does not stack a second cure of the same villager', () => {
    const w = world(); const a = w.add('ann', 30.5, 30.5, 'survival');
    const v = w.villager(0.5, 0.5);
    w.sim.praise(v, 'ann'); w.sim.praise(v, 'ann');
    expect(v.rep!.ann[0]).toBe(20);
    expect(v.rep!.ann[1]).toBe(50);
    expect(w.sim.tradeCut(a, v)).toBe(7);
  });
});

describe('farmers', () => {
  const field = (w: ReturnType<typeof world>, crop: number, max: number) => { for (let x = 2; x <= 4; x++) for (let z = 0; z <= 1; z++) { w.sim.setBlock(x, G, z, B.FARMLAND); w.sim.setBlock(x, G + 1, z, makeBlock(crop, max)); } };
  const ripe = (w: ReturnType<typeof world>, crop: number, max: number) => { let n = 0; for (let x = 2; x <= 4; x++) for (let z = 0; z <= 1; z++) { const v = w.store.getBlock(x, G + 1, z); if (blockId(v) === crop && blockMeta(v) >= max) n++; } return n; };

  it('harvest ripe crops with drops, pick them up and replant from what they carry, as in Java', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = WORK;
    field(w, B.WHEAT, 7);
    const f = w.villager(0.5, 0.5, 0);
    w.ticks(1200);
    expect(ripe(w, B.WHEAT, 7)).toBe(0);
    for (let x = 2; x <= 4; x++) for (let z = 0; z <= 1; z++) expect(blockId(w.store.getBlock(x, G + 1, z))).toBe(B.WHEAT);
    expect(f.vinv?.filter((s) => s?.id === I.WHEAT).reduce((n, s) => n + s!.count, 0)).toBe(6);
  });

  it('are the only ones who do, and stop when mob griefing is off', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = WORK;
    field(w, B.CARROTS, 7);
    w.villager(0.5, 0.5, 1);
    w.ticks(800);
    expect(ripe(w, B.CARROTS, 7)).toBe(6);
    const w2 = world(); w2.add('ann', 30.5, 30.5);
    w2.sim.time = WORK; w2.sim.settings.mobGriefing = false;
    field(w2, B.CARROTS, 7);
    w2.villager(0.5, 0.5, 0);
    w2.ticks(800);
    expect(ripe(w2, B.CARROTS, 7)).toBe(6);
  });

  it('throw half their spare food to a villager they meet, as in Java', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    w.sim.time = MEET;
    w.pen(1, 1, 2);
    const f = w.villager(0.5, 0.5, 0), other = w.villager(2.5, 1.5, 1);
    f.vinv = [{ id: I.BREAD, count: 40 }, null, null, null, null, null, null, null];
    w.ticks(400);
    expect(other.vinv?.find((s) => s)).toEqual({ id: I.BREAD, count: 20 });
    expect(f.vinv?.[0]).toEqual({ id: I.BREAD, count: 20 });
  });
});

describe('the mob griefing rule', () => {
  it('is a game rule that defaults to on', () => {
    const w = world(); const a = w.add('ann'); a.op = true;
    expect(w.sim.command(a, '/gamerule mobGriefing')).toMatch(/true/);
    expect(w.sim.command(a, '/gamerule mobGriefing false')).toMatch(/false/);
    expect(w.sim.settings.mobGriefing).toBe(false);
  });

  it('stops zombies going for turtle eggs and creepers breaking blocks', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    w.sim.time = NIGHT; w.sim.settings.mobGriefing = false;
    w.sim.setBlock(8, G, 0, B.SAND); w.sim.setBlock(8, G + 1, 0, makeBlock(TB.TURTLE_EGG, 0));
    const z = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5);
    w.ticks(120);
    expect(z.egg).toBeUndefined();
    w.sim.explode(20.5, G + 1.5, 20.5, 3, { mob: true });
    expect(w.store.getBlock(20, G, 20)).toBe(B.GRASS);
    w.sim.settings.mobGriefing = true;
    w.ticks(3);
    w.sim.explode(40.5, G + 1.5, 20.5, 3, { mob: true });
    expect(w.store.getBlock(40, G, 20)).not.toBe(B.GRASS);
  });
});

describe('turtle eggs hatch on Java\'s clock', () => {
  it('cracks one time in 500 by day and every time in the pre-dawn window', () => {
    expect(eggCrackChance(6000)).toBeCloseTo(1 / 500, 8);
    expect(eggCrackChance(14000)).toBeCloseTo(1 / 500, 8);
    expect(eggCrackChance(21600)).toBe(1);
    expect(eggCrackChance(22000)).toBe(1);
    expect(eggCrackChance(22550)).toBe(1);
    expect(eggCrackChance(22551)).toBeCloseTo(1 / 500, 8);
  });
});

describe('minecarts and name tags', () => {
  it('scoops up a creature when a moving minecart runs into it, and lets it go when the cart breaks', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    for (let x = 0; x <= 12; x++) w.sim.setBlock(x, G + 1, 0, makeBlock(B.RAIL, 1));
    const cart = w.sim.placeCart(null, 1, G + 1, 0, 'cart')!;
    const mite = w.sim.spawnMob('voidmite', 6.5, G + 1, 0.5); mite.persistent = true;
    cart.vx = 6;
    let rode = false;
    for (let i = 0; i < 80 && !rode; i++) { w.ticks(1); rode = mite.inBoat === cart.id; }
    expect(rode).toBe(true);
    w.ticks(20);
    expect(Math.hypot(mite.x - cart.x, mite.z - cart.z)).toBeLessThan(0.2);
    (w.sim as unknown as { removeCart(e: Entity, drop: boolean): void }).removeCart(cart, false);
    expect(mite.inBoat).toBeUndefined();
    expect(w.sim.entities.has(mite.id)).toBe(true);
  });

  it('does not let a player climb into a minecart that is carrying a creature', () => {
    const w = world(); const ann = w.add('ann', 3.5, 1.5);
    w.sim.setBlock(3, G + 1, 0, makeBlock(B.RAIL, 1));
    const cart = w.sim.placeCart(null, 3, G + 1, 0, 'cart')!;
    const mite = w.sim.spawnMob('voidmite', 3.5, G + 1, 0.5); mite.persistent = true;
    cart.crew = [mite.id]; mite.inBoat = cart.id;
    w.ticks(2);
    w.sim.useEntity(ann, cart.id);
    w.ticks(2);
    expect(ann.riding).toBeUndefined();
    expect(mite.inBoat).toBe(cart.id);
    cart.crew = undefined; mite.inBoat = undefined;
    w.sim.useEntity(ann, cart.id);
    expect(ann.riding).toBe(cart.id);
  });

  it('keeps a name-tagged creature when its chunk unloads', () => {
    const w = world(); w.add('ann', 30.5, 30.5);
    const named = w.sim.spawnMob('voidmite', 0.5, G + 1, 0.5), plain = w.sim.spawnMob('mudsnout', 3.5, G + 1, 0.5);
    named.cname = 'Bait'; named.persistent = true;
    (w.store as { isLoaded: (x: number, z: number) => boolean }).isLoaded = (x, z) => !(x >> 4 === 0 && z >> 4 === 0);
    w.ticks(60);
    expect(w.sim.entities.has(named.id)).toBe(true);
    expect(w.sim.entities.has(plain.id)).toBe(false);
  });
});

describe('v102 release', () => {
  it('is version 1.2.0 or later on protocol 88 or later', () => {
    expect(GAME_VERSION.localeCompare('1.2.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
  });
});
