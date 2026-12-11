import { SEA_LEVEL } from '../constants';
import { hash2 } from '../rng';

export const NODE = 96;
const DEPTH = 40;
const MIN_ACC = 6;
const FALL_DROP = 6;
const CAP = 40000;
const N8: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const OCEAN = -1, SINK = -2;

export interface StreamSample {
  water: number;
  cap: number;
  raise: number;
  river: number;
  wide: boolean;
  delta: boolean;
  lake?: boolean;
  dir: [number, number] | null;
}

interface Seg { ax: number; az: number; bx: number; bz: number; sa: number; sb: number; wa: number; wb: number; fall: boolean; delta: boolean; m1: number; m2: number }
interface Lake { x: number; z: number; level: number; r: number }
interface Basin { level: number; px: number; pz: number; ox: number; oz: number; outlet: boolean; nodes: Set<number> }
const BASIN_R = 8;
const LAKE_MIN = 5;

const key = (cx: number, cz: number) => cx * 4194304 + cz;

export function riverWidth(acc: number, k = 0.8, max = 90, min = MIN_ACC): number {
  return acc < min ? 0 : Math.min(max, 1 + k * Math.pow(acc, 0.75));
}

export interface NetScale { minAcc: number; node: number; widthK: number; maxWidth: number; maxDepth: number; valley: number; deltaAcc: number; bank?: number; bankTail?: number; bankSlope?: number; cells?: number }
export const TRUESCALE: NetScale = { minAcc: MIN_ACC, node: NODE, widthK: 0.8, maxWidth: 90, maxDepth: 10, valley: 4, deltaAcc: 60 };

export class StreamNet {
  private hc = new Map<number, number>();
  private dc = new Map<number, number>();
  private ac = new Map<number, number>();
  private sc = new Map<number, { segs: Seg[]; lakes: Lake[] }>();
  private bc = new Map<number, Basin>();
  private kc = new Map<number, number>();
  private ec = new Map<number, number>();

  private readonly off: number;
  private readonly span: number;
  private readonly arm: number;

  constructor(private readonly seed: number, private readonly baseH: (x: number, z: number) => number, readonly scale: NetScale = TRUESCALE) {
    this.off = Math.round(scale.node * 14 / 96);
    this.span = Math.round(scale.node * 68 / 96);
    this.arm = scale.node / 2;
  }

  nodeX(cx: number, cz: number): number { return cx * this.scale.node + this.off + (hash2(cx, cz, this.seed ^ 0x57ea) % this.span); }
  nodeZ(cx: number, cz: number): number { return cz * this.scale.node + this.off + ((hash2(cx, cz, this.seed ^ 0x57ea) >>> 8) % this.span); }
  private width(acc: number): number { return riverWidth(acc, this.scale.widthK, this.scale.maxWidth, this.scale.minAcc); }

  height(cx: number, cz: number): number {
    const k = key(cx, cz);
    let h = this.hc.get(k);
    if (h === undefined) {
      if (this.hc.size > CAP) this.hc.clear();
      const x = this.nodeX(cx, cz), z = this.nodeZ(cx, cz);
      const a = this.arm;
      h = (this.baseH(x, z) * 2 + this.baseH(x + a, z) + this.baseH(x - a, z) + this.baseH(x, z + a) + this.baseH(x, z - a)) / 6;
      this.hc.set(k, h);
    }
    return h;
  }

  down(cx: number, cz: number): number {
    const k = key(cx, cz);
    let d = this.dc.get(k);
    if (d !== undefined) return d;
    const h = this.height(cx, cz);
    if (h < SEA_LEVEL - 0.5) d = OCEAN;
    else {
      let best = h, bi = SINK;
      for (let i = 0; i < 8; i++) { const nh = this.height(cx + N8[i][0], cz + N8[i][1]); if (nh < best - 0.01) { best = nh; bi = i; } }
      d = bi;
    }
    if (this.dc.size > CAP) this.dc.clear();
    this.dc.set(k, d);
    return d;
  }

  sinkOf(cx: number, cz: number): number {
    const k0 = key(cx, cz);
    const c = this.kc.get(k0);
    if (c !== undefined) return c;
    let x = cx, z = cz, out = NaN;
    for (let i = 0; i < 400; i++) {
      const d = this.down(x, z);
      if (d === OCEAN) break;
      if (d === SINK) { out = key(x, z); break; }
      x += N8[d][0]; z += N8[d][1];
    }
    if (this.kc.size > CAP) this.kc.clear();
    this.kc.set(k0, out);
    return out;
  }

