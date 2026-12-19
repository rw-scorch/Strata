import { describe, it, expect } from 'vitest';
import { blockFromState } from '../src/core/litematic';
import { B, KB, EB, bid, blockMeta } from '../src/core/blocks';
import { W, E, D, U, N, S, diodeOut, repeaterDelay, CMP_SUB, LEVER_ON } from '../src/core/sim/redstone';
import { GAME_VERSION } from '../src/core/constants';
import { WorldSim, WorldStore } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { PISTON_EXT } from '../src/core/sim/redstone';

function world() {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) store.setBlock(x, 9, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen: new WorldGenerator(5), difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  return { sim, store, run: (n: number) => { for (let i = 0; i < n; i++) sim.tick(); } };
}

const st = (name: string, props: Record<string, string> = {}) => blockFromState('minecraft:' + name, props)!;

describe('v140.2 schematics keep which way redstone parts face', () => {
  it('points pistons and sticky pistons all six ways, retracted', () => {
    for (const [f, d] of [['up', U], ['down', D], ['north', N], ['south', S], ['east', E], ['west', W]] as const) {
      const v = st('sticky_piston', { facing: f, extended: 'true' });
      expect(bid(v)).toBe(B.STICKY_PISTON);
      expect(blockMeta(v)).toBe(d);
      expect(blockMeta(st('piston', { facing: f, extended: 'false' }))).toBe(d);
    }
  });

  it('points observers, dispensers, droppers, hoppers and lightning rods the Java way', () => {
    expect(blockMeta(st('observer', { facing: 'down', powered: 'false' }))).toBe(D);
    expect(blockMeta(st('observer', { facing: 'north', powered: 'true' }))).toBe(N);
    expect(blockMeta(st('dispenser', { facing: 'up', triggered: 'false' }))).toBe(U);
    expect(blockMeta(st('dropper', { facing: 'west', triggered: 'false' }))).toBe(W);
    expect(blockMeta(st('hopper', { facing: 'down', enabled: 'true' }))).toBe(D);
    expect(blockMeta(st('hopper', { facing: 'east', enabled: 'true' }))).toBe(E);
    expect(blockMeta(st('lightning_rod', { facing: 'south' }))).toBe(S);
  });

  it('keeps repeater direction and delay, and comparator direction and mode', () => {
    const r = st('repeater', { facing: 'north', delay: '4', locked: 'false', powered: 'false' });
    expect(bid(r)).toBe(B.REPEATER);
    expect(diodeOut(r)).toBe(S);
    expect(repeaterDelay(r)).toBe(4);
    const r2 = st('repeater', { facing: 'east', delay: '1', locked: 'false', powered: 'false' });
    expect(diodeOut(r2)).toBe(W);
    expect(repeaterDelay(r2)).toBe(1);
    const c = st('comparator', { facing: 'west', mode: 'subtract', powered: 'false' });
    expect(diodeOut(c)).toBe(E);
    expect(blockMeta(c) & CMP_SUB).toBe(CMP_SUB);
    expect(blockMeta(st('comparator', { facing: 'west', mode: 'compare' })) & CMP_SUB).toBe(0);
  });

  it('brings in wall torches, including redstone ones, on the right wall', () => {
    const t = st('redstone_wall_torch', { facing: 'west', lit: 'true' });
    expect(bid(t)).toBe(B.REDSTONE_TORCH);
    expect(blockMeta(t)).toBe(2);
    expect(blockMeta(st('redstone_torch', { lit: 'true' }))).toBe(0);
    expect(blockMeta(st('wall_torch', { facing: 'north' }))).toBe(3);
    expect(blockMeta(st('wall_torch', { facing: 'south' }))).toBe(1);
  });

  it('puts levers, buttons and tripwire hooks on the right face', () => {
    expect(blockMeta(st('lever', { face: 'floor', facing: 'north', powered: 'false' }))).toBe(0);
    expect(blockMeta(st('lever', { face: 'floor', facing: 'east', powered: 'true' }))).toBe(16 | LEVER_ON);
    expect(blockMeta(st('lever', { face: 'ceiling', facing: 'south', powered: 'false' }))).toBe(5);
    expect(blockMeta(st('lever', { face: 'wall', facing: 'east', powered: 'false' }))).toBe(4);
    expect(blockMeta(st('stone_button', { face: 'wall', facing: 'north', powered: 'false' }))).toBe(3);
    expect(bid(st('tripwire_hook', { facing: 'south', attached: 'false', powered: 'false' }))).toBe(KB.TRIPWIRE_HOOK);
    expect(blockMeta(st('tripwire_hook', { facing: 'south', attached: 'false', powered: 'false' })) & 7).toBe(1);
    void EB;
  });

  it('builds a working machine from schematic states: a wall torch drives a piston through a delay-4 repeater', () => {
    const w = world();
    const place = (x: number, y: number, z: number, name: string, props: Record<string, string> = {}) => w.sim.setBlock(x, y, z, st(name, props));
    place(2, 10, 0, 'stone');
    place(1, 10, 0, 'redstone_wall_torch', { facing: 'west', lit: 'true' });
    place(0, 10, 0, 'repeater', { facing: 'east', delay: '4' });
    place(-1, 10, 0, 'sticky_piston', { facing: 'up', extended: 'false' });
    w.run(6);
    expect(bid(w.store.getBlock(1, 10, 0))).toBe(B.REDSTONE_TORCH);
    expect(blockMeta(w.store.getBlock(-1, 10, 0)) & PISTON_EXT).toBe(0);
    w.run(6);
    expect(blockMeta(w.store.getBlock(-1, 10, 0)) & PISTON_EXT).toBe(PISTON_EXT);
  });

  it('is Strata 1.40.2 or later', () => { expect(GAME_VERSION.localeCompare('1.40.2', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
