import { describe, it, expect } from 'vitest';
import { PT, POTIONS, brewResult, isBrewIngredient, potionColor, potionEffects, potionName, LINGER_SCALE, ARROW_SCALE, BREW_TIME, FUEL_PER_POWDER, fxName } from '../src/core/brewing';
import { I, getItem } from '../src/core/items';
import { B, NB } from '../src/core/blocks';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import type { MobType } from '../src/core/sim/mobs';
import { FROST_HIT_TICKS } from '../src/core/sim/frost';
import { emptyInv, craftResult, sameKind, validStack } from '../src/core/inventory';
import { makeBlock } from '../src/core/blocks';
const makeCauldron = (lv: number) => makeBlock(B.CAULDRON, lv);

type Pl = ReturnType<typeof newPlayer>;
const GROUND = 64;
function world() {
  const gen = new WorldGenerator(83, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 83, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): Pl => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, ticks, mob, of, events, priv, store, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), get: store.getBlock };
}

const pot = (pt: number) => ({ id: I.POTION, pt });

describe('brewing rules', () => {
  it('turns water into an awkward potion with nether wart', () => {
    expect(brewResult(pot(PT.water), I.NETHER_WART)).toEqual(pot(PT.awkward));
  });

  it('brews Freezing from an awkward potion and an ice ball, and extends it with redstone', () => {
    expect(brewResult(pot(PT.awkward), I.ICE_BALL)).toEqual(pot(PT.freezing));
    expect(brewResult(pot(PT.freezing), I.REDSTONE)).toEqual(pot(PT.long_freezing));
    expect(brewResult(pot(PT.freezing), I.GLOWSTONE_DUST)).toBeNull();
    expect(brewResult(pot(PT.water), I.ICE_BALL)).toEqual(pot(PT.mundane));
  });

  it('changes the bottle with gunpowder and dragon breath and keeps the brew', () => {
    expect(brewResult(pot(PT.swiftness), I.GUNPOWDER)).toEqual({ id: I.SPLASH_POTION, pt: PT.swiftness });
    expect(brewResult({ id: I.SPLASH_POTION, pt: PT.freezing }, I.DRAGON_BREATH)).toEqual({ id: I.LINGERING_POTION, pt: PT.freezing });
    expect(brewResult(pot(PT.swiftness), I.DRAGON_BREATH)).toBeNull();
    expect(brewResult({ id: I.LINGERING_POTION, pt: PT.swiftness }, I.GUNPOWDER)).toBeNull();
  });

  it('corrupts potions with a fermented spider eye', () => {
    expect(brewResult(pot(PT.swiftness), I.FERMENTED_SPIDER_EYE)).toEqual(pot(PT.slowness));
    expect(brewResult(pot(PT.long_night_vision), I.FERMENTED_SPIDER_EYE)).toEqual(pot(PT.long_invisibility));
    expect(brewResult(pot(PT.strong_poison), I.FERMENTED_SPIDER_EYE)).toEqual(pot(PT.strong_harming));
    expect(brewResult(pot(PT.water), I.FERMENTED_SPIDER_EYE)).toEqual(pot(PT.weakness));
  });

  it('keeps every brewing ingredient from the textures', () => {
    for (const id of [I.NETHER_WART, I.REDSTONE, I.GLOWSTONE_DUST, I.GUNPOWDER, I.DRAGON_BREATH, I.FERMENTED_SPIDER_EYE, I.GLISTERING_MELON, I.ICE_BALL, I.SUGAR, I.RABBIT_FOOT, I.MAGMA_CREAM, I.GHAST_TEAR, I.BLAZE_POWDER, I.SPIDER_EYE, I.GOLDEN_CARROT, I.PUFFERFISH, I.PHANTOM_MEMBRANE, I.TURTLE_HELMET, I.BREEZE_ROD, NB.COBWEB, B.SLIME_BLOCK, B.STONE]) expect(isBrewIngredient(id), getItem(id)?.key).toBe(true);
    expect(isBrewIngredient(I.APPLE)).toBe(false);
  });

  it('scales durations for lingering clouds and tipped arrows like Java', () => {
    expect(potionEffects(PT.freezing)).toEqual([['freezing', 900, 0]]);
    expect(potionEffects(PT.freezing, LINGER_SCALE)[0][1]).toBe(225);
    expect(potionEffects(PT.freezing, ARROW_SCALE)[0][1]).toBe(112);
    expect(potionEffects(PT.long_freezing, ARROW_SCALE)[0][1]).toBe(225);
    expect(potionEffects(PT.strong_turtle_master)).toEqual([['slowness', 400, 5], ['resistance', 400, 3]]);
    expect(BREW_TIME).toBe(400);
    expect(FUEL_PER_POWDER).toBe(20);
  });

  it('colours potions from their effects', () => {
    expect(potionColor(PT.water)).toBe(0x385dc6);
    expect(potionColor(PT.awkward)).toBe(0x385dc6);
    expect(potionColor(PT.swiftness)).toBe(0x33ebff);
    const tm = potionColor(PT.turtle_master), r = (0x8bafe0 >> 16) * 4 + (0x9146f0 >> 16) * 3;
    expect(tm >> 16).toBe(Math.round(r / 7));
  });

  it('names potions like Java', () => {
    expect(potionName(I.POTION, PT.water)).toBe('Water Bottle');
    expect(potionName(I.POTION, PT.awkward)).toBe('Awkward Potion');
    expect(potionName(I.SPLASH_POTION, PT.freezing)).toBe('Splash Potion of Freezing');
    expect(potionName(I.LINGERING_POTION, PT.thick)).toBe('Thick Lingering Potion');
    expect(potionName(I.TIPPED_ARROW, PT.water)).toBe('Arrow of Splashing');
    expect(potionName(I.TIPPED_ARROW, PT.long_freezing)).toBe('Arrow of Freezing');
    expect(potionName(I.POTION, PT.turtle_master)).toBe('Potion of the Turtle Master');
    expect(fxName('jump_boost')).toBe('Jump Boost');
  });

  it('keeps potion ids stable', () => {
    expect(PT.water).toBe(0);
    expect(PT.freezing).toBe(45);
    expect(POTIONS.length).toBe(47);
    for (const it of [I.POTION, I.SPLASH_POTION, I.LINGERING_POTION]) expect(getItem(it)?.maxStack).toBe(1);
    expect(getItem(I.TIPPED_ARROW)?.maxStack).toBe(64);
  });
});

