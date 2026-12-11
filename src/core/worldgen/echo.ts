import { B, CB, NB, EB, X, XV, makeBlock, bid, SHRIEK_SUMMON, woolId, IB } from '../blocks';
import { I, armorId, toolId } from '../items';
import { hash2, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const GEODE_CELL = 48, GEODE_CHANCE = 0.4, GEODE_R = 7.5;
export interface Geode { x: number; y: number; z: number; sx: number; sy: number; sz: number; seed: number }

export function geodeAt(seed: number, gx: number, gz: number): Geode | null {
  const h = hash2(gx, gz, seed ^ 0x67e0de5);
  if (((h >>> 4) & 0xffff) / 65536 >= GEODE_CHANCE) return null;
  const r = new Rng(h || 1);
  const m = 10;
  return {
    x: gx * GEODE_CELL + m + r.int(GEODE_CELL - m * 2), z: gz * GEODE_CELL + m + r.int(GEODE_CELL - m * 2), y: 10 + r.int(30),
    sx: 0.85 + r.next() * 0.3, sy: 0.8 + r.next() * 0.3, sz: 0.85 + r.next() * 0.3, seed: r.nextU32(),
  };
}

export function geodesNear(seed: number, x0: number, z0: number, x1: number, z1: number): Geode[] {
  const out: Geode[] = [];
  for (let gz = Math.floor((z0 - 9) / GEODE_CELL); gz <= Math.floor((z1 + 9) / GEODE_CELL); gz++) for (let gx = Math.floor((x0 - 9) / GEODE_CELL); gx <= Math.floor((x1 + 9) / GEODE_CELL); gx++) {
    const g = geodeAt(seed, gx, gz);
    if (g && g.x + 9 >= x0 && g.x - 9 <= x1 && g.z + 9 >= z0 && g.z - 9 <= z1) out.push(g);
  }
  return out;
}

const SMOOTH_BASALT = X(XV.SMOOTH_BASALT);
const AIR = 0;

export function geodeLayer(g: Geode, wx: number, wy: number, wz: number): number {
  const dx = (wx + 0.5 - g.x) / g.sx, dy = (wy + 0.5 - g.y) / g.sy, dz = (wz + 0.5 - g.z) / g.sz;
  const n = ((hash2(wx * 7 + wy, wz * 13 - wy, g.seed) >>> 8) & 255) / 255 - 0.5;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + n * 0.45;
  if (d > GEODE_R) return -1;
  if (d > 6.3) return SMOOTH_BASALT;
  if (d > 5.3) return makeBlock(EB.CALCITE);
  if (d > 4.2) return ((hash2(wx, wy * 31 + wz, g.seed ^ 0xb0d) >>> 8) & 255) < 22 ? makeBlock(EB.BUDDING_AMETHYST) : makeBlock(EB.AMETHYST_BLOCK);
  return AIR;
}

const DIR6: [number, number, number][] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];

export function placeGeodes(seed: number, cx: number, cz: number, set: Set): void {
  const bx = cx * 16, bz = cz * 16;
  for (const g of geodesNear(seed, bx, bz, bx + 15, bz + 15)) {
    const y0 = Math.max(1, g.y - 9), y1 = g.y + 9;
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
      const wx = bx + x, wz = bz + z;
      if (Math.abs(wx + 0.5 - g.x) > 9 || Math.abs(wz + 0.5 - g.z) > 9) continue;
      for (let y = y0; y <= y1; y++) {
        const v = geodeLayer(g, wx, y, wz);
        if (v < 0) continue;
        set(x, y, z, v);
        if (bid(v) !== EB.BUDDING_AMETHYST) continue;
        const pick = (hash2(wx * 3 + y, wz * 5 + y, g.seed ^ 0xbad) >>> 8) & 1023;
        if (pick > 420) continue;
        for (let k = 0; k < 6; k++) {
          const f = (pick + k) % 6, [ax, ay, az] = DIR6[f];
          const lx = x + ax, lz = z + az, ly = y + ay;
          if (lx < 0 || lx > 15 || lz < 0 || lz > 15) continue;
          if (geodeLayer(g, wx + ax, ly, wz + az) !== AIR) continue;
          const stage = pick % 4;
          set(lx, ly, lz, makeBlock(EB.SMALL_AMETHYST_BUD + stage, f));
          break;
        }
      }
    }
  }
}

export const CITY_GRID = 640, CITY_MARGIN = 110, CITY_CHANCE = 0.6, CITY_HALF = 40, CITY_HIGH = 20;
export interface CityPlan { id: string; x: number; y: number; z: number; seed: number; houses: { u: number; w: number; s: number; rot: number }[] }

