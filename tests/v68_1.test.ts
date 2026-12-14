import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bake, MODELS, facingRot, rotateIn, rotateOut } from '../src/rendering/blockModel';
import { GAME_VERSION } from '../src/core/constants';

const texOn = (faces: ReturnType<typeof bake>) => Object.fromEntries(faces.map((f) => [f.dir, f.tex]));

describe('v68.1 block models built the way Minecraft builds them', () => {
  it('rotates blockstates like Minecraft: x first, then y, clockwise from above', () => {
    expect(rotateOut([0, 0, -1], 0, 90).map((v) => Math.round(v) + 0)).toEqual([1, 0, 0]);
    expect(rotateOut([0, 0, -1], 90, 0).map((v) => Math.round(v) + 0)).toEqual([0, -1, 0]);
    expect(rotateOut([0, 0, -1], 270, 0).map((v) => Math.round(v) + 0)).toEqual([0, 1, 0]);
    for (const [x, y] of [[90, 0], [0, 270], [270, 180]]) expect(rotateIn(rotateOut([0.2, -0.3, 0.4], x, y), x, y).map((v) => Math.round(v * 10) / 10)).toEqual([0.2, -0.3, 0.4]);
  });

  it('puts the observer face where it looks, the output behind it, and the arrow faces on the right sides', () => {
    expect(texOn(bake({ model: MODELS.observer('back'), ...facingRot(4, false) }))).toEqual({ down: 'top', up: 'top', north: 'front', south: 'back', west: 'side', east: 'side' });
    expect(texOn(bake({ model: MODELS.observer('back'), ...facingRot(2, false) }))).toEqual({ down: 'front', up: 'back', north: 'top', south: 'top', west: 'side', east: 'side' });
    expect(texOn(bake({ model: MODELS.observer('back'), ...facingRot(1, false) }))).toMatchObject({ east: 'front', west: 'back', up: 'top' });
  });

  it('points the observer arrow at the output side, like Java', () => {
    const up = bake({ model: MODELS.observer('back'), ...facingRot(4, false) }).find((f) => f.dir === 'up')!;
    const topEdge = up.pts.filter((_, i) => up.uvs[i][1] === 0).map((p) => p[2]);
    expect(topEdge).toEqual([1, 1]);
  });

  it('keeps every texture inside its tile for every facing', () => {
    for (const [m, vert] of [[MODELS.piston, false], [MODELS.pistonBase, false], [MODELS.observer('back'), false], [MODELS.orientable, false], [MODELS.orientableVertical, true]] as const)
      for (let f = 0; f < 6; f++) for (const fc of bake({ model: m, ...facingRot(f, vert) })) for (const [u, v] of fc.uvs) { expect(u).toBeGreaterThanOrEqual(-1e-9); expect(u).toBeLessThanOrEqual(1 + 1e-9); expect(v).toBeGreaterThanOrEqual(-1e-9); expect(v).toBeLessThanOrEqual(1 + 1e-9); }
  });

  it('turns the piston side wood toward the platform', () => {
    const up = bake({ model: MODELS.piston, ...facingRot(1, false) }).find((f) => f.dir === 'up')!;
    expect(up.pts.filter((_, i) => up.uvs[i][1] === 0).map((p) => p[0])).toEqual([1, 1]);
    const east = bake({ model: MODELS.piston, ...facingRot(4, false) }).find((f) => f.dir === 'east')!;
    expect(east.pts.filter((_, i) => east.uvs[i][1] === 0).map((p) => p[2])).toEqual([0, 0]);
  });
});

describe('v68.1 settings', () => {
  it('has a fog switch that keeps water, lava and darkness fog', () => {
    expect(readFileSync('src/ui/SettingsUI.ts', 'utf8')).toContain("mcToggle('Fog'");
    expect(readFileSync('src/rendering/Renderer.ts', 'utf8')).toContain('const clearAir = env.fog === false && !env.underwater && !env.inLava;');
    expect(GAME_VERSION.localeCompare('0.68.1', undefined, { numeric: true }) >= 0).toBe(true);
  });
});
