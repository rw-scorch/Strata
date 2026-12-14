import { TRIM_PATTERNS, TEMPLATE_BASE, TEMPLATE_COPY } from './trims';
import { HEAVY_CORE, KB, KIT_WOODS, XB, XV, SB, B, BLOCKS, COLORS, DyeColor, woolId, terracottaId, powderId, stainedGlassId, SHAPE_MATS, slabItem, stairsItem, TRAPDOOR_WOODS, DOOR_KINDS, DOOR_BASE, TRAPDOOR_WOODS2, TRAPDOOR2_BASE, OB, RF, COPPER_IDS, COPPER_FAMILIES, type CopperFamily, CB, NB, WOODS, WALL_MATS, FENCE_BASE, GATE_BASE, WALL_BASE, GLASS_PANE, STAINED_PANE_BASE, WOOD_KINDS, STRIPPED_LOG_BASE, WOOD_BASE, STRIPPED_WOOD_BASE, DEEPSLATE_ORE_BASE, STARSHARD_BLOCK, shulkerId, PB, SU, wallId, carpetId, FB, bedId, DB, RB, candleId, EB, VB, IB, WOOL_SHAPE0, STRAW_BED, FLOWER_POT, SHELF_WOODS, SHELF_BASE, STRIPPED_CRIMSON_STEM, STRIPPED_WARPED_STEM } from './blocks';
import { I, toolId, armorId, toolItemId, armorItemId, dyeId, SPEAR_MATS, getItem, bannerItem, sherdItem, SHERD_COUNT } from './items';
import type { ItemStack } from './inventory';

export type Ingredient = number | string | number[];

export const TAGS: Record<string, number[]> = {
  pot_faces: [I.BRICK, ...Array.from({ length: SHERD_COUNT }, (_, i) => sherdItem(i + 1))],
  shulker_boxes: [CB.SHULKER_BOX, ...COLORS.map((c) => shulkerId(c))],
  planks: [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS, XB + XV.CRIMSON_PLANKS, XB + XV.WARPED_PLANKS, PB.POPLAR_PLANKS, 1351, VB.PALE_OAK_PLANKS],
  logs: [B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, SB.ACACIA_LOG, SB.DARK_OAK_LOG, SB.CHERRY_LOG, SB.MANGROVE_LOG, ...Array.from({ length: 24 }, (_, i) => STRIPPED_LOG_BASE + i), PB.POPLAR_LOG, PB.POPLAR_WOOD, PB.STRIPPED_POPLAR_LOG, PB.STRIPPED_POPLAR_WOOD, VB.PALE_OAK_LOG, VB.PALE_OAK_WOOD, VB.STRIPPED_PALE_OAK_LOG, VB.STRIPPED_PALE_OAK_WOOD],
  coals: [I.COAL, I.CHARCOAL],
  stones: [B.COBBLESTONE, B.MOSSY_COBBLESTONE],
  wool: COLORS.map(woolId),
  sand_like: [B.SAND, SB.RED_SAND],
  souls: [XB + XV.SOUL_SAND, XB + XV.SOUL_SOIL],
  any_logs: [B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, SB.ACACIA_LOG, SB.DARK_OAK_LOG, SB.CHERRY_LOG, SB.MANGROVE_LOG, XB + XV.CRIMSON_STEM, XB + XV.WARPED_STEM, PB.POPLAR_LOG, VB.PALE_OAK_LOG],
};

export interface Recipe {
  id: string;
  pattern?: string[];
  key?: Record<string, Ingredient>;
  shapeless?: Ingredient[];
  result: number;
  count: number;
  fl?: number;
  group: 'basics' | 'building' | 'tools' | 'combat' | 'food' | 'decor';
}

const R: Recipe[] = [];
const shaped = (id: string, group: Recipe['group'], result: number, count: number, pattern: string[], key: Record<string, Ingredient>) =>
  R.push({ id, group, result, count, pattern, key });
const shapeless = (id: string, group: Recipe['group'], result: number, count: number, ings: Ingredient[]) =>
  R.push({ id, group, result, count, shapeless: ings });