  basin(sx: number, sz: number): Basin {
    const k0 = key(sx, sz);
    const c = this.bc.get(k0);
    if (c) return c;
    const flooded = new Set<number>([k0]);
    const front = new Map<number, [number, number]>();
    const push = (x: number, z: number) => { for (const [dx, dz] of N8) { const nx = x + dx, nz = z + dz, nk = key(nx, nz); if (!flooded.has(nk) && Math.max(Math.abs(nx - sx), Math.abs(nz - sz)) <= BASIN_R) front.set(nk, [nx, nz]); } };
    push(sx, sz);
    let level = this.height(sx, sz);
    let res: Basin | null = null;
    while (front.size) {
      let bk = 0, bx = 0, bz = 0, bh = Infinity;
      for (const [k, [x, z]] of front) { const h = this.height(x, z); if (h < bh || (h === bh && k < bk)) { bh = h; bk = k; bx = x; bz = z; } }
      front.delete(bk);
      if (bh < SEA_LEVEL - 0.5) { res = { level: Math.max(level, SEA_LEVEL), px: bx, pz: bz, ox: bx, oz: bz, outlet: true, nodes: flooded }; break; }
      let ox = 0, oz = 0, oh = bh;
      for (const [dx, dz] of N8) { const nx = bx + dx, nz = bz + dz; if (flooded.has(key(nx, nz))) continue; const nh = this.height(nx, nz); if (nh < oh - 0.01) { oh = nh; ox = nx; oz = nz; } }
      if (oh < bh - 0.01) { res = { level: Math.max(level, bh), px: bx, pz: bz, ox, oz, outlet: true, nodes: flooded }; break; }
      level = Math.max(level, bh);
      flooded.add(bk);
      push(bx, bz);
    }
    if (res && res.outlet && this.sinkOf(res.ox, res.oz) === k0) res = null;
    if (!res) res = { level: Math.min(level, this.height(sx, sz) + 12), px: sx, pz: sz, ox: sx, oz: sz, outlet: false, nodes: flooded };
    if (this.bc.size > 4000) this.bc.clear();
    this.bc.set(k0, res);
    return res;
  }

  eff(cx: number, cz: number): number {
    const k0 = key(cx, cz);
    const c = this.ec.get(k0);
    if (c !== undefined) return c;
    let out = this.down(cx, cz);
    if (out === SINK) {
      const b = this.basin(cx, cz);
      out = b.outlet ? -3 : SINK;
    } else if (out >= 0) {
      for (const sk of this.inflows(cx, cz)) { const b = this.bc.get(sk)!; const i = N8.findIndex(([dx, dz]) => cx + dx === b.ox && cz + dz === b.oz); if (i >= 0) { out = i; break; } }
    }
    if (this.ec.size > CAP) this.ec.clear();
    this.ec.set(k0, out);
    return out;
  }

  private inflows(cx: number, cz: number): number[] {
    const out: number[] = [];
    for (const [dx, dz] of [[0, 0], ...N8]) {
      const sk = this.sinkOf(cx + dx, cz + dz);
      if (Number.isNaN(sk) || out.includes(sk)) continue;
      const sx = Math.floor(sk / 4194304 + 0.5), sz = sk - sx * 4194304;
      const b = this.basin(sx, sz);
      if (b.outlet && b.px === cx && b.pz === cz && !(b.ox === cx && b.oz === cz)) out.push(sk);
    }
    return out;
  }

  private flowsTo(ux: number, uz: number, x: number, z: number): boolean {
    const d = this.eff(ux, uz);
    return d >= 0 && ux + N8[d][0] === x && uz + N8[d][1] === z;
  }

