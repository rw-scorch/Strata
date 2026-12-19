import { addTemplates } from '../trims';
import { Rng, hash2 } from '../rng';
import { B, X, XV, makeBlock, blockId, FACING_DIRS, wallId, CB, SLAB_TOP, STAIRS_UP } from '../blocks';
import { I, toolId, armorId, spearId, getItem } from '../items';
import { ENCHANTS, supports } from '../enchants';
import { FALLING } from '../sim/fluids';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';
import { planRegion, FORT_REGION, type BiomeFn } from './fortress';
import type { BastionKind, BastionPlan } from './bastion';

export const BASTION_Y = 33;
export const BASTION_REACH = 80;
const SIZE: Record<BastionKind, [number, number]> = { housing: [46, 46], stables: [30, 48], treasure: [38, 52], bridge: [32, 79] };

export interface JavaBastion { java: true; kind: BastionKind; rot: number; ox: number; oz: number; y: number; seed: number; w: number; d: number; x0: number; z0: number; x1: number; z1: number; cx: number; cz: number }

export function rotXZ(rot: number, u: number, v: number): [number, number] {
  if (rot === 1) return [-v, u];
  if (rot === 2) return [-u, -v];
  if (rot === 3) return [v, -u];
  return [u, v];
}

export function javaBastionFor(seed: number, p: BastionPlan): JavaBastion {
  const ox = Math.floor(p.cx / 16) * 16, oz = Math.floor(p.cz / 16) * 16;
  const r = new Rng(hash2(ox >> 4, oz >> 4, seed ^ 0x42617374));
  const rot = r.int(4);
  const [w, d] = SIZE[p.kind];
  const xs: number[] = [], zs: number[] = [];
  for (const u of [0, w - 1]) for (const v of [0, d - 1]) { const [a, b] = rotXZ(rot, u, v); xs.push(ox + a); zs.push(oz + b); }
  const [ca, cb] = rotXZ(rot, w >> 1, Math.min(d, w) >> 1);
  return { java: true, kind: p.kind, rot, ox, oz, y: BASTION_Y, seed: r.int(0x7fffffff) || 1, w, d, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), cx: ox + ca, cz: oz + cb };
}

const PAD = 112;
export function javaBastionsNear(seed: number, x0: number, z0: number, x1: number, z1: number, biome: BiomeFn): JavaBastion[] {
  const out: JavaBastion[] = [];
  for (let rx = Math.floor((x0 - PAD) / FORT_REGION); rx <= Math.floor((x1 + PAD) / FORT_REGION); rx++)
    for (let rz = Math.floor((z0 - PAD) / FORT_REGION); rz <= Math.floor((z1 + PAD) / FORT_REGION); rz++) {
      const p = planRegion(seed, rx, rz, biome).bastion;
      if (!p) continue;
      const j = javaBastionFor(seed, p);
      if (j.x1 >= x0 && j.x0 <= x1 && j.z1 >= z0 && j.z0 <= z1) out.push(j);
    }
  return out;
}

export type ChestTable = 'treasure' | 'other' | 'bridge' | 'hoglin_stable';
type Entry = [number, () => ItemStack | null];

function maxDur(id: number): number {
  const it = getItem(id) as { durability?: number; tool?: { durability: number }; armor?: { durability: number } } | undefined;
  return it?.durability ?? it?.tool?.durability ?? it?.armor?.durability ?? 0;
}

