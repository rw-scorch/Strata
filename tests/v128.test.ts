import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 60000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, veilBits, SimEvent, Entity } from '../src/core/sim/WorldSim';
import type { MobType } from '../src/core/sim/mobs';
import { B, VB, DB, EB, FB, blockId, blockMeta, makeBlock, heartMeta, heartState, HEART_AWAKE, HEART_DORMANT, HEART_UPROOTED, statuePose, isStatue } from '../src/core/blocks';
import { I } from '../src/core/items';
import { CK_FROZEN, CK_SHAKE, looksAt, heartSignal, CREAK_ATTACK_CD, CREAK_TWITCH, HEART_EMIT } from '../src/core/sim/veil';
import { SORT_LOOK, SORT_TAKE, SORT_REST, SORT_VISITS } from '../src/core/sim/echo';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;
type Slots = ({ id: number; count: number } | null)[];

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(128, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 128, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const sounds = (s: string) => events.filter((e) => e.e === 'sound' && e.s === s).length;
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const box = (x: number, y: number, z: number) => priv.ensureBlockEntity(x, y, z) as { items: Slots };
  return { sim, add, ticks, mob, of, sounds, events, priv, box, get: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}
type W = ReturnType<typeof world>;
const night = (w: W) => { w.sim.time = 18000; };
const day = (w: W) => { w.sim.time = 6000; };
const heartTree = (w: W, x: number, z: number, natural = true, log: number = VB.PALE_OAK_LOG) => {
  for (let y = GROUND + 1; y <= GROUND + 5; y++) w.set(x, y, z, makeBlock(log));
  w.set(x, GROUND + 3, z, makeBlock(VB.CREAKING_HEART, heartMeta(0, HEART_DORMANT, natural)));
};
const HY = GROUND + 3;
const resinCount = (w: W) => { let n = 0; for (let x = 0; x < 9; x++) for (let y = GROUND; y < GROUND + 8; y++) for (let z = 0; z < 9; z++) if (blockId(w.get(x, y, z)) === VB.RESIN_CLUMP) n++; return n; };

describe('creaking hearts, from Java', () => {
  it('a heart you placed yourself calls a creaking too, for creative players as well, within 32 blocks', () => {
    const w = world();
    heartTree(w, 4, 4, false);
    night(w);
    w.add('cara', 4.5, 30.5, 'creative');
    w.ticks(80);
    const c = w.of('gnarlwatch');
    expect(c.length).toBe(1);
    expect(Math.abs(c[0].x - 4.5)).toBeLessThanOrEqual(17);
    expect(Math.abs(c[0].z - 4.5)).toBeLessThanOrEqual(17);
  });

  it('calls nothing while every player is further than 32 blocks away', () => {
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    w.add('ann', 4.5, 40.5);
    w.ticks(200);
    expect(w.of('gnarlwatch').length).toBe(0);
  });

  it('stays awake while its creaking lives even with a log gone, and uproots once it is alone', () => {
    const w = world();
    heartTree(w, 4, 4, true, VB.STRIPPED_PALE_OAK_WOOD);
    night(w);
    w.add('ann', 12.5, 12.5);
    w.ticks(60);
    expect(heartState(w.get(4, HY, 4))).toBe(HEART_AWAKE);
    expect(w.of('gnarlwatch').length).toBe(1);
    w.set(4, HY + 1, 4, 0);
    w.ticks(50);
    expect(heartState(w.get(4, HY, 4))).toBe(HEART_AWAKE);
    day(w);
    w.ticks(50);
    expect(w.of('gnarlwatch').length).toBe(0);
    expect(heartState(w.get(4, HY, 4))).toBe(HEART_UPROOTED);
  });

  it('gives a comparator 15 minus its creaking distance over 32 times 15', () => {
    expect([0, 8, 16, 31.9, 40].map(heartSignal)).toEqual([15, 12, 8, 1, 0]);
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    const p = w.add('ann', 12.5, 12.5);
    p.yaw = Math.PI / 2;
    w.ticks(60);
    const c = w.of('gnarlwatch')[0];
    c.x = 4.5; c.z = 12.5; c.y = HY; c.vx = c.vz = 0;
    w.ticks(1);
    const rs = (w.sim as unknown as { rs: { analogAt(x: number, y: number, z: number): number } }).rs;
    expect(rs.analogAt(4, HY, 4)).toBe(heartSignal(Math.hypot(c.x - 4.5, c.y - HY, c.z - 4.5)));
  });

  it('bleeds two or three resin clumps when a player hits its creaking, then rests for 100 ticks', () => {
    expect(HEART_EMIT).toBe(100);
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    w.add('ann', 12.5, 12.5);
    w.ticks(60);
    const c = w.of('gnarlwatch')[0];
    w.sim.hurtMob(c, 5, 'ann', 0, 1);
    const first = resinCount(w);
    expect(first).toBeGreaterThanOrEqual(2);
    expect(first).toBeLessThanOrEqual(3);
    expect(c.health).toBe(1);
    w.ticks(10);
    w.sim.hurtMob(c, 5, 'ann', 0, 1);
    expect(resinCount(w)).toBe(first);
    w.ticks(100);
    w.sim.hurtMob(c, 5, 'ann', 0, 1);
    expect(resinCount(w)).toBeGreaterThan(first);
  });

  it('shrugs off fire and lava without shaking, and shakes but bleeds nothing for a mob hit', () => {
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    w.add('ann', 12.5, 12.5);
    w.ticks(60);
    const c = w.of('gnarlwatch')[0];
    w.sim.hurtMob(c, 4, null, 0, 0);
    expect(c.shakeT ?? 0).toBe(0);
    (w.sim as unknown as { mobMelee: boolean }).mobMelee = true;
    w.sim.hurtMob(c, 4, null, 0, 0);
    (w.sim as unknown as { mobMelee: boolean }).mobMelee = false;
    expect(c.shakeT ?? 0).toBeGreaterThan(0);
    expect(resinCount(w)).toBe(0);
  });

  it('a heart broken by a player leaves its creaking twitching for 45 ticks before it crumbles', () => {
    expect(CREAK_TWITCH).toBe(45);
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    const p = w.add('ann', 5.5, 6.5);
    w.ticks(60);
    const c = w.of('gnarlwatch')[0];
    w.sim.breakBlock(4, HY, 4, p);
    expect(w.sim.entities.has(c.id)).toBe(true);
    expect(veilBits(c) & CK_SHAKE).toBe(CK_SHAKE);
    w.ticks(30);
    expect(w.sim.entities.has(c.id)).toBe(true);
    w.ticks(20);
    expect(w.sim.entities.has(c.id)).toBe(false);
  });

  it('tears its creaking down when a player stands inside it', () => {
    const w = world();
    heartTree(w, 4, 4);
    night(w);
    const p = w.add('ann', 12.5, 12.5);
    w.ticks(60);
    const c = w.of('gnarlwatch')[0];
    w.ticks(140, () => { c.x = p.x; c.z = p.z; c.y = p.y - 0.5; c.vx = c.vz = 0; });
    expect(w.sim.entities.has(c.id)).toBe(false);
  });
});

describe('the creaking, from Java', () => {
  it('sees a gaze in Java\'s wide cone, about 60 degrees off the line of sight', () => {
    const at = (deg: number) => looksAt((deg * Math.PI) / 180, 0, 0, 1.62, 0, 0, 0, -8, 0.45, 2.7);
    expect(at(0)).toBe(true);
    expect(at(45)).toBe(true);
    expect(at(75)).toBe(false);
    expect(at(180)).toBe(false);
  });

  it('wanders until a survival player within 12 blocks looks at it, then freezes under that gaze and stalks when it ends', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const c = w.mob('gnarlwatch', 0.5, -19.5);
    c.heart = undefined;
    p.yaw = 0; p.pitch = 0;
    w.ticks(20);
    expect(veilBits(c) & CK_FROZEN).toBe(0);
    expect(c.target ?? null).toBeNull();
    c.x = 0.5; c.z = -8.5; c.vx = c.vz = 0;
    w.ticks(3);
    expect(veilBits(c) & CK_FROZEN).toBe(CK_FROZEN);
    p.yaw = Math.PI;
    const z0 = c.z;
    w.ticks(30);
    expect(veilBits(c) & CK_FROZEN).toBe(0);
    expect(c.z).toBeGreaterThan(z0 + 1);
  });

  it('is not woken or frozen by a creative player\'s gaze', () => {
    const w = world();
    const p = w.add('cara', 0.5, 0.5, 'creative');
    const c = w.mob('gnarlwatch', 0.5, -6.5);
    p.yaw = 0; p.pitch = 0;
    w.ticks(10);
    expect(veilBits(c) & CK_FROZEN).toBe(0);
  });

  it('a carved pumpkin hides you from an awake creaking, so it keeps coming', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const c = w.mob('gnarlwatch', 0.5, -8.5);
    p.yaw = 0; p.pitch = 0;
    w.ticks(3);
    expect(veilBits(c) & CK_FROZEN).toBe(CK_FROZEN);
    p.inv.armor[0] = { id: FB.CARVED_PUMPKIN, count: 1 };
    w.ticks(3);
    expect(veilBits(c) & CK_FROZEN).toBe(0);
  });

  it('strikes at most once every 40 ticks', () => {
    expect(CREAK_ATTACK_CD).toBe(40);
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    p.yaw = 0; p.pitch = 0;
    const c = w.mob('gnarlwatch', 0.5, -5.5);
    w.ticks(3);
    p.yaw = Math.PI; p.health = 1000;
    const before = w.sounds('mob.gnarlwatch.attack');
    w.ticks(200, () => { p.health = 1000; c.x = 0.5; c.z = -0.9; });
    const hits = w.sounds('mob.gnarlwatch.attack') - before;
    expect(hits).toBeGreaterThanOrEqual(4);
    expect(hits).toBeLessThanOrEqual(6);
  });
});

