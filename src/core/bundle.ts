import { I, getItem } from './items';
import { COLORS, isShulker, type DyeColor } from './blocks';
import type { ItemStack } from './inventory';

export const BUNDLE_MAX = 64;
export const BUNDLE_COLORS = COLORS;

export function bundleId(c?: DyeColor): number { return c ? I.BUNDLE + 1 + COLORS.indexOf(c) : I.BUNDLE; }
export function isBundle(id: number): boolean { return id >= I.BUNDLE && id <= I.BUNDLE + 16; }

function maxOf(id: number): number { return getItem(id)?.maxStack ?? 64; }

export function unitWeight(s: ItemStack): number { return isBundle(s.id) ? 4 + bundleWeight(s) : 64 / maxOf(s.id); }
export function bundleWeight(b: ItemStack): number { return (b.bd ?? []).reduce((w, s) => w + unitWeight(s) * s.count, 0); }

export function canBundle(s: ItemStack): boolean { return !isShulker(s.id) && !s.box; }

function same(a: ItemStack, b: ItemStack): boolean {
  if (a.id !== b.id || maxOf(a.id) === 1 || a.bd || b.bd) return false;
  return JSON.stringify({ ...a, count: 0 }) === JSON.stringify({ ...b, count: 0 });
}

export function bundleInsert(b: ItemStack, s: ItemStack): number {
  if (!isBundle(b.id) || b === s || !canBundle(s) || s.count <= 0) return 0;
  const per = unitWeight(s), room = BUNDLE_MAX - bundleWeight(b);
  const n = Math.min(s.count, Math.floor(room / per + 1e-9));
  if (n <= 0) return 0;
  const list = (b.bd ??= []);
  const at = list.findIndex((x) => same(x, s));
  const merged: ItemStack = at >= 0 ? { ...list[at], count: list[at].count + n } : { ...JSON.parse(JSON.stringify(s)), count: n };
  if (at >= 0) list.splice(at, 1);
  list.unshift(merged);
  return n;
}

export function bundleTake(b: ItemStack): ItemStack | null {
  const out = b.bd?.shift() ?? null;
  if (b.bd && !b.bd.length) delete b.bd;
  return out;
}

export function validBundle(list: unknown, check: (s: unknown) => boolean): boolean {
  if (!Array.isArray(list) || list.length === 0 || list.length > 64) return false;
  if (!list.every((s) => check(s) && canBundle(s as ItemStack))) return false;
  return bundleWeight({ id: I.BUNDLE, count: 1, bd: list as ItemStack[] }) <= BUNDLE_MAX + 1e-9;
}