export function javaBastionLoot(r: Rng, table: ChestTable): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(27).fill(null);
  const n = (a: number, b: number) => a + r.int(b - a + 1);
  const worn = (id: number, lo: number, hi: number): ItemStack => ({ id, count: 1, dmg: Math.round(maxDur(id) * (1 - (lo + r.next() * (hi - lo)))) });
  const ench = (s: ItemStack, only?: string): ItemStack => {
    const ok = only ? ENCHANTS.filter((e) => e.key === only) : ENCHANTS.filter((e) => !e.treasure && e.key !== 'wind_burst' && supports(e.key, s.id));
    if (!ok.length) return s;
    const e = ok[r.int(ok.length)];
    return { ...s, en: { [e.key]: 1 + r.int(e.max) } };
  };
  const one = (id: number) => (): ItemStack => ({ id, count: 1 });
  const some = (id: number, a: number, b: number) => (): ItemStack => ({ id, count: n(a, b) });
  const put = (s: ItemStack | null) => { if (!s) return; let slot = r.int(27); for (let t = 0; t < 27 && items[slot]; t++) slot = (slot + 1) % 27; items[slot] = s; };
  const pool = (entries: Entry[], rolls: number) => {
    const total = entries.reduce((s, e) => s + e[0], 0);
    for (let i = 0; i < rolls; i++) { let q = r.int(total); for (const [w, mk] of entries) if ((q -= w) < 0) { put(mk()); break; } }
  };
  const debris = 600 + XV.ANCIENT_DEBRIS, gilded = X(XV.GILDED_BLACKSTONE), soul = X(XV.SOUL_SAND), nylium = X(XV.CRIMSON_NYLIUM);
  if (table === 'treasure') {
    const dia = (id: number) => (): ItemStack => ench(worn(id, 0.8, 1));
    pool([
      [15, one(I.CINDERITE_INGOT)], [10, one(debris)], [8, one(I.CINDERITE_SCRAP)], [4, () => ({ id: debris, count: 2 })],
      [6, dia(toolId(4, 3))], [6, dia(spearId(4))], [6, dia(armorId(3, 1))], [6, dia(armorId(3, 0))], [6, dia(armorId(3, 2))], [6, dia(armorId(3, 3))],
      [6, dia(toolId(4, 3))], [6, dia(spearId(4))], [5, dia(armorId(3, 1))], [5, dia(armorId(3, 0))], [5, dia(armorId(3, 3))], [5, dia(armorId(3, 2))],
      [5, some(I.AETHERITE, 2, 6)],
    ], 3);
    pool([[1, some(B.GOLD_BLOCK, 2, 5)], [1, some(B.IRON_BLOCK, 2, 5)], [1, some(I.GOLD_INGOT, 3, 9)], [1, some(I.IRON_INGOT, 3, 9)], [1, some(B.CRYING_OBSIDIAN, 3, 5)], [1, some(I.QUARTZ, 8, 23)], [1, some(gilded, 5, 15)], [1, some(I.MAGMA_CREAM, 3, 8)]], n(3, 4));
    put({ id: I.UPGRADE_TEMPLATE, count: 1 });
  } else if (table === 'other') {
    pool([
      [6, () => ench({ id: toolId(4, 0), count: 1 })], [6, one(toolId(4, 2))], [6, () => ench(worn(I.CROSSBOW, 0.1, 0.9))], [12, one(debris)], [4, one(I.CINDERITE_SCRAP)],
      [12, some(I.GOLDEN_CARROT, 6, 17)], [9, one(I.GOLDEN_APPLE)], [10, () => ench({ id: I.ENCHANTED_BOOK, count: 1 }, 'soul_speed')],
    ], 1);
    pool([
      [2, () => ench(worn(toolId(2, 3), 0.1, 0.9))], [2, one(B.IRON_BLOCK)], [1, () => ench({ id: armorId(2, 3), count: 1 }, 'soul_speed')], [1, () => ench({ id: toolId(3, 1), count: 1 })],
      [2, one(B.GOLD_BLOCK)], [1, one(I.CROSSBOW)], [2, some(I.GOLD_INGOT, 1, 6)], [2, some(I.IRON_INGOT, 1, 6)], [1, one(toolId(3, 3))], [1, one(armorId(2, 1))],
      [1, one(armorId(2, 0))], [1, one(armorId(2, 2))], [1, one(armorId(2, 3))], [2, some(B.CRYING_OBSIDIAN, 1, 5)],
    ], 2);
    pool([[2, some(gilded, 1, 5)], [1, some(I.CHAIN, 2, 10)], [2, some(I.MAGMA_CREAM, 2, 6)], [1, some(B.BONE_BLOCK, 3, 6)], [1, some(I.IRON_NUGGET, 2, 8)], [1, some(B.OBSIDIAN, 4, 6)], [1, some(I.GOLD_NUGGET, 2, 8)], [1, some(I.STRING, 4, 6)], [2, some(I.ARROW, 5, 17)], [1, one(I.COOKED_PORK)]], n(3, 4));
  } else if (table === 'bridge') {
    put({ id: CB.LODESTONE, count: 1 });
    pool([
      [1, () => ench(worn(I.CROSSBOW, 0.1, 0.5))], [1, some(gilded, 8, 12)], [1, some(B.CRYING_OBSIDIAN, 3, 8)], [1, one(B.GOLD_BLOCK)], [1, some(I.GOLD_INGOT, 4, 9)], [1, some(I.IRON_INGOT, 4, 9)],
      [1, one(toolId(3, 3))], [1, () => ench({ id: armorId(2, 1), count: 1 })], [1, () => ench({ id: armorId(2, 0), count: 1 })], [1, () => ench({ id: armorId(2, 2), count: 1 })],
      [1, () => ench({ id: armorId(2, 3), count: 1 })], [1, () => ench({ id: toolId(3, 1), count: 1 })],
    ], n(1, 2));
    pool([[1, some(I.STRING, 1, 6)], [1, some(I.LEATHER, 1, 3)], [1, some(I.ARROW, 5, 17)], [1, some(I.IRON_NUGGET, 2, 6)], [1, some(I.GOLD_NUGGET, 2, 6)]], n(2, 4));
  } else {
    pool([
      [15, () => ench(worn(toolId(4, 2), 0.15, 0.8))], [12, () => ench(worn(toolId(4, 0), 0.15, 0.95))], [8, one(I.CINDERITE_SCRAP)], [12, one(debris)], [5, () => ({ id: debris, count: 2 })],
      [12, one(I.SADDLE)], [16, some(B.GOLD_BLOCK, 2, 4)], [10, some(I.GOLDEN_CARROT, 8, 17)], [10, one(I.GOLDEN_APPLE)],
    ], 1);
    pool([
      [1, () => ench({ id: toolId(3, 1), count: 1 })], [1, some(B.CRYING_OBSIDIAN, 1, 5)], [1, some(B.GLOWSTONE, 3, 6)], [1, some(gilded, 2, 5)], [1, some(soul, 2, 7)], [1, some(nylium, 2, 7)],
      [1, some(I.GOLD_NUGGET, 2, 8)], [1, some(I.LEATHER, 1, 3)], [1, some(I.ARROW, 5, 17)], [1, some(I.STRING, 3, 8)], [1, some(I.RAW_PORK, 2, 5)], [1, some(I.COOKED_PORK, 2, 5)],
      [1, some(B.CRIMSON_FUNGUS, 2, 7)], [1, some(B.CRIMSON_ROOTS, 2, 7)],
    ], n(3, 4));
  }
  if (table !== 'treasure' && r.int(10) === 0) put({ id: I.UPGRADE_TEMPLATE, count: 1 });
  return addTemplates(items, [['snout', 1 / 12]]);
}

export type MobPool = 'piglin' | 'melee' | 'hoglin';
export const MOB_POOLS: Record<MobPool, [string | null, number, number][]> = {
  piglin: [['piglin_brute', 0, 1], ['piglin', 2, 4], ['piglin', 1, 4], [null, 0, 1]],
  melee: [['piglin_brute', 0, 1], ['piglin_brute', 0, 5], ['piglin', 2, 1]],
  hoglin: [['hoglin', 0, 2], [null, 0, 1]],
};

export function rollMob(pool: MobPool, h: number): [string, number] | null {
  const list = MOB_POOLS[pool];
  let q = h % list.reduce((s, e) => s + e[2], 0);
  for (const [mob, wield, w] of list) if ((q -= w) < 0) return mob ? [mob, wield] : null;
  return null;
}

export type Proc = 'housing' | 'stable' | 'side' | 'generic' | 'rampart' | 'entrance' | 'bridge' | 'treasure' | 'high_wall' | 'high_rampart' | 'bottom' | 'roof' | 'none';

const PBB = X(XV.POLISHED_BLACKSTONE_BRICKS), CPBB = X(XV.CRACKED_POLISHED_BLACKSTONE_BRICKS), BS = X(XV.BLACKSTONE), PB = X(XV.POLISHED_BLACKSTONE);
const GB = X(XV.GILDED_BLACKSTONE), CH = X(XV.CHISELED_POLISHED_BLACKSTONE), BAS = X(XV.BASALT), SOUL = X(XV.SOUL_SAND), SOIL = X(XV.SOUL_SOIL);
const GOLD = B.GOLD_BLOCK, MAGMA = B.MAGMA_BLOCK, LAVA = B.LAVA, BARS = B.IRON_BARS, WALL = makeBlock(wallId(14), 0), SLAB_MAT = 19;

