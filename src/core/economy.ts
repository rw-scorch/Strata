import { B, CB, NB } from './blocks';
import { I, ITEMS, getItem, toolId, armorId, SPECIAL_IDS } from './items';
import { RECIPES, SMELTING, ingredientExample } from './crafting';
import type { ItemStack } from './inventory';

export const LISTING_FEE = 0.02;
export const MIN_FEE = 1;
export const MAX_LISTINGS = 10;
export const MAX_ORDERS = 10;
export const LISTING_HOURS = 48;
export const BOX_MAX = 200;
export const MAX_PRICE = 1_000_000_000;

const BASE: [number, number][] = [
  [B.DIRT, 1], [B.GRASS, 1], [B.COBBLESTONE, 1], [B.STONE, 2], [B.SAND, 1], [B.GRAVEL, 1], [B.CLAY, 6], [B.SNOW, 2], [B.ICE, 3],
  [B.OAK_LOG, 4], [B.BIRCH_LOG, 4], [B.SPRUCE_LOG, 4], [B.JUNGLE_LOG, 4], [B.OBSIDIAN, 30], [B.MUD, 1], [B.CACTUS, 3],
  [B.SUGAR_CANE, 3], [B.DANDELION, 2], [B.POPPY, 2], [B.RED_MUSHROOM, 3], [B.BROWN_MUSHROOM, 3], [B.LILY_PAD, 4],
  [B.OAK_SAPLING, 2], [B.BIRCH_SAPLING, 2], [B.SPRUCE_SAPLING, 2], [B.JUNGLE_SAPLING, 2], [B.FERN, 1], [B.TALL_GRASS, 1],
  [I.COAL, 8], [I.CHARCOAL, 6], [I.IRON_INGOT, 25], [I.GOLD_INGOT, 40], [I.AETHERITE, 200], [I.EMERALD, 150], [I.FLINT, 3],
  [I.FEATHER, 3], [I.STRING, 4], [I.BONE, 4], [I.LEATHER, 8], [I.ROTTEN_FLESH, 2], [I.RAW_PORK, 5], [I.RAW_MUTTON, 5], [I.RAW_POULTRY, 4],
  [I.COOKED_PORK, 9], [I.COOKED_MUTTON, 9], [I.COOKED_POULTRY, 8], [I.WHEAT, 3], [I.SEEDS, 1], [I.APPLE, 6], [I.CLAY_BALL, 1],
  [I.LAPIS, 6], [I.REDSTONE, 4], [I.ENDER_PEARL, 30], [I.QUARTZ, 6], [I.GHAST_TEAR, 60], [I.BLAZE_ROD, 25], [I.GUNPOWDER, 5],
];

