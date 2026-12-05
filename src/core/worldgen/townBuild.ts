import { B, makeBlock, doorMeta, FACING_DIRS, concreteId, terracottaId, woolId, carpetId, stainedGlassId, GLASS_PANE, STAINED_PANE_BASE, NB, CB, shapeBlock, SHAPE_MATS, SLAB_TOP, STAIRS_UP, FENCE_BASE, GATE_BASE, LANTERN_HANGING, COLORS, sp, type DyeColor } from '../blocks';
import { Rng } from '../rng';
import type { LootKind } from './templates';

export interface Lot { ox: number; oz: number; ux: number; uz: number; vx: number; vz: number; y: number; w: number; d: number }
export interface BuildCtx {
  S: (x: number, y: number, z: number, v: number) => void;
  G: (x: number, y: number, z: number) => number;
  inChunk: (x: number, z: number) => boolean;
  chest: (x: number, y: number, z: number, loot: LootKind) => void;
  mob: (x: number, y: number, z: number, type: string) => void;
  crop: (k: number) => number;
}

export const mb = (id: number, meta = 0) => makeBlock(id, meta);
const AIR = 0;
const mi = (id: number) => Math.max(0, SHAPE_MATS.findIndex((m) => m.id === id));
export const slab = (id: number, top = false) => shapeBlock(mi(id), false, top ? SLAB_TOP : 0);
export const stair = (id: number, face: number, up = false) => shapeBlock(mi(id), true, ((face & 3) << 5) | (up ? STAIRS_UP : 0));
const pane = (c: DyeColor) => mb(STAINED_PANE_BASE + COLORS.indexOf(c));

export const WOODS = [
  { plank: B.OAK_PLANKS, log: B.OAK_LOG },
  { plank: B.BIRCH_PLANKS, log: B.BIRCH_LOG },
  { plank: B.SPRUCE_PLANKS, log: B.SPRUCE_LOG },
  { plank: B.JUNGLE_PLANKS, log: B.JUNGLE_LOG },
];

export class Plot {
  readonly u0: number;
  constructor(readonly lot: Lot, readonly c: BuildCtx) { this.u0 = -Math.floor(lot.w / 2); }
  xz(i: number, v: number): [number, number] {
    const u = i + this.u0, L = this.lot;
    return [L.ox + L.ux * u + L.vx * v, L.oz + L.uz * u + L.vz * v];
  }
  set(i: number, v: number, k: number, val: number): void {
    const [x, z] = this.xz(i, v);
    if (this.c.inChunk(x, z)) this.c.S(x, this.lot.y + k, z, val);
  }
  get(i: number, v: number, k: number): number {
    const [x, z] = this.xz(i, v);
    return this.c.inChunk(x, z) ? this.c.G(x, this.lot.y + k, z) : -1;
  }
  face(di: number, dv: number): number {
    const L = this.lot, wx = L.ux * di + L.vx * dv, wz = L.uz * di + L.vz * dv;
    return Math.max(0, FACING_DIRS.findIndex(([fx, fz]) => fx === wx && fz === wz));
  }
  chest(i: number, v: number, k: number, loot: LootKind, di = 0, dv = -1): void {
    this.set(i, v, k, mb(B.CHEST, this.face(di, dv)));
    const [x, z] = this.xz(i, v);
    if (this.c.inChunk(x, z)) this.c.chest(x, this.lot.y + k, z, loot);
  }
  mob(i: number, v: number, k: number, type: string): void {
    const [x, z] = this.xz(i, v);
    if (this.c.inChunk(x, z)) this.c.mob(x, this.lot.y + k, z, type);
  }
  box(i0: number, v0: number, i1: number, v1: number, k0: number, k1: number, val: number): void {
    for (let k = k0; k <= k1; k++) for (let v = v0; v <= v1; v++) for (let i = i0; i <= i1; i++) this.set(i, v, k, val);
  }
  door(i: number, v: number, k: number, di = 0, dv = -1): void {
    const f = this.face(di, dv);
    this.set(i, v, k, mb(B.OAK_DOOR, doorMeta(f, false, false)));
    this.set(i, v, k + 1, mb(B.OAK_DOOR, doorMeta(f, true, false)));
  }
}

export interface Room { i0: number; v0: number; i1: number; v1: number; k: number; h: number }

export class Spots {
  private used = new Set<string>();
  constructor(readonly r: Room, keep: [number, number][] = []) { for (const [i, v] of keep) this.used.add(`${i},${v}`); }
  free(i: number, v: number): boolean { const r = this.r; return i >= r.i0 && i <= r.i1 && v >= r.v0 && v <= r.v1 && !this.used.has(`${i},${v}`); }
  take(i: number, v: number): void { this.used.add(`${i},${v}`); }
  wall(rng: Rng, len = 1): { i: number; v: number; di: number; dv: number } | null {
    const r = this.r, out: { i: number; v: number; di: number; dv: number }[] = [];
    for (let i = r.i0; i <= r.i1; i++) { out.push({ i, v: r.v1, di: 0, dv: -1 }); out.push({ i, v: r.v0, di: 0, dv: 1 }); }
    for (let v = r.v0 + 1; v < r.v1; v++) { out.push({ i: r.i0, v, di: 1, dv: 0 }); out.push({ i: r.i1, v, di: -1, dv: 0 }); }
    for (let n = 0; n < 24 && out.length; n++) {
      const s = out[rng.int(out.length)];
      const ai = s.dv !== 0 ? 1 : 0, av = s.di !== 0 ? 1 : 0;
      let ok = true;
      for (let t = 0; t < len && ok; t++) ok = this.free(s.i + ai * t, s.v + av * t) && this.free(s.i + ai * t + s.di, s.v + av * t + s.dv);
      if (!ok) continue;
      for (let t = 0; t < len; t++) this.take(s.i + ai * t, s.v + av * t);
      return s;
    }
    return null;
  }
}

const RUGS: DyeColor[] = ['red', 'blue', 'green', 'gray', 'brown', 'cyan', 'light_gray', 'purple', 'orange', 'black', 'white', 'yellow'];
const BEDS: DyeColor[] = ['red', 'blue', 'green', 'light_blue', 'yellow', 'purple', 'pink', 'orange', 'cyan', 'lime', 'magenta', 'gray'];

