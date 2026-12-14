import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 120000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { planMansion, mansionLoot, MANSION_BIOMES, MANSION_POOLS, MANSION_REGION, MANSION_MIN_Y } from '../src/core/worldgen/mansion';
import { blockId, getBlock, SB, B } from '../src/core/blocks';
import { getItem, ITEM_BY_KEY } from '../src/core/items';
import { blockIndex } from '../src/core/chunk';
import { GEN_LEVEL, MANSION_LEVEL } from '../src/core/worldgen/genLevel';
import { Rng } from '../src/core/rng';
import { GAME_VERSION } from '../src/core/constants';

describe('woodland mansions', () => {
  it('only stand in dark forests and pale gardens, on ground at least at height 60', () => {
    expect([...MANSION_BIOMES].sort()).toEqual(['dark_forest', 'pale_garden']);
    expect(MANSION_REGION).toBe(80);
    expect(planMansion(1, 0, 0, () => 70, () => 'plains')).toBeNull();
    expect(planMansion(1, 0, 0, () => MANSION_MIN_Y - 2, () => 'dark_forest')).toBeNull();
    expect(planMansion(1, 0, 0, () => 70, () => 'pale_garden')).not.toBeNull();
  });

  it('is a dark oak house of two or three floors with vindicators, an evoker and loot chests', () => {
    for (let s = 1; s <= 6; s++) {
      const m = planMansion(s, 2, 3, () => 70, () => 'dark_forest')!;
      expect(m.y0).toBe(71);
      expect(m.rooms.length).toBeGreaterThanOrEqual(2);
      const mobs = m.ents.filter((e) => e.type === 'mob').map((e) => e.mob);
      expect(mobs.filter((x) => x === 'fangcaller').length).toBeGreaterThanOrEqual(1);
      expect(mobs.filter((x) => x === 'cleaver').length).toBeGreaterThanOrEqual(4);
      expect(m.ents.filter((e) => e.type === 'chest').length).toBeGreaterThanOrEqual(2);
      const mats = new Set<string>();
      for (const v of m.vol) if (v > 0) mats.add(getBlock(v).key);
      for (const k of ['dark_oak_planks', 'dark_oak_log', 'cobblestone', 'bookshelf', 'glass_pane', 'lantern']) expect(mats.has(k)).toBe(true);
      const at = (x: number, y: number, z: number) => m.vol[(y * m.d + z) * m.w + x];
      const gaps = [...Array(m.w).keys()].filter((x) => at(x, 1, 0) === 0 && at(x, 2, 0) === 0 && at(x, 3, 0) === 0);
      expect(gaps.length).toBe(3);
    }
  });

  it('fills chests from the Java woodland mansion table', () => {
    const all = [...MANSION_POOLS.P1, ...MANSION_POOLS.P2, ...MANSION_POOLS.P3];
    for (const [k] of all) if (k !== 'book') expect(ITEM_BY_KEY.get(k), k).toBeTruthy();
    expect(MANSION_POOLS.P2.reduce((a, e) => a + e[1], 0)).toBe(175);
    const r = new Rng(5);
    for (let i = 0; i < 20; i++) {
      const items = mansionLoot(r).filter(Boolean);
      expect(items.length).toBeGreaterThanOrEqual(5);
      expect(items.length).toBeLessThanOrEqual(11);
      for (const s of items) expect(getItem(s!.id)).toBeTruthy();
    }
  });

  it('appears in new chunks only, and /locate-style search finds it', () => {
    let found: { gen: WorldGenerator; m: { x: number; y: number; z: number } } | null = null;
    for (const seed of [11, 22, 33, 44, 55, 66, 77, 88]) {
      const gen = new WorldGenerator(seed, null);
      const m = gen.locateMansion(0, 0, 3);
      if (m) { found = { gen, m }; break; }
    }
    expect(found).not.toBeNull();
    const { gen, m } = found!;
    const cx = Math.floor(m.x / 16), cz = Math.floor(m.z / 16);
    let planks = 0, old = 0, mobs = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const g = gen.generate(cx + dx, cz + dz, GEN_LEVEL);
      const o = gen.generate(cx + dx, cz + dz, MANSION_LEVEL - 1).blocks;
      mobs += g.entities.filter((e) => e.type === 'mob' && (e.mob === 'cleaver' || e.mob === 'fangcaller')).length;
      for (let y = m.y; y < m.y + 14; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        if (blockId(g.blocks[blockIndex(x, y, z)] ?? 0) === SB.DARK_OAK_PLANKS) planks++;
        if (blockId(o[blockIndex(x, y, z)] ?? 0) === B.BOOKSHELF) old++;
      }
    }
    expect(planks).toBeGreaterThan(300);
    expect(mobs).toBeGreaterThan(0);
    expect(old).toBe(0);
  });

  it('is Strata 1.32.0 or later', () => { expect(GAME_VERSION.localeCompare('1.32.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
