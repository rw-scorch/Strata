import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { B, makeBlock } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { slimeChunk } from '../src/core/sim/night';

const G = 64, MEET = 9500, DAY = 3000;
const FENCE = 1070;

function world(seed = 1210) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = DAY;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number) => { const p = newPlayer(id, id, 'creative', { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const pen = (x0: number, z0: number, x1: number, z1: number) => { for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = z0 - 1; z <= z1 + 1; z++) if (x < x0 || x > x1 || z < z0 || z > z1) sim.setBlock(x, G + 1, z, makeBlock(FENCE, 0)); };
  const villagers = (n: number, x0 = 0, z0 = 0): Entity[] => {
    const out: Entity[] = [];
    for (let i = 0; i < n; i++) { const v = sim.spawnMob('villager', x0 + (i % 3) + 0.5, G + 1, z0 + Math.floor(i / 3) + 0.5); v.prof = 3; v.persistent = true; v.slept = sim.tickCount; out.push(v); }
    pen(x0, z0, x0 + 2, z0 + Math.ceil(n / 3) - 1);
    return out;
  };
  const caged = (type: string, x: number, z: number) => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) sim.setBlock(x + dx, G + 1, z + dz, makeBlock(FENCE, 0));
    return sim.spawnMob(type as never, x + 0.5, G + 1, z + 0.5);
  };
  const golems = () => [...sim.entities.values()].filter((e) => e.type === 'ironward').length;
  return { sim, store, add, ticks, events, pen, villagers, caged, golems };
}

describe('iron golem summoning, from Java', () => {
  it('three scared villagers that slept summon a golem when a zombie is in sight', () => {
    const w = world();
    w.add('far', 0.5, -40);
    w.villagers(3);
    w.caged('hollowed', 1, 7);
    w.ticks(240);
    expect(w.golems()).toBe(1);
  });

  it('skeletons and creepers do not scare villagers into summoning', () => {
    const w = world();
    w.add('far', 0.5, -40);
    w.villagers(3);
    w.caged('rattlebone', 1, 7);
    w.ticks(240);
    expect(w.golems()).toBe(0);
  });

  it('a zombie more than 8 blocks away is ignored', () => {
    const w = world();
    w.add('far', 0.5, -40);
    w.villagers(3);
    w.caged('hollowed', 1, 11);
    w.ticks(240);
    expect(w.golems()).toBe(0);
  });

  it('villagers cannot see a zombie through glass', () => {
    const w = world();
    w.add('far', 0.5, -40);
    w.villagers(3);
    for (let x = -3; x <= 6; x++) for (let y = G + 1; y <= G + 5; y++) w.sim.setBlock(x, y, 4, B.GLASS);
    w.caged('hollowed', 1, 7);
    w.ticks(240);
    expect(w.golems()).toBe(0);
  });

  it('a hurt villager panics and can summon a golem with two others', () => {
    const w = world();
    w.add('far', 0.5, -40);
    const vs = w.villagers(3);
    while (w.sim.tickCount % 100 !== 80) w.ticks(1);
    w.sim.hurtMob(vs[0], 1, null, 0, 0);
    w.ticks(40);
    expect(w.golems()).toBe(1);
  });

  it('a golem within 16 blocks stops villagers from wanting another', () => {
    const w = world();
    w.add('far', 0.5, -40);
    const vs = w.villagers(3);
    const g = w.sim.spawnMob('ironward', 12.5, G + 1, 0.5);
    g.persistent = true;
    for (let x = 10; x <= 15; x++) for (let z = -2; z <= 3; z++) if (x === 10 || x === 15 || z === -2 || z === 3) w.sim.setBlock(x, G + 1, z, makeBlock(FENCE, 0));
    w.ticks(210);
    while (w.sim.tickCount % 100 !== 80) w.ticks(1);
    w.sim.hurtMob(vs[0], 1, null, 0, 0);
    w.ticks(40);
    expect(w.golems()).toBe(1);
  });

  it('gossip summons need five villagers and each villager gossips at most once a minute', () => {
    const w = world();
    w.add('far', 0.5, -40);
    w.sim.time = MEET;
    const vs = w.villagers(6);
    let first = -1;
    for (let i = 0; i < 400 && first < 0; i++) { w.ticks(1); if (w.golems()) first = i; }
    expect(first).toBeGreaterThanOrEqual(0);
    for (const e of [...w.sim.entities.values()]) if (e.type === 'ironward') w.sim.entities.delete(e.id);
    for (const v of vs) v.golemAt = undefined;
    w.ticks(700);
    expect(w.golems()).toBe(0);
  });

  it('golems never spawn on glass, as in Java', () => {
    const w = world();
    w.add('far', 0.5, -40);
    const v = w.sim.spawnMob('villager', 0.5, G + 1, 0.5);
    v.slept = w.sim.tickCount;
    for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) w.sim.setBlock(x, G, z, B.GLASS);
    let any = false;
    for (let i = 0; i < 20; i++) any = w.sim.spawnGolemIfNeeded(v, 1) || any;
    expect(any).toBe(false);
    for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) w.sim.setBlock(x, G, z, B.STONE);
    expect(w.sim.spawnGolemIfNeeded(v, 1)).toBe(true);
  });
});

