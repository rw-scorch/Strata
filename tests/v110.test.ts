import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { LodMesher, type LodTileMesh } from '../src/rendering/lod/LodMesher';
import { B, ID_LIMIT, X, XV, tix } from '../src/core/blocks';
import { SEA_LEVEL } from '../src/core/constants';
import { lodMask } from '../src/rendering/lod/lodMask';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

const STONE: [number, number, number] = [40, 40, 220];
const GRASS_TOP: [number, number, number] = [40, 220, 40];
const GRASS_SIDE: [number, number, number] = [220, 40, 40];

function palette(sides = true): Uint8Array {
  const c = new Uint8Array(ID_LIMIT * (sides ? 8 : 4));
  for (let id = 0; id < ID_LIMIT; id++) c.set([150, 150, 150, 0], id * 4);
  c.set([...STONE, 0], B.STONE * 4);
  c.set([...GRASS_TOP, 0], B.GRASS * 4);
  if (sides) {
    c.copyWithin(ID_LIMIT * 4, 0, ID_LIMIT * 4);
    c.set([...GRASS_SIDE, 0], ID_LIMIT * 4 + B.GRASS * 4);
  }
  return c;
}

type Kind = 'stone' | 'grassTop' | 'grassSide' | 'other';
function kind(r: number, g: number, b: number): Kind {
  const near = (c: [number, number, number]) => {
    const t = r + g + b, u = c[0] + c[1] + c[2];
    return t > 0 && Math.abs(r / t - c[0] / u) + Math.abs(g / t - c[1] / u) + Math.abs(b / t - c[2] / u) < 0.06;
  };
  return near(STONE) ? 'stone' : near(GRASS_TOP) ? 'grassTop' : near(GRASS_SIDE) ? 'grassSide' : 'other';
}

interface Quad { ys: number[]; xs: number[]; zs: number[]; rgb: [number, number, number][] }
function quads(t: LodTileMesh): Quad[] {
  const out: Quad[] = [];
  for (let q = 0; q < t.quads; q++) {
    const ys: number[] = [], xs: number[] = [], zs: number[] = [], rgb: [number, number, number][] = [];
    for (let v = 0; v < 4; v++) {
      const o = (q * 4 + v) * 3, c = (q * 4 + v) * 4;
      xs.push(t.pos[o]); ys.push(t.pos[o + 1]); zs.push(t.pos[o + 2]);
      rgb.push([t.col[c], t.col[c + 1], t.col[c + 2]]);
    }
    out.push({ ys, xs, zs, rgb });
  }
  return out;
}
const vertical = (q: Quad) => Math.max(...q.ys) > Math.min(...q.ys);
const topVertex = (q: Quad) => q.rgb[q.ys.indexOf(Math.max(...q.ys))];
const bottomVertex = (q: Quad) => q.rgb[q.ys.indexOf(Math.min(...q.ys))];

function walls(t: LodTileMesh): Map<string, Quad[]> {
  const g = new Map<string, Quad[]>();
  for (const q of quads(t)) {
    if (!vertical(q)) continue;
    const k = q.xs.every((x) => x === q.xs[0]) ? `x${q.xs[0]}:${Math.min(...q.zs)}:${Math.max(...q.zs)}` : `z${q.zs[0]}:${Math.min(...q.xs)}:${Math.max(...q.xs)}`;
    (g.get(k) ?? g.set(k, []).get(k)!).push(q);
  }
  return g;
}

function hillyTile(gen: WorldGenerator, size: number): [number, number] {
  let best: [number, number] = [0, 0], range = -1;
  for (let z0 = -8192; z0 < 8192; z0 += 1024) for (let x0 = -8192; x0 < 8192; x0 += 1024) {
    let lo = 1e9, hi = -1e9, land = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const c = gen.column(x0 + (i + 0.5) * size / 4, z0 + (j + 0.5) * size / 4);
      lo = Math.min(lo, c.height); hi = Math.max(hi, c.height);
      if (c.height > SEA_LEVEL + 2) land++;
    }
    if (land === 16 && hi - lo > range) { range = hi - lo; best = [x0, z0]; }
  }
  return best;
}

