import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { meshChunk, type MeshResult } from '../src/rendering/Mesher';
import { BLOCKS, ID_LIMIT } from '../src/core/blocks';
import { BIOMES } from '../src/core/worldgen/biomes';
import { pickMenuScale, NARROW } from '../src/ui/mc/Widgets';
import { GAME_VERSION } from '../src/core/constants';

const blockTiles = new Int16Array(ID_LIMIT * 8);
for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
const atlas = { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special: { water: 1, lava: 2, waterFlow: 3, lavaFlow: 4, doorTop: 5, doorBottom: 6, wheat0: 7 } as Record<string, number>, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) };

const SCENES: [object, number, number, string, string][] = [
  [{}, 0, 0, 'af6731961c01ec10', '688a7a1f85a7d6bd'],
  [{}, 40, -30, '3a32c10905969fd8', 'aa96e211d06f49d9'],
  [{ era: 'modern' }, -38, -35, '233c8bcfdbef07e5', '108936800a32c65b'],
  [{ realistic: true }, 2, 1, 'd68cf679a6444028', '408468d4eaebf717'],
];

function meshHash(r: MeshResult): string {
  const h = createHash('sha1');
  for (const k of ['opaque', 'cutout', 'trans'] as const) {
    const m = r[k];
    if (!m) { h.update('-'); continue; }
    for (const a of [m.pos, m.uv, m.light, m.tint, m.idx, m.sec!]) h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  }
  for (const a of [r.chests, r.signs, r.cages, r.vis]) if (a) h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); else h.update('0');
  return h.digest('hex').slice(0, 16);
}

function scene(opts: object, cx: number, cz: number) {
  const g = new WorldGenerator(4242, null, opts);
  const chunks = [];
  const gh = createHash('sha1');
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const c = g.generate(cx + dx, cz + dz, 24);
    chunks.push(c.blocks);
    gh.update(Buffer.from(c.blocks.buffer, c.blocks.byteOffset, c.blocks.byteLength));
  }
  return { g, chunks, genHash: gh.digest('hex').slice(0, 16) };
}

describe('v64 faster generation and meshing, same output', () => {
  it('generates exactly the same blocks as v63 (ore veins included)', () => {
    for (const [opts, cx, cz, gen] of SCENES) expect(scene(opts, cx, cz).genHash).toBe(gen);
  }, 120000);

  it('meshes exactly the same vertices, light and visibility as v63, in any order', () => {
    const built = SCENES.map(([opts, cx, cz]) => ({ ...scene(opts, cx, cz), cx, cz }));
    built.forEach((s, i) => expect(meshHash(meshChunk({ atlas, gen: s.g }, s.cx, s.cz, s.chunks, true))).toBe(SCENES[i][4]));
    for (const i of [2, 0, 3, 1, 0]) {
      const s = built[i];
      expect(meshHash(meshChunk({ atlas, gen: s.g }, s.cx, s.cz, s.chunks, true))).toBe(SCENES[i][4]);
    }
  }, 120000);
});

describe('v64 menu scaling', () => {
  const fits = (w: number, h: number, touch: boolean, units: number) => pickMenuScale(w, h, touch).s * units + 24 <= w;

  it('keeps desktop and iPad menus at their old sizes', () => {
    expect(pickMenuScale(1440, 900, false).s).toBe(3.5);
    expect(pickMenuScale(1280, 720, false).s).toBe(2.5);
    expect(pickMenuScale(834, 1194, true).s).toBe(2.5);
    expect(pickMenuScale(1194, 834, true).s).toBe(3);
  });

  it('gives phones in portrait large, tappable buttons that still fit across', () => {
    for (const [w, h] of [[390, 664], [360, 640], [430, 740], [375, 667]]) {
      const r = pickMenuScale(w, h, true);
      expect(r.narrow).toBe(true);
      expect(r.s * 20).toBeGreaterThanOrEqual(32);
      expect(fits(w, h, true, 200)).toBe(true);
    }
    expect(NARROW).toBe(560);
  });

  it('switches short landscape phones to the compact layout and keeps the menu inside the screen', () => {
    for (const [w, h] of [[750, 342], [844, 390], [667, 375]]) {
      const r = pickMenuScale(w, h, true);
      expect(r.short).toBe(true);
      expect(r.s).toBeGreaterThanOrEqual(1.5);
      expect(r.s * 190 + 16).toBeLessThanOrEqual(h + 40);
      expect(r.s * 26 * 2 + r.s * 20 * 3).toBeLessThan(h);
    }
  });

  it('never drops below scale 1 on tiny windows', () => {
    expect(pickMenuScale(300, 200, false).s).toBe(1);
  });

  it('is version 0.64.0 or later', () => {
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(64);
  });
});
