import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { PISTON_EXT, LEVER_ON, javaHashOrder } from '../src/core/sim/redstone';
import { SENSOR_COOL } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { ruleSnapshot } from '../src/core/sim/WorldSim';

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


const EAST = 1;
const COPPER_BULB = 174, OAK_SHELF = 1570;
type W = ReturnType<typeof world>;

function budPiston(w: W, y: number, setup: () => void) {
  w.set(0, y, 0, makeBlock(B.PISTON, EAST));
  setup();
  w.run(6);
  w.store.setBlock(0, y + 2, 0, B.REDSTONE_BLOCK);
  return () => !!(w.meta(0, y, 0) & PISTON_EXT);
}

function spy(w: W) {
  const rs = w.sim.rs as unknown as { updateNeighbors: (x: number, y: number, z: number, skip?: number) => void; neighborChanged: (x: number, y: number, z: number) => void };
  const sent: string[] = [], heard: string[] = [];
  const un = rs.updateNeighbors.bind(rs), nc = rs.neighborChanged.bind(rs);
  rs.updateNeighbors = (x, y, z, skip) => { sent.push(`${x},${y},${z}`); un(x, y, z, skip); };
  rs.neighborChanged = (x, y, z) => { heard.push(`${x},${y},${z}`); nc(x, y, z); };
  return { sent, heard };
}

describe('torches tell the blocks right beside them', () => {
  it('a torch that turns off turns off the lamp next to it', () => {
    const w = world();
    const y = 10;
    w.set(0, y, 0, B.STONE);
    w.set(0, y + 1, 0, B.REDSTONE_TORCH);
    w.set(1, y + 1, 0, B.REDSTONE_LAMP);
    w.set(-1, y, 0, B.REDSTONE_WIRE);
    w.run(10);
    expect(w.name(1, y + 1, 0)).toBe('redstone_lamp_lit');
    w.set(-2, y, 0, B.REDSTONE_BLOCK);
    w.run(12);
    expect(w.name(0, y + 1, 0)).toBe('unlit_redstone_torch');
    expect(w.name(1, y + 1, 0)).toBe('redstone_lamp');
  });
});

describe('the update queue runs a batch in the order it was sent', () => {
  it('updates sent together while another update is running are handled first-sent first', () => {
    const w = world();
    const rs = w.sim.rs as unknown as { updateNeighbors: (x: number, y: number, z: number) => void; neighborChanged: (x: number, y: number, z: number) => void };
    const nc = rs.neighborChanged.bind(rs);
    const heard: string[] = [];
    rs.neighborChanged = (x, y, z) => {
      heard.push(`${x},${y},${z}`);
      if (x === 99 && y === 50 && z === 0) { rs.updateNeighbors(200, 50, 0); rs.updateNeighbors(300, 50, 0); }
      nc(x, y, z);
    };
    rs.updateNeighbors(100, 50, 0);
    const a = heard.indexOf('199,50,0'), b = heard.indexOf('299,50,0'), rest = heard.indexOf('101,50,0');
    expect(a).toBeGreaterThan(-1);
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(rest);
  });
});

describe('levers and buttons update like Java', () => {
  it('a lever updates around itself twice, then around the block it hangs on', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, B.STONE);
    w.set(0, y + 1, 0, makeBlock(B.LEVER, 0));
    w.run(4);
    const { sent } = spy(w);
    w.sim.rs.use(0, y + 1, 0, w.at(0, y + 1, 0));
    expect(w.meta(0, y + 1, 0) & LEVER_ON).toBe(LEVER_ON);
    expect(sent.slice(0, 3)).toEqual([`0,${y + 1},0`, `0,${y + 1},0`, `0,${y},0`]);
  });
});

describe('pistons update where blocks left, not where they are going', () => {
  it('a block pushed next to a waiting piston only wakes it when the block lands', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => { w.set(-1, y - 2, 0, makeBlock(B.PISTON, 3)); w.set(-1, y - 1, 0, B.STONE); });
    expect(ext()).toBe(false);
    w.set(-2, y - 2, 0, B.REDSTONE_BLOCK);
    w.run(1);
    expect(w.name(-1, y - 1, 0)).toBe('moving_piston');
    expect(w.name(-1, y, 0)).toBe('moving_piston');
    expect(ext()).toBe(false);
    w.run(1);
    expect(ext()).toBe(false);
    w.run(2);
    expect(w.name(-1, y, 0)).toBe('stone');
    expect(ext()).toBe(true);
  });
});