const PRICES: Record<string, number> = {
  ancient_debris: 500, nether_star: 12000, elytra: 8000, dragon_egg: 25000, dragon_head: 3000, dragon_breath: 60,
  heart_of_the_sea: 1500, nautilus_shell: 80, trident: 900, totem_of_undying: 400, shulker_shell: 350,
  wither_skeleton_skull: 1500, wither_skeleton_skull_block: 1500, echo_shard: 250, sniffer_egg: 400, turtle_egg: 60, turtle_scute: 40,
  armadillo_scute: 15, rabbit_foot: 30, rabbit_hide: 3, rabbit: 4, beef: 5, cod: 4, salmon: 5, tropical_fish: 8, pufferfish: 10,
  ink_sac: 4, glow_ink_sac: 10, spider_eye: 5, magma_cream: 12, phantom_membrane: 25, breeze_rod: 40, goat_horn: 60,
  honeycomb: 8, honey_bottle: 10, amethyst_shard: 10, prismarine_shard: 6, prismarine_crystals: 8, glowstone_dust: 5,
  experience_bottle: 20, name_tag: 80, enchanted_book: 150, written_book: 12, trial_key: 60, ominous_trial_key: 120, heavy_core: 400, ominous_bottle: 40, ominous_banner: 30,
  globe_banner_pattern: 100, filled_map: 5, snowball: 1, sweet_berries: 2, glow_berries: 3, melon_slice: 1, chorus_fruit: 4,
  nether_wart_item: 4, nether_wart: 4, cocoa_beans: 3, potato: 2, carrot: 2, beetroot: 2, beetroot_seeds: 1, torchflower_seeds: 15,
  pitcher_pod: 15, potion: 12, splash_potion: 16, splash_potion_healing: 18, lingering_potion: 30, ice_ball: 2,
  slime_ball: 6, mace: 2500, resin_clump: 6, starshard: 60, fishing_rod_cast: 1, cinderite_upgrade_smithing_template: 1200,
  chainmail_helmet: 70, chainmail_chestplate: 120, chainmail_leggings: 110, chainmail_boots: 60,
  sulfur: 6, potent_sulfur: 14, cinnabar: 10, sulfur_spike: 4, starfall_ore: 80,
  coal_ore: 10, copper_ore: 8, iron_ore: 26, gold_ore: 42, redstone_ore: 20, lapis_ore: 32, aetherite_ore: 220, emerald_ore: 170,
  nether_quartz_ore: 8, nether_gold_ore: 12, gilded_blackstone: 15,
  tuff: 1, calcite: 2, dripstone_block: 2, pointed_dripstone: 2, netherrack: 1, blackstone: 1, basalt: 1, soul_sand: 2, soul_soil: 2,
  crimson_nylium: 2, warped_nylium: 2, end_stone: 2, cobbled_deepslate: 1, mycelium: 3, podzol: 2, rooted_dirt: 1, red_sand: 1,
  moss_block: 2, pale_moss_block: 3, pale_hanging_moss: 2, sculk: 4, sculk_vein: 2, sculk_sensor: 60, sculk_shrieker: 120, sculk_catalyst: 200,
  crying_obsidian: 40, reinforced_deepslate: 60, budding_amethyst: 80, amethyst_cluster: 40, small_amethyst_bud: 4, medium_amethyst_bud: 8,
  large_amethyst_bud: 12, powder_snow: 2, brittle_ice: 1, frosted_ice: 1, ice_crystal: 3, icicle: 2, chiseled_soulshale: 5,
  bamboo: 1, bamboo_sapling: 1, stripped_bamboo_block: 3, mangrove_roots: 2, mangrove_propagule: 2, wither_rose: 25, spore_blossom: 30,
  azalea: 3, flowering_azalea: 4, vine: 1, kelp: 1, kelp_plant: 1, seagrass: 1, tall_seagrass: 1, shroomlight: 6, nether_wart_block: 30,
  warped_wart_block: 6, glow_lichen: 2, hanging_roots: 1, big_dripleaf: 3, big_dripleaf_stem: 1, small_dripleaf: 4, cobweb: 6, dead_bush: 1,
  sweet_berry_bush: 2, leaf_litter: 1, bush: 2, firefly_bush: 5, short_dry_grass: 1, tall_dry_grass: 1, shelf_mushroom: 3, red_shrub: 2,
  pumpkin: 4, carved_pumpkin: 4, cake: 12, chorus_flower: 15, chorus_plant: 2, creaking_heart: 80, wet_sponge: 80, bee_nest: 60, bee_nest_full: 70,
  beehive_full: 40, frogspawn: 5, bell: 150, spawner: 500, trial_spawner: 500, trial_spawner_active: 500, trial_spawner_ejecting: 500, trial_spawner_ominous: 500, trial_spawner_active_ominous: 500, trial_spawner_ejecting_ominous: 500, vault: 300, vault_active: 300, vault_ominous: 300, vault_active_ominous: 300, end_portal_frame: 200, mushroom_stem: 2,
  copper_golem_statue: 60, suspicious_sand: 5, suspicious_gravel: 5, double_grass: 1, large_fern: 1, snowy_grass: 1, farmland: 1, dirt_path: 1,
  grass: 1, dirt: 1, bedrock: 1, water: 1, lava: 1, fire: 1, soul_fire: 1, nether_portal: 1, end_portal: 1, end_gateway: 1,
  redstone_wire: 4, tripwire: 2, piston_head: 1, moving_piston: 1, ext_block: 1, slab: 1, stairs: 1, slab3: 1, stairs3: 1, furnace_lit: 7, redstone_lamp_lit: 30,
  unlit_redstone_torch: 4, daylight_detector_inverted: 20, oak_door: 2, wheat: 3, carrots: 2, potatoes: 2, beetroots: 2, cocoa: 3,
  torchflower_crop: 15, pitcher_crop: 15, pitcher_plant: 15, torchflower: 15, cave_vines: 1, cave_vines_lit: 3,
};

