import { smoothstep, type Simplex } from '../noise';

export function ridged(n: Simplex, x: number, z: number, f0: number, oct: number, gain: number): number {
  let r = 0, amp = 1, f = f0, sum = 0, prev = 1;
  for (let o = 0; o < oct; o++) {
    const v0 = 1 - Math.abs(n.noise2(x * f, z * f));
    const v = v0 * v0 * prev;
    r += v * amp; sum += amp; prev = Math.min(1, v * 1.7);
    amp *= gain; f *= 2.03;
  }
  return r / sum;
}

export function uWall(floor: number, d: number, half: number, slope: number): number {
  return floor + (d < half ? (slope * d * d) / (2 * half) : slope * (d - half / 2));
}

export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

export function softCap(h: number, at: number, keep: number): number {
  return h > at ? at + (h - at) * keep : h;
}

export function crest(n: Simplex, x: number, z: number, f: number, round: number, fall: number): number {
  const e = 0.5 / f / 40;
  const v = n.noise2(x * f, z * f);
  const gx = (n.noise2((x + e) * f, z * f) - n.noise2((x - e) * f, z * f)) / (2 * e), gz = (n.noise2(x * f, (z + e) * f) - n.noise2(x * f, (z - e) * f)) / (2 * e);
  const cd = Math.abs(v) / Math.max(1e-7, Math.hypot(gx, gz));
  return Math.exp((round - Math.sqrt(cd * cd + round * round)) / fall) * (1 - 0.6 * smoothstep(0.2, 0.95, Math.abs(v)));
}
