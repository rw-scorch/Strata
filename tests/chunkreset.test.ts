import { describe, it, expect } from 'vitest';
import { resetArea, areaKeys, inResetArea, clearSavedSpot, bytesToBase64, base64ToBytes } from '../src/core/chunkReset';

describe('admin chunk reset planning', () => {
  it('centres the area on the chunk holding the block position', () => {
    expect(resetArea(9000, 12000, 0)).toEqual({ cx: 562, cz: 750, r: 0 });
    expect(resetArea(-1, -17, 1)).toEqual({ cx: -1, cz: -2, r: 1 });
  });

  it('refuses a radius outside 0 to 2 or a position that is not a number', () => {
    expect(resetArea(0, 0, 3)).toBeNull();
    expect(resetArea(0, 0, -1)).toBeNull();
    expect(resetArea(0, 0, 1.5)).toBeNull();
    expect(resetArea(Number.NaN, 0, 0)).toBeNull();
    expect(resetArea(0, Infinity, 0)).toBeNull();
  });

  it('lists every chunk key in a square of side 2r + 1', () => {
    expect(areaKeys({ cx: 562, cz: 750, r: 0 })).toEqual(['562,750']);
    const keys = areaKeys({ cx: 0, cz: 0, r: 1 });
    expect(keys).toHaveLength(9);
    expect(keys).toContain('-1,-1');
    expect(keys).toContain('1,1');
  });

  it('tells whether a block position falls inside the area', () => {
    const a = { cx: 562, cz: 750, r: 0 };
    expect(inResetArea(a, 8992, 12000)).toBe(true);
    expect(inResetArea(a, 9007.9, 12015.5)).toBe(true);
    expect(inResetArea(a, 9008, 12000)).toBe(false);
    expect(inResetArea(a, 8991.5, 12000)).toBe(false);
  });

  it('clears a saved position inside the area so the player rejoins at their spawn', () => {
    const a = { cx: 562, cz: 750, r: 0 };
    const d: Record<string, unknown> = { name: 'ryan', x: 9001.3, y: 1, z: 12003.7, spawn: { x: 9002, y: 1, z: 12004 }, back: { x: 50, y: 70, z: 50 }, inv: [] };
    expect(clearSavedSpot(d, a)).toBe(true);
    expect(d.x).toBeUndefined();
    expect(d.y).toBeUndefined();
    expect(d.z).toBeUndefined();
    expect(d.spawn).toBeUndefined();
    expect(d.back).toEqual({ x: 50, y: 70, z: 50 });
    expect(d.name).toBe('ryan');
  });

  it('leaves a player standing outside the area alone', () => {
    const a = { cx: 562, cz: 750, r: 0 };
    const d: Record<string, unknown> = { x: 100, y: 64, z: 100, spawn: { x: 9001, y: 1, z: 12001 } };
    expect(clearSavedSpot(d, a)).toBe(true);
    expect(d.x).toBe(100);
    expect(d.spawn).toBeUndefined();
    const far: Record<string, unknown> = { x: 100, y: 64, z: 100 };
    expect(clearSavedSpot(far, a)).toBe(false);
    expect(far).toEqual({ x: 100, y: 64, z: 100 });
  });

  it('round-trips chunk bytes through base64 for the backup', () => {
    const b = new Uint8Array(70000);
    for (let i = 0; i < b.length; i++) b[i] = (i * 31 + 7) & 255;
    expect(base64ToBytes(bytesToBase64(b))).toEqual(b);
    expect(bytesToBase64(new Uint8Array([1, 2, 3]))).toBe('AQID');
  });
});
