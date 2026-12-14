import { describe, it, expect } from 'vitest';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { BLOCKS, ID_LIMIT, B, CB, CAMPFIRE_LIT, OPAQUE, LIGHT_FILTER, blockId, emitOf, makeBlock } from '../src/core/blocks';
import { BIOMES } from '../src/core/worldgen/biomes';
import * as THREE from 'three';
import { meshChunk, spliceMesh, SECTIONS, POS_SCALE, Y_BIAS, type MeshBuffers, type MeshResult } from '../src/rendering/Mesher';
import { TerrainBatch, BATCH_QUIET } from '../src/rendering/TerrainBatch';
import { lightNeutral, remeshBand } from '../src/game/remesh';
import { deviceTier } from '../src/storage/Settings';
import { createWorldUniforms, createChunkMaterial, createTerrainDepthMaterial } from '../src/rendering/ChunkMaterial';

function atlas() {
  const blockTiles = new Int16Array(ID_LIMIT * 8);
  for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
  return { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special: { water: 1, lava: 2, waterFlow: 3, lavaFlow: 4, doorTop: 5, doorBottom: 6, wheat0: 7 } as Record<string, number>, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) };
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function bufDiff(a: MeshBuffers | null, b: MeshBuffers | null): string {
  if (!a !== !b) return 'presence';
  if (!a || !b) return '';
  if (!a.sec || !b.sec) return 'sec missing';
  for (let i = 0; i < a.sec.length; i++) if (a.sec[i] !== b.sec[i]) return 'sec at ' + i;
  if (a.idx.length !== b.idx.length) return 'idx length';
  for (let i = 0; i < a.idx.length; i++) {
    const p = a.idx[i], q = b.idx[i];
    for (let k = 0; k < 3; k++) if (a.pos[p * 3 + k] !== b.pos[q * 3 + k]) return 'pos of index ' + i;
    for (let k = 0; k < 4; k++) if (a.uv[p * 4 + k] !== b.uv[q * 4 + k] || a.light[p * 4 + k] !== b.light[q * 4 + k] || a.tint[p * 4 + k] !== b.tint[q * 4 + k]) return 'vertex data of index ' + i;
  }
  const used = (m: MeshBuffers) => new Set(Array.from(m.idx)).size;
  if (used(a) !== a.pos.length / 3) return 'unused vertices kept';
  return '';
}

function records(a: Int32Array | null | undefined): string[] {
  const out: string[] = [];
  if (a) for (let i = 0; i + 3 < a.length; i += 4) out.push(a[i] + ',' + a[i + 1] + ',' + a[i + 2] + ',' + a[i + 3]);
  return out.sort();
}

function meshDiff(a: MeshResult, b: MeshResult): string {
  for (const k of ['opaque', 'cutout', 'trans'] as const) { const d = bufDiff(a[k], b[k]); if (d) return k + ' ' + d; }
  for (const k of ['chests', 'signs', 'cages'] as const) if (records(a[k]).join(';') !== records(b[k]).join(';')) return k;
  const p = a.vis, q = b.vis;
  if (!p !== !q) return 'vis presence';
  if (p && q) for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return 'vis at ' + i;
  return '';
}

const neutral = (a: number, b: number) => OPAQUE[blockId(a)] === OPAQUE[blockId(b)] && emitOf(a) === emitOf(b) && LIGHT_FILTER[blockId(a)] === LIGHT_FILTER[blockId(b)];