shapeless('oak_planks', 'basics', B.OAK_PLANKS, 4, [B.OAK_LOG]);
shapeless('birch_planks', 'basics', B.BIRCH_PLANKS, 4, [B.BIRCH_LOG]);
shapeless('spruce_planks', 'basics', B.SPRUCE_PLANKS, 4, [B.SPRUCE_LOG]);
shapeless('jungle_planks', 'basics', B.JUNGLE_PLANKS, 4, [B.JUNGLE_LOG]);
shapeless('acacia_planks', 'basics', SB.ACACIA_PLANKS, 4, [SB.ACACIA_LOG]);
shapeless('dark_oak_planks', 'basics', SB.DARK_OAK_PLANKS, 4, [SB.DARK_OAK_LOG]);
shapeless('cherry_planks', 'basics', SB.CHERRY_PLANKS, 4, [SB.CHERRY_LOG]);
shapeless('mangrove_planks', 'basics', SB.MANGROVE_PLANKS, 4, [SB.MANGROVE_LOG]);
{
  const planks = [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS];
  const logs = [B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, SB.ACACIA_LOG, SB.DARK_OAK_LOG, SB.CHERRY_LOG, SB.MANGROVE_LOG];
  WOOD_KINDS.forEach((k, i) => {
    shaped(`${k}_wood`, 'basics', WOOD_BASE + i, 3, ['LL', 'LL'], { L: logs[i] });
    shaped(`${k}_boat`, 'tools', I.BOAT_BASE + i, 1, ['P P', 'PPP'], { P: planks[i] });
    shapeless(`${k}_chest_boat`, 'tools', I.CHEST_BOAT_BASE + i, 1, [I.BOAT_BASE + i, B.CHEST]);
    shaped(`${k}_sign`, 'decor', I.SIGN_BASE + i, 3, ['PPP', 'PPP', ' S '], { P: planks[i], S: I.STICK });
    shaped(`${k}_hanging_sign`, 'decor', I.HANGING_SIGN_BASE + i, 6, ['C C', 'LLL', 'LLL'], { C: I.CHAIN, L: STRIPPED_LOG_BASE + i });
    shaped(`stripped_${k}_wood`, 'basics', STRIPPED_WOOD_BASE + i, 3, ['LL', 'LL'], { L: STRIPPED_LOG_BASE + i });
    for (const src of [STRIPPED_LOG_BASE + i, WOOD_BASE + i, STRIPPED_WOOD_BASE + i]) shapeless(`${k}_planks_from_${src}`, 'basics', planks[i], 4, [src]);
  });
}
for (const src of [PB.POPLAR_LOG, PB.POPLAR_WOOD, PB.STRIPPED_POPLAR_LOG, PB.STRIPPED_POPLAR_WOOD]) shapeless(`poplar_planks_from_${src}`, 'basics', PB.POPLAR_PLANKS, 4, [src]);
shaped('poplar_wood', 'basics', PB.POPLAR_WOOD, 3, ['LL', 'LL'], { L: PB.POPLAR_LOG });
shaped('stripped_poplar_wood', 'basics', PB.STRIPPED_POPLAR_WOOD, 3, ['LL', 'LL'], { L: PB.STRIPPED_POPLAR_LOG });
shaped('poplar_fence', 'decor', PB.POPLAR_FENCE, 3, ['PSP', 'PSP'], { P: PB.POPLAR_PLANKS, S: I.STICK });
shaped('poplar_fence_gate', 'decor', PB.POPLAR_FENCE_GATE, 1, ['SPS', 'SPS'], { P: PB.POPLAR_PLANKS, S: I.STICK });
shaped('stick', 'basics', I.STICK, 4, ['P', 'P'], { P: 'planks' });
shaped('shield', 'tools', I.SHIELD, 1, ['PIP', 'PPP', ' P '], { P: 'planks', I: I.IRON_INGOT });
shaped('crafting_table', 'basics', B.WORKBENCH, 1, ['PP', 'PP'], { P: 'planks' });
shaped('torch', 'basics', B.TORCH, 4, ['C', 'S'], { C: 'coals', S: I.STICK });
shaped('furnace', 'basics', B.FURNACE, 1, ['CCC', 'C C', 'CCC'], { C: 'stones' });
shaped('chest', 'basics', B.CHEST, 1, ['PPP', 'P P', 'PPP'], { P: 'planks' });
shaped('ladder', 'basics', B.LADDER, 3, ['S S', 'SSS', 'S S'], { S: I.STICK });
shaped('door', 'basics', I.DOOR, 3, ['PP', 'PP', 'PP'], { P: B.OAK_PLANKS });
([B.SPRUCE_PLANKS, B.BIRCH_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS, XB + XV.CRIMSON_PLANKS, XB + XV.WARPED_PLANKS, VB.PALE_OAK_PLANKS, 1351, PB.POPLAR_PLANKS, I.IRON_INGOT] as number[]).forEach((pl, i) => shaped(`${DOOR_KINDS[i]}_door`, 'basics', DOOR_BASE + i, 3, ['PP', 'PP', 'PP'], { P: pl }));
[B.OAK_PLANKS, B.SPRUCE_PLANKS, B.BIRCH_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS].forEach((pl, i) => shaped(`${TRAPDOOR_WOODS[i]}_trapdoor`, 'basics', SB.OAK_TRAPDOOR + i, 2, ['PPP', 'PPP'], { P: pl }));
shaped('iron_trapdoor', 'basics', SB.IRON_TRAPDOOR, 1, ['II', 'II'], { I: I.IRON_INGOT });
shaped('moss_carpet', 'decor', CB.MOSS_CARPET, 3, ['MM'], { M: CB.MOSS_BLOCK });
for (const c of COLORS) shaped(`${c}_carpet`, 'decor', carpetId(c), 3, ['WW'], { W: woolId(c) });
shaped('bucket', 'basics', I.BUCKET, 1, ['I I', ' I '], { I: I.IRON_INGOT });
shaped('bread', 'food', I.BREAD, 1, ['WWW'], { W: I.WHEAT });
shaped('paper', 'basics', I.PAPER, 3, ['SSS'], { S: B.SUGAR_CANE });
shapeless('book', 'basics', I.BOOK, 1, [I.PAPER, I.PAPER, I.PAPER, I.LEATHER]);
shaped('bookshelf', 'decor', B.BOOKSHELF, 1, ['PPP', 'BBB', 'PPP'], { P: 'planks', B: I.BOOK });
shaped('glowstone', 'decor', B.GLOWSTONE, 1, ['TTT', 'TGT', 'TTT'], { T: B.TORCH, G: B.GLASS });
shaped('bricks', 'building', B.BRICKS, 1, ['BB', 'BB'], { B: I.BRICK });
shaped('stone_bricks', 'building', B.STONE_BRICKS, 4, ['SS', 'SS'], { S: B.STONE });
shaped('sandstone', 'building', B.SANDSTONE, 1, ['SS', 'SS'], { S: B.SAND });
shaped('red_sandstone', 'building', SB.RED_SANDSTONE, 1, ['SS', 'SS'], { S: SB.RED_SAND });
shaped('coarse_dirt', 'building', SB.COARSE_DIRT, 4, ['DG', 'GD'], { D: B.DIRT, G: B.GRAVEL });
shaped('snow_block', 'building', B.SNOW, 1, ['SS', 'SS'], { S: B.SNOW });
shaped('white_wool', 'decor', B.WHITE_WOOL, 1, ['SS', 'SS'], { S: I.STRING });
shapeless('mossy_cobblestone', 'building', B.MOSSY_COBBLESTONE, 1, [B.COBBLESTONE, B.TALL_GRASS]);
shapeless('mossy_stone_bricks', 'building', B.MOSSY_STONE_BRICKS, 1, [B.STONE_BRICKS, B.TALL_GRASS]);
shapeless('red_dye', 'decor', I.RED_DYE, 1, [B.POPPY]);
shapeless('yellow_dye', 'decor', I.YELLOW_DYE, 1, [B.DANDELION]);
shapeless('yellow_dye_from_wildflowers', 'decor', I.YELLOW_DYE, 1, [OB.WILDFLOWERS]);
shapeless('pink_dye_from_pink_petals', 'decor', dyeId('pink'), 1, [OB.PINK_PETALS]);
shapeless('pink_dye_from_cactus_flower', 'decor', dyeId('pink'), 1, [OB.CACTUS_FLOWER]);
shapeless('black_dye_from_wither_rose', 'decor', dyeId('black'), 1, [OB.WITHER_ROSE]);
shapeless('melon_seeds', 'basics', I.MELON_SEEDS, 1, [I.MELON_SLICE]);
shapeless('muddy_mangrove_roots', 'building', RF.MUDDY_MANGROVE_ROOTS, 1, [B.MUD, RF.MANGROVE_ROOTS]);
shapeless('pumpkin_seeds', 'basics', I.PUMPKIN_SEEDS, 4, [B.PUMPKIN]);
for (const c of COLORS) {
  const dye = dyeId(c);
  if (c !== 'red') shapeless(`${c}_wool`, 'decor', woolId(c), 1, [COLORS.filter((x) => x !== c).map(woolId), dye]);
  else shapeless('red_wool', 'decor', B.RED_WOOL, 1, [COLORS.filter((x) => x !== c).map(woolId), dye]);
  shaped(`${c}_terracotta`, 'building', terracottaId(c), 8, ['TTT', 'TDT', 'TTT'], { T: B.TERRACOTTA, D: dye });
  shapeless(`${c}_concrete_powder`, 'building', powderId(c), 8, [dye, B.SAND, B.SAND, B.SAND, B.SAND, B.GRAVEL, B.GRAVEL, B.GRAVEL, B.GRAVEL]);
  shaped(`${c}_stained_glass`, 'decor', stainedGlassId(c), 8, ['GGG', 'GDG', 'GGG'], { G: B.GLASS, D: dye });
}
const flowerDye: [number, DyeColor][] = [[B.CORNFLOWER, 'blue'], [B.LILY_OF_THE_VALLEY, 'white'], [B.ALLIUM, 'magenta'], [B.AZURE_BLUET, 'light_gray'], [B.BLUE_ORCHID, 'light_blue'], [B.ORANGE_TULIP, 'orange'], [B.PINK_TULIP, 'pink'], [B.WHITE_TULIP, 'light_gray'], [B.RED_TULIP, 'red'], [B.OXEYE_DAISY, 'light_gray']];
for (const [f, c] of flowerDye) shapeless(`${c}_dye_from_${BLOCKS[f].key}`, 'decor', dyeId(c), c === 'magenta' ? 1 : 1, [f]);
shapeless('white_dye', 'decor', dyeId('white'), 1, [I.BONE_MEAL]);
shapeless('black_dye', 'decor', dyeId('black'), 1, [I.INK_SAC]);
shapeless('brown_dye', 'decor', dyeId('brown'), 1, [I.COCOA_BEANS]);
shapeless('orange_dye', 'decor', dyeId('orange'), 2, [I.RED_DYE, I.YELLOW_DYE]);
shapeless('magenta_dye', 'decor', dyeId('magenta'), 2, [dyeId('purple'), dyeId('pink')]);
shapeless('light_blue_dye', 'decor', dyeId('light_blue'), 2, [dyeId('blue'), dyeId('white')]);
shapeless('lime_dye', 'decor', dyeId('lime'), 2, [dyeId('green'), dyeId('white')]);
shapeless('pink_dye', 'decor', dyeId('pink'), 2, [I.RED_DYE, dyeId('white')]);
shapeless('gray_dye', 'decor', dyeId('gray'), 2, [dyeId('black'), dyeId('white')]);
shapeless('light_gray_dye', 'decor', dyeId('light_gray'), 2, [dyeId('gray'), dyeId('white')]);
shapeless('light_gray_dye_from_black', 'decor', dyeId('light_gray'), 3, [dyeId('black'), dyeId('white'), dyeId('white')]);
shapeless('cyan_dye', 'decor', dyeId('cyan'), 2, [dyeId('blue'), dyeId('green')]);
shapeless('purple_dye', 'decor', dyeId('purple'), 2, [I.RED_DYE, dyeId('blue')]);
shaped('copper_block', 'building', B.COPPER_BLOCK, 1, ['CCC', 'CCC', 'CCC'], { C: I.COPPER_INGOT });
shapeless('copper_from_block', 'basics', I.COPPER_INGOT, 9, [B.COPPER_BLOCK]);
shaped('cut_copper', 'building', B.CUT_COPPER, 4, ['CC', 'CC'], { C: B.COPPER_BLOCK });
shapeless('copper_from_waxed_block', 'basics', I.COPPER_INGOT, 9, [COPPER_IDS.block[1][0]]);
for (let w = 0; w < 2; w++) for (let st = 0; st < 4; st++) {
  const ids = (f: CopperFamily) => COPPER_IDS[f][w][st], tag = `${w ? 'waxed_' : ''}${st}`;
  if (w || st) shaped(`cut_copper_${tag}`, 'building', ids('cut'), 4, ['CC', 'CC'], { C: ids('block') });
  shaped(`copper_grate_${tag}`, 'building', ids('grate'), 4, [' C ', 'C C', ' C '], { C: ids('block') });
  shaped(`chiseled_copper_${tag}`, 'building', ids('chiseled'), 1, ['S', 'S'], { S: slabItem(SHAPE_MATS.findIndex((m) => m.id === ids('cut'))) });
}
for (let st = 0; st < 4; st++) for (const f of COPPER_FAMILIES) shapeless(`wax_${f}_${st}`, 'building', COPPER_IDS[f][1][st], 1, [COPPER_IDS[f][0][st], I.HONEYCOMB]);
for (let st = 0; st < 4; st++) {
  const a = SHAPE_MATS.findIndex((m) => m.id === COPPER_IDS.cut[0][st]), b = SHAPE_MATS.findIndex((m) => m.id === COPPER_IDS.cut[1][st]);
  shapeless(`wax_cut_slab_${st}`, 'building', slabItem(b), 1, [slabItem(a), I.HONEYCOMB]);
  shapeless(`wax_cut_stairs_${st}`, 'building', stairsItem(b), 1, [stairsItem(a), I.HONEYCOMB]);
}
shaped('copper_door', 'basics', COPPER_IDS.door[0][0], 3, ['CC', 'CC', 'CC'], { C: I.COPPER_INGOT });
shaped('copper_trapdoor', 'basics', COPPER_IDS.trapdoor[0][0], 1, ['CC', 'CC'], { C: I.COPPER_INGOT });
([XB + XV.CRIMSON_PLANKS, XB + XV.WARPED_PLANKS, VB.PALE_OAK_PLANKS, 1351, PB.POPLAR_PLANKS] as number[]).forEach((pl, i) => shaped(`${TRAPDOOR_WOODS2[i]}_trapdoor`, 'basics', TRAPDOOR2_BASE + i, 2, ['PPP', 'PPP'], { P: pl }));
for (let w = 0; w < 2; w++) for (let st = 0; st < 4; st++) shaped(`copper_bulb_${w}_${st}`, 'decor', COPPER_IDS.bulb[w][st], 4, [' C ', 'CBC', ' R '], { C: COPPER_IDS.block[w][st], B: I.BLAZE_ROD, R: I.REDSTONE });
shaped('chiseled_tuff', 'building', B.CHISELED_TUFF, 1, ['P', 'P'], { P: B.POLISHED_TUFF });
shaped('shears', 'tools', I.SHEARS, 1, [' I', 'I '], { I: I.IRON_INGOT });
shaped('redstone_torch', 'decor', B.REDSTONE_TORCH, 1, ['R', 'S'], { R: I.REDSTONE, S: I.STICK });
shaped('lever', 'decor', B.LEVER, 1, ['S', 'C'], { S: I.STICK, C: B.COBBLESTONE });
shapeless('stone_button', 'decor', B.STONE_BUTTON, 1, [B.STONE]);
shapeless('oak_button', 'decor', B.OAK_BUTTON, 1, [B.OAK_PLANKS]);
shaped('stone_pressure_plate', 'decor', B.STONE_PRESSURE_PLATE, 1, ['SS'], { S: B.STONE });
shaped('oak_pressure_plate', 'decor', B.OAK_PRESSURE_PLATE, 1, ['PP'], { P: B.OAK_PLANKS });
shaped('redstone_block', 'building', B.REDSTONE_BLOCK, 1, ['RRR', 'RRR', 'RRR'], { R: I.REDSTONE });
shapeless('redstone_from_block', 'basics', I.REDSTONE, 9, [B.REDSTONE_BLOCK]);
shaped('redstone_lamp', 'decor', B.REDSTONE_LAMP, 1, [' R ', 'RGR', ' R '], { R: I.REDSTONE, G: B.GLOWSTONE });
shaped('repeater', 'decor', B.REPEATER, 1, ['TRT', 'SSS'], { T: B.REDSTONE_TORCH, R: I.REDSTONE, S: B.STONE });
shaped('comparator', 'decor', B.COMPARATOR, 1, [' T ', 'TCT', 'SSS'], { T: B.REDSTONE_TORCH, C: I.COPPER_INGOT, S: B.STONE });
SHAPE_MATS.forEach((m, i) => {
  shaped(`${m.key}_slab`, 'building', slabItem(i), 6, ['XXX'], { X: m.id });
  shaped(`${m.key}_stairs`, 'building', stairsItem(i), 4, ['X  ', 'XX ', 'XXX'], { X: m.id });
});
WOODS.forEach(([k, , plank], i) => {
  shaped(`${k}_fence`, 'decor', FENCE_BASE + i, 3, ['PSP', 'PSP'], { P: plank, S: I.STICK });
  shaped(`${k}_fence_gate`, 'decor', GATE_BASE + i, 1, ['SPS', 'SPS'], { P: plank, S: I.STICK });
});
WALL_MATS.forEach(([k, , src], i) => shaped(`${k}_wall`, 'building', wallId(i), 6, ['XXX', 'XXX'], { X: src }));
shaped('glass_pane', 'decor', GLASS_PANE, 16, ['GGG', 'GGG'], { G: B.GLASS });
COLORS.forEach((c, i) => shaped(`${c}_cushion`, 'decor', I.CUSHION_BASE + i, 1, ['SSS'], { S: slabItem(WOOL_SHAPE0 + i) }));
COLORS.forEach((c, i) => {
  shaped(`${c}_stained_glass_pane`, 'decor', STAINED_PANE_BASE + i, 16, ['GGG', 'GGG'], { G: stainedGlassId(c) });
  shaped(`${c}_stained_glass_pane_dye`, 'decor', STAINED_PANE_BASE + i, 8, ['PPP', 'PDP', 'PPP'], { P: GLASS_PANE, D: dyeId(c) });
});
const slabOf = (id: number) => slabItem(SHAPE_MATS.findIndex((m) => m.id === id));
shaped('polished_deepslate', 'building', NB.POLISHED_DEEPSLATE, 4, ['XX', 'XX'], { X: CB.COBBLED_DEEPSLATE });
shaped('deepslate_bricks', 'building', NB.DEEPSLATE_BRICKS, 4, ['XX', 'XX'], { X: NB.POLISHED_DEEPSLATE });
shaped('deepslate_tiles', 'building', NB.DEEPSLATE_TILES, 4, ['XX', 'XX'], { X: NB.DEEPSLATE_BRICKS });
shaped('chiseled_deepslate', 'building', NB.CHISELED_DEEPSLATE, 1, ['X', 'X'], { X: slabOf(CB.COBBLED_DEEPSLATE) });
shapeless('packed_mud', 'building', NB.PACKED_MUD, 1, [B.MUD, I.WHEAT]);
shaped('mud_bricks', 'building', NB.MUD_BRICKS, 4, ['XX', 'XX'], { X: NB.PACKED_MUD });
shaped('prismarine', 'building', NB.PRISMARINE, 1, ['XX', 'XX'], { X: I.PRISMARINE_SHARD });
shaped('prismarine_bricks', 'building', NB.PRISMARINE_BRICKS, 1, ['XXX', 'XXX', 'XXX'], { X: I.PRISMARINE_SHARD });
shaped('dark_prismarine', 'building', NB.DARK_PRISMARINE, 1, ['XXX', 'XDX', 'XXX'], { X: I.PRISMARINE_SHARD, D: dyeId('black') });
shaped('sea_lantern', 'decor', NB.SEA_LANTERN, 1, ['SCS', 'CCC', 'SCS'], { S: I.PRISMARINE_SHARD, C: I.PRISMARINE_CRYSTALS });
shaped('conduit', 'decor', 1338, 1, ['SSS', 'SHS', 'SSS'], { S: I.NAUTILUS_SHELL, H: I.HEART_OF_THE_SEA });
shaped('turtle_helmet', 'combat', I.TURTLE_HELMET, 1, ['XXX', 'X X'], { X: I.TURTLE_SCUTE });
shaped('beehive', 'decor', 1345, 1, ['PPP', 'HHH', 'PPP'], { P: 'planks', H: I.HONEYCOMB });
shaped('honeycomb_block', 'building', 1346, 1, ['HH', 'HH'], { H: I.HONEYCOMB });
shaped('honey_block_from_bottles', 'decor', B.HONEY_BLOCK, 1, ['HH', 'HH'], { H: I.HONEY_BOTTLE });
shapeless('sugar_from_honey', 'food', I.SUGAR, 3, [I.HONEY_BOTTLE]);
shaped('bamboo_block', 'basics', 1349, 1, ['BBB', 'BBB', 'BBB'], { B: 1347 });
shapeless('bamboo_planks', 'basics', 1351, 2, [1349]);
shapeless('bamboo_planks_stripped', 'basics', 1351, 2, [1350]);
shaped('stick_from_bamboo', 'basics', I.STICK, 1, ['B', 'B'], { B: 1347 });
shaped('scaffolding', 'building', 1355, 6, ['BSB', 'B B', 'B B'], { B: 1347, S: I.STRING });
shaped('bamboo_mosaic', 'building', 1352, 1, ['S', 'S'], { S: slabItem(SHAPE_MATS.findIndex((m) => m.id === 1351)) });
shaped('bamboo_fence', 'decor', 1353, 3, ['PSP', 'PSP'], { P: 1351, S: I.STICK });
shaped('bamboo_fence_gate', 'decor', 1354, 1, ['SPS', 'SPS'], { P: 1351, S: I.STICK });
shapeless('orange_dye_from_torchflower', 'basics', dyeId('orange'), 1, [1357]);
shapeless('cyan_dye_from_pitcher', 'basics', dyeId('cyan'), 2, [1360]);
shaped('wolf_armor', 'combat', I.WOLF_ARMOR, 1, ['S  ', 'SSS', 'S S'], { S: I.ARMADILLO_SCUTE });
shaped('red_nether_bricks', 'building', NB.RED_NETHER_BRICKS, 2, ['NW', 'WN'], { N: XB + XV.NETHER_BRICKS, W: I.NETHER_WART });
shaped('chiseled_nether_bricks', 'building', NB.CHISELED_NETHER_BRICKS, 1, ['X', 'X'], { X: slabOf(XB + XV.NETHER_BRICKS) });
shaped('quartz_bricks', 'building', NB.QUARTZ_BRICKS, 4, ['XX', 'XX'], { X: XB + XV.QUARTZ_BLOCK });
shaped('chiseled_quartz_block', 'building', NB.CHISELED_QUARTZ, 1, ['X', 'X'], { X: slabOf(XB + XV.QUARTZ_BLOCK) });
shaped('cut_red_sandstone', 'building', NB.CUT_RED_SANDSTONE, 4, ['XX', 'XX'], { X: SB.RED_SANDSTONE });
shaped('chiseled_red_sandstone', 'building', NB.CHISELED_RED_SANDSTONE, 1, ['X', 'X'], { X: slabOf(SB.RED_SANDSTONE) });
shaped('polished_basalt', 'building', NB.POLISHED_BASALT, 4, ['XX', 'XX'], { X: XB + XV.BASALT });
shaped('rail', 'decor', B.RAIL, 16, ['I I', 'ISI', 'I I'], { I: I.IRON_INGOT, S: I.STICK });
shaped('powered_rail', 'decor', B.POWERED_RAIL, 6, ['G G', 'GSG', 'GRG'], { G: I.GOLD_INGOT, S: I.STICK, R: I.REDSTONE });
{
  const keyId = (k: string) => BLOCKS.find((b) => b && b.key === k)!.id;
  KIT_WOODS.forEach((w, i) => {
    shapeless(`${w}_button`, 'decor', KB.SPRUCE_BUTTON + i, 1, [keyId(`${w}_planks`)]);
    shaped(`${w}_pressure_plate`, 'decor', KB.SPRUCE_PRESSURE_PLATE + i, 1, ['PP'], { P: keyId(`${w}_planks`) });
  });
}
shapeless('polished_blackstone_button', 'decor', KB.POLISHED_BLACKSTONE_BUTTON, 1, [XB + XV.POLISHED_BLACKSTONE]);
shaped('polished_blackstone_pressure_plate', 'decor', KB.POLISHED_BLACKSTONE_PRESSURE_PLATE, 1, ['SS'], { S: XB + XV.POLISHED_BLACKSTONE });
shaped('light_weighted_pressure_plate', 'decor', KB.LIGHT_WEIGHTED_PRESSURE_PLATE, 1, ['GG'], { G: I.GOLD_INGOT });
shaped('heavy_weighted_pressure_plate', 'decor', KB.HEAVY_WEIGHTED_PRESSURE_PLATE, 1, ['II'], { I: I.IRON_INGOT });
shaped('tripwire_hook', 'decor', KB.TRIPWIRE_HOOK, 2, ['I', 'S', 'P'], { I: I.IRON_INGOT, S: I.STICK, P: 'planks' });
shaped('calibrated_sculk_sensor', 'decor', KB.CALIBRATED_SCULK_SENSOR, 1, [' A ', 'ASA'], { A: I.AMETHYST_SHARD, S: CB.SCULK_SENSOR });
shaped('detector_rail', 'decor', B.DETECTOR_RAIL, 6, ['I I', 'IPI', 'IRI'], { I: I.IRON_INGOT, P: B.STONE_PRESSURE_PLATE, R: I.REDSTONE });
shaped('activator_rail', 'decor', B.ACTIVATOR_RAIL, 6, ['ISI', 'ITI', 'ISI'], { I: I.IRON_INGOT, S: I.STICK, T: B.REDSTONE_TORCH });
shaped('minecart', 'tools', I.MINECART, 1, ['I I', 'III'], { I: I.IRON_INGOT });
shapeless('tnt_minecart', 'combat', I.TNT_MINECART, 1, [I.MINECART, B.TNT]);
shapeless('hopper_minecart', 'tools', I.HOPPER_MINECART, 1, [I.MINECART, B.HOPPER]);
shapeless('chest_minecart', 'tools', I.CHEST_MINECART, 1, [I.MINECART, B.CHEST]);
shaped('item_frame', 'decor', I.ITEM_FRAME, 1, ['SSS', 'SLS', 'SSS'], { S: I.STICK, L: I.LEATHER });
shapeless('glow_item_frame', 'decor', I.GLOW_ITEM_FRAME, 1, [I.ITEM_FRAME, I.GLOW_INK_SAC]);
shaped('crossbow', 'combat', I.CROSSBOW, 1, ['SIS', 'THT', ' S '], { S: I.STICK, I: I.IRON_INGOT, T: I.STRING, H: I.TRIPWIRE_HOOK });
shaped('tripwire_hook', 'tools', I.TRIPWIRE_HOOK, 2, ['I', 'S', 'P'], { I: I.IRON_INGOT, S: I.STICK, P: 'planks' });
shaped('mace', 'combat', I.MACE, 1, ['B', 'S'], { B: B.IRON_BLOCK, S: I.STICK });
shaped('mace_heavy_core', 'combat', I.MACE, 1, ['H', 'R'], { H: HEAVY_CORE, R: I.BREEZE_ROD });
shaped('enchanting_table', 'decor', B.ENCHANTING_TABLE, 1, [' B ', 'DOD', 'OOO'], { B: I.BOOK, D: I.AETHERITE, O: B.OBSIDIAN });
shaped('anvil', 'decor', B.ANVIL, 1, ['BBB', ' I ', 'III'], { B: B.IRON_BLOCK, I: I.IRON_INGOT });
shaped('lapis_block', 'decor', B.LAPIS_BLOCK, 1, ['LLL', 'LLL', 'LLL'], { L: I.LAPIS });
shapeless('lapis_from_block', 'decor', I.LAPIS, 9, [B.LAPIS_BLOCK]);
shapeless('crimson_planks', 'building', XB + XV.CRIMSON_PLANKS, 4, [XB + XV.CRIMSON_STEM]);
shapeless('crimson_planks_from_stripped', 'building', XB + XV.CRIMSON_PLANKS, 4, [STRIPPED_CRIMSON_STEM]);
shapeless('warped_planks_from_stripped', 'building', XB + XV.WARPED_PLANKS, 4, [STRIPPED_WARPED_STEM]);
shapeless('warped_planks', 'building', XB + XV.WARPED_PLANKS, 4, [XB + XV.WARPED_STEM]);
shaped('bone_block', 'building', XB + XV.BONE_BLOCK, 1, ['BBB', 'BBB', 'BBB'], { B: I.BONE_MEAL });
shapeless('bone_meal_from_block', 'basics', I.BONE_MEAL, 9, [XB + XV.BONE_BLOCK]);
shaped('magma_from_cream', 'building', B.MAGMA_BLOCK, 1, ['MM', 'MM'], { M: I.MAGMA_CREAM });
shaped('iron_from_nuggets', 'basics', I.IRON_INGOT, 1, ['NNN', 'NNN', 'NNN'], { N: I.IRON_NUGGET });
shaped('gold_from_nuggets', 'basics', I.GOLD_INGOT, 1, ['NNN', 'NNN', 'NNN'], { N: I.GOLD_NUGGET });
shapeless('iron_nuggets', 'basics', I.IRON_NUGGET, 9, [I.IRON_INGOT]);
shapeless('gold_nuggets', 'basics', I.GOLD_NUGGET, 9, [I.GOLD_INGOT]);
shaped('iron_bars', 'decor', B.IRON_BARS, 16, ['III', 'III'], { I: I.IRON_INGOT });
shaped('quartz_block', 'building', XB + XV.QUARTZ_BLOCK, 1, ['QQ', 'QQ'], { Q: I.QUARTZ });
shaped('nether_bricks', 'building', XB + XV.NETHER_BRICKS, 1, ['NN', 'NN'], { N: XB + XV.NETHERRACK });
shapeless('blaze_powder', 'basics', I.BLAZE_POWDER, 2, [I.BLAZE_ROD]);
shapeless('fermented_spider_eye', 'basics', I.FERMENTED_SPIDER_EYE, 1, [I.SPIDER_EYE, B.BROWN_MUSHROOM, I.SUGAR]);
shapeless('wind_charge', 'combat', I.WIND_CHARGE, 4, [I.BREEZE_ROD]);
shaped('nether_brick_fence', 'building', B.NETHER_BRICK_FENCE, 6, ['NRN', 'NRN'], { N: XB + XV.NETHER_BRICKS, R: XB + XV.NETHERRACK });
shapeless('cinderite_ingot', 'basics', I.CINDERITE_INGOT, 1, [I.CINDERITE_SCRAP, I.CINDERITE_SCRAP, I.CINDERITE_SCRAP, I.CINDERITE_SCRAP, I.GOLD_INGOT, I.GOLD_INGOT, I.GOLD_INGOT, I.GOLD_INGOT]);
shaped('cinderite_block', 'building', XB + XV.CINDERITE_BLOCK, 1, ['III', 'III', 'III'], { I: I.CINDERITE_INGOT });
shapeless('cinderite_from_block', 'basics', I.CINDERITE_INGOT, 9, [XB + XV.CINDERITE_BLOCK]);
shaped('smithing_table', 'decor', B.SMITHING_TABLE, 1, ['II', 'PP', 'PP'], { I: I.IRON_INGOT, P: 'planks' });
shaped('cinderite_upgrade_copy', 'basics', I.UPGRADE_TEMPLATE, 2, ['DTD', 'DND', 'DDD'], { D: I.AETHERITE, T: I.UPGRADE_TEMPLATE, N: XB + XV.NETHERRACK });
TRIM_PATTERNS.forEach((p, i) => shaped(`${p}_armor_trim_copy`, 'basics', TEMPLATE_BASE + i, 2, ['DTD', 'DMD', 'DDD'], { D: I.AETHERITE, T: TEMPLATE_BASE + i, M: TEMPLATE_COPY[i] }));
shaped('chiseled_polished_blackstone', 'building', XB + XV.CHISELED_POLISHED_BLACKSTONE, 1, ['S', 'S'], { S: slabItem(19) });
shaped('saddle', 'tools', I.SADDLE, 1, [' L ', 'LIL'], { L: I.LEATHER, I: I.IRON_INGOT });
shaped('fishing_rod', 'tools', I.FISHING_ROD, 1, ['  S', ' SX', 'S X'], { S: I.STICK, X: I.STRING });
shapeless('warped_fungus_on_a_stick', 'tools', I.FUNGUS_STICK, 1, [I.FISHING_ROD, B.WARPED_FUNGUS]);
shaped('lead', 'tools', I.LEAD, 2, ['XX ', 'XO ', '  X'], { X: I.STRING, O: I.SLIME_BALL });
shaped('purpur_pillar', 'building', CB.PURPUR_PILLAR, 1, ['S', 'S'], { S: slabItem(SHAPE_MATS.findIndex((m) => m.id === CB.PURPUR_BLOCK)) });
const OAK_SLAB = slabItem(SHAPE_MATS.findIndex((m) => m.id === B.OAK_PLANKS));
const STONE_SLAB = slabItem(SHAPE_MATS.findIndex((m) => m.id === B.SMOOTH_STONE));
shaped('bundle', 'tools', I.BUNDLE, 1, ['S', 'L'], { S: I.STRING, L: I.LEATHER });
COLORS.forEach((c, i) => shapeless(`${c}_bundle`, 'tools', I.BUNDLE + 1 + i, 1, [Array.from({ length: 17 }, (_, k) => I.BUNDLE + k).filter((id) => id !== I.BUNDLE + 1 + i), dyeId(c)]));
shaped('painting', 'decor', I.PAINTING, 1, ['SSS', 'SWS', 'SSS'], { S: I.STICK, W: COLORS.map(woolId) });
shaped('armor_stand', 'decor', I.ARMOR_STAND, 1, ['SSS', ' S ', 'SLS'], { S: I.STICK, L: STONE_SLAB });
shaped('flower_pot', 'decor', FLOWER_POT, 1, ['B B', ' B '], { B: I.BRICK });
shaped('map', 'basics', I.EMPTY_MAP, 1, ['PPP', 'PCP', 'PPP'], { P: I.PAPER, C: I.COMPASS });
SHELF_WOODS.forEach((w, i) => {
  const log = w === 'bamboo' ? 1350 : w === 'crimson' ? STRIPPED_CRIMSON_STEM : w === 'warped' ? STRIPPED_WARPED_STEM : BLOCKS.find((b) => b?.key === `stripped_${w}_log`)!.id;
  shaped(`${w}_shelf`, 'decor', SHELF_BASE + i, 6, ['LLL', '   ', 'LLL'], { L: log });
});
shaped('composter', 'decor', B.COMPOSTER, 1, ['S S', 'S S', 'SSS'], { S: OAK_SLAB });
shaped('lectern', 'decor', B.LECTERN, 1, ['SSS', ' B ', ' S '], { S: OAK_SLAB, B: B.BOOKSHELF });
shaped('blast_furnace', 'decor', B.BLAST_FURNACE, 1, ['III', 'IFI', 'SSS'], { I: I.IRON_INGOT, F: B.FURNACE, S: B.SMOOTH_STONE });
shaped('smoker', 'decor', B.SMOKER, 1, [' L ', 'LFL', ' L '], { L: 'logs', F: B.FURNACE });
shaped('fletching_table', 'decor', B.FLETCHING_TABLE, 1, ['FF', 'PP', 'PP'], { F: I.FLINT, P: 'planks' });
shaped('brewing_stand', 'decor', B.BREWING_STAND, 1, [' B ', 'CCC'], { B: I.BLAZE_ROD, C: 'stones' });
shaped('stonecutter', 'decor', B.STONECUTTER, 1, [' I ', 'SSS'], { I: I.IRON_INGOT, S: B.STONE });
shaped('barrel', 'decor', B.BARREL, 1, ['PSP', 'P P', 'PSP'], { P: 'planks', S: OAK_SLAB });
shaped('cartography_table', 'decor', B.CARTOGRAPHY_TABLE, 1, ['AA', 'PP', 'PP'], { A: I.PAPER, P: 'planks' });
shaped('cauldron', 'decor', B.CAULDRON, 1, ['I I', 'I I', 'III'], { I: I.IRON_INGOT });
shaped('loom', 'decor', B.LOOM, 1, ['SS', 'PP'], { S: I.STRING, P: 'planks' });
for (const c of COLORS) shaped(`${c}_banner`, 'decor', bannerItem(c), 1, ['WWW', 'WWW', ' S '], { W: woolId(c), S: I.STICK });
shaped('candle', 'decor', RB.CANDLE, 1, ['S', 'H'], { S: I.STRING, H: I.HONEYCOMB });
for (const c of COLORS) shapeless(`${c}_candle`, 'decor', candleId(c), 1, [RB.CANDLE, dyeId(c)]);
shaped('brush', 'tools', I.BRUSH, 1, ['F', 'C', 'S'], { F: I.FEATHER, C: I.COPPER_INGOT, S: I.STICK });
shaped('decorated_pot', 'decor', RB.DECORATED_POT, 1, [' X ', 'X X', ' X '], { X: 'pot_faces' });
shapeless('flower_banner_pattern', 'decor', 985, 1, [I.PAPER, B.OXEYE_DAISY]);
shapeless('skull_banner_pattern', 'decor', 986, 1, [I.PAPER, I.WITHER_SKULL]);
shaped('amethyst_block', 'building', EB.AMETHYST_BLOCK, 1, ['AA', 'AA'], { A: I.AMETHYST_SHARD });
shaped('tinted_glass', 'building', EB.TINTED_GLASS, 2, [' A ', 'AGA', ' A '], { A: I.AMETHYST_SHARD, G: B.GLASS });
shaped('spyglass', 'tools', I.SPYGLASS, 1, ['A', 'C', 'C'], { A: I.AMETHYST_SHARD, C: I.COPPER_INGOT });
shaped('recovery_compass', 'tools', I.RECOVERY_COMPASS, 1, ['EEE', 'ECE', 'EEE'], { E: I.ECHO_SHARD, C: I.COMPASS });
shaped('lightning_rod', 'decor', EB.LIGHTNING_ROD, 1, ['C', 'C', 'C'], { C: I.COPPER_INGOT });
shaped('crafter', 'decor', EB.CRAFTER, 1, ['III', 'ITI', 'RDR'], { I: I.IRON_INGOT, T: B.WORKBENCH, R: I.REDSTONE, D: B.DROPPER });
shaped('copper_chest', 'decor', EB.COPPER_CHEST, 1, ['CCC', 'CHC', 'CCC'], { C: I.COPPER_INGOT, H: B.CHEST });
for (const src of [VB.PALE_OAK_LOG, VB.PALE_OAK_WOOD, VB.STRIPPED_PALE_OAK_LOG, VB.STRIPPED_PALE_OAK_WOOD]) shapeless(`pale_oak_planks_from_${src}`, 'basics', VB.PALE_OAK_PLANKS, 4, [src]);
shaped('pale_oak_wood', 'basics', VB.PALE_OAK_WOOD, 3, ['LL', 'LL'], { L: VB.PALE_OAK_LOG });
shaped('stripped_pale_oak_wood', 'basics', VB.STRIPPED_PALE_OAK_WOOD, 3, ['LL', 'LL'], { L: VB.STRIPPED_PALE_OAK_LOG });
shaped('pale_oak_fence', 'decor', VB.PALE_OAK_FENCE, 3, ['PSP', 'PSP'], { P: VB.PALE_OAK_PLANKS, S: I.STICK });
shaped('pale_oak_fence_gate', 'decor', VB.PALE_OAK_FENCE_GATE, 1, ['SPS', 'SPS'], { P: VB.PALE_OAK_PLANKS, S: I.STICK });
shaped('pale_oak_boat', 'tools', I.PALE_OAK_BOAT, 1, ['P P', 'PPP'], { P: VB.PALE_OAK_PLANKS });
shapeless('pale_oak_chest_boat', 'tools', I.PALE_OAK_CHEST_BOAT, 1, [I.PALE_OAK_BOAT, B.CHEST]);
shaped('pale_moss_carpet', 'decor', VB.PALE_MOSS_CARPET, 3, ['MM'], { M: VB.PALE_MOSS_BLOCK });
shapeless('orange_dye_from_eyeblossom', 'basics', dyeId('orange'), 1, [VB.OPEN_EYEBLOSSOM]);
shapeless('gray_dye_from_eyeblossom', 'basics', dyeId('gray'), 1, [VB.CLOSED_EYEBLOSSOM]);
shaped('resin_block', 'building', VB.RESIN_BLOCK, 1, ['RRR', 'RRR', 'RRR'], { R: VB.RESIN_CLUMP });
shapeless('resin_clump_from_block', 'basics', VB.RESIN_CLUMP, 9, [VB.RESIN_BLOCK]);
shaped('resin_bricks', 'building', VB.RESIN_BRICKS, 1, ['BB', 'BB'], { B: I.RESIN_BRICK });
shaped('chiseled_resin_bricks', 'building', VB.CHISELED_RESIN_BRICKS, 1, ['S', 'S'], { S: slabItem(SHAPE_MATS.findIndex((m) => m.key === 'resin_brick')) });
shaped('packed_ice_bricks', 'building', IB.PACKED_ICE_BRICKS, 4, ['PP', 'PP'], { P: 77 });
shaped('chiseled_packed_ice', 'building', IB.CHISELED_PACKED_ICE, 1, ['S', 'S'], { S: slabItem(SHAPE_MATS.findIndex((m) => m.key === 'packed_ice_brick')) });
shaped('snow_bricks', 'building', IB.SNOW_BRICKS, 4, ['SS', 'SS'], { S: B.SNOW });
shaped('calcite_pillar', 'building', IB.CALCITE_PILLAR, 2, ['C', 'C'], { C: EB.CALCITE });
shaped('polished_calcite', 'building', IB.POLISHED_CALCITE, 4, ['CC', 'CC'], { C: EB.CALCITE });
shaped('polished_calcite_bricks', 'building', IB.POLISHED_CALCITE_BRICKS, 4, ['PP', 'PP'], { P: IB.POLISHED_CALCITE });
shaped('dried_ghast', 'decor', VB.DRIED_GHAST, 1, ['TTT', 'TST', 'TTT'], { T: I.GHAST_TEAR, S: 'souls' });
COLORS.forEach((c, i) => shaped(`${c}_harness`, 'tools', I.HARNESS_BASE + i, 1, ['LLL', 'GWG'], { L: I.LEATHER, G: B.GLASS, W: woolId(c) }));
shaped('beacon', 'decor', VB.BEACON, 1, ['GGG', 'GNG', 'OOO'], { G: B.GLASS, N: I.NETHER_STAR, O: B.OBSIDIAN });
shaped('grindstone', 'decor', B.GRINDSTONE, 1, ['TST', 'P P'], { T: I.STICK, S: STONE_SLAB, P: 'planks' });
shaped('chain', 'decor', I.CHAIN, 1, ['N', 'I', 'N'], { N: I.IRON_NUGGET, I: I.IRON_INGOT });
shaped('lantern', 'decor', B.LANTERN, 1, ['NNN', 'NTN', 'NNN'], { N: I.IRON_NUGGET, T: B.TORCH });
shaped('soul_torch', 'basics', CB.SOUL_TORCH, 4, ['C', 'S', 'X'], { C: 'coals', S: I.STICK, X: 'souls' });
shaped('soul_lantern', 'decor', CB.SOUL_LANTERN, 1, ['NNN', 'NTN', 'NNN'], { N: I.IRON_NUGGET, T: CB.SOUL_TORCH });
shaped('campfire', 'decor', CB.CAMPFIRE, 1, [' S ', 'SCS', 'LLL'], { S: I.STICK, C: 'coals', L: 'any_logs' });
shaped('soul_campfire', 'decor', CB.SOUL_CAMPFIRE, 1, [' S ', 'SXS', 'LLL'], { S: I.STICK, X: 'souls', L: 'any_logs' });
shaped('respawn_anchor', 'decor', CB.RESPAWN_ANCHOR, 1, ['CCC', 'GGG', 'CCC'], { C: B.CRYING_OBSIDIAN, G: B.GLOWSTONE });
shaped('lodestone', 'decor', CB.LODESTONE, 1, ['SSS', 'SNS', 'SSS'], { S: B.CHISELED_STONE_BRICKS, N: I.CINDERITE_INGOT });
shaped('compass', 'tools', I.COMPASS, 1, [' I ', 'IRI', ' I '], { I: I.IRON_INGOT, R: I.REDSTONE });
shaped('clock', 'tools', I.CLOCK, 1, [' G ', 'GRG', ' G '], { G: I.GOLD_INGOT, R: I.REDSTONE });
shaped('glass_bottle', 'basics', I.GLASS_BOTTLE, 3, ['G G', ' G '], { G: B.GLASS });
shapeless('ender_eye', 'basics', I.EYE_OF_ENDER, 1, [I.ENDER_PEARL, I.BLAZE_POWDER]);
shaped('ender_chest', 'decor', NB.ENDER_CHEST, 1, ['OOO', 'OEO', 'OOO'], { O: B.OBSIDIAN, E: I.EYE_OF_ENDER });
shaped('end_crystal', 'decor', I.END_CRYSTAL, 1, ['GGG', 'GEG', 'GTG'], { G: B.GLASS, E: I.EYE_OF_ENDER, T: I.GHAST_TEAR });
shaped('end_stone_bricks', 'building', CB.END_STONE_BRICKS, 4, ['EE', 'EE'], { E: CB.END_STONE });
shaped('purpur_block', 'building', CB.PURPUR_BLOCK, 4, ['PP', 'PP'], { P: I.POPPED_CHORUS_FRUIT });
shaped('end_rod', 'decor', CB.END_ROD, 4, ['B', 'P'], { B: I.BLAZE_ROD, P: I.POPPED_CHORUS_FRUIT });
shaped('shulker_box', 'decor', CB.SHULKER_BOX, 1, ['S', 'C', 'S'], { S: I.SHULKER_SHELL, C: B.CHEST });
for (const c of COLORS) shapeless(`${c}_shulker_box`, 'decor', shulkerId(c), 1, ['shulker_boxes', dyeId(c)]);
shapeless('firework_rocket', 'basics', I.FIREWORK_ROCKET, 3, [I.PAPER, I.GUNPOWDER]);
R.push({ id: 'firework_rocket_2', group: 'basics', result: I.FIREWORK_ROCKET, count: 3, fl: 2, shapeless: [I.PAPER, I.GUNPOWDER, I.GUNPOWDER] });
R.push({ id: 'firework_rocket_3', group: 'basics', result: I.FIREWORK_ROCKET, count: 3, fl: 3, shapeless: [I.PAPER, I.GUNPOWDER, I.GUNPOWDER, I.GUNPOWDER] });
shapeless('writable_book', 'basics', I.WRITABLE_BOOK, 1, [I.BOOK, I.INK_SAC, I.FEATHER]);
shaped('golden_carrot', 'food', I.GOLDEN_CARROT, 1, ['NNN', 'NCN', 'NNN'], { N: I.GOLD_NUGGET, C: I.CARROT });
shaped('glistering_melon', 'food', I.GLISTERING_MELON, 1, ['NNN', 'NMN', 'NNN'], { N: I.GOLD_NUGGET, M: I.MELON_SLICE });
shaped('melon', 'building', B.MELON, 1, ['MMM', 'MMM', 'MMM'], { M: I.MELON_SLICE });
shapeless('beetroot_soup', 'food', I.BEETROOT_SOUP, 1, [I.BEETROOT, I.BEETROOT, I.BEETROOT, I.BEETROOT, I.BEETROOT, I.BEETROOT, I.BOWL]);
shapeless('pumpkin_pie', 'food', I.PUMPKIN_PIE, 1, [B.PUMPKIN, I.WHEAT, I.APPLE]);
shaped('dried_kelp_block', 'building', XB + XV.DRIED_KELP_BLOCK, 1, ['KKK', 'KKK', 'KKK'], { K: I.DRIED_KELP });
shapeless('dried_kelp_from_block', 'food', I.DRIED_KELP, 9, [XB + XV.DRIED_KELP_BLOCK]);
shaped('quartz_pillar', 'building', XB + XV.QUARTZ_PILLAR, 2, ['Q', 'Q'], { Q: XB + XV.QUARTZ_BLOCK });
shaped('polished_granite', 'building', XB + XV.POLISHED_GRANITE, 4, ['SS', 'SS'], { S: XB + XV.GRANITE });
shaped('polished_diorite', 'building', XB + XV.POLISHED_DIORITE, 4, ['SS', 'SS'], { S: XB + XV.DIORITE });
shaped('polished_andesite', 'building', XB + XV.POLISHED_ANDESITE, 4, ['SS', 'SS'], { S: XB + XV.ANDESITE });
shaped('diorite', 'building', XB + XV.DIORITE, 2, ['CQ', 'QC'], { C: B.COBBLESTONE, Q: I.QUARTZ });
shapeless('granite', 'building', XB + XV.GRANITE, 1, [XB + XV.DIORITE, I.QUARTZ]);
shapeless('andesite', 'building', XB + XV.ANDESITE, 2, [XB + XV.DIORITE, B.COBBLESTONE]);
shaped('polished_blackstone', 'building', XB + XV.POLISHED_BLACKSTONE, 4, ['BB', 'BB'], { B: XB + XV.BLACKSTONE });
shaped('polished_blackstone_bricks', 'building', XB + XV.POLISHED_BLACKSTONE_BRICKS, 4, ['BB', 'BB'], { B: XB + XV.POLISHED_BLACKSTONE });
SPEAR_MATS.slice(0, 6).forEach((m, i) => shaped(`${m.key}_spear`, 'combat', I.SPEAR + i, 1, ['  M', ' S ', 'S  '], { M: ([ 'planks', B.COBBLESTONE, I.IRON_INGOT, I.GOLD_INGOT, I.AETHERITE, I.COPPER_INGOT ] as Ingredient[])[i], S: I.STICK }));
shapeless('blastpowder', 'decor', I.GUNPOWDER, 2, [I.COAL, I.FLINT, I.REDSTONE]);
shapeless('blastpowder_charcoal', 'decor', I.GUNPOWDER, 2, [I.CHARCOAL, I.FLINT, I.REDSTONE]);
shaped('tnt', 'decor', B.TNT, 1, ['GSG', 'SGS', 'GSG'], { G: I.GUNPOWDER, S: B.SAND });
shapeless('firestriker', 'tools', I.FLINT_AND_STEEL, 1, [I.IRON_INGOT, I.FLINT]);
shaped('slime_block', 'decor', B.SLIME_BLOCK, 1, ['KCK', 'CKC', 'KCK'], { K: I.DRIED_KELP, C: I.CLAY_BALL });
shaped('honey_block', 'decor', B.HONEY_BLOCK, 1, ['SS', 'SS'], { S: B.SUGAR_CANE });
shaped('observer', 'decor', B.OBSERVER, 1, ['CCC', 'RRQ', 'CCC'], { C: B.COBBLESTONE, R: I.REDSTONE, Q: I.COPPER_INGOT });
shaped('piston', 'decor', B.PISTON, 1, ['PPP', 'CIC', 'CRC'], { P: 'planks', C: B.COBBLESTONE, I: I.IRON_INGOT, R: I.REDSTONE });
shaped('sticky_piston', 'decor', B.STICKY_PISTON, 1, ['S', 'P'], { S: I.CLAY_BALL, P: B.PISTON });
shaped('hopper', 'decor', B.HOPPER, 1, ['I I', 'ICI', ' I '], { I: I.IRON_INGOT, C: B.CHEST });
shaped('dropper', 'decor', B.DROPPER, 1, ['CCC', 'C C', 'CRC'], { C: B.COBBLESTONE, R: I.REDSTONE });
shaped('dispenser', 'decor', B.DISPENSER, 1, ['CCC', 'CBC', 'CRC'], { C: B.COBBLESTONE, B: I.BOW, R: I.REDSTONE });
shaped('cookie', 'food', I.COOKIE, 8, ['WCW'], { W: I.WHEAT, C: I.COCOA_BEANS });
shapeless('mossy_cobblestone_vine', 'building', B.MOSSY_COBBLESTONE, 1, [B.COBBLESTONE, B.VINE]);
shapeless('mossy_stone_bricks_vine', 'building', B.MOSSY_STONE_BRICKS, 1, [B.STONE_BRICKS, B.VINE]);
shaped('polished_tuff', 'building', B.POLISHED_TUFF, 4, ['TT', 'TT'], { T: B.TUFF });
shaped('tuff_bricks', 'building', B.TUFF_BRICKS, 4, ['TT', 'TT'], { T: B.POLISHED_TUFF });
shaped('polished_sulfur', 'building', SU.POLISHED_SULFUR, 4, ['TT', 'TT'], { T: SU.SULFUR });
shaped('sulfur_bricks', 'building', SU.SULFUR_BRICKS, 4, ['TT', 'TT'], { T: SU.POLISHED_SULFUR });
shaped('chiseled_sulfur', 'building', SU.CHISELED_SULFUR, 1, ['P', 'P'], { P: SU.POLISHED_SULFUR });
shaped('polished_cinnabar', 'building', SU.POLISHED_CINNABAR, 4, ['TT', 'TT'], { T: SU.CINNABAR });
shaped('cinnabar_bricks', 'building', SU.CINNABAR_BRICKS, 4, ['TT', 'TT'], { T: SU.POLISHED_CINNABAR });
shaped('chiseled_cinnabar', 'building', SU.CHISELED_CINNABAR, 1, ['P', 'P'], { P: SU.POLISHED_CINNABAR });
shapeless('yellow_wool', 'decor', B.YELLOW_WOOL, 1, [B.WHITE_WOOL, I.YELLOW_DYE]);
shaped('clay_block', 'building', B.CLAY, 1, ['CC', 'CC'], { C: I.CLAY_BALL });
shaped('golden_apple', 'food', I.GOLDEN_APPLE, 1, ['GGG', 'GAG', 'GGG'], { G: I.GOLD_INGOT, A: I.APPLE });
shaped('bowl', 'basics', I.BOWL, 4, ['P P', ' P '], { P: 'planks' });
shapeless('mushroom_stew', 'food', I.MUSHROOM_STEW, 1, [I.BOWL, B.RED_MUSHROOM, B.BROWN_MUSHROOM]);
for (const c of COLORS) shaped(`${c}_bed`, 'decor', bedId(c), 1, ['WWW', 'PPP'], { W: woolId(c), P: 'planks' });
for (const c of COLORS) if (c !== 'white') shapeless(`dye_${c}_bed`, 'decor', bedId(c), 1, [bedId('white'), dyeId(c)]);
shaped('jack_o_lantern', 'decor', FB.JACK_O_LANTERN, 1, ['P', 'T'], { P: FB.CARVED_PUMPKIN, T: B.TORCH });
shaped('note_block', 'tools', DB.NOTE_BLOCK, 1, ['PPP', 'PRP', 'PPP'], { P: 'planks', R: I.REDSTONE });
shaped('jukebox', 'tools', DB.JUKEBOX, 1, ['PPP', 'PDP', 'PPP'], { P: 'planks', D: I.AETHERITE });
shaped('target', 'tools', DB.TARGET, 1, [' R ', 'RHR', ' R '], { R: I.REDSTONE, H: B.HAY_BLOCK });
shapeless('trapped_chest', 'tools', DB.TRAPPED_CHEST, 1, [B.CHEST, I.TRIPWIRE_HOOK]);
shaped('daylight_detector', 'tools', DB.DAYLIGHT_DETECTOR, 1, ['GGG', 'QQQ', 'SSS'], { G: B.GLASS, Q: I.QUARTZ, S: slabOf(B.OAK_PLANKS) });
shaped('slime_block_from_balls', 'decor', B.SLIME_BLOCK, 1, ['XXX', 'XXX', 'XXX'], { X: I.SLIME_BALL });
shapeless('slime_balls', 'basics', I.SLIME_BALL, 9, [B.SLIME_BLOCK]);
shaped('glowstone_from_dust', 'decor', B.GLOWSTONE, 1, ['XX', 'XX'], { X: I.GLOWSTONE_DUST });
shapeless('rabbit_stew', 'food', I.RABBIT_STEW, 1, [I.COOKED_RABBIT, I.CARROT, I.BAKED_POTATO, B.BROWN_MUSHROOM, I.BOWL]);
shapeless('rabbit_stew_red', 'food', I.RABBIT_STEW, 1, [I.COOKED_RABBIT, I.CARROT, I.BAKED_POTATO, B.RED_MUSHROOM, I.BOWL]);
shaped('leather_from_hide', 'basics', I.LEATHER, 1, ['HH', 'HH'], { H: I.RABBIT_HIDE });
shapeless('sugar', 'food', I.SUGAR, 1, [B.SUGAR_CANE]);
shaped('snow_from_balls', 'building', B.SNOW, 1, ['SS', 'SS'], { S: I.SNOWBALL });
shapeless('yellow_dye_from_sunflower', 'decor', dyeId('yellow'), 2, [FB.SUNFLOWER]);
shapeless('magenta_dye_from_lilac', 'decor', dyeId('magenta'), 2, [FB.LILAC]);
shapeless('red_dye_from_rose_bush', 'decor', dyeId('red'), 2, [FB.ROSE_BUSH]);
shapeless('pink_dye_from_peony', 'decor', dyeId('pink'), 2, [FB.PEONY]);
shaped('bow', 'combat', I.BOW, 1, [' TS', 'T S', ' TS'], { T: I.STICK, S: I.STRING });
shaped('arrow', 'combat', I.ARROW, 4, ['F', 'S', 'E'], { F: I.FLINT, S: I.STICK, E: I.FEATHER });
shaped('tipped_arrow', 'combat', I.TIPPED_ARROW, 8, ['AAA', 'ALA', 'AAA'], { A: I.ARROW, L: I.LINGERING_POTION });
shaped('iron_block', 'building', B.IRON_BLOCK, 1, ['III', 'III', 'III'], { I: I.IRON_INGOT });
shaped('gold_block', 'building', B.GOLD_BLOCK, 1, ['III', 'III', 'III'], { I: I.GOLD_INGOT });
shaped('aetherite_block', 'building', B.AETHERITE_BLOCK, 1, ['III', 'III', 'III'], { I: I.AETHERITE });
shapeless('iron_from_block', 'basics', I.IRON_INGOT, 9, [B.IRON_BLOCK]);
shapeless('gold_from_block', 'basics', I.GOLD_INGOT, 9, [B.GOLD_BLOCK]);
shapeless('aetherite_from_block', 'basics', I.AETHERITE, 9, [B.AETHERITE_BLOCK]);
shaped('starshard_block', 'building', STARSHARD_BLOCK, 1, ['III', 'III', 'III'], { I: I.STARSHARD });
shapeless('starshard_from_block', 'basics', I.STARSHARD, 9, [STARSHARD_BLOCK]);
shaped('coal_block', 'building', B.COAL_BLOCK, 1, ['CCC', 'CCC', 'CCC'], { C: I.COAL });
shapeless('coal_from_block', 'basics', I.COAL, 9, [B.COAL_BLOCK]);
shaped('emerald_block', 'building', B.EMERALD_BLOCK, 1, ['EEE', 'EEE', 'EEE'], { E: I.EMERALD });
shapeless('emerald_from_block', 'basics', I.EMERALD, 9, [B.EMERALD_BLOCK]);
shaped('hay_block', 'building', B.HAY_BLOCK, 1, ['WWW', 'WWW', 'WWW'], { W: I.WHEAT });
shapeless('wheat_from_hay', 'food', I.WHEAT, 9, [B.HAY_BLOCK]);
shaped('straw_bed', 'decor', STRAW_BED, 4, ['HHH'], { H: B.HAY_BLOCK });
shaped('packed_ice', 'building', B.PACKED_ICE, 1, ['III', 'III', 'III'], { I: B.ICE });
shaped('blue_ice', 'building', XB + XV.BLUE_ICE, 1, ['III', 'III', 'III'], { I: B.PACKED_ICE });
shapeless('bone_meal', 'basics', I.BONE_MEAL, 3, [I.BONE]);
shaped('bone_block', 'building', B.BONE_BLOCK, 1, ['MMM', 'MMM', 'MMM'], { M: I.BONE_MEAL });
shapeless('bone_meal_from_block', 'basics', I.BONE_MEAL, 9, [B.BONE_BLOCK]);
shaped('cut_sandstone', 'building', B.CUT_SANDSTONE, 4, ['SS', 'SS'], { S: B.SANDSTONE });
shaped('chiseled_sandstone', 'building', B.CHISELED_SANDSTONE, 1, ['S', 'S'], { S: B.CUT_SANDSTONE });
shaped('chiseled_stone_bricks', 'building', B.CHISELED_STONE_BRICKS, 1, ['S', 'S'], { S: B.STONE_BRICKS });
shapeless('mossy_cobble_vine', 'building', B.MOSSY_COBBLESTONE, 1, [B.COBBLESTONE, B.FERN]);
shapeless('mossy_bricks_vine', 'building', B.MOSSY_STONE_BRICKS, 1, [B.STONE_BRICKS, B.FERN]);

