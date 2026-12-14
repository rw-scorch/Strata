import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 120000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, illagerBits, MF, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, ILLAGERS, RAIDERS, MobType } from '../src/core/sim/mobs';
import {
  wavesFor, waveSpawns, encodeRaid, decodeRaid, raidTitle, heroCost, BANNER_PATTERNS, OMINOUS_LAYERS, SHERDS, sherdId, digLoot, DIG_LOOT, BRUSH_STROKES,
  IB_CAPTAIN, IB_RIDDEN, BAD_OMEN_TICKS, RAID_OMEN_TICKS, HERO_TICKS, PATROL_AFTER, illagerTexture,
} from '../src/core/sim/raid';
import { B, RB, BLOCKS, blockId, blockMeta, makeBlock, emitOf, candleId, candleCakeId, isCandle, bid, COLORS } from '../src/core/blocks';
import { I, getItem, bannerItem, dyeId } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { villagerOffers } from '../src/core/trades';
import { craftResult, validStack, sameKind, cloneStack, emptyInv } from '../src/core/inventory';
import { loomResult, loomPatterns } from '../src/core/loom';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, RAID_LEVEL, WILD_LEVEL } from '../src/core/worldgen/genLevel';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;
const VID = '-1,-2', VX = -105, VZ = -572;

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal', ox = 0, oz = 0) {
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
  const sim = new WorldSim({ seed: 79, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: ox + 0.5, y: GROUND + 1, z: oz + 0.5 } });
  sim.settings.tpDelay = 0;
  sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  { const watch = newPlayer('watch', 'watch', 'creative', { x: ox + 0.5, y: GROUND + 1, z: oz + 30.5 }); sim.addPlayer(watch); watch.x = ox + 0.5; watch.y = GROUND + 1; watch.z = oz + 30.5; watch.flags = MF.FLY; }
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival'): P => { const p = newPlayer(id, id, mode, { x, y: GROUND + 1, z }); sim.addPlayer(p); p.x = x; p.y = GROUND + 1; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1, extra: Partial<{ tv: number; bp: number[]; sh: number[] }> = {}) => { p.inv.slots[p.inv.selected] = { id, count, ...extra }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const stacks = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).map((e) => e.item!);
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const fx = (kind: string) => events.filter((e) => e.e === 'particles' && e.k === kind);
  const sounds = (s: string) => events.filter((e) => e.e === 'sound' && e.s === s);
  const effects = (p: P, k: string) => events.filter((e) => e.e === 'effect' && e.p === p && e.k === k);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const count = (p: P, id: number) => p.inv.slots.reduce((n, s) => n + (s && s.id === id ? s.count : 0), 0);
  return { sim, add, hold, ticks, mob, items, stacks, of, fx, sounds, effects, run, count, events, get: store.getBlock, set: store.setBlock };
}

