import { isPaleLog, B, VB, bid, blockMeta, makeBlock, X, XV, getBlock, logAxis, AXIS_X, AXIS_Z, heartState, HEART_AWAKE, HEART_DORMANT, HEART_UPROOTED, HEART_NATURAL, heartMeta, isSoulSand, STAINED_PANE_BASE, EB } from '../blocks';
import { I } from '../items';

export const CREAK_RANGE = 32, CREAK_LEASH = 34, CREAK_SPAWN_R = 16, CREAK_LOOK = 0.42;
export const CREAK_SPAWN_Y = 8, CREAK_SPAWN_TRIES = 5, CREAK_WAKE = 12, CREAK_ATTACK_CD = 40, CREAK_INVULN = 8, CREAK_TWITCH = 45, CREAK_EYE = 2.3, CREAK_GAZE = 0.5;
export const HEART_EMIT = 100, HEART_STUCK = 4, HEART_EVERY = 20, HEART_EVERY_VAR = 5;
export function heartSignal(dist: number): number { return dist > CREAK_RANGE ? 0 : 15 - Math.floor((Math.max(0, Math.min(CREAK_RANGE, dist)) / CREAK_RANGE) * 15); }
export const CK_FROZEN = 1, CK_SHAKE = 2, CK_BOUND = 4, CK_TWITCH = 8;
export const GHASTLING_GROW = 24000, SNOWBALL_GROW = 0.1;
export const HG_HARNESS_SHIFT = 0, HG_RIDDEN = 32, HG_BABY = 64, HG_RIDE_SPEED = 3.6;
export const WITHER_HP = 300, WITHER_SPAWN = 220, WITHER_BLAST = 7;
export const WT_CHARGING = 1, WT_ARMORED = 2, WT_SHOOT = 4;
export const SKULL_SPEED = 9, BLUE_SKULL_SPEED = 5;
export const BEACON_EVERY = 80;
export const BEACON_BASES = new Set<number>([makeBlock(45), makeBlock(46), makeBlock(47), makeBlock(80), X(XV.CINDERITE_BLOCK)]);
export const BEACON_PAY = [I.IRON_INGOT, I.GOLD_INGOT, I.EMERALD, I.AETHERITE, I.CINDERITE_INGOT];
export type Power = 'speed' | 'haste' | 'resistance' | 'jump_boost' | 'strength' | 'regeneration';
export const POWER_TIERS: Power[][] = [['speed', 'haste'], ['resistance', 'jump_boost'], ['strength'], ['regeneration']];
export const POWERS: Power[] = ['speed', 'haste', 'resistance', 'jump_boost', 'strength', 'regeneration'];
export const POWER_NAMES: Record<Power, string> = { speed: 'Speed', haste: 'Haste', resistance: 'Resistance', jump_boost: 'Jump Boost', strength: 'Strength', regeneration: 'Regeneration' };
export const BEACON_LVL_MASK = 7, BEACON_LIT = 8;

type Get = (x: number, y: number, z: number) => number;

export function powerTier(p: Power): number { return POWER_TIERS.findIndex((t) => t.includes(p)) + 1; }

export function canPick(level: number, pri: Power | null, sec: Power | null): boolean {
  if (!pri || powerTier(pri) > Math.min(3, level) || level < 1) return false;
  if (!sec) return true;
  return level >= 4;
}

export function beaconRange(level: number): number { return level * 10 + 10; }
export function beaconSeconds(level: number): number { return 9 + level * 2; }

export function beaconLevel(get: Get, x: number, y: number, z: number): number {
  let lv = 0;
  for (let l = 1; l <= 4; l++) {
    for (let dx = -l; dx <= l; dx++) for (let dz = -l; dz <= l; dz++) if (!BEACON_BASES.has(get(x + dx, y - l, z + dz))) return lv;
    lv = l;
  }
  return lv;
}

export const DYE_RGB = [0xf9fffe, 0xf9801d, 0xc74ebd, 0x3ab3da, 0xfed83d, 0x80c71f, 0xf38baa, 0x474f52, 0x9d9d97, 0x169c9c, 0x8932b8, 0x3c44aa, 0x835432, 0x5e7c16, 0xb02e26, 0x1d1d21];
export interface BeamSection { y: number; h: number; rgb: number }

export function beamTint(id: number): number {
  if (id >= 142 && id < 158) return id - 142;
  if (id >= STAINED_PANE_BASE && id < STAINED_PANE_BASE + 16) return id - STAINED_PANE_BASE;
  return -1;
}

