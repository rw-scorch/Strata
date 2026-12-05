import { B, NB, CB, XB, XV, X, SPECIES, sp, terracottaId, woolId, carpetId, stainedGlassId, GLASS_PANE, FENCE_BASE, LANTERN_HANGING, CAMPFIRE_LIT, type DyeColor } from '../blocks';
import { Rng } from '../rng';
import type { Era } from './era';
import { Plot, Spots, home, shop, classroom, shell, ladder, slab, stair, mb, rug, plant, type Room } from './townBuild';

export type EStyle = 'plains' | 'desert' | 'snowy' | 'taiga';
export interface Wood { plank: number; log: number; shape: number }
export interface EraLook {
  era: Era; style: EStyle; dry: boolean; cold: boolean;
  wood: Wood; frame: Wood;
  roof: number; roofShape: number; rise: number;
  wall: number; trim: number; stone: number; floor: number;
}

const AIR = 0;
const OAK: Wood = { plank: B.OAK_PLANKS, log: B.OAK_LOG, shape: B.OAK_PLANKS };
const SPRUCE: Wood = { plank: B.SPRUCE_PLANKS, log: B.SPRUCE_LOG, shape: B.SPRUCE_PLANKS };
const ACACIA: Wood = { plank: sp(5, SPECIES.ACACIA), log: sp(14, SPECIES.ACACIA), shape: 880 };
const DARK: Wood = { plank: sp(5, SPECIES.DARK_OAK), log: sp(14, SPECIES.DARK_OAK), shape: 884 };
const HAY = -1;
const QUARTZ = XB + XV.QUARTZ_BLOCK;
const fire = () => mb(CB.CAMPFIRE, CAMPFIRE_LIT);
const blk = (v: number) => (v >= 4096 ? v : mb(v));

export function eraLook(era: Era, style: EStyle, seed: number): EraLook {
  const dry = style === 'desert', cold = style === 'snowy' || style === 'taiga';
  const wood = cold ? SPRUCE : dry ? ACACIA : OAK;
  const L: EraLook = { era, style, dry, cold, wood, frame: cold ? SPRUCE : DARK, roof: B.SPRUCE_PLANKS, roofShape: B.SPRUCE_PLANKS, rise: cold ? 2 : 1, wall: B.OAK_PLANKS, trim: B.OAK_LOG, stone: B.COBBLESTONE, floor: B.OAK_PLANKS };
  if (era === 'prehistoric') {
    Object.assign(L, { roof: B.HAY_BLOCK, roofShape: HAY, wall: dry ? NB.MUD_BRICKS : NB.PACKED_MUD, trim: wood.log, stone: B.COBBLESTONE, floor: sp(B.DIRT, 1) });
  } else if (era === 'ancient') {
    Object.assign(L, dry
      ? { roof: B.SMOOTH_SANDSTONE, roofShape: B.SMOOTH_SANDSTONE, wall: seed & 1 ? NB.MUD_BRICKS : B.SMOOTH_SANDSTONE, trim: B.CUT_SANDSTONE, stone: B.SANDSTONE, floor: B.SMOOTH_SANDSTONE }
      : { roof: B.BRICKS, roofShape: B.BRICKS, wall: terracottaId('white'), trim: B.SMOOTH_STONE, stone: B.STONE_BRICKS, floor: B.SMOOTH_STONE });
  } else if (era === 'earlymodern') {
    Object.assign(L, dry
      ? { roof: B.SMOOTH_SANDSTONE, roofShape: B.SMOOTH_SANDSTONE, wall: B.SMOOTH_SANDSTONE, trim: B.CUT_SANDSTONE, stone: B.SANDSTONE, floor: wood.plank }
      : { roof: cold ? B.SPRUCE_PLANKS : DARK.plank, roofShape: cold ? B.SPRUCE_PLANKS : DARK.shape, wall: terracottaId('white'), trim: L.frame.log, stone: seed & 2 ? B.STONE_BRICKS : B.COBBLESTONE, floor: SPRUCE.plank });
  } else {
    Object.assign(L, dry
      ? { roof: B.SMOOTH_SANDSTONE, roofShape: B.SMOOTH_SANDSTONE, wall: NB.MUD_BRICKS, trim: B.CUT_SANDSTONE, stone: B.SANDSTONE, floor: B.SPRUCE_PLANKS }
      : { roof: NB.DEEPSLATE_TILES, roofShape: NB.DEEPSLATE_TILES, wall: B.BRICKS, trim: B.STONE_BRICKS, stone: B.STONE_BRICKS, floor: B.SPRUCE_PLANKS });
  }
  return L;
}

export function pitch(p: Plot, i0: number, v0: number, i1: number, v1: number, k0: number, roof: number, shape: number, wall: number, ridgeI: boolean, rise = 1, eave = 1, verge = 1): number {
  const a0 = ridgeI ? v0 : i0, a1 = ridgeI ? v1 : i1, b0 = ridgeI ? i0 : v0, b1 = ridgeI ? i1 : v1;
  const at = (a: number, b: number, k: number, val: number) => (ridgeI ? p.set(b, a, k, val) : p.set(a, b, k, val));
  const up = ridgeI ? p.face(0, 1) : p.face(1, 0), dn = ridgeI ? p.face(0, -1) : p.face(-1, 0);
  const full = blk(roof);
  const st = (f: number) => (shape === HAY ? full : stair(shape, f));
  const sl = shape === HAY ? full : slab(shape);
  let top = k0;
  for (let t = 0; ; t++) {
    const lo = a0 - eave + t, hi = a1 + eave - t, k = k0 + t * rise;
    if (lo > hi) break;
    for (let b = b0 - verge; b <= b1 + verge; b++) {
      for (let r = 0; r < rise - 1; r++) { at(lo, b, k + r, full); at(hi, b, k + r, full); }
      if (lo < hi) { at(lo, b, k + rise - 1, st(up)); at(hi, b, k + rise - 1, st(dn)); }
      else at(lo, b, k + rise - 1, sl);
      if (b === b0 || b === b1) for (let a = Math.max(lo + 1, a0); a < Math.min(hi, a1 + 1); a++) for (let r = 0; r < rise; r++) at(a, b, k + r, wall);
    }
    top = k + rise - 1;
    if (lo >= hi) break;
  }
  return top;
}

function chimney(p: Plot, i: number, v: number, k0: number, k1: number, mat: number, smoke: boolean): void {
  for (let k = k0; k <= k1; k++) p.set(i, v, k, mat);
  if (smoke) p.set(i, v, k1 + 1, fire());
}

function hayBed(p: Plot, i: number, v: number, k: number, di: number, dv: number, rng: Rng): void {
  p.set(i, v, k, mb(B.HAY_BLOCK));
  p.set(i + di, v + dv, k, mb(carpetId((['brown', 'white', 'light_gray'] as DyeColor[])[rng.int(3)])));
}

function woolBed(p: Plot, s: { i: number; v: number; di: number; dv: number }, k: number, rng: Rng): void {
  p.set(s.i, s.v, k, mb(B.WHITE_WOOL));
  p.set(s.i + s.di, s.v + s.dv, k, mb(woolId((['red', 'blue', 'green', 'yellow', 'purple', 'brown', 'cyan'] as DyeColor[])[rng.int(7)])));
}