type Rule = [number, number, number];
const REM: Rule = [GB, 0.5, BS], ADD: Rule = [BS, 0.01, GB];
const RULES: Record<Proc, Rule[]> = {
  housing: [[PBB, 0.3, CPBB], [BS, 1e-4, 0], REM, ADD],
  stable: [[PBB, 0.1, CPBB], [BS, 1e-4, 0], REM, ADD],
  side: [[CH, 0.5, 0], [GOLD, 0.1, CPBB], REM, ADD],
  generic: [[PBB, 0.3, CPBB], [BS, 1e-4, 0], [GOLD, 0.3, CPBB], REM, ADD],
  rampart: [[PBB, 0.4, CPBB], [BS, 0.01, CPBB], [PBB, 1e-4, 0], [BS, 1e-4, 0], [GOLD, 0.3, CPBB], REM, ADD],
  entrance: [[CH, 0.5, 0], [GOLD, 0.6, CPBB], REM, ADD],
  bridge: [[PBB, 0.3, CPBB], [BS, 1e-4, 0]],
  treasure: [[PBB, 0.35, CPBB], [CH, 0.1, CPBB], REM, ADD],
  high_wall: [[PBB, 0.01, 0], [PBB, 0.5, CPBB], [PBB, 0.3, BS], REM],
  high_rampart: [[GOLD, 0.3, CPBB], REM],
  bottom: [[MAGMA, 0.75, CPBB], [CPBB, 0.15, PBB], REM, ADD],
  roof: [[PBB, 0.3, CPBB], [PBB, 0.15, 0], [PBB, 0.3, BS]],
  none: [],
};

export function processBlock(proc: Proc, v: number, x: number, y: number, z: number, seed: number): number {
  const rules = RULES[proc];
  for (let i = 0; i < rules.length; i++) {
    const [m, p, out] = rules[i];
    if (v !== m) continue;
    if ((hash2(x * 31 + y * 7, z * 17 - y * 3, seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0) / 4294967296 < p) return out;
  }
  return v;
}

type Get = (x: number, y: number, z: number) => number;
type Set = (x: number, y: number, z: number, v: number) => void;
const facingIndex = (dx: number, dz: number) => Math.max(0, FACING_DIRS.findIndex(([a, b]) => a === dx && b === dz));

class Kit {
  proc: Proc = 'none';
  constructor(private b: JavaBastion, private bx: number, private bz: number, private S: number, private setB: Set, private getB: Get, private ents: GenBlockEntity[]) {}
  w(u: number, v: number): [number, number] { const [a, c] = rotXZ(this.b.rot, u, v); return [this.b.ox + a, this.b.oz + c]; }
  inC(x: number, z: number) { return x >= this.bx && x < this.bx + this.S && z >= this.bz && z < this.bz + this.S; }
  h(u: number, y: number, v: number, salt: number) { const [x, z] = this.w(u, v); return hash2(x * 13 + y, z * 29 - y, this.b.seed ^ salt) >>> 0; }
  put(u: number, y: number, v: number, val: number) {
    const [x, z] = this.w(u, v), wy = this.b.y + y;
    if (!this.inC(x, z) || wy <= 0 || wy >= 127) return;
    this.setB(x - this.bx, wy, z - this.bz, processBlock(this.proc, val, x, wy, z, this.b.seed));
  }
  get(u: number, y: number, v: number) { const [x, z] = this.w(u, v); return this.inC(x, z) ? this.getB(x - this.bx, this.b.y + y, z - this.bz) : -1; }
  mix(u: number, y: number, v: number) { const h = this.h(u, y, v, 0x51) & 255; return h < 190 ? PBB : h < 244 ? BS : PB; }
  box(u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, val: number | 'mix') {
    for (let y = y0; y <= y1; y++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) this.put(u, y, v, val === 'mix' ? this.mix(u, y, v) : val);
  }
  air(u0: number, y0: number, v0: number, u1: number, y1: number, v1: number) { this.box(u0, y0, v0, u1, y1, v1, 0); }
  ring(u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, t = 1, val: number | 'mix' = 'mix') {
    for (let y = y0; y <= y1; y++) for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++)
      if (u < u0 + t || u > u1 - t || v < v0 + t || v > v1 - t) this.put(u, y, v, val === 'mix' ? this.mix(u, y, v) : val);
  }
  crenels(u0: number, v0: number, u1: number, v1: number, y: number) {
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if ((u === u0 || u === u1 || v === v0 || v === v1) && ((u + v) & 1) === 0) this.put(u, y, v, this.mix(u, y, v));
  }
  dir(du: number, dv: number): number { const [a, c] = rotXZ(this.b.rot, du, dv); return facingIndex(a, c); }
  stairs(u: number, y: number, v: number, du: number, dv: number, up = false) { this.put(u, y, v, makeBlock(B.STAIRS, SLAB_MAT | (this.dir(du, dv) << 5) | (up ? STAIRS_UP : 0))); }
  slab(u: number, y: number, v: number, top = false) { this.put(u, y, v, makeBlock(B.SLAB, SLAB_MAT | (top ? SLAB_TOP : 0))); }
  chest(u: number, y: number, v: number, du: number, dv: number, table: ChestTable) {
    const [x, z] = this.w(u, v), wy = this.b.y + y;
    if (!this.inC(x, z)) return;
    this.setB(x - this.bx, wy, z - this.bz, makeBlock(B.CHEST, this.dir(du, dv)));
    this.ents.push({ x: x - this.bx, y: wy, z: z - this.bz, type: 'chest', items: javaBastionLoot(new Rng(hash2(x, z, wy ^ this.b.seed) || 1), table) });
  }
  mob(u: number, y: number, v: number, pool: MobPool) {
    const [x, z] = this.w(u, v), wy = this.b.y + y;
    if (!this.inC(x, z)) return;
    const m = rollMob(pool, this.h(u, y, v, 0x6d6f62));
    if (m) this.ents.push({ x: x - this.bx, y: wy, z: z - this.bz, type: 'mob', items: [], mob: m[0], face: m[1] || undefined });
  }
  gold(u: number, y: number, v: number) { this.put(u, y, v, this.h(u, y, v, 0x676f6c64) % 4 === 0 ? GOLD : 0); }
  spawner(u: number, y: number, v: number, mob: string) {
    const [x, z] = this.w(u, v), wy = this.b.y + y;
    if (!this.inC(x, z)) return;
    this.setB(x - this.bx, wy, z - this.bz, B.SPAWNER);
    this.ents.push({ x: x - this.bx, y: wy, z: z - this.bz, type: 'spawner', items: [], mob });
  }
  lavaFall(u: number, top: number, v: number, bottom: number) {
    this.put(u, top, v, LAVA);
    for (let y = top - 1; y >= bottom; y--) { if (this.get(u, y, v) > 0 && blockId(this.get(u, y, v)) !== B.LAVA) break; this.put(u, y, v, makeBlock(LAVA, FALLING | 1)); }
  }
  column(u: number, v: number, top: number, val: number | 'mix' = 'mix') {
    for (let y = top; this.b.y + y > 1; y--) {
      const c = this.get(u, y, v);
      if (c < 0) return;
      if (c !== 0 && blockId(c) !== B.LAVA && c !== B.FIRE) return;
      this.put(u, y, v, val === 'mix' ? this.mix(u, y, v) : val);
    }
  }
  flight(u0: number, u1: number, v0: number, dv: number, y0: number, steps: number) {
    for (let s = 0; s < steps; s++) {
      const v = v0 + dv * s, h = y0 + s;
      for (let u = u0; u <= u1; u++) {
        for (let y = y0; y < h; y++) this.put(u, y, v, this.mix(u, y, v));
        this.stairs(u, h, v, 0, dv);
        this.put(u, h + 1, v, 0); this.put(u, h + 2, v, 0);
      }
    }
  }
  ladder(u: number, v: number, y0: number, y1: number, du: number, dv: number) { for (let y = y0; y <= y1; y++) this.put(u, y, v, makeBlock(B.LADDER, this.dir(du, dv))); }
  scatter(u0: number, v0: number, u1: number, v1: number, y: number, count: number, val: number, salt: number) {
    const cells: [number, number][] = [];
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) cells.push([u, v]);
    const r = new Rng(salt ^ this.b.seed);
    for (let i = 0; i < count && cells.length; i++) { const [u, v] = cells.splice(r.int(cells.length), 1)[0]; this.put(u, y, v, val); }
  }
}

