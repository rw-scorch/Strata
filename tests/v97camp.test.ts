import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, MF } from '../src/core/sim/WorldSim';
import { B, CB, COPPER_IDS, BLOCKS, isFullCube, isChestId, isCopperChest, blockId, blockMeta, makeBlock, CAMPFIRE_LIT, WOOL_SHAPE0, isStairsId, shapeMatIndex } from '../src/core/blocks';
import { I, getItem, explorerId, EXPLORER_MAPS, CREATIVE_HIDDEN } from '../src/core/items';
import { findRecipe } from '../src/core/crafting';
import { campChunk, planCamp, campVariant, campLoot, campLayout, CAMP_SPACING, CAMP_SEPARATION, CAMP_MAP_VARIANTS, SECRET_MAPS } from '../src/core/worldgen/camp';
import { CAMP_LEVEL, GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { Rng } from '../src/core/rng';
import { defaultItemTexture, hasDefaultTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64;
function world(seed = 4242) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 0.5;
  return { sim, p, gen };
}
const OX = COPPER_IDS.chest[0][3];

describe('copper chests weather', () => {
  it('come in four stages, each with a waxed version, all chests', () => {
    const keys = [0, 1].flatMap((w) => [0, 1, 2, 3].map((s) => BLOCKS[COPPER_IDS.chest[w][s]]!.key));
    expect(keys).toEqual(['copper_chest', 'exposed_copper_chest', 'weathered_copper_chest', 'oxidized_copper_chest', 'waxed_copper_chest', 'waxed_exposed_copper_chest', 'waxed_weathered_copper_chest', 'waxed_oxidized_copper_chest']);
    expect(BLOCKS[OX]!.name).toBe('Oxidized Copper Chest');
    for (const id of [...COPPER_IDS.chest[0], ...COPPER_IDS.chest[1]]) {
      expect(isChestId(id) && isCopperChest(id)).toBe(true);
      expect(getItem(id)).toBeTruthy();
      expect(BLOCKS[id]!.render).toBe('chest');
    }
    for (const st of ['exposed', 'weathered', 'oxidized']) for (const f of ['side', 'top', 'front']) expect(hasDefaultTexture(`${st}_copper_chest_${f}`)).toBe(true);
    expect(findRecipe([{ id: OX, count: 1 }, { id: I.HONEYCOMB, count: 1 }], 2)?.result).toBe(COPPER_IDS.chest[1][3]);
  });

  it('keep their contents when scraped with an axe while sneaking', () => {
    const w = world();
    w.sim.setBlock(2, G, 2, makeBlock(OX, 0));
    w.sim.addGeneratedChest(2, G, 2, [{ id: I.AETHERITE, count: 3 }]);
    w.p.inv.slots[0] = { id: 300 + 2 * 5 + 1, count: 1 }; w.p.inv.selected = 0; w.p.flags |= MF.CROUCH;
    expect(w.sim.use(w.p, 2, G, 2, 0, 1, 0)).toBe(true);
    expect(blockId(w.sim.store.getBlock(2, G, 2))).toBe(COPPER_IDS.chest[0][2]);
    const be = w.sim.blockEntities.get('2,64,2');
    expect(be?.items[0]?.count).toBe(3);
  });
});

describe('abandoned camp placement', () => {
  it('uses a Java random spread: one start per 37 chunk region, kept 8 chunks from the next', () => {
    for (let rx = -3; rx < 3; rx++) for (let rz = -3; rz < 3; rz++) {
      const [cx, cz] = campChunk(4242, rx, rz);
      expect(cx - rx * CAMP_SPACING).toBeGreaterThanOrEqual(0);
      expect(cx - rx * CAMP_SPACING).toBeLessThan(CAMP_SPACING - CAMP_SEPARATION);
      expect(cz - rz * CAMP_SPACING).toBeLessThan(CAMP_SPACING - CAMP_SEPARATION);
      expect(campChunk(4242, rx, rz)).toEqual([cx, cz]);
    }
  });

  it('only builds in the camp biomes Strata has, each with its own variant', () => {
    expect(campVariant('cherry_grove', false)).toBe('cherry_grove');
    expect(campVariant('taiga', true)).toBe('snowy_taiga');
    expect(campVariant('old_growth_taiga', false)).toBe('old_growth_spruce_taiga');
    expect(campVariant('badlands', false)).toBe('wooded_badlands');
    expect(campVariant('plains', false)).toBeNull();
    expect(campVariant('desert', false)).toBeNull();
    expect(planCamp(1, 0, 0, () => ({ height: 70, biome: 'plains', cold: false, wet: false }))).toBeNull();
    expect(planCamp(1, 0, 0, () => ({ height: 70, biome: 'meadow', cold: false, wet: true }))).toBeNull();
    expect(planCamp(1, 0, 0, () => ({ height: 70, biome: 'meadow', cold: false, wet: false }))?.variant).toBe('meadow');
  });

  it('builds a wool tent and an unlit campfire with loot, only in newly explored chunks', () => {
    const g = new WorldGenerator(4242, null);
    const p = g.camp(1, -2)!;
    expect(p.variant).toBe('dappled_forest');
    const cx = Math.floor(p.x / 16), cz = Math.floor(p.z / 16);
    const scan = (level: number) => {
      let stairs = 0, fire = -1, chests = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const ch = g.generate(cx + dx, cz + dz, level);
        for (const v of ch.blocks) {
          if (isStairsId(blockId(v)) && shapeMatIndex(v) >= WOOL_SHAPE0 && shapeMatIndex(v) < WOOL_SHAPE0 + 16) stairs++;
          if (blockId(v) === CB.CAMPFIRE) fire = blockMeta(v);
        }
        chests += ch.entities.filter((e) => e.type === 'chest' && e.items.some(Boolean)).length;
      }
      return { stairs, fire, chests };
    };
    const now = scan(GEN_LEVEL);
    expect(now.stairs).toBeGreaterThanOrEqual(16);
    expect(now.fire).toBeGreaterThanOrEqual(0);
    expect(now.fire & CAMPFIRE_LIT).toBe(0);
    expect(now.chests).toBeGreaterThanOrEqual(2);
    const old = scan(CAMP_LEVEL - 1);
    expect(old.stairs).toBe(0);
    expect(old.fire).toBe(-1);
  });

  it('sits every cushion on a full block so it stays put', () => {
    const g = new WorldGenerator(4242, null);
    for (let rz = -4; rz < 4; rz++) for (let rx = -4; rx < 4; rx++) {
      const p = g.camp(rx, rz);
      if (!p) continue;
      const L = campLayout(p);
      expect(L.cushions.length).toBeGreaterThanOrEqual(1);
      for (const c of L.cushions) {
        const under = L.blocks.get(`${c.x},${c.y - 1},${c.z}`)!;
        expect(isFullCube(under)).toBe(true);
        expect(L.blocks.has(`${c.x},${c.y},${c.z}`)).toBe(false);
      }
    }
  });

  it('hides the secret chest, an oxidized copper chest, one block under a barrel', () => {
    const g = new WorldGenerator(4242, null);
    let found = false;
    for (let rz = -4; rz < 4 && !found; rz++) for (let rx = -4; rx < 4 && !found; rx++) {
      const p = g.camp(rx, rz);
      if (!p?.secret) continue;
      const cx = Math.floor(p.x / 16), cz = Math.floor(p.z / 16);
      for (let dz = -1; dz <= 1 && !found; dz++) for (let dx = -1; dx <= 1 && !found; dx++) {
        const ch = g.generate(cx + dx, cz + dz);
        for (let i = 0; i < ch.blocks.length; i++) {
          if (blockId(ch.blocks[i]) !== OX) continue;
          expect(blockId(ch.blocks[i + 256])).toBe(B.BARREL);
          found = true;
        }
      }
    }
    expect(found).toBe(true);
  });
});

