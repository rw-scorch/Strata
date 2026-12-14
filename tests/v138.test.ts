import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, veilBits, echoBits, Entity } from '../src/core/sim/WorldSim';
import { B, VB, makeBlock, heartMeta, HEART_DORMANT } from '../src/core/blocks';
import { CK_SHAKE, CK_TWITCH, CREAK_INVULN } from '../src/core/sim/veil';
import { CG_REACH, CG_POPPY, CG_HELD_SHIFT } from '../src/core/sim/echo';
import { VANILLA, buildVanilla, animateVanilla, creakJerk } from '../src/rendering/VanillaModels';
import { GAME_VERSION } from '../src/core/constants';

const G = 64;
function world() {
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 128, store, gen: new WorldGenerator(128, null), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000; sim.setNow(now);
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  return { sim, ticks, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

const rigOf = (key: 'cogling' | 'gnarlwatch') => {
  const spec = VANILLA[key]!;
  const m = new THREE.ShaderMaterial();
  return { spec, rig: buildVanilla(spec, m, null, null).rig };
};
const still = { ls: 0, amt: 0, age: 0, pitch: 0, aggressive: false, attack: 0, crouch: false };

describe('v138 golem and creaking animations', () => {
  it('tells the client when a copper golem is reaching into a chest', () => {
    const g = { type: 'cogling', sortT: '1,64,1', sortTick: 3 } as unknown as Entity;
    expect(echoBits(g) & CG_REACH).toBe(CG_REACH);
    g.sortTick = -1;
    expect(echoBits(g) & CG_REACH).toBe(0);
    g.sortT = undefined; g.sortTick = 5;
    expect(echoBits(g) & CG_REACH).toBe(0);
  });

  it('reaches both arms forward into the chest, blending from the walking pose', () => {
    const { spec, rig } = rigOf('cogling');
    animateVanilla(spec, rig, { ...still, type: 'cogling', eb: CG_REACH, reach: 1 });
    const ra = rig.get('right_arm')!.obj, la = rig.get('left_arm')!.obj;
    expect(ra.rotation.x).toBeLessThan(-1.4);
    expect(la.rotation.x).toBeLessThan(-1.4);
    animateVanilla(spec, rig, { ...still, type: 'cogling', eb: CG_REACH, reach: 0.5 });
    expect(ra.rotation.x).toBeGreaterThan(-1.1);
    expect(ra.rotation.x).toBeLessThan(-0.5);
  });

  it('does not mistake a poppy for a carried item', () => {
    const { spec, rig } = rigOf('cogling');
    animateVanilla(spec, rig, { ...still, type: 'cogling', eb: CG_POPPY });
    expect(Math.abs(rig.get('right_arm')!.obj.rotation.x)).toBeLessThan(0.01);
    animateVanilla(spec, rig, { ...still, type: 'cogling', eb: 5 << CG_HELD_SHIFT });
    expect(rig.get('right_arm')!.obj.rotation.x).toBeCloseTo(-1.1, 5);
  });

  it('marks a creaking whose heart broke as twitching, apart from the hit shake', () => {
    const w = world();
    for (let y = G + 1; y <= G + 5; y++) w.set(4, y, 4, makeBlock(VB.PALE_OAK_LOG));
    w.set(4, G + 3, 4, makeBlock(VB.CREAKING_HEART, heartMeta(0, HEART_DORMANT, true)));
    w.sim.time = 18000;
    const p = newPlayer('ann', 'ann', 'survival', { x: 5.5, y: G + 1, z: 6.5 }); w.sim.addPlayer(p); p.x = 5.5; p.y = G + 1; p.z = 6.5;
    w.ticks(60);
    const c = [...w.sim.entities.values()].find((e) => e.type === 'gnarlwatch')!;
    expect(c).toBeTruthy();
    c.shakeT = CREAK_INVULN; c.creak = CK_SHAKE;
    expect(veilBits(c) & CK_TWITCH).toBe(0);
    w.sim.breakBlock(4, G + 3, 4, p);
    expect(veilBits(c) & (CK_SHAKE | CK_TWITCH)).toBe(CK_SHAKE | CK_TWITCH);
    w.ticks(10);
    expect(veilBits(c) & CK_TWITCH).toBe(CK_TWITCH);
  });

  it('twitches in sudden jerks that grow stronger as it dies', () => {
    const a = creakJerk(4), b = creakJerk(5), c2 = creakJerk(7);
    expect(a.head[0] / b.head[0]).toBeCloseTo((0.35 + 4 / 45) / (0.35 + 5 / 45), 5);
    expect(Math.abs(c2.head[0] / (0.35 + 7 / 45) - a.head[0] / (0.35 + 4 / 45))).toBeGreaterThan(0.001);
    let early = 0, late = 0;
    for (let t = 0; t < 9; t++) early = Math.max(early, Math.abs(creakJerk(t).head[0]));
    for (let t = 36; t < 45; t++) late = Math.max(late, Math.abs(creakJerk(t).head[0]));
    for (let t = 0; t < 45; t++) { const j = creakJerk(t); expect(Math.abs(j.head[0])).toBeLessThanOrEqual(0.55); expect(Math.abs(j.body[0])).toBeLessThanOrEqual(0.22); }
    expect(late).toBeGreaterThan(early * 0.9);
    const { spec, rig } = rigOf('gnarlwatch');
    animateVanilla(spec, rig, { ...still, type: 'gnarlwatch', eb: CK_SHAKE | CK_TWITCH, twitch: 20 });
    const j = creakJerk(20), head = rig.get('head')!;
    expect(head.obj.rotation.z - head.rot.z).toBeCloseTo(j.head[0], 5);
  });

  it('is Strata 1.38.0 or later', () => { expect(GAME_VERSION.localeCompare('1.38.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
