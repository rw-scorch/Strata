import { BLOCKS, COLORS, COLOR_RGB, ID_LIMIT, LIGHT_FILTER, LIGHT_EMIT, STAINED_PANE_BASE, bid, emitOf, stainedGlassId } from '../core/blocks';
import type { BlockArray } from '../core/chunk';

export const VOL_X = 64, VOL_Y = 48, VOL_Z = 64, VOL_N = VOL_X * VOL_Y * VOL_Z;
export type RawChunk = (cx: number, cz: number) => BlockArray | null;

const WARM = 0xffd6a0;
const RULES: [RegExp, number][] = [
  [/lamp|lantern$|^lantern|candle|jack/, WARM], [/soul/, 0x5adcff], [/redstone|repeater|comparator/, 0xff4632], [/lava|fire|campfire|magma|furnace|smoker/, 0xff8c3c],
  [/sea_lantern|conduit|beacon/, 0xbeebff], [/end_rod/, 0xf5ebff], [/portal|crying|amethyst|anchor|dragon/, 0xaf5aff],
  [/glow_lichen|sea_pickle/, 0x96ebc8], [/verdant/, 0xbeffaa], [/pearlescent/, 0xffbeeb], [/ochre/, 0xffeb96],
  [/sculk/, 0x3cc8dc], [/ender_chest|enchant/, 0x6ec8b4], [/glowstone|shroomlight/, 0xffdc82], [/ice_crystal|frost|icicle/, 0xaadcff],
];

const EMIT_RGB = new Uint32Array(ID_LIMIT);
const GLASS_RGB = new Uint32Array(ID_LIMIT);
const MAYBE_EMIT = new Uint8Array(ID_LIMIT);
let ready = false;
function init(): void {
  if (ready) return;
  ready = true;
  for (let id = 0; id < ID_LIMIT; id++) {
    const b = BLOCKS[id];
    if (!b) continue;
    let col = WARM;
    for (const [re, c] of RULES) if (re.test(b.key)) { col = c; break; }
    if (/^soul_lantern|soul_torch|soul_fire|soul_campfire/.test(b.key)) col = 0x5adcff;
    EMIT_RGB[id] = col;
    if (LIGHT_EMIT[id] > 0 || emitOf(id) > 0 || /bulb|anchor|campfire|candle|lamp|furnace|smoker/.test(b.key)) MAYBE_EMIT[id] = 1;
  }
  COLORS.forEach((c, i) => {
    const rgb = COLOR_RGB[c], k = 1.6, soft = (v: number) => Math.min(255, Math.round(255 * 0.15 + Math.min(255, v * k) * 0.85));
    const t = (soft((rgb >> 16) & 255) << 16) | (soft((rgb >> 8) & 255) << 8) | soft(rgb & 255);
    GLASS_RGB[stainedGlassId(c)] = t;
    GLASS_RGB[STAINED_PANE_BASE + i] = t;
  });
}

export function emitColor(v: number): number { init(); return emitOf(v) > 0 ? EMIT_RGB[bid(v)] : 0; }
export function glassTint(id: number): number { init(); return GLASS_RGB[id]; }

const DIRS = [1, -1, VOL_X, -VOL_X, VOL_X * VOL_Y, -VOL_X * VOL_Y];

export class LightVolume {
  ox = 0; oy = 0; oz = 0;
  readonly block = new Uint8Array(VOL_N * 4);
  readonly sky = new Uint8Array(VOL_N * 4);
  emitters = 0;
  tinted = 0;
  bounced = 0;
  private solid = new Uint8Array(VOL_N);
  private glass = new Uint32Array(VOL_N);
  private lr = new Uint8Array(VOL_N);
  private lg = new Uint8Array(VOL_N);
  private lb = new Uint8Array(VOL_N);
  private queue = new Int32Array(VOL_N);
  private queued = new Uint8Array(VOL_N);
  private seen = new Uint8Array(VOL_N);
  private seeds = new Int32Array(4096);
  private seedCols = new Uint32Array(4096);
  private qcol = new Uint32Array(VOL_N);
  private ids = new Uint16Array(VOL_N);
  albedo: Uint8Array | null = null;

  private at(x: number, y: number, z: number): number {
    const lx = x - this.ox, ly = y - this.oy, lz = z - this.oz;
    if (lx < 0 || ly < 0 || lz < 0 || lx >= VOL_X || ly >= VOL_Y || lz >= VOL_Z) return -1;
    return (lz * VOL_Y + ly) * VOL_X + lx;
  }

  blockAt(x: number, y: number, z: number): [number, number, number] { const i = this.at(x, y, z); return i < 0 ? [0, 0, 0] : [this.block[i * 4], this.block[i * 4 + 1], this.block[i * 4 + 2]]; }
  skyAt(x: number, y: number, z: number): [number, number, number] { const i = this.at(x, y, z); return i < 0 ? [255, 255, 255] : [this.sky[i * 4], this.sky[i * 4 + 1], this.sky[i * 4 + 2]]; }