describe('copper golem chest sorting, from Java', () => {
  const setup = () => {
    const w = world();
    w.add('ann', 30.5, 30.5);
    w.set(0, GROUND + 1, 0, makeBlock(EB.COPPER_CHEST));
    return w;
  };

  it('waits 60 ticks at the copper chest, then takes up to 16 from the first filled slot', () => {
    expect([SORT_LOOK, SORT_TAKE, SORT_REST, SORT_VISITS]).toEqual([60, 16, 140, 10]);
    const w = setup();
    const src = w.box(0, GROUND + 1, 0);
    src.items[2] = { id: I.STICK, count: 40 }; src.items[5] = { id: I.COAL, count: 3 };
    const g = w.mob('cogling', 1.5, 0.5);
    g.sortCd = 0;
    let took = -1;
    w.ticks(200, () => { if (took < 0 && g.held) took = w.sim.tickCount; });
    expect(g.held).toEqual({ id: I.STICK, count: 16 });
    expect(src.items[2]).toEqual({ id: I.STICK, count: 24 });
    expect(took).toBeGreaterThan(55);
  });

  it('opens each chest it checks, so a trapped chest gives power and the lid moves', () => {
    const w = setup();
    w.box(0, GROUND + 1, 0).items[0] = { id: I.STICK, count: 4 };
    w.set(3, GROUND + 1, 0, makeBlock(DB.TRAPPED_CHEST));
    w.box(3, GROUND + 1, 0);
    const g = w.mob('cogling', 1.5, 1.5);
    g.sortCd = 0;
    let powered = false;
    w.ticks(400, () => { if (w.sim.chestViewers(3, GROUND + 1, 0) > 0) powered = true; });
    expect(powered).toBe(true);
    expect(w.events.some((e) => e.e === 'chestLid' && e.x === 3 && e.n > 0)).toBe(true);
    expect(w.box(3, GROUND + 1, 0).items.some((s) => s?.id === I.STICK)).toBe(true);
  });

  it('checks the nearest chest even when it holds something else, then moves on to one that fits', () => {
    const w = setup();
    w.box(0, GROUND + 1, 0).items[0] = { id: I.COAL, count: 5 };
    w.set(3, GROUND + 1, 0, makeBlock(B.CHEST));
    w.box(3, GROUND + 1, 0).items[0] = { id: I.STICK, count: 1 };
    w.set(0, GROUND + 1, 8, makeBlock(B.CHEST));
    w.box(0, GROUND + 1, 8);
    const g = w.mob('cogling', 1.5, 1.5);
    g.sortCd = 0;
    const visits: string[] = [];
    w.ticks(900, () => { const o = g.openAt; if (o && visits[visits.length - 1] !== o) visits.push(o); });
    expect(visits.slice(0, 3)).toEqual([`0,${GROUND + 1},0`, `3,${GROUND + 1},0`, `0,${GROUND + 1},8`]);
    expect(w.box(0, GROUND + 1, 8).items[0]).toEqual({ id: I.COAL, count: 5 });
    expect(g.held).toBeUndefined();
  });

  it('keeps holding an item it cannot place, resting 140 ticks between searches, until a chest turns up', () => {
    const w = setup();
    w.box(0, GROUND + 1, 0).items[0] = { id: I.COAL, count: 5 };
    const g = w.mob('cogling', 1.5, 1.5);
    g.sortCd = 0;
    w.ticks(300);
    expect(g.held?.id).toBe(I.COAL);
    expect(w.of('cogling').length).toBe(1);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item')).toBe(false);
    w.set(4, GROUND + 1, 3, makeBlock(B.CHEST));
    w.box(4, GROUND + 1, 3);
    w.ticks(500);
    expect(g.held).toBeUndefined();
    expect(w.box(4, GROUND + 1, 3).items[0]).toEqual({ id: I.COAL, count: 5 });
  });

  it('waits its turn while someone else has the chest open', () => {
    const w = setup();
    w.box(0, GROUND + 1, 0).items[0] = { id: I.STICK, count: 4 };
    const p = w.add('bo', 0.5, 2.5);
    p.screen = { type: 'chest', x: 0, y: GROUND + 1, z: 0 } as typeof p.screen;
    const g = w.mob('cogling', 2.5, 0.5);
    g.sortCd = 0;
    w.ticks(200);
    expect(g.held).toBeUndefined();
    p.screen = { type: null, x: 0, y: 0, z: 0 };
    w.ticks(150);
    expect(g.held?.id).toBe(I.STICK);
  });

  it('rests for 60 to 99 ticks after it is made before it starts carrying', () => {
    const w = setup();
    w.box(0, GROUND + 1, 0).items[0] = { id: I.STICK, count: 4 };
    const g = w.sim.spawnMob('cogling', 1.5, GROUND + 1, 0.5);
    expect(g.sortCd).toBeGreaterThanOrEqual(60);
    expect(g.sortCd).toBeLessThan(100);
  });

  it('becomes an oxidized statue in a random pose, only where it stands in air', () => {
    const poses = new Set<number>();
    const w0 = world();
    for (let i = 0; i < 24; i++) {
      const w = w0;
      const g = w.mob('cogling', 0.5 + i, 0.5);
      (w.priv.golemToStatue as (e: Entity) => boolean).call(w.sim, g);
      const v = w.get(i, GROUND + 1, 0);
      expect(isStatue(blockId(v))).toBe(true);
      poses.add(statuePose(v));
    }
    expect(poses.size).toBeGreaterThan(1);
    const w = world();
    w.set(0, GROUND + 1, 0, makeBlock(B.TALL_GRASS));
    const g = w.mob('cogling', 0.5, 0.5);
    expect((w.priv.golemToStatue as (e: Entity) => boolean).call(w.sim, g)).toBe(false);
  });
});

describe('v128 release', () => {
  it('is Strata 1.28.0 on protocol 94', () => {
    expect(GAME_VERSION.localeCompare('1.28.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBe(94);
    expect(MIN_PROTOCOL_VERSION).toBe(94);
  });
});
