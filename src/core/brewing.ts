import { I } from './items';
import { B, NB } from './blocks';

export type FxKey = 'speed' | 'slowness' | 'haste' | 'jump_boost' | 'strength' | 'weakness' | 'resistance' | 'regeneration' | 'poison'
  | 'instant_health' | 'instant_damage' | 'night_vision' | 'invisibility' | 'fire_resistance' | 'water_breathing' | 'slow_falling'
  | 'freezing' | 'wind_charged' | 'weaving' | 'oozing' | 'infested';
export type Fx = [FxKey, number, number];

export const BREW_TIME = 400;
export const FUEL_PER_POWDER = 20;
export const LINGER_SCALE = 0.25;
export const ARROW_SCALE = 0.125;
export const WATER_COLOR = 0x385dc6;

export const FX_COLOR: Record<FxKey, number> = {
  speed: 0x33ebff, slowness: 0x8bafe0, haste: 0xd9c043, jump_boost: 0xfdff84, strength: 0xffc700, weakness: 0x484d48, resistance: 0x9146f0,
  regeneration: 0xcd5cab, poison: 0x87a363, instant_health: 0xf82423, instant_damage: 0xa9656a, night_vision: 0xc2ff66, invisibility: 0xf6f6f6,
  fire_resistance: 0xff9900, water_breathing: 0x98dac0, slow_falling: 0xf3cfb9, freezing: 0xa2d8f2, wind_charged: 0xbdc9ff, weaving: 0x78695a,
  oozing: 0x99ffa3, infested: 0x8c9b8c,
};

const FX_NAME: Record<FxKey, string> = {
  speed: 'Speed', slowness: 'Slowness', haste: 'Haste', jump_boost: 'Jump Boost', strength: 'Strength', weakness: 'Weakness', resistance: 'Resistance',
  regeneration: 'Regeneration', poison: 'Poison', instant_health: 'Instant Health', instant_damage: 'Instant Damage', night_vision: 'Night Vision',
  invisibility: 'Invisibility', fire_resistance: 'Fire Resistance', water_breathing: 'Water Breathing', slow_falling: 'Slow Falling', freezing: 'Freezing',
  wind_charged: 'Wind Charged', weaving: 'Weaving', oozing: 'Oozing', infested: 'Infested',
};
export const HARMFUL = new Set<FxKey>(['slowness', 'weakness', 'poison', 'instant_damage', 'freezing', 'wind_charged', 'weaving', 'oozing', 'infested']);
export const INSTANT = new Set<FxKey>(['instant_health', 'instant_damage']);
export function fxName(k: FxKey): string { return FX_NAME[k]; }

export interface PotionDef { key: string; title: string; fx: Fx[] }

const P = (key: string, title: string, fx: Fx[] = []): PotionDef => ({ key, title, fx });
export const POTIONS: PotionDef[] = [
  P('water', ''), P('awkward', 'Awkward'), P('mundane', 'Mundane'), P('thick', 'Thick'),
  P('night_vision', 'Night Vision', [['night_vision', 3600, 0]]), P('long_night_vision', 'Night Vision', [['night_vision', 9600, 0]]),
  P('invisibility', 'Invisibility', [['invisibility', 3600, 0]]), P('long_invisibility', 'Invisibility', [['invisibility', 9600, 0]]),
  P('leaping', 'Leaping', [['jump_boost', 3600, 0]]), P('long_leaping', 'Leaping', [['jump_boost', 9600, 0]]), P('strong_leaping', 'Leaping', [['jump_boost', 1800, 1]]),
  P('fire_resistance', 'Fire Resistance', [['fire_resistance', 3600, 0]]), P('long_fire_resistance', 'Fire Resistance', [['fire_resistance', 9600, 0]]),
  P('swiftness', 'Swiftness', [['speed', 3600, 0]]), P('long_swiftness', 'Swiftness', [['speed', 9600, 0]]), P('strong_swiftness', 'Swiftness', [['speed', 1800, 1]]),
  P('slowness', 'Slowness', [['slowness', 1800, 0]]), P('long_slowness', 'Slowness', [['slowness', 4800, 0]]), P('strong_slowness', 'Slowness', [['slowness', 400, 3]]),
  P('turtle_master', 'the Turtle Master', [['slowness', 400, 3], ['resistance', 400, 2]]), P('long_turtle_master', 'the Turtle Master', [['slowness', 800, 3], ['resistance', 800, 2]]),
  P('strong_turtle_master', 'the Turtle Master', [['slowness', 400, 5], ['resistance', 400, 3]]),
  P('water_breathing', 'Water Breathing', [['water_breathing', 3600, 0]]), P('long_water_breathing', 'Water Breathing', [['water_breathing', 9600, 0]]),
  P('healing', 'Healing', [['instant_health', 1, 0]]), P('strong_healing', 'Healing', [['instant_health', 1, 1]]),
  P('harming', 'Harming', [['instant_damage', 1, 0]]), P('strong_harming', 'Harming', [['instant_damage', 1, 1]]),
  P('poison', 'Poison', [['poison', 900, 0]]), P('long_poison', 'Poison', [['poison', 1800, 0]]), P('strong_poison', 'Poison', [['poison', 432, 1]]),
  P('regeneration', 'Regeneration', [['regeneration', 900, 0]]), P('long_regeneration', 'Regeneration', [['regeneration', 1800, 0]]), P('strong_regeneration', 'Regeneration', [['regeneration', 450, 1]]),
  P('strength', 'Strength', [['strength', 3600, 0]]), P('long_strength', 'Strength', [['strength', 9600, 0]]), P('strong_strength', 'Strength', [['strength', 1800, 1]]),
  P('weakness', 'Weakness', [['weakness', 1800, 0]]), P('long_weakness', 'Weakness', [['weakness', 4800, 0]]),
  P('slow_falling', 'Slow Falling', [['slow_falling', 1800, 0]]), P('long_slow_falling', 'Slow Falling', [['slow_falling', 4800, 0]]),
  P('wind_charged', 'Wind Charging', [['wind_charged', 3600, 0]]), P('weaving', 'Weaving', [['weaving', 3600, 0]]), P('oozing', 'Oozing', [['oozing', 3600, 0]]),
  P('infested', 'Infestation', [['infested', 3600, 0]]),
  P('freezing', 'Freezing', [['freezing', 900, 0]]), P('long_freezing', 'Freezing', [['freezing', 1800, 0]]),
];

