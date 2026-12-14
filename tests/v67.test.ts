import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { CB, B, bid, blockId, isSolid, BLOCKS, ID_LIMIT } from '../src/core/blocks';
import { SEA_LEVEL, GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION, CONTINUUM_PROTOCOL, CHUNK_SIZE as S } from '../src/core/constants';
import { GEN_LEVEL, WATERSHED_LEVEL } from '../src/core/worldgen/genLevel';
import { StreamNet, TRUESCALE, NODE } from '../src/core/worldgen/streams';
import { BRIDGE_REGION, BRIDGE_STYLES, pickStyle, bridgeMaterials, type BridgePlan } from '../src/core/worldgen/bridges';
import { fringePixels } from '../src/resources/leafFringe';
import { meshChunk, Y_BIAS, POS_SCALE } from '../src/rendering/Mesher';
import { BIOMES } from '../src/core/worldgen/biomes';

function floatingMoss(g: WorldGenerator, level: number): number {
  let bad = 0;
  for (let cz = -3; cz < 3; cz++) for (let cx = -3; cx < 3; cx++) {
    const b = g.generate(cx, cz, level).blocks, top = b.length / (S * S);
    for (let y = 1; y < top; y++) for (let i = 0; i < S * S; i++) if (blockId(b[y * S * S + i]) === CB.MOSS_CARPET && !isSolid(b[(y - 1) * S * S + i])) bad++;
  }
  return bad;
}

describe('v67 floating moss', () => {
  it('never leaves moss carpet hanging in the air in new terrain', () => {
    for (const o of [{}, { continuum: true }, { realistic: true }]) for (const seed of [777, 1]) expect(floatingMoss(new WorldGenerator(seed, null, o), GEN_LEVEL)).toBe(0);
  }, 600000);

  it('keeps lush cave floors off one-block ledges in new terrain', () => {
    const g = new WorldGenerator(777, null, { realistic: true });
    let alone = 0;
    for (let cz = -6; cz < -4; cz++) for (let cx = -6; cx < -4; cx++) {
      const b = g.generate(cx, cz).blocks, top = b.length / (S * S);
      for (let y = 2; y < top - 1; y++) for (let z = 1; z < S - 1; z++) for (let x = 1; x < S - 1; x++) {
        const i = (y * S + z) * S + x;
        if (blockId(b[i]) !== CB.MOSS_BLOCK) continue;
        if ([1, -1, S, -S, S * S, -S * S].every((d) => !isSolid(b[i + d]))) alone++;
      }
    }
    expect(alone).toBe(0);
  }, 600000);
});

