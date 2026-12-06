import { I, getItem } from './items';
import { B, CB, NB, XB, XV } from './blocks';
import type { ItemStack } from './inventory';
import { TRIM_PATTERNS, TRIM_MATERIALS, TEMPLATE_BASE, TRIM_RAMPS, TRIM_TEXT, PATTERN_NAMES, MATERIAL_NAMES, type TrimPattern } from './trimData';

export * from './trimData';

export const TRIM_ITEMS: (number | null)[] = [I.QUARTZ, I.IRON_INGOT, I.CINDERITE_INGOT, I.REDSTONE, I.COPPER_INGOT, I.GOLD_INGOT, I.EMERALD, I.AETHERITE, I.LAPIS, null, null];
export const TEMPLATE_IDS: number[] = TRIM_PATTERNS.map((_, i) => TEMPLATE_BASE + i);

export function templateId(p: TrimPattern | number): number { return TEMPLATE_BASE + (typeof p === 'number' ? p : TRIM_PATTERNS.indexOf(p)); }
export function templatePattern(id: number): number { const i = id - TEMPLATE_BASE; return i >= 0 && i < TRIM_PATTERNS.length ? i : -1; }
export function isTrimTemplate(id: number): boolean { return templatePattern(id) >= 0; }
export function trimMaterialOf(id: number): number { return id > 0 ? TRIM_ITEMS.indexOf(id) : -1; }

export function trimCode(p: number, m: number): number { return p * 16 + m + 1; }
export function trimOf(st: { tr?: number } | null | undefined): { p: number; m: number } | null { return decodeTrim(st?.tr ?? 0); }
export function decodeTrim(code: number): { p: number; m: number } | null {
  if (!Number.isInteger(code) || code <= 0) return null;
  const p = Math.floor((code - 1) / 16), m = (code - 1) % 16;
  return p < TRIM_PATTERNS.length && m < TRIM_MATERIALS.length ? { p, m } : null;
}
export function validTrim(code: unknown, id: number): boolean { return typeof code === 'number' && !!decodeTrim(code) && !!getItem(id)?.armor; }

const SAME: Record<number, number> = { 1: 1, 2: 5, 3: 7, 4: 2 };
export function armorMaterialIndex(id: number): number { return id >= 330 && id < 350 ? Math.floor((id - 330) / 4) : -1; }
export function trimDarker(armorId: number, m: number): boolean { return SAME[armorMaterialIndex(armorId)] === m; }

export function trimRGB(m: number, gray: number, darker = false): [number, number, number] {
  const [hi, lo] = TRIM_RAMPS[m] ?? TRIM_RAMPS[0];
  const t = Math.max(0, Math.min(1, gray / 224)) * (darker ? 0.78 : 1);
  const ch = (sh: number) => { const a = (hi >> sh) & 255, b = (lo >> sh) & 255; return Math.round(b + (a - b) * t); };
  return [ch(16), ch(8), ch(0)];
}

export function trimResult(template: ItemStack | null, base: ItemStack | null, add: ItemStack | null): ItemStack | null {
  if (!template || !base || !add) return null;
  const p = templatePattern(template.id), m = trimMaterialOf(add.id);
  if (p < 0 || m < 0 || !getItem(base.id)?.armor) return null;
  const code = trimCode(p, m);
  if (base.tr === code) return null;
  return { ...base, count: 1, tr: code, en: base.en ? { ...base.en } : undefined };
}

export function trimLines(st: ItemStack): { text: string; color: string }[] {
  const t = trimOf(st);
  if (!t) return [];
  const c = TRIM_TEXT[t.m];
  return [{ text: 'Upgrade:', color: '#aaaaaa' }, { text: ` ${PATTERN_NAMES[t.p]} Armor Trim`, color: c }, { text: ` ${MATERIAL_NAMES[t.m]} Material`, color: c }];
}

export const TEMPLATE_COPY: number[] = [
  B.COBBLESTONE, B.SANDSTONE, B.COBBLESTONE, B.MOSSY_COBBLESTONE, CB.COBBLED_DEEPSLATE, CB.END_STONE, B.COBBLESTONE, NB.PRISMARINE, XB + XV.BLACKSTONE,
  XB + XV.NETHERRACK, CB.PURPUR_BLOCK, B.TERRACOTTA, B.TERRACOTTA, CB.COBBLED_DEEPSLATE, B.TERRACOTTA, B.TERRACOTTA, I.BREEZE_ROD, B.COPPER_BLOCK,
];

export const TRIM_SOURCES: Record<TrimPattern, string> = {
  sentry: 'Pillager Outposts', dune: 'Desert Pyramids', coast: 'Shipwrecks', wild: 'Jungle Temples', ward: 'Dungeons', eye: 'Strongholds',
  vex: 'Pillager Outposts', tide: 'Ocean Ruins', snout: 'Bastion Remnants', rib: 'Nether Fortresses', spire: 'End Cities', wayfinder: 'Ocean Ruins',
  shaper: 'Ocean Ruins', silence: 'Dungeons', raiser: 'Ocean Ruins', host: 'Ocean Ruins', flow: 'Trial Chamber Vaults', bolt: 'Trial Chamber Vaults',
};

function stackHash(items: (ItemStack | null)[], salt: number): number {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < items.length; i++) {
    const s = items[i];
    h = Math.imul(h ^ (s ? s.id * 97 + s.count * 13 + i : i * 7 + 5), 16777619) >>> 0;
  }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return h >>> 0;
}

export function addTemplates(items: (ItemStack | null)[], odds: [TrimPattern | TrimPattern[], number][], salt = 0x7e1a): (ItemStack | null)[] {
  let k = 0;
  for (const [pat, chance] of odds) {
    const h = stackHash(items, salt + k++ * 0x9e37);
    if (h / 4294967296 >= chance) continue;
    const list = Array.isArray(pat) ? pat : [pat];
    const id = templateId(list[(h >>> 8) % list.length]);
    const free = items.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
    if (free.length) items[free[(h >>> 4) % free.length]] = { id, count: 1 };
  }
  return items;
}