describe('v79 roster and rules', () => {
  it('adds five illagers with unique codes and Minecraft display names', () => {
    const want: [MobType, number, string][] = [['bolthand', 74, 'Pillager'], ['cleaver', 75, 'Vindicator'], ['fangcaller', 76, 'Evoker'], ['hexling', 77, 'Vex'], ['gorehorn', 78, 'Ravager']];
    for (const [t, code, name] of want) { expect(MOBS[t].code).toBe(code); expect(MOBS[t].name).toBe(name); expect(MOB_BY_CODE.find((d) => d.code === code)?.type).toBe(t); expect(MOBS[t].hostile).toBe(true); }
    expect([...ILLAGERS].sort()).toEqual(['bolthand', 'cleaver', 'fangcaller', 'gorehorn', 'hexling']);
    expect(RAIDERS.has('mirehag') && !RAIDERS.has('hexling')).toBe(true);
    expect(MOBS.fangcaller.drops.some((d) => d.item === I.TOTEM)).toBe(true);
    expect(new Set(MOB_BY_CODE.map((d) => d.code)).size).toBe(MOB_BY_CODE.length);
  });

  it('keeps summoning operator-only and knows the Minecraft names', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    w.run(p, '/summon pillager');
    expect(w.of('bolthand').length).toBe(0);
    p.op = true;
    for (const n of ['pillager', 'vindicator', 'evoker', 'vex', 'ravager']) w.run(p, '/summon ' + n);
    for (const t of ['bolthand', 'cleaver', 'fangcaller', 'hexling', 'gorehorn'] as MobType[]) expect(w.of(t).length, t).toBe(1);
  });

  it('lays out raids by difficulty the Minecraft way', () => {
    expect([wavesFor('easy'), wavesFor('normal'), wavesFor('hard')]).toEqual([3, 5, 7]);
    const fixed = () => 0;
    const w1 = waveSpawns(1, 'normal', false, fixed);
    expect(w1.filter((s) => s.type === 'bolthand').length).toBe(4);
    expect(w1.some((s) => s.type === 'gorehorn')).toBe(false);
    const w3 = waveSpawns(3, 'normal', false, fixed);
    expect(w3.find((s) => s.type === 'gorehorn')?.rider).toBe('bolthand');
    const w5 = waveSpawns(5, 'hard', false, fixed);
    expect(w5.some((s) => s.type === 'fangcaller') && w5.find((s) => s.type === 'gorehorn')?.rider === 'cleaver').toBe(true);
    expect(waveSpawns(7, 'hard', false, fixed).filter((s) => s.type === 'gorehorn')[0].rider).toBe('fangcaller');
    expect(waveSpawns(2, 'normal', true, fixed).length).toBeGreaterThan(waveSpawns(2, 'normal', false, fixed).length);
  });

  it('packs the raid bar into one number and prices trades down for heroes', () => {
    for (const [s, w, n, f] of [[0, 3, 5, 0.5], [1, 5, 6, 1], [2, 2, 7, 0]] as const) {
      const d = decodeRaid(encodeRaid(s, w, n, f))!;
      expect([d.state, d.wave, d.waves, d.frac]).toEqual([s, w, n, f]);
    }
    expect(decodeRaid(0)).toBeNull();
    expect(raidTitle({ state: 0, wave: 2, waves: 5 })).toBe('Raid - Wave 2 of 5');
    expect(raidTitle({ state: 1, wave: 5, waves: 5 })).toBe('Raid - Victory');
    expect(heroCost(10, 0)).toBe(10);
    expect(heroCost(10, 1)).toBe(7);
    expect(heroCost(10, 5)).toBeLessThan(heroCost(10, 1));
    expect(heroCost(1, 5)).toBe(1);
  });

  it('packs illager looks below 2^23 for the client', () => {
    const w = world();
    const e = w.mob('bolthand', 3, 3);
    e.captain = true;
    expect(illagerBits(e) & IB_CAPTAIN).toBeTruthy();
    expect(entExtra(e) >> 8).toBe(illagerBits(e));
    expect(entExtra(e)).toBeLessThan(2 ** 23);
    expect(illagerTexture('hexling', 8)).toBe('vex_charging');
  });
});

