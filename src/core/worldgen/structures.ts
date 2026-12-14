import { addTemplates, templateId } from '../trims';
import { B, CB, NB, DB, CHAIN, FRAME_EYE, HEAVY_CORE, makeBlock, FACING_DIRS, SHAPE_MATS, shapeBlock, SLAB_TOP, STAIRS_UP, sp, SPECIES, FENCE_BASE } from '../blocks';
import { I, toolId, armorId, SHERD_NAMES, ITEM_BY_KEY } from '../items';
import { Rng, hash2, mix32 } from '../rng';
import type { ItemStack } from '../inventory';
import { PT } from '../brewing';
import type { GenBlockEntity } from './WorldGenerator';
import { JavaRandom, selectEnchants } from '../enchants';

export interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
type Side = 0 | 1 | 2 | 3;
const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export interface Piece {
  kind: string;
  box: Box;
  room: boolean;
  doors: Side[];
  axis?: 'x' | 'z';
  seed: number;
  decor?: [number, number, number, number][];
  ents?: GenBlockEntity[];
  doorY?: number[];
  fy?: [number, number];
  jo?: [number, number, number, number];
}

export interface StructurePlan { type: 'stronghold' | 'trial'; id: string; bounds: Box; pieces: Piece[]; x: number; y: number; z: number; v2?: boolean; v3?: boolean; v4?: boolean; java?: boolean }

type Setter = (x: number, y: number, z: number, v: number) => void;

const overlaps = (a: Box, b: Box) => a.x0 <= b.x1 && a.x1 >= b.x0 && a.y0 <= b.y1 && a.y1 >= b.y0 && a.z0 <= b.z1 && a.z1 >= b.z0;

function roomBox(cx: number, y: number, cz: number, w: number, h: number, d: number): Box {
  const hw = Math.floor(w / 2), hd = Math.floor(d / 2);
  return { x0: cx - hw, y0: y, z0: cz - hd, x1: cx - hw + w - 1, y1: y + h - 1, z1: cz - hd + d - 1 };
}

interface Style {
  rooms: [string, number][];
  size(kind: string, r?: Rng): [number, number, number];
  corridor: [number, number];
  maxPieces: number;
  maxDepth: number;
}

function layout(rng: Rng, start: Piece, st: Style, finalKind: string | null): Piece[] {
  const pieces: Piece[] = [start];
  const open: { room: Piece; depth: number }[] = [{ room: start, depth: 0 }];
  let deepest: { room: Piece; depth: number } = open[0];
  while (open.length && pieces.length < st.maxPieces) {
    const cur = open.shift()!;
    if (cur.depth >= st.maxDepth) continue;
    for (let side = 0 as Side; side < 4; side = (side + 1) as Side) {
      if (cur.room.doors.includes(side) || !rng.chance(cur.depth === 0 ? 0.95 : 0.62)) continue;
      const [dx, dz] = DIRS[side];
      const b = cur.room.box;
      const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2);
      const len = st.corridor[0] + rng.int(st.corridor[1] - st.corridor[0] + 1);
      const ex = dx > 0 ? b.x1 + 1 : dx < 0 ? b.x0 - 1 : cx, ez = dz > 0 ? b.z1 + 1 : dz < 0 ? b.z0 - 1 : cz;
      const fx = ex + dx * (len - 1), fz = ez + dz * (len - 1);
      const cor: Piece = {
        kind: 'corridor', room: false, doors: [], axis: dx ? 'x' : 'z', seed: rng.nextU32(),
        box: dx ? { x0: Math.min(ex, fx), x1: Math.max(ex, fx), y0: b.y0, y1: b.y0 + 4, z0: cz - 2, z1: cz + 2 } : { x0: cx - 2, x1: cx + 2, y0: b.y0, y1: b.y0 + 4, z0: Math.min(ez, fz), z1: Math.max(ez, fz) },
      };
      let total = 0;
      for (const [, w] of st.rooms) total += w;
      let pick = rng.next() * total, kind = st.rooms[0][0];
      for (const [k, w] of st.rooms) { if ((pick -= w) < 0) { kind = k; break; } }
      const [w, h, d] = st.size(kind, rng);
      const ncx = dx ? fx + dx * (Math.floor(w / 2) + 1) : cx, ncz = dz ? fz + dz * (Math.floor(d / 2) + 1) : cz;
      const room: Piece = { kind, room: true, doors: [((side + 2) % 4) as Side], seed: rng.nextU32(), box: roomBox(ncx, b.y0, ncz, w, h, d) };
      if (room.box.y0 < 4) continue;
      if (pieces.some((p) => overlaps(p.box, cor.box) || overlaps(p.box, room.box))) continue;
      cur.room.doors.push(side);
      pieces.push(cor, room);
      const next = { room, depth: cur.depth + 1 };
      open.push(next);
      if (next.depth > deepest.depth) deepest = next;
      if (pieces.length >= st.maxPieces) break;
    }
  }
  if (finalKind && deepest.room !== start) deepest.room.kind = finalKind;
  return pieces;
}

interface JavaRoom { w: number; h: number[]; d: number; door: number; max: number }
interface Style3 extends Style { stairs: number; rise: [number, number]; minY: number; maxY: number; java?: Record<string, JavaRoom> }

export function orientBox(ex: number, ez: number, dx: number, dz: number, y0: number, w: number, h: number, d: number, door: number): { box: Box; jo: [number, number, number, number] } {
  const rx = -dz, rz = dx, ox = ex - door * rx, oz = ez - door * rz;
  const xs = [ox, ox + (d - 1) * dx + (w - 1) * rx], zs = [oz, oz + (d - 1) * dz + (w - 1) * rz];
  return { box: { x0: Math.min(...xs), x1: Math.max(...xs), y0, y1: y0 + h - 1, z0: Math.min(...zs), z1: Math.max(...zs) }, jo: [ox, oz, dx, dz] };
}

export function toLocal(p: Piece, x: number, z: number): [number, number] {
  const [ox, oz, dx, dz] = p.jo!;
  const ax = x - ox, az = z - oz;
  return [ax * -dz + az * dx + 0, ax * dx + az * dz + 0];
}

const LEVELS: Record<string, [number, Side[] | null][]> = {
  balcony: [[0, null], [5, null]],
  atrium: [[0, null], [7, null]],
  library: [[0, null], [6, null]],
  spiral: [[0, null], [10, null]],
  five_way: [[0, null], [4, [1]]],
};

function doorLevels(kind: string, side: Side): number[] {
  const l = LEVELS[kind];
  if (!l) return [0];
  return l.filter(([, sides]) => !sides || sides.includes(side)).map(([o]) => o);
}

function javaFinal(pieces: Piece[], start: Piece, depthOf: Map<Piece, number>, J: JavaRoom, kind: string, st: Style3): boolean {
  const cands = pieces.filter((r) => r !== start && r.room && !r.jo && r.doors.length === 1 && r.doorY?.[0] === r.box.y0);
  cands.sort((a, b) => (depthOf.get(b) ?? 0) - (depthOf.get(a) ?? 0));
  for (const r of cands) {
    const b = r.box, s0 = r.doors[0], [ddx, ddz] = DIRS[s0];
    const cx = (b.x0 + b.x1) >> 1, cz = (b.z0 + b.z1) >> 1;
    const ex = ddx > 0 ? b.x1 : ddx < 0 ? b.x0 : cx, ez = ddz > 0 ? b.z1 : ddz < 0 ? b.z0 : cz;
    for (const h of J.h) {
      const o = orientBox(ex, ez, -ddx, -ddz, b.y0, J.w, h, J.d, J.door);
      if (o.box.y0 < st.minY || pieces.some((p) => p !== r && overlaps(p.box, o.box))) continue;
      r.box = o.box; r.jo = o.jo; r.kind = kind;
      return true;
    }
  }
  return false;
}

