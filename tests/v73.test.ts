import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, KARST_LEVEL, RELIEF_LEVEL } from '../src/core/worldgen/genLevel';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION, SEA_LEVEL } from '../src/core/constants';
import { biome } from '../src/core/worldgen/biomes';
import { ATMO } from '../src/rendering/Atmosphere';
import { KARST, karstCell, karstProfile, karstHost } from '../src/core/worldgen/karst';
import { B, CB, X, XV, blockId } from '../src/core/blocks';

const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

describe('v73 version', () => {
  it('bumps the game, protocol and generation level for the karst', () => {
    expect(GAME_VERSION.localeCompare('0.73.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(60);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(60);
    expect(KARST_LEVEL).toBe(29);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(KARST_LEVEL);
    expect(RELIEF_LEVEL).toBe(KARST_LEVEL - 1);
  });
});

describe('v73 karst', () => {
  it('keeps chunks explored at level 28 exactly as they were, even inside karst regions', () => {
    const want: Record<string, number> = { classic: 4273965490, truescale: 1363626016, continuum: 3345460595 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) {
        const c = g.generate(cx, cz, 28);
        h = fnv(c.blocks as ArrayLike<number>, h);
        h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h);
      }
      expect(h, kind).toBe(want[kind]);
    }
  }, 600000);

  it('names the two landforms and gives them misty air', () => {
    expect(biome('tower_karst').name).toBe('Jadespire Karst');
    expect(biome('pillar_forest').name).toBe('Cloudpillar Forest');
    expect(ATMO.tower_karst.humid).toBeGreaterThanOrEqual(0.9);
    expect(ATMO.pillar_forest.humid).toBeGreaterThanOrEqual(0.9);
    expect(karstHost('jungle')).toBe('tower');
    expect(karstHost('forest')).toBe('pillar');
    expect(karstHost('desert')).toBe(null);
    expect(karstHost('snowy_mountains')).toBe(null);
  });

  it('is rare but present in every world shape', () => {
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let n = 0, t = 0, p = 0;
      for (let z = -5000; z <= 5000; z += 80) for (let x = -5000; x <= 5000; x += 80) {
        const c = g.column(x, z); n++;
        if (c.biome.id === 'tower_karst') t++;
        if (c.biome.id === 'pillar_forest') p++;
      }
      expect(t / n, kind).toBeGreaterThan(0.004);
      expect(p / n, kind).toBeGreaterThan(0.004);
      expect((t + p) / n, kind).toBeLessThan(0.07);
    }
  }, 600000);

  it('raises sheer towers and pillars with real walls, never out of water', () => {
    const g = new WorldGenerator(4242);
    let tall = 0, walls = 0, wet = 0;
    for (const [x0, z0] of [[352, -1184], [1120, 32]]) {
      const N = 96, H = new Int32Array(N * N);
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const c = g.column(x0 - 48 + x, z0 - 48 + z);
        H[z * N + x] = c.height;
        if ((c.biome.id === 'tower_karst' || c.biome.id === 'pillar_forest') && c.water !== undefined && c.water > c.height && c.height > SEA_LEVEL + 20) wet++;
      }
      for (let z = 2; z < N - 2; z++) for (let x = 2; x < N - 2; x++) {
        const h = H[z * N + x];
        if (h > SEA_LEVEL + 50) tall++;
        if (h - Math.min(H[z * N + x + 2], H[z * N + x - 2], H[(z + 2) * N + x], H[(z - 2) * N + x]) > 20) walls++;
      }
    }
    expect(tall).toBeGreaterThan(100);
    expect(walls).toBeGreaterThan(40);
    expect(wet).toBe(0);
  }, 600000);

  it('builds banded rock, hanging vines, moss and trees on the tops', () => {
    const g = new WorldGenerator(4242);
    let vines = 0, moss = 0, band = 0, leavesHigh = 0;
    for (const [cx, cz] of [[22, -74], [70, 2], [69, 1], [21, -73]]) {
      const b = g.generate(cx, cz).blocks;
      for (let i = 0; i < b.length; i++) {
        const id = blockId(b[i]), y = Math.floor(i / 256);
        if (id === B.VINE) vines++;
        if (id === CB.MOSS_BLOCK && y > SEA_LEVEL + 10) moss++;
        if ((id === blockId(X(XV.ANDESITE)) || id === B.TUFF) && y > SEA_LEVEL + 10) band++;
        if (y > SEA_LEVEL + 40 && (id === B.OAK_LEAVES || id === B.SPRUCE_LEAVES || id === B.JUNGLE_LEAVES)) leavesHigh++;
      }
    }
    expect(vines).toBeGreaterThan(30);
    expect(moss).toBeGreaterThan(5);
    expect(band).toBeGreaterThan(100);
    expect(leavesHigh).toBeGreaterThan(10);
  }, 600000);

  it('keeps pillar walls near vertical and tower tops rounded', () => {
    const find = (kind: 'tower' | 'pillar') => { for (let i = 0; ; i++) { const c = karstCell(7, kind, i, 3, 1); if (c) return c; } };
    const cell = find('pillar'), tw = find('tower');
    expect(cell.r).toBeLessThanOrEqual(KARST.pillar.rMax);
    expect(cell.h).toBeGreaterThanOrEqual(KARST.pillar.hMin);
    const at = (c: typeof cell, kind: 'tower' | 'pillar', d: number, a: number) => karstProfile(kind, c, Math.floor(c.x + Math.cos(a) * d - 0.5), Math.floor(c.z + Math.sin(a) * d - 0.5));
    expect(at(cell, 'pillar', 0, 0)).toBeGreaterThan(cell.h * 0.9);
    expect(at(cell, 'pillar', cell.r * 1.7 + 2, 0.3)).toBe(0);
    expect(at(tw, 'tower', 0, 0)).toBeGreaterThan(at(tw, 'tower', tw.r * 0.8, 1));
    expect(at(tw, 'tower', tw.r * 1.5 + 2, 1)).toBe(0);
  });

  it('generates karst chunks quickly', () => {
    const g = new WorldGenerator(4242);
    g.generate(68, 0);
    const t0 = performance.now();
    for (let i = 0; i < 6; i++) g.generate(69 + (i % 3), 1 + Math.floor(i / 3));
    expect((performance.now() - t0) / 6).toBeLessThan(300);
  }, 600000);
});