export function rug(p: Plot, r: Room, rng: Rng, sp: Spots): void {
  if (r.i1 - r.i0 < 3 || r.v1 - r.v0 < 3) return;
  const c = carpetId(RUGS[rng.int(RUGS.length)]);
  for (let v = r.v0 + 1; v <= r.v1 - 1; v++) for (let i = r.i0 + 1; i <= r.i1 - 1; i++) if (sp.free(i, v) && p.get(i, v, r.k + 1) === 0) p.set(i, v, r.k + 1, mb(c));
}

export function plant(p: Plot, i: number, v: number, k: number): void {
  p.set(i, v, k, mb(CB.MOSS_BLOCK));
  p.set(i, v, k + 1, mb((i + v) & 1 ? CB.FLOWERING_AZALEA : CB.AZALEA));
}

export function hangLight(p: Plot, r: Room, rng: Rng): void {
  const i = (r.i0 + r.i1) >> 1, v = (r.v0 + r.v1) >> 1;
  if (rng.chance(0.6)) p.set(i, v, r.k + r.h, mb(B.LANTERN, LANTERN_HANGING));
}

function bedroom(p: Plot, r: Room, rng: Rng, wood: number): void {
  const sp = new Spots(r);
  const W = WOODS[wood];
  const s = sp.wall(rng);
  if (s) {
    sp.take(s.i + s.di, s.v + s.dv);
    p.set(s.i, s.v, r.k + 1, mb(B.WHITE_WOOL));
    p.set(s.i + s.di, s.v + s.dv, r.k + 1, mb(woolId(BEDS[rng.int(BEDS.length)])));
    const ns = s.dv !== 0 ? [s.i + 1, s.v] : [s.i, s.v + 1];
    if (sp.free(ns[0], ns[1])) { sp.take(ns[0], ns[1]); p.set(ns[0], ns[1], r.k + 1, mb(B.BARREL, p.face(s.di, s.dv))); if (rng.chance(0.7)) p.set(ns[0], ns[1], r.k + 2, mb(B.LANTERN)); }
  }
  const wd = sp.wall(rng);
  if (wd) { p.set(wd.i, wd.v, r.k + 1, mb(W.plank)); p.set(wd.i, wd.v, r.k + 2, mb(W.plank)); }
  if (rng.chance(0.5)) { const d = sp.wall(rng); if (d) { p.set(d.i, d.v, r.k + 1, slab(W.plank, true)); if (sp.free(d.i + d.di, d.v + d.dv)) { sp.take(d.i + d.di, d.v + d.dv); p.set(d.i + d.di, d.v + d.dv, r.k + 1, stair(W.plank, p.face(d.di, d.dv))); } } }
  if (rng.chance(0.4)) { const b = sp.wall(rng); if (b) { p.set(b.i, b.v, r.k + 1, mb(B.BOOKSHELF)); p.set(b.i, b.v, r.k + 2, mb(B.BOOKSHELF)); } }
  if (rng.chance(0.5)) { const c = sp.wall(rng); if (c) p.chest(c.i, c.v, r.k + 1, 'house', c.di, c.dv); }
  rug(p, r, rng, sp);
}

export type Fit = 'modern' | 'classic';

function living(p: Plot, r: Room, rng: Rng, wood: number, fit: Fit = 'modern'): void {
  const sp = new Spots(r);
  const W = WOODS[wood];
  const sofaMat = [B.OAK_PLANKS, B.SPRUCE_PLANKS, B.BIRCH_PLANKS][rng.int(3)];
  const len = Math.min(3, Math.max(2, Math.floor((Math.max(r.i1 - r.i0, r.v1 - r.v0) + 1) / 2)));
  const s = sp.wall(rng, len);
  if (s) {
    const ai = s.dv !== 0 ? 1 : 0, av = s.di !== 0 ? 1 : 0;
    for (let t = 0; t < len; t++) p.set(s.i + ai * t, s.v + av * t, r.k + 1, stair(sofaMat, p.face(-s.di, -s.dv)));
    const ti = s.i + s.di * 2 + ai * Math.floor(len / 2), tv = s.v + s.dv * 2 + av * Math.floor(len / 2);
    if (sp.free(ti, tv)) { sp.take(ti, tv); p.set(ti, tv, r.k + 1, slab(W.plank, true)); }
    const fi = s.i + s.di * 4 + ai * Math.floor(len / 2), fv = s.v + s.dv * 4 + av * Math.floor(len / 2);
    if (sp.free(fi, fv) && (fi === r.i0 || fi === r.i1 || fv === r.v0 || fv === r.v1)) { sp.take(fi, fv); p.set(fi, fv, r.k + 1, mb(B.BARREL, p.face(s.di, s.dv))); p.set(fi, fv, r.k + 2, fit === 'modern' ? mb(concreteId('black')) : mb(B.LANTERN)); }
  }
  for (let n = 0; n < 1 + rng.int(2); n++) { const b = sp.wall(rng); if (b) { p.set(b.i, b.v, r.k + 1, mb(B.BOOKSHELF)); if (rng.chance(0.6)) p.set(b.i, b.v, r.k + 2, mb(B.BOOKSHELF)); } }
  const pl = sp.wall(rng); if (pl) plant(p, pl.i, pl.v, r.k + 1);
  rug(p, r, rng, sp);
  hangLight(p, r, rng);
}

