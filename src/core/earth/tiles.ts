import { decodePNG } from './png';
import { MERC_MAX } from './projection';

export type TileFetch = (z: number, x: number, y: number) => Promise<Uint8Array | null>;

const MISSING = 0 as const;
const key = (z: number, x: number, y: number) => (z * 32768 + x) * 32768 + y;

export function decodeTerrarium(png: Uint8Array): Float32Array {
  const im = decodePNG(png);
  const out = new Float32Array(im.w * im.h);
  for (let i = 0, p = 0; i < out.length; i++, p += im.ch) out[i] = im.data[p] * 256 + im.data[p + 1] + im.data[p + 2] / 256 - 32768;
  return out;
}

export class TileStore {
  private tiles = new Map<number, Float32Array | typeof MISSING>();
  private pending = new Map<number, Promise<void>>();
  private order: number[] = [];
  failures = 0;

  constructor(private readonly fetchTile: TileFetch, private readonly max = 48) {}

  has(z: number, x: number, y: number): boolean { return this.tiles.has(key(z, x, y)); }

  private put(k: number, v: Float32Array | typeof MISSING): void {
    this.tiles.set(k, v);
    this.order.push(k);
    while (this.order.length > this.max) {
      const old = this.order.shift()!;
      if (old !== k && this.order.indexOf(old) < 0) this.tiles.delete(old);
    }
  }

  private touch(k: number): void {
    const i = this.order.lastIndexOf(k);
    if (i >= 0 && i < this.order.length - 8) { this.order.splice(i, 1); this.order.push(k); }
  }

  load(z: number, x: number, y: number): Promise<void> {
    const n = 1 << z;
    x = ((x % n) + n) % n;
    if (y < 0 || y >= n) return Promise.resolve();
    const k = key(z, x, y);
    if (this.tiles.has(k)) { this.touch(k); return Promise.resolve(); }
    let p = this.pending.get(k);
    if (p) return p;
    p = (async () => {
      let data: Float32Array | typeof MISSING = MISSING;
      for (let attempt = 0; attempt < 3 && data === MISSING; attempt++) {
        try {
          const png = await this.fetchTile(z, x, y);
          if (png) data = decodeTerrarium(png);
        } catch { /* retry */ }
        if (data === MISSING && attempt < 2) await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
      if (data === MISSING) this.failures++;
      this.put(k, data);
      this.pending.delete(k);
    })();
    this.pending.set(k, p);
    return p;
  }

  async ensureMerc(mx0: number, my0: number, mx1: number, my1: number, z: number): Promise<void> {
    const n = 1 << z, span = (2 * MERC_MAX) / n;
    const tx0 = Math.floor((Math.min(mx0, mx1) + MERC_MAX) / span), tx1 = Math.floor((Math.max(mx0, mx1) + MERC_MAX) / span);
    const ty0 = Math.max(0, Math.floor((MERC_MAX - Math.max(my0, my1)) / span)), ty1 = Math.min(n - 1, Math.floor((MERC_MAX - Math.min(my0, my1)) / span));
    const jobs: Promise<void>[] = [];
    if (tx1 - tx0 > 64 || ty1 - ty0 > 64) return;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push(this.load(z, tx, ty));
    await Promise.all(jobs);
  }

  private px(z: number, gx: number, gy: number): number | null {
    const n = 1 << z, size = n * 256;
    gx = ((gx % size) + size) % size;
    if (gy < 0) gy = 0; else if (gy >= size) gy = size - 1;
    const t = this.tiles.get(key(z, gx >> 8, gy >> 8));
    if (!t) return null;
    return t[(gy & 255) * 256 + (gx & 255)];
  }

  sample(mx: number, my: number, zTarget: number, cubic = true): number {
    for (let z = zTarget; z >= 0; z--) {
      const size = (1 << z) * 256;
      const fx = ((mx + MERC_MAX) / (2 * MERC_MAX)) * size - 0.5, fy = ((MERC_MAX - my) / (2 * MERC_MAX)) * size - 0.5;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      if (!cubic || z < zTarget) {
        const a = this.px(z, ix, iy), b = this.px(z, ix + 1, iy), c = this.px(z, ix, iy + 1), d = this.px(z, ix + 1, iy + 1);
        if (a === null || b === null || c === null || d === null) continue;
        return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
      }
      const rows: number[] = [];
      let ok = true;
      for (let j = -1; j <= 2 && ok; j++) {
        const p0 = this.px(z, ix - 1, iy + j), p1 = this.px(z, ix, iy + j), p2 = this.px(z, ix + 1, iy + j), p3 = this.px(z, ix + 2, iy + j);
        if (p0 === null || p1 === null || p2 === null || p3 === null) { ok = false; break; }
        rows.push(cr(p0, p1, p2, p3, tx));
      }
      if (!ok) continue;
      return cr(rows[0], rows[1], rows[2], rows[3], ty);
    }
    return 0;
  }

  nearest(mx: number, my: number, z: number): number | null {
    const size = (1 << z) * 256;
    return this.px(z, Math.floor(((mx + MERC_MAX) / (2 * MERC_MAX)) * size), Math.floor(((MERC_MAX - my) / (2 * MERC_MAX)) * size));
  }

  ready(mx: number, my: number, z: number): boolean {
    const n = 1 << z, span = (2 * MERC_MAX) / n;
    const tx = Math.floor((mx + MERC_MAX) / span), ty = Math.floor((MERC_MAX - my) / span);
    return this.tiles.has(key(z, ((tx % n) + n) % n, Math.max(0, Math.min(n - 1, ty))));
  }
}

function cr(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const v = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const lo = Math.min(p1, p2), hi = Math.max(p1, p2), pad = (hi - lo) * 0.5;
  return v < lo - pad ? lo - pad : v > hi + pad ? hi + pad : v;
}
