import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { SEA_LEVEL } from '../src/core/constants';
import { RTP_POOL, RTP_WARM_RADIUS, warmOrder } from '../src/core/sim/rtpPool';
import { WarmCache } from '../src/game/WarmCache';

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(seed = 99) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const primed: string[] = [];
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true, prime: (cx, cz) => { primed.push(`${cx},${cz}`); return true; } };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5): P => { const p = newPlayer(id, id, 'survival', { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const warm = () => events.filter((e) => e.e === 'warm') as unknown as { e: 'warm'; id: string; cx: number; cz: number }[];
  return { sim, gen, add, ticks, events, warm, primed };
}

describe('warm /rtp spots', () => {
  it('keeps five dry-land spots ready while someone is online', () => {
    const w = world();
    w.ticks(60);
    expect(w.sim.rtpPool.length).toBe(0);
    w.add('ann');
    w.ticks(200);
    expect(RTP_POOL).toBe(5);
    expect(w.sim.rtpPool.length).toBe(5);
    for (const s of w.sim.rtpPool) {
      const col = w.gen.column(s.x, s.z);
      expect(col.height).toBeGreaterThan(SEA_LEVEL + 1);
      expect(/ocean|river|beach/.test(col.biome.id)).toBe(false);
      expect(Math.hypot(s.x, s.z)).toBeGreaterThanOrEqual(200);
      expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThanOrEqual(2500);
    }
  });

  it('reserves a spot for each player and tells only that player which chunks to warm', () => {
    const w = world();
    const a = w.add('ann'), b = w.add('bob');
    w.ticks(200);
    const sa = w.sim.rtpNext(a.id)!, sb = w.sim.rtpNext(b.id)!;
    expect(sa && sb).toBeTruthy();
    expect(`${sa.x},${sa.z}`).not.toBe(`${sb.x},${sb.z}`);
    const mine = w.warm().filter((e) => e.id === a.id);
    expect(mine.length).toBe(1);
    expect([mine[0].cx, mine[0].cz]).toEqual([sa.x >> 4, sa.z >> 4]);
    expect(w.sim.rtpPool.length).toBe(5);
  });

  it('sends /rtp to the reserved spot, then reserves the next one', () => {
    const w = world();
    const a = w.add('ann');
    w.ticks(200);
    const s = w.sim.rtpNext(a.id)!;
    expect(w.sim.command(a, '/rtp')).toMatch(/Sent somewhere wild/);
    expect([a.x, a.z]).toEqual([s.x + 0.5, s.z + 0.5]);
    const n = w.sim.rtpNext(a.id)!;
    expect(n).toBeTruthy();
    expect(`${n.x},${n.z}`).not.toBe(`${s.x},${s.z}`);
    expect(w.warm().filter((e) => e.id === a.id).length).toBe(2);
    w.ticks(100);
    expect(w.sim.rtpPool.length).toBe(5);
  });

  it('asks the store to prepare the chunks around each spot, centre first', () => {
    const w = world();
    w.add('ann');
    w.ticks(1200);
    const side = RTP_WARM_RADIUS * 2 + 1;
    expect(warmOrder(RTP_WARM_RADIUS).length).toBe(side * side);
    expect(warmOrder(RTP_WARM_RADIUS)[0]).toEqual([0, 0]);
    const first = w.sim.rtpPool[0];
    expect(w.primed).toContain(`${first.x >> 4},${first.z >> 4}`);
    expect(w.primed).toContain(`${(first.x >> 4) + RTP_WARM_RADIUS},${(first.z >> 4) - RTP_WARM_RADIUS}`);
    expect(new Set(w.primed).size).toBe(w.primed.length);
  });

  it('drops spots that end up outside a smaller world border', () => {
    const w = world();
    const a = w.add('ann');
    a.op = true;
    w.ticks(200);
    w.sim.command(a, '/worldborder set 600');
    w.ticks(200);
    const all = [...w.sim.rtpPool, w.sim.rtpNext(a.id)!];
    expect(all.length).toBe(6);
    for (const s of all) expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThanOrEqual(300);
  });

  it('hands a leaving player\'s spot back', () => {
    const w = world();
    const a = w.add('ann');
    w.ticks(200);
    expect(w.sim.rtpNext(a.id)).toBeTruthy();
    w.sim.removePlayer(a.id);
    expect(w.sim.rtpNext(a.id)).toBeUndefined();
    expect(w.sim.rtpPool.length).toBe(5);
  });
});

describe('client warm chunk cache', () => {
  const blocks = (v: number) => { const a = new Uint32Array(16 * 16 * 8); a.fill(v); return a; };

  it('lists the chunks to generate around the target, centre first, and skips ones it already holds', () => {
    const c = new WarmCache();
    c.target(10, -4, 1);
    expect(c.next()).toEqual([10, -4]);
    c.put(10, -4, '|', blocks(3), []);
    const rest: string[] = [];
    for (let n = c.next(); n; n = c.next()) { rest.push(n.join(',')); c.put(n[0], n[1], '|', blocks(1), []); }
    expect(rest.length).toBe(8);
    expect(rest).not.toContain('10,-4');
    expect(c.size).toBe(9);
  });

  it('gives a chunk back once, and only for the same generation spec', () => {
    const c = new WarmCache();
    c.target(0, 0, 1);
    c.put(0, 0, '|', blocks(7), [{ x: 1, y: 2, z: 3 } as never]);
    expect(c.take(0, 0, '36|')).toBeNull();
    const t = c.take(0, 0, '|')!;
    expect(t.blocks.length).toBe(16 * 16 * 8);
    expect(t.blocks[5]).toBe(7);
    expect(t.entities.length).toBe(1);
    expect(c.take(0, 0, '|')).toBeNull();
  });

  it('keeps the previous target until the one after it, so a delayed teleport still finds its chunks', () => {
    const c = new WarmCache();
    c.target(0, 0, 1);
    c.put(1, 1, '|', blocks(1), []);
    c.target(100, 100, 1);
    expect(c.size).toBe(1);
    expect(c.next()).toEqual([100, 100]);
    expect(c.take(1, 1, '|')).not.toBeNull();
    c.put(1, 1, '|', blocks(1), []);
    c.target(200, 200, 1);
    expect(c.size).toBe(0);
    c.put(1, 1, '|', blocks(1), []);
    expect(c.size).toBe(0);
    expect(c.next()).toEqual([200, 200]);
  });
});

import * as THREE from 'three';
import { VANILLA, buildVanilla, animateVanilla, type AnimState } from '../src/rendering/VanillaModels';
import { triangleWave, deathTilt, DEATH_SECONDS, newSquish, stepSquish, squishScale, newHeadLook, stepHeadLook, MAX_HEAD_YAW, HEAD_SPEED, LIMB_RATE, limbPhase, stepFlap, newFlap } from '../src/rendering/mobAnim';

const rigOf = (k: string) => { const spec = (VANILLA as Record<string, Parameters<typeof buildVanilla>[0]>)[k]; const m = new THREE.ShaderMaterial(); const b = buildVanilla(spec, m, null, null); return { spec, rig: b.rig, g: (n: string) => b.rig.get(n)!.obj, rest: (n: string) => b.rig.get(n)!.rot }; };
const st = (o: Partial<AnimState>): AnimState => ({ ls: 0, amt: 0, age: 0, pitch: 0, aggressive: false, attack: 0, crouch: false, type: '', ...o });
const D = Math.PI / 180;

describe('mob animation maths like Java', () => {
  it('has the iron golem triangle wave', () => {
    expect(triangleWave(0, 13)).toBeCloseTo(1, 6);
    expect(triangleWave(3.25, 13)).toBeCloseTo(0, 6);
    expect(triangleWave(6.5, 13)).toBeCloseTo(-1, 6);
    expect(triangleWave(13, 13)).toBeCloseTo(1, 6);
  });

  it('tips a dying mob over 13.5 ticks with a square-root ease and removes it after one second', () => {
    expect(deathTilt(1 / 20)).toBe(0);
    expect(deathTilt(13.5 / 20)).toBeCloseTo(Math.PI / 2, 5);
    expect(deathTilt(2)).toBeCloseTo(Math.PI / 2, 5);
    expect(deathTilt(4.125 / 20)).toBeCloseTo(Math.PI / 4, 5);
    expect(DEATH_SECONDS).toBe(1);
  });

  it('moves limbs four phase units per block, three times as fast for babies', () => {
    expect(LIMB_RATE).toBe(4);
    expect(limbPhase(10, false)).toBe(10);
    expect(limbPhase(10, true)).toBe(30);
  });

  it('stretches a slime on the jump and flattens it on landing', () => {
    const q = newSquish();
    stepSquish(q, true, 1);
    expect(q.squish).toBeCloseTo(0.5, 6);
    expect(q.target).toBeCloseTo(0.6, 6);
    for (let i = 0; i < 10; i++) stepSquish(q, true, 1);
    stepSquish(q, false, 1);
    expect(q.squish).toBeLessThan(0);
    const [xz, y] = squishScale(1, 1);
    expect(xz).toBeCloseTo(0.6, 6);
    expect(y).toBeCloseTo(1 / 0.6, 6);
    const [fx, fy] = squishScale(-0.5, 1);
    expect(fx).toBeCloseTo(1.5, 6);
    expect(fy).toBeCloseTo(1 / 1.5, 6);
  });

  it('flaps chicken wings only while falling', () => {
    const f = newFlap();
    for (let i = 0; i < 40; i++) stepFlap(f, false, 1);
    expect(f.speed).toBe(0);
    stepFlap(f, true, 1);
    expect(f.speed).toBeCloseTo(1, 6);
    const a = f.flap;
    stepFlap(f, true, 1);
    expect(f.flap).toBeGreaterThan(a);
    for (let i = 0; i < 6; i++) stepFlap(f, false, 1);
    expect(f.speed).toBe(0);
  });
});

describe('mob heads', () => {
  const seq = (...v: number[]) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

  it('turn toward a nearby player at up to ten degrees a tick and stop at 75 degrees', () => {
    const h = newHeadLook();
    stepHeadLook(h, 1, seq(0, 0.5), { moving: false, aggressive: false, player: { yaw: 2, pitch: 0.2, dist: 4 } });
    expect(h.mode).toBe(1);
    expect(h.yaw).toBeCloseTo(HEAD_SPEED, 6);
    for (let i = 0; i < 30; i++) stepHeadLook(h, 1, () => 0.99, { moving: false, aggressive: false, player: { yaw: 2, pitch: 0.2, dist: 4 } });
    expect(h.yaw).toBeCloseTo(MAX_HEAD_YAW, 6);
    expect(h.pitch).toBeCloseTo(0.2, 6);
    expect(MAX_HEAD_YAW).toBeCloseTo(75 * D, 9);
    expect(HEAD_SPEED).toBeCloseTo(10 * D, 9);
  });

  it('look back ahead when the look ends, when the player leaves, or when walking', () => {
    const h = newHeadLook();
    const near = { moving: false, aggressive: false, player: { yaw: 1, pitch: 0, dist: 3 } };
    stepHeadLook(h, 1, seq(0, 0), near);
    expect(h.left).toBeCloseTo(39, 6);
    for (let i = 0; i < 39; i++) stepHeadLook(h, 1, () => 0.99, near);
    expect(h.mode).toBe(0);
    for (let i = 0; i < 20; i++) stepHeadLook(h, 1, () => 0.99, near);
    expect(h.yaw).toBeCloseTo(0, 6);
    stepHeadLook(h, 1, seq(0, 0.5), near);
    expect(h.mode).toBe(1);
    stepHeadLook(h, 1, () => 0.99, { moving: true, aggressive: false, player: near.player });
    expect(h.mode).toBe(0);
  });

  it('glance around at random when nobody is close, and stare at a target when hostile', () => {
    const h = newHeadLook();
    stepHeadLook(h, 1, seq(0, 1, 0.5), { moving: false, aggressive: false, player: null });
    expect(h.mode).toBe(2);
    expect(Math.abs(h.ty)).toBeLessThanOrEqual(60 * D + 1e-9);
    expect(h.ty).not.toBe(0);
    const k = newHeadLook();
    stepHeadLook(k, 1, () => 0.99, { moving: true, aggressive: true, player: { yaw: -0.5, pitch: 0, dist: 12 } });
    expect(k.mode).toBe(1);
    expect(k.yaw).toBeCloseTo(-HEAD_SPEED, 6);
  });
});

describe('mob rigs like Java', () => {
  it('turns the head by the head yaw and pitch', () => {
    const r = rigOf('loamhide');
    animateVanilla(r.spec, r.rig, st({ type: 'loamhide', headYaw: 0.5, headPitch: 0.2 }));
    expect(r.g('head').rotation.y).toBeCloseTo(r.rest('head').y - 0.5, 6);
    expect(r.g('head').rotation.x).toBeCloseTo(r.rest('head').x - 0.2, 6);
  });

  it('lets the iron golem hang its arms at rest and walk on a triangle wave', () => {
    const r = rigOf('ironward');
    animateVanilla(r.spec, r.rig, st({ type: 'ironward' }));
    expect(r.g('right_arm').rotation.x).toBeCloseTo(0, 6);
    animateVanilla(r.spec, r.rig, st({ type: 'ironward', ls: 6.5, amt: 1 }));
    expect(r.g('right_leg').rotation.x).toBeCloseTo(1.5, 5);
    expect(r.g('left_leg').rotation.x).toBeCloseTo(-1.5, 5);
    expect(r.g('right_arm').rotation.x).toBeCloseTo(-0.2 - 1.5, 5);
    expect(r.g('left_arm').rotation.x).toBeCloseTo(-0.2 + 1.5, 5);
  });

  it('gives cats a gentler stride than wolves', () => {
    const c = rigOf('hearthpaw'), w = rigOf('greyfang');
    animateVanilla(c.spec, c.rig, st({ type: 'hearthpaw', amt: 1 }));
    animateVanilla(w.spec, w.rig, st({ type: 'greyfang', amt: 1 }));
    expect(c.g('left_hind_leg').rotation.x).toBeCloseTo(1, 6);
    expect(c.g('right_hind_leg').rotation.x).toBeCloseTo(-1, 6);
    expect(w.g('right_hind_leg').rotation.x).toBeCloseTo(1.4, 6);
  });

  it('flaps the phantom once every 48 ticks', () => {
    const r = rigOf('nightwing');
    animateVanilla(r.spec, r.rig, st({ type: 'nightwing', age: 0 }));
    expect(r.g('left_wing_base').rotation.z).toBeCloseTo(16 * D, 5);
    animateVanilla(r.spec, r.rig, st({ type: 'nightwing', age: 180 / 7.448451 }));
    expect(r.g('left_wing_base').rotation.z).toBeCloseTo(-16 * D, 4);
  });

  it('keeps chicken wings folded on the ground whatever the speed', () => {
    const r = rigOf('fernhen');
    animateVanilla(r.spec, r.rig, st({ type: 'fernhen', amt: 1, age: 3 }));
    expect(r.g('right_wing').rotation.z).toBeCloseTo(r.rest('right_wing').z, 6);
    animateVanilla(r.spec, r.rig, st({ type: 'fernhen', amt: 1, age: 3, wing: 0.7 }));
    expect(r.g('right_wing').rotation.z).toBeCloseTo(r.rest('right_wing').z + 0.7, 6);
    expect(r.g('left_wing').rotation.z).toBeCloseTo(r.rest('left_wing').z - 0.7, 6);
  });

  it('halves and limits the enderman swing and opens its mouth when angry', () => {
    const r = rigOf('voidstalker');
    animateVanilla(r.spec, r.rig, st({ type: 'voidstalker', amt: 1 }));
    for (const n of ['right_arm', 'left_arm', 'right_leg', 'left_leg']) expect(Math.abs(r.g(n).rotation.x)).toBeLessThanOrEqual(0.4 + 1e-6);
    const y0 = r.g('head').position.y;
    animateVanilla(r.spec, r.rig, st({ type: 'voidstalker', aggressive: true }));
    expect(r.g('head').position.y).toBeCloseTo(y0 - 5, 6);
  });

  it('walks hoglins on their own beat and flaps their ears', () => {
    const r = rigOf('hoglin');
    animateVanilla(r.spec, r.rig, st({ type: 'hoglin', ls: 1, amt: 1 }));
    expect(r.g('right_front_leg').rotation.x).toBeCloseTo(Math.cos(1) * 1.2, 6);
    expect(r.g('left_hind_leg').rotation.x).toBeCloseTo(Math.cos(1) * 1.2, 6);
    expect(r.g('left_front_leg').rotation.x).toBeCloseTo(Math.cos(1 + Math.PI) * 1.2, 6);
    expect(r.g('right_ear').rotation.z).toBeCloseTo(-0.6981317 - Math.sin(1), 5);
    expect(r.g('left_ear').rotation.z).toBeCloseTo(0.6981317 + Math.sin(1), 5);
  });

  it('wiggles piglin ears and holds zombified piglin arms out', () => {
    const r = rigOf('piglin');
    animateVanilla(r.spec, r.rig, st({ type: 'piglin', age: 10, ls: 2, amt: 0.5 }));
    const f1 = 10 * 0.1 + 2 * 0.5, f2 = 0.08 + 0.5 * 0.4;
    expect(r.g('left_ear').rotation.z).toBeCloseTo(-Math.PI / 6 - Math.cos(f1 * 1.2) * f2, 5);
    expect(r.g('right_ear').rotation.z).toBeCloseTo(Math.PI / 6 + Math.cos(f1) * f2, 5);
    const z = rigOf('cinderhusk');
    animateVanilla(z.spec, z.rig, st({ type: 'cinderhusk' }));
    expect(z.g('right_arm').rotation.x).toBeLessThan(-1.2);
  });

  it('spreads magma cube slices around the middle', () => {
    const r = rigOf('emberslime');
    const y0 = r.g('cube0').position.y, y7 = r.g('cube7').position.y;
    animateVanilla(r.spec, r.rig, st({ type: 'emberslime', squish: 1 }));
    expect(r.g('cube0').position.y).toBeCloseTo(y0 - 4 * 1.7, 5);
    expect(r.g('cube7').position.y).toBeCloseTo(y7 + 3 * 1.7, 5);
  });

  it('shakes an unhappy villager head like Java and strides horses at 0.8', () => {
    const r = rigOf('villager');
    animateVanilla(r.spec, r.rig, st({ type: 'villager', attack: 0.5, age: 7 }));
    expect(r.g('head').rotation.z).toBeCloseTo(0.3 * Math.sin(0.45 * 7), 6);
    expect(r.g('head').rotation.x).toBeCloseTo(0.4, 6);
    const h = rigOf('windmane');
    animateVanilla(h.spec, h.rig, st({ type: 'windmane', amt: 1 }));
    expect(Math.abs(h.g('right_hind_leg').rotation.x - h.rest('right_hind_leg').x)).toBeCloseTo(0.8, 6);
  });
});

import { LightVolume, VOL_X, VOL_Y, VOL_Z, emitColor, glassTint } from '../src/rendering/lightVolume';
import { BLOCK_BY_KEY, stainedGlassId, makeBlock as mk } from '../src/core/blocks';

describe('coloured light volume', () => {
  const id = (k: string) => BLOCK_BY_KEY.get(k)!.id;
  const worldOf = (cells: Map<string, number>, floor = -1000) => (cx: number, cz: number) => {
    const a = new Uint32Array(16 * 16 * 128);
    let any = false;
    for (let y = 0; y < 128; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const v = y <= floor ? mk(id('stone')) : cells.get(`${cx * 16 + x},${y},${cz * 16 + z}`) ?? 0;
      if (v) { a[(y * 16 + z) * 16 + x] = v; any = true; }
    }
    return any || floor >= 0 ? a : new Uint32Array(0);
  };
  const put = (m: Map<string, number>, x: number, y: number, z: number, k: string) => m.set(`${x},${y},${z}`, mk(id(k)));
  const hue = (c: number[]) => { const m = Math.max(c[0], c[1], c[2], 1); return c.map((v) => v / m); };

  it('centres on the player', () => {
    const v = new LightVolume();
    v.compute(worldOf(new Map()), 100, 70, -40);
    expect([v.ox, v.oy, v.oz]).toEqual([100 - VOL_X / 2, 70 - VOL_Y / 2, -40 - VOL_Z / 2]);
    expect(v.block.length).toBe(VOL_X * VOL_Y * VOL_Z * 4);
  });

  it('gives each light source its own colour and keeps the hue as it fades', () => {
    expect(hue([(emitColor(mk(id('soul_torch'))) >> 16) & 255, (emitColor(mk(id('soul_torch'))) >> 8) & 255, emitColor(mk(id('soul_torch'))) & 255])[2]).toBe(1);
    expect((emitColor(mk(id('redstone_torch'))) >> 16) & 255).toBe(255);
    expect(emitColor(mk(id('stone')))).toBe(0);
    const m = new Map<string, number>();
    put(m, 0, 64, 0, 'torch');
    const v = new LightVolume();
    v.compute(worldOf(m), 0, 64, 0);
    const at = v.blockAt(0, 64, 0), far = v.blockAt(5, 64, 0);
    expect(Math.max(...at)).toBeGreaterThan(220);
    expect(Math.max(...far)).toBeGreaterThan(110);
    expect(Math.max(...far)).toBeLessThan(Math.max(...at));
    const h0 = hue(at), h1 = hue(far);
    for (let i = 0; i < 3; i++) expect(Math.abs(h0[i] - h1[i])).toBeLessThan(0.06);
    expect(Math.max(...v.blockAt(20, 64, 0))).toBe(0);
  });

  it('tints light that passes through stained glass and stops it at walls', () => {
    expect(glassTint(stainedGlassId('white'))).toBe(0xffffff);
    expect(glassTint(id('stone'))).toBe(0);
    const m = new Map<string, number>();
    for (let y = 60; y <= 68; y++) for (let z = -8; z <= 8; z++) put(m, 3, y, z, 'stone');
    m.set('3,64,0', mk(stainedGlassId('red')));
    put(m, 0, 64, 0, 'glowstone');
    const v = new LightVolume();
    v.compute(worldOf(m), 0, 64, 0);
    const through = v.blockAt(5, 64, 0);
    expect(through[0]).toBeGreaterThan(60);
    expect(through[1]).toBeLessThan(through[0] * 0.5);
    expect(through[2]).toBeLessThan(through[0] * 0.5);
    const before = hue(v.blockAt(2, 64, 0));
    expect(before[1]).toBeGreaterThan(0.7);
    const sealed = new Map(m);
    put(sealed, 3, 64, 0, 'stone');
    v.compute(worldOf(sealed), 0, 64, 0);
    expect(Math.max(...v.blockAt(5, 64, 0))).toBe(0);
  });

  it('colours daylight under a stained glass roof and lets it spill into the shade beside it', () => {
    const m = new Map<string, number>();
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) m.set(`${x},70,${z}`, mk(stainedGlassId('blue')));
    for (let x = 4; x <= 9; x++) for (let z = -3; z <= 3; z++) put(m, x, 70, z, 'stone');
    const v = new LightVolume();
    v.compute(worldOf(m, 60), 0, 66, 0);
    const under = v.skyAt(0, 65, 0), open = v.skyAt(-12, 65, 0), shade = v.skyAt(5, 65, 0), deep = v.skyAt(9, 61, 3);
    expect(under[2]).toBeGreaterThan(200);
    expect(under[0]).toBeLessThan(under[2] * 0.6);
    expect(open).toEqual([255, 255, 255]);
    expect(shade[2]).toBeGreaterThan(shade[0]);
    expect(shade[0]).toBeGreaterThan(under[0]);
    expect(v.skyAt(0, 75, 0)).toEqual([255, 255, 255]);
    expect(deep[2]).toBeGreaterThanOrEqual(deep[0]);
  });

  it('follows the sun, so a window throws its colour across the floor at an angle', () => {
    const m = new Map<string, number>();
    for (let y = 61; y <= 72; y++) for (let z = -6; z <= 6; z++) put(m, 0, y, z, 'stone');
    for (let x = -12; x <= 0; x++) for (let z = -6; z <= 6; z++) put(m, x, 72, z, 'stone');
    for (let y = 66; y <= 68; y++) for (let z = -1; z <= 1; z++) m.set(`0,${y},${z}`, mk(stainedGlassId('red')));
    const v = new LightVolume();
    const k = Math.SQRT1_2;
    v.compute(worldOf(m, 60), -4, 66, 0, [k, k, 0]);
    const beam = v.skyAt(-4, 63, 0), above = v.skyAt(-4, 70, 0);
    expect(beam[0]).toBeGreaterThan(200);
    expect(beam[1]).toBeLessThan(120);
    expect(above[1]).toBeGreaterThan(beam[1]);
    expect(v.skyAt(8, 64, 0)).toEqual([255, 255, 255]);
  });

  it('leaves open ground white in a wall shadow even right beside a coloured beam', () => {
    const m = new Map<string, number>();
    for (let y = 61; y <= 75; y++) for (let z = -8; z <= 8; z++) put(m, 5, y, z, 'stone');
    for (let y = 66; y <= 68; y++) for (let z = -1; z <= 1; z++) m.set(`5,${y},${z}`, mk(stainedGlassId('blue')));
    const v = new LightVolume();
    const k = Math.SQRT1_2;
    v.compute(worldOf(m, 60), 0, 66, 0, [k, k, 0]);
    expect(v.skyAt(0, 61, 0)[2]).toBeGreaterThan(v.skyAt(0, 61, 0)[0] + 60);
    expect(v.skyAt(0, 61, 4)).toEqual([255, 255, 255]);
    expect(v.skyAt(2, 62, -3)).toEqual([255, 255, 255]);
  });

  it('bounces a little colour off sunlit coloured blocks into nearby shade', () => {
    const m = new Map<string, number>();
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) put(m, x, 60, z, 'red_wool');
    for (let x = 0; x <= 4; x++) for (let z = -4; z <= 4; z++) put(m, x, 66, z, 'stone');
    const v = new LightVolume();
    const table = new Uint8Array(4096 * 4);
    table.set([200, 30, 30, 255], id('red_wool') * 4);
    table.set([125, 125, 125, 255], id('stone') * 4);
    v.albedo = table;
    v.compute(worldOf(m), 0, 63, 0);
    const shade = v.skyAt(1, 61, 0), sun = v.skyAt(-3, 61, 0);
    expect(sun).toEqual([255, 255, 255]);
    expect(shade[0]).toBeGreaterThan(shade[1] + 15);
    expect(shade[1]).toBeGreaterThan(150);
    v.albedo = null;
    v.compute(worldOf(m), 0, 63, 0);
    expect(v.skyAt(1, 61, 0)).toEqual([255, 255, 255]);
  });

  it('mixes two coloured lights where they meet', () => {
    const m = new Map<string, number>();
    put(m, -4, 64, 0, 'soul_lantern');
    put(m, 4, 64, 0, 'redstone_torch');
    const v = new LightVolume();
    v.compute(worldOf(m), 0, 64, 0);
    const mid = v.blockAt(1, 64, 0);
    expect(mid[0]).toBeGreaterThan(20);
    expect(mid[2]).toBeGreaterThan(20);
  });
});

import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { deriveGfx } from '../src/rendering/Graphics';
import { PRESETS } from '../src/storage/Settings';
import { chunkDefines } from '../src/rendering/ChunkMaterial';

describe('v99 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.99.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(85);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(85);
  });

  it('turns coloured light on from the medium preset up, off on low and under heavy load', () => {
    expect(PRESETS.low.coloredLighting).toBe(false);
    expect(PRESETS.medium.coloredLighting).toBe(true);
    const med = { ...PRESETS.medium, preset: 'medium' } as never;
    expect(deriveGfx(med, 0).fx.colorLight).toBe(true);
    expect(deriveGfx(med, 2).fx.colorLight).toBe(false);
    expect(chunkDefines(deriveGfx(med, 0).fx, 'opaque').COLOR_LIGHT).toBe(1);
    expect(chunkDefines(deriveGfx({ ...PRESETS.low, preset: 'low' } as never, 0).fx, 'opaque').COLOR_LIGHT).toBeUndefined();
  });
});
