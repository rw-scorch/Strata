import { COPPER_INFO, COPPER_IDS, COPPER_SHAPE0, SHAPE_MATS, bid, blockMeta, makeBlock, isSlabId, isStairsId, shapeMatIndex, shapeBlock, isStatue, statueStage, statueWaxed, statueId } from './blocks';

export const OXIDIZE_TRY = 0.05688889;

const CUT_MAT: number[][] = [[SHAPE_MATS.findIndex((m) => m.id === COPPER_IDS.cut[0][0]), COPPER_SHAPE0, COPPER_SHAPE0 + 1, COPPER_SHAPE0 + 2], [COPPER_SHAPE0 + 3, COPPER_SHAPE0 + 4, COPPER_SHAPE0 + 5, COPPER_SHAPE0 + 6]];
const MAT_INFO = new Map<number, { s: number; w: boolean }>();
CUT_MAT.forEach((row, w) => row.forEach((m, s) => MAT_INFO.set(m, { s, w: !!w })));

export interface CopperState { s: number; w: boolean }

export function copperState(v: number): CopperState | null {
  const id = bid(v);
  const c = COPPER_INFO.get(id);
  if (c) return { s: c.s, w: c.w };
  if (isStatue(id)) return { s: statueStage(id), w: statueWaxed(id) };
  if (isSlabId(id) || isStairsId(id)) return MAT_INFO.get(shapeMatIndex(v)) ?? null;
  return null;
}

export function withCopper(v: number, s: number, w: boolean): number {
  const id = bid(v), m = blockMeta(v);
  const c = COPPER_INFO.get(id);
  if (c) return makeBlock(COPPER_IDS[c.f][w ? 1 : 0][s], m);
  if (isStatue(id)) return makeBlock(statueId(s, w), m);
  if (isSlabId(id) || isStairsId(id)) return shapeBlock(CUT_MAT[w ? 1 : 0][s], isStairsId(id), m & ~31);
  return v;
}

export function weatheringAge(v: number): number {
  const c = copperState(v);
  return c && !c.w ? c.s : -1;
}

export function ageOdds(get: (x: number, y: number, z: number) => number, x: number, y: number, z: number): number {
  const age = weatheringAge(get(x, y, z));
  if (age < 0 || age >= 3) return 0;
  let same = 0, older = 0;
  for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) {
    const d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    if (d === 0 || d > 4) continue;
    const a = weatheringAge(get(x + dx, y + dy, z + dz));
    if (a < 0) continue;
    if (a < age) return 0;
    if (a > age) older++; else same++;
  }
  const f = (older + 1) / (older + same + 1);
  return f * f * (age === 0 ? 0.75 : 1);
}