describe('potion effects', () => {
  it('gives levelled buffs and keeps the stronger one', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.sim.giveFx(p, 'speed', 1800, 1);
    w.sim.giveFx(p, 'speed', 3600, 0);
    expect(p.speedLv).toBe(2);
    expect(p.speedT).toBe(1800);
    w.sim.giveFx(p, 'slowness', 400, 3);
    expect(p.slowLv).toBe(4);
  });

  it('stops fire damage with Fire Resistance', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.sim.giveFx(p, 'fire_resistance', 600);
    w.sim.damage(p, 4, 'lava', 0, 0, false);
    expect(p.health).toBe(20);
    w.sim.damage(p, 4, 'fall', 0, 0, false);
    expect(p.health).toBe(16);
  });

  it('keeps your air with Water Breathing', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    for (let y = GROUND + 1; y < GROUND + 4; y++) w.set(0, y, 0, B.WATER);
    w.sim.giveFx(p, 'water_breathing', 600);
    w.ticks(100, () => { w.sim.move(p, 0.5, GROUND + 1, 0.5, 0, 0, 16 | 32); });
    expect(p.air).toBe(300);
  });

  it('hides you from mobs with Invisibility unless they are close', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const z = w.mob('hollowed', 8.5, 0.5);
    w.sim.giveFx(p, 'invisibility', 600);
    expect((w.priv.nearestPlayer as (e: Entity, r: number, s: boolean) => unknown).call(w.sim, z, 16, true)).toBeNull();
    z.x = 1.2;
    expect((w.priv.nearestPlayer as (e: Entity, r: number, s: boolean) => unknown).call(w.sim, z, 16, true)).toBe(p);
  });

  it('washes away potion effects and freezing with milk', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.sim.giveFx(p, 'night_vision', 600); w.sim.giveFx(p, 'freezing', 600);
    (w.priv.drinkMilk as (p: Pl) => void).call(w.sim, p);
    expect(p.fx).toBeUndefined();
    expect(p.frostT ?? 0).toBe(0);
  });

  it('freezes for three seconds from a Frostbite hit and leather stops it', () => {
    expect(FROST_HIT_TICKS).toBe(60);
    const w = world(), p = w.add('a', 0.5, 0.5);
    p.inv.armor[3] = { id: 333, count: 1 };
    w.sim.giveFx(p, 'freezing', 900);
    expect(p.frostT ?? 0).toBe(0);
  });

  it('heals the undead with Harming and never kills with poison', () => {
    const w = world();
    const z = w.mob('hollowed', 4.5, 0.5); z.health = 10;
    w.sim.giveMobFx(z, 'instant_damage', 1, 0);
    expect(z.health).toBe(14);
    w.add('a', 20.5, 0.5, 'creative');
    const pig = w.mob('mudsnout', 6.5, 0.5); pig.health = 3;
    w.sim.giveMobFx(pig, 'poison', 400, 1);
    w.ticks(300);
    expect(pig.health).toBe(1);
    expect(w.sim.entities.has(pig.id)).toBe(true);
  });

  it('hurts blazes five times as hard with Freezing', () => {
    const w = world();
    w.add('a', 20.5, 0.5, 'creative');
    const b = w.mob('flarewisp', 4.5, 0.5, GROUND + 3), c = w.mob('mudsnout', -4.5, 0.5);
    b.age = 200; c.age = 200; b.health = c.health = 10; b.maxHealth = c.maxHealth = 10;
    w.sim.giveMobFx(b, 'freezing', 41); w.sim.giveMobFx(c, 'freezing', 41);
    w.ticks(2);
    expect(10 - b.health).toBeCloseTo((10 - c.health) * 5, 5);
  });

  it('spawns slimes with Oozing and cobwebs with Weaving when something dies', () => {
    const w = world();
    const before = w.of('bogslime').length;
    w.sim.deathFx(0.5, GROUND + 1, 0.5, ['oozing', 'weaving']);
    expect(w.of('bogslime').length - before).toBe(2);
    let webs = 0;
    for (let x = -1; x <= 1; x++) for (let y = GROUND + 1; y <= GROUND + 2; y++) for (let z = -1; z <= 1; z++) if (w.get(x, y, z) === NB.COBWEB) webs++;
    expect(webs).toBeGreaterThanOrEqual(2);
  });
});

