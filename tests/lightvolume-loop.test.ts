import { describe, it, expect } from 'vitest';
import { Worker } from 'node:worker_threads';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// The light volume runs in a worker so that a hang fails the test instead of freezing the run.
function computeInWorker(blocks: [number, number, number, number][], ms = 8000): Promise<{ ok: true; emitters: number; lit: number; ms: number } | { ok: false; why: string }> {
  const entry = `
    import { parentPort, workerData } from 'node:worker_threads';
    import { LightVolume } from './src/rendering/lightVolume';
    const a = new Uint16Array(16 * 16 * 32);
    for (const [x, y, z, id] of workerData) a[(y * 16 + z) * 16 + x] = id;
    const v = new LightVolume();
    const t0 = performance.now();
    v.compute((cx, cz) => (cx === 0 && cz === 0 ? a : null), 8, 8, 8, [0, 1, 0]);
    let lit = 0;
    for (let i = 0; i < v.block.length; i += 4) if (v.block[i] || v.block[i + 1] || v.block[i + 2]) lit++;
    parentPort.postMessage({ emitters: v.emitters, lit, ms: performance.now() - t0 });
  `;
  const code = buildSync({ stdin: { contents: entry, resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'cjs', platform: 'node', write: false }).outputFiles[0].text;
  const w = new Worker(code, { eval: true, workerData: blocks });
  return new Promise((done) => {
    const t = setTimeout(() => { void w.terminate(); done({ ok: false, why: `still running after ${ms} ms` }); }, ms);
    w.on('message', (m) => { clearTimeout(t); void w.terminate(); done({ ok: true, ...m }); });
    w.on('error', (e) => { clearTimeout(t); done({ ok: false, why: e.message }); });
  });
}

describe('coloured light volume', () => {
  it('finishes when lights of different colours overlap (world 5P752EHN froze every browser near a mixed-light base)', async () => {
    // lava, glowstone, torch, soul lantern and redstone torch in open air (four of them give light)
    const r = await computeInWorker([[6, 11, 11, 13], [3, 7, 13, 51], [6, 4, 8, 38], [12, 8, 11, 1061], [7, 7, 6, 184]]);
    expect(r).toMatchObject({ ok: true, emitters: 4 });
    if (r.ok) expect(r.lit).toBeGreaterThan(500);
  }, 20000);
});