describe('far terrain cliffs', () => {
  const gen = new WorldGenerator(7);
  const [x0, z0] = hillyTile(gen, 256);
  const tile = new LodMesher(gen, palette()).build({ x0, z0, size: 256, n: 64 });
  const groups = [...walls(tile).values()];

  it('shows stone at the bottom of tall grassy cliffs instead of one sheet of grass colour', () => {
    let tall = 0, stoneBottom = 0;
    for (const g of groups) {
      const top = Math.max(...g.flatMap((q) => q.ys)), bottom = Math.min(...g.flatMap((q) => q.ys));
      if (top - bottom < 8) continue;
      const highest = g.find((q) => Math.max(...q.ys) === top)!;
      const lowest = g.find((q) => Math.min(...q.ys) === bottom)!;
      const k = kind(...topVertex(highest));
      if (k !== 'grassTop' && k !== 'grassSide') continue;
      tall++;
      if (kind(...bottomVertex(lowest)) === 'stone') stoneBottom++;
    }
    expect(tall).toBeGreaterThan(10);
    expect(stoneBottom / tall).toBeGreaterThan(0.9);
  });

  it('draws the top edge of a grass cliff in the grass side colour, not the colour of the grass top', () => {
    let tops = 0, side = 0;
    for (const g of groups) {
      const top = Math.max(...g.flatMap((q) => q.ys));
      const highest = g.find((q) => Math.max(...q.ys) === top)!;
      const k = kind(...topVertex(highest));
      if (k === 'grassTop' || k === 'grassSide') { tops++; if (k === 'grassSide') side++; }
    }
    expect(tops).toBeGreaterThan(10);
    expect(side / tops).toBeGreaterThan(0.95);
  });

  it('makes walls darker toward the bottom', () => {
    let tall = 0, darker = 0;
    for (const q of quads(tile)) {
      if (!vertical(q) || Math.max(...q.ys) - Math.min(...q.ys) < 12) continue;
      tall++;
      const a = topVertex(q), b = bottomVertex(q);
      if (b[0] + b[1] + b[2] < (a[0] + a[1] + a[2]) * 0.95) darker++;
    }
    expect(tall).toBeGreaterThan(5);
    expect(darker).toBe(tall);
  });

  it('keeps tops untouched: every flat top is still a single colour', () => {
    for (const q of quads(tile)) {
      if (vertical(q)) continue;
      for (const c of q.rgb) expect(c).toEqual(q.rgb[0]);
    }
  });

  it('falls back to the top colours when the colour table has no side colours', () => {
    const t = new LodMesher(gen, palette(false)).build({ x0, z0, size: 256, n: 64 });
    for (let i = 0; i < t.col.length; i++) expect(Number.isFinite(t.col[i])).toBe(true);
    expect(t.quads).toBeGreaterThan(100);
  });

  it('keeps tiles affordable: under 12,000 quads and 250 ms for the finest tile', () => {
    const t0 = performance.now();
    const t = new LodMesher(new WorldGenerator(7), palette()).build({ x0: x0 + 256, z0, size: 256, n: 64 });
    expect(performance.now() - t0).toBeLessThan(250);
    expect(t.quads).toBeLessThan(12000);
  });
});

describe('coarse far terrain cells', () => {
  it('uses the average height over a coarse cell instead of the single point in its middle', () => {
    const gen = new WorldGenerator(7);
    const size = 512, n = 16, s = size / n;
    const [x0, z0] = hillyTile(gen, size);
    const t = new LodMesher(gen, palette()).build({ x0, z0, size, n });
    const tops = quads(t).filter((q) => !vertical(q));
    let differs = 0, mean = 0, centre = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const hs: number[] = [];
      for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) hs.push(gen.column(Math.floor(x0 + i * s + ((a + 0.5) * s) / 3), Math.floor(z0 + j * s + ((b + 0.5) * s) / 3)).height);
      if (hs.some((h) => h <= SEA_LEVEL)) continue;
      const avg = Math.round(hs.reduce((p, h) => p + h, 0) / hs.length), mid = hs[4];
      if (Math.abs(avg - mid) < 3) continue;
      differs++;
      const cx = (i + 0.5) * s, cz = (j + 0.5) * s;
      const q = tops.find((q) => Math.min(...q.xs) <= cx && cx <= Math.max(...q.xs) && Math.min(...q.zs) <= cz && cz <= Math.max(...q.zs));
      if (!q) continue;
      if (q.ys[0] === avg + 1) mean++;
      if (q.ys[0] === mid + 1) centre++;
    }
    expect(differs).toBeGreaterThan(15);
    expect(mean).toBeGreaterThan(differs * 0.5);
    expect(centre).toBeLessThan(differs * 0.1);
  });

  it('still uses the exact column height for fine cells', () => {
    const gen = new WorldGenerator(7);
    const t = new LodMesher(gen, palette()).build({ x0: 0, z0: 0, size: 64, n: 64 });
    let checked = 0;
    for (const q of quads(t)) {
      if (vertical(q) || q.xs[0] === q.xs[2] && q.zs[0] === q.zs[2]) continue;
      const x = Math.min(...q.xs), z = Math.min(...q.zs);
      const h = gen.column(x, z).height;
      if (h > SEA_LEVEL && q.ys[0] === h + 1) checked++;
    }
    expect(checked).toBeGreaterThan(50);
  });
});

