import { getBlock, isFullCube, BlockDef } from './blocks';
import { BlockArray, chunkKey, parseChunkKey } from './chunk';
import type { GenBlockEntity } from './worldgen/WorldGenerator';

export const REFRESH_RING = 2;
export const REFRESH_KEEP_MS = 7 * 24 * 3600 * 1000;
export const DUG_MIN = 3;
export const SCAN_PER_TICK = 1;
export const UNDO_SYNC_MAX = 120;

export interface RefreshInput {
  explored: Iterable<string>;
  saved: ReadonlySet<string>;
  built: Iterable<string>;
  anchors: Iterable<[number, number]>;
  verdict: (k: string) => boolean | undefined;
  level: (cx: number, cz: number) => number;
  newest: number;
  all?: boolean;
  fixed?: (cx: number, cz: number) => boolean;
}

export interface RefreshPlan {
  keys: string[];
  explored: number;
  built: number;
  held: number;
  around: number;
  fixed: number;
  unchecked: number;
  current: number;
}

export type RefreshWhy = 'built' | 'held' | 'around' | 'fixed' | 'unchecked' | 'current' | 'refresh' | 'unexplored';

export interface RefreshHost {
  explored(): Iterable<string>;
  saved(): Iterable<string>;
  built(): Iterable<string>;
  level(cx: number, cz: number): number;
  fresh(cx: number, cz: number): { blocks: BlockArray; entities: GenBlockEntity[] };
  load(cx: number, cz: number): BlockArray | null | Promise<BlockArray | null>;
  others?(): [number, number][];
  apply(keys: string[], now: number): void;
  stash?(): { at: number; n: number } | null;
  stashed?(): string[];
  undo?(skip: (k: string) => boolean): string[];
  verdict?(k: string): boolean | undefined;
  judged?(k: string, built: boolean): void;
}

function sorted(keys: Iterable<string>): string[] {
  return [...keys].sort((a, b) => { const [ax, az] = parseChunkKey(a), [bx, bz] = parseChunkKey(b); return az - bz || ax - bx; });
}

export function classify(i: RefreshInput): Map<string, RefreshWhy> {
  const explored = new Set<string>(i.explored);
  for (const k of i.saved) explored.add(k);
  const core = new Map<string, 'built' | 'held'>();
  for (const k of i.built) core.set(k, 'built');
  const unchecked = new Set<string>();
  for (const k of i.saved) {
    if (core.has(k)) continue;
    const v = i.verdict(k);
    if (v === true) core.set(k, 'built');
    else if (v === undefined) unchecked.add(k);
  }
  for (const [cx, cz] of i.anchors) { const k = chunkKey(cx, cz); if (!core.has(k)) core.set(k, 'held'); }
  const ring = new Set<string>();
  for (const k of core.keys()) {
    const [cx, cz] = parseChunkKey(k);
    for (let dz = -REFRESH_RING; dz <= REFRESH_RING; dz++) for (let dx = -REFRESH_RING; dx <= REFRESH_RING; dx++) if (dx || dz) ring.add(chunkKey(cx + dx, cz + dz));
  }
  const out = new Map<string, RefreshWhy>();
  for (const k of sorted(explored)) {
    const [cx, cz] = parseChunkKey(k);
    if (!Number.isFinite(cx) || !Number.isFinite(cz)) continue;
    const c = core.get(k);
    if (i.fixed?.(cx, cz)) out.set(k, 'fixed');
    else if (c) out.set(k, c);
    else if (ring.has(k)) out.set(k, 'around');
    else if (unchecked.has(k)) out.set(k, 'unchecked');
    else if (i.level(cx, cz) < i.newest || (i.all && i.saved.has(k))) out.set(k, 'refresh');
    else out.set(k, 'current');
  }
  return out;
}

export function planRefresh(i: RefreshInput): RefreshPlan {
  const r: RefreshPlan = { keys: [], explored: 0, built: 0, held: 0, around: 0, fixed: 0, unchecked: 0, current: 0 };
  for (const [k, why] of classify(i)) {
    r.explored++;
    if (why === 'refresh') r.keys.push(k);
    else if (why !== 'unexplored') r[why]++;
  }
  return r;
}

const CRAFTED_HIDDEN = /^(slab|stairs)\d?$|door|sign$|^chain$|candle_cake|banner|nether_portal|redstone_wire|furnace_lit|daylight/;
const DRIFTS = /leaves|snow|ice|^sand$|^red_sand$|gravel|concrete_powder|suspicious/;
const FORMS_ON_FLUID = /^(stone|cobblestone|obsidian|basalt|smooth_basalt)$/;
const TAKEN_BY_MOBS = /door/;
const BURNS = /log|wood|stem|hyphae|moss|mushroom|hay|bamboo|wart/;

function crafted(d: BlockDef): boolean {
  if (d.category === 'building' || d.category === 'functional') return true;
  return d.category === 'hidden' && CRAFTED_HIDDEN.test(d.key);
}

function hardNature(d: BlockDef, v: number): boolean {
  return d.category === 'nature' && d.solid && !DRIFTS.test(d.key) && isFullCube(v);
}

export function looksBuilt(saved: BlockArray, fresh: BlockArray): boolean {
  const n = Math.max(saved.length, fresh.length);
  let soft = 0;
  for (let i = 0; i < n; i++) {
    const s = i < saved.length ? saved[i] : 0, f = i < fresh.length ? fresh[i] : 0;
    if (s === f) continue;
    const sd = getBlock(s), fd = getBlock(f);
    if (sd === fd) continue;
    if (crafted(sd) && !(fd.fluid && FORMS_ON_FLUID.test(sd.key))) return true;
    if ((crafted(fd) && !TAKEN_BY_MOBS.test(fd.key)) || fd.category === 'ore') return true;
    if (fd.fluid) continue;
    if (!sd.solid && hardNature(fd, f) && !BURNS.test(fd.key)) soft++;
    else if (!fd.solid && hardNature(sd, s)) soft++;
    if (soft >= DUG_MIN) return true;
  }
  return false;
}