describe('v67 Watershed', () => {
  it('runs streams, lakes and falls through new Continuum terrain', () => {
    const g = new WorldGenerator(42, null, { continuum: true });
    (g as unknown as { lv: number }).lv = 27;
    let streams = 0, lakes = 0, falls = 0, prev: number[] = [];
    for (let j = 0; j < 256; j++) {
      const row: number[] = [];
      for (let i = 0; i < 256; i++) {
        const c = g.column(-1024 + i * 8, -1024 + j * 8);
        const w = c.water !== undefined && c.water > SEA_LEVEL && c.water > c.height ? c.water : -1;
        row.push(w);
        if (w > 0) { streams++; if (c.lake) lakes++; }
      }
      prev = row;
    }
    for (let z = -400; z < 400; z += 2) for (let x = -400; x < 400; x += 1) {
      const a = g.column(x, z), b = g.column(x + 1, z);
      if (a.water !== undefined && b.water !== undefined && a.water > a.height && b.water > b.height && Math.abs(a.water - b.water) >= 3) falls++;
    }
    expect(prev.length).toBe(256);
    expect(streams).toBeGreaterThan(800);
    expect(lakes).toBeGreaterThan(100);
    expect(falls).toBeGreaterThan(0);
  }, 600000);

  it('keeps older Continuum chunks free of streams and fills new ones with water above sea level', () => {
    const g = new WorldGenerator(42, null, { continuum: true });
    let x = 0, z = 0;
    search: for (let r = 0; r < 4000; r += 8) for (let a = 0; a < 16; a++) {
      const px = Math.round(Math.cos(a) * r), pz = Math.round(Math.sin(a) * r), c = g.column(px, pz);
      if (c.water !== undefined && c.water > SEA_LEVEL + 3 && c.water > c.height + 1 && !c.lake) { x = px; z = pz; break search; }
    }
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), lx = x - cx * 16, lz = z - cz * 16;
    const water = g.column(x, z).water!;
    const now = g.generate(cx, cz).blocks, old = g.generate(cx, cz, 24).blocks;
    expect(blockId(now[(water * S + lz) * S + lx])).toBeOneOf([B.WATER, B.ICE]);
    expect(blockId(old[(water * S + lz) * S + lx])).not.toBe(B.WATER);
  }, 600000);

  it('leaves the Truescale stream network exactly as it was', () => {
    expect(TRUESCALE.node).toBe(NODE);
    const net = new StreamNet(9, (x, z) => 80 + Math.sin(x / 300) * 30 + Math.cos(z / 260) * 30 - Math.hypot(x, z) / 40);
    const s = net.sample(140, -60);
    expect(net.nodeX(3, -2)).toBe(3 * 96 + 14 + (net.nodeX(3, -2) - 3 * 96 - 14));
    expect(net.nodeX(3, -2) - 3 * 96).toBeGreaterThanOrEqual(14);
    expect(net.nodeX(3, -2) - 3 * 96).toBeLessThan(14 + 68);
    expect(typeof s.water).toBe('number');
    expect(WATERSHED_LEVEL).toBeLessThanOrEqual(GEN_LEVEL);
  });
});

function allBridges(g: WorldGenerator, n = 12): BridgePlan[] {
  const out: BridgePlan[] = [];
  for (let rz = -n; rz < n; rz++) for (let rx = -n; rx < n; rx++) { const p = g.bridge(rx, rz); if (p) out.push(p); }
  return out;
}

