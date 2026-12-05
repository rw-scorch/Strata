import { B, makeBlock, doorMeta, FACING_DIRS, concreteId, GLASS_PANE, NB, DIRT_PATH, type DyeColor } from '../blocks';

export type Role = 'wall' | 'trim' | 'roof' | 'floor' | 'base' | 'accent' | 'path' | 'pave' | 'asphalt' | 'mark' | 'trail';
export type Palette = Record<Role, number>;

export type Cell =
  | { r: Role }
  | { b: number; meta?: number; face?: 'front' | 'back' | 'wall'; door?: 'lo' | 'hi'; loot?: LootKind; crop?: boolean }
  | null;
export type LootKind = 'house' | 'shop' | 'school' | 'smith' | 'hut' | 'temple' | 'granary' | 'factory';

export interface Template {
  id: string;
  w: number;
  d: number;
  layers: string[][];
  key: Record<string, Cell>;
}

const COMMON: Record<string, Cell> = {
  '.': { b: 0 }, ' ': null,
  W: { r: 'wall' }, T: { r: 'trim' }, R: { r: 'roof' }, F: { r: 'floor' }, A: { r: 'accent' }, x: { b: B.SMOOTH_STONE },
  G: { b: GLASS_PANE }, Q: { b: B.GLASS }, L: { b: NB.SEA_LANTERN },
  D: { b: B.OAK_DOOR, door: 'lo' }, d: { b: B.OAK_DOOR, door: 'hi' },
  C: { b: B.CHEST, face: 'front', loot: 'house' }, S: { b: B.CHEST, face: 'front', loot: 'shop' }, Z: { b: B.CHEST, face: 'front', loot: 'school' },
  f: { b: B.FURNACE, face: 'front' }, w: { b: B.WORKBENCH }, b: { b: B.RED_WOOL }, p: { b: B.WHITE_WOOL }, K: { b: B.BOOKSHELF },
  H: { b: B.LADDER, face: 'wall' }, '~': { b: B.WATER }, m: { b: B.FARMLAND, meta: 1 }, '*': { b: B.WHEAT, crop: true },
  k: { b: B.OAK_PLANKS }, g: { b: B.GRASS }, y: { b: B.POPPY },
};

function rows(...r: string[]): string[] { return r; }
function fill(n: number, row: string): string[] { return new Array(n).fill(row); }

const shops: Template = {
  id: 'shops', w: 11, d: 7, key: COMMON,
  layers: [
    fill(7, 'FFFFFFFFFFF'),
    rows('TGGGGDGGGGT', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'TWWWWWWWWWT'),
    rows('TGGGGdGGGGT', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'TWWWWWWWWWT'),
    rows('TAAAAAAAAAT', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'W.........W', 'TWWWWWWWWWT'),
    rows('RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRLRRLRRLRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR'),
    rows('TTTTTTTTTTT', ...fill(5, 'T.........T'), 'TTTTTTTTTTT'),
  ],
};

const school: Template = {
  id: 'school', w: 11, d: 9, key: { ...COMMON, W: { b: B.BRICKS } },
  layers: [
    fill(9, 'FFFFFFFFFFF'),
    rows('TWGGWDWGGWT', ...fill(7, 'W.........W'), 'TWWGGWGGWWT'),
    rows('TWGGWdWGGWT', 'W.........W', 'W.........W', 'G.........G', 'W.........W', 'G.........G', 'W.........W', 'W.........W', 'TWWGGWGGWWT'),
    rows('TWGGWWWGGWT', ...fill(7, 'W.........W'), 'TWWGGWGGWWT'),
    rows('TWWWWWWWWWT', ...fill(7, 'W.........W'), 'TWWWWWWWWWT'),
    rows('RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRRLRRRLRRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR', 'RRRLRRRLRRR', 'RRRRRRRRRRR', 'RRRRRRRRRRR'),
    rows('TTTTTTTTTTT', ...fill(7, 'T.........T'), 'TTTTTTTTTTT'),
  ],
};