export function roundhouse(p: Plot, rng: Rng, L: EraLook): void {
  const n = p.lot.w, c = (n - 1) >> 1, R = c;
  const post = blk(L.wood.log), daub = blk(L.cold ? L.wood.plank : L.wall), floor = blk(L.floor), H = 3;
  for (let v = -1; v <= n; v++) for (let i = -1; i <= n; i++) {
    const d = Math.hypot(i - c, v - c);
    if (d > R + 0.5) continue;
    p.set(i, v, 0, floor);
    for (let k = 1; k <= H; k++) p.set(i, v, k, AIR);
    if (d <= R - 0.5) continue;
    const isPost = i === c || v === c || Math.abs(i - c) === Math.abs(v - c);
    for (let k = 1; k <= H; k++) p.set(i, v, k, isPost ? post : k === 1 && !L.cold ? blk(L.dry ? NB.PACKED_MUD : NB.MUD_BRICKS) : daub);
  }
  for (let t = 0; t <= R + 1; t++) {
    const rr = R + 1 - t, k = H + 1 + t;
    for (let v = c - R - 1; v <= c + R + 1; v++) for (let i = c - R - 1; i <= c + R + 1; i++) {
      const d = Math.hypot(i - c, v - c);
      if (d <= rr + 0.5 && d > rr - 1.2) p.set(i, v, k, mb(L.cold && t === 0 ? B.SPRUCE_PLANKS : B.HAY_BLOCK));
    }
  }
  p.door(c, c - R, 1);
  p.set(c, c, 0, mb(B.COBBLESTONE));
  p.set(c, c, 1, fire());
  hayBed(p, c - 1, c + R - 1, 1, 1, 0, rng);
  p.set(c + 1, c + R - 1, 1, mb(carpetId('brown')));
  p.set(c - 2, c + 2, 1, mb(B.BARREL, p.face(0, -1)));
  p.chest(c + 2, c + 2, 1, 'hut', 0, -1);
  p.set(c - R + 1, c, 1, mb(rng.chance(0.5) ? B.WORKBENCH : B.LOOM, p.face(1, 0)));
  p.set(c - 2, c, 1, stair(L.wood.shape, p.face(-1, 0)));
  p.set(c + 2, c, 1, stair(L.wood.shape, p.face(1, 0)));
  if (R >= 5) { hayBed(p, c + R - 1, c - 1, 1, 0, 1, rng); p.set(c - 2, c - 3, 1, mb(B.COMPOSTER)); }
}

export function longhouse(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 3;
  const post = blk(L.wood.log), fill = blk(L.cold ? L.wood.plank : L.wall);
  shell(p, 0, 0, w - 1, d - 1, 0, H, (i, v) => ((i % 3 === 0 || i === w - 1) && (v === 0 || v === d - 1)) || ((i === 0 || i === w - 1) && v % 3 === 0) ? post : fill, blk(L.floor));
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H + 1, AIR);
  pitch(p, 0, 0, w - 1, d - 1, H + 1, B.HAY_BLOCK, HAY, fill, true, 1, 1, 1);
  const mid = w >> 1;
  p.door(mid, 0, 1);
  p.door(mid, d - 1, 1, 0, 1);
  const cv = d >> 1;
  for (const i of [3, w - 4]) { p.set(i, cv, 0, mb(B.COBBLESTONE)); p.set(i, cv, 1, fire()); }
  for (let i = 1; i < w - 1; i++) {
    if (i === mid || i === 3 || i === w - 4) continue;
    if (i % 2 === 1) { p.set(i, 1, 1, stair(L.wood.shape, p.face(0, -1))); p.set(i, d - 2, 1, stair(L.wood.shape, p.face(0, 1))); }
  }
  hayBed(p, 1, 2, 1, 0, 1, rng);
  hayBed(p, w - 2, 2, 1, 0, 1, rng);
  p.chest(1, d - 2, 1, 'hut', 1, 0);
  p.set(w - 2, d - 2, 1, mb(B.BARREL, p.face(-1, 0)));
  p.set(w - 2, 1, 1, mb(B.CAULDRON));
}

export function firepit(p: Plot): void {
  const n = p.lot.w, c = n >> 1;
  for (let v = 0; v < n; v++) for (let i = 0; i < n; i++) { p.set(i, v, 0, sp(B.DIRT, 1)); for (let k = 1; k <= 4; k++) p.set(i, v, k, AIR); }
  for (let dv = -1; dv <= 1; dv++) for (let di = -1; di <= 1; di++) p.set(c + di, c + dv, 0, mb(B.COBBLESTONE));
  p.set(c, c, 1, fire());
  p.set(c - 2, c, 1, stair(B.SPRUCE_PLANKS, p.face(-1, 0)));
  p.set(c + 2, c, 1, stair(B.SPRUCE_PLANKS, p.face(1, 0)));
  p.set(c, c + 2, 1, stair(B.SPRUCE_PLANKS, p.face(0, 1)));
}

export function field(p: Plot, rng: Rng, crops: number[], fence: boolean): void {
  const w = p.lot.w, d = p.lot.d, crop = crops[rng.int(crops.length)];
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) {
    for (let k = 1; k <= 4; k++) p.set(i, v, k, AIR);
    const edge = i === 0 || i === w - 1 || v === 0 || v === d - 1;
    if (fence && edge) { p.set(i, v, 0, mb(B.GRASS)); p.set(i, v, 1, i === w >> 1 && v === 0 ? AIR : mb(FENCE_BASE)); continue; }
    if (v === d >> 1 && i % 6 === 3) { p.set(i, v, 0, mb(B.WATER)); p.set(i, v, -1, mb(B.DIRT)); continue; }
    p.set(i, v, 0, mb(B.FARMLAND, 1));
    p.set(i, v, 1, mb(crop, rng.int(crop === B.BEETROOTS ? 4 : 8)));
  }
}

function glow(p: Plot, i: number, v: number, k: number): void { p.set(i, v, k, mb(B.GLOWSTONE)); }