function kitchen(p: Plot, r: Room, rng: Rng, wood: number, fit: Fit = 'modern'): void {
  const sp = new Spots(r);
  const top = (fit === 'modern' ? [NB.SMOOTH_QUARTZ, B.SMOOTH_STONE, B.SPRUCE_PLANKS, B.OAK_PLANKS] : [B.SPRUCE_PLANKS, B.SMOOTH_STONE, B.BIRCH_PLANKS, B.OAK_PLANKS])[rng.int(4)];
  const len = Math.min(5, Math.max(3, r.i1 - r.i0));
  const s = sp.wall(rng, len) ?? sp.wall(rng, 3);
  if (s) {
    const ai = s.dv !== 0 ? 1 : 0, av = s.di !== 0 ? 1 : 0, n = s ? Math.min(len, 5) : 0;
    const items = [mb(B.SMOKER, p.face(-s.di, -s.dv)), mb(B.CAULDRON), slab(top, true), mb(B.BARREL, p.face(-s.di, -s.dv)), slab(top, true)];
    for (let t = n - 1; t > 0; t--) { const j = rng.int(t + 1); [items[t], items[j]] = [items[j], items[t]]; }
    for (let t = 0; t < n; t++) { if (!sp.free(s.i + ai * t, s.v + av * t) && t > 2) break; p.set(s.i + ai * t, s.v + av * t, r.k + 1, items[t] ?? slab(top, true)); }
  }
  const f = sp.wall(rng);
  if (f) { const box = fit === 'modern' ? mb(B.IRON_BLOCK) : mb(B.BARREL, p.face(f.di, f.dv)); p.set(f.i, f.v, r.k + 1, box); p.set(f.i, f.v, r.k + 2, box); }
  const ci = (r.i0 + r.i1) >> 1, cv = (r.v0 + r.v1) >> 1;
  if (r.i1 - r.i0 >= 4 && r.v1 - r.v0 >= 3 && sp.free(ci, cv)) {
    sp.take(ci, cv);
    p.set(ci, cv, r.k + 1, mb(FENCE_BASE));
    p.set(ci, cv, r.k + 2, mb(B.OAK_PRESSURE_PLATE));
    for (const [di, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sp.free(ci + di, cv + dv) && rng.chance(0.75)) { sp.take(ci + di, cv + dv); p.set(ci + di, cv + dv, r.k + 1, stair(WOODS[wood].plank, p.face(di, dv))); }
  }
  hangLight(p, r, rng);
}

function bathroom(p: Plot, r: Room, rng: Rng, fit: Fit = 'modern'): void {
  const sp = new Spots(r);
  for (let v = r.v0; v <= r.v1; v++) for (let i = r.i0; i <= r.i1; i++) { const c = rng.chance(0.5); p.set(i, v, r.k, mb(fit === 'modern' ? (c ? concreteId('white') : NB.SMOOTH_QUARTZ) : (c ? B.STONE_BRICKS : B.SMOOTH_STONE))); }
  const t = sp.wall(rng, 2); if (t) { const ai = t.dv !== 0 ? 1 : 0, av = t.di !== 0 ? 1 : 0; p.set(t.i, t.v, r.k + 1, mb(B.CAULDRON)); p.set(t.i + ai, t.v + av, r.k + 1, mb(B.CAULDRON)); }
  const s = sp.wall(rng); if (s) { p.set(s.i, s.v, r.k + 1, mb(B.CAULDRON)); if (fit === 'modern') p.set(s.i, s.v, r.k + 2, mb(GLASS_PANE)); }
}

export function home(p: Plot, r: Room, rng: Rng, mode: 'ground' | 'upper' | 'flat', fit: Fit = 'modern'): void {
  const wood = rng.int(WOODS.length);
  const wide = r.i1 - r.i0 >= r.v1 - r.v0;
  const span = wide ? r.i1 - r.i0 : r.v1 - r.v0;
  const wallMat = mb((fit === 'modern' ? [concreteId('white'), B.BIRCH_PLANKS, concreteId('light_gray'), B.OAK_PLANKS] : [terracottaId('white'), B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.OAK_PLANKS])[rng.int(4)]);
  if (span < 5) { if (mode === 'ground') living(p, r, rng, wood, fit); else bedroom(p, r, rng, wood); return; }
  const cut = (wide ? r.i0 : r.v0) + 2 + rng.int(Math.max(1, span - 4));
  const a: Room = wide ? { ...r, i1: cut - 1 } : { ...r, v1: cut - 1 };
  const b: Room = wide ? { ...r, i0: cut + 1 } : { ...r, v0: cut + 1 };
  const doorAt = wide ? r.v0 + rng.int(r.v1 - r.v0 + 1) : r.i0 + rng.int(r.i1 - r.i0 + 1);
  for (let t = wide ? r.v0 : r.i0; t <= (wide ? r.v1 : r.i1); t++) for (let k = 1; k <= r.h; k++) {
    const [i, v] = wide ? [cut, t] : [t, cut];
    p.set(i, v, r.k + k, t === doorAt && k <= 2 ? AIR : wallMat);
  }
  const liv = (pp: Plot, rr: Room, rg: Rng, wd: number) => living(pp, rr, rg, wd, fit);
  const kit = (pp: Plot, rr: Room, rg: Rng, wd: number) => kitchen(pp, rr, rg, wd, fit);
  const roles: ((p: Plot, r: Room, rng: Rng, wood: number) => void)[] =
    mode === 'ground' ? [liv, kit] : mode === 'upper' ? [bedroom, (pp, rr, rg) => (rr.i1 - rr.i0 <= 3 || rr.v1 - rr.v0 <= 3 ? bathroom(pp, rr, rg, fit) : bedroom(pp, rr, rg, wood))] : [rng.chance(0.5) ? liv : kit, bedroom];
  if (rng.chance(0.5)) roles.reverse();
  roles[0](p, a, rng, wood);
  roles[1](p, b, rng, wood);
}

export function office(p: Plot, r: Room, rng: Rng): void {
  const sp = new Spots(r);
  const desk = [B.BIRCH_PLANKS, B.SPRUCE_PLANKS, NB.SMOOTH_QUARTZ, B.OAK_PLANKS][rng.int(4)];
  const chair = [B.SPRUCE_PLANKS, B.OAK_PLANKS, B.BIRCH_PLANKS][rng.int(3)];
  const open = rng.chance(0.6);
  const carpet = carpetId((['gray', 'light_gray', 'blue', 'cyan', 'black'] as DyeColor[])[rng.int(5)]);
  if (rng.chance(0.7)) for (let v = r.v0; v <= r.v1; v++) for (let i = r.i0; i <= r.i1; i++) p.set(i, v, r.k + 1, mb(carpet));
  if (open) {
    for (let v = r.v0 + 2; v <= r.v1 - 1; v += 3) for (let i = r.i0 + 1; i <= r.i1 - 1; i += 2) {
      if (!sp.free(i, v) || !sp.free(i, v - 1) || rng.chance(0.1)) continue;
      sp.take(i, v); sp.take(i, v - 1);
      p.set(i, v, r.k + 1, slab(desk, true));
      if (rng.chance(0.8)) p.set(i, v, r.k + 2, pane('black'));
      p.set(i, v - 1, r.k + 1, stair(chair, p.face(0, -1)));
    }
  } else {
    const ci0 = r.i0 + 2, ci1 = r.i1 - 2, cv = (r.v0 + r.v1) >> 1;
    for (let i = ci0; i <= ci1; i++) {
      for (const dv of [-1, 0]) { sp.take(i, cv + dv); p.set(i, cv + dv, r.k + 1, slab(desk, true)); }
      for (const [dv, f] of [[-2, 1], [1, -1]] as [number, number][]) if (sp.free(i, cv + dv) && rng.chance(0.85)) { sp.take(i, cv + dv); p.set(i, cv + dv, r.k + 1, stair(chair, p.face(0, f))); }
    }
  }
  for (let n = 0; n < 2 + rng.int(3); n++) { const b = sp.wall(rng); if (!b) break; p.set(b.i, b.v, r.k + 1, rng.chance(0.5) ? mb(B.BOOKSHELF) : mb(B.BARREL, p.face(b.di, b.dv))); }
  for (let n = 0; n < 1 + rng.int(2); n++) { const pl = sp.wall(rng); if (pl) plant(p, pl.i, pl.v, r.k + 1); }
  if (rng.chance(0.5)) { const wc = sp.wall(rng); if (wc) { p.set(wc.i, wc.v, r.k + 1, mb(B.IRON_BLOCK)); p.set(wc.i, wc.v, r.k + 2, mb(stainedGlassId('light_blue'))); } }
  if (rng.chance(0.3)) { const c = sp.wall(rng); if (c) p.chest(c.i, c.v, r.k + 1, 'shop', c.di, c.dv); }
}

export function lobby(p: Plot, r: Room, rng: Rng, doorI: number): void {
  const sp = new Spots(r, [[doorI, r.v0], [doorI, r.v0 + 1]]);
  for (let v = r.v0; v <= r.v1; v++) for (let i = r.i0; i <= r.i1; i++) p.set(i, v, r.k, mb((i + v) & 1 ? NB.SMOOTH_QUARTZ : B.SMOOTH_STONE));
  const dv = r.v1 - 1;
  for (let i = doorI - 2; i <= doorI + 2; i++) if (sp.free(i, dv)) { sp.take(i, dv); p.set(i, dv, r.k + 1, slab(NB.SMOOTH_QUARTZ, true)); }
  if (sp.free(doorI, dv + 1)) p.set(doorI, dv + 1, r.k + 1, stair(B.SPRUCE_PLANKS, p.face(0, 1)));
  for (const i of [r.i0, r.i1]) for (const v of [r.v0 + 1, r.v1]) if (sp.free(i, v)) { sp.take(i, v); plant(p, i, v, r.k + 1); }
  const s = sp.wall(rng, 2);
  if (s) { const ai = s.dv !== 0 ? 1 : 0, av = s.di !== 0 ? 1 : 0; for (let t = 0; t < 2; t++) p.set(s.i + ai * t, s.v + av * t, r.k + 1, stair(B.OAK_PLANKS, p.face(-s.di, -s.dv))); }
  for (let v = r.v0; v < dv; v++) if (sp.free(doorI, v)) p.set(doorI, v, r.k + 1, mb(carpetId('red')));
}

export function shop(p: Plot, r: Room, rng: Rng, doorI: number): void {
  const sp = new Spots(r, [[doorI, r.v0], [doorI, r.v0 + 1]]);
  const kind = rng.int(5);
  const cv = r.v1 - 1;
  for (let i = r.i0; i <= r.i1; i++) if (i !== doorI && sp.free(i, cv) && Math.abs(i - doorI) <= 3) { sp.take(i, cv); p.set(i, cv, r.k + 1, slab(kind === 1 ? B.OAK_PLANKS : NB.SMOOTH_QUARTZ, true)); }
  if (kind === 0) {
    for (let v = r.v0 + 2; v < cv - 1; v += 2) for (let i = r.i0 + 1; i <= r.i1 - 1; i++) if (Math.abs(i - doorI) > 1 && sp.free(i, v)) { sp.take(i, v); p.set(i, v, r.k + 1, mb(B.BARREL, p.face(0, -1))); p.set(i, v, r.k + 2, mb([B.MELON, B.PUMPKIN, B.HAY_BLOCK][rng.int(3)])); }
  } else if (kind === 1) {
    for (let v = r.v0 + 2; v < cv - 1; v += 3) for (let i = r.i0 + 1; i <= r.i1 - 1; i += 3) {
      if (!sp.free(i, v) || Math.abs(i - doorI) < 1) continue;
      sp.take(i, v); p.set(i, v, r.k + 1, mb(FENCE_BASE)); p.set(i, v, r.k + 2, mb(B.OAK_PRESSURE_PLATE));
      for (const [di, dvv] of [[1, 0], [-1, 0]]) if (sp.free(i + di, v + dvv)) { sp.take(i + di, v + dvv); p.set(i + di, v + dvv, r.k + 1, stair(B.SPRUCE_PLANKS, p.face(di, dvv))); }
    }
    p.set(doorI + 1, cv, r.k + 2, mb(B.CAKE));
    const s = sp.wall(rng); if (s) p.set(s.i, s.v, r.k + 1, mb(B.SMOKER, p.face(s.di, s.dv)));
  } else if (kind === 2) {
    for (let v = r.v0 + 2; v < cv - 1; v += 2) for (let i = r.i0 + 1; i <= r.i1 - 1; i++) if (Math.abs(i - doorI) > 1 && sp.free(i, v)) { sp.take(i, v); p.set(i, v, r.k + 1, mb(B.BOOKSHELF)); p.set(i, v, r.k + 2, mb(B.BOOKSHELF)); }
    const l = sp.wall(rng); if (l) p.set(l.i, l.v, r.k + 1, mb(B.LECTERN, p.face(l.di, l.dv)));
  } else if (kind === 3) {
    for (let n = 0; n < 6; n++) { const s = sp.wall(rng); if (!s) break; p.set(s.i, s.v, r.k + 1, mb([B.ANVIL, B.GRINDSTONE, B.STONECUTTER, B.CHEST, B.SMITHING_TABLE, B.IRON_BLOCK][n], p.face(s.di, s.dv))); }
  } else {
    for (let v = r.v0 + 2; v < cv - 1; v += 2) for (let i = r.i0 + 1; i <= r.i1 - 1; i++) if (Math.abs(i - doorI) > 1 && sp.free(i, v)) { sp.take(i, v); p.set(i, v, r.k + 1, mb(FENCE_BASE)); p.set(i, v, r.k + 2, mb(woolId(BEDS[rng.int(BEDS.length)]))); }
  }
  for (let n = 0; n < 1 + rng.int(2); n++) { const pl = sp.wall(rng); if (pl) plant(p, pl.i, pl.v, r.k + 1); }
  const c = sp.wall(rng); if (c) p.chest(c.i, c.v, r.k + 1, 'shop', c.di, c.dv);
}

export function classroom(p: Plot, r: Room, rng: Rng): void {
  const sp = new Spots(r);
  const desk = [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS][rng.int(3)];
  for (let i = r.i0 + 2; i <= r.i1 - 2; i++) { p.set(i, r.v1 + 1, r.k + 2, mb(concreteId('black'))); p.set(i, r.v1 + 1, r.k + 3, mb(concreteId('black'))); }
  const td = (r.i0 + r.i1) >> 1;
  sp.take(td, r.v1 - 1); p.set(td, r.v1 - 1, r.k + 1, slab(desk, true));
  for (let v = r.v0 + 1; v <= r.v1 - 3; v += 2) for (let i = r.i0 + 1; i <= r.i1 - 1; i += 2) {
    if (!sp.free(i, v) || !sp.free(i, v + 1) || rng.chance(0.08)) continue;
    sp.take(i, v); sp.take(i, v + 1);
    p.set(i, v, r.k + 1, stair(desk, p.face(0, -1)));
    p.set(i, v + 1, r.k + 1, slab(desk, true));
  }
  for (let n = 0; n < 2; n++) { const b = sp.wall(rng); if (b) { p.set(b.i, b.v, r.k + 1, mb(B.BOOKSHELF)); p.set(b.i, b.v, r.k + 2, mb(B.BOOKSHELF)); } }
  const c = sp.wall(rng); if (c) p.chest(c.i, c.v, r.k + 1, 'school', c.di, c.dv);
  const pl = sp.wall(rng); if (pl) plant(p, pl.i, pl.v, r.k + 1);
}

export function shell(p: Plot, i0: number, v0: number, i1: number, v1: number, k0: number, h: number, wall: (i: number, v: number, k: number) => number, floor: number): void {
  for (let v = v0; v <= v1; v++) for (let i = i0; i <= i1; i++) {
    p.set(i, v, k0, floor);
    const edge = i === i0 || i === i1 || v === v0 || v === v1;
    for (let k = 1; k <= h; k++) p.set(i, v, k0 + k, edge ? wall(i, v, k) : AIR);
  }
}

export function ladder(p: Plot, i: number, v: number, k0: number, k1: number, di: number, dv: number): void {
  const f = p.face(di, dv);
  for (let k = k0; k <= k1; k++) p.set(i, v, k, mb(B.LADDER, f));
}

export function gable(p: Plot, i0: number, v0: number, i1: number, v1: number, k0: number, roof: number, wall: number): void {
  const depth = v1 - v0 + 1;
  for (let t = 0; t * 2 < depth + 1; t++) {
    const k = k0 + t, va = v0 - 1 + t, vb = v1 + 1 - t;
    for (let i = i0 - 1; i <= i1 + 1; i++) {
      if (va < vb) { p.set(i, va, k, stair(roof, p.face(0, 1))); p.set(i, vb, k, stair(roof, p.face(0, -1))); }
      else if (va === vb) p.set(i, va, k, slab(roof));
      if (i === i0 || i === i1) for (let v = va + 1; v < vb; v++) p.set(i, v, k, wall);
    }
    if (va >= vb) break;
  }
}

export interface TownPal { wall: number; trim: number; roof: number; floor: number; base: number; accent: number; path: number; glass: number }

export function buildHouse(p: Plot, rng: Rng, pal: TownPal): void {
  const L = p.lot, w = L.w, d = L.d;
  const garage = w >= 11 && rng.chance(0.65);
  const hw = garage ? w - 4 : w;
  const two = rng.chance(0.45);
  const H = 4;
  const colours = [pal.wall, mb(terracottaId('white')), mb(concreteId('light_gray')), mb(terracottaId('light_gray')), mb(concreteId('white')), mb(terracottaId('yellow'))];
  const wallB = colours[rng.int(colours.length)];
  const trim = rng.chance(0.5) ? pal.trim : mb(WOODS[rng.int(4)].log);
  const door = Math.floor(hw / 2);
  const storeys = two ? 2 : 1;
  for (let s = 0; s < storeys; s++) {
    shell(p, 0, 0, hw - 1, d - 1, s * H, H - 1, (i, v, k) => {
      const corner = (i === 0 || i === hw - 1) && (v === 0 || v === d - 1);
      if (corner) return trim;
      const winRow = k === 2 && ((v === 0 || v === d - 1) ? (i % 3 === 1) : (v % 3 === 1));
      return winRow ? mb(GLASS_PANE) : wallB;
    }, s === 0 ? pal.floor : pal.floor);
    if (s > 0) p.set(hw - 2, d - 2, s * H, AIR);
  }
  p.door(door, 0, 1);
  if (two) ladder(p, hw - 2, d - 2, 1, H, 0, 1);
  const top = storeys * H;
  if (rng.chance(0.55)) {
    for (let v = 0; v < d; v++) for (let i = 0; i < hw; i++) p.set(i, v, top, pal.floor);
    gable(p, 0, 0, hw - 1, d - 1, top, [B.SPRUCE_PLANKS, B.STONE_BRICKS, B.BRICKS, B.OAK_PLANKS][rng.int(4)], wallB);
    if (two) p.set(hw - 2, d - 2, top, pal.floor);
  } else {
    for (let v = 0; v < d; v++) for (let i = 0; i < hw; i++) p.set(i, v, top, pal.roof);
    for (let v = 0; v < d; v++) for (let i = 0; i < hw; i++) if (i === 0 || i === hw - 1 || v === 0 || v === d - 1) p.set(i, v, top + 1, pal.trim);
    p.set(hw >> 1, d >> 1, top, mb(NB.SEA_LANTERN));
  }
  if (garage) {
    shell(p, hw - 1, 0, w - 1, d - 1, 0, 3, (i, v) => ((i === w - 1 || i === hw - 1) && (v === 0 || v === d - 1) ? trim : wallB), mb(B.SMOOTH_STONE));
    for (let i = hw; i < w - 1; i++) { p.set(i, 0, 1, AIR); p.set(i, 0, 2, AIR); }
    for (let v = 0; v < d; v++) for (let i = hw - 1; i < w; i++) p.set(i, v, 4, pal.roof);
    p.set(hw - 1, (d >> 1), 1, AIR); p.set(hw - 1, (d >> 1), 2, AIR);
    if (rng.chance(0.6)) p.chest(w - 2, d - 2, 1, 'smith', -1, 0);
    p.set(w - 2, 1, 1, mb(B.WORKBENCH));
  }
  home(p, { i0: 1, v0: 1, i1: hw - 2, v1: d - 2, k: 0, h: H - 1 }, rng, two ? 'ground' : 'flat');
  if (two) home(p, { i0: 1, v0: 1, i1: hw - 2, v1: d - 2, k: H, h: H - 1 }, rng, 'upper');
  p.set(hw - 2, d - 2, 1, mb(B.LADDER, p.face(0, 1)));
}

export function buildTerrace(p: Plot, rng: Rng, pal: TownPal): void {
  const L = p.lot, units = Math.floor(L.w / 5), d = L.d;
  const storeys = 2 + rng.int(3);
  const H = 4;
  const PASTEL: DyeColor[] = ['light_blue', 'pink', 'yellow', 'white', 'lime', 'light_gray', 'orange', 'cyan'];
  for (let n = 0; n < units; n++) {
    const i0 = n * 5, i1 = i0 + 4;
    const colour = mb(rng.chance(0.6) ? concreteId(PASTEL[rng.int(PASTEL.length)]) : terracottaId(PASTEL[rng.int(PASTEL.length)]));
    const trim = rng.chance(0.5) ? mb(concreteId('white')) : mb(NB.SMOOTH_QUARTZ);
    for (let s = 0; s < storeys; s++) {
      shell(p, i0, 0, i1, d - 1, s * H, H - 1, (i, v, k) => {
        if (i === i0 || i === i1) return v === 0 || v === d - 1 ? trim : colour;
        return k === 2 && (i === i0 + 1 || i === i0 + 3) && (v === 0 || v === d - 1) ? mb(GLASS_PANE) : k === 3 && v === 0 ? trim : colour;
      }, pal.floor);
      if (s > 0) p.set(i1 - 1, d - 2, s * H, AIR);
      if (s > 0 && rng.chance(0.5)) { for (let i = i0 + 1; i <= i1 - 1; i++) { p.set(i, -1, s * H + 1, mb(GLASS_PANE)); p.set(i, -1, s * H + 2, mb(GLASS_PANE)); p.set(i, -1, s * H, colour); p.set(i, -1, s * H + 3, trim); } }
    }
    p.door(i0 + 2, 0, 1);
    ladder(p, i1 - 1, d - 2, 1, storeys * H - 1, 0, 1);
    for (let v = 0; v < d; v++) for (let i = i0; i <= i1; i++) { p.set(i, v, storeys * H, pal.roof); if (v === 0) p.set(i, v, storeys * H + 1, trim); }
    const urng = new Rng((rng.next() * 0x7fffffff) | 0);
    for (let s = 0; s < storeys; s++) home(p, { i0: i0 + 1, v0: 1, i1: i1 - 1, v1: d - 2, k: s * H, h: H - 1 }, urng, s === 0 ? 'ground' : 'upper');
    for (let s = 0; s < storeys; s++) p.set(i1 - 1, d - 2, s * H + 1, mb(B.LADDER, p.face(0, 1)));
  }
}

export function buildMidrise(p: Plot, rng: Rng, pal: TownPal, storeys: number): void {
  const L = p.lot, w = L.w, d = L.d, H = 4;
  const style = rng.int(3);
  const wallB = style === 0 ? mb(B.BRICKS) : style === 1 ? pal.wall : mb(terracottaId(['white', 'light_gray', 'brown'][rng.int(3)] as DyeColor));
  const trim = style === 0 ? mb(B.STONE_BRICKS) : pal.trim;
  const shopFront = rng.chance(0.75);
  for (let s = 0; s < storeys; s++) {
    shell(p, 0, 0, w - 1, d - 1, s * H, H - 1, (i, v, k) => {
      if ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) return trim;
      if (s === 0 && shopFront && v === 0) return k === 3 ? pal.accent : mb(GLASS_PANE);
      const win = (k === 2 || (k === 1 && style === 1)) && ((v === 0 || v === d - 1) ? i % 2 === 1 : v % 3 === 1);
      return win ? mb(GLASS_PANE) : k === 3 && style !== 1 ? trim : wallB;
    }, pal.floor);
    if (s > 0) p.set(w - 2, d - 2, s * H, AIR);
    if (s > 0 && style !== 0) for (let i = 1; i < w - 1; i++) if (i % 4 === 1) { p.set(i, -1, s * H, slab(B.SMOOTH_STONE, true)); p.set(i, -1, s * H + 1, mb(B.IRON_BARS)); }
  }
  const door = w >> 1;
  p.door(door, 0, 1);
  ladder(p, w - 2, d - 2, 1, storeys * H, 0, 1);
  const top = storeys * H;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) { p.set(i, v, top, pal.roof); if (i === 0 || i === w - 1 || v === 0 || v === d - 1) p.set(i, v, top + 1, trim); }
  p.set(w - 2, d - 2, top, AIR);
  if (rng.chance(0.5)) { p.box(2, d - 4, 3, d - 3, top + 1, top + 1, mb(B.IRON_BLOCK)); }
  for (let s = 0; s < storeys; s++) {
    const r: Room = { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: s * H, h: H - 1 };
    const fr = new Rng(((rng.next() * 0x7fffffff) | 0) ^ s);
    if (s === 0 && shopFront) shop(p, r, fr, door);
    else home(p, r, fr, 'flat');
    p.set(w - 2, d - 2, s * H + 1, mb(B.LADDER, p.face(0, 1)));
    if (s > 0) p.set(w - 2, d - 3, s * H + 1, AIR);
  }
}

