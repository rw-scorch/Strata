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
