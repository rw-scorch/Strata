import type { MobType } from './mobs';
import { hash2 } from '../rng';

export const TB_VARIANT = 0xfff, TB_BABY = 1 << 12, TB_TAME = 1 << 13, TB_SADDLE = 1 << 14, TB_STATE = 1 << 15, TB_PUFF_SHIFT = 16;

export const AXOLOTL_COATS = ['lucy', 'wild', 'gold', 'cyan', 'blue'] as const;
export const FROG_COATS = ['temperate', 'warm', 'cold'] as const;
export const SALMON_SCALE = [0.6, 1, 1.4] as const;
export const TROPICAL_SHAPES = ['a', 'b'] as const;
export const TROPICAL_PATTERNS = [['kob', 'sunstreak', 'snooper', 'dasher', 'brinely', 'spotty'], ['flopper', 'stripey', 'glitter', 'blockfish', 'betty', 'clayfish']] as const;

export const TROPICAL_NAMED: [number, number, number, number][] = [
  [0, 1, 1, 7], [1, 0, 7, 7], [1, 0, 7, 11], [1, 5, 0, 7], [0, 1, 11, 7], [0, 0, 1, 0], [0, 5, 6, 3], [1, 3, 10, 4], [1, 5, 0, 14], [0, 5, 0, 4], [1, 2, 0, 7],
  [1, 5, 0, 1], [0, 4, 9, 6], [1, 4, 5, 3], [1, 4, 14, 0], [0, 2, 7, 14], [1, 3, 14, 0], [1, 0, 0, 4], [0, 3, 14, 0], [1, 0, 7, 0], [0, 2, 9, 4], [1, 0, 4, 4],
];

export interface Tropical { shape: number; pattern: number; base: number; mark: number }
export function tropicalCode(t: Tropical): number { return (t.shape & 1) | ((t.pattern % 6) << 1) | ((t.base & 15) << 4) | ((t.mark & 15) << 8); }
export function tropicalOf(v: number): Tropical { return { shape: v & 1, pattern: ((v >> 1) & 7) % 6, base: (v >> 4) & 15, mark: (v >> 8) & 15 }; }
export function tropicalVariant(r: () => number): number {
  if (r() < 0.9) { const n = TROPICAL_NAMED[Math.floor(r() * TROPICAL_NAMED.length)]; return tropicalCode({ shape: n[0], pattern: n[1], base: n[2], mark: n[3] }); }
  return tropicalCode({ shape: Math.floor(r() * 2), pattern: Math.floor(r() * 6), base: Math.floor(r() * 16), mark: Math.floor(r() * 16) });
}

export function axolotlCoat(r: () => number): number { return r() < 1 / 1200 ? 4 : Math.floor(r() * 4); }
export function axolotlChild(a: number, b: number, r: () => number): number { return r() < 1 / 1200 ? 4 : r() < 0.5 ? a : b; }

const WARM_FROG = new Set(['desert', 'savanna', 'badlands', 'jungle', 'mangrove_swamp', 'warm_ocean', 'tower_karst']);
const COLD_FROG = new Set(['snowy_mountains', 'snowy_tundra', 'ice_spikes', 'taiga', 'old_growth_taiga']);
export function frogCoat(biome: string | null): number { return biome && WARM_FROG.has(biome) ? 1 : biome && COLD_FROG.has(biome) ? 2 : 0; }

const HUMID = new Set(['jungle', 'swamp', 'mangrove_swamp', 'tower_karst', 'pillar_forest', 'dark_forest', 'mushroom_fields', 'dappled_forest']);

export interface WaterPick { type: MobType; min: number; max: number }
type Row = [MobType, number, number, number];
const OPEN: Row[] = [['silverfin', 10, 3, 6], ['redrunner', 5, 1, 4], ['inkjet', 4, 1, 3], ['wavedancer', 2, 2, 4], ['coilshell', 1, 1, 1]];
const WARM: Row[] = [['reefdart', 22, 4, 8], ['spinepuff', 15, 1, 3], ['inkjet', 3, 1, 3], ['wavedancer', 2, 2, 4], ['silverfin', 3, 2, 4], ['coilshell', 1, 1, 1]];
const RIVER: Row[] = [['redrunner', 6, 1, 4], ['inkjet', 2, 1, 2]];
const MANGROVE: Row[] = [['reefdart', 6, 3, 6]];
const DEEP: Row[] = [['glimmerjet', 10, 2, 4]];
const DEEP_HUMID: Row[] = [['glimmerjet', 8, 2, 4], ['mudgill', 7, 1, 2]];

export function pickWaterMob(biome: string | null, y: number, sea: number, sky: boolean, r: number): WaterPick | null {
  let rows: Row[] | null = null;
  if (!sky && y < sea - 8) rows = biome && HUMID.has(biome) ? DEEP_HUMID : DEEP;
  else if (!sky) return null;
  else if (biome === 'warm_ocean') rows = WARM;
  else if (biome === 'ocean' || biome === 'deep_ocean') rows = OPEN;
  else if (biome === 'river') rows = RIVER;
  else if (biome === 'mangrove_swamp') rows = MANGROVE;
  if (!rows) return null;
  let total = 0;
  for (const row of rows) total += row[1];
  let k = Math.min(0.999999, Math.max(0, r)) * total;
  for (const row of rows) { k -= row[1]; if (k < 0) return { type: row[0], min: row[2], max: row[3] }; }
  return null;
}