function ancientRoom(p: Plot, r: Room, rng: Rng, kind: 'bed' | 'dine' | 'cook' | 'store' | 'study', keep: [number, number][] = []): void {
  const s = new Spots(r, keep);
  const k = r.k + 1;
  if (kind === 'bed') {
    const b = s.wall(rng); if (b) { s.take(b.i + b.di, b.v + b.dv); woolBed(p, b, k, rng); }
    const c = s.wall(rng); if (c) p.chest(c.i, c.v, k, 'house', c.di, c.dv);
    const x = s.wall(rng); if (x) p.set(x.i, x.v, k, mb(B.BARREL, p.face(x.di, x.dv)));
    rug(p, r, rng, s);
  } else if (kind === 'dine') {
    const ci = (r.i0 + r.i1) >> 1, cv = (r.v0 + r.v1) >> 1;
    if (s.free(ci, cv)) { s.take(ci, cv); p.set(ci, cv, k, slab(B.SMOOTH_STONE, true)); }
    for (const [di, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (s.free(ci + di, cv + dv)) { s.take(ci + di, cv + dv); p.set(ci + di, cv + dv, k, stair(B.SPRUCE_PLANKS, p.face(di, dv))); }
    const pl = s.wall(rng); if (pl) plant(p, pl.i, pl.v, k);
  } else if (kind === 'cook') {
    const f = s.wall(rng); if (f) { p.set(f.i, f.v, k - 1, mb(B.COBBLESTONE)); p.set(f.i, f.v, k, fire()); }
    const c = s.wall(rng); if (c) p.set(c.i, c.v, k, mb(B.CAULDRON));
    for (let n = 0; n < 2; n++) { const b = s.wall(rng); if (b) p.set(b.i, b.v, k, mb(B.BARREL, p.face(b.di, b.dv))); }
    const t = s.wall(rng); if (t) p.set(t.i, t.v, k, slab(B.SPRUCE_PLANKS, true));
  } else if (kind === 'store') {
    for (let n = 0; n < 4; n++) { const b = s.wall(rng); if (!b) break; p.set(b.i, b.v, k, n === 0 ? mb(B.HAY_BLOCK) : mb(B.BARREL, p.face(b.di, b.dv))); if (rng.chance(0.4)) p.set(b.i, b.v, k + 1, mb(B.BARREL, p.face(b.di, b.dv))); }
    const c = s.wall(rng); if (c) p.chest(c.i, c.v, k, 'granary', c.di, c.dv);
  } else {
    for (let n = 0; n < 2; n++) { const b = s.wall(rng); if (b) { p.set(b.i, b.v, k, mb(B.BOOKSHELF)); if (rng.chance(0.5)) p.set(b.i, b.v, k + 1, mb(B.BOOKSHELF)); } }
    const l = s.wall(rng); if (l) p.set(l.i, l.v, k, mb(B.LECTERN, p.face(l.di, l.dv)));
    const c = s.wall(rng); if (c) p.chest(c.i, c.v, k, 'house', c.di, c.dv);
  }
  glow(p, (r.i0 + r.i1) >> 1, (r.v0 + r.v1) >> 1, r.k + r.h + 1);
}

function pillar(p: Plot, L: EraLook, i: number, v: number, k0: number, k1: number): void {
  for (let k = k0; k <= k1; k++) {
    const capital = k === k0 || k === k1;
    p.set(i, v, k, L.dry ? mb(capital ? B.CHISELED_SANDSTONE : B.SANDSTONE) : capital ? mb(NB.CHISELED_QUARTZ) : X(XV.QUARTZ_PILLAR));
  }
}

export function domus(p: Plot, rng: Rng, L: EraLook): void {
  const n = p.lot.w, H = 4, c = n >> 1;
  const wall = blk(L.wall), trim = blk(L.trim), floor = blk(L.floor);
  const tile = L.dry ? blk(L.roof) : mb(terracottaId('orange'));
  shell(p, 0, 0, n - 1, n - 1, 0, H, (i, v, k) => (k === 1 ? trim : k === 3 && (i + v) % 4 === 2 && (i === 0 || v === 0 || i === n - 1 || v === n - 1) && !(i === 0 && v === 0) ? mb(GLASS_PANE) : wall), floor);
  const q0 = c - 2, q1 = c + 2;
  for (let v = q0; v <= q1; v++) for (let i = q0; i <= q1; i++) {
    const ring = i === q0 || i === q1 || v === q0 || v === q1;
    if (!ring) { p.set(i, v, 0, mb((i + v) & 1 ? terracottaId('white') : terracottaId(L.dry ? 'orange' : 'cyan'))); continue; }
    for (let k = 1; k <= H; k++) p.set(i, v, k, wall);
  }
  for (const [i, v] of [[q0, q0], [q1, q0], [q0, q1], [q1, q1]]) pillar(p, L, i, v, 1, H);
  p.set(c, c, 0, mb(B.WATER)); p.set(c, c, -1, mb(B.STONE_BRICKS));
  plant(p, c - 1, c - 1, 0); plant(p, c + 1, c + 1, 0);
  for (let v = 1; v < q0; v++) for (let k = 1; k <= H; k++) { p.set(c - 1, v, k, wall); p.set(c + 1, v, k, wall); }
  for (let i = 1; i < q0; i++) for (let k = 1; k <= H; k++) { p.set(i, q0, k, wall); p.set(n - 1 - i, q0, k, wall); }
  for (let v = q1 + 1; v < n - 1; v++) for (let k = 1; k <= H; k++) p.set(c, v, k, wall);
  const gap = (i: number, v: number) => { p.set(i, v, 1, AIR); p.set(i, v, 2, AIR); };
  gap(c, q0); gap(c, q1); gap(q0, c); gap(q1, c); gap(c - 1, q0 - 2); gap(c + 1, q0 - 2); gap(2, q0); gap(n - 3, q0); gap(c, q1 + 1);
  for (let v = 1; v < q0; v++) p.set(c, v, 0, mb(terracottaId('white')));
  p.door(c, 0, 1);
  for (let v = 0; v < n; v++) for (let i = 0; i < n; i++) {
    const open = i > q0 && i < q1 && v > q0 && v < q1;
    if (open) continue;
    p.set(i, v, H + 1, i === 0 || v === 0 || i === n - 1 || v === n - 1 ? trim : tile);
    if (i === 0 || v === 0 || i === n - 1 || v === n - 1) p.set(i, v, H + 2, slab(L.dry ? B.CUT_SANDSTONE : B.SMOOTH_STONE));
  }
  const rr = new Rng((rng.next() * 0x7fffffff) | 0);
  ancientRoom(p, { i0: 1, v0: 1, i1: c - 2, v1: q0 - 1, k: 0, h: H }, rr, 'store', [[c - 2, q0 - 2]]);
  ancientRoom(p, { i0: c + 2, v0: 1, i1: n - 2, v1: q0 - 1, k: 0, h: H }, rr, 'study', [[c + 2, q0 - 2]]);
  ancientRoom(p, { i0: 1, v0: q0 + 1, i1: q0 - 1, v1: q1, k: 0, h: H }, rr, 'bed', [[q0 - 1, c], [2, q0 + 1]]);
  ancientRoom(p, { i0: q1 + 1, v0: q0 + 1, i1: n - 2, v1: q1, k: 0, h: H }, rr, 'bed', [[q1 + 1, c], [n - 3, q0 + 1]]);
  ancientRoom(p, { i0: 1, v0: q1 + 1, i1: c - 1, v1: n - 2, k: 0, h: H }, rr, 'dine', [[c - 1, q1 + 1]]);
  ancientRoom(p, { i0: c + 1, v0: q1 + 1, i1: n - 2, v1: n - 2, k: 0, h: H }, rr, 'cook', [[c + 1, q1 + 1]]);
}

export function casa(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const wall = blk(L.wall), trim = blk(L.trim);
  shell(p, 0, 0, w - 1, d - 1, 0, H - 1, (i, v, k) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) ? trim : k === 2 && (v === 0 || v === d - 1) && i % 3 === 1 ? mb(GLASS_PANE) : wall, blk(L.floor));
  const cut = 1 + (w >> 1);
  for (let v = 1; v < d - 1; v++) for (let k = 1; k < H; k++) p.set(cut, v, k, v === d >> 1 && k < 3 ? AIR : wall);
  p.door(w >> 2, 0, 1);
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) { p.set(i, v, H, L.dry ? wall : mb(terracottaId('orange'))); if (i === 0 || v === 0 || i === w - 1 || v === d - 1) p.set(i, v, H + 1, slab(L.dry ? B.CUT_SANDSTONE : B.SMOOTH_STONE)); }
  const rr = new Rng((rng.next() * 0x7fffffff) | 0);
  ancientRoom(p, { i0: 1, v0: 1, i1: cut - 1, v1: d - 2, k: 0, h: H - 1 }, rr, rng.chance(0.5) ? 'dine' : 'cook', [[w >> 2, 1], [cut - 1, d >> 1]]);
  ancientRoom(p, { i0: cut + 1, v0: 1, i1: w - 2, v1: d - 2, k: 0, h: H - 1 }, rr, 'bed', [[cut + 1, d >> 1]]);
}

