import { B, BLOCKS } from '../blocks';

export interface Archetype { k: string; name: string; bounce: number; friction: number; drag: number; kb: number; floats: boolean; hot?: boolean; boom?: boolean; cold?: boolean; }

const A = (k: string, name: string, bounce: number, friction: number, drag: number, kb: number, floats: boolean, extra: Partial<Archetype> = {}): Archetype => ({ k, name, bounce, friction, drag, kb, floats, ...extra });

export const ARCHETYPES: Record<string, Archetype> = {
  bouncy: A('bouncy', 'Bouncy', 0.9, 0.3, 0.01, 2, true),
  light: A('light', 'Light', 1, 0.3, 1.8, 2.2, true),
  regular: A('regular', 'Regular', 0.5, 0.3, 0.1, 1, true),
  slow_bouncy: A('slow_bouncy', 'Slow Bouncy', 0.6, 0.3, 0.05, 0.6, false),
  slow_flat: A('slow_flat', 'Slow Flat', 0.4, 0.4, 0.1, 0.4, false),
  fast_flat: A('fast_flat', 'Fast Flat', 0.5, 0.2, 0.01, 1.4, false),
  fast_sliding: A('fast_sliding', 'Fast Sliding', 0.1, 0.05, 0.01, 1.6, false),
  slow_sliding: A('slow_sliding', 'Slow Sliding', 0.1, 0.05, 0.01, 0.7, false),
  high_resistance: A('high_resistance', 'High Resistance', 0.2, 1, 0.01, 0.15, false),
  sticky: A('sticky', 'Sticky', 0, 2, 0.01, 1.4, false),
  explosive: A('explosive', 'Explosive', 0.5, 0.3, 0.3, 1, true, { boom: true }),
  hot: A('hot', 'Hot', 0.5, 0.3, 0.1, 1, true, { hot: true }),
  cold: A('cold', 'Cold', 0.1, 0.05, 0.01, 1.6, false, { cold: true }),
};

const cache = new Map<number, Archetype | null>();

export function archetypeOf(id: number): Archetype | null {
  if (cache.has(id)) return cache.get(id)!;
  const r = classify(id);
  cache.set(id, r);
  return r;
}

function classify(id: number): Archetype | null {
  const d = BLOCKS[id];
  if (!d || id === 0) return null;
  const k = d.key;
  if (id === B.TNT) return ARCHETYPES.explosive;
  if (id === B.MAGMA_BLOCK) return ARCHETYPES.hot;
  if (k === 'honey_block' || k === 'honeycomb_block') return ARCHETYPES.sticky;
  if (k === 'blue_ice') return ARCHETYPES.cold;
  if (/^(ice|packed_ice|snow_block|packed_ice_bricks|chiseled_packed_ice|snow_bricks)$/.test(k)) return ARCHETYPES.fast_sliding;
  if (/^(calcite|polished_calcite|polished_calcite_bricks)$/.test(k)) return ARCHETYPES.slow_bouncy;
  const b = d;
  if (!b.solid || !b.opaque || (b.render && b.render !== 'cube') || b.interactive || b.fluid || /chest|barrel|furnace|shulker|spawner|command|beacon|bed/.test(k)) return null;
  if (/^soul_(sand|soil)$/.test(k)) return ARCHETYPES.high_resistance;
  if (/(^|_)wool$/.test(k)) return ARCHETYPES.light;
  if (/^(ice|packed_ice|blue_ice|snow_block|snow)$/.test(k)) return ARCHETYPES.fast_sliding;
  if (/mushroom_block|mushroom_stem|^mycelium$|wart_block$|^shroomlight$/.test(k)) return ARCHETYPES.slow_sliding;
  if (/^(iron|gold|copper|cinderite|netherite|aetherite|diamond|emerald|lapis|redstone|amethyst)_block$|^raw_\w+_block$|^ancient_debris$|cut_copper|copper_bulb|copper_lamp|chiseled_copper|^starshard_block$/.test(k)) return ARCHETYPES.slow_flat;
  if (/coral|sponge|kelp|^moss_block$|pumpkin|melon|froglight|resin|hay_block|dried_kelp/.test(k)) return ARCHETYPES.fast_flat;
  if (/_planks$|_log$|_wood$|_stem$|_hyphae$|bamboo_block|bamboo_mosaic/.test(k)) return ARCHETYPES.bouncy;
  if (/^(dirt|grass|snowy_grass|coarse_dirt|rooted_dirt|podzol|mud|packed_mud|clay|coal_block|bone_block|sand|red_sand|gravel|suspicious_sand|farmland)$|concrete_powder/.test(k)) return ARCHETYPES.regular;
  if (/stone|cobble|deepslate|_ore$|brick|terracotta|concrete$|purpur|quartz|granite|diorite|andesite|tuff|calcite|basalt|blackstone|obsidian|sulfur|cinnabar|prismarine|netherrack|dripstone|bedrock|sculk$/.test(k)) return ARCHETYPES.slow_bouncy;
  return null;
}

export const CUBE_GROW_TICKS = 24000;
export const CUBE_FUSE = 120;
