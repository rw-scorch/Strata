import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity, ruleSnapshot } from '../src/core/sim/WorldSim';
import { B, X, XV, makeBlock, blockId, trapdoorMeta } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { segmentHit } from '../src/core/physics';
import { NETHER_X } from '../src/core/dimension';
import { chunkNum } from '../src/core/sim/light';

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(seed = 1200) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const unloaded = new Set<string>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: (x, z) => !unloaded.has(`${x >> 4},${z >> 4}`),
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 3000;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5, mode: 'survival' | 'creative' = 'survival'): P => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const column = (x: number, z: number, h: number, floor: number) => {
    sim.setBlock(x, G, z, floor);
    for (let y = G + 1; y <= G + h; y++) sim.setBlock(x, y, z, makeBlock(B.WATER, 0));
    for (let y = G + 1; y <= G + h + 1; y++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) sim.setBlock(x + dx, y, z + dz, B.STONE);
  };
  const pearls = () => [...sim.entities.values()].filter((e) => e.kind === 'arrow' && e.type === 'pearl');
  return { sim, store, add, ticks, events, unloaded, column, pearls };
}

const SOUL = X(XV.SOUL_SAND);

describe('ender pearls, from Java', () => {
  it('never despawn with age while the owner is online', () => {
    const w = world();
    const p = w.add('a');
    w.column(5, 5, 4, SOUL);
    const e = w.sim.spawnPearl(p, 5.5, G + 2, 5.5, 0, 0, 0);
    w.ticks(2400);
    expect(w.sim.entities.get(e.id)).toBe(e);
    expect(e.y).toBeGreaterThan(G + 3.5);
    expect(e.y).toBeLessThan(G + 7);
  });

  it('follow Java projectile physics in a magma bubble column', () => {
    const w = world();
    const p = w.add('a');
    w.column(5, 5, 6, B.MAGMA_BLOCK);
    const e = w.sim.spawnPearl(p, 5.5, G + 4.3, 5.5, 0, 0, 0);
    e.age = 5;
    w.ticks(1);
    expect(e.vy).toBeCloseTo(-1.08, 5);
  });

  it('hit what they start inside, so closing a trapdoor on one sends the owner there', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5);
    w.sim.setBlock(8, G + 1, 8, makeBlock(42, trapdoorMeta(8, 0, false, false)));
    w.sim.spawnPearl(p, 8.5, G + 1.1, 8.5, 0, 0, 0);
    w.ticks(1);
    expect(w.pearls().length).toBe(0);
    expect(p.x).toBeCloseTo(8.5, 3);
    expect(p.z).toBeCloseTo(8.5, 3);
  });

  it('send the owner to where the pearl was before the hitting tick', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5, 'creative');
    w.sim.spawnPearl(p, 6.5, G + 1.5, 6.5, 0, -10, 0);
    w.ticks(1);
    expect(p.y).toBeCloseTo(G + 1.5, 3);
  });

  it('can carry the owner into another dimension', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5, 'creative');
    w.sim.spawnPearl(p, NETHER_X + 3.5, G + 1.5, 3.5, 0, -10, 0);
    w.ticks(1);
    expect(p.x).toBeCloseTo(NETHER_X + 3.5, 3);
  });

  it('only collide with collision shapes, not with grass-like blocks', () => {
    w0();
    function w0() {
      const store = { getBlock: (_x: number, y: number) => (y === 0 ? makeBlock(42, trapdoorMeta(8, 0, false, false)) : 0) };
      expect(segmentHit(store, 0.5, 0.1, 0.5, 0.5, 0.15, 0.5)?.t).toBe(0);
      expect(segmentHit(store, 0.5, 0.5, 0.5, 0.5, 0.4, 0.5)).toBeNull();
      const h = segmentHit(store, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5);
      expect(h?.t).toBeCloseTo(0.3125, 5);
      expect(h?.ny).toBe(1);
    }
  });

  it('are saved with the owner when they leave and come back when they join', () => {
    const w = world();
    const p = w.add('a');
    w.column(5, 5, 4, SOUL);
    w.sim.spawnPearl(p, 5.5, G + 2, 5.5, 0, 0, 0);
    w.ticks(40);
    const y = w.pearls()[0].y;
    w.sim.removePlayer('a');
    expect(w.pearls().length).toBe(0);
    expect(p.pearls?.length).toBe(1);
    expect(p.pearls![0].y).toBeCloseTo(y, 5);
    w.ticks(200);
    w.sim.addPlayer(p);
    expect(w.pearls().length).toBe(1);
    expect(w.pearls()[0].x).toBeCloseTo(5.5, 5);
    expect(p.pearls).toBeUndefined();
    expect(w.sim.pearlsOf('a').length).toBe(1);
  });

  it('vanish when the owner dies', () => {
    const w = world();
    const p = w.add('a');
    w.column(5, 5, 4, SOUL);
    w.sim.spawnPearl(p, 5.5, G + 2, 5.5, 0, 0, 0);
    w.ticks(5);
    p.dead = true;
    w.ticks(2);
    expect(w.pearls().length).toBe(0);
  });
});

