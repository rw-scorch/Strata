import { isBundle, bundleInsert, bundleTake, validBundle } from './bundle';
import { ENCH } from './enchants';
import { validTrim } from './trims';
import { getItem, maxStack, fuelSeconds, I, isMapItem, sherdIndex, SHERD_COUNT } from './items';
const TIPPED_ARROW = I.TIPPED_ARROW, LINGERING_POTION = I.LINGERING_POTION, I_FILLED_MAP = I.FILLED_MAP, I_EMPTY_MAP = I.EMPTY_MAP, I_PAPER = I.PAPER, I_GLASS_PANE = GLASS_PANE;
import { CB, isShulker, shulkerId, COLORS, GLASS_PANE } from './blocks';
import { findRecipe, findSmelt, ingredientMatches, Recipe, RecipeBook, BASE_BOOK, Ingredient } from './crafting';
import { validPt, hasPotion, isPotionItem, isBrewIngredient } from './brewing';

export interface BookData { p: string[]; t?: string; a?: string; g?: number; }
export const BOOK_PAGES = 100, PAGE_CHARS = 1024, TITLE_CHARS = 32, SIGN_TITLE_CHARS = 15;
export const BOOK_GENERATIONS = ['Original', 'Copy of Original', 'Copy of Copy', 'Tattered'];

export interface ItemStack { id: number; count: number; bk?: BookData; dmg?: number; ld?: number; en?: Record<string, number>; rc?: number; nm?: string; box?: (ItemStack | null)[]; bd?: ItemStack[]; lt?: number[]; fl?: number; wt?: number; cb?: number; tr?: number; tv?: number; bp?: number[]; sh?: number[]; pt?: number; mp?: number; }

export const INV_SIZE = 36;
export const CHEST_SIZE = 27;
export const FURNACE_SIZE = 3;

export interface PlayerInv {
  slots: (ItemStack | null)[];
  armor: (ItemStack | null)[];
  craft: (ItemStack | null)[];
  craftSize: 2 | 3;
  cursor: ItemStack | null;
  selected: number;
  off: (ItemStack | null)[];
  ender?: (ItemStack | null)[];
}

export type ContainerKind = 'chest' | 'furnace' | 'enchant' | 'anvil' | 'smith' | 'loom' | 'crafter' | 'beacon' | 'brew' | 'carto';
export type SlotGroup = 'inv' | 'armor' | 'craft' | 'out' | 'cont' | 'off';
export interface SlotRef { c: SlotGroup; i: number; }

export type InvOp =
  | { t: 'click'; s: SlotRef; b: 0 | 1 }
  | { t: 'quick'; s: SlotRef }
  | { t: 'quickOne'; s: SlotRef }
  | { t: 'drop'; s: SlotRef; all: boolean }
  | { t: 'dropCursor'; all: boolean }
  | { t: 'creative'; id: number; count: number; s?: SlotRef }
  | { t: 'creativeDelete' }
  | { t: 'select'; i: number }
  | { t: 'fill'; r: string; all: boolean }
  | { t: 'close' }
  | { t: 'swap'; s: SlotRef; h: number }
  | { t: 'swapHand' };

export interface InvContext {
  inv: PlayerInv;
  container: (ItemStack | null)[] | null;
  containerKind: ContainerKind | null;
  locked?: number;
  creative: boolean;
  drop: (stack: ItemStack) => void;
  crafted?: (recipe: Recipe, times: number) => void;
  finish?: (recipe: Recipe, stack: ItemStack) => ItemStack | null;
  split?: ((joined: (ItemStack | null)[]) => void) | null;
  book?: RecipeBook;
  sealed?: boolean;
}

export function emptyInv(): PlayerInv {
  return {
    slots: new Array(INV_SIZE).fill(null),
    armor: new Array(4).fill(null),
    craft: new Array(9).fill(null),
    craftSize: 2,
    cursor: null,
    selected: 0,
    off: [null],
  };
}

export function cloneStack(s: ItemStack | null): ItemStack | null {
  if (!s) return null;
  const c: ItemStack = { id: s.id, count: s.count };
  if (s.dmg) c.dmg = s.dmg;
  if (s.ld) c.ld = s.ld;
  if (s.en && Object.keys(s.en).length) c.en = { ...s.en };
  if (s.rc) c.rc = s.rc;
  if (s.nm) c.nm = s.nm;
  if (s.box) c.box = s.box.map(cloneStack);
  if (s.bd?.length) c.bd = s.bd.map((x) => cloneStack(x)!);
  if (s.lt) c.lt = [...s.lt];
  if (s.fl) c.fl = s.fl;
  if (s.wt) c.wt = s.wt;
  if (s.tr) c.tr = s.tr;
  if (s.tv !== undefined) c.tv = s.tv;
  if (s.bp?.length) c.bp = [...s.bp];
  if (s.sh?.length) c.sh = [...s.sh];
  if (s.pt) c.pt = s.pt;
  if (s.mp !== undefined) c.mp = s.mp;
  if (s.bk) c.bk = { ...s.bk, p: [...s.bk.p] };
  return c;
}

