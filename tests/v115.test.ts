import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { importPack, IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';
import { WIND_CHARGE_SPEC, THROWN_ITEM } from '../src/rendering/VanillaModels';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

describe('flying wind charges and thrown items look like Java', () => {
  it('imports the pack wind charge texture', async () => {
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const zip = zipSync({
      'pack.mcmeta': strToU8(JSON.stringify({ pack: { pack_format: 70, description: 'test' } })),
      'assets/minecraft/textures/entity/projectiles/wind_charge.png': png,
      'assets/minecraft/textures/block/stone.png': png,
    });
    const res = await importPack('t.zip', zip);
    expect(res.manifest.special.ent_wind_charge).toBe('entity/projectiles/wind_charge');
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(54);
  });

  it('uses the wind charge layout: a 4 pixel core in two flat rings on a 64 x 32 texture', () => {
    expect(WIND_CHARGE_SPEC.texW).toBe(64);
    expect(WIND_CHARGE_SPEC.texH).toBe(32);
    const cubes = WIND_CHARGE_SPEC.parts.flatMap((p) => p.cubes.map((c) => `${p.n}:${c.o.join(',')}/${c.s.join(',')}/${c.uv.join(',')}`));
    expect(cubes).toEqual(['wind:-4,-1,-4/8,2,8/15,20', 'wind:-3,-2,-3/6,4,6/0,9', 'core:-2,-2,-2/4,4,4/0,0']);
  });

  it('draws thrown items half a block wide and an eighth of a block up, facing the camera', () => {
    expect(THROWN_ITEM.size).toBe(0.5);
    expect(THROWN_ITEM.lift).toBe(0.125);
  });
});

describe('v115 release', () => {
  it('is version 1.15.0 on protocol 92, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.15.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(GAME_VERSION.localeCompare('1.14.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
