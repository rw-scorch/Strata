import { B, SB, GLASS_PANE, makeBlock, isWaterLike, bid, isSolid } from '../blocks';
import { I, ITEM_BY_KEY } from '../items';
import { hash2, mix32, Rng } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const MANSION_ROOF = 6, MANSION_REGION = 80, MANSION_SEPARATION = 20, MANSION_MIN_Y = 60, MANSION_CELL = 8, MANSION_STORY = 6;
export const MANSION_BIOMES = new Set(['dark_forest', 'pale_garden']);
export type MansionRoom = 'hall' | 'library' | 'storage' | 'bedroom' | 'warrior' | 'mage' | 'jail' | 'garden';

export interface MansionPlan {
  id: string; x0: number; z0: number; y0: number; w: number; d: number; h: number;
  vol: Int32Array; ground: Int16Array; rooms: MansionRoom[][]; ents: GenBlockEntity[];
}

const key = (k: string) => ITEM_BY_KEY.get(k)?.id ?? 0;
const PLANKS = makeBlock(SB.DARK_OAK_PLANKS), LOG = makeBlock(SB.DARK_OAK_LOG), COBBLE = makeBlock(B.COBBLESTONE), BIRCH = makeBlock(B.BIRCH_PLANKS);
const LANTERN_HANG = makeBlock(B.LANTERN, 1), BARS = makeBlock(B.IRON_BARS), SHELF = makeBlock(B.BOOKSHELF), CHEST = makeBlock(B.CHEST), WOOL = makeBlock(B.WHITE_WOOL);
const carpet = (c: string) => makeBlock(key(`${c}_carpet`));

export function mansionAnchor(seed: number, rx: number, rz: number): { cx: number; cz: number } {
  const r = new Rng(hash2(rx, rz, seed ^ 0x9e0a));
  const span = MANSION_REGION - MANSION_SEPARATION;
  return { cx: rx * MANSION_REGION + Math.floor((r.int(span) + r.int(span)) / 2), cz: rz * MANSION_REGION + Math.floor((r.int(span) + r.int(span)) / 2) };
}

type Pool = [string, number, number, number][];
const P1: Pool = [['lead', 20, 1, 1], ['golden_apple', 15, 1, 1], ['golden_apple', 2, 1, 1], ['music_disc_lanternfall', 15, 1, 1], ['music_disc_mirelight', 15, 1, 1], ['chainmail_chestplate', 10, 1, 1], ['aetherite_hoe', 15, 1, 1], ['aetherite_chestplate', 5, 1, 1], ['book', 10, 1, 1]];
const P2: Pool = [['iron_ingot', 10, 1, 4], ['gold_ingot', 5, 1, 4], ['bread', 20, 1, 1], ['wheat', 20, 1, 4], ['bucket', 10, 1, 1], ['redstone', 15, 1, 4], ['coal', 15, 1, 4], ['melon_seeds', 10, 2, 4], ['pumpkin_seeds', 10, 2, 4], ['beetroot_seeds', 10, 2, 4], ['resin_clump', 50, 2, 4]];
const P3: Pool = [['bone', 10, 1, 8], ['gunpowder', 10, 1, 8], ['rotten_flesh', 10, 1, 8], ['string', 10, 1, 8]];
export const MANSION_POOLS = { P1, P2, P3 };
const BOOKS: [string, number][] = [['protection', 4], ['sharpness', 5], ['efficiency', 5], ['unbreaking', 3], ['fortune', 3], ['looting', 3], ['feather_falling', 4], ['power', 5], ['respiration', 3], ['mending', 1]];

export function mansionLoot(r: Rng): (ItemStack | null)[] {
  const out: (ItemStack | null)[] = new Array(27).fill(null);
  const put = (s: ItemStack) => { for (let k = 0; k < 27; k++) { const i = r.int(27); if (!out[i]) { out[i] = s; return; } } };
  const roll = (pool: Pool): ItemStack => {
    let x = r.int(pool.reduce((a, e) => a + e[1], 0));
    for (const [k, w, a, b] of pool) {
      if ((x -= w) >= 0) continue;
      if (k === 'book') { const [en, max] = BOOKS[r.int(BOOKS.length)]; return { id: I.ENCHANTED_BOOK, count: 1, en: { [en]: 1 + r.int(max) } }; }
      return { id: key(k), count: a + r.int(b - a + 1) };
    }
    return { id: I.BONE, count: 1 };
  };
  for (let n = 1 + r.int(3); n > 0; n--) put(roll(P1));
  for (let n = 1 + r.int(4); n > 0; n--) put(roll(P2));
  for (let n = 3; n > 0; n--) put(roll(P3));
  if (r.chance(0.5)) put({ id: key('vex_armor_trim_smithing_template'), count: 1 });
  return out;
}