export function isBookItem(id: number): boolean { return id === I.WRITABLE_BOOK || id === I.WRITTEN_BOOK; }

export function shines(s: ItemStack | null | undefined): boolean {
  return !!s && ((!!s.en && Object.keys(s.en).length > 0) || s.id === I.WRITTEN_BOOK);
}

function bookKey(s: ItemStack): string { return s.bk ? JSON.stringify([s.bk.p, s.bk.t ?? '', s.bk.a ?? '', s.bk.g ?? 0]) : ''; }

function validBook(id: number, b: unknown): boolean {
  if (!isBookItem(id) || !b || typeof b !== 'object' || Array.isArray(b)) return false;
  const o = b as BookData;
  if (!Array.isArray(o.p) || o.p.length > BOOK_PAGES || !o.p.every((x) => typeof x === 'string' && x.length <= PAGE_CHARS)) return false;
  if (id === I.WRITABLE_BOOK) return o.t === undefined && o.a === undefined && o.g === undefined;
  return typeof o.t === 'string' && o.t.length > 0 && o.t.length <= TITLE_CHARS && !/[\u0000-\u001f]/.test(o.t)
    && typeof o.a === 'string' && o.a.length <= 40 && !/[\u0000-\u001f]/.test(o.a)
    && Number.isInteger(o.g) && o.g! >= 0 && o.g! <= 3;
}

export function equipTrim(e: number[] | undefined, slot: number): number {
  if (!e || !(e[6] >= 64)) return 0;
  return Math.floor(Math.floor(e[6] / 64) / 512 ** slot) % 512;
}

export function cloneInv(inv: PlayerInv): PlayerInv {
  return {
    slots: inv.slots.map(cloneStack),
    armor: inv.armor.map(cloneStack),
    craft: inv.craft.map(cloneStack),
    craftSize: inv.craftSize,
    cursor: cloneStack(inv.cursor),
    selected: inv.selected,
    off: (inv.off ?? [null]).map(cloneStack),
  };
}

export function sameKind(a: ItemStack | null, b: ItemStack | null): boolean {
  return !!a && !!b && a.id === b.id && (a.dmg ?? 0) === (b.dmg ?? 0) && (a.ld ?? 0) === (b.ld ?? 0) && enKey(a) === enKey(b) && (a.rc ?? 0) === (b.rc ?? 0) && (a.nm ?? '') === (b.nm ?? '') && !a.box && !b.box && !a.bd && !b.bd && (a.lt ?? []).join() === (b.lt ?? []).join() && (a.fl ?? 1) === (b.fl ?? 1) && (a.wt ?? 0) === (b.wt ?? 0) && (a.tr ?? 0) === (b.tr ?? 0) && (a.tv ?? 0) === (b.tv ?? 0) && (a.bp ?? []).join() === (b.bp ?? []).join() && (a.sh ?? []).join() === (b.sh ?? []).join() && (a.pt ?? 0) === (b.pt ?? 0) && (a.mp ?? -1) === (b.mp ?? -1) && bookKey(a) === bookKey(b);
}

function enKey(s: ItemStack): string {
  if (!s.en) return '';
  return Object.keys(s.en).sort().map((k) => `${k}:${s.en![k]}`).join(',');
}

export function validStack(s: unknown): s is ItemStack {
  if (!s || typeof s !== 'object') return false;
  const o = s as ItemStack;
  return Number.isInteger(o.id) && !!getItem(o.id) && Number.isInteger(o.count) && o.count > 0 && o.count <= maxStack(o.id)
    && (o.dmg === undefined || (Number.isInteger(o.dmg) && o.dmg >= 0)) && (o.ld === undefined || o.ld === 0 || o.ld === 1)
    && (o.en === undefined || validEn(o.en)) && (o.rc === undefined || (Number.isInteger(o.rc) && o.rc >= 0 && o.rc < 1 << 20))
    && (o.nm === undefined || (typeof o.nm === 'string' && o.nm.length > 0 && o.nm.length <= 50 && !/[\u0000-\u001f<>]/.test(o.nm)))
    && (o.box === undefined || validBox(o.box))
    && (o.bd === undefined || (isBundle(o.id) && validBundle(o.bd, validStack)))
    && (o.fl === undefined || (Number.isInteger(o.fl) && o.fl >= 1 && o.fl <= 3))
    && (o.wt === undefined || (Number.isInteger(o.wt) && o.wt >= 0 && o.wt <= 27))
    && (o.cb === undefined || (Number.isInteger(o.cb) && o.cb >= 0 && o.cb < 4096))
    && (o.tr === undefined || validTrim(o.tr, o.id))
    && (o.tv === undefined || (Number.isInteger(o.tv) && o.tv >= 0 && o.tv < 1 << 24))
    && (o.bp === undefined || (Array.isArray(o.bp) && o.bp.length <= 6 && o.bp.every((n: unknown) => Number.isInteger(n) && (n as number) >= 16 && (n as number) < 38 * 16)))
    && (o.sh === undefined || (Array.isArray(o.sh) && o.sh.length === 4 && o.sh.every((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= SHERD_COUNT)))
    && (o.pt === undefined || (validPt(o.pt) && hasPotion(o.id)))
    && (o.mp === undefined || (Number.isInteger(o.mp) && o.mp >= 0 && o.mp < 1 << 20))
    && (o.bk === undefined || validBook(o.id, o.bk))
    && (o.id !== I.WRITTEN_BOOK || o.bk !== undefined)
    && (o.lt === undefined || (Array.isArray(o.lt) && o.lt.length === 3 && o.lt.every((n: unknown) => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) < 1e7)));
}