function layout3(rng: Rng, start: Piece, st: Style3, finalKind: string | null): Piece[] {
  start.doorY = [];
  const depthOf = new Map<Piece, number>();
  const pieces: Piece[] = [start];
  const open: { room: Piece; depth: number }[] = [{ room: start, depth: 0 }];
  let deepest: { room: Piece; depth: number } = open[0];
  let total = 0;
  for (const [, w] of st.rooms) total += w;
  while (open.length && pieces.length < st.maxPieces) {
    const cur = open.shift()!;
    if (cur.depth >= st.maxDepth) continue;
    for (let side = 0 as Side; side < 4; side = (side + 1) as Side) {
      if (cur.room.doors.includes(side) || !rng.chance(cur.depth === 0 ? 0.97 : 0.66)) continue;
      const [dx, dz] = DIRS[side];
      const b = cur.room.box;
      const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2);
      const lv = doorLevels(cur.room.kind, side);
      const f0 = b.y0 + lv[rng.int(lv.length)];
      let dy = 0;
      if (rng.chance(st.stairs)) dy = (rng.chance(0.5) ? 1 : -1) * (st.rise[0] + rng.int(st.rise[1] - st.rise[0] + 1));
      const f1 = f0 + dy;
      const len = Math.max(Math.abs(dy) + 4, st.corridor[0] + rng.int(st.corridor[1] - st.corridor[0] + 1));
      const ex = dx > 0 ? b.x1 + 1 : dx < 0 ? b.x0 - 1 : cx, ez = dz > 0 ? b.z1 + 1 : dz < 0 ? b.z0 - 1 : cz;
      const fx = ex + dx * (len - 1), fz = ez + dz * (len - 1);
      const lo = Math.min(f0, f1), hi = Math.max(f0, f1) + 4;
      const cor: Piece = {
        kind: 'corridor', room: false, doors: [], axis: dx ? 'x' : 'z', seed: rng.nextU32(),
        box: dx ? { x0: Math.min(ex, fx), x1: Math.max(ex, fx), y0: lo, y1: hi, z0: cz - 2, z1: cz + 2 } : { x0: cx - 2, x1: cx + 2, y0: lo, y1: hi, z0: Math.min(ez, fz), z1: Math.max(ez, fz) },
      };
      if (dy) cor.fy = (dx || dz) > 0 ? [f0, f1] : [f1, f0];
      let pick = rng.next() * total, kind = st.rooms[0][0];
      for (const [k, w] of st.rooms) { if ((pick -= w) < 0) { kind = k; break; } }
      const back = ((side + 2) % 4) as Side;
      const J = st.java?.[kind];
      let room: Piece;
      if (J) {
        if (pieces.filter((q) => q.kind === kind).length >= J.max || lo < st.minY) continue;
        const seed = rng.nextU32();
        const ex = dx ? fx + dx : cx, ez = dz ? fz + dz : cz;
        let found: Piece | null = null;
        for (const h of J.h) {
          const o = orientBox(ex, ez, dx, dz, f1, J.w, h, J.d, J.door);
          if (o.box.y1 > st.maxY || pieces.some((p) => overlaps(p.box, cor.box) || overlaps(p.box, o.box))) continue;
          found = { kind, room: true, doors: [back], doorY: [f1], seed, box: o.box, jo: o.jo };
          break;
        }
        if (!found) continue;
        room = found;
      } else {
        const [w, h, d] = st.size(kind, rng);
        const inLv = doorLevels(kind, back);
        const y0 = f1 - inLv[rng.int(inLv.length)];
        const ncx = dx ? fx + dx * (Math.floor(w / 2) + 1) : cx, ncz = dz ? fz + dz * (Math.floor(d / 2) + 1) : cz;
        room = { kind, room: true, doors: [back], doorY: [f1], seed: rng.nextU32(), box: roomBox(ncx, y0, ncz, w, h, d) };
        if (room.box.y0 < st.minY || room.box.y1 > st.maxY || lo < st.minY) continue;
        if (pieces.some((p) => overlaps(p.box, cor.box) || overlaps(p.box, room.box))) continue;
      }
      cur.room.doors.push(side);
      cur.room.doorY!.push(f0);
      pieces.push(cor, room);
      const next = { room, depth: cur.depth + 1 };
      depthOf.set(room, next.depth);
      if (room.jo) { if (pieces.length >= st.maxPieces) break; continue; }
      open.push(next);
      if (f1 === room.box.y0 && (next.depth > deepest.depth || (next.depth === deepest.depth && rng.chance(0.3)))) deepest = next;
      if (pieces.length >= st.maxPieces) break;
    }
  }
  if (finalKind && st.java?.[finalKind] && javaFinal(pieces, start, depthOf, st.java[finalKind], finalKind, st)) return pieces;
  if (finalKind && deepest.room !== start) {
    const r = deepest.room;
    const ok = r.doors.length === 1 && r.doorY![0] === r.box.y0;
    if (ok) {
      const [w, h, d] = st.size(finalKind, rng);
      const b = r.box, cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2);
      const nb = roomBox(cx, b.y0, cz, w, h, d);
      const s0 = r.doors[0], [ddx, ddz] = DIRS[s0];
      const shiftX = ddx > 0 ? b.x1 - nb.x1 : ddx < 0 ? b.x0 - nb.x0 : 0, shiftZ = ddz > 0 ? b.z1 - nb.z1 : ddz < 0 ? b.z0 - nb.z0 : 0;
      const moved = { x0: nb.x0 + shiftX, x1: nb.x1 + shiftX, y0: nb.y0, y1: nb.y1, z0: nb.z0 + shiftZ, z1: nb.z1 + shiftZ };
      if (!pieces.some((p) => p !== r && overlaps(p.box, moved))) r.box = moved;
    }
    r.kind = finalKind;
  }
  return pieces;
}

function bounds(pieces: Piece[]): Box {
  const b = { ...pieces[0].box };
  for (const p of pieces) { b.x0 = Math.min(b.x0, p.box.x0); b.y0 = Math.min(b.y0, p.box.y0); b.z0 = Math.min(b.z0, p.box.z0); b.x1 = Math.max(b.x1, p.box.x1); b.y1 = Math.max(b.y1, p.box.y1); b.z1 = Math.max(b.z1, p.box.z1); }
  return b;
}

function lootFrom(r: Rng, table: [number, number, number, number][], slots = 27): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(slots).fill(null);
  for (const [id, a, b, p] of table) {
    if (!r.chance(p)) continue;
    let slot = r.int(slots);
    for (let k = 0; k < slots && items[slot]; k++) slot = (slot + 1) % slots;
    items[slot] = { id, count: a + r.int(b - a + 1) };
  }
  return items;
}

const LIBRARY: [number, number, number, number][] = [[I.BOOK, 1, 3, 0.8], [I.PAPER, 2, 7, 0.7], [I.EMERALD, 1, 2, 0.25], [I.IRON_INGOT, 1, 3, 0.3], [I.GOLDEN_APPLE, 1, 1, 0.06], [I.AETHERITE, 1, 1, 0.1]];
const STORE: [number, number, number, number][] = [[I.BREAD, 1, 4, 0.6], [I.APPLE, 1, 3, 0.5], [I.COAL, 3, 8, 0.5], [I.IRON_INGOT, 1, 5, 0.6], [I.GOLD_INGOT, 1, 3, 0.35], [I.AETHERITE, 1, 2, 0.14], [armorId(1, 1), 1, 1, 0.1], [armorId(1, 0), 1, 1, 0.1], [toolId(2, 3), 1, 1, 0.12], [toolId(2, 0), 1, 1, 0.12], [I.GOLDEN_APPLE, 1, 1, 0.05], [I.BUCKET, 1, 1, 0.2]];
const SUPPLY: [number, number, number, number][] = [[I.ARROW, 4, 14, 0.7], [I.BREAD, 2, 5, 0.6], [I.COPPER_INGOT, 2, 8, 0.6], [B.TORCH, 4, 12, 0.5], [I.COOKED_PORK, 1, 4, 0.4], [I.BOW, 1, 1, 0.15], [B.TUFF_BRICKS, 8, 16, 0.3], [I.EMERALD, 1, 2, 0.2]];

export function trialLoot(r: Rng): ItemStack[] {
  const out: ItemStack[] = [{ id: I.TRIAL_KEY, count: 1 }];
  const t: [number, number, number][] = [[I.ARROW, 4, 8], [I.BREAD, 2, 4], [I.EMERALD, 1, 3], [I.IRON_INGOT, 1, 3], [I.COPPER_INGOT, 2, 6], [I.COOKED_PORK, 1, 3], [I.WIND_CHARGE, 2, 5]];
  for (let i = 0, n = 1 + r.int(2); i < n; i++) { const [id, a, b] = t[r.int(t.length)]; out.push({ id, count: a + r.int(b - a + 1) }); }
  if (r.chance(0.05)) out.push({ id: I.GOLDEN_APPLE, count: 1 });
  if (r.chance(0.04)) out.push({ id: I.ENCHANTED_BOOK, count: 1, en: { [['wind_burst', 'quick_charge', 'piercing', 'power', 'unbreaking'][r.int(5)]]: 1 } });
  return out;
}

type W = [() => ItemStack, number];
function pickW(r: Rng, list: W[]): ItemStack {
  let n = r.next() * list.reduce((t, e) => t + e[1], 0);
  for (const [f, w] of list) if ((n -= w) < 0) return f();
  return list[list.length - 1][0]();
}
const nOf = (r: Rng, id: number, a: number, b: number, extra: Partial<ItemStack> = {}) => () => ({ id, count: a + r.int(b - a + 1), ...extra });
const potion = (key: string): ItemStack => ({ id: I.POTION, count: 1, pt: PT[key] });

export function trialTable(r: Rng, ominous: boolean): 'key' | 'cons' {
  return ominous ? (r.next() * 10 < 3 ? 'key' : 'cons') : (r.chance(0.5) ? 'key' : 'cons');
}

export function trialReward(r: Rng, table: 'key' | 'cons', ominous: boolean): ItemStack {
  if (table === 'key') return { id: ominous ? I.OMINOUS_TRIAL_KEY : I.TRIAL_KEY, count: 1 };
  return ominous
    ? pickW(r, [[nOf(r, I.STEAK, 2, 4), 3], [nOf(r, I.BAKED_POTATO, 2, 4), 3], [nOf(r, I.GOLDEN_CARROT, 1, 2), 2], [() => potion('regeneration'), 1], [() => potion('strength'), 1]])
    : pickW(r, [[nOf(r, I.COOKED_PORK, 1, 3), 3], [nOf(r, I.BREAD, 1, 3), 3], [nOf(r, I.BAKED_POTATO, 1, 3), 2], [() => potion('regeneration'), 1], [() => potion('swiftness'), 1]]);
}

export function ominousVaultLoot(r: Rng): ItemStack[] {
  const common = (): ItemStack => pickW(r, [[nOf(r, I.EMERALD, 4, 10), 5], [nOf(r, I.WIND_CHARGE, 8, 12), 4], [nOf(r, I.ARROW, 4, 12), 3], [nOf(r, I.AETHERITE, 2, 3), 2], [() => ({ id: I.OMINOUS_BOTTLE, count: 1, tv: 1 + r.int(5) }), 1]]);
  const book = (k: string, l: number) => () => ({ id: I.ENCHANTED_BOOK, count: 1, en: { [k]: l } });
  const rare = (): ItemStack => pickW(r, [[nOf(r, B.EMERALD_BLOCK, 1, 1), 5], [nOf(r, B.IRON_BLOCK, 1, 1), 4], [nOf(r, I.CROSSBOW, 1, 1), 4], [nOf(r, I.GOLDEN_APPLE, 1, 1), 3],
    [nOf(r, toolId(4, 1), 1, 1), 3], [nOf(r, armorId(3, 1), 1, 1), 3], [book('breach', 3 + r.int(2)), 2], [book('density', 3 + r.int(3)), 2], [book('wind_burst', 1), 2], [nOf(r, B.AETHERITE_BLOCK, 1, 1), 1]]);
  const out: ItemStack[] = [r.next() * 10 < 8 ? rare() : common()];
  for (let i = 0, n = 1 + r.int(3); i < n; i++) out.push(common());
  out.push(pickW(r, [[nOf(r, I.GOLDEN_APPLE, 2, 2), 3], [() => ({ id: templateId('flow'), count: 1 }), 3], [nOf(r, I.WIND_CHARGE, 16, 16), 2], [nOf(r, I.DISC_BASE, 1, 1), 1], [nOf(r, HEAVY_CORE, 1, 1), 1]]));
  return out;
}

