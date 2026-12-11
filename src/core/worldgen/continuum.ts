import { Simplex, smoothstep, lerp } from '../noise';
import { mix32 } from '../rng';
import { SEA_LEVEL } from '../constants';
import { crest, ridged, uWall, smin } from './relief';
import type { BiomeId } from './biomes';

export interface Climate { t: number; h: number; c: number; e: number; w: number; pv: number; d: number }

export type Range = readonly [number, number];
export interface BiomeCell { id: BiomeId; t: Range; h: Range; c: Range; e: Range; pv: Range; w: Range }

const ANY: Range = [-9, 9];
export const T_BANDS = [-0.45, -0.15, 0.2, 0.55] as const;
export const H_BANDS = [-0.35, -0.1, 0.1, 0.3] as const;
export const C_DEEP = -0.45, C_OCEAN = -0.19, C_COAST = -0.11, C_MUSHROOM = -1.18;
export const E_MOUNTAIN = -0.35, E_FLAT = 0.45;
export const PV_VALLEY = -0.75, PV_LOW = -0.2, PV_PEAK = 0.4;

const T: Range[] = [[-9, T_BANDS[0]], [T_BANDS[0], T_BANDS[1]], [T_BANDS[1], T_BANDS[2]], [T_BANDS[2], T_BANDS[3]], [T_BANDS[3], 9]];
const H: Range[] = [[-9, H_BANDS[0]], [H_BANDS[0], H_BANDS[1]], [H_BANDS[1], H_BANDS[2]], [H_BANDS[2], H_BANDS[3]], [H_BANDS[3], 9]];
const span = (a: Range, b: Range): Range => [a[0], b[1]];
const INLAND: Range = [C_COAST, 9];

const cell = (id: BiomeId, o: Partial<Omit<BiomeCell, 'id'>>): BiomeCell => ({ id, t: o.t ?? ANY, h: o.h ?? ANY, c: o.c ?? ANY, e: o.e ?? ANY, pv: o.pv ?? ANY, w: o.w ?? ANY });

const GRID: BiomeId[][] = [
  ['snowy_tundra', 'snowy_tundra', 'snowy_tundra', 'taiga', 'taiga'],
  ['plains', 'plains', 'forest', 'taiga', 'old_growth_taiga'],
  ['plains', 'plains', 'forest', 'forest', 'dark_forest'],
  ['savanna', 'savanna', 'forest', 'jungle', 'jungle'],
  ['desert', 'desert', 'savanna', 'jungle', 'jungle'],
];

export const BIOME_TABLE: BiomeCell[] = [
  cell('mushroom_fields', { c: [-9, C_MUSHROOM] }),
  cell('deep_ocean', { c: [C_MUSHROOM, C_DEEP] }),
  cell('warm_ocean', { c: [C_DEEP, C_OCEAN], t: T[4] }),
  cell('ocean', { c: [C_DEEP, C_OCEAN] }),
  cell('snowy_tundra', { c: INLAND, pv: [-9, -0.9], t: T[0] }),
  cell('river', { c: INLAND, pv: [-9, -0.9] }),
  cell('snowy_tundra', { c: [C_OCEAN, C_COAST], t: T[0] }),
  cell('mountains', { c: [C_OCEAN, C_COAST], e: [-9, E_MOUNTAIN] }),
  cell('beach', { c: [C_OCEAN, C_COAST] }),
  cell('mangrove_swamp', { c: [C_COAST, 0.35], e: [E_FLAT, 9], t: span(T[3], T[4]), h: span(H[3], H[4]) }),
  cell('swamp', { c: [C_COAST, 0.35], e: [E_FLAT, 9], t: span(T[1], T[2]), h: span(H[3], H[4]) }),
  cell('snowy_mountains', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, 9], t: span(T[0], T[1]) }),
  cell('mountains', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_PEAK, 9] }),
  cell('cherry_grove', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, PV_PEAK], t: T[2], h: span(H[2], H[3]), w: [0.25, 9] }),
  cell('meadow', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, PV_PEAK], t: T[2], h: span(H[0], H[3]) }),
  cell('taiga', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, PV_PEAK], t: T[2] }),
  cell('badlands', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, PV_PEAK], t: T[4], h: span(H[0], H[1]) }),
  cell('savanna', { c: INLAND, e: [-9, E_MOUNTAIN], pv: [PV_LOW, PV_PEAK], t: span(T[3], T[4]) }),
  cell('badlands', { c: [0.05, 9], e: [E_MOUNTAIN, E_FLAT], pv: [PV_LOW, 9], t: T[4], h: span(H[0], H[1]) }),
  cell('ice_spikes', { c: INLAND, t: T[0], h: span(H[0], H[1]), w: [0.45, 9] }),
  cell('meadow', { c: INLAND, t: T[2], h: H[1], w: [0.55, 9] }),
  cell('dappled_forest', { c: INLAND, t: T[2], h: H[2], w: [0.45, 9] }),
  cell('birch_forest', { c: INLAND, t: T[2], h: H[3], w: [-9, 0] }),
  cell('birch_forest', { c: INLAND, t: T[1], h: H[2], w: [-9, -0.5] }),
  ...GRID.flatMap((row, ti) => row.map((id, hi) => cell(id, { c: INLAND, t: T[ti], h: H[hi] }))),
];