  compute(raw: RawChunk, cx: number, cy: number, cz: number, sun: [number, number, number] = [0, 1, 0]): void {
    init();
    const ox = (this.ox = Math.floor(cx) - VOL_X / 2), oy = (this.oy = Math.floor(cy) - VOL_Y / 2), oz = (this.oz = Math.floor(cz) - VOL_Z / 2);
    const { solid, glass, lr, lg, lb, queue, queued } = this;
    solid.fill(0); glass.fill(0); lr.fill(0); lg.fill(0); lb.fill(0); queued.fill(0);
    let ns = 0, qh = 0, qt = 0, qn = 0;
    const push = (i: number) => { if (queued[i]) return; queued[i] = 1; queue[qt] = i; qt = (qt + 1) % VOL_N; qn++; };
    for (let ccz = oz >> 4; ccz <= (oz + VOL_Z - 1) >> 4; ccz++) for (let ccx = ox >> 4; ccx <= (ox + VOL_X - 1) >> 4; ccx++) {
      const a = raw(ccx, ccz);
      if (!a || !a.length) continue;
      const x0 = Math.max(ox, ccx * 16), x1 = Math.min(ox + VOL_X, ccx * 16 + 16), z0 = Math.max(oz, ccz * 16), z1 = Math.min(oz + VOL_Z, ccz * 16 + 16);
      const top = a.length >> 8;
      for (let y = Math.max(0, oy); y < Math.min(top, oy + VOL_Y); y++) for (let z = z0; z < z1; z++) {
        let src = (y * 16 + (z & 15)) * 16 + (x0 & 15), i = ((z - oz) * VOL_Y + (y - oy)) * VOL_X + (x0 - ox);
        for (let x = x0; x < x1; x++, src++, i++) {
          const v = a[src];
          if (!v) continue;
          const id = bid(v);
          if (GLASS_RGB[id]) glass[i] = GLASS_RGB[id];
          else if (LIGHT_FILTER[id] >= 15) { solid[i] = 1; this.ids[i] = id; }
          if (MAYBE_EMIT[id]) {
            const lv = emitOf(v);
            if (lv > 0) {
              const c = EMIT_RGB[id], s = (lv * 16) / 255;
              lr[i] = ((c >> 16) & 255) * s; lg[i] = ((c >> 8) & 255) * s; lb[i] = (c & 255) * s;
              push(i); ns++;
            }
          }
        }
      }
    }
    this.emitters = ns;
    const XY = VOL_X * VOL_Y;
    while (qn > 0) {
      const i = queue[qh]; qh = (qh + 1) % VOL_N; qn--; queued[i] = 0;
      const r = lr[i], g = lg[i], b = lb[i], m = r > g ? (r > b ? r : b) : g > b ? g : b;
      if (m <= 16) continue;
      const k = (m - 16) / m;
      const x = i % VOL_X, y = ((i / VOL_X) | 0) % VOL_Y, z = (i / XY) | 0;
      for (let d = 0; d < 6; d++) {
        if ((d === 0 && x === VOL_X - 1) || (d === 1 && x === 0) || (d === 2 && y === VOL_Y - 1) || (d === 3 && y === 0) || (d === 4 && z === VOL_Z - 1) || (d === 5 && z === 0)) continue;
        const n = i + DIRS[d];
        if (solid[n]) continue;
        let nr = r * k, ng = g * k, nb = b * k;
        const t = glass[n];
        if (t) { nr = (nr * ((t >> 16) & 255)) / 255; ng = (ng * ((t >> 8) & 255)) / 255; nb = (nb * (t & 255)) / 255; }
        const ir = nr | 0, ig = ng | 0, ib = nb | 0;
        let ch = false;
        if (ir > lr[n]) { lr[n] = ir; ch = true; }
        if (ig > lg[n]) { lg[n] = ig; ch = true; }
        if (ib > lb[n]) { lb[n] = ib; ch = true; }
        if (ch) push(n);
      }
    }
    const out = this.block, K = 255 / 240;
    for (let i = 0, o = 0; i < VOL_N; i++, o += 4) { out[o] = Math.min(255, lr[i] * K); out[o + 1] = Math.min(255, lg[i] * K); out[o + 2] = Math.min(255, lb[i] * K); out[o + 3] = 255; }
    this.skyTint(sun[0], sun[1], sun[2]);
  }

