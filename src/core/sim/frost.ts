import { bid, blockMeta, makeBlock, IB, isIceLike, DRIP_DOWN, getBlock } from '../blocks';

export const FROST_MELEE = 4, FROST_THROW = 16;
export const FROST_HIT_TICKS = 60;
export const FREEZE_FX_DAMAGE = 1.5;
export function frostImmune(inv: { armor: ({ id: number } | null)[] }): boolean { return inv.armor.some((a) => !!a && a.id >= 330 && a.id < 334); }
export const SNOW_CONVERT = 440;
export const ICE_BALL_DAMAGE = 3, ICE_BALL_SPEED = 24;
export const BRITTLE_STAGE = 24, BRITTLE_BREAK = BRITTLE_STAGE * 4;
export const ICICLE_MAX = 5, ICICLE_MELT_LIGHT = 11;
export const FROST_SAFE = new Set<string>(['rimewalker', 'frostbone']);

type Get = (x: number, y: number, z: number) => number;

export function iceBallDamage(speed: number): number { return Math.max(1, Math.round(ICE_BALL_DAMAGE * Math.min(1, speed / ICE_BALL_SPEED))); }

export function freezeSlow(freezeT: number, start: number): number { return 1 - 0.5 * Math.min(1, Math.max(0, freezeT) / start); }

export function icicleLength(get: Get, x: number, y: number, z: number): { root: number; tip: number; len: number } {
  const v = get(x, y, z), dn = blockMeta(v) & DRIP_DOWN, step = dn ? 1 : -1;
  const same = (yy: number) => { const w = get(x, yy, z); return bid(w) === IB.ICICLE && (blockMeta(w) & DRIP_DOWN) === dn; };
  let root = y, tip = y;
  while (same(root + step)) root += step;
  while (same(tip - step)) tip -= step;
  return { root, tip, len: Math.abs(root - tip) + 1 };
}

export function icicleCanGrow(get: Get, x: number, y: number, z: number, blockLight: number, nether: boolean): boolean {
  if (nether || blockLight > 0) return false;
  const v = get(x, y, z);
  if (bid(v) !== IB.ICICLE || !(blockMeta(v) & DRIP_DOWN)) return false;
  const { root, tip, len } = icicleLength(get, x, y, z);
  if (len >= ICICLE_MAX || tip !== y) return false;
  return isIceLike(get(x, root + 1, z)) && get(x, tip - 1, z) === 0;
}

export function brittleNext(v: number, t: number): number | null {
  if (t >= BRITTLE_BREAK) return null;
  const age = Math.min(3, Math.floor(t / BRITTLE_STAGE));
  return makeBlock(IB.BRITTLE_ICE, age) | (v & 0);
}

export function frostSolid(v: number): boolean { return getBlock(v).solid; }