describe('v79 illagers', () => {
  it('a pillager shoots crossbow bolts at players and at villagers', () => {
    const w = world();
    const p = w.add('ann', 0.5, 10.5);
    const e = w.mob('bolthand', 0.5, 0.5);
    w.ticks(80);
    expect(w.sounds('crossbow.shoot').length).toBeGreaterThan(0);
    expect(p.health).toBeLessThan(20);
    const w2 = world();
    const v = w2.mob('villager', 0.5, 8.5);
    w2.mob('bolthand', 0.5, 0.5);
    w2.ticks(200);
    expect(v.health).toBeLessThan(MOBS.villager.health);
    void e;
  });

  it('a vindicator cuts down villagers and knocks a raised shield aside', () => {
    const w = world();
    const v = w.mob('villager', 2.5, 0.5);
    w.mob('cleaver', 0.5, 0.5);
    w.ticks(100);
    expect(v.health <= 0 || !w.sim.entities.has(v.id)).toBe(true);
    const w2 = world();
    const p = w2.add('bob', 1.5, 0.5);
    w2.hold(p, I.SHIELD);
    p.flags = MF.BLOCK; p.blockAt = 0; p.yaw = Math.PI / 2;
    const c = w2.mob('cleaver', 0.5, 0.5);
    w2.ticks(40, () => { p.flags = MF.BLOCK; c.yaw = -Math.PI / 2; });
    expect((p.shieldCd ?? 0)).toBeGreaterThan(0);
  });

  it('an evoker keeps its distance, calls fangs from the ground and summons vexes', () => {
    const w = world();
    const p = w.add('cara', 0.5, 9.5);
    const ev = w.mob('fangcaller', 0.5, 0.5);
    w.ticks(600);
    expect(w.fx('fangs').length).toBeGreaterThan(0);
    expect(w.sounds('mob.fangcaller.summon').length + w.sounds('mob.fangcaller.cast').length).toBeGreaterThan(1);
    expect(w.of('hexling').length + w.sounds('mob.fangcaller.summon').length).toBeGreaterThan(0);
    expect(p.health).toBeLessThan(20);
    w.sim.hurtMob(ev, 999, p.id, 0, 0);
    expect(w.items(I.TOTEM)).toBe(1);
  });

  it('a vex flies through walls and fades when its time is up', () => {
    const w = world();
    const p = w.add('dan', 0.5, 8.5);
    for (let y = GROUND + 1; y < GROUND + 8; y++) for (let x = -4; x <= 4; x++) w.set(x, y, 4, B.STONE);
    const vx = w.mob('hexling', 0.5, 0.5, GROUND + 2);
    vx.vexEnd = 10 ** 9;
    w.ticks(120);
    expect(p.health).toBeLessThan(20);
    vx.vexEnd = 0;
    w.ticks(600);
    expect(w.sim.entities.has(vx.id)).toBe(false);
  });

  it('a ravager tears through leaves and crops, and roars after a shield stops it', () => {
    const w = world();
    const p = w.add('eve', 6.5, 0.5);
    for (let x = 1; x <= 5; x++) for (let y = GROUND + 1; y <= GROUND + 2; y++) w.set(x, y, 0, B.OAK_LEAVES);
    const r = w.mob('gorehorn', 0.5, 0.5);
    r.target = p.id;
    w.ticks(200);
    let leaves = 0;
    for (let x = 1; x <= 5; x++) for (let y = GROUND + 1; y <= GROUND + 2; y++) if (blockId(w.get(x, y, 0)) === B.OAK_LEAVES) leaves++;
    expect(leaves).toBeLessThan(10);
    const w2 = world();
    const q = w2.add('fay', 1.6, 0.5);
    w2.hold(q, I.SHIELD);
    const rv = w2.mob('gorehorn', 0.5, 0.5);
    w2.ticks(120, () => { q.flags = MF.BLOCK; q.blockAt = 0; q.yaw = Math.PI / 2; });
    expect(w2.sounds('mob.gorehorn.roar').length).toBeGreaterThan(0);
    void r; void p; void rv;
  });

  it('a raid captain drops the ominous banner and a bottle of Bad Omen', () => {
    const w = world();
    const p = w.add('gil', 5.5, 5.5);
    const c = w.mob('bolthand', 0.5, 0.5);
    c.captain = true;
    w.sim.hurtMob(c, 999, p.id, 0, 0);
    expect(w.items(I.OMINOUS_BANNER)).toBe(1);
    const bottle = w.stacks(I.OMINOUS_BOTTLE)[0];
    expect(bottle.tv).toBeGreaterThanOrEqual(1);
    expect(bottle.tv).toBeLessThanOrEqual(5);
    const plain = w.mob('bolthand', 2.5, 0.5);
    w.sim.hurtMob(plain, 999, p.id, 0, 0);
    expect(w.items(I.OMINOUS_BOTTLE)).toBe(1);
  });

  it('pillagers gather at outposts and patrols march out once the world is old enough', () => {
    const w = world('normal', 860, 248);
    w.sim.settings.mobSpawning = true;
    w.add('hal', 880.5, 270.5, 'creative');
    w.ticks(2400);
    const guards = w.of('bolthand').filter((e) => e.outpost === 'pillager_outpost:1,0');
    expect(guards.length).toBeGreaterThan(0);
    expect(guards.every((e) => Math.hypot(e.x - 860, e.z - 248) < 20)).toBe(true);
    const w2 = world();
    w2.sim.settings.mobSpawning = true;
    w2.add('ivy', 0.5, 0.5);
    w2.sim.time = PATROL_AFTER + 1000;
    const sim = w2.sim as unknown as { tickCount: number; patrolNext: number; tickIllagerSpawns(): void };
    for (let i = 0; i < 80 && !w2.of('bolthand').length; i++) { sim.tickCount = 211 + 600 * (i + 1); sim.patrolNext = 0; sim.tickIllagerSpawns(); }
    const lead = w2.of('bolthand').find((e) => e.captain);
    expect(lead).toBeTruthy();
    expect(w2.of('bolthand').filter((e) => e.leader === lead!.id).length + w2.of('cleaver').length).toBeGreaterThan(0);
  });
});

