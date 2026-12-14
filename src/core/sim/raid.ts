import type { MobType } from './mobs';
import type { DyeColor } from '../blocks';
import { COLORS } from '../blocks';
import { I, toolId, sherdItem, sherdIndex, ITEM_BY_KEY } from '../items';

export const BAD_OMEN_TICKS = 120000, RAID_OMEN_TICKS = 600, HERO_TICKS = 48000;
export const RAID_RADIUS = 96, RAID_SPAWN_MIN = 28, RAID_SPAWN_MAX = 44, RAID_LIFE = 48000, RAID_WAVE_GAP = 300, RAID_IDLE_LIMIT = 2400;
export const OUTPOST_RANGE = 48, OUTPOST_CAP = 6, PATROL_EVERY = 12000, PATROL_AFTER = 120000;
export const VEX_LIFE_MIN = 600, VEX_LIFE_MAX = 2380, FANG_DAMAGE = 6, SPELL_EVERY = 200, VEX_CAP = 8;
export const RAVAGER_ROAR = 40, RAVAGER_STUN = 40;

export const IB_CAPTAIN = 1, IB_SPELL = 2, IB_CELEBRATE = 4, IB_CHARGED = 8, IB_RIDDEN = 16, IB_ROAR = 32, IB_STUN = 64;

export function wavesFor(difficulty: string): number { return difficulty === 'easy' ? 3 : difficulty === 'hard' ? 7 : 5; }

const TABLE: [MobType, number[]][] = [
  ['bolthand', [0, 4, 3, 3, 4, 4, 4, 2]],
  ['cleaver', [0, 0, 2, 0, 1, 4, 2, 5]],
  ['fangcaller', [0, 0, 0, 0, 1, 1, 0, 2]],
  ['mirehag', [0, 0, 0, 0, 3, 0, 0, 1]],
  ['gorehorn', [0, 0, 0, 1, 0, 1, 0, 2]],
];

export interface WaveSpawn { type: MobType; rider?: MobType; }

export function waveSpawns(wave: number, difficulty: string, bonus: boolean, r: () => number): WaveSpawn[] {
  const out: WaveSpawn[] = [];
  const idx = Math.min(7, Math.max(1, wave));
  for (const [t, counts] of TABLE) {
    let n = counts[idx] ?? 0;
    if (t === 'bolthand' || t === 'cleaver') {
      if (difficulty === 'normal' && wave > 1) n += Math.floor(r() * 2);
      else if (difficulty === 'hard') n += Math.floor(r() * 3);
      else if (difficulty === 'easy' && t === 'cleaver' && wave > 2) n += Math.floor(r() * 2) - 1;
      if (bonus) n += 1;
    }
    if (t === 'mirehag' && difficulty === 'easy') n = Math.min(n, 1);
    for (let i = 0; i < Math.max(0, n); i++) out.push({ type: t });
  }
  let rodeAt = 0;
  for (const s of out) if (s.type === 'gorehorn') {
    rodeAt++;
    if (wave >= 7 && rodeAt === 1) s.rider = 'fangcaller';
    else if (wave >= 5) s.rider = 'cleaver';
    else s.rider = 'bolthand';
  }
  return out;
}

export function encodeRaid(state: 0 | 1 | 2, wave: number, waves: number, frac: number): number {
  const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
  return 1 + pct + 128 * ((wave & 15) + 16 * ((waves & 15) + 16 * state));
}

export function decodeRaid(n: number): { state: number; wave: number; waves: number; frac: number } | null {
  if (!n || n < 1) return null;
  const v = n - 1, pct = v % 128, rest = Math.floor(v / 128);
  return { frac: pct / 100, wave: rest % 16, waves: Math.floor(rest / 16) % 16, state: Math.floor(rest / 256) };
}

export function raidTitle(r: { state: number; wave: number; waves: number }): string {
  if (r.state === 1) return 'Raid - Victory';
  if (r.state === 2) return 'Raid - Defeat';
  return r.wave > 0 ? `Raid - Wave ${r.wave} of ${r.waves}` : 'Raid';
}

export function heroCost(count: number, level: number): number {
  if (level <= 0) return count;
  const off = Math.max(1, Math.floor(count * (0.3 + 0.0625 * (level - 1))));
  return Math.max(1, count - off);
}