export function insula(p: Plot, rng: Rng, L: EraLook, storeys: number): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const lower = L.dry ? blk(L.stone) : mb(B.BRICKS), upper = blk(L.wall), trim = blk(L.trim);
  for (let s = 0; s < storeys; s++) {
    shell(p, 0, 0, w - 1, d - 1, s * H, H - 1, (i, v, k) => {
      if ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) return trim;
      if (s === 0 && v === 0) return k === 3 ? trim : i % 4 === 2 ? lower : AIR;
      return k === 2 && ((v === 0 || v === d - 1) ? i % 3 === 1 : v % 3 === 1) ? mb(GLASS_PANE) : s === 0 ? lower : upper;
    }, blk(L.floor));
    if (s > 0) p.set(w - 2, d - 2, s * H, AIR);
    if (s > 0) for (let i = 1; i < w - 1; i++) { p.set(i, -1, s * H, blk(L.wood.plank)); p.set(i, -1, s * H + 1, mb(FENCE_BASE)); }
  }
  ladder(p, w - 2, d - 2, 1, storeys * H, 0, 1);
  const top = storeys * H;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, top, L.dry ? upper : mb(terracottaId('orange')));
  p.set(w - 2, d - 2, top, AIR);
  pitch(p, 0, 0, w - 1, d - 1, top + 1, L.roof, L.roofShape, upper, true, 1, 1, 0);
  const rr = new Rng((rng.next() * 0x7fffffff) | 0);
  const half = w >> 1;
  for (let i = 1; i < w - 1; i++) { if (i % 2 === 1 && i !== half) { p.set(i, 2, 1, slab(B.SPRUCE_PLANKS, true)); } }
  for (let n = 0; n < 3; n++) p.set(1 + rr.int(w - 3), d - 3, 1, mb(B.BARREL, p.face(0, -1)));
  p.chest(1, d - 2, 1, 'shop', 1, 0);
  glow(p, half, d >> 1, H);
  for (let s = 1; s < storeys; s++) {
    for (let v = 1; v < d - 1; v++) for (let k = 1; k < H; k++) p.set(half, v, s * H + k, v === d - 3 && k < 3 ? AIR : upper);
    ancientRoom(p, { i0: 1, v0: 1, i1: half - 1, v1: d - 2, k: s * H, h: H - 1 }, rr, 'bed', [[half - 1, d - 3]]);
    ancientRoom(p, { i0: half + 1, v0: 1, i1: w - 2, v1: d - 2, k: s * H, h: H - 1 }, rr, rr.chance(0.5) ? 'cook' : 'dine', [[half + 1, d - 3], [w - 2, d - 2], [w - 2, d - 3]]);
    p.set(w - 2, d - 2, s * H + 1, mb(B.LADDER, p.face(0, 1)));
  }
}

export function temple(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, c = w >> 1;
  const podium = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS);
  const marble = L.dry ? mb(B.SMOOTH_SANDSTONE) : mb(NB.SMOOTH_QUARTZ);
  const roofShape = L.dry ? B.SMOOTH_SANDSTONE : QUARTZ;
  const F = 2, k0 = F + 1, kc = k0 + 5;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) {
    for (let k = 1; k <= kc + 12; k++) p.set(i, v, k, AIR);
    if (v === 0) { p.set(i, v, 1, stair(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS, p.face(0, 1))); continue; }
    if (v === 1) { p.set(i, v, 1, podium); p.set(i, v, 2, stair(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS, p.face(0, 1))); continue; }
    for (let k = 1; k <= F; k++) p.set(i, v, k, k === F ? marble : podium);
  }
  for (let i = 1; i < w - 1; i += 2) { pillar(p, L, i, 3, k0, kc); pillar(p, L, i, d - 2, k0, kc); }
  for (let v = 5; v < d - 2; v += 2) { pillar(p, L, 1, v, k0, kc); pillar(p, L, w - 2, v, k0, kc); }
  const ci0 = 4, ci1 = w - 5, cv0 = 7, cv1 = d - 4;
  for (let v = cv0; v <= cv1; v++) for (let i = ci0; i <= ci1; i++) {
    if (i !== ci0 && i !== ci1 && v !== cv0 && v !== cv1) continue;
    for (let k = k0; k <= kc; k++) p.set(i, v, k, marble);
  }
  for (let i = c - 1; i <= c + 1; i++) for (let k = k0; k <= k0 + 3; k++) p.set(i, cv0, k, AIR);
  for (let v = 2; v < d; v++) for (let i = 0; i < w; i++) {
    const edge = i === 0 || i === w - 1 || v === 2 || v === d - 1;
    p.set(i, v, kc + 1, edge ? mb(L.dry ? B.CHISELED_SANDSTONE : NB.CHISELED_QUARTZ) : marble);
  }
  pitch(p, 0, 2, w - 1, d - 1, kc + 2, L.dry ? B.SMOOTH_SANDSTONE : NB.SMOOTH_QUARTZ, roofShape, marble, false, 1, 0, 0);
  const av = cv1 - 2;
  p.set(c, av, k0, mb(NB.CHISELED_QUARTZ));
  p.set(c, av, k0 + 1, mb(B.CAULDRON));
  for (const i of [c - 2, c + 2]) { p.set(i, av, k0, mb(B.CHISELED_STONE_BRICKS)); p.set(i, av, k0 + 1, fire()); }
  for (let k = k0; k <= k0 + 3; k++) p.set(c, cv1 - 1, k, k === k0 + 3 ? mb(NB.CHISELED_QUARTZ) : X(XV.QUARTZ_PILLAR));
  p.chest(c + 1, cv1 - 1, k0, 'temple', 0, -1);
  for (let v = cv0 + 2; v < av - 1; v += 2) for (const i of [ci0 + 1, ci1 - 1]) p.set(i, v, k0, stair(B.SMOOTH_STONE, p.face(i < c ? -1 : 1, 0)));
  for (const [i, v] of [[1, 2], [w - 2, 2], [1, d - 1], [w - 2, d - 1]]) { p.set(i, v, k0, mb(B.CHISELED_STONE_BRICKS)); p.set(i, v, k0 + 1, fire()); }
  glow(p, c, (cv0 + cv1) >> 1, kc + 1);
}

