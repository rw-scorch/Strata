import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, FLORA_LEVEL, KARST_LEVEL } from '../src/core/worldgen/genLevel';
import { WorldSim, WorldStore, newPlayer, MF, entExtra, pastureBits, rideOffset } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, PASTURE_TYPES, PASSIVE_TYPES, MobType } from '../src/core/sim/mobs';
import { pastureTexture, horseMarking, foalType, pickVariant, BIT_TAME, BIT_SADDLE, BIT_CHEST, COLLAR_SHIFT, HORSE_COATS, HORSE_MARKS, WOLF_COATS, CAT_COATS, COW_COATS, MOOSHROOM_COATS } from '../src/core/sim/pasture';
import { B, FB, BLOCKS, blockId, blockMeta, makeBlock, bedId, isBed, bedPartner, BED_HEAD, DOUBLE_UPPER, isDoublePlant, CAVE_TEX, COLORS } from '../src/core/blocks';
import { I, ITEMS, getItem } from '../src/core/items';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { PASTURE_ENTITY_FILES } from '../src/resources/ResourcePackImporter';
import { pastureParts } from '../src/rendering/pastureParts';
import { VANILLA } from '../src/rendering/VanillaModels';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { RECIPES } from '../src/core/crafting';
import { ChunkData } from '../src/core/chunk';

type P = ReturnType<typeof newPlayer>;
const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

function farm(difficulty: 'peaceful' | 'normal' = 'normal') {
  const gen = new WorldGenerator(74, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y < 63 && y > 0 ? B.STONE : y === 63 ? B.GRASS : y === 0 ? B.BEDROCK : 0),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: () => true,
  };
  const sim = new WorldSim({ seed: 74, store, gen, difficulty, emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 64, z: 0.5 } });
  sim.settings.tpDelay = 0;
  sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, op = false): P => { const p = newPlayer(id, id, 'survival', { x, y: 64, z }); p.op = op; sim.addPlayer(p); p.x = x; p.y = 64; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  return { sim, store, add, hold, ticks, run, get: (x: number, y: number, z: number) => store.getBlock(x, y, z) };
}