export function vaultLoot(r: Rng): ItemStack[] {
  const out: ItemStack[] = [];
  const t: [number, number, number, number][] = [[I.EMERALD, 2, 4, 3], [I.AETHERITE, 1, 2, 2], [B.IRON_BLOCK, 1, 1, 1], [I.GOLDEN_APPLE, 1, 1, 1], [I.ARROW, 8, 16, 2], [B.COPPER_BLOCK, 1, 2, 2], [toolId(4, 0), 1, 1, 0.3], [toolId(4, 3), 1, 1, 0.3], [I.BOW, 1, 1, 1], [I.WIND_CHARGE, 4, 8, 2]];
  const total = t.reduce((n, x) => n + x[3], 0);
  for (let i = 0, n = 2 + r.int(3); i < n; i++) {
    let pick = r.next() * total;
    for (const [id, a, b, w] of t) { if ((pick -= w) < 0) { out.push({ id, count: a + r.int(b - a + 1) }); break; } }
  }
  if (r.chance(0.06)) out.push({ id: templateId('bolt'), count: 1 });
  if (r.chance(0.02)) out.push({ id: templateId('flow'), count: 1 });
  if (r.chance(0.25)) {
    const books: [string, number][] = [['wind_burst', 1], ['mending', 1], ['density', 3], ['breach', 2], ['unbreaking', 3], ['efficiency', 4], ['protection', 3], ['sharpness', 4], ['feather_falling', 3], ['lunge', 2]];
    const [k, l] = books[r.int(books.length)];
    out.push({ id: I.ENCHANTED_BOOK, count: 1, en: { [k]: l } });
  }
  return out;
}

const wallTorch = (dx: number, dz: number) => makeBlock(B.TORCH, FACING_DIRS.findIndex(([a, c]) => a === dx && c === dz) + 1);

function sbrick(seed: number, x: number, y: number, z: number): number {
  const h = hash2(x * 31 + y, z * 17 - y, seed) & 15;
  return h < 3 ? B.MOSSY_STONE_BRICKS : h < 5 ? B.CRACKED_STONE_BRICKS : B.STONE_BRICKS;
}

export function decorate(plan: StructurePlan, p: Piece, secret: number): void {
  if (p.decor) return;
  if (p.jo && javaRoom(plan, p, secret)) return;
  if (plan.v2 && decorate2(plan, p, secret)) return;
  const d: [number, number, number, number][] = [];
  const ents: GenBlockEntity[] = [];
  const r = new Rng(mix32(p.seed ^ secret));
  const b = p.box;
  const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2), fy = b.y0 + 1;
  const st = plan.type === 'stronghold';
  const chest = (x: number, y: number, z: number, table: [number, number, number, number][]) => { d.push([x, y, z, B.CHEST]); ents.push({ x, y, z, type: 'chest', items: st ? addTemplates(lootFrom(r, table), [['eye', 0.1]]) : lootFrom(r, table) }); };
  if (p.kind === 'corridor') {
    const len = p.axis === 'x' ? b.x1 - b.x0 : b.z1 - b.z0;
    for (let i = 2; i < len; i += 6) {
      const x = p.axis === 'x' ? b.x0 + i : b.x0 + 1, z = p.axis === 'x' ? b.z0 + 1 : b.z0 + i;
      if (st) { if (r.chance(0.6)) d.push([x, fy + 2, z, p.axis === 'x' ? wallTorch(0, -1) : wallTorch(-1, 0)]); }
      else d.push([p.axis === 'x' ? x : cx, b.y1, p.axis === 'x' ? cz : z, B.COPPER_LAMP]);
    }
    if (st && r.chance(0.12)) chest(p.axis === 'x' ? cx : b.x1 - 1, fy, p.axis === 'x' ? b.z1 - 1 : cz, STORE);
  } else if (p.kind === 'library') {
    for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
      const wall = x === b.x0 + 1 || x === b.x1 - 1 || z === b.z0 + 1 || z === b.z1 - 1;
      const nearDoor = Math.abs(x - cx) <= 1 || Math.abs(z - cz) <= 1;
      if (wall && !nearDoor) for (let y = fy; y < b.y1 - 1; y++) d.push([x, y, z, B.BOOKSHELF]);
      if (!wall && (x - b.x0) % 4 === 0 && (z - cz) % 2 !== 0 && Math.abs(z - cz) > 1 && Math.abs(x - cx) > 1) for (let y = fy; y < fy + 3; y++) d.push([x, y, z, B.BOOKSHELF]);
    }
    chest(b.x0 + 2, fy, b.z0 + 2, LIBRARY);
    if (r.chance(0.6)) chest(b.x1 - 2, fy, b.z1 - 2, LIBRARY);
    for (const [x, z] of [[cx - 3, cz], [cx + 3, cz]]) d.push([x, b.y1, z, B.GLOWSTONE]);
  } else if (p.kind === 'fountain') {
    for (let x = cx - 2; x <= cx + 2; x++) for (let z = cz - 2; z <= cz + 2; z++) {
      const rim = Math.abs(x - cx) === 2 || Math.abs(z - cz) === 2;
      d.push([x, fy, z, rim ? B.STONE_BRICKS : B.WATER]);
    }
    for (let y = fy; y < b.y1 - 1; y++) d.push([cx, y, cz, y === fy ? B.WATER : B.CHISELED_STONE_BRICKS]);
    d.push([cx, b.y1 - 1, cz, B.GLOWSTONE]);
  } else if (p.kind === 'storage') {
    chest(b.x0 + 1, fy, b.z0 + 1, STORE);
    chest(b.x1 - 1, fy, b.z0 + 1, STORE);
    if (r.chance(0.5)) chest(b.x0 + 1, fy, b.z1 - 1, STORE);
    d.push([cx, fy + 2, b.z0 + 1, wallTorch(0, -1)]);
    for (let x = b.x0 + 1; x < b.x1; x += 2) d.push([x, fy, b.z1 - 1, B.HAY_BLOCK]);
  } else if (p.kind === 'prison') {
    for (let x = b.x0 + 1; x < b.x1; x++) for (const z of [cz - 2, cz + 2]) if (Math.abs(x - cx) > 1) for (let y = fy; y < fy + 3; y++) d.push([x, y, z, (x - b.x0) % 3 === 0 ? B.STONE_BRICKS : B.GLASS]);
    d.push([cx, b.y1, cz, B.GLOWSTONE]);
  } else if (p.kind === 'cross' || p.kind === 'start') {
    for (const [x, z] of [[cx - 3, cz - 3], [cx + 3, cz - 3], [cx - 3, cz + 3], [cx + 3, cz + 3]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, st ? B.CHISELED_STONE_BRICKS : B.POLISHED_TUFF]);
    if (st) d.push([cx, b.y1 - 1, cz, B.GLOWSTONE]); else d.push([cx, b.y1, cz, B.COPPER_LAMP]);
  } else if (p.kind === 'portal') {
    for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
      const plat = Math.abs(x - cx) <= 3 && Math.abs(z - cz) <= 3;
      if (plat) d.push([x, fy, z, B.STONE_BRICKS]);
      else if (z < cz) d.push([x, b.y0, z, B.LAVA]);
    }
    for (let x = cx - 2; x <= cx + 2; x++) for (let z = cz - 1; z <= cz + 3; z++) {
      const ex = Math.abs(x - cx) === 2, ez = z === cz - 1 || z === cz + 3;
      d.push([x, fy + 1, z, ex && ez ? B.CHISELED_STONE_BRICKS : ex || ez ? B.OBSIDIAN : B.AIR]);
    }
    d.push([cx, fy + 1, cz - 3, B.SPAWNER]);
    ents.push({ x: cx, y: fy + 1, z: cz - 3, type: 'spawner', items: [], mob: 'hollowed' });
    for (const [x, z] of [[b.x0 + 1, b.z1 - 1], [b.x1 - 1, b.z1 - 1]]) d.push([x, fy + 3, z, wallTorch(0, 1)]);
    chest(cx + 3, fy + 1, cz + 3, STORE);
  } else if (p.kind === 'arena' || p.kind === 'big_arena') {
    const big = p.kind === 'big_arena';
    for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) if (((x + z) & 1) === 0 && Math.abs(x - cx) < (big ? 6 : 4) && Math.abs(z - cz) < (big ? 6 : 4)) d.push([x, b.y0, z, B.CUT_COPPER]);
    const mobs = ['hollowed', 'rattlebone', 'duskweaver'];
    const spots: [number, number][] = big ? [[cx - 4, cz - 4], [cx + 4, cz + 4], [cx + 4, cz - 4]] : [[cx, cz]];
    for (const [x, z] of spots) { d.push([x, fy, z, B.TRIAL_SPAWNER]); ents.push({ x, y: fy, z, type: 'trial', items: [], mob: mobs[r.int(3)] }); }
    for (const [x, z] of [[b.x0 + 1, b.z0 + 1], [b.x1 - 1, b.z0 + 1], [b.x0 + 1, b.z1 - 1], [b.x1 - 1, b.z1 - 1]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy + 2 ? B.COPPER_LAMP : B.CHISELED_TUFF]);
  } else if (p.kind === 'vault_room') {
    d.push([cx, fy, cz, B.POLISHED_TUFF]);
    d.push([cx, fy + 1, cz, makeBlock(B.VAULT, 0)]);
    ents.push({ x: cx, y: fy + 1, z: cz, type: 'vault', items: [] });
    if (r.chance(0.5)) { d.push([cx + 2, fy, cz, makeBlock(B.VAULT, 0)]); ents.push({ x: cx + 2, y: fy, z: cz, type: 'vault', items: [] }); }
    d.push([cx, b.y1, cz, B.COPPER_LAMP]);
  } else if (p.kind === 'supply') {
    chest(b.x0 + 1, fy, b.z0 + 1, SUPPLY);
    chest(b.x1 - 1, fy, b.z1 - 1, SUPPLY);
    d.push([cx, b.y1, cz, B.COPPER_LAMP]);
  }
  p.decor = d;
  p.ents = ents;
}

