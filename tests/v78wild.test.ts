import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 60000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, wildBits, MF, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, WILD_TYPES, WILD_FLYERS, EQUINE, PASTURE_TYPES, MobType } from '../src/core/sim/mobs';
import {
  pickWildMob, pandaVariant, pandaGenes, pandaLook, pandaChild, PANDA_GENES, FOX_COATS, foxCoat, PARROT_COATS, LLAMA_COATS, LLAMA_TRADER,
  GOAT_SCREAMER, GOAT_LEFT, GOAT_RIGHT, GOAT_HORNS, goatHorn, WB_BABY, WB_TAME, WB_A, WB_B, WB_HELD_SHIFT, WB_VARIANT, scaffoldReach, SCAFFOLD_REACH,
  wildTexture, wanderOffers, HONEY_MAX,
} from '../src/core/sim/wild';
import { B, WB, BLOCKS, blockId, blockMeta, makeBlock } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, WILD_LEVEL, TIDE_LEVEL } from '../src/core/worldgen/genLevel';
import { cageChunk } from '../src/core/worldgen/wild';
import { bid } from '../src/core/blocks';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

export function wild(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(78, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: () => true,
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 78, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0;
  sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  { const watch = newPlayer('watch', 'watch', 'creative', { x: 0.5, y: GROUND + 1, z: 30.5 }); sim.addPlayer(watch); watch.x = 0.5; watch.y = GROUND + 1; watch.z = 30.5; watch.flags = MF.FLY; }
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival'): P => { const p = newPlayer(id, id, mode, { x, y: GROUND + 1, z }); sim.addPlayer(p); p.x = x; p.y = GROUND + 1; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t);
  const fx = (kind: string) => events.filter((e) => e.e === 'particles' && e.k === kind);
  const sounds = (s: string) => events.filter((e) => e.e === 'sound' && e.s === s);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const count = (p: P, id: number) => p.inv.slots.reduce((n, s) => n + (s && s.id === id ? s.count : 0), 0);
  return { sim, add, hold, ticks, mob, items, of, fx, sounds, run, count, events, get: store.getBlock, set: store.setBlock };
}

describe('v78 Wildwood roster', () => {
  it('adds twelve creatures with unique codes and Minecraft display names', () => {
    const roster = [...WILD_TYPES, 'spitwool', 'dunestrider'] as MobType[];
    expect(roster.length).toBe(12);
    expect(roster.map((t) => MOBS[t].name).sort()).toEqual(['Allay', 'Armadillo', 'Bee', 'Camel', 'Fox', 'Goat', 'Llama', 'Panda', 'Parrot', 'Polar Bear', 'Sniffer', 'Wandering Trader']);
    const codes = Object.values(MOBS).map((d) => d.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const t of roster) { expect(MOB_BY_CODE[MOBS[t].code].type).toBe(t); expect(MOBS[t].code).toBeGreaterThanOrEqual(62); }
    expect([...WILD_FLYERS].sort()).toEqual(['chimewisp', 'hivewing', 'mimicwing']);
    expect(EQUINE.has('spitwool') && EQUINE.has('dunestrider') && PASTURE_TYPES.has('spitwool') && PASTURE_TYPES.has('dunestrider')).toBe(true);
  });

  it('keeps summoning operator-only and knows the Minecraft names', () => {
    const w = wild();
    const p = w.add('ann', 0.5, 0.5);
    w.run(p, '/summon fox');
    expect(w.of('rustbrush').length).toBe(0);
    p.op = true;
    const names = ['fox', 'bee', 'panda', 'parrot', 'goat', 'polar_bear', 'llama', 'trader_llama', 'wandering_trader', 'armadillo', 'camel', 'sniffer', 'allay'];
    for (const n of names) w.run(p, '/summon ' + n);
    for (const t of WILD_TYPES) expect(w.of(t).length, t).toBe(1);
    expect(w.of('spitwool').length).toBe(2);
    expect(w.of('spitwool').filter((e) => ((e.variant ?? 0) & LLAMA_TRADER) !== 0).length).toBe(1);
    expect(w.of('dunestrider').length).toBe(1);
  });

  it('chooses who lives where from the biome', () => {
    const seen = (b: string) => { const s = new Set<string>(); for (let i = 0; i < 500; i++) { const r = pickWildMob(b, i / 500); if (r) { s.add(r.type); expect(r.max).toBeGreaterThanOrEqual(r.min); } } return [...s].sort(); };
    expect(seen('taiga')).toEqual(['rustbrush']);
    expect(seen('snowy_tundra')).toEqual(['frostmaw', 'rustbrush']);
    expect(seen('jungle')).toEqual(['inkbear', 'mimicwing']);
    expect(seen('tower_karst')).toEqual(['inkbear', 'mimicwing']);
    expect(seen('snowy_mountains')).toEqual(['cragleaper']);
    expect(seen('savanna')).toEqual(['shellroller', 'spitwool']);
    expect(seen('badlands')).toEqual(['shellroller']);
    expect(seen('desert')).toEqual(['dunestrider']);
    expect(seen('mountains')).toEqual(['cragleaper', 'spitwool']);
    expect(seen('plains')).toEqual([]);
    expect(seen('ocean')).toEqual([]);
  });
});

describe('v78 Wildwood rules', () => {
  it('packs looks into the mob extra field below 2^23 so the client can shift it', () => {
    const w = wild();
    const f = w.mob('rustbrush', 2.5, 2.5);
    f.variant = 1; f.baby = 100; f.trusted = ['ann']; f.sleeping = true; f.held = { id: I.SWEET_BERRIES, count: 1 };
    const bits = wildBits(f);
    expect(bits & WB_VARIANT).toBe(1);
    expect(bits & WB_BABY).toBeTruthy();
    expect(bits & WB_TAME).toBeTruthy();
    expect(bits & WB_A).toBeTruthy();
    expect(bits >> WB_HELD_SHIFT).toBe(I.SWEET_BERRIES);
    expect(bits).toBeLessThan(1 << 23);
    expect(entExtra(f) >> 8).toBe(bits);
    expect(entExtra(f) & 255).toBe(Math.ceil(f.health));
  });

  it('gives foxes a snowy coat in snowy places', () => {
    expect(FOX_COATS).toEqual(['red', 'snow']);
    expect(foxCoat('snowy_tundra')).toBe(1);
    expect(foxCoat('taiga')).toBe(0);
  });

  it('works out panda genes the Minecraft way', () => {
    expect(PANDA_GENES).toEqual(['normal', 'lazy', 'worried', 'playful', 'aggressive', 'weak', 'brown']);
    const v = pandaVariant(5, 0);
    expect(pandaGenes(v)).toEqual([5, 0]);
    expect(pandaLook(v)).toBe(0);
    expect(pandaLook(pandaVariant(5, 5))).toBe(5);
    expect(pandaLook(pandaVariant(6, 6))).toBe(6);
    expect(pandaLook(pandaVariant(6, 1))).toBe(0);
    expect(pandaLook(pandaVariant(1, 6))).toBe(1);
    let r = 0;
    const kid = pandaChild(pandaVariant(6, 6), pandaVariant(6, 6), () => (r = (r + 0.37) % 1));
    expect(pandaGenes(kid).every((g) => g === 6 || g >= 0)).toBe(true);
    expect(pandaVariant(6, 6)).toBeLessThanOrEqual(WB_VARIANT);
  });

  it('names five parrot coats, four llama coats and the goat horn songs', () => {
    expect(PARROT_COATS).toEqual(['red_blue', 'blue', 'green', 'yellow_blue', 'grey']);
    expect(LLAMA_COATS).toEqual(['creamy', 'white', 'brown', 'gray']);
    expect(GOAT_HORNS).toEqual(['ponder', 'sing', 'seek', 'feel', 'admire', 'call', 'yearn', 'dream']);
    for (let i = 0; i < 40; i++) {
      expect(goatHorn(false, i / 40)).toBeLessThan(4);
      expect(goatHorn(true, i / 40)).toBeGreaterThanOrEqual(4);
    }
    expect(GOAT_SCREAMER | GOAT_LEFT | GOAT_RIGHT).toBe(7);
  });

  it('measures how far scaffolding hangs from its support', () => {
    expect(SCAFFOLD_REACH).toBe(7);
    const at = new Map<string, boolean>([['0,0', true], ['1,0', false], ['2,0', false]]);
    const solidBelow = (x: number, z: number) => at.get(`${x},${z}`) === true;
    const isScaf = (x: number, z: number) => at.has(`${x},${z}`);
    expect(scaffoldReach(2, 0, solidBelow, isScaf)).toBe(2);
    expect(scaffoldReach(0, 0, solidBelow, isScaf)).toBe(0);
    expect(scaffoldReach(9, 0, solidBelow, isScaf)).toBe(SCAFFOLD_REACH);
  });

  it('picks pack textures for the right look', () => {
    expect(wildTexture('rustbrush', 1 | WB_A)).toBe('fox_snow_sleep');
    expect(wildTexture('rustbrush', 0)).toBe('fox');
    expect(wildTexture('hivewing', WB_A | WB_B)).toBe('bee_angry_nectar');
    expect(wildTexture('inkbear', pandaVariant(4, 1))).toBe('panda_aggressive');
    expect(wildTexture('inkbear', pandaVariant(0, 1))).toBe('panda');
    expect(wildTexture('mimicwing', 3)).toBe('parrot_yellow_blue');
    expect(wildTexture('frostmaw', 0)).toBe('polarbear');
    expect(wildTexture('chimewisp', 0)).toBe('allay');
  });

  it('gives the wandering trader a stock of real items for emeralds', () => {
    const offers = wanderOffers(12345);
    expect(offers.length).toBeGreaterThanOrEqual(6);
    for (const o of offers) {
      for (const c of o.cost) expect(getItem(c.id), String(c.id)).toBeTruthy();
      expect(getItem(o.give.id), String(o.give.id)).toBeTruthy();
      expect(o.cost.some((c) => c.id === I.EMERALD) || o.give.id === I.EMERALD).toBe(true);
    }
    expect(wanderOffers(12345)).toEqual(offers);
    expect(HONEY_MAX).toBe(5);
  });
});

describe('v78 Wildwood blocks and items', () => {
  it('registers the new blocks and items with their Minecraft names', () => {
    const blocks: [number, string][] = [
      [WB.BEE_NEST, 'Bee Nest'], [WB.BEEHIVE, 'Beehive'], [WB.HONEYCOMB_BLOCK, 'Honeycomb Block'], [WB.BAMBOO, 'Bamboo'], [WB.BAMBOO_SHOOT, 'Bamboo Shoot'],
      [WB.BAMBOO_BLOCK, 'Block of Bamboo'], [WB.STRIPPED_BAMBOO_BLOCK, 'Block of Stripped Bamboo'], [WB.BAMBOO_PLANKS, 'Bamboo Planks'], [WB.BAMBOO_MOSAIC, 'Bamboo Mosaic'],
      [WB.BAMBOO_FENCE, 'Bamboo Fence'], [WB.BAMBOO_FENCE_GATE, 'Bamboo Fence Gate'], [WB.SCAFFOLDING, 'Scaffolding'], [WB.POWDER_SNOW, 'Powder Snow'],
      [WB.TORCHFLOWER, 'Torchflower'], [WB.TORCHFLOWER_CROP, 'Torchflower Crop'], [WB.PITCHER_CROP, 'Pitcher Crop'], [WB.PITCHER_PLANT, 'Pitcher Plant'], [WB.SNIFFER_EGG, 'Sniffer Egg'],
    ];
    for (const [id, name] of blocks) expect(BLOCKS[id]?.name, String(id)).toBe(name);
    const items: [number, string][] = [
      [I.HONEY_BOTTLE, 'Honey Bottle'], [I.HONEYCOMB, 'Honeycomb'], [I.GOAT_HORN, 'Goat Horn'], [I.WOLF_ARMOR, 'Wolf Armor'], [I.ARMADILLO_SCUTE, 'Armadillo Scute'],
      [I.TORCHFLOWER_SEEDS, 'Torchflower Seeds'], [I.PITCHER_POD, 'Pitcher Pod'], [I.POWDER_SNOW_BUCKET, 'Powder Snow Bucket'],
    ];
    for (const [id, name] of items) { expect(getItem(id)?.name, String(id)).toBe(name); expect(BLOCKS[id], String(id)).toBeUndefined(); }
    expect(blockId(makeBlock(WB.SCAFFOLDING, 7))).toBe(WB.SCAFFOLDING);
    expect(blockMeta(makeBlock(WB.BEE_NEST, 5 << 2 | 3))).toBe(23);
  });
});

const day = (w: ReturnType<typeof wild>) => { w.sim.time = 6000; };
const night = (w: ReturnType<typeof wild>) => { w.sim.time = 18000; };

describe('v78 bees and hives', () => {
  const nest = (w: ReturnType<typeof wild>, x = 4, y = GROUND + 4, z = 0) => { w.set(x, y, z, makeBlock(WB.BEE_NEST, 1)); return [x, y, z] as [number, number, number]; };

  it('flies home with pollen, waits inside and adds honey, then comes back out', () => {
    const w = wild(); day(w);
    const h = nest(w);
    const b = w.mob('hivewing', 6.5, 0.5, GROUND + 4);
    b.hive = h; b.pollen = 2000;
    w.ticks(200);
    expect(w.of('hivewing').length).toBe(0);
    const be = w.sim.blockEntities.get(`${h[0]},${h[1]},${h[2]}`) as { bees: unknown[] };
    expect(be.bees.length).toBe(1);
    w.ticks(2500);
    expect(w.of('hivewing').length).toBe(1);
    expect((blockMeta(w.get(...h)) >> 2) & 7).toBe(1);
  });

  it('carries pollen from a flower and helps crops grow on the way home', () => {
    const w = wild(); day(w);
    w.set(2, GROUND + 1, 0, B.POPPY);
    const b = w.mob('hivewing', 2.5, 0.5, GROUND + 1.6);
    b.flower = [2, GROUND + 1, 0];
    w.ticks(400);
    expect((b.pollen ?? 0) > 0 || w.fx('pollen').length > 0).toBe(true);
    w.set(0, GROUND, 0, B.FARMLAND); w.set(0, GROUND + 1, 0, makeBlock(B.WHEAT, 0));
    const c = w.mob('hivewing', 0.5, 0.5, GROUND + 2.5);
    c.pollen = 2000;
    (w.sim as unknown as { pollinate(e: Entity): void }).pollinate(c);
    expect(blockMeta(w.get(0, GROUND + 1, 0)) & 7).toBe(1);
  });

  it('gives honeycomb to shears and honey to a bottle, and the bees turn on you unless a campfire smokes the hive', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 4.5, 2.5);
    const [x, y, z] = nest(w, 4, GROUND + 2, 0);
    const b = w.mob('hivewing', 8.5, 4.5, GROUND + 3); b.hive = [x, y, z];
    w.set(x, y, z, makeBlock(WB.BEE_NEST_FULL, 1 | (5 << 2)));
    w.hold(p, I.SHEARS);
    expect(w.sim.use(p, x, y, z, 0, 0, 1)).toBe(true);
    expect(w.items(I.HONEYCOMB)).toBe(3);
    expect(blockId(w.get(x, y, z))).toBe(WB.BEE_NEST);
    expect(b.target).toBe('ann');
    expect((b.angerT ?? 0) > 0).toBe(true);
    const w2 = wild(); day(w2);
    const q = w2.add('bob', 4.5, 2.5);
    const n2 = nest(w2, 4, GROUND + 3, 0);
    w2.set(4, GROUND + 1, 0, makeBlock(1062, 4));
    w2.set(n2[0], n2[1], n2[2], makeBlock(WB.BEE_NEST_FULL, 1 | (5 << 2)));
    const b2 = w2.mob('hivewing', 8.5, 4.5, GROUND + 3); b2.hive = n2;
    w2.hold(q, I.GLASS_BOTTLE);
    expect(w2.sim.use(q, n2[0], n2[1], n2[2], 0, 0, 1)).toBe(true);
    expect(w2.count(q, I.HONEY_BOTTLE)).toBe(1);
    expect(b2.target ?? null).toBe(null);
  });

  it('stings, poisons and dies a while later', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 0.5);
    const b = w.mob('hivewing', 1.5, 0.5, GROUND + 2);
    b.angerT = 400; b.target = 'ann';
    const hp = p.health;
    w.ticks(100);
    expect(p.health).toBeLessThan(hp);
    expect((p.poisonT ?? 0) > 0).toBe(true);
    expect(b.stung).toBeTruthy();
    w.ticks(1300);
    expect(w.of('hivewing').length).toBe(0);
  });

  it('keeps its bees inside a nest broken with Silk Touch, and sends them out angry otherwise', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 4.5, 2.5);
    const [x, y, z] = nest(w, 4, GROUND + 2, 0);
    const be = (w.sim as unknown as { hiveAt(x: number, y: number, z: number): { bees: { at: number }[] } }).hiveAt(x, y, z);
    be.bees.push({ at: w.sim.tickCount }, { at: w.sim.tickCount });
    p.inv.slots[p.inv.selected] = { id: toolIdOf('axe'), count: 1, en: { silk_touch: 1 } };
    w.sim.breakBlock(x, y, z, p);
    expect(w.of('hivewing').length).toBe(0);
    const drop = [...w.sim.entities.values()].find((e) => e.kind === 'item' && e.item?.id === WB.BEE_NEST);
    expect(drop?.item?.tv && drop.item.tv & 15).toBe(2);
    const w2 = wild(); day(w2);
    const q = w2.add('bob', 4.5, 2.5);
    const n2 = nest(w2, 4, GROUND + 2, 0);
    (w2.sim as unknown as { hiveAt(x: number, y: number, z: number): { bees: { at: number }[] } }).hiveAt(...n2).bees.push({ at: w2.sim.tickCount });
    w2.sim.breakBlock(...n2, q);
    expect(w2.of('hivewing').length).toBe(1);
    expect(w2.of('hivewing')[0].target).toBe('bob');
    expect(w2.items(WB.BEE_NEST)).toBe(0);
  });
});

