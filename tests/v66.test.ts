import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { BIOME_TABLE, HOT_BIOMES, SNOWY_BIOMES, DRY_BIOMES, WET_BIOMES, pickBiome, T_BANDS, type Climate } from '../src/core/worldgen/continuum';
import { BIOMES } from '../src/core/worldgen/biomes';
import { B, blockId } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, CONTINUUM_PROTOCOL, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { LodManager } from '../src/rendering/lod/LodManager';

const cont = (seed: number) => new WorldGenerator(seed, null, { continuum: true });

function sweep(g: WorldGenerator, x0: number, z0: number, n: number, step: number, check: (a: string, b: string) => boolean): number {
  let bad = 0, prev: string[] = [];
  for (let j = 0; j < n; j++) {
    const row: string[] = [];
    for (let i = 0; i < n; i++) {
      const id = g.column(x0 + i * step, z0 + j * step).biome.id;
      row.push(id);
      if (i && check(id, row[i - 1])) bad++;
      if (j && check(id, prev[i])) bad++;
    }
    prev = row;
  }
  return bad;
}

const pair = (A: ReadonlySet<string>, Bs: ReadonlySet<string>) => (a: string, b: string) => (A.has(a) && Bs.has(b)) || (A.has(b) && Bs.has(a));

describe('v66 Continuum biome table', () => {
  it('covers every climate with an exact match and uses most biomes', () => {
    const ids = new Set(BIOME_TABLE.map((e) => e.id));
    for (const b of BIOMES) if (!['island', 'mushroom_fields', 'tower_karst', 'pillar_forest', 'pale_garden'].includes(b.id)) expect(ids.has(b.id) || b.id === 'island', b.id).toBe(true);
    const vals = [-1.3, -0.9, -0.5, -0.3, -0.12, 0, 0.15, 0.25, 0.4, 0.6, 1.1];
    let n = 0;
    for (const t of vals) for (const h of vals) for (const c of vals) for (const e of [-0.8, 0, 0.8]) for (const pv of [-0.95, -0.5, 0, 0.7]) for (const w of [-0.8, 0.1, 0.8]) {
      const cl: Climate = { t, h, c, e, w, pv, d: 0 };
      const id = pickBiome(cl);
      const exact = BIOME_TABLE.some((x) => [[t, x.t], [h, x.h], [c, x.c], [e, x.e], [pv, x.pv], [w, x.w]].every(([v, r]) => (v as number) >= (r as number[])[0] && (v as number) <= (r as number[])[1]));
      expect(exact).toBe(true);
      if (SNOWY_BIOMES.has(id)) expect(t, id).toBeLessThanOrEqual(T_BANDS[1]);
      if (HOT_BIOMES.has(id)) expect(t, id).toBeGreaterThanOrEqual(T_BANDS[2]);
      n++;
    }
    expect(n).toBeGreaterThan(10000);
  });

  it('never puts hot biomes next to snowy ones, or dry next to wet, over large areas', () => {
    for (const seed of [1, 4242, 77]) {
      const g = cont(seed);
      expect(sweep(g, -2048, -2048, 400, 10, pair(HOT_BIOMES, SNOWY_BIOMES)), `hot/snow seed ${seed}`).toBe(0);
      expect(sweep(g, -2048, -2048, 400, 10, pair(DRY_BIOMES, WET_BIOMES)), `dry/wet seed ${seed}`).toBe(0);
      expect(sweep(g, 300, -900, 300, 3, pair(HOT_BIOMES, SNOWY_BIOMES)), `fine hot/snow seed ${seed}`).toBe(0);
    }
  }, 30000);

  it('keeps rivers and beaches where the water is', () => {
    const g = cont(4242);
    let rivers = 0, beaches = 0;
    for (let z = -3000; z < 3000; z += 23) for (let x = -3000; x < 3000; x += 23) {
      const c = g.column(x, z);
      if (c.biome.id === 'river') { rivers++; expect(c.height).toBeLessThan(Math.max(SEA_LEVEL, c.water ?? 0)); }
      if (c.biome.id === 'beach') { beaches++; expect(c.height).toBeLessThanOrEqual(SEA_LEVEL + 4); }
    }
    expect(rivers).toBeGreaterThan(50);
    expect(beaches).toBeGreaterThan(50);
  });
});

const V66 = 27;

function findCol(g: WorldGenerator, f: (c: ReturnType<WorldGenerator['column']>) => boolean): [number, number] {
  (g as unknown as { lv: number }).lv = V66;
  for (let r = 0; r < 8000; r += 24) for (let a = 0; a < 32; a++) {
    const x = Math.round(Math.cos((a / 32) * Math.PI * 2) * r), z = Math.round(Math.sin((a / 32) * Math.PI * 2) * r);
    if (f(g.column(x, z))) return [x, z];
  }
  throw new Error('not found');
}

const at = (b: Uint32Array, x: number, y: number, z: number) => b[(y * 16 + z) * 16 + x];