export function buildTower(p: Plot, rng: Rng, pal: TownPal, storeys: number): void {
  const L = p.lot, w = L.w, d = L.d, H = 4;
  const style = rng.int(3);
  const glassC = (['light_blue', 'cyan', 'gray', 'black', 'blue', 'light_gray'] as DyeColor[])[rng.int(6)];
  const frame = style === 0 ? mb(concreteId((['gray', 'black', 'white', 'light_gray'] as DyeColor[])[rng.int(4)])) : style === 1 ? mb([B.STONE_BRICKS, B.SMOOTH_SANDSTONE, NB.SMOOTH_QUARTZ][rng.int(3)]) : mb(B.BRICKS);
  const glass = style === 0 ? pane(glassC) : mb(GLASS_PANE);
  const step = style === 1 && storeys > 12 ? Math.floor(storeys * (0.6 + rng.next() * 0.2)) : 999;
  const mixed = rng.chance(0.35);
  const doorI = w >> 1;
  let top = 0;
  for (let s = 0; s < storeys; s++) {
    const inset = s >= step ? 1 : 0;
    const i0 = inset, i1 = w - 1 - inset, v0 = inset, v1 = d - 1 - inset;
    shell(p, i0, v0, i1, v1, s * H, H - 1, (i, v, k) => {
      const corner = (i === i0 || i === i1) && (v === v0 || v === v1);
      if (corner) return frame;
      if (s === 0 && v === v0) return k === 3 ? frame : mb(GLASS_PANE);
      if (style === 0) return k === 3 ? frame : (v === v0 || v === v1 ? (i - i0) % 4 === 0 : (v - v0) % 4 === 0) ? frame : glass;
      if (style === 1) return k === 3 ? frame : ((v === v0 || v === v1 ? (i - i0) % 2 === 1 : (v - v0) % 2 === 1) && k >= 1 ? glass : frame);
      return k === 2 || k === 1 ? ((v === v0 || v === v1 ? (i - i0) % 3 !== 0 : (v - v0) % 3 !== 0) ? glass : frame) : frame;
    }, pal.floor);
    if (s >= step && s === step) for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) if (i === 0 || i === w - 1 || v === 0 || v === d - 1) { p.set(i, v, s * H, frame); p.set(i, v, s * H + 1, slab(B.SMOOTH_STONE)); }
    if (s > 0) p.set(i1 - 1, v1 - 1, s * H, AIR);
    top = (s + 1) * H;
  }
  p.door(doorI, 0, 1);
  if (w > 9) p.door(doorI - 1, 0, 1);
  const ins = storeys - 1 >= step ? 1 : 0;
  const ri0 = ins, ri1 = w - 1 - ins, rv0 = ins, rv1 = d - 1 - ins;
  ladder(p, ri1 - 1, rv1 - 1, 1, top, 0, 1);
  for (let v = rv0; v <= rv1; v++) for (let i = ri0; i <= ri1; i++) { p.set(i, v, top, pal.roof); if (i === ri0 || i === ri1 || v === rv0 || v === rv1) p.set(i, v, top + 1, frame); }
  p.set(ri1 - 1, rv1 - 1, top, AIR);
  if (storeys >= 20 && rng.chance(0.5)) {
    const ci = (ri0 + ri1) >> 1, cv = (rv0 + rv1) >> 1;
    for (let v = cv - 2; v <= cv + 2; v++) for (let i = ci - 2; i <= ci + 2; i++) p.set(i, v, top, mb(concreteId('gray')));
    for (const [i, v] of [[ci - 1, cv - 1], [ci - 1, cv], [ci - 1, cv + 1], [ci, cv], [ci + 1, cv - 1], [ci + 1, cv], [ci + 1, cv + 1]]) p.set(i, v, top, mb(concreteId('yellow')));
  } else if (style === 1 && storeys >= 16) {
    const ci = (ri0 + ri1) >> 1, cv = (rv0 + rv1) >> 1;
    p.box(ci - 1, cv - 1, ci + 1, cv + 1, top + 1, top + 3, frame);
    for (let k = top + 4; k < top + 4 + 6 + rng.int(6); k++) p.set(ci, cv, k, mb(B.IRON_BARS));
  } else {
    for (let n = 0; n < 2 + rng.int(3); n++) { const i = ri0 + 2 + rng.int(Math.max(1, ri1 - ri0 - 4)), v = rv0 + 2 + rng.int(Math.max(1, rv1 - rv0 - 4)); p.set(i, v, top + 1, mb(rng.chance(0.5) ? B.IRON_BLOCK : B.SMOOTH_STONE)); }
  }
  for (let s = 0; s < storeys; s++) {
    const inset = s >= step ? 1 : 0;
    const r: Room = { i0: 1 + inset, v0: 1 + inset, i1: w - 2 - inset, v1: d - 2 - inset, k: s * H, h: H - 1 };
    const fr = new Rng(((rng.next() * 0x7fffffff) | 0) ^ (s * 7919));
    if (s === 0) lobby(p, r, fr, doorI);
    else if (mixed && s > storeys / 2) home(p, r, fr, 'flat');
    else office(p, r, fr);
    p.set(r.i1, r.v1, s * H + 1, mb(B.LADDER, p.face(0, 1)));
    p.set(r.i1, r.v1, s * H + 2, mb(B.LADDER, p.face(0, 1)));
    p.set(r.i1, r.v1 - 1, s * H + 1, AIR); p.set(r.i1, r.v1 - 1, s * H + 2, AIR);
    p.set((r.i0 + r.i1) >> 1, (r.v0 + r.v1) >> 1, s * H + H, mb(NB.SEA_LANTERN));
  }
}