describe('abandoned camp loot', () => {
  it('barrels, chests and secret chests roll their own tables', () => {
    const r = new Rng(7);
    const barrelIds = new Set<number>(), chestIds = new Set<number>(), secretIds = new Set<number>();
    for (let i = 0; i < 300; i++) {
      for (const s of campLoot('barrel', r)) if (s) barrelIds.add(s.id);
      for (const s of campLoot('chest', r)) if (s) chestIds.add(s.id);
      for (const s of campLoot('secret', r)) if (s) secretIds.add(s.id);
    }
    expect(barrelIds.has(I.BONE) && barrelIds.has(I.BUNDLE) && barrelIds.has(I.CUSHION_BASE)).toBe(true);
    expect(barrelIds.has(I.SADDLE)).toBe(false);
    expect(chestIds.has(I.SADDLE) && chestIds.has(I.GUNPOWDER) && chestIds.has(I.SPYGLASS) && chestIds.has(explorerId('abandoned_camp_map'))).toBe(true);
    expect(chestIds.has(I.FIREWORK_ROCKET)).toBe(false);
    expect(secretIds.has(I.AETHERITE) && secretIds.has(I.POTION) && secretIds.has(I.GOLD_INGOT)).toBe(true);
    for (const k of ['buried_ancient_city_map', 'buried_trial_chambers_map', 'buried_mineshaft_map', 'desert_pyramid_map', 'jungle_pyramid_map', 'warm_ocean_ruins_map']) expect(secretIds.has(explorerId(k))).toBe(true);
    expect(SECRET_MAPS).toContain('woodland_mansion_map');
    expect(explorerId('woodland_mansion_map')).toBe(-1);
  });

  it('every common chest tries for a camp map; every secret chest tries for a structure map', () => {
    const r = new Rng(9);
    for (let i = 0; i < 50; i++) expect(campLoot('chest', r).filter((s) => s?.id === explorerId('abandoned_camp_map')).length).toBe(1);
    let maps = 0;
    for (let i = 0; i < 700; i++) if (campLoot('secret', r).some((s) => s && EXPLORER_MAPS.some((d) => d.id === s.id))) maps++;
    expect(maps / 700).toBeGreaterThan(0.8);
    expect(maps / 700).toBeLessThan(0.9);
  });
});