describe('chunk tickets, from Java', () => {
  it('a pearl keeps its own chunk entity ticking and a 5 x 5 area loaded while the owner is online', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5);
    p.x = 3000; p.z = 3000;
    const cx = 100, cz = 100;
    w.column(cx * 16 + 5, cz * 16 + 5, 4, SOUL);
    const e = w.sim.spawnPearl(p, cx * 16 + 5.5, G + 2, cz * 16 + 5.5, 0, 0, 0);
    w.ticks(30);
    expect(w.sim.isTicking(e.x, e.z)).toBe(true);
    expect(e.age).toBeGreaterThan(20);
    expect(w.sim.ticketLevel(cx, cz)).toBe(31);
    expect(w.sim.ticketLevel(cx + 1, cz + 1)).toBe(32);
    expect(w.sim.ticketLevel(cx + 2, cz - 2)).toBe(33);
    expect(w.sim.ticketLevel(cx + 3, cz)).toBeUndefined();
    expect(w.sim.isTicking((cx + 1) * 16 + 2, cz * 16 + 2)).toBe(false);
    expect(w.sim.ticketChunks()).toContain(chunkNum(cx + 2, cz + 2));
  });

  it('a pearl stops loading chunks once its owner is gone', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5);
    p.x = 3000; p.z = 3000;
    w.column(1605, 1605, 4, SOUL);
    w.sim.spawnPearl(p, 1605.5, G + 2, 1605.5, 0, 0, 0);
    w.ticks(20);
    w.sim.removePlayer('a');
    w.ticks(60);
    expect(w.sim.ticketChunks().length).toBe(0);
  });

  it('anything going through a nether portal loads a 7 x 7 area at the other side for 15 seconds', () => {
    const w = world();
    w.add('a', 0.5, 0.5, 'creative');
    w.sim.setBlock(2, G + 1, 2, makeBlock(B.NETHER_PORTAL, 0));
    const pig = w.sim.spawnMob('mudsnout', 2.5, G + 1, 2.5);
    pig.age = 3;
    let moved = false;
    for (let i = 0; i < 8 && !moved; i++) { w.ticks(1); moved = pig.x > NETHER_X - 1000; }
    expect(moved).toBe(true);
    const cx = Math.floor(pig.x) >> 4, cz = Math.floor(pig.z) >> 4;
    expect(w.sim.ticketLevel(cx, cz)).toBe(30);
    expect(w.sim.ticketLevel(cx + 1, cz - 1)).toBe(31);
    expect(w.sim.ticketLevel(cx + 3, cz)).toBe(33);
    expect(w.sim.isTicking(pig.x, pig.z)).toBe(true);
    w.ticks(320);
    expect(w.sim.ticketLevel(cx, cz)).toBeUndefined();
  });

  it('/forceload is for operators, persists as a world rule and keeps its chunk ticking', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5);
    expect(w.sim.command(p, '/forceload add 1600 1600')).toMatch(/operator/i);
    p.op = true;
    expect(w.sim.command(p, '/forceload add 1600 1600')).toMatch(/100, 100/);
    expect(w.sim.ticketLevel(100, 100)).toBe(31);
    expect(w.sim.isTicking(1600, 1600)).toBe(true);
    expect(ruleSnapshot(w.sim.settings).forceload).toEqual(['100,100']);
    expect(w.sim.command(p, '/forceload query 1600 1600')).toMatch(/is force loaded/);
    expect(w.sim.command(p, '/forceload query')).toMatch(/100, 100/);
    expect(w.sim.command(p, '/forceload add 0 0 600 600')).toMatch(/1369|too many|256/);
    expect(w.sim.command(p, '/forceload add 0 0 47 47')).toMatch(/9 chunks/);
    expect(w.sim.command(p, '/forceload remove 1600 1600')).toMatch(/no longer/);
    expect(w.sim.ticketLevel(100, 100)).toBeUndefined();
    expect(w.sim.command(p, '/forceload remove all')).toMatch(/9/);
    expect(w.sim.settings.forceload ?? []).toEqual([]);
  });

  it('force-loaded chunks get random ticks with no player nearby', () => {
    const w = world();
    const p = w.add('a', 0.5, 0.5);
    p.op = true;
    w.sim.settings.randomTickSpeed = 64;
    w.sim.settings.simDistance = 2;
    const bx = 1600;
    for (let x = bx + 1; x <= bx + 7; x++) for (let z = 1; z <= 7; z++) w.sim.setBlock(x, G + 1, z, B.OAK_PLANKS);
    w.sim.setBlock(bx + 4, G + 1, 4, B.LAVA);
    const fire = () => { for (let x = bx; x <= bx + 8; x++) for (let z = 0; z <= 8; z++) for (let y = G + 1; y <= G + 4; y++) if (blockId(w.store.getBlock(x, y, z)) === B.FIRE) return true; return false; };
    w.ticks(400);
    expect(fire()).toBe(false);
    w.sim.command(p, '/forceload add 1604 4');
    let lit = false;
    for (let i = 0; i < 60 && !lit; i++) { w.ticks(50); lit = fire(); }
    expect(lit).toBe(true);
  }, 60000);

  it('delayed redstone ticks in an unloaded chunk wait instead of being thrown away', () => {
    const w = world();
    w.add('a', 0.5, 0.5);
    const rs = (w.sim as unknown as { rs: { schedule(x: number, y: number, z: number, d: number): void; hasScheduled(x: number, y: number, z: number): boolean } }).rs;
    w.sim.setBlock(40, G + 1, 40, B.STONE);
    rs.schedule(40, G + 1, 40, 2);
    w.unloaded.add('2,2');
    w.ticks(10);
    expect(rs.hasScheduled(40, G + 1, 40)).toBe(true);
    w.unloaded.clear();
    w.ticks(1);
    expect(rs.hasScheduled(40, G + 1, 40)).toBe(false);
  });
});

describe('v120 release', () => {
  it('is Tether, version 1.20.0', () => {
    expect(GAME_VERSION.localeCompare('1.20.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});

describe('v123 chunk report', () => {
  it('is Vigil, version 1.23.0', () => {
    expect(GAME_VERSION.localeCompare('1.23.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });

  it('lists force loads, pearl owners and portal timers for admins, and clears force loads', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    p.op = true;
    w.sim.command(p, '/forceload add 1600 1600');
    w.column(5, 5, 4, X(XV.SOUL_SAND));
    w.sim.spawnPearl(p, 5.5, G + 2, 5.5, 0, 0, 0);
    w.ticks(2);
    const r = w.sim.ticketReport();
    expect(r.forced).toEqual([[100, 100]]);
    expect(r.pearls).toEqual([{ owner: 'ann', cx: 0, cz: 0 }]);
    expect(r.chunks).toBeGreaterThan(25);
    expect(w.sim.forceloadClear()).toBe(1);
    expect(w.sim.ticketReport().forced).toEqual([]);
  });
});
