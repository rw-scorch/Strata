import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { zlibSync } from 'fflate';
import { decodePNG } from '../src/core/earth/png';
import { decodeTerrarium } from '../src/core/earth/tiles';
import { EarthProj, validSpec, vertScale, MERC_MAX } from '../src/core/earth/projection';
import { EarthData } from '../src/core/earth/EarthData';
import { tileURL } from '../src/core/earth/loaders';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { SEA_LEVEL } from '../src/core/constants';
import { B, bid } from '../src/core/blocks';

const crc = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return (b: Uint8Array) => { let c = 0xffffffff; for (const v of b) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
function png(w: number, h: number, px: (x: number, y: number) => [number, number, number]): Uint8Array {
  const raw = new Uint8Array(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = y % 3; for (let x = 0; x < w; x++) raw.set(px(x, y), y * (w * 3 + 1) + 1 + x * 3); }
  for (let y = h - 1; y >= 0; y--) {
    const f = raw[y * (w * 3 + 1)], row = y * (w * 3 + 1) + 1;
    for (let x = w * 3 - 1; x >= 0; x--) { const up = y ? raw[(y - 1) * (w * 3 + 1) + 1 + x] : 0; if (f === 2) raw[row + x] = (raw[row + x] - up) & 255; else if (f === 1 && x >= 3) raw[row + x] = (raw[row + x] - raw[row + x - 3]) & 255; }
  }
  const chunk = (name: string, data: Uint8Array) => { const out = new Uint8Array(12 + data.length); const dv = new DataView(out.buffer); dv.setUint32(0, data.length); for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i); out.set(data, 8); dv.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length))); return out; };
  const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer); dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 2;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlibSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const enc = (m: number): [number, number, number] => { const v = m + 32768; return [Math.floor(v / 256), Math.floor(v) % 256, Math.round((v % 1) * 256) % 256]; };

const SPEC = { scale: 10, lat: -41, lon: 174 };
const proj = new EarthProj(SPEC);
const island = (mx: number, my: number) => { const d = Math.hypot(mx - proj.mx0, my - proj.my0); return d < 30000 ? 900 - d * 0.04 : d < 34000 ? 0 : -400; };
let fetches = 0;
const fakeTile = async (z: number, x: number, y: number) => {
  fetches++;
  const span = (2 * MERC_MAX) / (1 << z);
  return png(256, 256, (px, py) => enc(island(-MERC_MAX + (x + (px + 0.5) / 256) * span, MERC_MAX - (y + (py + 0.5) / 256) * span)));
};
const assets = async (n: string) => new Uint8Array(readFileSync(`public/earth/${n}`));

describe('v61 Terra: data handling', () => {
  it('decodes PNG filters and terrarium elevations', () => {
    const p = png(5, 4, (x, y) => [x * 40, y * 50, (x + y) * 10]);
    const d = decodePNG(p);
    expect([d.w, d.h, d.ch]).toEqual([5, 4, 3]);
    expect([...d.data.slice(3 * 7, 3 * 7 + 3)]).toEqual([80, 50, 30]);
    const e = decodeTerrarium(png(2, 1, (x) => enc(x ? -123.5 : 8848)));
    expect(e[0]).toBeCloseTo(8848, 1);
    expect(e[1]).toBeCloseTo(-123.5, 1);
  });

  it('projects true to scale at the start and round-trips', () => {
    const p = new EarthProj({ scale: 1, lat: -41.29, lon: 174.78 });
    const [lat, lon] = p.latLon(1000, -2000);
    const [x, z] = p.xz(lat, lon);
    expect(x).toBeCloseTo(1000, 3); expect(z).toBeCloseTo(-2000, 3);
    expect(p.groundScale(0)).toBeCloseTo(1, 6);
    const [la2] = p.latLon(0, -111320);
    expect(la2 - -41.29).toBeCloseTo(1, 1);
    expect(p.zoomFor(4)).toBe(14);
    expect(new EarthProj({ scale: 100, lat: 0, lon: 0 }).zoomFor(4)).toBe(9);
    expect(validSpec({ scale: 5000, lat: 120, lon: 190 })).toEqual({ scale: 2000, lat: 84.05, lon: -170 });
    expect(validSpec({ scale: 'x' })).toBeNull();
    expect(vertScale(1)).toBe(1); expect(vertScale(1000)).toBe(20);
  });

  it('only proxies real tile addresses', () => {
    expect(tileURL(3, 7, 2)).toBe('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/3/7/2.png');
    expect(tileURL(3, 8, 2)).toBeNull();
    expect(tileURL(16, 0, 0)).toBeNull();
    expect(tileURL(2.5, 0, 0)).toBeNull();
  });

  it('reads the bundled climate and water data', async () => {
    const e = await EarthData.load({ scale: 10, lat: -38.8, lon: 175.9 }, { tile: fakeTile, asset: assets });
    expect(e.climate.at(-38.8, 175.9)).toBe(15);
    expect(e.climate.at(27.988, 86.925)).toBe(30);
    expect(e.climate.at(-3.1, -60)).toBe(1);
    expect(e.climate.at(0, -150)).toBe(0);
    expect(e.water.lakeAt(-38.8, 175.9)).not.toBeNull();
    expect(e.water.lakeAt(-41.29, 174.2)).toBeNull();
  });
});