  acc(cx: number, cz: number): number {
    const k = key(cx, cz);
    const c = this.ac.get(k);
    if (c !== undefined) return c;
    const seen = new Set<number>([k]);
    let frontier: [number, number][] = [[cx, cz]];
    let n = 1;
    for (let depth = 0; depth < DEPTH && frontier.length; depth++) {
      const next: [number, number][] = [];
      for (const [x, z] of frontier) {
        for (let i = 0; i < 8; i++) {
          const ux = x + N8[i][0], uz = z + N8[i][1];
          const uk = key(ux, uz);
          if (seen.has(uk) || !this.flowsTo(ux, uz, x, z)) continue;
          seen.add(uk); next.push([ux, uz]); n++;
        }
        if (this.down(x, z) >= 0) for (const sk of this.inflows(x, z)) {
          if (seen.has(sk)) continue;
          const sx = Math.floor(sk / 4194304 + 0.5), sz = sk - sx * 4194304;
          seen.add(sk); next.push([sx, sz]); n++;
        }
      }
      frontier = next;
    }
    if (this.ac.size > CAP) this.ac.clear();
    this.ac.set(k, n);
    return n;
  }

  private fill(cx: number, cz: number): number {
    const sk = this.sinkOf(cx, cz);
    if (Number.isNaN(sk)) return this.height(cx, cz);
    const sx = Math.floor(sk / 4194304 + 0.5), sz = sk - sx * 4194304;
    const b = this.basin(sx, sz);
    return b.nodes.has(key(cx, cz)) ? Math.max(this.height(cx, cz), b.level) : this.height(cx, cz);
  }

  private surf(cx: number, cz: number): number { return Math.max(SEA_LEVEL, this.fill(cx, cz) - 1.5); }

  lakeAt(cx: number, cz: number): number {
    const sk = this.sinkOf(cx, cz);
    if (Number.isNaN(sk)) return -1;
    const sx = Math.floor(sk / 4194304 + 0.5), sz = sk - sx * 4194304;
    const b = this.basin(sx, sz);
    if (!b.nodes.has(key(cx, cz))) return -1;
    const level = Math.floor(b.level);
    const far = Math.max(Math.abs(b.px - sx), Math.abs(b.pz - sz)) > 2;
    return level - this.height(sx, sz) >= (far ? 1.5 : LAKE_MIN) ? level : -1;
  }

  private near(qx: number, qz: number): { segs: Seg[]; lakes: Lake[] } {
    const k = key(qx, qz);
    let v = this.sc.get(k);
    if (v) return v;
    const segs: Seg[] = [], lakes: Lake[] = [];
    const R = this.scale.cells ?? 2;
    for (let cz = qz - R; cz <= qz + R; cz++) for (let cx = qx - R; cx <= qx + R; cx++) {
      if (this.down(cx, cz) === OCEAN) continue;
      const ax = this.nodeX(cx, cz), az = this.nodeZ(cx, cz);
      const lv = this.lakeAt(cx, cz);
      if (lv > 0) { lakes.push({ x: ax, z: az, level: lv, r: this.scale.node * 0.78 }); continue; }
      let d = this.eff(cx, cz);
      let mx: number, mz: number;
      if (d === -3) {
        const b = this.basin(cx, cz);
        mx = b.px; mz = b.pz;
        if (Math.max(Math.abs(mx - cx), Math.abs(mz - cz)) > 2) continue;
      } else if (d < 0) continue;
      else { mx = cx + N8[d][0]; mz = cz + N8[d][1]; }
      const a = this.acc(cx, cz);
      if (a < this.scale.minAcc) continue;
      const md = this.down(mx, mz);
      const sa = this.surf(cx, cz);
      const ll = this.lakeAt(mx, mz);
      const sb = Math.min(sa, md === OCEAN ? SEA_LEVEL : ll > 0 ? ll : this.surf(mx, mz));
      const wa = this.width(a);
      const wb = md === OCEAN ? wa * 1.6 : Math.max(wa, this.width(this.acc(mx, mz)));
      const bx = this.nodeX(mx, mz), bz = this.nodeZ(mx, mz);
      const mh = hash2(Math.min(ax, bx) * 31 + Math.max(az, bz), Math.max(ax, bx) * 17 + Math.min(az, bz), this.seed ^ 0x3ea1);
      const len = Math.hypot(bx - ax, bz - az);
      const m1 = ((mh & 255) / 255 - 0.5) * Math.min(44, len * 0.42), m2 = (((mh >>> 8) & 255) / 255 - 0.5) * Math.min(14, len * 0.12);
      segs.push({ ax, az, bx, bz, sa, sb, wa, wb, fall: md !== OCEAN && sa - sb >= FALL_DROP, delta: false, m1, m2 });
      if (md === OCEAN && a >= this.scale.deltaAcc) {
        let extra = 0;
        for (let i = 0; i < 8 && extra < 2; i++) {
          if (i === d) continue;
          const ox = cx + N8[i][0], oz = cz + N8[i][1];
          if (this.down(ox, oz) !== OCEAN) continue;
          segs.push({ ax, az, bx: this.nodeX(ox, oz), bz: this.nodeZ(ox, oz), sa, sb: SEA_LEVEL, wa: wa * 0.55, wb: wa * 0.9, fall: false, delta: true, m1: (i & 1 ? 1 : -1) * 10, m2: 0 });
          extra++;
        }
      }
    }
    v = { segs, lakes };
    if (this.sc.size > 1024) this.sc.clear();
    this.sc.set(k, v);
    return v;
  }

