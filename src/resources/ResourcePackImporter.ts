import { PAINTINGS } from '../core/sim/painting';
import { SHERDS } from '../core/sim/raid';
import { DISCS } from '../core/discs';
import { TRIM_PATTERNS } from '../core/trimData';
import { COLORS } from '../core/blocks';
import { unzipSync } from 'fflate';
import { BLOCKS, B, CAVE_TEX, SPRITE_BLOCKS } from '../core/blocks';
import { ITEMS } from '../core/items';
import { MAP_DECO_FILES } from '../core/maps';
import { decodeTGA } from './tga';
import { GAME_VERSION } from '../core/constants';

export type PackFormat = 'java' | 'bedrock';

export const PACK_PARTICLES = ['geyser_plume', 'geyser_poof', 'geyser_base', 'noxious_gas', 'bubble', 'campfire_cosy_smoke', 'smoke', 'cloud', 'splash', 'falling_water', 'heart', 'crit', 'enchanted_hit', 'damage_indicator', 'sweep_attack'] as const;

export interface FaceOverride { px?: string; nx?: string; py?: string; ny?: string; pz?: string; nz?: string; front?: string; overlay?: string; }

export interface AnimInfo { frametime: number; frames?: number[]; interpolate?: boolean; }

export interface PackReport {
  mappedBlocks: number;
  totalBlocks: number;
  mappedItems: number;
  totalItems: number;
  textures: number;
  animated: number;
  sounds: number;
  warnings: string[];
  unsupported: string[];
  missing: string[];
}

export interface PackManifest {
  id: string;
  name: string;
  description: string;
  format: PackFormat;
  formatVersion: string;
  hash: string;
  importedAt: number;
  sizeBytes: number;
  report: PackReport;
  blockFaces: Record<string, FaceOverride>;
  itemTextures: Record<string, string>;
  animations: Record<string, AnimInfo>;
  sounds: Record<string, string[]>;
  special: Record<string, string>;
  itemNames?: Record<string, string>;
  importer?: number;
  catalog?: string;
  game?: string;
}


export const IMPORTER_VERSION = 57;
export const PACK_MODELS = ['straw_bed_head', 'straw_bed_foot'];