const FAMILIES: [RegExp, number][] = [
  [/^deepslate_(.+)_ore$/, -1], [/^(exposed|weathered|oxidized)_/, -1], [/^waxed_.*copper_golem_statue$/, -1],
  [/^music_disc_/, 120], [/_pottery_sherd$/, 40], [/_map$/, 40], [/_candle_cake$|^candle_cake$/, 12],
  [/^infested_/, 1], [/^suspicious_(sand|gravel)_\d$/, 5], [/^sea_pickle/, 3], [/_froglight$/, 40],
  [/^dead_.*coral/, 1], [/coral_block$/, 6], [/coral(_fan)?$/, 4],
  [/_(log|stem)$/, 4], [/_leaves$/, 1], [/_sapling$/, 2], [/_fungus$/, 3], [/_roots$/, 1], [/_vines$/, 1], [/^nether_sprouts$/, 1],
  [/mushroom_block$/, 2], [/_concrete$/, 2], [/^attached_|_stem$/, 1],
  [/tulip$|^(cornflower|lily_of_the_valley|allium|azure_bluet|blue_orchid|oxeye_daisy|sunflower|lilac|rose_bush|peony|pink_petals|wildflowers|cactus_flower|open_eyeblossom|closed_eyeblossom)$/, 2],
];

const MADE = new Set<number>();
for (const r of RECIPES) MADE.add(r.result);
for (const s of SMELTING) MADE.add(s.result);

function familyPrice(key: string): number | undefined {
  for (const [re, v] of FAMILIES) if (re.test(key)) return v;
  return undefined;
}

let unpriced: string[] = [];

export function unpricedItems(): string[] {
  defaultSellPrices();
  return unpriced;
}

export const NEVER_STOCK = new Set<number>([...SPECIAL_IDS, I.ELYTRA, CB.DRAGON_EGG, CB.END_PORTAL_FRAME, CB.END_PORTAL, CB.END_GATEWAY]);
const NEVER_SELL = new Set<number>([I.BOW_PULL0, I.BOW_PULL1, I.BOW_PULL2, I.CROSSBOW_PULL0, I.CROSSBOW_PULL1, I.CROSSBOW_PULL2, I.CROSSBOW_LOADED]);

function fallbackPrice(id: number): number {
  const it = getItem(id);
  if (!it) return 0;
  if (it.tool) return Math.max(5, it.tool.tier * 20);
  if (it.armor) return Math.max(5, it.armor.points * 15);
  if (it.food) return Math.max(1, it.food.hunger);
  return it.kind === 'block' ? 1 : 2;
}

let cache: Map<number, number> | null = null;