export interface BannerPattern { key: string; name: string; item?: number; }
export const BANNER_PATTERNS: BannerPattern[] = [
  { key: 'stripe_bottom', name: 'Base' }, { key: 'stripe_top', name: 'Chief' }, { key: 'stripe_left', name: 'Pale Dexter' }, { key: 'stripe_right', name: 'Pale Sinister' },
  { key: 'stripe_center', name: 'Pale' }, { key: 'stripe_middle', name: 'Fess' }, { key: 'stripe_downright', name: 'Bend' }, { key: 'stripe_downleft', name: 'Bend Sinister' },
  { key: 'small_stripes', name: 'Paly' }, { key: 'cross', name: 'Saltire' }, { key: 'straight_cross', name: 'Cross' }, { key: 'triangle_bottom', name: 'Chevron' },
  { key: 'triangle_top', name: 'Inverted Chevron' }, { key: 'triangles_bottom', name: 'Base Indented' }, { key: 'triangles_top', name: 'Chief Indented' }, { key: 'diagonal_left', name: 'Per Bend Sinister' },
  { key: 'diagonal_right', name: 'Per Bend' }, { key: 'diagonal_up_left', name: 'Per Bend Inverted' }, { key: 'diagonal_up_right', name: 'Per Bend Sinister Inverted' }, { key: 'half_vertical', name: 'Per Pale' },
  { key: 'half_vertical_right', name: 'Per Pale Inverted' }, { key: 'half_horizontal', name: 'Per Fess' }, { key: 'half_horizontal_bottom', name: 'Per Fess Inverted' }, { key: 'square_bottom_left', name: 'Base Dexter Canton' },
  { key: 'square_bottom_right', name: 'Base Sinister Canton' }, { key: 'square_top_left', name: 'Chief Dexter Canton' }, { key: 'square_top_right', name: 'Chief Sinister Canton' }, { key: 'circle', name: 'Roundel' },
  { key: 'rhombus', name: 'Lozenge' }, { key: 'border', name: 'Bordure' }, { key: 'gradient', name: 'Gradient' }, { key: 'gradient_up', name: 'Base Gradient' },
  { key: 'flower', name: 'Flower Charge', item: 985 }, { key: 'skull', name: 'Skull Charge', item: 986 }, { key: 'globe', name: 'Globe', item: 987 },
];
export const PATTERN_INDEX = new Map(BANNER_PATTERNS.map((p, i) => [p.key, i + 1]));
export const BANNER_LAYERS = 6;
export const bannerLayer = (pattern: string, color: DyeColor): number => ((PATTERN_INDEX.get(pattern) ?? 1) << 4) | COLORS.indexOf(color);
export const layerPattern = (n: number): BannerPattern | undefined => BANNER_PATTERNS[(n >> 4) - 1];
export const layerColor = (n: number): DyeColor => COLORS[n & 15];

export const OMINOUS_LAYERS: number[] = [
  bannerLayer('rhombus', 'cyan'), bannerLayer('stripe_bottom', 'light_gray'), bannerLayer('stripe_center', 'gray'), bannerLayer('border', 'light_gray'),
  bannerLayer('stripe_middle', 'black'), bannerLayer('half_horizontal', 'light_gray'), bannerLayer('circle', 'light_gray'), bannerLayer('border', 'black'),
];

export const SHERDS = ['angler', 'archer', 'arms_up', 'blade', 'brewer', 'explorer', 'miner', 'mourner', 'plenty', 'prize', 'shelter', 'skull', 'snort',
  'burn', 'danger', 'flow', 'friend', 'guster', 'heart', 'heartbreak', 'howl', 'scrape', 'sheaf'] as const;
export type Sherd = typeof SHERDS[number];
export const SHERD_BASE = 972;
export { sherdItem, sherdIndex, SHERD2_BASE } from '../items';
export const sherdId = (s: Sherd): number => sherdItem(SHERDS.indexOf(s) + 1);
export const isSherd = (id: number): boolean => sherdIndex(id) > 0;
export const sherdOf = (id: number): Sherd | null => (isSherd(id) ? SHERDS[sherdIndex(id) - 1] : null);
export const POT_SIDES = 4;

