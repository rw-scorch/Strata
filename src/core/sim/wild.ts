import type { MobType } from './mobs';
import type { TradeOffer } from '../trades';
import { I, dyeId } from '../items';
import { B, CB, SB, WB, XB, XV, SPB } from '../blocks';

export const WB_VARIANT = 63, WB_BABY = 1 << 6, WB_TAME = 1 << 7, WB_A = 1 << 8, WB_B = 1 << 9, WB_C = 1 << 10, WB_HELD_SHIFT = 11;

export const FOX_COATS = ['red', 'snow'] as const;
const SNOWY = new Set(['snowy_tundra', 'snowy_mountains', 'ice_spikes']);
export function foxCoat(biome: string | null): number { return biome && SNOWY.has(biome) ? 1 : 0; }

export const PANDA_GENES = ['normal', 'lazy', 'worried', 'playful', 'aggressive', 'weak', 'brown'] as const;
const RECESSIVE = new Set([5, 6]);
export function pandaVariant(main: number, hidden: number): number { return (main % 7) * 7 + (hidden % 7); }
export function pandaGenes(v: number): [number, number] { return [Math.floor(v / 7) % 7, v % 7]; }
export function pandaLook(v: number): number { const [m, h] = pandaGenes(v); return RECESSIVE.has(m) && h !== m ? 0 : m; }
const PANDA_ROLL = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6] as const;
export function pandaWild(r: () => number): number { return pandaVariant(PANDA_ROLL[Math.floor(r() * PANDA_ROLL.length)], PANDA_ROLL[Math.floor(r() * PANDA_ROLL.length)]); }
export function pandaChild(a: number, b: number, r: () => number): number {
  const pick = (v: number) => { const g = pandaGenes(v); return r() < 1 / 32 ? Math.floor(r() * 7) : g[r() < 0.5 ? 0 : 1]; };
  return pandaVariant(pick(a), pick(b));
}

export const PARROT_COATS = ['red_blue', 'blue', 'green', 'yellow_blue', 'grey'] as const;
export const LLAMA_COATS = ['creamy', 'white', 'brown', 'gray'] as const;
export const LLAMA_TRADER = 4;

export const GOAT_SCREAMER = 1, GOAT_LEFT = 2, GOAT_RIGHT = 4;
export const GOAT_HORNS = ['ponder', 'sing', 'seek', 'feel', 'admire', 'call', 'yearn', 'dream'] as const;
export function goatHorn(screamer: boolean, roll: number): number { return (screamer ? 4 : 0) + Math.min(3, Math.floor(roll * 4)); }
export const RAM_MIN = 600, RAM_MAX = 6000, HORN_COOLDOWN = 140;

export interface WildPick { type: MobType; min: number; max: number }
type Row = [MobType, number, number, number];
const TABLE: Record<string, Row[]> = {
  taiga: [['rustbrush', 1, 2, 4]],
  old_growth_taiga: [['rustbrush', 1, 2, 4]],
  snowy_tundra: [['rustbrush', 4, 2, 4], ['frostmaw', 1, 1, 2]],
  ice_spikes: [['frostmaw', 1, 1, 2]],
  jungle: [['inkbear', 1, 1, 2], ['mimicwing', 2, 1, 2]],
  tower_karst: [['inkbear', 2, 1, 2], ['mimicwing', 1, 1, 2]],
  snowy_mountains: [['cragleaper', 1, 2, 3]],
  mountains: [['cragleaper', 2, 1, 3], ['spitwool', 1, 2, 4]],
  savanna: [['spitwool', 1, 2, 4], ['shellroller', 2, 1, 2]],
  badlands: [['shellroller', 1, 1, 2]],
  desert: [['dunestrider', 1, 1, 1]],
};
export function pickWildMob(biome: string | null, roll: number): WildPick | null {
  const rows = biome ? TABLE[biome] : undefined;
  if (!rows) return null;
  let total = 0;
  for (const r of rows) total += r[1];
  let x = roll * total;
  for (const r of rows) { x -= r[1]; if (x < 0) return { type: r[0], min: r[2], max: r[3] }; }
  const r = rows[rows.length - 1];
  return { type: r[0], min: r[2], max: r[3] };
}

export const SCAFFOLD_REACH = 7;
export function scaffoldReach(x: number, z: number, solidBelow: (x: number, z: number) => boolean, isScaf: (x: number, z: number) => boolean): number {
  if (!isScaf(x, z)) return SCAFFOLD_REACH;
  const seen = new Set<string>([`${x},${z}`]);
  let front: [number, number][] = [[x, z]];
  for (let d = 0; d < SCAFFOLD_REACH; d++) {
    const next: [number, number][] = [];
    for (const [cx, cz] of front) {
      if (solidBelow(cx, cz)) return d;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, nz = cz + dz, k = `${nx},${nz}`;
        if (seen.has(k) || !isScaf(nx, nz)) continue;
        seen.add(k); next.push([nx, nz]);
      }
    }
    front = next;
    if (!front.length) break;
  }
  return SCAFFOLD_REACH;
}

