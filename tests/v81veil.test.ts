import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, veilBits, SimEvent, Entity, entTypeCode, beaconDis, MF } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, MobType } from '../src/core/sim/mobs';
import { B, VB, BLOCKS, blockId, blockMeta, makeBlock, X, XV, heartMeta, heartState, HEART_AWAKE, HEART_DORMANT, HEART_UPROOTED, AXIS_X, strippedOf, wallId, WALL_MATS, isWall, isWoodFence, isGate, SHAPE_MATS, slabItem, GHAST_WET_SHIFT, ghastHydration, SKULL_WALL, customBoxes, isLogLike } from '../src/core/blocks';
import { I, getItem, isHarness, boatWood, isChestBoat, boatItem } from '../src/core/items';
import { RECIPES, SMELTING } from '../src/core/crafting';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, PALE_LEVEL } from '../src/core/worldgen/genLevel';
import { CK_FROZEN, CK_BOUND, GHASTLING_GROW, WITHER_HP, WITHER_SPAWN, WT_ARMORED, HG_RIDDEN, beaconLevel, canPick, witherPattern, looksAt, BEACON_LIT } from '../src/core/sim/veil';
import { canPlaceIn } from '../src/core/inventory';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(81, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 81, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, hold, ticks, mob, of, items, run, events, priv, get: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}
const night = (w: ReturnType<typeof world>) => { w.sim.time = 18000; };
const day = (w: ReturnType<typeof world>) => { w.sim.time = 6000; };

describe('Paleveil roster, blocks and recipes', () => {
  it('adds the Creaking, Ghastling, Happy Ghast and Wither with Minecraft names', () => {
    expect(['gnarlwatch', 'driftling', 'cloudhulk', 'blightking'].map((t) => [MOBS[t as MobType].code, MOBS[t as MobType].name])).toEqual([[81, 'Creaking'], [82, 'Ghastling'], [83, 'Happy Ghast'], [84, 'Wither']]);
    expect(MOBS.blightking.health).toBe(300);
    expect(MOBS.blightking.drops[0].item).toBe(I.NETHER_STAR);
    expect(new Set(MOB_BY_CODE.map((d) => d.code)).size).toBe(MOB_BY_CODE.length);
    MOB_BY_CODE.forEach((d, i) => expect(d.code).toBe(i));
  });

  it('registers the pale oak set, pale garden blocks and resin', () => {
    const names: [number, string][] = [[VB.PALE_OAK_LOG, 'Pale Oak Log'], [VB.PALE_OAK_PLANKS, 'Pale Oak Planks'], [VB.PALE_MOSS_BLOCK, 'Pale Moss Block'], [VB.PALE_HANGING_MOSS, 'Pale Hanging Moss'], [VB.OPEN_EYEBLOSSOM, 'Open Eyeblossom'], [VB.CREAKING_HEART, 'Creaking Heart'], [VB.RESIN_CLUMP, 'Resin Clump'], [VB.RESIN_BRICKS, 'Resin Bricks'], [VB.DRIED_GHAST, 'Dried Ghast'], [VB.BEACON, 'Beacon']];
    for (const [id, n] of names) expect(BLOCKS[id].name).toBe(n);
    expect(getItem(I.NETHER_STAR)?.name).toBe('Nether Star');
    expect(getItem(I.RESIN_BRICK)?.name).toBe('Resin Brick');
    expect(getItem(I.WITHER_SKULL)?.places).toBe(VB.WITHER_SKELETON_SKULL);
    for (let i = 0; i < 16; i++) expect(isHarness(I.HARNESS_BASE + i)).toBe(true);
    expect(isWoodFence(VB.PALE_OAK_FENCE) && isGate(VB.PALE_OAK_FENCE_GATE)).toBe(true);
    const ri = WALL_MATS.findIndex(([k]) => k === 'resin_brick');
    expect(wallId(ri)).toBe(VB.RESIN_BRICK_WALL);
    expect(isWall(VB.RESIN_BRICK_WALL)).toBe(true);
    expect(BLOCKS[VB.RESIN_BRICK_WALL].render).toBe('wall');
    expect(SHAPE_MATS.some((m) => m.key === 'pale_oak') && SHAPE_MATS.some((m) => m.key === 'resin_brick')).toBe(true);
    expect(getItem(slabItem(SHAPE_MATS.findIndex((m) => m.key === 'pale_oak')))).toBeDefined();
    expect(strippedOf(makeBlock(VB.PALE_OAK_LOG, AXIS_X))).toBe(makeBlock(VB.STRIPPED_PALE_OAK_LOG, AXIS_X));
    expect(isLogLike(makeBlock(VB.CREAKING_HEART))).toBe(true);
    expect([boatWood(I.PALE_OAK_BOAT), isChestBoat(I.PALE_OAK_CHEST_BOAT), boatItem(8, true)]).toEqual([8, true, I.PALE_OAK_CHEST_BOAT]);
    for (const r of ['pale_oak_fence', 'pale_oak_boat', 'resin_block', 'resin_bricks', 'chiseled_resin_bricks', 'dried_ghast', 'white_harness', 'beacon', 'resin_brick_wall', 'pale_oak_slab', 'orange_dye_from_eyeblossom']) expect(RECIPES.some((x) => x.id === r), r).toBe(true);
    expect(SMELTING.some((s) => s.input === VB.RESIN_CLUMP && s.result === I.RESIN_BRICK)).toBe(true);
    expect(customBoxes(makeBlock(VB.WITHER_SKELETON_SKULL, SKULL_WALL | 1))[0][0]).toBeLessThan(0.25);
  });
});