  private skyTint(sx: number, sy: number, sz: number): void {
    const { solid, glass, sky, queue, seen } = this;
    sky.fill(255);
    seen.fill(0);
    let seeds = this.seeds, cols = this.seedCols, ns = 0;
    const seed = (i: number, rgb: number) => {
      if (ns === seeds.length) { const n = new Int32Array(ns * 2); n.set(seeds); seeds = this.seeds = n; const c = new Uint32Array(ns * 2); c.set(cols); cols = this.seedCols = c; }
      seeds[ns] = i; cols[ns++] = rgb;
    };
    const dir = [sx, sy, sz], dims = [VOL_X, VOL_Y, VOL_Z], stride = [1, VOL_X, VOL_X * VOL_Y];
    const ax = Math.abs(sx), ay = Math.abs(sy), az = Math.abs(sz);
    const major = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2, u = (major + 1) % 3, w = (major + 2) % 3;
    const M = dims[major], sgn = dir[major] >= 0 ? 1 : -1, len = Math.abs(dir[major]) || 1;
    const ku = dir[u] / len, kw = dir[w] / len;
    const albedo = this.albedo;
    let tinted = 0;
    for (let L = 0; L < M; L++) {
      const m = sgn > 0 ? M - 1 - L : L;
      const du = Math.round(L * ku) - Math.round((L - 1) * ku), dw = Math.round(L * kw) - Math.round((L - 1) * kw);
      for (let b = 0; b < dims[w]; b++) for (let a = 0; a < dims[u]; a++) {
        const i = m * stride[major] + a * stride[u] + b * stride[w];
        let r = 255, g = 255, bl = 255, j = -1;
        if (L > 0) {
          const sa = a + du, sb = b + dw;
          if (sa >= 0 && sa < dims[u] && sb >= 0 && sb < dims[w]) {
            j = (m + sgn) * stride[major] + sa * stride[u] + sb * stride[w];
            if (!seen[j]) continue;
            r = sky[j * 4]; g = sky[j * 4 + 1]; bl = sky[j * 4 + 2];
          }
        }
        if (solid[i]) {
          if (albedo && j >= 0) {
            const id = this.ids[i], cr = albedo[id * 4], cg = albedo[id * 4 + 1], cb = albedo[id * 4 + 2], mx = Math.max(cr, cg, cb), mn = Math.min(cr, cg, cb);
            if (mx - mn > 48 && mx > 60) { const k = (0.3 * 255) / mx; seed(j, ((255 * 0.7 + cr * k) << 16) | ((255 * 0.7 + cg * k) << 8) | (255 * 0.7 + cb * k)); }
          }
          continue;
        }
        const t = glass[i];
        if (t) { r = (r * ((t >> 16) & 255)) / 255; g = (g * ((t >> 8) & 255)) / 255; bl = (bl * (t & 255)) / 255; }
        seen[i] = 1;
        if (r < 250 || g < 250 || bl < 250) { sky[i * 4] = r; sky[i * 4 + 1] = g; sky[i * 4 + 2] = bl; seed(i, (r << 16) | (g << 8) | bl); tinted++; }
      }
    }
    this.tinted = tinted;
    this.bounced = ns - tinted;
    if (!ns) return;
    const XY = VOL_X * VOL_Y, qc = this.qcol, depth = this.lr, open = this.lg;
    open.fill(0);
    for (let z = 0; z < VOL_Z; z++) for (let x = 0; x < VOL_X; x++) for (let y = VOL_Y - 1; y >= 0; y--) {
      const i = (z * VOL_Y + y) * VOL_X + x;
      if (solid[i] || glass[i]) break;
      open[i] = 1;
    }
    let qh = 0, qt = 0;
    for (let s = 0; s < ns && qt < VOL_N; s++) { queue[qt] = seeds[s]; qc[qt++] = cols[s]; depth[seeds[s]] = 0; }
    while (qh < qt) {
      const i = queue[qh], c = qc[qh++], dp = depth[i];
      if (dp >= 12) continue;
      const x = i % VOL_X, y = ((i / VOL_X) | 0) % VOL_Y, z = (i / XY) | 0;
      const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
      for (let d = 0; d < 6; d++) {
        if ((d === 0 && x === VOL_X - 1) || (d === 1 && x === 0) || (d === 2 && y === VOL_Y - 1) || (d === 3 && y === 0) || (d === 4 && z === VOL_Z - 1) || (d === 5 && z === 0)) continue;
        const n = i + DIRS[d];
        if (solid[n] || seen[n] || open[n] || qt >= VOL_N) continue;
        seen[n] = 1;
        let nr = r + (255 - r) * 0.12, ng = g + (255 - g) * 0.12, nb = b + (255 - b) * 0.12;
        const t = glass[n];
        if (t) { nr = (nr * ((t >> 16) & 255)) / 255; ng = (ng * ((t >> 8) & 255)) / 255; nb = (nb * (t & 255)) / 255; }
        sky[n * 4] = nr; sky[n * 4 + 1] = ng; sky[n * 4 + 2] = nb;
        depth[n] = dp + 1;
        queue[qt] = n; qc[qt++] = ((nr | 0) << 16) | ((ng | 0) << 8) | (nb | 0);
      }
    }
  }
}