export const TRIAL_MOBS4 = ['hollowed', 'rattlebone', 'duskweaver', 'breeze', 'mossbone'];
const RB_POT = 1400;
const TRIAL_SHERDS = ['flow', 'guster', 'scrape'].map((k) => SHERD_NAMES.findIndex(([n]) => n === k) + 1);
export function trialPotSides(r: Rng): number[] { return [0, 1, 2, 3].map(() => (r.chance(0.5) ? 0 : TRIAL_SHERDS[r.int(3)])); }
export const TRIAL_POT_LOOT: [string, number][] = [['emerald', 125], ['arrow', 100], ['iron_ingot', 100], ['trial_key', 10], ['diamond', 5], ['emerald_block', 5], ['diamond_block', 1]];
export function trialPotLoot(r: Rng): ItemStack {
  let x = r.next() * TRIAL_POT_LOOT.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of TRIAL_POT_LOOT) { x -= w; if (x < 0) return { id: ITEM_BY_KEY.get(k)!.id, count: 1 }; }
  return { id: I.EMERALD, count: 1 };
}

const shapeI = (itemId: number) => Math.max(0, SHAPE_MATS.findIndex((m) => m.id === itemId));
const stair = (mat: number, f: number, up = false) => shapeBlock(shapeI(mat), true, ((f & 3) << 5) | (up ? STAIRS_UP : 0));
const slabOf = (mat: number, top = false) => shapeBlock(shapeI(mat), false, top ? SLAB_TOP : 0);
const WEB = makeBlock(NB.COBWEB), BARS = makeBlock(B.IRON_BARS), HANG = makeBlock(B.LANTERN, 1);

