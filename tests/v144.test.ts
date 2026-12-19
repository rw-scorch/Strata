import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, CB, WB, SB, NB, blockId, blockMeta, makeBlock, CANDLE_LIT_BIT, SENSOR_ACTIVE, GATE_OPEN, TD_OPEN, CAMPFIRE_LIT } from '../src/core/blocks';
import { E, LEVER_ON, OBS_ON } from '../src/core/sim/redstone';
import { newPlayer as mkPlayer, MF } from '../src/core/sim/WorldSim';
import { I } from '../src/core/items';
import { GAME_VERSION } from '../src/core/constants';
import { MOBS } from '../src/core/sim/mobs';
import { puffLevel, puffDamage } from '../src/core/sim/tide';

const key = (k: string) => BLOCKS.find((d) => d && d.key === k)!.id;
const Y = 15;

function world() {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, 9, z, B.STONE);
  const sounds: string[] = [];
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: (ev) => { if (ev.e === 'sound') sounds.push(ev.s); }, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  let now = 1e5;
  const tick = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const watcher = newPlayer('w', 'Watcher', 'creative', { x: 2.5, y: 10, z: 8.5 });
  sim.addPlayer(watcher);
  Object.assign(watcher, { x: 2.5, y: 10, z: 8.5 });
  const dispenser = (x: number, y: number, z: number, items: { id: number; count: number; [k: string]: unknown }[], dir = E) => {
    sim.setBlock(x, y, z, makeBlock(B.DISPENSER, dir));
    const be = sim.ensureBlockEntity(x, y, z)!;
    items.forEach((s, i) => { be.items[i] = { ...s }; });
    return be;
  };
  const fire = (x: number, y: number, z: number) => { sim.setBlock(x, y - 1, z, B.REDSTONE_BLOCK); tick(6); sim.setBlock(x, y - 1, z, 0); tick(2); };
  const at = (x: number, y: number, z: number) => store.getBlock(x, y, z);
  const ents = (pred: (e: { kind: string; type: string }) => boolean) => [...sim.entities.values()].filter(pred);
  return { sim, store, tick, dispenser, fire, at, ents, sounds };
}