export function stampJavaBastion(b: JavaBastion, bx: number, bz: number, S: number, set: Set, get: Get, ents: GenBlockEntity[]): void {
  if (b.x1 < bx || b.x0 >= bx + S || b.z1 < bz || b.z0 >= bz + S) return;
  const k = new Kit(b, bx, bz, S, set, get, ents);
  const r = new Rng(b.seed);
  if (b.kind === 'housing') housing(k, r);
  else if (b.kind === 'stables') stables(k, r);
  else if (b.kind === 'treasure') treasure(k, r);
  else bridge(k, r);
}

const STAGE0: [number, number, number, number, number][] = [[0, 1, 0, 1, 0], [0, 1, 0, 0, 1], [1, 1, 1, 1, 0], [0, 1, 0, 1, 0]];
const STAGE1: [number, number, number, number, number][] = [[0, 1, 0, 1, 0], [0, 0, 0, 1, 1], [1, 0, 1, 0, 0], [0, 2, 0, 1, 0]];

interface Stack { a0: number; b0: number; along: 'u' | 'v'; inward: 1 | -1 }
const unitPos = (st: Stack, a: number, h: number, b: number): [number, number, number] => {
  const bb = st.inward > 0 ? b : 7 - b;
  return st.along === 'u' ? [st.a0 + a, h, st.b0 + bb] : [st.b0 + bb, h, st.a0 + a];
};

function unit(k: Kit, st: Stack, y0: number, stage: number, variant: number) {
  const P = (a: number, h: number, b: number) => unitPos(st, a, y0 + h, b);
  const put = (a: number, h: number, b: number, v: number | 'mix') => { const [u, y, vv] = P(a, h, b); k.put(u, y, vv, v === 'mix' ? k.mix(u, y, vv) : v); };
  const toFront: [number, number] = st.along === 'u' ? [0, st.inward] : [st.inward, 0];
  for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) put(a, 0, b, 'mix');
  if (stage === 3) {
    for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) for (let h = 1; h <= 2; h++) put(a, h, b, 0);
    for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) if ((a === 0 || a === 11 || b === 0) && ((a + b) & 1) === 0) put(a, 1, b, 'mix');
    if (variant === 1) { const [u, y, v] = P(5, 1, 1); k.gold(u, y, v); }
    if (variant >= 2) put(6, 0, 4, LAVA);
    return;
  }
  for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) for (let h = 1; h <= 6; h++) {
    if (b === 0) put(a, h, b, (h === 3 || h === 4) && (a === 3 || a === 8) ? BARS : 'mix');
    else if (a === 0 || a === 11) put(a, h, b, b >= 3 && b <= 4 && h <= 3 ? 0 : 'mix');
    else put(a, h, b, 0);
  }
  if (stage > 0) for (let a = 2; a < 11; a++) if (a !== 5 && a !== 6) put(a, 1, 7, WALL);
  const [chests, piglins, melee, golds, lava] = stage === 0 ? STAGE0[variant] : stage === 1 ? STAGE1[variant] : [0, 1, 0, 0, 0];
  if (chests) { const [u, y, v] = P(9, 1, 1); k.chest(u, y, v, toFront[0], toFront[1], 'other'); }
  for (let i = 0; i < piglins; i++) { const [u, y, v] = P(4 + i * 3, 1, 4); k.mob(u, y, v, 'piglin'); }
  if (melee) { const [u, y, v] = P(7, 1, 3); k.mob(u, y, v, 'melee'); }
  if (golds) { const [u, y, v] = P(6, 1, 1); k.gold(u, y, v); }
  if (lava) put(10, 0, 5, LAVA);
}

function unitFlight(k: Kit, st: Stack, y0: number) {
  for (let s = 0; s <= 6; s++) {
    const [u, y, v] = unitPos(st, 1, y0 + 1 + s, 7 - s);
    const [bu, , bv] = unitPos(st, 1, 0, 6 - s);
    for (let h = y0 + 1; h < y; h++) k.put(u, h, v, k.mix(u, h, v));
    k.stairs(u, y, v, bu - u, bv - v);
    k.put(u, y + 1, v, 0); k.put(u, y + 2, v, 0);
  }
}

