import { B, AXIS_X, AXIS_Z, sp, SPECIES } from '../blocks';
import type { TreeSet } from './trees';
import { vine } from './trees';

type Rnd = (n: number) => number;
type Ground = (x: number, z: number) => number;

const lay = (v: number, dx: number, dz: number) => Math.abs(dx) >= Math.abs(dz) ? v | (AXIS_X << 8) : v | (AXIS_Z << 8);

function blob(set: TreeSet, x: number, y: number, z: number, rx: number, ry: number, leaf: number, rnd: Rnd): void {
  const R = Math.ceil(rx), H = Math.ceil(ry);
  for (let dy = -H; dy <= H; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const e = (dx * dx + dz * dz) / (rx * rx) + (dy * dy) / (ry * ry);
    if (e > 1 || (e > 0.72 && rnd(4) === 0)) continue;
    set(x + dx, y + dy, z + dz, leaf, true);
  }
}

function limb(set: TreeSet, x: number, y: number, z: number, dx: number, dz: number, len: number, rise: number, log: number): [number, number, number] {
  let px = x, py = y, pz = z;
  for (let i = 1; i <= len; i++) {
    px = x + Math.round(dx * i); pz = z + Math.round(dz * i); py = y + Math.round((rise * i) / len);
    set(px, py, pz, lay(log, dx, dz), false);
  }
  return [px, py, pz];
}

function trunk(set: TreeSet, x: number, y: number, z: number, h: number, w: number, log: number, ground: Ground): void {
  for (let ox = 0; ox < w; ox++) for (let oz = 0; oz < w; oz++) {
    const g = ground(x + ox, z + oz);
    for (let yy = Math.min(y, g + 1); yy < y + h; yy++) set(x + ox, yy, z + oz, log, false);
  }
}

function buttress(set: TreeSet, x: number, y: number, z: number, w: number, log: number, rnd: Rnd, ground: Ground): void {
  const c = (w - 1) / 2;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    if (rnd(3) === 0) continue;
    const reach = 1 + rnd(3);
    for (let i = 1; i <= reach; i++) {
      const bx = Math.round(x + c + dx * (c + i)), bz = Math.round(z + c + dz * (c + i));
      const top = y + reach - i + 1;
      for (let yy = ground(bx, bz) + 1; yy <= top; yy++) set(bx, yy, bz, log, false);
    }
  }
}

export function grandOak(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground, log = B.OAK_LOG as number, leaf = B.OAK_LEAVES as number): void {
  const w = h >= 21 ? 2 : 1;
  trunk(set, x, y, z, h, w, log, ground);
  if (w === 2) buttress(set, x, y, z, 2, log, rnd, ground);
  const c = (w - 1) / 2, top = y + h;
  const limbs = 4 + rnd(3);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rnd(100) / 60;
    const by = y + Math.floor(h * (0.5 + (rnd(40) / 100)));
    const len = 3 + rnd(3) + (w - 1) * 2;
    const [ex, ey, ez] = limb(set, Math.round(x + c), by, Math.round(z + c), Math.cos(a), Math.sin(a), len, 2 + rnd(3), log);
    blob(set, ex, ey + 1, ez, 3 + rnd(2), 2.2, leaf, rnd);
  }
  blob(set, Math.round(x + c), top, Math.round(z + c), 4 + w, 3, leaf, rnd);
}

export function silverBirch(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground): void {
  const log = B.BIRCH_LOG as number, leaf = B.BIRCH_LEAVES as number;
  trunk(set, x, y, z, h, 1, log, ground);
  const crown = Math.floor(h * 0.45);
  for (let i = 0; i < 3; i++) {
    const a = rnd(628) / 100, by = y + h - crown + rnd(crown - 2);
    const [ex, ey, ez] = limb(set, x, by, z, Math.cos(a), Math.sin(a), 2, 1, log);
    blob(set, ex, ey, ez, 2, 1.6, leaf, rnd);
  }
  blob(set, x, y + h - Math.floor(crown / 2), z, 2.6, crown / 2 + 1, leaf, rnd);
}