describe('dispensers behave like Java', () => {
  it('TNT is dispensed as primed TNT in the cell in front, without placing a block', () => {
    const w = world();
    w.dispenser(0, Y, 0, [{ id: B.TNT, count: 2 }]);
    w.fire(0, Y, 0);
    const t = w.ents((e) => e.kind === 'tnt');
    expect(t.length).toBe(1);
    expect(Math.abs((t[0] as unknown as { x: number }).x - 1.5)).toBeLessThan(0.2);
    expect(Math.abs((t[0] as unknown as { z: number }).z - 0.5)).toBeLessThan(0.2);
    expect(Math.abs((t[0] as unknown as { y: number }).y - Y)).toBeLessThan(1);
    expect(blockId(w.at(1, Y, 0))).not.toBe(B.TNT);
  });

  it('TNT still primes when the cell in front holds water', () => {
    const w = world();
    w.sim.setBlock(1, Y, 0, B.WATER);
    w.dispenser(0, Y, 0, [{ id: B.TNT, count: 1 }]);
    w.fire(0, Y, 0);
    expect(w.ents((e) => e.kind === 'tnt').length).toBe(1);
  });

  it('wind charges fly straight out of the block in front at about a block per tick', () => {
    const w = world();
    w.dispenser(0, Y, 0, [{ id: I.WIND_CHARGE, count: 1 }]);
    w.sim.setBlock(0, Y - 1, 0, B.REDSTONE_BLOCK);
    let seen: { x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;
    for (let i = 0; i < 6 && !seen; i++) { w.tick(1); seen = (w.ents((e) => e.type === 'wind')[0] as never) ?? null; }
    expect(seen).not.toBeNull();
    expect(seen!.vx).toBeGreaterThan(17);
    expect(seen!.vx).toBeLessThan(24);
    expect(Math.abs(seen!.vy)).toBeLessThan(3);
    expect(Math.abs(seen!.vz)).toBeLessThan(3);
    expect(w.ents((e) => e.kind === 'item').length).toBe(0);
  });

  it('arrows, snowballs and splash potions fly at Java dispenser speeds', () => {
    for (const [id, type, lo, hi] of [[I.ARROW, 'arrow', 18, 26], [I.SNOWBALL, 'snowball', 18, 26], [I.SPLASH_POTION, 'potion', 23, 32], [I.EXPERIENCE_BOTTLE, 'xpbottle', 23, 32]] as const) {
      const w = world();
      w.dispenser(0, Y, 0, [{ id, count: 1 }]);
      w.sim.setBlock(0, Y - 1, 0, B.REDSTONE_BLOCK);
      let e: { vx: number } | undefined;
      for (let i = 0; i < 6 && !e; i++) { w.tick(1); e = w.ents((q) => q.type === type)[0] as never; }
      expect(e, type).toBeTruthy();
      expect(e!.vx, type).toBeGreaterThan(lo);
      expect(e!.vx, type).toBeLessThan(hi);
    }
  });

  it('flint and steel lights fire, candles and campfires, and primes TNT', () => {
    const w = world();
    w.sim.setBlock(1, Y - 1, 0, B.STONE);
    w.dispenser(0, Y, 0, [{ id: I.FLINT_AND_STEEL, count: 1 }]);
    w.fire(0, Y, 0);
    expect(blockId(w.at(1, Y, 0))).toBe(B.FIRE);
    const candle = key('candle');
    const c = world();
    c.sim.setBlock(1, Y - 1, 0, B.STONE);
    c.sim.setBlock(1, Y, 0, makeBlock(candle, 0));
    c.dispenser(0, Y, 0, [{ id: I.FLINT_AND_STEEL, count: 1 }]);
    c.fire(0, Y, 0);
    expect(blockMeta(c.at(1, Y, 0)) & CANDLE_LIT_BIT).toBeTruthy();
    const f = world();
    f.sim.setBlock(1, Y - 1, 0, B.STONE);
    f.sim.setBlock(1, Y, 0, makeBlock(CB.CAMPFIRE, 0));
    f.dispenser(0, Y, 0, [{ id: I.FLINT_AND_STEEL, count: 1 }]);
    f.fire(0, Y, 0);
    expect(blockMeta(f.at(1, Y, 0)) & CAMPFIRE_LIT).toBeTruthy();
    const t = world();
    t.sim.setBlock(1, Y, 0, B.TNT);
    const be = t.dispenser(0, Y, 0, [{ id: I.FLINT_AND_STEEL, count: 1 }]);
    t.fire(0, Y, 0);
    expect(t.ents((e) => e.kind === 'tnt').length).toBe(1);
    expect(be.items[0]?.dmg).toBe(1);
  });

  it('glass bottles fill from water and go back into the dispenser; water bottles turn dirt into mud', () => {
    const w = world();
    w.sim.setBlock(1, Y, 0, B.WATER);
    const be = w.dispenser(0, Y, 0, [{ id: I.GLASS_BOTTLE, count: 3 }]);
    w.fire(0, Y, 0);
    expect(be.items[0]?.count).toBe(2);
    expect(be.items.some((s) => s?.id === I.POTION)).toBe(true);
    const m = world();
    m.sim.setBlock(1, Y, 0, B.DIRT);
    const mb = m.dispenser(0, Y, 0, [{ id: I.POTION, count: 1 }]);
    m.fire(0, Y, 0);
    expect(blockId(m.at(1, Y, 0))).toBe(B.MUD);
    expect(mb.items[0]?.id).toBe(I.GLASS_BOTTLE);
  });

  it('glowstone charges a respawn anchor', () => {
    const w = world();
    w.sim.setBlock(1, Y, 0, makeBlock(CB.RESPAWN_ANCHOR, 0));
    w.dispenser(0, Y, 0, [{ id: B.GLOWSTONE, count: 1 }]);
    w.fire(0, Y, 0);
    expect(blockMeta(w.at(1, Y, 0)) & 7).toBe(1);
  });

  it('minecarts go onto rails, boats onto water and armour stands onto the floor', () => {
    const w = world();
    w.sim.setBlock(1, Y - 1, 0, B.STONE);
    w.sim.setBlock(1, Y, 0, makeBlock(B.RAIL, 0));
    w.dispenser(0, Y, 0, [{ id: I.MINECART, count: 1 }]);
    w.fire(0, Y, 0);
    expect(w.ents((e) => e.kind === 'cart').length).toBe(1);
    const b = world();
    b.sim.setBlock(1, Y, 0, B.WATER);
    b.dispenser(0, Y, 0, [{ id: I.BOAT_BASE, count: 1 }]);
    b.fire(0, Y, 0);
    expect(b.ents((e) => e.kind === 'boat').length).toBe(1);
    const s = world();
    s.sim.setBlock(1, Y - 1, 0, B.STONE);
    s.dispenser(0, Y, 0, [{ id: I.ARMOR_STAND, count: 1 }]);
    s.fire(0, Y, 0);
    expect(s.ents((e) => e.kind === 'stand').length).toBe(1);
  });

  it('armour is put on an armour stand standing in front', () => {
    const w = world();
    w.sim.setBlock(1, Y - 1, 0, B.STONE);
    const st = w.sim.spawnStand(1.5, Y, 0.5, 0);
    w.dispenser(0, Y, 0, [{ id: I.IRON_HELMET, count: 1 }]);
    w.fire(0, Y, 0);
    expect(st.gear!.some((g) => g?.id === I.IRON_HELMET)).toBe(true);
  });

  it('saddles, wolf armour and chests go onto the mob standing in front', () => {
    const w = world();
    w.sim.setBlock(1, Y - 1, 0, B.STONE);
    const st = w.sim.spawnMob('lavastrider', 1.5, Y, 0.5); st.persistent = true;
    w.dispenser(0, Y, 0, [{ id: I.SADDLE, count: 1 }]);
    w.fire(0, Y, 0);
    expect(st.saddled).toBe(true);
    const d = world();
    d.sim.setBlock(1, Y - 1, 0, B.STONE);
    const donkey = d.sim.spawnMob('longear', 1.5, Y, 0.5); donkey.persistent = true; donkey.tame = true; donkey.baby = 0;
    d.dispenser(0, Y, 0, [{ id: B.CHEST, count: 1 }]);
    d.fire(0, Y, 0);
    expect(donkey.chest).toBe(true);
    const g = world();
    g.sim.setBlock(1, Y - 1, 0, B.STONE);
    const wolf = g.sim.spawnMob('greyfang', 1.5, Y, 0.5); wolf.persistent = true; wolf.tame = true; wolf.baby = 0;
    g.dispenser(0, Y, 0, [{ id: I.WOLF_ARMOR, count: 1 }]);
    g.fire(0, Y, 0);
    expect(wolf.armor).toBe(1);
  });

  it('a carved pumpkin finishes a snow golem', () => {
    const w = world();
    w.sim.setBlock(1, Y - 2, 0, B.SNOW);
    w.sim.setBlock(1, Y - 1, 0, B.SNOW);
    w.dispenser(0, Y, 0, [{ id: key('carved_pumpkin'), count: 1 }]);
    w.fire(0, Y, 0);
    expect(w.ents((e) => e.type === 'frostward').length).toBe(1);
  });

  it('powder snow and fish buckets empty into the world; empty buckets scoop powder snow', () => {
    const w = world();
    const be = w.dispenser(0, Y, 0, [{ id: I.POWDER_SNOW_BUCKET, count: 1 }]);
    w.fire(0, Y, 0);
    expect(blockId(w.at(1, Y, 0))).toBe(WB.POWDER_SNOW);
    expect(be.items[0]?.id).toBe(I.BUCKET);
    w.fire(0, Y, 0);
    expect(blockId(w.at(1, Y, 0))).toBe(0);
    expect(be.items.some((s) => s?.id === I.POWDER_SNOW_BUCKET)).toBe(true);
    const f = world();
    f.dispenser(0, Y, 0, [{ id: I.PUFFERFISH_BUCKET, count: 1 }]);
    f.fire(0, Y, 0);
    expect(f.ents((e) => e.type === 'spinepuff').length).toBe(1);
  });

  it('shulker boxes are placed with their contents', () => {
    const w = world();
    const box = key('shulker_box');
    w.dispenser(0, Y, 0, [{ id: box, count: 1, box: [{ id: I.STICK, count: 5 }] }]);
    w.fire(0, Y, 0);
    expect(blockId(w.at(1, Y, 0))).toBe(box);
    expect(w.sim.ensureBlockEntity(1, Y, 0)!.items[0]).toMatchObject({ id: I.STICK, count: 5 });
  });

  it('shears harvest a full beehive', () => {
    const w = world();
    const hive = key('beehive');
    w.sim.setBlock(1, Y, 0, makeBlock(hive, 0));
    (w.sim as unknown as { setHoney: (x: number, y: number, z: number, n: number) => void }).setHoney(1, Y, 0, 5);
    w.dispenser(0, Y, 0, [{ id: I.SHEARS, count: 1 }]);
    w.fire(0, Y, 0);
    expect(w.ents((e) => e.kind === 'item').length).toBeGreaterThan(0);
  });

  it('honeycomb waxes copper', () => {
    const w = world();
    w.sim.setBlock(1, Y, 0, key('copper_block'));
    w.dispenser(0, Y, 0, [{ id: I.HONEYCOMB, count: 1 }]);
    w.fire(0, Y, 0);
    expect(blockId(w.at(1, Y, 0))).toBe(key('waxed_copper_block'));
  });

  it('other items are spat out the Java way', () => {
    const w = world();
    w.dispenser(0, Y, 0, [{ id: I.STICK, count: 1 }]);
    w.fire(0, Y, 0);
    const it = w.ents((e) => e.kind === 'item');
    expect(it.length).toBe(1);
    expect((it[0] as unknown as { x: number }).x).toBeGreaterThan(1.1);
  });
});

describe('wind charge bursts trigger redstone', () => {
  const wall = (w: ReturnType<typeof world>, x: number) => { for (let y = Y - 3; y <= Y + 3; y++) for (let z = -3; z <= 3; z++) w.sim.setBlock(x, y, z, B.STONE); };
  const shoot = (w: ReturnType<typeof world>) => { w.dispenser(0, Y, 0, [{ id: I.WIND_CHARGE, count: 4 }]); w.sim.setBlock(0, Y - 1, 0, B.REDSTONE_BLOCK); };

  it('lever catcher: the burst flips a lever on the target wall', () => {
    const w = world();
    wall(w, 5);
    w.sim.setBlock(4, Y, 0, makeBlock(B.LEVER, 4));
    shoot(w);
    w.tick(20);
    expect(blockMeta(w.at(4, Y, 0)) & LEVER_ON).toBeTruthy();
  });

  it('button catcher: the burst presses a button for one pulse', () => {
    const w = world();
    wall(w, 5);
    w.sim.setBlock(4, Y, 0, makeBlock(B.STONE_BUTTON, 4));
    shoot(w);
    let pressed = false;
    for (let i = 0; i < 20; i++) { w.tick(1); if (blockMeta(w.at(4, Y, 0)) & LEVER_ON) pressed = true; }
    expect(pressed).toBe(true);
  });

  it('trapdoor catcher: the burst opens a trapdoor and an observer pulses', () => {
    const w = world();
    wall(w, 5);
    w.sim.setBlock(4, Y, 0, makeBlock(42, 8 << 4));
    w.sim.setBlock(4, Y + 1, 0, makeBlock(B.OBSERVER, 2));
    w.tick(4);
    shoot(w);
    let pulsed = false;
    for (let i = 0; i < 20; i++) { w.tick(1); if (blockMeta(w.at(4, Y + 1, 0)) & OBS_ON) pulsed = true; }
    expect(blockMeta(w.at(4, Y, 0)) & TD_OPEN).toBeTruthy();
    expect(pulsed).toBe(true);
  });

  it('fence gate catcher: a closed gate stops the charge, swings open and an observer pulses', () => {
    const w = world();
    const gate = key('oak_fence_gate');
    w.sim.setBlock(4, Y, 0, makeBlock(gate, 1));
    w.sim.setBlock(4, Y + 1, 0, makeBlock(B.OBSERVER, 2));
    w.tick(4);
    shoot(w);
    let pulsed = false;
    for (let i = 0; i < 20; i++) { w.tick(1); if (blockMeta(w.at(4, Y + 1, 0)) & OBS_ON) pulsed = true; }
    expect(blockMeta(w.at(4, Y, 0)) & GATE_OPEN).toBeTruthy();
    expect(pulsed).toBe(true);
    expect(w.ents((e) => e.type === 'wind').length).toBe(0);
  });

  it('sculk catcher: a sculk sensor out of the dispenser\'s range hears the burst', () => {
    const w = world();
    wall(w, 13);
    w.sim.setBlock(12, Y - 3, 0, makeBlock(CB.SCULK_SENSOR, 0));
    w.tick(60);
    expect(blockMeta(w.at(12, Y - 3, 0)) & SENSOR_ACTIVE).toBeFalsy();
    shoot(w);
    let heard = false;
    for (let i = 0; i < 40; i++) { w.tick(1); if (blockMeta(w.at(12, Y - 3, 0)) & SENSOR_ACTIVE) heard = true; }
    expect(heard).toBe(true);
  });

  it('bells ring and lit candles go out in the burst; iron trapdoors stay shut', () => {
    const w = world();
    wall(w, 5);
    w.sim.setBlock(4, Y, 0, makeBlock(B.BELL, 0));
    w.sim.setBlock(4, Y - 1, 1, B.STONE);
    w.sim.setBlock(4, Y, 1, makeBlock(key('candle'), CANDLE_LIT_BIT));
    w.sim.setBlock(4, Y, -1, makeBlock(42, 7 << 4));
    shoot(w);
    w.tick(20);
    expect(w.sounds).toContain('bell.ring');
    expect(blockMeta(w.at(4, Y, 1)) & CANDLE_LIT_BIT).toBeFalsy();
    expect(blockMeta(w.at(4, Y, -1)) & TD_OPEN).toBeFalsy();
  });
});


const RN = 0, RW = 3;
const rep = (face: number, delay: number) => makeBlock(B.REPEATER, face | ((delay - 1) << 2));
type Set = (x: number, y: number, z: number, v: number) => void;
const SY = 20;
const slab = (set: Set, y: number) => { for (let x = -4; x <= 5; x++) for (let z = -2; z <= 4; z++) set(x, y, z, B.STONE); };
const web = () => makeBlock(NB.COBWEB, 0);
const feedDispenser = (set: Set) => { set(0, SY - 1, 0, B.STONE); set(-1, SY - 1, 0, B.REDSTONE_WIRE); };
const CATCHERS: { name: string; build: (set: Set) => void }[] = [
  { name: 'Updraft Snare: a piston under the path punches the charge up as it leaves a cobweb', build: (set) => {
    slab(set, SY - 2); feedDispenser(set);
    set(0, SY, 0, makeBlock(B.DISPENSER, 1)); set(1, SY, 0, web());
    set(2, SY - 1, 0, makeBlock(B.PISTON, 3));
    set(-2, SY - 1, 1, B.REDSTONE_WIRE); for (let x = -2; x <= 2; x++) set(x, SY - 1, 2, B.REDSTONE_WIRE);
    set(2, SY - 1, 1, rep(RN, 2));
  } },
  { name: 'Frost Snare: the same with powder snow in place of the cobweb', build: (set) => {
    slab(set, SY - 2); feedDispenser(set);
    set(0, SY, 0, makeBlock(B.DISPENSER, 1)); set(1, SY, 0, makeBlock(WB.POWDER_SNOW, 0));
    set(2, SY - 1, 0, makeBlock(B.PISTON, 3));
    set(-2, SY - 1, 1, B.REDSTONE_WIRE); for (let x = -2; x <= 2; x++) set(x, SY - 1, 2, B.REDSTONE_WIRE);
    set(2, SY - 1, 1, rep(RN, 2));
  } },
  { name: 'Crosswind Snare: a piston beside the path pushes the charge sideways', build: (set) => {
    slab(set, SY - 2); feedDispenser(set);
    set(0, SY, 0, makeBlock(B.DISPENSER, 1)); set(1, SY, 0, web());
    set(2, SY - 1, 1, B.STONE); set(2, SY, 1, makeBlock(B.PISTON, 4));
    set(-2, SY - 1, 1, B.REDSTONE_WIRE); set(-2, SY - 1, 2, B.REDSTONE_WIRE); for (let x = -2; x <= 2; x++) set(x, SY - 1, 3, B.REDSTONE_WIRE);
    set(2, SY - 1, 2, rep(RN, 2));
  } },
  { name: 'Slimetrap Snare: a sticky piston lifts a slime block into the path', build: (set) => {
    slab(set, SY - 3);
    set(0, SY - 2, 0, B.STONE); set(0, SY - 1, 0, B.STONE); set(0, SY, 0, makeBlock(B.DISPENSER, 1)); set(1, SY, 0, web());
    set(2, SY - 2, 0, makeBlock(B.STICKY_PISTON, 3)); set(2, SY - 1, 0, B.SLIME_BLOCK);
    set(-2, SY - 2, 0, B.STONE); set(-1, SY - 2, 0, B.STONE); set(-1, SY - 1, 0, B.REDSTONE_WIRE);
    set(-2, SY - 2, 1, B.STONE); set(-2, SY - 1, 1, B.REDSTONE_WIRE);
    for (let x = -2; x <= 2; x++) set(x, SY - 2, 2, B.REDSTONE_WIRE);
    set(2, SY - 2, 1, rep(RN, 2));
  } },
  { name: 'Skyward Snare: the dispenser fires up through a cobweb and a piston above knocks the charge aside', build: (set) => {
    slab(set, SY - 2); feedDispenser(set);
    set(0, SY, 0, makeBlock(B.DISPENSER, 3)); set(0, SY + 1, 0, web());
    set(1, SY + 1, 0, B.STONE); set(1, SY + 2, 0, makeBlock(B.PISTON, 0));
    set(2, SY, 0, B.STONE); set(2, SY + 1, 0, rep(RW, 2));
    set(3, SY, 0, B.STONE); set(3, SY + 1, 0, B.REDSTONE_WIRE);
    set(3, SY - 1, 1, B.STONE); set(3, SY, 1, B.REDSTONE_WIRE);
    set(-2, SY - 1, 1, B.REDSTONE_WIRE); for (let x = -2; x <= 3; x++) set(x, SY - 1, 2, B.REDSTONE_WIRE);
  } },
];

function snare(build: (set: Set) => void, seed: number) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, 9, z, B.STONE);
  const events: { e: string; p?: unknown; x?: number; y?: number; z?: number }[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'peaceful', emit: (ev) => events.push(ev as never), validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  let now = 1e5;
  const tick = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const watcher = mkPlayer('w', 'W', 'creative', { x: 2.5, y: 10, z: 8.5 }); sim.addPlayer(watcher); Object.assign(watcher, { x: 2.5, y: 10, z: 8.5 });
  build((x, y, z, v) => sim.setBlock(x, y, z, v));
  sim.ensureBlockEntity(0, SY, 0)!.items[0] = { id: I.WIND_CHARGE, count: 4 };
  tick(8);
  sim.setBlock(-2, SY - 1, 0, B.REDSTONE_BLOCK);
  tick(30);
  const charge = [...sim.entities.values()].find((e) => e.type === 'wind');
  return { sim, tick, events, charge };
}