export const BOX_SIZE = 27;

function validBox(b: unknown): boolean {
  if (!Array.isArray(b) || b.length > BOX_SIZE) return false;
  return b.every((x) => x === null || (validStack(x) && !isShulker(x.id) && !(x as ItemStack).box));
}

function validEn(en: unknown): boolean {
  if (!en || typeof en !== 'object' || Array.isArray(en)) return false;
  const keys = Object.keys(en as object);
  if (keys.length > 40) return false;
  return keys.every((k) => ENCH.has(k) && Number.isInteger((en as Record<string, number>)[k]) && (en as Record<string, number>)[k] >= 1 && (en as Record<string, number>)[k] <= 255);
}

export function sanitizeInv(raw: unknown): PlayerInv {
  const inv = emptyInv();
  if (!raw || typeof raw !== 'object') return inv;
  const r = raw as Partial<PlayerInv>;
  const fill = (dst: (ItemStack | null)[], src: unknown) => {
    if (!Array.isArray(src)) return;
    for (let i = 0; i < dst.length && i < src.length; i++) dst[i] = validStack(src[i]) ? cloneStack(src[i]) : null;
  };
  fill(inv.slots, r.slots);
  fill(inv.armor, r.armor);
  fill(inv.craft, r.craft);
  fill(inv.off, r.off);
  if (Array.isArray(r.ender)) { inv.ender = new Array(27).fill(null); fill(inv.ender, r.ender); }
  inv.cursor = validStack(r.cursor) ? cloneStack(r.cursor) : null;
  inv.selected = Number.isInteger(r.selected) && r.selected! >= 0 && r.selected! < 9 ? r.selected! : 0;
  inv.craftSize = r.craftSize === 3 ? 3 : 2;
  return inv;
}

function slotArray(ctx: InvContext, g: SlotGroup): (ItemStack | null)[] | null {
  switch (g) {
    case 'inv': return ctx.inv.slots;
    case 'armor': return ctx.inv.armor;
    case 'craft': return ctx.inv.craft;
    case 'cont': return ctx.container;
    case 'off': return (ctx.inv.off ??= [null]);
    default: return null;
  }
}

function slotCount(ctx: InvContext, g: SlotGroup): number {
  if (g === 'craft') return ctx.inv.craftSize * ctx.inv.craftSize;
  if (g === 'out') return 1;
  return slotArray(ctx, g)?.length ?? 0;
}

export function canPlaceIn(ctx: InvContext, s: SlotRef, stack: ItemStack): boolean {
  if (s.c === 'out') return false;
  if (s.c === 'cont' && ctx.sealed && (isShulker(stack.id) || stack.box)) return false;
  if (s.c === 'armor') return getItem(stack.id)?.armor?.slot === s.i;
  if (s.c === 'cont' && ctx.containerKind === 'enchant' && s.i === 1) return stack.id === 389;
  if (s.c === 'cont' && ctx.containerKind === 'crafter' && ((ctx.locked ?? 0) >> s.i) & 1) return false;
  if (s.c === 'cont' && ctx.containerKind === 'beacon') return [262, 264, 265, 295, 422].includes(stack.id);
  if (s.c === 'cont' && ctx.containerKind === 'brew') return s.i < 3 ? isPotionItem(stack.id) || stack.id === 439 : s.i === 3 ? isBrewIngredient(stack.id) : stack.id === 397;
  if (s.c === 'cont' && ctx.containerKind === 'furnace') {
    if (s.i === 2) return false;
    if (s.i === 1) return fuelSeconds(stack.id) > 0;
  }
  return true;
}

function slotLimit(s: SlotRef, id: number, ctx?: InvContext): number {
  if (s.c === 'armor') return 1;
  if (s.c === 'cont' && s.i === 0 && ctx?.containerKind === 'enchant') return 1;
  if (s.c === 'cont' && s.i === 1 && ctx?.containerKind === 'smith') return 1;
  if (s.c === 'cont' && s.i < 3 && ctx?.containerKind === 'brew') return 1;
  return maxStack(id);
}

export function craftGrid(inv: PlayerInv): (ItemStack | null)[] {
  return inv.craft.slice(0, inv.craftSize * inv.craftSize);
}

