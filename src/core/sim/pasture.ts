import type { MobType } from './mobs';
import type { BiomeId } from '../worldgen/biomes';
import { I } from '../items';
import { B } from '../blocks';

export const COW_COATS = ['temperate', 'warm', 'cold'] as const;
export const MOOSHROOM_COATS = ['red', 'brown'] as const;
export const RABBIT_COATS = ['brown', 'white', 'black', 'gold', 'salt', 'white_splotched'] as const;
export const HORSE_COATS = ['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown'] as const;
export const HORSE_MARKS = ['none', 'white', 'whitefield', 'whitedots', 'blackdots'] as const;
export const WOLF_COATS = ['pale', 'woods', 'ashen', 'black', 'chestnut', 'rusty', 'spotted', 'striped', 'snowy'] as const;
export const CAT_COATS = ['tabby', 'black', 'red', 'siamese', 'british_shorthair', 'calico', 'persian', 'ragdoll', 'white', 'jellie', 'all_black'] as const;

export const BIT_TAME = 1 << 6, BIT_CHEST = 1 << 7, BIT_SADDLE = 1 << 8, BIT_BARE = 1 << 9, COLLAR_SHIFT = 10;

const WARM = new Set<BiomeId>(['desert', 'savanna', 'badlands', 'jungle', 'mangrove_swamp', 'warm_ocean', 'tower_karst']);
const COLD = new Set<BiomeId>(['snowy_mountains', 'snowy_tundra', 'ice_spikes', 'taiga', 'old_growth_taiga']);
const SNOWY = new Set<BiomeId>(['snowy_mountains', 'snowy_tundra', 'ice_spikes']);

export function isWarmBiome(b: BiomeId): boolean { return WARM.has(b); }

export function pickVariant(type: MobType, b: BiomeId | null, r: () => number): number {
  const pick = (n: number) => Math.floor(r() * n);
  switch (type) {
    case 'loamhide': return b && WARM.has(b) ? 1 : b && COLD.has(b) ? 2 : 0;
    case 'sporehide': return r() < 0.06 ? 1 : 0;
    case 'thistlekit': {
      if (b === 'desert' || b === 'badlands') return 3;
      if (b && SNOWY.has(b)) return r() < 0.8 ? 1 : 5;
      const roll = r();
      return roll < 0.5 ? 0 : roll < 0.75 ? 4 : roll < 0.9 ? 2 : 5;
    }
    case 'windmane': return pick(HORSE_COATS.length) + pick(HORSE_MARKS.length) * HORSE_COATS.length;
    case 'greyfang': {
      if (b === 'forest' || b === 'birch_forest' || b === 'dark_forest' || b === 'dappled_forest') return 1;
      if (b === 'old_growth_taiga') return r() < 0.5 ? 3 : 4;
      if (b && SNOWY.has(b)) return r() < 0.5 ? 8 : 2;
      if (b === 'jungle' || b === 'tower_karst') return 5;
      if (b === 'savanna') return 6;
      if (b === 'badlands') return 7;
      return 0;
    }
    case 'hearthpaw': return pick(CAT_COATS.length - 1);
    case 'spitwool': return pick(4);
    default: return 0;
  }
}

export function pastureTexture(type: MobType, variant: number, tame: boolean, angry: boolean, bare: boolean): string | null {
  switch (type) {
    case 'loamhide': return `cow_${COW_COATS[variant] ?? 'temperate'}`;
    case 'sporehide': return `mooshroom_${MOOSHROOM_COATS[variant] ?? 'red'}`;
    case 'thistlekit': return `rabbit_${RABBIT_COATS[variant] ?? 'brown'}`;
    case 'windmane': return `horse_${HORSE_COATS[variant % HORSE_COATS.length] ?? 'brown'}`;
    case 'longear': return 'donkey';
    case 'packtrot': return 'mule';
    case 'greyfang': { const c = WOLF_COATS[variant] ?? 'pale'; const base = c === 'pale' ? 'wolf' : `wolf_${c}`; return `${base}${tame ? '_tame' : angry ? '_angry' : ''}`; }
    case 'hearthpaw': return `cat_${CAT_COATS[variant] ?? 'tabby'}`;
    case 'junglepaw': return 'ocelot';
    case 'ironward': return 'iron_golem';
    case 'frostward': return bare ? 'snow_golem' : 'snow_golem';
    case 'spitwool': return `llama_${['creamy', 'white', 'brown', 'gray'][variant & 3]}`;
    case 'dunestrider': return 'camel';
    default: return null;
  }
}

export function horseMarking(variant: number): string | null {
  const m = HORSE_MARKS[Math.floor(variant / HORSE_COATS.length)] ?? 'none';
  return m === 'none' ? null : `horse_markings_${m}`;
}

export interface EquineStats { hp: number; spd: number; jmp: number; }

