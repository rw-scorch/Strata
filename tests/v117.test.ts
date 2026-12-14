import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer, ITEM_CURRENT } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { I } from '../src/core/items';
import { waterFlowAt, waterContact } from '../src/core/physics';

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


const F = 9, Y = F + 1;
function channel(w: ReturnType<typeof world>, len = 8, floor = B.STONE) {
  for (let x = -1; x <= len; x++) {
    w.store.setBlock(x, F, 0, floor);
    w.store.setBlock(x, Y, -1, B.STONE); w.store.setBlock(x, Y, 1, B.STONE);
  }
  w.store.setBlock(-1, Y, 0, B.STONE);
  for (let x = 0; x < len; x++) w.store.setBlock(x, Y, 0, makeBlock(B.WATER, Math.min(7, x)));
}

describe('water flow, read from Java', () => {
  it('a stream flows away from its source, and the source itself pushes toward the stream', () => {
    const w = world();
    channel(w);
    expect(waterFlowAt(w.store, 3, Y, 0)).toEqual([1, 0, 0]);
    expect(waterFlowAt(w.store, 0, Y, 0)).toEqual([1, 0, 0]);
  });

  it('still source water has no current', () => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) w.store.setBlock(x, Y, z, makeBlock(B.WATER, 0));
    expect(waterFlowAt(w.store, 0, Y, 0)).toEqual([0, 0, 0]);
  });

  it('falling water beside a wall pulls down hard', () => {
    const w = world();
    w.store.setBlock(0, Y, 0, makeBlock(B.WATER, 8 | 1));
    w.store.setBlock(1, Y, 0, B.STONE);
    const f = waterFlowAt(w.store, 0, Y, 0);
    expect(f[1]).toBeLessThan(-0.9);
  });

  it('measures how deep a small body is in the water', () => {
    const w = world();
    channel(w);
    const c = waterContact(w.store, { x: 2.5, y: Y + 0.1, z: 0.5, vx: 0, vy: 0, vz: 0, hw: 0.125, h: 0.25 } as never)!;
    expect(c.h).toBeCloseTo(6 / 9 - 0.1, 5);
    expect(c.x).toBeCloseTo(1, 5);
    expect(waterContact(w.store, { x: 2.5, y: Y + 0.9, z: 0.5, vx: 0, vy: 0, vz: 0, hw: 0.125, h: 0.25 } as never)).toBeNull();
  });
});

describe('items carried by water at Java speed', () => {
  it('gets the current twice a tick, with Java drag in between', () => {
    const w = world();
    channel(w);
    const e = w.sim.spawnItem(2.5, Y + 0.1, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    e.vx = 0; e.vy = 0; e.vz = 0;
    w.run(1);
    expect(ITEM_CURRENT).toBeCloseTo(0.28, 10);
    expect(e.vx / 20).toBeCloseTo(0.014 * 0.99 * 0.98 + 0.014, 6);
    expect(e.vz).toBeCloseTo(0, 6);
  });

  it('is much faster than before: it runs the length of a stream quickly', () => {
    const w = world();
    channel(w, 8);
    const e = w.sim.spawnItem(0.5, Y + 0.2, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    e.vx = 0; e.vy = 0; e.vz = 0;
    let t = 0;
    while (e.x < 7 && t < 200) { w.run(1); t++; }
    expect(e.x).toBeGreaterThanOrEqual(7);
    expect(t).toBeLessThan(30);
  });

  it('slides further on ice than on stone, with Java ground friction', () => {
    const go = (floor: number) => {
      const w = world();
      for (let x = -2; x <= 40; x++) for (let z = -1; z <= 1; z++) w.store.setBlock(x, F, z, floor);
      const e = w.sim.spawnItem(0.5, Y, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
      w.run(5);
      e.vx = 6; e.vy = 0; e.vz = 0;
      w.run(20);
      return e.x;
    };
    expect(go(B.ICE)).toBeGreaterThan(go(B.STONE) + 2);
  });
});

describe('shape updates as their own pass, read from Java', () => {
  it('uses Java\'s shape order: west, east, north, south, down, up', async () => {
    const { SHAPE_ORDER, DIR6 } = await import('../src/core/sim/redstone');
    expect(SHAPE_ORDER.map((d) => DIR6[d])).toEqual([[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0]]);
  });

  it('pops attached blocks in that order when their block is removed', () => {
    const events: { e: string; x?: number; y?: number; z?: number; v?: number }[] = [];
    const w = world(F, events as never);
    const c = Y + 2;
    w.store.setBlock(0, c, 0, B.STONE);
    w.store.setBlock(-1, c, 0, makeBlock(B.TORCH, 2));
    w.store.setBlock(1, c, 0, makeBlock(B.TORCH, 4));
    w.store.setBlock(0, c, -1, makeBlock(B.TORCH, 3));
    w.store.setBlock(0, c, 1, makeBlock(B.TORCH, 1));
    w.store.setBlock(0, c + 1, 0, makeBlock(B.TORCH, 0));
    events.length = 0;
    w.sim.setBlock(0, c, 0, 0);
    const pops = events.filter((e) => e.e === 'block' && e.v === 0 && !(e.x === 0 && e.y === c && e.z === 0)).map((e) => [e.x, e.y! - c, e.z]);
    expect(pops).toEqual([[-1, 0, 0], [1, 0, 0], [0, 0, -1], [0, 0, 1], [0, 1, 0]]);
  });

  it('an observer watching an attached block fires when that block pops off', () => {
    const w = world();
    const c = Y + 2;
    w.store.setBlock(0, c, 0, B.STONE);
    w.store.setBlock(-1, c, 0, makeBlock(B.TORCH, 2));
    w.store.setBlock(-2, c, 0, makeBlock(B.OBSERVER, 1));
    w.sim.setBlock(0, c, 0, 0);
    expect(w.name(-1, c, 0)).toBe('air');
    w.run(3);
    expect(w.meta(-2, c, 0) & 8).toBe(8);
  });

  it('sends neighbour updates before shape updates, so a block\'s own neighbours react first', () => {
    const order: string[] = [];
    const w = world();
    const rs = w.sim.rs as unknown as { neighborChanged: (x: number, y: number, z: number) => void; shapeChanged: (x: number, y: number, z: number, f: number, l: number) => void };
    const nc = rs.neighborChanged.bind(rs), sc = rs.shapeChanged.bind(rs);
    rs.neighborChanged = (x, y, z) => { order.push('nc'); nc(x, y, z); };
    rs.shapeChanged = (x, y, z, f, l) => { order.push('pp'); sc(x, y, z, f, l); };
    w.sim.setBlock(5, Y + 3, 5, B.STONE);
    expect(order.indexOf('pp')).toBeGreaterThan(order.lastIndexOf('nc'));
    expect(order.filter((o) => o === 'pp').length).toBe(6);
  });
});

describe('v117 release', () => {
  it('is version 1.17.0 on protocol 93, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.17.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(GAME_VERSION.localeCompare('1.16.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
