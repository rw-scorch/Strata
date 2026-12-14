import { addTemplates } from '../trims';
import { Rng, hash2 } from '../rng';
import { B, X, XV, makeBlock, blockId, FACING_DIRS } from '../blocks';
import { I, toolId, armorId } from '../items';
import { FALLING } from '../sim/fluids';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';
import { planRegion, FORT_REGION, type BiomeFn, type FortressPlan } from './fortress';

export type Dir = 0 | 1 | 2 | 3;
export const NORTH: Dir = 0, EAST: Dir = 1, SOUTH: Dir = 2, WEST: Dir = 3;

export type JKind = 'cross' | 'end' | 'straight' | 'cstairs' | 'balcony' | 'entrance' | 'ccross' | 'left' | 'corridor' | 'right' | 'stalk' | 'throne' | 'room' | 'stairs';
export interface JBox { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
export interface JPiece { k: JKind; o: Dir; b: JBox; depth: number; seed: number; chest: boolean }
export interface JavaFortress { java: true; seed: number; pieces: JPiece[]; x0: number; z0: number; x1: number; z1: number; y: number; start: JBox }

export const FORT_LOW = 48, FORT_HIGH = 70, FORT_REACH = 112, FORT_DEPTH = 30;
const START_Y = 64, MIN_Y = 10;

interface Weight { k: JKind; w: number; max: number; row: boolean; n: number }
const BRIDGE: [JKind, number, number, boolean][] = [['straight', 30, 0, true], ['cross', 10, 4, false], ['room', 10, 4, false], ['stairs', 10, 3, false], ['throne', 5, 2, false], ['entrance', 5, 1, false]];
const CASTLE: [JKind, number, number, boolean][] = [['corridor', 25, 0, true], ['ccross', 15, 5, false], ['right', 5, 10, false], ['left', 5, 10, false], ['cstairs', 10, 3, true], ['balcony', 7, 2, false], ['stalk', 5, 2, false]];

const SHAPE: Record<JKind, [number, number, number, number, number, number]> = {
  straight: [-1, -3, 0, 5, 10, 19], cross: [-8, -3, 0, 19, 10, 19], room: [-2, 0, 0, 7, 9, 7], stairs: [-2, 0, 0, 7, 11, 7],
  throne: [-2, 0, 0, 7, 8, 9], entrance: [-5, -3, 0, 13, 14, 13], corridor: [-1, 0, 0, 5, 7, 5], ccross: [-1, 0, 0, 5, 7, 5],
  left: [-1, 0, 0, 5, 7, 5], right: [-1, 0, 0, 5, 7, 5], cstairs: [-1, -7, 0, 5, 14, 10], balcony: [-3, 0, 0, 9, 7, 9],
  stalk: [-5, -3, 0, 13, 14, 13], end: [-1, -3, 0, 5, 10, 8],
};

export function footBox(fx: number, fy: number, fz: number, ox: number, oy: number, oz: number, w: number, h: number, d: number, o: Dir): JBox {
  const y0 = fy + oy, y1 = fy + h - 1 + oy;
  if (o === NORTH) return { x0: fx + ox, y0, z0: fz - d + 1 + oz, x1: fx + w - 1 + ox, y1, z1: fz + oz };
  if (o === WEST) return { x0: fx - d + 1 + oz, y0, z0: fz + ox, x1: fx + oz, y1, z1: fz + w - 1 + ox };
  if (o === EAST) return { x0: fx + oz, y0, z0: fz + ox, x1: fx + d - 1 + oz, y1, z1: fz + w - 1 + ox };
  return { x0: fx + ox, y0, z0: fz + oz, x1: fx + w - 1 + ox, y1, z1: fz + d - 1 + oz };
}

const hits = (a: JBox, b: JBox) => a.x1 >= b.x0 && a.x0 <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1 && a.z1 >= b.z0 && a.z0 <= b.z1;

export function planJavaFortress(seed: number, chunkX: number, chunkZ: number): JavaFortress {
  const r = new Rng(hash2(chunkX, chunkZ, seed ^ 0x4a466f72));
  const pieces: JPiece[] = [];
  const bridge: Weight[] = BRIDGE.map(([k, w, max, row]) => ({ k, w, max, row, n: 0 }));
  const castle: Weight[] = CASTLE.map(([k, w, max, row]) => ({ k, w, max, row, n: 0 }));
  let prev: Weight | null = null;
  const pending: JPiece[] = [];
  const o0 = r.int(4) as Dir;
  const sx = chunkX * 16 + 2, sz = chunkZ * 16 + 2;
  const start: JPiece = { k: 'cross', o: o0, b: { x0: sx, y0: START_Y, z0: sz, x1: sx + 18, y1: START_Y + 9, z1: sz + 18 }, depth: 0, seed: 0, chest: false };
  pieces.push(start);

  const create = (k: JKind, fx: number, fy: number, fz: number, o: Dir, depth: number): JPiece | null => {
    const [ox, oy, oz, w, h, d] = SHAPE[k];
    const b = footBox(fx, fy, fz, ox, oy, oz, w, h, d, o);
    if (b.y0 <= MIN_Y || pieces.some((p) => hits(p.b, b))) return null;
    const p: JPiece = { k, o, b, depth, seed: 0, chest: false };
    if (k === 'left' || k === 'right') p.chest = r.int(3) === 0;
    if (k === 'end') p.seed = r.int(0x7fffffff);
    return p;
  };
  const pick = (list: Weight[], fx: number, fy: number, fz: number, o: Dir, depth: number): JPiece | null => {
    let total = 0, open = false;
    for (const w of list) { total += w.w; if (w.max > 0 && w.n < w.max) open = true; }
    if (open && total > 0 && depth <= FORT_DEPTH) {
      for (let tries = 0; tries < 5; tries++) {
        let sel = r.int(total);
        for (const w of [...list]) {
          sel -= w.w;
          if (sel >= 0) continue;
          if ((w.max > 0 && w.n >= w.max) || (w === prev && !w.row)) break;
          const p = create(w.k, fx, fy, fz, o, depth);
          if (p) {
            w.n++;
            prev = w;
            if (w.max > 0 && w.n >= w.max) list.splice(list.indexOf(w), 1);
            return p;
          }
        }
      }
    }
    return create('end', fx, fy, fz, o, depth);
  };
  const grow = (from: JPiece, fx: number, fy: number, fz: number, o: Dir, castleSide: boolean) => {
    if (Math.abs(fx - start.b.x0) > FORT_REACH || Math.abs(fz - start.b.z0) > FORT_REACH) { create('end', fx, fy, fz, o, from.depth); return; }
    const p = pick(castleSide ? castle : bridge, fx, fy, fz, o, from.depth + 1);
    if (p) { pieces.push(p); pending.push(p); }
  };
  const forward = (p: JPiece, xo: number, yo: number, c = false) => {
    const b = p.b;
    if (p.o === NORTH) grow(p, b.x0 + xo, b.y0 + yo, b.z0 - 1, p.o, c);
    else if (p.o === SOUTH) grow(p, b.x0 + xo, b.y0 + yo, b.z1 + 1, p.o, c);
    else if (p.o === WEST) grow(p, b.x0 - 1, b.y0 + yo, b.z0 + xo, p.o, c);
    else grow(p, b.x1 + 1, b.y0 + yo, b.z0 + xo, p.o, c);
  };
  const left = (p: JPiece, yo: number, zo: number, c = false) => {
    const b = p.b;
    if (p.o === NORTH || p.o === SOUTH) grow(p, b.x0 - 1, b.y0 + yo, b.z0 + zo, WEST, c);
    else grow(p, b.x0 + zo, b.y0 + yo, b.z0 - 1, NORTH, c);
  };
  const right = (p: JPiece, yo: number, zo: number, c = false) => {
    const b = p.b;
    if (p.o === NORTH || p.o === SOUTH) grow(p, b.x1 + 1, b.y0 + yo, b.z0 + zo, EAST, c);
    else grow(p, b.x0 + zo, b.y0 + yo, b.z1 + 1, SOUTH, c);
  };
  const expand = (p: JPiece) => {
    switch (p.k) {
      case 'cross': forward(p, 8, 3); left(p, 3, 8); right(p, 3, 8); break;
      case 'straight': forward(p, 1, 3); break;
      case 'cstairs': forward(p, 1, 0, true); break;
      case 'balcony': {
        const zo = p.o === WEST || p.o === NORTH ? 5 : 1;
        left(p, 0, zo, r.int(8) > 0);
        right(p, 0, zo, r.int(8) > 0);
        break;
      }
      case 'entrance': forward(p, 5, 3, true); break;
      case 'ccross': forward(p, 1, 0, true); left(p, 0, 1, true); right(p, 0, 1, true); break;
      case 'left': left(p, 0, 1, true); break;
      case 'corridor': forward(p, 1, 0, true); break;
      case 'right': right(p, 0, 1, true); break;
      case 'stalk': forward(p, 5, 3, true); forward(p, 5, 11, true); break;
      case 'room': forward(p, 2, 0); left(p, 0, 2); right(p, 0, 2); break;
      case 'stairs': right(p, 6, 2); break;
      default: break;
    }
  };
  expand(start);
  while (pending.length) expand(pending.splice(r.int(pending.length), 1)[0]);

  let y0 = Infinity, y1 = -Infinity;
  for (const p of pieces) { y0 = Math.min(y0, p.b.y0); y1 = Math.max(y1, p.b.y1); }
  const span = FORT_HIGH - FORT_LOW + 1 - (y1 - y0 + 1);
  const dy = (span > 1 ? FORT_LOW + r.int(span) : FORT_LOW) - y0;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  pieces.forEach((p, i) => {
    p.b.y0 += dy; p.b.y1 += dy;
    if (!p.seed) p.seed = hash2(i, p.b.x0 ^ p.b.z0, seed) || 1;
    x0 = Math.min(x0, p.b.x0); z0 = Math.min(z0, p.b.z0); x1 = Math.max(x1, p.b.x1); z1 = Math.max(z1, p.b.z1);
  });
  return { java: true, seed, pieces, x0, z0, x1, z1, y: start.b.y0 + 5, start: start.b };
}

const javaCache = new Map<string, JavaFortress>();

export function javaFortressFor(seed: number, plan: FortressPlan): JavaFortress {
  const cx = Math.floor(plan.ox / 16), cz = Math.floor(plan.oz / 16);
  const key = `${seed}:${cx}:${cz}`;
  let f = javaCache.get(key);
  if (!f) {
    f = planJavaFortress(seed, cx, cz);
    if (javaCache.size > 32) javaCache.delete(javaCache.keys().next().value!);
    javaCache.set(key, f);
  }
  return f;
}

const PAD = 176;
export function javaFortressesNear(seed: number, x0: number, z0: number, x1: number, z1: number, biome?: BiomeFn): JavaFortress[] {
  const out: JavaFortress[] = [];
  for (let rx = Math.floor((x0 - PAD) / FORT_REGION); rx <= Math.floor((x1 + PAD) / FORT_REGION); rx++)
    for (let rz = Math.floor((z0 - PAD) / FORT_REGION); rz <= Math.floor((z1 + PAD) / FORT_REGION); rz++) {
      const plan = planRegion(seed, rx, rz, biome).fort;
      if (!plan) continue;
      const f = javaFortressFor(seed, plan);
      if (f.x1 >= x0 && f.x0 <= x1 && f.z1 >= z0 && f.z0 <= z1) out.push(f);
    }
  return out;
}

export function fortressPieceAt(f: JavaFortress, x: number, y: number, z: number): JPiece | null {
  for (const p of f.pieces) if (x >= p.b.x0 && x <= p.b.x1 && y >= p.b.y0 && y <= p.b.y1 && z >= p.b.z0 && z <= p.b.z1) return p;
  return null;
}

export function javaFortressLoot(r: Rng): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(27).fill(null);
  const n = (a: number, b: number) => a + r.int(b - a + 1);
  const table: [number, () => ItemStack][] = [
    [5, () => ({ id: I.AETHERITE, count: n(1, 3) })], [5, () => ({ id: I.IRON_INGOT, count: n(1, 5) })],
    [15, () => ({ id: I.GOLD_INGOT, count: n(1, 3) })], [5, () => ({ id: toolId(3, 3), count: 1 })],
    [5, () => ({ id: armorId(2, 1), count: 1 })], [5, () => ({ id: I.FLINT_AND_STEEL, count: 1 })],
    [5, () => ({ id: I.NETHER_WART, count: n(3, 7) })], [10, () => ({ id: I.SADDLE, count: 1 })],
    [2, () => ({ id: B.OBSIDIAN, count: n(2, 4) })],
  ];
  const total = table.reduce((s, t) => s + t[0], 0);
  const rolls = n(2, 4);
  for (let i = 0; i < rolls; i++) {
    let q = r.int(total);
    for (const [w, mk] of table) if ((q -= w) < 0) { let slot = r.int(27); for (let t = 0; t < 27 && items[slot]; t++) slot = (slot + 1) % 27; items[slot] = mk(); break; }
  }
  return addTemplates(items, [['rib', 1 / 15]]);
}