const greenhouse: Template = {
  id: 'greenhouse', w: 7, d: 9, key: COMMON,
  layers: [
    rows('TTTTTTT', ...fill(7, 'Tmm~mmT'), 'TTTTTTT'),
    rows('TGGDGGT', 'G**.**G', 'G**.**G', 'G**.**G', 'G**..*G', 'G**.**G', 'G**.**G', 'G**.**G', 'TGGGGGT'),
    rows('TGGdGGT', ...fill(7, 'G.....G'), 'TGGGGGT'),
    rows('TTTTTTT', ...fill(7, 'TQQQQQT'), 'TTTTTTT'),
  ],
};

export const MODERN_TEMPLATES = { shops, school, greenhouse };

const conc = (c: DyeColor) => concreteId(c);
export function modernPalette(style: string, seed: number): Palette {
  const accent = conc((['red', 'blue', 'green', 'orange', 'cyan', 'yellow'] as DyeColor[])[seed % 6]);
  if (style === 'desert') return { wall: B.SMOOTH_SANDSTONE, trim: B.CUT_SANDSTONE, roof: B.SMOOTH_SANDSTONE, floor: B.CUT_SANDSTONE, base: B.SANDSTONE, accent, path: B.SMOOTH_SANDSTONE, pave: B.SMOOTH_SANDSTONE, asphalt: conc('black'), mark: conc('white'), trail: B.SMOOTH_SANDSTONE };
  if (style === 'snowy') return { wall: conc('light_gray'), trim: B.SPRUCE_PLANKS, roof: conc('gray'), floor: B.SPRUCE_PLANKS, base: B.STONE_BRICKS, accent, path: conc('light_gray'), pave: conc('light_gray'), asphalt: conc('black'), mark: conc('white'), trail: DIRT_PATH };
  if (style === 'taiga') return { wall: conc('white'), trim: B.SPRUCE_LOG, roof: conc('gray'), floor: B.SPRUCE_PLANKS, base: B.STONE_BRICKS, accent, path: conc('light_gray'), pave: conc('light_gray'), asphalt: conc('black'), mark: conc('white'), trail: DIRT_PATH };
  return { wall: conc('white'), trim: conc('light_gray'), roof: conc('gray'), floor: B.BIRCH_PLANKS, base: B.STONE_BRICKS, accent, path: conc('light_gray'), pave: conc('light_gray'), asphalt: conc('black'), mark: conc('white'), trail: DIRT_PATH };
}

export interface Placement {
  ox: number; oz: number; ux: number; uz: number; vx: number; vz: number; y: number;
}

export interface StampCtx {
  S: (x: number, y: number, z: number, v: number) => void;
  inChunk: (x: number, z: number) => boolean;
  chest: (x: number, y: number, z: number, loot: LootKind) => void;
  crop: (id: number) => number;
}

export function templateHeight(t: Template): number { return t.layers.length; }

export function stampTemplate(t: Template, at: Placement, pal: Palette, c: StampCtx): void {
  const u0 = -Math.floor(t.w / 2);
  const front = FACING_DIRS.findIndex(([fx, fz]) => fx === -at.vx && fz === -at.vz);
  const toWall = FACING_DIRS.findIndex(([fx, fz]) => fx === at.vx && fz === at.vz);
  for (let k = 0; k < t.layers.length; k++) {
    const layer = t.layers[k];
    for (let v = 0; v < t.d; v++) {
      const row = layer[v];
      for (let i = 0; i < t.w; i++) {
        const cell = t.key[row[i]];
        if (cell === undefined || cell === null) continue;
        const u = u0 + i;
        const x = at.ox + at.ux * u + at.vx * v, z = at.oz + at.uz * u + at.vz * v, y = at.y + k;
        if (!c.inChunk(x, z)) continue;
        if ('r' in cell) { c.S(x, y, z, makeBlock(pal[cell.r])); continue; }
        let id = makeBlock(cell.b, cell.meta ?? 0);
        if (cell.door) id = makeBlock(B.OAK_DOOR, doorMeta(front, cell.door === 'hi', false));
        else if (cell.face === 'front') id = makeBlock(cell.b, front);
        else if (cell.face === 'wall') id = makeBlock(cell.b, toWall);
        else if (cell.crop) id = c.crop(x * 31 + z * 17);
        c.S(x, y, z, id);
        if (cell.loot) c.chest(x, y, z, cell.loot);
      }
    }
  }
}