describe('v77 version', () => {
  it('is the Tidewater build', () => {
    expect(GAME_VERSION.localeCompare('0.77.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(62);
  });
});

describe('v77 partial re-meshing', () => {
  it('splices a re-meshed band of sections into the old mesh and lands on the full mesh', { timeout: 240000 }, () => {
    const g = new WorldGenerator(7707, null, {});
    const cache = new Map<string, ChunkData>();
    const get = (x: number, z: number) => { const k = `${x},${z}`; let c = cache.get(k); if (!c) { c = new ChunkData(x, z, g.generate(x, z).blocks); cache.set(k, c); } return c; };
    const near = (x: number, z: number) => { const out = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) out.push(get(x + dx, z + dz).blocks.slice()); return out; };
    const ctx = { atlas: atlas() as never, gen: g };
    const pool = [0, B.STONE, B.DIRT, B.COBBLESTONE, B.OAK_PLANKS, B.GLASS, B.CHEST, B.POPPY, B.TALL_GRASS, B.OAK_LEAVES, B.SPAWNER | (3 << 8), B.TORCH, B.LANTERN, B.WATER, B.ICE].map((v) => (v < 4096 && v > 0 ? makeBlock(v) : v));
    const r = rng(77);
    const mid = get(1, 1);
    let top = 0;
    for (let y = 500; y > 0 && !top; y--) for (let i = 0; i < 256 && !top; i++) if (mid.get(i & 15, y, i >> 4)) top = y;
    let spliced = 0, changed = 0, visible = 0;
    for (let round = 0; round < 24; round++) {
      const targets: [number, number][] = [[1, 1], [0, 1], [1, 0]];
      const before = targets.map(([x, z]) => meshChunk(ctx, x, z, near(x, z), round % 2 === 0));
      const yb = round === 0 ? 0 : round === 1 ? 14 : Math.max(1, Math.floor(top - 40 + r() * 46));
      let rowA = Infinity, rowB = -Infinity, yb2 = yb;
      const n = 1 + Math.floor(r() * 7);
      for (let k = 0; k < n; k++) {
        const edge = r() < 0.4;
        const x = edge ? (r() < 0.5 ? 0 : Math.floor(r() * 16)) : Math.floor(r() * 16), z = edge && x !== 0 ? 0 : Math.floor(r() * 16);
        let y = yb + Math.floor(r() * 4);
        if (round > 1 && k === 0) { let s = top; while (s > 1 && !mid.get(x, s, z)) s--; yb2 = s; }
        if (round > 1) y = Math.max(1, yb2 - 1 + Math.floor(r() * 4));
        const old = mid.get(x, y, z);
        const options = pool.filter((v) => v !== old && neutral(old, v));
        if (!options.length) continue;
        mid.set(x, y, z, options[Math.floor(r() * options.length)]);
        rowA = Math.min(rowA, y); rowB = Math.max(rowB, y);
        changed++;
      }
      if (rowA === Infinity) continue;
      const s0 = Math.max(0, (rowA - 2) >> 4), s1 = Math.min(SECTIONS - 1, (rowB + 2) >> 4);
      targets.forEach(([x, z], t) => {
        const smooth = round % 2 === 0;
        const full = meshChunk(ctx, x, z, near(x, z), smooth);
        const part = meshChunk(ctx, x, z, near(x, z), smooth, [s0, s1]);
        expect(part.part).toEqual([s0, s1]);
        const joined = spliceMesh(before[t], part);
        expect(joined).not.toBeNull();
        expect(meshDiff(joined!, full)).toBe('');
        if (meshDiff(before[t], full)) visible++;
        expect(joined!.part).toBeUndefined();
        spliced++;
      });
    }
    expect(changed).toBeGreaterThan(20);
    expect(spliced).toBeGreaterThan(20);
    expect(visible).toBeGreaterThan(12);
  });

  it('refuses to splice onto a mesh that has no section table', () => {
    const bare: MeshBuffers = { pos: new Int16Array(12), uv: new Int16Array(16), light: new Uint8Array(16), tint: new Uint8Array(16), idx: new Uint16Array([0, 1, 2, 0, 2, 3]) };
    const part = { opaque: null, cutout: null, trans: null, chests: null, signs: null, cages: null, vis: new Uint16Array(SECTIONS), part: [2, 3] as [number, number] };
    expect(spliceMesh({ opaque: bare, cutout: null, trans: null, chests: null, signs: null, cages: null, vis: new Uint16Array(SECTIONS) }, part)).toBeNull();
    expect(spliceMesh({ opaque: null, cutout: null, trans: null, chests: null, signs: null, cages: null, vis: null }, part)).toBeNull();
  });
});

function fakeBuffers(r: () => number, bigIndex = false): MeshBuffers {
  const sec = new Uint32Array(SECTIONS + 1);
  const pos: number[] = [], idx: number[] = [];
  for (let s = 0; s < SECTIONS; s++) {
    sec[s] = idx.length;
    const quads = r() < 0.25 ? 1 + Math.floor(r() * 3) : 0;
    for (let q = 0; q < quads; q++) {
      const v = pos.length / 3;
      for (let k = 0; k < 4; k++) pos.push(Math.floor(r() * 16 * POS_SCALE), Math.floor((s * 16 + r() * 16 - Y_BIAS) * POS_SCALE), Math.floor(r() * 16 * POS_SCALE));
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  }
  sec[SECTIONS] = idx.length;
  const n = pos.length / 3;
  return { pos: new Int16Array(pos), uv: new Int16Array(n * 4), light: new Uint8Array(n * 4), tint: new Uint8Array(n * 4), idx: bigIndex ? new Uint32Array(idx) : new Uint16Array(idx), sec };
}

interface Model { cx: number; cz: number; b: MeshBuffers; lo: number; hi: number; shown: boolean }

function wanted(parts: Iterable<Model>, everything: boolean): string[] {
  const out: string[] = [];
  for (const p of parts) {
    if (!everything && !p.shown) continue;
    const from = everything ? 0 : p.b.sec![p.lo], to = everything ? p.b.idx.length : p.b.sec![p.hi + 1];
    for (let i = from; i < to; i += 3) {
      const tri: string[] = [];
      for (let k = 0; k < 3; k++) { const v = p.b.idx[i + k] * 3; tri.push([p.cx * 16 + p.b.pos[v] / POS_SCALE, Y_BIAS + p.b.pos[v + 1] / POS_SCALE, p.cz * 16 + p.b.pos[v + 2] / POS_SCALE].map((n) => n.toFixed(3)).join(',')); }
      out.push(tri.join('|'));
    }
  }
  return out.sort();
}

function drawn(parent: THREE.Object3D): string[] {
  const out: string[] = [];
  for (const o of parent.children) {
    const m = o as THREE.Mesh & { isBatchedMesh?: boolean; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number };
    if (!m.visible) continue;
    const g = m.geometry, index = g.index!.array, pos = g.getAttribute('position').array, bytes = (index as Uint16Array).BYTES_PER_ELEMENT;
    const runs: [number, number][] = [];
    if (m.isBatchedMesh) for (let k = 0; k < m._multiDrawCount; k++) runs.push([m._multiDrawStarts[k] / bytes, m._multiDrawCounts[k]]);
    else runs.push([g.drawRange.start, Math.min(g.drawRange.count, index.length - g.drawRange.start)]);
    for (const [start, count] of runs) for (let i = start; i < start + count; i += 3) {
      const tri: string[] = [];
      for (let k = 0; k < 3; k++) { const v = index[i + k] * 3; tri.push([m.position.x + pos[v] * m.scale.x, m.position.y + pos[v + 1] * m.scale.y, m.position.z + pos[v + 2] * m.scale.z].map((n) => n.toFixed(3)).join(',')); }
      out.push(tri.join('|'));
    }
  }
  return out.sort();
}

describe('v77 terrain batching', () => {
  it('draws fresh chunks on their own and folds them into one region mesh once they go quiet', () => {
    const parent = new THREE.Group(), r = rng(5);
    const tb = new TerrainBatch(parent, new THREE.MeshBasicMaterial(), 0, false);
    const a = fakeBuffers(r), b = fakeBuffers(r);
    tb.set(0, 0, a); tb.set(1, 0, b);
    tb.sync(8, 8, 1000, 1);
    expect(tb.looseCount).toBe(2);
    expect(parent.children.length).toBe(2);
    tb.sync(8, 8, 1000 + BATCH_QUIET - 1, 1);
    expect(tb.looseCount).toBe(2);
    tb.sync(8, 8, 1000 + BATCH_QUIET, 1);
    expect(tb.looseCount).toBe(0);
    expect(tb.regionCount).toBe(1);
    expect(parent.children.length).toBe(1);
    const all = [{ cx: 0, cz: 0, b: a, lo: 0, hi: SECTIONS - 1, shown: true }, { cx: 1, cz: 0, b, lo: 0, hi: SECTIONS - 1, shown: true }];
    expect(drawn(parent)).toEqual(wanted(all, false));
  });

  it('lifts an edited chunk out of the region without rebuilding it, then folds it back', () => {
    const parent = new THREE.Group(), r = rng(6);
    const tb = new TerrainBatch(parent, new THREE.MeshBasicMaterial(), 0, false);
    const a = fakeBuffers(r), b = fakeBuffers(r), c = fakeBuffers(r);
    tb.set(0, 0, a); tb.set(1, 0, b);
    tb.sync(8, 8, 0, 1); tb.sync(8, 8, BATCH_QUIET, 1);
    const merged = parent.children[0];
    tb.set(1, 0, c);
    tb.sync(8, 8, BATCH_QUIET + 10, 1);
    expect(tb.looseCount).toBe(1);
    expect(parent.children).toContain(merged);
    const now = [{ cx: 0, cz: 0, b: a, lo: 0, hi: SECTIONS - 1, shown: true }, { cx: 1, cz: 0, b: c, lo: 0, hi: SECTIONS - 1, shown: true }];
    expect(drawn(parent)).toEqual(wanted(now, false));
    tb.sync(8, 8, BATCH_QUIET * 2 + 10, 1);
    expect(tb.looseCount).toBe(0);
    expect(parent.children).not.toContain(merged);
    expect(drawn(parent)).toEqual(wanted(now, false));
    expect(tb.get(1, 0)).toBe(c);
    expect(tb.get(5, 5)).toBeNull();
  });

  it('merges at most one region per sync so a busy frame stays short', () => {
    const parent = new THREE.Group(), r = rng(7);
    const tb = new TerrainBatch(parent, new THREE.MeshBasicMaterial(), 0, false);
    for (const cx of [0, 4, 8, 12]) { const b = fakeBuffers(r); if (!b.idx.length) continue; tb.set(cx, 0, b); }
    tb.sync(0, 0, 0, 1);
    const loose = tb.looseCount;
    expect(loose).toBeGreaterThan(2);
    tb.sync(0, 0, BATCH_QUIET, 1);
    expect(tb.looseCount).toBe(loose - 1);
    tb.sync(0, 0, BATCH_QUIET, 0);
    expect(tb.looseCount).toBe(loose - 1);
  });

  it('draws exactly the visible section ranges through any mix of loads, edits, unloads and culling', () => {
    const parent = new THREE.Group(), r = rng(8);
    const tb = new TerrainBatch(parent, new THREE.MeshBasicMaterial(), 0, false);
    const model = new Map<string, Model>();
    let now = 0, everything = false;
    for (let step = 0; step < 900; step++) {
      const cx = Math.floor(r() * 9) - 2, cz = Math.floor(r() * 6) - 1, k = cx + ',' + cz, op = r();
      if (op < 0.3) { const b = fakeBuffers(r, r() < 0.2); tb.set(cx, cz, b); model.set(k, { cx, cz, b, lo: 0, hi: SECTIONS - 1, shown: true }); }
      else if (op < 0.4) { tb.set(cx, cz, null); model.delete(k); }
      else if (op < 0.75) {
        const m = model.get(k);
        if (m) { m.lo = Math.floor(r() * SECTIONS); m.hi = m.lo + Math.floor(r() * (SECTIONS - m.lo)); m.shown = r() < 0.8; tb.setRange(cx, cz, m.lo, m.hi, m.shown); }
      } else if (op < 0.8) { everything = !everything; tb.showAll(everything); }
      else now += r() < 0.3 ? BATCH_QUIET : 40;
      if (r() < 0.5) {
        tb.sync(r() * 100 - 20, r() * 60, now, Math.floor(r() * 3));
        expect(drawn(parent)).toEqual(wanted(model.values(), everything));
      }
    }
    for (let i = 0; i < 40; i++) { now += BATCH_QUIET; tb.sync(0, 0, now, 1); }
    expect(tb.looseCount).toBe(0);
    expect(drawn(parent)).toEqual(wanted(model.values(), everything));
    tb.dispose();
    expect(parent.children.length).toBe(0);
  });
});

describe('v77 re-mesh planning', () => {
  it('calls a swap light-neutral only when opacity, glow and filtering all stay put', () => {
    const stone = makeBlock(B.STONE), dirt = makeBlock(B.DIRT), torch = makeBlock(B.TORCH), water = makeBlock(B.WATER), poppy = makeBlock(B.POPPY);
    expect(lightNeutral(stone, dirt)).toBe(true);
    expect(lightNeutral(0, poppy)).toBe(true);
    expect(lightNeutral(stone, 0)).toBe(false);
    expect(lightNeutral(0, torch)).toBe(false);
    expect(lightNeutral(0, water)).toBe(LIGHT_FILTER[B.WATER] === 0);
    expect(lightNeutral(makeBlock(CB.CAMPFIRE), makeBlock(CB.CAMPFIRE) | (CAMPFIRE_LIT << 8))).toBe(false);
  });

  it('asks for a band of sections only for small neutral edits on a chunk that already has a mesh', () => {
    expect(remeshBand(true, false, 70, 70)).toEqual([4, 4]);
    expect(remeshBand(true, false, 63, 64)).toEqual([3, 4]);
    expect(remeshBand(true, false, 0, 1)).toEqual([0, 0]);
    expect(remeshBand(true, false, 14, 14)).toEqual([0, 1]);
    expect(remeshBand(true, false, 527, 527)).toEqual([SECTIONS - 1, SECTIONS - 1]);
    expect(remeshBand(false, false, 70, 70)).toBeUndefined();
    expect(remeshBand(true, true, 70, 70)).toBeUndefined();
    expect(remeshBand(true, false, undefined, undefined)).toBeUndefined();
    expect(remeshBand(true, false, 10, 80)).toBeUndefined();
  });
});

describe('v77 atlas tile lookup', () => {
  it('rounds the interpolated tile index before splitting it into an atlas column and row', () => {
    const u = createWorldUniforms();
    const shaders = [createChunkMaterial(u, 'opaque'), createChunkMaterial(u, 'cutout'), createChunkMaterial(u, 'trans'), createTerrainDepthMaterial(u)].map((m) => m.fragmentShader);
    for (const src of shaders) {
      const splits = [...src.matchAll(/mod\(([\w.]+), uAtlasGrid\.x\)/g)].map((m) => m[1]);
      expect(splits.length).toBeGreaterThan(0);
      for (const name of splits) expect(src).toMatch(new RegExp(`${name.replace('.', '\\.')} = floor\\([\\w.]+ \\+ 0\\.5\\);`));
    }
  });
});

describe('v77 device tier', () => {
  const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', cros = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)';
  it('starts school-class hardware on the low preset', () => {
    expect(deviceTier('ANGLE (Intel, Intel(R) UHD Graphics 600, OpenGL 4.6)', 8, 8, cros, false)).toBe('low');
    expect(deviceTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 4, 16, win, false)).toBe('low');
    expect(deviceTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 12, 4, win, false)).toBe('low');
    expect(deviceTier('ANGLE (Intel, Intel(R) HD Graphics 620 Direct3D11)', 8, 8, win, false)).toBe('low');
    expect(deviceTier('ANGLE (Intel, Intel(R) Celeron(R) N4020 Direct3D11)', 8, 8, win, false)).toBe('low');
    expect(deviceTier('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 8, 8, win, false)).toBe('low');
    expect(deviceTier('Mali-G52', 8, 8, win, false)).toBe('low');
  });

  it('gives integrated graphics the middle preset and leaves stronger machines alone', () => {
    expect(deviceTier('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', 8, 8, win, false)).toBe('mid');
    expect(deviceTier('ANGLE (AMD, AMD Radeon Graphics Direct3D11)', 12, 16, win, false)).toBe('mid');
    expect(deviceTier('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)', 12, 16, win, false)).toBe('full');
    expect(deviceTier('Apple GPU', 8, undefined, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', false)).toBe('full');
    expect(deviceTier('', 2, 2, cros, true)).toBe('full');
  });
});
