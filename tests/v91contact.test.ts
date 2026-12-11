import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, Entity, SimEvent } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { I, boatItem } from '../src/core/items';
import { entityPlatforms } from '../src/game/platforms';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world(opts: { water?: boolean } = {}) {
  const gen = new WorldGenerator(92, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  if (opts.water) for (let x = -6; x <= 6; x++) for (let z = -12; z <= 1; z++) for (let y = G - 4; y < G; y++) blocks.set(k(x, y, z), B.WATER);
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 92, store, gen, difficulty: 'peaceful', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5;
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const use = (pitch = 0.35) => { now += 300; sim.setNow(now); return sim.shootBow(p, 1, 0, pitch); };
  const bobber = () => [...sim.entities.values()].find((e) => e.kind === 'arrow' && e.type === 'bobber') as Entity | undefined;
  const peak = (e: Entity, ticks: number, after: number) => { let top = -1e9, landed = false; for (let i = 0; i < ticks; i++) { step(); if (e.y < after) landed = true; if (landed) top = Math.max(top, e.y); } return top; };
  return { sim, p, step, use, bobber, peak, events, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

describe('slime blocks bounce every entity', () => {
  const drop = (make: (w: ReturnType<typeof world>) => Entity) => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) w.set(x, G - 1, z, B.SLIME_BLOCK);
    const e = make(w);
    e.y = G + 6; e.vx = 0; e.vz = 0; e.vy = 0;
    return w.peak(e, 60, G + 0.2) - G;
  };
  it('bounces mobs', () => { expect(drop((w) => w.sim.spawnMob('mudsnout', 0.5, G, 0.5))).toBeGreaterThan(2); });
  it('bounces dropped items', () => { expect(drop((w) => w.sim.spawnItem(0.5, G, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!)).toBeGreaterThan(1.5); });
  it('bounces lit TNT', () => {
    const h = drop((w) => w.sim.spawnPrimed(0.5, G, 0.5, 400, 0, 0, 0));
    expect(h).toBeGreaterThan(1.5);
  });
  it('bounces boats without breaking them', () => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) w.set(x, G - 1, z, B.SLIME_BLOCK);
    w.sim.placeBoat(w.p, 0, G, 0, 0);
    const b = [...w.sim.entities.values()].find((e) => e.kind === 'boat')!;
    b.y = G + 8;
    const top = w.peak(b, 60, G + 0.2);
    expect(w.sim.entities.has(b.id)).toBe(true);
    expect(top - G).toBeGreaterThan(1.5);
  });
  it('still lets things come to rest', () => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) w.set(x, G - 1, z, B.SLIME_BLOCK);
    const it0 = w.sim.spawnItem(0.5, G + 3, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    w.step(400);
    expect(it0.y).toBeLessThan(G + 0.05);
  });
});

describe('fishing rods hook every entity', () => {
  it('reels in a dropped item, costing three durability', () => {
    const w = world();
    w.p.inv.slots[w.p.inv.selected] = { id: I.FISHING_ROD, count: 1 };
    const it0 = w.sim.spawnItem(0.5, G, 2, { id: I.STICK, count: 1 }, 0, 0, 0, 1000)!;
    w.step(10);
    w.use(-0.55); w.step(30);
    expect(w.bobber()?.hooked).toBe(it0.id);
    w.use();
    expect(it0.vz).toBeGreaterThan(0.5);
    expect(w.p.inv.slots[w.p.inv.selected]?.dmg).toBe(3);
  });

  it('pulls a boat', () => {
    const w = world();
    w.p.inv.slots[w.p.inv.selected] = { id: I.FISHING_ROD, count: 1 };
    w.sim.placeBoat(w.p, 0, G, 1, 0);
    const b = [...w.sim.entities.values()].find((e) => e.kind === 'boat')!;
    w.use(-0.55); w.step(30);
    expect(w.bobber()?.hooked).toBe(b.id);
    w.use();
    expect(b.vz).toBeGreaterThan(0.5);
  });

  it('pulls another player when PvP is on, and passes through them when it is off', () => {
    for (const pvp of [true, false]) {
      const w = world();
      w.sim.settings.pvp = pvp;
      w.p.inv.slots[w.p.inv.selected] = { id: I.FISHING_ROD, count: 1 };
      const q = newPlayer('b', 'B', 'survival', { x: 0.5, y: G, z: 1.5 });
      w.sim.addPlayer(q); q.x = 0.5; q.y = G; q.z = 1.5;
      w.use(-0.15); w.step(30);
      expect(w.bobber()?.hookedP === 'b').toBe(pvp);
      w.events.length = 0;
      w.use();
      const kn = w.events.find((e) => e.e === 'knock' && (e as { p: { id: string } }).p.id === 'b') as { z: number } | undefined;
      if (pvp) expect(kn?.z ?? 0).toBeGreaterThan(0.1); else expect(kn).toBeUndefined();
    }
  });
});

describe('explosions and boats', () => {
  it('break boats and drop the boat item', () => {
    const w = world();
    w.sim.placeBoat(w.p, 0, G, 0, 0);
    const b = [...w.sim.entities.values()].find((e) => e.kind === 'boat')!;
    w.sim.explode(1.5, G + 0.5, 0.5, 4);
    expect(w.sim.entities.has(b.id)).toBe(false);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item' && e.item?.id === boatItem(0, false))).toBe(true);
  });
});

describe('explosions push creative players on foot', () => {
  it('knocks them back but not while flying', () => {
    for (const fly of [false, true]) {
      const w = world();
      w.p.mode = 'creative'; w.p.flags = fly ? 8 : 0;
      w.events.length = 0;
      w.sim.explode(0.5, G + 0.5, 2.5, 4);
      const kn = w.events.find((e) => e.e === 'knock') as { z: number } | undefined;
      if (fly) expect(kn).toBeUndefined(); else expect(kn?.z ?? 0).toBeGreaterThan(0.1);
      expect(w.p.health).toBe(20);
    }
  });
});

describe('boats are solid', () => {
  it('stop dropped items falling through them', () => {
    const w = world();
    w.sim.placeBoat(w.p, 0, G, 0, 0);
    const b = [...w.sim.entities.values()].find((e) => e.kind === 'boat')!;
    const it0 = w.sim.spawnItem(b.x, G + 2, b.z, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    w.step(40);
    expect(it0.y).toBeGreaterThan(G + 0.5);
  });

  it('give players a Java boat box to stand on and bump into', () => {
    const out: number[] = [];
    entityPlatforms([{ kind: 'boat', type: 0, x: 3, y: 10, z: 3, h: 0.5625, hw: 0.6875 }], 3, 10, 5, out);
    expect(out).toEqual([3 - 0.6875, 10, 3 - 0.6875, 3 + 0.6875, 10.5625, 3 + 0.6875]);
    out.length = 0;
    entityPlatforms([{ kind: 'boat', type: 0, x: 40, y: 10, z: 3, h: 0.5625, hw: 0.6875 }], 3, 10, 5, out);
    expect(out.length).toBe(0);
  });
});

describe('v91 release', () => {
  it('bumps the version', () => {
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(91);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(77);
  });
});