export const MAP_CLONING: Recipe = { id: 'map_cloning', group: 'basics', result: I_FILLED_MAP, count: 1, shapeless: [] };
export const MAP_EXTENDING: Recipe = { id: 'map_extending', group: 'basics', result: I_FILLED_MAP, count: 1, shapeless: [] };
function mapRecipe(g: (ItemStack | null)[], size: number): { recipe: Recipe; stack: ItemStack } | null {
  const cells = g.filter((s): s is ItemStack => !!s);
  const filled = cells.filter((s) => isMapItem(s.id));
  if (filled.length !== 1 || filled[0].mp === undefined) return null;
  const mp = filled[0].mp, kind = filled[0].id;
  const empty = cells.filter((s) => s.id === I_EMPTY_MAP).length;
  if (empty > 0 && empty + 1 === cells.length) return { recipe: MAP_CLONING, stack: { id: kind, count: empty + 1, mp } };
  if (size === 3 && g[4]?.id === I_FILLED_MAP && cells.length === 9 && g.every((s, i) => i === 4 || s?.id === I_PAPER)) return { recipe: MAP_EXTENDING, stack: { id: I_FILLED_MAP, count: 1, mp } };
  return null;
}

export const BOOK_CLONING: Recipe = { id: 'book_cloning', group: 'basics', result: I.WRITTEN_BOOK, count: 1, shapeless: [] };
function bookRecipe(g: (ItemStack | null)[]): { recipe: Recipe; stack: ItemStack } | null {
  const cells = g.filter((s): s is ItemStack => !!s);
  const src = cells.filter((s) => s.id === I.WRITTEN_BOOK);
  const blanks = cells.filter((s) => s.id === I.WRITABLE_BOOK).length;
  if (src.length !== 1 || blanks < 1 || blanks > 8 || src.length + blanks !== cells.length) return null;
  const b = src[0].bk;
  if (!b || (b.g ?? 0) >= 2) return null;
  return { recipe: BOOK_CLONING, stack: { id: I.WRITTEN_BOOK, count: blanks, bk: { p: [...b.p], t: b.t, a: b.a, g: (b.g ?? 0) + 1 } } };
}

export function craftResult(inv: PlayerInv, book: RecipeBook = BASE_BOOK): { recipe: Recipe; stack: ItemStack } | null {
  const special = mapRecipe(craftGrid(inv), inv.craftSize) ?? bookRecipe(craftGrid(inv));
  if (special) return special;
  const r = findRecipe(craftGrid(inv), inv.craftSize, book);
  if (!r) return null;
  const stack: ItemStack = r.fl ? { id: r.result, count: r.count, fl: r.fl } : { id: r.result, count: r.count };
  if (isShulker(r.result)) {
    const src = craftGrid(inv).find((s) => s && isShulker(s.id));
    if (src?.box) stack.box = src.box.map((x) => (x ? cloneStack(x) : null));
    if (src?.nm) stack.nm = src.nm;
  }
  if (isBundle(r.result)) {
    const src = craftGrid(inv).find((s) => s && isBundle(s.id));
    if (src?.bd) stack.bd = src.bd.map((x) => cloneStack(x)!);
    if (src?.nm) stack.nm = src.nm;
  }
  if (r.result === TIPPED_ARROW) { const pt = craftGrid(inv).find((s) => s?.id === LINGERING_POTION)?.pt; if (pt) stack.pt = pt; }
  if (r.result === 1400 && inv.craftSize === 3) {
    const g = craftGrid(inv), face = (s: ItemStack | null) => (s ? sherdIndex(s.id) : 0);
    const sh = [face(g[7]), face(g[5]), face(g[1]), face(g[3])];
    if (sh.some(Boolean)) stack.sh = sh;
  }
  return { recipe: r, stack };
}

function consumeCraft(inv: PlayerInv): void {
  const n = inv.craftSize * inv.craftSize;
  const keep = bookRecipe(craftGrid(inv)) ? inv.craft.findIndex((s, i) => i < n && s?.id === I.WRITTEN_BOOK) : -1;
  for (let i = 0; i < n; i++) {
    const s = inv.craft[i];
    if (!s || i === keep) continue;
    s.count--;
    if (s.count <= 0) inv.craft[i] = null;
  }
}

export function addToSlots(slots: (ItemStack | null)[], stack: ItemStack, order?: number[]): number {
  const idx = order ?? slots.map((_, i) => i);
  const limit = maxStack(stack.id);
  for (const i of idx) {
    const s = slots[i];
    if (s && sameKind(s, stack) && s.count < limit) {
      const n = Math.min(limit - s.count, stack.count);
      s.count += n;
      stack.count -= n;
      if (stack.count <= 0) return 0;
    }
  }
  for (const i of idx) {
    if (!slots[i]) {
      const n = Math.min(limit, stack.count);
      slots[i] = { ...stack, count: n };
      stack.count -= n;
      if (stack.count <= 0) return 0;
    }
  }
  return stack.count;
}

