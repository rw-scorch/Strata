import { unzlibSync } from 'fflate';

export class ClimateMap {
  private readonly deg: number;
  private readonly res: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly index: DataView;
  private readonly bodyAt: number;
  private cache = new Map<number, Uint8Array | null>();

  constructor(private readonly buf: Uint8Array) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    if (String.fromCharCode(buf[0], buf[1], buf[2], buf[3]) !== 'KG01') throw new Error('bad climate file');
    this.deg = dv.getUint16(4, true); this.res = dv.getUint16(6, true); this.cols = dv.getUint16(8, true); this.rows = dv.getUint16(10, true);
    this.index = new DataView(buf.buffer, buf.byteOffset + 12, this.cols * this.rows * 8);
    this.bodyAt = 12 + this.cols * this.rows * 8;
  }

  private tile(tx: number, ty: number): Uint8Array | null {
    const k = ty * this.cols + tx;
    if (this.cache.has(k)) return this.cache.get(k)!;
    const off = this.index.getUint32(k * 8, true), len = this.index.getUint32(k * 8 + 4, true);
    const t = len ? unzlibSync(this.buf.subarray(this.bodyAt + off, this.bodyAt + off + len)) : null;
    if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(k, t);
    return t;
  }

  at(lat: number, lon: number): number {
    const fy = (90 - lat) / this.deg, fx = (lon + 180) / this.deg;
    const ty = Math.min(this.rows - 1, Math.max(0, Math.floor(fy))), tx = ((Math.floor(fx) % this.cols) + this.cols) % this.cols;
    const t = this.tile(tx, ty);
    if (!t) return 0;
    const py = Math.min(this.res - 1, Math.max(0, Math.floor((fy - ty) * this.res))), px = Math.min(this.res - 1, Math.max(0, Math.floor((fx - Math.floor(fx)) * this.res)));
    return t[py * this.res + px];
  }
}
