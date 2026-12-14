import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, RELIEF_LEVEL, PLAN_LEVEL, SPRING2_LEVEL } from '../src/core/worldgen/genLevel';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION, SEA_LEVEL } from '../src/core/constants';
import { MODELS, bake } from '../src/rendering/blockModel';
import { crest, ridged, uWall, smin, softCap } from '../src/core/worldgen/relief';
import { Simplex } from '../src/core/noise';
import { TRUESCALE } from '../src/core/worldgen/streams';
import { isSolid } from '../src/core/blocks';
import { ITEMS } from '../src/core/items';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
type Gen = WorldGenerator & { lv: number };

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

function slopes(kind: string, lv: number, spots: [number, number][], W = 96) {
  const g = new WorldGenerator(4242, null, OPTS[kind]) as Gen;
  g.lv = lv;
  const ds: number[] = [];
  let needle = 0;
  for (const [cx, cz] of spots) {
    const H = new Float32Array(W * W);
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) H[z * W + x] = g.column(cx - W / 2 + x, cz - W / 2 + z).height;
    for (let z = 4; z < W - 4; z++) for (let x = 4; x < W - 4; x++) {
      const i = z * W + x, h = H[i];
      if (h < SEA_LEVEL + 30) continue;
      ds.push(Math.max(Math.abs(h - H[i + 1]), Math.abs(h - H[i - 1]), Math.abs(h - H[i + W]), Math.abs(h - H[i - W])));
      if (h - Math.min(H[i + 4], H[i - 4], H[i + 4 * W], H[i - 4 * W]) > 12) needle++;
    }
  }
  ds.sort((a, b) => a - b);
  return { n: ds.length, p90: ds[Math.floor(ds.length * 0.9)], p99: ds[Math.floor(ds.length * 0.99)], max: ds[ds.length - 1], needle: needle / ds.length };
}

const SPOTS: Record<string, [number, number][]> = {
  classic: [[-200, 800], [-3800, -2800], [840, 264]],
  truescale: [[-2200, 2200], [2000, -2200], [1712, -1968]],
  continuum: [[2600, -1600], [-240, -432], [2520, 2760]],
};

