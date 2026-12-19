import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, tideBits, breakTime, MF, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, TIDE_TYPES, MobType } from '../src/core/sim/mobs';
import { pickWaterMob, tropicalCode, tropicalOf, tropicalVariant, frogCoat, axolotlCoat, conduitRange, CONDUIT_FRAME, CONDUIT_FULL, spongeSoak, SPONGE_MAX, puffLevel, PUFF_TICKS, LASER_TICKS, FATIGUE_SLOW, TB_STATE, TB_BABY, TB_PUFF_SHIFT, TB_VARIANT, templeChunk, templesNear, TEMPLE_CELL, GRACE_TICKS } from '../src/core/sim/tide';
import { B, NB, TB, BLOCKS, LIGHT_EMIT, blockId, blockMeta, makeBlock, eggCount, eggCracks, isSeaPickle, isWaterPlant, isDoublePlant, DOUBLE_UPPER, FROGLIGHTS } from '../src/core/blocks';
import { I, getItem, MOB_BUCKETS } from '../src/core/items';
import { RECIPES, SMELTING } from '../src/core/crafting';
import { validStack, cloneStack } from '../src/core/inventory';
import { cubesGeometry, VANILLA, TIDE_SPECS, TROPICAL_B, PUFFER_SPECS, AXOLOTL_SPECS, FROG_SPECS } from '../src/rendering/VanillaModels';
import { tideParts } from '../src/rendering/tideParts';
import { TIDE_ENTITY_FILES } from '../src/resources/ResourcePackImporter';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { tideTexture } from '../src/core/sim/tide';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, TIDE_LEVEL, DUSK_LEVEL } from '../src/core/worldgen/genLevel';
import { templeSpot } from '../src/core/sim/tide';
import { bid, SB, SPRITE_BLOCKS } from '../src/core/blocks';
import { effectTicks, EFFECT_MAX_TICKS } from '../src/core/protocol';
import { FATIGUE_TICKS } from '../src/core/sim/tide';

type P = ReturnType<typeof newPlayer>;

