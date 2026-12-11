export const hitBox = (hw: number, h: number): number => Math.round(Math.min(hw, 9.99) * 100) * 10000 + Math.round(Math.min(h, 99.99) * 100);
export const unBox = (d: number | undefined): [number, number] => (d === undefined || d < 10000 ? [0.3, 1.8] : [Math.floor(d / 10000) / 100, (d % 10000) / 100]);

export interface HitSpark { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; tint: number }

const TICK = 20;

export function critSparks(x: number, y: number, z: number, hw: number, h: number, rnd: () => number): HitSpark[] {
  const out: HitSpark[] = [];
  const w = hw * 2;
  for (let t = 0; t < 3; t++) for (let i = 0; i < 16; i++) {
    const a = rnd() * 2 - 1, b = rnd() * 2 - 1, c = rnd() * 2 - 1;
    if (a * a + b * b + c * c > 1) continue;
    const f = rnd() * 0.3 + 0.6;
    out.push({
      x: x + w * a / 4, y: y + h * (0.5 + b / 4), z: z + w * c / 4,
      vx: a * 0.4 * TICK, vy: (b + 0.2) * 0.4 * TICK, vz: c * 0.4 * TICK,
      life: (t + Math.max(1, Math.floor(6 / (rnd() * 0.8 + 0.6)))) / TICK,
      tint: f,
    });
  }
  return out;
}

export function damageSparks(x: number, y: number, z: number, n: number, rnd: () => number): HitSpark[] {
  const g = () => { let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const out: HitSpark[] = [];
  for (let i = 0; i < n; i++) out.push({ x: x + g() * 0.1, y, z: z + g() * 0.1, vx: g() * 0.2 * 0.4 * TICK, vy: (g() * 0.2 + 1) * 0.4 * TICK, vz: g() * 0.2 * 0.4 * TICK, life: 20 / TICK, tint: 1 });
  return out;
}

export const SPARK_FRICTION = 0.7;
export const SPARK_GRAVITY = 0.5 * 0.04 * TICK * TICK;
export const SWEEP_LIFE = 4 / TICK;