describe('v79 raids', () => {
  const village = (w: ReturnType<typeof world>, n: number) => {
    const out: Entity[] = [];
    for (let i = 0; i < n; i++) { const v = w.mob('villager', VX + i, VZ); v.vid = VID; v.prof = 0; v.flags = 1 << 9; out.push(v); }
    return out;
  };

  it('Bad Omen turns into a raid when you walk into a village, and a lost village ends it', () => {
    const w = world('normal', VX, VZ);
    const p = w.add('jo', VX - 200, VZ);
    w.hold(p, I.OMINOUS_BOTTLE, 1, { tv: 2 });
    p.food = 20;
    expect(w.sim.eat(p)).toBe(true);
    expect(p.omenT).toBe(BAD_OMEN_TICKS);
    expect(p.omenLvl).toBe(2);
    expect(w.effects(p, 'bad_omen2').length).toBe(1);
    w.ticks(40);
    expect(w.sim.raids.size).toBe(0);
    p.x = VX + 0.5; p.z = VZ + 0.5;
    w.ticks(40);
    expect(p.raidOmenT).toBeGreaterThan(RAID_OMEN_TICKS - 40);
    w.ticks(RAID_OMEN_TICKS + 360);
    expect(w.sim.raids.size).toBe(1);
    const r = [...w.sim.raids.values()][0];
    expect(r.level).toBe(2);
    expect(r.bonus).toBe(true);
    expect(w.of('bolthand').length).toBeGreaterThanOrEqual(4);
    expect(w.of('bolthand').some((e) => e.captain)).toBe(true);
    expect(w.events.some((e) => e.e === 'effect' && e.k === 'raid' && e.t > 0)).toBe(true);
    for (const v of w.of('villager')) w.sim.hurtMob(v, 999, null, 0, 0);
    w.ticks(80);
    expect(w.of('villager').length).toBe(0);
    expect(r.state).toBe(2);
    expect(w.of('bolthand').some((e) => (e.celebrate ?? 0) > 0)).toBe(true);
  });

  it('beating every wave makes you a Hero of the Village with cheaper trades', () => {
    const w = world('easy', VX, VZ);
    village(w, 3);
    const p = w.add('kim', VX + 3.5, VZ + 3.5);
    const r = w.sim.startRaid(p, VID, 1)!;
    expect(r.waves).toBe(3);
    let waves = 0;
    for (let i = 0; i < 4000 && r.state === 0; i++) {
      w.ticks(1);
      if (r.mobs.length) { waves = Math.max(waves, r.wave); for (const id of [...r.mobs]) { const m = w.sim.entities.get(id); if (m) w.sim.hurtMob(m, 999, p.id, 0, 0); } }
      for (const v of w.of('villager')) v.health = 20;
    }
    expect(waves).toBe(3);
    expect(r.state).toBe(1);
    expect(p.heroT).toBeGreaterThan(HERO_TICKS - 40);
    expect(w.effects(p, 'hero1').length).toBe(1);
    const v = w.of('villager')[0];
    v.tseed = 7; v.prof = 0; v.vxp = 0;
    w.sim.openScreen(p, 'trade', 0, 0, 0);
    p.screen.type = 'trade';
    v.tradeWith = p.id;
    const of = villagerOffers('farmer', 7, (w.sim as unknown as { gen: WorldGenerator }).gen.era)[0];
    const cheap = heroCost(of.cost[0].count, 1);
    expect(cheap).toBeLessThan(of.cost[0].count);
    for (let i = 0; i < 9; i++) p.inv.slots[i] = null;
    p.inv.slots[1] = { id: of.cost[0].id, count: cheap };
    v.x = p.x; v.z = p.z;
    expect(w.sim.trade(p, v.id, 0)).toBe(true);
    expect(w.count(p, of.cost[0].id)).toBe(0);
    expect(w.count(p, I.EMERALD)).toBe(1);
  });
});

