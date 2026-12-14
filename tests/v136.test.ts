import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ChunkStats, describeChunkStats } from '../src/core/chunkStats';
import { GAME_VERSION } from '../src/core/constants';

const src = (p: string) => readFileSync(p, 'utf8');

describe('v136 chunk loading by player', () => {
  it('counts requests, refusals and sends by where the chunk came from', () => {
    const c = new ChunkStats(0);
    c.request(10, 2);
    c.sent('generated', 4000, 1000); c.sent('stored', 2048, 2000); c.sent('seed', 32, 3000); c.sent('seed', 32, 4000); c.sent('cache', 1024, 5000);
    const v = c.view(6000);
    expect(v).toMatchObject({ requested: 10, dropped: 2, sent: 5, generated: 1, stored: 1, seed: 2, cache: 1, kb: 7, perMin: 5, peakPerMin: 5, since: 0 });
  });

  it('measures the rate over the last minute and keeps the peak', () => {
    const c = new ChunkStats(0);
    for (let i = 0; i < 30; i++) c.sent('seed', 32, i * 100);
    expect(c.view(5000).perMin).toBe(30);
    expect(c.view(59_000).perMin).toBe(30);
    expect(c.view(61_000).perMin).toBe(19);
    expect(c.view(200_000).perMin).toBe(0);
    expect(c.view(200_000).peakPerMin).toBe(30);
  });

  it('describes a player in plain words for the admin panel', () => {
    const c = new ChunkStats(0);
    c.request(3, 1); c.sent('generated', 3 * 1024 * 1024, 1000);
    const text = describeChunkStats({ ...c.view(120_000), name: 'ryan', cx: 4, cz: -2, queued: 7, dim: 'nether' }, 120_000);
    expect(text).toBe('ryan at chunk 4, -2 in the Nether: 1 sent in 2 min (1 generated, 0 from storage, 0 from memory, 0 built by the player\'s game), 0/min now, peak 1/min, 3.0 MB, 7 queued, 1 of 3 requests refused');
  });

  it('is wired into the server room and the admin panel', () => {
    const room = src('workers/rooms/WorldRoom.ts'), menus = src('src/ui/Menus.ts');
    expect(room).toMatch(/players: this\.chunkPlayers\(\)/);
    expect(room).toMatch(/cs\.sent\(src, d\.length/);
    expect(room).toMatch(/\.request\(msg\.want\.length, refused\)/);
    expect(menus).toMatch(/Chunk loading by player/);
  });

  it('is Strata 1.36.0 or later', () => { expect(GAME_VERSION.localeCompare('1.36.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
