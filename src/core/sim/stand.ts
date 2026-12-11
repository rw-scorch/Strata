import type { ItemStack } from '../inventory';
import { validTrim } from '../trims';

export const STAND_HP = 20;
export const STAND_HW = 0.25;
export const STAND_H = 1.975;
export const STAND_WOBBLE_TICKS = 5;

const SLOT = 1024, GLINT = 2 ** 40;

export function standExtra(gear: (ItemStack | null)[] | undefined): number {
  let ids = 0, glint = 0;
  for (let s = 3; s >= 0; s--) {
    const g = gear?.[s];
    ids = ids * SLOT + (g && g.id < SLOT ? g.id : 0);
    if (g?.en && Object.keys(g.en).length) glint |= 1 << s;
  }
  return ids + glint * GLINT;
}

export function standFlags(wobble: boolean, burning: boolean, gear: (ItemStack | null)[] | undefined): number {
  let trims = 0;
  for (let s = 3; s >= 0; s--) { const g = gear?.[s]; trims = trims * 512 + (g?.tr && validTrim(g.tr, g.id) ? g.tr : 0); }
  return (wobble ? 1 : 0) + (burning ? 2 : 0) + trims * 4;
}

export function standEquip(extra: number, flags: number): number[] {
  const ids = [0, 1, 2, 3].map((s) => Math.floor(extra / SLOT ** s) % SLOT);
  const glint = Math.floor(extra / GLINT) % 16, trims = Math.floor(flags / 4);
  return [0, 0, ...ids, glint * 4 + trims * 64];
}

export function standSlotAt(y: number, gear: (ItemStack | null)[]): number {
  if (y >= 0.1 && y < 0.55 && gear[3]) return 3;
  if (y >= 0.9 && y < 1.6 && gear[1]) return 1;
  if (y >= 0.4 && y < 1.2 && gear[2]) return 2;
  if (y >= 1.6 && gear[0]) return 0;
  return -1;
}

export function rayBoxY(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number | null {
  let t0 = 0, t1 = 1e9;
  for (const [o, d, a, b] of [[ox, dx, x0, x1], [oy, dy, y0, y1], [oz, dz, z0, z1]]) {
    if (Math.abs(d) < 1e-9) { if (o < a || o > b) return null; continue; }
    let ta = (a - o) / d, tb = (b - o) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  return oy + dy * t0;
}