function decorate2(plan: StructurePlan, p: Piece, secret: number): boolean {
  const d: [number, number, number, number][] = [];
  const ents: GenBlockEntity[] = [];
  const r = new Rng(mix32(p.seed ^ secret ^ 0x2b2));
  const b = p.box;
  const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2), fy = b.y0 + 1;
  const st = plan.type === 'stronghold';
  const chest = (x: number, y: number, z: number, table: [number, number, number, number][], f = 0) => { d.push([x, y, z, makeBlock(B.CHEST, f)]); ents.push({ x, y, z, type: 'chest', items: st ? addTemplates(lootFrom(r, table), [['eye', 0.1]]) : lootFrom(r, table) }); };
  const barrel = (x: number, y: number, z: number, table: [number, number, number, number][]) => { d.push([x, y, z, B.BARREL]); ents.push({ x, y, z, type: 'chest', items: lootFrom(r, table) }); };
  const trial = (x: number, y: number, z: number, mob?: string) => { d.push([x, y, z, B.TRIAL_SPAWNER]); ents.push({ x, y, z, type: 'trial', items: [], mob: mob ?? (plan.v4 ? TRIAL_MOBS4[r.int(TRIAL_MOBS4.length)] : plan.v3 ? ['hollowed', 'rattlebone', 'duskweaver', 'breeze'][r.int(4)] : ['hollowed', 'rattlebone', 'duskweaver'][r.int(3)]) }); };
  const lane = (x: number, z: number) => Math.abs(x - cx) <= 1 || Math.abs(z - cz) <= 1;
  const pot = (x: number, y: number, z: number) => { if (!plan.v4) return; d.push([x, y, z, makeBlock(RB_POT, 0)]); ents.push({ x, y, z, type: 'pot', items: [trialPotLoot(r)], sh: trialPotSides(r) }); };
  const webs = (n: number) => { for (let i = 0; i < n; i++) { const x = b.x0 + 1 + r.int(b.x1 - b.x0 - 1), z = b.z0 + 1 + r.int(b.z1 - b.z0 - 1); if (!lane(x, z)) d.push([x, b.y1 - 1, z, WEB]); } };
  const SB2 = B.STONE_BRICKS, CH = B.CHISELED_STONE_BRICKS;
  const T = B.TUFF_BRICKS, PT = B.POLISHED_TUFF, CT = B.CHISELED_TUFF;
  switch (p.kind) {
    case 'corridor': {
      const len = p.axis === 'x' ? b.x1 - b.x0 : b.z1 - b.z0;
      const at = (i: number, s2: number): [number, number] => (p.axis === 'x' ? [b.x0 + i, cz + s2] : [cx + s2, b.z0 + i]);
      if (st) {
        for (let i = 1; i < len; i++) for (const s2 of [-1, 1]) { const [x, z] = at(i, s2); d.push([x, b.y1 - 1, z, stair(B.STONE_BRICKS, p.axis === 'x' ? (s2 < 0 ? 0 : 2) : (s2 < 0 ? 3 : 1), true)]); }
        for (let i = 3; i < len; i += 6) { const [x, z] = at(i, -1); d.push([x, fy + 1, z, p.axis === 'x' ? wallTorch(0, -1) : wallTorch(-1, 0)]); }
        for (let i = 0; i < len; i++) if (r.chance(0.05)) { const [x, z] = at(i, r.chance(0.5) ? -1 : 1); d.push([x, fy + 2, z, WEB]); }
        if (r.chance(0.3)) { const i = 2 + r.int(Math.max(1, len - 4)); const [x, z] = at(i, 1); const [wx, wz] = at(i, 2); d.push([wx, fy, wz, AIR_B]); chest(wx, fy, wz, STORE, p.axis === 'x' ? 0 : 3); d.push([x, fy + 2, z, wallTorch(p.axis === 'x' ? 0 : 1, p.axis === 'x' ? 1 : 0)]); }
        if (len > 8 && r.chance(0.35)) { const i = Math.floor(len / 2); for (let s2 = -1; s2 <= 1; s2++) { const [x, z] = at(i, s2); d.push([x, fy + 2, z, BARS]); } }
      } else {
        for (let i = 1; i < len; i += 4) { const [x, z] = at(i, 0); d.push([x, b.y1, z, B.COPPER_LAMP]); for (const s2 of [-2, 2]) { const [wx, wz] = at(i, s2); for (let y = fy; y < b.y1; y++) d.push([wx, y, wz, CT]); } }
        for (let i = 0; i < len; i++) { const [x, z] = at(i, 0); d.push([x, b.y0, z, i % 2 ? B.CUT_COPPER : PT]); }
        for (let i = 3; i < len - 1; i += 4) if (r.chance(0.4)) { const [x, z] = at(i, r.chance(0.5) ? -2 : 2); pot(x, fy, z); }
      }
      break;
    }
    case 'pillar_hall': {
      for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) for (let y = fy; y < b.y1; y++) d.push([x, y, z, (x === cx && z === cz) || y === fy + 2 ? CH : SB2]);
      for (const [dx, dz] of FACING_DIRS) d.push([cx + dx * 2, fy + 2, cz + dz * 2, wallTorch(-dx, -dz)]);
      for (const [x, z] of [[b.x0 + 1, b.z0 + 1], [b.x1 - 1, b.z0 + 1], [b.x0 + 1, b.z1 - 1], [b.x1 - 1, b.z1 - 1]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy || y === b.y1 - 1 ? CH : SB2]);
      for (let x = b.x0 + 2; x <= b.x1 - 2; x++) for (const z of [b.z0 + 1, b.z1 - 1]) if (!lane(x, z)) d.push([x, b.y1 - 1, z, stair(B.STONE_BRICKS, z === b.z0 + 1 ? 0 : 2, true)]);
      webs(3);
      break;
    }
    case 'five_way': {
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = cz + 2; z < b.z1; z++) {
        if (Math.abs(x - cx) <= 1 && z >= b.z1 - 1) continue;
        for (let y = fy; y < fy + 3; y++) d.push([x, y, z, Math.abs(x - cx) <= 1 && y >= fy + (z - cz - 2) ? (y === fy + (z - cz - 2) ? stair(B.STONE_BRICKS, 2) : AIR_B) : SB2]);
        if (z === cz + 2 && Math.abs(x - cx) > 1) d.push([x, fy + 3, z, BARS]);
      }
      for (let k = 0; k < 3; k++) for (let x = cx - 1; x <= cx + 1; x++) d.push([x, fy + k, cz + 2 + k, stair(B.STONE_BRICKS, 2)]);
      for (const x of [b.x0 + 2, b.x1 - 2]) { d.push([x, fy + 5, b.z1 - 1, wallTorch(0, 1)]); d.push([x, fy + 1, b.z0 + 1, wallTorch(0, -1)]); }
      d.push([cx, b.y1 - 1, cz - 2, HANG]);
      if (r.chance(0.5)) chest(b.x0 + 2, fy + 3, b.z1 - 2, STORE, 2);
      webs(4);
      break;
    }
    case 'spiral': {
      for (let y = fy; y < b.y1; y++) d.push([cx, y, cz, y % 4 === 0 ? CH : SB2]);
      const ring: [number, number][] = [];
      for (let i = -1; i <= 1; i++) ring.push([cx + i, cz - 1]);
      ring.push([cx + 1, cz]);
      for (let i = 1; i >= -1; i--) ring.push([cx + i, cz + 1]);
      ring.push([cx - 1, cz]);
      const H = b.y1 - fy - 3;
      for (let k = 0; k <= H; k++) {
        const [x, z] = ring[k % 8], [nx, nz] = ring[(k + 1) % 8];
        const f = FACING_DIRS.findIndex(([a, c]) => a === Math.sign(nx - x) && c === Math.sign(nz - z));
        d.push([x, fy + k, z, stair(B.STONE_BRICKS, f < 0 ? 0 : f)]);
        if (k > 0) d.push([x, fy + k - 1, z, SB2]);
      }
      const top = fy + H + 1;
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) >= 2) d.push([x, top - 1, z, Math.max(Math.abs(x - cx), Math.abs(z - cz)) === 2 ? slabOf(B.STONE_BRICKS, true) : SB2]);
      d.push([b.x0 + 1, top, b.z0 + 1, wallTorch(-1, 0)]); d.push([b.x1 - 1, top, b.z1 - 1, wallTorch(1, 0)]);
      d.push([b.x0 + 1, fy + 1, b.z1 - 1, wallTorch(-1, 0)]);
      chest(b.x1 - 1, top, b.z0 + 1, LIBRARY, 3);
      webs(3);
      break;
    }
    case 'small_library': {
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
        const wall = x === b.x0 + 1 || x === b.x1 - 1 || z === b.z0 + 1 || z === b.z1 - 1;
        if (wall && !lane(x, z)) for (let y = fy; y < b.y1 - 1; y++) d.push([x, y, z, B.BOOKSHELF]);
      }
      d.push([cx, fy, cz + 1, B.LECTERN]);
      d.push([cx - 2, b.y1 - 1, cz, HANG]); d.push([cx + 2, b.y1 - 1, cz, HANG]);
      chest(b.x0 + 2, fy, b.z1 - 2, LIBRARY, 1);
      webs(5);
      break;
    }
    case 'library': {
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
        const wall = x === b.x0 + 1 || x === b.x1 - 1 || z === b.z0 + 1 || z === b.z1 - 1;
        const nearDoor = lane(x, z);
        if (wall && !nearDoor) for (let y = fy; y < fy + 4; y++) d.push([x, y, z, B.BOOKSHELF]);
        if (wall) for (let y = fy + 6; y < b.y1; y++) d.push([x, y, z, B.BOOKSHELF]);
        const ring = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);
        if (ring <= 3) d.push([x, fy + 5, z, sp(5, SPECIES.DARK_OAK)]);
        if (ring === 3) d.push([x, fy + 6, z, makeBlock(FENCE_BASE + 5)]);
        if (!wall && ring > 3 && (x - b.x0) % 3 === 0 && Math.abs(z - cz) > 1 && Math.abs(x - cx) > 1) for (let y = fy; y < fy + 3; y++) d.push([x, y, z, B.BOOKSHELF]);
      }
      for (let y = fy; y <= fy + 5; y++) d.push([b.x0 + 2, y, b.z0 + 5, makeBlock(B.LADDER, 3)]);
      for (let y = b.y1 - 1; y >= b.y1 - 3; y--) d.push([cx, y, cz, y === b.y1 - 3 ? HANG : makeBlock(FENCE_BASE + 5)]);
      chest(b.x0 + 2, fy, b.z1 - 2, LIBRARY, 1);
      chest(b.x1 - 2, fy + 6, b.z0 + 2, LIBRARY, 3);
      if (r.chance(0.6)) chest(b.x1 - 2, fy, b.z1 - 2, LIBRARY, 3);
      webs(8);
      break;
    }
    case 'prison': {
      for (const side of [-1, 1]) {
        const zr = side < 0 ? b.z0 + 1 : b.z1 - 1, zf = cz + side * 2;
        for (let x = b.x0 + 1; x < b.x1; x++) {
          const div = (x - b.x0) % 4 === 0;
          for (let y = fy; y < b.y1; y++) d.push([x, y, zf, div ? SB2 : Math.abs(x - cx) <= 1 ? (y < fy + 3 ? AIR_B : SB2) : y < fy + 3 ? BARS : SB2]);
          if (div) for (let z = Math.min(zr, zf); z <= Math.max(zr, zf); z++) for (let y = fy; y < b.y1; y++) d.push([x, y, z, SB2]);
        }
        if (r.chance(0.6)) d.push([b.x0 + 2 + r.int(b.x1 - b.x0 - 4), fy, zr, B.COBBLESTONE]);
      }
      for (let x = b.x0 + 2; x < b.x1 - 1; x += 4) d.push([x, fy + 2, cz, HANG]);
      webs(5);
      break;
    }
    case 'storage': {
      chest(b.x0 + 1, fy, b.z0 + 1, STORE, 2); chest(b.x1 - 1, fy, b.z0 + 1, STORE, 2);
      barrel(b.x0 + 1, fy, b.z1 - 1, STORE);
      for (let x = b.x0 + 2; x <= b.x1 - 2; x++) if (!lane(x, b.z1 - 1)) { d.push([x, fy, b.z1 - 1, x & 1 ? B.HAY_BLOCK : B.BARREL]); if (r.chance(0.5)) d.push([x, fy + 1, b.z1 - 1, B.HAY_BLOCK]); }
      d.push([b.x1 - 1, fy, b.z1 - 1, B.CAULDRON]);
      d.push([cx, b.y1 - 1, cz, HANG]);
      webs(3);
      break;
    }
    case 'stairs_hall': {
      for (let x = cx - 3; x <= cx + 3; x++) for (let z = cz - 3; z <= cz + 3; z++) {
        const ring = Math.max(Math.abs(x - cx), Math.abs(z - cz));
        const depth = 3 - ring + 1;
        for (let y = b.y0 - 3; y <= b.y0; y++) d.push([x, y, z, y < b.y0 - depth + 1 ? SB2 : AIR_B]);
        if (ring >= 1) { const f = Math.abs(x - cx) >= Math.abs(z - cz) ? (x > cx ? 3 : 1) : (z > cz ? 0 : 2); d.push([x, b.y0 - depth + 1, z, ring === 3 ? AIR_B : stair(B.STONE_BRICKS, (f + 2) & 3)]); }
      }
      d.push([cx, b.y0 - 3, cz, CH]);
      chest(cx, b.y0 - 2, cz, STORE, 0);
      for (const [x, z] of [[b.x0 + 1, b.z0 + 1], [b.x1 - 1, b.z1 - 1]]) d.push([x, fy + 2, z, wallTorch(x === b.x0 + 1 ? -1 : 1, 0)]);
      webs(3);
      break;
    }
    case 'pit': {
      for (let x = cx - 3; x <= cx + 3; x++) for (let z = cz - 3; z <= cz + 3; z++) {
        const edge = Math.abs(x - cx) === 3 || Math.abs(z - cz) === 3;
        for (let y = b.y0 - 4; y <= b.y0; y++) d.push([x, y, z, y === b.y0 - 4 ? ((x + z) & 1 ? CT : B.CUT_COPPER) : AIR_B]);
        if (edge) d.push([x, b.y0 - 4, z, T]);
      }
      for (let x = cx - 4; x <= cx + 4; x++) for (let z = cz - 4; z <= cz + 4; z++) if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) === 4 && !lane(x, z)) d.push([x, fy, z, slabOf(B.TUFF_BRICKS)]);
      for (let k = 0; k < 4; k++) d.push([cx, b.y0 - k, cz - 3 + k, stair(B.TUFF_BRICKS, 0)]);
      trial(cx - 2, b.y0 - 3, cz + 2); trial(cx + 2, b.y0 - 3, cz + 2);
      for (const [x, z] of [[b.x0 + 1, b.z0 + 1], [b.x1 - 1, b.z0 + 1], [b.x0 + 1, b.z1 - 1], [b.x1 - 1, b.z1 - 1]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy + 3 ? B.COPPER_LAMP : CT]);
      break;
    }
    case 'pillar_chamber': {
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) d.push([x, b.y0, z, ((x + z) & 1) ? PT : B.CUT_COPPER]);
      for (const ox of [-4, 0, 4]) for (const oz of [-4, 0, 4]) {
        if (!ox && !oz) continue;
        for (let y = fy; y < b.y1; y++) d.push([cx + ox, y, cz + oz, y === fy + 3 ? B.COPPER_LAMP : y === b.y1 - 1 || y === fy ? CT : T]);
      }
      trial(cx, fy, cz);
      if (r.chance(0.6)) trial(cx - 2, fy, cz + 4);
      barrel(b.x1 - 1, fy, b.z1 - 1, SUPPLY);
      break;
    }
    case 'balcony': {
      const by = fy + 4;
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
        const ring = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);
        if (ring <= 3) d.push([x, by, z, ring === 3 ? PT : T]);
        if (ring === 3 && !lane(x, z)) d.push([x, by + 1, z, BARS]);
        if (ring === 3 && lane(x, z) && (x === cx || z === cz)) d.push([x, by + 1, z, AIR_B]);
      }
      for (let k = 0; k <= 4; k++) for (let w = 0; w < 2; w++) { if (k < 4) d.push([b.x0 + 4 + k, by, b.z0 + 1 + w, AIR_B]); d.push([b.x0 + 4 + k, fy + k, b.z0 + 1 + w, stair(B.TUFF_BRICKS, 1)]); }
      trial(cx, fy, cz);
      trial(b.x0 + 2, by + 1, cz + 3); trial(b.x1 - 2, by + 1, cz - 3);
      for (const [x, z] of [[cx - 4, cz - 4], [cx + 4, cz - 4], [cx - 4, cz + 4], [cx + 4, cz + 4]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy + 2 || y === by + 3 ? B.COPPER_LAMP : CT]);
      d.push([cx, b.y1, cz, B.COPPER_LAMP]);
      break;
    }
    case 'water_chamber': {
      for (let x = cx - 3; x <= cx + 3; x++) for (let z = cz - 3; z <= cz + 3; z++) {
        const edge = Math.abs(x - cx) === 3 || Math.abs(z - cz) === 3;
        if (edge) { d.push([x, b.y0, z, CT]); continue; }
        d.push([x, b.y0 - 1, z, PT]);
        d.push([x, b.y0, z, B.WATER]);
      }
      d.push([cx, b.y0, cz, CT]);
      trial(cx, fy, cz);
      for (const [x, z] of [[b.x0 + 1, cz], [b.x1 - 1, cz]]) d.push([x, fy + 2, z, B.COPPER_LAMP]);
      barrel(b.x0 + 1, fy, b.z0 + 1, SUPPLY);
      break;
    }
    case 'dispenser_room': {
      trial(cx, fy, cz);
      for (const [x, z, f] of [[b.x0, cz - 3, 1], [b.x1, cz + 3, 3], [cx - 3, b.z0, 2], [cx + 3, b.z1, 0]] as [number, number, number][]) {
        d.push([x, fy, z, makeBlock(B.DISPENSER, [4, 1, 5, 0][f])]);
        const items: (ItemStack | null)[] = new Array(9).fill(null); items[0] = { id: I.ARROW, count: 4 + r.int(8) };
        ents.push({ x, y: fy, z, type: 'chest', items });
        const [dx, dz] = FACING_DIRS[f];
        d.push([x + dx, fy, z + dz, B.STONE_PRESSURE_PLATE]);
      }
      d.push([cx, b.y1, cz, B.COPPER_LAMP]);
      break;
    }
    case 'intersection': {
      for (const [x, z] of [[cx - 2, cz - 2], [cx + 2, cz - 2], [cx - 2, cz + 2], [cx + 2, cz + 2]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy + 2 ? B.COPPER_LAMP : CT]);
      if (r.chance(0.5)) barrel(b.x0 + 1, fy, b.z0 + 1, SUPPLY);
      d.push([b.x1 - 1, fy, b.z1 - 1, B.HAY_BLOCK]);
      if (r.chance(0.5)) pot(b.x0 + 1, fy, b.z1 - 1);
      break;
    }
    case 'supply': {
      chest(b.x0 + 1, fy, b.z0 + 1, SUPPLY, 2);
      barrel(b.x1 - 1, fy, b.z1 - 1, SUPPLY); barrel(b.x1 - 1, fy, b.z0 + 1, SUPPLY);
      for (let z = b.z0 + 2; z <= b.z1 - 2; z++) if (!lane(b.x0 + 1, z)) { d.push([b.x0 + 1, fy, z, z & 1 ? B.HAY_BLOCK : B.BARREL]); }
      pot(b.x0 + 1, fy, b.z1 - 1); pot(b.x1 - 2, fy, b.z1 - 1);
      d.push([cx, b.y1, cz, B.COPPER_LAMP]);
      break;
    }
    case 'atrium': {
      const my = b.y0 + 7;
      for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
        const ring = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);
        d.push([x, b.y0, z, ring > 4 ? (((x + z) & 1) ? PT : B.CUT_COPPER) : T]);
        if (ring <= 4) d.push([x, my, z, ring === 4 ? PT : T]);
        if (ring === 4) d.push([x, my + 1, z, lane(x, z) && (x === cx || z === cz) ? AIR_B : BARS]);
      }
      for (let k = 0; k <= 6; k++) for (let w = 0; w < 2; w++) {
        const x = b.x1 - 2 - w, z = b.z0 + 1 + k;
        for (let y = fy; y < fy + k; y++) d.push([x, y, z, T]);
        d.push([x, fy + k, z, stair(B.TUFF_BRICKS, 2)]);
        if (k === 4 || k === 5) d.push([x, my, z, AIR_B]);
      }
      for (const [x, z] of [[cx - 5, cz - 5], [cx + 5, cz - 5], [cx - 5, cz + 5], [cx + 5, cz + 5]]) for (let y = fy; y < b.y1; y++) d.push([x, y, z, y === fy + 3 || y === my + 3 ? B.COPPER_LAMP : y === my ? PT : CT]);
      trial(cx, fy, cz);
      trial(cx - 3, fy, cz + 3, 'breeze');
      trial(b.x0 + 2, my + 1, cz + 4, 'breeze');
      if (r.chance(0.6)) trial(cx, my + 1, b.z1 - 2);
      barrel(b.x0 + 2, my + 1, b.z0 + 2, SUPPLY);
      for (let y = b.y1 - 2; y < b.y1; y++) d.push([cx, y, cz, y === b.y1 - 2 ? B.COPPER_LAMP : makeBlock(CHAIN, 0)]);
      break;
    }
    default: return false;
  }
  p.decor = d;
  p.ents = ents;
  return true;
}