  sample(x: number, z: number): StreamSample {
    const { segs, lakes } = this.near(Math.floor(x / this.scale.node), Math.floor(z / this.scale.node));
    const out: StreamSample = { water: -1, cap: Infinity, raise: -Infinity, river: 0, wide: false, delta: false, dir: null };
    let bestD = Infinity;
    for (const s of segs) {
      const ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez, L = Math.sqrt(L2);
      const raw = ((x - s.ax) * ex + (z - s.az) * ez) / L2;
      const t = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      const perp = ((x - s.ax) * -ez + (z - s.az) * ex) / L;
      const off = s.m1 * Math.sin(Math.PI * t) + s.m2 * Math.sin(3 * Math.PI * t);
      const along = (raw - t) * L;
      const d = Math.sqrt(along * along + (perp - off) * (perp - off));
      const hw = (s.wa + (s.wb - s.wa) * t) * 0.5;
      const valley = this.scale.valley + hw * 0.8, bank = s.fall ? 0 : this.scale.bank ?? 0;
      if (d >= Math.max(hw + valley, bank)) continue;
      const S = s.fall ? (t < 0.5 ? s.sa : s.sb) : s.sa + (s.sb - s.sa) * t;
      const ws = Math.floor(S);
      if (d < hw) {
        const depth = Math.min(this.scale.maxDepth, 1 + hw * 0.35);
        const bed = S - Math.max(1, depth * Math.sqrt(1 - (d / hw) * (d / hw)));
        out.cap = Math.min(out.cap, Math.floor(bed));
        if (ws > out.water) out.water = ws;
        out.river = 1;
        if (hw >= 1.5) out.wide = true;
        if (s.delta) out.delta = true;
        if (d < bestD) {
          bestD = d;
          const k = (s.m1 * Math.PI * Math.cos(Math.PI * t) + s.m2 * 3 * Math.PI * Math.cos(3 * Math.PI * t)) / L;
          const dx = ex / L - (ez / L) * k, dz = ez / L + (ex / L) * k, dl = Math.hypot(dx, dz);
          out.dir = [dx / dl, dz / dl];
        }
      } else if (d >= hw + valley) {
        const e = d - hw - valley, tail = this.scale.bankTail ?? bank, k = d > tail ? (d - tail) / (bank - tail) : 0;
        out.cap = Math.min(out.cap, Math.floor(ws + valley * 0.7 + e * (this.scale.bankSlope ?? 1) + k * k * 600));
      } else {
        out.cap = Math.min(out.cap, Math.floor(ws + (d - hw) * 0.7));
        if (d < hw + 2.5) out.raise = Math.max(out.raise, ws);
        out.river = Math.max(out.river, 0.5 * (1 - (d - hw) / valley));
      }
    }
    let lakeIn = -1, lakeRim = -Infinity;
    for (const l of lakes) {
      const d = Math.hypot(x - l.x, z - l.z);
      if (d >= l.r) continue;
      if (d < l.r * 0.8) lakeIn = Math.max(lakeIn, l.level);
      else lakeRim = Math.max(lakeRim, l.level);
    }
    if (lakeIn > 0) { if (lakeIn > out.water) out.water = lakeIn; out.river = Math.max(out.river, 0.6); out.lake = true; }
    else if (lakeRim > out.raise) out.raise = lakeRim;
    return out;
  }
}