const toolMats: Ingredient[] = ['planks', 'stones', I.IRON_INGOT, I.GOLD_INGOT, I.AETHERITE];
const toolNames = ['wooden', 'stone', 'iron', 'golden', 'aetherite'];
const toolPatterns: string[][] = [
  ['MMM', ' S ', ' S '],
  ['MM', 'MS', ' S'],
  ['M', 'S', 'S'],
  ['M', 'M', 'S'],
  ['MM', ' S', ' S'],
];
const toolTypeNames = ['pickaxe', 'axe', 'shovel', 'sword', 'hoe'];
for (let m = 0; m < 5; m++) {
  for (let t = 0; t < 5; t++) {
    shaped(`${toolNames[m]}_${toolTypeNames[t]}`, t === 3 ? 'combat' : 'tools', toolId(m, t), 1, toolPatterns[t], { M: toolMats[m], S: I.STICK });
  }
}
const armorMats: Ingredient[] = [I.LEATHER, I.IRON_INGOT, I.GOLD_INGOT, I.AETHERITE];
const armorPatterns = [['MMM', 'M M'], ['M M', 'MMM', 'MMM'], ['MMM', 'M M', 'M M'], ['M M', 'M M']];
const armorNames = ['helmet', 'chestplate', 'leggings', 'boots'];
const armorMatNames = ['leather', 'iron', 'gold', 'aetherite'];
for (let m = 0; m < 4; m++) {
  for (let s = 0; s < 4; s++) {
    shaped(`${armorMatNames[m]}_${armorNames[s]}`, 'combat', armorId(m, s), 1, armorPatterns[s], { M: armorMats[m] });
  }
}
for (let t = 0; t < 5; t++) shaped(`copper_${toolTypeNames[t]}`, t === 3 ? 'combat' : 'tools', toolItemId(6, t), 1, toolPatterns[t], { M: I.COPPER_INGOT, S: I.STICK });
for (let s = 0; s < 4; s++) shaped(`copper_${armorNames[s]}`, 'combat', armorItemId(5, s), 1, armorPatterns[s], { M: I.COPPER_INGOT });

