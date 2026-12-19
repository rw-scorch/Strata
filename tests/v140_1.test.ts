import { describe, it, expect } from 'vitest';
import { LightVolume } from '../src/rendering/lightVolume';
import { B, CB, makeBlock } from '../src/core/blocks';
import { GAME_VERSION } from '../src/core/constants';

const SEA = makeBlock(CB.SEA_LANTERN), SOUL = makeBlock(CB.SOUL_LANTERN), LAVA = B.LAVA, MAGMA = B.MAGMA_BLOCK, LANTERN = B.LANTERN, GLOW = B.GLOWSTONE;
const MIXED: [number, number, number, number][] = [
  [9, 13, 4, SEA], [12, 12, 7, LAVA], [2, 12, 9, SOUL], [11, 14, 5, LANTERN], [4, 4, 11, LAVA], [4, 9, 13, SEA],
  [13, 7, 6, LAVA], [10, 6, 12, GLOW], [3, 13, 9, MAGMA], [9, 7, 11, SEA], [12, 8, 6, LAVA],
];

function scene(list: [number, number, number, number][]) {
  const a = new Uint32Array(16 * 16 * 24);
  for (const [x, y, z, v] of list) a[(y * 16 + z) * 16 + x] = v;
  return ((cx: number, cz: number) => (cx === 0 && cz === 0 ? a : null)) as never;
}

describe('v140.1 coloured light never locks up', () => {
  it('finishes spreading light from differently coloured sources that sit close together', () => {
    const v = new LightVolume();
    const t = performance.now();
    v.compute(scene(MIXED), 8, 10, 8);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(v.emitters).toBeGreaterThan(5);
    const [r, g, b] = v.blockAt(8, 10, 8);
    expect(r + g + b).toBeGreaterThan(0);
  });

  it('still lights a single source the same way', () => {
    const v = new LightVolume();
    v.compute(scene([[8, 10, 8, LANTERN]]), 8, 10, 8);
    const near = v.blockAt(9, 10, 8), far = v.blockAt(13, 10, 8);
    expect(near[0]).toBeGreaterThan(far[0]);
    expect(far[0]).toBeGreaterThan(0);
  });

  it('is Strata 1.40.1 or later', () => { expect(GAME_VERSION.localeCompare('1.40.1', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