export function granary(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const wall = blk(L.dry ? NB.MUD_BRICKS : L.era === 'ancient' ? L.stone : L.wall);
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, 1, (i + v) % 2 === 0 || i === 0 || v === 0 || i === w - 1 || v === d - 1 ? blk(L.stone) : AIR);
  shell(p, 0, 0, w - 1, d - 1, 2, H - 1, (i, v) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) ? blk(L.trim) : wall, blk(L.wood.plank));
  p.door(w >> 1, 0, 3);
  p.set(w >> 1, -1, 1, stair(B.STONE_BRICKS, p.face(0, 1)));
  p.set(w >> 1, -1, 2, AIR);
  p.set(w >> 1, 0, 2, blk(L.wood.plank));
  pitch(p, 0, 0, w - 1, d - 1, H + 2, L.roof, L.roofShape, wall, true, 1, 1, 1);
  for (let v = 1; v < d - 1; v++) for (let i = 1; i < w - 1; i++) {
    if (i === w >> 1 && v <= 2) continue;
    if (rng.chance(0.55)) { p.set(i, v, 3, mb(B.HAY_BLOCK)); if (rng.chance(0.4)) p.set(i, v, 4, mb(B.HAY_BLOCK)); }
  }
  p.set(1, 1, 3, mb(B.COMPOSTER));
  p.chest(w - 2, 1, 3, 'granary', -1, 0);
  p.set(1, d - 2, 3, mb(B.BARREL, p.face(1, 0)));
}

export function aqueduct(p: Plot, rng: Rng, L: EraLook, solid: (i: number, v: number, k: number) => boolean): void {
  const w = p.lot.w, ch = 9;
  const stone = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS), sh = L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS;
  for (let i = 0; i < w; i++) {
    const m = i % 5;
    for (let v = 0; v < 3; v++) {
      if (m === 0) for (let k = ch - 1; k > -30; k--) { if (k <= 0 && solid(i, v, k)) break; p.set(i, v, k, stone); }
      else if (m === 1) p.set(i, v, ch - 1, stair(sh, p.face(-1, 0), true));
      else if (m === 4) p.set(i, v, ch - 1, stair(sh, p.face(1, 0), true));
      else p.set(i, v, ch - 1, slab(sh, true));
      p.set(i, v, ch, stone);
      p.set(i, v, ch + 1, v === 1 && i > 0 && i < w - 1 ? mb(B.WATER) : stone);
      p.set(i, v, ch + 2, AIR);
    }
  }
}

export function timber(p: Plot, rng: Rng, L: EraLook, ridgeI: boolean): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const frame = blk(L.frame.log), plaster = blk(L.dry ? B.SMOOTH_SANDSTONE : terracottaId(rng.chance(0.8) ? 'white' : (['yellow', 'light_gray', 'pink'] as DyeColor[])[rng.int(3)]));
  const ground = blk(L.dry ? B.CUT_SANDSTONE : L.stone);
  shell(p, 0, 0, w - 1, d - 1, 0, H - 1, (i, v, k) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) ? frame : k === 2 && (v === 0 || v === d - 1) && i % 2 === 1 && i !== w >> 1 ? mb(GLASS_PANE) : ground, blk(L.floor));
  const jet = L.dry ? 0 : 1;
  for (let v = -jet; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H, blk(L.frame.plank));
  shell(p, 0, -jet, w - 1, d - 1, H, H - 1, (i, v, k) => {
    const corner = (i === 0 || i === w - 1) && (v === -jet || v === d - 1);
    if (corner || k === H - 1) return frame;
    const face = v === -jet || v === d - 1;
    if (face) return i % 2 === 0 ? frame : k === 2 ? mb(GLASS_PANE) : plaster;
    return v % 3 === 0 ? frame : k === 2 && v % 3 === 2 ? mb(GLASS_PANE) : plaster;
  }, blk(L.frame.plank));
  p.set(w - 2, d - 2, H, AIR);
  ladder(p, w - 2, d - 2, 1, H, 0, 1);
  p.door(w >> 1, 0, 1);
  const top = 2 * H;
  for (let v = -jet; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, top, blk(L.frame.plank));
  const peak = L.dry ? top : pitch(p, 0, -jet, w - 1, d - 1, top + 1, L.roof, L.roofShape, plaster, ridgeI, L.rise, ridgeI ? 1 : 0, ridgeI ? 0 : 1);
  if (L.dry) for (let v = -jet; v < d; v++) for (let i = 0; i < w; i++) if (i === 0 || v === -jet || i === w - 1 || v === d - 1) p.set(i, v, top + 1, slab(B.CUT_SANDSTONE));
  if (rng.chance(0.6)) chimney(p, 1, d - 1, top + 1, peak + 1, mb(B.BRICKS), false);
  const rr = new Rng((rng.next() * 0x7fffffff) | 0);
  if (rr.chance(0.4)) shop(p, { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: 0, h: H - 1 }, rr, w >> 1);
  else home(p, { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: 0, h: H - 1 }, rr, 'ground', 'classic');
  home(p, { i0: 1, v0: 1 - jet, i1: w - 2, v1: d - 2, k: H, h: H - 1 }, rr, 'upper', 'classic');
  ladder(p, w - 2, d - 2, 1, H, 0, 1);
  p.set(w - 2, d - 2, H + 1, AIR); p.set(w - 2, d - 2, H + 2, AIR);
  glow(p, w >> 1, d >> 1, H); glow(p, w >> 1, d >> 1, top);
}

export function brickhouse(p: Plot, rng: Rng, L: EraLook, storeys: number, smoke: boolean, inside: 'home' | 'school' = 'home'): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const brick = blk(L.dry ? L.wall : B.BRICKS), trim = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS);
  for (let s = 0; s < storeys; s++) {
    shell(p, 0, 0, w - 1, d - 1, s * H, H - 1, (i, v, k) => {
      if ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) return trim;
      const face = v === 0 || v === d - 1;
      if (face && i % 2 === 1 && i !== w >> 1) return k === 1 ? trim : k === 2 || k === 3 && s > 0 ? mb(GLASS_PANE) : brick;
      return brick;
    }, blk(L.floor));
    if (s > 0) p.set(w - 2, d - 2, s * H, AIR);
  }
  p.door(w >> 1, 0, 1);
  p.set(w >> 1, -1, 0, trim);
  ladder(p, w - 2, d - 2, 1, (storeys - 1) * H, 0, 1);
  const top = storeys * H;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, top, blk(L.floor));
  const peak = L.dry ? top : pitch(p, 0, 0, w - 1, d - 1, top + 1, L.roof, L.roofShape, brick, true, L.rise, 1, 0);
  if (L.dry) for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) if (i === 0 || v === 0 || i === w - 1 || v === d - 1) p.set(i, v, top + 1, trim);
  chimney(p, 0, d >> 1, top + 1, peak + 1, brick, smoke);
  if (inside === 'school') { p.set(w >> 1, d >> 1, peak + 1, mb(FENCE_BASE)); p.set(w >> 1, d >> 1, peak + 2, mb(B.BELL)); }
  const rr = new Rng((rng.next() * 0x7fffffff) | 0);
  for (let s = 0; s < storeys; s++) {
    const r: Room = { i0: 1, v0: 1, i1: w - 2, v1: d - 2, k: s * H, h: H - 1 };
    if (inside === 'school') classroom(p, r, rr);
    else if (s === 0 && rr.chance(0.3)) shop(p, r, rr, w >> 1);
    else home(p, r, rr, s === 0 ? 'ground' : 'upper', 'classic');
    if (s < storeys - 1) { p.set(w - 2, d - 2, s * H + 1, mb(B.LADDER, p.face(0, 1))); p.set(w - 2, d - 3, s * H + 1, AIR); p.set(w - 2, d - 3, s * H + 2, AIR); }
    glow(p, w >> 1, d >> 1, s * H + H);
  }
}