function housing(k: Kit, r: Rng) {
  k.proc = 'none';
  k.air(0, 1, 0, 45, 33, 45);
  k.proc = 'housing';
  k.box(0, 0, 0, 45, 0, 45, 'mix');
  k.ring(0, 0, 45, 45, 1, 21, 2);
  k.crenels(0, 0, 45, 45, 22);
  for (let i = 10; i < 36; i += 6) for (const y of [6, 13]) { k.box(i, y, 0, i, y + 1, 1, BARS); k.box(i, y, 44, i, y + 1, 45, BARS); k.box(0, y, i, 1, y + 1, i, BARS); k.box(44, y, i, 45, y + 1, i, BARS); }
  k.air(20, 1, 44, 25, 8, 45);
  k.box(20, 9, 45, 25, 9, 45, CH);
  const towers: [number, number, boolean][] = [[0, 38, true], [38, 38, true], [0, 0, false], [38, 0, false]];
  for (const [tu, tv, base] of towers) {
    k.ring(tu, tv, tu + 7, tv + 7, 1, 23, 1);
    for (const fy of [8, 16, 24]) k.box(tu, fy, tv, tu + 7, fy, tv + 7, 'mix');
    const inner = tu === 0 ? tu + 7 : tu, lu = tu === 0 ? 2 : 39;
    k.air(inner, 1, tv + 3, inner, 3, tv + 4);
    k.ladder(lu, tv + 3, 1, 24, -1, 0);
    if (base) {
      k.chest(tu + 5, 9, tv + 2, 0, 1, 'other'); k.chest(tu + 5, 17, tv + 5, 0, -1, 'other');
      for (let i = 0; i < 7; i++) k.mob(tu + 3 + (i % 2) * 2, [1, 9, 17][i % 3], tv + 2 + (i % 4), 'piglin');
      for (let i = 0; i < 12; i++) k.put(tu + (i & 1 ? 0 : 7), 3 + (i >> 1) * 3, tv + 2 + (i % 3) * 2, GOLD);
    } else {
      k.mob(tu + 4, 9, tv + 4, 'piglin'); k.mob(tu + 4, 17, tv + 3, 'piglin'); k.mob(tu + 5, 1, tv + 5, 'melee');
      for (let i = 0; i < 5; i++) k.put(tu + (i & 1 ? 0 : 7), 4 + i * 4, tv + 3, GOLD);
    }
    const ramp = base ? 0 : r.int(3);
    if (ramp === 2) { k.crenels(tu, tv, tu + 7, tv + 7, 25); continue; }
    const top = ramp === 0 ? 30 : 27;
    k.ring(tu, tv, tu + 7, tv + 7, 25, top, 1);
    k.air(tu + 1, 25, tv + 1, tu + 6, top, tv + 6);
    for (let i = 1; i < 7; i += 2) { k.put(tu, 27, tv + i, BARS); k.put(tu + 7, 27, tv + i, BARS); k.put(tu + i, 27, tv, BARS); k.put(tu + i, 27, tv + 7, BARS); }
    k.box(tu, top + 1, tv, tu + 7, top + 1, tv + 7, 'mix');
    k.crenels(tu, tv, tu + 7, tv + 7, top + 2);
    if (ramp === 0) {
      k.chest(tu + 2, 25, tv + 1, 0, 1, 'other'); k.chest(tu + 6, 25, tv + 6, -1, 0, 'other'); k.chest(tu + 6, 25, tv + 1, 0, 1, 'other');
      k.mob(tu + 3, 25, tv + 5, 'melee'); k.mob(tu + 5, 25, tv + 4, 'melee'); k.mob(tu + 4, 25, tv + 2, 'piglin'); k.mob(tu + 2, 25, tv + 6, 'piglin');
    } else { k.chest(tu + 6, 25, tv + 6, -1, 0, 'other'); k.mob(tu + 4, 25, tv + 4, 'melee'); }
  }
  const c = r.int(3);
  k.ring(17, 17, 27, 27, 1, 1, 1);
  for (const [u0, v0, u1, v1] of [[21, 17, 23, 17], [21, 27, 23, 27], [17, 21, 17, 23], [27, 21, 27, 23]]) k.air(u0, 1, v0, u1, 1, v1);
  k.scatter(18, 18, 26, 26, 0, [15, 7, 22][c], SOUL, 0x5011);
  k.box(21, 1, 21, 23, 1, 23, PB);
  k.put(21, 1, 21, GB); if (c !== 1) k.put(23, 1, 23, GB);
  k.chest(22, 2, 22, 0, 1, 'other');
  const stacks: Stack[] = [{ a0: 8, b0: 4, along: 'u', inward: 1 }, { a0: 26, b0: 4, along: 'u', inward: 1 }, { a0: 8, b0: 34, along: 'u', inward: -1 }, { a0: 26, b0: 34, along: 'u', inward: -1 }, { a0: 17, b0: 4, along: 'v', inward: 1 }, { a0: 17, b0: 34, along: 'v', inward: -1 }];
  for (const st of stacks) {
    const levels = 3 + r.int(2);
    for (let s = 0; s < levels; s++) {
      const stage = s === levels - 1 ? 3 : s;
      unit(k, st, s * 7, stage, stage === 2 ? r.int(2) : r.int(4));
    }
    for (let s = 0; s < levels - 1; s++) unitFlight(k, st, s * 7);
  }
}

const LARGE_IN = [[0, 0, 0, 0, 0, 0], [0, 1, 0, 0, 0, 2], [0, 1, 0, 0, 0, 3], [1, 0, 2, 0, 0, 0], [0, 1, 0, 0, 0, 0]];
const LARGE_OUT = [[0, 0, 2, 0, 0, 0], [0, 1, 0, 0, 1, 2], [0, 0, 2, 0, 0, 3], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]];
const SMALL_IN = [[0, 1, 0, 0, 0, 0], [0, 1, 0, 0, 1, 0], [1, 1, 1, 1, 0, 2], [0, 0, 1, 0, 0, 0]];
const SMALL_OUT = [[0, 0, 2, 0, 0, 0], [0, 1, 0, 0, 1, 0], [0, 1, 0, 0, 0, 2], [0, 1, 0, 0, 0, 0]];
const MAGMA_COUNTS = [[8, 2, 2, 14, 4], [6, 4, 0, 2, 6], [0, 0, 0, 0, 0], [9, 9, 2, 0, 4]];

function pen(k: Kit, west: boolean, v0: number, len: number, y0: number, counts: number[], lavaTrough: boolean, gilded: number) {
  const front = west ? 9 : 20, back = west ? 2 : 27, inward = west ? 1 : -1;
  const lo = Math.min(front, back), hi = Math.max(front, back);
  const [chest, hoglins, piglins, melee, golds, soul] = counts;
  for (const v of [v0, v0 + len - 1]) k.box(lo, y0 + 1, v, hi, y0 + 5, v, 'mix');
  for (let v = v0 + 1; v < v0 + len - 1; v++) { k.put(front, y0 + 1, v, WALL); k.put(front, y0 + 2, v, BARS); }
  if (chest || piglins || melee) k.air(front, y0 + 1, v0 + (len >> 1) - 1, front, y0 + 2, v0 + (len >> 1));
  k.scatter(lo + 1, v0 + 1, hi - 1, v0 + len - 2, y0, soul, SOUL, v0 * 7 + y0 + (west ? 0 : 99));
  if (lavaTrough) k.box(Math.min(back + inward, back + inward * 2), y0, v0 + 1, Math.max(back + inward, back + inward * 2), y0, v0 + len - 2, LAVA);
  for (let i = 0; i < hoglins; i++) k.mob(back + inward * 4, y0 + 1, v0 + 3 + i * 3, 'hoglin');
  for (let i = 0; i < piglins; i++) k.mob(back + inward * 5, y0 + 1, v0 + 2 + i * 4, 'piglin');
  if (melee) k.mob(back + inward * 3, y0 + 1, v0 + len - 3, 'melee');
  if (golds) k.gold(back + inward, y0 + 1, v0 + 1);
  if (chest) k.chest(back + inward, y0 + 1, v0 + (len >> 1), inward, 0, 'hoglin_stable');
  for (let i = 0; i < gilded; i++) k.put(lo + 1 + (i % 6), y0 + 2 + (i % 3), v0, GB);
}