describe('Creaking hearts and the Creaking', () => {
  const heartTree = (w: ReturnType<typeof world>, x: number, z: number) => {
    for (let y = GROUND + 1; y <= GROUND + 5; y++) w.set(x, y, z, makeBlock(VB.PALE_OAK_LOG));
    w.set(x, GROUND + 3, z, makeBlock(VB.CREAKING_HEART, heartMeta(0, HEART_DORMANT, true)));
  };

  it('wakes at night between two pale oak logs, sleeps by day and uproots without them', () => {
    const w = world();
    heartTree(w, 4, 4);
    day(w); w.ticks(25);
    expect(heartState(w.get(4, GROUND + 3, 4))).toBe(HEART_DORMANT);
    night(w); w.ticks(25);
    expect(heartState(w.get(4, GROUND + 3, 4))).toBe(HEART_AWAKE);
    w.set(4, GROUND + 4, 4, 0); w.ticks(25);
    expect(heartState(w.get(4, GROUND + 3, 4))).toBe(HEART_UPROOTED);
  });

  it('calls one Creaking near a player at night, which freezes under a gaze and crumbles with its heart', () => {
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    const p = w.add('ann', 12.5, 12.5);
    p.yaw = 0; p.pitch = 0;
    w.ticks(400);
    const c = w.of('gnarlwatch');
    expect(c.length).toBe(1);
    expect(c[0].heart).toEqual([4, GROUND + 3, 4]);
    c[0].x = p.x; c[0].z = p.z - 6; c[0].y = GROUND + 1;
    p.yaw = 0; p.pitch = 0;
    w.ticks(3);
    expect(veilBits(c[0]) & CK_FROZEN).toBe(CK_FROZEN);
    p.yaw = Math.PI;
    w.ticks(3);
    expect(veilBits(c[0]) & CK_FROZEN).toBe(0);
    expect(veilBits(c[0]) & CK_BOUND).toBe(CK_BOUND);
    w.sim.hurtMob(c[0], 50, 'ann', 0, 1);
    expect(c[0].health).toBe(1);
    let resin = 0;
    for (let x = 1; x < 8; x++) for (let y = GROUND; y < GROUND + 8; y++) for (let z = 1; z < 8; z++) if (blockId(w.get(x, y, z)) === VB.RESIN_CLUMP) resin++;
    expect(resin).toBeGreaterThan(0);
    w.set(4, GROUND + 3, 4, 0);
    expect(w.of('gnarlwatch').length).toBe(0);
  });

  it('lets a summoned Creaking with no heart die to one hit', () => {
    const w = world();
    const c = w.mob('gnarlwatch', 3, 3);
    w.sim.hurtMob(c, 2, null, 0, 1);
    expect(c.health).toBeLessThanOrEqual(0);
  });

  it('sees a creaking only when it is in front of the player', () => {
    expect(looksAt(0, 0, 0, 1.6, 0, 0, 0, -8, 0.45, 2.7)).toBe(true);
    expect(looksAt(Math.PI, 0, 0, 1.6, 0, 0, 0, -8, 0.45, 2.7)).toBe(false);
    expect(looksAt(Math.PI / 2, 0, 0, 1.6, 0, 0, 0, -8, 0.45, 2.7)).toBe(false);
  });

  it('opens eyeblossoms at night and closes them by day', () => {
    const w = world();
    w.set(2, GROUND + 1, 2, makeBlock(VB.CLOSED_EYEBLOSSOM));
    night(w);
    for (let i = 0; i < 20 && blockId(w.get(2, GROUND + 1, 2)) !== VB.OPEN_EYEBLOSSOM; i++) w.priv.randomTick(2, GROUND + 1, 2, w.get(2, GROUND + 1, 2), blockId(w.get(2, GROUND + 1, 2)));
    expect(blockId(w.get(2, GROUND + 1, 2))).toBe(VB.OPEN_EYEBLOSSOM);
    day(w);
    for (let i = 0; i < 20 && blockId(w.get(2, GROUND + 1, 2)) !== VB.CLOSED_EYEBLOSSOM; i++) w.priv.randomTick(2, GROUND + 1, 2, w.get(2, GROUND + 1, 2), blockId(w.get(2, GROUND + 1, 2)));
    expect(blockId(w.get(2, GROUND + 1, 2))).toBe(VB.CLOSED_EYEBLOSSOM);
  });

  it('grows a pale oak from four saplings', () => {
    const w = world();
    for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) w.set(5 + a, GROUND + 1, 5 + c, makeBlock(VB.PALE_OAK_SAPLING));
    expect(w.sim.growPaleOak(5, GROUND + 1, 5)).toBe(true);
    expect(blockId(w.get(5, GROUND + 1, 5))).toBe(VB.PALE_OAK_LOG);
    expect(blockId(w.get(6, GROUND + 2, 6))).toBe(VB.PALE_OAK_LOG);
  });
});

