import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { meshChunk, POS_SCALE, Y_BIAS } from '../src/rendering/Mesher';
import { BLOCKS, ID_LIMIT, B, makeBlock } from '../src/core/blocks';
import { BIOMES } from '../src/core/worldgen/biomes';
import { WORLD_HEIGHT } from '../src/core/constants';
import { importPack } from '../src/resources/ResourcePackImporter';

const blockTiles = new Int16Array(ID_LIMIT * 8);
for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
const atlas = { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special: {} as Record<string, number>, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) } as never;

function cactusVerts(): number[][] {
  const empty = () => new Uint32Array(16 * 16 * WORLD_HEIGHT);
  const chunks = Array.from({ length: 9 }, empty);
  const at = (x: number, y: number, z: number) => (y * 16 + z) * 16 + x;
  chunks[4][at(8, 100, 8)] = makeBlock(B.CACTUS);
  const r = meshChunk({ atlas, gen: new WorldGenerator(1, null) }, 0, 0, chunks as never, false);
  const m = r.cutout ?? r.opaque!;
  const out: number[][] = [];
  for (let i = 0; i < m.pos.length; i += 3) out.push([m.pos[i] / POS_SCALE, m.pos[i + 1] / POS_SCALE, m.pos[i + 2] / POS_SCALE]);
  return out;
}

describe('cactus like Java', () => {
  it('has full-width sides set one pixel in, and full top and bottom faces', () => {
    const v = cactusVerts();
    expect(v.length).toBeGreaterThan(0);
    const xs = v.map((p) => p[0]), zs = v.map((p) => p[2]);
    expect(Math.min(...xs)).toBeCloseTo(8);
    expect(Math.max(...xs)).toBeCloseTo(9);
    expect(Math.min(...zs)).toBeCloseTo(8);
    expect(Math.max(...zs)).toBeCloseTo(9);
    const northSide = v.filter((p) => Math.abs(p[2] - (8 + 1 / 16)) < 1e-3);
    expect(northSide.some((p) => Math.abs(p[0] - 8) < 1e-3)).toBe(true);
    expect(northSide.some((p) => Math.abs(p[0] - 9) < 1e-3)).toBe(true);
  });
});

const PACK = '/mnt/user-data/uploads/c298fbad-Minecraft-26.4-rc-1-textures.zip';
describe.skipIf(!existsSync(PACK))('cactus textures from a Java pack', () => {
  it('loads the side, top and bottom textures', async () => {
    const res = await importPack('26.4.zip', new Uint8Array(readFileSync(PACK)));
    expect(res.manifest.blockFaces.cactus).toBeUndefined();
    for (const t of ['cactus_side', 'cactus_top', 'cactus_bottom']) expect(Object.keys(res.files)).toContain(`block/${t}`);
  }, 120000);
});