describe('brewing stands and bottles', () => {
  const stand = (w: ReturnType<typeof world>) => {
    w.set(2, GROUND + 1, 0, B.BREWING_STAND);
    const be = w.sim.ensureBlockEntity(2, GROUND + 1, 0) as { type: string; items: ({ id: number; count: number; pt?: number } | null)[]; fuel: number; brew: number };
    return be;
  };
  const touch = (w: ReturnType<typeof world>) => (w.priv.containerTouched as (x: number, y: number, z: number) => void).call(w.sim, 2, GROUND + 1, 0);

  it('brews three bottles in twenty seconds with one blaze powder charge', () => {
    const w = world(); w.add('a', 0.5, 0.5);
    const be = stand(w);
    expect(be.type).toBe('brew');
    be.items[0] = { id: I.POTION, count: 1 }; be.items[1] = { id: I.POTION, count: 1 }; be.items[2] = { id: I.POTION, count: 1 };
    be.items[3] = { id: I.NETHER_WART, count: 2 }; be.items[4] = { id: I.BLAZE_POWDER, count: 1 };
    touch(w);
    w.ticks(BREW_TIME);
    expect(be.items[0]?.pt ?? 0).toBe(PT.water);
    w.ticks(2);
    for (let i = 0; i < 3; i++) expect(be.items[i]).toEqual({ id: I.POTION, count: 1, pt: PT.awkward });
    expect(be.items[3]?.count).toBe(1);
    expect(be.items[4]).toBeNull();
    expect(be.fuel).toBe(FUEL_PER_POWDER - 1);
    expect((w.get(2, GROUND + 1, 0) >>> 8) & 7).toBe(7);
  });

  it('waits when nothing in it can change', () => {
    const w = world(); w.add('a', 0.5, 0.5);
    const be = stand(w);
    be.items[0] = { id: I.POTION, count: 1, pt: PT.freezing }; be.items[3] = { id: I.GLOWSTONE_DUST, count: 1 }; be.items[4] = { id: I.BLAZE_POWDER, count: 1 };
    touch(w);
    w.ticks(500);
    expect(be.items[0]?.pt).toBe(PT.freezing);
    expect(be.items[3]?.count).toBe(1);
  });

  it('takes ingredients from a hopper above and gives potions to a hopper below', () => {
    const w = world(); w.add('a', 0.5, 0.5);
    const be = stand(w);
    be.items[0] = { id: I.POTION, count: 1, pt: PT.awkward };
    expect(w.sim.insertOne(2, GROUND + 1, 0, { id: I.ICE_BALL, count: 1 }, 2)).toBe(true);
    expect(be.items[3]?.id).toBe(I.ICE_BALL);
    expect(w.sim.insertOne(2, GROUND + 1, 0, { id: I.APPLE, count: 1 }, 2)).toBe(false);
    expect(w.sim.insertOne(2, GROUND + 1, 0, { id: I.BLAZE_POWDER, count: 1 }, 1)).toBe(true);
    expect(be.items[4]?.id).toBe(I.BLAZE_POWDER);
    expect(w.sim.insertOne(2, GROUND + 1, 0, { id: I.POTION, count: 1 }, 1)).toBe(true);
    expect(be.items[1]?.id).toBe(I.POTION);
  });

  it('fills glass bottles from water and cauldrons and empties them back', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.set(1, GROUND, 0, B.WATER);
    p.inv.slots[0] = { id: I.GLASS_BOTTLE, count: 2 }; p.inv.selected = 0;
    expect(w.sim.use(p, 1, GROUND, 0, 0, 1, 0)).toBe(true);
    expect(p.inv.slots.some((s) => s?.id === I.POTION && !s.pt)).toBe(true);
    w.set(0, GROUND, 2, makeCauldron(3));
    expect(w.sim.use(p, 0, GROUND, 2, 0, 1, 0)).toBe(true);
    expect((w.get(0, GROUND, 2) >>> 8) & 3).toBe(2);
    p.inv.slots[0] = { id: I.POTION, count: 1 };
    expect(w.sim.use(p, 0, GROUND, 2, 0, 1, 0)).toBe(true);
    expect((w.get(0, GROUND, 2) >>> 8) & 3).toBe(3);
    expect(p.inv.slots[0]?.id).toBe(I.GLASS_BOTTLE);
  });

  it('crafts eight tipped arrows that keep the lingering potion', () => {
    const inv = emptyInv(); inv.craftSize = 3;
    for (let i = 0; i < 9; i++) inv.craft[i] = i === 4 ? { id: I.LINGERING_POTION, count: 1, pt: PT.freezing } : { id: I.ARROW, count: 1 };
    const r = craftResult(inv);
    expect(r?.stack).toEqual({ id: I.TIPPED_ARROW, count: 8, pt: PT.freezing });
  });

  it('crafts a fermented spider eye', () => {
    const inv = emptyInv(); inv.craftSize = 2;
    inv.craft[0] = { id: I.SPIDER_EYE, count: 1 }; inv.craft[1] = { id: B.BROWN_MUSHROOM, count: 1 }; inv.craft[2] = { id: I.SUGAR, count: 1 };
    expect(craftResult(inv)?.stack.id).toBe(I.FERMENTED_SPIDER_EYE);
  });

  it('never merges different potions or tipped arrows', () => {
    expect(sameKind({ id: I.TIPPED_ARROW, count: 1, pt: PT.freezing }, { id: I.TIPPED_ARROW, count: 1, pt: PT.swiftness })).toBe(false);
    expect(validStack({ id: I.POTION, count: 1, pt: 999 })).toBe(false);
    expect(validStack({ id: I.APPLE, count: 1, pt: 3 })).toBe(false);
    expect(validStack({ id: I.POTION, count: 1, pt: PT.freezing })).toBe(true);
  });
});

