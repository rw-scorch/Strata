import { I, armorItemId } from '../items';
import { B } from '../blocks';
import { JavaRandom, selectEnchants } from '../enchants';
import type { ItemStack } from '../inventory';
import type { Rng } from '../rng';
import type { MobType } from './mobs';

export const BOBBER_CODE = 60002;
export const ROPE_CODE = 60003;
export const LINE_MAX = 32;
export const BITE_BIT = 1 << 20;

type Entry = [number, number, (r: Rng) => ItemStack];
const one = (id: number) => (): ItemStack => ({ id, count: 1 });
const worn = (id: number, max: number, top: number) => (r: Rng): ItemStack => ({ id, count: 1, dmg: Math.floor(max * top * r.next()) || undefined });
const magic = (id: number, max: number) => (r: Rng): ItemStack => {
  const s: ItemStack = { id, count: 1 };
  if (max) { const d = Math.floor(max * 0.25 * r.next()); if (d) s.dmg = d; }
  const list = selectEnchants(new JavaRandom(r.nextU32()), id === I.ENCHANTED_BOOK ? I.BOOK : id, 30, true);
  if (list.length) s.en = Object.fromEntries(list);
  return s;
};

const FISH: Entry[] = [[I.RAW_COD, 60, one(I.RAW_COD)], [I.RAW_SALMON, 25, one(I.RAW_SALMON)], [I.TROPICAL_FISH, 2, one(I.TROPICAL_FISH)], [I.PUFFERFISH, 13, one(I.PUFFERFISH)]];
const JUNK: Entry[] = [
  [B.LILY_PAD, 17, one(B.LILY_PAD)], [armorItemId(0, 3), 10, worn(armorItemId(0, 3), 65, 0.9)], [I.LEATHER, 10, one(I.LEATHER)], [I.BONE, 10, one(I.BONE)],
  [I.POTION, 10, one(I.POTION)], [I.STRING, 5, one(I.STRING)], [I.FISHING_ROD, 2, worn(I.FISHING_ROD, 64, 0.9)], [I.BOWL, 10, one(I.BOWL)], [I.STICK, 5, one(I.STICK)],
  [I.INK_SAC, 1, () => ({ id: I.INK_SAC, count: 10 })], [I.TRIPWIRE_HOOK, 10, one(I.TRIPWIRE_HOOK)], [I.ROTTEN_FLESH, 10, one(I.ROTTEN_FLESH)],
];
const TREASURE: Entry[] = [[I.NAME_TAG, 1, one(I.NAME_TAG)], [I.SADDLE, 1, one(I.SADDLE)], [I.BOW, 1, magic(I.BOW, 384)], [I.FISHING_ROD, 1, magic(I.FISHING_ROD, 64)], [I.ENCHANTED_BOOK, 1, magic(I.ENCHANTED_BOOK, 0)], [I.NAUTILUS_SHELL, 1, one(I.NAUTILUS_SHELL)]];
export const FISH_JUNK = JUNK.filter((e) => e[0] !== I.FISHING_ROD).map((e) => e[0]);
export const FISH_TREASURE = TREASURE.filter((e) => e[0] !== I.FISHING_ROD && e[0] !== I.BOW).map((e) => e[0]);

function pick(r: Rng, list: Entry[]): ItemStack {
  let n = r.int(list.reduce((s, e) => s + e[1], 0));
  for (const e of list) { if ((n -= e[1]) < 0) return e[2](r); }
  return list[0][2](r);
}

export function fishLoot(r: Rng, luck: number, open: boolean): ItemStack {
  const pools: [number, Entry[]][] = [[Math.max(0, 85 - luck), FISH], [Math.max(0, 10 - 2 * luck), JUNK], ...(open ? [[5 + 2 * luck, TREASURE] as [number, Entry[]]] : [])];
  let n = r.int(pools.reduce((s, p) => s + p[0], 0));
  for (const [w, list] of pools) { if ((n -= w) < 0) return pick(r, list); }
  return pick(r, FISH);
}

export function biteWait(r: Rng, lure: number): number { return Math.max(20, 100 + r.int(501) - lure * 100); }
export function biteWindow(r: Rng): number { return 20 + r.int(21); }

export function ownerHash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) & 0xfffff;
}

export const LEASH_SNAP = 10;
export const LEASHABLE = new Set<MobType>([
  'woolhorn', 'mudsnout', 'fernhen', 'loamhide', 'sporehide', 'thistlekit', 'windmane', 'longear', 'packtrot', 'greyfang', 'hearthpaw', 'junglepaw',
  'ironward', 'frostward', 'lavastrider', 'hoglin', 'zoglin', 'rustbrush', 'hivewing', 'inkbear', 'mimicwing', 'cragleaper', 'frostmaw', 'spitwool',
  'shellroller', 'dunestrider', 'mossnout', 'chimewisp', 'bogleaper', 'mudgill', 'wavedancer', 'inkjet', 'glimmerjet', 'coilshell', 'driftling', 'cloudhulk',
]);