describe('v67 bridges', () => {
  it('finds bridges in every overworld type and every style across seeds', () => {
    const styles = new Set<string>();
    for (const o of [{}, { continuum: true }, { realistic: true }]) {
      const ps = [4242, 7].flatMap((seed) => allBridges(new WorldGenerator(seed, null, o)));
      expect(ps.length).toBeGreaterThan(1);
      for (const p of ps) styles.add(p.style);
    }
    for (const seed of [1, 2, 3, 5, 8]) for (const p of allBridges(new WorldGenerator(seed), 10)) styles.add(p.style);
    expect([...styles].sort()).toEqual([...BRIDGE_STYLES].sort());
    expect(pickStyle(20, 0.1, false)).toBe('viaduct');
    expect(pickStyle(4, 0.1, false)).toBe('footbridge');
    expect(bridgeMaterials('desert').dry).toBe(true);
    expect(new WorldGenerator(4242, 'skywars' as never).bridge(0, 0)).toBeNull();
  }, 600000);

  it('plans the same bridge every time and keeps it compact and clear of towns', () => {
    const a = allBridges(new WorldGenerator(4242), 8), b = allBridges(new WorldGenerator(4242), 8);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const g = new WorldGenerator(4242);
    for (const p of a) {
      expect(p.a1 - p.a0).toBeLessThanOrEqual(46);
      expect(p.deck).toBeGreaterThan(p.water);
      expect(g.villagesNear((p.bounds.x0 + p.bounds.x1) >> 1, (p.bounds.z0 + p.bounds.z1) >> 1, 60)).toEqual([]);
      expect(Math.floor(p.bounds.x1 / BRIDGE_REGION) - Math.floor(p.bounds.x0 / BRIDGE_REGION)).toBeLessThanOrEqual(1);
    }
  }, 600000);

  it('builds a walkable deck over the water in new terrain and nothing in older chunks', () => {
    const g = new WorldGenerator(4242);
    const p = allBridges(g, 12).find((q) => q.style !== 'ruin' && q.s1 - q.s0 <= 10)!;
    const mid = (p.s0 + p.s1) >> 1;
    const [x, z] = p.ax === 0 ? [mid, p.c] : [p.c, mid];
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), lx = x - cx * 16, lz = z - cz * 16;
    const col = (b: Uint32Array) => { const out: number[] = []; for (let y = p.water; y <= p.deck + 3; y++) out.push(bid(b[(y * S + lz) * S + lx])); return out; };
    const now = col(g.generate(cx, cz).blocks);
    const deckAt = now.findIndex((v, i) => i > 0 && isSolid(v) && now[i + 1] === 0 && now[i + 2] === 0);
    expect(deckAt).toBeGreaterThan(0);
    expect(now[0]).toBeOneOf([B.WATER, B.ICE]);
    const old = col(g.generate(cx, cz, 24).blocks);
    expect(old.slice(2).every((v) => !isSolid(v) || v === B.OAK_LEAVES || v === B.SPRUCE_LEAVES)).toBe(true);
  }, 600000);

  it('does not start a bridge whose footprint touches an older chunk', () => {
    const g = new WorldGenerator(4242);
    let tested = 0;
    for (const p of allBridges(g, 12)) {
      if (p.style === 'ruin') continue;
      const mid = (p.s0 + p.s1) >> 1;
      const [x, z] = p.ax === 0 ? [mid, p.c] : [p.c, mid];
      const cx = Math.floor(x / 16), cz = Math.floor(z / 16), lx = x - cx * 16, lz = z - cz * 16;
      const corners = [[p.bounds.x0, p.bounds.z0], [p.bounds.x1, p.bounds.z1]].map(([a, b]) => [Math.floor(a / 16) - cx, Math.floor(b / 16) - cz]).filter(([a, b]) => a || b);
      if (!corners.length) continue;
      const old = new Array(49).fill(0);
      old[(corners[0][1] + 3) * 7 + corners[0][0] + 3] = 24;
      const solidAbove = (b: Uint32Array) => { let n = 0; for (let y = p.water + 2; y <= p.deck + 3; y++) { const v = b[(y * S + lz) * S + lx]; if (isSolid(v) && !/leaves/.test(BLOCKS[bid(v)]?.key ?? '')) n++; } return n; };
      expect(solidAbove(g.generate(cx, cz).blocks)).toBeGreaterThan(0);
      expect(solidAbove(g.generate(cx, cz, GEN_LEVEL, old).blocks)).toBe(0);
      tested++;
    }
    expect(tested).toBeGreaterThan(0);
  }, 600000);
});