export function spire(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground, giant = false): void {
  const log = B.SPRUCE_LOG as number, leaf = B.SPRUCE_LEAVES as number;
  const w = giant || h >= 34 ? 2 : 1;
  trunk(set, x, y, z, h, w, log, ground);
  if (giant) buttress(set, x, y, z, 2, log, rnd, ground);
  const c = (w - 1) / 2, top = y + h;
  const start = y + Math.floor(h * (giant ? 0.55 : 0.3));
  const maxR = giant ? 5 : w === 2 ? 5 : 4;
  for (let ly = top + 1; ly >= start; ly--) {
    const t = (top + 1 - ly) / (top + 1 - start);
    const ring = (top - ly) % 4;
    const r = Math.max(0, Math.round(t * maxR) - (ring === 3 ? 2 : ring === 0 ? 0 : 1));
    for (let dz = -r; dz <= r + w - 1; dz++) for (let dx = -r; dx <= r + w - 1; dx++) {
      const ex = dx < 0 ? -dx : dx > w - 1 ? dx - (w - 1) : 0, ez = dz < 0 ? -dz : dz > w - 1 ? dz - (w - 1) : 0;
      const d = ex * ex + ez * ez;
      if (d > r * r + 1 || (d > (r - 1) * (r - 1) + r && rnd(3) === 0)) continue;
      set(x + dx, ly, z + dz, leaf, true);
    }
    if (ring === 0 && r >= 3) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) limb(set, Math.round(x + c), ly, Math.round(z + c), dx, dz, r - 1, 0, log);
  }
  set(Math.round(x + c), top + 2, Math.round(z + c), leaf, true);
}

export function canopyGiant(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground): void {
  const log = B.JUNGLE_LOG as number, leaf = B.JUNGLE_LEAVES as number;
  trunk(set, x, y, z, h, 2, log, ground);
  buttress(set, x, y, z, 2, log, rnd, ground);
  const top = y + h;
  const limbs = 4 + rnd(2);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rnd(80) / 60;
    const by = top - 4 - rnd(6);
    const [ex, ey, ez] = limb(set, x + (Math.cos(a) > 0 ? 1 : 0), by, z + (Math.sin(a) > 0 ? 1 : 0), Math.cos(a), Math.sin(a), 4 + rnd(3), 3, log);
    blob(set, ex, ey + 1, ez, 4, 1.6, leaf, rnd);
  }
  blob(set, x, top, z, 5, 2.2, leaf, rnd);
  for (let i = 4; i < h - 6; i++) for (const [ox, oz, dx, dz] of [[-1, 0, 1, 0], [2, 1, -1, 0], [1, -1, 0, 1], [0, 2, 0, -1]]) if (rnd(4) === 0) set(x + ox, y + i, z + oz, vine(dx, dz), true);
}

export function rainforestTree(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground): void {
  const log = B.JUNGLE_LOG as number, leaf = B.JUNGLE_LEAVES as number;
  trunk(set, x, y, z, h, 1, log, ground);
  for (let i = 0; i < 3; i++) {
    const a = rnd(628) / 100;
    const [ex, ey, ez] = limb(set, x, y + h - 3 - rnd(3), z, Math.cos(a), Math.sin(a), 3, 2, log);
    blob(set, ex, ey + 1, ez, 2.5, 1.5, leaf, rnd);
  }
  blob(set, x, y + h, z, 3.5, 2, leaf, rnd);
  for (let i = 2; i < h - 3; i++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rnd(5) === 0) set(x - dx, y + i, z - dz, vine(dx, dz), true);
}

export function duskOak(set: TreeSet, x: number, y: number, z: number, h: number, rnd: Rnd, ground: Ground): void {
  const log = sp(B.OAK_LOG, SPECIES.DARK_OAK), leaf = sp(B.OAK_LEAVES, SPECIES.DARK_OAK);
  trunk(set, x, y, z, h, 2, log, ground);
  buttress(set, x, y, z, 2, log, rnd, ground);
  const top = y + h;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    if (rnd(4) === 0) continue;
    const [ex, ey, ez] = limb(set, x + (dx > 0 ? 1 : 0), top - 3 - rnd(3), z + (dz > 0 ? 1 : 0), dx * 0.8, dz * 0.8, 3 + rnd(3), 2, log);
    blob(set, ex, ey + 1, ez, 3.2, 1.6, leaf, rnd);
  }
  blob(set, x, top, z, 5.5, 2.4, leaf, rnd);
}