describe('v61 Terra: generation', () => {
  it('builds land, coast and sea from elevation and waits for its tiles', async () => {
    const e = await EarthData.load(SPEC, { tile: fakeTile, asset: assets });
    await e.ensureChunks(-2, -2, 2, 2);
    expect(e.chunkReady(0, 0)).toBe(true);
    expect(e.chunkReady(400, 400)).toBe(false);
    const g = new WorldGenerator(7, null, { earth: e });
    expect(g.earth).toBe(e);
    expect(g.real).toBe(true);
    const top = g.column(0, 0);
    expect(top.height).toBeGreaterThan(SEA_LEVEL + 40);
    expect(['mountains', 'forest', 'plains', 'snowy_mountains', 'birch_forest', 'dark_forest']).toContain(top.biome.id);
    const far = proj.xz(-41, 174 + 0.5);
    await e.ensureBlocks(far[0] - 8, far[1] - 8, far[0] + 8, far[1] + 8);
    expect(g.column(Math.floor(far[0]), Math.floor(far[1])).height).toBeLessThan(SEA_LEVEL);
    const s = g.findSpawn();
    expect(s.y).toBeGreaterThan(SEA_LEVEL);
    for (const v of g.villagesNear(0, 0, 5000)) expect(g.column(v.x, v.z).height).toBeGreaterThan(SEA_LEVEL);
    const a = g.generate(0, 0).blocks, b = new WorldGenerator(7, null, { earth: e }).generate(0, 0).blocks;
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
    let hanging = 0;
    for (let i = 256; i < a.length; i++) if (bid(a[i]) === B.WATER && a[i - 256] === 0 && !((a[i] >>> 8) & 8)) hanging++;
    expect(hanging).toBe(0);
  }, 60000);

  it('keeps classic and Truescale worlds unchanged', () => {
    const a = new WorldGenerator(777).generate(2, 3).blocks;
    const b = new WorldGenerator(777, null, { earth: null }).generate(2, 3).blocks;
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
    expect(new WorldGenerator(777, 'duels', { earth: {} as unknown as EarthData }).earth).toBeNull();
  });

  it('gives /tpll to operators only, like /tp', async () => {
    const e = await EarthData.load(SPEC, { tile: fakeTile, asset: assets });
    await e.ensureChunks(-1, -1, 1, 1);
    const gen = new WorldGenerator(7, null, { earth: e });
    const chunks = new Map<string, ChunkData>();
    const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, gen.generate(cx, cz).blocks); chunks.set(k, c); } return c; };
    const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
    const sim = new WorldSim({ seed: 7, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 120, z: 0 } });
    sim.settings.tpDelay = 0;
    const guest = newPlayer('g', 'Guest', 'survival', { x: 0.5, y: 120, z: 0.5 });
    const op = newPlayer('o', 'Op', 'survival', { x: 0.5, y: 120, z: 0.5 });
    op.op = true;
    sim.addPlayer(guest); sim.addPlayer(op);
    const run = (p: typeof op, line: string) => (sim as unknown as { command(p: typeof op, s: string): string }).command(p, line);
    expect(run(guest, '/tpll -41.01 174.01')).not.toMatch(/Teleported/);
    const msg = run(op, '/tpll -41.01, 174.01');
    expect(msg).toMatch(/Teleported to -41\.0100, 174\.0100/);
    const [la, lo] = e.proj.latLon(op.x, op.z);
    expect(la).toBeCloseTo(-41.01, 3); expect(lo).toBeCloseTo(174.01, 3);
    expect(run(op, '/tpll 12')).toMatch(/Usage/);
    expect(run(op, '/tpll -41 -10')).toMatch(/outside this world/);
  }, 60000);
});