describe('v79 blocks and items', () => {
  it('registers candles, cakes, banners, pots, suspicious blocks and the new items', () => {
    expect(BLOCKS[RB.CANDLE].key).toBe('candle');
    for (const c of COLORS) { expect(BLOCKS[candleId(c)].key).toBe(`${c}_candle`); expect(getItem(bannerItem(c))!.key).toBe(`${c}_banner`); }
    expect(BLOCKS[RB.DECORATED_POT].name).toBe('Decorated Pot');
    expect(BLOCKS[RB.SUSPICIOUS_SAND].name).toBe('Suspicious Sand');
    expect(BLOCKS[RB.SUSPICIOUS_GRAVEL].name).toBe('Suspicious Gravel');
    for (const id of [I.BRUSH, I.OMINOUS_BOTTLE, I.OMINOUS_BANNER, 985, 986, 987]) expect(getItem(id), String(id)).toBeTruthy();
    for (const s of SHERDS) expect(getItem(sherdId(s))!.key).toBe(`${s}_pottery_sherd`);
    expect(getItem(I.BRUSH)!.durability).toBe(64);
  });

  it('stacks up to four candles, lights them for more light and snuffs them out', () => {
    const w = world();
    const p = w.add('lee', 0.5, 2.5, 'creative');
    w.hold(p, RB.CANDLE, 8);
    w.sim.place(p, 0, GROUND, 0, 0, 1, 0);
    for (let i = 0; i < 4; i++) w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(RB.CANDLE);
    expect((blockMeta(w.get(0, GROUND + 1, 0)) & 3) + 1).toBe(4);
    expect(emitOf(w.get(0, GROUND + 1, 0))).toBe(0);
    w.hold(p, I.FLINT_AND_STEEL);
    w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(emitOf(w.get(0, GROUND + 1, 0))).toBe(12);
    p.inv.slots[p.inv.selected] = null;
    w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(emitOf(w.get(0, GROUND + 1, 0))).toBe(0);
    const q = w.add('max', 4.5, 2.5);
    w.sim.breakBlock(0, GROUND + 1, 0, q);
    expect(w.items(RB.CANDLE)).toBe(4);
  });

  it('puts a candle on an uneaten cake and gives it back when you take a slice', () => {
    const w = world();
    const p = w.add('ned', 0.5, 2.5);
    p.food = 10;
    w.set(0, GROUND + 1, 0, makeBlock(B.CAKE, 0));
    w.hold(p, candleId('red'), 2);
    w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(candleCakeId('red'));
    p.inv.slots[p.inv.selected] = null;
    w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(B.CAKE);
    expect(blockMeta(w.get(0, GROUND + 1, 0)) & 7).toBe(1);
    expect(w.items(candleId('red'))).toBe(1);
    expect(p.food).toBe(12);
  });

  it('stands banners on the ground, hangs them on walls and keeps their patterns', () => {
    const w = world();
    const p = w.add('ola', 0.5, 2.5);
    const bp = [(1 << 4) | 14, (28 << 4) | 4];
    w.hold(p, bannerItem('blue'), 1, { bp });
    w.sim.place(p, 0, GROUND, 0, 0, 1, 0);
    const v = w.get(0, GROUND + 1, 0);
    expect(blockId(v)).toBe(RB.BANNER);
    expect((blockMeta(v) >> 4) & 15).toBe(COLORS.indexOf('blue'));
    expect(w.sim.decorData(0, GROUND + 1, 0)).toEqual({ bp });
    expect(w.sim.decorIn(0, 0).length).toBe(1);
    expect(w.events.some((e) => e.e === 'decor')).toBe(true);
    w.set(3, GROUND + 1, 0, B.STONE);
    w.hold(p, I.OMINOUS_BANNER);
    w.sim.place(p, 3, GROUND + 1, 0, 0, 0, 1);
    expect(blockId(w.get(3, GROUND + 1, 1))).toBe(RB.WALL_BANNER);
    expect(w.sim.decorData(3, GROUND + 1, 1)!.bp).toEqual(OMINOUS_LAYERS);
    w.sim.breakBlock(0, GROUND + 1, 0, p);
    const drop = w.stacks(bannerItem('blue'))[0];
    expect(drop.bp).toEqual(bp);
    w.sim.breakBlock(3, GROUND + 1, 1, p);
    expect(w.items(I.OMINOUS_BANNER)).toBe(1);
  });

  it('weaves patterns at a loom, up to six, and only with the right pattern item for charges', () => {
    const banner = { id: bannerItem('white'), count: 1 }, dye = { id: dyeId('red'), count: 1 };
    expect(loomPatterns(banner, dye, null)).toContain('stripe_top');
    expect(loomPatterns(banner, dye, null)).not.toContain('flower');
    expect(loomPatterns(banner, dye, { id: 985, count: 1 })).toEqual(['flower']);
    expect(loomPatterns({ id: I.OMINOUS_BANNER, count: 1 }, dye, null)).toEqual([]);
    const out = loomResult(banner, dye, null, 'cross')!;
    expect(out.bp).toEqual([((BANNER_PATTERNS.findIndex((b) => b.key === 'cross') + 1) << 4) | COLORS.indexOf('red')]);
    expect(loomPatterns({ ...banner, bp: [16, 16, 16, 16, 16, 16] }, dye, null)).toEqual([]);
    const w = world();
    const p = w.add('pia', 0.5, 2.5);
    w.set(0, GROUND + 1, 0, makeBlock(B.LOOM, 0));
    p.inv.slots[p.inv.selected] = null;
    w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(p.screen.type).toBe('loom');
    const ws = w.sim.workSlots(p);
    ws[0] = { id: bannerItem('white'), count: 1 }; ws[1] = { id: dyeId('red'), count: 2 };
    expect(w.sim.anvil(p, 'stripe_top')).toBe(true);
    expect(p.inv.cursor?.bp?.length).toBe(1);
    expect(ws[0]).toBeNull();
    expect(ws[1]?.count).toBe(1);
  });

  it('crafts decorated pots from sherds, keeps items inside and shatters them with a tool', () => {
    const inv = emptyInv();
    inv.craftSize = 3;
    inv.craft = [null, { id: sherdId('skull'), count: 1 }, null, { id: I.BRICK, count: 1 }, null, { id: sherdId('archer'), count: 1 }, null, { id: sherdId('prize'), count: 1 }, null];
    const res = craftResult(inv)!;
    expect(res.stack.id).toBe(RB.DECORATED_POT);
    expect(res.stack.sh).toEqual([SHERDS.indexOf('prize') + 1, SHERDS.indexOf('archer') + 1, SHERDS.indexOf('skull') + 1, 0]);
    expect(validStack(res.stack)).toBe(true);
    const w = world();
    const p = w.add('quin', 0.5, 2.5);
    w.hold(p, RB.DECORATED_POT, 1, { sh: res.stack.sh });
    w.sim.place(p, 0, GROUND, 0, 0, 1, 0);
    expect(w.sim.decorData(0, GROUND + 1, 0)).toEqual({ sh: res.stack.sh });
    w.hold(p, I.EMERALD, 5);
    for (let i = 0; i < 3; i++) w.sim.use(p, 0, GROUND + 1, 0, 0, 1, 0);
    expect(w.count(p, I.EMERALD)).toBe(2);
    p.inv.slots[p.inv.selected] = null;
    w.sim.breakBlock(0, GROUND + 1, 0, p);
    expect(w.items(I.EMERALD)).toBe(3);
    expect(w.stacks(RB.DECORATED_POT)[0].sh).toEqual(res.stack.sh);
    w.hold(p, RB.DECORATED_POT, 1, { sh: res.stack.sh });
    w.sim.place(p, 2, GROUND, 0, 0, 1, 0);
    w.hold(p, 300 + 1 * 5 + 0);
    w.sim.breakBlock(2, GROUND + 1, 0, p);
    expect(w.items(sherdId('skull'))).toBe(1);
    expect(w.items(I.BRICK)).toBe(1);
  });

  it('brushes suspicious sand stroke by stroke and uncovers what is buried', () => {
    const w = world();
    const p = w.add('rae', 0.5, 2.5);
    w.set(0, GROUND, 0, makeBlock(RB.SUSPICIOUS_SAND, 0));
    w.hold(p, I.BRUSH);
    const stages = new Set<number>();
    for (let i = 0; i < BRUSH_STROKES * 3 + 2 && bid(w.get(0, GROUND, 0)) === RB.SUSPICIOUS_SAND; i++) { w.sim.use(p, 0, GROUND, 0, 0, 1, 0); stages.add((blockMeta(w.get(0, GROUND, 0)) >> 4) & 3); w.ticks(4); }
    expect(blockId(w.get(0, GROUND, 0))).toBe(B.SAND);
    expect(stages.size).toBeGreaterThan(2);
    const found = [...w.sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id);
    expect(found.length).toBe(1);
    expect(DIG_LOOT.pyramid.map(([id]) => id)).toContain(found[0]);
    expect(p.inv.slots[p.inv.selected]!.dmg).toBe(1);
    expect(digLoot('ruin_warm', 0.5)).toBeDefined();
    w.set(2, GROUND, 0, makeBlock(RB.SUSPICIOUS_GRAVEL, 3));
    w.sim.breakBlock(2, GROUND, 0, p);
    expect([...w.sim.entities.values()].filter((e) => e.kind === 'item').length).toBe(1);
  });

  it('has recipes for banners, candles, the brush, pots and pattern items', () => {
    const has = (id: number) => RECIPES.some((r) => r.result === id);
    for (const id of [bannerItem('red'), RB.CANDLE, candleId('lime'), I.BRUSH, RB.DECORATED_POT, 985, 986]) expect(has(id), String(id)).toBe(true);
  });

  it('keeps banner patterns and pot faces apart when stacking and cloning', () => {
    const a = { id: bannerItem('red'), count: 1, bp: [16] }, b = { id: bannerItem('red'), count: 1 };
    expect(sameKind(a, b)).toBe(false);
    expect(cloneStack(a)!.bp).toEqual([16]);
    expect(validStack({ id: bannerItem('red'), count: 1, bp: [16, 16, 16, 16, 16, 16, 16] })).toBe(false);
    expect(validStack({ id: RB.DECORATED_POT, count: 1, sh: [1, 2, 3] })).toBe(false);
    expect(sameKind({ id: I.OMINOUS_BOTTLE, count: 1, tv: 1 }, { id: I.OMINOUS_BOTTLE, count: 1, tv: 3 })).toBe(false);
  });

  it('remembers banner and pot data sent from the server and ignores junk', () => {
    const w = world();
    w.set(0, GROUND + 1, 0, makeBlock(RB.BANNER, 0));
    w.sim.setDecorData(0, GROUND + 1, 0, { bp: [16, 99999, 32] });
    expect(w.sim.decorData(0, GROUND + 1, 0)!.bp).toEqual([16, 32]);
    w.set(1, GROUND + 1, 0, makeBlock(RB.DECORATED_POT, 0));
    w.sim.setDecorData(1, GROUND + 1, 0, { sh: [1, 50, -1, 3] });
    expect(w.sim.decorData(1, GROUND + 1, 0)!.sh).toEqual([1, 0, 0, 3]);
    w.sim.setDecorData(1, GROUND + 1, 0, null);
    expect(w.sim.decorData(1, GROUND + 1, 0)).toBeNull();
  });
});

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

