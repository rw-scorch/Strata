import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 120000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, echoBits, MF, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, MobType } from '../src/core/sim/mobs';
import { EMERGE_TICKS, ROAR_TICKS, BOOM_WINDUP, CALM_DIG, DIG_TICKS, WD_EMERGE, OXID_TICKS, STATUE_TICKS, CG_STATUE, golemTexture, pickSortTarget, rodTarget } from '../src/core/sim/echo';
import { B, CB, EB, FB, NB, BLOCKS, blockId, blockMeta, makeBlock, isSolid, customBoxes, emitOf, SHRIEK_SUMMON, isChestId, bid } from '../src/core/blocks';
import { I, getItem, toolId } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, ECHO_LEVEL } from '../src/core/worldgen/genLevel';
import { geodesNear, geodeLayer, locateCity, cityBlock, CITY_HIGH } from '../src/core/worldgen/echo';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(80, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 80, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const sounds = (s: string) => events.filter((e) => e.e === 'sound' && e.s === s);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, hold, ticks, mob, of, items, sounds, run, events, priv, get: store.getBlock, set: store.setBlock };
}

describe('Hollow Echo roster and rules', () => {
  it('adds the Warden and the Copper Golem with unique codes and Minecraft names', () => {
    expect([MOBS.echomaw.code, MOBS.echomaw.name, MOBS.cogling.code, MOBS.cogling.name]).toEqual([79, 'Warden', 80, 'Copper Golem']);
    expect(MOBS.echomaw.health).toBe(500);
    expect(MOBS.echomaw.drops.some((d) => d.item === CB.SCULK_CATALYST)).toBe(true);
    expect(new Set(MOB_BY_CODE.map((d) => d.code)).size).toBe(MOB_BY_CODE.length);
  });

  it('keeps summoning and lightning operator-only', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    w.run(p, '/summon warden'); w.run(p, '/summon lightning_bolt');
    expect(w.of('echomaw').length).toBe(0);
    expect(w.events.some((e) => e.e === 'lightning')).toBe(false);
    p.op = true;
    w.run(p, '/summon warden'); w.run(p, '/summon copper_golem'); w.run(p, '/summon lightning_bolt');
    expect(w.of('echomaw').length).toBe(1);
    expect(w.of('echomaw')[0].emergeT).toBe(EMERGE_TICKS);
    expect(w.of('cogling').length).toBe(1);
    expect(w.events.some((e) => e.e === 'lightning')).toBe(true);
  });

  it('registers blocks, items and recipes with their Minecraft names', () => {
    const names: [number, string][] = [[EB.AMETHYST_BLOCK, 'Block of Amethyst'], [EB.BUDDING_AMETHYST, 'Budding Amethyst'], [EB.AMETHYST_CLUSTER, 'Amethyst Cluster'], [EB.TINTED_GLASS, 'Tinted Glass'], [EB.CALCITE, 'Calcite'], [EB.LIGHTNING_ROD, 'Lightning Rod'], [EB.CRAFTER, 'Crafter'], [EB.COPPER_CHEST, 'Copper Chest'], [EB.REINFORCED_DEEPSLATE, 'Reinforced Deepslate']];
    for (const [id, n] of names) expect(BLOCKS[id].name).toBe(n);
    for (const [id, n] of [[I.AMETHYST_SHARD, 'Amethyst Shard'], [I.SPYGLASS, 'Spyglass'], [I.ECHO_SHARD, 'Echo Shard'], [I.RECOVERY_COMPASS, 'Recovery Compass']] as const) expect(getItem(id)?.name).toBe(n);
    for (const r of ['amethyst_block', 'tinted_glass', 'spyglass', 'recovery_compass', 'lightning_rod', 'crafter', 'copper_chest']) expect(RECIPES.some((x) => x.id === r), r).toBe(true);
    expect(BLOCKS[EB.TINTED_GLASS].lightFilter).toBe(15);
    expect(BLOCKS[EB.REINFORCED_DEEPSLATE].hardness).toBeLessThan(0);
    expect(isChestId(EB.COPPER_CHEST)).toBe(true);
    expect(emitOf(makeBlock(EB.AMETHYST_CLUSTER, 3))).toBe(5);
    const up = customBoxes(makeBlock(EB.AMETHYST_CLUSTER, 3))[0], side = customBoxes(makeBlock(EB.AMETHYST_CLUSTER, 1))[0];
    expect(up[4]).toBeCloseTo(7 / 16); expect(side[3]).toBeCloseTo(7 / 16); expect(side[4]).toBeGreaterThan(0.5);
  });
});