const gap = (v: number, r: Range): number => (v < r[0] ? r[0] - v : v > r[1] ? v - r[1] : 0);

export function pickBiome(cl: Climate, table: readonly BiomeCell[] = BIOME_TABLE): BiomeId {
  let best = table[0].id, bd = Infinity;
  for (const e of table) {
    const a = gap(cl.t, e.t), b = gap(cl.h, e.h), c = gap(cl.c, e.c), d = gap(cl.e, e.e), f = gap(cl.pv, e.pv), g = gap(cl.w, e.w);
    const dist = a * a + b * b + c * c + d * d + f * f + g * g;
    if (dist < bd) { bd = dist; best = e.id; if (dist === 0) break; }
  }
  return best;
}

export const HOT_BIOMES: ReadonlySet<BiomeId> = new Set<BiomeId>(['desert', 'jungle', 'savanna', 'badlands']);
export const SNOWY_BIOMES: ReadonlySet<BiomeId> = new Set<BiomeId>(['snowy_tundra', 'snowy_mountains', 'ice_spikes']);
export const DRY_BIOMES: ReadonlySet<BiomeId> = new Set<BiomeId>(['desert', 'badlands']);
export const WET_BIOMES: ReadonlySet<BiomeId> = new Set<BiomeId>(['jungle', 'swamp', 'mangrove_swamp']);

const BASE: [number, number][] = [[-1.5, -42], [C_MUSHROOM, -36], [C_DEEP, -24], [C_OCEAN, -9], [C_COAST, -1.5], [-0.05, 2], [0.1, 5], [0.3, 9], [0.6, 16], [1.2, 26]];

function spline(pts: [number, number][], v: number): number {
  if (v <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, av] = pts[i - 1], [b, bv] = pts[i]; return av + (bv - av) * smoothstep(0, 1, (v - a) / (b - a)); }
  return pts[pts.length - 1][1];
}

export class Continuum {
  private nT: Simplex; private nH: Simplex; private nC: Simplex; private nE: Simplex; private nW: Simplex;
  private nWarp: Simplex; private nD: Simplex; private nCrag: Simplex; private n3: Simplex; private n3b: Simplex; private nRid: Simplex;

  constructor(seed: number, private scale = 1) {
    let k = 0;
    const mk = () => new Simplex(mix32((seed ^ 0xc0471a) + 0x2545f49 * ++k));
    this.nT = mk(); this.nH = mk(); this.nC = mk(); this.nE = mk(); this.nW = mk();
    this.nWarp = mk(); this.nD = mk(); this.nCrag = mk(); this.n3 = mk(); this.n3b = mk(); this.nRid = mk();
  }

  climate(x: number, z: number, out: Climate = { t: 0, h: 0, c: 0, e: 0, w: 0, pv: 0, d: 0 }): Climate {
    const k = this.scale;
    const wx = x + this.nWarp.fbm2(x / 900, z / 900, 2) * 160, wz = z + this.nWarp.fbm2(z / 900 + 41.3, x / 900 - 17.9, 2) * 160;
    out.t = this.nT.fbm2(wx / (1500 * k), wz / (1500 * k), 3) * 2.1;
    out.h = this.nH.fbm2(wx / (1150 * k), wz / (1150 * k), 3) * 2.1;
    out.c = this.nC.fbm2(wx / 2100, wz / 2100, 4) * 2.2 + 0.18;
    out.e = this.nE.fbm2(wx / 1000, wz / 1000, 3) * 2.0;
    out.w = this.nW.fbm2(wx / 820, wz / 820, 3) * 2.2;
    out.pv = 1 - Math.abs(3 * Math.min(1, Math.abs(out.w)) - 2);
    out.d = this.nD.fbm2(x / 40, z / 40, 3);
    return out;
  }

  mountain(cl: Climate): number { return smoothstep(C_COAST, 0.15, cl.c) * (1 - smoothstep(-0.6, E_MOUNTAIN + 0.3, cl.e)); }

  hills(cl: Climate): number { return smoothstep(C_COAST, 0.15, cl.c) * smoothstep(-0.45, -0.1, cl.e) * (1 - smoothstep(0.3, 0.6, cl.e)); }

