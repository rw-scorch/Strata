import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 60000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, Entity } from '../src/core/sim/WorldSim';
import { B, makeBlock } from '../src/core/blocks';
import { I } from '../src/core/items';
import { JOB_BLOCK, PROFESSIONS, villagerOffers, demandCost, offerMult, Profession } from '../src/core/trades';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

const G = 64, WORK = 4000;
function world() {
  const gen = new WorldGenerator(1260, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 1260, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.dayCycle = false; sim.time = WORK;
  let now = 100000;
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const p = newPlayer('a', 'a', 'creative', { x: 8.5, y: G + 1, z: 8.5 }); sim.addPlayer(p); p.x = 8.5; p.y = G + 1; p.z = 8.5;
  const worker = (prof = 3, atJob = true): Entity => {
    sim.setBlock(2, G + 1, 0, makeBlock(JOB_BLOCK[prof], 0));
    const v = sim.spawnMob('villager', atJob ? 2.5 : 30.5, G + 1, atJob ? 1.5 : 30.5);
    v.prof = prof; v.vxp = 10; v.tseed = 7; v.persistent = true; v.job = [2, G + 1, 0];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 3; dz++) if (dx || dz === -1 || dz === 3) if (!(dx === 0 && dz === 0)) sim.setBlock(2 + dx, G + 1, dz, makeBlock(1070, 0));
    return v;
  };
  return { sim, ticks, p, worker };
}

describe('villager work, from Java', () => {
  it('trades restock only at the job site, at most twice a day and two minutes apart', () => {
    const w = world();
    const v = w.worker();
    v.uses = [5, 3];
    w.ticks(60);
    expect(v.uses).toEqual([]);
    v.uses = [5];
    w.ticks(60);
    expect(v.uses).toEqual([5]);
    w.ticks(2400);
    expect(v.uses).toEqual([]);
    v.uses = [5];
    w.ticks(2500);
    expect(v.uses).toEqual([5]);
    w.sim.time += 24000;
    w.ticks(60);
    expect(v.uses).toEqual([]);
  }, 30000);

  it('a villager away from its job site does not restock', () => {
    const w = world();
    const v = w.worker(3, false);
    v.job = [2, G + 1, 0];
    v.uses = [5];
    w.ticks(60);
    expect(v.uses).toEqual([5]);
  });

  it('heavy use raises prices after a restock, as Java demand does', () => {
    const w = world();
    const v = w.worker();
    const of = villagerOffers(PROFESSIONS[3] as Profession, 7)[0];
    v.uses = [of.max];
    w.ticks(60);
    expect(v.dem?.[0]).toBe(of.max);
    expect(demandCost(10, of.max, 0.05)).toBe(10 + Math.floor(10 * of.max * 0.05));
    expect(demandCost(10, -5, 0.05)).toBe(10);
    expect(demandCost(60, 100, 0.2)).toBe(64);
    expect(offerMult({ cost: [{ id: I.EMERALD, count: 5 }], give: { id: I.BREAD, count: 6 }, tier: 0, max: 16, xp: 2 })).toBe(0.05);
  });

  it('opening the trade screen no longer refills trades by itself', () => {
    const w = world();
    const v = w.worker(3, false);
    v.uses = [5];
    v.restockAt = 0;
    w.sim.openTrade(w.p, v);
    expect(v.uses).toEqual([5]);
  });
});

describe('v126 release', () => {
  it('is Guildhall, version 1.26.0', () => {
    expect(GAME_VERSION.localeCompare('1.26.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
  });
});

describe('v126 saves', () => {
  it('keeps trade demand when villagers are saved and loaded', () => {
    const w = world();
    const v = w.worker();
    v.dem = [4, -2];
    const saved = w.sim.villagersSave();
    const rec = saved.find((r) => Math.abs(r.x - v.x) < 0.01)!;
    expect(rec.dm).toEqual([4, -2]);
  });
});