describe('wind charge catchers freeze charges in mid-air', () => {
  it.each(CATCHERS)('$name', ({ build }) => {
    for (let seed = 1; seed <= 12; seed++) {
      const { tick, charge, sim } = snare(build, seed);
      expect(charge, `seed ${seed}`).toBeTruthy();
      expect(Math.hypot(charge!.vx, charge!.vy, charge!.vz), `seed ${seed}`).toBe(0);
      const at = [charge!.x, charge!.y, charge!.z];
      tick(600);
      expect(sim.entities.has(charge!.id)).toBe(true);
      expect([charge!.x, charge!.y, charge!.z]).toEqual(at);
    }
  });

  it('the timing matters: with the repeater one step off the charge flies on', () => {
    const late = (set: Set) => { CATCHERS[0].build(set); set(2, SY - 1, 1, rep(RN, 3)); };
    const { charge } = snare(late, 1);
    expect(!charge || Math.hypot(charge.vx, charge.vy, charge.vz) > 0).toBe(true);
  });

  it('elytra launcher: gliding into a frozen charge sets it off and throws the flyer', () => {
    const { sim, tick, charge, events } = snare(CATCHERS[0].build, 3);
    const p = mkPlayer('g', 'G', 'survival', { x: charge!.x, y: charge!.y - 0.4, z: charge!.z - 0.2 });
    sim.addPlayer(p);
    Object.assign(p, { x: charge!.x, y: charge!.y - 0.4, z: charge!.z - 0.2, flags: MF.GLIDE });
    tick(2);
    expect(sim.entities.has(charge!.id)).toBe(false);
    expect(events.some((e) => e.e === 'knock' && e.p === p)).toBe(true);
  });

  it('a minecart, armour stand or primed TNT touching a frozen charge also sets it off', () => {
    for (const kind of ['cart', 'stand', 'tnt'] as const) {
      const { sim, tick, charge } = snare(CATCHERS[0].build, 4);
      const c = charge!;
      if (kind === 'cart') { const e = sim.spawnStand(c.x, c.y - 0.3, c.z, 0); e.kind = 'cart'; e.type = 'cart'; e.hw = 0.49; e.h = 0.7; }
      else if (kind === 'stand') sim.spawnStand(c.x, c.y - 1, c.z, 0);
      else sim.spawnPrimed(c.x, c.y - 0.5, c.z, 200, 0, 0, 0);
      tick(2);
      expect(sim.entities.has(c.id), kind).toBe(false);
    }
  });

  it('arrow cannons: a burst speeds up arrows flying past, and a shot arrow redirects a frozen charge', () => {
    const { sim, tick, charge } = snare(CATCHERS[0].build, 5);
    const c = charge!;
    const arrow = { id: 9999, kind: 'arrow', type: 'arrow', x: c.x - 1.2, y: c.y, z: c.z, vx: 20, vy: 0, vz: 0, hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, pickup: true, dmg: 3 } as never as { vx: number; id: number };
    sim.entities.set(arrow.id, arrow as never);
    sim.windBurst(c.x - 1.8, c.y, c.z + 0.3, null);
    expect(Math.hypot(arrow.vx, (arrow as never as { vz: number }).vz)).toBeGreaterThan(20);
    sim.entities.delete(arrow.id);
    const archer = mkPlayer('a', 'A', 'survival', { x: c.x - 4, y: c.y - 1.62, z: c.z });
    sim.addPlayer(archer);
    Object.assign(archer, { x: c.x - 4, y: c.y - 1.62, z: c.z, yaw: -Math.PI / 2, pitch: 0 });
    const shot = { id: 9998, kind: 'arrow', type: 'arrow', x: c.x - 1.5, y: c.y, z: c.z, vx: 40, vy: 0, vz: 0, hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, pickup: true, dmg: 3, shooterP: 'a' };
    sim.entities.set(shot.id, shot as never);
    tick(1);
    expect(c.vx).toBeGreaterThan(15);
    const v0 = Math.hypot(c.vx, c.vy, c.vz);
    tick(2);
    expect(Math.hypot(c.vx, c.vy, c.vz)).toBeGreaterThan(v0);
  });

  it('dispensed arrows hit mobs, as in Java', () => {
    const w = world();
    w.sim.setBlock(2, Y - 1, 0, B.STONE);
    const z = w.sim.spawnMob('hollowed', 3.5, Y, 0.5); z.persistent = true;
    const hp = z.health;
    w.dispenser(0, Y, 0, [{ id: I.ARROW, count: 1 }]);
    w.fire(0, Y, 0);
    w.tick(10);
    expect(z.health).toBeLessThan(hp);
  });
});

