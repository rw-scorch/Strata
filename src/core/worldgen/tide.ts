import { B, NB, TB, makeBlock, bid, isWaterLike, DOUBLE_UPPER } from '../blocks';
import { I } from '../items';
import { SEA_LEVEL } from '../constants';
import { hash2, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';
import { templeChunk } from '../sim/tide';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const TEMPLE_SIZE = 13, TEMPLE_MIN_DEPTH = 11;

function seabed(get: Get, x: number, z: number): number {
  let y = SEA_LEVEL;
  if (!isWaterLike(get(x, y, z))) return -1;
  while (y > 1 && isWaterLike(get(x, y, z))) y--;
  return y;
}

const still = (v: number) => bid(v) === B.WATER && v >>> 8 === 0;
const soft = (v: number) => { const id = bid(v); return id === B.SAND || id === B.GRAVEL || id === B.DIRT || id === B.CLAY; };

export function placeTide(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[], busy: boolean, biomeAt: (x: number, z: number) => string): void {
  const mid = biomeAt(cx * 16 + 8, cz * 16 + 8);
  const sea = mid === 'ocean' || mid === 'deep_ocean' || mid === 'warm_ocean';
  if (!sea && mid !== 'river') return;
  const temple = !busy && (mid === 'deep_ocean' || mid === 'ocean') && templeChunk(seed, cx, cz) && sunkenTemple(seed, cx, cz, set, get, entities);
  if (temple) return;
  for (let i = 0; i < 6; i++) {
    const h = hash2(cx * 13 + i, cz * 29 - i, seed ^ 0x2b7e151);
    const x = h & 15, z = (h >>> 4) & 15, fy = seabed(get, x, z);
    if (fy < 2 || fy > SEA_LEVEL - 3 || !soft(get(x, fy, z)) || !still(get(x, fy + 1, z)) || !still(get(x, fy + 2, z))) continue;
    set(x, fy + 1, z, makeBlock(TB.TALL_SEAGRASS));
    set(x, fy + 2, z, makeBlock(TB.TALL_SEAGRASS, DOUBLE_UPPER));
  }
  if (mid !== 'warm_ocean') return;
  for (let i = 0; i < 5; i++) {
    const h = hash2(cx * 7 - i, cz * 11 + i, seed ^ 0x61c8864);
    if ((h >>> 20) & 1) continue;
    const x = h & 15, z = (h >>> 4) & 15, fy = seabed(get, x, z);
    if (fy < 2 || fy > SEA_LEVEL - 2 || !still(get(x, fy + 1, z))) continue;
    const under = bid(get(x, fy, z));
    if (under !== B.SAND && under !== B.EXT) continue;
    set(x, fy + 1, z, makeBlock(TB.SEA_PICKLE + ((h >>> 8) & 3)));
  }
}

function vault(r: Rng): (ItemStack | null)[] {
  const out: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (id: number, n: number) => { for (let k = 0; k < 8; k++) { const i = r.int(27); if (!out[i]) { out[i] = { id, count: n }; return; } } };
  out[13] = { id: I.HEART_OF_THE_SEA, count: 1 };
  put(I.GOLD_INGOT, 3 + r.int(5));
  put(I.PRISMARINE_CRYSTALS, 2 + r.int(5));
  put(I.PRISMARINE_SHARD, 4 + r.int(8));
  if (r.chance(0.7)) put(I.NAUTILUS_SHELL, 1 + r.int(2));
  if (r.chance(0.6)) put(TB.WET_SPONGE, 1 + r.int(3));
  if (r.chance(0.5)) put(I.EMERALD, 1 + r.int(4));
  return out;
}

function sunkenTemple(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[]): boolean {
  const N = TEMPLE_SIZE, x0 = 1, z0 = 1, x1 = x0 + N - 1, z1 = z0 + N - 1, mx = x0 + 6, mz = z0 + 6;
  let base = 0;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [mx, mz], [mx, z0], [mx, z1], [x0, mz], [x1, mz]]) {
    const f = seabed(get, x, z);
    if (f < 2) return false;
    base = Math.max(base, f);
  }
  if (SEA_LEVEL - base < TEMPLE_MIN_DEPTH) return false;
  const r = new Rng(hash2(cx, cz, seed ^ 0x4f1bbcd));
  const P = makeBlock(NB.PRISMARINE), BR = makeBlock(NB.PRISMARINE_BRICKS), D = makeBlock(NB.DARK_PRISMARINE), L = makeBlock(NB.SEA_LANTERN), W = B.WATER;
  const y0 = base + 1, top = y0 + 6;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    for (let y = base; y > 1; y--) { const v = get(x, y, z); if (v !== 0 && !isWaterLike(v) && y < base) break; set(x, y, z, P); }
    set(x, y0, z, (x + z) % 4 === 0 ? D : BR);
    const edge = x === x0 || x === x1 || z === z0 || z === z1;
    const corner = (x === x0 || x === x1) && (z === z0 || z === z1);
    const post = edge && (corner || (x - x0) % 4 === 0 && (z === z0 || z === z1) || (z - z0) % 4 === 0 && (x === x0 || x === x1));
    const door = edge && ((Math.abs(x - mx) <= 1 && (z === z0 || z === z1)) || (Math.abs(z - mz) <= 1 && (x === x0 || x === x1)));
    for (let y = y0 + 1; y < top; y++) {
      if (!edge) { set(x, y, z, W); continue; }
      if (door && y <= y0 + 3) { set(x, y, z, W); continue; }
      const window = !post && !door && y === y0 + 3;
      set(x, y, z, window ? W : post ? D : y === top - 1 ? BR : P);
    }
    set(x, top, z, (x - x0) % 4 === 2 && (z - z0) % 4 === 2 ? L : BR);
  }
  for (let z = mz - 3; z <= mz + 3; z++) for (let x = mx - 3; x <= mx + 3; x++) set(x, top + 1, z, Math.abs(x - mx) === 3 || Math.abs(z - mz) === 3 ? D : P);
  for (let z = mz - 1; z <= mz + 1; z++) for (let x = mx - 1; x <= mx + 1; x++) set(x, top + 2, z, x === mx && z === mz ? L : BR);
  for (let z = mz - 2; z <= mz + 2; z++) for (let x = mx - 2; x <= mx + 2; x++) {
    const shell = Math.abs(x - mx) === 2 || Math.abs(z - mz) === 2;
    for (let y = y0 + 1; y <= y0 + 4; y++) {
      if (!shell && y < y0 + 4) { set(x, y, z, W); continue; }
      const gap = x === mx && z === mz - 2 && y <= y0 + 2;
      set(x, y, z, gap ? W : y === y0 + 4 && !shell ? L : D);
    }
  }
  set(mx, y0 + 1, mz, makeBlock(B.CHEST, 2));
  entities.push({ x: mx, y: y0 + 1, z: mz, type: 'chest', items: vault(r) });
  set(mx - 1, y0 + 1, mz + 1, makeBlock(B.GOLD_BLOCK));
  set(mx + 1, y0 + 1, mz + 1, makeBlock(B.GOLD_BLOCK));
  const sx = r.chance(0.5) ? x0 + 1 : x1 - 3, sz = r.chance(0.5) ? z0 + 1 : z1 - 3;
  for (let z = sz; z < sz + 3; z++) for (let x = sx; x < sx + 3; x++) if (r.chance(0.65)) set(x, y0 + 1, z, makeBlock(TB.WET_SPONGE));
  entities.push({ x: x0 + 2, y: y0 + 2, z: mz, type: 'mob', items: [], mob: 'elderwarden' });
  entities.push({ x: mx, y: Math.min(top + 4, SEA_LEVEL - 1), z: mz, type: 'mob', items: [], mob: 'spinewarden' });
  entities.push({ x: x1 - 2, y: y0 + 2, z: z0 + 2, type: 'mob', items: [], mob: 'spinewarden' });
  entities.push({ x: x0 + 2, y: y0 + 2, z: z1 - 2, type: 'mob', items: [], mob: 'spinewarden' });
  return true;
}