export function defaultSellPrices(): Map<number, number> {
  if (cache) return cache;
  const m = new Map<number, number>(BASE);
  const byKey = new Map<string, number>();
  for (const it of ITEMS) if (it && !byKey.has(it.key)) byKey.set(it.key, it.id);
  const later: [number, string][] = [];
  for (const it of ITEMS) {
    if (!it || m.has(it.id)) continue;
    const exact = PRICES[it.key];
    if (exact !== undefined) { m.set(it.id, exact); continue; }
    if (/_armor_trim_smithing_template$/.test(it.key)) { m.set(it.id, 400); continue; }
    if (MADE.has(it.id)) continue;
    const fam = familyPrice(it.key);
    if (fam === -1) later.push([it.id, it.key]);
    else if (fam !== undefined) m.set(it.id, fam);
  }
  const busy = new Set<number>();
  let loops = 0;
  const value = (id: number): number => {
    if (m.has(id)) return m.get(id)!;
    if (busy.has(id)) { loops++; return 0; }
    const before = loops;
    busy.add(id);
    let best = 0;
    for (const r of RECIPES) {
      if (r.result !== id) continue;
      const ings = r.shapeless ?? r.pattern!.join('').split('').filter((c) => c !== ' ').map((c) => r.key![c]);
      let total = 0, ok = true;
      for (const ing of ings) { const v = value(ingredientExample(ing)); if (!v) { ok = false; break; } total += v; }
      if (ok) best = Math.max(best, (total * 0.9) / r.count);
    }
    for (const s of SMELTING) if (s.result === id) { const v = value(ingredientExample(s.input)); if (v) best = Math.max(best, v * 1.2); }
    busy.delete(id);
    const out = best >= 1 ? Math.floor(best) : best > 0 ? 1 : 0;
    if (out > 0 || loops === before) m.set(id, out);
    return out;
  };
  const of = (key: string): number => { const id = byKey.get(key); return id === undefined ? 0 : m.get(id) ?? value(id); };
  for (const [id, key] of later) {
    const ore = /^deepslate_(.+_ore)$/.exec(key), stage = /^(?:waxed_)?(?:exposed|weathered|oxidized)_(.+)$/.exec(key) ?? /^waxed_(.+)$/.exec(key);
    const src = ore ? of(ore[1]) : stage ? of(stage[1] === 'copper' ? 'copper_block' : stage[1]) || of(`copper_${stage[1]}`) : 0;
    if (src) m.set(id, src);
  }
  for (const it of ITEMS) if (it) value(it.id);
  const ingot = of('cinderite_ingot');
  for (const it of ITEMS) {
    if (!it || m.get(it.id)) continue;
    const up = /^cinderite_(pickaxe|axe|shovel|sword|hoe|spear|helmet|chestplate|leggings|boots)$/.exec(it.key);
    const from = up ? of(`aetherite_${up[1]}`) : 0;
    if (from && ingot) m.set(it.id, Math.floor((from + ingot) * 0.9));
  }
  for (const it of ITEMS) {
    if (!it || m.get(it.id)) continue;
    const sp = /^amethyst_(pickaxe|axe|shovel|hoe|sword)$/.exec(it.key);
    if (sp) m.set(it.id, Math.floor(of(`cinderite_${sp[1]}`) * 1.5));
  }
  const bucket = m.get(I.BUCKET) || 60;
  const filled: Record<string, number> = { milk_bucket: 2, powder_snow_bucket: 3, cod_bucket: of('cod'), salmon_bucket: of('salmon'), tropical_fish_bucket: of('tropical_fish'), pufferfish_bucket: of('pufferfish'), axolotl_bucket: 60, tadpole_bucket: 10, sulfur_cube_bucket: 20, amethyst_bucket: 4000 };
  for (const [key, extra] of Object.entries(filled)) { const id = byKey.get(key); if (id !== undefined && !m.get(id)) m.set(id, bucket + extra); }
  m.set(I.WATER_BUCKET, bucket + 1);
  m.set(I.LAVA_BUCKET, bucket + 8);
  unpriced = [];
  for (const it of ITEMS) if (it && !m.get(it.id)) { m.set(it.id, fallbackPrice(it.id)); if (!NEVER_SELL.has(it.id)) unpriced.push(it.key); }
  for (const id of NEVER_SELL) m.set(id, 0);
  cache = m;
  return m;
}

export function sellValue(st: ItemStack, prices: Map<number, number>): number {
  const per = prices.get(st.id) ?? 0;
  if (!per) return 0;
  const d = getItem(st.id);
  const max = d?.tool?.durability ?? d?.durability;
  const wear = max && st.dmg ? Math.max(0, 1 - st.dmg / max) : 1;
  return Math.floor(per * st.count * wear);
}

export interface ShopEntry { key: string; id: number; count: number; price: number; }
export interface ShopCategory { id: string; name: string; icon: number; items: ShopEntry[]; shards?: boolean; }

const e = (key: string, id: number, count: number, price: number): ShopEntry => ({ key, id, count, price });