describe('v72 version', () => {
  it('bumps the game, protocol and generation level for the new relief', () => {
    expect(GAME_VERSION.localeCompare('0.72.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(59);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(59);
    expect(RELIEF_LEVEL).toBe(28);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(28);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(RELIEF_LEVEL);
    expect(PLAN_LEVEL).toBe(RELIEF_LEVEL - 1);
    expect(PLAN_LEVEL).toBeGreaterThanOrEqual(SPRING2_LEVEL);
  });
});

describe('v72 lanterns', () => {
  it('bakes standing and hanging lanterns from vanilla-shaped models', () => {
    for (const m of [MODELS.lantern, MODELS.lanternHanging]) {
      const faces = bake({ model: m });
      expect(faces.length).toBeGreaterThanOrEqual(12);
      for (const f of faces) for (const [u, v] of f.uvs) { expect(u).toBeGreaterThanOrEqual(0); expect(u).toBeLessThanOrEqual(16); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(16); }
      expect(m.some((e) => e.turnY === 45)).toBe(true);
    }
    const top = (m: typeof MODELS.lantern) => Math.max(...m.filter((e) => !e.turnY).map((e) => e.to[1]));
    expect(top(MODELS.lantern)).toBeLessThan(top(MODELS.lanternHanging));
    expect(bake({ model: MODELS.lantern }).every((f) => f.pts.every(([x, y, z]) => x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z <= 1))).toBe(true);
  });

  it('meshes lanterns through the model path and holds them as flat icons', () => {
    expect(src('src/rendering/Mesher.ts')).toMatch(/modelMesh\(hang \? 'lantern_hanging' : 'lantern'/);
    expect(src('src/resources/DefaultTextures.ts')).toMatch(/lantern: \(\) => lanternSheet\(/);
    expect(src('src/resources/DefaultTextures.ts')).toMatch(/soul_lantern: \(\) => lanternSheet\(/);
    expect(src('src/core/items.ts')).toMatch(/b\.key === 'lantern' \|\| b\.key === 'soul_lantern'/);
    expect(ITEMS.some((i) => i && i.key === 'lantern')).toBe(true);
  });
});

describe('v72 relief', () => {
  it('keeps every chunk generated at older levels exactly as it was', () => {
    const want: Record<string, number> = { classic: 4147907754, truescale: 3420461220, continuum: 3129476812 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) {
        const c = g.generate(cx, cz, 27);
        h = fnv(c.blocks as ArrayLike<number>, h);
        h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h);
      }
      expect(h, kind).toBe(want[kind]);
    }
  }, 600000);

  it('shapes plausible mountains with no needles or sudden walls in new chunks', () => {
    for (const kind of Object.keys(OPTS)) {
      const now = slopes(kind, RELIEF_LEVEL, SPOTS[kind]);
      const was = slopes(kind, 27, SPOTS[kind]);
      expect(now.n, kind).toBeGreaterThan(3000);
      expect(now.p90, kind).toBeLessThanOrEqual(4);
      expect(now.p99, kind).toBeLessThanOrEqual(8);
      expect(now.needle, kind).toBeLessThan(0.06);
      expect(was.needle, kind).toBeGreaterThan(now.needle * 2);
    }
  }, 600000);

  it('still builds real mountains, snow-high in every shape', () => {
    for (const [kind, min] of [['classic', 170], ['truescale', 380], ['continuum', 215]] as const) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let best = 0;
      for (let z = -2400; z <= 2400; z += 48) for (let x = -2400; x <= 2400; x += 48) best = Math.max(best, g.column(x, z).height);
      expect(best, kind).toBeGreaterThan(min);
    }
  }, 600000);

  it('blends new relief into older neighbours without a step at the border', () => {
    const top = (b: ArrayLike<number>, x: number, z: number) => { let y = 460; while (y > 0 && !isSolid(b[(y * 16 + z) * 16 + x])) y--; return y; };
    for (const [kind, cx, cz] of [['classic', 52, 16], ['truescale', 154, -110], ['continuum', 157, 172]] as const) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      const was = g.generate(cx, cz, 27).blocks;
      const old = new Uint8Array(49); old[3 * 7 + 2] = 27;
      const now = g.generate(cx, cz, RELIEF_LEVEL, old).blocks, fresh = g.generate(cx, cz, RELIEF_LEVEL).blocks;
      let moved = 0;
      for (let z = 0; z < 16; z++) {
        expect(Math.abs(top(was, 0, z) - top(now, 0, z)), `${kind} z=${z}`).toBeLessThanOrEqual(2);
        moved = Math.max(moved, Math.abs(top(fresh, 15, z) - top(now, 15, z)));
      }
      expect(moved, kind).toBeGreaterThan(0);
    }
  }, 600000);

  it('plans structures and old streams on the frozen level so explored chunks keep them', () => {
    const s = src('src/core/worldgen/WorldGenerator.ts');
    expect(s).toMatch(/private planLv = PLAN_LEVEL;/);
    expect(s).toMatch(/private baseHeight\(x: number, z: number, at = PLAN_LEVEL\)/);
    expect(s).toMatch(/planStronghold\(sec, rx, rz, \(x, z\) => this\.planHeight\(x, z\)/);
    expect(TRUESCALE.bank).toBeUndefined();
    const g = new WorldGenerator(4242);
    let older = 0, fresh = 0;
    for (let rz = -8; rz < 8; rz++) for (let rx = -8; rx < 8; rx++) { if (g.bridge(rx, rz, false, true)) older++; if (g.bridge(rx, rz)) fresh++; }
    expect(older).toBeGreaterThan(0);
    expect(fresh).toBeGreaterThan(0);
  }, 600000);

  it('builds crests with bounded flanks and concave valley walls', () => {
    const n = new Simplex(7);
    let worst = 0;
    for (let x = 0; x < 3000; x += 1) {
      const a = crest(n, x, 517, 1 / 760, 12, 230), b = crest(n, x + 1, 517, 1 / 760, 12, 230);
      expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(1);
      worst = Math.max(worst, Math.abs(a - b) * 200);
    }
    expect(worst).toBeLessThan(3);
    expect(uWall(10, 0, 6, 0.9)).toBe(10);
    expect(uWall(10, 3, 6, 0.9) - 10).toBeLessThan(0.9 * 3);
    expect(uWall(10, 100, 6, 0.9) - uWall(10, 99, 6, 0.9)).toBeCloseTo(0.9, 5);
    expect(smin(5, 50, 6)).toBe(5);
    expect(smin(5, 5, 6)).toBeLessThan(5);
    expect(softCap(300, 226, 0.5)).toBe(263);
    expect(ridged(n, 10, 20, 1 / 70, 2, 0.5)).toBeGreaterThanOrEqual(0);
  });
});
