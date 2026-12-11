import { B, WB, FENCE_BASE, BLOCKS, FACING_DIRS, makeBlock, bid, sp, SPECIES, BAMBOO_THICK } from '../blocks';
import { I } from '../items';
import { hash2 } from '../rng';
import type { GenBlockEntity } from './WorldGenerator';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

const NEST_CHANCE: Record<string, number> = { plains: 0.18, meadow: 0.35, forest: 0.08, birch_forest: 0.12, cherry_grove: 0.3, dappled_forest: 0.1, savanna: 0.04 };
const BAMBOO_BIOMES = new Set(['jungle', 'tower_karst']);
export const CAGE_CELL = 6;

function surface(get: Get, x: number, z: number, from: number): number {
  for (let y = from; y > 0; y--) {
    const v = get(x, y, z);
    if (v <= 0) continue;
    const d = BLOCKS[bid(v)];
    if (!d || d.render === 'leaves' || d.render === 'cross' || d.render === 'crop' || d.key.endsWith('_log') || d.key.includes('vine') || d.fluid) continue;
    return y;
  }
  return -1;
}

function soil(v: number): boolean { const id = bid(v); return id === B.GRASS || id === B.DIRT || id === B.SNOWY_GRASS; }

export function cageChunk(seed: number, cx: number, cz: number): boolean {
  const gx = Math.floor(cx / CAGE_CELL), gz = Math.floor(cz / CAGE_CELL);
  const h = hash2(gx, gz, seed ^ 0x51a7c0de);
  return cx === gx * CAGE_CELL + (h % CAGE_CELL) && cz === gz * CAGE_CELL + ((h >>> 8) % CAGE_CELL) && ((h >>> 16) & 3) === 0;
}

export function placeWild(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[], busy: boolean, biomeAt: (x: number, z: number) => string, top: number): void {
  const mid = biomeAt(cx * 16 + 8, cz * 16 + 8);
  const nest = NEST_CHANCE[mid];
  if (nest && ((hash2(cx, cz, seed ^ 0x6e657374) >>> 8) & 0xffff) / 65536 < nest) beeNest(seed, cx, cz, set, get, entities, top);
  if (BAMBOO_BIOMES.has(mid)) bamboo(seed, cx, cz, set, get, top, mid === 'tower_karst' ? 5 : 3);
  if (mid === 'snowy_mountains') powderSnow(seed, cx, cz, set, get, top);
  if (!busy && mid === 'dark_forest' && cageChunk(seed, cx, cz)) allayCage(set, get, entities, top);
  for (const e of entities) {
    if (e.type !== 'chest' || e.items[13]?.id !== I.HEART_OF_THE_SEA) continue;
    if ((hash2(cx * 3, cz * 5, seed ^ 0x736e6966) & 1) !== 0) continue;
    const free = e.items.findIndex((s, i) => !s && i !== 13);
    if (free >= 0) e.items[free] = { id: WB.SNIFFER_EGG, count: 1 };
  }
}

function beeNest(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[], top: number): void {
  const trunks: [number, number, number, number][] = [];
  for (let z = 1; z < 15; z++) for (let x = 1; x < 15; x++) {
    let y = top;
    while (y > 1 && get(x, y, z) <= 0) y--;
    if (BLOCKS[bid(get(x, y, z))]?.render !== 'leaves') continue;
    while (y > 1 && BLOCKS[bid(get(x, y, z))]?.render === 'leaves') y--;
    const log = bid(get(x, y, z));
    if (log === B.OAK_LOG || log === B.BIRCH_LOG) trunks.push([x, y, z, log]);
  }
  if (!trunks.length) return;
  const h = hash2(cx * 41, cz * 23, seed ^ 0x6265652e);
  const [x, y, z, log] = trunks[h % trunks.length];
  for (let k = 0; k < 4; k++) {
    const f = ((h >>> 12) + k) & 3, [dx, dz] = FACING_DIRS[f];
    for (let ny = y; ny > y - 3; ny--) {
      if (bid(get(x, ny, z)) !== log || get(x + dx, ny, z + dz) > 0) continue;
      set(x + dx, ny, z + dz, makeBlock(WB.BEE_NEST, f));
      const n = 2 + ((h >>> 16) % 2);
      for (let b = 0; b < n; b++) entities.push({ x: x + dx, y: ny, z: z + dz, type: 'mob', items: [], mob: 'hivewing' });
      return;
    }
  }
}