describe('v79 version and world generation', { timeout: 600000 }, () => {
  it('bumps the game, protocol and generation level for Banner and Blade', () => {
    expect(GAME_VERSION.localeCompare('0.79.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(65);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(65);
    expect(RAID_LEVEL).toBe(WILD_LEVEL + 1);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(RAID_LEVEL);
  });

  it('keeps chunks explored at level 33 exactly as v78 made them', () => {
    const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    const want: Record<string, number> = { classic: 4088529195, truescale: 1332640805, continuum: 32592843 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130], [-117, 6]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 33); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  const area = (g: WorldGenerator, x: number, z: number, lv: number, r = 2) => {
    const out: { blocks: ArrayLike<number>; entities: { type: string; mob?: string }[] }[] = [];
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) out.push(g.generate(cx + dx, cz + dz, lv) as never);
    return out;
  };
  const countIn = (chunks: { blocks: ArrayLike<number> }[], ids: number[]) => { let n = 0; for (const c of chunks) for (let i = 0; i < c.blocks.length; i++) if (ids.includes(bid(c.blocks[i]))) n++; return n; };

  it('buries suspicious sand in pyramids, wells and warm ocean ruins only in new chunks', () => {
    const g = new WorldGenerator(4242, null, {});
    const SUS = [RB.SUSPICIOUS_SAND, RB.SUSPICIOUS_GRAVEL];
    expect(countIn(area(g, -363, 723, 34), SUS)).toBe(4);
    expect(countIn(area(g, -363, 723, 33), SUS)).toBe(0);
    expect(countIn(area(g, -751, 413, 34, 1), SUS)).toBe(1);
    expect(countIn(area(g, -102, 64, 34), SUS)).toBeGreaterThan(0);
    expect(countIn(area(g, -102, 64, 33), SUS)).toBe(0);
  });

  it('cages an allay beside every new pillager outpost', () => {
    const g = new WorldGenerator(4242, null, {});
    const has = (lv: number) => area(g, -277, 263, lv).some((c) => c.entities.some((e) => e.type === 'mob' && e.mob === 'chimewisp'));
    expect(has(34)).toBe(true);
    expect(has(33)).toBe(false);
  });
});
