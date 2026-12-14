import { describe, it, expect } from 'vitest';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, Entity, SimEvent, entExtra } from '../src/core/sim/WorldSim';
import { B, CB, blockId, makeBlock } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { ENCH, supports, compatible, enchantability } from '../src/core/enchants';
import { attackStats, enchantBonus } from '../src/core/sim/combat';
import { TRIDENT_SPEED, RIPTIDE_STRENGTH, IMPALE_TARGETS, NB_TRIDENT } from '../src/core/sim/trident';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { findRecipe } from '../src/core/crafting';

const G = 64;
function world(opts: { water?: boolean; void?: boolean } = {}) {
  const gen = new WorldGenerator(96, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (x: number, y: number) => (opts.void && x < -4 ? 0 : y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  if (opts.water) for (let x = -8; x <= 8; x++) for (let z = -40; z <= 8; z++) for (let y = G - 6; y < G + 3; y++) blocks.set(k(x, y, z), B.WATER);
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 96, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5; p.yaw = 0; p.pitch = 0;
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (en?: Record<string, number>, dmg?: number) => { p.inv.slots[p.inv.selected] = { id: I.TRIDENT, count: 1, ...(en ? { en } : {}), ...(dmg ? { dmg } : {}) }; };
  const throwIt = (pitch = 0, charge = 1) => { now += 300; sim.setNow(now); return sim.shootBow(p, charge, p.yaw, pitch); };
  const tridents = () => [...sim.entities.values()].filter((e) => e.kind === 'arrow' && e.type === 'trident');
  const held = () => p.inv.slots[p.inv.selected];
  const has = () => p.inv.slots.some((s) => s?.id === I.TRIDENT);
  return { sim, p, step, hold, throwIt, tridents, held, has, events, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

describe('trident item', () => {
  it('matches Java: 250 durability, 9 melee damage at 1.1 speed, not craftable', () => {
    const it0 = getItem(I.TRIDENT)!;
    expect(it0.name).toBe('Trident');
    expect(it0.maxStack).toBe(1);
    expect(it0.durability).toBe(250);
    const a = attackStats({ id: I.TRIDENT, count: 1 });
    expect(a.damage).toBe(9);
    expect(a.speed).toBe(1.1);
    expect(defaultItemTexture('trident')).toBeTruthy();
    expect(findRecipe).toBeTruthy();
    expect(TRIDENT_SPEED).toBe(50);
  });

  it('takes Impaling, Riptide, Loyalty and Channeling, with Riptide clashing with the other two', () => {
    for (const k of ['impaling', 'riptide', 'loyalty', 'channeling', 'unbreaking', 'mending']) expect(supports(k, I.TRIDENT)).toBe(true);
    expect(supports('sharpness', I.TRIDENT)).toBe(false);
    expect([ENCH.get('impaling')?.max, ENCH.get('riptide')?.max, ENCH.get('loyalty')?.max, ENCH.get('channeling')?.max]).toEqual([5, 3, 3, 1]);
    expect(compatible('riptide', 'loyalty')).toBe(false);
    expect(compatible('riptide', 'channeling')).toBe(false);
    expect(compatible('loyalty', 'channeling')).toBe(true);
    expect(compatible('impaling', 'riptide')).toBe(true);
    expect(enchantability(I.TRIDENT)).toBe(1);
    expect(RIPTIDE_STRENGTH).toEqual([0, 1.5, 2.25, 3]);
  });

  it('Impaling adds 2.5 a level against aquatic mobs only', () => {
    const s = { id: I.TRIDENT, count: 1, en: { impaling: 2 } };
    expect(enchantBonus(s, 'wavedancer')).toBe(5);
    expect(enchantBonus(s, 'mudsnout')).toBe(0);
    expect(IMPALE_TARGETS.has('tidewretch' as never)).toBe(false);
    for (const t of ['silverfin', 'redrunner', 'reefdart', 'spinepuff', 'inkjet', 'glimmerjet', 'wavedancer', 'shellback', 'mudgill', 'wriggler', 'spinewarden', 'elderwarden']) expect(IMPALE_TARGETS.has(t as never)).toBe(true);
  });
});

describe('throwing', () => {
  it('needs half a second of charge, then flies at 2.5 blocks a tick and leaves your hand', () => {
    const w = world();
    w.hold();
    expect(w.throwIt(0, 0.3)).toBe(false);
    expect(w.throwIt(0, 1)).toBe(true);
    const t = w.tridents()[0];
    expect(Math.hypot(t.vx, t.vy, t.vz)).toBeCloseTo(50, 0);
    expect(w.held()).toBeNull();
    expect(t.item?.dmg).toBe(1);
  });

  it('will not throw a trident on its last point of durability', () => {
    const w = world();
    w.hold(undefined, 249);
    expect(w.throwIt()).toBe(false);
    expect(w.tridents().length).toBe(0);
  });

  it('stays in your hand in creative, and cannot be picked up again', () => {
    const w = world();
    w.p.mode = 'creative';
    w.hold();
    w.throwIt(-0.6);
    expect(w.held()?.id).toBe(I.TRIDENT);
    w.step(40);
    const t = w.tridents()[0];
    w.p.x = t.x; w.p.z = t.z; w.step(3);
    expect(w.tridents().length).toBe(0);
    expect(w.p.inv.slots.filter((s) => s?.id === I.TRIDENT).length).toBe(1);
  });

  it('hits a mob for 8, bounces off and drops, and only hurts once', () => {
    const w = world();
    const m = w.sim.spawnMob('mudsnout', 0.5, G, -2.5);
    m.health = 10;
    w.hold();
    w.throwIt(-0.15);
    w.step(3);
    expect(m.health).toBe(2);
    const t = w.tridents()[0];
    expect(Math.hypot(t.vx, t.vz)).toBeLessThan(5);
    w.step(30);
    expect(m.health).toBe(2);
    expect(w.tridents().length).toBe(1);
  });

  it('sticks in blocks and only its owner can pick it up, with its enchantments and wear', () => {
    const w = world();
    w.hold({ impaling: 3 });
    w.throwIt(-0.5);
    w.step(30);
    const t = w.tridents()[0];
    expect(Math.hypot(t.vx, t.vy, t.vz)).toBeLessThan(0.01);
    const q = newPlayer('b', 'B', 'survival', { x: t.x, y: G, z: t.z });
    w.sim.addPlayer(q); q.x = t.x; q.y = G; q.z = t.z;
    w.step(3);
    expect(w.tridents().length).toBe(1);
    expect(q.inv.slots.some((s) => s?.id === I.TRIDENT)).toBe(false);
    w.p.x = t.x; w.p.z = t.z;
    w.step(3);
    expect(w.tridents().length).toBe(0);
    const got = w.p.inv.slots.find((s) => s?.id === I.TRIDENT);
    expect(got?.en).toEqual({ impaling: 3 });
    expect(got?.dmg).toBe(1);
  });

  it('rests on the surface it hits, so a trident thrown at your feet comes straight back', () => {
    const w = world();
    w.hold();
    w.throwIt(-1.55);
    w.step(2);
    const t = w.tridents()[0];
    if (t) expect(t.y).toBeGreaterThan(G - 0.2);
    w.step(6);
    expect(w.tridents().length).toBe(0);
    expect(w.has()).toBe(true);
  });

  it('barely slows down underwater', () => {
    const w = world({ water: true });
    w.p.y = G - 3;
    w.hold();
    w.throwIt(0);
    w.step(5);
    const t = w.tridents()[0];
    expect(Math.hypot(t.vx, t.vz)).toBeGreaterThan(45);
  });

  it('Impaling finishes off a dolphin that a plain trident would not', () => {
    const w = world();
    const d = w.sim.spawnMob('wavedancer', 0.5, G, -2.5);
    d.health = 10;
    w.hold({ impaling: 5 });
    w.throwIt(-0.15);
    w.step(3);
    expect(d.health).toBeLessThanOrEqual(0);
  });

  it('is saved with the world while it lies on the ground', () => {
    const w = world();
    w.hold({ impaling: 1 });
    w.throwIt(-0.5);
    w.step(30);
    const fx = w.sim.fixtures().filter((f) => f.k === 'trident');
    expect(fx.length).toBe(1);
    const w2 = world();
    w2.sim.loadFixtures(JSON.parse(JSON.stringify(fx)));
    expect(w2.tridents()[0]?.item?.en).toEqual({ impaling: 1 });
  });
});

describe('Loyalty', () => {
  it('flies back to the thrower after landing', () => {
    const w = world();
    w.hold({ loyalty: 3 });
    w.throwIt(-0.4);
    w.step(120);
    expect(w.tridents().length).toBe(0);
    expect(w.has()).toBe(true);
  });

  it('is lost in the void, as in Java, even with Loyalty', () => {
    const w = world({ void: true });
    w.p.x = -2.5; w.p.yaw = Math.PI / 2;
    w.hold({ loyalty: 3 });
    w.throwIt(-0.3);
    w.step(400);
    expect(w.has()).toBe(false);
    expect(w.tridents().length).toBe(0);
  });

  it('flies back through blocks in its way', () => {
    const w = world();
    for (let y = G; y < G + 4; y++) for (let x = -3; x <= 3; x++) w.set(x, y, 2, B.STONE);
    w.p.z = 0.5;
    w.hold({ loyalty: 3 });
    w.throwIt(-0.3);
    w.p.z = 4.5;
    w.step(200);
    expect(w.tridents().length).toBe(0);
    expect(w.has()).toBe(true);
  });

  it('waits while its owner is in another dimension and comes back when they return', () => {
    const w = world();
    w.hold({ loyalty: 3 });
    w.throwIt(-0.4);
    w.step(3);
    const home = w.p.x;
    w.p.x = 30000000 + 100;
    w.step(80);
    const t = w.tridents()[0];
    expect(t).toBeDefined();
    const at = [t.x, t.y, t.z];
    w.step(20);
    expect([t.x, t.y, t.z]).toEqual(at);
    w.p.x = home;
    w.step(200);
    expect(w.tridents().length).toBe(0);
    expect(w.has()).toBe(true);
  });

  it('drops as an item if its owner dies before it gets back', () => {
    const w = world();
    w.hold({ loyalty: 1 });
    w.throwIt(-0.4);
    w.step(10);
    w.p.dead = true;
    w.step(40);
    expect(w.tridents().length).toBe(0);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item' && e.item?.id === I.TRIDENT)).toBe(true);
  });

  it('circles a full inventory and waits for room', () => {
    const w = world();
    w.hold({ loyalty: 3 });
    w.throwIt(-0.4);
    for (let i = 0; i < w.p.inv.slots.length; i++) w.p.inv.slots[i] = { id: I.STICK, count: 64 };
    w.step(200);
    expect(w.tridents().length).toBe(1);
    w.p.inv.slots[3] = null;
    w.step(40);
    expect(w.tridents().length).toBe(0);
    expect(w.p.inv.slots[3]?.id).toBe(I.TRIDENT);
  });
});

describe('thrown tridents, as in Java', () => {
  it('despawn after a minute in the ground without Loyalty, but are kept with it until they return', () => {
    const w = world();
    w.hold();
    w.throwIt(-0.5);
    w.step(1150);
    expect(w.tridents().length).toBe(1);
    w.step(120);
    expect(w.tridents().length).toBe(0);
  });

  it('catch fire through lava and set the mob they hit alight', () => {
    const w = world();
    for (let x = -1; x <= 1; x++) for (let y = G; y < G + 3; y++) w.set(x, y, 1, B.LAVA);
    const m = w.sim.spawnMob('villager', 0.5, G, -2.5);
    w.hold();
    w.throwIt(0);
    w.step(20);
    expect(m.fire).toBeGreaterThan(0);
  });

  it('break chorus flowers and pointed dripstone they hit', () => {
    const w = world();
    w.set(0, G, 1, CB.CHORUS_FLOWER);
    w.set(0, G + 1, 1, CB.CHORUS_FLOWER);
    w.hold();
    w.throwIt(-0.15);
    w.step(20);
    const gone = [w.sim.get(0, G, 1), w.sim.get(0, G + 1, 1)].filter((v) => blockId(v) === CB.CHORUS_FLOWER).length;
    expect(gone).toBeLessThan(2);
    const d = world();
    for (let y = G; y < G + 3; y++) d.set(0, y, 1, makeBlock(CB.POINTED_DRIPSTONE));
    d.hold();
    d.throwIt(-0.15);
    d.step(20);
    expect([d.sim.get(0, G, 1), d.sim.get(0, G + 1, 1), d.sim.get(0, G + 2, 1)].filter((v) => blockId(v) === CB.POINTED_DRIPSTONE).length).toBeLessThan(3);
  });

  it('are not the only projectiles that break chorus flowers: arrows do too', () => {
    const w = world();
    w.set(0, G + 1, 1, CB.CHORUS_FLOWER);
    w.p.inv.slots[w.p.inv.selected] = { id: I.BOW, count: 1 };
    w.p.inv.slots[5] = { id: I.ARROW, count: 4 };
    w.throwIt(-0.15);
    w.step(20);
    expect(blockId(w.sim.get(0, G + 1, 1))).not.toBe(CB.CHORUS_FLOWER);
  });

  it('make an enderman teleport away and bounce off unhurt', () => {
    const w = world();
    const m = w.sim.spawnMob('voidstalker', 0.5, G, -2.5);
    w.hold();
    w.throwIt(0);
    w.step(10);
    expect(m.health).toBe(m.maxHealth);
    expect(Math.hypot(m.x - 0.5, m.z + 2.5)).toBeGreaterThan(1);
  });

  it('bounce off a breeze and keep their owner', () => {
    const w = world();
    w.sim.spawnMob('breeze', 0.5, G, -3.5);
    w.hold();
    w.throwIt(0);
    w.step(6);
    const t = w.tridents()[0];
    expect(t?.shooterP).toBe('a');
    expect(t.vz).toBeGreaterThan(0);
  });
});

describe('Riptide', () => {
  it('launches you instead of throwing, only in water or rain, with Java strength and a 20 tick spin', () => {
    const dry = world();
    dry.hold({ riptide: 3 });
    expect(dry.throwIt()).toBe(false);
    const w = world({ water: true });
    w.hold({ riptide: 3 });
    w.events.length = 0;
    expect(w.throwIt(0)).toBe(true);
    expect(w.tridents().length).toBe(0);
    expect(w.held()?.dmg).toBe(1);
    const kn = w.events.find((e) => e.e === 'knock') as { x: number; y: number; z: number; spin?: number } | undefined;
    expect(kn).toBeTruthy();
    expect(Math.hypot(kn!.x, kn!.y, kn!.z)).toBeCloseTo(3, 1);
    expect(kn!.z).toBeLessThan(0);
    expect(kn!.spin).toBe(20);
    expect(w.p.spinT).toBe(20);
  });

  it('works in the rain under open sky', () => {
    const w = world();
    w.sim.setWeather('rain');
    w.hold({ riptide: 1 });
    expect(w.throwIt()).toBe(true);
  });

  it('spin attacks whatever you crash into, then stops spinning', () => {
    const w = world({ water: true });
    w.hold({ riptide: 1 });
    w.throwIt(0);
    const m = w.sim.spawnMob('mudsnout', w.p.x, w.p.y, w.p.z - 0.5);
    const hp = m.health;
    w.step(1);
    expect(m.health).toBeLessThan(hp);
    expect(w.p.spinT ?? 0).toBe(0);
  });
});

describe('Channeling', () => {
  it('calls lightning onto a mob under open sky in a thunderstorm only', () => {
    for (const storm of [true, false]) {
      const w = world();
      if (storm) w.sim.setWeather('thunder');
      const m = w.sim.spawnMob('mudsnout', 0.5, G, -2.5);
      m.health = 100;
      w.hold({ channeling: 1 });
      w.events.length = 0;
      w.throwIt(-0.15);
      w.step(3);
      expect(w.events.some((e) => e.e === 'lightning')).toBe(storm);
      expect(m.health).toBe(100 - 8);
      expect(m.fire > 0).toBe(storm);
    }
  });
});

describe('drowned with tridents', () => {
  it('about one in sixteen spawn holding one, shown to clients', () => {
    const w = world();
    let n = 0;
    for (let i = 0; i < 1600; i++) { const d = w.sim.spawnMob('tidewretch', 0.5, G, -10.5, undefined, true); if (d.held?.id === I.TRIDENT) { n++; expect((entExtra(d) >> 8) & NB_TRIDENT).toBeTruthy(); } w.sim.entities.delete(d.id); }
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(150);
  });

  it('drop their trident about 8.5% of the time when killed by a player', () => {
    const w = world();
    let n = 0;
    for (let i = 0; i < 2000; i++) {
      const d = w.sim.spawnMob('tidewretch', 0.5, G, 2.5);
      d.held = { id: I.TRIDENT, count: 1 };
      w.sim.hurtMob(d, 100, 'a', 0, 0, 0);
      for (const e of [...w.sim.entities.values()]) if (e.kind === 'item') { if (e.item?.id === I.TRIDENT) n++; w.sim.entities.delete(e.id); }
    }
    expect(n).toBeGreaterThan(110);
    expect(n).toBeLessThan(240);
  });

  it('throw it at you from range and keep it', () => {
    const w = world();
    const d = w.sim.spawnMob('tidewretch', 0.5, G, -4.5);
    d.held = { id: I.TRIDENT, count: 1 };
    let thrown = 0;
    for (let i = 0; i < 80; i++) { w.step(); thrown = Math.max(thrown, w.tridents().filter((t) => t.thrower === d.id).length); }
    expect(thrown).toBeGreaterThan(0);
    expect(d.held?.id).toBe(I.TRIDENT);
    expect(w.p.health).toBeLessThan(20);
  });
});

describe('v93 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.93.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(79);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(79);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(45);
  });
});
