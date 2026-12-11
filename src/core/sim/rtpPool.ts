import { SEA_LEVEL, WORLD_HEIGHT } from '../constants';
import { insideBorder } from '../dimension';

export const RTP_POOL = 5, RTP_WARM_RADIUS = 3, RTP_RANGE = 2500, RTP_REFILL_TICKS = 4, RTP_PRIME_TICKS = 10;
export interface RtpSpot { x: number; y: number; z: number; primed: number }
type Column = (x: number, z: number) => { height: number; biome: { id: string } };

export const rtpRange = (borderW: number): number => (borderW > 0 ? Math.max(64, Math.min(RTP_RANGE, borderW / 2 - 32)) : RTP_RANGE);

export function spotValid(s: { x: number; z: number }, spawn: { x: number; z: number }, borderW: number): boolean {
  const R = rtpRange(borderW);
  return Math.abs(s.x) <= R && Math.abs(s.z) <= R && insideBorder(s.x, s.z, borderW, 8) && Math.hypot(s.x - spawn.x, s.z - spawn.z) >= Math.min(200, R / 2);
}

export function pickRtpSpot(rnd: () => number, spawn: { x: number; z: number }, borderW: number, column: Column, tries = 40): RtpSpot | null {
  const R = rtpRange(borderW);
  for (let i = 0; i < tries; i++) {
    const x = Math.floor((rnd() * 2 - 1) * R), z = Math.floor((rnd() * 2 - 1) * R);
    if (!spotValid({ x, z }, spawn, borderW)) continue;
    const col = column(x, z);
    if (col.height <= SEA_LEVEL + 1 || /ocean|river|beach/.test(col.biome.id)) continue;
    if (col.height > WORLD_HEIGHT - 6) continue;
    return { x, y: col.height + 1, z, primed: 0 };
  }
  return null;
}

const ORDERS = new Map<number, [number, number][]>();
export function warmOrder(r: number): [number, number][] {
  let o = ORDERS.get(r);
  if (!o) {
    o = [];
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) o.push([dx, dz]);
    o.sort((a, b) => a[0] * a[0] + a[1] * a[1] - (b[0] * b[0] + b[1] * b[1]));
    ORDERS.set(r, o);
  }
  return o;
}
