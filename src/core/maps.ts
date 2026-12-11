import { BLOCKS, B, COLORS, getBlock, blockId, type BlockDef } from './blocks';

export const MAP_SIZE = 128, MAP_MAX_SCALE = 4;

export const MAP_PALETTE: number[] = [
  0x000000, 0x7fb238, 0xf7e9a3, 0xc7c7c7, 0xff0000, 0xa0a0ff, 0xa7a7a7, 0x007c00, 0xffffff, 0xa4a8b8,
  0x976d4d, 0x707070, 0x4040ff, 0x8f7748, 0xfffcf5, 0xd87f33, 0xb24cd8, 0x6699d8, 0xe5e533, 0x7fcc19,
  0xf27fa5, 0x4c4c4c, 0x999999, 0x4c7f99, 0x7f3fb2, 0x334cb2, 0x664c33, 0x667f33, 0x993333, 0x191919,
  0xfaee4d, 0x5cdbd5, 0x4a80ff, 0x00d93a, 0x815631, 0x700200, 0xd1b1a1, 0x9f5224, 0x95576c, 0x706c8a,
  0xba8524, 0x677535, 0xa04d4e, 0x392923, 0x876b62, 0x575c5c, 0x7a4958, 0x4c3e5c, 0x4c3223, 0x4c522a,
  0x8e3c2e, 0x251610, 0xbd3031, 0x943f61, 0x5c191d, 0x167e86, 0x3a8e8c, 0x562c3e, 0x14b485, 0x646464,
  0xd8af93, 0x7fa796,
];
export const MAP_BRIGHT = [180, 220, 255, 135];
const C = {
  NONE: 0, GRASS: 1, SAND: 2, WOOL: 3, FIRE: 4, ICE: 5, METAL: 6, PLANT: 7, SNOW: 8, CLAY: 9, DIRT: 10, STONE: 11, WATER: 12, WOOD: 13, QUARTZ: 14,
  ORANGE: 15, MAGENTA: 16, LIGHT_BLUE: 17, YELLOW: 18, LIME: 19, PINK: 20, GRAY: 21, LIGHT_GRAY: 22, CYAN: 23, PURPLE: 24, BLUE: 25, BROWN: 26, GREEN: 27, RED: 28, BLACK: 29,
  GOLD: 30, DIAMOND: 31, LAPIS: 32, EMERALD: 33, PODZOL: 34, NETHER: 35, T_WHITE: 36, CRIMSON_NYLIUM: 52, CRIMSON_STEM: 53, CRIMSON_HYPHAE: 54, WARPED_NYLIUM: 55, WARPED_STEM: 56, WARPED_HYPHAE: 57, WARPED_WART: 58, DEEPSLATE: 59, RAW_IRON: 60, GLOW_LICHEN: 61,
} as const;
const DYE_INDEX: Record<string, number> = { white: C.SNOW, orange: C.ORANGE, magenta: C.MAGENTA, light_blue: C.LIGHT_BLUE, yellow: C.YELLOW, lime: C.LIME, pink: C.PINK, gray: C.GRAY, light_gray: C.LIGHT_GRAY, cyan: C.CYAN, purple: C.PURPLE, blue: C.BLUE, brown: C.BROWN, green: C.GREEN, red: C.RED, black: C.BLACK };
const WOOD_COLOR: Record<string, number> = { oak: C.WOOD, spruce: C.PODZOL, birch: C.SAND, jungle: C.DIRT, acacia: C.ORANGE, dark_oak: C.BROWN, mangrove: C.RED, cherry: C.T_WHITE, pale_oak: C.QUARTZ, bamboo: C.YELLOW, crimson: C.CRIMSON_STEM, warped: C.WARPED_STEM, poplar: C.LIGHT_GRAY };
const BARK_COLOR: Record<string, number> = { oak: C.PODZOL, spruce: C.BROWN, birch: C.QUARTZ, jungle: C.PODZOL, acacia: C.STONE, dark_oak: C.BROWN, mangrove: C.PODZOL, cherry: C.T_WHITE + 7, pale_oak: C.STONE, poplar: C.LIGHT_GRAY };

