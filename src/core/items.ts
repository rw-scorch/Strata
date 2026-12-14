import { TRIM_PATTERNS, PATTERN_NAMES, TEMPLATE_BASE } from './trimData';
import { DISCS } from './discs';
import { BLOCKS, B, CB, ToolType, COLORS, COLOR_NAMES, DyeColor, SHAPE_MATS, slabItem, stairsItem, shapeBase, SIGN_BASE, HANGING_SIGN_BASE, CHAIN, isShulker, bedId, STRAW_BED, FLOWER_POT, statueId } from './blocks';

export type ItemKind = 'block' | 'tool' | 'food' | 'armor' | 'material' | 'bucket' | 'placer';
export type CreativeTab = 'building' | 'nature' | 'functional' | 'tools' | 'combat' | 'food' | 'materials';

export interface ToolInfo { type: ToolType; tier: number; speed: number; damage: number; durability: number; }
export interface FoodInfo { hunger: number; saturation: number; }
export interface ArmorInfo { slot: 0 | 1 | 2 | 3; points: number; durability: number; }

export interface ItemDef {
  id: number;
  key: string;
  name: string;
  desc: string;
  kind: ItemKind;
  maxStack: number;
  texture: string;
  blockIcon: boolean;
  places?: number;
  placeMeta?: number;
  tool?: ToolInfo;
  food?: FoodInfo;
  armor?: ArmorInfo;
  fuel?: number;
  durability?: number;
  tab: CreativeTab;
  tint?: number;
  special?: string;
}

export const I = {
  GLOW_BERRIES: 4096,
  SHIELD: 490, ENDER_PEARL: 491,
  EYE_OF_ENDER: 492, END_CRYSTAL: 493, CHORUS_FRUIT: 494, POPPED_CHORUS_FRUIT: 495, SHULKER_SHELL: 496, ELYTRA: 497, FIREWORK_ROCKET: 498, DRAGON_BREATH: 499, EXPERIENCE_BOTTLE: 500, TOTEM: 508, SPLASH_HEALING: 509, BOAT_BASE: 510, CHEST_BOAT_BASE: 800, SIGN_BASE: 808, HANGING_SIGN_BASE: 816, CHAIN: 824, STARSHARD: 825, AMETHYST_PICKAXE: 826, AMETHYST_AXE: 827, AMETHYST_SHOVEL: 828, AMETHYST_HOE: 829, AMETHYST_SWORD: 830, AMETHYST_BUCKET: 831, SULFUR_CUBE_BUCKET: 832, WIND_CHARGE: 833, BREEZE_ROD: 834, ITEM_FRAME: 501, GLOW_ITEM_FRAME: 502, HOPPER_MINECART: 503, CHEST_MINECART: 504, GLOW_INK_SAC: 505, PRISMARINE_SHARD: 506, PRISMARINE_CRYSTALS: 507,
  STICK: 256, APPLE: 258, COAL: 260, CHARCOAL: 261, IRON_INGOT: 262, FLINT: 263, AETHERITE: 264,
  GOLD_INGOT: 265, FEATHER: 266, STRING: 267, BONE: 268, LEATHER: 269, RAW_PORK: 270, COOKED_PORK: 271,
  RAW_MUTTON: 272, COOKED_MUTTON: 273, RAW_POULTRY: 274, COOKED_POULTRY: 275, SEEDS: 276, WHEAT: 277,
  BREAD: 278, CLAY_BALL: 279, DOOR: 280, BRICK: 281, BUCKET: 282, WATER_BUCKET: 283, LAVA_BUCKET: 284,
  ROTTEN_FLESH: 285, PAPER: 286, BOOK: 287, RED_DYE: 288, YELLOW_DYE: 289, ARROW: 290, GOLDEN_APPLE: 291, BOWL: 292, MUSHROOM_STEW: 293, BOW: 294, EMERALD: 295, BOW_PULL0: 296, BOW_PULL1: 297, BOW_PULL2: 298, BONE_MEAL: 299,
  CINDERITE_SPEAR: 1000, COPPER_INGOT: 364, TRIAL_KEY: 365, INK_SAC: 366, COCOA_BEANS: 367, SHEARS: 368, COOKIE: 369, DRIED_KELP: 370, REDSTONE: 371, GUNPOWDER: 372, FLINT_AND_STEEL: 373, MINECART: 374, TNT_MINECART: 375, CROSSBOW: 376, CROSSBOW_PULL0: 377, CROSSBOW_PULL1: 378, CROSSBOW_PULL2: 379, CROSSBOW_LOADED: 380, MACE: 381, SPEAR: 382, ENCHANTED_BOOK: 388, LAPIS: 389, GOLD_NUGGET: 390, QUARTZ: 391, IRON_NUGGET: 392, TRIPWIRE_HOOK: 393, GHAST_TEAR: 394, MAGMA_CREAM: 395, BLAZE_ROD: 396, BLAZE_POWDER: 397, NETHER_WART: 398, WITHER_SKULL: 399, CINDERITE_SCRAP: 421, CINDERITE_INGOT: 422, UPGRADE_TEMPLATE: 423, SADDLE: 424, FUNGUS_STICK: 425,
  RAW_BEEF: 835, STEAK: 836, MILK_BUCKET: 837, RAW_RABBIT: 838, COOKED_RABBIT: 839, RABBIT_HIDE: 840, RABBIT_FOOT: 841, RABBIT_STEW: 842, SWEET_BERRIES: 843, SNOWBALL: 844, SUGAR: 845, RAW_COD: 846, COOKED_COD: 847,
  SLIME_BALL: 848, SPIDER_EYE: 849, GLOWSTONE_DUST: 850, PHANTOM_MEMBRANE: 851, DISC_BASE: 852,
  RAW_SALMON: 870, COOKED_SALMON: 871, TROPICAL_FISH: 872, PUFFERFISH: 873, COD_BUCKET: 874, SALMON_BUCKET: 875, TROPICAL_FISH_BUCKET: 876, PUFFERFISH_BUCKET: 877, AXOLOTL_BUCKET: 878, TADPOLE_BUCKET: 879,
  TURTLE_SCUTE: 940, TURTLE_HELMET: 941, NAUTILUS_SHELL: 942, HEART_OF_THE_SEA: 943,
  HONEY_BOTTLE: 944, HONEYCOMB: 945, GOAT_HORN: 946, WOLF_ARMOR: 947, ARMADILLO_SCUTE: 948, TORCHFLOWER_SEEDS: 949, PITCHER_POD: 950, POWDER_SNOW_BUCKET: 951,
  BANNER_BASE: 952, OMINOUS_BANNER: 968, BRUSH: 969, OMINOUS_BOTTLE: 970, SHERD_BASE: 972, PATTERN_BASE: 985, AMETHYST_SHARD: 988, SPYGLASS: 989, ECHO_SHARD: 990, RECOVERY_COMPASS: 991, NETHER_STAR: 992, ICE_BALL: 996, CUSHION_BASE: 1193, POTION: 997, SPLASH_POTION: 998, LINGERING_POTION: 999, TIPPED_ARROW: 1019, FERMENTED_SPIDER_EYE: 1020, RESIN_BRICK: 993, PALE_OAK_BOAT: 994, PALE_OAK_CHEST_BOAT: 995, HARNESS_BASE: 914,
  FISHING_ROD: 588, FISHING_ROD_CAST: 589, LEAD: 590, ARMOR_STAND: 591, PAINTING: 592, TRIDENT: 593, EMPTY_MAP: 594, FILLED_MAP: 595, BUNDLE: 661,
  POTATO: 426, BAKED_POTATO: 427, CARROT: 428, BEETROOT: 429, BEETROOT_SEEDS: 430, BEETROOT_SOUP: 431, PUMPKIN_PIE: 432, MELON_SLICE: 433, MELON_SEEDS: 3010, PUMPKIN_SEEDS: 3011, GOLDEN_CARROT: 434, GLISTERING_MELON: 435, COMPASS: 436, CLOCK: 437, NAME_TAG: 438, GLASS_BOTTLE: 439, WRITABLE_BOOK: 461, WRITTEN_BOOK: 4100, OMINOUS_TRIAL_KEY: 4101,
} as const;

const NEW_DYES = COLORS.filter((c) => c !== 'red' && c !== 'yellow');
export function dyeId(c: DyeColor): number { return c === 'red' ? 288 : c === 'yellow' ? 289 : 350 + NEW_DYES.indexOf(c); }

export const TOOL_MATERIALS = ['wood', 'stone', 'iron', 'gold', 'aetherite', 'cinderite'] as const;
export const TOOL_TYPES: ToolType[] = ['pickaxe', 'axe', 'shovel', 'sword', 'hoe'];
export const ARMOR_MATERIALS = ['leather', 'iron', 'gold', 'aetherite', 'cinderite'] as const;
export const ARMOR_SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'] as const;

export const SHERD_NAMES: [string, string][] = [['angler', 'Angler'], ['archer', 'Archer'], ['arms_up', 'Arms Up'], ['blade', 'Blade'], ['brewer', 'Brewer'], ['explorer', 'Explorer'], ['miner', 'Miner'], ['mourner', 'Mourner'], ['plenty', 'Plenty'], ['prize', 'Prize'], ['shelter', 'Shelter'], ['skull', 'Skull'], ['snort', 'Snort'],
  ['burn', 'Burn'], ['danger', 'Danger'], ['flow', 'Flow'], ['friend', 'Friend'], ['guster', 'Guster'], ['heart', 'Heart'], ['heartbreak', 'Heartbreak'], ['howl', 'Howl'], ['scrape', 'Scrape'], ['sheaf', 'Sheaf']];