  valley(cl: Climate): number { return smoothstep(C_OCEAN, C_COAST + 0.06, cl.c) * smoothstep(-0.78, -0.95, cl.pv); }

  swampiness(cl: Climate): number { return smoothstep(C_COAST, 0.05, cl.c) * (1 - smoothstep(0.25, 0.45, cl.c)) * smoothstep(E_FLAT, E_FLAT + 0.15, cl.e) * smoothstep(H_BANDS[2], H_BANDS[2] + 0.12, cl.h); }

  height(cl: Climate, x: number, z: number, relief = false): number {
    let h = SEA_LEVEL + spline(BASE, cl.c) + cl.d * 2.5;
    if (cl.c < C_MUSHROOM) h = lerp(h, SEA_LEVEL + 3 + cl.d * 4, smoothstep(C_MUSHROOM, C_MUSHROOM - 0.08, cl.c));
    if (relief) return this.reliefHeight(cl, x, z, h);
    const m = this.mountain(cl);
    if (m > 0.001) {
      const lift = Math.max(0, (cl.pv + 1) / 2);
      const crag = Math.abs(this.nCrag.fbm2(x / 19, z / 19, 2));
      h += m * (14 + 185 * Math.pow(smoothstep(0, 1, lift), 1.6) + crag * 8 * lift);
    }
    const hl = this.hills(cl);
    if (hl > 0.001) h += hl * (cl.pv * 16 + 7);
    const sw = this.swampiness(cl);
    if (sw > 0.001) h = lerp(h, SEA_LEVEL + 0.6 + cl.d * 1.4, sw * 0.85);
    const v = this.valley(cl);
    if (v > 0.001) h = lerp(h, Math.min(h, SEA_LEVEL - 3.5 + cl.d * 1.5), smoothstep(0, 1, v));
    return h;
  }

  massR(cl: Climate): number { return smoothstep(C_COAST, 0.3, cl.c) * (1 - smoothstep(-0.8, 0.1, cl.e)); }

  private reliefHeight(cl: Climate, x: number, z: number, h0: number): number {
    let h = h0, up = 0;
    const mR = this.massR(cl);
    if (mR > 0.001) {
      const main = crest(this.nRid, x, z, 1 / 700, 12, 210), spur = crest(this.nRid, x + 733, z - 519, 1 / 290, 8, 100);
      const rise = Math.max(main, spur * 0.7) * (0.66 + 0.34 * this.nRid.fbm2(x / 500 + 50, z / 500, 2));
      const gully = ridged(this.nCrag, x, z, 1 / 70, 2, 0.5) - 0.45;
      up = mR * (46 + rise * 230 + gully * rise * 20);
      h += up;
    }
    const hl = this.hills(cl);
    if (hl > 0.001) h += hl * (cl.pv * 16 + 7);
    const sw = this.swampiness(cl);
    if (sw > 0.001) h = lerp(h, SEA_LEVEL + 0.6 + cl.d * 1.4, sw * 0.85);
    const vin = smoothstep(C_OCEAN, C_COAST + 0.06, cl.c);
    if (vin > 0.001) {
      const aw = Math.abs(cl.w), dv = Math.min(aw, Math.max(0, 1 - aw)) / W_SLOPE;
      const floor = lerp(SEA_LEVEL - 3.5 + cl.d * 1.5, h0 + up * 0.22, smoothstep(0.15, 0.6, mR));
      if (dv < 400) h = lerp(h, Math.min(h, Math.max(floor, smin(h, uWall(floor, dv, 6, 0.9 + 0.15 * mR), 6))), vin);
    }
    return h;
  }

  jag(cl: Climate): number {
    const lift = Math.max(0, (cl.pv + 1) / 2);
    const peaks = this.mountain(cl) * smoothstep(0.3, 0.75, lift);
    const arches = this.hills(cl) * smoothstep(0.55, 0.9, Math.min(1, Math.abs(cl.w))) * 0.8;
    return Math.min(1, Math.max(peaks, arches)) * (1 - this.valley(cl));
  }

  snowLine(t: number): number { return SEA_LEVEL + 70 + (t + 1) * 95; }

  shape(x: number, y: number, z: number): number {
    return this.n3.noise3(x / 36, y / 26, z / 36) * 0.82 + this.n3b.noise3(x / 17, y / 14, z / 17) * 0.18;
  }
}

export const JAG_FALL = 10;
export const JAG_AMP = 1.65;
export const JAG_REACH = Math.ceil(JAG_FALL * JAG_AMP) + 2;
export const JAG_RELIEF = 0.4;
const W_SLOPE = 0.005;