export function brickterrace(p: Plot, rng: Rng, L: EraLook): void {
  const units = Math.floor(p.lot.w / 5), d = p.lot.d, H = 4, w = units * 5;
  const storeys = 2 + (rng.chance(0.3) ? 1 : 0);
  const brick = blk(L.dry ? L.wall : B.BRICKS), trim = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS);
  for (let n = 0; n < units; n++) {
    const i0 = n * 5, i1 = i0 + 4;
    for (let s = 0; s < storeys; s++) {
      shell(p, i0, 0, i1, d - 1, s * H, H - 1, (i, v, k) => {
        if (i === i0 || i === i1) return brick;
        const face = v === 0 || v === d - 1;
        if (face && (i === i0 + 1 || i === i0 + 3) && !(s === 0 && v === 0 && i === i0 + 1)) return k === 1 ? trim : k === 2 ? mb(GLASS_PANE) : brick;
        return brick;
      }, blk(L.floor));
      if (s > 0) p.set(i1 - 1, d - 2, s * H, AIR);
    }
    p.door(i0 + 1, 0, 1);
    p.set(i0 + 1, -1, 0, trim);
    ladder(p, i1 - 1, d - 2, 1, (storeys - 1) * H, 0, 1);
    const urng = new Rng((rng.next() * 0x7fffffff) | 0);
    for (let s = 0; s < storeys; s++) {
      home(p, { i0: i0 + 1, v0: 1, i1: i1 - 1, v1: d - 2, k: s * H, h: H - 1 }, urng, s === 0 ? 'ground' : 'upper', 'classic');
      if (s < storeys - 1) p.set(i1 - 1, d - 2, s * H + 1, mb(B.LADDER, p.face(0, 1)));
      glow(p, i0 + 2, d >> 1, s * H + H);
    }
  }
  const top = storeys * H;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, top, blk(L.floor));
  const peak = L.dry ? top : pitch(p, 0, 0, w - 1, d - 1, top + 1, L.roof, L.roofShape, brick, true, L.rise, 1, 0);
  if (L.dry) for (let i = 0; i < w; i++) { p.set(i, 0, top + 1, trim); p.set(i, d - 1, top + 1, trim); }
  for (let n = 0; n <= units; n++) {
    const i = Math.min(w - 1, n * 5);
    chimney(p, i, d >> 1, top + 1, peak + 2, brick, n % 2 === 1);
  }
}

export function market(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const post = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS), frame = blk(L.frame.log), plaster = blk(L.dry ? B.SMOOTH_SANDSTONE : terracottaId('white'));
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) {
    p.set(i, v, 0, blk(L.dry ? B.SMOOTH_SANDSTONE : B.COBBLESTONE));
    const edge = i === 0 || i === w - 1 || v === 0 || v === d - 1;
    for (let k = 1; k < H; k++) p.set(i, v, k, edge && i % 3 === 0 && (v === 0 || v === d - 1) || edge && v % 4 === 0 && (i === 0 || i === w - 1) ? post : AIR);
  }
  shell(p, 0, 0, w - 1, d - 1, H, H - 1, (i, v, k) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) || k === H - 1 || i % 3 === 0 && (v === 0 || v === d - 1) ? frame : k === 2 && (v === 0 || v === d - 1) ? mb(GLASS_PANE) : plaster, blk(L.frame.plank));
  const top = 2 * H;
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, top, blk(L.frame.plank));
  const peak = L.dry ? top : pitch(p, 0, 0, w - 1, d - 1, top + 1, L.roof, L.roofShape, plaster, true, L.rise, 1, 1);
  const c = w >> 1;
  p.set(c, d >> 1, peak + 1, mb(FENCE_BASE)); p.set(c, d >> 1, peak + 2, mb(B.BELL));
  ladder(p, w - 2, d - 2, 1, H, 0, 1);
  p.set(w - 2, d - 2, H, AIR);
  const prod = [B.MELON, B.PUMPKIN, B.HAY_BLOCK];
  for (let i = 2; i < w - 2; i += 3) for (const v of [2, d - 3]) {
    p.set(i, v, 1, mb(B.BARREL, p.face(0, v < d >> 1 ? 1 : -1)));
    p.set(i, v, 2, mb(prod[rng.int(prod.length)]));
    p.set(i + 1, v, 1, slab(L.wood.shape, true));
  }
  p.chest(1, d >> 1, 1, 'shop', 1, 0);
  p.set(w - 2, d >> 1, 1, mb(B.COMPOSTER));
  for (let i = 2; i < w - 2; i++) p.set(i, d >> 1, H + 1, i % 3 === 0 ? mb(FENCE_BASE) : stair(L.wood.shape, p.face(0, -1)));
  for (let i = 3; i < w - 3; i += 3) p.set(i, d >> 1, H + 2, mb(B.OAK_PRESSURE_PLATE));
  p.set(1, 1, H + 1, mb(B.LECTERN, p.face(0, 1)));
  p.set(1, 2, H + 1, mb(B.BOOKSHELF)); p.set(1, 3, H + 1, mb(B.BOOKSHELF));
  glow(p, c, d >> 1, top);
  p.set(c, d >> 1, H - 1, mb(B.LANTERN, LANTERN_HANGING));
}