describe('camp-era explorer maps', () => {
  it('add the camp and structure maps 26.3 gives out at camps, kept out of creative', () => {
    for (const k of ['abandoned_camp_map', 'buried_ancient_city_map', 'buried_mineshaft_map', 'desert_pyramid_map', 'warm_ocean_ruins_map']) {
      const id = explorerId(k);
      expect(id).toBeGreaterThan(0);
      expect(CREATIVE_HIDDEN.has(id)).toBe(true);
      expect(defaultItemTexture(k)).toBeTruthy();
    }
    expect(getItem(explorerId('abandoned_camp_map'))?.name).toBe('Abandoned Camp Map');
  });

  it('are filled in when the chest is first opened: a camp map points to another camp in one of the eight map biomes', () => {
    const w = world();
    const g = w.gen;
    const here = g.camp(1, -2)!;
    w.sim.setBlock(here.x, G, here.z, makeBlock(B.CHEST));
    w.sim.addGeneratedChest(here.x, G, here.z, [{ id: explorerId('abandoned_camp_map'), count: 1 }, { id: explorerId('buried_mineshaft_map'), count: 1 }]);
    w.p.x = here.x + 0.5; w.p.z = here.z + 1.5;
    w.sim.openScreen(w.p, 'chest', here.x, G, here.z);
    const items = w.sim.blockEntities.get(`${here.x},${G},${here.z}`)!.items;
    expect(items.every((s) => !s || s.mp !== undefined)).toBe(true);
    const mine = items.find((s) => s?.id === explorerId('buried_mineshaft_map'))!;
    expect(w.sim.maps.get(mine.mp!)!.dec?.[0].t).toBe('mineshaft');
    const st = w.sim.explorerMap(explorerId('abandoned_camp_map'), here.x, here.z, 6000, 'dappled_forest')!;
    const m = w.sim.maps.get(st.mp!)!;
    expect(m.dec?.[0].t).toBe('abandoned_camp');
    const target = g.locateCamp(m.dec![0].x, m.dec![0].z, 10)!;
    expect(target.variant).toBe('dappled_forest');
    expect(Math.hypot(target.x - here.x, target.z - here.z)).toBeGreaterThan(48);
    expect(CAMP_MAP_VARIANTS as readonly string[]).toContain('dappled_forest');
  });

  it('locates ancient cities, mineshafts, desert pyramids and warm ocean ruins', () => {
    const w = world(95);
    const found = ['ancient_city', 'mineshaft', 'desert_pyramid', 'warm_ocean_ruins'].map((t) => !!w.sim.locateExplorer(t as never, 0, 0, 3000));
    expect(found.filter(Boolean).length).toBeGreaterThanOrEqual(3);
  });

  it('/locate abandoned_camp finds the nearest camp, for operators only', () => {
    const w = world();
    w.sim.serverMode = true;
    expect(w.sim.command(w.p, '/locate abandoned_camp')).toMatch(/permission|operator|not allowed|cheats/i);
    w.p.op = true;
    expect(w.sim.command(w.p, '/locate abandoned_camp')).toMatch(/Nearest abandoned camp \(/);
    expect(w.sim.command(w.p, '/locate abandoned_camp_dappled_forest')).toMatch(/Dappled Forest/);
  });
});

describe('v97 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.97.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(83);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(83);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(49);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(38);
  });
});
