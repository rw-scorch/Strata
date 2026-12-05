import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { StreamNet, riverWidth, NODE } from '../src/core/worldgen/streams';
import { SEA_LEVEL } from '../src/core/constants';
import { B, bid } from '../src/core/blocks';

const real = new WorldGenerator(777, null, { realistic: true });

describe('v60 Truescale worlds', () => {
  it('leaves classic worlds untouched and only turns on with the option', () => {
    const a = new WorldGenerator(777).generate(3, -4).blocks;
    const b = new WorldGenerator(777, null, { realistic: false }).generate(3, -4).blocks;
    expect(Buffer.from(a.buffer).equals(Buffer.from(b.buffer))).toBe(true);
    expect(new WorldGenerator(777).real).toBe(false);
    expect(real.real).toBe(true);
    expect(new WorldGenerator(777, 'duels', { realistic: true }).real).toBe(false);
    expect(new WorldGenerator(777, null, { realistic: true, studio: true }).real).toBe(false);
  });

  it('has deep oceans and tall ranges', () => {
    let lo = 999, hi = 0;
    for (let z = -3000; z <= 3000; z += 24) for (let x = -3000; x <= 3000; x += 24) { const h = real.column(x, z).height; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    expect(lo).toBeLessThan(SEA_LEVEL - 30);
    expect(hi).toBeGreaterThan(330);
    expect(hi).toBeLessThanOrEqual(516);
  }, 60000);

  it('drains water downhill through a connected network', () => {
    const net = (real as unknown as { net: StreamNet }).net;
    const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let checked = 0, big = 0;
    for (let cz = -12; cz <= 12; cz++) for (let cx = -12; cx <= 12; cx++) {
      const d = net.eff(cx, cz);
      if (d < 0) continue;
      const mx = cx + N8[d][0], mz = cz + N8[d][1];
      expect(net.height(mx, mz)).toBeLessThan(net.height(cx, cz) + 0.01);
      checked++;
      if (net.acc(cx, cz) >= 40) big++;
    }
    expect(checked).toBeGreaterThan(300);
    expect(big).toBeGreaterThan(3);
    expect(riverWidth(5)).toBe(0);
    expect(riverWidth(200)).toBeGreaterThan(20);
    expect(NODE).toBe(96);
  }, 60000);

  it('cuts rivers into the land with water held in by banks', () => {
    let river = 0, hanging = 0;
    for (let cx = -20; cx < 20; cx += 2) for (let cz = -20; cz < 20; cz += 2) {
      for (let x = 0; x < 16; x += 2) for (let z = 0; z < 16; z += 2) { const c = real.column(cx * 16 + x, cz * 16 + z); if (c.biome.id === 'river' && c.water !== undefined && c.water > c.height) river++; }
      const b = real.generate(cx, cz).blocks;
      for (let i = 256; i < b.length; i++) if (bid(b[i]) === B.WATER && b[i - 256] === 0 && !((b[i] >>> 8) & 8)) hanging++;
    }
    expect(river).toBeGreaterThan(50);
    expect(hanging).toBeLessThan(4);
  }, 60000);

  it('grows tall trees with trunks on the ground', () => {
    const LOGS = new Set<number>([B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG]);
    let tallest = 0, floating = 0;
    for (let cx = -24; cx < 24; cx += 3) for (let cz = -24; cz < 24; cz += 3) {
      const b = real.generate(cx, cz).blocks, H = b.length >> 8;
      for (let c = 0; c < 256; c++) {
        let run = 0;
        for (let y = 1; y < H; y++) {
          const v = b[y * 256 + c], vertical = ((v >>> 8) & 3) === 0, sp = (v >>> 12) & 15;
          if (LOGS.has(bid(v)) && vertical && sp === 0) { if (run === 0 && b[(y - 1) * 256 + c] === 0) floating++; run++; tallest = Math.max(tallest, run); } else run = 0;
        }
      }
    }
    expect(tallest).toBeGreaterThanOrEqual(25);
    expect(floating).toBe(0);
  }, 60000);

  it('finds a dry spawn and gives river water a current', () => {
    const s = real.findSpawn();
    expect(s.y).toBeGreaterThan(SEA_LEVEL);
    let found = false;
    for (let z = -1500; z <= 1500 && !found; z += 6) for (let x = -1500; x <= 1500; x += 6) {
      const c = real.column(x, z);
      if (c.biome.id === 'river' && c.water !== undefined && c.water > c.height + 2) { const cur = real.riverCurrent(x + 0.5, z + 0.5); if (cur) { expect(Math.hypot(cur[0], cur[1])).toBeCloseTo(1, 3); found = true; break; } }
    }
    expect(found).toBe(true);
  }, 60000);
});

import { packStale, IMPORTER_VERSION, CATALOG } from '../src/resources/ResourcePackImporter';
import { GAME_VERSION } from '../src/core/constants';

describe('v60.1 resource pack refresh', () => {
  it('refreshes a stored pack once after every game update', () => {
    expect(packStale({ importer: IMPORTER_VERSION, catalog: CATALOG, game: GAME_VERSION })).toBe(false);
    expect(packStale({ importer: IMPORTER_VERSION, catalog: CATALOG })).toBe(true);
    expect(packStale({ importer: IMPORTER_VERSION, catalog: CATALOG, game: '0.59.2' })).toBe(true);
    expect(packStale({ importer: IMPORTER_VERSION, catalog: 'old', game: GAME_VERSION })).toBe(true);
  });
});