const AIR_B = 0;

export const LIBRARY_POOL: [string, number, number, number][] = [['book', 1, 3, 20], ['paper', 2, 7, 20], ['map', 1, 1, 1], ['compass', 1, 1, 1], ['enchanted_book', 1, 1, 10]];

export function libraryLoot(r: Rng): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(27).fill(null);
  const total = LIBRARY_POOL.reduce((n, e) => n + e[3], 0);
  const put = (st: ItemStack) => { const free = items.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0); if (free.length) items[free[r.int(free.length)]] = st; };
  for (let i = 0, n = 2 + r.int(9); i < n; i++) {
    let x = r.next() * total;
    for (const [k, a, b, w] of LIBRARY_POOL) {
      if ((x -= w) >= 0) continue;
      if (k === 'enchanted_book') {
        const en = selectEnchants(new JavaRandom(r.nextU32()), I.BOOK, 30);
        put(en.length ? { id: I.ENCHANTED_BOOK, count: 1, en: Object.fromEntries(en) } : { id: I.BOOK, count: 1 });
      } else put({ id: k === 'book' ? I.BOOK : k === 'paper' ? I.PAPER : k === 'map' ? I.EMPTY_MAP : I.COMPASS, count: a + r.int(b - a + 1) });
      break;
    }
  }
  put({ id: templateId('eye'), count: 1 });
  return items;
}

function javaRoom(plan: StructurePlan, p: Piece, secret: number): boolean {
  if (p.kind !== 'library' && p.kind !== 'portal') return false;
  const d: [number, number, number, number][] = [];
  const ents: GenBlockEntity[] = [];
  const r = new Rng(mix32(p.seed ^ secret ^ 0x1b7a));
  const [ox, oz, dx, dz] = p.jo!, rx = -dz, rz = dx, y0 = p.box.y0;
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [ox + lz * dx + lx * rx, y0 + ly, oz + lz * dz + lx * rz];
  const put = (lx: number, ly: number, lz: number, v: number) => { const [x, y, z] = at(lx, ly, lz); d.push([x, y, z, v]); };
  const fill = (x0: number, y0b: number, z0: number, x1: number, y1: number, z1: number, v: number | (() => number)) => { for (let x = x0; x <= x1; x++) for (let y = y0b; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, typeof v === 'number' ? v : v()); };
  const dirIdx = (vx: number, vz: number) => FACING_DIRS.findIndex(([a, c]) => a === vx && c === vz);
  const N = dirIdx(dx, dz), S = dirIdx(-dx, -dz), E = dirIdx(rx, rz), W = dirIdx(-rx, -rz);
  const brick = (lx: number, ly: number, lz: number) => { const [x, y, z] = at(lx, ly, lz); return jbrick(p.seed, x, y, z); };
  const bricks = (x0: number, y0b: number, z0: number, x1: number, y1: number, z1: number) => { for (let x = x0; x <= x1; x++) for (let y = y0b; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, brick(x, y, z)); };
  const chest = (lx: number, ly: number, lz: number, f: number) => { const [x, y, z] = at(lx, ly, lz); d.push([x, y, z, makeBlock(B.CHEST, f)]); ents.push({ x, y, z, type: 'chest', items: libraryLoot(r) }); };
  const FENCE = makeBlock(FENCE_BASE), PLANK = B.OAK_PLANKS, SHELF = B.BOOKSHELF, LAVA = B.LAVA;
  const torchOn = (wallX: number, wallZ: number) => wallTorch(wallX, wallZ);
  if (p.kind === 'library') {
    const tall = p.box.y1 - p.box.y0 + 1 > 6;
    for (let x = 2; x <= 11; x++) for (let y = 1; y <= 4; y++) for (let z = 1; z <= 13; z++) if (r.next() < 0.07) put(x, y, z, WEB);
    for (let z = 1; z <= 13; z++) {
      const post = (z - 1) % 4 === 0;
      for (const x of [1, 12]) { fill(x, 1, z, x, 4, z, post ? PLANK : SHELF); if (tall) fill(x, 6, z, x, 9, z, post ? PLANK : SHELF); }
      if (post) { put(2, 3, z, torchOn(-rx, -rz)); put(11, 3, z, torchOn(rx, rz)); }
    }
    for (let z = 3; z < 12; z += 2) for (const x of [3, 6, 9]) fill(x, 1, z, x + 1, 3, z, SHELF);
    if (tall) {
      fill(1, 5, 1, 3, 5, 13, PLANK); fill(10, 5, 1, 12, 5, 13, PLANK); fill(4, 5, 1, 9, 5, 2, PLANK); fill(4, 5, 12, 9, 5, 13, PLANK);
      put(9, 5, 11, PLANK); put(8, 5, 11, PLANK); put(9, 5, 10, PLANK);
      fill(3, 6, 3, 3, 6, 11, FENCE); fill(10, 6, 3, 10, 6, 9, FENCE); fill(4, 6, 2, 9, 6, 2, FENCE); fill(4, 6, 12, 7, 6, 12, FENCE);
      put(3, 6, 2, FENCE); put(3, 6, 12, FENCE); put(10, 6, 2, FENCE);
      for (let i = 0; i <= 2; i++) { put(8 + i, 6, 12 - i, FENCE); if (i !== 2) put(8 + i, 6, 11 - i, FENCE); }
      for (let y = 1; y <= 7; y++) put(10, y, 13, makeBlock(B.LADDER, N));
      for (const [x, y, z] of [[6, 9, 7], [7, 9, 7], [6, 8, 7], [7, 8, 7], [6, 7, 7], [7, 7, 7], [5, 7, 7], [8, 7, 7], [6, 7, 6], [6, 7, 8], [7, 7, 6], [7, 7, 8]]) put(x, y, z, FENCE);
      for (const [x, z] of [[5, 7], [8, 7], [6, 6], [6, 8], [7, 6], [7, 8]]) put(x, 8, z, makeBlock(B.TORCH, 0));
    }
    chest(3, 3, 5, S);
    if (tall) { put(12, 9, 1, AIR_B); chest(12, 8, 1, W); }
  } else {
    put(5, 1, 0, AIR_B); put(5, 2, 0, AIR_B);
    for (const [x, y] of [[4, 1], [4, 2], [4, 3], [5, 3], [6, 3], [6, 1], [6, 2]]) put(x, y, 0, BARS);
    bricks(1, 6, 1, 1, 6, 14); bricks(9, 6, 1, 9, 6, 14); bricks(2, 6, 1, 8, 6, 2); bricks(2, 6, 14, 8, 6, 14);
    bricks(1, 1, 1, 2, 1, 4); bricks(8, 1, 1, 9, 1, 4);
    fill(1, 1, 1, 1, 1, 3, LAVA); fill(9, 1, 1, 9, 1, 3, LAVA);
    bricks(3, 1, 8, 7, 1, 12); fill(4, 1, 9, 6, 1, 11, LAVA);
    for (let z = 3; z < 14; z += 2) { fill(0, 3, z, 0, 4, z, BARS); fill(10, 3, z, 10, 4, z, BARS); }
    for (let x = 2; x < 9; x += 2) fill(x, 3, 15, x, 4, 15, BARS);
    bricks(4, 1, 5, 6, 1, 7); bricks(4, 2, 6, 6, 2, 7); bricks(4, 3, 7, 6, 3, 7);
    for (let x = 4; x <= 6; x++) { put(x, 1, 4, stair(B.STONE_BRICKS, N)); put(x, 2, 5, stair(B.STONE_BRICKS, N)); put(x, 3, 6, stair(B.STONE_BRICKS, N)); }
    const eyes = Array.from({ length: 12 }, () => r.next() > 0.9);
    const frame = (i: number, f: number) => makeBlock(CB.END_PORTAL_FRAME, f | (eyes[i] ? FRAME_EYE : 0));
    for (let k = 0; k < 3; k++) { put(4 + k, 3, 8, frame(k, N)); put(4 + k, 3, 12, frame(3 + k, S)); put(3, 3, 9 + k, frame(6 + k, E)); put(7, 3, 9 + k, frame(9 + k, W)); }
    if (eyes.every(Boolean)) fill(4, 3, 9, 6, 3, 11, makeBlock(CB.END_PORTAL));
    const [sx, sy, sz] = at(5, 3, 6);
    d.push([sx, sy, sz, B.SPAWNER]);
    ents.push({ x: sx, y: sy, z: sz, type: 'spawner', items: [], mob: 'stonemite' });
  }
  p.decor = d;
  p.ents = ents;
  return true;
}