const RULES: [RegExp, number][] = [
  [/^(glass|.*_glass|.*glass_pane|tinted_glass|barrier|light|structure_void|air|cave_air|void_air)$/, C.NONE],
  [/torch|_button$|^lever$|^rail$|_rail$|^redstone_wire$|^tripwire|^ladder$|^flower_pot$|_carpet$|^snow_layer$|^scaffolding$|_sign$|_banner$|^cobweb$|^chain$|^iron_bars$|^end_rod$|^lightning_rod$|^skull|_skull$|_head$/, -1],
  [/^water$|seagrass|^kelp|^bubble_column$/, C.WATER],
  [/oxidized/, C.WARPED_NYLIUM],
  [/weathered/, C.WARPED_STEM],
  [/exposed/, C.T_WHITE + 8],
  [/^lava$|^fire$|^soul_fire$|^tnt$|^redstone_block$|^magma_block$/, C.FIRE],
  [/^grass$|^grass_block$|^snowy_grass$/, C.GRASS],
  [/leaves$|^vine$|^short_grass$|^tall_grass$|^fern$|^large_fern$|^lily_pad$|^cactus$|^sugar_cane$|sapling$|^wheat$|^carrots$|^potatoes$|^beetroots$|^sweet_berry_bush$|^bamboo$|^azalea|^big_dripleaf|^small_dripleaf|^cave_vines|^spore_blossom$|^moss_carpet$|^bush$|^firefly_bush$|_tulip$|^poppy$|^dandelion$|^allium$|^azure_bluet$|^cornflower$|^lily_of_the_valley$|^oxeye_daisy$|^blue_orchid$|^sunflower$|^lilac$|^rose_bush$|^peony$|^torchflower|^pitcher|_mushroom$|^wildflowers$|^pink_petals$|^leaf_litter$|^dead_bush$|_dry_grass$|^cocoa$|^(attached_)?(melon|pumpkin)_stem$/, C.PLANT],
  [/^snow|^powder_snow$|^white_concrete|^white_wool$/, C.SNOW],
  [/ice$|^frosted_ice$/, C.ICE],
  [/^clay$/, C.CLAY],
  [/^podzol$/, C.PODZOL],
  [/^mycelium$/, C.PURPLE],
  [/^mud$|^packed_mud$|^mud_bricks/, C.T_WHITE + 9],
  [/^dirt$|^coarse_dirt$|^farmland|^dirt_path$|^rooted_dirt$|^granite|^polished_granite|^jungle_planks$|^brown_mushroom_block$/, C.DIRT],
  [/^red_sand|^red_sandstone|^cut_red_sandstone|^smooth_red_sandstone|^chiseled_red_sandstone|^acacia_planks$|^terracotta$|^pumpkin$|^carved_pumpkin$|^jack_o_lantern$|copper(?!.*(oxidized|weathered|exposed))/, C.ORANGE],
  [/^sand$|sandstone|^birch_planks$|^end_stone|^glowstone$|^bone_block$|^scaffolding$|^suspicious_sand$/, C.SAND],
  [/^diorite|^polished_diorite|quartz|^sea_lantern$|^pale_oak_planks$|^target$/, C.QUARTZ],
  [/^iron_block$|^iron_door|^iron_trapdoor|^heavy_weighted|^anvil|^chipped_anvil|^damaged_anvil|^cauldron|^hopper$|^lantern$|^brewing_stand$|^heavy_core$/, C.METAL],
  [/^gold_block$|^bell$|^light_weighted|^raw_gold_block$/, C.GOLD],
  [/^diamond_block$|^aetherite_block$|^beacon$|^prismarine_bricks$|^dark_prismarine$|^conduit$/, C.DIAMOND],
  [/^emerald_block$/, C.EMERALD],
  [/^lapis_block$/, C.LAPIS],
  [/^raw_iron_block$/, C.RAW_IRON],
  [/^deepslate|^cobbled_deepslate|^polished_deepslate|^reinforced_deepslate$|^sculk/, C.DEEPSLATE],
  [/^tuff/, C.T_WHITE + 7],
  [/^calcite/, C.T_WHITE],
  [/^dripstone_block$|^pointed_dripstone$/, C.T_WHITE + 12],
  [/^obsidian$|^crying_obsidian$|^coal_block$|^basalt$|^polished_basalt|^smooth_basalt|blackstone|^netherite_block$|^cinderite_block$|^ancient_debris$|^respawn_anchor$|^dragon_egg$|^end_portal_frame$|^enchanting_table$/, C.BLACK],
  [/^netherrack$|^nether_bricks|^nether_brick_|^nether_wart_block$|^nether_gold_ore$|^nether_quartz_ore$/, C.NETHER],
  [/^soul_sand$|^soul_soil$|^dark_oak_planks$/, C.BROWN],
  [/^crimson_nylium$/, C.CRIMSON_NYLIUM],
  [/^warped_nylium$/, C.WARPED_NYLIUM],
  [/^warped_wart_block$/, C.WARPED_WART],
  [/^crimson_hyphae$|^stripped_crimson_hyphae$/, C.CRIMSON_HYPHAE],
  [/^warped_hyphae$|^stripped_warped_hyphae$/, C.WARPED_HYPHAE],
  [/^crimson_|_crimson_/, C.CRIMSON_STEM],
  [/^warped_|_warped_/, C.WARPED_STEM],
  [/^purpur/, C.MAGENTA],
  [/^prismarine/, C.CYAN],
  [/^amethyst|_amethyst_bud$|^amethyst_cluster$/, C.PURPLE],
  [/^moss_block$|^dried_kelp_block$|^sponge$|^wet_sponge$/, C.GREEN],
  [/^melon$|^slime_block$/, C.LIME],
  [/^hay_block$|^honey_block$|^honeycomb_block$|^bee_nest|^beehive|^bamboo_planks$|^bamboo_block$|^stripped_bamboo_block$/, C.YELLOW],
  [/^bricks$|^brick_|^red_mushroom_block$|^mangrove_planks$|^red_nether/, C.RED],
  [/^mushroom_stem$|^cobweb$/, C.WOOL],
  [/^glow_lichen$/, C.GLOW_LICHEN],
  [/^spruce_planks$/, C.PODZOL],
  [/^cherry_planks$/, C.T_WHITE],
  [/^poplar_planks$/, C.LIGHT_GRAY],
  [/_planks$|bookshelf|^crafting_table$|chest$|^barrel$|^composter$|^lectern$|^loom$|^cartography_table$|^fletching_table$|^smithing_table$|^jukebox$|^note_block$|_door$|_trapdoor$|_fence|_fence_gate$|_shelf$|^campfire$|^soul_campfire$/, C.WOOD],
];
const TERRA_ORDER = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];