function stables(k: Kit, r: Rng) {
  k.proc = 'none';
  k.air(0, 1, 0, 29, 34, 47);
  k.proc = 'stable';
  k.box(0, 0, 0, 29, 0, 47, 'mix');
  k.ring(0, 0, 29, 47, 1, 23, 2);
  for (let v = 4; v < 44; v += 6) for (const y of [3, 9, 15]) { k.box(0, y, v, 1, y + 1, v, BARS); k.box(28, y, v, 29, y + 1, v, BARS); }
  k.air(12, 1, 46, 17, 6, 47);
  for (let lv = 1; lv <= 4; lv++) k.box(2, lv * 6, 2, 27, lv * 6, 45, 'mix');
  for (let lv = 0; lv < 4; lv++) {
    const base = lv * 6, up = (lv & 1) === 0 ? -1 : 1, start = up < 0 ? 38 : 9;
    const mv = r.int(5);
    k.scatter(11, 3, 12, 44, base, MAGMA_COUNTS[lv][mv] >> 1, MAGMA, 0x3a3 + lv);
    k.scatter(17, 3, 18, 44, base, MAGMA_COUNTS[lv][mv] - (MAGMA_COUNTS[lv][mv] >> 1), MAGMA, 0x7a3 + lv);
    k.flight(13, 16, start, up, base + 1, 6);
    for (let s = 2; s <= 5; s++) { const v = start + up * s; k.put(12, base + 7, v, WALL); k.put(17, base + 7, v, WALL); }
    const li = r.int(5), si = r.int(4);
    pen(k, true, 4, 12, base, SMALL_OUT[r.int(4)], false, 0);
    pen(k, true, 16, 14, base, LARGE_IN[li], false, li === 3 ? 7 : 0);
    pen(k, true, 30, 12, base, SMALL_OUT[r.int(4)], false, 0);
    const lo1 = r.int(5), lo2 = r.int(5);
    pen(k, false, 3, 14, base, LARGE_OUT[lo1], lo1 === 3, 0);
    pen(k, false, 17, 12, base, SMALL_IN[si], false, si === 2 ? 1 : 0);
    pen(k, false, 29, 14, base, LARGE_OUT[lo2], lo2 === 3, 0);
  }
  k.chest(3, 1, 44, 1, 0, 'other');
  k.mob(26, 1, 43, 'melee');
  k.proc = 'side';
  k.ring(0, 0, 29, 47, 24, 25, 1);
  k.crenels(0, 0, 29, 47, 26);
  if (r.int(2) === 0) { k.chest(2, 25, 24, 1, 0, 'other'); for (let i = 0; i < 3; i++) k.mob(6, 25, 10 + i * 12, 'piglin'); for (let i = 0; i < 3; i++) k.put(0, 20 + i, 12 + i * 10, GB); }
  else { for (let i = 0; i < 5; i++) k.mob(6 + (i & 1) * 16, 25, 8 + i * 7, 'piglin'); for (let i = 0; i < 12; i++) k.put(29, 18 + (i % 4), 6 + (i >> 2) * 14 + (i % 4), GOLD); }
  k.proc = 'stable';
  const ramp = r.int(3), top = ramp === 0 ? 33 : ramp === 1 ? 30 : 28;
  k.ring(0, 0, 11, 11, 25, top - 1, 1);
  k.air(1, 25, 1, 10, top - 1, 10);
  k.box(0, top, 0, 11, top, 11, 'mix');
  k.crenels(0, 0, 11, 11, top + 1);
  k.air(11, 25, 5, 11, 27, 6);
  for (let i = 1; i < 11; i += 3) { k.put(0, 27, i, BARS); k.put(i, 27, 0, BARS); }
  const [rc, rp, rm, rg] = ([[3, 6, 2, 4], [2, 2, 1, 0], [1, 1, 1, 0]] as const)[ramp];
  for (let i = 0; i < rc; i++) k.chest(2, 25, 2 + i * 3, 1, 0, 'other');
  for (let i = 0; i < rp; i++) k.mob(4 + (i % 3) * 2, 25, 3 + (i >> 1) * 2, 'piglin');
  for (let i = 0; i < rm; i++) k.mob(8, 25, 8 - i * 2, 'melee');
  for (let i = 0; i < rg; i++) k.put(i & 1 ? 0 : 11, 28 + (i >> 1), 9, GOLD);
}

const CENTERS: [number, number, number, number][] = [[1, 19, 1, 0], [2, 12, 2, 0], [1, 16, 1, 1], [1, 13, 1, 0]];
const ring4 = (u: number, v: number) => Math.min(u - 2, 35 - u, v - 2, 35 - v);

