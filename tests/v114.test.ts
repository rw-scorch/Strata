import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';

import { NB, WB } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

function world(floorY = 9, events: { e: string; s?: string }[] = []) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -32; x <= 63; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, floorY, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: (ev) => { events.push(ev as { e: string; s?: string }); }, validateMoves: false, authoritative: true, spawn: { x: 0, y: floorY + 1, z: 0 } });
  const p = newPlayer('a', 'A', 'creative', { x: 0.5, y: floorY + 1, z: -14.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = floorY + 1; p.z = -14.5;
  const set = (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v);
  const at = (x: number, y: number, z: number) => store.getBlock(x, y, z);
  const name = (x: number, y: number, z: number) => getBlock(at(x, y, z)).key;
  const meta = (x: number, y: number, z: number) => blockMeta(at(x, y, z));
  const power = (x: number, y: number, z: number) => blockMeta(at(x, y, z)) & 15;
  const run = (n: number) => { for (let i = 0; i < n; i++) sim.tick(); };
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item);
  return { sim, store, p, set, at, name, meta, power, run, items };
}

function block(key: string, meta = 0): number {
  const d = BLOCKS.find((b) => b && b.key === key);
  if (!d) throw new Error('no block ' + key);
  const e = d as unknown as { ext?: number; species?: { base: number; s: number } };
  if (e.ext !== undefined) return X(e.ext);
  if (e.species) return sp(e.species.base, e.species.s, meta);
  return makeBlock(d.id, meta);
}



describe('frozen wind charges', () => {
  function shot(web: number) {
    const w = world();
    const y = 40;
    if (web) w.set(1, y + 1, 0, makeBlock(web, 0));
    w.set(3, y - 1, 0, makeBlock(B.PISTON, 3));
    w.set(3, y, 0, B.STONE);
    w.run(4);
    const e = w.sim.launchWind(0.5, y + 1.5, 0.5, 1, 0, 0, 2, {});
    for (let t = 0; t < 26; t++) w.run(1);
    w.set(2, y - 1, 0, B.REDSTONE_BLOCK);
    w.run(4);
    return { w, e };
  }

  it('a charge that went through a cobweb stands still when a piston pushes it, and stays', () => {
    const { w, e } = shot(NB.COBWEB);
    expect(w.sim.entities.has(e.id)).toBe(true);
    expect(e.vx).toBe(0); expect(e.vy).toBe(0); expect(e.vz).toBe(0);
    const x = e.x, y = e.y;
    w.run(400);
    expect(w.sim.entities.has(e.id)).toBe(true);
    expect(e.x).toBe(x); expect(e.y).toBe(y);
  });

  it('powder snow marks a charge the same way', () => {
    const { e } = shot(WB.POWDER_SNOW);
    expect(Math.hypot(e.vx, e.vy, e.vz)).toBe(0);
  });

  it('a charge that went through nothing keeps flying when pushed', () => {
    const { e } = shot(0);
    expect(e.vx).toBeGreaterThan(0);
    expect(e.y).toBeGreaterThan(41.6);
  });

  it('a frozen charge goes off when a player walks into it', () => {
    const { w, e } = shot(NB.COBWEB);
    w.p.x = e.x; w.p.y = e.y - 1; w.p.z = e.z;
    w.run(2);
    expect(w.sim.entities.has(e.id)).toBe(false);
  });
});

describe('bigger chunk resets', () => {
  it('/resetchunk takes a radius up to 16 (33 x 33 chunks)', () => {
    const w = world();
    w.p.op = true;
    expect(w.sim.command(w.p, '/resetchunk 17')).toMatch(/0 to 16/);
    expect(w.sim.command(w.p, '/resetchunk 16')).not.toMatch(/Usage/);
    expect(w.sim.command(w.p, '/resetchunk 8')).not.toMatch(/Usage/);
  });
});

describe('v114 release', () => {
  it('is version 1.14.0 or later on protocol 92, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.14.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});