function pond(difficulty: 'peaceful' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) { store.setBlock(x, 9, z, B.STONE); for (let y = 10; y <= 14; y++) store.setBlock(x, y, z, B.WATER); }
  const sim = new WorldSim({ seed: 5, store, gen, difficulty, emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 20, z: 0 } });
  sim.settings.mobSpawning = false;
  let now = 1e5;
  const tick = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const fish = () => { const f = sim.spawnMob('spinepuff', 0.5, 12, 0.5); f.persistent = true; return f; };
  const hold = (f: { x: number; y: number; z: number; vx: number; vy: number; vz: number }) => () => { f.x = 0.5; f.y = 12; f.z = 0.5; f.vx = 0; f.vy = 0; f.vz = 0; };
  return { sim, tick, fish, hold };
}

describe('pufferfish match Java', () => {
  it('puff to half at once, to full after two seconds, then let down slowly', () => {
    const w = pond();
    const f = w.fish();
    const p = newPlayer('p', 'P', 'survival', { x: 2.2, y: 11.5, z: 0.5 });
    w.sim.addPlayer(p); Object.assign(p, { x: 2.2, y: 11.5, z: 0.5 });
    const keep = w.hold(f);
    const pin = () => { keep(); Object.assign(p, { x: 2.2, y: 11.5, z: 0.5, health: 20 }); };
    w.tick(3, pin);
    expect(puffLevel(f.puff ?? 0)).toBe(1);
    expect(f.hw).toBeCloseTo(0.245, 3);
    w.tick(30, pin);
    expect(puffLevel(f.puff ?? 0)).toBe(1);
    w.tick(15, pin);
    expect(puffLevel(f.puff ?? 0)).toBe(2);
    expect(f.hw).toBeCloseTo(0.35, 3);
    Object.assign(p, { x: 7.5, y: 11, z: 7.5 });
    const away = () => { keep(); Object.assign(p, { x: 7.5, y: 11, z: 7.5 }); };
    w.tick(50, away);
    expect(puffLevel(f.puff ?? 0)).toBe(2);
    w.tick(20, away);
    expect(puffLevel(f.puff ?? 0)).toBe(1);
    w.tick(45, away);
    expect(puffLevel(f.puff ?? 0)).toBe(0);
    expect(f.hw).toBeCloseTo(0.175, 3);
  });

  it('creative players do not scare it, but other mobs do, and they get stung and poisoned', () => {
    const w = pond();
    const f = w.fish();
    const c = newPlayer('c', 'C', 'creative', { x: 1.2, y: 11.5, z: 0.5 });
    w.sim.addPlayer(c); Object.assign(c, { x: 1.2, y: 11.5, z: 0.5 });
    w.tick(10, w.hold(f));
    expect(puffLevel(f.puff ?? 0)).toBe(0);
    const cod = w.sim.spawnMob('silverfin', 1.0, 12, 0.5); cod.persistent = true;
    w.tick(10, () => { w.hold(f)(); cod.x = 1.0; cod.y = 12; cod.z = 0.5; });
    expect(puffLevel(f.puff ?? 0)).toBe(0);
    const d = w.sim.spawnMob('tidewretch', 0.9, 11.6, 0.5); d.persistent = true;
    const hp = d.health;
    w.tick(10, () => { w.hold(f)(); d.x = 0.9; d.y = 11.6; d.z = 0.5; });
    expect(puffLevel(f.puff ?? 0)).toBeGreaterThan(0);
    expect(d.health).toBeLessThan(hp);
    expect(cod.health).toBe(cod.maxHealth);
  });

  it('peaceful fish still puff but do not hurt players', () => {
    const w = pond('peaceful');
    const f = w.fish();
    const p = newPlayer('p', 'P', 'survival', { x: 1.0, y: 11.5, z: 0.5 });
    w.sim.addPlayer(p); Object.assign(p, { x: 1.0, y: 11.5, z: 0.5 });
    w.tick(10, () => { w.hold(f)(); Object.assign(p, { x: 1.0, y: 11.5, z: 0.5 }); });
    expect(puffLevel(f.puff ?? 0)).toBe(1);
    expect(p.health).toBe(20);
    expect(p.poisonT ?? 0).toBe(0);
  });

  it('sting for 1 + puff state scaled by difficulty, poison for 3 seconds per state', () => {
    expect(puffDamage(1, 'normal')).toBe(2);
    expect(puffDamage(2, 'normal')).toBe(3);
    expect(puffDamage(2, 'easy')).toBe(2.5);
    expect(puffDamage(2, 'hard')).toBe(4.5);
    expect(puffDamage(2, 'peaceful')).toBe(0);
    const w = pond();
    const f = w.fish();
    const p = newPlayer('p', 'P', 'survival', { x: 1.0, y: 11.5, z: 0.5 });
    w.sim.addPlayer(p); Object.assign(p, { x: 1.0, y: 11.5, z: 0.5 });
    w.tick(3, () => { w.hold(f)(); Object.assign(p, { x: 1.0, y: 11.5, z: 0.5 }); });
    expect(p.health).toBe(18);
    expect(p.poisonT ?? 0).toBeGreaterThan(50);
    expect(p.poisonT ?? 0).toBeLessThanOrEqual(60);
  });

  it('eating one gives Poison II for a minute; they drop a pufferfish and sometimes bone meal', () => {
    const w = pond();
    const p = newPlayer('p', 'P', 'survival', { x: 0, y: 20, z: 0 });
    w.sim.addPlayer(p);
    w.tick(1);
    p.food = 10;
    p.inv.slots[p.inv.selected] = { id: I.PUFFERFISH, count: 1 };
    expect(w.sim.eat(p)).toBe(true);
    expect(p.poisonT).toBe(1200);
    expect(p.poisonLv).toBe(2);
    expect(MOBS.spinepuff.drops).toEqual([{ item: I.PUFFERFISH, min: 1, max: 1 }, { item: I.BONE_MEAL, min: 1, max: 1, chance: 0.05 }]);
    expect(MOBS.spinepuff.health).toBe(3);
  });
});

describe('v144', () => {
  it('is version 1.44.1 or later', () => {
    expect(GAME_VERSION.localeCompare('1.44.1', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
  });
});