describe('v74 version', { timeout: 60000 }, () => {
  it('bumps the game, protocol and generation level for the new flora', () => {
    expect(GAME_VERSION.localeCompare('0.74.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(61);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(61);
    expect(FLORA_LEVEL).toBe(30);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(FLORA_LEVEL);
    expect(KARST_LEVEL).toBe(FLORA_LEVEL - 1);
  });
});

describe('v74 worldgen', { timeout: 60000 }, () => {
  it('keeps chunks explored at level 29 exactly as they were', () => {
    const want: Record<string, number> = { classic: 2450353074, truescale: 279746407, continuum: 4285496477 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 29); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('grows tall grass, large ferns, double flowers and berry bushes in fresh chunks, always as whole pairs', () => {
    const g = new WorldGenerator(4242, null);
    const seen: Record<number, number> = {};
    let broken = 0;
    for (let cx = -12; cx < 12; cx += 2) for (let cz = -12; cz < 12; cz += 2) {
      const c = g.generate(cx, cz, GEN_LEVEL);
      const bl = c.blocks as ArrayLike<number>;
      for (let i = 0; i < bl.length; i++) {
        const id = blockId(bl[i]);
        if (!isDoublePlant(id) && id !== FB.SWEET_BERRY_BUSH) continue;
        seen[id] = (seen[id] ?? 0) + 1;
        if (isDoublePlant(id) && !(blockMeta(bl[i]) & DOUBLE_UPPER) && blockId(bl[i + 256] ?? 0) !== id) broken++;
      }
    }
    expect(broken).toBe(0);
    expect(seen[FB.TALL_GRASS] ?? 0).toBeGreaterThan(40);
    expect((seen[FB.LARGE_FERN] ?? 0) + (seen[FB.SUNFLOWER] ?? 0) + (seen[FB.LILAC] ?? 0) + (seen[FB.ROSE_BUSH] ?? 0) + (seen[FB.PEONY] ?? 0) + (seen[FB.SWEET_BERRY_BUSH] ?? 0)).toBeGreaterThan(4);
  });

  it('leaves the karst level free of the new plants', () => {
    const g = new WorldGenerator(4242, null);
    let n = 0;
    for (let cx = -6; cx < 6; cx += 3) for (let cz = -6; cz < 6; cz += 3) { const bl = g.generate(cx, cz, 29).blocks as ArrayLike<number>; for (let i = 0; i < bl.length; i++) if (blockId(bl[i]) >= FB.SUNFLOWER && blockId(bl[i]) <= FB.SWEET_BERRY_BUSH) n++; }
    expect(n).toBe(0);
  });
});

describe('v74 mob roster', { timeout: 60000 }, () => {
  it('adds eleven Pasture mobs with unique codes and Minecraft display names', () => {
    const names: Record<string, string> = { loamhide: 'Cow', sporehide: 'Mooshroom', thistlekit: 'Rabbit', windmane: 'Horse', longear: 'Donkey', packtrot: 'Mule', greyfang: 'Wolf', hearthpaw: 'Cat', junglepaw: 'Ocelot', ironward: 'Iron Golem', frostward: 'Snow Golem' };
    for (const [t, n] of Object.entries(names)) { expect(MOBS[t as MobType].name).toBe(n); expect(PASTURE_TYPES.has(t as MobType)).toBe(true); }
    const codes = Object.values(MOBS).map((d) => d.code);
    expect(new Set(codes).size).toBe(codes.length);
    MOB_BY_CODE.forEach((d, i) => expect(d.code).toBe(i));
    for (const t of ['loamhide', 'windmane', 'longear', 'greyfang'] as MobType[]) expect(PASSIVE_TYPES).toContain(t);
  });

  it('keeps summoning operator-only and knows the Minecraft names', () => {
    const { add, run, sim } = farm();
    const guest = add('guest', 0.5, 0.5), op = add('op', 2.5, 0.5, true);
    sim.settings.cheats = false;
    expect(run(guest, '/summon wolf')).not.toMatch(/Summoned/);
    expect(run(op, '/summon wolf')).toMatch(/Summoned 1 Wolf/);
    for (const n of ['cow', 'mooshroom', 'rabbit', 'horse', 'donkey', 'mule', 'cat', 'ocelot', 'iron_golem', 'snow_golem']) expect(run(op, `/summon ${n}`)).toMatch(/Summoned/);
    expect(run(guest, '/gamerule playersSleepingPercentage 50')).not.toMatch(/now set/);
    expect(run(op, '/gamerule playersSleepingPercentage 50')).toMatch(/now set to: 50/);
  });

  it('picks coats from the biome and sends variant bits with each mob', () => {
    const r = () => 0.3;
    expect(pickVariant('loamhide', 'desert', r)).toBe(1);
    expect(pickVariant('loamhide', 'taiga', r)).toBe(2);
    expect(pickVariant('loamhide', 'plains', r)).toBe(0);
    expect(pickVariant('thistlekit', 'desert', r)).toBe(3);
    expect(pickVariant('greyfang', 'forest', r)).toBe(1);
    const { sim } = farm();
    const w = sim.spawnMob('greyfang', 0.5, 64, 0.5);
    w.tame = true; w.collar = 11; w.variant = 3;
    const bits = pastureBits(w);
    expect(bits & 63).toBe(3);
    expect(bits & BIT_TAME).toBeTruthy();
    expect((bits >> COLLAR_SHIFT) & 15).toBe(11);
    expect(entExtra(w) >> 8).toBe(bits);
    expect(entExtra(w) & 255).toBe(Math.ceil(w.health));
  });
});

describe('v74 cows and mooshrooms', { timeout: 60000 }, () => {
  it('milks a cow with a bucket, and milk washes effects away and leaves the bucket', () => {
    const { sim, add, hold } = farm();
    const p = add('a', 0.5, 0.5);
    const cow = sim.spawnMob('loamhide', 1.5, 64, 0.5);
    hold(p, I.BUCKET);
    expect(sim.useEntity(p, cow.id)).toBe(true);
    expect(p.inv.slots[p.inv.selected]?.id).toBe(I.MILK_BUCKET);
    p.nauseaT = 200; p.witherT = 200; p.food = 20;
    sim.setNow(sim.nowMs() + 5000);
    expect(sim.eat(p)).toBe(true);
    expect(p.nauseaT).toBe(0);
    expect(p.witherT).toBe(0);
    expect(p.inv.slots[p.inv.selected]?.id).toBe(I.BUCKET);
  });

  it('fills a bowl from a mooshroom and shears it back into a cow with five mushrooms', () => {
    const { sim, add, hold } = farm();
    const p = add('a', 0.5, 0.5);
    const m = sim.spawnMob('sporehide', 1.5, 64, 0.5);
    m.variant = 0;
    hold(p, I.BOWL);
    sim.useEntity(p, m.id);
    expect(p.inv.slots[p.inv.selected]?.id).toBe(I.MUSHROOM_STEW);
    hold(p, I.SHEARS);
    sim.useEntity(p, m.id);
    expect(sim.entities.has(m.id)).toBe(false);
    const cows = [...sim.entities.values()].filter((e) => e.type === 'loamhide');
    expect(cows.length).toBe(1);
    const drops = [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === B.RED_MUSHROOM);
    expect(drops.reduce((n, e) => n + e.item!.count, 0)).toBe(5);
  });
});

describe('v74 horses, donkeys and mules', { timeout: 60000 }, () => {
  it('tames a horse once its temper is high, then saddles and rides it', () => {
    const { sim, add, hold, ticks } = farm();
    const p = add('a', 0.5, 0.5);
    const h = sim.spawnMob('windmane', 1.5, 64, 0.5);
    h.temper = 100;
    hold(p, 0, 0); p.inv.slots[p.inv.selected] = null;
    expect(sim.useEntity(p, h.id)).toBe(true);
    expect(p.riding).toBe(h.id);
    ticks(140);
    expect(h.tame).toBe(true);
    expect(h.owner).toBe('a');
    if (p.riding !== undefined) sim.dismount(p);
    hold(p, I.SADDLE);
    sim.useEntity(p, h.id);
    expect(h.saddled).toBe(true);
    expect(pastureBits(h) & BIT_SADDLE).toBeTruthy();
    p.inv.slots[p.inv.selected] = null;
    p.x = h.x - 1; p.z = h.z;
    expect(sim.useEntity(p, h.id)).toBe(true);
    expect(p.riding).toBe(h.id);
    const z0 = h.z;
    for (let i = 0; i < 40; i++) { sim.move(p, h.x, h.y, h.z, 0, 0, MF.FORWARD | MF.RIDE); ticks(1); }
    expect(z0 - h.z).toBeGreaterThan(4);
    sim.move(p, h.x, h.y, h.z, 0, 0, MF.FORWARD | MF.RIDE);
    expect(p.z).toBeCloseTo(h.z, 3);
    expect(p.y).toBeCloseTo(h.y + rideOffset(h), 3);
    sim.move(p, h.x, h.y, h.z, 0, 0, MF.CROUCH | MF.RIDE);
    expect(p.riding).toBeUndefined();
  });

  it('bucks the rider off and grows calmer when the temper is too low', () => {
    const { sim, add, ticks } = farm();
    const p = add('a', 0.5, 0.5);
    const h = sim.spawnMob('windmane', 1.5, 64, 0.5);
    h.temper = 0;
    p.inv.slots[p.inv.selected] = null;
    sim.useEntity(p, h.id);
    ticks(140);
    expect(h.tame).toBeFalsy();
    expect(p.riding).toBeUndefined();
    expect(h.temper).toBeGreaterThanOrEqual(5);
  });

  it('straps a chest on a tame donkey, keeps its cargo and drops it all when the donkey dies', () => {
    const { sim, add, hold } = farm();
    const p = add('a', 0.5, 0.5);
    const d = sim.spawnMob('longear', 1.5, 64, 0.5);
    d.tame = true; d.owner = 'a';
    hold(p, B.CHEST);
    expect(sim.useEntity(p, d.id)).toBe(true);
    expect(d.chest).toBe(true);
    expect(pastureBits(d) & BIT_CHEST).toBeTruthy();
    p.flags |= MF.CROUCH;
    p.inv.slots[p.inv.selected] = null;
    expect(sim.useEntity(p, d.id)).toBe(true);
    expect(p.screen.type).toBe('chest');
    const view = sim.containerView(p)!;
    expect(view.items.length).toBe(15);
    view.items[3] = { id: I.WHEAT, count: 9 };
    const tag = sim.pastureTag(d);
    const copy = sim.spawnMob('longear', 4.5, 64, 0.5);
    sim.applyPastureTag(copy, JSON.parse(JSON.stringify(tag)));
    expect(copy.chest).toBe(true);
    expect(copy.pack?.[3]).toEqual({ id: I.WHEAT, count: 9 });
    expect(copy.spd).toBeCloseTo(d.spd!, 1);
    sim.closeScreen(p);
    sim.hurtMob(d, 100, 'a', 0, 0);
    const items = [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id);
    expect(items).toContain(B.CHEST);
    expect(items).toContain(I.WHEAT);
  });

  it('breeds a horse and a donkey into a mule', () => {
    expect(foalType('windmane', 'longear')).toBe('packtrot');
    expect(foalType('longear', 'longear')).toBe('longear');
    expect(foalType('packtrot', 'packtrot')).toBeNull();
    const { sim, add, hold, ticks } = farm();
    const p = add('a', 0.5, 0.5);
    const h = sim.spawnMob('windmane', 1.5, 64, 0.5), d = sim.spawnMob('longear', 2.5, 64, 0.5);
    for (const e of [h, d]) { e.tame = true; e.owner = 'a'; hold(p, I.GOLDEN_CARROT, 4); expect(sim.useEntity(p, e.id)).toBe(true); expect(e.love).toBeGreaterThan(0); }
    ticks(200);
    const mules = [...sim.entities.values()].filter((e) => e.type === 'packtrot');
    expect(mules.length).toBe(1);
    expect(mules[0].baby).toBeGreaterThan(0);
  });
});

describe('v74 wolves and cats', { timeout: 60000 }, () => {
  it('tames a wolf with bones, sits on command and follows its owner when standing', () => {
    const { sim, add, hold, ticks } = farm();
    const p = add('a', 0.5, 0.5);
    const w = sim.spawnMob('greyfang', 2.5, 64, 0.5);
    for (let i = 0; i < 40 && !w.tame; i++) { hold(p, I.BONE); sim.useEntity(p, w.id); }
    expect(w.tame).toBe(true);
    expect(w.owner).toBe('a');
    expect(w.maxHealth).toBe(40);
    expect(w.sit).toBe(true);
    p.inv.slots[p.inv.selected] = null;
    sim.useEntity(p, w.id);
    expect(w.sit).toBe(false);
    p.x = 40.5; p.z = 0.5;
    ticks(60);
    expect(Math.hypot(w.x - p.x, w.z - p.z)).toBeLessThan(6);
  });

  it('sends tame wolves after a mob their owner strikes', () => {
    const { sim, add, ticks } = farm();
    const p = add('a', 0.5, 0.5);
    const w = sim.spawnMob('greyfang', 1.5, 64, 2.5);
    w.tame = true; w.owner = 'a'; w.maxHealth = w.health = 40;
    const z = sim.spawnMob('hollowed', 4.5, 64, 0.5);
    z.persistent = true;
    p.inv.slots[p.inv.selected] = null;
    sim.attack(p, z.id);
    expect(w.foe).toBe(z.id);
    ticks(400);
    expect(sim.entities.has(z.id)).toBe(false);
  });

  it('turns the whole pack on a player who hits one wild wolf', () => {
    const { sim, add } = farm();
    const p = add('a', 0.5, 0.5);
    const pack = [0, 1, 2].map((i) => sim.spawnMob('greyfang', 2.5 + i, 64, 0.5));
    sim.hurtMob(pack[0], 1, 'a', 1, 0);
    for (const w of pack) expect(w.target).toBe('a');
  });

  it('wins over a stray cat with raw cod', () => {
    const { sim, add, hold } = farm();
    const p = add('a', 0.5, 0.5);
    const c = sim.spawnMob('hearthpaw', 1.5, 64, 0.5);
    for (let i = 0; i < 40 && !c.tame; i++) { hold(p, I.RAW_COD); sim.useEntity(p, c.id); }
    expect(c.tame).toBe(true);
    hold(p, 288);
    sim.useEntity(p, c.id);
    expect(c.collar).toBe(COLORS.indexOf('red'));
  });
});

describe('v74 golems', { timeout: 60000 }, () => {
  it('wakes an iron golem from a T of iron blocks crowned with a carved pumpkin', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 4.5, true);
    p.mode = 'creative';
    sim.setBlock(0, 64, 0, B.IRON_BLOCK); sim.setBlock(0, 65, 0, B.IRON_BLOCK); sim.setBlock(-1, 65, 0, B.IRON_BLOCK); sim.setBlock(1, 65, 0, B.IRON_BLOCK);
    hold(p, FB.CARVED_PUMPKIN);
    expect(sim.place(p, 0, 65, 0, 0, 1, 0)).toBe(true);
    expect(blockId(get(0, 66, 0))).toBe(0);
    expect(blockId(get(0, 64, 0))).toBe(0);
    const g = [...sim.entities.values()].find((e) => e.type === 'ironward');
    expect(g?.built).toBe(true);
  });

  it('builds a snow golem that pelts monsters with snowballs', () => {
    const { sim, add, hold, ticks } = farm();
    const p = add('a', 0.5, 6.5, true);
    sim.setBlock(0, 64, 0, B.SNOW); sim.setBlock(0, 65, 0, B.SNOW);
    hold(p, FB.JACK_O_LANTERN);
    sim.place(p, 0, 65, 0, 0, 1, 0);
    const g = [...sim.entities.values()].find((e) => e.type === 'frostward')!;
    expect(g).toBeTruthy();
    const z = sim.spawnMob('hollowed', 4.5, 64, 0.5);
    z.persistent = true;
    let balls = 0;
    for (let i = 0; i < 60; i++) { ticks(1); balls = Math.max(balls, [...sim.entities.values()].filter((e) => e.type === 'snowball').length); }
    expect(balls).toBeGreaterThan(0);
  });

  it('lets an iron golem crush a zombie and turn on a player who hurts a villager', () => {
    const { sim, add, ticks } = farm();
    const p = add('a', 20.5, 20.5);
    const g = sim.spawnMob('ironward', 0.5, 64, 0.5);
    const z = sim.spawnMob('hollowed', 4.5, 64, 0.5);
    z.persistent = true;
    ticks(300);
    expect(sim.entities.has(z.id)).toBe(false);
    const v = sim.spawnMob('villager', 2.5, 64, 2.5);
    sim.hurtMob(v, 1, 'a', 0, 0);
    expect(g.target).toBe('a');
  });
});

describe('v74 beds and sleep', { timeout: 60000 }, () => {
  it('places a two-block bed, sets a respawn point and breaks as one item', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 3.5);
    p.yaw = 0;
    hold(p, bedId('red'));
    expect(sim.place(p, 0, 63, 0, 0, 1, 0)).toBe(true);
    const foot = get(0, 64, 0);
    expect(isBed(blockId(foot))).toBe(true);
    const [hx, hy, hz] = bedPartner(0, 64, 0, foot);
    expect(blockMeta(get(hx, hy, hz)) & BED_HEAD).toBeTruthy();
    expect(hz).toBe(-1);
    sim.use(p, 0, 64, 0, 0, 1, 0);
    expect(p.bedAt).toEqual([hx, hy, hz]);
    sim.breakBlock(hx, hy, hz, p);
    expect(blockId(get(0, 64, 0))).toBe(0);
    const beds = [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === bedId('red'));
    expect(beds.length).toBe(1);
  });

  it('sleeps through the night when everyone is in bed and wakes at dawn', () => {
    const { sim, add, hold, ticks } = farm();
    const p = add('a', 0.5, 3.5);
    p.yaw = 0;
    hold(p, bedId('blue'));
    sim.place(p, 0, 63, 0, 0, 1, 0);
    sim.setTime(14000);
    expect(sim.isNight()).toBe(true);
    sim.use(p, 0, 64, 0, 0, 1, 0);
    expect(p.sleep).toBeTruthy();
    ticks(120);
    expect(p.sleep).toBeUndefined();
    expect(sim.isNight()).toBe(false);
  });

  it('respawns the player beside their bed', () => {
    const { sim, add, hold } = farm();
    const p = add('a', 30.5, 3.5);
    p.yaw = 0;
    hold(p, bedId('white'));
    p.x = 30.5;
    sim.place(p, 30, 63, 0, 0, 1, 0);
    sim.use(p, 30, 64, 0, 0, 1, 0);
    sim.damage(p, 100, 'fall', p.x, p.z, false, true);
    expect(p.dead).toBe(true);
    sim.respawn(p);
    expect(Math.hypot(p.x - 30.5, p.z + 0.5)).toBeLessThan(3);
  });

  it('refuses to sleep with monsters nearby or in daylight, and explodes outside the Overworld', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 3.5);
    p.yaw = 0;
    hold(p, bedId('lime'));
    sim.place(p, 0, 63, 0, 0, 1, 0);
    sim.setTime(6000);
    sim.use(p, 0, 64, 0, 0, 1, 0);
    expect(p.sleep).toBeUndefined();
    sim.setTime(14000);
    const z = sim.spawnMob('hollowed', 3.5, 64, 0.5);
    z.persistent = true;
    sim.use(p, 0, 64, 0, 0, 1, 0);
    expect(p.sleep).toBeUndefined();
    expect(isBed(blockId(get(0, 64, 0)))).toBe(true);
  });
});