function treasure(k: Kit, r: Rng) {
  k.proc = 'none';
  k.air(0, 1, 0, 37, 47, 37);
  k.air(0, 1, 38, 37, 33, 51);
  k.proc = 'treasure';
  k.box(0, 0, 0, 37, 0, 37, 'mix');
  for (let u = 7; u <= 30; u++) for (let v = 7; v <= 30; v++) if (u < 15 || u > 22 || v < 15 || v > 22) { k.put(u, 1, v, LAVA); k.put(u, 2, v, LAVA); }
  k.ring(6, 6, 31, 31, 1, 3, 1);
  k.box(15, 1, 15, 22, 15, 22, 'mix');
  k.box(18, 1, 18, 19, 14, 19, MAGMA);
  for (const [cu, cv] of [[15, 15], [22, 15], [15, 22], [22, 22]]) k.box(cu, 1, cv, cu, 15, cv, BAS);
  for (let y = 1; y <= 15; y++) for (let v = 2; v <= 35; v++) for (let u = 2; u <= 35; u++) if (ring4(u, v) <= 3) k.put(u, y, v, k.mix(u, y, v));
  for (let v = 2; v <= 35; v++) for (let u = 2; u <= 35; u++) { const d = ring4(u, v); if (d >= 1 && d <= 2) k.air(u, 4, v, u, 6, v); }
  for (let i = 0; i < 4; i++) {
    const wv = r.int(4);
    for (const a of [10, 26]) {
      const [u0, v0, u1, v1] = i === 0 ? [a, 5, a + 2, 5] : i === 1 ? [a, 32, a + 2, 32] : i === 2 ? [5, a, 5, a + 2] : [32, a, 32, a + 2];
      k.air(u0, 4, v0, u1, 6, v1);
    }
    const [pu, pv] = i === 0 ? [12, 4] : i === 1 ? [26, 33] : i === 2 ? [4, 25] : [33, 12];
    const [fu, fv] = i === 0 ? [0, 1] : i === 1 ? [0, -1] : i === 2 ? [1, 0] : [-1, 0];
    if (wv === 0) { k.chest(pu - fv * 0 + (i >= 2 ? 0 : 1), 4, pv + (i >= 2 ? 1 : 0), fu, fv, 'other'); k.mob(pu, 4, pv, 'melee'); }
    const piglins = [1, 2, 3, 2][wv];
    for (let p = 0; p < piglins; p++) {
      const t = i === 2 ? 22 + p * 4 : 9 + p * 8;
      const [mu, mv] = i === 0 ? [t, 3] : i === 1 ? [t, 34] : i === 2 ? [3, t] : [34, t];
      k.mob(mu, 4, mv, 'piglin');
    }
    const mid = r.int(3), wall: [number, number] = i === 0 ? [7, 3] : i === 1 ? [30, 34] : i === 2 ? [3, 30] : [34, 7];
    if (mid === 0) { k.chest(wall[0], 16, wall[1], fu, fv, 'other'); k.mob(wall[0] + fv, 16, wall[1] + fu, 'melee'); }
    for (let p = 0; p < [2, 3, 2][mid]; p++) k.mob(i < 2 ? 11 + p * 6 : wall[0], 16, i < 2 ? wall[1] : 11 + p * 6, 'piglin');
  }
  k.flight(3, 4, 19, -1, 4, 12);
  k.proc = 'high_wall';
  k.ring(0, 0, 37, 37, 1, 44, 2);
  k.proc = 'treasure';
  for (let y = 16; y <= 29; y++) for (let v = 2; v <= 35; v++) for (let u = 2; u <= 35; u++)
    if (ring4(u, v) === 4 && (u % 4 === 0 || v % 4 === 0) && Math.abs(u - 18.5) > 3 && Math.abs(v - 18.5) > 3) k.put(u, y, v, BAS);
  for (let v = 2; v <= 35; v++) for (let u = 2; u <= 35; u++) if (ring4(u, v) <= 4) k.put(u, 30, v, k.mix(u, 30, v));
  k.flight(32, 33, 8, 1, 16, 15);
  for (const [u0, v0, u1, v1] of [[17, 6, 20, 14], [17, 23, 20, 31], [6, 17, 14, 20], [23, 17, 31, 20]]) {
    k.box(u0, 15, v0, u1, 15, v1, 'mix');
    for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) if (u1 - u0 === 3 ? u === u0 || u === u1 : v === v0 || v === v1) k.put(u, 16, v, WALL);
  }
  k.spawner(18, 16, 10, 'emberslime');
  const [chests, golds, melee, piglin] = CENTERS[r.int(4)];
  k.ring(15, 15, 22, 22, 16, 20, 1, PBB);
  k.air(15, 16, 18, 22, 18, 19); k.air(18, 16, 15, 19, 18, 22);
  k.box(16, 21, 16, 21, 21, 21, PBB);
  const gl: [number, number, number][] = [];
  for (let y = 16; y <= 21; y++) for (const [u, v] of [[15, 16], [22, 16], [15, 21], [22, 21], [16, 15], [21, 15], [16, 22], [21, 22]]) gl.push([u, y, v]);
  for (let i = 0; i < Math.min(golds, gl.length); i++) { const [u, y, v] = gl[(i * 7) % gl.length]; k.put(u, y, v, GOLD); }
  k.chest(17, 16, 17, 1, 0, 'treasure');
  if (chests > 1) k.chest(20, 16, 20, -1, 0, 'treasure');
  k.put(20, 16, 17, GB);
  for (let i = 0; i < melee; i++) k.mob(17 + i * 3, 16, 19, 'melee');
  if (piglin) k.mob(20, 16, 18, 'piglin');
  for (let i = 0; i < 4; i++) {
    const ext = r.int(7), [u, v] = [[8, 4], [29, 4], [4, 29], [33, 29]][i];
    if (ext === 2 || ext === 5) { k.box(u - 1, 30, v - 1, u + 1, 30, v + 1, SOIL); k.put(u, 31, v, B.SOUL_FIRE); }
  }
  for (let i = 0; i < 6; i++) k.mob(7 + i * 5, 31, i & 1 ? 5 : 32, 'piglin');
  for (let i = 0; i < 3; i++) k.mob(5, 31, 12 + i * 6, 'melee');
  k.proc = 'roof';
  for (let v = 2; v <= 35; v++) for (let u = 2; u <= 35; u++) k.put(u, 45, v, PBB);
  k.proc = 'high_wall';
  k.crenels(0, 0, 37, 37, 45);
  k.proc = 'treasure';
  k.air(16, 16, 36, 21, 22, 37);
  k.box(10, 15, 38, 27, 15, 49, 'mix');
  k.ring(10, 38, 27, 49, 16, 17, 1);
  k.air(16, 16, 38, 21, 17, 38); k.air(16, 16, 49, 21, 17, 49);
  for (const [u, v] of [[10, 38], [27, 38], [10, 49], [27, 49], [16, 49], [21, 49]]) k.column(u, v, 14, BAS);
  k.mob(18, 16, 44, 'piglin');
  for (const [u0, u1] of [[0, 9], [28, 37]]) {
    k.air(u0 + 1, 1, 39, u1 - 1, 30, 50);
    k.box(u0, 0, 38, u1, 0, 51, 'mix');
    k.ring(u0, 38, u1, 51, 1, 30, 1);
    for (const fy of [15, 23]) k.box(u0 + 1, fy, 39, u1 - 1, fy, 50, 'mix');
    k.box(u0, 31, 38, u1, 31, 51, 'mix');
    k.crenels(u0, 38, u1, 51, 32);
    const lu = u0 === 0 ? 1 : 36;
    k.ladder(lu, 50, 1, 31, u0 === 0 ? -1 : 1, 0);
    const door = u0 === 0 ? 9 : 28;
    k.air(door, 16, 43, door, 17, 44); k.air(door === 9 ? 10 : 27, 16, 43, door === 9 ? 10 : 27, 17, 44);
    k.air(door, 1, 44, door, 3, 45);
    k.chest(u0 + 2, 24, 40, 0, 1, 'other'); k.chest(u1 - 2, 16, 49, 0, -1, 'other');
    for (let m = 0; m < 3; m++) k.mob(u0 + 3 + m, [1, 16, 24][m], 45, 'melee');
    k.mob(u0 + 4, 24, 46, 'piglin'); if (u0 > 0) k.mob(u0 + 4, 16, 42, 'piglin');
    k.put(u0 === 0 ? u0 : u1, 27, 45, GOLD);
  }
}

