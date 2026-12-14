import { SEA_LEVEL } from '../../core/constants';
import { B, tix, sp, SPECIES, X, XV, ID_LIMIT } from '../../core/blocks';
import type { WorldGenerator, Column } from '../../core/worldgen/WorldGenerator';
import { hash2 } from '../../core/rng';

export interface LodTileReq { x0: number; z0: number; size: number; n: number }
export interface LodTileMesh { pos: Float32Array; col: Uint8Array; idx: Uint32Array | Uint16Array; quads: number }

const LEAF_TINT: Record<number, [number, number, number] | null> = { 0: null, 1: [128, 167, 85], 2: [97, 153, 97], 3: null, 4: null, 5: null };
const TREE_CELL = (b: string) => (b === 'jungle' || b === 'forest' || b === 'birch_forest' || b === 'taiga' || b === 'dark_forest' || b === 'old_growth_taiga' ? 4 : b === 'savanna' || b === 'cherry_grove' ? 7 : b === 'mangrove_swamp' ? 5 : b === 'mushroom_fields' || b === 'ice_spikes' ? 9 : 6);

const CANOPY: Record<string, [number, number]> = {
  forest: [16, 0], birch_forest: [15, 1], dark_forest: [16, 9], dappled_forest: [12, 1], tower_karst: [18, 6], pillar_forest: [14, 2], taiga: [26, 2], old_growth_taiga: [36, 7], jungle: [30, 6], swamp: [10, 5], mangrove_swamp: [9, 11],
};

const DEEP = -1e6;
const MAX_BANDS = 6;
const shadeAt = (depth: number) => 1 - 0.4 * Math.min(1, Math.max(0, depth) / 40);

export class LodMesher {
  surf = new Map<string, { h: Uint16Array; id: Uint16Array }>();
  private sideAt: number;

  constructor(private gen: WorldGenerator, private colors: Uint8Array) {
    this.sideAt = colors.length >= ID_LIMIT * 8 ? ID_LIMIT * 4 : 0;
  }

  private blockColor(id: number, col: Column, out: number[], side = false): void {
    id = tix(id);
    const c = this.colors, o = (side ? this.sideAt : 0) + id * 4;
    let r = c[o] ?? 0, g = c[o + 1] ?? 0, b = c[o + 2] ?? 0;
    const tint = c[id * 4 + 3];
    if (tint === 1 && !(side && this.sideAt)) { r = r * col.biome.grass[0] / 255; g = g * col.biome.grass[1] / 255; b = b * col.biome.grass[2] / 255; }
    else if (tint === 2) { r = r * col.biome.foliage[0] / 255; g = g * col.biome.foliage[1] / 255; b = b * col.biome.foliage[2] / 255; }
    else if (tint === 3) { r = r * 128 / 255; g = g * 167 / 255; b = b * 85 / 255; }
    else if (tint === 4) { r = r * 97 / 255; g = g * 153 / 255; b = b * 97 / 255; }
    out[0] = r; out[1] = g; out[2] = b;
  }