export const SHERD_FIRST = 13, SHERD2_BASE = 4102, SHERD_COUNT = SHERD_NAMES.length;
export function sherdItem(n: number): number { return n <= 0 || n > SHERD_COUNT ? 0 : n <= SHERD_FIRST ? 972 + n - 1 : SHERD2_BASE + n - SHERD_FIRST - 1; }
export function sherdIndex(id: number): number { return id >= 972 && id < 972 + SHERD_FIRST ? id - 971 : id >= SHERD2_BASE && id < SHERD2_BASE + SHERD_COUNT - SHERD_FIRST ? id - SHERD2_BASE + SHERD_FIRST + 1 : 0; }
export function toolId(material: number, type: number): number { return 300 + material * 5 + type; }
export function armorId(material: number, slot: number): number { return 330 + material * 4 + slot; }
export const COPPER_TOOL_BASE = 575, COPPER_ARMOR_BASE = 580, CHAIN_ARMOR_BASE = 584;
export const ARMOR_LAYER_MATS = ['leather', 'iron', 'gold', 'aetherite', 'cinderite', 'copper', 'chainmail'] as const;
export function toolInfo(id: number): { m: number; t: number } | null {
  if (id >= 300 && id < 330) return { m: Math.floor((id - 300) / 5), t: (id - 300) % 5 };
  if (id >= COPPER_TOOL_BASE && id < COPPER_TOOL_BASE + 5) return { m: 6, t: id - COPPER_TOOL_BASE };
  return null;
}
export function armorInfo(id: number): { m: number; s: number } | null {
  if (id >= 330 && id < 350) return { m: Math.floor((id - 330) / 4), s: (id - 330) % 4 };
  if (id >= COPPER_ARMOR_BASE && id < COPPER_ARMOR_BASE + 4) return { m: 5, s: id - COPPER_ARMOR_BASE };
  if (id >= CHAIN_ARMOR_BASE && id < CHAIN_ARMOR_BASE + 4) return { m: 6, s: id - CHAIN_ARMOR_BASE };
  return null;
}
export function toolItemId(m: number, t: number): number { return m === 6 ? COPPER_TOOL_BASE + t : toolId(m, t); }
export function armorItemId(m: number, s: number): number { return m === 5 ? COPPER_ARMOR_BASE + s : m === 6 ? CHAIN_ARMOR_BASE + s : armorId(m, s); }

const items: ItemDef[] = [];
export const ITEMS = items;

function add(d: Omit<ItemDef, 'blockIcon' | 'maxStack' | 'tab'> & Partial<Pick<ItemDef, 'blockIcon' | 'maxStack' | 'tab'>>): void {
  if (items[d.id]) throw new Error(`item id ${d.id} is taken by ${items[d.id].key}, wanted for ${d.key}`);
  items[d.id] = { blockIcon: false, maxStack: 64, tab: 'materials', ...d };
}

const TAB_FOR_CATEGORY: Record<string, CreativeTab> = {
  building: 'building', nature: 'nature', functional: 'functional', ore: 'nature', plants: 'nature', hidden: 'nature',
};

for (const b of BLOCKS) {
  if (!b || b.id === 0) continue;
  const flat = b.render === 'cross' || b.render === 'crop' || b.render === 'torch' || b.render === 'ladder' || b.render === 'door' || b.render === 'redstone' || b.render === 'rail' || b.render === 'fire' || b.render === 'portal' || b.render === 'bars' || b.render === 'cave' || b.key === 'lantern' || b.key === 'soul_lantern';
  if (b.key === 'slab2' || b.key === 'stairs2' || b.render === 'sign' || b.key === 'chain') continue;
  if (b.render === 'fence' && b.id === B.NETHER_BRICK_FENCE) { add({ id: b.id, key: b.key, name: b.name, desc: b.desc, kind: 'block', places: b.id, texture: 'nether_brick_fence_item', blockIcon: false, tab: 'building' }); continue; }
  add({
    id: b.id, key: b.key, name: b.name, desc: b.desc, kind: 'block', places: b.ext !== undefined ? 218 : b.species ? b.species.base : b.id, placeMeta: b.ext ?? (b.species ? b.species.s << 4 : undefined),
    texture: b.render === 'door' ? (b.id === 42 ? 'oak_door_item' : b.key) : b.render === 'redstone' || b.render === 'rail' ? b.faces.py : b.faces.pz, blockIcon: !flat, tab: TAB_FOR_CATEGORY[b.category] ?? 'building',
  });
}

for (let id = 0; id < items.length; id++) if (items[id] && isShulker(id)) items[id].maxStack = 1;
{ const it = items[FLOWER_POT]; if (it) { it.blockIcon = false; it.texture = 'flower_pot'; } }
for (const c of COLORS) { const it = items[bedId(c)]; if (it) { it.texture = `${c}_bed`; it.blockIcon = false; it.maxStack = 1; } }
for (let w = 0; w < 2; w++) for (let st = 0; st < 4; st++) { const id = statueId(st, !!w), b = BLOCKS[id]; add({ id, key: b.key, name: b.name, desc: b.desc, kind: 'block', places: id, texture: b.key, blockIcon: false, maxStack: 64, tab: 'functional' }); }
add({ id: STRAW_BED, key: 'straw_bed', name: 'Straw Bed', desc: BLOCKS[STRAW_BED].desc, kind: 'block', places: STRAW_BED, texture: 'straw_bed', blockIcon: false, maxStack: 16, tab: 'functional' });

export const SPEAR_MATS = [
  { key: 'wooden', name: 'Wooden', dmg: 2, dur: 59 }, { key: 'stone', name: 'Stone', dmg: 3, dur: 131 }, { key: 'iron', name: 'Iron', dmg: 4, dur: 250 },
  { key: 'golden', name: 'Golden', dmg: 2, dur: 32 }, { key: 'aetherite', name: 'Diamond', dmg: 5, dur: 1561 },
  { key: 'copper', name: 'Copper', dmg: 2, dur: 190 }, { key: 'cinderite', name: 'Netherite', dmg: 5, dur: 2031 },
];
export function spearId(i: number): number { return i < 6 ? I.SPEAR + i : I.CINDERITE_SPEAR; }
export function spearIndex(id: number): number { return id >= I.SPEAR && id < I.SPEAR + 6 ? id - I.SPEAR : id === I.CINDERITE_SPEAR ? 6 : -1; }

SHAPE_MATS.forEach((m, i) => {
  add({ id: slabItem(i), key: `${m.key}_slab`, name: `${m.name} Slab`, desc: 'Half a block. Place two of the same together for a full block.', kind: 'block', places: shapeBase(i, false), placeMeta: i & 31, texture: BLOCKS[m.id]?.faces.py ?? 'stone', tab: 'building' });
  add({ id: stairsItem(i), key: `${m.key}_stairs`, name: `${m.name} Stairs`, desc: 'Climb without jumping. Place on the underside of a block to turn them upside down.', kind: 'block', places: shapeBase(i, true), placeMeta: i & 31, texture: BLOCKS[m.id]?.faces.py ?? 'stone', tab: 'building' });
});

const mat = (id: number, key: string, name: string, desc: string, extra: Partial<ItemDef> = {}) =>
  add({ id, key, name, desc, kind: 'material', texture: key, ...extra });