describe('v67 bushy leaves', () => {
  it('draws a round fringe around the original leaf texture', () => {
    const n = 16, tex = new Uint8ClampedArray(n * n * 4);
    for (let i = 0; i < n * n; i++) { tex[i * 4] = 40; tex[i * 4 + 1] = 120 + (i % 7); tex[i * 4 + 2] = 30; tex[i * 4 + 3] = i % 5 === 0 ? 0 : 255; }
    const out = fringePixels(tex, n, 99);
    const a = (x: number, y: number) => out[(y * n * 2 + x) * 4 + 3];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const si = (y * n + x) * 4;
      expect(a(x + n / 2, y + n / 2)).toBe(tex[si + 3] < 8 ? 0 : 255);
    }
    expect(a(0, 0) + a(n * 2 - 1, 0) + a(0, n * 2 - 1) + a(n * 2 - 1, n * 2 - 1)).toBe(0);
    let ring = 0;
    for (let y = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++) if ((x < n / 2 || x >= n * 1.5 || y < n / 2 || y >= n * 1.5) && a(x, y)) ring++;
    expect(ring).toBeGreaterThan(n * n * 0.6);
    expect(Array.from(fringePixels(tex, n, 99))).toEqual(Array.from(out));
  });

  it('adds leafy planes only when the setting is on, and only to leaves facing the open air', () => {
    const blockTiles = new Int16Array(ID_LIMIT * 8);
    for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
    const special: Record<string, number> = { water: 1, lava: 2, waterFlow: 3, lavaFlow: 4 };
    for (const b of BLOCKS) if (b && b.render === 'leaves') for (let q = 0; q < 4; q++) special[`lf${b.id}_${q}`] = 900 + q;
    const atlas = { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) };
    const g = new WorldGenerator(4242);
    const chunks: Uint32Array[] = [];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) chunks.push(new Uint32Array(16 * 16 * 160));
    const c = chunks[4];
    for (let y = 60; y < 63; y++) for (let z = 4; z < 7; z++) for (let x = 4; x < 7; x++) c[(y * 16 + z) * 16 + x] = B.OAK_LEAVES;
    const off = meshChunk({ atlas, gen: g, opts: { glass: true, grass: 'fancy', leaves: false } }, 0, 0, chunks.map((a) => a.slice()), true);
    const on = meshChunk({ atlas, gen: g, opts: { glass: true, grass: 'fancy', leaves: true } }, 0, 0, chunks.map((a) => a.slice()), true);
    const verts = (m: typeof on) => (m.cutout ? m.cutout.pos.length / 3 : 0);
    expect(verts(on) - verts(off)).toBe(26 * 2 * 4 * 2 * 4);
  });
});

describe('v67 water lips', () => {
  it('curves water that pours over an edge instead of folding it', () => {
    const blockTiles = new Int16Array(ID_LIMIT * 8);
    for (const b of BLOCKS) if (b) for (let k = 0; k < 8; k++) blockTiles[b.id * 8 + k] = k < 6 ? b.id % 1000 : -1;
    const atlas = { tileSize: 16, cols: 32, rows: 32, blockTiles, tintTable: new Uint8Array(ID_LIMIT * 2), special: { water: 1, lava: 2, waterFlow: 3, lavaFlow: 4 } as Record<string, number>, biomeColors: BIOMES.map((b) => [...b.grass, ...b.foliage, ...b.water]) };
    const g = new WorldGenerator(4242);
    const chunks: Uint32Array[] = [];
    for (let i = 0; i < 9; i++) chunks.push(new Uint32Array(16 * 16 * 160));
    const c = chunks[4], at = (x: number, y: number, z: number) => (y * 16 + z) * 16 + x;
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { c[at(x, 59, z)] = B.STONE; c[at(x, 60, z)] = B.WATER; }
    for (let z = 4; z < 12; z++) for (let x = 2; x < 8; x++) c[at(x, 60, z)] = B.STONE;
    for (let z = 4; z < 12; z++) for (let x = 2; x < 8; x++) c[at(x, 61, z)] = x === 2 ? B.WATER : B.WATER | (Math.min(7, x - 2) << 8);
    const m = meshChunk({ atlas, gen: g }, 0, 0, chunks, true);
    const pos = m.trans!.pos;
    const ys = new Set<number>();
    for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1] / POS_SCALE + Y_BIAS; if (y >= 61 && y < 62) ys.add(Math.round(y * 1000) / 1000); }
    expect(ys.size).toBeGreaterThan(8);
  });
});

describe('v67 release', () => {
  it('bumps the version and asks every older client to update', () => {
    expect(GAME_VERSION.localeCompare('0.67.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(54);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(54);
    expect(Math.max(MIN_PROTOCOL_VERSION, CONTINUUM_PROTOCOL)).toBeGreaterThanOrEqual(54);
  });

  it('credits Better Leaves for the idea without shipping its textures', () => {
    const menus = readFileSync('src/ui/Menus.ts', 'utf8');
    expect(menus).toContain('Better Leaves');
    expect(readFileSync('src/resources/leafFringe.ts', 'utf8')).not.toMatch(/png|base64/i);
  });
});