export function church(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 6;
  const stone = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS), trim = blk(L.dry ? B.CHISELED_SANDSTONE : B.CHISELED_STONE_BRICKS);
  const tw0 = (w >> 1) - 2, tw1 = (w >> 1) + 2, nv0 = 4;
  shell(p, 0, nv0, w - 1, d - 1, 0, H, (i, v, k) => ((i === 0 || i === w - 1) && (v === nv0 || v === d - 1)) ? trim : (i === 0 || i === w - 1) && v % 3 === 0 && k >= 2 && k <= 4 ? mb(stainedGlassId((['light_blue', 'yellow', 'red', 'blue'] as DyeColor[])[(v >> 1) & 3])) : stone, mb(B.SMOOTH_STONE));
  const tH = 15;
  shell(p, tw0, 0, tw1, nv0, 0, tH, (i, v, k) => ((i === tw0 || i === tw1) && (v === 0 || v === nv0)) ? trim : k >= tH - 3 && k <= tH - 1 && i !== tw0 && i !== tw1 && v !== 0 && v !== nv0 ? AIR : k >= tH - 3 && k <= tH - 1 && (i === (w >> 1) || v === nv0 >> 1) ? AIR : stone, mb(B.SMOOTH_STONE));
  for (let v = 1; v < nv0; v++) for (let i = tw0 + 1; i < tw1; i++) for (let k = 1; k < tH; k++) p.set(i, v, k, AIR);
  for (let i = tw0 + 1; i < tw1; i++) for (let k = 1; k <= 3; k++) p.set(i, nv0, k, AIR);
  for (let v = 0; v <= nv0; v++) for (let i = tw0; i <= tw1; i++) p.set(i, v, tH - 4, stone);
  p.set(w >> 1, nv0 >> 1, tH - 4, AIR);
  ladder(p, tw0 + 1, nv0 - 1, 1, tH - 4, 0, 1);
  p.set(w >> 1, nv0 >> 1, tH - 1, mb(B.BELL));
  p.door(w >> 1, 0, 1);
  for (let v = 0; v <= nv0; v++) for (let i = tw0; i <= tw1; i++) p.set(i, v, tH, stone);
  pitch(p, tw0, 0, tw1, nv0, tH + 1, L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS, L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS, stone, true, 2, 0, 0);
  for (let v = nv0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H + 1, stone);
  if (L.dry) for (let v = nv0; v < d; v++) for (let i = 0; i < w; i++) { if (i === 0 || i === w - 1 || v === d - 1) p.set(i, v, H + 2, slab(B.CUT_SANDSTONE)); }
  else pitch(p, 0, nv0, w - 1, d - 1, H + 2, L.roof, L.roofShape, stone, false, L.rise, 1, 0);
  for (let v = nv0 + 2; v < d - 4; v += 2) for (let i = 1; i < w - 1; i++) if (Math.abs(i - (w >> 1)) > 0) p.set(i, v, 1, stair(L.wood.shape, p.face(0, 1)));
  const av = d - 3;
  for (let i = 2; i < w - 2; i++) p.set(i, av - 1, 1, slab(B.SMOOTH_STONE));
  p.set(w >> 1, av, 1, mb(NB.CHISELED_QUARTZ));
  p.set(w >> 1, av, 2, mb(B.BREWING_STAND));
  p.set((w >> 1) - 2, av, 1, mb(B.LECTERN, p.face(0, -1)));
  p.chest((w >> 1) + 2, av, 1, 'temple', 0, -1);
  for (let v = nv0 + 2; v < d - 1; v += 4) p.set(w >> 1, v, H, mb(B.LANTERN, LANTERN_HANGING));
  glow(p, w >> 1, (nv0 + d) >> 1, H + 1);
}

export function windmill(p: Plot, rng: Rng, L: EraLook): void {
  const n = p.lot.w, c = n >> 1, T = 11;
  const base = blk(L.dry ? B.SANDSTONE : B.COBBLESTONE), body = blk(L.dry ? B.SMOOTH_SANDSTONE : L.cold ? B.SPRUCE_PLANKS : terracottaId('white'));
  const t0 = c - 2, t1 = c + 2;
  for (let v = t0; v <= t1; v++) for (let i = t0; i <= t1; i++) {
    const corner = (i === t0 || i === t1) && (v === t0 || v === t1);
    if (corner) continue;
    p.set(i, v, 0, blk(L.wood.plank));
    const edge = i === t0 || i === t1 || v === t0 || v === t1;
    for (let k = 1; k <= T; k++) p.set(i, v, k, edge ? (k <= 3 ? base : k % 4 === 2 && (i === c || v === c) ? mb(GLASS_PANE) : body) : AIR);
  }
  for (let v = t0; v <= t1; v++) for (let i = t0; i <= t1; i++) p.set(i, v, T + 1, blk(L.wood.plank));
  pitch(p, t0, t0, t1, t1, T + 2, L.dry ? B.SMOOTH_SANDSTONE : L.cold ? B.SPRUCE_PLANKS : DARK.plank, L.dry ? B.SMOOTH_SANDSTONE : L.cold ? B.SPRUCE_PLANKS : DARK.shape, body, false, 1, 1, 0);
  p.door(c, t0, 1);
  ladder(p, t1 - 1, t1 - 1, 1, T, 0, 1);
  p.set(t1 - 1, t1 - 1, T + 1, AIR);
  const hub = 8, sv = t0 - 1;
  p.set(c, sv, hub, blk(L.wood.log));
  for (let t = 1; t <= 4; t++) {
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      p.set(c + di * t, sv, hub + dk * t, mb(FENCE_BASE));
      if (t >= 2) {
        const oi = dk !== 0 ? (dk > 0 ? 1 : -1) : 0, ok = di !== 0 ? (di > 0 ? -1 : 1) : 0;
        p.set(c + di * t + oi, sv, hub + dk * t + ok, mb(B.WHITE_WOOL));
      }
    }
  }
  p.set(t0 + 1, c, 1, mb(B.GRINDSTONE));
  p.set(t1 - 1, c - 1, 1, mb(B.HAY_BLOCK)); p.set(t1 - 1, c - 1, 2, mb(B.HAY_BLOCK));
  p.set(t0 + 1, t1 - 1, 1, mb(B.BARREL, p.face(0, -1)));
  p.chest(c, t1 - 1, 1, 'granary', 0, -1);
  glow(p, c, c, T + 1);
}

export function forge(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 4;
  const stone = blk(L.dry ? B.SANDSTONE : L.stone), post = blk(L.frame.log);
  shell(p, 0, 0, w - 1, d - 1, 0, H - 1, (i, v) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) ? post : v === 0 && i > 1 && i < w - 2 ? AIR : stone, mb(B.COBBLESTONE));
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H, blk(L.wood.plank));
  const peak = L.dry ? H : pitch(p, 0, 0, w - 1, d - 1, H + 1, L.roof, L.roofShape, stone, true, L.rise, 1, 1);
  const bk = d - 2;
  p.set(1, bk, 1, mb(B.BLAST_FURNACE, p.face(0, -1)));
  p.set(2, bk, 1, mb(B.FURNACE, p.face(0, -1)));
  chimney(p, 1, d - 1, 1, peak + 1, mb(B.BRICKS), true);
  p.set(w >> 1, (d >> 1) - 1, 1, mb(B.ANVIL, p.face(1, 0)));
  p.set(w - 2, bk, 1, mb(B.SMITHING_TABLE));
  p.set(w - 3, bk, 1, mb(B.GRINDSTONE, p.face(0, -1)));
  p.chest(w - 2, 1, 1, 'smith', -1, 0);
  p.set(1, 1, 1, mb(B.CAULDRON));
  p.set(w >> 1, d >> 1, H - 1, mb(B.LANTERN, LANTERN_HANGING));
}

