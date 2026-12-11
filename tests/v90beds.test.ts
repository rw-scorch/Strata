import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { meshChunk, POS_SCALE, Y_BIAS } from '../src/rendering/Mesher';
import { BLOCKS, ID_LIMIT, makeBlock, bedId, BED_HEAD, CAVE_TEX, COLORS, FACING_DIRS } from '../src/core/blocks';
import { BIOMES } from '../src/core/worldgen/biomes';
import { WORLD_HEIGHT } from '../src/core/constants';
import { importPack } from '../src/resources/ResourcePackImporter';
import { hasDefaultTexture } from '../src/resources/DefaultTextures';

const PARTS = ['head_up', 'head_east', 'head_west', 'foot_up', 'foot_east', 'foot_west', 'foot_south'];
const special: Record<string, number> = { bed_down: 900, bed_head_north: 901 };
PARTS.forEach((p, i) => { special[`red_bed_${p}`] = 910 + i; });

const blockTiles = new Int16Array(ID_LIMIT * 8);
for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 800 : -1;
const atlas = { tileSize: 16, cols: 32, rows: 64, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) } as never;

type V = { p: number[]; tile: number };
function bedVerts(f: number): V[] {
  const empty = () => new Uint32Array(16 * 16 * WORLD_HEIGHT);
  const chunks = Array.from({ length: 9 }, empty);
  const at = (x: number, y: number, z: number) => (y * 16 + z) * 16 + x;
  const [dx, dz] = FACING_DIRS[f];
  chunks[4][at(8, 100, 8)] = makeBlock(bedId('red'), f | BED_HEAD);
  chunks[4][at(8 + dx, 100, 8 + dz)] = makeBlock(bedId('red'), f);
  const r = meshChunk({ atlas, gen: new WorldGenerator(1, null) }, 0, 0, chunks as never, false);
  const out: V[] = [];
  for (const m of [r.opaque, r.cutout]) if (m) for (let i = 0; i < m.pos.length / 3; i++) out.push({ p: [m.pos[i * 3] / POS_SCALE, m.pos[i * 3 + 1] / POS_SCALE + Y_BIAS, m.pos[i * 3 + 2] / POS_SCALE], tile: m.uv[i * 4 + 2] });
  return out;
}

describe('beds like Java', () => {
  it('has bed face textures for every colour plus the shared underside and headboard', () => {
    for (const c of COLORS) for (const p of PARTS) {
      expect(CAVE_TEX).toContain(`${c}_bed_${p}`);
      expect(hasDefaultTexture(`${c}_bed_${p}`)).toBe(true);
    }
    for (const k of ['bed_down', 'bed_head_north']) { expect(CAVE_TEX).toContain(k); expect(hasDefaultTexture(k)).toBe(true); }
  });

  it('uses the per-face bed textures with no separate pillow box', () => {
    for (let f = 0; f < 4; f++) {
      const v = bedVerts(f);
      expect(v.length).toBeGreaterThan(0);
      expect(Math.max(...v.map((q) => q.p[1]))).toBeCloseTo(100 + 9 / 16);
      const tiles = new Set(v.map((q) => q.tile));
      for (const t of [900, 901, 910, 913]) expect(tiles.has(t)).toBe(true);
      const headTop = v.filter((q) => q.tile === 910);
      const [dx, dz] = FACING_DIRS[f];
      const cx = headTop.reduce((s, q) => s + q.p[0], 0) / headTop.length, cz = headTop.reduce((s, q) => s + q.p[2], 0) / headTop.length;
      expect(Math.round((cx - 8.5) * 2) / 2).toBe(0);
      expect(Math.round((cz - 8.5) * 2) / 2).toBe(0);
      const footTop = v.filter((q) => q.tile === 913);
      const fx = footTop.reduce((s, q) => s + q.p[0], 0) / footTop.length, fz = footTop.reduce((s, q) => s + q.p[2], 0) / footTop.length;
      expect(Math.round(fx - 8.5) + 0).toBe(dx + 0);
      expect(Math.round(fz - 8.5) + 0).toBe(dz + 0);
      const board = v.filter((q) => q.tile === 901);
      const bx = board.reduce((s, q) => s + q.p[0], 0) / board.length - 8.5, bz = board.reduce((s, q) => s + q.p[2], 0) / board.length - 8.5;
      expect(Math.sign(Math.round(bx * 2)) + 0).toBe(-dx + 0);
      expect(Math.sign(Math.round(bz * 2)) + 0).toBe(-dz + 0);
    }
  });
});

const PACK = '/mnt/user-data/uploads/c298fbad-Minecraft-26.4-rc-1-textures.zip';
describe.skipIf(!existsSync(PACK))('bed textures from a Java pack', () => {
  it('loads the per-face bed textures', async () => {
    const res = await importPack('26.4.zip', new Uint8Array(readFileSync(PACK)));
    for (const t of ['red_bed_head_up', 'red_bed_foot_south', 'bed_down', 'bed_head_north', 'black_bed_head_east']) expect(Object.keys(res.files)).toContain(`block/${t}`);
  }, 120000);
});
