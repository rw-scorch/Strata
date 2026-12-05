import { B, CB, PB, makeBlock, sp, bid, X, XV, AXIS_X, AXIS_Z, SPECIES, isSolid } from '../blocks';
import { CHUNK_SIZE, SEA_LEVEL } from '../constants';
import { hash2 } from '../rng';
import type { Column } from './WorldGenerator';

const S = CHUNK_SIZE;
type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;
type ColAt = (x: number, z: number) => Column;

export interface NatureCtx {
  seed: number;
  cx: number; cz: number;
  set: Set; get: Get; colAt: ColAt;
  noise: (x: number, z: number) => number;
  trees: { lx: number; lz: number; big: boolean }[];
  blocked: (wx: number, wz: number) => boolean;
  settled?: boolean;
}

const COARSE = sp(B.DIRT, SPECIES.ACACIA), PODZOL = sp(B.DIRT, 2);
const ANDESITE = X(XV.ANDESITE), GRANITE = X(XV.GRANITE);
const LOGS = new Set<number>([B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG]);
const SOIL = (v: number) => v === B.GRASS || v === B.DIRT || v === COARSE || v === PODZOL || v === B.SNOWY_GRASS;
const FOREST = new Set(['forest', 'birch_forest', 'dark_forest', 'taiga', 'old_growth_taiga', 'jungle', 'dappled_forest', 'swamp']);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const wet = (c: Column) => (c.water !== undefined && c.height < c.water) || c.height < SEA_LEVEL;
const surface = (g: Get, x: number, z: number, h: number) => { let y = h; while (y > 1 && g(x, y, z) === 0) y--; return y; };

export function naturalDetails(n: NatureCtx): void {
  groundCover(n);
  riverBanks(n);
  roots(n);
  fallenLogs(n);
  rocks(n);
  bushes(n);
}

function groundCover(n: NatureCtx): void {
  const { get, set, colAt, noise, cx, cz, seed } = n;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const c = colAt(x, z);
    if (wet(c) || n.blocked(cx * S + x, cz * S + z)) continue;
    const y = surface(get, x, z, c.height + 2);
    const top = get(x, y, z);
    if (top !== B.GRASS) continue;
    const wx = cx * S + x, wz = cz * S + z, b = c.biome.id;
    const nz = noise(wx / 7, wz / 7), fine = noise(wx / 2.3 + 91, wz / 2.3 - 17);
    const h = hash2(wx, wz, seed ^ 0x6c0e) & 1023;
    let steep = 0;
    for (const [dx, dz] of N4) steep = Math.max(steep, Math.abs(colAt(x + dx, z + dz).height - c.height));
    if (steep >= 3 && h < 520) { set(x, y, z, h < 200 ? B.GRAVEL : h < 380 ? B.STONE : ANDESITE); continue; }
    if (FOREST.has(b)) {
      if (nz > 0.45 && fine > -0.1) { set(x, y, z, b === 'taiga' || b === 'old_growth_taiga' ? PODZOL : COARSE); continue; }
      if ((b === 'dark_forest' || b === 'jungle' || b === 'swamp') && nz < -0.5) { set(x, y, z, makeBlock(CB.MOSS_BLOCK)); if (h < 300 && get(x, y + 1, z) === 0) set(x, y + 1, z, makeBlock(CB.MOSS_CARPET)); continue; }
      if (b !== 'jungle' && b !== 'swamp' && fine > 0.35 && h < 400 && get(x, y + 1, z) === 0) set(x, y + 1, z, makeBlock(PB.LEAF_LITTER, (h & 3) | (((h >> 2) & 3) << 2)));
    } else if (b === 'plains' || b === 'meadow' || b === 'savanna') {
      if (nz > 0.62 && fine > 0.2) set(x, y, z, h < 700 ? COARSE : B.GRAVEL);
    }
  }
}

function riverBanks(n: NatureCtx): void {
  const { get, set, colAt, cx, cz, seed } = n;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const c = colAt(x, z);
    const wx = cx * S + x, wz = cz * S + z;
    if (n.blocked(wx, wz)) continue;
    const h = hash2(wx, wz, seed ^ 0xba4c) & 1023;
    if (wet(c)) {
      const nearDry = N4.some(([dx, dz]) => !wet(colAt(x + dx, z + dz)));
      if (!nearDry || (c.water ?? SEA_LEVEL) - c.height > 3) continue;
      const bed = get(x, c.height, z);
      if (bed === B.SAND || bed === B.GRAVEL || bed === B.DIRT || bed === B.CLAY) set(x, c.height, z, h < 420 ? B.MUD : h < 560 ? B.CLAY : bed);
      continue;
    }
    let lvl = -1;
    for (const [dx, dz] of N4) { const o = colAt(x + dx, z + dz); if (wet(o)) lvl = Math.max(lvl, o.water ?? SEA_LEVEL); }
    if (lvl < 0) continue;
    const y = surface(get, x, z, c.height + 2);
    const top = get(x, y, z);
    if (!SOIL(top) && top !== B.SAND) continue;
    if (y <= lvl + 1 && h < 380) set(x, y, z, B.MUD);
    else if (y > lvl + 1) for (let yy = lvl + 1; yy < y; yy++) if (get(x, yy, z) === B.DIRT && ((h >>> (yy & 7)) & 3) === 0) set(x, yy, z, makeBlock(CB.ROOTED_DIRT));
    if (h > 940 && get(x, y + 1, z) === 0 && SOIL(get(x, y, z))) { const t = 1 + (h & 1) + ((h >> 1) & 1); for (let k = 1; k <= t; k++) set(x, y + k, z, B.SUGAR_CANE); }
  }
}