function sea(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(77, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (x: number, y: number) => (y === 0 ? B.BEDROCK : y < 30 ? B.STONE : x < 0 ? (y <= SEA_LEVEL ? B.SAND : 0) : y <= SEA_LEVEL ? B.WATER : 0);
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: () => true,
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 77, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: -8.5, y: SEA_LEVEL + 1, z: 0.5 } });
  sim.settings.tpDelay = 0;
  sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, y: number, z: number, swim = true): P => { const p = newPlayer(id, id, 'survival', { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; if (swim) p.flags = MF.WATER | MF.EYE_WATER; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const mob = (t: MobType, x: number, y: number, z: number): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t);
  const fx = (kind: string) => events.filter((e) => e.e === 'particles' && e.k === kind);
  const effects = (p: P, kind: string) => events.filter((e) => e.e === 'effect' && e.p === p && e.k === kind);
  return { sim, add, hold, ticks, priv, mob, items, of, fx, effects, events, get: store.getBlock, set: store.setBlock };
}

describe('v77 sea roster', () => {
  it('adds fifteen sea creatures with unique codes and Minecraft display names', () => {
    expect(TIDE_TYPES.size).toBe(15);
    const names = [...TIDE_TYPES].map((t) => MOBS[t].name).sort();
    expect(names).toEqual(['Axolotl', 'Cod', 'Dolphin', 'Elder Guardian', 'Frog', 'Glow Squid', 'Guardian', 'Nautilus', 'Pufferfish', 'Salmon', 'Squid', 'Tadpole', 'Tropical Fish', 'Turtle', 'Zombie Nautilus']);
    const codes = Object.values(MOBS).map((d) => d.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const t of TIDE_TYPES) { expect(MOB_BY_CODE[MOBS[t].code].type).toBe(t); expect(MOBS[t].code).toBeGreaterThanOrEqual(47); }
  });

  it('keeps summoning operator-only and knows the Minecraft names', () => {
    const w = sea();
    const p = w.add('ann', 4.5, 50, 0.5);
    const run = (line: string) => (w.sim as unknown as { command(p: P, s: string): string }).command(p, line);
    run('/summon dolphin');
    expect(w.of('wavedancer').length).toBe(0);
    p.op = true;
    for (const n of ['cod', 'salmon', 'tropical_fish', 'pufferfish', 'squid', 'glow_squid', 'dolphin', 'turtle', 'axolotl', 'frog', 'tadpole', 'guardian', 'elder_guardian', 'nautilus', 'zombie_nautilus']) run('/summon ' + n);
    for (const t of TIDE_TYPES) expect(w.of(t).length).toBe(1);
  });

  it('chooses who lives where from the biome, the depth and the dark', () => {
    const seen = (b: string | null, y: number, sky: boolean) => { const s = new Set<string>(); for (let i = 0; i < 400; i++) { const r = pickWaterMob(b, y, SEA_LEVEL, sky, i / 400); if (r) { s.add(r.type); expect(r.max).toBeGreaterThanOrEqual(r.min); } } return [...s].sort(); };
    expect(seen('warm_ocean', 50, true)).toEqual(['coilshell', 'inkjet', 'reefdart', 'silverfin', 'spinepuff', 'wavedancer']);
    expect(seen('deep_ocean', 40, true)).toEqual(['coilshell', 'inkjet', 'redrunner', 'silverfin', 'wavedancer']);
    expect(seen('river', 54, true)).toEqual(['inkjet', 'redrunner']);
    expect(seen('plains', 20, false)).toEqual(['glimmerjet']);
    expect(seen('jungle', 20, false)).toEqual(['glimmerjet', 'mudgill']);
    expect(seen('desert', 54, true)).toEqual([]);
    expect(seen('ocean', 54, false)).toEqual([]);
  });

  it('packs variants, growth and puffing into the bits the client reads', () => {
    for (let i = 0; i < 200; i++) { const v = tropicalVariant(Math.random); expect(tropicalCode(tropicalOf(v))).toBe(v); expect(v).toBeLessThanOrEqual(TB_VARIANT); }
    expect(frogCoat('swamp')).toBe(0); expect(frogCoat('mangrove_swamp')).toBe(1); expect(frogCoat('snowy_tundra')).toBe(2);
    let blue = 0; const r = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    for (let i = 0; i < 4000; i++) { const c = axolotlCoat(r); expect(c).toBeLessThanOrEqual(4); if (c === 4) blue++; }
    expect(blue).toBeLessThan(20);
    const w = sea();
    const puff = w.mob('spinepuff', 5.5, 50, 0.5);
    puff.puff = PUFF_TICKS;
    expect((tideBits(puff) >> TB_PUFF_SHIFT) & 3).toBe(2);
    expect(entExtra(puff) & 255).toBe(3);
    expect(Math.floor(entExtra(puff) / 256)).toBe(tideBits(puff));
    const tad = w.mob('wriggler', 6.5, 50, 0.5);
    expect(tideBits(tad) & TB_BABY).toBeTruthy();
    expect(puffLevel(0)).toBe(0); expect(puffLevel(20)).toBe(1); expect(puffLevel(PUFF_TICKS)).toBe(2);
  });
});

describe('v77 fish', { timeout: 60000 }, () => {
  it('stay in the water, shoal in one pattern and die when stranded', () => {
    const w = sea();
    w.add('far', 60.5, 50, 60.5);
    const cod = [0, 1, 2, 3].map((i) => w.mob('silverfin', 10.5 + i, 48, 10.5));
    w.ticks(600);
    for (const c of cod) { expect(w.sim.entities.has(c.id)).toBe(true); expect(c.y).toBeLessThan(SEA_LEVEL + 1); expect(c.y).toBeGreaterThan(30); expect(c.flags & 8).toBe(8); }
    expect(cod.some((c) => Math.hypot(c.x - 10.5, c.z - 10.5) > 2)).toBe(true);
    const n = (w.priv.spawnTideGroup as (...a: unknown[]) => number)('reefdart', 20, 48, 20, 6, true);
    expect(n).toBe(6);
    expect(new Set(w.of('reefdart').map((e) => e.variant)).size).toBe(1);
    const dry = w.mob('silverfin', -6.5, SEA_LEVEL + 1.2, 0.5);
    w.ticks(240);
    expect(w.sim.entities.has(dry.id)).toBe(false);
  });

  it('goes into a water bucket and comes back out the same fish', () => {
    const w = sea();
    const p = w.add('ann', 4.5, 50, 0.5);
    const fish = w.mob('reefdart', 5.5, 50, 0.5);
    const variant = fish.variant;
    w.hold(p, I.WATER_BUCKET);
    expect(w.sim.useEntity(p, fish.id)).toBe(true);
    expect(w.sim.entities.has(fish.id)).toBe(false);
    const st = p.inv.slots[p.inv.selected]!;
    expect(st.id).toBe(I.TROPICAL_FISH_BUCKET);
    expect(validStack(st)).toBe(true);
    expect(cloneStack(st)!.tv).toBe(st.tv);
    w.set(-3, SEA_LEVEL + 1, 0, 0);
    p.x = -3.5; p.y = SEA_LEVEL + 1; p.z = 1.5;
    expect(w.sim.use(p, -3, SEA_LEVEL, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(-3, SEA_LEVEL + 1, 0))).toBe(B.WATER);
    const out = w.of('reefdart');
    expect(out.length).toBe(1);
    expect(out[0].variant).toBe(variant);
    expect(out[0].built).toBe(true);
    expect(p.inv.slots[p.inv.selected]!.id).toBe(I.BUCKET);
    expect(MOB_BUCKETS.length).toBe(6);
    for (const [id] of MOB_BUCKETS) expect(getItem(id)?.kind).toBe('bucket');
  });

  it('puffs up a pufferfish near a player and stings and poisons on touch, but only puffs on peaceful', () => {
    const w = sea();
    const p = w.add('ann', 5.5, 49.2, 1.3);
    const f = w.mob('spinepuff', 5.5, 50, 0.5);
    w.ticks(12, () => { f.x = 5.5; f.y = 50; f.z = 0.5; });
    expect(puffLevel(f.puff ?? 0)).toBe(1);
    expect(p.health).toBeLessThan(20);
    expect(p.poisonT ?? 0).toBeGreaterThan(0);
    w.ticks(40, () => { f.x = 5.5; f.y = 50; f.z = 0.5; });
    expect(puffLevel(f.puff ?? 0)).toBe(2);
    const calm = sea('peaceful');
    const q = calm.add('bob', 5.5, 49.2, 1.3);
    const g = calm.mob('spinepuff', 5.5, 50, 0.5);
    calm.ticks(12, () => { g.x = 5.5; g.y = 50; g.z = 0.5; });
    expect(puffLevel(g.puff ?? 0)).toBe(1);
    expect(q.health).toBe(20);
  });

  it('makes eating a pufferfish a bad idea', () => {
    const w = sea();
    const p = w.add('ann', -5.5, SEA_LEVEL + 1, 0.5, false);
    p.food = 10;
    w.hold(p, I.PUFFERFISH);
    expect(w.sim.eat(p)).toBe(true);
    expect(p.poisonT ?? 0).toBeGreaterThan(0);
    expect(p.hungerT ?? 0).toBeGreaterThan(0);
    expect(p.nauseaT ?? 0).toBeGreaterThan(0);
  });
});

describe('v77 squid and dolphins', { timeout: 60000 }, () => {
  it('squirts ink and bolts when hurt, and a glow squid goes dark for a moment', () => {
    const w = sea();
    const p = w.add('ann', 4.5, 50, 0.5);
    const s = w.mob('inkjet', 6.5, 48, 0.5), g = w.mob('glimmerjet', 9.5, 48, 0.5);
    w.sim.hurtMob(s, 2, p.id, 1, 0);
    w.sim.hurtMob(g, 2, p.id, 1, 0);
    expect(w.fx('ink').length).toBe(2);
    expect(s.panic ?? 0).toBeGreaterThan(0);
    expect(tideBits(g) & TB_STATE).toBeTruthy();
    expect(tideBits(s) & TB_STATE).toBeFalsy();
    w.ticks(120);
    expect(tideBits(g) & TB_STATE).toBeFalsy();
    w.sim.hurtMob(s, 40, p.id, 1, 0);
    expect(w.items(I.INK_SAC)).toBeGreaterThanOrEqual(1);
  });

  it('lends a swimmer speed beside a dolphin and turns the pod on whoever hits one', () => {
    const w = sea();
    const p = w.add('ann', 5.5, 50, 0.5);
    const a = w.mob('wavedancer', 7.5, 50, 0.5), b = w.mob('wavedancer', 12.5, 50, 3.5);
    w.ticks(25);
    expect(p.graceT ?? 0).toBeGreaterThan(0);
    expect(w.effects(p, 'grace')[0]).toMatchObject({ t: GRACE_TICKS });
    expect(p.health).toBe(20);
    w.sim.hurtMob(a, 1, p.id, 1, 0);
    expect(b.target).toBe(p.id);
    w.ticks(200);
    expect(p.health).toBeLessThan(20);
  });
});

describe('v77 turtles', { timeout: 60000 }, () => {
  it('breeds on seagrass, carries the eggs home and lays them in the sand', () => {
    const w = sea();
    const p = w.add('ann', -6.5, SEA_LEVEL + 1, 2.5, false);
    const a = w.mob('shellback', -5.5, SEA_LEVEL + 1, 0.5), b = w.mob('shellback', -4.5, SEA_LEVEL + 1, 1.5);
    expect(a.home).toEqual([-6, 0]);
    w.hold(p, B.SEAGRASS, 2);
    expect(w.sim.useEntity(p, a.id)).toBe(true);
    expect(w.sim.useEntity(p, b.id)).toBe(true);
    expect(p.inv.slots[p.inv.selected]).toBeNull();
    w.ticks(400);
    const eggs: number[] = [];
    for (let x = -12; x < 0; x++) for (let z = -6; z <= 6; z++) { const v = w.get(x, SEA_LEVEL + 1, z); if (blockId(v) === TB.TURTLE_EGG) eggs.push(eggCount(v)); }
    expect(eggs.length).toBe(1);
    expect(eggs[0]).toBeGreaterThanOrEqual(1);
    expect(a.eggs || b.eggs).toBeFalsy();
    expect(a.breedCd).toBeGreaterThan(0);
  });

  it('cracks eggs in the hatching hour until baby turtles hatch, and a grown one sheds a scute', () => {
    const w = sea();
    w.add('ann', -6.5, SEA_LEVEL + 1, 4.5, false);
    w.sim.time = 22000;
    w.set(-6, SEA_LEVEL + 1, 0, makeBlock(TB.TURTLE_EGG, 2));
    for (let i = 0; i < 3; i++) (w.priv.tickEgg as (...a: unknown[]) => void)(-6, SEA_LEVEL + 1, 0, w.get(-6, SEA_LEVEL + 1, 0));
    expect(w.get(-6, SEA_LEVEL + 1, 0)).toBe(0);
    const babies = w.of('shellback');
    expect(babies.length).toBe(3);
    expect(babies.every((t) => (t.baby ?? 0) > 0 && t.built && t.home![0] === -6)).toBe(true);
    expect(tideBits(babies[0]) & TB_BABY).toBeTruthy();
    babies[0].baby = 2;
    w.ticks(5);
    expect(babies[0].baby).toBe(0);
    expect(w.items(I.TURTLE_SCUTE)).toBe(1);
    w.sim.time = 6000;
    w.set(-8, SEA_LEVEL + 1, 0, makeBlock(TB.TURTLE_EGG, 0));
    let cracked = 0;
    for (let i = 0; i < 40; i++) { (w.priv.tickEgg as (...a: unknown[]) => void)(-8, SEA_LEVEL + 1, 0, w.get(-8, SEA_LEVEL + 1, 0)); cracked = Math.max(cracked, eggCracks(w.get(-8, SEA_LEVEL + 1, 0))); }
    expect(cracked).toBeLessThan(3);
  });

  it('lets a zombie trample eggs underfoot', () => {
    const w = sea();
    w.add('ann', -6.5, SEA_LEVEL + 1, 12.5, false).mode = 'creative';
    w.set(-6, SEA_LEVEL + 1, 0, makeBlock(TB.TURTLE_EGG, 1));
    const z = w.mob('hollowed', -5.5, SEA_LEVEL + 1, 0.5);
    w.sim.time = 18000;
    w.ticks(300, () => { z.x = -5.5; z.z = 0.5; });
    expect(w.get(-6, SEA_LEVEL + 1, 0)).toBe(0);
  });
});

describe('v77 axolotls and frogs', { timeout: 60000 }, () => {
  it('hunts fish, plays dead to heal, and thanks the player who finishes its fight', () => {
    const w = sea();
    const p = w.add('ann', 20.5, 50, 0.5);
    const ax = w.mob('mudgill', 5.5, 48, 0.5), cod = w.mob('silverfin', 7.5, 48, 0.5);
    w.ticks(200);
    expect(w.sim.entities.has(cod.id)).toBe(false);
    expect(ax.huntCd ?? 0).toBeGreaterThan(0);
    ax.health = 4;
    let tries = 0;
    while (!(ax.feign ?? 0) && tries++ < 20) { ax.hurt = 0; ax.health = 5; w.sim.hurtMob(ax, 1, null, 0, 0); }
    expect(ax.feign ?? 0).toBeGreaterThan(0);
    const before = ax.health;
    w.ticks(120);
    expect(ax.flags & 64).toBe(64);
    expect(ax.health).toBeGreaterThan(before);
    ax.feign = 0;
    const foe = w.mob('tidewretch', 6.5, 48, 0.5);
    ax.foe = foe.id;
    p.x = 7.5; p.y = 48; p.z = 0.5; p.fatigueT = 500;
    w.sim.hurtMob(foe, 100, p.id, 1, 0);
    expect(p.regenT ?? 0).toBeGreaterThanOrEqual(100);
    expect(p.fatigueT).toBe(0);
  });

  it('feeds frogs tiny slimes for slimeballs and tiny magma cubes for froglights by coat', () => {
    const w = sea();
    w.add('ann', -6.5, SEA_LEVEL + 1, 8.5, false).mode = 'creative';
    for (const [coat, light] of [[0, TB.OCHRE_FROGLIGHT], [1, TB.PEARLESCENT_FROGLIGHT], [2, TB.VERDANT_FROGLIGHT]] as const) {
      const f = w.mob('bogleaper', -6.5, SEA_LEVEL + 1, coat * 30 + 0.5);
      f.variant = coat;
      const big = w.sim.spawnMob('emberslime', -5.5, SEA_LEVEL + 1, coat * 30 + 0.5, 2);
      const small = w.sim.spawnMob('emberslime', -7.5, SEA_LEVEL + 1, coat * 30 + 0.5, 1);
      w.ticks(15, () => { for (const m of [big, small]) { m.x = m === big ? -5.5 : -7.5; m.z = coat * 30 + 0.5; } });
      expect(w.sim.entities.has(small.id)).toBe(false);
      expect(w.sim.entities.has(big.id)).toBe(true);
      expect(w.items(light)).toBe(1);
      expect(FROGLIGHTS[coat]).toBe(light);
      w.sim.entities.delete(big.id);
    }
    const f = w.mob('bogleaper', -6.5, SEA_LEVEL + 1, 100.5);
    w.sim.spawnMob('bogslime', -5.5, SEA_LEVEL + 1, 100.5, 1);
    w.ticks(15);
    expect(w.items(I.SLIME_BALL)).toBe(1);
    expect(f.attackCd).toBeGreaterThan(0);
    for (const id of FROGLIGHTS) expect(LIGHT_EMIT[id]).toBe(15);
  });

  it('breeds frogs on slimeballs into frogspawn that hatches tadpoles that grow into frogs', () => {
    const w = sea();
    const p = w.add('ann', -6.5, SEA_LEVEL + 1, 4.5, false);
    const a = w.mob('bogleaper', -2.5, SEA_LEVEL + 1, 0.5), b = w.mob('bogleaper', -1.5, SEA_LEVEL + 1, 1.5);
    w.hold(p, I.SLIME_BALL, 2);
    expect(w.sim.useEntity(p, a.id)).toBe(true);
    expect(w.sim.useEntity(p, b.id)).toBe(true);
    w.ticks(900);
    const spawn: [number, number][] = [];
    for (let x = 0; x < 14; x++) for (let z = -10; z <= 10; z++) if (blockId(w.get(x, SEA_LEVEL + 1, z)) === TB.FROGSPAWN) spawn.push([x, z]);
    expect(spawn.length).toBe(1);
    (w.priv.hatchSpawn as (...a: unknown[]) => void)(spawn[0][0], SEA_LEVEL + 1, spawn[0][1]);
    expect(w.get(spawn[0][0], SEA_LEVEL + 1, spawn[0][1])).toBe(0);
    const tads = w.of('wriggler');
    expect(tads.length).toBeGreaterThanOrEqual(2);
    expect(tads.length).toBeLessThanOrEqual(5);
    const before = w.of('bogleaper').length;
    w.hold(p, I.SLIME_BALL, 1);
    p.x = tads[0].x; p.y = tads[0].y + 1; p.z = tads[0].z;
    const age = tads[0].baby!;
    expect(w.sim.useEntity(p, tads[0].id)).toBe(true);
    expect(tads[0].baby).toBeLessThan(age);
    tads[0].baby = 2;
    w.ticks(4);
    expect(w.sim.entities.has(tads[0].id)).toBe(false);
    expect(w.of('bogleaper').length).toBe(before + 1);
  });
});

describe('v77 guardians', { timeout: 60000 }, () => {
  it('locks a beam for two seconds, then burns, and pricks whoever hits it while it hangs still', () => {
    const w = sea();
    const p = w.add('ann', 12.5, 48, 0.5);
    const g = w.mob('spinewarden', 6.5, 48, 0.5);
    w.ticks(LASER_TICKS - 8);
    expect(p.health).toBe(20);
    expect(w.fx('beam').length).toBeGreaterThan(1);
    const d = (w.fx('beam')[0] as { d: number }).d;
    expect(Math.floor(d / 1024)).toBe(g.id);
    w.ticks(30);
    expect(p.health).toBeLessThanOrEqual(15);
    expect(g.charge).toBeLessThan(0);
    expect(g.flags & 64).toBe(64);
    const hp = p.health;
    p.hurtCd = 0;
    p.x = 8.5;
    w.sim.hurtMob(g, 1, p.id, -1, 0);
    expect(p.health).toBeLessThan(hp);
  });

  it('tires the arms of everyone near an elder guardian so digging takes over three times as long', () => {
    const w = sea();
    const p = w.add('ann', 20.5, 48, 20.5);
    p.flags = MF.WATER;
    const e = w.mob('elderwarden', 6.5, 44, 0.5);
    expect(e.persistent).toBe(true);
    w.ticks(700);
    expect(p.fatigueT ?? 0).toBeGreaterThan(0);
    expect(w.effects(p, 'fatigue').length).toBe(1);
    const stone = makeBlock(B.STONE);
    expect(breakTime(stone, null, false, false, FATIGUE_SLOW)).toBeCloseTo(breakTime(stone, null, false) * FATIGUE_SLOW, 5);
    expect(FATIGUE_SLOW).toBeGreaterThan(3);
    w.hold(p, I.MILK_BUCKET);
    (w.priv.clearNightEffects as (...a: unknown[]) => void)(p);
    expect(p.fatigueT).toBe(0);
  });
});

describe('v77 nautilus', { timeout: 60000 }, () => {
  it('is tamed with pufferfish, takes a saddle and carries a rider who never runs out of breath', () => {
    const w = sea();
    const p = w.add('ann', 5.5, 48, 1.5);
    const n = w.mob('coilshell', 6.5, 48, 0.5);
    w.hold(p, I.SADDLE);
    expect(w.sim.useEntity(p, n.id)).toBe(false);
    let fed = 0;
    while (!n.tame && fed < 60) { w.hold(p, I.PUFFERFISH); expect(w.sim.useEntity(p, n.id)).toBe(true); fed++; }
    expect(n.tame).toBe(true);
    expect(n.owner).toBe(p.id);
    expect(fed).toBeLessThan(40);
    w.hold(p, I.SADDLE);
    expect(w.sim.useEntity(p, n.id)).toBe(true);
    expect(n.saddled).toBe(true);
    p.inv.slots[p.inv.selected] = null;
    expect(w.sim.useEntity(p, n.id)).toBe(true);
    expect(p.riding).toBe(n.id);
    p.air = 40; p.yaw = 0; p.pitch = 0;
    p.flags = MF.WATER | MF.EYE_WATER | MF.FORWARD | MF.RIDE;
    const z0 = n.z;
    w.ticks(40);
    expect(p.air).toBe(300);
    expect(n.z).toBeLessThan(z0 - 1.5);
    expect(Math.hypot(p.x - n.x, p.z - n.z)).toBeLessThan(0.01);
    const rot = w.mob('rotshell', 30.5, 48, 30.5);
    expect(MOBS.rotshell.hostile).toBe(true);
    expect(rot.health).toBe(20);
  });
});

describe('v77 sea blocks', { timeout: 60000 }, () => {
  it('soaks up to sixty-four water blocks into a sponge and dries it in a furnace', () => {
    const cells = spongeSoak((x, y, z) => y <= 10 && y >= 0, 0, 5, 0);
    expect(cells.length).toBe(SPONGE_MAX);
    expect(spongeSoak(() => false, 0, 5, 0).length).toBe(0);
    const w = sea();
    const p = w.add('ann', 2.5, SEA_LEVEL - 2, 1.5);
    p.mode = 'creative';
    w.set(2, SEA_LEVEL - 4, 0, makeBlock(B.STONE));
    w.hold(p, TB.SPONGE);
    expect(w.sim.place(p, 2, SEA_LEVEL - 4, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(2, SEA_LEVEL - 3, 0))).toBe(TB.WET_SPONGE);
    expect(w.get(3, SEA_LEVEL - 3, 0)).toBe(0);
    expect(w.get(2, SEA_LEVEL - 2, 0)).toBe(0);
    expect(SMELTING.some((s) => s.input === TB.WET_SPONGE && s.result === TB.SPONGE)).toBe(true);
    expect(SMELTING.some((s) => s.input === I.RAW_SALMON && s.result === I.COOKED_SALMON)).toBe(true);
  });

  it('stacks sea pickles four to a block, each one brighter, and gives them all back', () => {
    for (let n = 1; n <= 4; n++) { expect(LIGHT_EMIT[TB.SEA_PICKLE + n - 1]).toBe(3 + n * 3); expect(isSeaPickle(TB.SEA_PICKLE + n - 1)).toBe(true); expect(isWaterPlant(TB.SEA_PICKLE + n - 1)).toBe(true); expect(BLOCKS[TB.SEA_PICKLE + n - 1].drops).toEqual([{ item: TB.SEA_PICKLE, min: n, max: n }]); }
    const w = sea();
    const p = w.add('ann', 2.5, 31, 1.5);
    p.mode = 'creative';
    w.hold(p, TB.SEA_PICKLE);
    expect(w.sim.place(p, 2, 29, 0, 0, 1, 0)).toBe(true);
    for (let n = 2; n <= 4; n++) { expect(w.sim.place(p, 2, 30, 0, 0, 1, 0)).toBe(true); expect(blockId(w.get(2, 30, 0))).toBe(TB.SEA_PICKLE + n - 1); }
    expect(w.sim.place(p, 2, 30, 0, 1, 0, 0)).toBe(true);
    expect(blockId(w.get(2, 30, 0))).toBe(TB.SEA_PICKLE_4);
    const dry = w.add('bob', -5.5, SEA_LEVEL + 1, 1.5, false);
    dry.mode = 'creative';
    w.hold(dry, TB.SEA_PICKLE);
    expect(w.sim.place(dry, -5, SEA_LEVEL, 0, 0, 1, 0)).toBe(false);
  });

  it('grows tall seagrass from bone meal and breaks back into water', () => {
    const w = sea();
    w.add('ann', 2.5, 31, 1.5);
    w.set(2, 30, 0, B.SEAGRASS);
    expect(w.sim.applyBoneMeal(2, 30, 0)).toBe(true);
    expect(blockId(w.get(2, 30, 0))).toBe(TB.TALL_SEAGRASS);
    expect(blockMeta(w.get(2, 31, 0)) & DOUBLE_UPPER).toBe(DOUBLE_UPPER);
    expect(isDoublePlant(TB.TALL_SEAGRASS)).toBe(true);
    expect(isWaterPlant(TB.TALL_SEAGRASS)).toBe(true);
    w.sim.setBlock(2, 30, 0, 0);
    expect(blockId(w.get(2, 30, 0))).toBe(B.WATER);
  });

  it('powers a conduit from its prismarine frame and strikes monsters when the frame is full', () => {
    expect(CONDUIT_FRAME.length).toBe(CONDUIT_FULL);
    expect(conduitRange(15)).toBe(0); expect(conduitRange(16)).toBe(32); expect(conduitRange(42)).toBe(96);
    const w = sea();
    const p = w.add('ann', 14.5, 44, 0.5);
    p.air = 100;
    w.set(8, 44, 0, makeBlock(TB.CONDUIT));
    w.sim.conduits.set('8,44,0', [8, 44, 0]);
    w.ticks(45);
    expect(p.conduitT ?? 0).toBe(0);
    expect(p.air).toBeLessThan(100);
    CONDUIT_FRAME.slice(0, 16).forEach(([dx, dy, dz]) => w.set(8 + dx, 44 + dy, dz, makeBlock(NB.PRISMARINE)));
    w.ticks(45);
    expect(p.conduitT ?? 0).toBeGreaterThan(0);
    expect(w.effects(p, 'conduit').length).toBe(1);
    const air = p.air;
    w.ticks(60);
    expect(p.air).toBe(air);
    const z = w.mob('tidewretch', 10.5, 44, 2.5);
    w.ticks(100);
    expect(z.health).toBe(20);
    CONDUIT_FRAME.forEach(([dx, dy, dz]) => w.set(8 + dx, 44 + dy, dz, makeBlock(NB.SEA_LANTERN)));
    w.ticks(100, () => { z.x = 10.5; z.y = 44; z.z = 2.5; });
    expect(z.health).toBeLessThan(20);
    w.set(8, 44, 0, B.WATER);
    w.ticks(30);
    expect(w.sim.conduits.size).toBe(0);
  });

  it('gives ten seconds of breath under a turtle shell and crafts the new gear', () => {
    const w = sea();
    const p = w.add('ann', 5.5, 48, 0.5);
    p.inv.armor[0] = { id: I.TURTLE_HELMET, count: 1 };
    p.flags = 0;
    w.ticks(3);
    expect(p.breathT).toBe(200);
    p.flags = MF.WATER | MF.EYE_WATER;
    p.air = 300;
    w.ticks(150);
    expect(p.air).toBe(300);
    w.ticks(120);
    expect(p.air).toBeLessThan(300);
    expect(getItem(I.TURTLE_HELMET)?.armor).toMatchObject({ slot: 0, points: 2 });
    const out = (id: number) => RECIPES.some((r) => r.result === id);
    expect(out(TB.CONDUIT)).toBe(true);
    expect(out(I.TURTLE_HELMET)).toBe(true);
    expect(out(NB.SEA_LANTERN)).toBe(true);
  });

  it('spreads temple sites thinly and the same way every time', () => {
    let n = 0;
    for (let cx = -70; cx < 70; cx++) for (let cz = -70; cz < 70; cz++) if (templeChunk(4242, cx, cz)) n++;
    expect(n).toBe((140 / TEMPLE_CELL) ** 2);
    const near = templesNear(4242, 100, -300, 2);
    expect(near.length).toBe(25);
    expect(templeChunk(4242, (near[0][0] - 8) / 16, (near[0][1] - 8) / 16)).toBe(true);
    expect(templesNear(4242, 100, -300, 2)).toEqual(near);
  });
});

const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

describe('v77 version', () => {
  it('bumps the game, protocol and generation level for the sea', () => {
    expect(GAME_VERSION.localeCompare('0.77.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(63);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(63);
    expect(TIDE_LEVEL).toBe(DUSK_LEVEL + 1);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(TIDE_LEVEL);
  });
});

describe('v77 worldgen', { timeout: 240000 }, () => {
  it('keeps chunks explored at level 31 exactly as v76 made them', () => {
    const want: Record<string, number> = { classic: 4224994626, truescale: 965352949, continuum: 2213963858 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 31); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('sinks a prismarine temple with an elder guardian, guardians, sponges and a vault holding a heart of the sea', () => {
    const g = new WorldGenerator(4242, null, {});
    const cx = -117, cz = 6;
    expect(templeChunk(4242, cx, cz)).toBe(true);
    expect(templeSpot(4242, Math.floor(cx / TEMPLE_CELL), Math.floor(cz / TEMPLE_CELL))).toEqual([cx, cz]);
    const fresh = g.generate(cx, cz, TIDE_LEVEL), old = g.generate(cx, cz, DUSK_LEVEL);
    const count = (blocks: ArrayLike<number>, ok: (id: number) => boolean) => { let n = 0; for (let i = 0; i < blocks.length; i++) if (ok(bid(blocks[i]))) n++; return n; };
    const pris = (id: number) => id === NB.PRISMARINE || id === NB.PRISMARINE_BRICKS || id === NB.DARK_PRISMARINE || id === NB.SEA_LANTERN;
    expect(count(fresh.blocks, pris)).toBeGreaterThan(600);
    expect(count(old.blocks, pris)).toBe(0);
    expect(count(fresh.blocks, (id) => id === NB.SEA_LANTERN)).toBeGreaterThan(5);
    expect(count(fresh.blocks, (id) => id === TB.WET_SPONGE)).toBeGreaterThan(0);
    expect(count(fresh.blocks, (id) => id === B.GOLD_BLOCK)).toBe(2);
    const mobs = fresh.entities.filter((e) => e.type === 'mob').map((e) => e.mob).sort();
    expect(mobs).toEqual(['elderwarden', 'spinewarden', 'spinewarden', 'spinewarden']);
    for (const e of fresh.entities.filter((m) => m.type === 'mob')) expect(e.y).toBeLessThan(SEA_LEVEL);
    const chest = fresh.entities.find((e) => e.type === 'chest')!;
    expect(chest.items.some((s) => s?.id === I.HEART_OF_THE_SEA)).toBe(true);
    expect(old.entities.some((e) => e.mob === 'elderwarden')).toBe(false);
    expect(fnv(g.generate(cx, cz, TIDE_LEVEL).blocks as ArrayLike<number>, 1)).toBe(fnv(fresh.blocks as ArrayLike<number>, 1));
  });

  it('grows tall seagrass and sea pickles only in fresh ocean chunks', () => {
    const g = new WorldGenerator(4242, null, {});
    let tall = 0, pickles = 0, before = 0;
    for (let cx = -60; cx <= 60 && (tall < 20 || pickles < 3); cx += 3) for (let cz = -60; cz <= 60; cz += 3) {
      const b = g.biomeAt(cx * 16 + 8, cz * 16 + 8).id;
      if (b !== 'warm_ocean' && b !== 'ocean') continue;
      const c = g.generate(cx, cz, TIDE_LEVEL), o = g.generate(cx, cz, DUSK_LEVEL);
      for (let i = 0; i < c.blocks.length; i++) { const id = bid(c.blocks[i]); if (isSeaPickle(id)) pickles++; if (id === TB.TALL_SEAGRASS) tall++; const od = bid(o.blocks[i]); if (isSeaPickle(od) || od === TB.TALL_SEAGRASS) before++; }
    }
    expect(tall).toBeGreaterThanOrEqual(20);
    expect(tall % 2).toBe(0);
    expect(pickles).toBeGreaterThanOrEqual(3);
    expect(before).toBe(0);
  });
});

describe('v77 models and textures', () => {
  it('gives flat fins, gills and tails a real normal on every face so packs do not draw them black', () => {
    for (const s of [[0, 4, 4], [3, 0, 3], [3, 5, 0], [2, 3, 4]] as [number, number, number][]) {
      const n = cubesGeometry([{ o: [-1, -2, 0], s, uv: [0, 0] }], 32, 32).getAttribute('normal').array;
      for (let i = 0; i < n.length; i += 3) expect(Math.abs(n[i]) + Math.abs(n[i + 1]) + Math.abs(n[i + 2])).toBe(1);
    }
  });

  it('has its own model for all fifteen and a pack model for every one whose texture layout is known', () => {
    for (const t of TIDE_TYPES) {
      const parts = tideParts(t, 0);
      expect(parts.length, t).toBeGreaterThan(2);
      expect(new Set(parts.map((q) => q.n)).size, t).toBe(parts.length);
      for (const q of parts) if (q.parent) expect(parts.some((o) => o.n === q.parent), `${t} ${q.n}`).toBe(true);
    }
    expect(tideParts('spinepuff', 2 << TB_PUFF_SHIFT).length).toBeGreaterThan(tideParts('spinepuff', 0).length);
    expect(tideParts('coilshell', 1 << 14).some((q) => q.n === 'saddle')).toBe(true);
    const files = new Set(TIDE_ENTITY_FILES.map(([k]) => k));
    const packed = [...TIDE_TYPES].filter((t) => t !== 'coilshell' && t !== 'rotshell');
    for (const t of packed) {
      expect(VANILLA[t], t).toBeDefined();
      expect(VANILLA[t]!.rig).toBe('tide');
      expect(files.has(tideTexture(t, 0)!), t).toBe(true);
    }
    for (let v = 0; v < 5; v++) expect(files.has(tideTexture('mudgill', v)!)).toBe(true);
    for (let v = 0; v < 3; v++) expect(files.has(tideTexture('bogleaper', v)!)).toBe(true);
    expect(files.has('tropical_b')).toBe(true);
    for (let n = 1; n <= 6; n++) { expect(files.has(`tropical_a_pattern_${n}`)).toBe(true); expect(files.has(`tropical_b_pattern_${n}`)).toBe(true); }
    expect(VANILLA.coilshell).toBeUndefined();
    expect(TIDE_SPECS.spinepuff).toBe(PUFFER_SPECS[0]);
    expect(TROPICAL_B.main).toBe('tropical_b');
    expect(AXOLOTL_SPECS.length).toBe(5);
    expect(FROG_SPECS.length).toBe(3);
    for (const spec of [...Object.values(TIDE_SPECS), TROPICAL_B, ...PUFFER_SPECS]) for (const part of spec!.parts) for (const c of part.cubes) {
      const [w, h, d] = c.s, [u, v] = c.uv, W = spec!.texW ?? 64, H = spec!.texH;
      expect(u + d + w, `${spec!.key} ${part.n}`).toBeLessThanOrEqual(W);
      expect(v + d + h, `${spec!.key} ${part.n}`).toBeLessThanOrEqual(H);
    }
  });

  it('draws a default texture for every new block face and item', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (const id of [TB.SEA_PICKLE, TB.SEA_PICKLE_4, TB.TALL_SEAGRASS, TB.SPONGE, TB.WET_SPONGE, TB.CONDUIT, TB.OCHRE_FROGLIGHT, TB.VERDANT_FROGLIGHT, TB.PEARLESCENT_FROGLIGHT, TB.FROGSPAWN, TB.TURTLE_EGG]) {
      for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key} ${f}`).toBe(true);
    }
    for (const k of ['tall_seagrass_top', 'tall_seagrass_bottom', 'turtle_egg_slightly_cracked', 'turtle_egg_very_cracked']) expect(keys.has(k), k).toBe(true);
    for (const id of [I.RAW_SALMON, I.COOKED_SALMON, I.TROPICAL_FISH, I.PUFFERFISH, I.COD_BUCKET, I.SALMON_BUCKET, I.TROPICAL_FISH_BUCKET, I.PUFFERFISH_BUCKET, I.AXOLOTL_BUCKET, I.TADPOLE_BUCKET, I.TURTLE_SCUTE, I.TURTLE_HELMET, I.NAUTILUS_SHELL, I.HEART_OF_THE_SEA]) {
      const it = getItem(id)!;
      const px = defaultItemTexture(it.texture);
      expect(px, it.key).not.toBeNull();
      let solid = 0;
      for (let i = 3; i < px!.d.length; i += 4) if (px!.d[i] > 0) solid++;
      expect(solid, it.key).toBeGreaterThan(20);
    }
  });
});

describe('Tidewater item ids', () => {
  it('leave every wood, sand and coral block item where it was', () => {
    for (const [name, id] of Object.entries(SB)) {
      const it = getItem(id);
      expect(it?.kind, name).toBe('block');
      expect(it?.key, name).toBe(name.toLowerCase());
    }
    for (const key of ['turtle_scute', 'turtle_helmet', 'nautilus_shell', 'heart_of_the_sea'] as const) {
      const id = I[key.toUpperCase() as 'TURTLE_SCUTE' | 'TURTLE_HELMET' | 'NAUTILUS_SHELL' | 'HEART_OF_THE_SEA'];
      expect(getItem(id)?.key).toBe(key);
      expect(BLOCKS[id], key).toBeUndefined();
    }
  });
});

describe('Tidewater effects on the client', () => {
  const mirror = (w: ReturnType<typeof sea>, p: P, kind: string, n: number, each?: () => void) => {
    let client = 0, seen = 0, granted = false, low = Infinity;
    w.ticks(n, () => {
      const evs = w.effects(p, kind) as { t: number }[];
      for (; seen < evs.length; seen++) { client = evs[seen].t; granted = true; }
      if (granted) low = Math.min(low, client);
      client = Math.max(0, client - 1);
      each?.();
    });
    return { granted, low };
  };

  it("keeps Dolphin's Grace running on the client for as long as the swimmer stays beside the pod", () => {
    const w = sea();
    const p = w.add('ann', 5.5, 50, 0.5);
    const d = w.mob('wavedancer', 7.5, 50, 0.5);
    const r = mirror(w, p, 'grace', 400, () => { d.x = 7.5; d.y = 50; d.z = 0.5; });
    expect(r.granted).toBe(true);
    expect(r.low).toBeGreaterThan(20);
  });

  it('keeps Conduit Power running on the client for as long as the player stays in range', () => {
    const w = sea();
    const p = w.add('ann', 14.5, 44, 0.5);
    w.set(8, 44, 0, makeBlock(TB.CONDUIT));
    w.sim.conduits.set('8,44,0', [8, 44, 0]);
    CONDUIT_FRAME.slice(0, 16).forEach(([dx, dy, dz]) => w.set(8 + dx, 44 + dy, dz, makeBlock(NB.PRISMARINE)));
    const r = mirror(w, p, 'conduit', 700);
    expect(r.granted).toBe(true);
    expect(r.low).toBeGreaterThan(40);
  });

  it('carries the five-minute curse across the network in full', () => {
    expect(effectTicks(FATIGUE_TICKS)).toBe(FATIGUE_TICKS);
    expect(effectTicks(1e9)).toBe(EFFECT_MAX_TICKS);
    expect(effectTicks('nonsense')).toBe(0);
    expect(effectTicks(-5)).toBe(0);
  });
});

describe('Tidewater item icons', () => {
  it('shows turtle eggs and sea pickles as item sprites, with sprites of our own when no pack is loaded', () => {
    for (const key of ['turtle_egg', 'sea_pickle']) {
      expect(SPRITE_BLOCKS).toContain(key);
      const px = defaultItemTexture(key);
      expect(px, key).not.toBeNull();
      let solid = 0;
      for (let i = 3; i < px!.d.length; i += 4) if (px!.d[i] > 0) solid++;
      expect(solid, key).toBeGreaterThan(40);
    }
  });
});