export function planMansion(seed: number, rx: number, rz: number, top: (x: number, z: number) => number, biome: (x: number, z: number) => string): MansionPlan | null {
  const a = mansionAnchor(seed, rx, rz);
  const r = new Rng(mix32(seed ^ Math.imul(rx, 0x51ed27) ^ Math.imul(rz, 0x2c1b3c6d) ^ 0x3a17));
  const cw = 4 + r.int(3), cd = 4 + r.int(2), floors = 2 + (r.chance(0.35) ? 1 : 0);
  const w = cw * MANSION_CELL + 1, d = cd * MANSION_CELL + 1;
  const x0 = a.cx * 16 + 8 - (w >> 1), z0 = a.cz * 16 + 8 - (d >> 1);
  if (!MANSION_BIOMES.has(biome(x0 + (w >> 1), z0 + (d >> 1)))) return null;
  const corners = [top(x0, z0), top(x0 + w - 1, z0), top(x0, z0 + d - 1), top(x0 + w - 1, z0 + d - 1), top(x0 + (w >> 1), z0 + (d >> 1))];
  const low = Math.min(...corners);
  if (low < MANSION_MIN_Y) return null;
  const y0 = low + 1, roofH = MANSION_ROOF, h = floors * MANSION_STORY + roofH + 1;
  const vol = new Int32Array(w * d * h).fill(-1);
  const ground = new Int16Array(w * d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) ground[z * w + x] = top(x0 + x, z0 + z);
  const at = (x: number, y: number, z: number) => (y * d + z) * w + x;
  const put = (x: number, y: number, z: number, v: number) => { if (x >= 0 && x < w && z >= 0 && z < d && y >= 0 && y < h) vol[at(x, y, z)] = v; };
  const get = (x: number, y: number, z: number) => vol[at(x, y, z)];
  for (let i = 0; i < vol.length; i++) vol[i] = 0;
  const ents: GenBlockEntity[] = [];
  const rooms: MansionRoom[][] = [];
  const doorX = (cw >> 1) * MANSION_CELL + 4;
  for (let f = 0; f < floors; f++) {
    const fy = f * MANSION_STORY;
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const edge = x === 0 || z === 0 || x === w - 1 || z === d - 1;
      put(x, fy, z, f === 0 ? (edge ? COBBLE : PLANKS) : BIRCH);
      put(x, fy + MANSION_STORY, z, BIRCH);
      const wallX = x % MANSION_CELL === 0, wallZ = z % MANSION_CELL === 0;
      if (!wallX && !wallZ) continue;
      const pillar = wallX && wallZ;
      for (let y = fy + 1; y < fy + MANSION_STORY; y++) put(x, y, z, pillar ? LOG : edge ? PLANKS : y === fy + 1 ? PLANKS : WOOL);
      if (edge && !pillar) {
        const along = wallZ ? x % MANSION_CELL : z % MANSION_CELL;
        if ((along === 3 || along === 4 || along === 5) && f < floors) for (let y = fy + 2; y <= fy + 3; y++) put(x, y, z, makeBlock(GLASS_PANE));
      }
      if (!edge && !pillar) {
        const along = wallZ ? x % MANSION_CELL : z % MANSION_CELL;
        if (along === 4 || along === 3) for (let y = fy + 1; y <= fy + 3; y++) put(x, y, z, 0);
      }
    }
    if (f === 0) for (let x = doorX - 1; x <= doorX + 1; x++) for (let y = 1; y <= 3; y++) put(x, y, 0, 0);
    const row: MansionRoom[] = [];
    const n = cw * cd;
    const order: MansionRoom[] = ['storage', 'warrior', 'library', 'bedroom'];
    if (f === floors - 1) order.push('mage');
    if (f === 1 && r.chance(0.6)) order.push('jail');
    if (f === 0) order.push('warrior', 'garden');
    while (order.length < n) order.push((['hall', 'hall', 'library', 'bedroom', 'warrior', 'storage', 'garden'] as MansionRoom[])[r.int(7)]);
    for (let i = order.length - 1; i > 0; i--) { const j = r.int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    for (let i = 0; i < n; i++) {
      const cx = i % cw, cz = Math.floor(i / cw);
      let kind = order[i];
      if ((f === 0 && cz === 0 && cx === cw >> 1) || (cx === 0 && cz === 0)) kind = 'hall';
      row.push(kind);
      decorate(kind, cx * MANSION_CELL, fy, cz * MANSION_CELL, put, get, ents, r, { x0, y0, z0 });
    }
    rooms.push(row);
    if (f > 0) {
      for (let k = 0; k < MANSION_STORY; k++) for (const sz of [1, 2]) {
        put(1 + k, fy - MANSION_STORY + 1 + k, sz, PLANKS);
        if (k < MANSION_STORY - 1) for (let yy = fy - MANSION_STORY + 2 + k; yy <= fy + 1; yy++) put(1 + k, yy, sz, 0);
      }
    }
  }
  const ry = floors * MANSION_STORY + 1;
  for (let k = 0; k < roofH; k++) {
    const ax = k, az = k, bx = w - 1 - k, bz = d - 1 - k;
    if (ax > bx || az > bz) break;
    const last = k === roofH - 1 || ax + 1 > bx - 1 || az + 1 > bz - 1;
    for (let x = ax; x <= bx; x++) for (let z = az; z <= bz; z++) {
      const ring = x === ax || x === bx || z === az || z === bz;
      if (ring || last) put(x, ry + k - 1, z, k === 0 ? COBBLE : PLANKS);
    }
  }
  return { id: `m${rx},${rz}`, x0, z0, y0, w, d, h, vol, ground, rooms, ents };
}

