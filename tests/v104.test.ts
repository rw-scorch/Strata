import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { deriveGfx } from '../src/rendering/Graphics';
import { PRESETS } from '../src/storage/Settings';
import { boardwalkPlan, BOARDWALK_MAX, BOARDWALK_DEEP } from '../src/core/worldgen/boardwalk';
import { GEN_LEVEL, BOARDWALK_LEVEL, SEABED_LEVEL } from '../src/core/worldgen/genLevel';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { getBlock } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { worldLines, filterWorlds } from '../src/ui/worldList';
import { VANILLA } from '../src/rendering/VanillaModels';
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
    expect(IMPORTER_VERSION).toBe(53);
  });
});

describe('v104 release', () => {
  it('is version 1.4.0 on protocol 89, because new land generates differently', () => {
    expect(GAME_VERSION).toBe('1.4.0');
    expect(PROTOCOL_VERSION).toBe(89);
    expect(MIN_PROTOCOL_VERSION).toBe(89);
    expect(GEN_LEVEL).toBe(40);
  });
});
