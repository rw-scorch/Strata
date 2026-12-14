import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { PISTON_EXT } from '../src/core/sim/redstone';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

function world(floorY = 9) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -32; x <= 63; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, floorY, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: floorY + 1, z: 0 } });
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

const UP = 3, DOWN = 2, EAST = 1;

describe('note blocks pass on their change', () => {
  it('a note block wakes the piston below it, so a short pulse makes a sticky piston drop its block', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, makeBlock(B.STICKY_PISTON, EAST));
    w.set(1, y, 0, B.IRON_BLOCK);
    w.set(0, y + 1, 0, block('note_block'));
    w.set(-1, y + 1, 0, B.STONE);
    w.set(-1, y, 0, makeBlock(B.OBSERVER, DOWN));
    w.run(10);
    expect(w.name(1, y, 0)).toBe('iron_block');
    w.set(-1, y - 1, 0, B.STONE);
    w.run(12);
    expect(w.meta(0, y, 0) & PISTON_EXT).toBe(0);
    expect(w.name(1, y, 0)).toBe('air');
    expect(w.name(2, y, 0)).toBe('iron_block');
  });
});

const DOOR_ROWS = [
  '2 2 3 3 3 3 3 2 2 2',
  '0 0 69 453 327725 453 327725 1209 0 0',
  '0 0 327725 197 3523 967 709 0 0 0',
  '0 0 709 0 709 967 69 0 0 0',
  '0 966 69 455 45 45 45 0 0 0',
  '0 0 455 45 0 0 0 45 199 69',
  '0 709 455 45 0 0 0 45 199 965',
  '0 69 327725 45 0 0 0 45 39 965',
  '0 967 3792 0 45 45 45 0 965 979',
  '0 0 197 69 711 711 711 270472 979 0',
  '0 0 0 327725 197 197 467 467 0 0',
];

function rsDoor() {
  const w = world();
  DOOR_ROWS.forEach((r, i) => r.split(' ').map(Number).forEach((v, j) => w.store.setBlock(-10 + j, 6 + i, 22, v)));
  w.sim.rs.revalidateChunk(w.store.raw!(-1, 1)!, -1, 1);
  const iron = () => { const out: string[] = []; for (let y = 9; y <= 15; y++) for (let x = -9; x <= -1; x++) if (w.name(x, y, 22) === 'iron_block') out.push(`${x},${y}`); return out.sort(); };
  const flick = () => w.sim.rs.use(-3, 7, 22, w.at(-3, 7, 22));
  return { w, iron, flick };
}

const HOLE = ['-6,11', '-5,11', '-4,11', '-6,12', '-5,12', '-4,12', '-6,13', '-5,13', '-4,13'];

describe('the 3x3 flush piston door from the Drafting Studio world', () => {
  it('closes the whole 3x3 opening and opens back to the same frame, cycle after cycle', () => {
    const { w, iron, flick } = rsDoor();
    w.run(40);
    const open = iron();
    expect(open).toHaveLength(12);
    expect(open.filter((p) => HOLE.includes(p))).toEqual([]);
    for (let cycle = 0; cycle < 3; cycle++) {
      flick(); w.run(40);
      expect(iron().filter((p) => HOLE.includes(p)).sort(), `closed, cycle ${cycle}`).toEqual([...HOLE].sort());
      expect(iron()).toHaveLength(12);
      flick(); w.run(40);
      expect(iron(), `open, cycle ${cycle}`).toEqual(open);
    }
  });
});

describe('v112 release', () => {
  it('is version 1.12.0 or later on protocol 92, so v111 and v112 players can still play together, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.12.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