const HOTBAR_FIRST = [...Array(9).keys(), ...Array.from({ length: 27 }, (_, i) => i + 9)];
const MAIN_FIRST = [...Array.from({ length: 27 }, (_, i) => i + 9), ...Array(9).keys()];

export function giveItem(inv: PlayerInv, stack: ItemStack): number {
  const s = { ...stack };
  return addToSlots(inv.slots, s, HOTBAR_FIRST);
}

export function countItem(inv: PlayerInv, id: number): number {
  let n = 0;
  for (const s of inv.slots) if (s && s.id === id) n += s.count;
  return n;
}

export function removeItem(inv: PlayerInv, pred: (id: number) => boolean, count: number): number {
  let left = count;
  for (let i = 0; i < inv.slots.length && left > 0; i++) {
    const s = inv.slots[i];
    if (s && pred(s.id)) {
      const n = Math.min(s.count, left);
      s.count -= n;
      left -= n;
      if (s.count <= 0) inv.slots[i] = null;
    }
  }
  return count - left;
}

function takeOutput(ctx: InvContext, toInventory: boolean): boolean {
  const inv = ctx.inv;
  const res = craftResult(inv, ctx.book);
  if (!res) return false;
  if (toInventory) {
    let times = 0;
    for (let guard = 0; guard < 64; guard++) {
      const cur = craftResult(inv, ctx.book);
      if (!cur || cur.recipe.id !== res.recipe.id) break;
      const done = ctx.finish ? ctx.finish(cur.recipe, { ...cur.stack }) : { ...cur.stack };
      if (!done) break;
      const probe = inv.slots.map(cloneStack);
      if (addToSlots(probe, { ...done }, MAIN_FIRST) > 0) break;
      addToSlots(inv.slots, done, MAIN_FIRST);
      consumeCraft(inv);
      times++;
    }
    if (times > 0) ctx.crafted?.(res.recipe, times);
    return times > 0;
  }
  const out = ctx.finish ? ctx.finish(res.recipe, { ...res.stack }) : { ...res.stack };
  if (!out) return false;
  const c = inv.cursor;
  if (c) {
    if (!sameKind(c, out) || c.count + out.count > maxStack(c.id)) return false;
    c.count += out.count;
  } else {
    inv.cursor = out;
  }
  consumeCraft(inv);
  ctx.crafted?.(res.recipe, 1);
  return true;
}

function bundleClick(ctx: InvContext, arr: (ItemStack | null)[], i: number, s: SlotRef): boolean | null {
  const inv = ctx.inv, cur = inv.cursor, slot = arr[i];
  if (cur && isBundle(cur.id) && cur.count === 1) {
    if (slot) {
      const n = bundleInsert(cur, slot);
      if (n > 0) { slot.count -= n; if (slot.count <= 0) arr[i] = null; }
      return true;
    }
    const out = bundleTake(cur);
    if (!out) return null;
    if (!canPlaceIn(ctx, s, out)) { (cur.bd ??= []).unshift(out); return false; }
    arr[i] = out;
    return true;
  }
  if (slot && isBundle(slot.id) && slot.count === 1) {
    if (cur) {
      const n = bundleInsert(slot, cur);
      if (n > 0) { cur.count -= n; if (cur.count <= 0) inv.cursor = null; }
      return true;
    }
    const out = bundleTake(slot);
    if (!out) return null;
    inv.cursor = out;
    return true;
  }
  return null;
}

function click(ctx: InvContext, s: SlotRef, button: 0 | 1): boolean {
  if (s.c === 'out') return takeOutput(ctx, false);
  const arr = slotArray(ctx, s.c);
  if (!arr || s.i < 0 || s.i >= slotCount(ctx, s.c)) return false;
  const inv = ctx.inv;
  const slot = arr[s.i];
  const cur = inv.cursor;
  if (button === 1) { const r = bundleClick(ctx, arr, s.i, s); if (r !== null) return r; }
  if (!cur && !slot) return true;
  if (!cur && slot) {
    if (button === 0) { inv.cursor = slot; arr[s.i] = null; }
    else {
      const half = Math.ceil(slot.count / 2);
      inv.cursor = { ...slot, count: half };
      slot.count -= half;
      if (slot.count <= 0) arr[s.i] = null;
    }
    return true;
  }
  if (cur && !canPlaceIn(ctx, s, cur)) {
    if (s.c === 'cont' && ctx.containerKind === 'furnace' && s.i === 2 && slot) {
      if (sameKind(cur, slot) && cur.count + slot.count <= maxStack(cur.id)) { cur.count += slot.count; arr[s.i] = null; return true; }
    }
    return false;
  }
  const limit = slotLimit(s, cur!.id, ctx);
  if (cur && !slot) {
    if (button === 0) {
      const n = Math.min(limit, cur.count);
      arr[s.i] = { ...cur, count: n };
      cur.count -= n;
    } else {
      arr[s.i] = { ...cur, count: 1 };
      cur.count -= 1;
    }
    if (cur.count <= 0) inv.cursor = null;
    return true;
  }
  if (cur && slot) {
    if (sameKind(cur, slot)) {
      const space = limit - slot.count;
      if (space <= 0) {
        if (button === 0 && slot.count < cur.count) return false;
        return true;
      }
      const n = button === 0 ? Math.min(space, cur.count) : 1;
      slot.count += n;
      cur.count -= n;
      if (cur.count <= 0) inv.cursor = null;
      return true;
    }
    if (cur.count > limit) return false;
    arr[s.i] = cur;
    inv.cursor = slot;
    return true;
  }
  return false;
}