export function factory(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 7;
  const brick = blk(L.dry ? L.wall : B.BRICKS), trim = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS);
  shell(p, 0, 0, w - 1, d - 1, 0, H, (i, v, k) => {
    if ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) return trim;
    const face = v === 0 || v === d - 1;
    const win = face ? i % 3 === 1 : v % 3 === 1;
    if (k === H) return trim;
    return win && k >= 2 && k <= H - 2 ? mb(GLASS_PANE) : brick;
  }, mb(B.SMOOTH_STONE));
  const tooth = 4;
  for (let v = 0; v < d; v++) {
    const j = v % tooth, kr = H + 1 + j;
    for (let i = 0; i < w; i++) {
      for (let k = H + 1; k <= H + tooth + 1; k++) p.set(i, v, k, AIR);
      if (j === tooth - 1) for (let k = H + 1; k < kr; k++) p.set(i, v, k, i === 0 || i === w - 1 ? brick : mb(GLASS_PANE));
      else if (v === d - 1) for (let k = H + 1; k < kr; k++) p.set(i, v, k, brick);
      p.set(i, v, kr, j === tooth - 1 ? blk(L.roof) : L.dry ? blk(L.roof) : stair(L.roofShape, p.face(0, 1)));
      if (i === 0 || i === w - 1) for (let k = H + 1; k < kr; k++) p.set(i, v, k, brick);
    }
  }
  const stacks = rng.chance(0.5) ? 2 : 1;
  const sh = 22 + rng.int(8);
  for (let s = 0; s < stacks; s++) {
    const ci = s === 0 ? 2 : w - 4, cv = d - 3;
    for (let k = 1; k <= sh; k++) for (const [di, dv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) p.set(ci + di, cv + dv, k, k % 6 === 0 ? trim : brick);
    p.set(ci, cv, sh + 1, fire()); p.set(ci + 1, cv + 1, sh + 1, fire());
  }
  const c = w >> 1;
  p.door(c, 0, 1); p.door(c - 1, 0, 1);
  for (let k = 1; k <= 3; k++) for (let i = w - 5; i <= w - 3; i++) p.set(i, 0, k, AIR);
  const lines = [3, d - 4];
  for (const v of lines) for (let i = 2; i < w - 2; i++) {
    if (Math.abs(i - c) <= 1) continue;
    const m = i % 4;
    p.set(i, v, 1, m === 0 ? mb(B.BLAST_FURNACE, p.face(0, -1)) : m === 1 ? mb(B.FURNACE, p.face(0, -1)) : m === 2 ? mb(B.ANVIL, p.face(1, 0)) : mb(B.WORKBENCH));
    if (m === 3 && rng.chance(0.5)) p.set(i, v, 2, mb(B.LANTERN));
  }
  for (let i = 1; i < w - 1; i++) if (Math.abs(i - c) > 1) p.set(i, (d >> 1), 1, mb(B.RAIL, p.lot.ux !== 0 ? 1 : 0));
  for (let n = 0; n < 6; n++) { const i = 1 + rng.int(w - 2), v = d - 2; if (Math.abs(i - c) > 1 && p.get(i, v, 1) === 0) p.set(i, v, 1, mb(B.BARREL, p.face(0, -1))); }
  p.chest(1, 1, 1, 'factory', 1, 0);
  p.chest(w - 2, d - 2, 1, 'factory', -1, 0);
  for (let v = 0; v < d - 1; v += tooth) for (let i = 3; i < w - 3; i += 5) p.set(i, v, H, mb(B.LANTERN, LANTERN_HANGING));
}

export function warehouse(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d, H = 6;
  const brick = blk(L.dry ? L.wall : B.BRICKS), board = blk(L.dry ? L.wall : L.wood.plank), trim = blk(L.trim);
  shell(p, 0, 0, w - 1, d - 1, 0, H, (i, v, k) => ((i === 0 || i === w - 1) && (v === 0 || v === d - 1)) ? trim : k <= 3 ? brick : k === H - 1 && (v === 0 || v === d - 1) && i % 3 === 1 ? mb(GLASS_PANE) : board, mb(B.SPRUCE_PLANKS));
  for (let v = 0; v < d; v++) for (let i = 0; i < w; i++) p.set(i, v, H + 1, blk(L.wood.plank));
  if (!L.dry) pitch(p, 0, 0, w - 1, d - 1, H + 2, L.roof, L.roofShape, board, true, 1, 1, 1);
  const c = w >> 1;
  for (let i = c - 1; i <= c + 1; i++) for (let k = 1; k <= 3; k++) p.set(i, 0, k, AIR);
  for (let v = 2; v < d - 1; v += 2) for (let i = 1; i < w - 1; i++) {
    if (Math.abs(i - c) <= 1) continue;
    const h = 1 + rng.int(3);
    for (let k = 1; k <= h; k++) p.set(i, v, k, rng.chance(0.6) ? mb(B.BARREL, p.face(0, -1)) : rng.chance(0.5) ? blk(L.wood.plank) : mb(B.HAY_BLOCK));
  }
  p.chest(1, 1, 1, 'factory', 1, 0);
  p.chest(w - 2, 1, 1, 'house', -1, 0);
  for (let i = 3; i < w - 3; i += 4) p.set(i, d >> 1, H, mb(B.LANTERN, LANTERN_HANGING));
}

export function station(p: Plot, rng: Rng, L: EraLook): void {
  const w = p.lot.w, d = p.lot.d;
  const brick = blk(L.dry ? L.wall : B.BRICKS), trim = blk(L.dry ? B.CUT_SANDSTONE : B.STONE_BRICKS);
  for (let v = 0; v <= 2; v++) for (let i = 0; i < w; i++) {
    p.set(i, v, 0, trim);
    p.set(i, v, 1, slab(B.SMOOTH_STONE));
    for (let k = 2; k <= 6; k++) p.set(i, v, k, AIR);
    if (v === 2 && i % 4 === 1) for (let k = 2; k <= 4; k++) p.set(i, v, k, mb(FENCE_BASE));
    p.set(i, v, 5, slab(L.wood.shape));
  }
  for (let i = 3; i < w - 3; i += 4) { p.set(i, 1, 2, stair(L.wood.shape, p.face(0, 1))); p.set(i, 1, 4, mb(B.LANTERN, LANTERN_HANGING)); }
  const b0 = 2, b1 = w - 3, v0 = 3, v1 = d - 1;
  shell(p, b0, v0, b1, v1, 1, 3, (i, v, k) => ((i === b0 || i === b1) && (v === v0 || v === v1)) ? trim : k === 2 && (v === v0 || v === v1) && i % 3 === 0 ? mb(GLASS_PANE) : brick, blk(L.floor));
  for (let v = v0; v <= v1; v++) for (let i = b0; i <= b1; i++) p.set(i, v, 5, blk(L.wood.plank));
  if (!L.dry) pitch(p, b0, v0, b1, v1, 6, L.roof, L.roofShape, brick, true, 1, 1, 1);
  const c = w >> 1;
  p.door(c, v0, 2); p.door(c, v1, 2, 0, 1);
  p.set(c, v1 + 1, 0, trim); p.set(c, v1 + 1, 1, stair(B.STONE_BRICKS, p.face(0, -1)));
  p.set(b0 + 1, v0 + 1, 2, mb(B.CARTOGRAPHY_TABLE));
  p.set(b0 + 2, v0 + 1, 2, slab(L.wood.shape, true));
  for (let i = c + 2; i < b1; i += 2) p.set(i, v1 - 1, 2, stair(L.wood.shape, p.face(0, 1)));
  p.chest(b1 - 1, v0 + 1, 2, 'shop', -1, 0);
  p.set(c, (v0 + v1) >> 1, 4, mb(B.LANTERN, LANTERN_HANGING));
}

export function eraLamp(p: Plot, L: EraLook): void {
  if (L.era === 'ancient') { p.set(0, 0, 1, blk(L.dry ? B.CHISELED_SANDSTONE : B.CHISELED_STONE_BRICKS)); p.set(0, 0, 2, fire()); return; }
  if (L.era === 'earlymodern') { for (let k = 1; k <= 3; k++) p.set(0, 0, k, mb(FENCE_BASE)); p.set(0, 0, 4, mb(B.LANTERN)); return; }
  for (let k = 1; k <= 4; k++) p.set(0, 0, k, k === 1 ? mb(B.STONE_BRICKS) : mb(B.IRON_BARS));
  p.set(0, 0, 5, mb(B.LANTERN));
}