function toolIdOf(kind: 'axe' | 'pickaxe'): number { return kind === 'axe' ? 315 : 311; }

describe('v78 woodland creatures', () => {
  it('foxes sleep by day, wake when you walk up, and drop what they carry when hurt', () => {
    const w = wild(); day(w);
    const f = w.mob('rustbrush', 0.5, 0.5);
    for (let i = 0; i < 40 && !f.sleeping; i++) w.ticks(40);
    expect(f.sleeping).toBe(true);
    expect(wildBits(f) & WB_A).toBeTruthy();
    const p = w.add('ann', 2.5, 0.5);
    w.ticks(2);
    expect(f.sleeping).toBe(false);
    f.held = { id: I.SWEET_BERRIES, count: 1 };
    w.sim.hurtMob(f, 1, 'ann', 1, 0);
    expect(f.held).toBeUndefined();
    expect(w.items(I.SWEET_BERRIES)).toBe(1);
    void p;
  });

  it('foxes pick up items from the ground', () => {
    const w = wild(); night(w);
    const f = w.mob('rustbrush', 0.5, 0.5);
    w.sim.spawnItem(0.5, GROUND + 1, 0.5, { id: I.FEATHER, count: 3 }, 0, 0, 0, 0);
    w.ticks(30);
    expect(f.held?.id).toBe(I.FEATHER);
    expect(entExtra(f) >> 8 >> WB_HELD_SHIFT).toBe(I.FEATHER);
  });

  it('a kit bred from foxes you fed trusts you', () => {
    const w = wild(); night(w);
    const p = w.add('ann', 0.5, 4.5);
    p.flags = MF.CROUCH;
    const a = w.mob('rustbrush', 0.5, 0.5), b = w.mob('rustbrush', 1.5, 0.5);
    for (const f of [a, b]) { w.hold(p, I.SWEET_BERRIES, 1); f.health = f.maxHealth; expect(w.sim.useEntity(p, f.id)).toBe(true); }
    w.ticks(200);
    const kit = w.of('rustbrush').find((e) => e.baby);
    expect(kit).toBeTruthy();
    expect(kit!.trusted).toContain('ann');
  });

  it('pandas only breed beside bamboo, eat bamboo off the ground and pass on their genes', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 4.5);
    const a = w.mob('inkbear', 0.5, 0.5);
    w.hold(p, WB.BAMBOO, 4);
    w.sim.useEntity(p, a.id);
    expect(a.love ?? 0).toBe(0);
    for (let i = 0; i < 5; i++) w.set(3, GROUND + 1 + i, 3, makeBlock(WB.BAMBOO));
    w.sim.useEntity(p, a.id);
    expect(a.love).toBeGreaterThan(0);
    const c = w.mob('inkbear', 6.5, 6.5);
    w.sim.spawnItem(6.5, GROUND + 1, 6.5, { id: WB.BAMBOO, count: 1 }, 0, 0, 0, 0);
    w.ticks(25);
    expect(c.sit).toBe(true);
    expect(w.items(WB.BAMBOO)).toBe(0);
  });

  it('parrots tame with seeds, sit, perch on your shoulder and are killed by cookies', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 0.5);
    const q = w.mob('mimicwing', 1.5, 0.5, GROUND + 1);
    for (let i = 0; i < 40 && !q.tame; i++) { w.hold(p, I.SEEDS, 1); w.sim.useEntity(p, q.id); }
    expect(q.tame).toBe(true);
    expect(q.owner).toBe('ann');
    w.sim.useEntity(p, q.id);
    expect(q.sit).toBe(false);
    w.ticks(60);
    expect(q.perch).toBe('ann');
    expect(Math.abs(q.y - (p.y + 1.45))).toBeLessThan(0.01);
    p.flags = MF.CROUCH; w.ticks(1); p.flags = 0;
    expect(q.perch).toBeUndefined();
    w.hold(p, I.COOKIE);
    w.sim.useEntity(p, q.id);
    expect(w.of('mimicwing').length).toBe(0);
  });

  it('goats give milk, and a goat ramming stone loses a horn you can pick up', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 6.5, 0.5);
    const g = w.mob('cragleaper', 0.5, 0.5);
    w.hold(p, I.BUCKET);
    expect(w.sim.useEntity(p, g.id)).toBe(true);
    expect(w.count(p, I.MILK_BUCKET)).toBe(1);
    for (let y = GROUND + 1; y <= GROUND + 3; y++) w.set(0, y, -3, B.STONE);
    g.yaw = 0; g.ramT = 30;
    w.ticks(40);
    const horn = [...w.sim.entities.values()].find((e) => e.kind === 'item' && e.item?.id === I.GOAT_HORN);
    expect(horn).toBeTruthy();
    expect((g.variant ?? 0) & (GOAT_LEFT | GOAT_RIGHT)).not.toBe(GOAT_LEFT | GOAT_RIGHT);
    expect(horn!.item!.tv ?? 0).toBeLessThan(8);
  });

  it('polar bears go for players who come near their cub', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 4.5, 0.5);
    const mom = w.mob('frostmaw', 0.5, 0.5);
    const cub = w.mob('frostmaw', 1.5, 1.5); cub.baby = 24000;
    const hp = p.health;
    w.ticks(40);
    expect(mom.target).toBe('ann');
    expect(p.health).toBeLessThan(hp);
  });

  it('armadillos roll up when someone sprints at them, soak up hits and shed scutes', () => {
    const w = wild(); day(w);
    const a = w.mob('shellroller', 0.5, 0.5);
    const p = w.add('ann', 3.5, 0.5);
    p.flags = MF.SPRINT;
    w.ticks(2);
    expect(a.rollT).toBeGreaterThan(0);
    const hp = a.health;
    w.sim.hurtMob(a, 5, 'ann', 1, 0);
    expect(hp - a.health).toBe(2);
    a.scuteT = 1;
    w.ticks(2);
    expect(w.items(I.ARMADILLO_SCUTE)).toBe(1);
  });

  it('sniffers dig up ancient seeds and lay eggs that hatch', () => {
    const w = wild(); day(w);
    const s = w.mob('mossnout', 0.5, 0.5);
    s.sniffT = 0;
    w.ticks(1200);
    expect(w.items(I.TORCHFLOWER_SEEDS) + w.items(I.PITCHER_POD)).toBeGreaterThanOrEqual(1);
    const p = w.add('ann', 3.5, 3.5);
    const t = w.mob('mossnout', 4.5, 0.5);
    s.x = 2.5; s.z = 0.5; s.y = GROUND + 1; s.sniffT = 5000; t.sniffT = 5000;
    for (const e of [s, t]) { e.health = e.maxHealth; w.hold(p, I.TORCHFLOWER_SEEDS, 1); expect(w.sim.useEntity(p, e.id)).toBe(true); }
    w.ticks(300);
    let egg: [number, number, number] | null = null;
    for (let x = -24; x <= 24 && !egg; x++) for (let z = -24; z <= 24 && !egg; z++) for (let y = GROUND; y <= GROUND + 2; y++) if (blockId(w.get(x, y, z)) === WB.SNIFFER_EGG) egg = [x, y, z];
    expect(egg).toBeTruthy();
    const priv = w.sim as unknown as { tickSnifferEgg(x: number, y: number, z: number, v: number): void };
    for (let i = 0; i < 200 && blockId(w.get(...egg!)) === WB.SNIFFER_EGG; i++) priv.tickSnifferEgg(...egg!, w.get(...egg!));
    expect(w.of('mossnout').some((e) => e.baby)).toBe(true);
  });

  it('allays gather the item you hand them and bring it back, or to a note block they heard', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 0.5);
    const a = w.mob('chimewisp', 1.5, 0.5, GROUND + 2);
    w.hold(p, I.FEATHER, 1);
    expect(w.sim.useEntity(p, a.id)).toBe(true);
    expect(a.likes).toBe(I.FEATHER);
    w.sim.spawnItem(10.5, GROUND + 1, 0.5, { id: I.FEATHER, count: 5 }, 0, 0, 0, 0);
    w.sim.spawnItem(10.5, GROUND + 1, 3.5, { id: I.STRING, count: 2 }, 0, 0, 0, 0);
    w.ticks(400);
    const near = [...w.sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === I.FEATHER && Math.hypot(e.x - p.x, e.z - p.z) < 4).reduce((n, e) => n + e.item!.count, 0);
    expect(near + w.count(p, I.FEATHER)).toBe(5);
    expect(w.items(I.STRING)).toBe(2);
    w.sim.allayHear(-6, GROUND + 1, 0);
    expect(a.noteT).toBeGreaterThan(0);
  });
});