export function buildFarmhouse(p: Plot, rng: Rng, fit: Fit = 'modern'): void {
  const L = p.lot, w = L.w, d = L.d, H = 4;
  const wood = WOODS[rng.int(WOODS.length)];
  for (let s = 0; s < 2; s++) {
    shell(p, 0, 0, w - 1, d - 1, s * H, H - 1, (i, v, k) => {
      if ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) return mb(wood.log);
      return k === 2 && ((v === 0 || v === d - 1) ? i % 3 === 1 : v % 3 === 1) ? mb(GLASS_PANE) : mb(wood.plank);
    }, mb(wood.plank));
    if (s > 0) p.set(w - 2, d - 2, s * H, AIR);
  }
  p.door(w >> 1, 0, 1);
  ladder(p, w - 2, d - 2, 1, H, 0, 1);
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, 2 * H, mb(wood.plank));
  p.set(w - 2, d - 2, 2 * H, mb(wood.plank));
  gable(p, 0, 0, w - 1, d - 1, 2 * H, [B.SPRUCE_PLANKS, B.COBBLESTONE, B.BRICKS][rng.int(3)], mb(wood.plank));
  for (let i = 0; i < w; i++) { p.set(i, -1, 0, mb(wood.plank)); if (i === 0 || i === w - 1 || i % 3 === 0) { p.set(i, -1, 1, mb(FENCE_BASE)); p.set(i, -1, 2, mb(FENCE_BASE)); } p.set(i, -1, 3, slab(wood.plank)); }
  p.set(w >> 1, -1, 1, AIR); p.set(w >> 1, -1, 2, AIR);
  home(p, { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: 0, h: H - 1 }, rng, 'ground', fit);
  home(p, { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: H, h: H - 1 }, rng, 'upper', fit);
  p.set(w - 2, d - 2, 1, mb(B.LADDER, p.face(0, 1)));
}

