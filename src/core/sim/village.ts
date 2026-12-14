import { I } from '../items';

export const BED_SCAN = 16;
export const BED_SCAN_Y = 4;
export const BED_REACH = 1.5;
export const SLEPT_WINDOW = 24000;
export const GOLEM_COOLDOWN = 600;
export const GOLEM_SIGHT = 16;
export const GOLEM_BOX = 10;
export const GOLEM_PANIC_MIN = 3;
export const GOLEM_GOSSIP_MIN = 5;
export const GOLEM_TRIES = 10;
export const GOLEM_SPREAD = 8;
export const GOLEM_SPREAD_Y = 6;
export const PANIC_RANGE = 8;
export const GOLEM_SCAN = 200;
export const GOLEM_FOLLOW = 16;
export const GOSSIP_COOLDOWN = 1200;
export const HURT_PANIC = 40;
export const VILLAGER_FOES: Record<string, number> = { tidewretch: 8, fangcaller: 12, dunehusk: 8, bolthand: 15, gorehorn: 12, hexling: 8, cleaver: 10, zoglin: 10, hollowed: 8, hollowkin: 8 };
const NO_GOLEM_FLOOR = /^(glass|glass_pane|tinted_glass|.+_stained_glass|.+_stained_glass_pane|.+_leaves|cobweb|cactus|conduit|ice|frosted_ice|brittle_ice|tnt|glowstone|beacon|sea_lantern)$/;
export function golemFloorBanned(key: string): boolean { return NO_GOLEM_FLOOR.test(key); }
export const VILLAGER_HUNT_RANGE = 16;
export const BREED_FOOD = 12;
export const BREED_COOLDOWN = 6000;
export const BREED_RANGE = 4;
export const BABY_TICKS = 24000;
export const FOOD_REACH = 2;
export const CURE_MIN = 3600;
export const CURE_MAX = 6000;
export const CURE_DISCOUNT = 5;
export const ZOMBIE_VILLAGER_SHARE = 0.05;

export function convertChance(difficulty: string): number {
  return difficulty === 'hard' ? 1 : difficulty === 'normal' ? 0.5 : 0;
}

export function wantsGolem(v: { slept?: number; golemAt?: number }, now: number): boolean {
  return v.slept !== undefined && now - v.slept < SLEPT_WINDOW && (v.golemAt === undefined || now - v.golemAt >= GOLEM_COOLDOWN);
}

export function foodPoints(item: number): number {
  return item === I.BREAD ? 4 : item === I.CARROT || item === I.POTATO || item === I.BEETROOT ? 1 : 0;
}

export const BED_RANGE = 48;
export const REP_MAJOR_CURE = 20;
export const REP_MINOR_CURE = 25;
export const REP_MINOR_MAX = 200;
export const REP_TRADE_STEP = 2;
export const REP_TRADE_MAX = 25;
export const REP_SHARE_LOSS = 5;
export const PRICE_MULT = 0.05;
export const CURE_BOOST_CHANCE = 0.01;
export const CURE_BOOST_BLOCKS = 14;
export const CURE_BOOST_EACH = 0.3;
export const CURE_BOOST_RANGE = 4;
export const FARM_RANGE = 8;
export const FARM_SHARE_AT = 24;
export const FARM_FOOD_MAX = 64;
export const ASLEEP_FLAG = 1 << 19;

export function repDiscount(major: number, minor: number, trading: number): number {
  return Math.max(0, Math.floor((5 * major + minor + trading) * PRICE_MULT));
}

export function curedCost(count: number, cut: number): number {
  return cut > 0 ? Math.max(1, count - cut) : count;
}

export function cureTicks(roll: number): number {
  return CURE_MIN + Math.floor(Math.max(0, Math.min(0.999999, roll)) * (CURE_MAX - CURE_MIN + 1));
}

export const VINV = 8;
export const PLANTABLE = new Set<number>([I.SEEDS, I.POTATO, I.CARROT, I.BEETROOT_SEEDS, I.TORCHFLOWER_SEEDS, I.PITCHER_POD]);
const PICKS_UP = new Set<number>([...PLANTABLE, I.BREAD, I.WHEAT, I.BEETROOT]);
const FARMER_WANTS = new Set<number>([I.WHEAT, I.SEEDS, I.BEETROOT_SEEDS, I.BONE_MEAL]);
export const FARMER = 0;
export const COMPOSTABLE: number[] = [I.SEEDS, I.BEETROOT_SEEDS];

type Slot = { id: number; count: number } | null;

export function requested(prof: number | undefined): Set<number> { return prof === FARMER ? FARMER_WANTS : new Set(); }

export function canAdd(inv: Slot[], id: number, max: number): boolean {
  return inv.some((s) => !s || (s.id === id && s.count < max));
}

export function villagerWants(prof: number | undefined, inv: Slot[], id: number, max: number): boolean {
  return (PICKS_UP.has(id) || foodPoints(id) > 0 || requested(prof).has(id)) && canAdd(inv, id, max);
}

export function invAdd(inv: Slot[], id: number, count: number, max: number): number {
  for (const s of inv) if (count > 0 && s && s.id === id && s.count < max) { const n = Math.min(count, max - s.count); s.count += n; count -= n; }
  for (let i = 0; i < inv.length && count > 0; i++) if (!inv[i]) { const n = Math.min(count, max); inv[i] = { id, count: n }; count -= n; }
  return count;
}

export function invCount(inv: Slot[], id: number): number { let n = 0; for (const s of inv) if (s?.id === id) n += s.count; return n; }

export function invRemove(inv: Slot[], id: number, count: number): void {
  for (let i = 0; i < inv.length && count > 0; i++) {
    const s = inv[i];
    if (!s || s.id !== id) continue;
    const n = Math.min(count, s.count);
    s.count -= n; count -= n;
    if (s.count <= 0) inv[i] = null;
  }
}

export function invFood(inv: Slot[]): number { let n = 0; for (const s of inv) if (s) n += s.count * foodPoints(s.id); return n; }

export function halfStack(inv: Slot[], test: (id: number) => boolean, max: (id: number) => number): { slot: number; count: number } | null {
  for (let i = 0; i < inv.length; i++) {
    const s = inv[i];
    if (!s || !test(s.id)) continue;
    if (s.count > max(s.id) / 2) return { slot: i, count: Math.floor(s.count / 2) };
    if (s.count > 24) return { slot: i, count: s.count - 24 };
  }
  return null;
}

export function breadToBake(inv: Slot[]): number {
  if (invCount(inv, I.BREAD) > 36) return 0;
  return Math.min(3, Math.floor(invCount(inv, I.WHEAT) / 3));
}

export function compostPlan(inv: Slot[]): number[] {
  let budget = 20;
  const seen = COMPOSTABLE.map(() => 0), out: number[] = [];
  for (let i = inv.length - 1; i >= 0 && budget > 0; i--) {
    const s = inv[i], k = s ? COMPOSTABLE.indexOf(s.id) : -1;
    if (!s || k < 0) continue;
    seen[k] += s.count;
    const use = Math.min(Math.min(seen[k] - 10, budget), s.count);
    if (use > 0) { budget -= use; for (let j = 0; j < use; j++) out.push(i); }
  }
  return out;
}