  private canopy(G: Float32Array, cols: Column[], i: number, j: number, W: number, wx: number, wz: number): { top: number; kind: number } | null {
    const k0 = j * W + i, col = cols[k0];
    const ok = (k: number) => { const c = cols[k]; return !!c && G[k] > SEA_LEVEL && G[k] <= 290 && !(c.water !== undefined && c.water > c.height) && !!CANOPY[c.biome.id]; };
    if (!ok(k0)) return null;
    const c = CANOPY[col.biome.id];
    let n = 0, m = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= W) continue; m++; if (ok(jj * W + ii)) n++; }
    const edge = n / Math.max(1, m);
    const vary = 0.75 + ((hash2(wx >> 2, wz >> 2, this.gen.seed ^ 0xca70) & 255) / 255) * 0.4;
    const lift = Math.round(c[0] * vary * (edge * edge));
    return lift >= 3 ? { top: G[k0] + lift, kind: c[1] } : null;
  }

  private tree(wx: number, wz: number, col: Column, ground: number): { top: number; kind: number } | null {
    const b = col.biome.id;
    if (col.height <= SEA_LEVEL || col.height > (this.gen.real ? 290 : 125)) return null;
    if (this.gen.real) {
      for (let gz = Math.floor((wz - 3) / 7); gz <= Math.floor((wz + 3) / 7); gz++) for (let gx = Math.floor((wx - 3) / 7); gx <= Math.floor((wx + 3) / 7); gx++) {
        const t = this.gen.tallTree(gx, gz);
        if (t && Math.abs(t.wx - wx) <= 3 && Math.abs(t.wz - wz) <= 3) return { top: t.col.height + t.height + 1, kind: t.kind };
      }
    }
    const cell = TREE_CELL(b);
    const gen = this.gen as unknown as { treeAt(x: number, z: number, c: Column): { kind: number; height: number } | null };
    for (let gz = Math.floor((wz - 2) / cell); gz <= Math.floor((wz + 2) / cell); gz++) {
      for (let gx = Math.floor((wx - 2) / cell); gx <= Math.floor((wx + 2) / cell); gx++) {
        const hh = hash2(gx, gz, this.gen.seed ^ 0x7ee5);
        const jx = gx * cell + (hh % cell), jz = gz * cell + ((hh >>> 8) % cell);
        if (Math.abs(jx - wx) > 2 || Math.abs(jz - wz) > 2) continue;
        const t = gen.treeAt(jx, jz, col);
        if (t && t.kind !== 4) return { top: ground + t.height + 1, kind: t.kind };
      }
    }
    return null;
  }

  build(req: LodTileReq): LodTileMesh {
    const { x0, z0, size, n } = req;
    const s = size / n;
    const W = n + 2;
    const m = s >= 16 ? 3 : s >= 4 ? 2 : 1;
    const H = new Float32Array(W * W);
    const G = new Float32Array(W * W);
    const C = new Uint8Array(W * W * 3);
    const WT = new Uint8Array(W * W);
    const RX = new Int32Array(W * W), RZ = new Int32Array(W * W);
    const cols: Column[] = new Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, bx = x0 + (i - 1) * s, bz = z0 + (j - 1) * s;
      if (m === 1) {
        const wx = Math.floor(bx + 0.5 * s), wz = Math.floor(bz + 0.5 * s), c = this.gen.column(wx, wz);
        cols[k] = c; RX[k] = wx; RZ[k] = wz; G[k] = c.height; WT[k] = c.height < SEA_LEVEL ? 1 : 0;
        continue;
      }
      const pts: [number, number, Column][] = [];
      let wet = 0, landSum = 0, allSum = 0;
      for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) {
        const wx = Math.floor(bx + ((a + 0.5) * s) / m), wz = Math.floor(bz + ((b + 0.5) * s) / m), c = this.gen.column(wx, wz);
        pts.push([wx, wz, c]);
        allSum += c.height;
        if (c.height < SEA_LEVEL) wet++; else landSum += c.height;
      }
      const isWet = wet * 2 > pts.length;
      const target = isWet ? allSum / pts.length : landSum / (pts.length - wet);
      let best = pts[0], gap = Infinity;
      for (const p of pts) {
        if (!isWet && p[2].height < SEA_LEVEL) continue;
        const d = Math.abs(p[2].height - target);
        if (d < gap) { gap = d; best = p; }
      }
      cols[k] = best[2]; RX[k] = best[0]; RZ[k] = best[1];
      WT[k] = isWet ? 1 : 0;
      G[k] = isWet ? Math.round(target) : Math.max(SEA_LEVEL, Math.round(target));
    }
    const BN = new Uint8Array(W * W);
    const BC = new Uint8Array(W * W * MAX_BANDS * 3);
    const BB = new Float32Array(W * W * MAX_BANDS);
    const band = (k: number, c: number[], bottom: number) => {
      const r = Math.max(0, Math.min(255, Math.round(c[0]))), g = Math.max(0, Math.min(255, Math.round(c[1]))), b = Math.max(0, Math.min(255, Math.round(c[2])));
      const nb = BN[k], o = k * MAX_BANDS;
      if (nb && BC[(o + nb - 1) * 3] === r && BC[(o + nb - 1) * 3 + 1] === g && BC[(o + nb - 1) * 3 + 2] === b) { BB[o + nb - 1] = bottom; return; }
      if (nb >= MAX_BANDS) { BB[o + nb - 1] = bottom; return; }
      BC[(o + nb) * 3] = r; BC[(o + nb) * 3 + 1] = g; BC[(o + nb) * 3 + 2] = b;
      BB[o + nb] = bottom;
      BN[k] = nb + 1;
    };
    const tmp = [0, 0, 0], tmp2 = [0, 0, 0];
    const ground = (k: number, top: number, col: Column, wx: number, wz: number, slope: number, first: number | null) => {
      const [tb, filler, depth] = this.gen.surface(col, wx, wz, slope);
      this.blockColor(first ?? tb, col, tmp, true);
      band(k, tmp, top - 1);
      if (depth > 1) { this.blockColor(filler, col, tmp, true); band(k, tmp, top - depth); }
      const b = col.biome.id;
      if (b === 'desert' || b === 'beach') { this.blockColor(B.SANDSTONE, col, tmp, true); band(k, tmp, top - depth - (b === 'desert' ? 4 : 2)); }
      this.blockColor(b === 'badlands' ? B.TERRACOTTA : B.STONE, col, tmp, true);
      band(k, tmp, DEEP);
    };
    const under = (k: number, leaf: number[], col: Column, bottom: number) => {
      this.blockColor(B.OAK_LOG, col, tmp2, true);
      band(k, [(leaf[0] + tmp2[0]) * 0.28, (leaf[1] + tmp2[1]) * 0.28, (leaf[2] + tmp2[2]) * 0.28], bottom);
    };
    const rgb = [0, 0, 0];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const col = cols[k];
      const wx = Math.floor(x0 + (i - 1 + 0.5) * s), wz = Math.floor(z0 + (j - 1 + 0.5) * s);
      const h = G[k];
      let slope = 0;
      if (i > 0) slope = Math.max(slope, Math.abs(G[k - 1] - h));
      if (i < W - 1) slope = Math.max(slope, Math.abs(G[k + 1] - h));
      if (j > 0) slope = Math.max(slope, Math.abs(G[k - W] - h));
      if (j < W - 1) slope = Math.max(slope, Math.abs(G[k + W] - h));
      slope /= Math.max(1, s / 2);
      let top = h + 1;
      const sc = this.surf.get(`${wx >> 4},${wz >> 4}`);
      const si = (wz & 15) * 16 + (wx & 15);
      if (sc && sc.id[si]) {
        const bid = sc.id[si];
        top = sc.h[si] + 1;
        WT[k] = 0;
        this.blockColor(bid, col, rgb);
        if (bid === B.WATER) {
          WT[k] = 1;
          const w = col.biome.water;
          rgb[0] *= 0.8; rgb[1] *= 0.8; rgb[2] *= 0.8;
          rgb[0] = rgb[0] * w[0] / 255; rgb[1] = rgb[1] * w[1] / 255; rgb[2] = rgb[2] * w[2] / 255;
          band(k, rgb, DEEP);
        } else {
          const leafy = bid === B.OAK_LEAVES || bid === B.BIRCH_LEAVES || bid === B.SPRUCE_LEAVES || bid === B.JUNGLE_LEAVES;
          if (leafy) {
            const lt = LEAF_TINT[bid === B.BIRCH_LEAVES ? 1 : bid === B.SPRUCE_LEAVES ? 2 : 0];
            if (lt && this.colors[bid * 4 + 3] === 0) { rgb[0] = rgb[0] * lt[0] / 255; rgb[1] = rgb[1] * lt[1] / 255; rgb[2] = rgb[2] * lt[2] / 255; }
          }
          const gTop = h + 1;
          if (top > gTop + 1) {
            const crown = Math.min(top - gTop, 4);
            if (leafy) band(k, rgb, top - crown); else { this.blockColor(bid, col, tmp, true); band(k, tmp, top - crown); }
            if (leafy) under(k, rgb, col, gTop); else band(k, [tmp[0] * 0.62, tmp[1] * 0.62, tmp[2] * 0.62], gTop);
            ground(k, gTop, col, RX[k], RZ[k], slope, null);
          } else ground(k, top, col, RX[k], RZ[k], slope, bid);
        }
      } else if (WT[k]) {
        top = SEA_LEVEL + 1;
        if (col.biome.cold) {
          WT[k] = 0;
          this.blockColor(B.ICE, col, rgb);
          band(k, rgb, top - 1);
          this.blockColor(B.WATER, col, tmp);
          const w = col.biome.water;
          band(k, [tmp[0] * w[0] / 255 * 0.7, tmp[1] * w[1] / 255 * 0.7, tmp[2] * w[2] / 255 * 0.7], DEEP);
        } else {
          this.blockColor(B.WATER, col, rgb);
          const w = col.biome.water;
          const depth = Math.min(1, (SEA_LEVEL - h) / 14);
          const f = 0.95 - depth * 0.33;
          rgb[0] = rgb[0] * w[0] / 255 * f; rgb[1] = rgb[1] * w[1] / 255 * f; rgb[2] = rgb[2] * w[2] / 255 * f;
          band(k, rgb, DEEP);
        }
      } else {
        const t = this.gen.real ? this.canopy(G, cols, i, j, W, wx, wz) : this.tree(RX[k], RZ[k], col, h);
        if (t) {
          top = t.top;
          const lid = t.kind === 1 ? B.BIRCH_LEAVES : t.kind === 2 || t.kind === 7 ? B.SPRUCE_LEAVES : t.kind === 3 || t.kind === 6 ? B.JUNGLE_LEAVES : t.kind === 8 ? sp(B.OAK_LEAVES, SPECIES.ACACIA) : t.kind === 9 ? sp(B.OAK_LEAVES, SPECIES.DARK_OAK) : t.kind === 10 ? sp(B.OAK_LEAVES, SPECIES.CHERRY) : t.kind === 11 ? sp(B.OAK_LEAVES, SPECIES.MANGROVE) : t.kind === 12 ? X(XV.RED_MUSHROOM_BLOCK) : t.kind === 13 ? B.PACKED_ICE : B.OAK_LEAVES;
          this.blockColor(lid, col, rgb);
          const lt = LEAF_TINT[t.kind];
          if (lt && this.colors[lid * 4 + 3] === 0) { rgb[0] = rgb[0] * lt[0] / 255; rgb[1] = rgb[1] * lt[1] / 255; rgb[2] = rgb[2] * lt[2] / 255; }
          const gTop = h + 1, tall = top - gTop;
          if (t.kind === 13) band(k, rgb, gTop);
          else {
            band(k, rgb, top - Math.min(tall, Math.max(3, Math.round(tall * 0.45))));
            if (t.kind === 12) { this.blockColor(X(XV.MUSHROOM_STEM), col, tmp, true); band(k, tmp, gTop); }
            else under(k, rgb, col, gTop);
          }
          ground(k, gTop, col, RX[k], RZ[k], slope, null);
        } else {
          const [tb] = this.gen.surface(col, RX[k], RZ[k], slope);
          this.blockColor(tb, col, rgb);
          ground(k, top, col, RX[k], RZ[k], slope, null);
        }
      }
      H[k] = top;
      C[k * 3] = Math.max(0, Math.min(255, rgb[0])); C[k * 3 + 1] = Math.max(0, Math.min(255, rgb[1])); C[k * 3 + 2] = Math.max(0, Math.min(255, rgb[2]));
    }
    const SIG = new Int32Array(W * W);
    for (let k = 0; k < W * W; k++) {
      let hs = 2166136261 | 0;
      const o = k * MAX_BANDS;
      for (let b = 0; b < BN[k]; b++) {
        hs = Math.imul(hs ^ (BC[(o + b) * 3] | (BC[(o + b) * 3 + 1] << 8) | (BC[(o + b) * 3 + 2] << 16)), 16777619);
        hs = Math.imul(hs ^ Math.round(BB[o + b] * 4), 16777619);
      }
      SIG[k] = hs;
    }
    const pos: number[] = [], colr: number[] = [];
    let quads = 0;
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, r: number, g: number, b: number, shade: number, fa = 1, fb = 1) => {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      const sh = Math.round(shade * 255);
      const ra = Math.round(r * fa), ga = Math.round(g * fa), ba = Math.round(b * fa), rb = Math.round(r * fb), gb = Math.round(g * fb), bb = Math.round(b * fb);
      colr.push(ra, ga, ba, sh, ra, ga, ba, sh, rb, gb, bb, sh, rb, gb, bb, sh);
      quads++;
    };
    const same = (a: number, b: number) => H[a] === H[b] && C[a * 3] === C[b * 3] && C[a * 3 + 1] === C[b * 3 + 1] && C[a * 3 + 2] === C[b * 3 + 2];
    const used = new Uint8Array(W * W);
    for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
      const k = j * W + i;
      if (used[k]) continue;
      let w = 1;
      while (i + w <= n && !used[k + w] && same(k, k + w)) w++;
      let d = 1;
      grow: while (j + d <= n) {
        for (let q = 0; q < w; q++) { const o = k + d * W + q; if (used[o] || !same(k, o)) break grow; }
        d++;
      }
      for (let dj = 0; dj < d; dj++) for (let q = 0; q < w; q++) used[k + dj * W + q] = 1;
      const xa = (i - 1) * s, xb = (i - 1 + w) * s, za = (j - 1) * s, zb = (j - 1 + d) * s, y = H[k];
      quad(xa, y, za, xa, y, zb, xb, y, zb, xb, y, za, C[k * 3], C[k * 3 + 1], C[k * 3 + 2], WT[k] ? 0.97 : 1);
    }
    const skirt = Math.max(2, s * 2);
    const lowOf = (k: number, nk: number, edge: boolean) => { let lo = H[nk]; if (edge) lo = Math.min(lo, H[k]) - skirt; return lo; };
    const wall = (k: number, lo: number, emit: (hi: number, low: number, r: number, g: number, b: number, fa: number, fb: number) => void) => {
      const y = H[k], o = k * MAX_BANDS;
      let upper = y;
      for (let b = 0; b < BN[k] && upper > lo; b++) {
        const bottom = b === BN[k] - 1 ? DEEP : BB[o + b];
        const hi = upper, low = Math.max(lo, bottom);
        if (hi > low) emit(hi, low, BC[(o + b) * 3], BC[(o + b) * 3 + 1], BC[(o + b) * 3 + 2], shadeAt(y - hi), shadeAt(y - low));
        upper = bottom;
      }
    };
    for (const [dk, horiz] of [[1, false], [-1, false], [W, true], [-W, true]] as [number, boolean][]) {
      for (let a0 = 1; a0 <= n; a0++) {
        for (let b0 = 1; b0 <= n;) {
          const i = horiz ? b0 : a0, j = horiz ? a0 : b0;
          const k = j * W + i;
          const edge = dk === 1 ? i === n : dk === -1 ? i === 1 : dk === W ? j === n : j === 1;
          const lo = lowOf(k, k + dk, edge), y = H[k];
          if (lo >= y) { b0++; continue; }
          let len = 1;
          const stepK = horiz ? 1 : W;
          while (b0 + len <= n) {
            const k2 = k + len * stepK;
            if (!same(k, k2) || SIG[k2] !== SIG[k] || lowOf(k2, k2 + dk, edge) !== lo) break;
            len++;
          }
          const xa = (i - 1) * s, za = (j - 1) * s;
          if (dk === 1) { const x = xa + s, zb = za + len * s; wall(k, lo, (hi, low, r, g, b, fa, fb) => quad(x, hi, za, x, hi, zb, x, low, zb, x, low, za, r, g, b, 0.8, fa, fb)); }
          else if (dk === -1) { const zb = za + len * s; wall(k, lo, (hi, low, r, g, b, fa, fb) => quad(xa, hi, zb, xa, hi, za, xa, low, za, xa, low, zb, r, g, b, 0.8, fa, fb)); }
          else if (dk === W) { const z = za + s, xb = xa + len * s; wall(k, lo, (hi, low, r, g, b, fa, fb) => quad(xb, hi, z, xa, hi, z, xa, low, z, xb, low, z, r, g, b, 0.62, fa, fb)); }
          else { const xb = xa + len * s; wall(k, lo, (hi, low, r, g, b, fa, fb) => quad(xa, hi, za, xb, hi, za, xb, low, za, xa, low, za, r, g, b, 0.62, fa, fb)); }
          b0 += len;
        }
      }
    }
    const nv = quads * 4;
    const idx = nv > 65535 ? new Uint32Array(quads * 6) : new Uint16Array(quads * 6);
    for (let q = 0; q < quads; q++) {
      const b = q * 4, o = q * 6;
      idx[o] = b; idx[o + 1] = b + 1; idx[o + 2] = b + 2; idx[o + 3] = b; idx[o + 4] = b + 2; idx[o + 5] = b + 3;
    }
    return { pos: Float32Array.from(pos), col: Uint8Array.from(colr), idx, quads };
  }
}