export const CATALOG = (() => {
  let h = 2166136261;
  const keys = [...BLOCKS.map((b) => b?.key ?? ''), '|', ...ITEMS.map((i) => i?.key ?? '')].join(',');
  for (let i = 0; i < keys.length; i++) h = Math.imul(h ^ keys.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
})();

export function packStale(m: { importer?: number; catalog?: string; game?: string }): boolean {
  return (m.importer ?? 0) < IMPORTER_VERSION || m.catalog !== CATALOG || m.game !== GAME_VERSION;
}

export function upgradeMode(packs: { importer?: number; catalog?: string; game?: string }[]): 'none' | 'background' | 'blocking' {
  let mode: 'none' | 'background' | 'blocking' = 'none';
  for (const m of packs) {
    if (!packStale(m)) continue;
    if ((m.importer ?? 0) < IMPORTER_VERSION || m.catalog !== CATALOG) return 'blocking';
    mode = 'background';
  }
  return mode;
}

export const SLOT_SPRITES = ['potion', 'brewing_fuel', 'helmet', 'chestplate', 'leggings', 'boots', 'sword', 'pickaxe', 'axe', 'hoe', 'shovel', 'spear', 'ingot', 'redstone_dust', 'lapis_lazuli', 'quartz', 'diamond', 'emerald', 'amethyst_shard', 'smithing_template_armor_trim', 'smithing_template_netherite_upgrade'];
export const GUI_SPRITES = ['widget/page_forward', 'widget/page_forward_highlighted', 'widget/page_backward', 'widget/page_backward_highlighted', ...SLOT_SPRITES.map((n) => `container/slot/${n}`), 'container/beacon/button', 'container/beacon/button_disabled', 'container/beacon/button_highlighted', 'container/beacon/button_selected', 'container/beacon/confirm', 'container/beacon/cancel', 'mob_effect/speed', 'mob_effect/haste', 'mob_effect/resistance', 'mob_effect/jump_boost', 'mob_effect/strength', 'mob_effect/regeneration', 'container/crafter/disabled_slot', 'container/crafter/powered_redstone', 'container/crafter/unpowered_redstone', 'container/loom/pattern', 'container/loom/pattern_selected', 'container/loom/pattern_highlighted', 'hud/raid_bar_background', 'hud/raid_bar_progress', 
  ...['join', 'join_highlighted', 'move_up', 'move_up_highlighted', 'move_down', 'move_down_highlighted', 'unreachable', 'incompatible', ...[1, 2, 3, 4, 5].flatMap((i) => [`ping_${i}`, `pinging_${i}`])].map((k) => `server_list/${k}`),
  'container/slot_highlight_back', 'container/slot_highlight_front', 'container/furnace/burn_progress', 'container/furnace/lit_progress', 'container/brewing_stand/brew_progress', 'container/brewing_stand/bubbles', 'container/brewing_stand/fuel_length',
  'container/enchanting_table/enchantment_slot', 'container/enchanting_table/enchantment_slot_disabled', 'container/enchanting_table/enchantment_slot_highlighted',
  ...[1, 2, 3].flatMap((i) => [`container/enchanting_table/level_${i}`, `container/enchanting_table/level_${i}_disabled`]),
  'container/anvil/text_field', 'container/anvil/text_field_disabled', 'container/anvil/error', 'container/smithing/error',
  'container/villager/experience_bar_background', 'container/villager/experience_bar_current', 'container/villager/out_of_stock', 'container/villager/trade_arrow', 'container/villager/trade_arrow_out_of_stock', 'container/villager/scroller', 'container/villager/scroller_disabled',
  'container/creative_inventory/scroller', 'container/creative_inventory/scroller_disabled',
  ...[1, 2, 3, 4, 5, 6, 7].flatMap((i) => [`container/creative_inventory/tab_top_selected_${i}`, `container/creative_inventory/tab_top_unselected_${i}`, `container/creative_inventory/tab_bottom_selected_${i}`, `container/creative_inventory/tab_bottom_unselected_${i}`]),
  'widget/button', 'widget/button_highlighted', 'widget/button_disabled', 'widget/text_field', 'widget/text_field_highlighted', 'widget/slider', 'widget/slider_highlighted', 'widget/slider_handle', 'widget/slider_handle_highlighted',
  'widget/checkbox', 'widget/checkbox_selected', 'widget/checkbox_highlighted', 'widget/checkbox_selected_highlighted', 'widget/cross_button', 'widget/cross_button_highlighted', 'widget/scroller', 'widget/scroller_background',
  'tooltip/background', 'tooltip/frame', 'hud/crosshair_attack_indicator_background', 'hud/crosshair_attack_indicator_progress', 'hud/crosshair_attack_indicator_full', 'hud/experience_bar_background', 'hud/experience_bar_progress', 'hud/air', 'hud/air_empty', 'hud/air_bursting',
  'recipe_book/button', 'recipe_book/button_highlighted', 'recipe_book/slot_craftable', 'recipe_book/slot_uncraftable', 'recipe_book/slot_many_craftable', 'recipe_book/slot_many_uncraftable',
  'recipe_book/page_forward', 'recipe_book/page_backward', 'recipe_book/page_forward_highlighted', 'recipe_book/page_backward_highlighted', 'recipe_book/tab', 'recipe_book/tab_selected',
  'recipe_book/filter_enabled', 'recipe_book/filter_disabled', 'recipe_book/filter_enabled_highlighted', 'recipe_book/filter_disabled_highlighted', 'hud/hotbar_offhand_left', 'container/slot/shield', 'icon/search',
];
export const GUI_TEXTURES = ['book', 'container/brewing_stand', 'container/beacon', 'container/crafter', 'container/loom', 'container/enchanting_table', 'container/anvil', 'container/smithing', 'container/cartography_table', 'container/inventory', 'container/crafting_table', 'container/furnace', 'container/generic_54', 'container/hopper', 'container/dispenser', 'container/villager', 'container/creative_inventory/tab_items', 'container/creative_inventory/tab_item_search', 'container/creative_inventory/tab_inventory', 'recipe_book', 'menu_background', 'header_separator', 'footer_separator', 'inworld_menu_background'];


export interface PackFiles { [path: string]: Uint8Array; }

export interface ImportedPack { manifest: PackManifest; files: PackFiles; icon: Uint8Array | null; }

export { JAVA_BLOCK_NAMES } from './javaNames';
import { JAVA_BLOCK_NAMES } from './javaNames';
import { mobSoundEvents } from './mobSounds';

const skipModel = (b: { key: string; id: number }) => SKIP_MODEL.has(b.key) || (b.id >= 1024 && /(_fence|_fence_gate|_wall|_pane|_door|^slab2|^stairs2)$/.test(b.key));
export const PASTURE_ENTITY_FILES: [string, string[]][] = (() => {
  const out: [string, string[]][] = [];
  for (const c of ['temperate', 'warm', 'cold']) out.push([`cow_${c}`, [`textures/entity/cow/cow_${c}`, ...(c === 'temperate' ? ['textures/entity/cow/cow'] : [])]]);
  for (const c of ['red', 'brown']) out.push([`mooshroom_${c}`, [`textures/entity/cow/mooshroom_${c}`, `textures/entity/cow/${c}_mooshroom`]]);
  for (const c of ['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown']) out.push([`horse_${c}`, [`textures/entity/horse/horse_${c}`]]);
  for (const m of ['white', 'whitefield', 'whitedots', 'blackdots']) out.push([`horse_markings_${m}`, [`textures/entity/horse/horse_markings_${m}`]]);
  out.push(['donkey', ['textures/entity/horse/donkey']], ['mule', ['textures/entity/horse/mule']]);
  for (const c of ['', 'ashen', 'black', 'chestnut', 'rusty', 'snowy', 'spotted', 'striped', 'woods']) for (const s of ['', '_tame', '_angry']) {
    const b = c ? `wolf_${c}` : 'wolf';
    out.push([`${b}${s}`, [`textures/entity/wolf/${b}${s}`]]);
  }
  for (const c of ['tabby', 'black', 'red', 'siamese', 'british_shorthair', 'calico', 'persian', 'ragdoll', 'white', 'jellie', 'all_black']) out.push([`cat_${c}`, [`textures/entity/cat/cat_${c}`, `textures/entity/cat/${c}`]]);
  out.push(['ocelot', ['textures/entity/cat/ocelot']]);
  out.push(['iron_golem', ['textures/entity/iron_golem/iron_golem', 'textures/entity/iron_golem']]);
  out.push(['snow_golem', ['textures/entity/snow_golem/snow_golem', 'textures/entity/snow_golem', 'textures/entity/snowman']]);
  for (const c of ['creamy', 'white', 'brown', 'gray']) out.push([`llama_${c}`, [`textures/entity/llama/llama_${c}`, `textures/entity/llama/${c}`]]);
  out.push(['camel', ['textures/entity/camel/camel']]);
  return out;
})();

export const NIGHT_ENTITY_FILES: [string, string[]][] = [
  ['creeper', ['textures/entity/creeper/creeper', 'textures/entity/creeper']], ['slime', ['textures/entity/slime/slime', 'textures/entity/slime']],
  ['witch', ['textures/entity/witch/witch', 'textures/entity/witch']], ['husk', ['textures/entity/zombie/husk']], ['zombie_villager', ['textures/entity/zombie_villager/zombie_villager']],
  ['stray', ['textures/entity/skeleton/stray']], ['stray_overlay', ['textures/entity/skeleton/stray_overlay']],
  ['bogged', ['textures/entity/skeleton/bogged']], ['bogged_overlay', ['textures/entity/skeleton/bogged_overlay']],
  ['drowned', ['textures/entity/zombie/drowned']], ['drowned_outer_layer', ['textures/entity/zombie/drowned_outer_layer']], ['frostbite', ['textures/entity/zombie/frostbite']], ['frostbite_outer_layer', ['textures/entity/zombie/frostbite_outer_layer']],
  ['cave_spider', ['textures/entity/spider/cave_spider']], ['silverfish', ['textures/entity/silverfish/silverfish', 'textures/entity/silverfish']], ['endermite', ['textures/entity/endermite/endermite', 'textures/entity/endermite']],
  ['phantom', ['textures/entity/phantom/phantom', 'textures/entity/phantom']], ['phantom_eyes', ['textures/entity/phantom/phantom_eyes', 'textures/entity/phantom_eyes']],
  ['trapped', ['textures/entity/chest/trapped']], ['trapped_left', ['textures/entity/chest/trapped_left']], ['trapped_right', ['textures/entity/chest/trapped_right']],
];

export const TIDE_ENTITY_FILES: [string, string[]][] = [
  ['cod', ['textures/entity/fish/cod']], ['salmon', ['textures/entity/fish/salmon']], ['pufferfish', ['textures/entity/fish/pufferfish']],
  ...(['a', 'b'] as const).flatMap((s): [string, string[]][] => [[`tropical_${s}`, [`textures/entity/fish/tropical_${s}`]], ...[1, 2, 3, 4, 5, 6].map((n): [string, string[]] => [`tropical_${s}_pattern_${n}`, [`textures/entity/fish/tropical_${s}_pattern_${n}`]])]),
  ['squid', ['textures/entity/squid/squid', 'textures/entity/squid']], ['glow_squid', ['textures/entity/squid/glow_squid']],
  ['dolphin', ['textures/entity/dolphin/dolphin', 'textures/entity/dolphin']], ['turtle', ['textures/entity/turtle/turtle', 'textures/entity/turtle/big_sea_turtle']],
  ...['lucy', 'wild', 'gold', 'cyan', 'blue'].map((c): [string, string[]] => [`axolotl_${c}`, [`textures/entity/axolotl/axolotl_${c}`]]),
  ...['temperate', 'warm', 'cold'].map((c): [string, string[]] => [`frog_${c}`, [`textures/entity/frog/frog_${c}`, `textures/entity/frog/${c}_frog`]]),
  ['tadpole', ['textures/entity/tadpole/tadpole']],
  ['guardian', ['textures/entity/guardian/guardian', 'textures/entity/guardian']], ['guardian_elder', ['textures/entity/guardian/guardian_elder', 'textures/entity/guardian_elder']],
];

export const WILD_ENTITY_FILES: [string, string[]][] = [
  ['fox', ['textures/entity/fox/fox']], ['fox_sleep', ['textures/entity/fox/fox_sleep']],
  ['fox_snow', ['textures/entity/fox/fox_snow', 'textures/entity/fox/snow_fox']], ['fox_snow_sleep', ['textures/entity/fox/fox_snow_sleep', 'textures/entity/fox/snow_fox_sleep']],
  ...['', '_angry', '_nectar', '_angry_nectar'].map((s): [string, string[]] => [`bee${s}`, [`textures/entity/bee/bee${s}`]]),
  ['panda', ['textures/entity/panda/panda']],
  ...['lazy', 'worried', 'playful', 'aggressive', 'weak', 'brown'].map((g): [string, string[]] => [`panda_${g}`, [`textures/entity/panda/panda_${g}`, `textures/entity/panda/${g}_panda`]]),
  ...['red_blue', 'blue', 'green', 'yellow_blue', 'grey'].map((c): [string, string[]] => [`parrot_${c}`, [`textures/entity/parrot/parrot_${c}`]]),
  ['goat', ['textures/entity/goat/goat']], ['polarbear', ['textures/entity/bear/polarbear']],
  ['wandering_trader', ['textures/entity/wandering_trader/wandering_trader', 'textures/entity/wandering_trader']],
  ['armadillo', ['textures/entity/armadillo/armadillo', 'textures/entity/armadillo']],
  ['sniffer', ['textures/entity/sniffer/sniffer']], ['allay', ['textures/entity/allay/allay']],
];

export const RAID_ENTITY_FILES: [string, string[]][] = [
  ...['pillager', 'vindicator', 'evoker', 'vex', 'vex_charging', 'ravager', 'evoker_fangs'].map((k): [string, string[]] => [k, [`textures/entity/illager/${k}`]]),
  ['banner_base', ['textures/entity/banner/banner_base', 'textures/entity/banner_base']],
  ...['base', 'stripe_bottom', 'stripe_top', 'stripe_left', 'stripe_right', 'stripe_center', 'stripe_middle', 'stripe_downright', 'stripe_downleft', 'small_stripes', 'cross', 'straight_cross', 'triangle_bottom', 'triangle_top', 'triangles_bottom', 'triangles_top', 'diagonal_left', 'diagonal_right', 'diagonal_up_left', 'diagonal_up_right', 'half_vertical', 'half_vertical_right', 'half_horizontal', 'half_horizontal_bottom', 'square_bottom_left', 'square_bottom_right', 'square_top_left', 'square_top_right', 'circle', 'rhombus', 'border', 'gradient', 'gradient_up', 'flower', 'skull', 'globe'].map((k): [string, string[]] => [`banner_pat_${k}`, [`textures/entity/banner/${k}`]]),
  ['pot_base', ['textures/entity/decorated_pot/decorated_pot_base']], ['pot_side', ['textures/entity/decorated_pot/decorated_pot_side']],
  ...SHERDS.map((k): [string, string[]] => [`potp_${k}`, [`textures/entity/decorated_pot/${k}_pottery_pattern`]]),
];

export const VEIL_ENTITY_FILES: [string, string[]][] = [
  ['creaking', ['textures/entity/creaking/creaking']], ['creaking_eyes', ['textures/entity/creaking/creaking_eyes']],
  ['happy_ghast', ['textures/entity/ghast/happy_ghast']], ['happy_ghast_baby', ['textures/entity/ghast/happy_ghast_baby']],
  ['wither', ['textures/entity/wither/wither']], ['wither_armor', ['textures/entity/wither/wither_armor']], ['wither_invulnerable', ['textures/entity/wither/wither_invulnerable']],
  ['beacon_beam', ['textures/entity/beacon/beacon_beam']],
  ['straw_bed', ['textures/block/straw_bed']],
  ['armorstand', ['textures/entity/armorstand/armorstand', 'textures/entity/armorstand/wood']],
  ['trident', ['textures/entity/trident/trident', 'textures/entity/trident']], ['trident_riptide', ['textures/entity/trident/trident_riptide', 'textures/entity/trident_riptide']],
  ...[...PAINTINGS.map((p) => p.key), 'back'].map((k): [string, string[]] => [`painting_${k}`, [`textures/painting/${k}`]]),
  ['map_background', ['textures/map/map_background']], ...['player', 'player_off_map', 'player_off_limits', 'frame', ...MAP_DECO_FILES].map((k): [string, string[]] => [`map_${k}`, [`textures/map/decorations/${k}`]]),
  ['fishing_hook', ['textures/entity/fishing/fishing_hook', 'textures/entity/fishing_hook']], ['lead_knot', ['textures/entity/lead_knot/lead_knot', 'textures/entity/lead_knot']],
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'].map((c): [string, string[]] => [`cushion_${c}`, [`textures/entity/cushion/${c}_cushion`]]),
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'].map((c): [string, string[]] => [`harness_${c}`, [`textures/entity/equipment/happy_ghast_body/${c}_harness`]]),
];

export const ECHO_ENTITY_FILES: [string, string[]][] = [
  ['warden', ['textures/entity/warden/warden']],
  ...['bioluminescent_layer', 'heart', 'pulsating_spots_1', 'pulsating_spots_2'].map((k): [string, string[]] => [`warden_${k}`, [`textures/entity/warden/warden_${k}`]]),
  ...['', '_exposed', '_weathered', '_oxidized'].flatMap((o): [string, string[]][] => [[`copper_golem${o}`, [`textures/entity/copper_golem/copper_golem${o}`]], [`copper_golem_eyes${o}`, [`textures/entity/copper_golem/copper_golem_eyes${o}`]]]),
  ['chest_copper', ['textures/entity/chest/copper']], ['chest_copper_left', ['textures/entity/chest/copper_left']], ['chest_copper_right', ['textures/entity/chest/copper_right']],
  ...['exposed', 'weathered', 'oxidized'].flatMap((st): [string, string[]][] => ['', '_left', '_right'].map((k): [string, string[]] => [`chest_copper_${st}${k}`, [`textures/entity/chest/copper_${st}${k}`]])),
];

const SKIP_MODEL = new Set(['cactus', 'melon_stem', 'pumpkin_stem', 'attached_melon_stem', 'attached_pumpkin_stem', 'cocoa', 'pink_petals', 'wildflowers', 'firefly_bush', 'cactus_flower', 'bush', 'trapped_chest', 'daylight_detector', 'daylight_detector_inverted', 'moss_carpet', 'azalea', 'flowering_azalea', 'hanging_roots', 'cave_vines', 'cave_vines_lit', 'spore_blossom', 'big_dripleaf', 'big_dripleaf_stem', 'small_dripleaf', 'glow_lichen', 'pointed_dripstone', 'sculk_vein', 'sculk_sensor', 'sculk_shrieker', 'chest', 'oak_door', 'torch', 'ladder', 'water', 'lava', 'air', 'wheat', 'nether_wart', 'nether_brick_fence', 'carrots', 'potatoes', 'beetroots', 'lectern', 'brewing_stand', 'cauldron', 'grindstone', 'stonecutter', 'bell', 'lantern', 'cake', 'composter', 'lily_pad', 'redstone_wire', 'redstone_torch', 'unlit_redstone_torch', 'lever', 'stone_button', 'oak_button', 'stone_pressure_plate', 'oak_pressure_plate', 'repeater', 'comparator', 'redstone_lamp_lit', 'observer', 'piston', 'sticky_piston', 'piston_head', 'moving_piston', 'hopper', 'dropper', 'dispenser', 'end_rod', 'chorus_plant', 'chorus_flower', 'end_portal_frame', 'end_portal', 'end_gateway', 'dragon_egg', 'dragon_head', 'soul_torch', 'soul_lantern', 'campfire', 'soul_campfire', 'respawn_anchor']);

const all6 = (t: string) => ({ px: t, nx: t, py: t, ny: t, pz: t, nz: t });
const RS_FACES: Record<string, Record<string, string>> = {
  redstone_wire: { px: 'block/redstone_dust_line0', nx: 'block/redstone_dust_line0', pz: 'block/redstone_dust_line1', nz: 'block/redstone_dust_line1', py: 'block/redstone_dust_dot', ny: 'block/redstone_dust_dot' },
  redstone_torch: all6('block/redstone_torch'), unlit_redstone_torch: all6('block/redstone_torch_off'),
  enchanting_table: { ...all6('block/enchanting_table_side'), py: 'block/enchanting_table_top', ny: 'block/enchanting_table_bottom' },
  anvil: { ...all6('block/anvil'), py: 'block/anvil_top' },
  nether_portal: all6('block/nether_portal'), fire: all6('block/fire_0'), soul_fire: all6('block/soul_fire_0'), iron_bars: all6('block/iron_bars'),
  lever: { ...all6('block/lever'), ny: 'block/cobblestone' },
  stone_button: all6('block/stone'), oak_button: all6('block/oak_planks'), stone_pressure_plate: all6('block/stone'), oak_pressure_plate: all6('block/oak_planks'),
  repeater: { ...all6('block/smooth_stone'), py: 'block/repeater', front: 'block/repeater_on' },
  comparator: { ...all6('block/smooth_stone'), py: 'block/comparator', front: 'block/comparator_on' },
  redstone_lamp_lit: all6('block/redstone_lamp_on'),
  observer: { ...all6('block/observer_side'), py: 'block/observer_top', ny: 'block/observer_top', front: 'block/observer_front' },
  piston: { ...all6('block/piston_side'), ny: 'block/piston_bottom', front: 'block/piston_top' },
  sticky_piston: { ...all6('block/piston_side'), ny: 'block/piston_bottom', front: 'block/piston_top_sticky' },
  piston_head: { ...all6('block/piston_side'), front: 'block/piston_top' },
  hopper: { ...all6('block/hopper_outside'), py: 'block/hopper_top' },
  dropper: { ...all6('block/furnace_side'), py: 'block/furnace_top', ny: 'block/furnace_top', front: 'block/dropper_front' },
  dispenser: { ...all6('block/furnace_side'), py: 'block/furnace_top', ny: 'block/furnace_top', front: 'block/dispenser_front' },
};
const RS6_TEX = ['observer_back', 'observer_back_on', 'piston_inner', 'hopper_inside', 'dropper_front_vertical', 'dispenser_front_vertical'];

const JAVA_ITEM_NAMES: Record<string, string> = {
  aetherite: 'diamond', raw_pork: 'porkchop', cooked_pork: 'cooked_porkchop', raw_mutton: 'mutton', raw_poultry: 'chicken',
  cooked_poultry: 'cooked_chicken', oak_door_item: 'oak_door', blastpowder: 'gunpowder', firestriker: 'flint_and_steel', crossbow: 'crossbow_standby', nether_wart_item: 'nether_wart', compass: 'compass_16', recovery_compass: 'recovery_compass_16', clock: 'clock_00', cinderite_upgrade_smithing_template: 'netherite_upgrade_smithing_template',
};

export function langKeys(key: string, block: boolean): string[] {
  const it = javaItemName(key).replace(/_standby$/, '');
  const bl = JAVA_BLOCK_NAMES[key]?.name ?? key;
  return block ? [`block.minecraft.${bl}`, `item.minecraft.${it}`, `block.minecraft.${key}`] : [`item.minecraft.${it}`, `block.minecraft.${it}`, `item.minecraft.${key}`];
}

export function readLangNames(raw: Uint8Array | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  const lang = parseJson(raw) as Record<string, unknown> | null;
  if (!lang || typeof lang !== 'object') return out;
  for (const it of ITEMS) {
    if (!it) continue;
    for (const k of langKeys(it.key, it.kind === 'block')) {
      const v = lang[k];
      if (typeof v !== 'string') continue;
      const clean = stripFormatting(v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40);
      if (clean) { out[it.key] = clean; break; }
    }
  }
  return out;
}

const DISC_NAMES: Record<string, string> = Object.fromEntries(DISCS.map((d) => [`music_disc_${d.key}`, `music_disc_${d.tex}`]));

export function javaItemName(key: string): string {
  if (JAVA_ITEM_NAMES[key]) return JAVA_ITEM_NAMES[key];
  if (DISC_NAMES[key]) return DISC_NAMES[key];
  return key.replace(/^aetherite_/, 'diamond_').replace(/^cinderite_/, 'netherite_').replace(/^gold_(helmet|chestplate|leggings|boots)$/, 'golden_$1');
}

const BEDROCK_BLOCK_FILES: Record<string, string[]> = {
  stone: ['stone'], dirt: ['dirt'], grass_block_top: ['grass_top'], grass_block_side: ['grass_side_carried', 'grass_side'], grass_block_side_overlay: ['grass_side'],
  grass_block_snow: ['grass_side_snowed'], snow: ['snow'], cobblestone: ['cobblestone'], mossy_cobblestone: ['cobblestone_mossy'],
  oak_planks: ['planks_oak'], birch_planks: ['planks_birch'], spruce_planks: ['planks_spruce'], jungle_planks: ['planks_jungle'],
  bedrock: ['bedrock'], sand: ['sand'], gravel: ['gravel'], clay: ['clay'], ice: ['ice'], water_still: ['water_still_grey', 'water_still'],
  lava_still: ['lava_still'], oak_log: ['log_oak'], oak_log_top: ['log_oak_top'], birch_log: ['log_birch'], birch_log_top: ['log_birch_top'],
  spruce_log: ['log_spruce'], spruce_log_top: ['log_spruce_top'], jungle_log: ['log_jungle'], jungle_log_top: ['log_jungle_top'],
  oak_leaves: ['leaves_oak', 'leaves_oak_carried'], birch_leaves: ['leaves_birch', 'leaves_birch_carried'], spruce_leaves: ['leaves_spruce', 'leaves_spruce_carried'],
  jungle_leaves: ['leaves_jungle', 'leaves_jungle_carried'], coal_ore: ['coal_ore'], iron_ore: ['iron_ore'], gold_ore: ['gold_ore'], aetherite_ore: ['diamond_ore'], deepslate_aetherite_ore: ['deepslate_diamond_ore'], deepslate_coal_ore: ['deepslate_coal_ore'], deepslate_iron_ore: ['deepslate_iron_ore'], deepslate_gold_ore: ['deepslate_gold_ore'], deepslate_copper_ore: ['deepslate_copper_ore'], deepslate_redstone_ore: ['deepslate_redstone_ore'], deepslate_lapis_ore: ['deepslate_lapis_ore'], emerald_ore: ['emerald_ore'], deepslate_emerald_ore: ['deepslate_emerald_ore'],
  sandstone: ['sandstone_normal'], sandstone_top: ['sandstone_top'], sandstone_bottom: ['sandstone_bottom'], cactus_side: ['cactus_side'], cactus_top: ['cactus_top'],
  cactus_bottom: ['cactus_bottom'], short_grass: ['tallgrass'], dandelion: ['flower_dandelion'], poppy: ['flower_rose'], dead_bush: ['deadbush'], fern: ['fern'],
  sugar_cane: ['reeds'], crafting_table_top: ['crafting_table_top'], crafting_table_side: ['crafting_table_side'], crafting_table_front: ['crafting_table_front'],
  furnace_front: ['furnace_front_off'], furnace_front_on: ['furnace_front_on'], furnace_side: ['furnace_side'], furnace_top: ['furnace_top'],
  torch: ['torch_on'], glass: ['glass'], bricks: ['brick'], stone_bricks: ['stonebrick'], mossy_stone_bricks: ['stonebrick_mossy'],
  oak_door_top: ['door_wood_upper'], oak_door_bottom: ['door_wood_lower'], ladder: ['ladder'], white_wool: ['wool_colored_white'], red_wool: ['wool_colored_red'],
  yellow_wool: ['wool_colored_yellow'], iron_block: ['iron_block'], gold_block: ['gold_block'], aetherite_block: ['diamond_block'], obsidian: ['obsidian'],
  glowstone: ['glowstone'], mud: ['mud'], farmland_moist: ['farmland_wet'], oak_sapling: ['sapling_oak'], birch_sapling: ['sapling_birch'],
  spruce_sapling: ['sapling_spruce'], jungle_sapling: ['sapling_jungle'], red_mushroom: ['mushroom_red'], brown_mushroom: ['mushroom_brown'],
  bookshelf: ['bookshelf'], lily_pad: ['waterlily', 'carried_waterlily'],
  smooth_stone: ['stone_slab_top'], cracked_stone_bricks: ['stonebrick_cracked'], chiseled_stone_bricks: ['stonebrick_carved'], cut_sandstone: ['sandstone_smooth'],
  chiseled_sandstone: ['sandstone_carved'], coal_block: ['coal_block'], hay_block_side: ['hay_block_side'], hay_block_top: ['hay_block_top'], packed_ice: ['ice_packed'],
  terracotta: ['hardened_clay'], bone_block_side: ['bone_block_side'], bone_block_top: ['bone_block_top'], emerald_block: ['emerald_block'],
};
for (let i = 0; i < 8; i++) BEDROCK_BLOCK_FILES[`wheat_stage${i}`] = [`wheat_stage_${i}`];
for (let i = 0; i < 10; i++) BEDROCK_BLOCK_FILES[`destroy_stage_${i}`] = [`destroy_stage_${i}`];

const BEDROCK_ITEM_FILES: Record<string, string[]> = {
  stick: ['stick'], coal: ['coal'], charcoal: ['charcoal'], iron_ingot: ['iron_ingot'], gold_ingot: ['gold_ingot'], aetherite: ['diamond'], flint: ['flint'],
  feather: ['feather'], string: ['string'], bone: ['bone'], leather: ['leather'], apple: ['apple'], bread: ['bread'], raw_pork: ['porkchop_raw'],
  cooked_pork: ['porkchop_cooked'], raw_mutton: ['mutton_raw'], cooked_mutton: ['mutton_cooked'], raw_poultry: ['chicken_raw'], cooked_poultry: ['chicken_cooked'],
  wheat_seeds: ['seeds_wheat'], wheat: ['wheat'], clay_ball: ['clay_ball'], brick: ['brick'], bucket: ['bucket_empty'], water_bucket: ['bucket_water'],
  lava_bucket: ['bucket_lava'], rotten_flesh: ['rotten_flesh'], paper: ['paper'], book: ['book_normal'], red_dye: ['dye_powder_red_new', 'dye_powder_red'],
  yellow_dye: ['dye_powder_yellow_new', 'dye_powder_yellow'], arrow: ['arrow'], oak_door_item: ['door_wood'], bow: ['bow_standby', 'bow'], emerald: ['emerald'], bone_meal: ['dye_powder_white_new', 'dye_powder_white'], bow_pulling_0: ['bow_pulling_0'], bow_pulling_1: ['bow_pulling_1'], bow_pulling_2: ['bow_pulling_2'],
};
const BR_MAT: Record<string, string> = { wooden: 'wood', stone: 'stone', iron: 'iron', golden: 'gold', aetherite: 'diamond', cinderite: 'netherite', leather: 'leather', gold: 'gold' };
for (const m of ['wooden', 'stone', 'iron', 'golden', 'aetherite', 'cinderite']) for (const t of ['pickaxe', 'axe', 'shovel', 'sword', 'hoe']) BEDROCK_ITEM_FILES[`${m}_${t}`] = [`${BR_MAT[m]}_${t}`];
for (const m of ['leather', 'iron', 'gold', 'aetherite', 'cinderite']) for (const s of ['helmet', 'chestplate', 'leggings', 'boots']) BEDROCK_ITEM_FILES[`${m}_${s}`] = [`${BR_MAT[m]}_${s}`];

export const SOUND_EVENTS: Record<string, { java: string[]; bedrock: string[] }> = {};
for (const g of ['stone', 'wood', 'grass', 'gravel', 'sand', 'snow', 'glass', 'metal']) {
  const jg = g === 'glass' ? 'glass' : g === 'metal' ? 'metal' : g;
  SOUND_EVENTS[`break.${g}`] = { java: [`block.${jg}.break`], bedrock: [`dig.${g === 'glass' ? 'stone' : g === 'metal' ? 'stone' : g}`] };
  SOUND_EVENTS[`place.${g}`] = { java: [`block.${jg}.place`], bedrock: [`use.${g === 'glass' ? 'stone' : g === 'metal' ? 'stone' : g}`] };
  SOUND_EVENTS[`step.${g}`] = { java: [`block.${jg}.step`], bedrock: [`step.${g === 'glass' ? 'stone' : g === 'metal' ? 'stone' : g}`] };
}
SOUND_EVENTS['ambient.rain'] = { java: ['weather.rain'], bedrock: ['ambient.weather.rain'] };
for (const w of ['armorer', 'butcher', 'cartographer', 'cleric', 'farmer', 'fisherman', 'fletcher', 'leatherworker', 'librarian', 'mason', 'shepherd', 'toolsmith', 'weaponsmith']) SOUND_EVENTS[`villager.work_${w}`] = { java: [`entity.villager.work_${w}`], bedrock: [`block.${w === 'farmer' ? 'composter.fill' : 'barrel.open'}`] };
SOUND_EVENTS['ambient.thunder'] = { java: ['entity.lightning_bolt.thunder'], bedrock: ['ambient.weather.thunder'] };
SOUND_EVENTS['mace.smash'] = { java: ['item.mace.smash_ground'], bedrock: ['mace.smash_ground'] };
SOUND_EVENTS['mace.smash_heavy'] = { java: ['item.mace.smash_ground_heavy'], bedrock: ['mace.heavy_smash_ground'] };
SOUND_EVENTS['spear.jab'] = { java: ['item.spear.attack'], bedrock: ['item.spear.attack_miss'] };
SOUND_EVENTS['spear.hit'] = { java: ['item.spear.hit'], bedrock: ['item.spear.hit'] };
SOUND_EVENTS['crossbow.shoot'] = { java: ['item.crossbow.shoot'], bedrock: ['crossbow.shoot'] };
SOUND_EVENTS['crossbow.load'] = { java: ['item.crossbow.loading_end'], bedrock: ['crossbow.loading.middle'] };
SOUND_EVENTS['item.pickup'] = { java: ['entity.item.pickup'], bedrock: ['random.pop'] };
for (const n of ['harp', 'bass', 'snare', 'hat', 'basedrum', 'bell', 'flute', 'chime', 'guitar', 'xylophone', 'iron_xylophone', 'cow_bell', 'didgeridoo', 'bit', 'banjo', 'pling', 'trumpet', 'trumpet_exposed', 'trumpet_weathered', 'trumpet_oxidized']) SOUND_EVENTS[`note.${n}`] = { java: [`block.note_block.${n}`], bedrock: [n === 'basedrum' ? 'note.bd' : `note.${n}`] };
for (const [n, j] of [['zombie', 'zombie'], ['skeleton', 'skeleton'], ['creeper', 'creeper'], ['dragon', 'ender_dragon'], ['wither_skeleton', 'wither_skeleton'], ['piglin', 'piglin']]) SOUND_EVENTS[`note.${n}`] = { java: [`block.note_block.imitate.${j}`], bedrock: [`note.${n}`] };
SOUND_EVENTS['amethyst.resonate'] = { java: ['block.amethyst_block.resonate'], bedrock: ['resonate.amethyst_block'] };
SOUND_EVENTS['item.book_page'] = { java: ['item.book.page_turn'], bedrock: ['item.book.page_turn'] };
SOUND_EVENTS['item.book_put'] = { java: ['item.book.put'], bedrock: ['item.book.put'] };
SOUND_EVENTS['player.levelup'] = { java: ['entity.player.levelup'], bedrock: ['random.levelup'] };
SOUND_EVENTS['player.hurt'] = { java: ['entity.player.hurt'], bedrock: ['game.player.hurt'] };
Object.assign(SOUND_EVENTS, mobSoundEvents());
const soundCap = (ev: string) => (/^(mob|enderman|shulker)\./.test(ev) ? 2 : 4);

export class ZipReader {
  readonly data: Uint8Array;
  readonly names: string[];
  readonly prefix: string;
  constructor(data: Uint8Array) {
    this.data = data;
    const names: string[] = [];
    unzipSync(data, { filter: (f) => { names.push(f.name); return false; } });
    this.names = names;
    const marker = names.find((n) => /(^|\/)pack\.mcmeta$/.test(n)) ?? names.find((n) => /(^|\/)manifest\.json$/.test(n));
    this.prefix = marker ? marker.replace(/(pack\.mcmeta|manifest\.json)$/, '') : '';
  }
  has(path: string): boolean { return this.names.includes(this.prefix + path); }
  read(paths: Iterable<string>): Record<string, Uint8Array> {
    const want = new Set<string>();
    for (const p of paths) want.add(this.prefix + p);
    if (!want.size) return {};
    const out = unzipSync(this.data, { filter: (f) => want.has(f.name) });
    const res: Record<string, Uint8Array> = {};
    for (const [k, v] of Object.entries(out)) res[k.slice(this.prefix.length)] = v;
    return res;
  }
  list(prefix: string): string[] {
    const p = this.prefix + prefix;
    return this.names.filter((n) => n.startsWith(p)).map((n) => n.slice(this.prefix.length));
  }
}

const dec = new TextDecoder();
function parseJson(bytes: Uint8Array | undefined): unknown {
  if (!bytes) return null;
  try {
    const t = dec.decode(bytes).replace(/^﻿/, '').replace(/\/\/[^\n\r]*/g, (m) => (m.includes('"') ? m : ''));
    return JSON.parse(t);
  } catch { return null; }
}

function stripFormatting(s: string): string { return s.replace(/§./g, '').trim(); }

async function sha256Hex(chunks: Uint8Array[]): Promise<string> {
  let total = 0;
  for (const c of chunks) total += c.length;
  const all = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  const h = await crypto.subtle.digest('SHA-256', all);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function soundRefs(sj: Record<string, { sounds?: (string | { name: string; type?: string })[] }>, ev: string, depth = 0): string[] {
  const entry = sj[normRef(ev)] ?? sj[ev];
  if (!entry?.sounds?.length || depth > 4) return [];
  return entry.sounds.flatMap((s) => typeof s === 'string' ? [s] : s.type === 'event' ? soundRefs(sj, s.name, depth + 1) : [s.name]);
}

function normRef(ref: string): string {
  return ref.replace(/^minecraft:/, '');
}

interface JModel { parent?: string; textures?: Record<string, unknown>; elements?: JElement[]; }
interface JElement { from: number[]; to: number[]; rotation?: { angle: number }; faces?: Record<string, { texture: unknown; tintindex?: number }>; }

class JavaResolver {
  private z: ZipReader;
  private json = new Map<string, unknown>();
  constructor(z: ZipReader) { this.z = z; }

  load(paths: string[]): void {
    const need = paths.filter((p) => !this.json.has(p) && this.z.has(p));
    const got = this.z.read(need);
    for (const p of paths) if (!this.json.has(p)) this.json.set(p, parseJson(got[p]) ?? null);
  }

  get(path: string): unknown { return this.json.get(path) ?? null; }

  modelChain(names: string[]): Map<string, JModel[]> {
    const chains = new Map<string, JModel[]>();
    let frontier = names.map((n) => ({ root: n, cur: n }));
    for (const n of names) chains.set(n, []);
    for (let depth = 0; depth < 12 && frontier.length; depth++) {
      this.load(frontier.map((f) => `assets/minecraft/models/${normRef(f.cur)}.json`));
      const next: { root: string; cur: string }[] = [];
      for (const f of frontier) {
        const m = this.get(`assets/minecraft/models/${normRef(f.cur)}.json`) as JModel | null;
        if (!m) continue;
        chains.get(f.root)!.push(m);
        if (m.parent && !m.parent.startsWith('builtin/')) next.push({ root: f.root, cur: m.parent.includes('/') ? m.parent : `block/${m.parent}` });
      }
      frontier = next;
    }
    return chains;
  }
}

function texValue(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.sprite === 'string') return o.sprite;
    if (typeof o.texture === 'string') return o.texture;
  }
  return '';
}