describe('Dried ghasts, Ghastlings and Happy Ghasts', () => {
  it('soaks a dried ghast beside water until a Ghastling hatches', () => {
    const w = world();
    w.set(3, GROUND + 1, 3, makeBlock(VB.DRIED_GHAST));
    w.set(4, GROUND + 1, 3, makeBlock(B.WATER));
    for (let i = 0; i < 200 && blockId(w.get(3, GROUND + 1, 3)) === VB.DRIED_GHAST; i++) w.priv.randomTick(3, GROUND + 1, 3, w.get(3, GROUND + 1, 3), blockId(w.get(3, GROUND + 1, 3)));
    expect(blockId(w.get(3, GROUND + 1, 3))).toBe(0);
    expect(w.of('driftling').length).toBe(1);
    expect(ghastHydration(makeBlock(VB.DRIED_GHAST, 2 << GHAST_WET_SHIFT))).toBe(2);
  });

  it('grows a Ghastling faster on snowballs and into a Happy Ghast', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const g = w.mob('driftling', 2, 2, GROUND + 2);
    w.hold(p, I.SNOWBALL, 4);
    expect(w.sim.useEntity(p, g.id)).toBe(true);
    expect(g.growT).toBeGreaterThanOrEqual(GHASTLING_GROW * 0.1);
    g.growT = GHASTLING_GROW - 1;
    w.ticks(2);
    expect(w.of('driftling').length).toBe(0);
    expect(w.of('cloudhulk').length).toBe(1);
  });

  it('takes a harness, carries up to four riders and flies where the leader looks', () => {
    const w = world();
    const g = w.mob('cloudhulk', 0, 0, GROUND + 6);
    const ps = ['a', 'b', 'c', 'd', 'e'].map((id, i) => w.add(id, 1 + i * 0.2, 1));
    expect(w.sim.useEntity(ps[0], g.id)).toBe(false);
    w.hold(ps[0], I.HARNESS_BASE + 3);
    expect(w.sim.useEntity(ps[0], g.id)).toBe(true);
    expect(g.harness).toBe(4);
    for (let i = 0; i < 4; i++) expect(w.sim.useEntity(ps[i], g.id), String(i)).toBe(true);
    expect(w.sim.useEntity(ps[4], g.id)).toBe(false);
    expect(entExtra(g) >> 9 & HG_RIDDEN).toBe(HG_RIDDEN);
    const y0 = g.y;
    ps[0].pitch = 0; ps[0].yaw = 0; ps[0].flags = MF.JUMP;
    w.ticks(40);
    expect(g.y).toBeGreaterThan(y0 + 2);
    expect(Math.abs(ps[3].y - (g.y + 4.05))).toBeLessThan(0.01);
    w.sim.dismount(ps[0]);
    expect(g.rider).toBe('b');
    w.hold(ps[4], I.SHEARS);
    for (const p of ps.slice(1, 4)) w.sim.dismount(p);
    expect(w.sim.useEntity(ps[4], g.id)).toBe(true);
    expect(g.harness).toBe(0);
    expect(w.items(I.HARNESS_BASE + 3)).toBe(1);
  });
});

