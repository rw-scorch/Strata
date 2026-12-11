import { SEA_LEVEL } from '../../core/constants';
import { B, tix, sp, SPECIES, X, XV } from '../../core/blocks';
import type { WorldGenerator, Column } from '../../core/worldgen/WorldGenerator';
import { hash2 } from '../../core/rng';

export interface LodTileReq { x0: number; z0: number; size: number; n: number }
export interface LodTileMesh { pos: Float32Array; col: Uint8Array; idx: Uint32Array | Uint16Array; quads: number }

const LEAF_TINT: Record<number, [number, number, number] | null> = { 0: null, 1: [128, 167, 85], 2: [97, 153, 97], 3: null, 4: null, 5: null };
const TREE_CELL = (b: string) => (b === 'jungle' || b === 'forest' || b === 'birch_forest' || b === 'taiga' || b === 'dark_forest' || b === 'old_growth_taiga' ? 4 : b === 'savanna' || b === 'cherry_grove' ? 7 : b === 'mangrove_swamp' ? 5 : b === 'mushroom_fields' || b === 'ice_spikes' ? 9 : 6);

const CANOPY: Record<string, [number, number]> = {
  forest: [16, 0], birch_forest: [15, 1], dark_forest: [16, 9], dappled_forest: [12, 1], tower_karst: [18, 6], pillar_forest: [14, 2], taiga: [26, 2], old_growth_taiga: [36, 7], jungle: [30, 6], swamp: [10, 5], mangrove_swamp: [9, 11],
};

export class LodMesher {
  surf = new Map<string, { h: Uint16Array; id: Uint16Array }>();

  constructor(private gen: WorldGenerator, private colors: Uint8Array) {}

  private blockColor(id: number, col: Column, out: number[]): void {
    id = tix(id);
    const c = this.colors;
    let r = c[id * 4], g = c[id * 4 + 1], b = c[id * 4 + 2];
    const tint = c[id * 4 + 3];
    if (tint === 1) { r = r * col.biome.grass[0] / 255; g = g * col.biome.grass[1] / 255; b = b * col.biome.grass[2] / 255; }
    else if (tint === 2) { r = r * col.biome.foliage[0] / 255; g = g * col.biome.foliage[1] / 255; b = b * col.biome.foliage[2] / 255; }
    else if (tint === 3) { r = r * 128 / 255; g = g * 167 / 255; b = b * 85 / 255; }
    else if (tint === 4) { r = r * 97 / 255; g = g * 153 / 255; b = b * 97 / 255; }
    out[0] = r; out[1] = g; out[2] = b;
  }