export const PUFF_TICKS = 100, PUFF_HALF = 50;
export function puffLevel(t: number): number { return t <= 0 ? 0 : t > PUFF_HALF ? 2 : 1; }
export function puffDamage(level: number, difficulty: string): number {
  if (level <= 0 || difficulty === 'peaceful') return 0;
  const d = 1 + level;
  return difficulty === 'easy' ? Math.min(d / 2 + 1, d) : difficulty === 'hard' ? d * 1.5 : d;
}
export const PUFF_CALM = new Set<MobType>(['shellback', 'spinewarden', 'elderwarden', 'silverfin', 'spinepuff', 'redrunner', 'reefdart', 'wavedancer', 'inkjet', 'glimmerjet', 'wriggler', 'coilshell', 'rotshell', 'sulfur_cube']);

export const LASER_TICKS = 40, LASER_TICKS_ELDER = 60, LASER_RANGE = 15, LASER_REST = 60;
export function laserDamage(elder: boolean, difficulty: string): number {
  const base = elder ? 8 : 6;
  return difficulty === 'hard' ? Math.round(base * 1.5) : difficulty === 'easy' ? Math.round(base * 0.67) : base;
}
export const FATIGUE_TICKS = 6000, FATIGUE_EVERY = 1200, FATIGUE_RANGE = 50, FATIGUE_SLOW = 3.33;
export const GRACE_TICKS = 100, GRACE_RANGE = 9, GRACE_FRICTION = 0.93;
export const CONDUIT_MIN = 16, CONDUIT_FULL = 42;
export function conduitRange(frame: number): number { return frame < CONDUIT_MIN ? 0 : Math.floor(frame / 7) * 16; }

export const CONDUIT_FRAME: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) !== 2) continue;
    out.push([a, b, 0], [a, 0, b], [0, a, b]);
  }
  const seen = new Set<string>();
  return out.filter((p) => { const k = p.join(','); if (seen.has(k)) return false; seen.add(k); return true; });
})();

export const SPONGE_REACH = 6, SPONGE_MAX = 64;
export function spongeSoak(isWater: (x: number, y: number, z: number) => boolean, x: number, y: number, z: number): [number, number, number][] {
  const out: [number, number, number][] = [], seen = new Set<string>([`${x},${y},${z}`]);
  let front: [number, number, number, number][] = [[x, y, z, 0]];
  while (front.length && out.length < SPONGE_MAX) {
    const next: [number, number, number, number][] = [];
    for (const [fx, fy, fz, d] of front) {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = fx + dx, ny = fy + dy, nz = fz + dz, k = `${nx},${ny},${nz}`;
        if (seen.has(k) || out.length >= SPONGE_MAX) continue;
        seen.add(k);
        if (!isWater(nx, ny, nz)) continue;
        out.push([nx, ny, nz]);
        if (d + 1 < SPONGE_REACH) next.push([nx, ny, nz, d + 1]);
      }
    }
    front = next;
  }
  return out;
}

export const EGG_STAGES = 3, TADPOLE_GROW = 24000, TURTLE_GROW = 24000, AXOLOTL_DRY = 6000, DOLPHIN_DRY = 2400, FEIGN_TICKS = 200;
export function eggCrackChance(time: number): number { return time >= 21600 && time <= 22550 ? 1 : 1 / 500; }

export const TEMPLE_CELL = 10;
export function templeChunk(seed: number, cx: number, cz: number): boolean {
  const rx = Math.floor(cx / TEMPLE_CELL), rz = Math.floor(cz / TEMPLE_CELL), h = hash2(rx, rz, seed ^ 0x71de3a5);
  return cx === rx * TEMPLE_CELL + 2 + ((h >>> 3) % (TEMPLE_CELL - 4)) && cz === rz * TEMPLE_CELL + 2 + ((h >>> 11) % (TEMPLE_CELL - 4));
}
export function templeSpot(seed: number, rx: number, rz: number): [number, number] {
  const h = hash2(rx, rz, seed ^ 0x71de3a5);
  return [rx * TEMPLE_CELL + 2 + ((h >>> 3) % (TEMPLE_CELL - 4)), rz * TEMPLE_CELL + 2 + ((h >>> 11) % (TEMPLE_CELL - 4))];
}
export function templesNear(seed: number, x: number, z: number, cells = 2): [number, number][] {
  const rx = Math.floor(Math.floor(x / 16) / TEMPLE_CELL), rz = Math.floor(Math.floor(z / 16) / TEMPLE_CELL), out: [number, number][] = [];
  for (let dz = -cells; dz <= cells; dz++) for (let dx = -cells; dx <= cells; dx++) { const [cx, cz] = templeSpot(seed, rx + dx, rz + dz); out.push([cx * 16 + 8, cz * 16 + 8]); }
  return out.sort((a, b) => (a[0] - x) ** 2 + (a[1] - z) ** 2 - (b[0] - x) ** 2 - (b[1] - z) ** 2);
}

export function tideTexture(type: MobType, bits: number): string | null {
  const v = bits & TB_VARIANT;
  switch (type) {
    case 'silverfin': return 'cod';
    case 'redrunner': return 'salmon';
    case 'reefdart': return (v & 1) === 0 ? 'tropical_a' : 'tropical_b';
    case 'spinepuff': return 'pufferfish';
    case 'inkjet': return 'squid';
    case 'glimmerjet': return 'glow_squid';
    case 'wavedancer': return 'dolphin';
    case 'shellback': return 'turtle';
    case 'mudgill': return `axolotl_${AXOLOTL_COATS[Math.min(4, v)]}`;
    case 'bogleaper': return `frog_${FROG_COATS[Math.min(2, v)]}`;
    case 'wriggler': return 'tadpole';
    case 'spinewarden': return 'guardian';
    case 'elderwarden': return 'guardian_elder';
    case 'coilshell': return 'nautilus';
    case 'rotshell': return 'zombie_nautilus';
    default: return null;
  }
}