const STRONGHOLD: Style = {
  rooms: [['cross', 3], ['library', 2], ['fountain', 2], ['storage', 2], ['prison', 1]],
  size: (k) => (k === 'library' ? [15, 9, 15] : k === 'storage' ? [9, 6, 9] : k === 'prison' ? [11, 6, 11] : [11, 7, 11]),
  corridor: [5, 12], maxPieces: 32, maxDepth: 5,
};
const TRIAL: Style = {
  rooms: [['arena', 3], ['vault_room', 2], ['supply', 2], ['cross', 1]],
  size: (k) => (k === 'big_arena' ? [19, 10, 19] : k === 'arena' ? [13, 8, 13] : k === 'vault_room' ? [9, 6, 9] : k === 'supply' ? [9, 6, 9] : [11, 7, 11]),
  corridor: [4, 9], maxPieces: 18, maxDepth: 3,
};

const STRONGHOLD2: Style = {
  rooms: [['cross', 2], ['pillar_hall', 2], ['library', 2], ['small_library', 1], ['fountain', 1], ['storage', 2], ['prison', 2], ['spiral', 1], ['five_way', 2], ['stairs_hall', 1]],
  size: (k, r) => (k === 'library' ? [15, 11, 15] : k === 'small_library' ? [9, 7, 11] : k === 'storage' ? [9, 6, 9] : k === 'prison' ? [13, 6, 11] : k === 'spiral' ? [9, 14, 9] : k === 'five_way' ? [15, 10, 15] : k === 'stairs_hall' ? [11, 8, 11] : k === 'pillar_hall' ? (r && r.chance(0.5) ? [11, 9, 13] : [11, 7, 11]) : [11, 7, 11]),
  corridor: [5, 14], maxPieces: 40, maxDepth: 6,
};
const TRIAL2: Style = {
  rooms: [['arena', 2], ['pit', 2], ['pillar_chamber', 2], ['balcony', 1], ['water_chamber', 1], ['vault_room', 2], ['supply', 2], ['dispenser_room', 1], ['intersection', 2]],
  size: (k) => (k === 'big_arena' ? [19, 10, 19] : k === 'arena' ? [13, 8, 13] : k === 'pit' ? [15, 9, 15] : k === 'pillar_chamber' ? [15, 9, 15] : k === 'balcony' ? [19, 12, 19] : k === 'water_chamber' ? [13, 8, 13] : k === 'dispenser_room' ? [11, 7, 11] : k === 'intersection' ? [9, 7, 9] : k === 'vault_room' ? [9, 6, 9] : k === 'supply' ? [9, 6, 11] : [11, 7, 11]),
  corridor: [4, 10], maxPieces: 26, maxDepth: 4,
};

const STRONGHOLD3: Style3 = {
  ...STRONGHOLD2,
  size: (k, r) => (k === 'spiral' ? [9, 14, 9] : STRONGHOLD2.size(k, r)),
  corridor: [6, 13], maxPieces: 46, maxDepth: 7, stairs: 0.4, rise: [4, 7], minY: 5, maxY: 48,
};
const TRIAL3: Style3 = {
  ...TRIAL2,
  rooms: [...TRIAL2.rooms, ['atrium', 2]],
  size: (k, r) => (k === 'atrium' ? [19, 16, 19] : TRIAL2.size(k, r)),
  corridor: [5, 11], maxPieces: 32, maxDepth: 5, stairs: 0.45, rise: [4, 7], minY: 4, maxY: 44,
};

const STRONGHOLD4: Style3 = {
  ...STRONGHOLD3,
  rooms: [...STRONGHOLD3.rooms.filter(([k]) => k !== 'library' && k !== 'small_library'), ['library', 3]],
  java: { library: { w: 14, h: [11, 6], d: 15, door: 5, max: 2 }, portal: { w: 11, h: [8], d: 16, door: 5, max: 1 } },
};

export const STRONGHOLD_REGION = 1536;
export const TRIAL_REGION = 640;

export function planStronghold(secret: number, rx: number, rz: number, height: (x: number, z: number) => number, v2 = false, v3 = false, java = false): StructurePlan | null {
  const r = new Rng(hash2(rx, rz, secret ^ 0x57b0e9d1));
  const x = rx * STRONGHOLD_REGION + 200 + r.int(STRONGHOLD_REGION - 400), z = rz * STRONGHOLD_REGION + 200 + r.int(STRONGHOLD_REGION - 400);
  if (Math.hypot(x, z) < 500) return null;
  const y = Math.max(8, Math.min(30, height(x, z) - 22));
  const start: Piece = { kind: 'start', room: true, doors: [], seed: r.nextU32(), box: roomBox(x, y, z, 11, 7, 11) };
  const S3 = v3 && java ? STRONGHOLD4 : STRONGHOLD3;
  const pieces = v3 ? layout3(r, start, { ...S3, maxY: Math.max(y + 16, Math.min(S3.maxY, height(x, z) - 10)) }, 'portal') : layout(r, start, v2 ? STRONGHOLD2 : STRONGHOLD, 'portal');
  return { type: 'stronghold', id: `s${rx},${rz}`, bounds: bounds(pieces), pieces, x, y, z, v2: v2 || v3, ...(v3 ? { v3 } : {}), ...(v3 && java ? { java } : {}) };
}

export function planTrial(secret: number, rx: number, rz: number, v2 = false, v3 = false, v4 = false): StructurePlan | null {
  const r = new Rng(hash2(rx, rz, secret ^ 0x7a1c4e33));
  if (!r.chance(0.65)) return null;
  const x = rx * TRIAL_REGION + 120 + r.int(TRIAL_REGION - 240), z = rz * TRIAL_REGION + 120 + r.int(TRIAL_REGION - 240);
  const y = 10 + r.int(10);
  const start: Piece = { kind: 'big_arena', room: true, doors: [], seed: r.nextU32(), box: roomBox(x, y, z, 19, 10, 19) };
  const pieces = v3 ? layout3(r, start, TRIAL3, null) : layout(r, start, v2 ? TRIAL2 : TRIAL, null);
  return { type: 'trial', id: `t${rx},${rz}`, bounds: bounds(pieces), pieces, x, y, z, v2: v2 || v3, ...(v3 ? { v3 } : {}), ...(v3 && v4 ? { v4 } : {}) };
}

export function jbrick(seed: number, x: number, y: number, z: number): number {
  const h = (hash2(x * 31 + y, z * 17 - y, seed ^ 0x5b1c) & 0xffff) / 0x10000;
  return h < 0.2 ? B.CRACKED_STONE_BRICKS : h < 0.5 ? B.MOSSY_STONE_BRICKS : h < 0.55 ? makeBlock(DB.INFESTED_STONE_BRICKS) : B.STONE_BRICKS;
}

function brickOf(plan: StructurePlan, seed: number, x: number, y: number, z: number): number { return plan.java ? jbrick(seed, x, y, z) : sbrick(seed, x, y, z); }

function shellBlock(plan: StructurePlan, p: Piece, x: number, y: number, z: number): number {
  if (plan.type === 'stronghold') return brickOf(plan, p.seed, x, y, z);
  const b = p.box;
  if (y === b.y0) return ((x + z) & 3) === 0 ? B.CHISELED_TUFF : B.POLISHED_TUFF;
  if (y === b.y1) return B.TUFF_BRICKS;
  return (y - b.y0) % 4 === 0 ? B.POLISHED_TUFF : B.TUFF_BRICKS;
}

