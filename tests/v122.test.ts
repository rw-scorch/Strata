import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 120000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MobType } from '../src/core/sim/mobs';
import { B, BLOCKS, makeBlock, SLAB_TOP } from '../src/core/blocks';
import { I } from '../src/core/items';
import { JOB_BLOCK } from '../src/core/trades';
import { RAID_OMEN_TICKS } from '../src/core/sim/raid';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

const G = 64;
const CARPET = BLOCKS.find((d) => d?.key === 'white_carpet')!.id;

function world(seed = 1220, difficulty: 'easy' | 'normal' = 'normal') {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 3000;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival') => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const of = (t: string) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  return { sim, store, add, ticks, events, of };
}

describe('dark-room spawning, from Java', () => {
  const room = (w: ReturnType<typeof world>, floor: number, feet = 0) => {
    for (let x = 48; x < 64; x++) for (let z = 0; z < 16; z++) {
      w.store.setBlock(x, 20, z, floor);
      for (let y = 21; y <= 23; y++) w.store.setBlock(x, y, z, y === 21 ? feet : 0);
    }
  };
  const hostiles = (w: ReturnType<typeof world>, n: number) => {
    const spawn = (w.sim as unknown as { spawnForChunk(h: boolean, cx: number, cz: number): number }).spawnForChunk.bind(w.sim);
    for (let t = 0; t < n / 400; t++) { w.ticks(1); for (let i = 0; i < 400; i++) spawn(true, 3, 0); }
    return [...w.sim.entities.values()].filter((e) => e.kind === 'mob' && MOBS[e.type as MobType].hostile && e.x >= 48 && e.x < 64 && e.z >= 0 && e.z < 16).length;
  };

  it('monsters spawn on a dark stone floor', () => {
    const w = world();
    w.add('p', 56, 56);
    room(w, B.STONE);
    expect(hostiles(w, 8000)).toBeGreaterThan(0);
  });

  it('rails and carpets stop spawns, as in Java', () => {
    const a = world();
    a.add('p', 56, 56);
    room(a, B.STONE, makeBlock(B.RAIL, 0));
    expect(hostiles(a, 8000)).toBe(0);
    const b = world();
    b.add('p', 56, 56);
    room(b, B.STONE, makeBlock(CARPET, 0));
    expect(hostiles(b, 8000)).toBe(0);
  });

  it('top slabs are a spawning floor and bottom slabs are not', () => {
    const a = world();
    a.add('p', 56, 56);
    room(a, makeBlock(B.SLAB, SLAB_TOP));
    expect(hostiles(a, 8000)).toBeGreaterThan(0);
    const b = world();
    b.add('p', 56, 56);
    room(b, makeBlock(B.SLAB, 0));
    expect(hostiles(b, 8000)).toBe(0);
  });

  it('persistent mobs do not count towards the monster cap', () => {
    const w = world();
    w.add('p', 0.5, 0.5);
    for (let i = 0; i < 10; i++) { const m = w.sim.spawnMob('hollowed', 10 + i, G + 1, 10); m.persistent = true; }
    for (let i = 0; i < 3; i++) w.sim.spawnMob('hollowed', 10 + i, G + 1, 14);
    const counts = (w.sim as unknown as { mobCounts(): { mon: number[] } }).mobCounts();
    expect(counts.mon[0]).toBe(3);
  });
});

describe('raids, from Java', () => {
  const claim = (w: ReturnType<typeof world>, x: number, z: number): Entity => {
    const v = w.sim.spawnMob('villager', x + 0.5, G + 1, z + 1.5);
    v.persistent = true; v.prof = 3;
    w.sim.setBlock(x, G + 1, z, makeBlock(JOB_BLOCK[3], 0));
    v.job = [x, G + 1, z];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 2; dz++) if (dx || (dz !== 0 && dz !== 1)) w.sim.setBlock(x + dx, G + 1, z + dz, makeBlock(1070, 0));
    return v;
  };

  it('a villager with a claimed job site makes its surroundings a village', () => {
    const w = world();
    w.add('p', 300.5, 300.5);
    claim(w, 300, 300);
    expect(w.sim.isVillage(300, G + 1, 300)).toBe(true);
    expect(w.sim.isVillage(300 + 18, G + 1, 300)).toBe(true);
    expect(w.sim.isVillage(300 + 40, G + 1, 300)).toBe(false);
    expect(w.sim.isVillage(300, G + 40, 300)).toBe(false);
  });

  it('Bad Omen starts a raid anywhere villagers have claimed a workplace, with the first wave after 15 seconds', () => {
    const w = world(1220, 'easy');
    const p = w.add('p', 300.5, 300.5);
    claim(w, 304, 304);
    p.inv.slots[p.inv.selected] = { id: I.OMINOUS_BOTTLE, count: 1, tv: 1 };
    p.food = 20;
    expect(w.sim.eat(p)).toBe(true);
    w.ticks(40);
    expect(p.raidOmenT).toBeGreaterThan(0);
    for (let i = 0; i < RAID_OMEN_TICKS + 40 && !w.sim.raids.size; i++) w.ticks(1);
    expect(w.sim.raids.size).toBe(1);
    const r = [...w.sim.raids.values()][0];
    expect(Math.floor(r.x)).toBe(304);
    expect(Math.floor(r.z)).toBe(304);
    w.ticks(290);
    expect(r.wave).toBe(0);
    w.ticks(20);
    expect(r.wave).toBe(1);
    const raiders = r.mobs.map((id) => w.sim.entities.get(id)!).filter(Boolean);
    expect(raiders.length).toBeGreaterThan(0);
    for (const m of raiders) expect(Math.hypot(m.x - r.x, m.z - r.z)).toBeGreaterThan(20);
  });

  it('a raid with no claimed workplace or bed left is lost', () => {
    const w = world(1220, 'easy');
    const p = w.add('p', 300.5, 300.5, 'creative');
    const v = claim(w, 304, 304);
    const r = w.sim.startRaid(p, undefined, 1, [304, G + 1, 304])!;
    expect(r).toBeTruthy();
    w.ticks(330);
    expect(r.wave).toBe(1);
    w.sim.hurtMob(v, 999, null, 0, 0);
    w.ticks(40);
    expect(r.state).toBe(2);
  });

  it('raiders more than 112 blocks from the center leave the raid', () => {
    const w = world(1220, 'easy');
    const p = w.add('p', 300.5, 300.5, 'creative');
    claim(w, 304, 304);
    const r = w.sim.startRaid(p, undefined, 1, [304, G + 1, 304])!;
    w.ticks(330);
    const m = w.sim.entities.get(r.mobs[0])!;
    m.x = 304 + 120; m.z = 304;
    w.ticks(25);
    expect(r.mobs).not.toContain(m.id);
    expect(m.raidId).toBeUndefined();
  });
});

describe('v122 release', () => {
  it('is Muster, version 1.22.0', () => {
    expect(GAME_VERSION.localeCompare('1.22.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
