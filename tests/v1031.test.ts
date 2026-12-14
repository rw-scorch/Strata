import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, blockId, blockMeta, makeBlock, SLAB_TOP } from '../src/core/blocks';
import { readFileSync } from 'node:fs';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

function world() {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, 9, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  return { sim, at: (x: number, y: number, z: number) => store.getBlock(x, y, z), run: (n: number) => { for (let i = 0; i < n; i++) sim.tick(); } };
}
const power = (v: number) => (blockId(v) === B.REDSTONE_WIRE ? blockMeta(v) & 15 : -1);

function stairs(step: number) {
  const w = world();
  for (let i = 1; i <= 3; i++) { for (let y = 10; y < 10 + i; y++) w.sim.setBlock(i, y, 0, step); w.sim.setBlock(i, 10 + i, 0, B.REDSTONE_WIRE); }
  w.sim.setBlock(0, 10, 0, B.REDSTONE_WIRE);
  w.run(2);
  const read = () => [0, 1, 2, 3].map((i) => power(w.at(i, 10 + i, 0)));
  return { w, read };
}

describe('redstone dust on glass, glowstone and upper slabs, as in Java', () => {
  for (const [name, step] of [['glass', B.GLASS], ['glowstone', B.GLOWSTONE], ['upper slabs', makeBlock(B.SLAB, SLAB_TOP)]] as [string, number][]) {
    it(`carries a signal up a staircase of ${name}`, () => {
      const { w, read } = stairs(step);
      w.sim.setBlock(-1, 10, 0, B.REDSTONE_BLOCK); w.run(4);
      expect(read()).toEqual([15, 14, 13, 12]);
      w.sim.setBlock(-1, 10, 0, 0); w.run(4);
      expect(read()).toEqual([0, 0, 0, 0]);
    });

    it(`does not carry a signal down a staircase of ${name}`, () => {
      const { w, read } = stairs(step);
      w.sim.setBlock(4, 13, 0, B.REDSTONE_BLOCK); w.run(4);
      expect(read()).toEqual([0, 0, 0, 15]);
    });
  }

  it('still carries a signal both ways on stone', () => {
    const up = stairs(B.STONE);
    up.w.sim.setBlock(-1, 10, 0, B.REDSTONE_BLOCK); up.w.run(4);
    expect(up.read()).toEqual([15, 14, 13, 12]);
    const down = stairs(B.STONE);
    down.w.sim.setBlock(4, 13, 0, B.REDSTONE_BLOCK); down.w.run(4);
    expect(down.read()).toEqual([12, 13, 14, 15]);
  });

  it('is cut by a solid block above the lower dust but not by glass', () => {
    const cut = stairs(B.STONE);
    cut.w.sim.setBlock(0, 11, 0, B.STONE);
    cut.w.sim.setBlock(-1, 10, 0, B.REDSTONE_BLOCK); cut.w.run(4);
    expect(cut.read()).toEqual([15, 0, 0, 0]);
    const open = stairs(B.STONE);
    open.w.sim.setBlock(0, 11, 0, B.GLASS);
    open.w.sim.setBlock(-1, 10, 0, B.REDSTONE_BLOCK); open.w.run(4);
    expect(open.read()).toEqual([15, 14, 13, 12]);
  });

  it('keeps a lamp lit that is fed from a lower line through a glass step, when the upper line changes', () => {
    const { w, read } = stairs(B.GLASS);
    w.sim.setBlock(-1, 10, 0, B.REDSTONE_BLOCK); w.run(4);
    w.sim.setBlock(4, 13, 0, B.REDSTONE_WIRE); w.run(4);
    expect(read()).toEqual([15, 14, 13, 12]);
    expect(power(w.at(4, 13, 0))).toBe(11);
    w.sim.setBlock(4, 13, 0, 0); w.run(4);
    expect(read()).toEqual([15, 14, 13, 12]);
  });
});

describe('v103.1 release', () => {
  it('turns the waterfall mist and spray particles off', () => {
    expect(readFileSync('src/rendering/Particles.ts', 'utf8')).toMatch(/waterfallMist = false;/);
  });

  it('is version 1.3.1 or later on protocol 88', () => {
    expect(GAME_VERSION.localeCompare('1.3.1', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
  });
});
