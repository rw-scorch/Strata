import { unzlibSync } from 'fflate';

const Q = 1e5;
const CELL = 0.1;

interface Lake { id: number; rank: number; rings: Float64Array[]; minLat: number; maxLat: number; minLon: number; maxLon: number; buckets: number[][] | null; bh: number }
export interface RiverHit { dist: number; rank: number; t: number; lat: number; lon: number; dirLat: number; dirLon: number }

export class WaterIndex {
  private riverCells = new Map<number, number[]>();
  private rivers: { rank: number; pts: Float64Array }[] = [];
  private lakeCells = new Map<number, number[]>();
  private lakes: Lake[] = [];

  constructor(buf: Uint8Array) {
    const raw = unzlibSync(buf);
    const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    if (String.fromCharCode(raw[0], raw[1], raw[2], raw[3]) !== 'NE01') throw new Error('bad water file');
    const n = dv.getUint32(4, true);
    let p = 8;
    for (let f = 0; f < n; f++) {
      const kind = raw[p], rank = raw[p + 1], nr = dv.getUint16(p + 2, true);
      p += 4;
      const rings: Float64Array[] = [];
      for (let r = 0; r < nr; r++) {
        const np = dv.getUint32(p, true); p += 4;
        const pts = new Float64Array(np * 2);
        let x = 0, y = 0;
        for (let i = 0; i < np; i++) { x += dv.getInt32(p, true); y += dv.getInt32(p + 4, true); p += 8; pts[i * 2] = x / Q; pts[i * 2 + 1] = y / Q; }
        rings.push(pts);
      }
      if (kind === 0) this.addRiver(rank, rings[0]);
      else this.addLake(rank, rings);
    }
  }

  private cellKey(lon: number, lat: number): number { return (Math.floor((lat + 90) / CELL)) * 4000 + Math.floor((lon + 180) / CELL); }

  private addRiver(rank: number, pts: Float64Array): void {
    const id = this.rivers.length;
    this.rivers.push({ rank, pts });
    const pad = 0.06;
    for (let i = 0; i < pts.length / 2 - 1; i++) {
      const seen = new Set<number>();
      const lo0 = Math.min(pts[i * 2], pts[i * 2 + 2]) - pad, lo1 = Math.max(pts[i * 2], pts[i * 2 + 2]) + pad;
      const la0 = Math.min(pts[i * 2 + 1], pts[i * 2 + 3]) - pad, la1 = Math.max(pts[i * 2 + 1], pts[i * 2 + 3]) + pad;
      for (let la = Math.floor((la0 + 90) / CELL); la <= Math.floor((la1 + 90) / CELL); la++) for (let lo = Math.floor((lo0 + 180) / CELL); lo <= Math.floor((lo1 + 180) / CELL); lo++) {
        const k = la * 4000 + lo;
        if (seen.has(k)) continue;
        seen.add(k);
        let a = this.riverCells.get(k);
        if (!a) this.riverCells.set(k, (a = []));
        a.push(id * 100000 + i);
      }
    }
  }

  private addLake(rank: number, rings: Float64Array[]): void {
    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const r of rings) for (let i = 0; i < r.length; i += 2) { minLon = Math.min(minLon, r[i]); maxLon = Math.max(maxLon, r[i]); minLat = Math.min(minLat, r[i + 1]); maxLat = Math.max(maxLat, r[i + 1]); }
    const id = this.lakes.length;
    this.lakes.push({ id, rank, rings, minLat, maxLat, minLon, maxLon, buckets: null, bh: 0 });
    for (let la = Math.floor((minLat + 90) / CELL); la <= Math.floor((maxLat + 90) / CELL); la++) for (let lo = Math.floor((minLon + 180) / CELL); lo <= Math.floor((maxLon + 180) / CELL); lo++) {
      const k = la * 4000 + lo;
      let a = this.lakeCells.get(k);
      if (!a) this.lakeCells.set(k, (a = []));
      a.push(id);
    }
  }

  private bucketize(l: Lake): void {
    const nb = Math.max(1, Math.min(4096, Math.ceil((l.maxLat - l.minLat) / 0.004)));
    l.bh = (l.maxLat - l.minLat) / nb || 1;
    l.buckets = Array.from({ length: nb }, () => []);
    let e = 0;
    for (let r = 0; r < l.rings.length; r++) {
      const pts = l.rings[r], n = pts.length / 2;
      for (let i = 0; i < n; i++, e++) {
        const j = (i + 1) % n, a = pts[i * 2 + 1], b = pts[j * 2 + 1];
        const b0 = Math.max(0, Math.floor((Math.min(a, b) - l.minLat) / l.bh)), b1 = Math.min(nb - 1, Math.floor((Math.max(a, b) - l.minLat) / l.bh));
        for (let k = b0; k <= b1; k++) l.buckets[k].push(r * 1e7 + i);
      }
    }
  }

  lakeAt(lat: number, lon: number): { id: number; shore: number } | null {
    const ids = this.lakeCells.get(this.cellKey(lon, lat));
    if (!ids) return null;
    for (const id of ids) {
      const l = this.lakes[id];
      if (lat < l.minLat || lat > l.maxLat || lon < l.minLon || lon > l.maxLon) continue;
      if (!l.buckets) this.bucketize(l);
      const b = Math.min(l.buckets!.length - 1, Math.max(0, Math.floor((lat - l.minLat) / l.bh)));
      let inside = false, shore = Infinity;
      for (const code of l.buckets![b]) {
        const r = Math.floor(code / 1e7), i = code - r * 1e7, pts = l.rings[r], n = pts.length / 2, j = (i + 1) % n;
        const x0 = pts[i * 2], y0 = pts[i * 2 + 1], x1 = pts[j * 2], y1 = pts[j * 2 + 1];
        if ((y0 > lat) !== (y1 > lat)) {
          const xc = x0 + ((lat - y0) / (y1 - y0)) * (x1 - x0);
          if (xc > lon) inside = !inside;
          shore = Math.min(shore, Math.abs(xc - lon));
        }
      }
      if (inside) return { id, shore };
    }
    return null;
  }

  riverNear(lat: number, lon: number, maxDeg: number): RiverHit | null {
    const ids = this.riverCells.get(this.cellKey(lon, lat));
    if (!ids) return null;
    const cl = Math.cos(lat * Math.PI / 180);
    let best: RiverHit | null = null;
    for (const code of ids) {
      const id = Math.floor(code / 100000), i = code - id * 100000;
      const { rank, pts } = this.rivers[id];
      {
        const ax = pts[i * 2] * cl, ay = pts[i * 2 + 1], bx = pts[i * 2 + 2] * cl, by = pts[i * 2 + 3];
        const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey;
        if (!L2) continue;
        let t = ((lon * cl - ax) * ex + (lat - ay) * ey) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = ax + ex * t, py = ay + ey * t, d = Math.hypot(lon * cl - px, lat - py);
        if (d < maxDeg && (!best || d < best.dist || (Math.abs(d - best.dist) < 1e-9 && rank < best.rank))) best = { dist: d, rank, t, lat: py, lon: px / cl, dirLat: ey, dirLon: ex / cl };
      }
    }
    return best;
  }
}

export function riverWidthM(rank: number): number { return [900, 900, 600, 450, 320, 230, 160, 110, 80, 60, 45][Math.min(10, Math.max(0, rank))]; }