describe('the Warden', () => {
  const pit = (w: ReturnType<typeof world>) => { const x = 0, z = 0; w.set(x, GROUND + 1, z, makeBlock(CB.SCULK_SHRIEKER, SHRIEK_SUMMON)); return [x, GROUND + 1, z] as const; };

  it('rises when a summoning shrieker has warned the same player four times', () => {
    const w = world();
    const p = w.add('ann', 3.5, 3.5);
    const [x, y, z] = pit(w);
    for (let i = 0; i < 4; i++) { p.shriekCd = 0; w.priv.shriek(x, y, z, p); w.ticks(100); }
    const wd = w.of('echomaw');
    expect(wd.length).toBe(1);
    expect(echoBits(wd[0]) & WD_EMERGE).toBeTruthy();
    expect(w.sounds('mob.echomaw.emerge').length).toBe(1);
    const hp = wd[0].health;
    w.sim.hurtMob(wd[0], 50, p.id, 0, 0);
    expect(wd[0].health).toBe(hp);
    w.ticks(EMERGE_TICKS + 2);
    expect(wd[0].emergeT).toBe(0);
    expect(w.events.some((e) => e.e === 'dark' && e.p === p)).toBe(true);
    p.shriekCd = 0; w.priv.shriek(x, y, z, p); w.ticks(100);
    expect(w.of('echomaw').length).toBe(1);
  });

  it('hunts by sound: footsteps make it angry, it roars, then it hits very hard', () => {
    const w = world();
    const p = w.add('ann', 6.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5);
    p.inv.armor = [null, null, null, null];
    for (let i = 0; i < 3; i++) { w.sim.vibrate(6, GROUND + 1, 0, p.id); w.ticks(41); }
    expect((wd.anger ?? {}).ann).toBeGreaterThanOrEqual(80);
    expect(w.sounds('mob.echomaw.roar').length).toBe(1);
    w.ticks(ROAR_TICKS + 10, () => { p.x = wd.x + 1; p.z = wd.z; });
    expect(p.dead || p.health < 20 - 10).toBe(true);
  });

  it('blasts a target it cannot reach with a sonic boom that ignores armor', () => {
    const w = world();
    const p = w.add('ann', 4.5, 0.5, 'survival', GROUND + 6);
    for (let x = 2; x <= 7; x++) for (let z = -2; z <= 3; z++) w.set(x, GROUND + 5, z, B.STONE);
    const wd = w.mob('echomaw', 0.5, 0.5);
    wd.anger = { ann: 120 }; wd.target = 'ann';
    p.inv.armor = [{ id: 333, count: 1 }, { id: 334, count: 1 }, { id: 335, count: 1 }, { id: 336, count: 1 }];
    const before = p.health;
    w.ticks(BOOM_WINDUP + 40, () => { p.x = 4.5; p.y = GROUND + 6; p.z = 0.5; p.food = 17; });
    expect(w.sounds('mob.echomaw.sonic_charge').length).toBeGreaterThan(0);
    expect(w.events.some((e) => e.e === 'particles' && e.k === 'sonic')).toBe(true);
    expect(before - p.health).toBeGreaterThanOrEqual(9);
  });

  it('digs back down after a minute with nothing to hear', () => {
    const w = world();
    w.add('far', 30.5, 0.5, 'creative');
    const wd = w.mob('echomaw', 0.5, 0.5);
    wd.calm = CALM_DIG; wd.anger = {}; wd.sniffT = 0; wd.age = 1;
    w.ticks(DIG_TICKS + 30);
    expect(w.of('echomaw').length).toBe(0);
    expect(w.sounds('mob.echomaw.dig').length).toBe(1);
  });
});