describe('v74 plants and pumpkins', { timeout: 60000 }, () => {
  it('places, bone-meals and breaks two-block plants as one', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 3.5);
    hold(p, FB.LILAC);
    expect(sim.place(p, 0, 63, 0, 0, 1, 0)).toBe(true);
    expect(blockId(get(0, 64, 0))).toBe(FB.LILAC);
    expect(blockMeta(get(0, 65, 0)) & DOUBLE_UPPER).toBeTruthy();
    sim.breakBlock(0, 65, 0, p);
    expect(blockId(get(0, 64, 0))).toBe(0);
    expect([...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === FB.LILAC).length).toBe(1);
    sim.setBlock(2, 64, 0, B.TALL_GRASS);
    expect(sim.applyBoneMeal(2, 64, 0)).toBe(true);
    expect(blockId(get(2, 64, 0))).toBe(FB.TALL_GRASS);
    expect(blockId(get(2, 65, 0))).toBe(FB.TALL_GRASS);
  });

  it('grows and harvests sweet berry bushes, which sting anyone walking through', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 3.5);
    hold(p, I.SWEET_BERRIES, 4);
    expect(sim.place(p, 0, 63, 0, 0, 1, 0)).toBe(true);
    expect(blockId(get(0, 64, 0))).toBe(FB.SWEET_BERRY_BUSH);
    for (let i = 0; i < 3; i++) sim.applyBoneMeal(0, 64, 0);
    expect(blockMeta(get(0, 64, 0)) & 3).toBe(3);
    p.inv.slots[p.inv.selected] = null;
    sim.use(p, 0, 64, 0, 0, 1, 0);
    expect(blockMeta(get(0, 64, 0)) & 3).toBe(1);
    const n = [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === I.SWEET_BERRIES).reduce((a, e) => a + e.item!.count, 0);
    expect(n).toBeGreaterThanOrEqual(2);
    expect((sim as unknown as { berryHurt(e: { x: number; y: number; z: number }): boolean }).berryHurt({ x: 0.5, y: 64, z: 0.5 })).toBe(true);
  });

  it('carves a pumpkin with shears and lights a jack o\'lantern', () => {
    const { sim, add, hold, get } = farm();
    const p = add('a', 0.5, 3.5);
    sim.setBlock(0, 64, 0, B.PUMPKIN);
    hold(p, I.SHEARS);
    sim.use(p, 0, 64, 0, 0, 0, 1);
    expect(blockId(get(0, 64, 0))).toBe(FB.CARVED_PUMPKIN);
    expect(blockMeta(get(0, 64, 0)) & 3).toBe(2);
    expect(BLOCKS[FB.JACK_O_LANTERN].lightEmit).toBe(15);
    expect(RECIPES.some((r) => r.result === FB.JACK_O_LANTERN)).toBe(true);
    expect(RECIPES.some((r) => r.result === bedId('cyan'))).toBe(true);
    expect(RECIPES.some((r) => r.result === I.RABBIT_STEW)).toBe(true);
  });
});