describe('where near chunks hide the far terrain', () => {
  it('hides far terrain only over chunks that were drawn, so a loaded chunk that is not drawn yet leaves no hole', () => {
    const chunks = [
      { cx: 10, cz: 20, nm: 0b110 },
      { cx: 11, cz: 20, nm: 0 },
      { cx: 9, cz: 21, nm: 1 },
      { cx: 40, cz: 40, nm: 1 },
    ];
    const R = 3, G = R * 2 + 1;
    const data = lodMask(chunks, 10, 20, R);
    expect(data.length).toBe(G * G);
    expect(data[(0 + R) * G + (0 + R)]).toBe(255);
    expect(data[(0 + R) * G + (1 + R)]).toBe(0);
    expect(data[(1 + R) * G + (-1 + R)]).toBe(255);
    expect([...data].filter((v) => v).length).toBe(2);
  });
});

describe('far trees that are not trees', () => {
  const gen = new WorldGenerator(7);
  it('draws ice spikes in packed ice all the way down, with no dark trunk band', () => {
    const at: [number, number] = [-1584, -1680];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) expect(gen.column(at[0] + i * 16, at[1] + j * 16).biome.id).toBe('ice_spikes');
    const c = palette();
    c.set([200, 60, 60, 0], B.PACKED_ICE * 4);
    c.set([200, 60, 60, 0], ID_LIMIT * 4 + B.PACKED_ICE * 4);
    const t = new LodMesher(gen, c).build({ x0: at[0], z0: at[1], size: 64, n: 64 });
    let spikes = 0, dark = 0;
    for (const g of walls(t).values()) {
      const top = Math.max(...g.flatMap((q) => q.ys));
      const highest = g.find((q) => Math.max(...q.ys) === top)!;
      const [r, gg, b] = topVertex(highest);
      if (!(r > 2 * gg && r > 2 * b)) continue;
      spikes++;
      const second = g.filter((q) => q !== highest).sort((a, b) => Math.max(...b.ys) - Math.max(...a.ys))[0];
      if (second && Math.max(...second.ys) > top - 4) { const [r2, g2, b2] = topVertex(second); if (!(r2 > 2 * g2 && r2 > 2 * b2)) dark++; }
    }
    expect(spikes).toBeGreaterThan(3);
    expect(dark).toBe(0);
  });
});

describe('far mushrooms', () => {
  it('draws a giant mushroom with its stem below the cap, not a dark trunk band', () => {
    const biome = { id: 'mushroom_fields', index: 0, name: 'm', grass: [255, 255, 255], foliage: [255, 255, 255], water: [255, 255, 255], cold: false, rain: false };
    const col = { height: 70, biome, temp: 0, humid: 0, mountain: 0, river: 0 };
    const fake = {
      seed: 3, real: false,
      column: () => col,
      surface: () => [X(XV.MYCELIUM), B.DIRT, 3],
      treeAt: (x: number, z: number) => (((x * 31 + z * 17) % 3 + 3) % 3 === 0 ? { kind: 12, height: 6 } : null),
    } as unknown as WorldGenerator;
    const c = palette();
    c.set([200, 60, 60, 0], tix(X(XV.MUSHROOM_STEM)) * 4);
    c.set([200, 60, 60, 0], ID_LIMIT * 4 + tix(X(XV.MUSHROOM_STEM)) * 4);
    const t = new LodMesher(fake, c).build({ x0: 0, z0: 0, size: 64, n: 64 });
    let stems = 0;
    for (const q of quads(t)) {
      if (!vertical(q)) continue;
      const [r, g, b] = topVertex(q);
      if (r > 2 * g && r > 2 * b) stems++;
    }
    expect(stems).toBeGreaterThan(10);
  });
});

describe('v110 release', () => {
  it('is version 1.10.0 or later, which counts as newer than 1.9.0, with no change to joining servers or how worlds are made', () => {
    expect(GAME_VERSION.localeCompare('1.10.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(GAME_VERSION.localeCompare('1.9.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
