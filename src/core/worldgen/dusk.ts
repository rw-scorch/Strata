import { B, NB, DB, FENCE_BASE, BLOCKS, makeBlock, bid } from '../blocks';
import { I } from '../items';
import { SEA_LEVEL } from '../constants';
import { hash2, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;
interface Col { height: number; biome: { id: string }; water?: number }

function surface(get: Get, x: number, z: number, from: number): number {
  for (let y = from; y > 0; y--) {
    const v = get(x, y, z);
    if (v <= 0) continue;
    const id = bid(v), d = BLOCKS[id];
    if (!d || d.render === 'leaves' || d.render === 'cross' || d.render === 'crop' || d.render === 'ladder' || d.key.endsWith('_log') || d.key.endsWith('_wood') || d.key.includes('vine') || d.key.includes('mushroom') || d.key.includes('roots')) continue;
    return y;
  }
  return 0;
}

export const HUT_CELL = 6;

export function hutChunk(seed: number, cx: number, cz: number): boolean {
  const rx = Math.floor(cx / HUT_CELL), rz = Math.floor(cz / HUT_CELL), h = hash2(rx, rz, seed ^ 0x5a7c4e1);
  if ((h & 3) === 3) return false;
  return cx === rx * HUT_CELL + 1 + ((h >>> 4) % (HUT_CELL - 2)) && cz === rz * HUT_CELL + 1 + ((h >>> 12) % (HUT_CELL - 2));
}

export function denChunk(seed: number, cx: number, cz: number): boolean {
  return (hash2(cx, cz, seed ^ 0x3e9d7b1) & 63) === 5;
}

export function placeDusk(seed: number, cx: number, cz: number, set: Set, get: Get, colAt: (x: number, z: number) => Col, entities: GenBlockEntity[], busy: boolean, biomeAt: (x: number, z: number) => string, top: number): void {
  const mid = biomeAt(cx * 16 + 8, cz * 16 + 8);
  if (mid === 'mountains' || mid === 'snowy_mountains' || mid === 'tower_karst' || mid === 'pillar_forest') infest(seed, cx, cz, set, get, top);
  if (!busy && (mid === 'swamp' || mid === 'mangrove_swamp') && hutChunk(seed, cx, cz)) witchHut(set, get, entities, top);
  if (!busy && denChunk(seed, cx, cz)) caveDen(seed, cx, cz, set, get, entities, top);
}

function infest(seed: number, cx: number, cz: number, set: Set, get: Get, top0: number): void {
  for (let i = 0; i < 7; i++) {
    const h = hash2(cx * 31 + i, cz * 17 - i, seed ^ 0x1f35e7);
    const x = h & 15, z = (h >>> 4) & 15, top = surface(get, x, z, top0);
    if (top < 12) continue;
    const y = 4 + ((h >>> 8) % Math.max(1, Math.min(top - 8, 160)));
    const r = (h >>> 20) & 1;
    for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > r + 1) continue;
      const v = get(x + dx, y + dy, z + dz);
      if (v === B.STONE) set(x + dx, y + dy, z + dz, makeBlock(DB.INFESTED_STONE));
    }
  }
}