describe('blocks whose change Java passes on', () => {
  it('a copper bulb that toggles wakes a waiting piston beside it', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => w.set(-1, y, 0, makeBlock(COPPER_BULB, 0)));
    expect(ext()).toBe(false);
    w.set(-2, y, 0, B.REDSTONE_BLOCK);
    w.run(4);
    expect(ext()).toBe(true);
  });

  it('a sculk sensor coming out of its cooldown wakes a waiting piston beside it', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => w.set(-1, y, 0, block('sculk_sensor')));
    w.store.setBlock(-1, y, 0, block('sculk_sensor', SENSOR_COOL));
    w.sim.rs.schedule(-1, y, 0, 1);
    expect(ext()).toBe(false);
    w.run(4);
    expect(w.meta(-1, y, 0) & SENSOR_COOL).toBe(0);
    expect(ext()).toBe(true);
  });

  it('changing a repeater delay wakes a waiting piston beside it', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => { w.set(-1, y - 1, 0, B.STONE); w.set(-1, y, 0, makeBlock(B.REPEATER, 0)); });
    expect(ext()).toBe(false);
    w.sim.rs.use(-1, y, 0, w.at(-1, y, 0));
    w.run(4);
    expect(ext()).toBe(true);
  });

  it('a shelf that becomes powered wakes a waiting piston beside it', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => w.set(-1, y, 0, makeBlock(OAK_SHELF, 0)));
    expect(ext()).toBe(false);
    w.set(-2, y, 0, B.REDSTONE_BLOCK);
    w.run(4);
    expect(ext()).toBe(true);
  });
});

describe('bells', () => {
  it('a bell rings when it gets a signal, once per rising edge', () => {
    const events: { e: string; s?: string }[] = [];
    const w = world(9, events);
    const y = 10;
    w.set(0, y, 0, B.BELL);
    w.run(4);
    const rings = () => events.filter((e) => e.e === 'sound' && e.s === 'bell.ring').length;
    expect(rings()).toBe(0);
    w.set(1, y, 0, B.REDSTONE_BLOCK);
    w.run(2);
    expect(rings()).toBe(1);
    w.set(-1, y, 0, B.REDSTONE_BLOCK);
    w.run(2);
    expect(rings()).toBe(1);
    w.set(1, y, 0, 0); w.set(-1, y, 0, 0);
    w.run(2);
    w.set(1, y, 0, B.REDSTONE_BLOCK);
    w.run(2);
    expect(rings()).toBe(2);
  });
});

describe('dust updates in Java order', () => {
  it('a dust piece that changes power updates itself and its neighbours in Java hash set order', () => {
    const w = world();
    w.set(0, 10, 0, B.REDSTONE_WIRE);
    w.run(4);
    const { sent } = spy(w);
    w.set(0, 10, 1, B.REDSTONE_BLOCK);
    expect(w.power(0, 10, 0)).toBe(15);
    const i = sent.indexOf('0,11,0');
    expect(sent.slice(i, i + 7)).toEqual(['0,11,0', '-1,10,0', '0,10,0', '0,9,0', '0,10,1', '1,10,0', '0,10,-1']);
  });

  it('a dust line still settles at the same strengths when it turns on and off', () => {
    const w = world();
    for (let x = 0; x < 16; x++) w.set(x, 10, 0, B.REDSTONE_WIRE);
    w.run(4);
    w.set(-1, 10, 0, B.REDSTONE_BLOCK);
    w.run(2);
    expect(Array.from({ length: 16 }, (_, x) => w.power(x, 10, 0))).toEqual([15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
    w.set(-1, 10, 0, 0);
    w.run(2);
    expect(Array.from({ length: 16 }, (_, x) => w.power(x, 10, 0)).every((p) => p === 0)).toBe(true);
  });
});

describe('placing and breaking follow Java order', () => {
  it('a placed torch updates around each neighbour first, then around itself', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, B.STONE);
    w.run(2);
    const { sent } = spy(w);
    w.set(0, y + 1, 0, B.REDSTONE_TORCH);
    expect(sent.slice(0, 7)).toEqual([`0,${y},0`, `0,${y + 2},0`, `0,${y + 1},-1`, `0,${y + 1},1`, `-1,${y + 1},0`, `1,${y + 1},0`, `0,${y + 1},0`]);
  });

  it('a broken powered lever updates itself and its block before the general update', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, B.STONE);
    w.set(0, y + 1, 0, makeBlock(B.LEVER, LEVER_ON));
    w.run(4);
    const { sent } = spy(w);
    w.set(0, y + 1, 0, 0);
    expect(sent.slice(0, 3)).toEqual([`0,${y + 1},0`, `0,${y},0`, `0,${y + 1},0`]);
  });

  it('a broken observer that is on tells the blocks around the block it was powering', () => {
    const w = world();
    const y = 40;
    const ext = budPiston(w, y, () => { w.set(-2, y, 0, makeBlock(B.OBSERVER, 0)); w.set(-1, y, 0, B.STONE); });
    w.store.setBlock(-2, y, 0, makeBlock(B.OBSERVER, 0 | 8));
    w.sim.rs.schedule(-2, y, 0, 5);
    expect(ext()).toBe(false);
    w.set(-2, y, 0, 0);
    w.run(1);
    expect(ext()).toBe(true);
  });
});