function woodOf(key: string): string | null {
  for (const w of Object.keys(WOOD_COLOR).sort((a, b) => b.length - a.length)) if (key.includes(w)) return w;
  return null;
}

function colorFor(d: BlockDef): number {
  const k = d.key;
  if (d.render === 'none' || d.id === 0) return C.NONE;
  if (d.fluid === 'water') return C.WATER;
  if (d.fluid === 'lava') return C.FIRE;
  const dyeKey = COLORS.slice().sort((a, b) => b.length - a.length).find((c) => k.startsWith(`${c}_`));
  if (dyeKey) {
    if (/_terracotta$/.test(k) && !/glazed/.test(k)) return C.T_WHITE + TERRA_ORDER.indexOf(dyeKey);
    if (/_stained_glass(_pane)?$/.test(k)) return C.NONE;
    if (/_wool$|_concrete$|_concrete_powder$|_shulker_box$|_bed$|_candle$|_glazed_terracotta$/.test(k)) return DYE_INDEX[dyeKey];
  }
  for (const [re, c] of RULES) if (re.test(k)) return c < 0 ? C.NONE : c;
  if (/^stripped_.*_(log|wood)$/.test(k) || /_log$/.test(k)) { const w = woodOf(k); if (w) return WOOD_COLOR[w]; }
  if (/_wood$/.test(k)) { const w = woodOf(k); if (w) return BARK_COLOR[w] ?? C.WOOD; }
  if (d.render === 'cross' || d.render === 'crop') return C.PLANT;
  if (d.category === 'plants') return C.PLANT;
  if (/ore$/.test(k) || /stone|cobble|andesite|brick|furnace|smoker|dispenser|dropper|observer|piston|bedrock|gravel|stonecutter|grindstone|spawner|vault|lodestone|chiseled|polished|smooth|^tile/.test(k)) return C.STONE;
  if (d.sound === 'wood') { const w = woodOf(k); return w ? WOOD_COLOR[w] : C.WOOD; }
  if (d.sound === 'grass') return C.PLANT;
  if (d.sound === 'sand') return C.SAND;
  if (d.sound === 'snow') return C.SNOW;
  if (!d.solid && !d.opaque) return C.NONE;
  return C.STONE;
}

