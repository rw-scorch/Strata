import type { ItemStack } from './inventory';
import { I, dyeId } from './items';
import { COLORS } from './blocks';
import { BANNER_PATTERNS, BANNER_LAYERS, PATTERN_INDEX } from './sim/raid';

export function isPlainBanner(s: ItemStack | null): boolean { return !!s && s.id >= I.BANNER_BASE && s.id < I.BANNER_BASE + 16; }
export function dyeColorOf(id: number): number { return COLORS.findIndex((c) => dyeId(c) === id); }

export function loomPatterns(banner: ItemStack | null, dye: ItemStack | null, pattern: ItemStack | null): string[] {
  if (!isPlainBanner(banner) || !dye || dyeColorOf(dye.id) < 0 || (banner!.bp?.length ?? 0) >= BANNER_LAYERS) return [];
  if (pattern) { const p = BANNER_PATTERNS.find((b) => b.item === pattern.id); return p ? [p.key] : []; }
  return BANNER_PATTERNS.filter((b) => !b.item).map((b) => b.key);
}

export function loomResult(banner: ItemStack | null, dye: ItemStack | null, pattern: ItemStack | null, key: string): ItemStack | null {
  if (!loomPatterns(banner, dye, pattern).includes(key)) return null;
  const idx = PATTERN_INDEX.get(key);
  if (!idx) return null;
  const out: ItemStack = { id: banner!.id, count: 1, bp: [...(banner!.bp ?? []), (idx << 4) | dyeColorOf(dye!.id)] };
  if (banner!.nm) out.nm = banner!.nm;
  return out;
}
