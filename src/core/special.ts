import { I } from './items';
import type { ItemStack } from './inventory';
import type { ShopCategory, ShopEntry } from './economy';

export interface SpecialOffer { key: string; id: number; shards: number; en?: Record<string, number> }

export const SPECIAL_OFFERS: SpecialOffer[] = [
  { key: 'amethyst_pickaxe', id: I.AMETHYST_PICKAXE, shards: 300, en: { efficiency: 5, unbreaking: 3, fortune: 3 } },
  { key: 'amethyst_axe', id: I.AMETHYST_AXE, shards: 250, en: { efficiency: 5, unbreaking: 3, sharpness: 5 } },
  { key: 'amethyst_shovel', id: I.AMETHYST_SHOVEL, shards: 200, en: { efficiency: 5, unbreaking: 3, fortune: 3 } },
  { key: 'amethyst_hoe', id: I.AMETHYST_HOE, shards: 150, en: { efficiency: 5, unbreaking: 3, fortune: 3 } },
  { key: 'amethyst_sword', id: I.AMETHYST_SWORD, shards: 300, en: { sharpness: 5, looting: 3, sweeping_edge: 3, fire_aspect: 2, unbreaking: 3 } },
  { key: 'amethyst_bucket', id: I.AMETHYST_BUCKET, shards: 200 },
];

export const SPECIAL_BY_KEY = new Map(SPECIAL_OFFERS.map((o) => [o.key, o]));

export const SHARD_EVERY_MS = 10 * 60_000;

export function specialStack(o: SpecialOffer): ItemStack {
  const st: ItemStack = { id: o.id, count: 1 };
  if (o.en) st.en = { ...o.en };
  return st;
}

export function specialPreview(key: string): ItemStack | null { const o = SPECIAL_BY_KEY.get(key); return o ? specialStack(o) : null; }

export function specialCategory(): ShopCategory {
  const items: ShopEntry[] = SPECIAL_OFFERS.map((o) => ({ key: o.key, id: o.id, count: 1, price: o.shards }));
  return { id: 'special', name: 'Special', icon: I.AMETHYST_PICKAXE, items, shards: true };
}
