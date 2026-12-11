import { hash2 } from '../rng';
import type { BiomeId } from './biomes';

export type KarstKind = 'tower' | 'pillar';

export interface KarstSpec { cell: number; chance: number; rMin: number; rMax: number; hMin: number; hMax: number }

export const KARST: Record<KarstKind, KarstSpec> = {
  tower: { cell: 30, chance: 0.62, rMin: 6, rMax: 12, hMin: 26, hMax: 72 },
  pillar: { cell: 15, chance: 0.82, rMin: 2.5, rMax: 5.5, hMin: 34, hMax: 104 },
};

export const KARST_BIOME: Record<KarstKind, BiomeId> = { tower: 'tower_karst', pillar: 'pillar_forest' };

const TOWER_HOSTS = new Set<BiomeId>(['jungle', 'plains', 'meadow', 'island']);
const PILLAR_HOSTS = new Set<BiomeId>(['forest', 'dark_forest', 'birch_forest', 'dappled_forest', 'taiga', 'old_growth_taiga', 'cherry_grove']);

const KARST_CLOSED = new Set<BiomeId>(['ocean', 'deep_ocean', 'warm_ocean', 'beach', 'river', 'desert', 'badlands', 'swamp', 'mangrove_swamp', 'mushroom_fields']);

export function karstOpen(b: BiomeId, cold: boolean): boolean {
  return !cold && !KARST_CLOSED.has(b) && b !== 'tower_karst' && b !== 'pillar_forest';
}

export function karstHost(b: BiomeId): KarstKind | null {
  return TOWER_HOSTS.has(b) ? 'tower' : PILLAR_HOSTS.has(b) ? 'pillar' : null;
}

export interface KarstCell { x: number; z: number; r: number; h: number; rot: number; p1: number; p2: number }

export function karstCell(seed: number, kind: KarstKind, gx: number, gz: number, scale: number): KarstCell | null {
  const s = KARST[kind], c = s.cell * scale;
  const h = hash2(gx, gz, seed ^ (kind === 'tower' ? 0x6a1f : 0x91c3));
  if ((h & 0xffff) / 65536 >= s.chance) return null;
  const h2 = hash2(gz, gx, seed ^ 0x4b77);
  const f = (v: number) => (v & 0xff) / 255;
  const m = 0.22 * c;
  return {
    x: gx * c + m + f(h >>> 16) * (c - 2 * m),
    z: gz * c + m + f(h >>> 24) * (c - 2 * m),
    r: (s.rMin + f(h2) * (s.rMax - s.rMin)) * scale,
    h: (s.hMin + Math.pow(f(h2 >>> 8), 1.4) * (s.hMax - s.hMin)) * scale,
    rot: f(h2 >>> 16) * Math.PI,
    p1: f(h2 >>> 24) * Math.PI * 2,
    p2: f(h >>> 8) * Math.PI * 2,
  };
}

export function karstProfile(kind: KarstKind, cell: KarstCell, x: number, z: number): number {
  const dx = x + 0.5 - cell.x, dz = z + 0.5 - cell.z;
  const a = Math.atan2(dz, dx);
  if (kind === 'tower') {
    const re = cell.r * (1 + 0.16 * Math.sin(3 * a + cell.p1) + 0.09 * Math.sin(5 * a + cell.p2));
    const t = Math.hypot(dx, dz) / re;
    if (t <= 1) return cell.h * (1 - 0.4 * Math.pow(t, 2.4));
    if (t >= 1.3) return 0;
    return cell.h * 0.6 * Math.pow(1 - (t - 1) / 0.3, 0.7);
  }
  const c = Math.cos(cell.rot), s = Math.sin(cell.rot);
  const u = Math.abs(dx * c + dz * s), v = Math.abs(-dx * s + dz * c);
  const re = cell.r * (1 + 0.1 * Math.sin(4 * a + cell.p1));
  const t = Math.pow(Math.pow(u, 4) + Math.pow(v, 4), 0.25) / re;
  if (t <= 1) return cell.h * (1 - 0.05 * Math.pow(t, 4));
  if (t >= 1.25) return 0;
  return cell.h * 0.95 * Math.pow(1 - (t - 1) / 0.25, 0.5);
}

export function karstRock(kind: KarstKind, y: number, wx: number, wz: number, stone: number, light: number, dark: number, warm: number): number {
  const wob = ((hash2(wx >> 2, wz >> 2, 0x5eed) & 3) - 1);
  const band = Math.floor((y + wob) / (kind === 'tower' ? 5 : 7));
  const k = hash2(band, kind === 'tower' ? 17 : 29, 0xb4d) & 7;
  if (kind === 'tower') return k < 2 ? light : k === 2 ? dark : k === 7 ? warm : stone;
  return k === 0 ? warm : k === 2 ? dark : k < 5 ? light : stone;
}
