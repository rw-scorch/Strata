import { B, SU, bid, blockMeta } from './blocks';
import { hash3 } from './rng';

interface Reader { getBlock(x: number, y: number, z: number): number }

export const GEYSER_MAX_WATER = 4;
export const GEYSER_PER_WATER = 5;
export const GAS_RADIUS = 3;
export const GAS_NAUSEA_TICKS = 80;

export interface Geyser { x: number; y: number; z: number; n: number; top: number; heat: 0 | 1 | 2; open: boolean }

const isSource = (v: number) => bid(v) === B.WATER && blockMeta(v) === 0;

export function geyserAt(w: Reader, x: number, y: number, z: number): Geyser | null {
  if (bid(w.getBlock(x, y, z)) !== SU.POTENT_SULFUR) return null;
  let n = 0;
  for (;;) {
    const v = w.getBlock(x, y + 1 + n, z);
    if (bid(v) !== B.WATER) break;
    if (!isSource(v) || ++n > GEYSER_MAX_WATER) return null;
  }
  if (!n) return null;
  const below = bid(w.getBlock(x, y - 1, z));
  const heat = below === B.MAGMA_BLOCK ? 1 : below === B.LAVA ? 2 : 0;
  const top = y + 1 + n;
  return { x, y, z, n, top, heat, open: bid(w.getBlock(x, top, z)) === 0 };
}

export function geyserTiming(x: number, y: number, z: number, n: number): { dormant: number; erupt: number; offset: number } {
  const h = hash3(x, y, z, 0x6e75e7);
  const dormant = 300 + 200 * (n - 1) + (h % 301);
  const erupt = 20 * n + ((h >>> 10) % 21);
  return { dormant, erupt, offset: (h >>> 16) % (dormant + erupt) };
}

export function eruptionLeft(g: Geyser, tick: number): number {
  if (!g.heat) return 0;
  if (g.heat === 2) return Infinity;
  const t = geyserTiming(g.x, g.y, g.z, g.n), cyc = t.dormant + t.erupt;
  const p = (((tick + t.offset) % cyc) + cyc) % cyc;
  return p >= t.dormant ? cyc - p : 0;
}

export function geyserHeight(g: Geyser): number { return g.n * GEYSER_PER_WATER; }

export function geyserUnder(w: Reader, x: number, y: number, z: number): Geyser | null {
  const bx = Math.floor(x), bz = Math.floor(z);
  let by = Math.floor(y);
  for (let k = 0; k < GEYSER_MAX_WATER * GEYSER_PER_WATER + GEYSER_MAX_WATER + 2 && by > 0; k++, by--) {
    const id = bid(w.getBlock(bx, by, bz));
    if (id === SU.POTENT_SULFUR) return geyserAt(w, bx, by, bz);
    if (id !== 0 && id !== B.WATER) return null;
  }
  return null;
}

export function geyserLift(w: Reader, x: number, y: number, z: number, tick: number): number {
  const g = geyserUnder(w, x, y, z);
  if (!g || !g.open || !eruptionLeft(g, tick)) return 0;
  const ceil = g.top + geyserHeight(g) - 2;
  return y < ceil ? 0.6 : 0;
}

export function gasSource(w: Reader, x: number, y: number, z: number): { top: number } | null {
  const g = geyserAt(w, x, y, z);
  if (!g || g.heat || !g.open) return null;
  return { top: g.top };
}

export function inSulfurGas(w: Reader, x: number, y: number, z: number, h: number): boolean {
  const bx = Math.floor(x), bz = Math.floor(z);
  for (let by = Math.floor(y); by <= Math.floor(y + h); by++) {
    const v = w.getBlock(bx, by, bz);
    if (!isSource(v) || bid(w.getBlock(bx, by + 1, bz)) !== 0) continue;
    for (let dz = -GAS_RADIUS; dz <= GAS_RADIUS; dz++) for (let dx = -GAS_RADIUS; dx <= GAS_RADIUS; dx++) {
      if (dx * dx + dz * dz > GAS_RADIUS * GAS_RADIUS) continue;
      for (let d = 1; d <= GEYSER_MAX_WATER; d++) {
        const sy = by - d;
        if (bid(w.getBlock(bx + dx, sy, bz + dz)) !== SU.POTENT_SULFUR) continue;
        const s = gasSource(w, bx + dx, sy, bz + dz);
        if (s && s.top === by + 1) return true;
      }
    }
  }
  return false;
}