function witchHut(set: Set, get: Get, entities: GenBlockEntity[], top: number): void {
  const x0 = 4, z0 = 4, W = 7, D = 8;
  let ground = 0;
  for (let z = z0; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) ground = Math.max(ground, surface(get, x, z, top), SEA_LEVEL);
  const fy = ground + 3;
  if (fy + 7 >= top) return;
  const plank = B.SPRUCE_PLANKS, log = makeBlock(B.OAK_LOG), fence = makeBlock(FENCE_BASE + 1);
  for (const [px, pz] of [[x0, z0 + 1], [x0 + W - 1, z0 + 1], [x0, z0 + D - 1], [x0 + W - 1, z0 + D - 1]]) {
    let y = fy - 1;
    while (y > 1 && (get(px, y, pz) === 0 || bid(get(px, y, pz)) === B.WATER || bid(get(px, y, pz)) === B.TALL_GRASS || bid(get(px, y, pz)) === B.LILY_PAD)) { set(px, y, pz, log); y--; }
  }
  for (let z = z0; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) {
    set(x, fy, z, plank);
    for (let y = fy + 1; y <= fy + 5; y++) set(x, y, z, 0);
  }
  for (let z = z0 + 1; z < z0 + D; z++) for (let x = x0; x < x0 + W; x++) {
    const edge = x === x0 || x === x0 + W - 1 || z === z0 + 1 || z === z0 + D - 1;
    if (!edge) continue;
    const corner = (x === x0 || x === x0 + W - 1) && (z === z0 + 1 || z === z0 + D - 1);
    for (let y = fy + 1; y <= fy + 3; y++) {
      if (z === z0 + 1 && x === x0 + 3 && y <= fy + 2) continue;
      const window = !corner && y === fy + 2 && ((x === x0 || x === x0 + W - 1) && z === z0 + 4 || z === z0 + D - 1 && x === x0 + 3);
      set(x, y, z, corner ? log : window ? fence : plank);
    }
  }
  for (let x = x0; x < x0 + W; x++) { set(x, fy + 1, z0, x === x0 + 3 ? 0 : fence); }
  for (let z = z0 - 1; z <= z0 + D; z++) for (let x = x0 - 1; x <= x0 + W; x++) {
    const rim = x === x0 - 1 || x === x0 + W || z === z0 - 1 || z === z0 + D;
    set(x, fy + 4, z, rim ? log : plank);
  }
  for (let x = x0 + 1; x < x0 + W - 1; x++) set(x, fy + 5, z0 + 4, log);
  set(x0 + 1, fy + 1, z0 + D - 2, makeBlock(B.WORKBENCH));
  set(x0 + W - 2, fy + 1, z0 + D - 2, makeBlock(B.CAULDRON));
  set(x0 + W - 2, fy + 1, z0 + 2, makeBlock(B.RED_MUSHROOM));
  entities.push({ x: x0 + 3, y: fy + 1, z: z0 + 4, type: 'hut', items: [] });
  entities.push({ x: x0 + 3, y: fy + 1, z: z0 + 4, type: 'mob', items: [], mob: 'mirehag' });
}

function caveDen(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[], top: number): void {
  const r = new Rng(hash2(cx, cz, seed ^ 0x77d3e1));
  const x0 = 4 + r.int(4), z0 = 4 + r.int(4), y0 = 12 + r.int(22);
  for (let z = z0 - 1; z <= z0 + 7; z += 2) for (let x = x0 - 1; x <= x0 + 7; x += 2) if (surface(get, x, z, top) < y0 + 14) return;
  for (let y = y0; y < y0 + 5; y++) for (let z = z0; z < z0 + 7; z++) for (let x = x0; x < x0 + 7; x++) {
    if (bid(get(x, y, z)) === B.BEDROCK) continue;
    const shell = y === y0 || y === y0 + 4 || x === x0 || x === x0 + 6 || z === z0 || z === z0 + 6;
    if (shell) { if (get(x, y, z) === 0 || bid(get(x, y, z)) === B.WATER || bid(get(x, y, z)) === B.LAVA) set(x, y, z, r.chance(0.3) ? makeBlock(B.MOSSY_COBBLESTONE) : makeBlock(B.COBBLESTONE)); continue; }
    set(x, y, z, r.chance(0.32) && !(x === x0 + 3 && z === z0 + 3) ? makeBlock(NB.COBWEB) : 0);
  }
  const sx = x0 + 3, sz = z0 + 3;
  set(sx, y0 + 1, sz, makeBlock(B.SPAWNER));
  entities.push({ x: sx, y: y0 + 1, z: sz, type: 'spawner', items: [], mob: 'venomweaver' });
  const corner: [number, number] = [[x0 + 1, z0 + 1], [x0 + 5, z0 + 1], [x0 + 1, z0 + 5], [x0 + 5, z0 + 5]][r.int(4)] as [number, number];
  set(corner[0], y0 + 1, corner[1], makeBlock(B.CHEST, r.int(4)));
  entities.push({ x: corner[0], y: y0 + 1, z: corner[1], type: 'chest', items: denLoot(r) });
}

function denLoot(r: Rng): (ItemStack | null)[] {
  const out: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (id: number, n: number) => { for (let k = 0; k < 6; k++) { const i = r.int(27); if (!out[i]) { out[i] = { id, count: n }; return; } } };
  put(I.STRING, 2 + r.int(5));
  if (r.chance(0.7)) put(I.SPIDER_EYE, 1 + r.int(3));
  if (r.chance(0.6)) put(I.BREAD, 1 + r.int(3));
  if (r.chance(0.5)) put(I.IRON_INGOT, 1 + r.int(4));
  if (r.chance(0.4)) put(I.REDSTONE, 2 + r.int(6));
  if (r.chance(0.3)) put(I.GOLD_INGOT, 1 + r.int(3));
  if (r.chance(0.25)) put(I.DISC_BASE + r.int(8), 1);
  if (r.chance(0.15)) put(I.NAME_TAG, 1);
  if (r.chance(0.1)) put(I.SADDLE, 1);
  if (r.chance(0.06)) put(I.GOLDEN_APPLE, 1);
  return out;
}