let table: Uint8Array | null = null;
export function mapColorTable(): Uint8Array {
  if (table) return table;
  table = new Uint8Array(BLOCKS.length);
  for (const d of BLOCKS) if (d) table[d.id] = colorFor(d);
  return table;
}

export function mapColorOf(v: number): number {
  const d = getBlock(v);
  if (!d) return 0;
  if (blockId(v) === B.WATER) return C.WATER;
  return mapColorTable()[d.id] ?? 0;
}

export function mapRGB(packed: number): number | null {
  const c = packed >> 2;
  if (c <= 0 || c >= MAP_PALETTE.length) return null;
  const k = MAP_BRIGHT[packed & 3], rgb = MAP_PALETTE[c];
  return ((((rgb >> 16) & 255) * k / 255) << 16) | ((((rgb >> 8) & 255) * k / 255) << 8) | (((rgb & 255) * k / 255) | 0);
}

export type MapDim = 'o' | 'n' | 'e';
export interface MapDeco { t: string; x: number; z: number; y?: number; n?: string }
export interface MapData { id: number; cx: number; cz: number; scale: number; dim: MapDim; locked: boolean; c: Uint8Array; u?: boolean; dec?: MapDeco[] }
export interface MapMark { t: MarkType; x: number; z: number; r: number; n?: string }
export type MarkType = string;
export const MAX_BANNER_MARKS = 256;
export const MAP_DECO_FILES = ['plains_village', 'desert_village', 'savanna_village', 'snowy_village', 'taiga_village', 'desert_pyramid', 'jungle_temple', 'ocean_monument', 'trial_chambers', 'swamp_hut', 'woodland_mansion', 'ancient_city', 'mineshaft', 'abandoned_camp', 'warm_ocean_ruins', 'red_x', 'target_x', 'target_point', 'red_marker', 'blue_marker',
  ...['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'].map((c) => `${c}_banner`)];
export const isBannerMark = (t: string): boolean => t.endsWith('_banner');

export function mapCenter(v: number, scale: number): number {
  const w = MAP_SIZE << scale;
  return Math.floor((v + 64) / w) * w + w / 2 - 64;
}

export function newMap(id: number, x: number, z: number, scale: number, dim: MapDim): MapData {
  return { id, cx: mapCenter(x, scale), cz: mapCenter(z, scale), scale, dim, locked: false, c: new Uint8Array(MAP_SIZE * MAP_SIZE) };
}

export interface MapReader {
  get(x: number, y: number, z: number): number;
  top(x: number, z: number): number;
  loaded(x: number, z: number): boolean;
  minY: number;
}

