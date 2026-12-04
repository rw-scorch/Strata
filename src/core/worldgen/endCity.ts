import { Rng } from '../rng';
import { B, CB, FACING_DIRS, makeBlock, stainedGlassId, SHAPE_MATS, SLAB_TOP, shapeBlock } from '../blocks';
import { I } from '../items';
import type { ItemStack } from '../inventory';

export interface CityCell { x: number; y: number; z: number; v: number }
export interface CityEnt { x: number; y: number; z: number; type: 'mob' | 'chest' | 'frame'; mob?: string; items?: (ItemStack | null)[]; face?: number }
export interface CityPlan { cells: Map<number, number>; ents: CityEnt[]; reach: number }

export const CITY_REACH = 60;

const key = (x: number, y: number, z: number) => ((x + 256) * 512 + (y + 128)) * 512 + (z + 256);
export function cityCell(k: number): [number, number, number] {
  const z = (k % 512) - 256, r = Math.floor(k / 512), y = (r % 512) - 128, x = Math.floor(r / 512) - 256;
  return [x, y, z];
}

const P = makeBlock(CB.PURPUR_BLOCK, 0), PIL = makeBlock(CB.PURPUR_PILLAR, 0), BRK = makeBlock(CB.END_STONE_BRICKS, 0), ROD = makeBlock(CB.END_ROD, 0);
const PI = SHAPE_MATS.findIndex((m) => m.id === CB.PURPUR_BLOCK);
const SLAB = makeBlock(B.SLAB, PI | SLAB_TOP), SLAB_LO = makeBlock(B.SLAB, PI);
const stair = (f: number) => shapeBlock(PI, true, (f & 3) << 5);
const ladder = (f: number) => makeBlock(B.LADDER, f & 3);
const DIR = FACING_DIRS;
const SIX = [[1, 0], [-1, 0], [9, 9], [9, 9], [0, 1], [0, -1]];

type Box = [number, number, number, number, number, number];
const hit = (a: Box, b: Box) => a[0] <= b[3] && a[3] >= b[0] && a[1] <= b[4] && a[4] >= b[1] && a[2] <= b[5] && a[5] >= b[2];

export function planCity(seed: number, ship: boolean, floors: number, loot: (r: Rng) => (ItemStack | null)[]): CityPlan {
  let best: CityPlan | null = null;
  for (let k = 0; k < 4; k++) {
    const p = growCity((seed ^ Math.imul(k, 0x9e3779b1)) >>> 0, ship, floors, loot);
    if (!best || p.cells.size > best.cells.size) best = p;
    if (best.cells.size >= 7000) break;
  }
  return best!;
}