describe('The Wither', () => {
  const build = (w: ReturnType<typeof world>, x: number, y: number, z: number) => {
    const soul = X(XV.SOUL_SAND);
    w.set(x, y, z, soul); w.set(x, y + 1, z, soul); w.set(x - 1, y + 1, z, soul); w.set(x + 1, y + 1, z, soul);
    w.set(x - 1, y + 2, z, makeBlock(VB.WITHER_SKELETON_SKULL)); w.set(x + 1, y + 2, z, makeBlock(VB.WITHER_SKELETON_SKULL));
  };

  it('rises from a T of soul sand and three skulls, then blasts and fires skulls', () => {
    const w = world();
    const p = w.add('ann', 12.5, 0.5);
    build(w, 0, GROUND + 1, 0);
    expect(witherPattern((a, b, c) => w.get(a, b, c), 0, GROUND + 3, 0)).toBeNull();
    w.set(0, GROUND + 3, 0, makeBlock(VB.WITHER_SKELETON_SKULL));
    expect(witherPattern((a, b, c) => w.get(a, b, c), 0, GROUND + 3, 0)).not.toBeNull();
    w.priv.witherAt(0, GROUND + 3, 0);
    const wt = w.of('blightking');
    expect(wt.length).toBe(1);
    expect(blockId(w.get(0, GROUND + 2, 0))).toBe(0);
    expect(wt[0].wInv).toBe(WITHER_SPAWN);
    w.sim.hurtMob(wt[0], 50, 'ann', 0, 1);
    expect(wt[0].health).toBeGreaterThan(WITHER_HP / 3 - 1);
    w.ticks(WITHER_SPAWN + 60);
    expect(wt[0].health).toBe(WITHER_HP);
    expect(w.events.some((e) => e.e === 'spawn' && e.ent.type === 'wskull')).toBe(true);
    expect(entTypeCode({ kind: 'fireball', type: 'wskull_blue' } as Entity)).toBe(3);
    void p;
  });

  it('cannot be summoned in peaceful', () => {
    const w = world('peaceful');
    build(w, 0, GROUND + 1, 0);
    w.set(0, GROUND + 3, 0, makeBlock(VB.WITHER_SKELETON_SKULL));
    w.priv.witherAt(0, GROUND + 3, 0);
    expect(w.of('blightking').length).toBe(0);
  });

  it('shrugs off arrows below half health and drops a nether star', () => {
    const w = world();
    w.add('ann', 6.5, 6.5);
    const wt = w.mob('blightking', 0, 0, GROUND + 4);
    wt.health = WITHER_HP / 2 - 1;
    expect(entExtra(wt) >> 9 & WT_ARMORED).toBe(WT_ARMORED);
    (w.sim as unknown as { shotBy: boolean }).shotBy = true;
    w.sim.hurtMob(wt, 20, 'ann', 0, 1);
    (w.sim as unknown as { shotBy: boolean }).shotBy = false;
    expect(wt.health).toBe(WITHER_HP / 2 - 1);
    w.sim.hurtMob(wt, 400, 'ann', 0, 1);
    w.ticks(30);
    expect(w.items(I.NETHER_STAR)).toBe(1);
  });

  it('withers a player hit by a skull', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const s: Entity = { id: 9999, kind: 'fireball', type: 'wskull', x: 0.5, y: GROUND + 2, z: 2, vx: 0, vy: 0, vz: -9, hw: 0.3, h: 0.3, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0 };
    w.sim.entities.set(s.id, s);
    w.ticks(10);
    expect(p.health).toBeLessThan(20);
    expect(p.witherT ?? 0).toBeGreaterThan(0);
  });
});