type Get = (x: number, y: number, z: number) => number;
type Set = (x: number, y: number, z: number, v: number) => void;

const NB = X(XV.NETHER_BRICKS), FENCE = B.NETHER_BRICK_FENCE, SOUL = X(XV.SOUL_SAND), STAIR_MAT = 18;
const facingIndex = (dx: number, dz: number) => FACING_DIRS.findIndex(([a, b]) => a === dx && b === dz);
export const L_NORTH: [number, number] = [0, 1], L_SOUTH: [number, number] = [0, -1], L_EAST: [number, number] = [1, 0], L_WEST: [number, number] = [-1, 0];

export function worldDir(o: Dir, [dx, dz]: [number, number]): [number, number] {
  if (o === NORTH) return [dx, -dz || 0];
  if (o === SOUTH) return [dx, dz];
  if (o === WEST) return [-dz || 0, dx];
  return [dz, dx];
}

export function worldPos(p: JPiece, x: number, y: number, z: number): [number, number, number] {
  const b = p.b;
  if (p.o === NORTH) return [b.x0 + x, b.y0 + y, b.z1 - z];
  if (p.o === SOUTH) return [b.x0 + x, b.y0 + y, b.z0 + z];
  if (p.o === WEST) return [b.x1 - z, b.y0 + y, b.z0 + x];
  return [b.x0 + z, b.y0 + y, b.z0 + x];
}