function growCity(seed: number, ship: boolean, floors: number, loot: (r: Rng) => (ItemStack | null)[]): CityPlan {
  const r = new Rng(seed ^ 0x5ee2);
  const cells = new Map<number, number>();
  const ents: CityEnt[] = [];
  const used: Box[] = [];
  const GL = stainedGlassId(r.chance(0.5) ? 'magenta' : 'purple');
  const put = (x: number, y: number, z: number, v: number) => cells.set(key(x, y, z), v);
  const fill = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, v); };
  const free = (b: Box) => !used.some((u) => hit(u, b)) && Math.max(Math.abs(b[0]), Math.abs(b[3]), Math.abs(b[2]), Math.abs(b[5])) <= CITY_REACH && b[1] >= -4 && b[4] < 190;
  const claim = (b: Box) => used.push(b);
  const mob = (x: number, y: number, z: number) => ents.push({ x, y, z, type: 'mob', mob: 'shellward' });
  const chest = (x: number, y: number, z: number) => { put(x, y, z, B.CHEST); ents.push({ x, y, z, type: 'chest', items: loot(r) }); };
  let shipDone = !ship, elytra = false, chests = 0;

  const room = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, floor = BRK) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const shell = x === x0 || x === x1 || z === z0 || z === z1 || y === y0 || y === y1;
      put(x, y, z, shell ? (y === y0 ? floor : P) : 0);
    }
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) for (let y = y0; y <= y1; y++) put(x, y, z, PIL);
  };
  const door = (cx: number, y: number, cz: number, d: number) => { const [dx, dz] = DIR[d]; for (let k = -1; k <= 1; k++) for (let h = 1; h <= 3; h++) put(cx + (dz ? k : 0), y + h, cz + (dx ? k : 0), 0); };
  const windows = (x0: number, y: number, z0: number, x1: number, z1: number) => {
    const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1;
    for (const [x, z] of [[x0, mz], [x1, mz], [mx, z0], [mx, z1]]) if (r.chance(0.75)) { put(x, y, z, GL); put(x, y + 1, z, GL); }
  };

  const bridge = (sx: number, sy: number, sz: number, d: number, len: number, dy: number): [number, number, number] => {
    const [dx, dz] = DIR[d];
    let y = sy;
    const rampAt = dy ? 2 + r.int(Math.max(1, len - Math.abs(dy) - 3)) : -1;
    for (let i = 0; i < len; i++) {
      const x = sx + dx * i, z = sz + dz * i;
      const ramp = dy !== 0 && i >= rampAt && i < rampAt + Math.abs(dy);
      for (let k = -1; k <= 1; k++) put(x + (dz ? k : 0), y, z + (dx ? k : 0), (i + k) % 5 === 0 ? BRK : P);
      for (const k of [-2, 2]) {
        const rx = x + (dz ? k : 0), rz = z + (dx ? k : 0);
        put(rx, y, rz, BRK);
        if (i % 4 === 1) put(rx, y + 1, rz, ROD); else put(rx, y + 1, rz, SLAB_LO);
      }
      if (ramp) {
        const up = dy > 0, f = DIR.findIndex(([a, c]) => a === dx * (up ? 1 : -1) && c === dz * (up ? 1 : -1));
        if (up) { for (let k = -1; k <= 1; k++) put(x + (dz ? k : 0), y + 1, z + (dx ? k : 0), stair(f)); y++; }
        else { y--; for (let k = -1; k <= 1; k++) { put(x + (dz ? k : 0), y + 1, z + (dx ? k : 0), stair(f)); put(x + (dz ? k : 0), y, z + (dx ? k : 0), P); } }
      }
      for (let k = -1; k <= 1; k++) for (let h = ramp && dy > 0 ? 2 : 1; h <= 3; h++) put(x + (dz ? k : 0), y + h, z + (dx ? k : 0), 0);
    }
    return [sx + dx * (len - 1), y, sz + dz * (len - 1)];
  };

  const shipAt = (ox: number, oy: number, oz: number, d: number): boolean => {
    const rot = (d - 1 + 4) & 3;
    const T = (u: number, v: number): [number, number] => { let x = u, z = v; for (let i = 0; i < rot; i++) [x, z] = [-z, x]; return [ox + x, oz + z]; };
    const corners = [T(1, -5), T(28, 5)];
    const b: Box = [Math.min(corners[0][0], corners[1][0]), oy - 5, Math.min(corners[0][1], corners[1][1]), Math.max(corners[0][0], corners[1][0]), oy + 12, Math.max(corners[0][1], corners[1][1])];
    if (!free(b)) return false;
    claim(b);
    const sp = (u: number, y: number, v: number, val: number) => { const [x, z] = T(u, v); put(x, y, z, val); };
    const sy = oy + 1, s0 = 2;
    for (let u = 0; u <= 26; u++) {
      const w = u < 5 ? 1 + Math.floor(u / 2) : u > 21 ? 1 + Math.floor((26 - u) / 2) : 4;
      const depth = u < 3 || u > 23 ? 1 : u < 6 || u > 20 ? 2 : 3;
      for (let dy = 0; dy <= depth; dy++) {
        const ww = Math.max(0, w - (dy === 0 ? 1 : 0));
        for (let v = -ww; v <= ww; v++) sp(s0 + u, sy - depth + dy, v, Math.abs(v) === ww || dy === 0 ? (dy === 0 ? B.OBSIDIAN : P) : 0);
      }
      for (let v = -w; v <= w; v++) sp(s0 + u, sy, v, P);
      if (u > 1 && u < 25) { sp(s0 + u, sy + 1, -w, BRK); sp(s0 + u, sy + 1, w, BRK); }
    }
    for (let y = sy + 1; y <= sy + 11; y++) sp(s0 + 13, y, 0, PIL);
    for (let v = -4; v <= 4; v++) sp(s0 + 13, sy + 9, v, PIL);
    for (const v of [-4, 4]) sp(s0 + 13, sy + 10, v, ROD);
    for (let u = 2; u <= 8; u++) for (let y = sy; y <= sy + 5; y++) for (let v = -3; v <= 3; v++) { const shell = u === 2 || u === 8 || Math.abs(v) === 3 || y === sy || y === sy + 5; sp(s0 + u, y, v, shell ? P : 0); }
    for (let y = sy + 1; y <= sy + 2; y++) sp(s0 + 8, y, 0, 0);
    sp(s0 + 8, sy + 3, 0, GL);
    const [cx, cz] = T(s0 + 3, 0);
    chest(cx, sy + 1, cz); chests++;
    const [fx, fz] = T(s0 + 2, 0);
    const face = SIX.findIndex(([a, c]) => a === DIR[d][0] && c === DIR[d][1]);
    ents.push({ x: fx, y: sy + 3, z: fz, type: 'frame', items: [{ id: I.ELYTRA, count: 1 }], face: Math.max(0, face) });
    elytra = true;
    const [hx, hz] = T(s0 + 4, 2);
    chest(hx, sy - 2, hz); chests++;
    const [dx2, dz2] = T(s0 + 26, 0);
    put(dx2, sy + 1, dz2, makeBlock(CB.DRAGON_HEAD, rot));
    const [m1x, m1z] = T(s0 + 6, 2), [m2x, m2z] = T(s0 + 20, -2);
    mob(m1x, sy + 1, m1z); mob(m2x, sy + 1, m2z);
    for (let i = 1; i <= 2; i++) { const [px, pz] = T(i, 0); for (let v = -1; v <= 1; v++) { const [qx, qz] = T(i, v); put(qx, sy, qz, P); } put(px, sy + 1, pz, 0); }
    return true;
  };

  const house = (x: number, y: number, z: number, from: number, depth: number): boolean => {
    const hw = 2 + r.int(2), hd = 2 + r.int(2), h = 5;
    const [fx, fz] = DIR[from];
    const cx = x - fx * (fx ? hw : 0), cz = z - fz * (fz ? hd : 0);
    const b: Box = [cx - hw, y, cz - hd, cx + hw, y + h, cz + hd];
    if (!free(b)) return false;
    claim(b);
    room(cx - hw, y, cz - hd, cx + hw, y + h, cz + hd);
    door(x, y, z, from);
    windows(cx - hw, y + 2, cz - hd, cx + hw, cz + hd);
    for (let zz = cz - hd + 1; zz <= cz + hd - 1; zz++) for (let xx = cx - hw + 1; xx <= cx + hw - 1; xx++) if (((xx + zz) & 1) === 0) put(xx, y + h + 1, zz, SLAB_LO);
    if (r.chance(0.7)) { chest(cx + hw - 1, y + 1, cz + hd - 1); chests++; }
    if (r.chance(0.6)) mob(cx - hw + 1, y + 1, cz - hd + 1);
    if (depth < 3 && r.chance(0.55) && tower(cx, y + h, cz, -1, depth + 1, 2)) {
      for (let yy = y + 1; yy <= y + h; yy++) put(cx - 1, yy, cz, ladder(3));
      for (let yy = y + 1; yy < y + h; yy++) put(cx - 2, yy, cz, PIL);
    }
    return true;
  };

  const fat = (x: number, y: number, z: number, from: number): boolean => {
    const R = 3, n = 3 + r.int(2), hh = n * 5;
    const [fx, fz] = DIR[from];
    const cx = x - fx * (R + 0), cz = z - fz * (R + 0);
    const b: Box = [cx - R - 1, y, cz - R - 1, cx + R + 1, y + hh + 8, cz + R + 1];
    if (!free(b)) return false;
    claim(b);
    room(cx - R, y, cz - R, cx + R, y + hh, cz + R);
    door(x, y, z, from);
    for (let f = 1; f < n; f++) { fill(cx - R + 1, y + f * 5, cz - R + 1, cx + R - 1, y + f * 5, cz + R - 1, P); windows(cx - R, y + f * 5 - 3, cz - R, cx + R, cz + R); if (r.chance(0.6)) mob(cx + 2, y + f * 5 + 1, cz + 2); }
    for (let f = 0; f < n; f++) for (const [bx, bz] of [[cx - R - 1, cz], [cx + R + 1, cz], [cx, cz - R - 1], [cx, cz + R + 1]]) if (r.chance(0.4)) put(bx, y + f * 5 + 4, bz, SLAB);
    const lx = cx + (from === 1 ? -(R - 1) : R - 1), lz = cz;
    const lf = from === 1 ? 3 : 1;
    for (let yy = y + 1; yy <= y + hh; yy++) { put(lx, yy, lz, ladder(lf)); }
    const ty = y + hh;
    room(cx - R, ty, cz - R, cx + R, ty + 6, cz + R, P);
    put(lx, ty, lz, ladder(lf));
    windows(cx - R, ty + 2, cz - R, cx + R, cz + R);
    chest(cx + 1, ty + 1, cz + 2); chest(cx - 1, ty + 1, cz - 2); chests += 2;
    if (!elytra && ship) { ents.push({ x: cx, y: ty + 3, z: cz - R + 1, type: 'frame', items: [{ id: I.ELYTRA, count: 1 }], face: 4 }); elytra = true; }
    mob(cx, ty + 1, cz); mob(cx - 2, ty + 5, cz + 2);
    for (const [ax, az] of [[cx - R, cz - R], [cx + R, cz - R], [cx - R, cz + R], [cx + R, cz + R]]) put(ax, ty + 7, az, ROD);
    return true;
  };

  const tower = (x: number, y: number, z: number, from: number, depth: number, R: number): boolean => {
    const n = 3 + r.int(depth === 0 ? Math.max(3, floors) : 4), hh = n * 4;
    const b: Box = [x - R, y + 1, z - R, x + R, y + hh + 1, z + R];
    if (!free(b)) return false;
    claim(b);
    room(x - R, y, z - R, x + R, y + hh, z + R, P);
    if (from >= 0) door(x + DIR[from][0] * R, y, z + DIR[from][1] * R, from);
    const lad = from >= 0 ? (from + 1) & 3 : 3;
    const [ldx, ldz] = DIR[lad];
    const lx = x + ldx * (R - 1), lz = z + ldz * (R - 1);
    for (let f = 0; f < n; f++) {
      if (f > 0) { fill(x - R + 1, y + f * 4, z - R + 1, x + R - 1, y + f * 4, z + R - 1, P); if (r.chance(0.35)) mob(x - ldx, y + f * 4 + 1, z - ldz); }
      windows(x - R, y + f * 4 + 2, z - R, x + R, z + R);
    }
    for (let yy = y + 1; yy <= y + hh; yy++) put(lx, yy, lz, ladder(lad));
    for (const [ax, az] of [[x - R, z - R], [x + R, z - R], [x - R, z + R], [x + R, z + R]]) { put(ax, y + hh + 1, az, BRK); }
    for (let i = -R; i <= R; i++) for (const [ax, az] of [[x + i, z - R], [x + i, z + R], [x - R, z + i], [x + R, z + i]]) if ((i & 1) === 0) put(ax, y + hh + 1, az, SLAB_LO);
    const top = y + hh;
    const dirs = [0, 1, 2, 3].filter((d) => d !== from).sort(() => r.next() - 0.5);
    let exits = depth >= 6 ? 0 : 1 + r.int(depth === 0 ? 3 : 2);
    const exits0 = exits;
    for (const d of dirs) {
      if (exits <= 0) break;
      const len = 8 + r.int(10), dy = r.chance(0.45) ? 0 : r.chance(0.72) ? 4 : -4;
      const [dx, dz] = DIR[d];
      const sx = x + dx * (R + 1), sz = z + dz * (R + 1);
      const ex = sx + dx * (len - 1), ez = sz + dz * (len - 1);
      const bb: Box = [Math.min(sx, ex) - (dz ? 2 : 0), Math.min(top, top + dy), Math.min(sz, ez) - (dx ? 2 : 0), Math.max(sx, ex) + (dz ? 2 : 0), Math.max(top, top + dy) + 4, Math.max(sz, ez) + (dx ? 2 : 0)];
      if (!free(bb)) continue;
      const mUsed = used.length, mEnts = ents.length;
      const snap = new Map(cells);
      claim(bb);
      const [bx2, by2, bz2] = bridge(sx, top, sz, d, len, dy);
      const nx = bx2 + dx, nz = bz2 + dz, back = (d + 2) & 3;
      let ok = false;
      const roll = r.next();
      if (!shipDone && depth >= 2 && roll < 0.4) ok = shipDone = shipAt(bx2, by2 - 1, bz2, d);
      if (!ok && roll < 0.74 && depth < 6) { const R2 = r.chance(0.85) ? 2 : 3; ok = tower(nx + dx * R2, by2, nz + dz * R2, back, depth + 1, R2); }
      if (!ok && roll < 0.88) ok = house(nx, by2, nz, back, depth + 1);
      if (!ok) ok = fat(nx, by2, nz, back);
      if (!ok) { cells.clear(); for (const [k, v] of snap) cells.set(k, v); used.length = mUsed; ents.length = mEnts; continue; }
      for (let k = -1; k <= 1; k++) for (let h = 1; h <= 3; h++) put(sx - dx + (dz ? k : 0), top + h, sz - dz + (dx ? k : 0), 0);
      exits--;
    }
    for (const [ax, az] of [[x - R, z - R], [x + R, z + R]]) put(ax, top + 2, az, ROD);
    if (exits === exits0 && free([x, top + 2, z, x, top + 12, z])) {
      const sh = 3 + r.int(6);
      for (let yy = top + 1; yy <= top + sh; yy++) put(x, yy, z, PIL);
      put(x, top + sh + 1, z, ROD);
      claim([x, top + 2, z, x, top + sh + 1, z]);
    }
    return true;
  };

  const hw = 6, base = 6;
  claim([-hw, 0, -hw, hw, base, hw]);
  room(-hw, 0, -hw, hw, base, hw);
  door(0, 0, -hw, 0);
  for (let y = 1; y <= 3; y++) for (let x = -1; x <= 1; x++) put(x, y, -hw - 1, 0);
  for (let x = -1; x <= 1; x++) { put(x, 0, -hw - 1, BRK); put(x, 0, -hw - 2, stair(2)); }
  windows(-hw, 3, -hw, hw, hw);
  put(0, base + 1, -hw, ROD);
  mob(4, 1, 4);
  for (let y = 1; y <= base; y++) put(-1, y, 0, ladder(3));
  for (let y = 1; y < base; y++) put(-2, y, 0, PIL);
  tower(0, base, 0, -1, 0, 2);
  for (let y = base; y <= base + 1; y++) put(-1, y, 0, ladder(3));
  if (!shipDone) {
    for (const d of [1, 3, 2, 0]) {
      const [dx, dz] = DIR[d];
      if (shipAt(dx * (hw + 2), base + 2, dz * (hw + 2), d)) { shipDone = true; break; }
    }
  }
  if (chests < 2) { chest(hw - 1, 1, hw - 1); chest(-hw + 1, 1, hw - 1); }
  let reach = 0;
  for (const k of cells.keys()) { const [x, , z] = cityCell(k); reach = Math.max(reach, Math.abs(x), Math.abs(z)); }
  return { cells, ents, reach };
}