function resolveTex(chain: JModel[], ref: unknown): string | null {
  const tex: Record<string, string> = {};
  for (let i = chain.length - 1; i >= 0; i--) for (const [k, v] of Object.entries(chain[i].textures ?? {})) tex[k] = texValue(v);
  let r = texValue(ref);
  for (let i = 0; i < 10 && r.startsWith('#'); i++) r = tex[r.slice(1)] ?? '';
  if (!r || r.startsWith('#')) return null;
  return normRef(r);
}

function chainElements(chain: JModel[]): JElement[] | null {
  for (const m of chain) if (m.elements) return m.elements;
  return null;
}

const DIR_TO_FACE: Record<string, keyof FaceOverride> = { east: 'px', west: 'nx', up: 'py', down: 'ny', south: 'pz', north: 'nz' };

export async function importPack(fileName: string, data: Uint8Array): Promise<ImportedPack> {
  const z = new ZipReader(data);
  const isJava = z.has('pack.mcmeta');
  const isBedrock = !isJava && z.has('manifest.json');
  if (!isJava && !isBedrock) throw new Error('This file is not a resource pack: no pack.mcmeta (Java) or manifest.json (Bedrock) was found.');
  const report: PackReport = { mappedBlocks: 0, totalBlocks: 0, mappedItems: 0, totalItems: 0, textures: 0, animated: 0, sounds: 0, warnings: [], unsupported: [], missing: [] };
  const files: PackFiles = {};
  const blockFaces: Record<string, FaceOverride> = {};
  const itemTextures: Record<string, string> = {};
  const animations: Record<string, AnimInfo> = {};
  const sounds: Record<string, string[]> = {};
  const special: Record<string, string> = {};
  let itemNames: Record<string, string> = {};
  let name = fileName.replace(/\.(zip|mcpack)$/i, '');
  let description = '';
  let formatVersion = '';
  let icon: Uint8Array | null = null;

  if (z.names.some((n) => /\.(js|mjs|html?|wasm)$/i.test(n))) report.warnings.push('The archive contains script or HTML files. They were ignored and are never executed.');

  if (isJava) {
    const base = z.read(['pack.mcmeta', 'pack.png']);
    const mc = parseJson(base['pack.mcmeta']) as { pack?: { description?: unknown; pack_format?: number; min_format?: number; max_format?: number } } | null;
    if (!mc?.pack) report.warnings.push('pack.mcmeta is missing a "pack" section.');
    const desc = mc?.pack?.description;
    description = stripFormatting(typeof desc === 'string' ? desc : Array.isArray(desc) ? desc.map((d) => (typeof d === 'string' ? d : (d as { text?: string }).text ?? '')).join('') : (desc as { text?: string })?.text ?? '');
    formatVersion = String(mc?.pack?.pack_format ?? mc?.pack?.min_format ?? '?');
    icon = base['pack.png'] ?? null;
    const lp = 'assets/minecraft/lang/en_us.json';
    if (z.has(lp)) itemNames = readLangNames(z.read([lp])[lp]);
    const r = new JavaResolver(z);
    const blockNames = new Map<number, { name: string; state?: string }>();
    for (const b of BLOCKS) {
      if (!b || b.id === 0 || skipModel(b)) continue;
      blockNames.set(b.id, JAVA_BLOCK_NAMES[b.key] ?? { name: b.key });
    }
    r.load([...new Set([...blockNames.values()].map((n) => `assets/minecraft/blockstates/${n.name}.json`))]);
    const modelFor = new Map<number, string>();
    for (const [id, n] of blockNames) {
      const bs = r.get(`assets/minecraft/blockstates/${n.name}.json`) as { variants?: Record<string, unknown>; multipart?: { apply: unknown }[] } | null;
      if (!bs) continue;
      let v: unknown = null;
      if (bs.variants) {
        const keys = Object.keys(bs.variants);
        const want = n.state;
        const k = want ? keys.find((x) => want.split(',').every((p) => x.split(',').includes(p))) ?? keys[0] : keys.includes('') ? '' : keys.find((x) => x.split(',').includes('axis=y')) ?? keys[0];
        v = bs.variants[k];
      } else if (bs.multipart?.length) v = bs.multipart[0].apply;
      if (Array.isArray(v)) v = v[0];
      const model = (v as { model?: string })?.model;
      if (model) modelFor.set(id, normRef(model));
    }
    const chains = r.modelChain([...new Set(modelFor.values())]);
    const needTex = new Set<string>();
    for (const [id, model] of modelFor) {
      const chain = chains.get(model);
      if (!chain || !chain.length) continue;
      const els = chainElements(chain);
      const def = BLOCKS[id];
      const fo: FaceOverride = {};
      if (els && els.length) {
        const cube = els.find((e) => e.from.join() === '0,0,0' && e.to.join() === '16,16,16') ?? els[0];
        const isCross = els.some((e) => e.rotation && Math.abs(e.rotation.angle) === 45);
        if (isCross || def.render === 'cross' || def.render === 'crop' || def.render === 'fire') {
          const f = Object.values(els[0].faces ?? {})[0];
          const t = f ? resolveTex(chain, f.texture) : null;
          if (t) { fo.px = fo.nx = fo.py = fo.ny = fo.pz = fo.nz = t; }
        } else {
          for (const [dir, face] of Object.entries(cube.faces ?? {})) {
            const k = DIR_TO_FACE[dir];
            const t = resolveTex(chain, face.texture);
            if (k && t) fo[k] = t;
          }
          const over = els.find((e) => e !== cube && e.faces && Object.values(e.faces).some((f) => f.tintindex !== undefined) && e.faces.north);
          if (over && def.key.startsWith('grass')) { const t = resolveTex(chain, over.faces!.north.texture); if (t) fo.overlay = t; }
          if (def.orientable && fo.nz) { fo.front = fo.nz; fo.nz = fo.pz ?? fo.px; }
        }
      }
      if (def.key === 'snowy_grass') { fo.py = 'block/snow'; delete fo.overlay; }
      const vals = Object.values(fo).filter(Boolean) as string[];
      if (vals.length) {
        blockFaces[def.key] = fo;
        for (const t of vals) needTex.add(t);
        report.mappedBlocks++;
      }
    }
    for (const [k, fo] of Object.entries(RS_FACES)) {
      blockFaces[k] = { ...fo } as FaceOverride;
      for (const t of Object.values(fo)) needTex.add(t);
    }
    for (const b of BLOCKS) if (b && b.id && skipModel(b)) {
      const extra: Record<string, string[]> = {
        chest: [], cactus: ['block/cactus_side', 'block/cactus_top', 'block/cactus_bottom'], oak_door: ['block/oak_door_top', 'block/oak_door_bottom'], torch: ['block/torch'], ladder: ['block/ladder'],
        water: ['block/water_still', 'block/water_flow'], lava: ['block/lava_still', 'block/lava_flow'], wheat: Array.from({ length: 8 }, (_, i) => `block/wheat_stage${i}`), nether_wart: [0, 1, 2].map((i) => `block/nether_wart_stage${i}`), carrots: [0, 1, 2, 3].map((i) => `block/carrots_stage${i}`), potatoes: [0, 1, 2, 3].map((i) => `block/potatoes_stage${i}`), beetroots: [0, 1, 2, 3].map((i) => `block/beetroots_stage${i}`), lily_pad: ['block/lily_pad'], air: [],
      };
      for (const t of extra[b.key] ?? []) needTex.add(t);
      if (b.render === 'boxes' || b.id >= 1024) for (const f of new Set([...Object.values(b.faces), b.front].filter(Boolean) as string[])) needTex.add(`block/${f}`);
    }
    for (const t of [...RS6_TEX, ...CAVE_TEX, 'bamboo_stalk', 'scaffolding_side', 'scaffolding_top', 'scaffolding_bottom', 'pitcher_crop_top_stage_4', 'bee_nest_front_honey', 'beehive_front_honey', 'chorus_flower_dead', 'end_portal_frame_eye', 'campfire_log_lit', 'campfire_fire', 'soul_campfire_log_lit', 'soul_campfire_fire', 'respawn_anchor_side1', 'respawn_anchor_side2', 'respawn_anchor_side3', 'respawn_anchor_side4', 'respawn_anchor_top', 'item_frame', 'glow_item_frame', 'glass_pane_top', ...COLORS.map((c) => `${c}_stained_glass_pane_top`)]) needTex.add(`block/${t}`);
    for (let i = 0; i < 10; i++) needTex.add(`block/destroy_stage_${i}`);
    for (const k of ['grass_block_top', 'grass_block_side', 'grass_block_side_overlay', 'grass_block_snow', 'farmland_moist']) needTex.add(`block/${k}`);
    const itemModelNames = new Map<string, string>();
    for (const it of ITEMS) {
      if (!it || it.kind === 'block' || it.blockIcon || it.key === 'wither_skeleton_skull') continue;
      itemModelNames.set(it.key, javaItemName(it.key));
    }
    for (const it of ITEMS) if (it && it.kind === 'block' && !it.blockIcon && it.key !== 'oak_door' && !itemModelNames.has(it.key)) itemModelNames.set(it.key, BLOCKS[it.id]?.render === 'redstone' || BLOCKS[it.id]?.render === 'cave' ? it.key : '');
    for (const k of SPRITE_BLOCKS) itemModelNames.set(k, k);
    r.load([...itemModelNames.values()].filter(Boolean).map((n) => `assets/minecraft/models/item/${n}.json`));
    for (const [key, jn] of itemModelNames) {
      if (!jn) continue;
      const m = r.get(`assets/minecraft/models/item/${jn}.json`) as JModel | null;
      let t = m?.textures?.layer0 ? normRef(texValue(m.textures.layer0)) : `item/${jn}`;
      if (!t.includes('/')) t = `item/${t}`;
      itemTextures[key] = t;
      needTex.add(t);
    }
    for (const [k, t] of [['potion', 'item/potion'], ['splash_potion', 'item/splash_potion'], ['lingering_potion', 'item/lingering_potion'], ['tipped_arrow', 'item/tipped_arrow_base']]) if (z.has(`assets/minecraft/textures/${t}.png`)) { itemTextures[k] = t; needTex.add(t); }
    special.chest = 'entity/chest/normal';
    special.sun = 'environment/celestial/sun';
    special.moon = 'environment/celestial/moon/full_moon';
    special.clouds = 'environment/clouds';
    special.grass_colormap = 'colormap/grass';
    special.foliage_colormap = 'colormap/foliage';
    special.heart = 'gui/sprites/hud/heart/full'; special.heart_half = 'gui/sprites/hud/heart/half'; special.heart_empty = 'gui/sprites/hud/heart/container';
    special.food = 'gui/sprites/hud/food_full'; special.food_half = 'gui/sprites/hud/food_half'; special.food_empty = 'gui/sprites/hud/food_empty';
    special.armor = 'gui/sprites/hud/armor_full'; special.armor_half = 'gui/sprites/hud/armor_half'; special.armor_empty = 'gui/sprites/hud/armor_empty';
    special.bubble = 'gui/sprites/hud/air';
    special.fire_0 = 'block/fire_0'; special.fire_1 = 'block/fire_1';
    if (z.has('assets/minecraft/textures/entity/end_portal/end_portal.png')) special['tex:end_portal'] = 'entity/end_portal/end_portal';
    for (const t of ['potion_overlay', 'tipped_arrow_head']) if (z.has(`assets/minecraft/textures/item/${t}.png`)) special[`tex:${t}`] = `item/${t}`;
    for (const m of PACK_MODELS) {
      const path = `assets/minecraft/models/block/${m}.json`;
      r.load([path]);
      const els = (r.get(path) as { elements?: unknown } | null)?.elements;
      if (Array.isArray(els) && els.length && els.length <= 64) special[`model:${m}`] = JSON.stringify(els);
    }
    if (z.has('assets/minecraft/textures/environment/end_sky.png')) special.end_sky = 'environment/end_sky';
    if (z.has('assets/minecraft/textures/entity/enderdragon/dragon.png')) special.dragon_tex = 'entity/enderdragon/dragon';
    for (const g of GUI_SPRITES) if (z.has(`assets/minecraft/textures/gui/sprites/${g}.png`)) special[`gs:${g}`] = `gui/sprites/${g}`;
    for (const g of GUI_SPRITES) if (g.startsWith('mob_effect/') && !special[`gs:${g}`] && z.has(`assets/minecraft/textures/${g}.png`)) special[`gs:${g}`] = g;
    for (const g of GUI_TEXTURES) if (z.has(`assets/minecraft/textures/gui/${g}.png`)) special[`gt:${g}`] = `gui/${g}`;
    if (z.has('assets/minecraft/textures/misc/unknown_server.png')) special['gx:misc/unknown_server'] = 'misc/unknown_server';
    if (z.has('assets/minecraft/textures/font/ascii.png')) {
      special.font_ascii = 'font/ascii';
      r.load(['assets/minecraft/font/include/default.json', 'assets/minecraft/font/default.json']);
      const fj = (r.get('assets/minecraft/font/include/default.json') ?? r.get('assets/minecraft/font/default.json')) as { providers?: { type?: string; file?: string; chars?: string[]; ascent?: number }[] } | null;
      const prov = fj?.providers?.find((pv) => pv.type === 'bitmap' && /font\/ascii\.png$/.test(pv.file ?? ''));
      if (prov?.chars) special.font_ascii_chars = JSON.stringify({ chars: prov.chars, ascent: prov.ascent ?? 7 });
    }
    const firstOf = (...cands: string[]) => cands.find((c) => z.has(`assets/minecraft/textures/${c}.png`));
    const ent: Record<string, string | undefined> = {
      ent_pig: firstOf('entity/pig/pig_temperate', 'entity/pig/temperate_pig', 'entity/pig/pig'),
      ent_sheep: firstOf('entity/sheep/sheep'),
      ent_shield: firstOf('entity/shield/shield_base_nopattern', 'entity/shield_base_nopattern'),
      ent_sheep_wool: firstOf('entity/sheep/sheep_wool', 'entity/sheep/sheep_fur'),
      ent_chicken: firstOf('entity/chicken/chicken_temperate', 'entity/chicken/temperate_chicken', 'entity/chicken'),
      ent_zombie: firstOf('entity/zombie/zombie'),
      ent_skeleton: firstOf('entity/skeleton/skeleton'),
      ent_spider: firstOf('entity/spider/spider'),
      ent_spider_eyes: firstOf('entity/spider/spider_eyes', 'entity/spider_eyes'),
      ent_villager: firstOf('entity/villager/villager'),
      ent_minecart: firstOf('entity/minecart/minecart', 'entity/minecart'),
      ent_zombified_piglin: firstOf('entity/piglin/zombified_piglin'),
      ent_ghast: firstOf('entity/ghast/ghast'),
      ent_ghast_shooting: firstOf('entity/ghast/ghast_shooting'),
      ent_magmacube: firstOf('entity/slime/magmacube'),
      ent_strider: firstOf('entity/strider/strider'),
      ent_strider_cold: firstOf('entity/strider/strider_cold'),
      ent_strider_saddle: firstOf('entity/equipment/strider_saddle/saddle', 'entity/strider/strider_saddle'),
      ent_blaze: firstOf('entity/blaze/blaze', 'entity/blaze'),
      ent_wither_skeleton: firstOf('entity/skeleton/wither_skeleton'),
      ent_piglin: firstOf('entity/piglin/piglin'),
      ent_piglin_brute: firstOf('entity/piglin/piglin_brute'),
      ent_hoglin: firstOf('entity/hoglin/hoglin'),
      ent_zoglin: firstOf('entity/hoglin/zoglin'),
      ent_shulker: firstOf('entity/shulker/shulker'),
      ent_elytra: firstOf('entity/equipment/wings/elytra', 'entity/elytra'),
      ent_enderman: firstOf('entity/enderman/enderman'),
      ent_arrow: firstOf('entity/projectiles/arrow'),
      ent_arrow_spectral: firstOf('entity/projectiles/arrow_spectral'),
      ent_enderman_eyes: firstOf('entity/enderman/enderman_eyes'),
      ent_chest: firstOf('entity/chest/normal'),
      ent_chest_left: firstOf('entity/chest/normal_left'),
      ent_chest_right: firstOf('entity/chest/normal_right'),
      ent_villager_type: firstOf('entity/villager/type/plains'),
      ent_sulfur_cube_outer: firstOf('entity/sulfur_cube/sulfur_cube_outer'),
      ent_breeze: firstOf('entity/breeze/breeze'),
      ent_breeze_eyes: firstOf('entity/breeze/breeze_eyes'),
      ent_breeze_wind: firstOf('entity/breeze/breeze_wind'),
      ent_wind_charge: firstOf('entity/projectiles/wind_charge'),
      ent_sulfur_cube_inner: firstOf('entity/sulfur_cube/sulfur_cube_inner'),
      ent_sulfur_cube_outer_small: firstOf('entity/sulfur_cube/sulfur_cube_outer_small'),
      ent_sulfur_cube_inner_small: firstOf('entity/sulfur_cube/sulfur_cube_inner_small'),
      gui_hotbar: firstOf('gui/sprites/hud/hotbar'),
      gui_hotbar_selection: firstOf('gui/sprites/hud/hotbar_selection'),
      gui_crosshair: firstOf('gui/sprites/hud/crosshair'),
      gui_slot: firstOf('gui/sprites/container/slot'),
      ent_lectern_book: firstOf('entity/enchantment/enchanting_table_book'),
    };
    for (const [k, alts] of [...PASTURE_ENTITY_FILES, ...NIGHT_ENTITY_FILES, ...TIDE_ENTITY_FILES, ...WILD_ENTITY_FILES, ...RAID_ENTITY_FILES, ...ECHO_ENTITY_FILES, ...VEIL_ENTITY_FILES]) ent[`ent_${k}`] = firstOf(...alts.map((a) => a.replace(/^textures\//, '')));
    for (const [k, j] of [['wooden', 'wooden'], ['stone', 'stone'], ['iron', 'iron'], ['golden', 'golden'], ['aetherite', 'diamond'], ['copper', 'copper'], ['cinderite', 'netherite']]) ent[`held_${k}_spear`] = firstOf(`item/${j}_spear_in_hand`);
    ['oak', 'birch', 'spruce', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove', 'pale_oak'].forEach((w, i) => {
      ent[`ent_boat_${i}`] = firstOf(`entity/boat/${w}`);
      ent[`ent_chest_boat_${i}`] = firstOf(`entity/chest_boat/${w}`);
      ent[`ent_sign_${i}`] = firstOf(`entity/signs/${w}`);
      ent[`ent_hanging_sign_${i}`] = firstOf(`entity/signs/hanging/${w}`);
    });
    ['steve', 'alex', 'ari', 'efe', 'kai', 'makena', 'noor', 'sunny', 'zuri'].forEach((n, i) => { ent[`ent_player${i}`] = firstOf(`entity/player/wide/${n}`, i === 0 ? 'entity/steve' : `entity/player/wide/${n}`); });
    for (const pr of ['farmer', 'librarian', 'toolsmith', 'armorer', 'butcher', 'fletcher', 'cleric', 'mason', 'fisherman', 'cartographer', 'leatherworker', 'shepherd', 'weaponsmith']) ent[`ent_vprof_${pr}`] = firstOf(`entity/villager/profession/${pr}`);
    for (const t of ['desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga']) ent[`ent_vtype_${t}`] = firstOf(`entity/villager/type/${t}`);
    for (const pr of ['farmer', 'librarian', 'toolsmith', 'armorer', 'butcher', 'fletcher', 'cleric', 'mason', 'fisherman', 'cartographer', 'leatherworker', 'shepherd', 'weaponsmith']) ent[`ent_zvprof_${pr}`] = firstOf(`entity/zombie_villager/profession/${pr}`);
    for (const t of ['plains', 'desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga']) ent[`ent_zvtype_${t}`] = firstOf(`entity/zombie_villager/type/${t}`);
    for (const [m, j] of [['leather', 'leather'], ['iron', 'iron'], ['gold', 'gold'], ['aetherite', 'diamond'], ['cinderite', 'netherite'], ['copper', 'copper'], ['chainmail', 'chainmail']]) {
      ent[`ent_armor_${m}_1`] = firstOf(`entity/equipment/humanoid/${j}`, `models/armor/${j}_layer_1`);
      ent[`ent_armor_${m}_2`] = firstOf(`entity/equipment/humanoid_leggings/${j}`, `models/armor/${j}_layer_2`);
    }
    ent.ent_armor_leather_1o = firstOf('entity/equipment/humanoid/leather_overlay', 'models/armor/leather_layer_1_overlay');
    ent.ent_armor_leather_2o = firstOf('entity/equipment/humanoid_leggings/leather_overlay', 'models/armor/leather_layer_2_overlay');
    for (const t of TRIM_PATTERNS) {
      ent[`ent_trim_${t}_1`] = firstOf(`trims/entity/humanoid/${t}`, `trims/models/armor/${t}`);
      ent[`ent_trim_${t}_2`] = firstOf(`trims/entity/humanoid_leggings/${t}`, `trims/models/armor/${t}_leggings`);
    }
    for (const [k, v] of Object.entries(ent)) if (v) special[k] = v;
    const altMoon = z.list('assets/minecraft/textures/environment/').find((n) => /moon/.test(n) && n.endsWith('.png'));
    if (!z.has(`assets/minecraft/textures/${special.moon}.png`) && altMoon) special.moon = altMoon.replace('assets/minecraft/textures/', '').replace(/\.png$/, '');
    for (const [k, v] of Object.entries(special)) if (k !== 'font_ascii_chars' && !k.startsWith('model:')) needTex.add(v);
    const pj = z.read(PACK_PARTICLES.map((t) => `assets/minecraft/particles/${t}.json`));
    for (const t of PACK_PARTICLES) {
      const j = parseJson(pj[`assets/minecraft/particles/${t}.json`]) as { textures?: unknown } | null;
      const list = (Array.isArray(j?.textures) ? j!.textures as unknown[] : []).filter((x): x is string => typeof x === 'string').map((x) => `particle/${x.replace(/^minecraft:/, '')}`).filter((p) => z.has(`assets/minecraft/textures/${p}.png`)).slice(0, 16);
      if (!list.length) continue;
      special[`ptc_${t}`] = list.join('|');
      for (const p of list) needTex.add(p);
    }
    const texPaths: string[] = [];
    for (const t of needTex) { texPaths.push(`assets/minecraft/textures/${t}.png`); texPaths.push(`assets/minecraft/textures/${t}.png.mcmeta`); }
    const got = z.read(texPaths.filter((p) => z.has(p)));
    for (const t of needTex) {
      const png = got[`assets/minecraft/textures/${t}.png`];
      if (!png) { if (!t.startsWith('gui/') && !t.startsWith('environment/') && !t.startsWith('colormap')) report.missing.push(t); continue; }
      files[t] = png;
      report.textures++;
      const meta = parseJson(got[`assets/minecraft/textures/${t}.png.mcmeta`]) as { animation?: { frametime?: number; frames?: (number | { index: number })[]; interpolate?: boolean } } | null;
      if (meta?.animation) {
        animations[t] = {
          frametime: meta.animation.frametime ?? 1,
          frames: meta.animation.frames?.map((f) => (typeof f === 'number' ? f : f.index)),
          interpolate: meta.animation.interpolate,
        };
        report.animated++;
      }
    }
    for (const k of Object.keys(special)) if (k !== 'font_ascii_chars' && !k.startsWith('model:') && !files[special[k]]) delete special[k];
    for (const [k, fo] of Object.entries(blockFaces)) {
      for (const f of Object.keys(fo) as (keyof FaceOverride)[]) if (fo[f] && !files[fo[f]!]) delete fo[f];
      if (!Object.keys(fo).length) { delete blockFaces[k]; report.mappedBlocks--; }
    }
    for (const [k, t] of Object.entries(itemTextures)) if (!files[t]) delete itemTextures[k];
    const soundsJson = z.read(['assets/minecraft/sounds.json'])['assets/minecraft/sounds.json'];
    if (soundsJson) {
      const sj = parseJson(soundsJson) as Record<string, { sounds?: (string | { name: string; type?: string })[] }> | null;
      const want: string[] = [];
      for (const [ev, names] of Object.entries(SOUND_EVENTS)) {
        for (const jn of names.java) {
          const refs = soundRefs(sj ?? {}, jn);
          if (!refs.length) continue;
          const paths = refs.map((r) => `assets/minecraft/sounds/${normRef(r)}.ogg`).filter((p) => z.has(p)).slice(0, soundCap(ev));
          if (paths.length) { sounds[ev] = paths.map((p) => p.replace('assets/minecraft/', '')); want.push(...paths); break; }
        }
      }
      const sgot = z.read(want);
      for (const [p, d] of Object.entries(sgot)) files[p.replace('assets/minecraft/', '')] = d;
      report.sounds = Object.keys(sounds).length;
    }
    report.unsupported.push('Custom block models with non-cube shapes are drawn with Strata\'s built-in shapes using the pack\'s textures.');
    report.unsupported.push('Mob textures are applied to vanilla-proportioned models: sheep, pig, chicken, zombie, skeleton and spider skins dress Strata\'s Sheep, Pig, Chicken, Zombie, Skeleton and Spider. The default player skins dress players.');
    report.unsupported.push('Shaders, fonts, languages and post-processing effects are ignored.');
  } else {
    const base = z.read(['manifest.json', 'pack_icon.png', 'blocks.json', 'textures/terrain_texture.json', 'textures/item_texture.json', 'textures/flipbook_textures.json', 'sounds/sound_definitions.json']);
    const mf = parseJson(base['manifest.json']) as { header?: { name?: string; description?: string; version?: number[] }; format_version?: number; modules?: { type?: string }[] } | null;
    if (!mf?.header) throw new Error('manifest.json has no header section.');
    if (mf.modules && !mf.modules.some((m) => m.type === 'resources')) report.warnings.push('manifest.json does not declare a "resources" module; this may be a behaviour pack.');
    name = stripFormatting(mf.header.name ?? name);
    if (/^pack\.name$/.test(name)) name = fileName.replace(/\.(zip|mcpack)$/i, '');
    description = stripFormatting(mf.header.description ?? '');
    formatVersion = `${mf.format_version ?? '?'} v${(mf.header.version ?? []).join('.')}`;
    icon = base['pack_icon.png'] ?? null;
    const terrain = (parseJson(base['textures/terrain_texture.json']) as { texture_data?: Record<string, { textures: unknown }> } | null)?.texture_data ?? {};
    const itemTex = (parseJson(base['textures/item_texture.json']) as { texture_data?: Record<string, { textures: unknown }> } | null)?.texture_data ?? {};
    const flip = (parseJson(base['textures/flipbook_textures.json']) as { flipbook_texture: string; ticks_per_frame?: number }[] | null) ?? [];
    const texPath = (v: unknown, idx = 0): string | null => {
      if (typeof v === 'string') return v;
      if (Array.isArray(v)) return texPath(v[Math.min(idx, v.length - 1)]);
      if (v && typeof v === 'object' && 'path' in (v as object)) return (v as { path: string }).path;
      return null;
    };
    const wanted = new Map<string, string[]>();
    const add = (key: string, candidates: string[]) => wanted.set(key, candidates);
    for (const [key, files2] of Object.entries(BEDROCK_BLOCK_FILES)) {
      const cands: string[] = [];
      for (const f of files2) {
        const td = terrain[f];
        const pth = td ? texPath(td.textures) : null;
        if (pth) cands.push(pth);
        cands.push(`textures/blocks/${f}`);
      }
      add(`b:${key}`, cands);
    }
    for (const [key, files2] of Object.entries(BEDROCK_ITEM_FILES)) {
      const cands: string[] = [];
      for (const f of files2) {
        const td = itemTex[f];
        const pth = td ? texPath(td.textures) : null;
        if (pth) cands.push(pth);
        cands.push(`textures/items/${f}`);
      }
      add(`i:${key}`, cands);
    }
    add('s:sun', ['textures/environment/sun']);
    add('s:moon', ['textures/environment/moon_phases']);
    add('s:clouds', ['textures/environment/clouds']);
    add('s:grass_colormap', ['textures/colormap/grass']);
    add('s:ent_pig', ['textures/entity/pig/pig_temperate', 'textures/entity/pig/pig']);
    add('s:ent_chicken', ['textures/entity/chicken/chicken_temperate', 'textures/entity/chicken']);
    add('s:ent_zombie', ['textures/entity/zombie/zombie']);
    add('s:ent_skeleton', ['textures/entity/skeleton/skeleton']);
    add('s:ent_spider', ['textures/entity/spider/spider']);
    add('s:ent_spider_eyes', ['textures/entity/spider/spider_eyes', 'textures/entity/spider_eyes']);
    add('s:ent_enderman', ['textures/entity/enderman/enderman']);
    add('s:ent_enderman_eyes', ['textures/entity/enderman/enderman_eyes']);
    add('s:ent_player0', ['textures/entity/steve']);
    add('s:ent_villager', ['textures/entity/villager2/villager', 'textures/entity/villager/villager']);
    add('s:ent_villager_type', ['textures/entity/villager2/biomes/biome_plains']);
    for (const [k, alts] of [...PASTURE_ENTITY_FILES, ...NIGHT_ENTITY_FILES, ...TIDE_ENTITY_FILES, ...WILD_ENTITY_FILES, ...RAID_ENTITY_FILES, ...ECHO_ENTITY_FILES, ...VEIL_ENTITY_FILES]) add(`s:ent_${k}`, alts);
    for (const [k, j] of [['wooden', 'wooden'], ['stone', 'stone'], ['iron', 'iron'], ['golden', 'golden'], ['aetherite', 'diamond'], ['copper', 'copper'], ['cinderite', 'netherite']]) add(`s:held_${k}_spear`, [`textures/item/${j}_spear_in_hand`]);
    for (const pr of ['farmer', 'librarian', 'toolsmith', 'armorer', 'butcher', 'fletcher', 'cleric', 'mason', 'fisherman', 'cartographer', 'leatherworker', 'shepherd', 'weaponsmith']) add(`s:ent_vprof_${pr}`, [`textures/entity/villager2/professions/${pr}`, `textures/entity/villager/profession/${pr}`]);
    for (const pr of ['farmer', 'librarian', 'toolsmith', 'armorer', 'butcher', 'fletcher', 'cleric', 'mason', 'fisherman', 'cartographer', 'leatherworker', 'shepherd', 'weaponsmith']) add(`s:ent_zvprof_${pr}`, [`textures/entity/zombie_villager/profession/${pr}`]);
    for (const t of ['plains', 'desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga']) add(`s:ent_zvtype_${t}`, [`textures/entity/zombie_villager/type/${t}`]);
    add('s:foliage_colormap', ['textures/colormap/foliage']);
    const paths = new Set<string>();
    for (const c of wanted.values()) for (const p of c) { paths.add(`${p}.png`); paths.add(`${p}.tga`); }
    const got = z.read([...paths].filter((p) => z.has(p)));
    const resolved = new Map<string, string>();
    for (const [key, cands] of wanted) {
      for (const c of cands) {
        if (got[`${c}.png`]) { files[c] = got[`${c}.png`]; resolved.set(key, c); break; }
        if (got[`${c}.tga`]) {
          try { files[c] = decodeTGA(got[`${c}.tga`]); resolved.set(key, c); break; } catch { report.warnings.push(`Could not decode ${c}.tga`); }
        }
      }
    }
    const texKeyFor = new Map<string, string>();
    for (const [key, path] of resolved) {
      const [kind, k] = [key.slice(0, 1), key.slice(2)];
      if (kind === 'b') texKeyFor.set(k, path);
      else if (kind === 'i') itemTextures[k] = path;
      else special[k] = path;
    }
    for (const b of BLOCKS) {
      if (!b || b.id === 0) continue;
      const fo: FaceOverride = {};
      const map = (face: keyof FaceOverride, key: string | undefined) => { if (key && texKeyFor.has(key)) fo[face] = texKeyFor.get(key)!; };
      map('px', b.faces.px); map('nx', b.faces.nx); map('py', b.faces.py); map('ny', b.faces.ny); map('pz', b.faces.pz); map('nz', b.faces.nz);
      map('front', b.front); map('overlay', b.overlay);
      if (b.key === 'grass' && texKeyFor.has('grass_block_side_overlay')) {
        report.warnings.push('Bedrock grass sides are pre-coloured; the side overlay tint is skipped for this pack.');
        delete fo.overlay;
      }
      if (Object.keys(fo).length) { blockFaces[b.key] = fo; report.mappedBlocks++; }
    }
    for (const [k, path] of texKeyFor) if (k.startsWith('wheat_stage') || k.startsWith('nether_wart_stage') || /^(carrots|potatoes|beetroots)_stage/.test(k) || k.startsWith('destroy_stage') || k === 'oak_door_top' || k === 'oak_door_bottom' || k === 'water_still' || k === 'lava_still') special[`tex:${k}`] = path;
    for (const f of flip) {
      const p = f.flipbook_texture;
      if (files[p]) { animations[p] = { frametime: f.ticks_per_frame ?? 1 }; report.animated++; }
    }
    report.textures = Object.keys(files).length;
    const sd = parseJson(base['sounds/sound_definitions.json']) as { sound_definitions?: Record<string, { sounds?: (string | { name: string })[] }> } & Record<string, { sounds?: (string | { name: string })[] }> | null;
    const defs = sd?.sound_definitions ?? sd ?? {};
    const swant: string[] = [];
    for (const [ev, names] of Object.entries(SOUND_EVENTS)) {
      for (const bn of names.bedrock) {
        const entry = defs[bn];
        if (!entry?.sounds?.length) continue;
        const cands = entry.sounds.map((s) => (typeof s === 'string' ? s : s.name)).flatMap((n) => [`${n}.ogg`, `${n}.wav`]).filter((p) => z.has(p)).slice(0, soundCap(ev));
        if (cands.length) { sounds[ev] = cands; swant.push(...cands); break; }
      }
    }
    const sgot = z.read(swant);
    for (const [p, d] of Object.entries(sgot)) files[p] = d;
    report.sounds = Object.keys(sounds).length;
    if (z.names.some((n) => n.endsWith('.fsb'))) report.unsupported.push('FSB sound banks are not supported.');
    report.unsupported.push('Bedrock geometry, animations, render controllers and materials are not applied; Strata uses its own shapes with the pack\'s textures.');
    report.unsupported.push('Only classic mob skins with Java-compatible layouts (pig, chicken, zombie, skeleton, spider, Steve) are applied to creatures.');
  }

  report.totalBlocks = BLOCKS.filter((b) => b && b.id && b.category !== 'hidden').length;
  report.totalItems = ITEMS.filter((i) => i && i.kind !== 'block').length;
  report.mappedItems = Object.keys(itemTextures).length;
  const sortedPaths = Object.keys(files).sort();
  const enc = new TextEncoder();
  const hash = await sha256Hex(sortedPaths.flatMap((p) => [enc.encode(p), files[p]]));
  const sizeBytes = sortedPaths.reduce((n, p) => n + files[p].length, 0);
  const manifest: PackManifest = {
    importer: IMPORTER_VERSION, catalog: CATALOG, game: GAME_VERSION,
    id: `pack-${hash.slice(0, 16)}`, name: name.slice(0, 60) || 'Imported Pack', description: description.slice(0, 200),
    format: isJava ? 'java' : 'bedrock', formatVersion, hash, importedAt: Date.now(), sizeBytes, report,
    blockFaces, itemTextures, animations, sounds, special, itemNames,
  };
  return { manifest, files, icon };
}