export function updateRadius(scale: number, dim: MapDim): number {
  const blocks = dim === 'n' ? 32 : 64;
  return Math.max(2, blocks >> scale);
}

export function updateMap(m: MapData, r: MapReader, px: number, pz: number, step: number): [number, number, number, number] | null {
  if (m.locked) return null;
  const i = 1 << m.scale, n = updateRadius(m.scale, m.dim);
  const l = Math.floor((px - m.cx) / i) + 64, mz = Math.floor((pz - m.cz) / i) + 64;
  let x0 = 128, z0 = 128, x1 = -1, z1 = -1, carry = false;
  const nether = m.dim === 'n';
  for (let o = l - n + 1; o < l + n; o++) {
    if (!((o & 15) === (step & 15) || carry)) continue;
    carry = false;
    let prevH = 0;
    for (let p = mz - n - 1; p < mz + n; p++) {
      if (o < 0 || p < -1 || o >= 128 || p >= 128) continue;
      const q = (o - l) ** 2 + (p - mz) ** 2, ring = q > (n - 2) * (n - 2);
      const wx = (Math.floor(m.cx / i) + o - 64) * i, wz = (Math.floor(m.cz / i) + p - 64) * i;
      if (!r.loaded(wx, wz)) continue;
      const counts = new Map<number, number>();
      let hSum = 0, depth = 0;
      if (nether) {
        let u = (wx + wz * 231871) | 0;
        u = (Math.imul(Math.imul(u, u), 31287121) + Math.imul(u, 11)) | 0;
        counts.set((u >> 20) & 1 ? C.STONE : C.DIRT, 1);
        hSum = 100;
      } else {
        for (let a = 0; a < i; a++) for (let b = 0; b < i; b++) {
          let y = r.top(wx + a, wz + b) + 1, v = 0, col: number = C.NONE;
          if (y <= r.minY + 1) { col = C.STONE; }
          else {
            do { y--; v = r.get(wx + a, y, wz + b); col = mapColorOf(v); } while (col === C.NONE && y > r.minY);
            if (y > r.minY && col === C.WATER) {
              let yy = y - 1;
              while (yy > r.minY && mapColorOf(r.get(wx + a, yy, wz + b)) === C.WATER) { yy--; depth++; }
              depth++;
            }
          }
          hSum += y / (i * i);
          counts.set(col, (counts.get(col) ?? 0) + 1);
        }
      }
      depth = Math.floor(depth / (i * i));
      let best: number = C.NONE, bc = -1;
      for (const [c, k] of counts) if (k > bc) { best = c; bc = k; }
      let br: number;
      if (best === C.WATER) { const f = depth * 0.1 + ((o + p) & 1) * 0.2; br = f < 0.5 ? 2 : f > 0.9 ? 0 : 1; }
      else { const f = (hSum - prevH) * 4 / (i + 4) + (((o + p) & 1) - 0.5) * 0.4; br = f > 0.6 ? 2 : f < -0.6 ? 0 : 1; }
      prevH = hSum;
      if (p >= 0 && q < n * n && (!ring || ((o + p) & 1) !== 0)) {
        const packed = best * 4 + br, idx = p * 128 + o;
        if (m.c[idx] !== packed) {
          m.c[idx] = packed; carry = true;
          x0 = Math.min(x0, o); z0 = Math.min(z0, p); x1 = Math.max(x1, o); z1 = Math.max(z1, p);
        }
      }
    }
  }
  return x1 < 0 ? null : [x0, z0, x1, z1];
}

