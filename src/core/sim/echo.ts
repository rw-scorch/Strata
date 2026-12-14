import { EB, BUD_STAGES } from '../blocks';
import { I } from '../items';
import type { ItemStack } from '../inventory';

export const WD_EMERGE = 1, WD_DIG = 2, WD_ROAR = 4, WD_SNIFF = 8, WD_BOOM = 16, WD_ANGRY = 32;
export const EMERGE_TICKS = 134, DIG_TICKS = 100, ROAR_TICKS = 84, SNIFF_TICKS = 84, BOOM_WINDUP = 34, BOOM_COOLDOWN = 40;
export const BOOM_RANGE = 15, BOOM_DAMAGE = 10, HEAR_RANGE = 16, SNIFF_RANGE = 16, DARK_RANGE = 20, DARK_EVERY = 120, DARK_TICKS = 260;
export const ANGER_MAX = 150, ANGER_ATTACK = 80, ANGER_VIBRATION = 35, ANGER_SNIFF = 35, ANGER_HIT = 100, CALM_DIG = 1200;
export const SUMMON_RANGE = 5, SUMMON_Y = 6, SUMMON_TRIES = 20;
export const SHRIEK_TICKS = 90, SHRIEK_DARK_RANGE = 40, WARN_PLAYERS = 16, WARN_WARDEN_BOX = 24, WARN_COOLDOWN = 200, WARN_DECAY = 12000;
export const WARDEN_LEASH = 40, MELEE_CD = 18, BOOM_TICKS = 60, BOOM_RANGE_Y = 20, BOOM_KNOCK = 2.5, BOOM_CD_TARGET = 200, BOOM_CD_MELEE = 40;
export const FIGHT_SPEED = 1.2, IDLE_SPEED = 0.5, LISTEN_SPEED = 0.7, TOUCH_CD = 20, HEAR_CD = 40, PROJ_ANGER = 10, PROJ_MEMORY = 100, PROJ_RANGE = 30;
export const SNIFF_NEAR = 24, SNIFF_ANGER_XZ = 6, SNIFF_ANGER_Y = 20, SNIFF_CD_MIN = 100, SNIFF_CD_MAX = 200, LISTEN_SNIFF_CD = 100, DIRECT_RANGE = 5;

export function topSuspect(anger: Record<string, number>, ok: (k: string) => boolean): [string, number] | null {
  let best: [string, number] | null = null;
  const rank = (k: string, v: number) => (v >= ANGER_ATTACK ? 2 : 0) + (k.startsWith('#') ? 0 : 1);
  for (const [k, v] of Object.entries(anger)) {
    if (!ok(k)) continue;
    if (!best || rank(k, v) > rank(best[0], best[1]) || (rank(k, v) === rank(best[0], best[1]) && v > best[1])) best = [k, v];
  }
  return best;
}

export function addAnger(anger: Record<string, number>, who: string, amount: number): number {
  const v = Math.min(ANGER_MAX, (anger[who] ?? 0) + amount);
  anger[who] = v;
  return v;
}

export function decayAnger(anger: Record<string, number>, by = 1): void {
  for (const k of Object.keys(anger)) { anger[k] -= by; if (anger[k] <= 0) delete anger[k]; }
}

export function angriest(anger: Record<string, number>, ok: (id: string) => boolean): [string, number] | null {
  let best: [string, number] | null = null;
  for (const [k, v] of Object.entries(anger)) if (ok(k) && (!best || v > best[1])) best = [k, v];
  return best;
}

export const CG_OXID = 3, CG_WAXED = 4, CG_STATUE = 8, CG_HELD_SHIFT = 4, CG_POPPY = 1 << 15, CG_REACH = 1 << 16, CG_HELD_MASK = 0x7ff;
export const OXID_TICKS = 24000, STATUE_TICKS = 24000, SORT_RANGE = 32, SORT_HEIGHT = 8, SORT_TAKE = 16, SORT_REST = 140;
export const OXID_MIN = 504000, OXID_MAX = 552000, STATUE_CHANCE = 0.0058, SORT_LOOK = 60, SORT_MEMORY = 9, SORT_FAILS = 10;
export const SORT_VISITS = 10, SORT_UNREACH = 50, SORT_MEMORY_TICKS = 6000, SORT_QUEUE = 3, SORT_SOUND_AT = 9, SORT_WAKE_MIN = 60, SORT_WAKE_MAX = 100, SORT_WALK_LIMIT = 600;
export const canReachChest = (gy: number, cy: number): boolean => cy - Math.floor(gy) <= 1 && Math.floor(gy) - cy <= 2;
export const OXID_NAMES = ['', 'exposed', 'weathered', 'oxidized'] as const;
export function golemTexture(oxid: number): string { const n = OXID_NAMES[Math.max(0, Math.min(3, oxid))]; return n ? `copper_golem_${n}` : 'copper_golem'; }
export function golemSpeed(base: number, _oxid: number): number { return base; }

export function pickSortTarget(item: number, chests: { key: string; items: (ItemStack | null)[]; dist: number }[]): string | null {
  const fits = (items: (ItemStack | null)[]) => items.every((s) => !s) || (items.some((s) => s?.id === item) && items.some((s) => !s || (s.id === item && s.count < 64)));
  const ok = chests.filter((c) => fits(c.items)).sort((a, b) => a.dist - b.dist);
  return ok.length ? ok[0].key : null;
}

export function nextBud(id: number): number { const i = (BUD_STAGES as readonly number[]).indexOf(id); return i < 0 ? EB.SMALL_AMETHYST_BUD : BUD_STAGES[Math.min(3, i + 1)]; }
export const BUD_GROW_CHANCE = 5;
export function clusterDrops(withPick: boolean, fortune: number, roll: (n: number) => number): ItemStack[] {
  if (!withPick) return [{ id: I.AMETHYST_SHARD, count: 2 }];
  return [{ id: I.AMETHYST_SHARD, count: 4 * (fortune > 0 ? Math.max(1, roll(fortune + 2)) : 1) }];
}

export const ROD_RANGE = 64, ROD_PULSE = 8;
export function rodTarget(rods: [number, number, number][], x: number, z: number): [number, number, number] | null {
  let best: [number, number, number] | null = null, bd = Infinity;
  for (const r of rods) {
    const d = Math.max(Math.abs(r[0] - x), Math.abs(r[2] - z));
    if (d > ROD_RANGE) continue;
    const dd = (r[0] - x) ** 2 + (r[2] - z) ** 2 - r[1] * 0.001;
    if (dd < bd) { bd = dd; best = r; }
  }
  return best;
}

export const CRAFTER_SLOTS = 9;
export function crafterMask(n: unknown): number { return typeof n === 'number' && Number.isInteger(n) ? n & 511 : 0; }