function quickMove(ctx: InvContext, s: SlotRef, one = false): boolean {
  if (s.c === 'out') return one ? false : takeOutput(ctx, true);
  const arr = slotArray(ctx, s.c);
  if (!arr || s.i < 0 || s.i >= slotCount(ctx, s.c)) return false;
  const stack = arr[s.i];
  if (!stack) return false;
  const inv = ctx.inv;
  const moving = { ...stack, count: one ? 1 : stack.count };
  const total = moving.count;
  let left = total;
  if (s.c === 'inv') {
    if (ctx.container) {
      if (ctx.sealed && (isShulker(moving.id) || moving.box)) return false;
      if (ctx.containerKind === 'furnace') {
        const target = findSmelt(moving.id, ctx.book) ? 0 : fuelSeconds(moving.id) > 0 ? 1 : -1;
        if (target < 0) return false;
        left = addToSlots(ctx.container, moving, [target]);
      } else if (ctx.containerKind === 'brew') {
        const bottle = isPotionItem(moving.id) || moving.id === 439;
        const target = moving.id === 397 ? [4, 3] : bottle ? [0, 1, 2] : isBrewIngredient(moving.id) ? [3] : [];
        if (!target.length) return false;
        if (bottle) { let n = moving.count; for (const i of target) if (n > 0 && !ctx.container[i]) { ctx.container[i] = { ...moving, count: 1 }; n--; } left = n; }
        else left = addToSlots(ctx.container, moving, target);
      } else {
        left = addToSlots(ctx.container, moving);
      }
    } else {
      const ar = getItem(moving.id)?.armor;
      if (ar && !inv.armor[ar.slot]) {
        inv.armor[ar.slot] = { ...moving, count: 1 };
        left = moving.count - 1;
      } else {
        const order = s.i < 9 ? Array.from({ length: 27 }, (_, i) => i + 9) : [...Array(9).keys()];
        left = addToSlots(inv.slots, moving, order);
      }
    }
  } else {
    left = addToSlots(inv.slots, moving, s.c === 'cont' ? [...Array.from({ length: 9 }, (_, i) => 8 - i), ...Array.from({ length: 27 }, (_, i) => 35 - i)] : MAIN_FIRST);
  }
  const moved = total - Math.max(0, left);
  if (moved <= 0) return false;
  stack.count -= moved;
  if (stack.count <= 0) arr[s.i] = null;
  return true;
}

function dropFrom(ctx: InvContext, s: SlotRef, all: boolean): boolean {
  if (s.c === 'out') return false;
  const arr = slotArray(ctx, s.c);
  if (!arr || s.i < 0 || s.i >= arr.length) return false;
  const st = arr[s.i];
  if (!st) return false;
  const n = all ? st.count : 1;
  ctx.drop({ ...st, count: n });
  st.count -= n;
  if (st.count <= 0) arr[s.i] = null;
  return true;
}

function returnCraft(ctx: InvContext): void {
  const inv = ctx.inv;
  for (let i = 0; i < 9; i++) {
    const s = inv.craft[i];
    if (!s) continue;
    const left = giveItem(inv, s);
    if (left > 0) ctx.drop({ ...s, count: left });
    inv.craft[i] = null;
  }
}

function fillRecipe(ctx: InvContext, recipeId: string, all: boolean): boolean {
  const r = (ctx.book ?? BASE_BOOK).byId.get(recipeId);
  if (!r) return false;
  const inv = ctx.inv;
  const size = inv.craftSize;
  const cells: (Ingredient | null)[] = new Array(size * size).fill(null);
  if (r.pattern) {
    const w = Math.max(...r.pattern.map((p) => p.length));
    if (w > size || r.pattern.length > size) return false;
    r.pattern.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] !== ' ') cells[y * size + x] = r.key![row[x]];
    });
  } else {
    if (r.shapeless!.length > size * size) return false;
    r.shapeless!.forEach((ing, i) => { cells[i] = ing; });
  }
  returnCraft(ctx);
  const per = new Map<number, number>();
  const placed: (number | null)[] = cells.map((ing) => {
    if (ing === null) return null;
    for (const s of inv.slots) {
      if (s && ingredientMatches(ing, s.id)) {
        const used = per.get(s.id) ?? 0;
        if (countItem(inv, s.id) - used > 0) { per.set(s.id, used + 1); return s.id; }
      }
    }
    return -1;
  });
  if (placed.some((p) => p === -1)) return false;
  let times = 1;
  if (all) {
    times = 64;
    for (const [id, n] of per) times = Math.min(times, Math.floor(countItem(inv, id) / n), maxStack(id));
    times = Math.max(1, times);
  }
  placed.forEach((id, i) => {
    if (id === null) return;
    const got = removeItem(inv, (x) => x === id, times);
    inv.craft[i] = { id, count: got };
  });
  return true;
}

