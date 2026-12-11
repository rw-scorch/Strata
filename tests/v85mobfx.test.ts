import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';

const SEA = 70;
function world(water: boolean) {
  const gen = new WorldGenerator(85, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y < 40 ? B.STONE : water && y < SEA ? B.WATER : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 85, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: SEA, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  const p = newPlayer('a', 'A', 'creative', { x: 0.5, y: SEA + 20, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = SEA + 20; p.z = 0.5;
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  return { sim, ticks };
}

function travelled(type: string, water: boolean, fx: 'slowness' | 'speed' | null): number {
  const w = world(water);
  const m = w.sim.spawnMob(type as never, 0.5, water ? SEA - 10 : SEA + 10, 0.5)!;
  m.gx = 40; m.gy = m.y; m.gz = 0.5; m.pt = 9999;
  if (fx) w.sim.giveMobFx(m, fx, 2000, 3);
  let d = 0, px = m.x, pz = m.z;
  for (let i = 0; i < 60; i++) { w.ticks(1); m.gx = m.x + 40; m.gy = water ? SEA - 10 : SEA + 10; m.gz = m.z; m.pt = 9999; d += Math.hypot(m.x - px, m.z - pz); px = m.x; pz = m.z; }
  return d;
}

describe('effects on flyers and swimmers', () => {
  it('slowness slows a swimmer and speed hurries it', () => {
    const base = travelled('silverfin', true, null), slow = travelled('silverfin', true, 'slowness'), fast = travelled('silverfin', true, 'speed');
    expect(base).toBeGreaterThan(1);
    expect(slow).toBeLessThan(base * 0.7);
    expect(fast).toBeGreaterThan(base * 1.2);
  });

  it('slowness slows a flyer', () => {
    const base = travelled('hivewing', false, null), slow = travelled('hivewing', false, 'slowness');
    expect(base).toBeGreaterThan(1);
    expect(slow).toBeLessThan(base * 0.7);
  });
});