export const PT = Object.fromEntries(POTIONS.map((p, i) => [p.key, i])) as Record<string, number> & {
  water: number; awkward: number; mundane: number; thick: number; freezing: number; long_freezing: number; swiftness: number; slowness: number;
  long_night_vision: number; long_invisibility: number; strong_poison: number; strong_harming: number; weakness: number; turtle_master: number; strong_turtle_master: number;
};

export function isPotionItem(id: number): boolean { return id === I.POTION || id === I.SPLASH_POTION || id === I.LINGERING_POTION; }
export function hasPotion(id: number): boolean { return isPotionItem(id) || id === I.TIPPED_ARROW; }
export function validPt(n: unknown): boolean { return Number.isInteger(n) && (n as number) >= 0 && (n as number) < POTIONS.length; }

const MIX = new Map<string, string>();
const mix = (from: string, ing: number, to: string) => MIX.set(`${from}|${ing}`, to);
for (const ing of [I.GLISTERING_MELON, I.GHAST_TEAR, I.RABBIT_FOOT, I.BLAZE_POWDER, I.SPIDER_EYE, I.SUGAR, I.MAGMA_CREAM, I.REDSTONE, I.ICE_BALL]) mix('water', ing, 'mundane');
mix('water', I.GLOWSTONE_DUST, 'thick');
mix('water', I.NETHER_WART, 'awkward');
mix('water', I.FERMENTED_SPIDER_EYE, 'weakness');
mix('awkward', I.BREEZE_ROD, 'wind_charged');
mix('awkward', B.SLIME_BLOCK, 'oozing');
mix('awkward', B.STONE, 'infested');
mix('awkward', NB.COBWEB, 'weaving');
mix('awkward', I.ICE_BALL, 'freezing');
mix('freezing', I.REDSTONE, 'long_freezing');
const line = (base: number, eff: string, long?: boolean, strong?: boolean) => {
  mix('awkward', base, eff);
  if (long) mix(eff, I.REDSTONE, `long_${eff}`);
  if (strong) mix(eff, I.GLOWSTONE_DUST, `strong_${eff}`);
};
line(I.GOLDEN_CARROT, 'night_vision', true);
mix('night_vision', I.FERMENTED_SPIDER_EYE, 'invisibility'); mix('long_night_vision', I.FERMENTED_SPIDER_EYE, 'long_invisibility'); mix('invisibility', I.REDSTONE, 'long_invisibility');
line(I.MAGMA_CREAM, 'fire_resistance', true);
line(I.RABBIT_FOOT, 'leaping', true, true);
mix('leaping', I.FERMENTED_SPIDER_EYE, 'slowness'); mix('long_leaping', I.FERMENTED_SPIDER_EYE, 'long_slowness');
mix('slowness', I.REDSTONE, 'long_slowness'); mix('slowness', I.GLOWSTONE_DUST, 'strong_slowness');
line(I.TURTLE_HELMET, 'turtle_master', true, true);
line(I.SUGAR, 'swiftness', true, true);
mix('swiftness', I.FERMENTED_SPIDER_EYE, 'slowness'); mix('long_swiftness', I.FERMENTED_SPIDER_EYE, 'long_slowness');
line(I.PUFFERFISH, 'water_breathing', true);
line(I.GLISTERING_MELON, 'healing', false, true);
mix('healing', I.FERMENTED_SPIDER_EYE, 'harming'); mix('strong_healing', I.FERMENTED_SPIDER_EYE, 'strong_harming');
mix('harming', I.GLOWSTONE_DUST, 'strong_harming');
line(I.SPIDER_EYE, 'poison', true, true);
mix('poison', I.FERMENTED_SPIDER_EYE, 'harming'); mix('long_poison', I.FERMENTED_SPIDER_EYE, 'harming'); mix('strong_poison', I.FERMENTED_SPIDER_EYE, 'strong_harming');
line(I.GHAST_TEAR, 'regeneration', true, true);
line(I.BLAZE_POWDER, 'strength', true, true);
mix('weakness', I.REDSTONE, 'long_weakness');
line(I.PHANTOM_MEMBRANE, 'slow_falling', true);