describe('v78 ridden and tame animals', () => {
  it('a camel carries two, and a saddled camel dashes when you jump', () => {
    const w = wild(); day(w);
    const a = w.add('ann', 0.5, 2.5), b = w.add('bob', 0.5, 3.5);
    const c = w.mob('dunestrider', 0.5, 0.5);
    expect(c.tame).toBe(true);
    w.hold(a, I.SADDLE);
    w.sim.useEntity(a, c.id);
    expect(c.saddled).toBe(true);
    expect(w.sim.useEntity(a, c.id)).toBe(true);
    expect(w.sim.useEntity(b, c.id)).toBe(true);
    expect(c.rider).toBe('ann'); expect(c.rider2).toBe('bob');
    a.yaw = 0; a.flags = MF.JUMP;
    w.ticks(2);
    expect(Math.hypot(c.vx, c.vz)).toBeGreaterThan(8);
    expect(c.dashCd).toBeGreaterThan(40);
  });

  it('llamas spit at wild wolves, wear carpets, and trader llamas trail their trader', () => {
    const w = wild(); day(w);
    const l = w.mob('spitwool', 0.5, 0.5);
    const wolf = w.mob('greyfang', 5.5, 0.5);
    const hp = wolf.health;
    w.ticks(60);
    expect(wolf.health).toBeLessThan(hp);
    expect(w.fx('spit').length).toBeGreaterThan(0);
    l.tame = true;
    const p = w.add('ann', 0.5, 2.5);
    w.hold(p, 1276 + 14);
    expect(w.sim.useEntity(p, l.id)).toBe(true);
    expect(l.decor).toBe(14);
    const t = w.mob('wayfarer', 20.5, 0.5);
    const tl = w.mob('spitwool', 30.5, 0.5);
    tl.follows = t.id; tl.variant = LLAMA_TRADER;
    w.ticks(200);
    expect(Math.hypot(tl.x - t.x, tl.z - t.z)).toBeLessThan(6);
  });

  it('tame wolves wear armadillo armour that takes the hits until it breaks', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 2.5);
    const wolf = w.mob('greyfang', 0.5, 0.5);
    wolf.tame = true; wolf.owner = 'ann';
    w.hold(p, I.WOLF_ARMOR);
    expect(w.sim.useEntity(p, wolf.id)).toBe(true);
    expect(wolf.armor).toBe(1);
    const hp = wolf.health;
    w.sim.hurtMob(wolf, 6, null, 0, 0);
    expect(wolf.health).toBe(hp);
    expect(wolf.armorDmg).toBe(6);
    wolf.armorDmg = 60; wolf.hurt = 0;
    w.sim.hurtMob(wolf, 6, null, 0, 0);
    expect(wolf.armor).toBe(0);
    w.hold(p, I.WOLF_ARMOR);
    w.sim.useEntity(p, wolf.id);
    w.hold(p, I.SHEARS);
    w.sim.useEntity(p, wolf.id);
    expect(wolf.armor).toBe(0);
    expect(w.items(I.WOLF_ARMOR)).toBe(1);
  });

  it('the wandering trader sells for emeralds, then leaves with its llamas', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 2.5);
    const t = w.mob('wayfarer', 0.5, 0.5);
    const l = w.mob('spitwool', 2.5, 0.5); l.follows = t.id; l.variant = LLAMA_TRADER;
    const offers = wanderOffers(t.tseed ?? 0);
    const i = offers.findIndex((o) => o.cost[0].id === I.EMERALD);
    w.hold(p, I.EMERALD, 64);
    expect(w.sim.useEntity(p, t.id)).toBe(true);
    expect(w.sim.trade(p, t.id, i)).toBe(true);
    expect(w.count(p, offers[i].give.id)).toBeGreaterThanOrEqual(offers[i].give.count);
    t.leaveAt = w.sim.tickCount + 5;
    w.ticks(10);
    expect(w.of('wayfarer').length).toBe(0);
    expect(w.of('spitwool').length).toBe(0);
  });

  it('a wandering trader turns up near a player now and then', () => {
    const w = wild(); day(w);
    w.add('ann', 0.5, 0.5);
    w.sim.settings.mobSpawning = true;
    for (let i = 0; i < 6 && !w.of('wayfarer').length; i++) { (w.sim as unknown as { traderNext: number }).traderNext = 0; (w.sim as unknown as { traderChance: number }).traderChance = 100; while (w.sim.tickCount % 1200 !== 599) w.ticks(1); w.ticks(1); }
    expect(w.of('wayfarer').length).toBe(1);
    expect(w.of('spitwool').filter((e) => e.follows === w.of('wayfarer')[0].id).length).toBe(2);
  });
});