export function buildBarn(p: Plot, rng: Rng): void {
  const L = p.lot, w = L.w, d = L.d, H = 5;
  const red = rng.chance(0.7);
  const wallB = red ? mb(terracottaId('red')) : mb(B.SPRUCE_PLANKS);
  const trim = red ? mb(concreteId('white')) : mb(B.SPRUCE_LOG);
  shell(p, 0, 0, w - 1, d - 1, 0, H - 1, (i, v, k) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) || k === H - 1 ? trim : wallB, sp(B.DIRT, 1));
  const c = w >> 1;
  for (let i = c - 1; i <= c + 1; i++) for (let k = 1; k <= 3; k++) { p.set(i, 0, k, AIR); p.set(i, d - 1, k, AIR); }
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H, mb(B.SPRUCE_PLANKS));
  gable(p, 0, 0, w - 1, d - 1, H, B.SPRUCE_PLANKS, wallB);
  for (let v = 2; v < d - 2; v += 3) {
    for (const i of [1, w - 2]) { p.set(i, v, 1, mb(FENCE_BASE)); }
    for (let i = 1; i < c - 1; i++) p.set(i, v, 1, mb(FENCE_BASE));
    for (let i = c + 2; i < w - 1; i++) p.set(i, v, 1, mb(FENCE_BASE));
  }
  for (let n = 0; n < 6 + rng.int(8); n++) { const i = 1 + rng.int(w - 2), v = 1 + rng.int(d - 2); if (Math.abs(i - c) <= 1) continue; let k = 1; while (k < 4 && p.get(i, v, k) !== 0 && p.get(i, v, k) !== -1) k++; p.set(i, v, k, mb(B.HAY_BLOCK)); }
  p.set(1, d - 2, 1, mb(B.COMPOSTER)); p.set(w - 2, d - 2, 1, mb(B.CAULDRON));
  p.chest(w - 2, 1, 1, 'house', -1, 0);
  for (let n = 0; n < 2; n++) p.mob(c, 2 + n * 3, 1, ['woolhorn', 'mudsnout', 'fernhen'][rng.int(3)]);
}