  private canopy(cols: Column[], i: number, j: number, W: number, wx: number, wz: number): { top: number; kind: number } | null {
    const col = cols[j * W + i];
    const ok = (c: Column | undefined) => !!c && c.height > SEA_LEVEL && c.height <= 290 && !(c.water !== undefined && c.water > c.height) && !!CANOPY[c.biome.id];
    if (!ok(col)) return null;
    const c = CANOPY[col.biome.id];
    let n = 0, m = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= W || jj >= W) continue; m++; if (ok(cols[jj * W + ii])) n++; }
    const edge = n / Math.max(1, m);
    const vary = 0.75 + ((hash2(wx >> 2, wz >> 2, this.gen.seed ^ 0xca70) & 255) / 255) * 0.4;
    const lift = Math.round(c[0] * vary * (edge * edge));
    return lift >= 3 ? { top: col.height + lift, kind: c[1] } : null;
  }

  private tree(wx: number, wz: number, col: Column): { top: number; kind: number } | null {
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
        if (t && t.kind !== 4) return { top: col.height + t.height + 1, kind: t.kind };
      }
    }
    return null;
  }

  build(req: LodTileReq): LodTileMesh {
    const { x0, z0, size, n } = req;
    const s = size / n;
    const W = n + 2;
    const H = new Float32Array(W * W);
    const C = new Uint8Array(W * W * 3);
    const WT = new Uint8Array(W * W);
    const cols: Column[] = new Array(W * W);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const wx = Math.floor(x0 + (i - 1 + 0.5) * s), wz = Math.floor(z0 + (j - 1 + 0.5) * s);
      cols[j * W + i] = this.gen.column(wx, wz);
    }
    const rgb = [0, 0, 0];
    const leaves = [0, 0, 0];
    this.blockColor(B.OAK_LEAVES, cols[0], leaves);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const col = cols[k];
      const wx = Math.floor(x0 + (i - 1 + 0.5) * s), wz = Math.floor(z0 + (j - 1 + 0.5) * s);
      const h = col.height;
      let slope = 0;
      if (i > 0) slope = Math.max(slope, Math.abs(cols[k - 1].height - h));
      if (i < W - 1) slope = Math.max(slope, Math.abs(cols[k + 1].height - h));
      if (j > 0) slope = Math.max(slope, Math.abs(cols[k - W].height - h));
      if (j < W - 1) slope = Math.max(slope, Math.abs(cols[k + W].height - h));
      slope /= Math.max(1, s / 2);
      let top = h + 1;
      const sc = this.surf.get(`${wx >> 4},${wz >> 4}`);
      const si = (wz & 15) * 16 + (wx & 15);
      if (sc && sc.id[si]) {
        const bid = sc.id[si];
        top = sc.h[si] + 1;
        this.blockColor(bid, col, rgb);
        if (bid === B.WATER) {
          WT[k] = 1;
          const w = col.biome.water;
          rgb[0] *= 0.8; rgb[1] *= 0.8; rgb[2] *= 0.8;
          rgb[0] = rgb[0] * w[0] / 255; rgb[1] = rgb[1] * w[1] / 255; rgb[2] = rgb[2] * w[2] / 255;
        } else if (bid === B.OAK_LEAVES || bid === B.BIRCH_LEAVES || bid === B.SPRUCE_LEAVES || bid === B.JUNGLE_LEAVES) {
          const lt = LEAF_TINT[bid === B.BIRCH_LEAVES ? 1 : bid === B.SPRUCE_LEAVES ? 2 : 0];
          if (lt && this.colors[bid * 4 + 3] === 0) { rgb[0] = rgb[0] * lt[0] / 255; rgb[1] = rgb[1] * lt[1] / 255; rgb[2] = rgb[2] * lt[2] / 255; }
        }
      } else if (h < SEA_LEVEL) {
        top = SEA_LEVEL + 1;
        if (col.biome.cold) this.blockColor(B.ICE, col, rgb);
        else {
          this.blockColor(B.WATER, col, rgb);
          WT[k] = 1;
          const w = col.biome.water;
          const depth = Math.min(1, (SEA_LEVEL - h) / 14);
          const f = 0.95 - depth * 0.33;
          rgb[0] = rgb[0] * w[0] / 255 * f; rgb[1] = rgb[1] * w[1] / 255 * f; rgb[2] = rgb[2] * w[2] / 255 * f;
        }
      } else {
        const t = this.gen.real ? this.canopy(cols, i, j, W, wx, wz) : this.tree(wx, wz, col);
        if (t) {
          top = t.top;
          const lid = t.kind === 1 ? B.BIRCH_LEAVES : t.kind === 2 || t.kind === 7 ? B.SPRUCE_LEAVES : t.kind === 3 || t.kind === 6 ? B.JUNGLE_LEAVES : t.kind === 8 ? sp(B.OAK_LEAVES, SPECIES.ACACIA) : t.kind === 9 ? sp(B.OAK_LEAVES, SPECIES.DARK_OAK) : t.kind === 10 ? sp(B.OAK_LEAVES, SPECIES.CHERRY) : t.kind === 11 ? sp(B.OAK_LEAVES, SPECIES.MANGROVE) : t.kind === 12 ? X(XV.RED_MUSHROOM_BLOCK) : t.kind === 13 ? B.PACKED_ICE : B.OAK_LEAVES;
          this.blockColor(lid, col, rgb);
          const lt = LEAF_TINT[t.kind];
          if (lt && this.colors[lid * 4 + 3] === 0) { rgb[0] = rgb[0] * lt[0] / 255; rgb[1] = rgb[1] * lt[1] / 255; rgb[2] = rgb[2] * lt[2] / 255; }
        } else {
          const [tb] = this.gen.surface(col, wx, wz, slope);
          this.blockColor(tb, col, rgb);
        }
      }
      H[k] = top;
      C[k * 3] = Math.max(0, Math.min(255, rgb[0])); C[k * 3 + 1] = Math.max(0, Math.min(255, rgb[1])); C[k * 3 + 2] = Math.max(0, Math.min(255, rgb[2]));
    }
    const pos: number[] = [], colr: number[] = [];
    let quads = 0;
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, k: number, shade: number) => {
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      const r = C[k * 3], g = C[k * 3 + 1], b = C[k * 3 + 2], sh = Math.round(shade * 255);
      for (let v = 0; v < 4; v++) colr.push(r, g, b, sh);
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
      quad(xa, y, za, xa, y, zb, xb, y, zb, xb, y, za, k, WT[k] ? 0.97 : 1);
    }
    const skirt = Math.max(2, s * 2);
    const lowOf = (k: number, nk: number, edge: boolean) => { let lo = H[nk]; if (edge) lo = Math.min(lo, H[k]) - skirt; return lo; };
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
            if (!same(k, k2) || lowOf(k2, k2 + dk, edge) !== lo) break;
            len++;
          }
          const xa = (i - 1) * s, za = (j - 1) * s;
          if (dk === 1) { const x = xa + s, zb = za + len * s; quad(x, y, za, x, y, zb, x, lo, zb, x, lo, za, k, 0.8); }
          else if (dk === -1) { const zb = za + len * s; quad(xa, y, zb, xa, y, za, xa, lo, za, xa, lo, zb, k, 0.8); }
          else if (dk === W) { const z = za + s, xb = xa + len * s; quad(xb, y, z, xa, y, z, xa, lo, z, xb, lo, z, k, 0.62); }
          else { const xb = xa + len * s; quad(xa, y, za, xb, y, za, xb, lo, za, xa, lo, za, k, 0.62); }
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
