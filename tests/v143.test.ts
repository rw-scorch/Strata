import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, RF, blockId, makeBlock } from '../src/core/blocks';
import { E, pushReaction } from '../src/core/sim/redstone';
import { RAIL_POWERED } from '../src/core/rails';
import { I } from '../src/core/items';
import { GAME_VERSION } from '../src/core/constants';
import { ICON_SIZE } from '../src/resources/TextureAtlas';

type P = [number, number, number, number];
const key = (k: string) => BLOCKS.find((d) => d && d.key === k)!.id;
const S = B.SLIME_BLOCK, T = B.TNT, WALL = makeBlock(key('cobblestone_wall'), 0), RAIL = makeBlock(B.DETECTOR_RAIL, 1);
const wallFan = (towardSupport: number) => makeBlock(RF.DEAD_CORAL_FAN, 1 + towardSupport);
const floorFan = makeBlock(RF.DEAD_CORAL_FAN, 0);
const Y = 15;

function world() {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint16Array(16 * 16 * 256)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, 9, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  let now = 1e5;
  const tick = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const watcher = newPlayer('w', 'Watcher', 'creative', { x: 2.5, y: 10, z: 8.5 });
  sim.addPlayer(watcher);
  Object.assign(watcher, { x: 2.5, y: 10, z: 8.5 });
  return { sim, store, tick };
}

/** Sticky piston pushing east. Top row: slime, detector rail with minecart, wall. Under them a slime row; the middle slime is powered by the rail and sits next to the TNT. */
const FRAME: P[] = [[0, Y, 0, makeBlock(B.STICKY_PISTON, E)], [1, Y, 0, S], [2, Y, 0, RAIL], [3, Y, 0, WALL], [1, Y - 1, 0, S], [2, Y - 1, 0, S]];
const FRONT_SLIME: P = [3, Y - 1, 0, S];

const DESIGNS: { name: string; parts: P[]; tnt: [number, number, number][]; push: number; pull: number }[] = [
  { name: 'push duper (wall fan under the TNT)', parts: [[1, Y - 2, 0, S], [2, Y - 2, 0, S], [2, Y - 2, -1, wallFan(2)]], tnt: [[2, Y - 1, -1]], push: 1, pull: 0 },
  { name: 'two-way duper (fan support entered from both sides)', parts: [[1, Y - 2, 0, S], [2, Y - 2, 0, S], [3, Y - 2, 0, S], [2, Y - 2, -1, wallFan(2)]], tnt: [[2, Y - 1, -1]], push: 1, pull: 1 },
  { name: 'pull duper', parts: [[2, Y - 2, 0, S], [3, Y - 2, 0, S], [2, Y - 2, -1, wallFan(2)]], tnt: [[2, Y - 1, -1]], push: 0, pull: 1 },
  { name: 'floor fan duper (fan standing beside the TNT)', parts: [[2, Y - 2, 0, S], [2, Y - 2, -1, S], [2, Y - 2, -2, S], [1, Y - 2, -2, S], [2, Y - 1, -2, floorFan]], tnt: [[2, Y - 1, -1]], push: 1, pull: 0 },
  { name: 'double duper (TNT on both sides)', parts: [[1, Y - 2, 0, S], [2, Y - 2, 0, S], [2, Y - 2, -1, wallFan(2)], [2, Y - 2, 1, wallFan(0)]], tnt: [[2, Y - 1, -1], [2, Y - 1, 1]], push: 2, pull: 0 },
];

const isFan = (v: number) => blockId(v) === RF.DEAD_CORAL_FAN;