describe('v78 Wildwood blocks', () => {
  it('bamboo starts as a shoot, grows into a leafy stalk, takes bone meal and falls when cut at the base', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 2.5, 0.5);
    w.hold(p, WB.BAMBOO, 4);
    expect(w.sim.use(p, 0, GROUND, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(WB.BAMBOO_SHOOT);
    expect(w.sim.growBamboo(0, GROUND + 1, 0, 6)).toBe(true);
    let top = GROUND + 1;
    while (blockId(w.get(0, top + 1, 0)) === WB.BAMBOO) top++;
    expect(top - GROUND).toBeGreaterThanOrEqual(5);
    expect(blockMeta(w.get(0, top, 0)) & 3).toBe(2);
    expect(blockMeta(w.get(0, GROUND + 1, 0)) & 3).toBe(0);
    w.hold(p, I.BONE_MEAL, 1);
    w.sim.use(p, 0, GROUND + 2, 0, 1, 0, 0);
    let top2 = GROUND + 1;
    while (blockId(w.get(0, top2 + 1, 0)) === WB.BAMBOO) top2++;
    expect(top2).toBeGreaterThan(top);
    w.sim.breakBlock(0, GROUND + 1, 0, p);
    expect(blockId(w.get(0, GROUND + 3, 0))).toBe(0);
    expect(w.items(WB.BAMBOO)).toBeGreaterThanOrEqual(top2 - GROUND);
  });

  it('scaffolding stacks on its own column, reaches six blocks out and drops when it loses support', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 4.5, 'creative');
    p.op = true;
    w.hold(p, WB.SCAFFOLDING, 64);
    expect(w.sim.use(p, 0, GROUND, 0, 0, 1, 0)).toBe(true);
    expect(w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0)).toBe(true);
    expect(w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(0, GROUND + 3, 0))).toBe(WB.SCAFFOLDING);
    for (let x = 1; x <= 6; x++) w.sim.setBlock(x, GROUND + 3, 0, makeBlock(WB.SCAFFOLDING, w.sim.scaffoldDistanceAt(x, GROUND + 3, 0)));
    expect(w.sim.scaffoldDistanceAt(6, GROUND + 3, 0)).toBe(6);
    expect(w.sim.scaffoldDistanceAt(7, GROUND + 3, 0)).toBe(7);
    w.sim.breakBlock(0, GROUND + 1, 0, null);
    expect(blockId(w.get(0, GROUND + 3, 0))).toBe(0);
    expect(blockId(w.get(4, GROUND + 3, 0))).toBe(0);
  });

  it('powder snow goes in and out of a bucket and freezes anyone stuck in it without leather', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 0.5);
    w.hold(p, I.POWDER_SNOW_BUCKET);
    expect(w.sim.use(p, 2, GROUND, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(2, GROUND + 1, 0))).toBe(WB.POWDER_SNOW);
    expect(w.count(p, I.BUCKET)).toBe(1);
    w.sim.use(p, 2, GROUND + 1, 0, 0, 1, 0);
    expect(w.count(p, I.POWDER_SNOW_BUCKET)).toBe(1);
    w.set(0, GROUND + 1, 0, makeBlock(WB.POWDER_SNOW)); w.set(0, GROUND + 2, 0, makeBlock(WB.POWDER_SNOW));
    p.food = 10; p.sat = 0;
    const hp = p.health;
    w.ticks(220, () => { p.x = 0.5; p.z = 0.5; p.y = GROUND + 1; });
    expect(p.freezeT).toBeGreaterThanOrEqual(140);
    expect(p.health).toBeLessThan(hp);
    const q = w.add('bob', 0.5, 0.5);
    q.inv.armor[3] = { id: 333, count: 1 };
    const qh = q.health;
    w.ticks(220, () => { q.x = 0.5; q.z = 0.5; q.y = GROUND + 1; });
    expect(q.freezeT ?? 0).toBe(0);
    expect(q.health).toBe(qh);
  });

  it('torchflower seeds and pitcher pods grow on farmland into the ancient flowers', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 2.5, 0.5);
    w.set(0, GROUND, 0, B.FARMLAND); w.set(1, GROUND, 0, B.FARMLAND);
    w.hold(p, I.TORCHFLOWER_SEEDS, 1); expect(w.sim.use(p, 0, GROUND, 0, 0, 1, 0)).toBe(true);
    w.hold(p, I.PITCHER_POD, 1); expect(w.sim.use(p, 1, GROUND, 0, 0, 1, 0)).toBe(true);
    for (let i = 0; i < 6; i++) { w.sim.applyBoneMeal(0, GROUND + 1, 0); w.sim.applyBoneMeal(1, GROUND + 1, 0); }
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(WB.TORCHFLOWER);
    expect(blockId(w.get(1, GROUND + 1, 0))).toBe(WB.PITCHER_PLANT);
    expect(blockId(w.get(1, GROUND + 2, 0))).toBe(WB.PITCHER_PLANT);
  });

  it('honey cures poison and gives the bottle back, and a goat horn sounds once in a while', () => {
    const w = wild(); day(w);
    const p = w.add('ann', 0.5, 0.5);
    p.poisonT = 200; p.food = 10;
    w.hold(p, I.HONEY_BOTTLE, 1);
    expect(w.sim.eat(p)).toBe(true);
    expect(p.poisonT).toBe(0);
    expect(w.count(p, I.GLASS_BOTTLE)).toBe(1);
    w.hold(p, I.GOAT_HORN); p.inv.slots[p.inv.selected]!.tv = 5;
    expect(w.sim.shootBow(p, 1, 0, 0)).toBe(true);
    expect(w.sounds('horn.call').length).toBe(1);
    expect(w.sim.shootBow(p, 1, 0, 0)).toBe(false);
    w.ticks(150);
    expect(w.sim.shootBow(p, 1, 0, 0)).toBe(true);
  });

  it('has recipes for hives, honey, bamboo, scaffolding, wolf armour and the ancient dyes', () => {
    const ids = new Set(RECIPES.map((r) => r.id));
    for (const r of ['beehive', 'honeycomb_block', 'honey_block_from_bottles', 'sugar_from_honey', 'bamboo_block', 'bamboo_planks', 'bamboo_mosaic', 'bamboo_slab', 'bamboo_stairs', 'bamboo_mosaic_slab', 'bamboo_fence', 'bamboo_fence_gate', 'stick_from_bamboo', 'scaffolding', 'wolf_armor', 'orange_dye_from_torchflower', 'cyan_dye_from_pitcher']) expect(ids.has(r), r).toBe(true);
  });

  it('remembers what makes each creature itself across a save', () => {
    const w = wild(); day(w);
    const f = w.mob('rustbrush', 0.5, 0.5); f.variant = 1; f.trusted = ['ann']; f.held = { id: I.FEATHER, count: 1 };
    const a = w.mob('chimewisp', 2.5, 0.5, GROUND + 2); a.likes = I.FEATHER; a.liked = 'ann'; a.held = { id: I.FEATHER, count: 3 };
    const b = w.mob('hivewing', 3.5, 0.5, GROUND + 2); b.hive = [4, GROUND + 4, 0];
    const g = w.mob('cragleaper', 4.5, 0.5); g.variant = GOAT_SCREAMER | GOAT_LEFT;
    const l = w.mob('spitwool', 5.5, 0.5); l.tame = true; l.decor = 3; l.variant = 2 | LLAMA_TRADER;
    const wolf = w.mob('greyfang', 6.5, 0.5); wolf.tame = true; wolf.owner = 'ann'; wolf.armor = 1; wolf.armorDmg = 9;
    for (const e of [f, a, b, g, l, wolf]) {
      const tag = JSON.parse(JSON.stringify(w.sim.pastureTag(e)));
      const c = w.sim.spawnMob(e.type as MobType, 0.5, GROUND + 1, 0.5);
      w.sim.applyPastureTag(c, tag);
      expect(wildBitsOrPasture(c), e.type).toBe(wildBitsOrPasture(e));
      expect(c.persistent, e.type).toBe(true);
    }
    const c = w.sim.spawnMob('chimewisp', 0, GROUND + 2, 0); w.sim.applyPastureTag(c, JSON.parse(JSON.stringify(w.sim.pastureTag(a))));
    expect([c.likes, c.liked, c.held?.count]).toEqual([I.FEATHER, 'ann', 3]);
    const h = w.sim.spawnMob('hivewing', 0, GROUND + 2, 0); w.sim.applyPastureTag(h, JSON.parse(JSON.stringify(w.sim.pastureTag(b))));
    expect(h.hive).toEqual([4, GROUND + 4, 0]);
  });
});