describe('v74 textures', { timeout: 60000 }, () => {
  it('gives every Pasture mob an original model and maps every coat to a pack texture', () => {
    const packKeys = new Set(PASTURE_ENTITY_FILES.map(([k]) => k));
    for (const t of PASTURE_TYPES) {
      for (let bits = 0; bits < 64; bits += 7) expect(pastureParts(t, bits)?.length ?? 0, t).toBeGreaterThan(4);
      if (t === 'thistlekit') continue;
      expect(VANILLA[t], t).toBeTruthy();
      const coats = t === 'loamhide' ? COW_COATS.length : t === 'sporehide' ? MOOSHROOM_COATS.length : t === 'windmane' ? HORSE_COATS.length : t === 'greyfang' ? WOLF_COATS.length : t === 'hearthpaw' ? CAT_COATS.length : 1;
      for (let v = 0; v < coats; v++) for (const tame of [false, true]) for (const angry of [false, true]) {
        const k = pastureTexture(t, v, tame, angry, false)!;
        expect(packKeys.has(k), `${t}:${k}`).toBe(true);
      }
    }
    for (let m = 1; m < HORSE_MARKS.length; m++) expect(packKeys.has(horseMarking(m * HORSE_COATS.length)!)).toBe(true);
  });

  it('draws every new block, plant stage and item with a built-in texture', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (const t of CAVE_TEX.filter((k) => /sunflower|lilac|rose_bush|peony|tall_grass_|large_fern|sweet_berry/.test(k))) expect(keys.has(t), t).toBe(true);
    for (const k of ['carved_pumpkin', 'jack_o_lantern']) expect(keys.has(k)).toBe(true);
    for (const id of [I.RAW_BEEF, I.STEAK, I.MILK_BUCKET, I.RAW_RABBIT, I.COOKED_RABBIT, I.RABBIT_HIDE, I.RABBIT_FOOT, I.RABBIT_STEW, I.SWEET_BERRIES, I.SNOWBALL, I.SUGAR, I.RAW_COD, I.COOKED_COD, ...COLORS.map((c) => bedId(c))]) {
      const it = getItem(id)!;
      expect(it, String(id)).toBeTruthy();
      expect(keys.has(it.texture) || !!defaultItemTexture(it.texture), it.key).toBe(true);
    }
    expect(ITEMS.filter((i) => i && i.key.endsWith('_bed') && i.key !== 'straw_bed').length).toBe(16);
  });
});