mat(I.BONE_MEAL, 'bone_meal', 'Bone Meal', 'Speeds up crops and saplings. Scatter it on grass for flowers.', {});
mat(I.STICK, 'stick', 'Stick', 'Handles for tools and torches.', { fuel: 5 });
mat(I.COAL, 'coal', 'Coal', 'Burns hot and long. Fuels furnaces and torches.', { fuel: 80 });
mat(I.CHARCOAL, 'charcoal', 'Charcoal', 'Smelted wood. Burns like coal.', { fuel: 80 });
mat(I.IRON_INGOT, 'iron_ingot', 'Iron Ingot', 'Forged from ore. Strong tools await.');
mat(I.GOLD_INGOT, 'gold_ingot', 'Gold Ingot', 'Soft but swift. Gold tools mine fast and wear quickly.');
mat(I.AETHERITE, 'aetherite', 'Diamond', 'A crystal from the deep strata. The finest tool material.');
mat(I.FLINT, 'flint', 'Flint', 'A sharp stone knapped from gravel.');
mat(I.GUNPOWDER, 'blastpowder', 'Gunpowder', 'Coal, flint and Emberdust ground together. Packs a punch.');
add({ id: I.MINECART, key: 'minecart', name: 'Minecart', desc: 'Place it on a rail and climb in. Hold forward to give it a push.', kind: 'material', texture: 'minecart', maxStack: 1, tab: 'tools' });
add({ id: I.TNT_MINECART, key: 'tnt_minecart', name: 'Minecart with TNT', desc: 'A minecart carrying TNT. Lit by Activator Rails, fire, a hard landing or breaking it on the move. Faster carts blast harder.', kind: 'material', texture: 'tnt_minecart', maxStack: 1, tab: 'combat' });
add({ id: I.CROSSBOW, key: 'crossbow', name: 'Crossbow', desc: 'Hold to load an arrow, then tap to fire. Hits harder and flies flatter than a bow.', kind: 'material', texture: 'crossbow_standby', maxStack: 1, durability: 465, tab: 'combat' });
for (let i = 0; i < 3; i++) add({ id: I.CROSSBOW_PULL0 + i, key: `crossbow_pulling_${i}`, name: 'Crossbow', desc: '', kind: 'material', texture: `crossbow_pulling_${i}`, maxStack: 1, tab: 'combat' });
add({ id: I.CROSSBOW_LOADED, key: 'crossbow_arrow', name: 'Crossbow', desc: '', kind: 'material', texture: 'crossbow_arrow', maxStack: 1, tab: 'combat' });
add({ id: I.MACE, key: 'mace', name: 'Mace', desc: 'Strike while falling: every block you drop adds damage, and the impact throws back everyone nearby. Landing a smash cancels your fall damage.', kind: 'material', texture: 'mace', maxStack: 1, durability: 500, tab: 'combat' });
SPEAR_MATS.forEach((m, i) => add({ id: spearId(i), key: `${m.key}_spear`, name: `${m.name} Spear`, desc: 'Jab from 2 to 4.5 blocks away. Hold use to lower it for a charge: anything you run into takes damage that grows with your closing speed.', kind: 'material', texture: `${m.key}_spear`, maxStack: 1, durability: m.dur, tab: 'combat' }));
add({ id: I.SHIELD, key: 'shield', name: 'Shield', desc: 'Hold use to raise it. Blocks attacks and arrows from the front. Works from your off hand too. An axe blow knocks it down for a moment.', kind: 'material', texture: 'shield', maxStack: 1, durability: 336, tab: 'combat' });
add({ id: I.ENDER_PEARL, key: 'ender_pearl', name: 'Ender Pearl', desc: 'Throw it to teleport where it lands. The landing stings a little.', kind: 'material', texture: 'ender_pearl', maxStack: 16, tab: 'materials' });
add({ id: I.EYE_OF_ENDER, key: 'ender_eye', name: 'Eye of Ender', desc: 'Throw it and it flies toward the nearest stronghold. Set twelve in the portal frames to open the End.', kind: 'material', texture: 'ender_eye', tab: 'materials' });
add({ id: I.END_CRYSTAL, key: 'end_crystal', name: 'End Crystal', desc: 'Place on obsidian or bedrock. Four on the exit portal summon the Ender Dragon again. Explodes when hit.', kind: 'material', texture: 'end_crystal', tab: 'combat' });
add({ id: I.CHORUS_FRUIT, key: 'chorus_fruit', name: 'Chorus Fruit', desc: 'Eating it teleports you somewhere nearby. Smelt it into popped chorus fruit.', kind: 'food', texture: 'chorus_fruit', food: { hunger: 4, saturation: 2.4 }, tab: 'food' });
add({ id: I.POPPED_CHORUS_FRUIT, key: 'popped_chorus_fruit', name: 'Popped Chorus Fruit', desc: 'Crafts into purpur blocks and end rods.', kind: 'material', texture: 'popped_chorus_fruit', tab: 'materials' });
add({ id: I.SHULKER_SHELL, key: 'shulker_shell', name: 'Shulker Shell', desc: 'Two shells and a chest make a shulker box.', kind: 'material', texture: 'shulker_shell', tab: 'materials' });
add({ id: I.ELYTRA, key: 'elytra', name: 'Elytra', desc: 'Wear in the chest slot, then jump while falling to glide. Fireworks give a boost. Only found aboard End ships.', kind: 'armor', texture: 'elytra', maxStack: 1, durability: 432, armor: { slot: 1, points: 0, durability: 432 }, tab: 'combat' });
add({ id: I.FIREWORK_ROCKET, key: 'firework_rocket', name: 'Firework Rocket', desc: 'Launch it for a show, or use it while gliding for a burst of speed.', kind: 'material', texture: 'firework_rocket', tab: 'tools' });
for (const [i, k] of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove'].entries()) add({ id: I.BOAT_BASE + i, key: `${k}_boat`, name: `${k.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')} Boat`, desc: 'Place it on water and climb in. Forward and back to row, left and right to turn. Crouch to get out. Flies across ice.', kind: 'material', texture: `${k}_boat`, maxStack: 1, tab: 'tools' });
for (const [i, k] of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove'].entries()) add({ id: I.CHEST_BOAT_BASE + i, key: `${k}_chest_boat`, name: `${k.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')} Boat with Chest`, desc: 'A boat with a chest in the back: room for one rider and 27 stacks. Crouch and use it to open the chest.', kind: 'material', texture: `${k}_chest_boat`, maxStack: 1, tab: 'tools' });
for (const [i, k] of ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove'].entries()) {
  const n = k.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  add({ id: I.SIGN_BASE + i, key: `${k}_sign`, name: `${n} Sign`, desc: 'Place on the ground or a wall, then write on it. Use it again to edit the side you face. Dye recolours the text, a Glow Ink Sac makes it shine.', kind: 'placer', places: SIGN_BASE + i, texture: `${k}_sign`, maxStack: 16, fuel: 10, tab: 'functional' });
  add({ id: I.HANGING_SIGN_BASE + i, key: `${k}_hanging_sign`, name: `${n} Hanging Sign`, desc: 'Hang it under a block, or on the side of one for a bracket. Crouch while placing to angle it freely.', kind: 'placer', places: HANGING_SIGN_BASE + i, texture: `${k}_hanging_sign`, maxStack: 16, fuel: 10, tab: 'functional' });
}
add({ id: I.CHAIN, key: 'chain', name: 'Chain', desc: 'Iron links. Runs along whichever face you place it on, and holds hanging signs and lanterns.', kind: 'placer', places: CHAIN, texture: 'chain_item', tab: 'functional' });
export const PALE_OAK_WOOD_INDEX = 8;
export function boatWood(id: number): number { return id >= I.BOAT_BASE && id < I.BOAT_BASE + 8 ? id - I.BOAT_BASE : id >= I.CHEST_BOAT_BASE && id < I.CHEST_BOAT_BASE + 8 ? id - I.CHEST_BOAT_BASE : id === I.PALE_OAK_BOAT || id === I.PALE_OAK_CHEST_BOAT ? PALE_OAK_WOOD_INDEX : -1; }
export function isChestBoat(id: number): boolean { return (id >= I.CHEST_BOAT_BASE && id < I.CHEST_BOAT_BASE + 8) || id === I.PALE_OAK_CHEST_BOAT; }
export function boatItem(wood: number, chest: boolean): number { return wood === PALE_OAK_WOOD_INDEX ? (chest ? I.PALE_OAK_CHEST_BOAT : I.PALE_OAK_BOAT) : (chest ? I.CHEST_BOAT_BASE : I.BOAT_BASE) + wood; }
add({ id: I.PALE_OAK_BOAT, key: 'pale_oak_boat', name: 'Pale Oak Boat', desc: 'Place it on water and climb in. Forward and back to row, left and right to turn. Crouch to get out. Flies across ice.', kind: 'material', texture: 'pale_oak_boat', maxStack: 1, fuel: 60, tab: 'tools' });
add({ id: I.PALE_OAK_CHEST_BOAT, key: 'pale_oak_chest_boat', name: 'Pale Oak Boat with Chest', desc: 'A boat with a chest in the back: room for one rider and 27 stacks. Crouch and use it to open the chest.', kind: 'material', texture: 'pale_oak_chest_boat', maxStack: 1, fuel: 60, tab: 'tools' });
add({ id: I.TOTEM, key: 'totem_of_undying', name: 'Totem of Undying', desc: 'Hold it in either hand. When a blow would kill you, it shatters instead and pulls you back with regeneration and absorption.', kind: 'material', texture: 'totem_of_undying', maxStack: 1, tab: 'combat' });
add({ id: I.SPLASH_HEALING, key: 'splash_potion_healing', name: 'Splash Potion of Healing', desc: 'Throw it to heal everyone in the splash by up to 4 hearts. Throw it at your feet to heal yourself mid-fight.', kind: 'material', texture: 'splash_potion_healing', maxStack: 1, tab: 'combat' });
add({ id: I.EXPERIENCE_BOTTLE, key: 'experience_bottle', name: "Bottle o' Enchanting", desc: 'Throw it and it shatters into 3 to 11 experience for whoever is closest.', kind: 'material', texture: 'experience_bottle', tab: 'tools' });
add({ id: I.ITEM_FRAME, key: 'item_frame', name: 'Item Frame', desc: 'Hang it on a wall, floor or ceiling and set any item in it. Use it again to turn the item.', kind: 'material', texture: 'item_frame', tab: 'functional' });
add({ id: I.GLOW_ITEM_FRAME, key: 'glow_item_frame', name: 'Glow Item Frame', desc: 'An item frame whose contents shine in the dark.', kind: 'material', texture: 'glow_item_frame', tab: 'functional' });
add({ id: I.HOPPER_MINECART, key: 'hopper_minecart', name: 'Minecart with Hopper', desc: 'Rolls along rails, drawing items from containers above and gathering items it passes. Hoppers below can empty it. Powered Activator Rails switch it off.', kind: 'material', texture: 'hopper_minecart', maxStack: 1, tab: 'tools' });
add({ id: I.CHEST_MINECART, key: 'chest_minecart', name: 'Minecart with Chest', desc: 'A rolling chest. Open it to load cargo; hoppers can fill and empty it.', kind: 'material', texture: 'chest_minecart', maxStack: 1, tab: 'tools' });
add({ id: I.GLOW_INK_SAC, key: 'glow_ink_sac', name: 'Glow Ink Sac', desc: 'Faintly luminous ink. Combine with an Item Frame to make it glow.', kind: 'material', texture: 'glow_ink_sac', tab: 'materials' });
add({ id: I.STARSHARD, key: 'starshard', name: 'Starshard', desc: 'A splinter of a fallen star. Only found where one has landed.', kind: 'material', texture: 'starshard', tab: 'materials' });
add({ id: I.PRISMARINE_SHARD, key: 'prismarine_shard', name: 'Prismarine Shard', desc: 'A sharp sea-green shard. Builds prismarine blocks.', kind: 'material', texture: 'prismarine_shard', tab: 'materials' });
add({ id: I.PRISMARINE_CRYSTALS, key: 'prismarine_crystals', name: 'Prismarine Crystals', desc: 'Glowing crystals. Four shards and five crystals make a Sea Lantern.', kind: 'material', texture: 'prismarine_crystals', tab: 'materials' });
add({ id: I.DRAGON_BREATH, key: 'dragon_breath', name: "Dragon's Breath", desc: 'Bottled from the purple cloud the Ender Dragon breathes.', kind: 'material', texture: 'dragon_breath', tab: 'materials' });
add({ id: I.FLINT_AND_STEEL, key: 'firestriker', name: 'Flint and Steel', desc: 'Strike it on TNT to light the fuse.', kind: 'material', texture: 'firestriker', maxStack: 1, durability: 64, tab: 'tools' });
mat(I.FEATHER, 'feather', 'Feather', 'Plucked from a Chicken. Fletches arrows.');
mat(I.STRING, 'string', 'Silk Thread', 'Spun by a Spider. Strong and fine. Lay it between two tripwire hooks to make a tripwire.', { kind: 'placer', places: 1627 });
mat(I.BONE, 'bone', 'Bone', 'Left behind by a Skeleton.');
mat(I.LEATHER, 'leather', 'Leather', 'Tough Pig hide for armour and books.');
mat(I.SEEDS, 'wheat_seeds', 'Wheat Seeds', 'Plant on farmland near water.', { kind: 'placer', places: B.WHEAT });
mat(I.WHEAT, 'wheat', 'Wheat', 'Harvested grain. Bake into bread.');
mat(I.CLAY_BALL, 'clay_ball', 'Clay Lump', 'Fire in a furnace to make a brick.');
mat(I.BRICK, 'brick', 'Brick', 'A fired clay brick.');
mat(I.PAPER, 'paper', 'Paper', 'Pressed sugar cane sheets.');
mat(I.BOOK, 'book', 'Book', 'Bound in hide. Shelve them as you please, or enchant it at an Enchanting Table.');
mat(I.ENCHANTED_BOOK, 'enchanted_book', 'Enchanted Book', 'Combine with gear at an Anvil to pass on its enchantments.', { maxStack: 1, tab: 'tools' });
mat(I.BLAZE_ROD, 'blaze_rod', 'Blaze Rod', 'A glowing rod dropped by a Blaze. Burns in a furnace for a long time.', { fuel: 120 });
mat(I.BLAZE_POWDER, 'blaze_powder', 'Blaze Powder', 'Fiery dust ground from a Blaze Rod.');
mat(I.NETHER_WART, 'nether_wart_item', 'Nether Wart', 'Plant it on soul sand. It grows slowly, even in the dark.', { kind: 'placer', places: B.NETHER_WART });
add({ id: I.WITHER_SKULL, key: 'wither_skeleton_skull', name: 'Wither Skeleton Skull', desc: 'A rare, blackened trophy from a Wither Skeleton. Place three on a T of soul sand or soul soil to summon the Wither.', kind: 'placer', places: 1443, texture: 'wither_skeleton_skull', tab: 'functional' });
mat(I.CINDERITE_SCRAP, 'cinderite_scrap', 'Netherite Scrap', 'Smelted from Ancient Debris. Four of these and four gold make an ingot.');
mat(I.CINDERITE_INGOT, 'cinderite_ingot', 'Netherite Ingot', 'The toughest metal there is. Upgrade Diamond gear with it at a Smithing Table.');
mat(I.UPGRADE_TEMPLATE, 'cinderite_upgrade_smithing_template', 'Netherite Upgrade', 'A smithing template found in Bastion Remnants. Used up when you upgrade Diamond gear.');
TRIM_PATTERNS.forEach((p, i) => mat(TEMPLATE_BASE + i, `${p}_armor_trim_smithing_template`, `${PATTERN_NAMES[i]} Armor Trim`, 'Smithing Template. Applies to armor: add an ingot or crystal at a Smithing Table to trim a piece.'));
add({ id: I.SADDLE, key: 'saddle', name: 'Saddle', desc: 'Put it on a Strider to ride it across lava.', kind: 'material', texture: 'saddle', maxStack: 1, tab: 'tools' });
add({ id: I.TRIDENT, key: 'trident', name: 'Trident', desc: 'Hold to wind up, release to throw. Strikes hard in melee too. Only Drowned carry them.', kind: 'material', texture: 'trident', maxStack: 1, durability: 250, tab: 'combat' });
add({ id: I.BUNDLE, key: 'bundle', name: 'Bundle', desc: "Holds a stack's worth of mixed items. Right-click items into it in your inventory, right-click it to take the newest out, or use it to empty it in front of you.", kind: 'material', texture: 'bundle', maxStack: 1, tab: 'tools' });
COLORS.forEach((c, i) => add({ id: I.BUNDLE + 1 + i, key: `${c}_bundle`, name: `${COLOR_NAMES[c]} Bundle`, desc: "A dyed bundle. Holds a stack's worth of mixed items.", kind: 'material', texture: `${c}_bundle`, maxStack: 1, tab: 'tools' }));
add({ id: I.PAINTING, key: 'painting', name: 'Painting', desc: 'Hang it on a wall. It picks the biggest picture that fits the space.', kind: 'material', texture: 'painting', maxStack: 64, tab: 'functional' });
add({ id: I.EMPTY_MAP, key: 'map', name: 'Empty Map', desc: 'Use it to draw a map of the land around you. It fills in as you carry it.', kind: 'material', texture: 'map', maxStack: 64, tab: 'tools' });
add({ id: I.FILLED_MAP, key: 'filled_map', name: 'Map', desc: 'A map of the land. Hold it to keep drawing nearby terrain, zoom it out or lock it at a cartography table, or hang it in an item frame.', kind: 'material', texture: 'filled_map', maxStack: 64, tab: 'tools' });
export type ExplorerTarget = 'ocean_monument' | 'woodland_mansion' | 'trial_chambers' | 'jungle_temple' | 'swamp_hut' | 'village_desert' | 'village_plains' | 'village_savanna' | 'village_snowy' | 'village_taiga' | 'buried_treasure' | 'ancient_city' | 'mineshaft' | 'desert_pyramid' | 'abandoned_camp' | 'warm_ocean_ruins';
export interface ExplorerDef { id: number; key: string; name: string; target: ExplorerTarget; deco: string }
export const EXPLORER_BASE = 678;
const EXPLORER_ALL: [string, string, ExplorerTarget, string, boolean][] = [
  ['ocean_monument_map', 'Ocean Monument Map', 'ocean_monument', 'ocean_monument', true],
  ['woodland_mansion_map', 'Woodland Mansion Map', 'woodland_mansion', 'woodland_mansion', false],
  ['buried_trial_chambers_map', 'Buried Trial Chambers Map', 'trial_chambers', 'trial_chambers', true],
  ['jungle_pyramid_map', 'Jungle Pyramid Map', 'jungle_temple', 'jungle_temple', true],
  ['swamp_hut_map', 'Swamp Hut Map', 'swamp_hut', 'swamp_hut', true],
  ['desert_village_map', 'Desert Village Map', 'village_desert', 'desert_village', true],
  ['plains_village_map', 'Plains Village Map', 'village_plains', 'plains_village', true],
  ['savanna_village_map', 'Savanna Village Map', 'village_savanna', 'savanna_village', false],
  ['snowy_village_map', 'Snowy Village Map', 'village_snowy', 'snowy_village', true],
  ['taiga_village_map', 'Taiga Village Map', 'village_taiga', 'taiga_village', true],
  ['buried_treasure_map', 'Buried Treasure Map', 'buried_treasure', 'red_x', false],
  ['buried_ancient_city_map', 'Buried Ancient City Map', 'ancient_city', 'ancient_city', true],
  ['buried_mineshaft_map', 'Buried Mineshaft Map', 'mineshaft', 'mineshaft', true],
  ['desert_pyramid_map', 'Desert Pyramid Map', 'desert_pyramid', 'desert_pyramid', true],
  ['abandoned_camp_map', 'Abandoned Camp Map', 'abandoned_camp', 'abandoned_camp', true],
  ['warm_ocean_ruins_map', 'Warm Ocean Ruins Map', 'warm_ocean_ruins', 'warm_ocean_ruins', true],
];
export const EXPLORER_MAPS: ExplorerDef[] = EXPLORER_ALL.flatMap(([key, name, target, deco, on], i) => (on ? [{ id: EXPLORER_BASE + i, key, name, target, deco }] : []));
export const explorerOf = (id: number): ExplorerDef | undefined => (id >= EXPLORER_BASE && id < EXPLORER_BASE + 16 ? EXPLORER_MAPS.find((d) => d.id === id) : undefined);
export const isExplorerMap = (id: number): boolean => !!explorerOf(id);
export const isMapItem = (id: number): boolean => id === I.FILLED_MAP || isExplorerMap(id);
export const explorerId = (key: string): number => EXPLORER_MAPS.find((d) => d.key === key)?.id ?? -1;
for (const d of EXPLORER_MAPS) add({ id: d.id, key: d.key, name: d.name, desc: 'An explorer map. It marks a structure to find, and fills in as you carry it. It can be copied but not zoomed out.', kind: 'material', texture: d.key, maxStack: 64, tab: 'tools' });
add({ id: I.ARMOR_STAND, key: 'armor_stand', name: 'Armor Stand', desc: 'Stand it on a block to show off a set of armor. Use armor on it to dress it, or use it empty-handed to take a piece back. Two quick punches knock it over.', kind: 'material', texture: 'armor_stand', maxStack: 16, tab: 'functional' });
add({ id: I.FISHING_ROD, key: 'fishing_rod', name: 'Fishing Rod', desc: 'Cast it into water and reel in when the bobber dips. Hooks mobs too.', kind: 'material', texture: 'fishing_rod', maxStack: 1, durability: 64, tab: 'tools' });
add({ id: I.FISHING_ROD_CAST, key: 'fishing_rod_cast', name: 'Fishing Rod', desc: '', kind: 'material', texture: 'fishing_rod_cast', maxStack: 1, tab: 'tools' });
add({ id: I.LEAD, key: 'lead', name: 'Lead', desc: 'Tie it to an animal to walk it around, or to a fence to keep it there.', kind: 'material', texture: 'lead', maxStack: 64, tab: 'tools' });
add({ id: I.FUNGUS_STICK, key: 'warped_fungus_on_a_stick', name: 'Warped Fungus on a Stick', desc: 'Hold it while riding a Strider to steer where you look. Use it for a burst of speed.', kind: 'material', texture: 'warped_fungus_on_a_stick', maxStack: 1, durability: 100, tab: 'tools' });
mat(I.GOLD_NUGGET, 'gold_nugget', 'Gold Nugget', 'A ninth of a gold ingot.');
mat(I.QUARTZ, 'quartz', 'Nether Quartz', 'A pale crystal from the Nether.');
mat(I.IRON_NUGGET, 'iron_nugget', 'Iron Nugget', 'A ninth of an iron ingot.');
mat(I.TRIPWIRE_HOOK, 'tripwire_hook', 'Tripwire Hook', 'Used to make crossbows.');
mat(I.GHAST_TEAR, 'ghast_tear', 'Ghast Tear', 'A tear wept by a Ghast. Hard to come by.');
mat(I.MAGMA_CREAM, 'magma_cream', 'Magma Cream', 'A sticky, glowing goo from Magma Cubes.');
mat(I.LAPIS, 'lapis_lazuli', 'Lapis Lazuli', 'Blue mineral. Enchanting Tables use it as fuel.');
mat(I.RED_DYE, 'red_dye', 'Crimson Dye', 'Pressed from poppies.');
mat(I.YELLOW_DYE, 'yellow_dye', 'Saffron Dye', 'Pressed from dandelions.');
mat(I.ARROW, 'arrow', 'Arrow', 'Fletched with feather and flint.', { tab: 'combat' });
add({ id: I.BOW, key: 'bow', name: 'Bow', desc: 'Hold to draw, release to loose an arrow.', kind: 'material', texture: 'bow', maxStack: 1, durability: 384, tab: 'combat' });
mat(I.EMERALD, 'emerald', 'Emerald', 'Villagers trade for these gleaming gems.');
for (const c of NEW_DYES) mat(dyeId(c), `${c}_dye`, `${COLOR_NAMES[c]} Dye`, 'Colours wool, glass, terracotta and concrete.');
mat(I.COPPER_INGOT, 'copper_ingot', 'Copper Ingot', 'Smelted from copper ore. Builds copper blocks and lamps.');
mat(I.TRIAL_KEY, 'trial_key', 'Trial Key', 'Dropped by a cleared Trial Cage. Opens a Vault.', { tab: 'tools' });
mat(I.OMINOUS_TRIAL_KEY, 'ominous_trial_key', 'Ominous Trial Key', 'Dropped by a cleared Ominous Trial Cage. Opens an Ominous Vault.', { tab: 'tools' });
mat(I.INK_SAC, 'ink_sac', 'Ink Sac', 'Dark ink. Makes black dye.');
mat(I.COCOA_BEANS, 'cocoa_beans', 'Cocoa Beans', 'Found in jungle canopies. Plant them on the side of a jungle log, or make brown dye.', { kind: 'placer', places: 1531 });
mat(I.MELON_SEEDS, 'melon_seeds', 'Melon Seeds', 'Plant on farmland with open ground beside it for the melons.', { kind: 'placer', places: 1527 });
mat(I.PUMPKIN_SEEDS, 'pumpkin_seeds', 'Pumpkin Seeds', 'Plant on farmland with open ground beside it for the pumpkins.', { kind: 'placer', places: 1528 });
for (let i = 0; i < 3; i++) add({ id: I.BOW_PULL0 + i, key: `bow_pulling_${i}`, name: 'Bow', desc: '', kind: 'material', texture: `bow_pulling_${i}`, maxStack: 1, tab: 'combat' });
mat(I.ROTTEN_FLESH, 'rotten_flesh', 'Grave Flesh', 'Edible in a pinch, but it may sicken you.', { kind: 'food', food: { hunger: 4, saturation: 0.8 } });
add({ id: I.DOOR, key: 'oak_door_item', name: 'Oak Door', desc: 'Place on the ground. Tap to open and close.', kind: 'placer', places: B.OAK_DOOR, texture: 'oak_door_item', tab: 'functional' });
add({ id: I.REDSTONE, key: 'redstone', name: 'Emberdust', desc: 'Lay it on the ground to carry an ember signal. Mined from Ember Ore.', kind: 'placer', places: B.REDSTONE_WIRE, texture: 'redstone', tab: 'functional' });
add({ id: I.BUCKET, key: 'bucket', name: 'Bucket', desc: 'Scoop up water or lava.', kind: 'bucket', texture: 'bucket', maxStack: 16, tab: 'tools' });
add({ id: I.WATER_BUCKET, key: 'water_bucket', name: 'Water Bucket', desc: 'Pour out a water source.', kind: 'bucket', texture: 'water_bucket', maxStack: 1, tab: 'tools' });
add({ id: I.LAVA_BUCKET, key: 'lava_bucket', name: 'Lava Bucket', desc: 'Pour out lava. Also a superb fuel.', kind: 'bucket', texture: 'lava_bucket', maxStack: 1, fuel: 1000, tab: 'tools' });

const food = (id: number, key: string, name: string, desc: string, hunger: number, saturation: number) =>
  add({ id, key, name, desc, kind: 'food', texture: key, food: { hunger, saturation }, tab: 'food' });
add({ id: I.POTATO, key: 'potato', name: 'Potato', desc: 'Plant it on farmland, or bake it for a proper meal.', kind: 'placer', places: B.POTATOES, texture: 'potato', food: { hunger: 1, saturation: 0.6 }, tab: 'food' });
add({ id: I.GLOW_BERRIES, key: 'glow_berries', name: 'Glow Berries', desc: 'Sweet berries that shine. Eat them, or plant them under a ceiling to grow cave vines.', kind: 'placer', places: CB.CAVE_VINES, texture: 'glow_berries', food: { hunger: 2, saturation: 0.4 }, tab: 'food' });
add({ id: I.CARROT, key: 'carrot', name: 'Carrot', desc: 'Crunchy and orange. Plant it on farmland.', kind: 'placer', places: B.CARROTS, texture: 'carrot', food: { hunger: 3, saturation: 3.6 }, tab: 'food' });
add({ id: I.BEETROOT_SEEDS, key: 'beetroot_seeds', name: 'Beetroot Seeds', desc: 'Plant on farmland to grow beetroots.', kind: 'placer', places: B.BEETROOTS, texture: 'beetroot_seeds', tab: 'food' });
food(I.BAKED_POTATO, 'baked_potato', 'Baked Potato', 'Hot, fluffy and filling.', 5, 6);
food(I.BEETROOT, 'beetroot', 'Beetroot', 'An earthy red root.', 1, 1.2);
food(I.PUMPKIN_PIE, 'pumpkin_pie', 'Pumpkin Pie', 'Sweet spiced pumpkin in a crust.', 8, 4.8);
food(I.MELON_SLICE, 'melon_slice', 'Melon Slice', 'Juicy and quick to eat.', 2, 1.2);
food(I.GOLDEN_CARROT, 'golden_carrot', 'Golden Carrot', 'A carrot wrapped in gold. Very nourishing.', 6, 14.4);
add({ id: I.BEETROOT_SOUP, key: 'beetroot_soup', name: 'Beetroot Soup', desc: 'A warming bowl of soup.', kind: 'food', texture: 'beetroot_soup', food: { hunger: 6, saturation: 7.2 }, maxStack: 1, tab: 'food' });
mat(I.GLISTERING_MELON, 'glistering_melon_slice', 'Glistering Melon Slice', 'A melon slice framed in gold nuggets.');
add({ id: I.COMPASS, key: 'compass', name: 'Compass', desc: 'Hold it to see which way the world spawn lies.', kind: 'material', texture: 'compass', maxStack: 64, tab: 'tools' });
add({ id: I.CLOCK, key: 'clock', name: 'Clock', desc: 'Hold it to see the time of day.', kind: 'material', texture: 'clock', maxStack: 64, tab: 'tools' });
add({ id: I.NAME_TAG, key: 'name_tag', name: 'Name Tag', desc: 'Rename it at an anvil, then use it on a mob to name it. Named mobs never despawn.', kind: 'material', texture: 'name_tag', maxStack: 64, tab: 'tools' });
mat(I.GLASS_BOTTLE, 'glass_bottle', 'Glass Bottle', 'Fill it from water or a cauldron to make a Water Bottle, the start of every potion.');
add({ id: I.WRITABLE_BOOK, key: 'writable_book', name: 'Book and Quill', desc: 'A book you can write in. Use it to open it, sign it to finish it, or set it on a lectern.', kind: 'material', texture: 'writable_book', maxStack: 1, tab: 'tools' });
add({ id: I.WRITTEN_BOOK, key: 'written_book', name: 'Written Book', desc: 'A signed book. Use it to read it, copy it with a Book and Quill, or set it on a lectern.', kind: 'material', texture: 'written_book', maxStack: 16, tab: 'tools' });
food(I.APPLE, 'apple', 'Apple', 'Crisp fruit from oak canopies.', 4, 2.4);
food(I.COOKIE, 'cookie', 'Cookie', 'Wheat and cocoa, baked by the batch.', 2, 0.4);
food(I.DRIED_KELP, 'dried_kelp', 'Dried Kelp', 'Salty and quick to eat.', 1, 0.6);
mat(I.SHEARS, 'shears', 'Shears', 'Clips leaves, vines, seagrass and grass cleanly.', { maxStack: 1, durability: 238, tab: 'tools' });
food(I.GOLDEN_APPLE, 'golden_apple', 'Golden Apple', 'An apple sealed in gold. Deeply restoring.', 4, 9.6);
food(I.MUSHROOM_STEW, 'mushroom_stew', 'Mushroom Stew', 'Warm and earthy.', 6, 7.2);
mat(I.BOWL, 'bowl', 'Bowl', 'Carved from planks. Holds stew.');
food(I.RAW_PORK, 'raw_pork', 'Raw Pig Haunch', 'Better cooked.', 3, 1.8);
food(I.COOKED_PORK, 'cooked_pork', 'Roast Haunch', 'Hearty and filling.', 8, 12.8);
food(I.RAW_MUTTON, 'raw_mutton', 'Raw Sheep Chop', 'Better cooked.', 2, 1.2);
food(I.COOKED_MUTTON, 'cooked_mutton', 'Seared Chop', 'Savoury and satisfying.', 6, 9.6);
food(I.RAW_POULTRY, 'raw_poultry', 'Raw Chicken', 'Better cooked.', 2, 1.2);
food(I.COOKED_POULTRY, 'cooked_poultry', 'Roast Chicken', 'A traveller staple.', 6, 7.2);
food(I.BREAD, 'bread', 'Bread', 'Baked from three wheat.', 5, 6);
food(I.RAW_BEEF, 'beef', 'Raw Beef', 'A slab from a Cow. Cook it first.', 3, 1.8);
food(I.STEAK, 'cooked_beef', 'Steak', 'Seared beef. About as filling as food gets.', 8, 12.8);
food(I.RAW_RABBIT, 'rabbit', 'Raw Rabbit', 'Lean and gamey. Better cooked.', 3, 1.8);
food(I.COOKED_RABBIT, 'cooked_rabbit', 'Cooked Rabbit', 'Roasted over a fire.', 5, 6);
food(I.RAW_COD, 'cod', 'Raw Cod', 'A fresh fish from a Fisherman. Cats and Ocelots love it.', 2, 0.4);
food(I.COOKED_COD, 'cooked_cod', 'Cooked Cod', 'Flaky white fish.', 5, 6);
add({ id: I.RABBIT_STEW, key: 'rabbit_stew', name: 'Rabbit Stew', desc: 'Rabbit, carrot, potato and mushroom in one bowl.', kind: 'food', texture: 'rabbit_stew', food: { hunger: 10, saturation: 12 }, maxStack: 1, tab: 'food' });
add({ id: I.MILK_BUCKET, key: 'milk_bucket', name: 'Milk Bucket', desc: 'Drink it to wash away every effect on you, good or bad. Use an empty bucket on a Cow to fill one.', kind: 'food', texture: 'milk_bucket', food: { hunger: 0, saturation: 0 }, maxStack: 1, tab: 'food' });
add({ id: I.SWEET_BERRIES, key: 'sweet_berries', name: 'Sweet Berries', desc: 'Tart red berries. Eat them, or plant them on grass to grow a bush.', kind: 'placer', places: 1315, texture: 'sweet_berries', food: { hunger: 2, saturation: 0.4 }, tab: 'food' });
mat(I.RABBIT_HIDE, 'rabbit_hide', 'Rabbit Hide', 'Soft and thin. Four make a piece of leather.');
mat(I.RABBIT_FOOT, 'rabbit_foot', "Rabbit's Foot", 'A lucky charm, dropped now and then by a Rabbit.');
mat(I.SUGAR, 'sugar', 'Sugar', 'Ground from sugar cane. Horses love it.');
mat(I.SNOWBALL, 'snowball', 'Snowball', 'Throw it to knock things back. Snow Golems hurl them at monsters.', { maxStack: 16, tab: 'combat' });
mat(I.SLIME_BALL, 'slime_ball', 'Slimeball', 'A wobbly green blob left by the smallest Slimes. Nine pack into a slime block.');
add({ id: I.SPIDER_EYE, key: 'spider_eye', name: 'Spider Eye', desc: 'Dropped by spiders and witches. Edible, but it poisons you.', kind: 'food', texture: 'spider_eye', food: { hunger: 2, saturation: 3.2 }, tab: 'food' });
mat(I.GLOWSTONE_DUST, 'glowstone_dust', 'Glowstone Dust', 'A pinch of shining powder. Witches carry it; four make a glowstone block.');
mat(I.PHANTOM_MEMBRANE, 'phantom_membrane', 'Phantom Membrane', 'Thin, leathery wing skin from a Phantom. Mends elytra at an anvil.');
DISCS.forEach((d, i) => add({ id: I.DISC_BASE + i, key: `music_disc_${d.key}`, name: `Music Disc`, desc: `"${d.title}". ${d.blurb} Put it in a jukebox.`, kind: 'material', texture: `music_disc_${d.tex}`, maxStack: 1, tab: 'functional' }));
food(I.RAW_SALMON, 'salmon', 'Raw Salmon', 'A river fish. Much better cooked.', 2, 0.4);
food(I.COOKED_SALMON, 'cooked_salmon', 'Cooked Salmon', 'Rich pink fish, hot off the fire.', 6, 9.6);
food(I.TROPICAL_FISH, 'tropical_fish', 'Tropical Fish', 'Bright, and barely a mouthful. Axolotls love them by the bucket.', 1, 0.2);
food(I.PUFFERFISH, 'pufferfish', 'Pufferfish', 'Eating it is a terrible idea: poison, hunger and a spinning head. A Nautilus will take one from your hand.', 1, 0.2);
export const MOB_BUCKETS: [number, string, string, string][] = [
  [I.COD_BUCKET, 'cod_bucket', 'Bucket of Cod', 'silverfin'], [I.SALMON_BUCKET, 'salmon_bucket', 'Bucket of Salmon', 'redrunner'], [I.TROPICAL_FISH_BUCKET, 'tropical_fish_bucket', 'Bucket of Tropical Fish', 'reefdart'],
  [I.PUFFERFISH_BUCKET, 'pufferfish_bucket', 'Bucket of Pufferfish', 'spinepuff'], [I.AXOLOTL_BUCKET, 'axolotl_bucket', 'Bucket of Axolotl', 'mudgill'], [I.TADPOLE_BUCKET, 'tadpole_bucket', 'Bucket of Tadpole', 'wriggler'],
];
for (const [id, key, name] of MOB_BUCKETS) add({ id, key, name, desc: 'Water with a passenger. Use it on a block to pour both out. A creature that has been in a bucket never wanders off for good.', kind: 'bucket', texture: key, maxStack: 1, tab: 'tools' });
mat(I.TURTLE_SCUTE, 'turtle_scute', 'Turtle Scute', 'A plate shed by a young turtle as it grows up. Five make a Turtle Shell.');
add({ id: I.TURTLE_HELMET, key: 'turtle_helmet', name: 'Turtle Shell', desc: 'Wear for 2 armour. Gives ten extra seconds of breath every time you go under.', kind: 'armor', maxStack: 1, texture: 'turtle_helmet', durability: 275, armor: { slot: 0, points: 2, durability: 275 }, tab: 'combat' });
mat(I.NAUTILUS_SHELL, 'nautilus_shell', 'Nautilus Shell', 'A spiral shell from the open sea. Eight around a Heart of the Sea make a Conduit.');
mat(I.HEART_OF_THE_SEA, 'heart_of_the_sea', 'Heart of the Sea', 'A blue orb from the vault of a sunken temple. The core of a Conduit.');
add({ id: I.HONEY_BOTTLE, key: 'honey_bottle', name: 'Honey Bottle', desc: 'Sweet and slow to drink. Cures poison. Four make a Honey Block.', kind: 'food', texture: 'honey_bottle', maxStack: 16, food: { hunger: 6, saturation: 1.2 }, tab: 'food' });
mat(I.HONEYCOMB, 'honeycomb', 'Honeycomb', 'Wax cut from a full hive with shears. Builds beehives and honeycomb blocks.');
add({ id: I.GOAT_HORN, key: 'goat_horn', name: 'Goat Horn', desc: 'Knocked loose when a goat rams something hard. Blow it and the call carries far. Every horn plays one of eight songs.', kind: 'material', texture: 'goat_horn', maxStack: 1, tab: 'tools' });
add({ id: I.WOLF_ARMOR, key: 'wolf_armor', name: 'Wolf Armor', desc: 'Armadillo plates for a tame wolf. It soaks up the hits until it cracks. Mend it with a scute.', kind: 'material', texture: 'wolf_armor', maxStack: 1, durability: 64, tab: 'combat' });
mat(I.ARMADILLO_SCUTE, 'armadillo_scute', 'Armadillo Scute', 'A plate an armadillo shed. Six make armour for a wolf.');
add({ id: I.TORCHFLOWER_SEEDS, key: 'torchflower_seeds', name: 'Torchflower Seeds', desc: 'Dug up by a sniffer. Plant them on farmland to grow a torchflower.', kind: 'placer', places: 1358, texture: 'torchflower_seeds', tab: 'nature' });
add({ id: I.PITCHER_POD, key: 'pitcher_pod', name: 'Pitcher Pod', desc: 'Dug up by a sniffer. Plant it on farmland to grow a pitcher plant.', kind: 'placer', places: 1359, texture: 'pitcher_pod', tab: 'nature' });
add({ id: I.POWDER_SNOW_BUCKET, key: 'powder_snow_bucket', name: 'Powder Snow Bucket', desc: 'Pour out a block of powder snow.', kind: 'bucket', texture: 'powder_snow_bucket', maxStack: 1, tab: 'tools' });
export const bannerItem = (c: DyeColor): number => I.BANNER_BASE + COLORS.indexOf(c);
export const isBannerItem = (id: number): boolean => (id >= I.BANNER_BASE && id < I.BANNER_BASE + 16) || id === I.OMINOUS_BANNER;
COLORS.forEach((c) => add({ id: bannerItem(c), key: `${c}_banner`, name: `${COLOR_NAMES[c]} Banner`, desc: 'A cloth banner on a pole. Stand it on the ground or hang it on a wall. Add patterns at a loom.', kind: 'placer', places: 1398, texture: `${c}_banner`, maxStack: 16, tab: 'functional' }));
add({ id: I.OMINOUS_BANNER, key: 'ominous_banner', name: 'Ominous Banner', desc: 'The banner raid captains carry. Its pattern cannot be copied at a loom.', kind: 'placer', places: 1398, texture: 'ominous_banner', maxStack: 16, tab: 'functional' });
add({ id: 1400, key: 'decorated_pot', name: 'Decorated Pot', desc: BLOCKS[1400].desc, kind: 'block', places: 1400, texture: 'decorated_pot', blockIcon: false, tab: 'functional' });
add({ id: I.BRUSH, key: 'brush', name: 'Brush', desc: 'Hold use on suspicious sand or gravel to sweep it away and uncover what is buried inside.', kind: 'material', texture: 'brush', maxStack: 1, durability: 64, tab: 'tools' });
add({ id: I.OMINOUS_BOTTLE, key: 'ominous_bottle', name: 'Ominous Bottle', desc: 'Dropped by a raid captain. Drink it for Bad Omen, then walk into a village and a raid begins. The stronger the omen, the harder the raid.', kind: 'food', texture: 'ominous_bottle', maxStack: 64, food: { hunger: 0, saturation: 0 }, tab: 'combat' });
SHERD_NAMES.forEach(([k, n], i) => mat(sherdItem(i + 1), `${k}_pottery_sherd`, `${n} Pottery Sherd`, 'A shard of an old pot, brushed out of the sand. Put four sherds or bricks together to make a decorated pot with these pictures on its sides.'));
([['flower', 'Flower Charge'], ['skull', 'Skull Charge'], ['globe', 'Globe']] as const).forEach(([k, n], i) => add({ id: I.PATTERN_BASE + i, key: `${k}_banner_pattern`, name: `${n} Banner Pattern`, desc: 'Put it in a loom to add this picture to a banner. The pattern is kept.', kind: 'material', texture: `${k}_banner_pattern`, maxStack: 1, tab: 'materials' }));

mat(I.AMETHYST_SHARD, 'amethyst_shard', 'Amethyst Shard', 'A shard of purple crystal from an amethyst cluster. Makes amethyst blocks, tinted glass and spyglasses.');
add({ id: I.SPYGLASS, key: 'spyglass', name: 'Spyglass', desc: 'Hold use to look through it and see far-off things up close.', kind: 'material', texture: 'spyglass', maxStack: 1, tab: 'tools' });
mat(I.ECHO_SHARD, 'echo_shard', 'Echo Shard', 'A fragment found only in the chests of ancient cities. Eight of them around a compass make a recovery compass.');
add({ id: I.RECOVERY_COMPASS, key: 'recovery_compass', name: 'Recovery Compass', desc: 'Points to where you last died. Spins when you have not died yet in this world, or are in another dimension.', kind: 'material', texture: 'recovery_compass', maxStack: 1, tab: 'tools' });
mat(I.NETHER_STAR, 'nether_star', 'Nether Star', 'The shining heart of the Wither. It cannot burn or blow up. Crafts a Beacon.');
mat(I.ICE_BALL, 'ice_ball', 'Ice Ball', 'A hard ball of ice that Frostbites throw. Throw it yourself: it hits harder than a snowball and knocks things back.', { maxStack: 16, tab: 'combat' });
add({ id: I.POTION, key: 'potion', name: 'Potion', desc: 'Drink it for its effect. Brewed in a brewing stand.', kind: 'food', texture: 'potion', food: { hunger: 0, saturation: 0 }, maxStack: 1, tab: 'food' });
add({ id: I.SPLASH_POTION, key: 'splash_potion', name: 'Splash Potion', desc: 'Throw it: everything near where it breaks gets its effect.', kind: 'material', texture: 'splash_potion', maxStack: 1, tab: 'combat' });
add({ id: I.LINGERING_POTION, key: 'lingering_potion', name: 'Lingering Potion', desc: 'Throw it to leave a cloud that gives its effect to anything standing in it.', kind: 'material', texture: 'lingering_potion', maxStack: 1, tab: 'combat' });
add({ id: I.TIPPED_ARROW, key: 'tipped_arrow', name: 'Tipped Arrow', desc: 'An arrow dipped in a lingering potion. Whatever it hits gets the effect for a short while.', kind: 'material', texture: 'tipped_arrow', tab: 'combat' });
COLORS.forEach((c, i) => add({ id: I.CUSHION_BASE + i, key: `${c}_cushion`, name: `${COLOR_NAMES[c]} Cushion`, desc: 'Put it on any flat surface and use it to sit down. It breaks if the block under it goes.', kind: 'material', texture: `${c}_cushion`, tab: 'functional' }));
export function isCushion(id: number): boolean { return id >= I.CUSHION_BASE && id < I.CUSHION_BASE + 16; }
mat(I.FERMENTED_SPIDER_EYE, 'fermented_spider_eye', 'Fermented Spider Eye', 'Brewing ingredient that corrupts a potion into its opposite.', { tab: 'materials' });
mat(I.RESIN_BRICK, 'resin_brick', 'Resin Brick', 'A brick of fired resin. Four make a block of resin bricks.');
COLORS.forEach((c, i) => add({ id: I.HARNESS_BASE + i, key: `${c}_harness`, name: `${COLOR_NAMES[c]} Harness`, desc: 'Put it on a Happy Ghast so you and three friends can ride it through the sky. Shears take it off again.', kind: 'material', texture: `${c}_harness`, maxStack: 1, tab: 'tools' }));
export function isHarness(id: number): boolean { return id >= I.HARNESS_BASE && id < I.HARNESS_BASE + 16; }

const TOOL_TIER = [1, 2, 3, 1, 4, 5, 2];
const TOOL_SPEED = [2, 4, 6, 12, 8, 9, 5];
const TOOL_DUR = [60, 132, 251, 33, 1562, 2032, 190];
const TOOL_DMG_BASE = [0, 1, 2, 0, 3, 4, 1];
const TYPE_DMG = [2, 4, 1.5, 4, 1];
const MAT_NAMES = ['Wooden', 'Stone', 'Iron', 'Golden', 'Diamond', 'Netherite', 'Copper'];
const MAT_KEYS = ['wooden', 'stone', 'iron', 'golden', 'aetherite', 'cinderite', 'copper'];
const TYPE_NAMES = ['Pickaxe', 'Axe', 'Shovel', 'Sword', 'Hoe'];
const TYPE_DESC = [
  'Breaks stone and ore.', 'Fells trees and splits planks.', 'Digs dirt, sand and gravel.',
  'Strikes true against creatures.', 'Tills soil into farmland.',
];
for (let m = 0; m < 7; m++) {
  for (let t = 0; t < 5; t++) {
    const id = toolItemId(m, t);
    add({
      id, key: `${MAT_KEYS[m]}_${TOOL_TYPES[t]}`, name: `${MAT_NAMES[m]} ${TYPE_NAMES[t]}`,
      desc: TYPE_DESC[t], kind: 'tool', maxStack: 1, texture: `${MAT_KEYS[m]}_${TOOL_TYPES[t]}`,
      tool: { type: TOOL_TYPES[t], tier: TOOL_TIER[m], speed: TOOL_SPEED[m], damage: 1 + TYPE_DMG[t] + TOOL_DMG_BASE[m], durability: TOOL_DUR[m] },
      fuel: m === 0 ? 10 : undefined, tab: t === 3 ? 'combat' : 'tools',
    });
  }
}

export const SPECIAL_DUR = 9000;
const special = (id: number, key: string, name: string, t: number, ability: string) => add({
  id, key, name, desc: ability, kind: 'tool', maxStack: 1, texture: `cinderite_${TOOL_TYPES[t]}`, special: ability,
  tool: { type: TOOL_TYPES[t], tier: 5, speed: TOOL_SPEED[5], damage: 1 + TYPE_DMG[t] + TOOL_DMG_BASE[5], durability: SPECIAL_DUR }, tab: t === 3 ? 'combat' : 'tools',
});
special(I.AMETHYST_PICKAXE, 'amethyst_pickaxe', 'Netherite Pickaxe', 0, 'Mines a 3 by 3 area at once.');
special(I.AMETHYST_AXE, 'amethyst_axe', 'Netherite Axe', 1, 'Fells every connected log of a tree in one swing.');
special(I.AMETHYST_SHOVEL, 'amethyst_shovel', 'Netherite Shovel', 2, 'Digs a 3 by 3 area at once.');
special(I.AMETHYST_HOE, 'amethyst_hoe', 'Netherite Hoe', 4, 'Replants crops with their own seeds when you harvest them.');
special(I.AMETHYST_SWORD, 'amethyst_sword', 'Netherite Sword', 3, 'Sends the loot and experience of creatures you slay straight to you.');
add({ id: I.AMETHYST_BUCKET, key: 'amethyst_bucket', name: 'Amethyst Bucket', desc: 'Holds up to 27 buckets of water.', special: 'Holds up to 27 buckets of water. Use it on water to fill it and anywhere else to pour.', kind: 'bucket', texture: 'water_bucket', maxStack: 1, tab: 'tools' });
add({ id: I.SULFUR_CUBE_BUCKET, key: 'sulfur_cube_bucket', name: 'Bucket of Sulfur Cube', desc: 'A large sulfur cube, scooped up with whatever block it was holding. Use it on a block to let it out.', kind: 'bucket', texture: 'sulfur_cube_bucket', maxStack: 1, tab: 'tools' });
add({ id: I.WIND_CHARGE, key: 'wind_charge', name: 'Wind Charge', desc: 'A knot of trapped air. Throw it and it bursts into a gust that shoves everything nearby. Aim at your feet to vault upward.', kind: 'material', texture: 'wind_charge', maxStack: 64, tab: 'combat' });
add({ id: I.BREEZE_ROD, key: 'breeze_rod', name: 'Breeze Rod', desc: 'One of the spinning rods a Breeze leaves behind when its wind gives out. Snap it to free the gusts inside.', kind: 'material', texture: 'breeze_rod', maxStack: 64, tab: 'materials' });
export const SPECIAL_IDS = [I.AMETHYST_PICKAXE, I.AMETHYST_AXE, I.AMETHYST_SHOVEL, I.AMETHYST_HOE, I.AMETHYST_SWORD, I.AMETHYST_BUCKET];
export function isSpecial(id: number): boolean { return !!items[id]?.special; }
export const BUCKET_CAP = 27;

const ARMOR_POINTS = [[1, 3, 2, 1], [2, 6, 5, 2], [2, 5, 3, 1], [3, 8, 6, 3], [3, 8, 6, 3], [2, 4, 3, 1], [2, 5, 4, 1]];
const ARMOR_DUR = [[55, 80, 75, 65], [165, 240, 225, 195], [77, 112, 105, 91], [363, 528, 495, 429], [407, 592, 555, 481], [121, 176, 165, 143], [165, 240, 225, 195]];
const ARMOR_MAT_NAMES = ['Leather', 'Iron', 'Golden', 'Diamond', 'Netherite', 'Copper', 'Chainmail'];
const ARMOR_KEYS = [...ARMOR_MATERIALS, 'copper', 'chainmail'];
const ARMOR_SLOT_NAMES = ['Cap', 'Tunic', 'Pants', 'Boots'];
const ARMOR_SLOT_NAMES_METAL = ['Helmet', 'Chestplate', 'Leggings', 'Boots'];
for (let m = 0; m < 7; m++) {
  for (let s = 0; s < 4; s++) {
    const id = armorItemId(m, s);
    add({
      id, key: `${ARMOR_KEYS[m]}_${ARMOR_SLOTS[s]}`, name: `${ARMOR_MAT_NAMES[m]} ${m === 0 ? ARMOR_SLOT_NAMES[s] : ARMOR_SLOT_NAMES_METAL[s]}`,
      desc: `Wear for ${ARMOR_POINTS[m][s]} armour.`, kind: 'armor', maxStack: 1, texture: `${ARMOR_KEYS[m]}_${ARMOR_SLOTS[s]}`,
      armor: { slot: s as 0 | 1 | 2 | 3, points: ARMOR_POINTS[m][s], durability: ARMOR_DUR[m][s] }, tab: 'combat',
      tint: m === 0 ? 0xa06540 : undefined,
    });
  }
}

export const ITEM_LIST: ItemDef[] = items.filter(Boolean);
export const ITEM_BY_KEY = new Map<string, ItemDef>(ITEM_LIST.map((d) => [d.key, d]));
for (const d of ITEM_LIST) {
  const alt = d.key.replace(/aetherite/g, 'diamond').replace(/cinderite/g, 'netherite').replace(/^firestriker$/, 'flint_and_steel').replace(/^blastpowder$/, 'gunpowder');
  if (alt !== d.key && !ITEM_BY_KEY.has(alt)) ITEM_BY_KEY.set(alt, d);
}
for (const d of ITEM_LIST) if (d.key.endsWith('_item') && d.places !== undefined) ITEM_BY_KEY.set(d.key.slice(0, -5), d);
if (ITEM_BY_KEY.get('copper_lamp')) ITEM_BY_KEY.set('copper_bulb', ITEM_BY_KEY.get('copper_lamp')!);

export function getItem(id: number): ItemDef | undefined {
  return items[id];
}

export function itemName(id: number): string {
  return items[id]?.name ?? `Unknown (${id})`;
}

export function maxStack(id: number): number {
  return items[id]?.maxStack ?? 64;
}

export function maxDurability(id: number): number {
  const d = items[id];
  return d?.tool?.durability ?? d?.armor?.durability ?? d?.durability ?? 0;
}

export function fuelSeconds(id: number): number {
  const d = items[id];
  if (!d) return 0;
  if (d.fuel) return d.fuel;
  if (id === B.COAL_BLOCK) return 800;
  if (id === B.HAY_BLOCK) return 0;
  if (/^(crimson|warped)_shelf$/.test(BLOCKS[id]?.key ?? '')) return 0;
  if (d.kind === 'block') {
    const b = BLOCKS[id];
    if (b && b.sound === 'wood' && b.id !== B.TORCH) return 15;
  }
  return 0;
}

export const CREATIVE_HIDDEN = new Set<number>([...BLOCKS.filter((b) => b && b.category === 'hidden').map((b) => b.id), B.WATER, B.LAVA, B.FURNACE_LIT, B.OAK_DOOR, B.WHEAT, B.CARROTS, B.POTATOES, B.BEETROOTS, B.NETHER_WART, B.FARMLAND, I.BOW_PULL0, I.BOW_PULL1, I.BOW_PULL2, I.CROSSBOW_PULL0, I.CROSSBOW_PULL1, I.CROSSBOW_PULL2, I.CROSSBOW_LOADED, I.FISHING_ROD_CAST, I.FILLED_MAP, ...EXPLORER_MAPS.map((d) => d.id), I.STARSHARD, ...SPECIAL_IDS]);

const baseNames = new Map<string, string>();
let packNames: Map<string, string> | null = null;
let namesOn = true;

function applyNames(): void {
  for (const it of ITEMS) {
    if (!it) continue;
    if (!baseNames.has(it.key)) baseNames.set(it.key, it.name);
    it.name = (namesOn && packNames?.get(it.key)) || baseNames.get(it.key)!;
    if (it.kind === 'block' && it.places === it.id && BLOCKS[it.id]) BLOCKS[it.id]!.name = it.name;
  }
}

export function setPackNames(map: Map<string, string> | null): void { packNames = map && map.size ? map : null; applyNames(); }
export function usePackNames(on: boolean): void { namesOn = on; applyNames(); }
export function hasPackNames(): boolean { return !!packNames; }