function roots(n: NatureCtx): void {
  const { get, set, colAt, cx, cz, seed } = n;
  const inC = (x: number, z: number) => x >= 0 && x < S && z >= 0 && z < S;
  for (const t of n.trees) {
    if (!inC(t.lx, t.lz) || n.blocked(cx * S + t.lx, cz * S + t.lz)) continue;
    const c = colAt(t.lx, t.lz);
    const g = surface(get, t.lx, t.lz, c.height + 3);
    if (!LOGS.has(bid(get(t.lx, g, t.lz))) && !LOGS.has(bid(get(t.lx, g + 1, t.lz)))) continue;
    const base = LOGS.has(bid(get(t.lx, g, t.lz))) ? g - 1 : g;
    const log = bid(get(t.lx, base + 1, t.lz));
    const wx = cx * S + t.lx, wz = cz * S + t.lz;
    const R = t.big ? 4 : 2;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const x = t.lx + dx, z = t.lz + dz;
      if (!inC(x, z) || dx * dx + dz * dz > R * R + 1) continue;
      const hh = hash2(wx + dx, wz + dz, seed ^ 0x2007);
      const gy = surface(get, x, z, base + 3);
      for (let k = 1; k <= 3; k++) {
        const y = gy - k;
        if (get(x, y, z) === B.DIRT && ((hh >>> (k * 3)) & 3) !== 0) set(x, y, z, makeBlock(CB.ROOTED_DIRT));
      }
      for (const [ox, oz] of N4) {
        const lo = colAt(x + ox, z + oz).height;
        if (gy - lo < 2) continue;
        for (let y = lo + 1; y < gy; y++) {
          const v = get(x, y, z);
          if (v === B.DIRT || v === B.STONE) { set(x, y, z, makeBlock(CB.ROOTED_DIRT)); if (inC(x + ox, z + oz) && get(x + ox, y - 1, z + oz) === 0 && get(x + ox, y, z + oz) === 0 && (hh & 1)) set(x + ox, y - 1, z + oz, makeBlock(CB.HANGING_ROOTS)); }
        }
      }
    }
    if (!t.big) continue;
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const hh = hash2(wx + ox * 31, wz + oz * 17, seed ^ 0x700f);
      if ((hh & 3) === 0) continue;
      let ex = 0;
      while (LOGS.has(bid(get(t.lx + ox * (ex + 1), base + 1, t.lz + oz * (ex + 1)))) && ex < 3) ex++;
      const len = 2 + (hh >>> 2) % 3;
      for (let i = 1; i <= len; i++) {
        const x = t.lx + ox * (ex + i), z = t.lz + oz * (ex + i);
        if (!inC(x, z)) break;
        const gy = surface(get, x, z, base + 3);
        const y = i === 1 ? gy + 1 : i === 2 ? gy : gy - 1;
        const v = get(x, y, z);
        if (v !== 0 && !SOIL(v) && v !== B.TALL_GRASS && v !== B.FERN && bid(v) !== PB.LEAF_LITTER) break;
        set(x, y, z, makeBlock(log || B.OAK_LOG, Math.abs(ox) >= Math.abs(oz) ? AXIS_X : AXIS_Z));
        if (i === 1 && get(x, y + 1, z) === 0 && (hh & 16)) set(x, y + 1, z, makeBlock(CB.MOSS_CARPET));
      }
    }
  }
}