describe('Beacons and status effects', () => {
  const pyramid = (w: ReturnType<typeof world>, lv: number, id = 45) => {
    for (let l = 1; l <= lv; l++) for (let dx = -l; dx <= l; dx++) for (let dz = -l; dz <= l; dz++) w.set(dx, GROUND + 1 + lv - l, dz, makeBlock(id));
    w.set(0, GROUND + 1 + lv, 0, makeBlock(VB.BEACON));
    return GROUND + 1 + lv;
  };

  it('measures the pyramid and only lets you pick powers the level allows', () => {
    const w = world();
    const by = pyramid(w, 2);
    expect(beaconLevel((a, b, c) => w.get(a, b, c), 0, by, 0)).toBe(2);
    expect(canPick(1, 'speed', null) && canPick(2, 'jump_boost', null)).toBe(true);
    expect(canPick(2, 'strength', null)).toBe(false);
    expect(canPick(4, 'speed', 'regeneration') && canPick(4, 'haste', 'haste')).toBe(true);
    expect(canPick(3, 'speed', 'speed')).toBe(false);
  });

  it('takes a payment, lights the beam and gives nearby players speed', () => {
    const w = world();
    const by = pyramid(w, 1);
    const p = w.add('ann', 3.5, 3.5);
    w.ticks(90);
    expect(blockMeta(w.get(0, by, 0)) & 15).toBe(1 | BEACON_LIT);
    expect(w.sim.use(p, 0, by, 0, 0, 1, 0)).toBe(true);
    expect(p.screen.type).toBe('beacon');
    const ctx = w.sim.invCtx(p);
    expect(canPlaceIn(ctx, { c: 'cont', i: 0 }, { id: I.STICK, count: 1 })).toBe(false);
    expect(canPlaceIn(ctx, { c: 'cont', i: 0 }, { id: I.IRON_INGOT, count: 1 })).toBe(true);
    expect(w.sim.anvil(p, 'beacon:speed:')).toBe(false);
    ctx.container![0] = { id: I.IRON_INGOT, count: 1 };
    expect(w.sim.anvil(p, 'beacon:strength:')).toBe(false);
    expect(w.sim.anvil(p, 'beacon:speed:')).toBe(true);
    expect(ctx.container![0]).toBeNull();
    expect(p.speedT).toBeGreaterThan(200);
    expect(w.events.some((e) => e.e === 'effect' && e.k === 'speed:1')).toBe(true);
    const be = w.sim.getBlockEntity(0, by, 0) as { pri?: string };
    expect(beaconDis(be as never)).toBe(1);
    w.set(0, by + 5, 0, makeBlock(B.STONE));
    w.ticks(90);
    expect(blockMeta(w.get(0, by, 0)) & BEACON_LIT).toBe(0);
  });

  it('applies strength and resistance to fights', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const z = w.mob('hollowed', 1.5, 0.5);
    const h0 = z.health;
    w.sim.buff(p, 'strength', 200, 1);
    p.lastSwing = 0; p.strengthAt = 0; p.eqId = undefined;
    w.sim.attack(p, z.id);
    expect(h0 - z.health).toBeGreaterThanOrEqual(4);
    w.sim.entities.delete(z.id);
    w.sim.buff(p, 'resistance', 200, 1);
    p.hurtCd = 0;
    w.sim.damage(p, 10, 'test', 0, 0, false, true);
    expect(p.health).toBeCloseTo(12, 5);
    w.ticks(201);
    expect(p.strengthT).toBe(0);
  });
});

describe('Paleveil world generation and versions', () => {
  it('grows Pale Gardens out of dark forests in new chunks', () => {
    expect(PALE_LEVEL).toBe(36);
    const g = new WorldGenerator(4242, null);
    let at: [number, number] | null = null;
    for (let x = -6000; x < 6000 && !at; x += 96) for (let z = -6000; z < 6000 && !at; z += 96) if (g.biomeAt(x, z, PALE_LEVEL).id === 'pale_garden') at = [x, z];
    expect(at).not.toBeNull();
    expect(g.biomeAt(at![0], at![1], 35).id).not.toBe('pale_garden');
    let pale = 0, hearts = 0, moss = 0;
    const [cx0, cz0] = [Math.floor(at![0] / 16), Math.floor(at![1] / 16)];
    for (let cx = cx0 - 4; cx <= cx0 + 4; cx++) for (let cz = cz0 - 4; cz <= cz0 + 4; cz++) {
      if (g.biomeAt(cx * 16 + 8, cz * 16 + 8, PALE_LEVEL).id !== 'pale_garden') continue;
      pale++;
      const c = g.generate(cx, cz, PALE_LEVEL);
      for (const v of c.blocks) { const id = blockId(v); if (id === VB.CREAKING_HEART) hearts++; if (id === VB.PALE_MOSS_BLOCK || id === VB.PALE_MOSS_CARPET) moss++; }
    }
    expect(pale).toBeGreaterThan(0);
    expect(moss).toBeGreaterThan(0);
    expect(hearts).toBeGreaterThan(0);
  });

  it('keeps chunks explored at level 35 exactly as v80 made them', () => {
    const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    const want: Record<string, number> = { classic: 3692817091, truescale: 1841601401, continuum: 3167418413 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130], [-117, 6]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 35); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('bumps the game, protocol and generation level for Paleveil', () => {
    expect(GAME_VERSION.localeCompare('0.81.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(67);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(67);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(PALE_LEVEL);
  });
});

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};