function isDoor(p: Piece, x: number, y: number, z: number): boolean {
  if (!p.room) return false;
  const b = p.box;
  if (p.jo) {
    const [lx, lz] = toLocal(p, x, z), F = p.doorY?.[0] ?? b.y0;
    return lz === 0 && lx >= 4 && lx <= 6 && y >= F + 1 && y <= F + 3;
  }
  const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2);
  if (p.doorY) {
    for (let i = 0; i < p.doors.length; i++) {
      const s = p.doors[i], F = p.doorY[i] ?? b.y0;
      if (y < F + 1 || y > Math.min(F + 3, b.y1 - 1)) continue;
      if (s === 0 && x === b.x1 && Math.abs(z - cz) <= 1) return true;
      if (s === 2 && x === b.x0 && Math.abs(z - cz) <= 1) return true;
      if (s === 1 && z === b.z1 && Math.abs(x - cx) <= 1) return true;
      if (s === 3 && z === b.z0 && Math.abs(x - cx) <= 1) return true;
    }
    return false;
  }
  if (y < b.y0 + 1 || y > b.y0 + 3) return false;
  for (const s of p.doors) {
    if (s === 0 && x === b.x1 && Math.abs(z - cz) <= 1) return true;
    if (s === 2 && x === b.x0 && Math.abs(z - cz) <= 1) return true;
    if (s === 1 && z === b.z1 && Math.abs(x - cx) <= 1) return true;
    if (s === 3 && z === b.z0 && Math.abs(x - cx) <= 1) return true;
  }
  return false;
}

export const END_PORTAL_LEVEL = 14;

function endPortalDecor(p: Piece, secret: number): { d: [number, number, number, number][]; ents: GenBlockEntity[] } {
  const d: [number, number, number, number][] = [];
  const ents: GenBlockEntity[] = [];
  const r = new Rng(mix32(p.seed ^ secret ^ 0xe7d));
  const b = p.box;
  const cx = Math.floor((b.x0 + b.x1) / 2), cz = Math.floor((b.z0 + b.z1) / 2), fy = b.y0 + 1;
  for (let x = b.x0 + 1; x < b.x1; x++) for (let z = b.z0 + 1; z < b.z1; z++) {
    const plat = Math.abs(x - cx) <= 3 && z >= cz - 3 && z <= cz + 4;
    if (plat) d.push([x, fy, z, B.STONE_BRICKS]);
    else if (z < cz - 1) d.push([x, b.y0, z, B.LAVA]);
  }
  const face = (dx: number, dz: number) => FACING_DIRS.findIndex(([a, c]) => a === dx && c === dz);
  for (let x = cx - 2; x <= cx + 2; x++) for (let z = cz - 1; z <= cz + 3; z++) {
    const ex = Math.abs(x - cx) === 2, ez = z === cz - 1 || z === cz + 3;
    if (ex && ez) { d.push([x, fy + 1, z, B.STONE_BRICKS]); continue; }
    if (!ex && !ez) { d.push([x, fy, z, B.LAVA]); d.push([x, fy + 1, z, B.AIR]); continue; }
    const f = z === cz - 1 ? face(0, 1) : z === cz + 3 ? face(0, -1) : x === cx - 2 ? face(1, 0) : face(-1, 0);
    d.push([x, fy + 1, z, makeBlock(CB.END_PORTAL_FRAME, f | (r.chance(0.1) ? FRAME_EYE : 0))]);
  }
  d.push([cx, fy + 1, cz - 4, B.SPAWNER]);
  ents.push({ x: cx, y: fy + 1, z: cz - 4, type: 'spawner', items: [], mob: 'hollowed' });
  for (const [x, z] of [[b.x0 + 1, b.z1 - 1], [b.x1 - 1, b.z1 - 1]]) d.push([x, fy + 3, z, wallTorch(0, 1)]);
  return { d, ents };
}

export function portalRoomCenter(plan: StructurePlan): { x: number; y: number; z: number } | null {
  const p = plan.pieces.find((q) => q.kind === 'portal');
  if (!p) return null;
  const b = p.box;
  if (p.jo) { const [ox, oz, dx, dz] = p.jo; return { x: ox + 10 * dx + 5 * -dz, y: b.y0 + 3, z: oz + 10 * dz + 5 * dx }; }
  return { x: Math.floor((b.x0 + b.x1) / 2), y: b.y0 + 2, z: Math.floor((b.z0 + b.z1) / 2) + 1 };
}

export function stampStructure(plan: StructurePlan, secret: number, bx: number, bz: number, size: number, set: Setter, entities: GenBlockEntity[], lv = 0): void {
  const cx1 = bx + size - 1, cz1 = bz + size - 1;
  for (const p of plan.pieces) {
    const b = p.box;
    if (b.x1 < bx || b.x0 > cx1 || b.z1 < bz || b.z0 > cz1) continue;
    if (p.fy && p.fy[0] !== p.fy[1]) { stampStairs(plan, p, bx, bz, cx1, cz1, set); continue; }
    for (let x = Math.max(bx, b.x0); x <= Math.min(cx1, b.x1); x++) for (let z = Math.max(bz, b.z0); z <= Math.min(cz1, b.z1); z++) for (let y = b.y0; y <= b.y1; y++) {
      const edge = y === b.y0 || y === b.y1 || (p.axis === 'x' ? z === b.z0 || z === b.z1 : p.axis === 'z' ? x === b.x0 || x === b.x1 : x === b.x0 || x === b.x1 || z === b.z0 || z === b.z1);
      set(x - bx, y, z - bz, edge && !isDoor(p, x, y, z) ? shellBlock(plan, p, x, y, z) : B.AIR);
    }
    decorate(plan, p, secret);
    let decor = p.decor!, pents = p.ents!;
    if (p.kind === 'portal' && plan.type === 'stronghold' && lv >= END_PORTAL_LEVEL && !p.jo) { const e = endPortalDecor(p, secret); decor = e.d; pents = e.ents; }
    for (const [x, y, z, v] of decor) if (x >= bx && x <= cx1 && z >= bz && z <= cz1) set(x - bx, y, z - bz, v);
    if (plan.v3 && p.room && p.doorY && !p.jo) clearDoors(plan, p, bx, bz, cx1, cz1, set);
    for (const e of pents) if (e.x >= bx && e.x <= cx1 && e.z >= bz && e.z <= cz1) entities.push({ ...e, x: e.x - bx, z: e.z - bz, items: e.items.map((s) => (s ? { ...s } : null)) });
  }
}

function stairFloor(p: Piece): (i: number) => number {
  const b = p.box, L = (p.axis === 'x' ? b.x1 - b.x0 : b.z1 - b.z0) + 1;
  const [f0, f1] = p.fy!, D = f1 - f0, n = Math.abs(D), sg = Math.sign(D);
  const s0 = 1 + Math.floor((L - 2 - n) / 2);
  return (i: number) => f0 + sg * Math.max(0, Math.min(n, i - s0 + 1));
}

function stampStairs(plan: StructurePlan, p: Piece, bx: number, bz: number, cx1: number, cz1: number, set: Setter): void {
  const b = p.box, ax = p.axis === 'x';
  const L = (ax ? b.x1 - b.x0 : b.z1 - b.z0) + 1;
  const f = stairFloor(p);
  const st = plan.type === 'stronghold';
  const mat = st ? B.STONE_BRICKS : B.TUFF_BRICKS;
  const cc = ax ? (b.z0 + b.z1) >> 1 : (b.x0 + b.x1) >> 1;
  for (let i = 0; i < L; i++) {
    const fi = f(i), fp = i > 0 ? f(i - 1) : fi, fn = i < L - 1 ? f(i + 1) : fi;
    const ceil = Math.max(fp, fi, fn) + 4;
    for (let w = -2; w <= 2; w++) {
      const x = ax ? b.x0 + i : cc + w, z = ax ? cc + w : b.z0 + i;
      if (x < bx || x > cx1 || z < bz || z > cz1) continue;
      for (let y = Math.min(fi, fp, fn); y <= ceil; y++) {
        let v: number;
        if (Math.abs(w) === 2 || y <= fi || y === ceil) v = st ? brickOf(plan, p.seed, x, y, z) : y === ceil || y === fi ? (y === fi ? B.POLISHED_TUFF : B.TUFF_BRICKS) : B.TUFF_BRICKS;
        else v = B.AIR;
        if (Math.abs(w) < 2 && y === fi + 1 && fn > fi) v = stair(mat, ax ? 1 : 2);
        if (Math.abs(w) < 2 && y === fi + 1 && fp > fi) v = stair(mat, ax ? 3 : 0);
        if (y < fi && Math.abs(w) < 2) continue;
        set(x - bx, y, z - bz, v);
      }
      if (w === 0 && i % 4 === 2) { if (st) { const tx = ax ? x : cc - 1, tz = ax ? cc - 1 : z; if (tx >= bx && tx <= cx1 && tz >= bz && tz <= cz1) set(tx - bx, fi + 3, tz - bz, ax ? wallTorch(0, -1) : wallTorch(-1, 0)); } else set(x - bx, ceil, z - bz, B.COPPER_LAMP); }
    }
  }
}

function clearDoors(plan: StructurePlan, p: Piece, bx: number, bz: number, cx1: number, cz1: number, set: Setter): void {
  const b = p.box, cx = (b.x0 + b.x1) >> 1, cz = (b.z0 + b.z1) >> 1;
  const floor = plan.type === 'stronghold' ? B.STONE_BRICKS : B.POLISHED_TUFF;
  for (let i = 0; i < p.doors.length; i++) {
    const s = p.doors[i], F = p.doorY![i];
    const up = F > b.y0;
    const [dx, dz] = DIRS[s];
    const wx = dx > 0 ? b.x1 : dx < 0 ? b.x0 : cx, wz = dz > 0 ? b.z1 : dz < 0 ? b.z0 : cz;
    for (let k = 1; k <= (up ? 3 : 1); k++) for (let w = -1; w <= 1; w++) {
      const x = wx - dx * k + (dz ? w : 0), z = wz - dz * k + (dx ? w : 0);
      if (x < bx || x > cx1 || z < bz || z > cz1) continue;
      for (let y = F + 1; y <= Math.min(F + 3, b.y1 - 1); y++) set(x - bx, y, z - bz, B.AIR);
      if (up) set(x - bx, F, z - bz, floor);
    }
  }
}
