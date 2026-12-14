import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 60000 });
import { WorldSim, WorldStore, newPlayer, MF } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { B, WB, CB, makeBlock, blockMeta, honeyLevel, CAMPFIRE_LIT } from '../src/core/blocks';
import { NECTAR_TICKS, HIVE_STAY, HIVE_STAY_NECTAR, BEE_CROPS } from '../src/core/sim/wild';
import { GAME_VERSION } from '../src/core/constants';
import { I } from '../src/core/items';

function world() {
  const gen = new WorldGenerator(131, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < 10 ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 131, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 10, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  sim.time = 18000; sim.settings.dayCycle = false;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 200, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = 200; p.z = 0.5;
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) store.setBlock(x, 199, z, B.STONE);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const mob = (x: number, y: number, z: number) => { const e = sim.spawnMob('hollowed', x, y, z); for (let yy = y - 1; yy >= 1; yy--) if (yy === Math.floor(y) - 1) store.setBlock(Math.floor(x), yy, Math.floor(z), B.STONE); return e; };
  return { sim, p, priv, mob, store, run: (n: number) => { for (let i = 0; i < n; i++) sim.tick(); } };
}

describe('mob farms, from Java', () => {
  it('measures despawn distance in plain blocks, so a monster 100 blocks below an AFK spot stays for a while', () => {
    const w = world();
    const below = w.mob(0.5, 100, 0.5);
    const far = w.mob(0.5, 60, 0.5);
    w.run(40);
    expect(w.sim.entities.has(below.id)).toBe(true);
    expect(w.sim.entities.has(far.id)).toBe(false);
  });

  it('monsters between 32 and 128 blocks away despawn at random once idle for 30 seconds; closer ones never do', () => {
    const w = world();
    for (let x = -4; x <= 70; x++) for (let z = -4; z <= 4; z++) { w.store.setBlock(x, 199, z, B.STONE); w.store.setBlock(x, 201, z, x > 3 ? B.STONE : 0); }
    const mid = w.mob(60.5, 200, 0.5);
    w.store.setBlock(60, 199, 0, B.STONE);
    const close = w.mob(20.5, 200, 0.5);
    w.store.setBlock(20, 199, 0, B.STONE);
    w.run(500);
    expect(w.sim.entities.has(mid.id)).toBe(true);
    expect(w.sim.entities.has(close.id)).toBe(true);
    w.run(8000);
    expect(w.sim.entities.has(mid.id)).toBe(false);
    expect(w.sim.entities.has(close.id)).toBe(true);
  });

  it('counts monsters toward your mob cap by chunk distance across the ground, at any height', () => {
    const w = world();
    const deep = w.mob(40.5, 20, 0.5);
    deep.noAct = 0;
    const counts = (w.priv.mobCounts as () => { mon: number[] }).call(w.sim);
    expect(counts.mon[0]).toBe(1);
    const side = w.mob(140.5, 200, 0.5);
    const c2 = (w.priv.mobCounts as () => { mon: number[] }).call(w.sim);
    expect(c2.mon[0]).toBe(1);
    expect(side).toBeTruthy();
  });

  it('feeding a baby takes a tenth off the time it has left to grow, like Java', () => {
    const w = world();
    const p = w.p; p.y = 10; p.x = 2.5;
    const b = w.sim.spawnMob('loamhide', 0.5, 10, 0.5);
    b.baby = 24000;
    p.inv.slots[p.inv.selected] = { id: I.WHEAT, count: 5 };
    expect(w.sim.useEntity(p, b.id)).toBe(true);
    expect(b.baby).toBe(21600);
    expect(w.sim.useEntity(p, b.id)).toBe(true);
    expect(b.baby).toBe(19440);
  });

  it('two animals in love breed only after three seconds together, and the feeder gets 1 to 7 experience', () => {
    const w = world();
    const p = w.p; p.y = 10; p.x = 4.5;
    const a = w.sim.spawnMob('loamhide', 0.5, 10, 0.5), b = w.sim.spawnMob('loamhide', 1.5, 10, 0.5);
    p.inv.slots[p.inv.selected] = { id: I.WHEAT, count: 5 };
    w.sim.useEntity(p, a.id); w.sim.useEntity(p, b.id);
    const xp0 = p.xp ?? 0, lv0 = p.level ?? 0;
    const kids = () => [...w.sim.entities.values()].filter((e) => e.type === 'loamhide' && e.baby).length;
    w.run(50);
    expect(kids()).toBe(0);
    w.run(40);
    expect(kids()).toBe(1);
    expect((p.xp ?? 0) !== xp0 || (p.level ?? 0) !== lv0).toBe(true);
  });

  it('bees, from Java: 400 ticks on a flower for nectar, 2400 ticks inside with it, 600 without', () => {
    expect([NECTAR_TICKS, HIVE_STAY_NECTAR, HIVE_STAY, BEE_CROPS]).toEqual([400, 2400, 600, 10]);
    const w = world(); w.p.y = 10; w.p.x = 30.5;
    w.store.setBlock(0, 10, 0, makeBlock(WB.BEEHIVE, 0));
    const hv = (w.priv.hiveAt as (x: number, y: number, z: number) => { bees: { at: number; p?: 1 }[] }).call(w.sim, 0, 10, 0);
    hv.bees.push({ at: w.sim.tickCount, p: 1 }, { at: w.sim.tickCount });
    w.sim.time = 6000;
    w.run(700);
    expect(hv.bees.length).toBe(1);
    expect(honeyLevel(w.store.getBlock(0, 10, 0))).toBe(0);
    w.run(1800);
    expect(hv.bees.length).toBe(0);
    expect(honeyLevel(w.store.getBlock(0, 10, 0))).toBeGreaterThanOrEqual(1);
  });

  it('a bee carrying nectar grows at most 10 crops one or two blocks below it', () => {
    const w = world(); w.p.y = 10; w.p.x = 30.5; w.sim.time = 6000;
    w.store.setBlock(0, 10, 3, makeBlock(WB.BEEHIVE, 0));
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) { w.store.setBlock(x, 9, z, B.FARMLAND); w.store.setBlock(x, 10, z, makeBlock(B.WHEAT, 0)); }
    const bee = w.sim.spawnMob('hivewing', 0.5, 11.2, 0.5);
    bee.hive = [0, 10, 3]; bee.pollen = 999999; bee.persistent = true;
    const stage = () => { let n = 0; for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) n += blockMeta(w.store.getBlock(x, 10, z)) & 7; return n; };
    for (let i = 0; i < 9000; i++) { const c = Math.floor(i / 50) % 9; bee.x = (c % 3) - 0.5; bee.y = 11.2; bee.z = Math.floor(c / 3) - 0.5; bee.vx = bee.vy = bee.vz = 0; w.sim.tick(); }
    expect(stage()).toBe(10);
  });

  it('smoke only calms a hive from a lit campfire and a block sitting right on the fire still lets it through', () => {
    const w = world();
    const calm = (w.priv.calmHive as (x: number, y: number, z: number) => boolean).bind(w.sim);
    w.store.setBlock(0, 20, 0, makeBlock(WB.BEEHIVE, 0));
    w.store.setBlock(0, 16, 0, makeBlock(CB.CAMPFIRE, 0));
    expect(calm(0, 20, 0)).toBe(false);
    w.store.setBlock(0, 16, 0, makeBlock(CB.CAMPFIRE, CAMPFIRE_LIT));
    expect(calm(0, 20, 0)).toBe(true);
    w.store.setBlock(0, 17, 0, B.STONE);
    expect(calm(0, 20, 0)).toBe(true);
    w.store.setBlock(0, 17, 0, 0); w.store.setBlock(0, 18, 0, B.STONE);
    expect(calm(0, 20, 0)).toBe(false);
  });

  it('dropped items merge like Java: within 0.75 across and 0.25 up, larger stack keeps the younger age, never past a full stack', () => {
    const w = world(); w.p.y = 200;
    for (let x = -3; x <= 6; x++) for (let z = -3; z <= 3; z++) w.store.setBlock(x, 9, z, B.STONE);
    const a = w.sim.spawnItem(0.5, 10, 0.5, { id: I.STICK, count: 10 }, 0, 0, 0)!;
    const b = w.sim.spawnItem(1.2, 10, 0.5, { id: I.STICK, count: 3 }, 0, 0, 0)!;
    const far = w.sim.spawnItem(2.5, 10, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    const full = w.sim.spawnItem(4.5, 10, 0.5, { id: I.COAL, count: 60 }, 0, 0, 0)!;
    const full2 = w.sim.spawnItem(4.9, 10, 0.5, { id: I.COAL, count: 10 }, 0, 0, 0)!;
    a.age = 500; b.age = 20;
    w.run(45);
    expect(w.sim.entities.has(a.id)).toBe(true);
    expect(w.sim.entities.has(b.id)).toBe(false);
    expect(a.item!.count).toBe(13);
    expect(a.age).toBeLessThan(200);
    expect(w.sim.entities.has(far.id)).toBe(true);
    expect([full.item!.count, full2.item!.count]).toEqual([60, 10]);
  });

  it('a hopper under a full block picks up nothing, and otherwise takes items touching the space above it', () => {
    const w = world(); w.p.y = 200;
    w.sim.setBlock(0, 10, 0, B.HOPPER);
    w.sim.setBlock(3, 10, 0, B.HOPPER); w.sim.setBlock(3, 11, 0, B.STONE);
    const edge = w.sim.spawnItem(1.05, 11, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    const bowl = w.sim.spawnItem(3.5, 10.7, 0.5, { id: I.COAL, count: 1 }, 0, 0, 0)!;
    w.run(30);
    expect(w.sim.entities.has(edge.id)).toBe(false);
    expect(w.sim.entities.has(bowl.id)).toBe(true);
  });

  it('minecarts keep momentum past 8 blocks a second and still move at most 0.4 a tick, like Java', () => {
    const w = world(); w.p.y = 200;
    for (let x = -2; x <= 60; x++) { w.store.setBlock(x, 9, 0, B.STONE); w.store.setBlock(x, 10, 0, makeBlock(B.RAIL, 1)); }
    const c = w.sim.placeCart(null, 0, 10, 0, false)!;
    c.vx = 1.5 * 20;
    const x0 = c.x;
    w.run(1);
    expect(c.x - x0).toBeCloseTo(0.4, 2);
    expect(c.vx / 20).toBeGreaterThan(1.4);
  });

  it('a minecart with a rider moves three quarters as far each tick and slows less', () => {
    const w = world();
    for (let x = -2; x <= 60; x++) { w.store.setBlock(x, 9, 0, B.STONE); w.store.setBlock(x, 10, 0, makeBlock(B.RAIL, 1)); }
    const c = w.sim.placeCart(null, 0, 10, 0, false)!;
    w.p.x = c.x; w.p.y = c.y; w.p.z = c.z; w.p.riding = c.id; c.rider = w.p.id;
    c.vx = 0.4 * 20;
    const x0 = c.x;
    w.run(1);
    expect(c.x - x0).toBeCloseTo(0.3, 2);
    expect(c.vx / 20).toBeCloseTo(0.4 * 0.997, 3);
  });

  it('a rider barely nudges a stopped minecart, as in Java', () => {
    const w = world();
    for (let x = -2; x <= 20; x++) { w.store.setBlock(x, 9, 0, B.STONE); w.store.setBlock(x, 10, 0, makeBlock(B.RAIL, 1)); }
    const c = w.sim.placeCart(null, 0, 10, 0, false)!;
    w.p.riding = c.id; c.rider = w.p.id; w.p.yaw = -Math.PI / 2; w.p.flags = MF.FORWARD;
    w.run(1);
    expect(Math.abs(c.vx / 20)).toBeGreaterThan(0);
    expect(Math.abs(c.vx / 20)).toBeLessThan(0.002);
  });

  it('is Strata 1.31.0 or later', () => { expect(GAME_VERSION.localeCompare('1.31.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