export function mixRGB(a: number, b: number): number {
  return (((((a >> 16) & 255) + ((b >> 16) & 255)) >> 1) << 16) | (((((a >> 8) & 255) + ((b >> 8) & 255)) >> 1) << 8) | (((a & 255) + (b & 255)) >> 1);
}

export function beamSections(get: Get, x: number, y: number, z: number, top: number): BeamSection[] {
  const out: BeamSection[] = [{ y, h: 1, rgb: DYE_RGB[0] }];
  for (let yy = y + 1; yy < top; yy++) {
    const v = get(x, yy, z), cur = out[out.length - 1];
    if (v === 0) { cur.h++; continue; }
    const id = bid(v), t = beamTint(id);
    if (t >= 0) {
      const c = DYE_RGB[t];
      if (out.length <= 1) out.push({ y: yy, h: 1, rgb: c });
      else if (c === cur.rgb) cur.h++;
      else out.push({ y: yy, h: 1, rgb: mixRGB(cur.rgb, c) });
      continue;
    }
    const d = getBlock(v);
    if ((d.opaque || id === EB.TINTED_GLASS) && id !== B.BEDROCK) return [];
    cur.h++;
  }
  return out;
}

export function beamClear(get: Get, x: number, y: number, z: number, top: number): boolean {
  return beamSections(get, x, y, z, top).length > 0;
}

export function heartAxisOk(get: Get, x: number, y: number, z: number, v: number): boolean {
  const ax = logAxis(v);
  const [dx, dy, dz] = ax === AXIS_X ? [1, 0, 0] : ax === AXIS_Z ? [0, 0, 1] : [0, 1, 0];
  const a = get(x + dx, y + dy, z + dz), b = get(x - dx, y - dy, z - dz);
  const ok = (n: number) => isPaleLog(bid(n)) && logAxis(n) === ax;
  return ok(a) && ok(b);
}

export function heartTarget(v: number, valid: boolean, night: boolean, bound = false): number {
  const m = blockMeta(v), st = !valid && !bound ? HEART_UPROOTED : night ? HEART_AWAKE : HEART_DORMANT;
  return heartState(v) === st ? v : makeBlock(VB.CREAKING_HEART, heartMeta(m & 3, st, (m & HEART_NATURAL) !== 0));
}

export function looksAt(yaw: number, pitch: number, ex: number, ey: number, ez: number, tx: number, ty: number, tz: number, _hw: number, h: number): boolean {
  const cp = Math.cos(pitch), lx = -Math.sin(yaw) * cp, ly = Math.sin(pitch), lz = -Math.cos(yaw) * cp;
  const eye = ty + h * (CREAK_EYE / 2.7);
  for (const gy of [eye, ty + 0.5, (eye + ty) / 2]) {
    const dx = tx - ex, dy = gy - ey, dz = tz - ez, d = Math.hypot(dx, dy, dz) || 1;
    if ((lx * dx + ly * dy + lz * dz) / d > 1 - CREAK_GAZE) return true;
  }
  return false;
}

function isSoul(v: number): boolean { return isSoulSand(v) || v === X(XV.SOUL_SOIL); }

export function witherPattern(get: Get, x: number, y: number, z: number): { cx: number; cy: number; cz: number; ax: 0 | 1; cells: [number, number, number][] } | null {
  const skull = (v: number) => bid(v) === VB.WITHER_SKELETON_SKULL;
  for (const ax of [0, 1] as const) {
    const [ux, uz] = ax === 0 ? [1, 0] : [0, 1];
    for (let o = -2; o <= 0; o++) {
      const sx = x + o * ux, sz = z + o * uz;
      const cells: [number, number, number][] = [];
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) {
        const kx = sx + k * ux, kz = sz + k * uz;
        if (!skull(get(kx, y, kz)) || !isSoul(get(kx, y - 1, kz))) ok = false;
        cells.push([kx, y, kz], [kx, y - 1, kz]);
      }
      const mx = sx + ux, mz = sz + uz;
      if (ok && isSoul(get(mx, y - 2, mz))) { cells.push([mx, y - 2, mz]); return { cx: mx + 0.5, cy: y - 2, cz: mz + 0.5, ax, cells }; }
    }
  }
  return null;
}

export function harnessOf(bits: number): number { return (bits >> HG_HARNESS_SHIFT) & 31; }
