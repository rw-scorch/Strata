import { B, makeBlock, isWaterLike } from '../blocks';
import { I } from '../items';
import { SEA_LEVEL } from '../constants';
import { hash2, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const WRECK_REGION = 9, WRECK_MIN_DEPTH = 7;
const LEN = 11, MID = 7;

export function wreckChunk(seed: number, cx: number, cz: number): boolean {
  const rx = Math.floor(cx / WRECK_REGION), rz = Math.floor(cz / WRECK_REGION);
  const h = hash2(rx, rz, seed ^ 0x5c1f);
  if ((h & 7) >= 5) return false;
  return cx - rx * WRECK_REGION === (h >>> 4) % WRECK_REGION && cz - rz * WRECK_REGION === (h >>> 9) % WRECK_REGION;
}

function loot(r: Rng): (ItemStack | null)[] {
  const out: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (id: number, n: number) => { for (let k = 0; k < 8; k++) { const i = r.int(27); if (!out[i]) { out[i] = { id, count: n }; return; } } };
  put(I.IRON_INGOT, 1 + r.int(5));
  put(I.PAPER, 1 + r.int(8));
  put(I.COAL, 2 + r.int(6));
  put(I.BREAD, 1 + r.int(3));
  if (r.chance(0.6)) put(I.GOLD_NUGGET, 2 + r.int(8));
  if (r.chance(0.5)) put(I.EMERALD, 1 + r.int(3));
  if (r.chance(0.4)) put(I.LAPIS, 1 + r.int(6));
  if (r.chance(0.35)) put(I.GOLD_INGOT, 1 + r.int(3));
  if (r.chance(0.3)) put(I.COMPASS, 1);
  if (r.chance(0.25)) put(I.NAUTILUS_SHELL, 1);
  return out;
}

export function placeWreck(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[], biomeAt: (x: number, z: number) => string): boolean {
  const mid = biomeAt(cx * 16 + 8, cz * 16 + 8);
  if (mid !== 'ocean' && mid !== 'deep_ocean' && mid !== 'warm_ocean') return false;
  const r = new Rng(hash2(cx, cz, seed ^ 0x77ec));
  const x0 = 2, floorAt = (x: number, z: number) => { let y = SEA_LEVEL; while (y > 1 && (isWaterLike(get(x, y, z)) || get(x, y, z) === 0)) y--; return y; };
  const base = floorAt(x0 + 5, MID), y0 = base + 1;
  for (const [x, z] of [[x0, MID], [x0 + LEN - 1, MID], [x0 + 5, MID - 2], [x0 + 5, MID + 2]]) if (Math.abs(floorAt(x, z) - base) > 3) return false;
  if (SEA_LEVEL - base < WRECK_MIN_DEPTH || !isWaterLike(get(x0 + 5, y0, MID))) return false;
  const spruce = r.chance(0.5), plank = spruce ? B.SPRUCE_PLANKS : B.OAK_PLANKS, log = spruce ? B.SPRUCE_LOG : B.OAK_LOG;
  const rot = (x: number, y: number, z: number) => (hash2(x * 31 + y, z, seed ^ 0x2b) & 15) < 3;
  const put = (x: number, y: number, z: number, v: number) => { if (!rot(x, y, z)) set(x, y, z, v); };
  for (let i = 0; i < LEN; i++) {
    const x = x0 + i, w = i === 0 ? 0 : i === 1 || i === LEN - 1 ? 1 : 2;
    for (let dz = -w; dz <= w; dz++) {
      const z = MID + dz, edge = Math.abs(dz) === w;
      set(x, y0, z, plank);
      if (edge) { put(x, y0 + 1, z, plank); if (w > 0) put(x, y0 + 2, z, plank); }
      else if (i >= LEN - 4) put(x, y0 + 3, z, plank);
    }
  }
  for (let dz = -1; dz <= 1; dz++) { put(x0 + LEN - 1, y0 + 1, MID + dz, plank); put(x0 + LEN - 1, y0 + 2, MID + dz, plank); }
  const mast = 5 + r.int(3);
  for (let k = 1; k <= mast; k++) if (y0 + k < SEA_LEVEL - 1) set(x0 + 4, y0 + k, MID, log);
  for (let dz = -2; dz <= 2; dz++) if (dz && y0 + mast - 1 < SEA_LEVEL - 1) put(x0 + 4, y0 + mast - 1, MID + dz, makeBlock(log, 0));
  const cx0 = x0 + LEN - 3;
  set(cx0, y0 + 1, MID, B.CHEST);
  entities.push({ x: cx0, y: y0 + 1, z: MID, type: 'chest', items: loot(r) });
  return true;
}
