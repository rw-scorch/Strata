import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sliced, runAll, latestOnly } from '../src/core/slices';
import { buildMips, mipSteps } from '../src/resources/mips';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const src = (p: string) => readFileSync(p, 'utf8');

class FakeImageData { width: number; height: number; data: Uint8ClampedArray; constructor(w: number, h: number) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } }
(globalThis as unknown as { ImageData: unknown }).ImageData ??= FakeImageData;

describe('work done in slices', () => {
  function job(costs: number[], log: string[], clock: { t: number }) {
    return (function* () { for (let i = 0; i < costs.length; i++) { clock.t += costs[i]; log.push(`step ${i}`); yield; } return 'done'; })();
  }

  it('runs every step in order and hands back the result', async () => {
    const clock = { t: 0 }, log: string[] = [];
    const out = await sliced(job([1, 1, 1], log, clock), 10, { now: () => clock.t, pause: async () => { log.push('pause'); } });
    expect(out).toBe('done');
    expect(log).toEqual(['step 0', 'step 1', 'step 2']);
  });

  it('hands control back as soon as a slice has used its time, then carries on', async () => {
    const clock = { t: 0 }, log: string[] = [];
    await sliced(job([4, 4, 4, 4, 4, 4, 4], log, clock), 10, { now: () => clock.t, pause: async () => { log.push('pause'); clock.t += 50; } });
    expect(log).toEqual(['step 0', 'step 1', 'step 2', 'pause', 'step 3', 'step 4', 'step 5', 'pause', 'step 6']);
  });

  it('never runs a second step after one that already went over', async () => {
    const clock = { t: 0 }, log: string[] = [];
    await sliced(job([30, 30, 1, 1], log, clock), 10, { now: () => clock.t, pause: async () => { log.push('pause'); } });
    expect(log).toEqual(['step 0', 'pause', 'step 1', 'pause', 'step 2', 'step 3']);
  });

  it('works in longer slices while each pause is long, so a busy page does not stretch the job out, up to a cap', async () => {
    const clock = { t: 0 }, log: string[] = [];
    let cost = 30;
    await sliced(job(new Array(18).fill(5), log, clock), 10, { now: () => clock.t, pause: async () => { log.push('|'); clock.t += cost; if (log.filter((x) => x === '|').length === 3) cost = 1; } }, 20);
    expect(log.map((x) => x.replace('step ', '')).join(' ')).toBe('0 1 | 2 3 4 5 | 6 7 8 9 | 10 11 12 13 | 14 15 | 16 17 |');
  });

  it('stops and reports when a step fails', async () => {
    const log: string[] = [];
    const bad = (function* () { log.push('a'); yield; throw new Error('broken texture'); })();
    await expect(sliced(bad, 10, { now: () => 0, pause: async () => {} })).rejects.toThrow('broken texture');
    expect(log).toEqual(['a']);
  });

  it('can also run the same steps straight through with no pause', () => {
    const clock = { t: 0 }, log: string[] = [];
    expect(runAll(job([50, 50, 50], log, clock))).toBe('done');
    expect(log).toEqual(['step 0', 'step 1', 'step 2']);
  });
});

describe('rebuilds that must not overlap', () => {
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  it('start at once when nothing is running', async () => {
    const ran: string[] = [];
    const go = latestOnly(async (x: string) => { ran.push(x); return x.toUpperCase(); });
    expect(await go('a')).toBe('A');
    expect(await go('b')).toBe('B');
    expect(ran).toEqual(['a', 'b']);
  });

  it('never run two at a time, and skip a waiting request that a newer one has replaced', async () => {
    const log: string[] = [];
    const go = latestOnly(async (x: string) => { log.push(x + ' start'); await wait(x === 'a' ? 15 : 2); log.push(x + ' end'); return x.toUpperCase(); });
    const a = go('a'), b = go('b'), c = go('c');
    expect(await Promise.all([a, b, c])).toEqual(['A', 'C', 'C']);
    expect(log).toEqual(['a start', 'a end', 'c start', 'c end']);
  });

  it('pass a failure to everyone who was waiting on that run, then carry on', async () => {
    const go = latestOnly(async (x: string) => { await wait(2); if (x === 'bad') throw new Error('bad pack'); return x; });
    const a = go('a'), b = go('b'), c = go('bad');
    expect(await a).toBe('a');
    await expect(b).rejects.toThrow('bad pack');
    await expect(c).rejects.toThrow('bad pack');
    expect(await go('d')).toBe('d');
  });
});

describe('mip levels built in slices', () => {
  function image(w: number, h: number, seed: number): ImageData {
    const im = new ImageData(w, h); let s = seed >>> 0;
    for (let i = 0; i < im.data.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; im.data[i] = i % 4 === 3 ? ((s >>> 8) % 5 === 0 ? 0 : (s >>> 8) % 7 === 0 ? s >>> 24 : 255) : s >>> 24; }
    return im;
  }

  it('are byte for byte the same whether built in one go or step by step', () => {
    for (const [w, h, tile, levels] of [[128, 96, 32, 6], [64, 64, 16, 5], [256, 128, 64, 7], [16, 16, 16, 5]] as const) {
      const whole = buildMips(image(w, h, 7 + w), tile, levels);
      const it = mipSteps(image(w, h, 7 + w), tile, levels, 8);
      let r = it.next(), yields = 0;
      while (!r.done) { yields++; r = it.next(); }
      const stepped = r.value;
      expect(stepped.length).toBe(whole.length);
      for (let l = 0; l < whole.length; l++) expect(Buffer.from(stepped[l].data.buffer).equals(Buffer.from(whole[l].data.buffer)), `level ${l}`).toBe(true);
      expect(yields).toBeGreaterThanOrEqual(Math.floor((h >> 1) / 8));
    }
  });

  it('never do more than the asked number of rows between two pauses', () => {
    const it = mipSteps(image(256, 512, 3), 32, 6, 16);
    let r = it.next(), yields = 0;
    while (!r.done) { yields++; r = it.next(); }
    const rows = 256 + 128 + 64 + 32 + 16, tileRows = 512 / 32;
    expect(yields).toBeGreaterThanOrEqual(Math.ceil(rows / 16));
    expect(yields).toBeLessThanOrEqual(Math.ceil(rows / 16) + tileRows + 12);
  });
});

describe('the texture atlas is built in slices where the page is live', () => {
  it('at start, when a pack is applied, and for the pack preview', () => {
    const main = src('src/main.ts');
    expect(main).toMatch(/await TextureAtlas\.create\(composed, maxTile\)/);
    expect(main).not.toMatch(/new TextureAtlas\(/);
    expect(src('src/ui/ResourcePackUI.ts')).toMatch(/await TextureAtlas\.create\(composed, 32\)/);
  });

  it('with one rebuild at a time and the newest request winning', () => {
    const main = src('src/main.ts');
    expect(main).toMatch(/private atlasJob = latestOnly\(\(ids: string\[\]\) => this\.rebuildNow\(ids\)\);/);
    expect(main).toMatch(/rebuildAtlas\(ids: string\[\]\): Promise<TextureAtlas> \{\s*return this\.atlasJob\(ids\);/);
  });
});

describe('v108 release', () => {
  it('is version 1.8.0 or later with nothing that makes players update together or packs rebuild', () => {
    expect(GAME_VERSION.localeCompare('1.8.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(53);
  });
});