export const HIVE_STAY_NECTAR = 2400, BEE_CROPS = 10, BEE_GROW_CHANCE = 30;
export const HONEY_MAX = 5, HIVE_CAP = 3, NECTAR_TICKS = 400, POLLEN_LIFE = 2400, HIVE_STAY = 600, BEE_ANGER = 500, STING_LIFE = 1200, BEE_RANGE = 22;
export const SCUTE_MIN = 6000, SCUTE_MAX = 12000, ROLL_RANGE = 7, ROLL_HOLD = 80;
export const SNIFF_EVERY = 1200, SNIFF_DIG = 120, SNIFF_RANGE = 10, SNIFFED_MEMORY = 20, EGG_HATCH = 24000, EGG_HATCH_MOSS = 12000;
export const SNIFF_SOIL = new Set<number>([B.GRASS, B.DIRT, B.MUD, CB.MOSS_BLOCK, CB.ROOTED_DIRT, B.SNOWY_GRASS]);
export const ALLAY_RANGE = 32, ALLAY_LEASH = 64, NOTE_TICKS = 600, ALLAY_CARRY = 64;
export const TRADER_EVERY = 24000, TRADER_LIFE = 48000, TRADER_RANGE = 48;
export const FREEZE_START = 140, FREEZE_EVERY = 40;
export const DASH_COOLDOWN = 55, DASH_SPEED = 16;
export const SPIT_RANGE = 10, SPIT_EVERY = 40;
export const PARROT_TAME = 10, FOX_SLEEP_SCAN = 40, FOX_HUNT_RANGE = 16;

export function wildTexture(type: MobType, bits: number): string | null {
  const v = bits & WB_VARIANT, a = !!(bits & WB_A), b = !!(bits & WB_B);
  switch (type) {
    case 'rustbrush': return (v === 1 ? 'fox_snow' : 'fox') + (a ? '_sleep' : '');
    case 'hivewing': return 'bee' + (a ? '_angry' : '') + (b ? '_nectar' : '');
    case 'inkbear': { const g = pandaLook(v); return g === 0 ? 'panda' : `panda_${PANDA_GENES[g]}`; }
    case 'mimicwing': return `parrot_${PARROT_COATS[v % PARROT_COATS.length]}`;
    case 'cragleaper': return 'goat';
    case 'frostmaw': return 'polarbear';
    case 'wayfarer': return 'wandering_trader';
    case 'shellroller': return 'armadillo';
    case 'mossnout': return 'sniffer';
    case 'chimewisp': return 'allay';
    default: return null;
  }
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Sale = [number, number, number, number];
const SALES: Sale[] = [
  [B.OAK_SAPLING, 1, 5, 8], [B.BIRCH_SAPLING, 1, 5, 8], [B.SPRUCE_SAPLING, 1, 5, 8], [B.JUNGLE_SAPLING, 1, 5, 8], [SPB + 3, 1, 5, 8], [SPB + 19, 1, 5, 8],
  [B.SAND, 1, 8, 8], [SB.RED_SAND, 1, 4, 6], [B.CACTUS, 3, 1, 8], [B.SUGAR_CANE, 1, 1, 8], [B.PUMPKIN, 1, 1, 4], [B.LILY_PAD, 1, 2, 5],
  [B.FERN, 1, 1, 12], [B.DANDELION, 1, 1, 12], [B.POPPY, 1, 1, 12], [B.VINE, 1, 1, 12], [B.KELP, 3, 1, 12], [WB.BAMBOO, 1, 2, 8],
  [CB.MOSS_BLOCK, 1, 2, 5], [B.PACKED_ICE, 3, 1, 6], [XB + XV.BLUE_ICE, 6, 1, 6], [I.GUNPOWDER, 1, 1, 8], [I.NAUTILUS_SHELL, 5, 1, 5],
  [I.SLIME_BALL, 4, 1, 5], [I.SEEDS, 1, 1, 12], [I.TROPICAL_FISH_BUCKET, 5, 1, 4], [I.PUFFERFISH_BUCKET, 5, 1, 4], [I.GLOWSTONE_DUST, 2, 1, 5],
];
const DYES = ['red', 'yellow', 'green', 'white', 'blue', 'light_blue', 'lime', 'pink', 'magenta', 'orange', 'purple', 'cyan', 'brown', 'gray', 'light_gray', 'black'];
const BUYS: [number, number, number][] = [[I.MILK_BUCKET, 1, 2], [I.WATER_BUCKET, 1, 2], [B.HAY_BLOCK, 1, 2], [I.BAKED_POTATO, 4, 2]];

export function wanderOffers(seed: number): TradeOffer[] {
  const r = mulberry(seed);
  const out: TradeOffer[] = [];
  const pool = SALES.filter(([id]) => id > 0).slice();
  const dye = DYES[Math.floor(r() * DYES.length)];
  pool.push([dyeId(dye as never), 1, 3, 12]);
  const buy = BUYS[Math.floor(r() * BUYS.length)];
  if (buy[0]) out.push({ cost: [{ id: buy[0], count: buy[1] }], give: { id: I.EMERALD, count: buy[2] }, tier: 0, max: 2, xp: 1 });
  for (let i = 0; i < 6 && pool.length; i++) {
    const [id, price, n, max] = pool.splice(Math.floor(r() * pool.length), 1)[0];
    out.push({ cost: [{ id: I.EMERALD, count: price }], give: { id, count: n }, tier: 0, max, xp: 1 });
  }
  return out;
}