export function applyInvOp(ctx: InvContext, op: InvOp): boolean {
  const inv = ctx.inv;
  if (!ctx.creative && (op.t === 'click' || op.t === 'quick' || op.t === 'quickOne' || op.t === 'drop' || op.t === 'swap') && op.s.c === 'armor' && inv.armor[op.s.i]?.en?.binding_curse) return false;
  switch (op.t) {
    case 'click': return click(ctx, op.s, op.b);
    case 'quick': return quickMove(ctx, op.s);
    case 'quickOne': return quickMove(ctx, op.s, true);
    case 'drop': return dropFrom(ctx, op.s, op.all);
    case 'dropCursor': {
      if (!inv.cursor) return false;
      const n = op.all ? inv.cursor.count : 1;
      ctx.drop({ ...inv.cursor, count: n });
      inv.cursor.count -= n;
      if (inv.cursor.count <= 0) inv.cursor = null;
      return true;
    }
    case 'creative': {
      if (!ctx.creative || !getItem(op.id) || op.count < 1) return false;
      const count = Math.min(op.count, maxStack(op.id));
      if (op.s) {
        const arr = slotArray(ctx, op.s.c);
        if (!arr || op.s.c !== 'inv' || op.s.i < 0 || op.s.i >= arr.length) return false;
        arr[op.s.i] = { id: op.id, count };
        return true;
      }
      inv.cursor = { id: op.id, count };
      return true;
    }
    case 'creativeDelete': {
      if (!ctx.creative) return false;
      inv.cursor = null;
      return true;
    }
    case 'select': {
      if (!Number.isInteger(op.i) || op.i < 0 || op.i > 8) return false;
      inv.selected = op.i;
      return true;
    }
    case 'fill': return fillRecipe(ctx, op.r, op.all);
    case 'close': {
      returnCraft(ctx);
      if (inv.cursor) {
        const left = giveItem(inv, inv.cursor);
        if (left > 0) ctx.drop({ ...inv.cursor, count: left });
        inv.cursor = null;
      }
      inv.craftSize = 2;
      return true;
    }
    case 'swapHand': {
      const off = (inv.off ??= [null]);
      const a = inv.slots[inv.selected];
      inv.slots[inv.selected] = off[0];
      off[0] = a;
      return true;
    }
    case 'swap': {
      if (op.h < 0 || op.h > 8 || op.s.c === 'out') return false;
      const arr = slotArray(ctx, op.s.c);
      if (!arr || op.s.i < 0 || op.s.i >= slotCount(ctx, op.s.c)) return false;
      const a = arr[op.s.i];
      const b = inv.slots[op.h];
      if (b && !canPlaceIn(ctx, op.s, b)) return false;
      if (b && b.count > slotLimit(op.s, b.id, ctx)) return false;
      arr[op.s.i] = b;
      inv.slots[op.h] = a;
      return true;
    }
  }
  return false;
}

export function validateOp(raw: unknown): InvOp | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const ref = (v: unknown): SlotRef | null => {
    if (!v || typeof v !== 'object') return null;
    const r = v as Record<string, unknown>;
    if (!['inv', 'armor', 'craft', 'out', 'cont', 'off'].includes(r.c as string)) return null;
    if (!Number.isInteger(r.i) || (r.i as number) < 0 || (r.i as number) > 64) return null;
    return { c: r.c as SlotGroup, i: r.i as number };
  };
  switch (o.t) {
    case 'click': { const s = ref(o.s); return s && (o.b === 0 || o.b === 1) ? { t: 'click', s, b: o.b } : null; }
    case 'quick': { const s = ref(o.s); return s ? { t: 'quick', s } : null; }
    case 'quickOne': { const s = ref(o.s); return s ? { t: 'quickOne', s } : null; }
    case 'drop': { const s = ref(o.s); return s ? { t: 'drop', s, all: !!o.all } : null; }
    case 'dropCursor': return { t: 'dropCursor', all: !!o.all };
    case 'creative': {
      if (!Number.isInteger(o.id) || !Number.isInteger(o.count)) return null;
      const s = o.s === undefined ? undefined : ref(o.s);
      if (s === null) return null;
      return { t: 'creative', id: o.id as number, count: o.count as number, s };
    }
    case 'creativeDelete': return { t: 'creativeDelete' };
    case 'select': return Number.isInteger(o.i) ? { t: 'select', i: o.i as number } : null;
    case 'fill': return typeof o.r === 'string' && o.r.length <= 96 ? { t: 'fill', r: o.r, all: !!o.all } : null;
    case 'close': return { t: 'close' };
    case 'swap': { const s = ref(o.s); return s && Number.isInteger(o.h) ? { t: 'swap', s, h: o.h as number } : null; }
    case 'swapHand': return { t: 'swapHand' };
  }
  return null;
}

