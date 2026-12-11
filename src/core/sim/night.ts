import { B, CB, X, XV, blockId, isBed } from '../blocks';
import type { MobType } from './mobs';

export const SWELL_MAX = 30;
export const NB_CHARGED = 32, NB_BARE = 64, NB_DRINK = 128;
export const AWAKE_PHANTOMS = 72000;
export const SLIME_CHUNK_Y = 40;

export type Brew = 'harm' | 'poison' | 'slow' | 'weak';
export type Effect = 'poison' | 'slowness' | 'weakness' | 'hunger' | 'freezing';

export function slimeChunk(seed: number, cx: number, cz: number): boolean {
  let h = Math.imul(cx, 0x4c1906) ^ Math.imul(cz, 0x5ac0db) ^ Math.imul(cx * cx | 0, 0x4307a7) ^ Math.imul(cz * cz | 0, 0x5f24f) ^ seed ^ 0x3ad8025f;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return ((h >>> 0) % 10) === 0;
}

export const INSTRUMENTS = ['harp', 'bass', 'snare', 'hat', 'basedrum', 'bell', 'flute', 'chime', 'guitar', 'xylophone', 'iron_xylophone', 'cow_bell', 'didgeridoo', 'bit', 'banjo', 'pling'] as const;
export type Instrument = typeof INSTRUMENTS[number];

const WOODS = new Set<number>([B.OAK_PLANKS, B.SPRUCE_PLANKS, B.JUNGLE_PLANKS, B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, B.WORKBENCH, B.CHEST]);

export function instrumentFor(below: number, nameOf: (id: number) => string): Instrument {
  const id = blockId(below), key = nameOf(id);
  if (below === X(XV.BONE_BLOCK) || id === B.BONE_BLOCK) return 'xylophone';
  if (id === B.GOLD_BLOCK) return 'bell';
  if (id === B.CLAY) return 'flute';
  if (id === B.PACKED_ICE) return 'chime';
  if (key.endsWith('_wool') || id === B.WHITE_WOOL) return 'guitar';
  if (id === B.IRON_BLOCK) return 'iron_xylophone';
  if (below === X(XV.SOUL_SAND)) return 'cow_bell';
  if (key === 'pumpkin' || key === 'carved_pumpkin' || key === 'jack_o_lantern') return 'didgeridoo';
  if (id === B.EMERALD_BLOCK) return 'bit';
  if (id === B.HAY_BLOCK) return 'banjo';
  if (key === 'glowstone') return 'pling';
  if (id === B.SAND || id === B.GRAVEL || key.endsWith('concrete_powder')) return 'snare';
  if (id === B.GLASS || key.endsWith('_glass') || key === 'sea_lantern' || key === 'beacon') return 'hat';
  if (WOODS.has(id) || key.endsWith('_planks') || key.endsWith('_log') || key.endsWith('_wood') || isBed(id)) return 'bass';
  if (id === B.STONE || id === B.COBBLESTONE || id === CB.DEEPSLATE || key.endsWith('_ore') || key.includes('brick') || key === 'obsidian' || key === 'netherrack' || key.includes('stone') || key.includes('sandstone') || key.includes('quartz') || key.includes('terracotta') || key.includes('concrete')) return 'basedrum';
  return 'harp';
}

export function notePitch(n: number): number { return Math.pow(2, (n - 12) / 12); }

export function daylightPower(day: number, skyLight: number, inverted: boolean): number {
  const lit = Math.round(Math.max(0, Math.min(15, skyLight)) * Math.max(0, Math.min(1, (day - 0.15) / 0.7)));
  return inverted ? 15 - lit : lit;
}

export function nightVariant(type: MobType, biome: string, r: number, underground: 'none' | 'ice' | 'other' = 'none'): MobType {
  if (underground === 'ice') return r < 0.8 ? (type === 'hollowed' ? 'rimewalker' : type === 'rattlebone' ? 'frostbone' : type) : type;
  if (type === 'hollowed' && biome === 'desert' && r < 0.8) return 'dunehusk';
  if (underground === 'other' && (type === 'hollowed' || type === 'rattlebone')) return type;
  if (type === 'rattlebone' && (biome === 'snowy_tundra' || biome === 'ice_spikes' || biome === 'snowy_mountains') && r < 0.8) return 'frostbone';
  if (type === 'hollowed' && (biome === 'snowy_tundra' || biome === 'ice_spikes' || biome === 'snowy_mountains') && r < 0.8) return 'rimewalker';
  if (type === 'rattlebone' && (biome === 'swamp' || biome === 'mangrove_swamp') && r < 0.5) return 'mossbone';
  return type;
}

export function pickBrew(dist: number, hasSlow: boolean, hasPoison: boolean, targetHealth: number, r: number): Brew {
  if (dist >= 8 && !hasSlow) return 'slow';
  if (targetHealth >= 8 && !hasPoison) return 'poison';
  if (dist <= 3 && r < 0.25) return 'weak';
  return 'harm';
}

export function effectTicks(kind: Effect, difficulty: string): number {
  const k = difficulty === 'hard' ? 1.5 : difficulty === 'easy' ? 0.5 : 1;
  switch (kind) {
    case 'poison': return Math.round(140 * k);
    case 'slowness': return Math.round(600 * k);
    case 'weakness': return Math.round(600 * k);
    case 'hunger': return Math.round(140 * k);
    case 'freezing': return Math.round(200 * k);
  }
}
