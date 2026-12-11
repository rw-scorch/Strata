import { B, bid, isWaterLike } from '../blocks';
import { I } from '../items';
import { SEA_LEVEL } from '../constants';
import { hash2, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';
import { wreckChunk } from './wreck';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const RUIN_REGION = 7, RUIN_MIN_DEPTH = 5;

export function ruinChunk(seed: number, cx: number, cz: number): boolean {
  const rx = Math.floor(cx / RUIN_REGION), rz = Math.floor(cz / RUIN_REGION);
  const h = hash2(rx, rz, seed ^ 0x0ce4);
  if ((h & 15) >= 10) return false;
  if (cx - rx * RUIN_REGION !== (h >>> 4) % RUIN_REGION || cz - rz * RUIN_REGION !== (h >>> 9) % RUIN_REGION) return false;
  return !wreckChunk(seed, cx, cz);
}

function loot(r: Rng): (ItemStack | null)[] {
  const out: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (id: number, n: number) => { for (let k = 0; k < 8; k++) { const i = r.int(27); if (!out[i]) { out[i] = { id, count: n }; return; } } };
  put(I.COAL, 1 + r.int(4));
  put(I.ROTTEN_FLESH, 1 + r.int(5));
  put(I.GOLD_NUGGET, 1 + r.int(6));
  if (r.chance(0.7)) put(I.BREAD, 1 + r.int(2));
  if (r.chance(0.5)) put(I.EMERALD, 1 + r.int(2));
  if (r.chance(0.45)) put(I.IRON_NUGGET, 2 + r.int(6));
  if (r.chance(0.35)) put(I.LAPIS, 1 + r.int(4));
  if (r.chance(0.3)) put(I.PRISMARINE_SHARD, 1 + r.int(4));
  if (r.chance(0.15)) put(I.GOLD_INGOT, 1 + r.int(2));
  return out;
}

export function placeRuin(seed: number, cx: number, cz: number, put: Set, get: Get, entities: GenBlockEntity[], biomeAt: (x: number, z: number) => string): boolean {
  const mid = biomeAt(cx * 16 + 8, cz * 16 + 8), warm = mid === 'warm_ocean';
  if (!warm && mid !== 'ocean' && mid !== 'deep_ocean') return false;
  const r = new Rng(hash2(cx, cz, seed ^ 0x51ab));
  const w = 5 + r.int(3), d = 5 + r.int(3), x0 = 3 + r.int(3), z0 = 3 + r.int(3), x1 = x0 + w - 1, z1 = z0 + d - 1;
  const floorAt = (x: number, z: number) => { let y = SEA_LEVEL; while (y > 1 && (isWaterLike(get(x, y, z)) || get(x, y, z) === 0)) y--; return y; };
  const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1, base = floorAt(mx, mz);
  if (SEA_LEVEL - base < RUIN_MIN_DEPTH) return false;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) if (Math.abs(floorAt(x, z) - base) > 2) return false;
  const pick = (x: number, y: number, z: number) => {
    const h = hash2(x * 31 + y * 7, z, seed ^ 0x3d) % 100;
    if (warm) return h < 50 ? B.SANDSTONE : h < 80 ? B.CUT_SANDSTONE : h < 95 ? B.SMOOTH_SANDSTONE : B.CHISELED_SANDSTONE;
    return h < 55 ? B.STONE_BRICKS : h < 80 ? B.MOSSY_STONE_BRICKS : h < 95 ? B.CRACKED_STONE_BRICKS : B.MOSSY_COBBLESTONE;
  };
  const tops = new Map<number, number>();
  const set: Set = (x, y, z, v) => {
    put(x, y, z, v);
    const k = z * 16 + x;
    if (y > (tops.get(k) ?? -1)) tops.set(k, y);
    for (let yy = y - 1, n = 0; yy > 1 && n < 6; yy--, n++) { const b = get(x, yy, z); if (b !== 0 && !isWaterLike(b)) break; put(x, yy, z, pick(x, yy, z)); }
  };
  const door = r.int(4), doorAt = 1 + r.int(Math.max(1, (door < 2 ? w : d) - 2));
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const edgeX = x === x0 || x === x1, edgeZ = z === z0 || z === z1, h = hash2(x, z, seed ^ 0x9e1) & 15;
    if (h < 12) set(x, base, z, edgeX || edgeZ || h < 8 ? pick(x, base, z) : warm ? B.SAND : B.GRAVEL);
    if (!edgeX && !edgeZ) continue;
    const isDoor = (door === 0 && z === z0 && x === x0 + doorAt) || (door === 1 && z === z1 && x === x0 + doorAt) || (door === 2 && x === x0 && z === z0 + doorAt) || (door === 3 && x === x1 && z === z0 + doorAt);
    if (isDoor) continue;
    const tall = edgeX && edgeZ ? 2 + (h & 1) : h < 4 ? 0 : h < 10 ? 1 : h < 14 ? 2 : 3;
    for (let k = 1; k <= tall && base + k < SEA_LEVEL - 1; k++) set(x, base + k, z, pick(x, base + k, z));
  }
  const px = x0 + 1 + r.int(Math.max(1, w - 2)), pz = z0 + 1 + r.int(Math.max(1, d - 2));
  for (let k = 1; k <= 2; k++) if (base + k < SEA_LEVEL - 1) set(px, base + k, pz, k === 2 ? (warm ? B.CHISELED_SANDSTONE : B.CHISELED_STONE_BRICKS) : pick(px, base + k, pz));
  let qx = mx, qz = mz;
  if (qx === px && qz === pz) qx = qx > x0 + 1 ? qx - 1 : qx + 1;
  const qy = Math.max(base, floorAt(qx, qz)) + 1;
  set(qx, qy, qz, B.CHEST);
  entities.push({ x: qx, y: qy, z: qz, type: 'chest', items: loot(r) });
  for (const [k, top] of tops) {
    const x = k & 15, z = k >> 4;
    for (let y = top + 1; y <= SEA_LEVEL; y++) { const v = get(x, y, z); if (!isWaterLike(v) || bid(v) === B.WATER) break; put(x, y, z, B.WATER); }
  }
  return true;
}