const INGREDIENTS = new Set<number>([I.GUNPOWDER, I.DRAGON_BREATH, ...[...MIX.keys()].map((k) => Number(k.split('|')[1]))]);
export function isBrewIngredient(id: number): boolean { return INGREDIENTS.has(id); }

export function brewResult(b: { id: number; pt?: number }, ing: number): { id: number; pt: number } | null {
  if (!isPotionItem(b.id)) return null;
  const pt = b.pt ?? 0;
  if (ing === I.GUNPOWDER) return b.id === I.POTION ? { id: I.SPLASH_POTION, pt } : null;
  if (ing === I.DRAGON_BREATH) return b.id === I.SPLASH_POTION ? { id: I.LINGERING_POTION, pt } : null;
  const to = MIX.get(`${POTIONS[pt]?.key}|${ing}`);
  return to ? { id: b.id, pt: PT[to] } : null;
}

export function potionEffects(pt: number, scale = 1): Fx[] {
  return (POTIONS[pt]?.fx ?? []).map(([k, t, a]) => [k, INSTANT.has(k) ? t : Math.max(1, Math.floor(t * scale)), a] as Fx);
}

export function fxColor(list: Fx[]): number {
  if (!list.length) return WATER_COLOR;
  let r = 0, g = 0, b = 0, n = 0;
  for (const [k, , a] of list) { const c = FX_COLOR[k], w = a + 1; r += (c >> 16) * w; g += ((c >> 8) & 255) * w; b += (c & 255) * w; n += w; }
  return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n);
}
export function potionColor(pt: number): number { return fxColor(POTIONS[pt]?.fx ?? []); }

export function potionName(id: number, pt = 0): string {
  const p = POTIONS[pt] ?? POTIONS[0];
  const plain = !p.fx.length;
  if (id === I.TIPPED_ARROW) return pt === 0 ? 'Arrow of Splashing' : plain ? 'Tipped Arrow' : `Arrow of ${p.title}`;
  const kind = id === I.SPLASH_POTION ? 'Splash ' : id === I.LINGERING_POTION ? 'Lingering ' : '';
  if (pt === 0) return `${kind}Water Bottle`;
  if (plain) return `${p.title} ${kind}Potion`;
  return `${kind}Potion of ${p.title}`;
}

const ROMAN = ['', ' II', ' III', ' IV', ' V', ' VI'];
export function fxLine(k: FxKey, ticks: number, amp: number): string {
  const lv = ROMAN[amp] ?? ` ${amp + 1}`;
  if (INSTANT.has(k)) return `${FX_NAME[k]}${lv}`;
  const s = Math.floor(ticks / 20);
  return `${FX_NAME[k]}${lv} (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`;
}

export function potionLines(id: number, pt = 0): { text: string; color: string }[] {
  const scale = id === I.LINGERING_POTION ? LINGER_SCALE : id === I.TIPPED_ARROW ? ARROW_SCALE : 1;
  const fx = potionEffects(pt, scale);
  if (!fx.length) return [{ text: 'No Effects', color: '#aaaaaa' }];
  return fx.map(([k, t, a]) => ({ text: fxLine(k, t, a), color: HARMFUL.has(k) ? '#ff5555' : '#5555ff' }));
}