describe('the Copper Golem', () => {
  it('is built from a copper block and a carved pumpkin', () => {
    const w = world();
    const p = w.add('ann', 3.5, 3.5);
    w.set(0, GROUND + 1, 0, B.COPPER_BLOCK); w.set(0, GROUND + 2, 0, makeBlock(FB.CARVED_PUMPKIN));
    expect(w.priv.golemAt(0, GROUND + 2, 0, makeBlock(FB.CARVED_PUMPKIN), p)).toBe(true);
    expect(w.of('cogling').length).toBe(1);
    expect(blockId(w.get(0, GROUND + 1, 0))).toBe(0);
  });

  it('carries items from a copper chest into the chest that already holds them, then an empty one', () => {
    const w = world();
    w.add('ann', 20.5, 20.5);
    w.set(0, GROUND + 1, 0, makeBlock(EB.COPPER_CHEST));
    w.set(6, GROUND + 1, 0, makeBlock(B.CHEST));
    w.set(0, GROUND + 1, 9, makeBlock(B.CHEST));
    const src = w.priv.ensureBlockEntity(0, GROUND + 1, 0) as { items: ({ id: number; count: number } | null)[] };
    const keep = w.priv.ensureBlockEntity(6, GROUND + 1, 0) as { items: ({ id: number; count: number } | null)[] };
    const spare = w.priv.ensureBlockEntity(0, GROUND + 1, 9) as { items: ({ id: number; count: number } | null)[] };
    keep.items[0] = { id: I.STICK, count: 1 };
    src.items[0] = { id: I.STICK, count: 20 }; src.items[1] = { id: I.COAL, count: 5 };
    const g = w.mob('cogling', 2.5, 0.5);
    w.ticks(1600);
    const n = (a: typeof keep.items, id: number) => a.reduce((s, x) => s + (x && x.id === id ? x.count : 0), 0);
    expect(n(keep.items, I.STICK)).toBe(21);
    expect(n(spare.items, I.COAL)).toBe(5);
    expect(src.items.every((x) => !x)).toBe(true);
    expect(g.held).toBeUndefined();
    expect(pickSortTarget(I.COAL, [{ key: 'a', items: [{ id: I.STICK, count: 1 }], dist: 1 }, { key: 'b', items: [null], dist: 5 }])).toBe('b');
  });

  it('turns green and stills into a statue, comes back with an axe, and stays bright when waxed', () => {
    const w = world();
    const p = w.add('ann', 1.5, 1.5);
    const g = w.mob('cogling', 0.5, 0.5);
    g.oxid = 3;
    w.hold(p, toolId(2, 1));
    expect(w.sim.useEntity(p, g.id)).toBe(true);
    expect([!!g.statue, g.oxid]).toEqual([false, 2]);
    w.hold(p, I.HONEYCOMB, 2);
    expect(w.sim.useEntity(p, g.id)).toBe(true);
    expect(g.waxed).toBe(true);
    const at = g.oxAt; (w.sim as unknown as { time: number }).time += 2000000; w.ticks(5); expect([g.oxid, g.oxAt]).toEqual([2, at]);
    const tag = JSON.parse(JSON.stringify(w.sim.pastureTag(g)));
    const c = w.sim.spawnMob('cogling', 3, GROUND + 1, 3); w.sim.applyPastureTag(c, tag);
    expect([c.oxid, c.waxed, c.statue, c.persistent]).toEqual([2, true, false, true]);
    expect([golemTexture(0), golemTexture(3)]).toEqual(['copper_golem', 'copper_golem_oxidized']);
  });
});

describe('Hollow Echo blocks', () => {
  it('draws lightning to the nearest rod, which sends out a short pulse', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5); p.op = true;
    w.sim.setBlock(30, GROUND + 1, 0, makeBlock(EB.LIGHTNING_ROD, 3));
    w.set(31, GROUND + 1, 0, makeBlock(B.REDSTONE_LAMP));
    w.sim.strikeLightning(10, GROUND + 1, 5);
    const bolt = w.events.filter((e) => e.e === 'lightning').pop() as { x: number; z: number };
    expect([bolt.x, bolt.z]).toEqual([30.5, 0.5]);
    expect(blockMeta(w.get(30, GROUND + 1, 0)) & 8).toBeTruthy();
    w.ticks(12);
    expect(blockMeta(w.get(30, GROUND + 1, 0)) & 8).toBeFalsy();
    expect(rodTarget([[0, 70, 0]], 200, 0)).toBeNull();
  });

  it('grows buds on budding amethyst up to clusters that give four shards to a pickaxe', () => {
    const w = world();
    const p = w.add('ann', 3.5, 3.5);
    w.set(0, GROUND + 5, 0, makeBlock(EB.BUDDING_AMETHYST));
    for (let i = 0; i < 400; i++) w.priv.growBud(0, GROUND + 5, 0);
    let clusters = 0;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (blockId(w.get(dx, GROUND + 5 + dy, dz)) === EB.AMETHYST_CLUSTER) clusters++;
    expect(clusters).toBeGreaterThanOrEqual(4);
    expect(w.sim.blockDrops(makeBlock(EB.AMETHYST_CLUSTER, 3), { id: toolId(2, 0), count: 1 }, false)).toEqual([{ id: I.AMETHYST_SHARD, count: 4 }]);
    expect(w.sim.blockDrops(makeBlock(EB.BUDDING_AMETHYST), { id: toolId(2, 0), count: 1, en: { silk_touch: 1 } }, false)).toEqual([]);
    w.sim.breakBlock(0, GROUND + 5, 0, p);
    expect(blockId(w.get(0, GROUND + 6, 0))).toBe(0);
  });

  it('crafts on a redstone pulse, puts the result out of its front and respects locked slots', () => {
    const w = world();
    const p = w.add('ann', 2.5, 2.5);
    w.set(0, GROUND + 1, 0, makeBlock(EB.CRAFTER, 5));
    const be = w.priv.ensureBlockEntity(0, GROUND + 1, 0) as { items: ({ id: number; count: number } | null)[]; dis?: number };
    for (const i of [0, 1, 3, 4]) be.items[i] = { id: B.OAK_PLANKS, count: 2 };
    w.set(-1, GROUND + 1, 0, B.REDSTONE_BLOCK);
    w.sim.rs.neighborChanged(0, GROUND + 1, 0);
    w.ticks(10);
    expect(w.items(B.WORKBENCH)).toBe(1);
    expect(be.items[0]?.count).toBe(1);
    w.sim.openScreen(p, 'crafter', 0, GROUND + 1, 0);
    expect(w.sim.anvil(p, 'lock:8')).toBe(true);
    expect(be.dis! & 256).toBeTruthy();
    p.inv.cursor = { id: B.OAK_PLANKS, count: 1 };
    w.sim.invOp(p, { t: 'click', s: { c: 'cont', i: 8 }, b: 0 });
    expect(be.items[8]).toBeNull();
    expect(w.sim.anvil(p, 'lock:0')).toBe(false);
  });
});