export function markFor(m: MapData, x: number, z: number, yaw: number, kind: 'player' | 'frame'): MapMark | null {
  const i = 1 << m.scale, f = (x - m.cx) / i, g = (z - m.cz) / i;
  const r = Math.round(-yaw * 8 / Math.PI) & 15;
  if (f >= -63 && g >= -63 && f <= 63 && g <= 63) return { t: kind, x: Math.round(f * 2), z: Math.round(g * 2), r };
  if (kind === 'frame') return null;
  const out = Math.abs(f) >= 320 || Math.abs(g) >= 320;
  if (out && !m.u) return null;
  const cx = Math.max(-63, Math.min(63, f)), cz = Math.max(-63, Math.min(63, g));
  return { t: out ? 'player_off_limits' : 'player_off_map', x: Math.round(cx * 2), z: Math.round(cz * 2), r: 0 };
}

export function decoMark(m: MapData, d: MapDeco): MapMark | null {
  const i = 1 << m.scale, f = (d.x - m.cx) / i, g = (d.z - m.cz) / i;
  if (f < -63 || g < -63 || f > 63 || g > 63) return null;
  return d.n ? { t: d.t, x: Math.round(f * 2), z: Math.round(g * 2), r: 0, n: d.n } : { t: d.t, x: Math.round(f * 2), z: Math.round(g * 2), r: 0 };
}

export function inMap(m: MapData, x: number, z: number): boolean {
  const i = 1 << m.scale, f = (x - m.cx) / i, g = (z - m.cz) / i;
  return f >= -63 && g >= -63 && f <= 63 && g <= 63;
}

const mthSin = (f: number): number => Math.fround(Math.sin(((Math.trunc(Math.fround(f * 10430.378)) & 65535) * Math.PI * 2) / 65536));

export function explorerPreview(m: MapData, watery: (x: number, z: number) => boolean): void {
  const i = 1 << m.scale, l = Math.trunc(m.cx / i) - 64, t = Math.trunc(m.cz / i) - 64;
  const w = new Uint8Array(16384);
  for (let z = 0; z < 128; z++) for (let x = 0; x < 128; x++) w[z * 128 + x] = watery((l + x) * i, (t + z) * i) ? 1 : 0;
  for (let x = 1; x < 127; x++) for (let z = 1; z < 127; z++) {
    let n = 0;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && w[(z + b) * 128 + x + a]) n++;
    let br = 3, col: number = C.NONE;
    if (w[z * 128 + x]) {
      col = C.ORANGE;
      if (n > 7 && z % 2 === 0) {
        const k = Math.trunc((x + Math.trunc(Math.fround(mthSin(z) * 7))) / 8) % 5;
        br = k === 0 || k === 4 ? 0 : k === 1 || k === 3 ? 1 : 2;
      } else if (n > 7) col = C.NONE;
      else if (n > 5) br = 1;
      else if (n > 1) br = 0;
    } else if (n > 0) { col = C.BROWN; br = n > 3 ? 1 : 3; }
    if (col !== C.NONE) m.c[z * 128 + x] = col * 4 + br;
  }
}

export function encodeColors(c: Uint8Array): string {
  let s = '';
  for (let i = 0; i < c.length; i += 0x8000) s += String.fromCharCode(...c.subarray(i, i + 0x8000));
  return btoa(s);
}

export function decodeColors(b64: string, len: number): Uint8Array | null {
  try {
    const s = atob(b64);
    if (s.length !== len) return null;
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = s.charCodeAt(i);
    return out;
  } catch { return null; }
}

export function cutPatch(c: Uint8Array, x0: number, z0: number, x1: number, z1: number): Uint8Array {
  const w = x1 - x0 + 1, h = z1 - z0 + 1, out = new Uint8Array(w * h);
  for (let z = 0; z < h; z++) out.set(c.subarray((z0 + z) * 128 + x0, (z0 + z) * 128 + x0 + w), z * w);
  return out;
}

export function applyPatch(c: Uint8Array, x0: number, z0: number, w: number, h: number, p: Uint8Array): void {
  if (x0 < 0 || z0 < 0 || x0 + w > 128 || z0 + h > 128 || p.length !== w * h) return;
  for (let z = 0; z < h; z++) c.set(p.subarray(z * w, z * w + w), (z0 + z) * 128 + x0);
}