export const RECIPES: Recipe[] = R;
export const RECIPE_BY_ID = new Map(R.map((r) => [r.id, r]));

export function ingredientMatches(ing: Ingredient, id: number): boolean {
  if (typeof ing === 'number') return ing === id;
  if (Array.isArray(ing)) return ing.includes(id);
  return TAGS[ing]?.includes(id) ?? false;
}

export function ingredientExample(ing: Ingredient): number {
  if (typeof ing === 'number') return ing;
  if (Array.isArray(ing)) return ing[0];
  return TAGS[ing][0];
}

export function ingredientOptions(ing: Ingredient): number[] {
  if (typeof ing === 'number') return [ing];
  if (Array.isArray(ing)) return ing;
  return TAGS[ing] ?? [];
}

function patternFits(r: Recipe): { w: number; h: number } {
  const p = r.pattern!;
  return { w: Math.max(...p.map((s) => s.length)), h: p.length };
}

export function recipeSize(r: Recipe): { w: number; h: number } {
  if (r.shapeless) {
    const n = r.shapeless.length;
    return n <= 4 ? { w: 2, h: 2 } : { w: 3, h: 3 };
  }
  return patternFits(r);
}

function matchShaped(r: Recipe, grid: (ItemStack | null)[], size: number, mirror: boolean): boolean {
  const p = r.pattern!;
  const { w, h } = patternFits(r);
  if (w > size || h > size) return false;
  let minX = size, minY = size, maxX = -1, maxY = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (grid[y * size + x]) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  }
  if (maxX < 0) return false;
  if (maxX - minX + 1 !== w || maxY - minY + 1 !== h) return false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = mirror ? w - 1 - x : x;
      const ch = p[y][px] ?? ' ';
      const cell = grid[(minY + y) * size + (minX + x)];
      if (ch === ' ') { if (cell) return false; continue; }
      const ing = r.key![ch];
      if (!cell || !ingredientMatches(ing, cell.id)) return false;
    }
  }
  return true;
}

