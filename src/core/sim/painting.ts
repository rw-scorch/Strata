import { FACING_DIRS } from '../blocks';

export interface PaintingDef { key: string; w: number; h: number; placeable: boolean }

const SIZES = 'alban:1x1 aztec:1x1 aztec2:1x1 backyard:3x4 baroque:2x2 bomb:1x1 bouquet:3x3 burning_skull:4x4 bust:2x2 cavebird:3x3 changing:4x2 cotan:3x3 courbet:2x1 creebet:2x1 dennis:3x3 donkey_kong:4x3 earth:2x2 endboss:3x3 fern:3x3 fighters:4x2 finding:4x2 fire:2x2 graham:1x2 humble:2x2 kebab:1x1 lowmist:4x2 match:2x2 meditative:1x1 orb:4x4 owlemons:3x3 passage:4x2 pigscene:4x4 plant:1x1 pointer:4x4 pond:3x4 pool:2x1 prairie_ride:1x2 sea:2x1 skeleton:4x3 skull_and_roses:2x2 stage:2x2 sunflowers:3x3 sunset:2x1 tides:3x3 unpacked:4x4 void:2x2 wanderer:1x2 wasteland:1x1 water:2x2 wind:2x2 wither:2x2';
const ELEMENTS = new Set(['earth', 'wind', 'water', 'fire']);

export const PAINTINGS: PaintingDef[] = SIZES.split(' ').map((s) => {
  const [key, d] = s.split(':'), [w, h] = d.split('x').map(Number);
  return { key, w, h, placeable: !ELEMENTS.has(key) };
});
export const PAINTING_INDEX = new Map(PAINTINGS.map((p, i) => [p.key, i]));

export const PAINT_DEPTH = 1 / 16;

export function ccw(f: number): number { return (f + 3) & 3; }

export function spanOf(n: number): [number, number] { return [-Math.floor((n - 1) / 2), Math.ceil((n - 1) / 2)]; }

export function paintingCellsAt(ax: number, ay: number, az: number, f: number, w: number, h: number): [number, number, number][] {
  const [cx, cz] = FACING_DIRS[ccw(f)], out: [number, number, number][] = [];
  const [i0, i1] = spanOf(w), [j0, j1] = spanOf(h);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push([ax + cx * i, ay + j, az + cz * i]);
  return out;
}

export function paintingCenter(ax: number, ay: number, az: number, f: number, w: number, h: number): [number, number, number] {
  const [nx, nz] = FACING_DIRS[f], [cx, cz] = FACING_DIRS[ccw(f)];
  const ow = w % 2 ? 0 : 0.5, oh = h % 2 ? 0 : 0.5, back = 0.5 - PAINT_DEPTH / 2;
  return [ax + 0.5 + cx * ow - nx * back, ay + 0.5 + oh, az + 0.5 + cz * ow - nz * back];
}

export function paintingBox(x: number, yMid: number, z: number, f: number, w: number, h: number): [number, number, number, number, number, number] {
  const ew = f % 2 === 0 ? w / 2 : PAINT_DEPTH / 2, ed = f % 2 === 0 ? PAINT_DEPTH / 2 : w / 2;
  return [x - ew, yMid - h / 2, z - ed, x + ew, yMid + h / 2, z + ed];
}

export function paintingCells(e: { x: number; y: number; z: number; flags: number; pv?: number }): [number, number, number][] {
  const def = PAINTINGS[e.pv ?? 0], f = e.flags & 3, [nx, nz] = FACING_DIRS[f], [cx, cz] = FACING_DIRS[ccw(f)];
  const ow = def.w % 2 ? 0 : 0.5, back = 0.5 - PAINT_DEPTH / 2;
  const ax = Math.floor(e.x - cx * ow + nx * back), az = Math.floor(e.z - cz * ow + nz * back), ay = Math.floor(e.y + def.h / 2 - (def.h % 2 ? 0 : 0.5));
  return paintingCellsAt(ax, ay, az, f, def.w, def.h);
}