const JAVA_SLIMES: Record<number, string> = {
  12345: '[-5,2],[-4,0],[-2,-4],[-2,1],[-2,4],[-1,2],[0,-6],[0,-2],[3,0],[3,5],[4,-6],[4,-5],[4,-3],[4,1],[5,-3],[6,-2],',
  0: '[-5,5],[-2,0],[-1,6],[1,-3],[2,-3],[2,2],[2,4],[4,2],[5,-3],[6,-1],',
  1: '[-6,3],[-4,1],[-4,6],[-3,-4],[-3,-3],[-3,0],[-2,2],[-2,4],[-2,6],[0,3],[1,6],[2,-1],[3,4],[4,6],[5,-3],[5,-1],[5,2],[5,5],[6,-4],',
};

describe('slime chunks, from Java', () => {
  it('are the same chunks Java picks for the same seed', () => {
    for (const [seed, want] of Object.entries(JAVA_SLIMES)) {
      let got = '';
      for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (slimeChunk(Number(seed), x, z)) got += `[${x},${z}],`;
      expect(got).toBe(want);
    }
  });

  const cave = (w: ReturnType<typeof world>, cx: number, cz: number, floor: number) => {
    for (let x = cx * 16; x < cx * 16 + 16; x++) for (let z = cz * 16; z < cz * 16 + 16; z++) for (let y = floor + 1; y <= floor + 3; y++) w.store.setBlock(x, y, z, 0);
  };
  const run = (w: ReturnType<typeof world>, cx: number, cz: number, n: number) => {
    w.ticks(2);
    const spawn = (w.sim as unknown as { spawnNightExtra(cx: number, cz: number): number }).spawnNightExtra.bind(w.sim);
    for (let i = 0; i < n; i++) spawn(cx, cz);
    return [...w.sim.entities.values()].filter((e) => e.type === 'bogslime' && Math.floor(e.x) >> 4 === cx && Math.floor(e.z) >> 4 === cz).length;
  };

  it('spawn below y 40 in slime chunks with no cap of their own, and never in other chunks', () => {
    const w = world(12345);
    w.add('p', 3 * 16 + 8, 0 * 16 + 8 + 40);
    cave(w, 3, 0, 20);
    cave(w, 3, 1, 20);
    expect(slimeChunk(12345, 3, 0)).toBe(true);
    expect(slimeChunk(12345, 3, 1)).toBe(false);
    expect(run(w, 3, 0, 30000)).toBeGreaterThan(6);
    expect(run(w, 3, 1, 30000)).toBe(0);
  });

  it('do not spawn at y 40 or above, even in a slime chunk', () => {
    const w = world(12345);
    w.add('p', 3 * 16 + 8, 8 + 40);
    cave(w, 3, 0, 41);
    expect(run(w, 3, 0, 20000)).toBe(0);
  });
});

describe('v121 release', () => {
  it('is Ironclad, version 1.21.0', () => {
    expect(GAME_VERSION.localeCompare('1.21.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