describe('using potions', () => {
  it('drinks a potion for its effect and keeps the bottle', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    p.inv.slots[0] = { id: I.POTION, count: 1, pt: PT.swiftness }; p.inv.selected = 0;
    expect(w.sim.eat(p)).toBe(true);
    expect(p.speedT).toBe(3600);
    expect(p.inv.slots[0]?.id).toBe(I.GLASS_BOTTLE);
  });

  it('splashes nearby players and mobs, weaker further away', () => {
    const w = world(), a = w.add('a', 0.5, 0.5), b = w.add('b', 3.0, 0.5);
    const pig = w.mob('mudsnout', -1.5, 0.5);
    w.sim.splashPotion(0.5, GROUND + 1, 0.5, PT.poison, false, null);
    expect(a.poisonT).toBeGreaterThan(b.poisonT ?? 0);
    expect(b.poisonT ?? 0).toBeGreaterThan(0);
    expect(pig.fx?.poison?.[0]).toBeGreaterThan(0);
  });

  it('puts out fire with a splash water bottle', () => {
    const w = world(), a = w.add('a', 0.5, 0.5);
    a.fireT = 100;
    w.sim.splashPotion(0.5, GROUND + 1, 0.5, PT.water, false, null);
    expect(a.fireT).toBe(0);
  });

  it('leaves a lingering cloud that applies a quarter of the effect', () => {
    const w = world(), a = w.add('a', 0.5, 0.5);
    w.sim.splashPotion(0.5, GROUND + 1, 0.5, PT.freezing, true, null);
    expect(a.frostT ?? 0).toBe(0);
    w.ticks(12);
    expect(a.frostT ?? 0).toBeGreaterThan(200);
    expect(a.frostT ?? 0).toBeLessThanOrEqual(225);
  });

  it('shoots tipped arrows that freeze what they hit', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    p.inv.slots[0] = { id: I.BOW, count: 1 }; p.inv.selected = 0;
    p.inv.slots[5] = { id: I.TIPPED_ARROW, count: 3, pt: PT.freezing };
    const pig = w.mob('mudsnout', 0.5, -6.5);
    expect(w.sim.shootBow(p, 1, 0, -0.14)).toBe(true);
    expect(p.inv.slots[5]?.count).toBe(2);
    const arrow = [...w.sim.entities.values()].find((e) => e.kind === 'arrow');
    expect(arrow?.pot).toBe(PT.freezing);
    w.ticks(20);
    expect(pig.fx?.freezing?.[0] ?? 0).toBeGreaterThan(0);
  });

  it('gives back the same tipped arrow when picked up', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    p.inv.slots[0] = { id: I.BOW, count: 1 }; p.inv.selected = 0;
    p.inv.slots[5] = { id: I.TIPPED_ARROW, count: 1, pt: PT.long_freezing };
    expect(w.sim.shootBow(p, 0.3, 0, -1.4)).toBe(true);
    expect(p.inv.slots[5]).toBeNull();
    w.ticks(40);
    expect(p.inv.slots.find((s) => s?.id === I.TIPPED_ARROW)).toEqual({ id: I.TIPPED_ARROW, count: 1, pt: PT.long_freezing });
  });
});