function fallenLogs(n: NatureCtx): void {
  const { get, set, colAt, cx, cz, seed } = n;
  const hh = hash2(cx, cz, seed ^ 0xfa11);
  const mid = colAt(8, 8), b = mid.biome.id;
  if (n.blocked(cx * S, cz * S) || n.blocked(cx * S + 15, cz * S + 15) || n.blocked(cx * S + 15, cz * S) || n.blocked(cx * S, cz * S + 15)) return;
  if (!FOREST.has(b) && b !== 'plains' && b !== 'meadow') return;
  if ((hh & 7) >= (FOREST.has(b) ? 3 : 1)) return;
  const log = b === 'birch_forest' ? B.BIRCH_LOG : b === 'taiga' || b === 'old_growth_taiga' ? B.SPRUCE_LOG : b === 'jungle' ? B.JUNGLE_LOG : B.OAK_LOG;
  const len = 3 + ((hh >>> 3) % 4), alongX = !!((hh >>> 6) & 1);
  const lx = 1 + ((hh >>> 8) % (alongX ? 14 - len : 14)), lz = 1 + ((hh >>> 13) % (alongX ? 14 : 14 - len));
  const g = surface(get, lx, lz, colAt(lx, lz).height + 2);
  for (let i = 0; i < len; i++) {
    const x = lx + (alongX ? i : 0), z = lz + (alongX ? 0 : i);
    const c = colAt(x, z);
    if (wet(c) || surface(get, x, z, g + 3) !== g || !SOIL(get(x, g, z))) return;
  }
  for (let i = 0; i < len; i++) {
    const x = lx + (alongX ? i : 0), z = lz + (alongX ? 0 : i);
    set(x, g + 1, z, makeBlock(log, alongX ? AXIS_X : AXIS_Z));
    const r = (hh >>> (i + 16)) & 7;
    if (r < 3) set(x, g + 2, z, makeBlock(CB.MOSS_CARPET));
    else if (r === 3) set(x, g + 2, z, B.BROWN_MUSHROOM);
    else if (r === 4) set(x, g + 2, z, B.RED_MUSHROOM);
  }
}

function rocks(n: NatureCtx): void {
  const { get, set, colAt, cx, cz, seed } = n;
  for (let lz = 2; lz < S - 2; lz++) for (let lx = 2; lx < S - 2; lx++) {
    const c = colAt(lx, lz), b = c.biome.id;
    if (wet(c) || b === 'old_growth_taiga' || b === 'desert' || b === 'beach' || /ocean|river/.test(b)) continue;
    const wx = cx * S + lx, wz = cz * S + lz;
    if (n.blocked(wx, wz)) continue;
    const hh = hash2(wx, wz, seed ^ 0xb01e);
    const rate = b === 'mountains' || b === 'snowy_mountains' ? 6 : b === 'taiga' || b === 'meadow' || b === 'snowy_tundra' ? 3 : 1;
    if ((hh & 4095) >= rate) continue;
    const y0 = surface(get, lx, lz, c.height + 2);
    const r = 1 + ((hh >>> 12) & 1);
    const mats = FOREST.has(b) ? [B.MOSSY_COBBLESTONE, B.COBBLESTONE, B.MOSSY_COBBLESTONE, B.STONE] : [B.STONE, ANDESITE, B.COBBLESTONE, GRANITE];
    for (let dy = -1; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy * 1.6 + dz * dz > r * r + 0.8) continue;
      const v = mats[(hh >>> (14 + ((dx * 3 + dz * 5 + dy * 7) & 7))) & 3];
      set(lx + dx, y0 + dy, lz + dz, v);
    }
    if (!FOREST.has(b)) continue;
    if (!n.settled) { if (get(lx, y0 + r + 1, lz) === 0) set(lx, y0 + r + 1, lz, makeBlock(CB.MOSS_CARPET)); continue; }
    let ty = y0 + r;
    while (ty > y0 && !isSolid(get(lx, ty, lz))) ty--;
    if (isSolid(get(lx, ty, lz)) && get(lx, ty + 1, lz) === 0) set(lx, ty + 1, lz, makeBlock(CB.MOSS_CARPET));
  }
}

function bushes(n: NatureCtx): void {
  const { get, set, colAt, cx, cz, seed } = n;
  for (let lz = 1; lz < S - 1; lz++) for (let lx = 1; lx < S - 1; lx++) {
    const c = colAt(lx, lz), b = c.biome.id;
    if (wet(c)) continue;
    const rate = b === 'forest' || b === 'birch_forest' || b === 'jungle' || b === 'dark_forest' ? 5 : b === 'plains' || b === 'meadow' || b === 'savanna' || b === 'taiga' ? 2 : 0;
    if (!rate) continue;
    const wx = cx * S + lx, wz = cz * S + lz;
    if (n.blocked(wx, wz)) continue;
    const hh = hash2(wx, wz, seed ^ 0xb054);
    if ((hh & 2047) >= rate) continue;
    const y = surface(get, lx, lz, c.height + 2);
    if (!SOIL(get(lx, y, lz)) || get(lx, y + 1, lz) !== 0) continue;
    const log = b === 'taiga' ? B.SPRUCE_LOG : b === 'jungle' ? B.JUNGLE_LOG : B.OAK_LOG;
    const leaf = b === 'taiga' ? B.SPRUCE_LEAVES : b === 'jungle' ? B.JUNGLE_LEAVES : b === 'birch_forest' ? B.BIRCH_LEAVES : (hh >>> 11) & 1 ? makeBlock(CB.AZALEA_LEAVES) : B.OAK_LEAVES;
    set(lx, y + 1, lz, log);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (get(lx + dx, y + 1, lz + dz) === 0 && (dx || dz) && ((hh >>> (12 + ((dx + 1) * 3 + dz + 1))) & 3)) set(lx + dx, y + 1, lz + dz, leaf);
    }
    if (get(lx, y + 2, lz) === 0) set(lx, y + 2, lz, leaf);
  }
}