describe('v66 Continuum terrain', () => {
  it('generates deterministic chunks with overhangs on jagged peaks', () => {
    const g = cont(4242);
    const [x, z] = findCol(g, (c) => (c.jag ?? 0) > 0.8 && c.height > 150);
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    let over = 0, shaped = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = g.generate(cx + dx, cz + dz, V66).blocks;
      const b = cont(4242).generate(cx + dx, cz + dz, V66).blocks;
      expect(a.every((v, i) => v === b[i])).toBe(true);
      for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
        (g as unknown as { lv: number }).lv = V66;
        const c = g.column((cx + dx) * 16 + lx, (cz + dz) * 16 + lz), base = Math.floor(c.hf ?? c.height);
        let top = 0;
        for (let y = 470; y > 0; y--) if (blockId(at(a, lx, y, lz)) && blockId(at(a, lx, y, lz)) !== B.WATER) { top = y; break; }
        if (Math.abs(top - base) >= 3) shaped++;
        let air = false;
        for (let y = base + 1; y <= top; y++) { const id = blockId(at(a, lx, y, lz)); if (!id) air = true; else if (air) { over++; break; } }
      }
    }
    expect(shaped).toBeGreaterThan(100);
    expect(over).toBeGreaterThan(5);
  });

  it('keeps flat land as a plain heightmap and fills seas', () => {
    const g = cont(4242);
    const [x, z] = findCol(g, (c) => c.biome.id === 'plains' && (c.jag ?? 0) === 0 && c.height > SEA_LEVEL + 2);
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), lx = ((x % 16) + 16) % 16, lz = ((z % 16) + 16) % 16;
    const blocks = g.generate(cx, cz).blocks, c = g.column(x, z);
    expect(blockId(at(blocks, lx, c.height + 1, lz)) === 0 || blockId(at(blocks, lx, c.height + 1, lz)) !== B.STONE).toBe(true);
    expect(blockId(at(blocks, lx, 0, lz))).toBe(B.BEDROCK);
    const [ox, oz] = findCol(g, (q) => q.biome.id === 'ocean');
    const ob = g.generate(Math.floor(ox / 16), Math.floor(oz / 16)).blocks;
    expect(blockId(at(ob, ((ox % 16) + 16) % 16, SEA_LEVEL, ((oz % 16) + 16) % 16))).toBe(B.WATER);
  });

  it('raises the snow line with temperature', () => {
    const g = cont(1);
    const c = g.cont!;
    expect(c.snowLine(-0.8)).toBeLessThan(c.snowLine(0)); expect(c.snowLine(0)).toBeLessThan(c.snowLine(0.8));
    const surf = (g as unknown as { contSurface(col: unknown, x: number, z: number, s: number): number[] }).contSurface.bind(g);
    const mk = (id: string, temp: number, height: number) => ({ height, biome: BIOMES.find((b) => b.id === id)!, temp, humid: 0, mountain: 1, river: 0 });
    expect(surf(mk('snowy_mountains', -0.6, 200), 5, 5, 1)[0]).toBe(B.SNOW);
    expect(surf(mk('mountains', 0.8, 200), 5, 5, 1)[0]).not.toBe(B.SNOW);
    expect(surf(mk('mountains', 0.8, Math.ceil(c.snowLine(0.8)) + 10), 5, 5, 1)[0]).toBe(B.SNOW);
  });

  it('is only used for Continuum worlds and keeps its own distant-terrain cache', () => {
    expect(new WorldGenerator(5).cont).toBeNull();
    expect(new WorldGenerator(5, null, { continuum: true, realistic: true }).cont).toBeNull();
    expect(new WorldGenerator(5, 'spires', { continuum: true }).cont).toBeNull();
    expect(LodManager.surfKey(5, false, null, true)).not.toBe(LodManager.surfKey(5));
    const g = cont(9);
    const s = g.findSpawn();
    expect(s.y).toBeGreaterThan(SEA_LEVEL - 1);
    expect(g.riverCurrent(0, 0) === null || g.riverCurrent(0, 0)!.length === 2).toBe(true);
  });

  it('generates a chunk in reasonable time', () => {
    const g = cont(4242);
    const [x, z] = findCol(g, (c) => (c.jag ?? 0) > 0.8 && c.height > 150);
    g.generate(Math.floor(x / 16) + 5, Math.floor(z / 16), V66);
    const t0 = performance.now();
    for (let i = 0; i < 6; i++) g.generate(Math.floor(x / 16) + i, Math.floor(z / 16) + 1, V66);
    expect((performance.now() - t0) / 6).toBeLessThan(400);
  });
});

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p, out); else if (/\.(ts|js|css|html|md)$/.test(f)) out.push(p); }
  return out;
}

describe('v66 hidden credits', () => {
  it('keeps the credit out of plain sight in the shipped source', () => {
    const files = [...walk('src'), ...walk('workers'), 'README.md', 'index.html'];
    const needle = new RegExp(Buffer.from('Y2xhdWRlfGFudGhyb3BpYw==', 'base64').toString('utf8'), 'i');
    const hits = files.filter((f) => needle.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('decodes to a real credits roll and a rare splash', async () => {
    const src = readFileSync('src/ui/vault.ts', 'utf8');
    const roll = /const ROLL = '([^']+)'/.exec(src)![1], rare = /const RARE = '([^']+)'/.exec(src)![1];
    const text = Buffer.from(roll, 'base64').toString('utf8');
    const rows = JSON.parse(text) as [string, string][];
    expect(rows[0]).toEqual(['h', 'STRATA']);
    expect(rows.some(([k]) => k === 'v')).toBe(true);
    expect(Buffer.from(rare, 'base64').toString('utf8').length).toBeGreaterThan(5);
    expect(src).toContain("'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown'");
    expect(src).toMatch(/1 \/ 1000/);
  });

  it('bumps the version and gates Continuum rooms to new clients', () => {
    expect(GAME_VERSION.localeCompare('0.66.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(CONTINUUM_PROTOCOL).toBeLessThanOrEqual(PROTOCOL_VERSION);
    expect(Math.max(MIN_PROTOCOL_VERSION, CONTINUUM_PROTOCOL)).toBeGreaterThanOrEqual(CONTINUUM_PROTOCOL);
    expect(readFileSync('workers/rooms/WorldRoom.ts', 'utf8')).toContain('Math.max(MIN_PROTOCOL_VERSION, m.heritage ? HERITAGE_PROTOCOL : m.continuum ? CONTINUUM_PROTOCOL : 0)');
  });
});