export function cityAt(seed: number, rx: number, rz: number): CityPlan | null {
  const h = hash2(rx, rz, seed ^ 0xa9c1e7);
  const r = new Rng(h || 1);
  if (!r.chance(CITY_CHANCE)) return null;
  const x = rx * CITY_GRID + CITY_MARGIN + r.int(CITY_GRID - CITY_MARGIN * 2), z = rz * CITY_GRID + CITY_MARGIN + r.int(CITY_GRID - CITY_MARGIN * 2);
  const y = 6 + r.int(6);
  const houses: CityPlan['houses'] = [];
  const spots = [[-24, -24], [-8, -27], [10, -26], [26, -20], [-27, -6], [27, 4], [-25, 14], [-9, 26], [11, 27], [25, 22]];
  for (const [u, w] of spots) if (r.chance(0.8)) houses.push({ u: u + r.int(3) - 1, w: w + r.int(3) - 1, s: r.nextU32(), rot: r.int(4) });
  return { id: `ancient_city:${rx},${rz}`, x, y, z, seed: r.nextU32(), houses };
}

export function citiesNear(seed: number, x0: number, z0: number, x1: number, z1: number): CityPlan[] {
  const out: CityPlan[] = [];
  for (let rz = Math.floor((z0 - CITY_HALF) / CITY_GRID); rz <= Math.floor((z1 + CITY_HALF) / CITY_GRID); rz++) for (let rx = Math.floor((x0 - CITY_HALF) / CITY_GRID); rx <= Math.floor((x1 + CITY_HALF) / CITY_GRID); rx++) {
    const c = cityAt(seed, rx, rz);
    if (c && c.x + CITY_HALF >= x0 && c.x - CITY_HALF <= x1 && c.z + CITY_HALF >= z0 && c.z - CITY_HALF <= z1) out.push(c);
  }
  return out;
}

