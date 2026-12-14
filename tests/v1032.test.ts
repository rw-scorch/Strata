import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, blockId, blockMeta, makeBlock, STRAW_BED, BED_HEAD, bedId, bedPartner } from '../src/core/blocks';
import { newPlayer } from '../src/core/sim/WorldSim';
import { PISTON_EXT, W, E } from '../src/core/sim/redstone';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

function world() {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, 9, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  return { sim, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), at: (x: number, y: number, z: number) => store.getBlock(x, y, z), run: (n: number) => { for (let i = 0; i < n; i++) sim.tick(); } };
}
const where = (w: ReturnType<typeof world>) => (blockId(w.at(1, 14, 0)) === B.COBBLESTONE ? 1 : blockId(w.at(2, 14, 0)) === B.COBBLESTONE ? 2 : 0);

describe('sticky pistons on short pulses, as in Java', () => {
  it('drops its block on one observer pulse and picks it up again on the next', () => {
    const w = world();
    w.set(0, 14, 0, makeBlock(B.STICKY_PISTON, E));
    w.set(1, 14, 0, B.COBBLESTONE);
    w.set(-1, 14, 0, makeBlock(B.OBSERVER, W));
    w.run(6);
    w.set(-2, 14, 0, B.STONE); w.run(10);
    expect(where(w)).toBe(2);
    w.set(-2, 14, 0, 0); w.run(10);
    expect(where(w)).toBe(1);
    w.set(-2, 14, 0, B.STONE); w.run(10);
    expect(where(w)).toBe(2);
    expect(blockMeta(w.at(0, 14, 0)) & PISTON_EXT).toBeFalsy();
    expect(blockId(w.at(1, 14, 0))).toBe(0);
  });

  it('picks up a block two in front after a short pulse with nothing on its face', () => {
    const w = world();
    w.set(0, 14, 0, makeBlock(B.STICKY_PISTON, E));
    w.set(2, 14, 0, B.COBBLESTONE);
    w.set(-1, 14, 0, B.REDSTONE_BLOCK); w.run(2);
    w.set(-1, 14, 0, 0); w.run(8);
    expect(where(w)).toBe(1);
    expect(blockId(w.at(2, 14, 0))).toBe(0);
  });

  it('leaves no piston head behind after a short pulse with nothing to move', () => {
    const w = world();
    w.set(0, 14, 0, makeBlock(B.STICKY_PISTON, E));
    w.set(-1, 14, 0, B.REDSTONE_BLOCK); w.run(1);
    w.set(-1, 14, 0, 0); w.run(8);
    expect(blockId(w.at(1, 14, 0))).toBe(0);
    expect(blockMeta(w.at(0, 14, 0)) & PISTON_EXT).toBeFalsy();
  });
});

describe('straw beds, as on the wiki', () => {
  function village() {
    const gen = new WorldGenerator(1040, null);
    const blocks = new Map<string, number>(), G = 64;
    const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const base = (y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
    const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
    const sim = new WorldSim({ seed: 1040, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
    sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 3000;
    let now = 100000; sim.setNow(now);
    const p = newPlayer('ann', 'ann', 'creative', { x: 80.5, y: G + 1, z: 80.5 }); sim.addPlayer(p);
    const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
    const bed = (x: number, z: number, id: number) => { const foot = makeBlock(id, 0); const [hx, hy, hz] = bedPartner(x, G + 1, z, foot); sim.setBlock(x, G + 1, z, foot); sim.setBlock(hx, hy, hz, makeBlock(id, BED_HEAD)); return [hx, hy, hz]; };
    const villager = (x: number, z: number) => { const v = sim.spawnMob('villager', x, G + 1, z); v.prof = 1; v.persistent = true; return v; };
    return { sim, ticks, bed, villager };
  }

  it('are never claimed by a villager', () => {
    const w = village();
    w.bed(6, 0, STRAW_BED);
    const v = w.villager(0.5, 0.5);
    w.ticks(400);
    expect(v.bedAt).toBeUndefined();
  });

  it('do not stop a villager claiming a real bed farther away', () => {
    const w = village();
    w.bed(4, 0, STRAW_BED);
    const real = w.bed(20, 0, bedId('red'));
    const v = w.villager(0.5, 0.5);
    w.ticks(400);
    expect(v.bedAt).toEqual(real);
  });
});

describe('v103.2 release', () => {
  it('is version 1.3.2 on protocol 88', () => {
    expect(GAME_VERSION.localeCompare('1.3.2', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(88);
  });
});