function matchShapeless(r: Recipe, grid: (ItemStack | null)[]): boolean {
  const cells = grid.filter((c): c is ItemStack => !!c);
  if (cells.length !== r.shapeless!.length) return false;
  const used = new Array(cells.length).fill(false);
  for (const ing of r.shapeless!) {
    let found = false;
    for (let i = 0; i < cells.length; i++) {
      if (!used[i] && ingredientMatches(ing, cells[i].id)) { used[i] = true; found = true; break; }
    }
    if (!found) return false;
  }
  return true;
}

export function findRecipe(grid: (ItemStack | null)[], size: number, book: RecipeBook = BASE_BOOK): Recipe | null {
  if (!grid.some(Boolean)) return null;
  for (const r of book.crafting) {
    if (r.shapeless) { if (matchShapeless(r, grid)) return r; continue; }
    if (matchShaped(r, grid, size, false) || matchShaped(r, grid, size, true)) return r;
  }
  return null;
}

export interface SmeltRecipe { input: Ingredient; result: number; xp: number; }
export const SMELTING: SmeltRecipe[] = [
  { input: VB.RESIN_CLUMP, result: I.RESIN_BRICK, xp: 0.1 },
  { input: CB.COBBLED_DEEPSLATE, result: CB.DEEPSLATE, xp: 0.1 },
  { input: B.IRON_ORE, result: I.IRON_INGOT, xp: 0.7 },
  { input: B.GOLD_ORE, result: I.GOLD_INGOT, xp: 1 },
  { input: B.LAPIS_ORE, result: I.LAPIS, xp: 0.2 },
  { input: 1274, result: I.EMERALD, xp: 1 },
  { input: XB + XV.NETHER_QUARTZ_ORE, result: I.QUARTZ, xp: 0.2 },
  { input: XB + XV.BASALT, result: XB + XV.SMOOTH_BASALT, xp: 0.1 },
  { input: XB + XV.NETHER_GOLD_ORE, result: I.GOLD_INGOT, xp: 1 },
  { input: XB + XV.ANCIENT_DEBRIS, result: I.CINDERITE_SCRAP, xp: 2 },
  { input: I.POTATO, result: I.BAKED_POTATO, xp: 0.35 },
  ...COLORS.map((c, i) => ({ input: terracottaId(c), result: XB + XV.GLAZED_TERRACOTTA + i, xp: 0.1 })),
  { input: XB + XV.POLISHED_BLACKSTONE_BRICKS, result: XB + XV.CRACKED_POLISHED_BLACKSTONE_BRICKS, xp: 0.1 },
  { input: B.SAND, result: B.GLASS, xp: 0.1 },
  { input: SB.RED_SAND, result: B.GLASS, xp: 0.1 },
  { input: B.COBBLESTONE, result: B.STONE, xp: 0.1 },
  { input: I.CLAY_BALL, result: I.BRICK, xp: 0.3 },
  { input: 'logs', result: I.CHARCOAL, xp: 0.15 },
  { input: I.RAW_PORK, result: I.COOKED_PORK, xp: 0.35 },
  { input: I.CHORUS_FRUIT, result: I.POPPED_CHORUS_FRUIT, xp: 0.1 },
  { input: I.RAW_MUTTON, result: I.COOKED_MUTTON, xp: 0.35 },
  { input: I.RAW_POULTRY, result: I.COOKED_POULTRY, xp: 0.35 },
  { input: I.RAW_BEEF, result: I.STEAK, xp: 0.35 },
  { input: I.RAW_RABBIT, result: I.COOKED_RABBIT, xp: 0.35 },
  { input: I.RAW_COD, result: I.COOKED_COD, xp: 0.35 },
  { input: I.RAW_SALMON, result: I.COOKED_SALMON, xp: 0.35 },
  { input: 1337, result: 1336, xp: 0.15 },
  { input: 1331, result: dyeId('lime'), xp: 0.1 },
  { input: B.CLAY, result: B.TERRACOTTA, xp: 0.35 },
  { input: B.STONE, result: B.SMOOTH_STONE, xp: 0.1 },
  { input: B.STONE_BRICKS, result: B.CRACKED_STONE_BRICKS, xp: 0.1 },
  { input: B.SANDSTONE, result: B.SMOOTH_SANDSTONE, xp: 0.1 },
  { input: B.COPPER_ORE, result: I.COPPER_INGOT, xp: 0.7 },
  { input: DEEPSLATE_ORE_BASE + 1, result: I.IRON_INGOT, xp: 0.7 },
  { input: DEEPSLATE_ORE_BASE + 2, result: I.GOLD_INGOT, xp: 1 },
  { input: DEEPSLATE_ORE_BASE + 4, result: I.COPPER_INGOT, xp: 0.7 },
  { input: DEEPSLATE_ORE_BASE + 5, result: I.REDSTONE, xp: 0.7 },
  { input: DEEPSLATE_ORE_BASE + 6, result: I.LAPIS, xp: 0.2 },
  { input: B.CACTUS, result: dyeId('green'), xp: 1 },
  { input: B.KELP, result: I.DRIED_KELP, xp: 0.1 },
  { input: B.REDSTONE_ORE, result: I.REDSTONE, xp: 0.7 },
  { input: NB.DEEPSLATE_BRICKS, result: NB.CRACKED_DEEPSLATE_BRICKS, xp: 0.1 },
  { input: NB.DEEPSLATE_TILES, result: NB.CRACKED_DEEPSLATE_TILES, xp: 0.1 },
  { input: XB + XV.NETHER_BRICKS, result: NB.CRACKED_NETHER_BRICKS, xp: 0.1 },
  { input: XB + XV.QUARTZ_BLOCK, result: NB.SMOOTH_QUARTZ, xp: 0.1 },
  { input: SB.RED_SANDSTONE, result: NB.SMOOTH_RED_SANDSTONE, xp: 0.1 },
];