export function buildField(p: Plot, rng: Rng): void {
  const L = p.lot, w = L.w, d = L.d;
  const crop = [B.WHEAT, B.WHEAT, B.CARROTS, B.POTATOES, B.BEETROOTS][rng.int(5)];
  const across = rng.chance(0.5);
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) {
    for (let k = 1; k <= 4; k++) p.set(i, v, k, AIR);
    const lane = across ? i : v;
    if ((lane + 4) % 9 === 0) { p.set(i, v, 0, mb(B.WATER)); p.set(i, v, -1, mb(B.DIRT)); continue; }
    p.set(i, v, 0, mb(B.FARMLAND, 1));
    p.set(i, v, 1, mb(crop, rng.int(crop === B.BEETROOTS ? 4 : 8)));
  }
  if (rng.chance(0.35)) { const i = w >> 1, v = d >> 1; p.set(i, v, 0, mb(B.DIRT)); p.set(i, v, 1, mb(FENCE_BASE)); p.set(i, v, 2, mb(B.HAY_BLOCK)); p.set(i, v, 3, mb(B.PUMPKIN)); }
}

export function buildPasture(p: Plot, rng: Rng): void {
  const L = p.lot, w = L.w, d = L.d;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) {
    const edge = i === 0 || i === w - 1 || v === 0 || v === d - 1;
    p.set(i, v, 0, mb(B.GRASS));
    for (let k = 2; k <= 4; k++) p.set(i, v, k, AIR);
    p.set(i, v, 1, edge ? (i === w >> 1 && v === 0 ? mb(GATE_BASE, p.face(0, -1) & 3) : mb(FENCE_BASE)) : rng.chance(0.15) ? mb(B.TALL_GRASS) : AIR);
  }
  p.set(w - 2, d - 2, 1, mb(B.CAULDRON));
  const kind = ['woolhorn', 'mudsnout', 'fernhen'][rng.int(3)];
  for (let n = 0; n < 3 + rng.int(3); n++) p.mob(1 + rng.int(w - 2), 1 + rng.int(d - 2), 1, kind);
}

export function furnishTemplate(p: Plot, kind: 'shops' | 'school', rng: Rng): void {
  const L = p.lot;
  const r: Room = { i0: 1, v0: 1, i1: L.w - 2, v1: L.d - 2, k: 0, h: 3 };
  if (kind === 'shops') shop(p, r, rng, L.w >> 1);
  else classroom(p, r, rng);
}