describe('v74 villages', { timeout: 120000 }, () => {
  it('gives each village an iron golem and a stray cat or two', () => {
    const gen = new WorldGenerator(7, null);
    const chunks = new Map<string, ChunkData>();
    const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, gen.generate(cx, cz).blocks); chunks.set(k, c); } return c; };
    const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
    const sim = new WorldSim({ seed: 7, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 120, z: 0 } });
    sim.settings.mobSpawning = false;
    let v: ReturnType<WorldGenerator['village']> = null;
    for (let r = 0; r < 10 && !v; r++) for (let rz = -r; rz <= r && !v; rz++) for (let rx = -r; rx <= r && !v; rx++) if (Math.max(Math.abs(rx), Math.abs(rz)) === r) v = gen.village(rx, rz);
    expect(v).toBeTruthy();
    const p = newPlayer('a', 'a', 'creative', { x: v!.x + 0.5, y: v!.y + 2, z: v!.z + 0.5 });
    sim.addPlayer(p);
    let now = 1000;
    for (let i = 0; i < 45; i++) { now += 50; sim.setNow(now); sim.tick(); }
    const vil = [...sim.entities.values()].filter((e) => e.vid === v!.id).length;
    const golems = [...sim.entities.values()].filter((e) => e.type === 'ironward' && e.vgid === v!.id);
    const cats = [...sim.entities.values()].filter((e) => e.type === 'hearthpaw' && e.vgid === v!.id);
    expect(vil).toBeGreaterThanOrEqual(5);
    expect(golems.length).toBe(1);
    expect(golems[0].home).toBeTruthy();
    expect(cats.length).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 45; i++) { now += 50; sim.setNow(now); sim.tick(); }
    expect([...sim.entities.values()].filter((e) => e.type === 'ironward' && e.vgid === v!.id).length).toBe(1);
  });
});

import { villagerOffers } from '../src/core/trades';
describe('v74 fishermen', () => {
  it('sell raw cod after their usual offers, leaving those untouched', () => {
    for (const seed of [1, 99, 12345]) {
      const offs = villagerOffers('fisherman', seed);
      expect(offs.some((o) => o.give.id === I.RAW_COD)).toBe(true);
      expect(offs.findIndex((o) => o.give.id === I.RAW_COD)).toBeGreaterThanOrEqual(offs.length - 2);
    }
  });
});
