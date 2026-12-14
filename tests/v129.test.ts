import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, blockId, blockBoxes } from '../src/core/blocks';
import { makeBlock } from '../src/core/blocks';
import { I } from '../src/core/items';
import { moveBody } from '../src/core/physics';
import { U, E } from '../src/core/sim/redstone';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

function world() {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) for (let y = 5; y <= 9; y++) store.setBlock(x, y, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  sim.settings.mobSpawning = false;
  const watcher = newPlayer('w', 'W', 'creative', { x: 0.5, y: 30, z: 12.5 });
  sim.addPlayer(watcher);
  Object.assign(watcher, { x: 0.5, y: 30, z: 12.5 });
  const run = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { sim.tick(); each?.(); } };
  return { sim, store, run, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

describe('standing on a piston as it pushes, like Java', () => {
  it('a moving block is solid where it is heading, so nothing falls into it while it moves', () => {
    const w = world();
    w.set(0, 10, 0, makeBlock(B.PISTON, U));
    w.set(-1, 10, 0, B.REDSTONE_BLOCK);
    w.run(1);
    expect(blockId(w.store.getBlock(0, 11, 0))).toBe(B.MOVING_PISTON);
    expect(blockBoxes(w.store.getBlock(0, 11, 0))).toEqual([[0, 0, 0, 1, 1, 1]]);
  });

  it('a player lifted by a piston keeps standing on the head instead of sinking into it', () => {
    const w = world();
    w.set(0, 10, 0, makeBlock(B.PISTON, U));
    const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 11, z: 0.5 });
    w.sim.addPlayer(p);
    p.x = 0.5; p.y = 11; p.z = 0.5;
    const body = { x: 0.5, y: 11, z: 0.5, hw: 0.3, h: 1.8, vx: 0, vy: 0, vz: 0, onGround: true, hitH: false, hitCeil: false };
    w.set(-1, 10, 0, B.REDSTONE_BLOCK);
    w.run(8, () => { body.y = Math.max(body.y, p.y); body.vy = -10; moveBody(body, 0, body.vy / 20, 0, w.store); p.y = body.y; });
    expect(blockId(w.store.getBlock(0, 11, 0))).toBe(B.PISTON_HEAD);
    expect(body.y).toBeGreaterThanOrEqual(11.99);
  });

  it('items lying on a piston ride up onto the head, for normal and sticky pistons', () => {
    for (const kind of [B.PISTON, B.STICKY_PISTON]) {
      const w = world();
      w.set(0, 10, 0, makeBlock(kind, U));
      const it = w.sim.spawnItem(0.5, 11.02, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0);
      w.run(10);
      w.set(-1, 10, 0, B.REDSTONE_BLOCK);
      w.run(20);
      expect(it!.y).toBeGreaterThanOrEqual(11.99);
      expect(it!.y).toBeLessThan(12.2);
    }
  });

  it('a mob standing in front of a pushed block ends up beside it, not inside it', () => {
    const w = world();
    w.set(0, 10, 0, makeBlock(B.PISTON, E));
    w.set(1, 10, 0, B.COBBLESTONE);
    const m = w.sim.spawnMob('fernhen', 2.5, 10, 0.5);
    m.persistent = true;
    w.set(-1, 10, 0, B.REDSTONE_BLOCK);
    w.run(10);
    expect(blockId(w.store.getBlock(2, 10, 0))).toBe(B.COBBLESTONE);
    expect(m.x - m.hw).toBeGreaterThanOrEqual(2.99);
  });
});

describe('v129 release', () => {
  it('is Strata 1.29.0 on protocol 94', () => {
    expect(GAME_VERSION.localeCompare('1.29.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBe(94);
    expect(MIN_PROTOCOL_VERSION).toBe(94);
  });
});

import { golemSpeed } from '../src/core/sim/echo';
describe('v130 copper golem speed', () => {
  it('keeps the same speed at every stage of oxidation, like Java', () => {
    expect([0, 1, 2, 3].map((o) => golemSpeed(2.6, o))).toEqual([2.6, 2.6, 2.6, 2.6]);
  });
  it('is Strata 1.30.0', () => {
    expect(GAME_VERSION.localeCompare('1.30.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
  });
});