export function rollEquine(type: MobType, r: () => number): EquineStats {
  if (type === 'windmane') {
    const hp = 15 + Math.floor(r() * 8) + Math.floor(r() * 9);
    const spd = 4.7 + (r() + r() + r()) / 3 * 9.5;
    const jmp = 7 + (r() + r() + r()) / 3 * 6;
    return { hp, spd, jmp };
  }
  if (type === 'spitwool') return { hp: 15 + 3 * Math.floor(r() * 6), spd: 6, jmp: 8.2 };
  if (type === 'dunestrider') return { hp: 32, spd: 8.6, jmp: 8.2 };
  return { hp: 15 + Math.floor(r() * 8) + Math.floor(r() * 9), spd: 7.4, jmp: 8.2 };
}

export function foalStats(a: EquineStats, b: EquineStats, child: MobType, r: () => number): EquineStats {
  const fresh = rollEquine(child, r);
  const mix = (x: number, y: number, z: number) => (x + y + z) / 3;
  return { hp: Math.round(mix(a.hp, b.hp, fresh.hp)), spd: mix(a.spd, b.spd, fresh.spd), jmp: child === 'windmane' ? mix(a.jmp, b.jmp, fresh.jmp) : fresh.jmp };
}

export function jumpHeight(v: number): number { return (v * v) / (2 * 28); }

export function foalType(a: MobType, b: MobType): MobType | null {
  if (a === b && (a === 'windmane' || a === 'longear' || a === 'spitwool' || a === 'dunestrider')) return a;
  if ((a === 'windmane' && b === 'longear') || (a === 'longear' && b === 'windmane')) return 'packtrot';
  return null;
}

export const HORSE_FOOD: Record<number, { heal: number; temper: number; grow: number; love?: boolean }> = {
  [I.SUGAR]: { heal: 1, temper: 3, grow: 600 },
  [I.WHEAT]: { heal: 2, temper: 3, grow: 400 },
  [I.APPLE]: { heal: 3, temper: 3, grow: 1200 },
  [I.GOLDEN_CARROT]: { heal: 4, temper: 5, grow: 1200, love: true },
  [I.GOLDEN_APPLE]: { heal: 10, temper: 10, grow: 4800, love: true },
  [B.HAY_BLOCK]: { heal: 20, temper: 0, grow: 3600 },
};

export const LLAMA_FOOD: Record<number, { heal: number; temper: number; grow: number; love?: boolean }> = {
  [I.WHEAT]: { heal: 2, temper: 10, grow: 200 },
  [B.HAY_BLOCK]: { heal: 10, temper: 6, grow: 1800, love: true },
};
export const CAMEL_FOOD: Record<number, { heal: number; temper: number; grow: number; love?: boolean }> = {
  [B.CACTUS]: { heal: 2, temper: 0, grow: 1200, love: true },
};
export function equineFood(type: MobType, id: number): { heal: number; temper: number; grow: number; love?: boolean } | undefined {
  return type === 'spitwool' ? LLAMA_FOOD[id] : type === 'dunestrider' ? CAMEL_FOOD[id] : HORSE_FOOD[id];
}
export const BIT_GEAR = 1 << 14;

export const WOLF_FOOD = new Set<number>([I.RAW_PORK, I.COOKED_PORK, I.RAW_MUTTON, I.COOKED_MUTTON, I.RAW_POULTRY, I.COOKED_POULTRY, I.RAW_BEEF, I.STEAK, I.RAW_RABBIT, I.COOKED_RABBIT, I.ROTTEN_FLESH]);
export const WOLF_HEAL: Record<number, number> = { [I.RAW_PORK]: 3, [I.COOKED_PORK]: 8, [I.RAW_MUTTON]: 2, [I.COOKED_MUTTON]: 6, [I.RAW_POULTRY]: 2, [I.COOKED_POULTRY]: 6, [I.RAW_BEEF]: 3, [I.STEAK]: 8, [I.RAW_RABBIT]: 3, [I.COOKED_RABBIT]: 5, [I.ROTTEN_FLESH]: 4 };

export const PREY: Partial<Record<MobType, MobType[]>> = { greyfang: ['woolhorn', 'thistlekit'], junglepaw: ['fernhen'] };

export const DEFAULT_COLLAR = 14;

export interface PastureTag {
  v?: number; o?: string; on?: string; t?: 1; s?: 1; tp?: number; hp?: number; sp?: number; jp?: number; c?: 1; sd?: 1; cl?: number; tr?: 1; b?: 1; bare?: 1; baby?: number;
  pack?: ({ id: number; count: number } | null)[];
  dc?: number; ar?: number; oa?: number; pp?: 1; tl?: string[]; hv?: [number, number, number]; lk?: number; hd?: { id: number; count: number }; li?: string; sc?: number; kn?: [number, number, number];
}