function decorate(kind: MansionRoom, ox: number, fy: number, oz: number, put: Set, get: Get, ents: GenBlockEntity[], r: Rng, o: { x0: number; y0: number; z0: number }): void {
  const cx = ox + 4, cz = oz + 4, y = fy + 1;
  const mob = (x: number, z: number, m: string) => ents.push({ x: o.x0 + x, y: o.y0 + y, z: o.z0 + z, type: 'mob', items: [], mob: m });
  const chest = (x: number, z: number) => { put(x, y, z, CHEST); ents.push({ x: o.x0 + x, y: o.y0 + y, z: o.z0 + z, type: 'chest', items: mansionLoot(r) }); };
  put(cx, fy + MANSION_STORY - 1, cz, LANTERN_HANG);
  const floor = (c: number) => { for (let x = ox + 1; x < ox + MANSION_CELL; x++) for (let z = oz + 1; z < oz + MANSION_CELL; z++) put(x, y, z, c); };
  switch (kind) {
    case 'hall': floor(carpet('red')); for (let x = ox + 2; x <= ox + 6; x++) put(x, y, cz, carpet('gray')); break;
    case 'library':
      floor(carpet('brown'));
      for (let k = 1; k < MANSION_CELL; k++) for (let yy = y; yy <= y + 2; yy++) {
        if (k !== 3 && k !== 4) { put(ox + k, yy, oz + 1, SHELF); put(ox + k, yy, oz + 7, SHELF); put(ox + 1, yy, oz + k, SHELF); put(ox + 7, yy, oz + k, SHELF); }
      }
      break;
    case 'storage': floor(carpet('gray')); chest(ox + 1, oz + 1); if (r.chance(0.5)) chest(ox + 7, oz + 7); break;
    case 'bedroom': floor(carpet('white')); put(ox + 2, y, oz + 2, WOOL); put(ox + 2, y, oz + 3, WOOL); put(ox + 6, y, oz + 2, WOOL); put(ox + 6, y, oz + 3, WOOL); break;
    case 'warrior': floor(carpet('gray')); mob(cx, cz, 'cleaver'); mob(cx - 1, cz + 1, 'cleaver'); break;
    case 'mage': floor(carpet('blue')); mob(cx, cz, 'fangcaller'); if (r.chance(0.5)) mob(cx + 1, cz - 1, 'cleaver'); break;
    case 'jail':
      for (let x = ox + 1; x < ox + MANSION_CELL; x++) for (let yy = y; yy <= y + 3; yy++) put(x, yy, oz + 4, x === cx && yy <= y + 1 ? 0 : BARS);
      put(cx, y, oz + 4, BARS); put(cx, y + 1, oz + 4, BARS);
      mob(cx, oz + 6, 'chimewisp'); if (r.chance(0.5)) mob(cx + 1, oz + 6, 'chimewisp');
      break;
    case 'garden':
      for (let x = ox + 2; x <= ox + 6; x += 2) for (let z = oz + 2; z <= oz + 6; z += 2) { put(x, y, z, makeBlock(B.GRASS)); put(x, y + 1, z, makeBlock(r.chance(0.5) ? B.POPPY : B.DANDELION)); }
      break;
  }
  void get;
}

export function stampMansion(plan: MansionPlan, cx: number, cz: number, set: Set, get: Get, entities: GenBlockEntity[]): number {
  const bx = cx * 16, bz = cz * 16;
  let n = 0;
  for (let lz = 0; lz < 16; lz++) for (let lx = 0; lx < 16; lx++) {
    const x = bx + lx - plan.x0, z = bz + lz - plan.z0;
    if (x < 0 || z < 0 || x >= plan.w || z >= plan.d) continue;
    for (let y = plan.y0 - 1; y > 1; y--) {
      const v = get(lx, y, lz);
      if (isSolid(v) && !isWaterLike(v)) break;
      set(lx, y, lz, COBBLE); n++;
    }
    for (let y = 0; y < plan.h; y++) {
      const v = plan.vol[(y * plan.d + z) * plan.w + x];
      if (v < 0) continue;
      if (v === 0 && bid(get(lx, plan.y0 + y, lz)) === 0) continue;
      set(lx, plan.y0 + y, lz, v); n++;
    }
    for (let y = plan.y0 + plan.h; y < plan.y0 + plan.h + 24; y++) {
      const v = get(lx, y, lz);
      if (v === 0) break;
      set(lx, y, lz, 0);
    }
  }
  for (const e of plan.ents) {
    if (Math.floor(e.x / 16) !== cx || Math.floor(e.z / 16) !== cz) continue;
    entities.push({ ...e, x: e.x - bx, z: e.z - bz });
  }
  return n;
}