export type DigSite = 'pyramid' | 'well' | 'ruin_warm' | 'ruin_cold' | 'trail_common' | 'trail_rare';
export const DIG_SITES: DigSite[] = ['pyramid', 'well', 'ruin_warm', 'ruin_cold', 'trail_common', 'trail_rare'];
const byKey = (k: string): number => ITEM_BY_KEY.get(k)?.id ?? 0;
type Loot = [number, number];
export const DIG_LOOT: Record<DigSite, Loot[]> = {
  pyramid: [[sherdId('archer'), 1], [sherdId('miner'), 1], [sherdId('prize'), 1], [sherdId('skull'), 1], [I.EMERALD, 1], [I.GUNPOWDER, 1], [207, 1], [I.AETHERITE, 1]],
  well: [[sherdId('arms_up'), 2], [sherdId('brewer'), 2], [I.BRICK, 1], [I.EMERALD, 1], [I.STICK, 1]],
  ruin_warm: [[sherdId('angler'), 1], [sherdId('shelter'), 1], [sherdId('snort'), 1], [1361, 1], [toolId(2, 1), 1], [I.EMERALD, 2], [I.WHEAT, 2], [toolId(0, 4), 2], [I.COAL, 2], [I.GOLD_NUGGET, 2]],
  ruin_cold: [[sherdId('blade'), 1], [sherdId('explorer'), 1], [sherdId('mourner'), 1], [sherdId('plenty'), 1], [toolId(2, 1), 1], [I.EMERALD, 2], [I.WHEAT, 2], [toolId(0, 4), 2], [I.COAL, 2], [I.GOLD_NUGGET, 2]],
  trail_common: ([['emerald', 2], ['wheat', 2], ['wooden_hoe', 2], ['clay', 2], ['brick', 2], ['yellow_dye', 2], ['blue_dye', 2], ['light_blue_dye', 2], ['white_dye', 2], ['orange_dye', 2], ['red_candle', 2], ['green_candle', 2], ['purple_candle', 2], ['brown_candle', 2],
    ['magenta_stained_glass_pane', 1], ['pink_stained_glass_pane', 1], ['blue_stained_glass_pane', 1], ['light_blue_stained_glass_pane', 1], ['red_stained_glass_pane', 1], ['yellow_stained_glass_pane', 1], ['purple_stained_glass_pane', 1],
    ['spruce_hanging_sign', 1], ['oak_hanging_sign', 1], ['gold_nugget', 1], ['coal', 1], ['wheat_seeds', 1], ['beetroot_seeds', 1], ['dead_bush', 1], ['flower_pot', 1], ['string', 1], ['lead', 1]] as [string, number][]).map(([k, w]): Loot => [byKey(k), w]),
  trail_rare: [[sherdId('burn'), 1], [sherdId('danger'), 1], [sherdId('friend'), 1], [sherdId('heart'), 1], [sherdId('heartbreak'), 1], [sherdId('howl'), 1], [sherdId('sheaf'), 1],
    ...(['wayfinder', 'raiser', 'shaper', 'host'].map((t): Loot => [byKey(`${t}_armor_trim_smithing_template`), 1])), [byKey('music_disc_dustline'), 1]],
};
export function digLoot(site: DigSite, roll: number): number {
  const t = DIG_LOOT[site];
  let total = 0;
  for (const [, w] of t) total += w;
  let x = roll * total;
  for (const [id, w] of t) { x -= w; if (x < 0) return id; }
  return t[t.length - 1][0];
}
export const BRUSH_STROKES = 10, BRUSH_GAP = 10, BRUSH_RESET = 40;
export function dustStage(n: number): number { return n <= 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3; }

export const CANDLE_LIT = 4;
export const candleCount = (meta: number): number => (meta & 3) + 1;

export function illagerTexture(type: MobType, bits: number): string | null {
  switch (type) {
    case 'bolthand': return 'pillager';
    case 'cleaver': return 'vindicator';
    case 'fangcaller': return 'evoker';
    case 'hexling': return bits & IB_CHARGED ? 'vex_charging' : 'vex';
    case 'gorehorn': return 'ravager';
    default: return null;
  }
}