export function locateCity(seed: number, x: number, z: number, rings = 4): CityPlan | null {
  const crx = Math.floor(x / CITY_GRID), crz = Math.floor(z / CITY_GRID);
  let best: CityPlan | null = null, bd = Infinity;
  for (let rz = crz - rings; rz <= crz + rings; rz++) for (let rx = crx - rings; rx <= crx + rings; rx++) {
    const c = cityAt(seed, rx, rz);
    if (!c) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

const DT = makeBlock(NB.DEEPSLATE_TILES), DB2 = makeBlock(NB.DEEPSLATE_BRICKS), CDB = makeBlock(NB.CRACKED_DEEPSLATE_BRICKS), PD = makeBlock(NB.POLISHED_DEEPSLATE), CHD = makeBlock(NB.CHISELED_DEEPSLATE);
const DS = makeBlock(CB.DEEPSLATE), RD = makeBlock(EB.REINFORCED_DEEPSLATE), SK = makeBlock(CB.SCULK), GW = woolId('gray');

function cityLoot(r: Rng): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (s: ItemStack) => { for (let k = 0; k < 6; k++) { const i = r.int(27); if (!items[i]) { items[i] = s; return; } } };
  const pool: [number, number, () => ItemStack][] = [
    [3, 0.45, () => ({ id: I.ECHO_SHARD, count: 1 + r.int(3) })],
    [2, 0.6, () => ({ id: I.AMETHYST_SHARD, count: 1 + r.int(14) })],
    [1, 0.4, () => ({ id: CB.SCULK_CATALYST, count: 1 + r.int(2) })],
    [1, 0.4, () => ({ id: CB.SCULK_SENSOR, count: 1 + r.int(3) })],
    [2, 0.5, () => ({ id: 1364 + r.int(17), count: 1 + r.int(4) })],
    [2, 0.5, () => ({ id: I.BONE, count: 1 + r.int(15) })],
    [1, 0.4, () => ({ id: CB.SOUL_TORCH, count: 1 + r.int(15) })],
    [1, 0.3, () => ({ id: armorId(2, 2), count: 1 })],
    [1, 0.22, () => ({ id: toolId(4, 4), count: 1 })],
    [1, 0.3, () => ({ id: I.ENCHANTED_BOOK, count: 1, en: { [['protection', 'mending', 'efficiency', 'unbreaking', 'feather_falling'][r.int(5)]]: 1 + r.int(3) } })],
    [1, 0.16, () => ({ id: I.GOLDEN_APPLE, count: 1 + r.int(2) })],
    [1, 0.06, () => ({ id: I.DISC_BASE + r.int(8), count: 1 })],
    [1, 0.4, () => ({ id: I.EXPERIENCE_BOTTLE, count: 1 + r.int(3) })],
    [1, 0.12, () => ({ id: IB.CHISELED_SOULSHALE, count: 1 + r.int(2) })],
  ];
  for (const [n, c, mk] of pool) for (let k = 0; k < n; k++) if (r.chance(c)) put(mk());
  return items;
}

function rot(u: number, w: number, k: number): [number, number] {
  switch (k & 3) { case 0: return [u, w]; case 1: return [-w, u]; case 2: return [-u, -w]; default: return [w, -u]; }
}

export function cityBlock(c: CityPlan, wx: number, wy: number, wz: number): { v: number; chest?: boolean } | null {
  const u = wx - c.x, w = wz - c.z, dy = wy - c.y;
  if (Math.abs(u) > CITY_HALF || Math.abs(w) > CITY_HALF || dy < -2 || dy > CITY_HIGH) return null;
  const hh = hash2(wx * 7 + wy, wz * 11 - wy, c.seed);
  const n = ((hh >>> 8) & 255) / 255;
  const rr = Math.hypot(u / CITY_HALF, w / CITY_HALF);
  const roof = CITY_HIGH - 4 - rr * rr * 8 + ((hash2(wx >> 2, wz >> 2, c.seed ^ 77) >>> 8) & 3);
  const inside = rr < 0.98 - ((hash2(wx >> 1, wz >> 1, c.seed ^ 5) >>> 8) & 3) * 0.015;
  if (!inside) return null;
  if (dy === -2) return { v: DS };
  if (dy === -1) {
    const avenue = Math.abs(u) <= 2 || Math.abs(w) <= 2;
    if (avenue) return { v: n < 0.15 ? makeBlock(NB.CRACKED_DEEPSLATE_TILES) : DT };
    return { v: n < 0.55 ? SK : DS };
  }
  if (dy > roof) return null;
  if (Math.abs(w) <= 1 && Math.abs(u) <= 10 && dy <= 13) {
    const au = Math.abs(u);
    if (dy >= 11) return { v: dy === 13 || au >= 9 ? RD : DB2 };
    if (au >= 9) return { v: RD };
    if (au === 8) return { v: DB2 };
    return { v: dy === 0 ? PD : AIR };
  }
  if (Math.abs(w) <= 4 && Math.abs(u) <= 12 && dy === 0 && !(Math.abs(w) <= 1 && Math.abs(u) <= 10)) return { v: Math.abs(u) === 12 || Math.abs(w) === 4 ? CHD : PD };
  for (const hs of c.houses) {
    const [lu, lw] = rot(u - hs.u, w - hs.w, hs.rot);
    if (Math.abs(lu) > 4 || Math.abs(lw) > 4) continue;
    const wall = Math.abs(lu) === 4 || Math.abs(lw) === 4;
    const hn = ((hash2(wx, wz * 3 + wy, hs.s) >>> 8) & 255) / 255;
    if (dy === 0) return { v: wall ? DB2 : (hn < 0.2 ? GW : PD) };
    if (wall) {
      if (dy > 3 + ((hs.s >>> (Math.abs(lu) + Math.abs(lw))) & 1)) return { v: AIR };
      if (lw === -4 && Math.abs(lu) <= 1 && dy <= 2) return { v: AIR };
      if (hn < 0.18) return { v: AIR };
      return { v: hn < 0.38 ? CDB : DB2 };
    }
    if (dy === 1 && lu === 2 && lw === 2) return { v: makeBlock(B.CHEST, (hs.rot + 2) & 3), chest: true };
    if (dy === 1 && lu === -2 && lw === 2 && (hs.s & 1)) return { v: makeBlock(1364 + ((hs.s >>> 3) % 17), (hs.s >>> 8) & 3) };
    if (dy === 1 && lu === -2 && lw === -2 && (hs.s & 2)) return { v: makeBlock(CB.SOUL_LANTERN) };
    return { v: AIR };
  }
  if (dy === 0) {
    const sp = (hh >>> 20) & 1023;
    const avenue = Math.abs(u) <= 2 || Math.abs(w) <= 2;
    if (!avenue && n < 0.55) {
      if (sp < 14) return { v: makeBlock(CB.SCULK_SHRIEKER, SHRIEK_SUMMON) };
      if (sp < 40) return { v: makeBlock(CB.SCULK_SENSOR) };
      if (sp < 150) return { v: makeBlock(CB.SCULK_VEIN) };
    }
    if (avenue && (u % 9 === 0) && (w % 9 === 0) && (u !== 0 || w !== 0)) return { v: makeBlock(CB.SOUL_LANTERN) };
  }
  return { v: AIR };
}

export function placeCities(seed: number, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[]): void {
  const bx = cx * 16, bz = cz * 16;
  for (const c of citiesNear(seed, bx, bz, bx + 15, bz + 15)) {
    const chestRng = new Rng((hash2(cx, cz, c.seed) | 1) >>> 0);
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (let y = Math.max(1, c.y - 2); y <= c.y + CITY_HIGH; y++) {
      const b = cityBlock(c, bx + x, y, bz + z);
      if (!b) continue;
      if (bid(get(x, y, z)) === B.BEDROCK) continue;
      set(x, y, z, b.v);
      if (b.chest) entities.push({ x, y, z, type: 'chest', items: cityLoot(chestRng) });
    }
  }
}