function bridge(k: Kit, r: Rng) {
  k.proc = 'none';
  k.air(0, 1, 0, 31, 33, 31);
  k.proc = 'entrance';
  k.box(0, 0, 0, 31, 0, 31, 'mix');
  k.ring(0, 0, 31, 31, 1, 31, 3);
  k.crenels(0, 0, 31, 31, 32);
  for (const fy of [9, 20]) k.box(3, fy, 3, 28, fy, 28, 'mix');
  k.air(13, 20, 9, 18, 20, 13);
  k.box(3, 31, 3, 28, 31, 28, 'mix');
  for (const [pu, pv] of [[8, 8], [23, 8], [8, 23], [23, 23]]) k.box(pu, 1, pv, pu, 30, pv, BAS);
  k.air(13, 1, 0, 18, 8, 2); k.air(13, 10, 29, 18, 15, 31);
  const falls = [4, 9, 22, 27];
  for (let u = 0; u <= 31; u += 2) for (let y = 4; y <= 28; y += 6) if (!falls.includes(u)) k.put(u, y, 0, CH);
  for (const u of falls) { k.air(u, 1, 0, u, 29, 0); k.lavaFall(u, 29, 0, 1); }
  for (const pu of [5, 26]) { k.box(pu - 3, 8, 12, pu + 3, 8, 18, 'mix'); k.ring(pu - 3, 12, pu + 3, 18, 9, 10, 1); k.box(pu - 2, 9, 13, pu + 2, 9, 17, LAVA); k.put(pu, 20, 15, 0); k.put(pu, 31, 15, 0); k.lavaFall(pu, 31, 15, 10); }
  k.box(3, 1, 3, 8, 1, 7, SOUL);
  k.box(9, 1, 3, 9, 3, 8, BARS); k.box(3, 1, 8, 9, 3, 8, BARS);
  k.mob(5, 2, 5, 'hoglin'); k.mob(7, 2, 4, 'hoglin');
  k.chest(25, 10, 25, -1, 0, 'bridge');
  k.mob(22, 10, 22, 'melee');
  for (const fy of [1, 10, 21]) for (const [u, v] of [[11, 5], [20, 5], [12, 11], [19, 11], [5, 22], [26, 22], [12, 26]]) k.mob(u, fy, v, 'piglin');
  for (let i = 0; i < 9; i++) k.put(i < 5 ? 0 : 31, 10 + i * 2, 10 + i, GOLD);
  k.flight(10, 11, 27, -1, 1, 9);
  k.flight(20, 21, 27, -1, 1, 9);
  k.flight(15, 16, 27, -1, 10, 11);
  k.proc = 'bridge';
  for (let v = 32; v <= 62; v++) {
    const arch = Math.round(Math.sin((((v - 32) % 15) / 15) * Math.PI) * 6);
    for (let u = 10; u <= 21; u++) {
      for (let y = 1 + arch; y <= 9; y++) k.put(u, y, v, (u === 10 || u === 21) && y < 9 ? BAS : k.mix(u, y, v));
      for (let y = 10; y <= 14; y++) k.put(u, y, v, 0);
    }
    for (const u of [10, 21]) k.put(u, 10, v, (v & 1) ? WALL : PBB);
    if ((v - 32) % 2 === 1) { k.put(10, 8, v, GOLD); k.put(21, 8, v, GOLD); }
  }
  k.proc = 'generic';
  for (const lv of [32, 47, 62]) for (const lu of [10, 19]) for (let du = 0; du < 3; du++) for (let dv = -1; dv <= 1; dv++) k.column(lu + du, lv + dv, 0, BAS);
  k.mob(15, 10, 47, 'piglin');
  k.proc = 'rampart';
  const tu = 8, tv = 63;
  k.air(tu, 1, tv, tu + 15, 40, tv + 15);
  k.box(tu, 0, tv, tu + 15, 0, tv + 15, 'mix');
  k.ring(tu, tv, tu + 15, tv + 15, 1, 23, 2);
  for (const fy of [9, 16, 24]) k.box(tu + 2, fy, tv + 2, tu + 13, fy, tv + 13, 'mix');
  k.air(tu + 5, 10, tv, tu + 10, 14, tv + 1);
  k.flight(tu + 3, tu + 4, tv + 9, -1, 10, 7);
  k.flight(tu + 11, tu + 12, tv + 4, 1, 17, 8);
  const wb = r.int(2);
  if (wb === 0) { k.mob(tu + 7, 10, tv + 8, 'piglin'); k.mob(tu + 9, 17, tv + 9, 'piglin'); for (let i = 0; i < 3; i++) k.put(tu + 15, 5 + i * 5, tv + 4 + i * 3, GOLD); }
  const rp = r.int(2), top = rp === 0 ? 29 : 39;
  k.ring(tu, tv, tu + 15, tv + 15, 25, top, 2);
  for (let i = 3; i < 13; i += 3) for (const y of [27, 35]) if (y < top) for (const t of [0, 1]) { k.put(tu + t, y, tv + i, BARS); k.put(tu + 15 - t, y, tv + i, BARS); k.put(tu + i, y, tv + 15 - t, BARS); }
  k.box(tu, top + 1, tv, tu + 15, top + 1, tv + 15, 'mix');
  k.crenels(tu, tv, tu + 15, tv + 15, top + 2);
  if (rp === 0) { k.chest(tu + 3, 25, tv + 3, 1, 0, 'other'); k.mob(tu + 7, 25, tv + 7, 'piglin'); k.mob(tu + 9, 25, tv + 5, 'piglin'); }
  else {
    k.box(tu + 2, 32, tv + 2, tu + 13, 32, tv + 13, 'mix');
    k.flight(tu + 3, tu + 4, tv + 4, 1, 25, 8);
    k.chest(tu + 12, 25, tv + 3, -1, 0, 'other'); k.chest(tu + 12, 25, tv + 12, -1, 0, 'other'); k.chest(tu + 12, 33, tv + 12, -1, 0, 'other');
    for (let i = 0; i < 3; i++) { k.mob(tu + 7 + i * 2, 25, tv + 8, 'piglin'); k.mob(tu + 7 + i * 2, 33, tv + 6, 'melee'); }
  }
}