export const SHOP: ShopCategory[] = [
  { id: 'food', name: 'Food', icon: I.COOKED_PORK, items: [
    e('bread', I.BREAD, 16, 240), e('cooked_pork', I.COOKED_PORK, 16, 320), e('cooked_mutton', I.COOKED_MUTTON, 16, 320), e('cooked_poultry', I.COOKED_POULTRY, 16, 280),
    e('apple', I.APPLE, 16, 200), e('mushroom_stew', I.MUSHROOM_STEW, 1, 60), e('golden_apple', I.GOLDEN_APPLE, 1, 2500),
  ] },
  { id: 'gear', name: 'Gear', icon: toolId(4, 3), items: [
    e('iron_sword', toolId(2, 3), 1, 600), e('iron_pickaxe', toolId(2, 0), 1, 800), e('iron_axe', toolId(2, 1), 1, 800), e('iron_shovel', toolId(2, 2), 1, 300),
    e('iron_helmet', armorId(1, 0), 1, 1000), e('iron_chestplate', armorId(1, 1), 1, 1600), e('iron_leggings', armorId(1, 2), 1, 1400), e('iron_boots', armorId(1, 3), 1, 800),
    e('aetherite_sword', toolId(4, 3), 1, 6000), e('aetherite_pickaxe', toolId(4, 0), 1, 8000), e('aetherite_chestplate', armorId(3, 1), 1, 16000),
    e('aetherite_helmet', armorId(3, 0), 1, 10000), e('aetherite_leggings', armorId(3, 2), 1, 14000), e('aetherite_boots', armorId(3, 3), 1, 8000),
    e('bow', I.BOW, 1, 400), e('arrow', I.ARROW, 16, 120), e('shield', I.SHIELD, 1, 500),
  ] },
  { id: 'blocks', name: 'Blocks', icon: B.BRICKS, items: [
    e('oak_log', B.OAK_LOG, 64, 1200), e('spruce_log', B.SPRUCE_LOG, 64, 1200), e('stone', B.STONE, 64, 500), e('stone_bricks', B.STONE_BRICKS, 64, 900),
    e('bricks', B.BRICKS, 64, 1500), e('glass', B.GLASS, 64, 1100), e('sandstone', B.SANDSTONE, 64, 700), e('smooth_stone', B.SMOOTH_STONE, 64, 1000),
    e('white_wool', B.WHITE_WOOL, 16, 600), e('torch', B.TORCH, 16, 120), e('glowstone', B.GLOWSTONE, 16, 1600), e('packed_ice', B.PACKED_ICE, 16, 900),
  ] },
  { id: 'farming', name: 'Farming', icon: I.WHEAT, items: [
    e('wheat_seeds', I.SEEDS, 16, 60), e('sugar_cane', B.SUGAR_CANE, 16, 200), e('cactus', B.CACTUS, 16, 200), e('bone_meal', I.BONE_MEAL, 16, 200),
    e('oak_sapling', B.OAK_SAPLING, 8, 120), e('birch_sapling', B.BIRCH_SAPLING, 8, 120), e('jungle_sapling', B.JUNGLE_SAPLING, 8, 160), e('hay_block', B.HAY_BLOCK, 8, 900),
    e('bucket', I.BUCKET, 1, 300), e('water_bucket', I.WATER_BUCKET, 1, 400),
  ] },
  { id: 'rare', name: 'Rare', icon: I.AETHERITE, items: [
    e('obsidian', B.OBSIDIAN, 8, 1600), e('bookshelf', B.BOOKSHELF, 4, 1400), e('emerald', I.EMERALD, 1, 900), e('aetherite', I.AETHERITE, 1, 1500),
    e('lapis_lazuli', I.LAPIS, 16, 400), e('ender_pearl', I.ENDER_PEARL, 4, 600), e('experience_bottle', I.EXPERIENCE_BOTTLE, 8, 1600), e('glow_ink_sac', I.GLOW_INK_SAC, 4, 500), e('prismarine_shard', I.PRISMARINE_SHARD, 16, 320), e('prismarine_crystals', I.PRISMARINE_CRYSTALS, 8, 360),
    e('ender_chest', NB.ENDER_CHEST, 1, 2500), e('lily_pad', B.LILY_PAD, 8, 300), e('golden_apple_8', I.GOLDEN_APPLE, 8, 19000), e('lava_bucket', I.LAVA_BUCKET, 1, 1200),
  ] },
];