function bamboo(seed: number, cx: number, cz: number, set: Set, get: Get, top0: number, tries: number): void {
  for (let i = 0; i < tries; i++) {
    const h = hash2(cx * 19 - i, cz * 37 + i, seed ^ 0x62616d62);
    const ox = h & 15, oz = (h >>> 4) & 15;
    const n = 4 + ((h >>> 8) % 6);
    for (let k = 0; k < n; k++) {
      const g = hash2(ox * 7 + k, oz * 13 - k, h);
      const x = ox + (g % 5) - 2, z = oz + ((g >>> 4) % 5) - 2;
      if (x < 0 || x > 15 || z < 0 || z > 15) continue;
      const y = surface(get, x, z, top0);
      if (y < 2 || !soil(get(x, y, z)) || get(x, y + 1, z) > 0) continue;
      const height = 5 + ((g >>> 8) % 8);
      let ok = true;
      for (let dy = 1; dy <= height; dy++) if (get(x, y + dy, z) > 0) { ok = false; break; }
      if (!ok) continue;
      for (let dy = 1; dy <= height; dy++) {
        const fromTop = height - dy;
        set(x, y + dy, z, makeBlock(WB.BAMBOO, BAMBOO_THICK | (fromTop === 0 ? 2 : fromTop === 1 ? 2 : fromTop === 2 ? 1 : 0)));
      }
    }
  }
}

function powderSnow(seed: number, cx: number, cz: number, set: Set, get: Get, top0: number): void {
  for (let i = 0; i < 3; i++) {
    const h = hash2(cx * 11 + i, cz * 47 - i, seed ^ 0x706f7764);
    if ((h >>> 28) > 9) continue;
    const ox = h & 15, oz = (h >>> 4) & 15, r = 1 + ((h >>> 8) % 3);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > r * r + 1) continue;
      const x = ox + dx, z = oz + dz;
      if (x < 0 || x > 15 || z < 0 || z > 15) continue;
      const y = surface(get, x, z, top0);
      if (y < 2 || bid(get(x, y, z)) !== B.SNOW) continue;
      set(x, y, z, makeBlock(WB.POWDER_SNOW));
      if (dx * dx + dz * dz < r * r && bid(get(x, y - 1, z)) === B.SNOW) set(x, y - 1, z, makeBlock(WB.POWDER_SNOW));
    }
  }
}

function allayCage(set: Set, get: Get, entities: GenBlockEntity[], top0: number): void {
  const x0 = 6, z0 = 6;
  let ground = -1;
  for (let z = z0; z < z0 + 3; z++) for (let x = x0; x < x0 + 3; x++) ground = Math.max(ground, surface(get, x, z, top0));
  if (ground < 2) return;
  const log = sp(14, SPECIES.DARK_OAK), fence = makeBlock(FENCE_BASE + 5), planks = sp(5, SPECIES.DARK_OAK);
  for (let z = z0; z < z0 + 3; z++) for (let x = x0; x < x0 + 3; x++) {
    set(x, ground, z, planks);
    for (let y = ground + 1; y <= ground + 3; y++) {
      const corner = (x === x0 || x === x0 + 2) && (z === z0 || z === z0 + 2);
      const inner = x === x0 + 1 && z === z0 + 1;
      set(x, y, z, inner ? 0 : corner ? log : fence);
    }
    set(x, ground + 4, z, planks);
  }
  entities.push({ x: x0 + 1, y: ground + 1, z: z0 + 1, type: 'mob', items: [], mob: 'chimewisp' });
}