describe('pistons that pull back early', () => {
  it('a normal piston that pulls back early leaves its pushed blocks to land on time', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, makeBlock(B.PISTON, EAST));
    w.set(1, y, 0, B.STONE);
    w.set(2, y, 0, B.COBBLESTONE);
    w.run(4);
    w.set(-1, y, 0, B.REDSTONE_BLOCK);
    w.run(1);
    expect(w.name(2, y, 0)).toBe('moving_piston');
    w.set(-1, y, 0, 0);
    w.run(1);
    expect(w.meta(0, y, 0) & PISTON_EXT).toBe(0);
    expect(w.name(1, y, 0)).toBe('air');
    expect(w.name(2, y, 0)).toBe('moving_piston');
    expect(w.name(3, y, 0)).toBe('moving_piston');
    w.run(1);
    expect(w.name(2, y, 0)).toBe('stone');
    expect(w.name(3, y, 0)).toBe('cobblestone');
  });
});

describe('lightning rods', () => {
  it('a struck rod powers only the block it stands on', () => {
    const w = world();
    const y = 40;
    w.set(0, y, 0, B.STONE);
    w.set(0, y + 1, 0, block('lightning_rod', 3));
    w.set(1, y + 1, 0, B.REDSTONE_LAMP);
    w.set(1, y, 0, B.REDSTONE_LAMP);
    w.run(4);
    w.sim.rs.strikeRod(0, y + 1, 0);
    w.run(1);
    expect(w.name(1, y, 0)).toBe('redstone_lamp_lit');
    expect(w.name(1, y + 1, 0)).toBe('redstone_lamp');
  });
});

describe('v113 release', () => {
  it('orders seven positions the way Java hash sets do', () => {
    const pts: [number, number, number][] = [[0, 10, 0], [0, 9, 0], [0, 11, 0], [0, 10, -1], [0, 10, 1], [-1, 10, 0], [1, 10, 0]];
    expect(javaHashOrder(pts).map((p) => p.join(','))).toEqual(['0,11,0', '-1,10,0', '0,10,0', '0,9,0', '0,10,1', '1,10,0', '0,10,-1']);
  });

  it('is version 1.13.0 or later on protocol 92, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.13.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});

describe('starfall can be switched on and off', () => {
  it('operators turn it on and off with /starfall on and off on any world, and the choice is saved as a rule', () => {
    const w = world();
    const p = w.p;
    expect(w.sim.command(p, '/starfall on')).toMatch(/permission/);
    expect(w.sim.command(p, '/starfall')).toMatch(/starfall on/);
    p.op = true;
    expect(w.sim.command(p, '/starfall on')).toMatch(/Starfall is on/);
    w.run(2);
    expect(w.sim.starfall.next).toBeGreaterThan(w.sim.tickCount);
    expect(ruleSnapshot(w.sim.settings).starfall).toBe(true);
    expect(w.sim.command(p, '/starfall off')).toMatch(/Starfall is off/);
    w.run(2);
    expect(w.sim.starfall.next).toBe(-1);
    expect(ruleSnapshot(w.sim.settings).starfall).toBe(false);
  });

  it('the official SMP can switch it off too, and /gamerule starfall works', () => {
    const w = world();
    const p = w.p;
    p.op = true;
    w.sim.starfallOn = true;
    w.run(2);
    expect(w.sim.starfall.next).toBeGreaterThan(0);
    expect(w.sim.command(p, '/gamerule starfall false')).toMatch(/false/);
    w.run(2);
    expect(w.sim.starfall.next).toBe(-1);
    expect(w.sim.command(p, '/gamerule starfall true')).toMatch(/true/);
    w.run(2);
    expect(w.sim.starfall.next).toBeGreaterThan(0);
  });
});