describe('generation level 35', () => {
  it('fills geodes with amethyst inside calcite inside smooth basalt, with buds on the budding blocks', () => {
    const g = new WorldGenerator(4242, null);
    const [geo] = geodesNear(4242, -200, -200, 200, 200);
    expect(geo).toBeDefined();
    expect(geodeLayer(geo, Math.floor(geo.x), geo.y, Math.floor(geo.z))).toBe(0);
    const ch = g.generate(Math.floor(geo.x / 16), Math.floor(geo.z / 16), 35);
    const ids = new Set(Array.from(ch.blocks, (v) => bid(v)));
    for (const id of [EB.AMETHYST_BLOCK, EB.CALCITE]) expect(ids.has(id), BLOCKS[id].key).toBe(true);
    const old = g.generate(Math.floor(geo.x / 16), Math.floor(geo.z / 16), 34);
    expect(Array.from(old.blocks, (v) => bid(v)).includes(EB.CALCITE)).toBe(false);
    let buds = 0;
    for (const [gx, gz] of [[0, 0], [-1, 0], [0, -1], [-1, -1], [1, 0], [0, 1], [1, 1]]) {
      const c = g.generate(Math.floor(geo.x / 16) + gx, Math.floor(geo.z / 16) + gz, 35);
      for (const v of c.blocks) if (bid(v) >= EB.SMALL_AMETHYST_BUD && bid(v) <= EB.AMETHYST_CLUSTER) buds++;
    }
    expect(buds).toBeGreaterThan(0);
  });

  it('builds ancient cities in the deep dark with a reinforced portal, summoning shriekers and chests', () => {
    const c = locateCity(4242, 0, 0)!;
    expect(c).toBeTruthy();
    expect(cityBlock(c, c.x + 9, c.y + 5, c.z)?.v).toBe(makeBlock(EB.REINFORCED_DEEPSLATE));
    expect(cityBlock(c, c.x, c.y + 5, c.z)?.v).toBe(0);
    const g = new WorldGenerator(4242, null);
    let shriek = 0, chests = 0, echo = 0;
    for (let cx = Math.floor((c.x - 40) / 16); cx <= Math.floor((c.x + 40) / 16); cx++) for (let cz = Math.floor((c.z - 40) / 16); cz <= Math.floor((c.z + 40) / 16); cz++) {
      const ch = g.generate(cx, cz, 35);
      for (const v of ch.blocks) if (v === makeBlock(CB.SCULK_SHRIEKER, SHRIEK_SUMMON)) shriek++;
      for (const e of ch.entities) if (e.type === 'chest' && e.y >= c.y && e.y <= c.y + CITY_HIGH) { chests++; echo += e.items.reduce((n, s) => n + (s?.id === I.ECHO_SHARD ? s.count : 0), 0); }
    }
    expect(shriek).toBeGreaterThan(3);
    expect(chests).toBeGreaterThan(3);
    expect(echo).toBeGreaterThan(0);
  });

  it('keeps chunks explored at level 34 exactly as v79 made them', () => {
    const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    const want: Record<string, number> = { classic: 4088529195, truescale: 1332640805, continuum: 32592843 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130], [-117, 6]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 34); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('bumps the game, protocol and generation level for Hollow Echo', () => {
    expect(GAME_VERSION.localeCompare('0.80.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(66);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(66);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(ECHO_LEVEL);
    expect(ECHO_LEVEL).toBe(35);
  });
});

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};
void entExtra; void MF; void NB; void isSolid;