export function stampJavaFortress(f: JavaFortress, bx: number, bz: number, S: number, set: Set, get: Get, entities: GenBlockEntity[]): void {
  if (f.x1 < bx || f.x0 >= bx + S || f.z1 < bz || f.z0 >= bz + S) return;
  for (const p of f.pieces) {
    if (p.b.x1 < bx || p.b.x0 >= bx + S || p.b.z1 < bz || p.b.z0 >= bz + S) continue;
    drawPiece(p, bx, bz, S, set, get, entities);
  }
}

function drawPiece(p: JPiece, bx: number, bz: number, S: number, set: Set, get: Get, entities: GenBlockEntity[]): void {
  const inC = (x: number, z: number) => x >= bx && x < bx + S && z >= bz && z < bz + S;
  const at = (lx: number, ly: number, lz: number) => worldPos(p, lx, ly, lz);
  const put = (v: number, lx: number, ly: number, lz: number) => {
    const [x, y, z] = at(lx, ly, lz);
    if (inC(x, z) && y > 0 && y < 127) set(x - bx, y, z - bz, v);
  };
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) put(v, x, y, z);
  };
  const air = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => box(x0, y0, z0, x1, y1, z1, 0);
  const nb = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => box(x0, y0, z0, x1, y1, z1, NB);
  const fence = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => box(x0, y0, z0, x1, y1, z1, FENCE);
  const stair = (d: [number, number]) => { const [wx, wz] = worldDir(p.o, d); return makeBlock(B.STAIRS, STAIR_MAT | (facingIndex(wx, wz) << 5)); };
  const column = (lx: number, lz: number) => {
    const [x, y0, z] = at(lx, -1, lz);
    if (!inC(x, z)) return;
    for (let y = y0; y > 1; y--) {
      const v = get(x - bx, y, z - bz);
      if (v !== 0 && blockId(v) !== B.LAVA && v !== B.FIRE) break;
      set(x - bx, y, z - bz, NB);
    }
  };
  const chest = (lx: number, ly: number, lz: number, face: [number, number]) => {
    const [x, y, z] = at(lx, ly, lz);
    if (!inC(x, z)) return;
    const [fx, fz] = worldDir(p.o, face);
    set(x - bx, y, z - bz, makeBlock(B.CHEST, Math.max(0, facingIndex(fx, fz))));
    entities.push({ x: x - bx, y, z: z - bz, type: 'chest', items: javaFortressLoot(new Rng(p.seed ^ 0x6e657468)) });
  };

  switch (p.k) {
    case 'cross': {
      nb(7, 3, 0, 11, 4, 18); nb(0, 3, 7, 18, 4, 11);
      air(8, 5, 0, 10, 7, 18); air(0, 5, 8, 18, 7, 10);
      nb(7, 5, 0, 7, 5, 7); nb(7, 5, 11, 7, 5, 18); nb(11, 5, 0, 11, 5, 7); nb(11, 5, 11, 11, 5, 18);
      nb(0, 5, 7, 7, 5, 7); nb(11, 5, 7, 18, 5, 7); nb(0, 5, 11, 7, 5, 11); nb(11, 5, 11, 18, 5, 11);
      nb(7, 2, 0, 11, 2, 5); nb(7, 2, 13, 11, 2, 18); nb(7, 0, 0, 11, 1, 3); nb(7, 0, 15, 11, 1, 18);
      for (let x = 7; x <= 11; x++) for (let z = 0; z <= 2; z++) { column(x, z); column(x, 18 - z); }
      nb(0, 2, 7, 5, 2, 11); nb(13, 2, 7, 18, 2, 11); nb(0, 0, 7, 3, 1, 11); nb(15, 0, 7, 18, 1, 11);
      for (let x = 0; x <= 2; x++) for (let z = 7; z <= 11; z++) { column(x, z); column(18 - x, z); }
      break;
    }
    case 'end': {
      const r = new Rng(p.seed);
      for (let x = 0; x <= 4; x++) for (let y = 3; y <= 4; y++) nb(x, y, 0, x, y, r.int(8));
      nb(0, 5, 0, 0, 5, r.int(8));
      nb(4, 5, 0, 4, 5, r.int(8));
      for (let x = 0; x <= 4; x++) nb(x, 2, 0, x, 2, r.int(5));
      for (let x = 0; x <= 4; x++) for (let y = 0; y <= 1; y++) nb(x, y, 0, x, y, r.int(3));
      break;
    }
    case 'straight': {
      nb(0, 3, 0, 4, 4, 18); air(1, 5, 0, 3, 7, 18);
      nb(0, 5, 0, 0, 5, 18); nb(4, 5, 0, 4, 5, 18);
      nb(0, 2, 0, 4, 2, 5); nb(0, 2, 13, 4, 2, 18); nb(0, 0, 0, 4, 1, 3); nb(0, 0, 15, 4, 1, 18);
      for (let x = 0; x <= 4; x++) for (let z = 0; z <= 2; z++) { column(x, z); column(x, 18 - z); }
      for (const x of [0, 4]) { fence(x, 1, 1, x, 4, 1); fence(x, 3, 4, x, 4, 4); fence(x, 3, 14, x, 4, 14); fence(x, 1, 17, x, 4, 17); }
      break;
    }
    case 'cstairs': {
      const st = stair(L_SOUTH);
      for (let s = 0; s <= 9; s++) {
        const floor = Math.max(1, 7 - s), roof = Math.min(Math.max(floor + 5, 14 - s), 13);
        nb(0, 0, s, 4, floor, s);
        air(1, floor + 1, s, 3, roof - 1, s);
        if (s <= 6) for (let x = 1; x <= 3; x++) put(st, x, floor + 1, s);
        nb(0, roof, s, 4, roof, s);
        nb(0, floor + 1, s, 0, roof - 1, s); nb(4, floor + 1, s, 4, roof - 1, s);
        if ((s & 1) === 0) { fence(0, floor + 2, s, 0, floor + 3, s); fence(4, floor + 2, s, 4, floor + 3, s); }
        for (let x = 0; x <= 4; x++) column(x, s);
      }
      break;
    }
    case 'balcony': {
      nb(0, 0, 0, 8, 1, 8); air(0, 2, 0, 8, 5, 8); nb(0, 6, 0, 8, 6, 5);
      nb(0, 2, 0, 2, 5, 0); nb(6, 2, 0, 8, 5, 0);
      fence(1, 3, 0, 1, 4, 0); fence(7, 3, 0, 7, 4, 0);
      nb(0, 2, 4, 8, 2, 8); air(1, 1, 4, 2, 2, 4); air(6, 1, 4, 7, 2, 4);
      fence(0, 3, 8, 8, 3, 8);
      fence(0, 3, 6, 0, 3, 7); fence(8, 3, 6, 8, 3, 7);
      nb(0, 3, 4, 0, 5, 5); nb(8, 3, 4, 8, 5, 5); nb(1, 3, 5, 2, 5, 5); nb(6, 3, 5, 7, 5, 5);
      fence(1, 4, 5, 1, 5, 5); fence(7, 4, 5, 7, 5, 5);
      for (let z = 0; z <= 5; z++) for (let x = 0; x <= 8; x++) column(x, z);
      break;
    }
    case 'entrance': case 'stalk': {
      nb(0, 3, 0, 12, 4, 12); air(0, 5, 0, 12, 13, 12);
      nb(0, 5, 0, 1, 12, 12); nb(11, 5, 0, 12, 12, 12);
      nb(2, 5, 11, 4, 12, 12); nb(8, 5, 11, 10, 12, 12); nb(5, 9, 11, 7, 12, 12);
      nb(2, 5, 0, 4, 12, 1); nb(8, 5, 0, 10, 12, 1); nb(5, 9, 0, 7, 12, 1);
      nb(2, 11, 2, 10, 12, 10);
      if (p.k === 'entrance') fence(5, 8, 0, 7, 8, 0);
      for (let i = 1; i <= 11; i += 2) {
        fence(i, 10, 0, i, 11, 0); fence(i, 10, 12, i, 11, 12); fence(0, 10, i, 0, 11, i); fence(12, 10, i, 12, 11, i);
        put(NB, i, 13, 0); put(NB, i, 13, 12); put(NB, 0, 13, i); put(NB, 12, 13, i);
        if (i !== 11) { put(FENCE, i + 1, 13, 0); put(FENCE, i + 1, 13, 12); put(FENCE, 0, 13, i + 1); put(FENCE, 12, 13, i + 1); }
      }
      put(FENCE, 0, 13, 0); put(FENCE, 0, 13, 12); put(FENCE, 12, 13, 12); put(FENCE, 12, 13, 0);
      for (let z = 3; z <= 9; z += 2) { fence(1, 7, z, 1, 8, z); fence(11, 7, z, 11, 8, z); }
      if (p.k === 'stalk') {
        const up = stair(L_NORTH);
        for (let i = 0; i <= 6; i++) {
          const z = i + 4;
          for (let x = 5; x <= 7; x++) put(up, x, 5 + i, z);
          if (z >= 5 && z <= 8) nb(5, 5, z, 7, i + 4, z);
          else if (z >= 9 && z <= 10) nb(5, 8, z, 7, i + 4, z);
          if (i >= 1) air(5, 6 + i, z, 7, 9 + i, z);
        }
        for (let x = 5; x <= 7; x++) put(up, x, 12, 11);
        fence(5, 6, 7, 5, 7, 7); fence(7, 6, 7, 7, 7, 7);
        air(5, 13, 12, 7, 13, 12);
        nb(2, 5, 2, 3, 5, 3); nb(2, 5, 9, 3, 5, 10); nb(2, 5, 4, 2, 5, 8);
        nb(9, 5, 2, 10, 5, 3); nb(9, 5, 9, 10, 5, 10); nb(10, 5, 4, 10, 5, 8);
        const west = stair(L_WEST), east = stair(L_EAST);
        for (const z of [2, 3, 9, 10]) { put(west, 4, 5, z); put(east, 8, 5, z); }
        box(3, 4, 4, 4, 4, 8, SOUL); box(8, 4, 4, 9, 4, 8, SOUL);
        box(3, 5, 4, 4, 5, 8, makeBlock(B.NETHER_WART, 0)); box(8, 5, 4, 9, 5, 8, makeBlock(B.NETHER_WART, 0));
      }
      nb(4, 2, 0, 8, 2, 12); nb(0, 2, 4, 12, 2, 8);
      nb(4, 0, 0, 8, 1, 3); nb(4, 0, 9, 8, 1, 12); nb(0, 0, 4, 3, 1, 8); nb(9, 0, 4, 12, 1, 8);
      for (let x = 4; x <= 8; x++) for (let z = 0; z <= 2; z++) { column(x, z); column(x, 12 - z); }
      for (let x = 0; x <= 2; x++) for (let z = 4; z <= 8; z++) { column(x, z); column(12 - x, z); }
      if (p.k === 'entrance') {
        nb(5, 5, 5, 7, 5, 7); air(6, 1, 6, 6, 4, 6);
        put(NB, 6, 0, 6);
        put(B.LAVA, 6, 5, 6);
        for (let y = 1; y <= 4; y++) put(makeBlock(B.LAVA, FALLING | 1), 6, y, 6);
      }
      break;
    }
    case 'ccross': {
      nb(0, 0, 0, 4, 1, 4); air(0, 2, 0, 4, 5, 4);
      nb(0, 2, 0, 0, 5, 0); nb(4, 2, 0, 4, 5, 0); nb(0, 2, 4, 0, 5, 4); nb(4, 2, 4, 4, 5, 4);
      nb(0, 6, 0, 4, 6, 4);
      for (let x = 0; x <= 4; x++) for (let z = 0; z <= 4; z++) column(x, z);
      break;
    }
    case 'left': case 'corridor': case 'right': {
      nb(0, 0, 0, 4, 1, 4); air(0, 2, 0, 4, 5, 4);
      if (p.k === 'left') {
        nb(4, 2, 0, 4, 5, 4); fence(4, 3, 1, 4, 4, 1); fence(4, 3, 3, 4, 4, 3);
        nb(0, 2, 0, 0, 5, 0); nb(0, 2, 4, 3, 5, 4); fence(1, 3, 4, 1, 4, 4); fence(3, 3, 4, 3, 4, 4);
        if (p.chest) chest(3, 2, 3, L_WEST);
      } else if (p.k === 'right') {
        nb(0, 2, 0, 0, 5, 4); fence(0, 3, 1, 0, 4, 1); fence(0, 3, 3, 0, 4, 3);
        nb(4, 2, 0, 4, 5, 0); nb(1, 2, 4, 4, 5, 4); fence(1, 3, 4, 1, 4, 4); fence(3, 3, 4, 3, 4, 4);
        if (p.chest) chest(1, 2, 3, L_EAST);
      } else {
        nb(0, 2, 0, 0, 5, 4); nb(4, 2, 0, 4, 5, 4);
        for (const x of [0, 4]) { fence(x, 3, 1, x, 4, 1); fence(x, 3, 3, x, 4, 3); }
      }
      nb(0, 6, 0, 4, 6, 4);
      for (let x = 0; x <= 4; x++) for (let z = 0; z <= 4; z++) column(x, z);
      break;
    }
    case 'throne': {
      air(0, 2, 0, 6, 7, 7);
      nb(1, 0, 0, 5, 1, 7); nb(1, 2, 1, 5, 2, 7); nb(1, 3, 2, 5, 3, 7); nb(1, 4, 3, 5, 4, 7);
      nb(1, 2, 0, 1, 4, 2); nb(5, 2, 0, 5, 4, 2); nb(1, 5, 2, 1, 5, 3); nb(5, 5, 2, 5, 5, 3);
      nb(0, 5, 3, 0, 5, 8); nb(6, 5, 3, 6, 5, 8); nb(1, 5, 8, 5, 5, 8);
      put(FENCE, 1, 6, 3); put(FENCE, 5, 6, 3); put(FENCE, 0, 6, 3); put(FENCE, 6, 6, 3);
      fence(0, 6, 4, 0, 6, 7); fence(6, 6, 4, 6, 6, 7);
      put(FENCE, 0, 6, 8); put(FENCE, 6, 6, 8);
      fence(1, 6, 8, 5, 6, 8); fence(1, 7, 8, 5, 7, 8); fence(2, 8, 8, 4, 8, 8);
      const [sx, sy, sz] = at(3, 5, 5);
      if (inC(sx, sz)) { set(sx - bx, sy, sz - bz, B.SPAWNER); entities.push({ x: sx - bx, y: sy, z: sz - bz, type: 'spawner', items: [], mob: 'flarewisp' }); }
      for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) column(x, z);
      break;
    }
    case 'room': {
      nb(0, 0, 0, 6, 1, 6); air(0, 2, 0, 6, 7, 6);
      nb(0, 2, 0, 1, 6, 0); nb(0, 2, 6, 1, 6, 6); nb(5, 2, 0, 6, 6, 0); nb(5, 2, 6, 6, 6, 6);
      nb(0, 2, 0, 0, 6, 1); nb(0, 2, 5, 0, 6, 6); nb(6, 2, 0, 6, 6, 1); nb(6, 2, 5, 6, 6, 6);
      nb(2, 6, 0, 4, 6, 0); fence(2, 5, 0, 4, 5, 0); nb(2, 6, 6, 4, 6, 6); fence(2, 5, 6, 4, 5, 6);
      nb(0, 6, 2, 0, 6, 4); fence(0, 5, 2, 0, 5, 4); nb(6, 6, 2, 6, 6, 4); fence(6, 5, 2, 6, 5, 4);
      for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) column(x, z);
      break;
    }
    case 'stairs': {
      nb(0, 0, 0, 6, 1, 6); air(0, 2, 0, 6, 10, 6);
      nb(0, 2, 0, 1, 8, 0); nb(5, 2, 0, 6, 8, 0); nb(0, 2, 1, 0, 8, 6); nb(6, 2, 1, 6, 8, 6); nb(1, 2, 6, 5, 8, 6);
      fence(0, 3, 2, 0, 5, 4); fence(6, 3, 2, 6, 5, 2); fence(6, 3, 4, 6, 5, 4);
      put(NB, 5, 2, 5); nb(4, 2, 5, 4, 3, 5); nb(3, 2, 5, 3, 4, 5); nb(2, 2, 5, 2, 5, 5); nb(1, 2, 5, 1, 6, 5);
      nb(1, 7, 1, 5, 7, 4); air(6, 8, 2, 6, 8, 4);
      nb(2, 6, 0, 4, 8, 0); fence(2, 5, 0, 4, 5, 0);
      for (let x = 0; x <= 6; x++) for (let z = 0; z <= 6; z++) column(x, z);
      break;
    }
  }
}