describe('TNT dupers built the Java way', () => {
  it.each(DESIGNS)('$name primes TNT every cycle and keeps its TNT', ({ parts, tnt, push, pull }) => {
    const w = world();
    const all = [...FRAME, ...parts].sort((a, b) => a[1] - b[1] || Number(isFan(a[3])) - Number(isFan(b[3])));
    for (const [x, y, z, v] of all) w.sim.setBlock(x, y, z, v);
    for (const [x, y, z] of tnt) w.sim.setBlock(x + 1, y, z, T);
    const cart = w.sim.placeCart(null, 2, Y, 0, false)!;
    w.tick(3);
    expect(blockId(w.store.getBlock(2, Y, 0))).toBe(B.DETECTOR_RAIL);
    expect(w.store.getBlock(2, Y, 0) >>> 8 & RAIL_POWERED).toBeTruthy();
    const primed = () => { const l = [...w.sim.entities.values()].filter((e) => e.kind === 'tnt'); for (const e of l) w.sim.entities.delete(e.id); return l.length; };
    expect(primed()).toBe(0);
    w.sim.setBlock(-1, Y, 0, B.REDSTONE_BLOCK); w.tick(8);
    w.sim.setBlock(4, Y - 1, 0, S); w.tick(2);
    expect(primed()).toBe(0);
    const tntBlocks = () => { let n = 0; for (let x = 0; x < 8; x++) for (let y = Y - 3; y <= Y + 1; y++) for (let z = -3; z <= 3; z++) if (blockId(w.store.getBlock(x, y, z)) === T) n++; return n; };
    w.sim.setBlock(-1, Y, 0, 0); w.tick(8);
    primed();
    for (let c = 0; c < 4; c++) {
      w.sim.setBlock(-1, Y, 0, B.REDSTONE_BLOCK); w.tick(8);
      expect(primed()).toBe(push);
      expect(tntBlocks()).toBe(tnt.length);
      expect(cart.x).toBeCloseTo(3.5, 1);
      w.sim.setBlock(-1, Y, 0, 0); w.tick(8);
      expect(primed()).toBe(pull);
      expect(tntBlocks()).toBe(tnt.length);
      expect(cart.x).toBeCloseTo(2.5, 1);
    }
  });

  it('placing the minecart or the TNT next to the powered slime primes it, as in Java', () => {
    const w = world();
    for (const [x, y, z, v] of [...FRAME, FRONT_SLIME].sort((a, b) => a[1] - b[1])) w.sim.setBlock(x, y, z, v);
    w.sim.setBlock(2, Y - 1, -1, T);
    w.sim.placeCart(null, 2, Y, 0, false);
    w.tick(3);
    expect(blockId(w.store.getBlock(2, Y - 1, -1))).toBe(0);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'tnt')).toBe(true);
  });

  it('pushes dead coral fans but still breaks living ones', () => {
    expect(pushReaction(makeBlock(RF.DEAD_CORAL_FAN, 0))).toBe('normal');
    expect(pushReaction(makeBlock(RF.DEAD_CORAL_FAN + 3, 2))).toBe('normal');
    expect(pushReaction(makeBlock(RF.CORAL_FAN, 0))).toBe('destroy');
  });

  it('a wall fan pops when its slime moves away, and a fan pushed along with its slime survives', () => {
    const w = world();
    w.sim.setBlock(0, Y, 0, makeBlock(B.STICKY_PISTON, E));
    w.sim.setBlock(1, Y, 0, S);
    w.sim.setBlock(1, Y, -1, wallFan(2));
    w.sim.setBlock(-1, Y, 0, B.REDSTONE_BLOCK); w.tick(6);
    expect(isFan(w.store.getBlock(2, Y, -1))).toBe(true);
    expect(isFan(w.store.getBlock(1, Y, -1))).toBe(false);
  });

  it('rails and fans carried by pistons do not shove the minecart riding on them', () => {
    const w = world();
    w.sim.setBlock(0, Y, 0, makeBlock(B.STICKY_PISTON, E));
    w.sim.setBlock(1, Y, 0, S);
    w.sim.setBlock(1, Y + 1, 0, B.WOOL ?? B.STONE);
    w.sim.setBlock(2, Y, 0, S);
    w.sim.setBlock(2, Y + 1, 0, RAIL);
    const cart = w.sim.placeCart(null, 2, Y + 1, 0, false)!;
    w.sim.setBlock(3, Y + 1, 0, WALL);
    w.sim.setBlock(3, Y, 0, S);
    w.sim.setBlock(-1, Y, 0, B.REDSTONE_BLOCK); w.tick(6);
    expect(cart.x).toBeCloseTo(3.5, 1);
  });
});

describe('hopper speed', () => {
  const hopperLine = (rules: { hopperCooldown?: number; hopperItems?: number }) => {
    const w = world();
    Object.assign(w.sim.settings, rules);
    w.sim.setBlock(0, 12, 0, B.CHEST);
    w.sim.setBlock(0, 11, 0, makeBlock(B.HOPPER, 2));
    w.sim.setBlock(0, 10, 0, B.CHEST);
    w.sim.ensureBlockEntity(0, 12, 0)!.items[0] = { id: I.STICK, count: 64 };
    return { w, moved: () => (w.sim.getBlockEntity(0, 10, 0)?.items ?? []).reduce((n, s) => n + (s?.count ?? 0), 0) };
  };

  it('moves one item every 8 ticks by default, like Java', () => {
    const { w, moved } = hopperLine({});
    w.tick(80);
    expect(moved()).toBeGreaterThanOrEqual(8);
    expect(moved()).toBeLessThanOrEqual(11);
  });

  it('can run faster and move more items per transfer', () => {
    const fast = hopperLine({ hopperCooldown: 2 });
    fast.w.tick(80);
    expect(fast.moved()).toBeGreaterThanOrEqual(35);
    const bulk = hopperLine({ hopperItems: 8 });
    bulk.w.tick(80);
    expect(bulk.moved()).toBeGreaterThanOrEqual(60);
  });

  it('is set with operator-only gamerules that are saved with the world', () => {
    const { w } = hopperLine({});
    const op = newPlayer('o', 'Op', 'survival', { x: 0.5, y: 10, z: 3.5 });
    w.sim.addPlayer(op);
    expect(w.sim.command(op, '/gamerule hopperCooldown 4')).toMatch(/permission|operator|not allowed/i);
    op.op = true;
    expect(w.sim.command(op, '/gamerule hopperCooldown 4')).toMatch(/4/);
    expect(w.sim.command(op, '/gamerule hopperItems 0')).toMatch(/1 to 64/);
    expect(w.sim.command(op, '/gamerule hopperItems 16')).toMatch(/16/);
    expect(w.sim.settings.hopperCooldown).toBe(4);
    expect(w.sim.settings.hopperItems).toBe(16);
  });
});

describe('inventory icons', () => {
  it('are drawn at 64 pixels so block textures stay sharp', () => {
    expect(ICON_SIZE).toBe(64);
  });
});

it('is version 1.43.0 or later', () => {
  expect(GAME_VERSION.localeCompare('1.43.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
});