function wildBitsOrPasture(e: Entity): number { return entExtra(e) >> 8; }

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

describe('v78 version and world generation', { timeout: 300000 }, () => {
  it('bumps the game, protocol and generation level for Wildwood', () => {
    expect(GAME_VERSION.localeCompare('0.78.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(64);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(64);
    expect(WILD_LEVEL).toBe(TIDE_LEVEL + 1);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(WILD_LEVEL);
  });

  it('keeps chunks explored at level 32 exactly as v77 made them', () => {
    const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    const want: Record<string, number> = { classic: 3109318950, truescale: 4273288980, continuum: 32592843 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130], [-117, 6]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 32); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('hangs bee nests with bees inside, grows bamboo groves and drifts of powder snow in new chunks', () => {
    const g = new WorldGenerator(4242, null, {});
    const count = (blocks: ArrayLike<number>, id: number) => { let n = 0; for (let i = 0; i < blocks.length; i++) if (bid(blocks[i]) === id) n++; return n; };
    const nest = g.generate(-77, 5, 33);
    expect(count(nest.blocks, WB.BEE_NEST)).toBe(1);
    expect(nest.entities.filter((e) => e.type === 'mob' && e.mob === 'hivewing').length).toBeGreaterThanOrEqual(2);
    expect(count(g.generate(-77, 5, 32).blocks, WB.BEE_NEST)).toBe(0);
    expect(count(g.generate(29, 1, 33).blocks, WB.BAMBOO)).toBeGreaterThan(10);
    expect(count(g.generate(29, 1, 32).blocks, WB.BAMBOO)).toBe(0);
    expect(count(g.generate(44, -20, 33).blocks, WB.POWDER_SNOW)).toBeGreaterThan(10);
  });

  it('locks an allay in a dark oak cage, and some sunken temple vaults hold a sniffer egg', () => {
    const g = new WorldGenerator(4242, null, {});
    expect(cageChunk(4242, -295, -235)).toBe(true);
    const cage = g.generate(-295, -235, 33);
    expect(cage.entities.some((e) => e.type === 'mob' && e.mob === 'chimewisp')).toBe(true);
    const temple = g.generate(-165, 124, 33);
    expect(temple.entities.some((e) => e.type === 'chest' && e.items.some((s) => s?.id === WB.SNIFFER_EGG))).toBe(true);
    expect(g.generate(-165, 124, 32).entities.some((e) => e.items.some((s) => s?.id === WB.SNIFFER_EGG))).toBe(false);
  });

  it('puts generated bees inside their nest rather than loose in the air', () => {
    const w = wild();
    w.set(3, GROUND + 4, 0, makeBlock(WB.BEE_NEST, 1));
    w.sim.addGeneratedChest(3, GROUND + 4, 0, [], 'mob', 'hivewing');
    w.sim.addGeneratedChest(3, GROUND + 4, 0, [], 'mob', 'hivewing');
    expect(w.of('hivewing').length).toBe(0);
    const be = w.sim.blockEntities.get(`3,${GROUND + 4},0`) as { bees: unknown[] };
    expect(be.bees.length).toBe(2);
  });
});

import { VANILLA, WILD_SPECS } from '../src/rendering/VanillaModels';
import { wildParts, llamaParts, camelParts } from '../src/rendering/wildParts';
import { gearParts } from '../src/rendering/pastureParts';
import { WILD_ENTITY_FILES, PASTURE_ENTITY_FILES } from '../src/resources/ResourcePackImporter';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { CAVE_TEX, SPRITE_BLOCKS, blockBoxes, isFullCube, customBoxes, CUSTOM_BOX } from '../src/core/blocks';
import { BIT_GEAR, BIT_TAME, COLLAR_SHIFT, pastureTexture } from '../src/core/sim/pasture';

describe('v78 client', () => {
  const wildTypes = [...WILD_TYPES] as MobType[];

  it('gives all ten wild creatures their own model with linked parts', () => {
    for (const t of wildTypes) for (const bits of [0, 1, WB_A, WB_A | 1, 7]) {
      const parts = wildParts(t, bits);
      expect(parts.length, t).toBeGreaterThan(2);
      expect(new Set(parts.map((q) => q.n)).size, t).toBe(parts.length);
      for (const q of parts) if (q.parent) expect(parts.some((o) => o.n === q.parent), `${t} ${q.n}`).toBe(true);
    }
    for (const parts of [llamaParts(0), camelParts(0)]) for (const q of parts) if (q.parent) expect(parts.some((o) => o.n === q.parent)).toBe(true);
    expect(wildParts('shellroller', WB_A).some((q) => q.n === 'ball')).toBe(true);
    expect(wildParts('cragleaper', GOAT_LEFT | GOAT_RIGHT).filter((q) => q.n.startsWith('horn')).length).toBe(2);
    expect(wildParts('cragleaper', GOAT_LEFT).filter((q) => q.n.startsWith('horn')).length).toBe(1);
  });

  it('has a pack model for every creature whose texture the importer reads', () => {
    const files = new Set([...WILD_ENTITY_FILES, ...PASTURE_ENTITY_FILES].map(([k]) => k));
    for (const t of [...wildTypes, 'spitwool', 'dunestrider'] as MobType[]) {
      const spec = VANILLA[t];
      expect(spec, t).toBeTruthy();
      const names = new Set(spec!.parts.map((p) => p.n));
      for (const p of spec!.parts) if (p.parent) expect(names.has(p.parent), `${t} ${p.n}`).toBe(true);
      expect(files.has(spec!.main), `${t} ${spec!.main}`).toBe(true);
    }
    for (const t of wildTypes) for (let v = 0; v < 8; v++) for (const st of [0, WB_A, WB_B, WB_A | WB_B]) {
      const k = wildTexture(t, v | st)!;
      expect(files.has(k), `${t} ${k}`).toBe(true);
    }
    for (let v = 0; v < LLAMA_COATS.length; v++) expect(files.has(pastureTexture('spitwool', v, false, false, false)!)).toBe(true);
    expect(Object.keys(WILD_SPECS).length).toBe(12);
  });

  it('draws llama carpets and wolf armour as overlays', () => {
    expect(gearParts('spitwool', 0)).toHaveLength(0);
    expect(gearParts('spitwool', BIT_GEAR | (4 << COLLAR_SHIFT)).length).toBeGreaterThan(1);
    expect(gearParts('greyfang', BIT_GEAR | BIT_TAME).length).toBeGreaterThan(1);
  });

  it('ships an original texture for every new block face, stage and item', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (let id = WB.BEE_NEST; id <= WB.BEEHIVE_FULL; id++) {
      const b = BLOCKS[id];
      for (const f of Object.values(b.faces)) expect(keys.has(f as string), `${b.key} ${f}`).toBe(true);
      if (b.front) expect(keys.has(b.front), `${b.key} front`).toBe(true);
    }
    for (const k of CAVE_TEX) expect(keys.has(k), k).toBe(true);
    for (const id of [I.HONEY_BOTTLE, I.HONEYCOMB, I.GOAT_HORN, I.WOLF_ARMOR, I.ARMADILLO_SCUTE, I.TORCHFLOWER_SEEDS, I.PITCHER_POD, I.POWDER_SNOW_BUCKET]) expect(defaultItemTexture(getItem(id)!.texture), getItem(id)!.key).toBeTruthy();
    expect(SPRITE_BLOCKS).toContain('bamboo');
    expect(defaultItemTexture('bamboo')).toBeTruthy();
  });

  it('gives bamboo a thin stalk and the sniffer egg its own shape', () => {
    expect(isFullCube(makeBlock(WB.BAMBOO))).toBe(false);
    const thin = blockBoxes(makeBlock(WB.BAMBOO))![0], thick = blockBoxes(makeBlock(WB.BAMBOO, 4))![0];
    expect(thin[3] - thin[0]).toBeCloseTo(2 / 16);
    expect(thick[3] - thick[0]).toBeCloseTo(3 / 16);
    expect(CUSTOM_BOX[WB.SNIFFER_EGG]).toBe(1);
    expect(customBoxes(makeBlock(WB.SNIFFER_EGG))[0]).toEqual([1 / 16, 0, 2 / 16, 15 / 16, 1, 14 / 16]);
  });
});

describe('v78 fill', () => {
  it('fills and replaces with blocks whose ids pass 255', () => {
    const w = wild();
    const p = w.add('ann', 0.5, 0.5, 'creative');
    p.op = true;
    w.run(p, '/pos1 3 70 3'); w.run(p, '/pos2 4 70 3');
    expect(w.run(p, '/fill beehive')).toMatch(/2 blocks/);
    expect(blockId(w.get(3, 70, 3))).toBe(WB.BEEHIVE);
    expect(blockMeta(w.get(4, 70, 3))).toBe(0);
    w.run(p, '/replace beehive scaffolding');
    expect(blockId(w.get(3, 70, 3))).toBe(WB.SCAFFOLDING);
    expect(blockId(w.get(4, 70, 3))).toBe(WB.SCAFFOLDING);
  });
});