describe('v83 release', () => {
  it('bumps the version and protocol', async () => {
    const c = await import('../src/core/constants');
    expect(c.GAME_VERSION.localeCompare('0.83.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(c.PROTOCOL_VERSION).toBeGreaterThanOrEqual(69);
  });
});

describe('dispensers', () => {
  it('throw splash potions and fire tipped arrows', () => {
    const w = world(); w.add('a', 10.5, 10.5);
    w.set(0, GROUND + 1, 0, B.DISPENSER);
    const be = w.sim.ensureBlockEntity(0, GROUND + 1, 0)!;
    be.items[0] = { id: I.SPLASH_POTION, count: 1, pt: PT.freezing };
    (w.priv.dispense as (x: number, y: number, z: number, v: number, d: number) => void).call(w.sim, 0, GROUND + 1, 0, w.get(0, GROUND + 1, 0), 1);
    const pot = [...w.sim.entities.values()].find((e) => e.type === 'potion');
    expect(pot?.pot).toBe(PT.freezing);
    be.items[0] = { id: I.TIPPED_ARROW, count: 1, pt: PT.poison };
    (w.priv.dispense as (x: number, y: number, z: number, v: number, d: number) => void).call(w.sim, 0, GROUND + 1, 0, w.get(0, GROUND + 1, 0), 1);
    expect([...w.sim.entities.values()].find((e) => e.type === 'arrow')?.pot).toBe(PT.poison);
  });
});
