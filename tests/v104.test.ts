import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { deriveGfx } from '../src/rendering/Graphics';
import { PRESETS } from '../src/storage/Settings';
import { boardwalkPlan, BOARDWALK_MAX, BOARDWALK_DEEP } from '../src/core/worldgen/boardwalk';
import { GEN_LEVEL, BOARDWALK_LEVEL, SEABED_LEVEL, KARST2_LEVEL } from '../src/core/worldgen/genLevel';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { getBlock } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { worldLines, filterWorlds } from '../src/ui/worldList';
import { VANILLA } from '../src/rendering/VanillaModels';
import { wreckChunk, placeWreck, WRECK_REGION, WRECK_MIN_DEPTH } from '../src/core/worldgen/wreck';
import { B } from '../src/core/blocks';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const src = (p: string) => readFileSync(p, 'utf8');

describe('coloured light', () => {
  it('still drops out under heavy load when it is only on because of a preset', () => {
    const med = { ...PRESETS.medium, preset: 'medium' } as never;
    expect(deriveGfx(med, 0).fx.colorLight).toBe(true);
    expect(deriveGfx(med, 3).fx.colorLight).toBe(false);
  });

  it('stays on under heavy load once the player has switched it on by hand', () => {
    const mine = { ...PRESETS.low, preset: 'low', coloredLighting: true, coloredLightingPinned: true } as never;
    expect(deriveGfx(mine, 0).fx.colorLight).toBe(true);
    expect(deriveGfx(mine, 3).fx.colorLight).toBe(true);
  });

  it('is pinned by the settings switch and unpinned by switching it off', () => {
    expect(src('src/ui/SettingsUI.ts')).toMatch(/set\(\{ coloredLighting: v, coloredLightingPinned: v \}\)/);
  });
});

describe('trail boardwalks over water', () => {
  const land = (n: number) => Array<number>(n).fill(0), water = (n: number, d = 3) => Array<number>(n).fill(d);

  it('bridges a short, shallow crossing in one piece', () => {
    const plan = boardwalkPlan([...land(3), ...water(10), ...land(3)]);
    expect([...plan]).toEqual([0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0]);
  });

  it('builds nothing over a crossing that is too long, so no fragments are left in a lake', () => {
    const plan = boardwalkPlan([...land(2), ...water(BOARDWALK_MAX + 1), ...land(2)]);
    expect([...plan.slice(2, -2)].every((f) => f === 2)).toBe(true);
    expect(plan[0]).toBe(0);
  });

  it('builds nothing over a crossing with deep water anywhere in it', () => {
    const plan = boardwalkPlan([...water(4), BOARDWALK_DEEP + 1, ...water(4), 0, ...water(3)]);
    expect([...plan]).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 2, 0, 1, 1, 1]);
  });

  it('only applies to newly generated land', () => {
    expect(BOARDWALK_LEVEL).toBe(40);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(BOARDWALK_LEVEL);
    expect(src('src/core/worldgen/WorldGenerator.ts')).toMatch(/this\.lv >= BOARDWALK_LEVEL/);
  });
});

describe('a livelier sea floor in newly generated land', () => {
  function census(level: number) {
    const gen = new WorldGenerator(7, null);
    let at: [number, number] | null = null;
    for (let r = 96; r <= 6000 && !at; r += 96) for (let t = -r; t <= r && !at; t += 96) for (const [x, z] of [[t, -r], [t, r], [-r, t], [r, t]]) {
      const c = gen.column(x, z);
      if ((c.biome.id === 'ocean' || c.biome.id === 'deep_ocean') && SEA_LEVEL - c.height >= 8) { at = [x >> 4, z >> 4]; break; }
    }
    expect(at).not.toBeNull();
    const n = { pickles: 0, tall: 0, kelp: 0, grass: 0, magma: 0 };
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const g = gen.generate(at![0] + dx, at![1] + dz, level, null);
      for (const v of g.blocks) {
        if (!v) continue;
        const key = getBlock(v).key;
        if (key.startsWith('sea_pickle')) n.pickles++;
        else if (key === 'tall_seagrass') n.tall++;
        else if (key === 'kelp' || key === 'kelp_plant') n.kelp++;
        else if (key === 'seagrass') n.grass++;
        else if (key === 'magma_block') n.magma++;
      }
    }
    return n;
  }

  it('adds sea pickles and tall seagrass, and keeps kelp and seagrass', () => {
    expect(SEABED_LEVEL).toBe(40);
    const now = census(40);
    expect(now.pickles).toBeGreaterThan(0);
    expect(now.tall).toBeGreaterThan(0);
    expect(now.kelp).toBeGreaterThan(0);
    expect(now.grass).toBeGreaterThan(0);
  }, 120000);

  it('leaves sea generated at the old level as it was, and grows thicker kelp forests at the new one', () => {
    const old = census(39), now = census(40);
    expect(old).toEqual({ pickles: 0, tall: 144, kelp: 4072, grass: 1360, magma: 0 });
    expect(now.kelp).toBeGreaterThan(old.kelp * 2);
    expect(now.pickles).toBeGreaterThan(100);
    expect(now.magma).toBeGreaterThan(0);
  }, 120000);
});