export function equipmentOf(inv: PlayerInv): number[] {
  const list = [inv.slots[inv.selected] ?? null, inv.off?.[0] ?? null, ...inv.armor.slice(0, 4)];
  let glint = 0;
  const ids = list.map((s, i) => {
    if (!s) return 0;
    if (shines(s)) glint |= 1 << i;
    return s.id === 376 && s.ld ? 380 : s.id;
  });
  let trims = 0;
  for (let k = 3; k >= 0; k--) trims = trims * 512 + (inv.armor[k]?.tr && validTrim(inv.armor[k]!.tr, inv.armor[k]!.id) ? inv.armor[k]!.tr! : 0);
  return [...ids, glint + trims * 64];
}

export function invHash(inv: PlayerInv): number {
  let h = 2166136261 >>> 0;
  const mixStack = (s: ItemStack | null) => {
    const v = s ? (s.id * 131 + s.count * 7 + (s.dmg ?? 0) * 3 + 1 + (s.en ? enKey(s).length * 17 : 0) + (s.rc ?? 0) * 5 + (s.tr ?? 0) * 11 + (s.mp ?? 0) * 13 + (s.bd ? s.bd.reduce((a, x) => a * 31 + x.id * 7 + x.count, 1) % 1000003 : 0)) : 0;
    h ^= v;
    h = Math.imul(h, 16777619) >>> 0;
  };
  inv.slots.forEach(mixStack);
  inv.armor.forEach(mixStack);
  inv.craft.forEach(mixStack);
  mixStack(inv.cursor);
  (inv.off ?? [null]).forEach(mixStack);
  h ^= inv.selected;
  return Math.imul(h, 16777619) >>> 0;
}

export function armorPoints(inv: PlayerInv): number {
  let n = 0;
  for (const a of inv.armor) if (a) n += getItem(a.id)?.armor?.points ?? 0;
  return n;
}

export function heldStack(inv: PlayerInv): ItemStack | null {
  return inv.slots[inv.selected] ?? null;
}

const rint = (n: number) => Math.floor(Math.random() * n);

export function unbroken(s: ItemStack, amount: number, armor: boolean, rnd: (n: number) => number = rint): number {
  const u = s.en?.unbreaking ?? 0;
  if (u <= 0) return amount;
  let n = 0;
  for (let i = 0; i < amount; i++) {
    if (armor ? rnd(1000) >= 1000 * (0.4 * u / (u + 1)) : rnd(u + 1) === 0) n++;
  }
  return n;
}

export function damageHeld(inv: PlayerInv, amount = 1): boolean {
  const s = inv.slots[inv.selected];
  if (!s) return false;
  const d = getItem(s.id);
  const max = d?.tool?.durability ?? d?.durability;
  if (!max) return false;
  amount = unbroken(s, amount, false);
  if (amount <= 0) return false;
  s.dmg = (s.dmg ?? 0) + amount;
  if (s.dmg >= max) { inv.slots[inv.selected] = null; return true; }
  return false;
}

export function damageArmor(inv: PlayerInv, amount: number): void {
  for (let i = 0; i < 4; i++) {
    const a = inv.armor[i];
    if (!a) continue;
    const max = getItem(a.id)?.armor?.durability ?? 0;
    const n = unbroken(a, Math.max(1, Math.floor(amount / 4)), true);
    if (n <= 0) continue;
    a.dmg = (a.dmg ?? 0) + n;
    if (a.dmg >= max) inv.armor[i] = null;
  }
}

export function consumeHeld(inv: PlayerInv, n = 1): void {
  const s = inv.slots[inv.selected];
  if (!s) return;
  s.count -= n;
  if (s.count <= 0) inv.slots[inv.selected] = null;
}

export function allStacks(inv: PlayerInv): ItemStack[] {
  const out: ItemStack[] = [];
  for (const s of [...inv.slots, ...inv.armor, ...inv.craft, inv.cursor, ...(inv.off ?? [])]) if (s) out.push(cloneStack(s)!);
  return out;
}

export function cartoResult(map: ItemStack | null, extra: ItemStack | null): ItemStack | null {
  if (!map || !isMapItem(map.id) || map.mp === undefined || !extra) return null;
  if (extra.id === I_PAPER && map.id === I_FILLED_MAP) return { id: I_FILLED_MAP, count: 1, mp: map.mp };
  if (extra.id === I_GLASS_PANE) return { id: map.id, count: 1, mp: map.mp };
  if (extra.id === I_EMPTY_MAP) return { id: map.id, count: 2, mp: map.mp };
  return null;
}