export function findSmelt(id: number, book: RecipeBook = BASE_BOOK): SmeltRecipe | null {
  for (const s of book.smelting) if (ingredientMatches(s.input, id)) return s;
  return null;
}

export interface DataRecipes {
  name: string;
  hash: string;
  crafting: Recipe[];
  smelting: SmeltRecipe[];
  remove: string[];
}

export interface RecipeBook {
  crafting: Recipe[];
  smelting: SmeltRecipe[];
  byId: Map<string, Recipe>;
  data: DataRecipes | null;
}

export const CAMPFIRE_COOK = 600;
export function campfireResult(id: number, book: RecipeBook = BASE_BOOK): number | null {
  const r = findSmelt(id, book);
  return r && getItem(r.result)?.food ? r.result : null;
}

export const BASE_BOOK: RecipeBook = { crafting: R, smelting: SMELTING, byId: RECIPE_BY_ID, data: null };

export function makeBook(d: DataRecipes | null | undefined): RecipeBook {
  if (!d || (!d.crafting.length && !d.smelting.length && !d.remove.length)) return BASE_BOOK;
  const gone = new Set(d.remove);
  for (const r of d.crafting) gone.add(r.id);
  const crafting = [...d.crafting, ...R.filter((r) => !gone.has(r.id))];
  const smelting = [...d.smelting, ...SMELTING];
  return { crafting, smelting, byId: new Map(crafting.map((r) => [r.id, r])), data: d };
}