export const SHOP_MAX_CATS = 9;
export const SHOP_MAX_ITEMS = 45;

export function cloneShop(c: ShopCategory[] = SHOP): ShopCategory[] { return c.map((k) => ({ ...k, items: k.items.map((i) => ({ ...i })) })); }

export function validShop(raw: unknown): ShopCategory[] | null {
  if (!Array.isArray(raw) || raw.length > SHOP_MAX_CATS) return null;
  const out: ShopCategory[] = [];
  const keys = new Set<string>();
  for (const c of raw as Record<string, unknown>[]) {
    if (c && typeof c === 'object' && c.shards) continue;
    if (!c || typeof c !== 'object' || !Array.isArray(c.items) || c.items.length > SHOP_MAX_ITEMS) return null;
    const id = String(c.id ?? '').replace(/[^a-z0-9_]/gi, '').slice(0, 24).toLowerCase(), name = String(c.name ?? '').slice(0, 24).trim();
    const icon = Number(c.icon);
    if (!id || !name || !getItem(icon)) return null;
    const items: ShopEntry[] = [];
    for (const i of c.items as Record<string, unknown>[]) {
      const iid = Number(i?.id), count = Math.floor(Number(i?.count)), price = Math.floor(Number(i?.price));
      let key = String(i?.key ?? '').replace(/[^a-z0-9_]/gi, '').slice(0, 40).toLowerCase();
      if (!getItem(iid) || NEVER_SELL.has(iid) || NEVER_STOCK.has(iid) || !(count >= 1 && count <= 64) || !(price >= 1 && price <= MAX_PRICE)) return null;
      if (!key) key = getItem(iid)!.key;
      let k = key, n = 2;
      while (keys.has(k)) k = `${key}_${n++}`;
      keys.add(k);
      items.push({ key: k, id: iid, count, price });
    }
    out.push({ id, name, icon, items });
  }
  return out;
}

export function shopEntry(key: string, cat: ShopCategory[] = SHOP): ShopEntry | null {
  for (const c of cat) for (const it of c.items) if (it.key === key) return it;
  return null;
}

export function money(n: number): string {
  const a = Math.abs(n), sign = n < 0 ? '-' : '';
  if (a >= 1e9) return `${sign}$${trim(a / 1e9)}B`;
  if (a >= 1e6) return `${sign}$${trim(a / 1e6)}M`;
  if (a >= 1e3) return `${sign}$${trim(a / 1e3)}K`;
  return `${sign}$${Math.floor(a)}`;
}

function trim(v: number): string { return (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, ''); }

export function parseMoney(s: string): number | null {
  const m = /^\$?(\d+(?:\.\d+)?)([kmb])?$/i.exec(s.trim());
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] ?? '').toLowerCase() as 'k' | 'm' | 'b'] ?? 1;
  const v = Math.floor(Number(m[1]) * mult);
  return Number.isFinite(v) && v > 0 && v <= MAX_PRICE ? v : null;
}

export function fee(price: number): number { return Math.max(MIN_FEE, Math.ceil(price * LISTING_FEE)); }

export interface AhListing { id: number; seller: string; sellerName: string; item: ItemStack; price: number; expires: number; }
export interface BuyOrder { id: number; buyer: string; buyerName: string; itemId: number; wanted: number; filled: number; each: number; expires: number; }
export interface EcoStats { money: number; kills: number; deaths: number; playtime: number; }

export type EcoView =
  | { v: 'shop'; cat: string | null }
  | { v: 'ah'; page: number; pages: number; tab: 'all' | 'mine'; q: string; items: AhListing[] }
  | { v: 'orders'; page: number; pages: number; tab: 'all' | 'mine'; items: BuyOrder[] }
  | { v: 'box'; items: ItemStack[] };
