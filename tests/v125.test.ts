import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, RB, makeBlock, blockId, blockMeta } from '../src/core/blocks';
import { I, toolId } from '../src/core/items';
import { DIG_LOOT, dustStage, BRUSH_STROKES } from '../src/core/sim/raid';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world() {
  const gen = new WorldGenerator(1250, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 1250, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.mobSpawning = false;
  let now = 100000;
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const p = newPlayer('a', 'a', 'survival', { x: 0.5, y: G + 1, z: 2.5 }); sim.addPlayer(p); p.x = 0.5; p.y = G + 1; p.z = 2.5;
  p.inv.slots[p.inv.selected] = { id: I.BRUSH, count: 1 };
  store.setBlock(0, G, 0, makeBlock(RB.SUSPICIOUS_SAND, 0));
  const stage = () => (blockMeta(store.getBlock(0, G, 0)) >> 4) & 3;
  const brush = () => sim.use(p, 0, G, 0, 0, 1, 0);
  return { sim, store, ticks, p, stage, brush };
}

describe('archaeology, from Java', () => {
  it('takes ten brushes at most one every half second, with Java dust stages', () => {
    expect(BRUSH_STROKES).toBe(10);
    expect([0, 1, 2, 3, 5, 6, 9].map(dustStage)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const w = world();
    let strokes = 0;
    for (let t = 0; t < 200 && blockId(w.store.getBlock(0, G, 0)) === RB.SUSPICIOUS_SAND; t += 2) { w.brush(); w.ticks(2); strokes = t; }
    expect(blockId(w.store.getBlock(0, G, 0))).toBe(B.SAND);
    expect(strokes).toBeGreaterThanOrEqual(88);
    expect(strokes).toBeLessThan(110);
  });

  it('dust fades by two brushes every 4 ticks once you stop for 2 seconds', () => {
    const w = world();
    for (let i = 0; i < 6; i++) { w.brush(); w.ticks(10); }
    expect(w.stage()).toBe(3);
    w.ticks(40);
    expect(w.stage()).toBeLessThan(3);
    w.ticks(20);
    expect(w.stage()).toBe(0);
    expect(blockId(w.store.getBlock(0, G, 0))).toBe(RB.SUSPICIOUS_SAND);
  });

  it('ocean ruins give Java finds, including iron axes and wooden hoes', () => {
    for (const site of ['ruin_warm', 'ruin_cold'] as const) {
      const ids = DIG_LOOT[site].map(([id]) => id);
      expect(ids).toContain(toolId(2, 1));
      expect(ids).toContain(toolId(0, 4));
      expect(ids).toContain(I.GOLD_NUGGET);
    }
  });
});

describe('v125 release', () => {
  it('is Sediment, version 1.25.0', () => {
    expect(GAME_VERSION.localeCompare('1.25.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
  });
});