describe('the singleplayer world list, Java style', () => {
  const w = (name: string, mode: 'survival' | 'creative', lastPlayed: number) => ({ id: 'w-' + name, name, mode, lastPlayed, seed: 1, difficulty: 'normal', version: 3, created: 0, playTime: 0 }) as never;

  it('shows the name, then the id and when it was last played, then the mode and version', () => {
    const at = new Date(2026, 11, 11, 15, 4).getTime();
    const [a, b, c] = worldLines(w('Home', 'creative', at), '1.4.0');
    expect(a).toBe('Home');
    expect(b).toBe('w-Home (11/12/2026, 3:04 pm)');
    expect(c).toBe('Creative Mode, Version: 1.4.0');
  });

  it('filters by name without minding case, and keeps the newest first', () => {
    const list = [w('Alpha base', 'survival', 5), w('Beta', 'survival', 9), w('alpha two', 'creative', 7)];
    expect(filterWorlds(list, 'ALPHA').map((x: { name: string }) => x.name)).toEqual(['alpha two', 'Alpha base']);
    expect(filterWorlds(list, '').map((x: { name: string }) => x.name)).toEqual(['Beta', 'alpha two', 'Alpha base']);
  });

  it('is the screen the Singleplayer button opens, with the Java buttons', () => {
    const menus = src('src/ui/Menus.ts'), scr = src('src/ui/WorldListScreen.ts');
    expect(menus).toMatch(/worldListScreen\(/);
    for (const label of ['Select World', 'Play Selected World', 'Create New World', 'Edit', 'Delete', 'Re-Create', 'Cancel']) expect(scr).toContain(`'${label}'`);
  });
});

describe('the endermite from a resource pack', () => {
  it('has a four-segment model on the endermite texture', () => {
    const spec = VANILLA.voidmite!;
    expect(spec.main).toBe('endermite');
    expect(spec.rig).toBe('silverfish');
    expect(spec.parts.map((p) => p.n)).toEqual(['segment0', 'segment1', 'segment2', 'segment3']);
    expect(spec.parts.map((p) => p.cubes[0].s)).toEqual([[4, 3, 2], [6, 4, 5], [3, 3, 1], [1, 2, 1]]);
    expect(spec.parts.map((p) => p.pivot[2])).toEqual([-3.5, 0, 3, 4]);
  });

  it('is imported from packs, which are rebuilt once for it', () => {
    expect(src('src/resources/ResourcePackImporter.ts')).toMatch(/\['endermite', \['textures\/entity\/endermite\/endermite'/);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(53);
  });
});

describe('v104 release', () => {
  it('is version 1.4.0 or later on protocol 89 or later, because new land generates differently', () => {
    expect(GAME_VERSION.localeCompare('1.4.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(89);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(89);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(40);
  });
});

describe('the pillar land as a biome of its own', () => {
  type Col = { biome: { id: string }; height: number };
  type Probe = { lv: number; column(x: number, z: number): Col; karstMask(x: number, z: number): number };
  const probe = (seed: number, lv: number) => { const g = new WorldGenerator(seed, null) as unknown as Probe; g.lv = lv; return g; };
  const KARST = new Set(['pillar_forest', 'tower_karst']);

  function survey() {
    const out = { taken: [] as string[], kept: 0, lost: 0, changedFar: 0 };
    for (let seed = 1; seed <= 6; seed++) {
      const a = probe(seed, 40), b = probe(seed, 41);
      for (let x = -6000; x <= 6000; x += 80) for (let z = -6000; z <= 6000; z += 80) {
        const m = a.karstMask(x, z);
        if (m < 0.1) { if (out.changedFar < 1 && (x + z) % 800 === 0 && a.column(x, z).biome.id !== b.column(x, z).biome.id) out.changedFar++; continue; }
        if (m < 0.5) continue;
        const was = a.column(x, z).biome.id, now = b.column(x, z).biome.id;
        if (KARST.has(was)) { if (now === was) out.kept++; else out.lost++; }
        else if (now === 'pillar_forest') out.taken.push(was);
      }
    }
    return out;
  }

  it('takes over land inside its region that is not forest, and leaves everything else alone', () => {
    expect(KARST2_LEVEL).toBe(41);
    const s = survey();
    expect(s.taken.length).toBeGreaterThan(20);
    expect(s.kept).toBeGreaterThan(40);
    expect(s.lost).toBeLessThanOrEqual(s.kept / 40);
    expect(s.changedFar).toBe(0);
    for (const id of s.taken) expect(['ocean', 'deep_ocean', 'warm_ocean', 'beach', 'river', 'desert', 'badlands', 'swamp', 'mangrove_swamp', 'mushroom_fields', 'snowy_mountains', 'snowy_tundra', 'ice_spikes']).not.toContain(id);
  }, 240000);
});

describe('shipwrecks', () => {
  function sea(depth: number) {
    const floor = SEA_LEVEL - depth, cells = new Map<string, number>();
    const get = (x: number, y: number, z: number) => cells.get(`${x},${y},${z}`) ?? (y <= floor ? B.SAND : y <= SEA_LEVEL ? B.WATER : 0);
    const set = (x: number, y: number, z: number, v: number) => { cells.set(`${x},${y},${z}`, v); };
    const count = (ids: number[]) => [...cells.values()].filter((v) => ids.includes(v & 0xff) && v < 256).length;
    return { get, set, cells, floor, count };
  }
  const WOOD = [B.OAK_PLANKS, B.SPRUCE_PLANKS], LOGS = [B.OAK_LOG, B.SPRUCE_LOG];

  it('picks at most one chunk in each region, the same one every time', () => {
    let regions = 0, withWreck = 0;
    for (let rz = -4; rz < 4; rz++) for (let rx = -4; rx < 4; rx++) {
      let n = 0;
      for (let z = 0; z < WRECK_REGION; z++) for (let x = 0; x < WRECK_REGION; x++) if (wreckChunk(11, rx * WRECK_REGION + x, rz * WRECK_REGION + z)) n++;
      expect(n).toBeLessThanOrEqual(1);
      regions++; withWreck += n;
    }
    expect(withWreck).toBeGreaterThan(regions * 0.3);
    expect(withWreck).toBeLessThan(regions);
    expect(wreckChunk(11, 5, 7)).toBe(wreckChunk(11, 5, 7));
  });

  it('builds a wooden hull with a mast and one chest of loot on the sea floor', () => {
    const w = sea(12), ents: { x: number; y: number; z: number; type: string; items: ({ id: number; count: number } | null)[] }[] = [];
    expect(placeWreck(11, 3, 4, w.set, w.get, ents as never, () => 'ocean')).toBe(true);
    expect(w.count(WOOD)).toBeGreaterThan(30);
    expect(w.count(LOGS)).toBeGreaterThanOrEqual(4);
    expect(ents.length).toBe(1);
    expect(ents[0].type).toBe('chest');
    expect(ents[0].items.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    expect(w.get(ents[0].x, ents[0].y, ents[0].z) & 0xff).toBe(B.CHEST);
    for (const k of w.cells.keys()) { const [x, y, z] = k.split(',').map(Number); expect(x >= 0 && x < 16 && z >= 0 && z < 16).toBe(true); expect(y).toBeGreaterThan(w.floor - 1); expect(y).toBeLessThan(SEA_LEVEL); }
  });

  it('is not put off by kelp growing where it lands', () => {
    const w = sea(12);
    for (let y = w.floor + 1; y < w.floor + 8; y++) for (const [x, z] of [[7, 7], [2, 7], [12, 7], [7, 5], [7, 9]]) w.cells.set(`${x},${y},${z}`, B.KELP_PLANT);
    const before = w.cells.size;
    expect(placeWreck(11, 3, 4, w.set, w.get, [], () => 'ocean')).toBe(true);
    expect(w.cells.size).toBeGreaterThan(before + 30);
    expect(w.get(7, w.floor + 1, 7) & 0xff).not.toBe(B.KELP_PLANT);
  });

  it('stays out of shallow water and off dry land', () => {
    const shallow = sea(WRECK_MIN_DEPTH - 1);
    expect(placeWreck(11, 3, 4, shallow.set, shallow.get, [], () => 'ocean')).toBe(false);
    const deep = sea(12);
    expect(placeWreck(11, 3, 4, deep.set, deep.get, [], () => 'plains')).toBe(false);
    expect(shallow.cells.size + deep.cells.size).toBe(0);
  });

  it('only appears in newly generated land', () => {
    expect(src('src/core/worldgen/WorldGenerator.ts')).toMatch(/this\.lv >= KARST2_LEVEL[^\n]*wreckChunk\(/);
  });
});

describe('v105 release', () => {
  it('is version 1.5.0 or later on protocol 90 or later and generation level 41 or later', () => {
    expect(GAME_VERSION.localeCompare('1.5.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(90);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(90);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(41);
  });
});
