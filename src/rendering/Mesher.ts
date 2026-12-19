import { DRAGON_HEAD_PARTS, headBox, headLocalFace, headTileKey } from '../core/dragonHead';
import type { BlockArray } from '../core/chunk';
import { WORLD_HEIGHT } from '../core/constants';
import { LECTERN_BOOK } from '../core/blocks';
import { EB, orientBox, VB, skullBox, GHAST_BOX, ghastHydration, heartState, SKULL_WALL, OB, isStem, isAttachedStem, isFlowerbed, COCOA_AGE, isCoralFan, FAN_WALL, isBulbId, BULB_UNLIT, BULB_POWERED, COPPER_INFO, isCopperChest, copperChestStage } from '../core/blocks';
import { KB, isButtonBlock, isPlateBlock, plateLevel, IB, TB, BLOCKS, B, OPAQUE, LIGHT_FILTER, LIGHT_EMIT, DOOR_OPEN, DOOR_UPPER, doorFacing, edgeBox, FACING_DIRS, isWaterPlant, SHAPE_MATS, shapeBoxes, customBoxes, fenceBoxes, shapeMatIndex, connMask, connVisual, wallPost, gateVisual, isWall, isStainedPane, STAINED_PANE_BASE, COLORS, CROPS, tix, trapdoorBox, isTrapdoor, bid, isBaseId, ID_LIMIT, CB, DL_TILT_SHIFT, SMALL_UPPER, DRIP_DOWN, DRIP_THICK, SENSOR_ACTIVE, FRAME_EYE, CHORUS_DEAD, emitOf, CAMPFIRE_LIT, LANTERN_HANGING, isLogLike, makeBlock, PB, SHELF_GROWN, FB, isBed, bedColor, woolId, BED_HEAD, isDoublePlant, DOUBLE_TEX, DOUBLE_UPPER, FLOWER_POT, isShelf, SHELF_POWERED, SHELF_CHAIN_SHIFT, WB } from '../core/blocks';
import { pottedPlant } from '../core/pot';
import { wireShape, DIR6, attachOut, TW_ATTACHED, HOOK_ATTACHED } from '../core/sim/redstone';
import { fluidHeight } from '../core/sim/fluids';
import { bake, MODELS, facingRot, type BakedFace, type ModelElement, type Dir } from './blockModel';

const DIR_INDEX: Record<Dir, number> = { east: 0, west: 1, up: 2, down: 3, south: 4, north: 5 };
import type { WorldGenerator } from '../core/worldgen/WorldGenerator';
import type { AtlasData } from '../resources/TextureAtlas';
import { hash2 } from '../core/rng';
import { loadLightKernel } from './wasm/lightKernel';

const H = WORLD_HEIGHT;
const R = 48;
const RA = R * R;
const VOL = RA * H;
const FS = 8;

export interface MeshBuffers { pos: Int16Array; uv: Int16Array; light: Uint8Array; tint: Uint8Array; idx: Uint16Array | Uint32Array; sec?: Uint32Array; }
export const SECTIONS = Math.ceil(WORLD_HEIGHT / 16);
export const POS_SCALE = 64;
export const Y_BIAS = 256;
export const F_TINT = 1, F_WAVE = 2, F_FOLIAGE = 4, F_EMIT = 8, F_LEAF = 16, F_GLOW = 32, F_WATER = 64, F_FLOWV = 128;
const BUD_AXES: number[][] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
const BUD_SIDE: number[][][] = [[[0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]]];
const CANDLE_LAYOUT: number[][][] = [
  [[7, 0, 7, 9, 6, 9]],
  [[5, 0, 7, 7, 5, 9], [9, 0, 6, 11, 6, 8]],
  [[7, 0, 9, 9, 3, 11], [5, 0, 7, 7, 5, 9], [8, 0, 6, 10, 6, 8]],
  [[6, 0, 8, 8, 3, 10], [9, 0, 8, 11, 5, 10], [5, 0, 5, 7, 5, 7], [8, 0, 5, 10, 6, 7]],
];

export interface MeshResult { opaque: MeshBuffers | null; cutout: MeshBuffers | null; trans: MeshBuffers | null; chests?: Int32Array | null; signs?: Int32Array | null; cages?: Int32Array | null; vis?: Uint16Array; part?: [number, number]; }

const RENDER: number[] = [];
const RCODE: Record<string, number> = { none: 0, cube: 1, leaves: 2, glass: 3, translucent: 4, liquid: 5, cross: 6, crop: 7, torch: 8, door: 9, trapdoor: 9, ladder: 10, cactus: 11, chest: 12, redstone: 13, rs6: 13, shape: 14, rail: 15, boxes: 16, portal: 17, fire: 18, bars: 19, fence: 20, cave: 21, wall: 22, gate: 23, sign: 24 };
const CULLSELF = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id)) { RENDER[b.id] = RCODE[b.render]; CULLSELF[b.id] = b.cullSelf ? 1 : 0; }
const ORIENT = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id) && b.orientable && b.render === 'cube') ORIENT[b.id] = 1;
const LOGAX = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id) && isLogLike(makeBlock(b.id))) LOGAX[b.id] = 1;
const OFFSET_PLANT = new Uint8Array(ID_LIMIT);
for (const id of [B.TALL_GRASS, B.FERN, B.DANDELION, B.POPPY, B.DEAD_BUSH, FB.SUNFLOWER, FB.LILAC, FB.ROSE_BUSH, FB.PEONY, FB.TALL_GRASS, FB.LARGE_FERN, FB.SWEET_BERRY_BUSH]) OFFSET_PLANT[id] = 1;
const EXTRA = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id)) {
  if (b.render === 'leaves') EXTRA[b.id] |= F_LEAF;
  if (b.lightEmit >= 12 && b.id !== B.FURNACE_LIT) EXTRA[b.id] |= F_EMIT;
}
for (const id of [B.GOLD_ORE, B.AETHERITE_ORE, B.IRON_ORE, B.FURNACE_LIT]) EXTRA[id] |= F_GLOW;

class Builder {
  pos = new Int16Array(4096 * 3);
  uv = new Int16Array(4096 * 4);
  light = new Uint8Array(4096 * 4);
  tint = new Uint8Array(4096 * 4);
  idx = new Uint32Array(4096 * 1.5);
  nv = 0;
  ni = 0;
  reset(): void { this.nv = 0; this.ni = 0; }
  private grow(): void {
    const g = <T extends Int16Array | Uint8Array | Uint32Array>(a: T): T => { const n = new (a.constructor as new (n: number) => T)(a.length * 2); n.set(a); return n; };
    this.pos = g(this.pos); this.uv = g(this.uv); this.light = g(this.light); this.tint = g(this.tint);
  }
  private growIdx(): void { const n = new Uint32Array(this.idx.length * 2); n.set(this.idx); this.idx = n; }
  vert(x: number, y: number, z: number, u: number, v: number, tile: number, ov: number, sky: number, blk: number, ao: number, shade: number, r: number, g: number, b: number, flags: number): void {
    if ((this.nv + 1) * 4 > this.uv.length) this.grow();
    const i = this.nv;
    this.pos[i * 3] = Math.round(x * POS_SCALE); this.pos[i * 3 + 1] = Math.round((y - Y_BIAS) * POS_SCALE); this.pos[i * 3 + 2] = Math.round(z * POS_SCALE);
    this.uv[i * 4] = Math.round(u * POS_SCALE); this.uv[i * 4 + 1] = Math.round(v * POS_SCALE); this.uv[i * 4 + 2] = tile; this.uv[i * 4 + 3] = ov;
    this.light[i * 4] = sky; this.light[i * 4 + 1] = blk; this.light[i * 4 + 2] = ao; this.light[i * 4 + 3] = shade;
    this.tint[i * 4] = r; this.tint[i * 4 + 1] = g; this.tint[i * 4 + 2] = b; this.tint[i * 4 + 3] = flags;
    this.nv++;
  }
  quad(reverse: boolean, alt = false): void {
    if (this.ni + 6 > this.idx.length) this.growIdx();
    const b = this.nv - 4;
    const U = this.uv;
    let mu = U[b * 4], mv = U[b * 4 + 1];
    for (let k = 1; k < 4; k++) { mu = Math.min(mu, U[(b + k) * 4]); mv = Math.min(mv, U[(b + k) * 4 + 1]); }
    const su = Math.floor(mu / POS_SCALE) * POS_SCALE, sv = Math.floor(mv / POS_SCALE) * POS_SCALE;
    if (su || sv) for (let k = 0; k < 4; k++) { U[(b + k) * 4] -= su; U[(b + k) * 4 + 1] -= sv; }
    const o = alt ? 1 : 0;
    const v0 = b + o, v1 = b + ((1 + o) & 3), v2 = b + ((2 + o) & 3), v3 = b + ((3 + o) & 3);
    const I = this.idx;
    if (!reverse) { I[this.ni++] = v0; I[this.ni++] = v1; I[this.ni++] = v2; I[this.ni++] = v0; I[this.ni++] = v2; I[this.ni++] = v3; }
    else { I[this.ni++] = v0; I[this.ni++] = v2; I[this.ni++] = v1; I[this.ni++] = v0; I[this.ni++] = v3; I[this.ni++] = v2; }
  }
  finish(s0 = 0, s1 = SECTIONS - 1): MeshBuffers | null {
    if (!this.ni) return null;
    const nq = this.ni / 6;
    const secOf = new Uint8Array(nq);
    const counts = new Uint32Array(SECTIONS + 1);
    const I = this.idx, P = this.pos, lim = 16 * POS_SCALE;
    const whole = s0 <= 0 && s1 >= SECTIONS - 1;
    let keep = 0;
    for (let q = 0; q < nq; q++) {
      let my = Infinity;
      for (let k = 0; k < 6; k++) { const y = P[I[q * 6 + k] * 3 + 1]; if (y < my) my = y; }
      const sc = Math.max(0, Math.min(SECTIONS - 1, Math.floor((my + Y_BIAS * POS_SCALE + 1) / lim)));
      if (sc < s0 || sc > s1) { secOf[q] = 255; continue; }
      secOf[q] = sc;
      counts[sc + 1] += 6;
      keep += 6;
    }
    if (!keep) return null;
    for (let i = 1; i <= SECTIONS; i++) counts[i] += counts[i - 1];
    const sec = counts.slice();
    const at = counts.slice();
    if (whole) {
      const out = this.nv <= 65535 ? new Uint16Array(this.ni) : new Uint32Array(this.ni);
      for (let q = 0; q < nq; q++) {
        const o = at[secOf[q]];
        for (let k = 0; k < 6; k++) out[o + k] = I[q * 6 + k];
        at[secOf[q]] += 6;
      }
      return {
        pos: this.pos.slice(0, this.nv * 3), uv: this.uv.slice(0, this.nv * 4), light: this.light.slice(0, this.nv * 4),
        tint: this.tint.slice(0, this.nv * 4), idx: out, sec,
      };
    }
    const order = new Uint32Array(keep);
    for (let q = 0; q < nq; q++) {
      const sc = secOf[q];
      if (sc === 255) continue;
      const o = at[sc];
      for (let k = 0; k < 6; k++) order[o + k] = I[q * 6 + k];
      at[sc] += 6;
    }
    return compact({ pos: this.pos, uv: this.uv, light: this.light, tint: this.tint }, order, this.nv, sec);
  }
}

type Verts = Pick<MeshBuffers, 'pos' | 'uv' | 'light' | 'tint'>;

function compact(src: Verts, order: Uint32Array | Uint16Array, nvSrc: number, sec: Uint32Array, extra?: { at: number; part: MeshBuffers }): MeshBuffers {
  const remap = new Int32Array(nvSrc).fill(-1);
  const from = new Uint32Array(Math.min(nvSrc, order.length));
  let kept = 0;
  for (let i = 0; i < order.length; i++) { const v = order[i]; if (remap[v] < 0) { remap[v] = kept; from[kept++] = v; } }
  const add = extra ? extra.part.pos.length / 3 : 0, addI = extra ? extra.part.idx.length : 0;
  const nv = kept + add, ni = order.length + addI;
  const pos = new Int16Array(nv * 3), uv = new Int16Array(nv * 4), light = new Uint8Array(nv * 4), tint = new Uint8Array(nv * 4);
  const P = src.pos, U = src.uv, L = src.light, T = src.tint;
  for (let n = 0; n < kept; n++) {
    const v = from[n], a = v * 3, b = n * 3, c = v * 4, d = n * 4;
    pos[b] = P[a]; pos[b + 1] = P[a + 1]; pos[b + 2] = P[a + 2];
    uv[d] = U[c]; uv[d + 1] = U[c + 1]; uv[d + 2] = U[c + 2]; uv[d + 3] = U[c + 3];
    light[d] = L[c]; light[d + 1] = L[c + 1]; light[d + 2] = L[c + 2]; light[d + 3] = L[c + 3];
    tint[d] = T[c]; tint[d + 1] = T[c + 1]; tint[d + 2] = T[c + 2]; tint[d + 3] = T[c + 3];
  }
  const idx = nv <= 65535 ? new Uint16Array(ni) : new Uint32Array(ni);
  if (!extra) { for (let i = 0; i < order.length; i++) idx[i] = remap[order[i]]; return { pos, uv, light, tint, idx, sec }; }
  const b = extra.part;
  pos.set(b.pos, kept * 3); uv.set(b.uv, kept * 4); light.set(b.light, kept * 4); tint.set(b.tint, kept * 4);
  for (let i = 0; i < extra.at; i++) idx[i] = remap[order[i]];
  for (let i = 0; i < addI; i++) idx[extra.at + i] = b.idx[i] + kept;
  for (let i = extra.at; i < order.length; i++) idx[addI + i] = remap[order[i]];
  return { pos, uv, light, tint, idx, sec };
}

function emptyBuffers(): MeshBuffers {
  return { pos: new Int16Array(0), uv: new Int16Array(0), light: new Uint8Array(0), tint: new Uint8Array(0), idx: new Uint16Array(0), sec: new Uint32Array(SECTIONS + 1) };
}

export function spliceBuffers(prev: MeshBuffers | null, part: MeshBuffers | null, s0: number, s1: number): MeshBuffers | null {
  const a = prev ?? emptyBuffers(), b = part ?? emptyBuffers();
  if (!a.sec || !b.sec) return null;
  const iA = a.sec[s0], iC = a.sec[s1 + 1], iEnd = a.idx.length, iB = b.idx.length;
  if (!(iA + iB + iEnd - iC)) return null;
  const order = new Uint32Array(iA + iEnd - iC);
  for (let i = 0; i < iA; i++) order[i] = a.idx[i];
  for (let i = iC; i < iEnd; i++) order[iA + i - iC] = a.idx[i];
  const sec = new Uint32Array(SECTIONS + 1);
  for (let s = 0; s <= SECTIONS; s++) sec[s] = s <= s0 ? a.sec[s] : s <= s1 + 1 ? iA + b.sec[s] : a.sec[s] + iB - (iC - iA);
  return compact(a, order, a.pos.length / 3, sec, { at: iA, part: b });
}

export function spliceList(prev: Int32Array | null | undefined, part: Int32Array | null | undefined, y0: number, y1: number): Int32Array | null {
  const out: number[] = [];
  if (prev) for (let i = 0; i + 3 < prev.length; i += 4) if (prev[i + 1] < y0 || prev[i + 1] > y1) out.push(prev[i], prev[i + 1], prev[i + 2], prev[i + 3]);
  if (part) for (let i = 0; i < part.length; i++) out.push(part[i]);
  return out.length ? new Int32Array(out) : null;
}

export type MeshParts = Pick<MeshResult, 'opaque' | 'cutout' | 'trans' | 'chests' | 'signs' | 'cages' | 'vis'>;

export function spliceMesh(prev: MeshParts, r: MeshResult): MeshResult | null {
  if (!r.part) return r;
  const [s0, s1] = r.part;
  for (const k of ['opaque', 'cutout', 'trans'] as const) {
    const a = prev[k], b = r[k];
    if ((a && !a.sec) || (b && !b.sec)) return null;
  }
  if (!prev.vis || !r.vis) return null;
  const y0 = s0 * 16, y1 = s1 * 16 + 15;
  const vis = prev.vis.slice();
  for (let s = s0; s <= s1; s++) vis[s] = r.vis[s];
  return {
    opaque: spliceBuffers(prev.opaque, r.opaque, s0, s1), cutout: spliceBuffers(prev.cutout, r.cutout, s0, s1), trans: spliceBuffers(prev.trans, r.trans, s0, s1),
    chests: spliceList(prev.chests, r.chests, y0, y1), signs: spliceList(prev.signs, r.signs, y0, y1), cages: spliceList(prev.cages, r.cages, y0, y1), vis,
  };
}

const KERNEL = loadLightKernel(R, H);
const region = KERNEL ? KERNEL.region : new Uint32Array(VOL);
const sky = KERNEL ? KERNEL.sky : new Uint8Array(VOL);
const blk = KERNEL ? KERNEL.blk : new Uint8Array(VOL);
const queue = KERNEL ? KERNEL.queue : new Int32Array(VOL);
export const lightKernelActive = !!KERNEL;
const faces = KERNEL ? KERNEL.faces : new Uint8Array(256 * H);
const CELL_FLAGS = new Uint8Array(ID_LIMIT);
const FSTRIDE = [1, 256, 16];
const cellList = KERNEL ? KERNEL.list : new Int32Array(256 * H);
const builders = [new Builder(), new Builder(), new Builder()];

const SHADE = [153, 153, 255, 128, 204, 204];
const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const TANG: [number, number][] = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
const UVMAP: [number, number, number, number][] = [[2, -1, 1, -1], [2, 1, 1, -1], [0, 1, 2, 1], [0, 1, 2, -1], [0, 1, 1, -1], [0, -1, 1, -1]];
const CTM_BASE = 0xfef;
const FLIPWIND: boolean[] = [];
for (let d = 0; d < 6; d++) {
  const [a, b] = TANG[d];
  const e1 = [0, 0, 0], e2 = [0, 0, 0];
  e1[a] = 1; e2[b] = 1;
  const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
  const n = NORMALS[d];
  FLIPWIND[d] = cx * n[0] + cy * n[1] + cz * n[2] < 0;
}

export interface MesherContext { atlas: AtlasData; gen: WorldGenerator; opts?: { glass: boolean; grass: 'off' | 'fast' | 'fancy'; leaves?: boolean }; lv?: number }

function ridx(x: number, y: number, z: number): number { return (y * R + z) * R + x; }

let regionDirty = H, blkDirty = H;

function buildRegion(chunks: (BlockArray | null)[]): number {
  let maxY = 0, newTop = 0;
  for (const c of chunks) if (c) newTop = Math.max(newTop, Math.min(H, c.length >> 8));
  if (KERNEL) {
    const clearTo = Math.max(newTop, KERNEL.dirty());
    KERNEL.begin(newTop);
    for (let slot = 0; slot < 9; slot++) {
      const c = chunks[slot];
      const top = c ? Math.min(H, c.length >> 8) : 0;
      const wide = c instanceof Uint32Array;
      if (c && top) {
        const n = top * 256;
        if (wide) KERNEL.stage32.set(c.length === n ? c : c.subarray(0, n));
        else KERNEL.stage16.set(c.length === n ? c : c.subarray(0, n));
      }
      KERNEL.chunk(slot, top, wide ? 1 : 0, clearTo);
    }
    return KERNEL.end();
  }
  const clearTo = Math.max(newTop, regionDirty);
  for (let cz = 0; cz < 3; cz++) for (let cx = 0; cx < 3; cx++) {
    const c = chunks[cz * 3 + cx];
    const ox = cx * 16, oz = cz * 16;
    const top = c ? Math.min(H, c.length >> 8) : 0;
    for (let y = 0; y < clearTo; y++) for (let z = 0; z < 16; z++) {
      const ro = (y * R + oz + z) * R + ox;
      if (y >= top) { region.fill(0, ro, ro + 16); continue; }
      const co = (y * 16 + z) * 16;
      let any = 0;
      for (let x = 0; x < 16; x++) { const v = c![co + x]; region[ro + x] = v; any |= v; }
      if (any !== 0 && y > maxY) maxY = y;
    }
  }
  regionDirty = newTop;
  return Math.min(H - 1, maxY + 1);
}

function spreadLight(arr: Uint8Array, qt: number): void {
  let qh = 0;
  while (qh < qt) {
    const i = queue[qh++];
    const L = arr[i];
    if (L <= 1) continue;
    const y = (i / RA) | 0, rem = i - y * RA, z = (rem / R) | 0, x = rem - z * R;
    for (let k = 0; k < 6; k++) {
      let n: number;
      if (k === 0) { if (x <= 0) continue; n = i - 1; }
      else if (k === 1) { if (x >= R - 1) continue; n = i + 1; }
      else if (k === 2) { if (z <= 0) continue; n = i - R; }
      else if (k === 3) { if (z >= R - 1) continue; n = i + R; }
      else if (k === 4) { if (y <= 0) continue; n = i - RA; }
      else { if (y >= H - 1) continue; n = i + RA; }
      const id = bid(region[n]);
      if (OPAQUE[id]) continue;
      const nl = L - Math.max(1, LIGHT_FILTER[id]);
      if (nl > arr[n]) { arr[n] = nl; if (qt < VOL) queue[qt++] = n; }
    }
  }
}

const EMITTER = new Uint8Array(ID_LIMIT);
for (let id = 0; id < ID_LIMIT; id++) if (LIGHT_EMIT[id] > 0 || id === CB.RESPAWN_ANCHOR) EMITTER[id] = 1;
const colLo = new Int16Array(RA), colTop = new Int16Array(RA), colHi = new Int16Array(RA), colLevel = new Uint8Array(RA);
let skyFrom = H;
let emitters = new Int32Array(4096);

function computeLight(maxY: number): void {
  if (KERNEL) { KERNEL.sync(EMITTER, CELL_FLAGS); KERNEL.light(maxY); return; }
  const from = maxY + 1;
  if (from < skyFrom) sky.fill(15, from * RA, skyFrom * RA);
  skyFrom = from;
  const blkTop = Math.min(VOL, ridx(0, Math.min(H, maxY + 17), 0));
  blk.fill(0, 0, Math.max(blkTop, blkDirty));
  blkDirty = blkTop;
  let ne = 0;
  colLevel.fill(15); colTop.fill(0); colLo.fill(0);
  for (let y = maxY; y >= 0; y--) {
    const base = y * RA;
    for (let c = 0; c < RA; c++) {
      const i = base + c, v = region[i];
      let level = colLevel[c];
      if (v === 0) { sky[i] = level; continue; }
      const id = bid(v);
      if (level > 0) {
        const f = LIGHT_FILTER[id];
        if (f >= 15) level = 0; else if (f > 0) level = Math.max(0, level - f);
        colLevel[c] = level;
      }
      sky[i] = level;
      if (level < 15 && colTop[c] === 0) colTop[c] = y + 1;
      if (level <= 1 && colLo[c] === 0) colLo[c] = y + 1;
      if (EMITTER[id]) { if (ne === emitters.length) { const g = new Int32Array(ne * 2); g.set(emitters); emitters = g; } emitters[ne++] = i; }
    }
  }
  let yA = H, yB = -1;
  for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) {
    const c = z * R + x;
    let hi = colTop[c];
    if (x > 0 && colTop[c - 1] > hi) hi = colTop[c - 1];
    if (x < R - 1 && colTop[c + 1] > hi) hi = colTop[c + 1];
    if (z > 0 && colTop[c - R] > hi) hi = colTop[c - R];
    if (z < R - 1 && colTop[c + R] > hi) hi = colTop[c + R];
    colHi[c] = Math.min(maxY, hi);
    if (colLo[c] < yA) yA = colLo[c];
    if (colHi[c] > yB) yB = colHi[c];
  }
  let qt = 0;
  for (let y = yA; y <= yB; y++) for (let z = 0; z < R; z++) for (let x = 0; x < R; x++) {
    const c = z * R + x;
    if (y < colLo[c] || y > colHi[c]) continue;
    const i = y * RA + c;
    const L = sky[i];
    if (L <= 1) continue;
    const need = L - 1;
    if ((x > 0 && sky[i - 1] < need && !OPAQUE[bid(region[i - 1])]) || (x < R - 1 && sky[i + 1] < need && !OPAQUE[bid(region[i + 1])])
      || (z > 0 && sky[i - R] < need && !OPAQUE[bid(region[i - R])]) || (z < R - 1 && sky[i + R] < need && !OPAQUE[bid(region[i + R])])
      || (y > 0 && sky[i - RA] < need && !OPAQUE[bid(region[i - RA])])) queue[qt++] = i;
  }
  spreadLight(sky, qt);
  qt = 0;
  const em = emitters.subarray(0, ne).sort();
  for (let k = 0; k < ne; k++) {
    const i = em[k];
    const e = emitOf(region[i]);
    if (e) { blk[i] = e; queue[qt++] = i; }
  }
  spreadLight(blk, qt);
}

function cellOpaque(x: number, y: number, z: number): number {
  if (y < 0) return 1;
  if (y >= H) return 0;
  return OPAQUE[bid(region[ridx(x, y, z)])];
}

function cellSky(x: number, y: number, z: number): number { return y >= H ? 15 : y < 0 ? 0 : sky[ridx(x, y, z)]; }
function cellBlk(x: number, y: number, z: number): number { return y >= H || y < 0 ? 0 : blk[ridx(x, y, z)]; }

const cornerSky = new Float32Array(4), cornerBlk = new Float32Array(4), cornerAo = new Uint8Array(4);
const CO = new Int8Array(6 * 4 * 6);
for (let d = 0; d < 6; d++) {
  const [a, b] = TANG[d];
  for (let k = 0; k < 4; k++) {
    const o = (d * 4 + k) * 6;
    CO[o + a] = k === 1 || k === 2 ? 1 : -1;
    CO[o + 3 + b] = k === 2 || k === 3 ? 1 : -1;
  }
}

function faceCorners(rx: number, y: number, rz: number, d: number, smooth: boolean): void {
  const n = NORMALS[d];
  const qx = rx + n[0], qy = y + n[1], qz = rz + n[2];
  const baseS = cellSky(qx, qy, qz), baseB = cellBlk(qx, qy, qz);
  if (!smooth) {
    for (let k = 0; k < 4; k++) { cornerSky[k] = baseS; cornerBlk[k] = baseB; cornerAo[k] = 3; }
    return;
  }
  for (let k = 0; k < 4; k++) {
    const o = (d * 4 + k) * 6;
    const t1x = CO[o], t1y = CO[o + 1], t1z = CO[o + 2], t2x = CO[o + 3], t2y = CO[o + 4], t2z = CO[o + 5];
    const s1x = qx + t1x, s1y = qy + t1y, s1z = qz + t1z;
    const s2x = qx + t2x, s2y = qy + t2y, s2z = qz + t2z;
    const cx = s1x + t2x, cy = s1y + t2y, cz = s1z + t2z;
    const in1 = s1x >= 0 && s1x < R && s1z >= 0 && s1z < R;
    const in2 = s2x >= 0 && s2x < R && s2z >= 0 && s2z < R;
    const inc = cx >= 0 && cx < R && cz >= 0 && cz < R;
    const o1 = in1 ? cellOpaque(s1x, s1y, s1z) : 0;
    const o2 = in2 ? cellOpaque(s2x, s2y, s2z) : 0;
    const oc = inc ? cellOpaque(cx, cy, cz) : 0;
    cornerAo[k] = o1 && o2 ? 0 : 3 - (o1 + o2 + oc);
    let ss = baseS, sb = baseB, cnt = 1;
    if (!o1 && in1) { ss += cellSky(s1x, s1y, s1z); sb += cellBlk(s1x, s1y, s1z); cnt++; }
    if (!o2 && in2) { ss += cellSky(s2x, s2y, s2z); sb += cellBlk(s2x, s2y, s2z); cnt++; }
    if (!oc && !(o1 && o2) && inc) { ss += cellSky(cx, cy, cz); sb += cellBlk(cx, cy, cz); cnt++; }
    cornerSky[k] = ss / cnt; cornerBlk[k] = sb / cnt;
  }
}

const biomeGrid = new Float32Array(5 * 5 * 9);

function computeBiomeGrid(ctx: MesherContext, cx: number, cz: number): void {
  for (let gz = 0; gz < 5; gz++) for (let gx = 0; gx < 5; gx++) {
    const bi = ctx.gen.biomeIndex(cx * 16 + gx * 4, cz * 16 + gz * 4, ctx.lv);
    const col = ctx.atlas.biomeColors[bi];
    for (let k = 0; k < 9; k++) biomeGrid[(gz * 5 + gx) * 9 + k] = col[k];
  }
}

const tintOut = [0, 0, 0];
function tintAt(lx: number, lz: number, code: number): void {
  if (code === 3) { tintOut[0] = 128; tintOut[1] = 167; tintOut[2] = 85; return; }
  if (code === 4) { tintOut[0] = 97; tintOut[1] = 153; tintOut[2] = 97; return; }
  if (code === 5) { tintOut[0] = 176; tintOut[1] = 112; tintOut[2] = 60; return; }
  const off = code === 1 ? 0 : code === 2 ? 3 : 6;
  const fx = Math.min(3.999, lx / 4), fz = Math.min(3.999, lz / 4);
  const gx = Math.floor(fx), gz = Math.floor(fz), tx = fx - gx, tz = fz - gz;
  for (let k = 0; k < 3; k++) {
    const a = biomeGrid[(gz * 5 + gx) * 9 + off + k], b = biomeGrid[(gz * 5 + gx + 1) * 9 + off + k];
    const c = biomeGrid[((gz + 1) * 5 + gx) * 9 + off + k], d = biomeGrid[((gz + 1) * 5 + gx + 1) * 9 + off + k];
    tintOut[k] = ((a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * tz) & 0xf8;
  }
}

const maskTex = new Int32Array(H * 16), maskLight = new Int32Array(H * 16), maskAo = new Int32Array(H * 16), maskTint = new Int32Array(H * 16);

for (let id = 0; id < ID_LIMIT; id++) {
  const code = RENDER[id];
  CELL_FLAGS[id] = (code === undefined || (code >= 1 && code <= 4) ? 1 : 0) | (CULLSELF[id] ? 2 : 0) | (code === undefined || code >= 5 || code === 2 || id === B.SPAWNER ? 4 : 0);
}

function shows(nv: number, id: number, cull: number): boolean {
  const nid = bid(nv);
  if (OPAQUE[nid]) return false;
  return !(nid === id && cull);
}

function faceMasks(top: number): void {
  if (KERNEL) { KERNEL.faceMasks(top); return; }
  for (let y = 0; y < top; y++) for (let z = 0; z < 16; z++) {
    const ro = (y * R + z + 16) * R + 16, fo = (y * 16 + z) * 16;
    for (let x = 0; x < 16; x++) {
      const i = ro + x, v = region[i];
      if (v === 0) { faces[fo + x] = 0; continue; }
      const id = bid(v), fl = CELL_FLAGS[id];
      let m = fl & 4 ? 64 : 0;
      if (fl & 1) {
        const cull = fl & 2;
        if (shows(region[i + 1], id, cull)) m |= 1;
        if (shows(region[i - 1], id, cull)) m |= 2;
        if (y + 1 >= H || shows(region[i + RA], id, cull)) m |= 4;
        if (y > 0 && shows(region[i - RA], id, cull)) m |= 8;
        if (shows(region[i + R], id, cull)) m |= 16;
        if (shows(region[i - R], id, cull)) m |= 32;
      }
      faces[fo + x] = m;
    }
  }
}

function faceList(d: number, y0: number, y1: number): number {
  if (KERNEL) return KERNEL.faceList(d, y0, y1);
  const axis = d >> 1, ua = axis === 0 ? 2 : 0, va = axis === 1 ? 2 : 1;
  const sA = axis === 1 ? y0 : 0, sB = axis === 1 ? y1 : 16, vA = va === 1 ? y0 : 0, vB = va === 1 ? y1 : 16;
  const fA = FSTRIDE[axis], fU = FSTRIDE[ua], fV = FSTRIDE[va], bit = 1 << d;
  let n = 0;
  for (let s = sA; s < sB; s++) for (let v = vA; v < vB; v++) {
    const o = s * fA + v * fV;
    for (let u = 0; u < 16; u++) if (faces[o + u * fU] & bit) cellList[n++] = (s << 16) | (v * 16 + u);
  }
  return n;
}

function specialList(y0: number, y1: number): number {
  if (KERNEL) return KERNEL.specialList(y0, y1);
  let n = 0;
  for (let i = y0 * 256, end = y1 * 256; i < end; i++) if (faces[i] & 64) cellList[n++] = i;
  return n;
}

function cubePass(code: number): number {
  return code === 1 ? 0 : code === 4 ? 2 : 1;
}

let curCX = 0, curCZ = 0, curReady = false;
const curGrid = new Float32Array(50);
function currentAt(ctx: MesherContext, lx: number, lz: number): number {
  if (!curReady) {
    curReady = true;
    for (let gz = 0; gz < 5; gz++) for (let gx = 0; gx < 5; gx++) {
      const c = ctx.gen.riverCurrent?.(curCX * 16 + gx * 4, curCZ * 16 + gz * 4) ?? null;
      const i = (gz * 5 + gx) * 2;
      curGrid[i] = c ? c[0] : NaN; curGrid[i + 1] = c ? c[1] : NaN;
    }
  }
  const gx = Math.max(0, Math.min(4, Math.round(lx / 4))), gz = Math.max(0, Math.min(4, Math.round(lz / 4)));
  return (gz * 5 + gx) * 2;
}
const curOut = [0, 0];
function currentLerp(ctx: MesherContext, lx: number, lz: number): boolean {
  currentAt(ctx, 0, 0);
  const gx = Math.max(0, Math.min(4, lx / 4)), gz = Math.max(0, Math.min(4, lz / 4));
  const ix = Math.min(3, Math.floor(gx)), iz = Math.min(3, Math.floor(gz)), tx = gx - ix, tz = gz - iz;
  let ax = 0, az = 0, w = 0;
  for (let k = 0; k < 4; k++) {
    const ox = k & 1, oz = k >> 1, i = ((iz + oz) * 5 + ix + ox) * 2;
    const ww = (ox ? tx : 1 - tx) * (oz ? tz : 1 - tz);
    if (curGrid[i] === curGrid[i] && ww > 0) { ax += curGrid[i] * ww; az += curGrid[i + 1] * ww; w += ww; }
  }
  if (w < 0.25) return false;
  curOut[0] = ax / w; curOut[1] = az / w;
  return true;
}
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CURVE_N = 4;
const flowF = new Float32Array(18), flowT = new Int8Array(9), flowTmp = [0, 0], cornerFv = new Uint8Array(8);

const rowSolid = new Uint8Array(H + 1), buried = new Uint8Array(H + 1);

function markBuried(top: number): void {
  for (let y = 0; y < top; y++) {
    let ok = 1;
    const b = y * RA;
    for (let z = 15; z <= 32 && ok; z++) for (let x = 15; x <= 32; x++) {
      const inner = x >= 16 && x <= 31 && z >= 16 && z <= 31;
      if (!inner && (x === 15 || x === 32) && (z === 15 || z === 32)) continue;
      if (OCC[bid(region[b + z * R + x])] !== 1) { ok = 0; break; }
    }
    rowSolid[y] = ok;
  }
  rowSolid[top] = 0;
  for (let y = 0; y < top; y++) buried[y] = rowSolid[y] && (y === 0 || rowSolid[y - 1]) && rowSolid[y + 1] ? 1 : 0;
  buried[top] = 0;
}

export function meshChunk(ctx: MesherContext, cx: number, cz: number, chunks: (BlockArray | null)[], smooth: boolean, range?: [number, number]): MeshResult {
  curCX = cx; curCZ = cz; curReady = false;
  const maxY = buildRegion(chunks);
  computeLight(maxY);
  computeBiomeGrid(ctx, cx, cz);
  for (const b of builders) b.reset();
  const tiles = ctx.atlas.blockTiles;
  const tintT = ctx.atlas.tintTable;
  const top = Math.min(H, maxY + 1);
  const grassMode = ctx.opts?.grass ?? 'fancy';
  const glassOn = ctx.opts?.glass !== false;
  markBuried(top);
  faceMasks(top);
  const part = range ? [Math.max(0, range[0]), Math.min(SECTIONS - 1, range[1])] as [number, number] : undefined;
  const rowA = part ? Math.min(top, Math.max(0, part[0] * 16 - 1)) : 0, rowB = part ? Math.min(top, part[1] * 16 + 17) : top;
  const bushy = !!ctx.opts?.leaves && fringeReady(ctx.atlas);

  const STRIDE = [1, RA, R];
  for (let d = 0; d < 6; d++) {
    const n = NORMALS[d];
    const [ua, va] = TANG[d];
    const axis = n[0] ? 0 : n[1] ? 1 : 2;
    const dimU = ua === 1 ? top : 16, dimV = va === 1 ? top : 16;
    const slices = axis === 1 ? top : 16;
    const sA = STRIDE[axis], sU = STRIDE[ua], sV = STRIDE[va], nOff = n[0] + n[1] * RA + n[2] * R;
    const base0 = 16 + 16 * R;
    const nList = faceList(d, rowA, rowB);
    let li = 0;
    for (let s = 0; s < slices; s++) {
      if (li >= nList) break;
      if (cellList[li] >>> 16 !== s) continue;
      maskTex.fill(0, 0, dimU * dimV);
      {
        for (; li < nList && cellList[li] >>> 16 === s; li++) {
        const mi = cellList[li] & 0xffff, u = mi & 15, v = mi >> 4, ri = base0 + s * sA + v * sV + u * sU;
        const bv = region[ri];
        const id = bid(bv);
        const code = RENDER[id];
        const y = axis === 1 ? s : ua === 1 ? u : v;
        const x = axis === 0 ? s : ua === 0 ? u : v;
        const z = axis === 2 ? s : ua === 2 ? u : v;
        const rx = x + 16, rz = z + 16;
        const ti = tix(bv);
        let tile = tiles[ti * FS + d];
        if (LOGAX[id]) {
          const ax = (bv >>> 8) & 3;
          if (ax) { const end = ax === 1 ? d < 2 : d > 3; tile = tiles[ti * FS + (end ? 2 : 0)]; }
        }
        if (ORIENT[id]) {
          const f = (bv >>> 8) & 3;
          const fd = f === 0 ? 5 : f === 1 ? 0 : f === 2 ? 4 : 1;
          if (fd === d && tiles[id * FS + 6] >= 0) tile = tiles[id * FS + 6];
        }
        if (id === IB.BRITTLE_ICE || id === IB.FROSTED_ICE) { const a = (bv >>> 8) & 3; if (a) tile = ctx.atlas.special[`${id === IB.BRITTLE_ICE ? 'brittle' : 'frosted'}_ice_${a}`] ?? tile; }
        let ovTile = d !== 2 && d !== 3 ? tiles[ti * FS + 7] : -1;
        const tcode = tintT[ti * 2];
        let tintBase = tcode && (!tintT[ti * 2 + 1] || d === 2) ? 1 : 0;
        if (d !== 2 && d !== 3 && (id === B.GRASS || id === B.SNOWY_GRASS) && grassMode !== 'off' && y > 0) {
          const below = bid(region[ri + nOff - RA]);
          if (grassMode === 'fast' || below === id) { tile = tiles[id * FS + 2]; ovTile = -1; tintBase = tcode ? 1 : 0; }
        }
        if (code === 3 && glassOn) {
          const [uAx, uS, vAx, vS] = UVMAP[d];
          const chk = (ax: number, sg: number) => {
            const o = [0, 0, 0]; o[ax] = sg;
            const ny2 = y + o[1];
            if (ny2 < 0 || ny2 >= H) return false;
            if ((bid(region[ridx(rx + o[0], ny2, rz + o[2])])) !== id) return false;
            const fy = ny2 + n[1];
            const fr = fy >= 0 && fy < H ? bid(region[ridx(rx + o[0] + n[0], fy, rz + o[2] + n[2])]) : 0;
            return fr !== id && !OPAQUE[fr];
          };
          let ctm = 0;
          if (chk(uAx, -uS)) ctm |= 1;
          if (chk(uAx, uS)) ctm |= 2;
          if (chk(vAx, -vS)) ctm |= 4;
          if (chk(vAx, vS)) ctm |= 8;
          if (ctm) ovTile = CTM_BASE + ctm;
        }
        faceCorners(rx, y, rz, d, smooth);
        let lk = 0, ak = 0;
        for (let k = 0; k < 4; k++) {
          lk |= (Math.round(cornerSky[k]) & 15) << (k * 4);
          lk |= (Math.round(cornerBlk[k]) & 15) << (16 + k * 4);
          ak |= cornerAo[k] << (k * 2);
        }
        let tk = 0;
        if (tcode && (tintBase || ovTile >= 0)) { tintAt(x, z, tcode); tk = (tintOut[0] << 16) | (tintOut[1] << 8) | tintOut[2]; }
        maskTex[mi] = (tile + 1) | ((ovTile + 1) << 12) | (cubePass(code) << 24) | (tintBase << 26) | ((EXTRA[id] >> 3) << 27);
        maskLight[mi] = lk;
        maskAo[mi] = ak;
        maskTint[mi] = tk;
        }
      }
      for (let v = 0; v < dimV; v++) {
        for (let u = 0; u < dimU;) {
          const mi = v * dimU + u;
          const t = maskTex[mi];
          if (!t) { u++; continue; }
          const L = maskLight[mi], A = maskAo[mi], T = maskTint[mi];
          let w = 1;
          while (u + w < dimU) {
            if (ua === 1 && (u + w) % 16 === 0) break;
            const j = mi + w;
            if (maskTex[j] !== t || maskLight[j] !== L || maskAo[j] !== A || maskTint[j] !== T) break;
            w++;
          }
          let h = 1;
          outer: while (v + h < dimV) {
            if (va === 1 && (v + h) % 16 === 0) break;
            const row = (v + h) * dimU + u;
            for (let k = 0; k < w; k++) {
              const j = row + k;
              if (maskTex[j] !== t || maskLight[j] !== L || maskAo[j] !== A || maskTint[j] !== T) break outer;
            }
            h++;
          }
          for (let dv = 0; dv < h; dv++) maskTex.fill(0, (v + dv) * dimU + u, (v + dv) * dimU + u + w);
          const tile = (t & 0xfff) - 1, ovRaw = ((t >> 12) & 0xfff) - 1, ov = ovRaw >= CTM_BASE ? -1 - (ovRaw - CTM_BASE) : ovRaw, pass = (t >> 24) & 3, tb = ((t >> 26) & 1) | (((t >> 27) & 7) << 3);
          emitQuad(builders[pass], d, axis, s, ua, u, w, va, v, h, tile, ov, L, A, T, tb);
          u += w;
        }
      }
    }
  }

  const chests: number[] = [], cages: number[] = [], signs: number[] = [];
  const listA = part ? part[0] * 16 : 0, listB = part ? part[1] * 16 + 15 : H;
  const nSpecial = specialList(rowA, rowB);
  for (let q = 0; q < nSpecial; q++) {
    const ci = cellList[q], y = ci >> 8, z = (ci >> 4) & 15, x = ci & 15;
    if (buried[y]) continue;
    const rx = x + 16, rz = z + 16;
    const v = region[ridx(rx, y, rz)];
    const id = bid(v);
    const listed = y >= listA && y <= listB;
    if (listed && id === B.SPAWNER && (v >>> 8) & 0xff) cages.push(x, y, z, ((v >>> 8) & 0xff) - 1);
    if (listed && id === VB.BEACON && (v >>> 8) & 8) cages.push(x, y, z, 10000 + ((v >>> 8) & 7));
    const code = RENDER[id];
    if (code === 2 && bushy) { bushyLeaf(ctx, v, x, y, z, rx, rz); continue; }
    if (code < 5) continue;
    if (code === 12) { if (listed) chests.push(x, y, z, ((v >>> 8) & 3) | (id === 1328 ? 4 : isCopperChest(id) ? (2 + copperChestStage(id)) << 2 : 0)); continue; }
    if (code === 24) { if (listed) signs.push(x, y, z, v); continue; }
    if (listed && (isShelf(id) || (id === B.LECTERN && (v >>> 8) & LECTERN_BOOK))) signs.push(x, y, z, v);
    special(ctx, code, id, v, x, y, z, rx, rz, smooth);
  }
  const f0 = part ? part[0] : 0, f1 = part ? part[1] : SECTIONS - 1;
  return { opaque: builders[0].finish(f0, f1), cutout: builders[1].finish(f0, f1), trans: builders[2].finish(f0, f1), chests: chests.length ? new Int32Array(chests) : null, signs: signs.length ? new Int32Array(signs) : null, cages: cages.length ? new Int32Array(cages) : null, vis: visGraph(maxY, f0, f1), part };
}

const visSeen = new Uint8Array(4096);
const visQ = new Int32Array(4096);
const OCC = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id) && b.opaque && b.render === 'cube') OCC[b.id] = 1;

export function facePair(a: number, b: number): number {
  if (a > b) { const t = a; a = b; b = t; }
  return [0, 0, 1, 2, 3, 4, 0, 0, 5, 6, 7, 8, 0, 0, 0, 9, 10, 11, 0, 0, 0, 0, 12, 13, 0, 0, 0, 0, 0, 14][a * 6 + b] ?? 0;
}

function visGraph(maxY: number, s0: number, s1: number): Uint16Array {
  const out = new Uint16Array(SECTIONS);
  for (let sc = s0; sc <= s1; sc++) {
    const y0 = sc * 16;
    if (y0 > maxY && y0 + 15 < H) { out[sc] = 0x7fff; continue; }
    let open = 0;
    for (let i = 0; i < 4096; i++) {
      const x = i & 15, z = (i >> 4) & 15, y = y0 + (i >> 8);
      const solid = y >= H || OCC[bid(region[ridx(x + 16, y, z + 16)])] === 1;
      visSeen[i] = solid ? 1 : 0;
      if (!solid) open++;
    }
    if (open === 0) { out[sc] = 0; continue; }
    if (open === 4096) { out[sc] = 0x7fff; continue; }
    let mask = 0;
    for (let st = 0; st < 4096; st++) {
      if (visSeen[st]) continue;
      let head = 0, tail = 0, faces = 0;
      visQ[tail++] = st; visSeen[st] = 1;
      while (head < tail) {
        const i = visQ[head++];
        const x = i & 15, z = (i >> 4) & 15, y = i >> 8;
        if (x === 0) faces |= 2; else if (x === 15) faces |= 1;
        if (y === 0) faces |= 8; else if (y === 15) faces |= 4;
        if (z === 0) faces |= 32; else if (z === 15) faces |= 16;
        if (x > 0 && !visSeen[i - 1]) { visSeen[i - 1] = 1; visQ[tail++] = i - 1; }
        if (x < 15 && !visSeen[i + 1]) { visSeen[i + 1] = 1; visQ[tail++] = i + 1; }
        if (z > 0 && !visSeen[i - 16]) { visSeen[i - 16] = 1; visQ[tail++] = i - 16; }
        if (z < 15 && !visSeen[i + 16]) { visSeen[i + 16] = 1; visQ[tail++] = i + 16; }
        if (y > 0 && !visSeen[i - 256]) { visSeen[i - 256] = 1; visQ[tail++] = i - 256; }
        if (y < 15 && !visSeen[i + 256]) { visSeen[i + 256] = 1; visQ[tail++] = i + 256; }
      }
      for (let a = 0; a < 6; a++) if (faces & (1 << a)) for (let b = a + 1; b < 6; b++) if (faces & (1 << b)) mask |= 1 << facePair(a, b);
    }
    out[sc] = mask;
  }
  return out;
}

function emitQuad(bd: Builder, d: number, axis: number, s: number, ua: number, u0: number, w: number, va: number, v0: number, h: number, tile: number, ov: number, L: number, A: number, T: number, tb: number): void {
  const n = NORMALS[d];
  const plane = s + (n[axis] > 0 ? 1 : 0);
  const [uAx, uS, vAx, vS] = UVMAP[d];
  const r = (T >> 16) & 255, g = (T >> 8) & 255, b = T & 255;
  const shade = SHADE[d];
  const aos = [A & 3, (A >> 2) & 3, (A >> 4) & 3, (A >> 6) & 3];
  for (let k = 0; k < 4; k++) {
    const su = k === 1 || k === 2 ? w : 0;
    const sv = k === 2 || k === 3 ? h : 0;
    const p = [0, 0, 0];
    p[axis] = plane; p[ua] = u0 + su; p[va] = v0 + sv;
    const tu = p[uAx] * uS, tv = p[vAx] * vS;
    const skyL = ((L >> (k * 4)) & 15) * 17, blkL = ((L >> (16 + k * 4)) & 15) * 17;
    bd.vert(p[0], p[1], p[2], tu, tv, tile, ov + 1, skyL, blkL, aos[k] * 85, shade, r, g, b, tb);
  }
  bd.quad(FLIPWIND[d], aos[0] + aos[2] < aos[1] + aos[3]);
}

let fringeAtlas: AtlasData | null = null;
const FRINGE = new Int32Array(ID_LIMIT * 4).fill(-1);
function fringeReady(atlas: AtlasData): boolean {
  if (fringeAtlas !== atlas) {
    fringeAtlas = atlas;
    FRINGE.fill(-1);
    for (const [k, t] of Object.entries(atlas.special)) {
      if (!k.startsWith('lf')) continue;
      const m = /^lf(\d+)_(\d)$/.exec(k);
      if (m) FRINGE[Number(m[1]) * 4 + Number(m[2])] = t;
    }
  }
  return FRINGE.some((t) => t >= 0);
}

const LEAF_UV = [[0, 1], [1, 1], [1, 0], [0, 0]];
const lp = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];

function bushyLeaf(ctx: MesherContext, v: number, x: number, y: number, z: number, rx: number, rz: number): void {
  const tid = tix(v);
  if (FRINGE[tid * 4] < 0) return;
  let sk = 0, bl = 0, open = false;
  for (const [dx, dy, dz] of NORMALS) {
    const ny = y + dy;
    if (ny < 0 || ny >= H) { open = true; sk = 255; continue; }
    const i = ridx(rx + dx, ny, rz + dz), nid = bid(region[i]);
    if (OPAQUE[nid] || RENDER[nid] === 2) continue;
    open = true;
    sk = Math.max(sk, sky[i] * 17); bl = Math.max(bl, blk[i] * 17);
  }
  if (!open) return;
  const tcode = ctx.atlas.tintTable[tid * 2];
  let r = 255, g = 255, b = 255;
  if (tcode) { tintAt(x, z, tcode); r = tintOut[0]; g = tintOut[1]; b = tintOut[2]; }
  const flags = (tcode ? F_TINT : 0) | F_LEAF;
  const h = hash2(x + curCX * 16, z + curCZ * 16, y * 131 + 7);
  const base = (h & 7) * (Math.PI / 8), ox = ((h >>> 3) & 7) / 7 * 0.16 - 0.08, oz = ((h >>> 6) & 7) / 7 * 0.16 - 0.08;
  const cx = x + 0.5 + ox, cy = y + 0.5, cz = z + 0.5 + oz, R = 0.98, top = 0.92, bot = -0.82;
  const cut = builders[1];
  for (let p = 0; p < 2; p++) {
    const a = base + p * (Math.PI / 2), dx = Math.cos(a) * R, dz = Math.sin(a) * R;
    for (let q = 0; q < 4; q++) {
      const u0 = q & 1 ? 0 : -1, u1 = u0 + 1, hi = q >> 1 ? 0 : 1, y0 = cy + (hi ? 0 : bot), y1 = cy + (hi ? top : 0);
      lp[0][0] = cx + dx * u0; lp[0][1] = y0; lp[0][2] = cz + dz * u0;
      lp[1][0] = cx + dx * u1; lp[1][1] = y0; lp[1][2] = cz + dz * u1;
      lp[2][0] = cx + dx * u1; lp[2][1] = y1; lp[2][2] = cz + dz * u1;
      lp[3][0] = cx + dx * u0; lp[3][1] = y1; lp[3][2] = cz + dz * u0;
      quadRaw(cut, lp, LEAF_UV, FRINGE[tid * 4 + q], sk, bl, 245, r, g, b, flags, true);
    }
  }
}

function quadRaw(bd: Builder, pts: number[][], uvs: number[][], tile: number, sk: number, bl: number, shade: number, r: number, g: number, b: number, flags: number, both: boolean): void {
  for (let k = 0; k < 4; k++) bd.vert(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1], tile, 0, sk, bl, 255, shade, r, g, b, flags);
  bd.quad(false);
  if (both) {
    for (let k = 3; k >= 0; k--) bd.vert(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1], tile, 0, sk, bl, 255, shade, r, g, b, flags);
    bd.quad(false);
  }
}

function paneFacePts(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): number[][][] {
  return [
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
  ];
}

function boxFaces(bd: Builder, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tileFor: (d: number) => number, sk: number, bl: number, r: number, g: number, b: number, skip?: (d: number) => boolean, uvOverride?: (d: number) => number[][] | null, flags = 0, stretch = false): void {
  const faces: number[][][] = [
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
  ];
  for (let d = 0; d < 6; d++) {
    if (skip?.(d)) continue;
    const pts = faces[d];
    const [uAx, uS, vAx, vS] = UVMAP[d];
    let uvs = uvOverride?.(d) ?? pts.map((p) => [p[uAx] * uS, p[vAx] * vS]);
    if (stretch) {
      const u0 = Math.min(...uvs.map((t) => t[0])), u1 = Math.max(...uvs.map((t) => t[0])), v0 = Math.min(...uvs.map((t) => t[1])), v1 = Math.max(...uvs.map((t) => t[1]));
      uvs = uvs.map((t) => [(t[0] - u0) / (u1 - u0 || 1), (t[1] - v0) / (v1 - v0 || 1)]);
    }
    quadRaw(bd, pts, uvs, tileFor(d), sk, bl, SHADE[d], r, g, b, flags, false);
  }
}

type ModelEl = [number[], number[], Record<string, number[]>];
const SHELF_MODEL: ModelEl[][] = [
  [[[3, 9, 9], [13, 11, 16], { n: [5, 2, 10, 3], e: [5, 0, 8.5, 1], s: [5, 3, 10, 4], w: [5, 1, 8.5, 2], u: [5, 3.5, 0, 0], d: [5, 3.5, 0, 7] }],
    [[5, 8, 12], [11, 9, 16], { n: [5, 5, 8, 5.5], e: [5, 4, 7, 4.5], s: [5, 5.5, 8, 6], w: [5, 4.5, 7, 5], u: [3, 9, 0, 7], d: [3, 9, 0, 11] }]],
  [[[1, 8, 6], [15, 11, 16], { n: [7, 3, 14, 4.5], e: [7, 0, 12, 1.5], s: [7, 4.5, 14, 6], w: [7, 1.5, 12, 3], u: [7, 5, 0, 0], d: [7, 5, 0, 10] }],
    [[4, 6, 10], [12, 8, 16], { n: [4, 12, 8, 13], e: [4, 10, 7, 11], s: [4, 13, 8, 14], w: [4, 11, 7, 12], u: [4, 13, 0, 10], d: [4, 13, 0, 16] }]],
];
const COCOA_MODEL: ModelEl[][] = [[6, 7, 11, 10, 12, 15, 4, 11, 5], [5, 5, 9, 11, 12, 15, 6, 9, 7], [4, 3, 7, 12, 12, 15, 7, 7, 9]].map(([x0, y0, z0, x1, y1, z1, t, sx, h]) => {
  const side = [sx, 4, 15, 4 + h];
  return [[[x0, y0, z0], [x1, y1, z1], { n: side, e: side, s: side, w: side, u: [0, 0, t, t], d: [0, 0, t, t] }], [[8, 12, 12], [8, 16, 16], { e: [12, 0, 16, 4], w: [16, 0, 12, 4] }]];
});
const ROT_CYCLE = [5, 0, 4, 1], FACE_KEY = ['e', 'w', 'u', 'd', 's', 'n'];
function modelElement(bd: Builder, x: number, y: number, z: number, el: ModelEl, r: number, tile: number, sk: number, bl: number, flags: number): void {
  const [f, t, uv] = el;
  const rot = (px: number, pz: number, n: number): [number, number] => { for (let i = 0; i < n; i++) [px, pz] = [16 - pz, px]; return [px, pz]; };
  const a = rot(f[0], f[2], r), b = rot(t[0], t[2], r);
  const x0 = Math.min(a[0], b[0]) / 16, x1 = Math.max(a[0], b[0]) / 16, z0 = Math.min(a[1], b[1]) / 16, z1 = Math.max(a[1], b[1]) / 16, y0 = f[1] / 16, y1 = t[1] / 16;
  const faces: number[][][] = [
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
  ];
  const lerp = (p: number, q: number, k: number) => (p + (q - p) * k) / 16;
  for (let d = 0; d < 6; d++) {
    const md = d === 2 || d === 3 ? d : ROT_CYCLE[(ROT_CYCLE.indexOf(d) - r + 4) & 3];
    const fu = uv[FACE_KEY[md]];
    if (!fu) continue;
    const uvs = faces[d].map(([px, py, pz]) => {
      const [mx, mz] = rot(px * 16, pz * 16, (4 - r) & 3);
      const kx = (mx - f[0]) / (t[0] - f[0] || 1), kz = (mz - f[2]) / (t[2] - f[2] || 1), ky = (t[1] - py * 16) / (t[1] - f[1] || 1);
      switch (md) {
        case 2: return [lerp(fu[0], fu[2], kx), lerp(fu[1], fu[3], kz)];
        case 3: return [lerp(fu[0], fu[2], kx), lerp(fu[1], fu[3], 1 - kz)];
        case 5: return [lerp(fu[0], fu[2], 1 - kx), lerp(fu[1], fu[3], ky)];
        case 4: return [lerp(fu[0], fu[2], kx), lerp(fu[1], fu[3], ky)];
        case 0: return [lerp(fu[0], fu[2], 1 - kz), lerp(fu[1], fu[3], ky)];
        default: return [lerp(fu[0], fu[2], kz), lerp(fu[1], fu[3], ky)];
      }
    });
    quadRaw(bd, faces[d].map(([px, py, pz]) => [x + px, y + py, z + pz]), uvs, tile, sk, bl, SHADE[d], 255, 255, 255, flags, false);
  }
}
const LITTER_RECTS = [[[0, 0, 8, 8]], [[0, 0, 8, 16]], [[0, 0, 8, 16], [8, 8, 16, 16]], [[0, 0, 16, 16]]];

function special(ctx: MesherContext, code: number, id: number, v: number, x: number, y: number, z: number, rx: number, rz: number, smooth: boolean): void {
  const tiles = ctx.atlas.blockTiles;
  const sp = ctx.atlas.special;
  const sk = sky[ridx(rx, y, rz)] * 17, bl = blk[ridx(rx, y, rz)] * 17;
  const meta = (v >>> 8) & 0xff;
  const tcode = ctx.atlas.tintTable[id * 2];
  let r = 255, g = 255, b = 255;
  if (tcode) { tintAt(x, z, tcode); r = tintOut[0]; g = tintOut[1]; b = tintOut[2]; }
  const cut = builders[1];
  switch (code) {
    case 5: {
      const water = id === B.WATER;
      const bd = water ? builders[2] : builders[0];
      const tile = water ? sp.water : sp.lava;
      if (water) { tintAt(x, z, 0); r = tintOut[0]; g = tintOut[1]; b = tintOut[2]; } else { r = g = b = 255; }
      const wmap = (n: number) => (water && isWaterPlant(n) ? B.WATER : n);
      const above = wmap(y + 1 < H ? bid(region[ridx(rx, y + 1, rz)]) : 0);
      const neigh = (dx: number, dy: number, dz: number) => wmap((y + dy < 0 || y + dy >= H) ? (dy < 0 ? B.STONE : 0) : bid(region[ridx(rx + dx, y + dy, rz + dz)]));
      const lipH = (dx: number, dz: number) => (neigh(dx, -1, dz) === id ? 0 : 0.1);
      const ht = above === id ? 1 : ((v >>> 8) & 8) ? lipH(0, 0) : fluidHeight(v);
      const cellH = (dx: number, dz: number): number => {
        const n = region[ridx(rx + dx, y, rz + dz)];
        const nid = wmap(bid(n));
        if (nid !== id) return OPAQUE[nid] ? -2 : -1;
        if (y + 1 < H && wmap(bid(region[ridx(rx + dx, y + 1, rz + dz)])) === id) return 1;
        if (nid !== (bid(n))) return 0.888;
        return ((n >>> 8) & 8) ? lipH(dx, dz) : fluidHeight(n);
      };
      const corner = (cx: number, cz: number): number => {
        if (ht >= 1) return 1;
        let sum = 0, cnt = 0, drop = false;
        for (let dz = cz - 1; dz <= cz; dz++) for (let dx = cx - 1; dx <= cx; dx++) {
          const hh = dx === 0 && dz === 0 ? ht : cellH(dx, dz);
          if (hh >= 1) return 1;
          if (hh >= 0) { const w = hh >= 0.87 ? 10 : 1; sum += hh * w; cnt += w; }
          else if (hh === -1) { cnt += 1; if (neigh(dx, -1, dz) === id) drop = true; }
        }
        if (drop) return 0;
        return cnt ? sum / cnt : ht;
      };
      const h00 = corner(0, 0), h10 = corner(1, 0), h01 = corner(0, 1), h11 = corner(1, 1);
      let fx = 0, fz = 0;
      {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const hh = cellH(dx, dz);
          if (hh >= 0) { const df = Math.min(ht, 0.89) - Math.min(hh, 0.89); fx += dx * df; fz += dz * df; }
          else if (hh === -1 && neigh(dx, -1, dz) === id) { fx += dx * 0.6; fz += dz * 0.6; }
        }
      }
      let fl = Math.hypot(fx, fz);
      let flowing = fl > 0.02;
      if (water && !flowing && ((v >>> 8) & 15) === 0 && neigh(0, 1, 0) !== id) {
        const ci = currentAt(ctx, x, z);
        if (curGrid[ci] === curGrid[ci]) { fx = curGrid[ci] * 0.35; fz = curGrid[ci + 1] * 0.35; fl = 0.35; flowing = true; }
      }
      const flowTile = water ? sp.waterFlow ?? tile : sp.lavaFlow ?? tile;
      const smoothFlow = water && flowing && ht < 1;
      if (smoothFlow) {
        const cellFlow = (ox: number, oz: number): number => {
          const hc = ox === 0 && oz === 0 ? ht : cellH(ox, oz);
          if (hc < 0 || hc >= 1) return 0;
          let a = 0, c = 0;
          for (const [dx, dz] of D4) {
            const hh = cellH(ox + dx, oz + dz);
            if (hh >= 0) { const df = Math.min(hc, 0.89) - Math.min(hh, 0.89); a += dx * df; c += dz * df; }
            else if (hh === -1 && neigh(ox + dx, -1, oz + dz) === id) { a += dx * 0.6; c += dz * 0.6; }
          }
          flowTmp[0] = a; flowTmp[1] = c;
          if (Math.hypot(a, c) > 0.02) return 1;
          const nv = ox === 0 && oz === 0 ? v : region[ridx(rx + ox, y, rz + oz)];
          return ((nv >>> 8) & 15) === 0 ? 2 : 3;
        };
        for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
          const i = (oz + 1) * 3 + ox + 1;
          flowT[i] = cellFlow(ox, oz);
          flowF[i * 2] = flowT[i] ? flowTmp[0] : 0; flowF[i * 2 + 1] = flowT[i] ? flowTmp[1] : 0;
        }
        for (let k = 0; k < 4; k++) {
          const ccx = k & 1, ccz = k >> 1;
          let ax = 0, az = 0, cnt = 0, src = 0;
          for (let oz = ccz - 1; oz <= ccz; oz++) for (let ox = ccx - 1; ox <= ccx; ox++) {
            const i = (oz + 1) * 3 + ox + 1;
            if (!flowT[i]) continue;
            cnt++; ax += flowF[i * 2]; az += flowF[i * 2 + 1];
            if (flowT[i] === 2) src++;
          }
          if (src && currentLerp(ctx, x + ccx, z + ccz)) { ax += curOut[0] * 0.35 * src; az += curOut[1] * 0.35 * src; }
          if (cnt) { ax /= cnt; az /= cnt; }
          let m = Math.hypot(ax, az);
          if (m < 0.01) { ax = fx / fl * 0.02; az = fz / fl * 0.02; m = 0.02; }
          if (m > 1) { ax /= m; az /= m; }
          cornerFv[k * 2] = Math.round((ax * 0.5 + 0.5) * 255); cornerFv[k * 2 + 1] = Math.round((az * 0.5 + 0.5) * 255);
        }
      }
      let wdep = 0;
      if (water) { for (let k = 1; k <= 12 && y - k >= 0; k++) { if (wmap(bid(region[ridx(rx, y - k, rz)])) !== id) break; wdep = k; } }
      let splash = 0;
      if (water) {
        const fallAt = (dx: number, dy: number, dz: number) => { const nv = region[ridx(rx + dx, y + dy, rz + dz)]; return (bid(nv)) === id && ((nv >>> 8) & 8) !== 0; };
        if ((v >>> 8) & 8) splash = 1;
        if (y + 1 < H) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (fallAt(dx, 1, dz) || (dx | dz) !== 0 && fallAt(dx, 0, dz)) splash = Math.max(splash, dx === 0 && dz === 0 ? 3 : Math.abs(dx) + Math.abs(dz) === 1 ? 3 : 2); }
        if (!splash && y + 2 < H) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (fallAt(dx, 1, dz)) splash = 1;
      }
      const ovw = water ? -(100 + Math.min(15, wdep) + splash * 16) : 0;
      const hOf = (px: number, pz: number) => (px > x ? (pz > z ? h11 : h10) : (pz > z ? h01 : h00));
      const curve = water && ht < 1 && Math.max(h00, h10, h01, h11) - Math.min(h00, h10, h01, h11) > 0.2;
      const ease = (t: number) => t * t * (3 - 2 * t);
      const hAt = (px: number, pz: number) => {
        const u = ease(px - x), w = ease(pz - z);
        return (h00 * (1 - u) + h10 * u) * (1 - w) + (h01 * (1 - u) + h11 * u) * w;
      };
      for (let d = 0; d < 6; d++) {
        const nn = NORMALS[d];
        const nid = neigh(nn[0], nn[1], nn[2]);
        if (nid === id) continue;
        if (OPAQUE[nid] && d !== 2) continue;
        if (d === 2 && OPAQUE[nid] && ht >= 1) continue;
        if (water && nid === B.ICE) continue;
        const nsk = cellSky(rx + nn[0], y + nn[1], rz + nn[2]) * 17, nbl = Math.max(cellBlk(rx + nn[0], y + nn[1], rz + nn[2]), water ? 0 : 15) * 17;
        const y1 = -1;
        const P: number[][][] = [
          [[x + 1, y, z + 1], [x + 1, y, z], [x + 1, y1, z], [x + 1, y1, z + 1]],
          [[x, y, z], [x, y, z + 1], [x, y1, z + 1], [x, y1, z]],
          [[x, y1, z + 1], [x + 1, y1, z + 1], [x + 1, y1, z], [x, y1, z]],
          [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]],
          [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y1, z + 1], [x, y1, z + 1]],
          [[x + 1, y, z], [x, y, z], [x, y1, z], [x + 1, y1, z]],
        ];
        const [uAx, uS, vAx, vS] = UVMAP[d];
        const wave = water && ht < 1 && !flowing ? F_WAVE : 0;
        const flags = (d === 2 ? wave : 0) | (water ? F_TINT | F_WATER : F_EMIT);
        const steps = curve && d !== 3 ? (d === 2 ? CURVE_N * CURVE_N : CURVE_N) : 1;
        for (let st = 0; st < steps; st++) {
          let src = P[d];
          if (steps > 1) {
            const a0 = (d === 2 ? st % CURVE_N : st) / CURVE_N, a1 = a0 + 1 / CURVE_N;
            const b0 = d === 2 ? Math.floor(st / CURVE_N) / CURVE_N : 0, b1 = d === 2 ? b0 + 1 / CURVE_N : 1;
            const ax = d === 2 || d >= 4 ? 0 : 2;
            src = P[d].map((p) => {
              const q = p.slice();
              const c = ax === 0 ? x : z;
              q[ax] = c + (q[ax] - c > 0.5 ? a1 : a0);
              if (d === 2) q[2] = z + (q[2] - z > 0.5 ? b1 : b0);
              return q;
            });
          }
          const pts = src.map((p) => (p[1] === -1 ? [p[0], y + (curve ? hAt(p[0], p[2]) : hOf(p[0], p[2])), p[2]] : p));
          let uvs = pts.map((p) => [p[uAx] * uS, p[vAx] * vS]);
          let ft = tile;
          if (d === 2 && flowing) {
            ft = flowTile;
            const ux = fx / fl, uz = fz / fl, k = 1 / (Math.abs(ux) + Math.abs(uz));
            uvs = pts.map((p) => { const ax = p[0] - x - 0.5, az = p[2] - z - 0.5; return [0.5 + (ax * uz - az * ux) * k, 0.5 - (ax * ux + az * uz) * k]; });
          } else if (d !== 2 && d !== 3) {
            ft = flowTile;
            uvs = pts.map((p) => [d < 2 ? p[2] - z : p[0] - x, y + 1 - p[1]]);
          }
          if (d === 2 && smoothFlow) {
            for (let k = 0; k < 4; k++) {
              const u = pts[k][0] - x, w = pts[k][2] - z;
              const fa = (cornerFv[0] * (1 - u) + cornerFv[2] * u) * (1 - w) + (cornerFv[4] * (1 - u) + cornerFv[6] * u) * w;
              const fb = (cornerFv[1] * (1 - u) + cornerFv[3] * u) * (1 - w) + (cornerFv[5] * (1 - u) + cornerFv[7] * u) * w;
              bd.vert(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1], ft, ovw, nsk, nbl, Math.round(fa), Math.round(fb), r, g, b, flags | F_FLOWV);
            }
          } else for (let k = 0; k < 4; k++) bd.vert(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1], ft, ovw, nsk, nbl, 255, SHADE[d], r, g, b, flags);
          bd.quad(false);
          if (water && d === 2) {
            for (let k = 3; k >= 0; k--) bd.vert(pts[k][0], pts[k][1], pts[k][2], uvs[k][0], uvs[k][1], ft, ovw, nsk, nbl, 255, 128, r, g, b, F_TINT | F_WATER | wave);
            bd.quad(false);
          }
        }
      }
      return;
    }
    case 6: case 7: {
      if ((id === CB.AZALEA || id === CB.FLOWERING_AZALEA) && ctx.atlas.special.azalea_top !== undefined) {
        const sx = ctx.atlas.special, fl = id === CB.FLOWERING_AZALEA;
        modelMesh(fl ? 'azalea_bush_fl' : 'azalea_bush', () => MODELS.azaleaBush, { x: 0, y: 0 }, { top: (fl ? sx.flowering_azalea_top : sx.azalea_top) ?? sx.azalea_top, side: tiles[id * FS], plant: sx.azalea_plant ?? tiles[id * FS] }, x, y, z, sk, bl, 0, 0);
        return;
      }
      let ox = 0, oz = 0;
      if (OFFSET_PLANT[id]) {
        const hh = hash2(x + 7919 * 0, z, (isDoublePlant(id) && meta & DOUBLE_UPPER ? y - 1 : y) * 31 + 17);
        ox = ((hh & 15) / 15 - 0.5) * 0.35; oz = (((hh >> 4) & 15) / 15 - 0.5) * 0.35;
      }
      const vine = id === B.WEEPING_VINES ? -1 : id === B.TWISTING_VINES ? 1 : 0;
      const vineBody = vine !== 0 && (vine < 0 ? (y > 0 && bid(region[ridx(rx, y - 1, rz)]) === id) : (y + 1 < H && bid(region[ridx(rx, y + 1, rz)]) === id));
      const dbl = isDoublePlant(id);
      const tile = id === VB.PALE_HANGING_MOSS && meta & 1 ? sp.pale_hanging_moss_tip ?? tiles[tix(v) * FS + 4] : dbl ? sp[`${DOUBLE_TEX[id]}_${meta & DOUBLE_UPPER ? 'top' : 'bottom'}`] ?? tiles[tix(v) * FS + 4] : id === FB.SWEET_BERRY_BUSH ? sp[`sweet_berry_bush_stage${meta & 3}`] ?? tiles[tix(v) * FS + 4] : vine ? (sp[vineBody ? (vine < 0 ? 'weeping_vines_plant' : 'twisting_vines_plant') : (vine < 0 ? 'weeping_vines' : 'twisting_vines')] ?? tiles[tix(v) * FS + 4]) : code === 7 ? (id === B.NETHER_WART ? sp[`wart${meta & 3}`] : id === 1358 ? sp[`torchflower_crop_stage${Math.min(1, meta & 7)}`] ?? tiles[tix(v) * FS + 4] : id === 1359 ? sp[`pitcher_crop_bottom_stage_${Math.min(4, (meta & 7) + 1)}`] ?? tiles[tix(v) * FS + 4] : CROPS[id] ? sp[`${CROPS[id].tex}${CROPS[id].stages[meta & 7] ?? 0}`] : sp[`wheat${meta & 7}`]) : tiles[tix(v) * FS + 4];
      const flags = (id === B.TALL_GRASS || id === B.FERN || id === FB.TALL_GRASS || id === FB.LARGE_FERN || code === 7 || isWaterPlant(id) ? 4 : 0) | (tcode ? 1 : 0);
      if (isWaterPlant(id)) special(ctx, 5, B.WATER, B.WATER, x, y, z, rx, rz, smooth);
      const bx = x + ox, bz = z + oz;
      if (code === 6) {
        const a = vine ? 0.05 : 0.15, c = 1 - a, top2 = y + (id === B.SUGAR_CANE || vine || (dbl && !(meta & DOUBLE_UPPER)) ? 1 : 0.95);
        quadRaw(cut, [[bx + a, y, bz + a], [bx + c, y, bz + c], [bx + c, top2, bz + c], [bx + a, top2, bz + a]], [[0, 1], [1, 1], [1, 0], [0, 0]], tile, sk, bl, 230, r, g, b, flags, true);
        quadRaw(cut, [[bx + a, y, bz + c], [bx + c, y, bz + a], [bx + c, top2, bz + a], [bx + a, top2, bz + c]], [[0, 1], [1, 1], [1, 0], [0, 0]], tile, sk, bl, 230, r, g, b, flags, true);
        if (id === FB.SUNFLOWER && meta & DOUBLE_UPPER && sp.sunflower_front !== undefined) {
          const hx = bx + 0.62, uvq = [[0, 1], [1, 1], [1, 0], [0, 0]];
          quadRaw(cut, [[hx, y - 0.05, bz + 1], [hx, y - 0.05, bz], [hx + 0.18, y + 0.95, bz], [hx + 0.18, y + 0.95, bz + 1]], uvq, sp.sunflower_front, sk, bl, 255, 255, 255, 255, 0, false);
          quadRaw(cut, [[hx - 0.01, y - 0.05, bz], [hx - 0.01, y - 0.05, bz + 1], [hx + 0.17, y + 0.95, bz + 1], [hx + 0.17, y + 0.95, bz]], uvq, sp.sunflower_back, sk, bl, 215, 255, 255, 255, 0, false);
        }
      } else {
        for (const k of [0.25, 0.75]) {
          quadRaw(cut, [[x + k, y - 1 / 16, z], [x + k, y - 1 / 16, z + 1], [x + k, y + 15 / 16, z + 1], [x + k, y + 15 / 16, z]], [[0, 1], [1, 1], [1, 0], [0, 0]], tile, sk, bl, 220, 255, 255, 255, flags, true);
          quadRaw(cut, [[x, y - 1 / 16, z + k], [x + 1, y - 1 / 16, z + k], [x + 1, y + 15 / 16, z + k], [x, y + 15 / 16, z + k]], [[0, 1], [1, 1], [1, 0], [0, 0]], tile, sk, bl, 220, 255, 255, 255, flags, true);
        }
      }
      return;
    }
    case 21: {
      const uvq = [[0, 1], [1, 1], [1, 0], [0, 0]];
      const x2 = (tile: number, y0: number, y1: number, fl = 0, a = 0.15) => {
        const c = 1 - a;
        quadRaw(cut, [[x + a, y0, z + a], [x + c, y0, z + c], [x + c, y1, z + c], [x + a, y1, z + a]], uvq, tile, sk, bl, 230, 255, 255, 255, fl, true);
        quadRaw(cut, [[x + a, y0, z + c], [x + c, y0, z + a], [x + c, y1, z + a], [x + a, y1, z + c]], uvq, tile, sk, bl, 230, 255, 255, 255, fl, true);
      };
      const flat = (tile: number, yy: number, i = 0) => quadRaw(cut, [[x + i, yy, z + 1 - i], [x + 1 - i, yy, z + 1 - i], [x + 1 - i, yy, z + i], [x + i, yy, z + i]], uvq, tile, sk, bl, 255, 255, 255, 255, 0, true);
      if (id === CB.CAVE_VINES || id === CB.CAVE_VINES_LIT) {
        const lit = id === CB.CAVE_VINES_LIT, nb = y > 0 ? bid(region[ridx(rx, y - 1, rz)]) : 0;
        const body = nb === CB.CAVE_VINES || nb === CB.CAVE_VINES_LIT;
        x2(sp[body ? (lit ? 'cave_vines_plant_lit' : 'cave_vines_plant') : (lit ? 'cave_vines_lit' : 'cave_vines')], y, y + 1, lit ? F_EMIT : 0);
      } else if (id === CB.SPORE_BLOSSOM) {
        flat(sp.spore_blossom, y + 15 / 16);
        flat(sp.spore_blossom_base, y + 1 - 1 / 64, 0.25);
      } else if (id === CB.BIG_DRIPLEAF || id === CB.BIG_DRIPLEAF_STEM) {
        x2(sp.big_dripleaf_stem, y, id === CB.BIG_DRIPLEAF ? y + 14 / 16 : y + 1, 0, 0.3);
        if (id === CB.BIG_DRIPLEAF) {
          const f = meta & 3, tilt = (meta >> DL_TILT_SHIFT) & 3, drop = [0, 0, 0.28, 0.75][tilt];
          const [fx, fz] = FACING_DIRS[f];
          const cs = [[0, 1], [1, 1], [1, 0], [0, 0]].map(([cx2, cz2]) => { const d = (cx2 - 0.5) * fx + (cz2 - 0.5) * fz; return [x + cx2, y + 15 / 16 - (d > 0 ? drop : 0), z + cz2]; });
          quadRaw(cut, cs, uvq, sp.big_dripleaf_top, sk, bl, 255, 255, 255, 255, 0, true);
        }
      } else if (id === CB.SMALL_DRIPLEAF) {
        x2(meta & SMALL_UPPER ? sp.small_dripleaf_side : sp.small_dripleaf_stem_bottom, y, y + 1);
      } else if (id === IB.ICICLE) {
        const dn = (meta & DRIP_DOWN) !== 0, t = Math.min(4, meta & 7), tile = sp[`icicle_${DRIP_THICK[t]}`] ?? tiles[tix(v) * FS + 4];
        const uv = dn ? uvq : [[0, 0], [1, 0], [1, 1], [0, 1]], a = 0.15, c = 1 - a;
        quadRaw(cut, [[x + a, y, z + a], [x + c, y, z + c], [x + c, y + 1, z + c], [x + a, y + 1, z + a]], uv, tile, sk, bl, 230, 255, 255, 255, 0, true);
        quadRaw(cut, [[x + a, y, z + c], [x + c, y, z + a], [x + c, y + 1, z + a], [x + a, y + 1, z + c]], uv, tile, sk, bl, 230, 255, 255, 255, 0, true);
        const ny = dn ? y + 1 : y - 1, nb = ny >= 0 && ny < H ? region[ridx(rx, ny, rz)] : 0;
        if (nb && bid(nb) !== IB.ICICLE && OPAQUE[bid(nb)]) {
          const side = sp.icicle_side, topT = sp.icicle_top, e = 0.01, sv = dn ? uvq : [[0, 0], [1, 0], [1, 1], [0, 1]];
          if (side !== undefined) {
            quadRaw(cut, [[x, y, z + e], [x + 1, y, z + e], [x + 1, y + 1, z + e], [x, y + 1, z + e]], sv, side, sk, bl, 255, 255, 255, 255, 0, true);
            quadRaw(cut, [[x + 1, y, z + 1 - e], [x, y, z + 1 - e], [x, y + 1, z + 1 - e], [x + 1, y + 1, z + 1 - e]], sv, side, sk, bl, 255, 255, 255, 255, 0, true);
            quadRaw(cut, [[x + e, y, z + 1], [x + e, y, z], [x + e, y + 1, z], [x + e, y + 1, z + 1]], sv, side, sk, bl, 255, 255, 255, 255, 0, true);
            quadRaw(cut, [[x + 1 - e, y, z], [x + 1 - e, y, z + 1], [x + 1 - e, y + 1, z + 1], [x + 1 - e, y + 1, z]], sv, side, sk, bl, 255, 255, 255, 255, 0, true);
          }
          if (topT !== undefined) flat(topT, dn ? y + 1 - e : y + e);
        }
      } else if (id === CB.POINTED_DRIPSTONE || id === 1267) {
        const dn = (meta & DRIP_DOWN) !== 0, t = Math.min(4, meta & 7);
        x2(sp[`${id === 1267 ? 'sulfur_spike' : 'pointed_dripstone'}_${dn ? 'down' : 'up'}_${DRIP_THICK[t]}`], y, y + 1, 0, 0.12);
      } else if (id === CB.SCULK_VEIN) {
        flat(sp.sculk_vein, y + 1 / 64);
      } else if (isStem(id) || isAttachedStem(id)) {
        const tl = tiles[tix(v) * FS + 2], y0 = y - 1 / 16;
        if (isStem(id)) {
          const age = meta & 7, h = (age + 1) / 8, uvs = [[0, 1], [1, 1], [1, 1 - h], [0, 1 - h]], a = 0.15, c = 0.85;
          quadRaw(cut, [[x + a, y0, z + a], [x + c, y0, z + c], [x + c, y0 + h, z + c], [x + a, y0 + h, z + a]], uvs, tl, sk, bl, 230, age * 32, 255 - age * 8, age * 4, F_TINT, true);
          quadRaw(cut, [[x + a, y0, z + c], [x + c, y0, z + a], [x + c, y0 + h, z + a], [x + a, y0 + h, z + c]], uvs, tl, sk, bl, 230, age * 32, 255 - age * 8, age * 4, F_TINT, true);
        } else {
          const [dx, dz] = FACING_DIRS[meta & 3], h = 10 / 16, uvs = [[0, 1], [1, 1], [1, 1 - h], [0, 1 - h]];
          const pa = dx ? [x + (dx > 0 ? 1 : 0), z + 0.5] : [x + 0.5, z + (dz > 0 ? 1 : 0)], pb = dx ? [x + (dx > 0 ? 0 : 1), z + 0.5] : [x + 0.5, z + (dz > 0 ? 0 : 1)];
          quadRaw(cut, [[pa[0], y0, pa[1]], [pb[0], y0, pb[1]], [pb[0], y0 + h, pb[1]], [pa[0], y0 + h, pa[1]]], uvs, tl, sk, bl, 230, 224, 199, 28, F_TINT, true);
        }
      } else if (id === OB.COCOA) {
        const age = Math.min(2, (meta >> COCOA_AGE) & 3), tl = sp[`cocoa_stage${age}`] ?? tiles[tix(v) * FS];
        for (const el of COCOA_MODEL[age]) modelElement(cut, x, y, z, el, ((meta & 3) + 2) & 3, tl, sk, bl, 0);
      } else if (isBulbId(id)) {
        const lit = !(meta & BULB_UNLIT), key = `${['', 'exposed_', 'weathered_', 'oxidized_'][COPPER_INFO.get(id)?.s ?? 0]}copper_bulb${lit ? '_lit' : ''}${meta & BULB_POWERED ? '_powered' : ''}`;
        const tl = sp[key] ?? tiles[tix(v) * FS];
        const nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        boxFaces(cut, x, y, z, x + 1, y + 1, z + 1, () => tl, sk, bl, 255, 255, 255, (d) => { const [dx, dy, dz] = nb[d], yy = y + dy; return yy >= 0 && yy < H && OPAQUE[bid(region[ridx(rx + dx, yy, rz + dz)])] === 1; }, () => null, lit ? F_EMIT : 0);
      } else if (isCoralFan(id)) {
        const tl = tiles[tix(v) * FS + 2], m = meta & FAN_WALL, uvs = [[0, 1], [1, 1], [1, 0], [0, 0]];
        const P = (lx: number, ly: number, lz: number, r: number): number[] => { for (let i = 0; i < r; i++) [lx, lz] = [1 - lz, lx]; return [x + lx, y + ly, z + lz]; };
        if (!m) {
          for (let r = 0; r < 4; r++) quadRaw(cut, [P(0, 0, 0.5, r), P(1, 0, 0.5, r), P(1, 0.5, 1, r), P(0, 0.5, 1, r)], uvs, tl, sk, bl, 230, 255, 255, 255, 0, true);
        } else {
          const r = [2, 3, 0, 1][(m - 1) & 3];
          quadRaw(cut, [P(0, 0.25, 1, r), P(1, 0.25, 1, r), P(1, 0.85, 0.35, r), P(0, 0.85, 0.35, r)], uvs, tl, sk, bl, 230, 255, 255, 255, 0, true);
          quadRaw(cut, [P(0, 0.25, 1, r), P(1, 0.25, 1, r), P(1, 0.45, 0.1, r), P(0, 0.45, 0.1, r)], uvs, tl, sk, bl, 230, 255, 255, 255, 0, true);
        }
      } else if (id === OB.FIREFLY_BUSH) {
        x2(tiles[tix(v) * FS + 2], y, y + 1);
        if (sp.firefly_bush_emissive !== undefined) x2(sp.firefly_bush_emissive, y, y + 1, F_EMIT);
      } else if (id === PB.LEAF_LITTER || isFlowerbed(id)) {
        const rot = (meta >> 2) & 3, tl = tiles[tix(v) * FS + 2], yy = y + (id === PB.LEAF_LITTER ? 0.25 : 2.5) / 16;
        const rp = (px: number, pz: number): number[] => { for (let i = 0; i < rot; i++) [px, pz] = [16 - pz, px]; return [x + px / 16, yy, z + pz / 16]; };
        for (const [u0, v0, u1, v1] of LITTER_RECTS[meta & 3]) {
          quadRaw(cut, [rp(u0, v1), rp(u1, v1), rp(u1, v0), rp(u0, v0)], [[u0 / 16, v1 / 16], [u1 / 16, v1 / 16], [u1 / 16, v0 / 16], [u0 / 16, v0 / 16]], tl, sk, bl, 255, r, g, b, tcode ? F_TINT : 0, true);
        }
      } else if (id === PB.SHELF_MUSHROOM) {
        const big = (meta & SHELF_GROWN) !== 0, tl = sp[big ? 'shelf_mushroom_stage1' : 'shelf_mushroom_stage0'] ?? tiles[tix(v) * FS];
        for (const el of SHELF_MODEL[big ? 1 : 0]) modelElement(cut, x, y, z, el, ((meta & 3) + 2) & 3, tl, sk, bl, 0);
      }
      return;
    }
    case 13: { redstoneMesh(ctx, id, v, x, y, z, sk, bl); return; }
    case 17: {
      const tile = tiles[id * FS + 4];
      const uvq = [[0, 1], [1, 1], [1, 0], [0, 0]];
      if ((v >>> 8) & 1) quadRaw(cut, [[x + 0.5, y, z], [x + 0.5, y, z + 1], [x + 0.5, y + 1, z + 1], [x + 0.5, y + 1, z]], uvq, tile, sk, 255, 255, 255, 255, 255, F_EMIT, true);
      else quadRaw(cut, [[x, y, z + 0.5], [x + 1, y, z + 0.5], [x + 1, y + 1, z + 0.5], [x, y + 1, z + 0.5]], uvq, tile, sk, 255, 255, 255, 255, 255, F_EMIT, true);
      return;
    }
    case 18: {
      const tile = tiles[id * FS + 4];
      const uvq = [[0, 1], [1, 1], [1, 0], [0, 0]];
      const e = 0.02, H = 1.35, t = 0.28;
      const q = (p: number[][]) => quadRaw(cut, p, uvq, tile, sk, 255, 255, 255, 255, 255, F_EMIT, true);
      q([[x, y, z + e], [x + 1, y, z + e], [x + 1, y + H, z + e], [x, y + H, z + e]]);
      q([[x, y, z + 1 - e], [x + 1, y, z + 1 - e], [x + 1, y + H, z + 1 - e], [x, y + H, z + 1 - e]]);
      q([[x + e, y, z], [x + e, y, z + 1], [x + e, y + H, z + 1], [x + e, y + H, z]]);
      q([[x + 1 - e, y, z], [x + 1 - e, y, z + 1], [x + 1 - e, y + H, z + 1], [x + 1 - e, y + H, z]]);
      q([[x, y, z + t], [x + 1, y, z + t], [x + 1, y + H, z + 1 - t], [x, y + H, z + 1 - t]]);
      q([[x, y, z + 1 - t], [x + 1, y, z + 1 - t], [x + 1, y + H, z + t], [x, y + H, z + t]]);
      q([[x + t, y, z], [x + t, y, z + 1], [x + 1 - t, y + H, z + 1], [x + 1 - t, y + H, z]]);
      q([[x + 1 - t, y, z], [x + 1 - t, y, z + 1], [x + t, y + H, z + 1], [x + t, y + H, z]]);
      return;
    }
    case 20: case 22: {
      const at = (yy: number) => (dx: number, dz: number) => (yy >= H ? 0 : region[ridx(rx + dx, yy, rz + dz)]);
      const mask = connMask(id, at(y));
      const post = code === 22 ? wallPost(mask, at(y + 1)(0, 0), () => connMask(bid(at(y + 1)(0, 0)), at(y + 1))) : true;
      const tl = ctx.atlas.blockTiles;
      for (const bx of connVisual(id, mask, post)) boxFaces(builders[0], x + bx[0], y + bx[1], z + bx[2], x + bx[3], y + bx[4], z + bx[5], (d) => tl[id * FS + d], sk, bl, 255, 255, 255);
      return;
    }
    case 23: {
      const m = (v >>> 8) & 0xff, [fx] = FACING_DIRS[m & 3];
      const nb = (dx: number, dz: number) => isWall(bid(region[ridx(rx + dx, y, rz + dz)]));
      const low = fx === 0 ? nb(1, 0) || nb(-1, 0) : nb(0, 1) || nb(0, -1);
      const tl = ctx.atlas.blockTiles;
      for (const bx of gateVisual(m, low)) boxFaces(builders[0], x + bx[0], y + bx[1], z + bx[2], x + bx[3], y + bx[4], z + bx[5], (d) => tl[id * FS + d], sk, bl, 255, 255, 255);
      return;
    }
    case 19: {
      const tile = tiles[id * FS + 4];
      const stained = isStainedPane(id);
      const bd = stained ? builders[2] : cut;
      const edge = id === B.IRON_BARS ? tile : (stained ? sp[`${COLORS[id - STAINED_PANE_BASE]}_stained_glass_pane_top`] : sp.glass_pane_top) ?? tile;
      let mask = connMask(id, (dx, dz) => region[ridx(rx + dx, y, rz + dz)]);
      if (!mask) mask = 15;
      for (const bx of connVisual(id, mask)) {
        const X0 = x + bx[0], Y0 = y + bx[1], Z0 = z + bx[2], X1 = x + bx[3], Y1 = y + bx[4], Z1 = z + bx[5];
        const longX = bx[3] - bx[0] > bx[5] - bx[2] + 1e-6, longZ = bx[5] - bx[2] > bx[3] - bx[0] + 1e-6;
        const pts = paneFacePts(X0, Y0, Z0, X1, Y1, Z1);
        for (let d = 0; d < 6; d++) {
          const broad = longX ? d === 4 || d === 5 : longZ ? d === 0 || d === 1 : d !== 2 && d !== 3;
          const fp = pts[d];
          if (broad) {
            const [uAx, uS, vAx, vS] = UVMAP[d];
            quadRaw(bd, fp, fp.map((q) => [q[uAx] * uS, q[vAx] * vS]), tile, sk, bl, SHADE[d], 255, 255, 255, 0, false);
            continue;
          }
          const ta = longZ ? 0 : 2, t0 = longZ ? X0 : Z0, t1 = longZ ? X1 : Z1;
          const la = d === 2 || d === 3 ? (longZ ? 2 : 0) : 1;
          const uv = fp.map((q) => [(7 + 2 * ((q[ta] - t0) / (t1 - t0 || 1))) / 16, la === 1 ? 1 - (q[1] - y) : q[la] - (la === 0 ? x : z)]);
          quadRaw(bd, fp, uv, edge, sk, bl, SHADE[d], 255, 255, 255, 0, false);
        }
      }
      return;
    }
    case 15: {
      const m = v >>> 8, shape = m & 15;
      const alt = id === B.RAIL ? shape >= 6 : !!(m & 16);
      const tile = ctx.atlas.blockTiles[id * FS + (alt ? 3 : 2)];
      const k = shape === 1 || shape === 2 || shape === 3 ? 1 : shape >= 6 ? shape - 6 : 0;
      const hgt = (fx: number, fz: number) => y + 1 / 16 + (shape === 2 ? fx : shape === 3 ? 1 - fx : shape === 4 ? 1 - fz : shape === 5 ? fz : 0);
      const uv = (fx: number, fz: number) => (k === 1 ? [fz, 1 - fx] : k === 2 ? [1 - fx, 1 - fz] : k === 3 ? [1 - fz, fx] : [fx, fz]);
      const corners: [number, number][] = [[0, 1], [1, 1], [1, 0], [0, 0]];
      quadRaw(builders[1], corners.map(([fx, fz]) => [x + fx, hgt(fx, fz), z + fz]), corners.map(([fx, fz]) => uv(fx, fz)), tile, sk, bl, 255, 255, 255, 255, 0, true);
      return;
    }
    case 16: {
      const tl = ctx.atlas.blockTiles;
      const TE = LIGHT_EMIT[id] > 0 ? F_EMIT : 0;
      if (isBed(id)) {
        const sp = ctx.atlas.special, f = meta & 3, head = (meta & BED_HEAD) !== 0, c = bedColor(id), part = head ? 'head' : 'foot';
        const tex = { up: sp[`${c}_bed_${part}_up`], east: sp[`${c}_bed_${part}_east`], west: sp[`${c}_bed_${part}_west`], south: sp[`${c}_bed_foot_south`], north: sp.bed_head_north, down: sp.bed_down };
        modelMesh(head ? 'bed_head' : 'bed_foot', () => (head ? MODELS.bedHead : MODELS.bedFoot), { x: 0, y: [180, 270, 0, 90][f] }, tex, x, y, z, sk, bl, f, 0);
        break;
      }
      if (id >= TB.SEA_PICKLE && id <= TB.SEA_PICKLE_4) {
        const n = id - TB.SEA_PICKLE + 1;
        special(ctx, 5, B.WATER, B.WATER, x, y, z, rx, rz, smooth);
        modelMesh(`sea_pickle${n}`, () => MODELS.seaPickle(n), { x: 0, y: 0 }, { t: tl[id * FS] }, x, y, z, sk, bl, 0, F_EMIT);
        break;
      }
      if (id === TB.TURTLE_EGG) {
        const n = (meta & 3) + 1, st = (meta >> 2) & 3, sx = ctx.atlas.special;
        const tex = st === 0 ? tl[id * FS] : sx[st === 1 ? 'turtle_egg_slightly_cracked' : 'turtle_egg_very_cracked'] ?? tl[id * FS];
        modelMesh(`turtle_egg${n}`, () => MODELS.turtleEgg(n), { x: 0, y: 0 }, { t: tex }, x, y, z, sk, bl, 0, 0);
        break;
      }
      if (id === B.LECTERN) {
        modelMesh('lectern', () => MODELS.lectern, { x: 0, y: (meta & 3) * 90 }, { sides: tl[id * FS], top: tl[id * FS + 2], base: tl[id * FS + 3], front: tl[id * FS + 5], bottom: tl[B.OAK_PLANKS * FS] }, x, y, z, sk, bl, meta & 3, TE);
        break;
      }
      if (id === B.BREWING_STAND) {
        const m = meta & 7;
        modelMesh(`brewing_stand${m}`, () => MODELS.brewingStand(m), { x: 0, y: 0 }, { stand: tl[id * FS], base: tl[id * FS + 2] }, x, y, z, sk, bl, 0, TE);
        break;
      }
      if (id === FLOWER_POT) {
        const pl = pottedPlant(meta), sx = ctx.atlas.special;
        const kind = !pl ? 'empty' : pl.model === 'tinted' || pl.model === 'emissive' ? 'cross' : pl.model === 'flowering_azalea' ? 'azalea' : pl.model;
        const tex: Record<string, number> = { pot: sx.flower_pot ?? tl[id * FS], dirt: tl[B.DIRT * FS] };
        let rgb: [number, number, number] = [255, 255, 255];
        if (pl) {
          tex.plant = (pl.tex ? sx[pl.tex] : undefined) ?? tl[pl.id * FS + 4];
          if (pl.model === 'cactus') { tex.cactus = tl[B.CACTUS * FS]; tex.top = tl[B.CACTUS * FS + 2]; }
          if (pl.model === 'bamboo') { tex.stalk = sx.bamboo_stalk ?? tl[WB.BAMBOO * FS]; tex.leaf = sx.bamboo_singleleaf ?? sx.bamboo_small_leaves ?? tl[WB.BAMBOO * FS]; }
          if (pl.model === 'azalea' || pl.model === 'flowering_azalea') {
            const fl = pl.model === 'flowering_azalea' ? 'flowering_' : '';
            tex.plant = sx[`potted_${fl}azalea_bush_plant`] ?? sx.azalea_plant ?? tl[pl.id * FS + 4];
            tex.side = sx[`potted_${fl}azalea_bush_side`] ?? tl[pl.id * FS];
            tex.top = sx[`potted_${fl}azalea_bush_top`] ?? sx[`${fl}azalea_top`] ?? tl[pl.id * FS];
          }
          if (pl.model === 'tinted') { tintAt(x, z, ctx.atlas.tintTable[B.FERN * 2] || 1); rgb = [tintOut[0], tintOut[1], tintOut[2]]; }
        }
        modelMesh(`pot_${kind}`, () => MODELS.pottedPlant(kind), { x: 0, y: 0 }, tex, x, y, z, sk, bl, 0, 0, rgb);
        if (pl?.model === 'emissive' && sx.open_eyeblossom_emissive !== undefined) modelMesh('pot_glow', () => MODELS.potGlow, { x: 0, y: 0 }, { emit: sx.open_eyeblossom_emissive }, x, y, z, sk, bl, 0, F_EMIT);
        break;
      }
      if (isShelf(id)) {
        const pw = (meta & SHELF_POWERED) !== 0, ch = (meta >> SHELF_CHAIN_SHIFT) & 3;
        const panel = !pw ? 'unpowered' : (['unconnected', 'left', 'center', 'right'] as const)[ch];
        modelMesh(`shelf_${panel}`, () => MODELS.shelf(panel), { x: 0, y: (meta & 3) * 90 }, { t: tl[id * FS] }, x, y, z, sk, bl, meta & 3, 0);
        break;
      }
      if (id === TB.CONDUIT) {
        modelMesh('conduit', () => MODELS.conduit, { x: 0, y: 0 }, { t: tl[id * FS] }, x, y, z, sk, bl, 0, F_EMIT);
        break;
      }
      if (id === B.LANTERN || id === CB.SOUL_LANTERN) {
        const hang = !!(meta & LANTERN_HANGING);
        modelMesh(hang ? 'lantern_hanging' : 'lantern', () => (hang ? MODELS.lanternHanging : MODELS.lantern), { x: 0, y: 0 }, { lantern: tl[id * FS] }, x, y, z, sk, bl, 0, F_EMIT);
        break;
      }
      if (id === CB.END_ROD || id === CB.END_PORTAL_FRAME || id === CB.END_PORTAL || id === CB.CHORUS_FLOWER) {
        const o = builders[0], q = 1 / 16, t0 = tl[id * FS], up = tl[id * FS + 2], dn = tl[id * FS + 3];
        const sideUV = (u0: number, v0: number, u1: number, v1: number) => [[u0 * q, v1 * q], [u1 * q, v1 * q], [u1 * q, v0 * q], [u0 * q, v0 * q]];
        const flatUV = (u0: number, v0: number, u1: number, v1: number) => [[u0 * q, v1 * q], [u1 * q, v1 * q], [u1 * q, v0 * q], [u0 * q, v0 * q]];
        if (id === CB.END_ROD) {
          boxFaces(o, x + 6 * q, y, z + 6 * q, x + 10 * q, y + q, z + 10 * q, () => t0, sk, bl, 255, 255, 255, undefined, (d) => d === 2 || d === 3 ? flatUV(2, 2, 6, 6) : sideUV(2, 6, 6, 7), F_EMIT);
          boxFaces(o, x + 7 * q, y + q, z + 7 * q, x + 9 * q, y + 1, z + 9 * q, () => t0, sk, bl, 255, 255, 255, (d) => d === 3, (d) => d === 2 ? flatUV(2, 0, 4, 2) : sideUV(0, 0, 2, 15), F_EMIT);
        } else if (id === CB.END_PORTAL) {
          const fy = y + 12 * q, c = [[x, fy, z + 1], [x + 1, fy, z + 1], [x + 1, fy, z], [x, fy, z]];
          quadRaw(o, c, [[0, 1], [1, 1], [1, 0], [0, 0]], sp.end_portal ?? t0, sk, 255, 255, 255, 255, 255, F_EMIT, true);
        } else if (id === CB.CHORUS_FLOWER) {
          const tile = ((v >>> 8) & 7) >= CHORUS_DEAD ? sp.chorus_flower_dead ?? t0 : t0;
          for (const bx of customBoxes(v)!) boxFaces(o, x + bx[0], y + bx[1], z + bx[2], x + bx[3], y + bx[4], z + bx[5], () => tile, sk, bl, 255, 255, 255);
        } else {
          const side = t0;
          boxFaces(o, x, y, z, x + 1, y + 13 * q, z + 1, (d) => d === 2 ? up : d === 3 ? dn : side, sk, bl, 255, 255, 255, undefined);
          if ((v >>> 8) & FRAME_EYE) { const eye = sp.end_portal_frame_eye ?? up; boxFaces(o, x + 4 * q, y + 13 * q, z + 4 * q, x + 12 * q, y + 1, z + 12 * q, () => eye, sk, bl, 255, 255, 255, (d) => d === 3, (d) => d === 2 ? flatUV(4, 4, 12, 12) : sideUV(4, 0, 12, 3)); }
        }
        return;
      }
      if (id === CB.CAMPFIRE || id === CB.SOUL_CAMPFIRE) {
        const o = builders[0], q = 1 / 16, log = tl[id * FS], soul = id === CB.SOUL_CAMPFIRE, lit = (meta & CAMPFIRE_LIT) !== 0;
        const litTop = lit ? (soul ? sp.soul_campfire_log_lit : sp.campfire_log_lit) ?? log : log;
        const swap = (meta & 1) === 1;
        const uv = (u0: number, v0: number, u1: number, v1: number) => [[u0 * q, v1 * q], [u1 * q, v1 * q], [u1 * q, v0 * q], [u0 * q, v0 * q]];
        const rot = (a: number[][]) => [a[1], a[2], a[3], a[0]];
        const logBox = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, alongZ: boolean, base = false) => {
          if (swap) { [x0, z0, x1, z1] = [z0, x0, z1, x1]; alongZ = !alongZ; }
          boxFaces(o, x + x0 * q, y + y0 * q, z + z0 * q, x + x1 * q, y + y1 * q, z + z1 * q, (d) => d === 2 && !base ? litTop : log, sk, bl, 255, 255, 255, undefined, (d) => {
            if (base) return d === 2 || d === 3 ? (alongZ ? rot(uv(0, 8, 16, 14)) : uv(0, 8, 16, 14)) : uv(0, 8, 16, 9);
            const long = alongZ ? d === 0 || d === 1 : d === 4 || d === 5;
            if (d === 2 || d === 3) return alongZ ? rot(uv(0, 0, 16, 4)) : uv(0, 0, 16, 4);
            return long ? uv(0, 0, 16, 4) : uv(0, 4, 4, 8);
          });
        };
        logBox(1, 0, 0, 5, 4, 16, true); logBox(11, 0, 0, 15, 4, 16, true); logBox(0, 3, 1, 16, 7, 5, false); logBox(0, 3, 11, 16, 7, 15, false);
        logBox(5, 0, 0, 11, 1, 16, true, true);
        if (lit) {
          const ft = (soul ? sp.soul_campfire_fire : sp.campfire_fire) ?? log, a = 0.15, b2 = 0.85, uvf = [[0, 1], [1, 1], [1, 0], [0, 0]];
          quadRaw(builders[1], [[x + a, y, z + a], [x + b2, y, z + b2], [x + b2, y + 1, z + b2], [x + a, y + 1, z + a]], uvf, ft, sk, 255, 255, 255, 255, 255, F_EMIT, true);
          quadRaw(builders[1], [[x + a, y, z + b2], [x + b2, y, z + a], [x + b2, y + 1, z + a], [x + a, y + 1, z + b2]], uvf, ft, sk, 255, 255, 255, 255, 255, F_EMIT, true);
        }
        return;
      }
      if (id === CB.DRAGON_HEAD) {
        const f = meta & 3, q = 1 / 16, fb = tl[id * FS];
        for (const pt of DRAGON_HEAD_PARTS) {
          const b = headBox(pt.b, f);
          boxFaces(builders[0], x + b[0] * q, y + b[1] * q, z + b[2] * q, x + b[3] * q, y + b[4] * q, z + b[5] * q, (d) => sp[headTileKey(pt.n, headLocalFace(d, f))] ?? fb, sk, bl, 255, 255, 255, undefined, undefined, 0, true);
        }
        return;
      }
      if (id === CB.RESPAWN_ANCHOR) {
        const c = Math.min(4, meta & 7), side = c ? sp[`respawn_anchor_side${c}`] ?? tl[id * FS] : tl[id * FS], top = c ? sp.respawn_anchor_top ?? tl[id * FS + 2] : tl[id * FS + 2], bot = tl[id * FS + 3];
        boxFaces(builders[0], x, y, z, x + 1, y + 1, z + 1, (d) => d === 2 ? top : d === 3 ? bot : side, sk, bl, 255, 255, 255, undefined, undefined, c ? F_EMIT : 0);
        return;
      }
      if (id === B.CAULDRON) {
        const side = tl[id * FS], top = tl[id * FS + 2], bot = tl[id * FS + 3], inner = sp.cauldron_inner ?? side, o = builders[0], q = 1 / 16;
        const bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, inside: number) => boxFaces(o, x + x0 * q, y + y0 * q, z + z0 * q, x + x1 * q, y + y1 * q, z + z1 * q, (d) => d === 2 ? top : d === 3 ? bot : d === inside ? inner : side, sk, bl, 255, 255, 255);
        bx(0, 3, 0, 2, 16, 16, 0); bx(14, 3, 0, 16, 16, 16, 1); bx(2, 3, 0, 14, 16, 2, 4); bx(2, 3, 14, 14, 16, 16, 5);
        boxFaces(o, x + 2 * q, y + 3 * q, z + 2 * q, x + 14 * q, y + 4 * q, z + 14 * q, (d) => d === 3 ? bot : inner, sk, bl, 255, 255, 255, (d) => d !== 2 && d !== 3);
        for (const l of [[0, 0, 0, 4, 3, 2], [0, 0, 2, 2, 3, 4], [12, 0, 0, 16, 3, 2], [14, 0, 2, 16, 3, 4], [0, 0, 14, 4, 3, 16], [0, 0, 12, 2, 3, 14], [12, 0, 14, 16, 3, 16], [14, 0, 12, 16, 3, 14]]) bx(l[0], l[1], l[2], l[3], l[4], l[5], -1);
        const lava = !!(meta & 4), lvl = lava ? 3 : meta & 3;
        if (lvl) {
          const fy = y + (lava ? 15 : 6 + lvl * 3) * q, c = [[x + 2 * q, fy, z + 14 * q], [x + 14 * q, fy, z + 14 * q], [x + 14 * q, fy, z + 2 * q], [x + 2 * q, fy, z + 2 * q]], uvq = [[2 * q, 14 * q], [14 * q, 14 * q], [14 * q, 2 * q], [2 * q, 2 * q]];
          if (lava) quadRaw(o, c, uvq, sp.lava, sk, 255, 255, 255, 255, 255, F_EMIT, false);
          else { tintAt(x, z, 0); quadRaw(builders[2], c, uvq, sp.water, sk, bl, 255, tintOut[0], tintOut[1], tintOut[2], F_TINT | F_WATER, false); }
        }
        return;
      }
      if (id === 1347) {
        const q = 1 / 16, thick = (meta & 4) !== 0, a = thick ? 6.5 : 7, b2 = thick ? 9.5 : 9, w = b2 - a, stalk = tl[id * FS];
        const side = [[0, 16 * q], [w * q, 16 * q], [w * q, 0], [0, 0]], top = [[13 * q, w * q], [(13 + w) * q, w * q], [(13 + w) * q, 0], [13 * q, 0]], bot = [[13 * q, (4 + w) * q], [(13 + w) * q, (4 + w) * q], [(13 + w) * q, 4 * q], [13 * q, 4 * q]];
        const above = y + 1 < H && bid(region[ridx(rx, y + 1, rz)]) === id, below = y > 0 && bid(region[ridx(rx, y - 1, rz)]) === id;
        boxFaces(builders[1], x + a * q, y, z + a * q, x + b2 * q, y + 1, z + b2 * q, () => stalk, sk, bl, 255, 255, 255, (d) => (d === 2 && above) || (d === 3 && below), (d) => d === 2 ? top : d === 3 ? bot : side);
        const lv = meta & 3;
        if (lv) {
          const lt = sp[lv === 2 ? 'bamboo_large_leaves' : 'bamboo_small_leaves'] ?? stalk, uvf = [[0, 1], [1, 1], [1, 0], [0, 0]], e0 = 0.8 * q, e1 = 15.2 * q;
          quadRaw(builders[1], [[x + e0, y, z + 0.5], [x + e1, y, z + 0.5], [x + e1, y + 1, z + 0.5], [x + e0, y + 1, z + 0.5]], uvf, lt, sk, bl, 255, 255, 255, 255, 0, true);
          quadRaw(builders[1], [[x + 0.5, y, z + e1], [x + 0.5, y, z + e0], [x + 0.5, y + 1, z + e0], [x + 0.5, y + 1, z + e1]], uvf, lt, sk, bl, 255, 255, 255, 255, 0, true);
        }
        return;
      }
      if (id === 1355) {
        const q = 1 / 16, side = tl[id * FS], top = tl[id * FS + 2], bot = tl[id * FS + 3], o = builders[1], low = (meta & 8) !== 0;
        const posts = [[0, 0], [0, 14], [14, 14], [14, 0]];
        for (const [px0, pz0] of posts) boxFaces(o, x + px0 * q, y, z + pz0 * q, x + (px0 + 2) * q, y + 1, z + (pz0 + 2) * q, (d) => d === 3 ? bot : side, sk, bl, 255, 255, 255, (d) => d === 2);
        const beams = (y0: number) => {
          boxFaces(o, x + 2 * q, y + y0 * q, z, x + 14 * q, y + (y0 + 2) * q, z + 2 * q, () => side, sk, bl, 255, 255, 255, (d) => d < 2 || d === 2);
          boxFaces(o, x + 2 * q, y + y0 * q, z + 14 * q, x + 14 * q, y + (y0 + 2) * q, z + 1, () => side, sk, bl, 255, 255, 255, (d) => d < 2 || d === 2);
          boxFaces(o, x, y + y0 * q, z + 2 * q, x + 2 * q, y + (y0 + 2) * q, z + 14 * q, () => side, sk, bl, 255, 255, 255, (d) => d >= 4 || d === 2);
          boxFaces(o, x + 14 * q, y + y0 * q, z + 2 * q, x + 1, y + (y0 + 2) * q, z + 14 * q, () => side, sk, bl, 255, 255, 255, (d) => d >= 4 || d === 2);
        };
        beams(14);
        if (low) beams(0);
        const uvf = [[0, 1], [1, 1], [1, 0], [0, 0]];
        quadRaw(o, [[x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z], [x, y + 1, z]], uvf, top, sk, bl, 255, 255, 255, 255, 0, true);
        return;
      }
      if (id === 1361) {
        const q = 1 / 16, st = ['not_cracked', 'slightly_cracked', 'very_cracked'][Math.min(2, meta & 3)], base = tl[id * FS];
        const t = (k: string) => ctx.atlas.special[`sniffer_egg_${st}_${k}`] ?? base;
        const keys = ['east', 'west', 'top', 'bottom', 'south', 'north'];
        const uv = (u1: number, v1: number) => [[0, v1 * q], [u1 * q, v1 * q], [u1 * q, 0], [0, 0]];
        boxFaces(builders[0], x + q, y, z + 2 * q, x + 15 * q, y + 1, z + 14 * q, (d) => t(keys[d]), sk, bl, 255, 255, 255, undefined, (d) => d < 2 ? uv(12, 16) : d < 4 ? uv(14, 12) : uv(14, 16));
        return;
      }
      if ((id >= EB.SMALL_AMETHYST_BUD && id <= EB.AMETHYST_CLUSTER) || id === IB.ICE_CRYSTAL) {
        const f = meta & 7, t = tl[id * FS], up = BUD_AXES[f], [ax, bx2] = BUD_SIDE[f];
        const c0 = [x + 0.5 - up[0] * 0.5, y + 0.5 - up[1] * 0.5, z + 0.5 - up[2] * 0.5];
        const at = (u: number, h: number, a: number[]) => [c0[0] + a[0] * u + up[0] * h, c0[1] + a[1] * u + up[1] * h, c0[2] + a[2] * u + up[2] * h];
        const uvf = [[0, 1], [1, 1], [1, 0], [0, 0]], r = Math.SQRT1_2 * 0.5;
        for (const dir of [[ax[0] + bx2[0], ax[1] + bx2[1], ax[2] + bx2[2]], [ax[0] - bx2[0], ax[1] - bx2[1], ax[2] - bx2[2]]]) {
          const a = dir.map((n) => n * r * 1.414);
          quadRaw(builders[1], [at(-1, 0, a), at(1, 0, a), at(1, 1, a), at(-1, 1, a)], uvf, t, sk, bl, 255, 255, 255, 255, 0, true);
        }
        return;
      }
      if (id === EB.LIGHTNING_ROD) {
        const f = meta & 7, q = 1 / 16, t = meta & 8 ? sp.lightning_rod_on ?? tl[id * FS] : tl[id * FS];
        const axis = f >> 1, uv = (u0: number, v0: number, u1: number, v1: number) => [[u0 * q, v1 * q], [u1 * q, v1 * q], [u1 * q, v0 * q], [u0 * q, v0 * q]];
        const end = (d: number) => (d >> 1) === axis;
        const pole = orientBox([7 * q, 0, 7 * q, 9 * q, 12 * q, 9 * q], f), head = orientBox([6 * q, 12 * q, 6 * q, 10 * q, 1, 10 * q], f);
        const TE = meta & 8 ? F_EMIT : 0;
        boxFaces(builders[1], x + pole[0], y + pole[1], z + pole[2], x + pole[3], y + pole[4], z + pole[5], () => t, sk, bl, 255, 255, 255, undefined, (d) => end(d) ? uv(0, 4, 2, 6) : uv(0, 4, 2, 16), TE);
        boxFaces(builders[1], x + head[0], y + head[1], z + head[2], x + head[3], y + head[4], z + head[5], () => t, sk, bl, 255, 255, 255, undefined, () => uv(0, 0, 4, 4), TE);
        return;
      }
      if (id >= 1364 && id < 1398) {
        const q = 1 / 16, cake = id >= 1381, lit = (meta & 4) !== 0, n = cake ? 1 : (meta & 3) + 1;
        const ci = cake ? id - 1381 : id - 1364, name = `${ci ? COLORS[ci - 1] + '_' : ''}candle`;
        const ct = lit ? sp[`${name}_lit`] ?? ctx.atlas.blockTiles[(1364 + ci) * FS] : ctx.atlas.blockTiles[(1364 + ci) * FS];
        const o = builders[0], uv = (u0: number, v0: number, u1: number, v1: number) => [[u0 * q, v1 * q], [u1 * q, v1 * q], [u1 * q, v0 * q], [u0 * q, v0 * q]];
        let lay = CANDLE_LAYOUT[n - 1];
        if (cake) {
          const top = tl[id * FS + 2], side = tl[id * FS], bot = tl[id * FS + 3];
          boxFaces(o, x + q, y, z + q, x + 15 * q, y + 8 * q, z + 15 * q, (d) => d === 2 ? top : d === 3 ? bot : side, sk, bl, 255, 255, 255, undefined, (d) => d < 2 || d > 3 ? uv(1, 8, 15, 16) : uv(1, 1, 15, 15));
          lay = [[7, 8, 7, 9, 14, 9]];
        }
        const TF = lit ? F_EMIT : 0;
        for (const [a0, b0, c0, a1, b1, c1] of lay) {
          const h = b1 - b0;
          boxFaces(o, x + a0 * q, y + b0 * q, z + c0 * q, x + a1 * q, y + b1 * q, z + c1 * q, () => ct, sk, bl, 255, 255, 255, undefined, (d) => d === 2 ? uv(0, 6, 2, 8) : d === 3 ? uv(0, 14, 2, 16) : uv(0, 8, 2, 8 + h));
          const wx = x + (a0 + 1) * q, wz = z + (c0 + 1) * q, wy = y + b1 * q, r = 0.5 * q * Math.SQRT1_2;
          for (const [dx, dz] of [[r, r], [r, -r]]) quadRaw(builders[1], [[wx - dx, wy, wz - dz], [wx + dx, wy, wz + dz], [wx + dx, wy + q, wz + dz], [wx - dx, wy + q, wz - dz]], [[0, 6 * q], [q, 6 * q], [q, 5 * q], [0, 5 * q]], ct, sk, bl, 255, 255, 255, 255, TF, true);
          if (lit) {
            const ft = sp.campfire_fire ?? ct, fr = 0.9 * q, uvf = [[0, 1], [1, 1], [1, 0], [0, 0]];
            for (const [dx, dz] of [[fr, fr], [fr, -fr]]) quadRaw(builders[1], [[wx - dx, wy + q, wz - dz], [wx + dx, wy + q, wz + dz], [wx + dx, wy + 3.2 * q, wz + dz], [wx - dx, wy + 3.2 * q, wz - dz]], uvf, ft, sk, 255, 255, 255, 255, 255, F_EMIT, true);
          }
        }
        return;
      }
      if (id === VB.CREAKING_HEART || id === VB.DRIED_GHAST || id === VB.BEACON || id === VB.WITHER_SKELETON_SKULL) {
        const o = builders[0], q = 1 / 16, COMPASS = [1, 3, -1, -1, 2, 0], DIRN = ['north', 'east', 'south', 'west'];
        if (id === VB.CREAKING_HEART) {
          const st = heartState(v), sfx = st === 1 ? '_dormant' : st === 2 ? '_awake' : '';
          const side = sp[`creaking_heart${sfx}`] ?? tl[id * FS], top = sp[`creaking_heart_top${sfx}`] ?? tl[id * FS + 2], ax = meta & 3;
          const isTop = (d: number) => (ax === 1 ? d < 2 : ax === 2 ? d >= 4 : d === 2 || d === 3);
          boxFaces(o, x, y, z, x + 1, y + 1, z + 1, (d) => (isTop(d) ? top : side), sk, bl, 255, 255, 255, undefined, undefined, st === 2 ? F_EMIT : 0);
        } else if (id === VB.DRIED_GHAST) {
          const hy = ghastHydration(v), f = meta & 3, b = GHAST_BOX;
          const tex = (d: number) => {
            const nm = d === 2 ? 'top' : d === 3 ? 'bottom' : DIRN[(COMPASS[d] - f + 4) % 4];
            return sp[`dried_ghast_hydration_${hy}_${nm}`] ?? tl[id * FS + d];
          };
          boxFaces(o, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], tex, sk, bl, 255, 255, 255);
          const tt = sp[`dried_ghast_hydration_${hy}_tentacles`];
          if (tt !== undefined) for (const [dx, dz] of [[0.3, 0.3], [0.3, -0.3]]) quadRaw(builders[1], [[x + 0.5 - dx, y, z + 0.5 - dz], [x + 0.5 + dx, y, z + 0.5 + dz], [x + 0.5 + dx, y + 0.3, z + 0.5 + dz], [x + 0.5 - dx, y + 0.3, z + 0.5 - dz]], [[0, 1], [1, 1], [1, 0.7], [0, 0.7]], tt, sk, bl, 230, 255, 255, 255, 0, true);
        } else if (id === VB.BEACON) {
          boxFaces(o, x + 2 * q, y, z + 2 * q, x + 14 * q, y + 3 * q, z + 14 * q, () => tl[B.OBSIDIAN * FS], sk, bl, 255, 255, 255);
          boxFaces(o, x + 3 * q, y + 3 * q, z + 3 * q, x + 13 * q, y + 14 * q, z + 13 * q, () => tl[id * FS], sk, bl, 255, 255, 255, undefined, undefined, F_EMIT);
          boxFaces(builders[1], x, y, z, x + 1, y + 1, z + 1, () => tl[B.GLASS * FS], sk, bl, 255, 255, 255);
        } else {
          const b = skullBox(v), f = meta & 3, front = meta & SKULL_WALL ? f : f;
          boxFaces(o, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], (d) => (d === 2 || d === 3 ? tl[id * FS + 2] : COMPASS[d] === front ? tl[id * FS + 4] : tl[id * FS]), sk, bl, 255, 255, 255);
        }
        return;
      }
      const cb = customBoxes(v);
      const anvil = id === B.ANVIL, ew = anvil && (meta & 1) === 1;
      const inputFace = id === KB.CALIBRATED_SCULK_SENSOR ? [5, 0, 4, 1][(meta >> 2) & 3] : -1;
      cb.forEach((b, i) => {
        const top = !anvil || i === cb.length - 1;
        boxFaces(builders[0], x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], (d) => (d === inputFace ? tl[id * FS + 6] : tl[id * FS + (d === 2 && !top ? 0 : d)]), sk, bl, 255, 255, 255, undefined,
          ew ? (d) => (d === 2 && top ? [[b[5], b[0]], [b[5], b[3]], [b[2], b[3]], [b[2], b[0]]] : null) : undefined, TE);
      });
      if (id === KB.CALIBRATED_SCULK_SENSOR) {
        const am = tl[EB.AMETHYST_CLUSTER * FS + 4], uvq = [[0, 1], [1, 1], [1, 0], [0, 0]], h = 5 / 16;
        if (am >= 0) for (const [ax, az, bx, bz] of [[-h, -h, h, h], [-h, h, h, -h]]) quadRaw(builders[1], [[x + 0.5 + ax, y + 0.5, z + 0.5 + az], [x + 0.5 + bx, y + 0.5, z + 0.5 + bz], [x + 0.5 + bx, y + 1, z + 0.5 + bz], [x + 0.5 + ax, y + 1, z + 0.5 + az]], uvq, am, sk, bl, 230, 255, 255, 255, 0, true);
      }
      if (id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR) {
        const t = meta & SENSOR_ACTIVE ? ctx.atlas.special.sculk_sensor_tendril_active : ctx.atlas.special.sculk_sensor_tendril_inactive, uvq = [[0, 1], [1, 1], [1, 0], [0, 0]];
        for (const [ax, az] of [[3, 3], [12, 3], [3, 12], [12, 12]]) {
          const cx2 = x + ax / 16, cz2 = z + az / 16, h = 4 / 16;
          quadRaw(builders[1], [[cx2 - h, y + 0.5, cz2 - h], [cx2 + h, y + 0.5, cz2 + h], [cx2 + h, y + 1, cz2 + h], [cx2 - h, y + 1, cz2 - h]], uvq, t, sk, bl, 230, 255, 255, 255, meta & SENSOR_ACTIVE ? F_EMIT : 0, true);
        }
      }
      return;
    }
    case 14: {
      const mat = SHAPE_MATS[shapeMatIndex(v)] ?? SHAPE_MATS[0];
      const tiles = ctx.atlas.blockTiles;
      for (const b of shapeBoxes(v)) boxFaces(builders[0], x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], (d) => tiles[mat.id * FS + d], sk, bl, 255, 255, 255);
      return;
    }
    case 8: {
      const tile = tiles[id * FS + 4];
      const TE = LIGHT_EMIT[id] > 0 ? F_EMIT : 0;
      const p0 = 7 / 16, p1 = 9 / 16;
      const sideUV = [[p0, 1], [p1, 1], [p1, 6 / 16], [p0, 6 / 16]];
      if (meta === 0) {
        boxFaces(cut, x + p0, y, z + p0, x + p1, y + 10 / 16, z + p1, () => tile, sk, bl, 255, 255, 255, (d) => d === 3, (d) => d === 2 ? [[p0, 8 / 16], [p1, 8 / 16], [p1, 6 / 16], [p0, 6 / 16]] : sideUV, TE);
      } else {
        const [dx, dz] = FACING_DIRS[(meta - 1) & 3];
        const shift = 5.5 / 16, lean = 3 / 16;
        const bx0 = x + p0 + dx * shift, bz0 = z + p0 + dz * shift;
        const y0 = y + 3 / 16, y1 = y + 13 / 16;
        const w = 2 / 16;
        const base = [[bx0, bz0], [bx0 + w, bz0], [bx0 + w, bz0 + w], [bx0, bz0 + w]];
        const topP = base.map(([a, c]) => [a - dx * lean, c - dz * lean]);
        const B0 = base.map(([a, c]) => [a, y0, c]), T0 = topP.map(([a, c]) => [a, y1, c]);
        const sides: [number, number][] = [[1, 2], [3, 0], [2, 3], [0, 1]];
        for (const [i, j] of sides) quadRaw(cut, [B0[i], B0[j], T0[j], T0[i]], sideUV, tile, sk, bl, 220, 255, 255, 255, TE, true);
        quadRaw(cut, [T0[3], T0[2], T0[1], T0[0]], [[p0, 8 / 16], [p1, 8 / 16], [p1, 6 / 16], [p0, 6 / 16]], tile, sk, bl, 255, 255, 255, 255, TE, false);
      }
      return;
    }
    case 9: {
      if (isTrapdoor(v)) {
        const bb = trapdoorBox(meta);
        const ti = tix(v) * FS;
        boxFaces(cut, x + bb[0], y + bb[1], z + bb[2], x + bb[3], y + bb[4], z + bb[5], (d) => ctx.atlas.blockTiles[ti + d], sk, bl, 255, 255, 255);
        return;
      }
      let f = doorFacing(meta);
      if (meta & DOOR_OPEN) f = (f + 1) & 3;
      const bb = edgeBox(f, 3 / 16);
      const tile = id === 42 ? (meta & DOOR_UPPER ? sp.doorTop : sp.doorBottom) : tiles[id * FS + (meta & DOOR_UPPER ? 2 : 4)];
      boxFaces(cut, x + bb[0], y + bb[1], z + bb[2], x + bb[3], y + bb[4], z + bb[5], () => tile, sk, bl, 255, 255, 255);
      return;
    }
    case 10: {
      const tile = tiles[id * FS + 4];
      if (id === B.LILY_PAD || id === TB.FROGSPAWN) {
        const yy = y + 1 / 64;
        const rot = meta & 3;
        const uv = [[0, 1], [1, 1], [1, 0], [0, 0]];
        const ruv = uv.map((_, k) => uv[(k + rot) & 3]);
        quadRaw(cut, [[x, yy, z + 1], [x + 1, yy, z + 1], [x + 1, yy, z], [x, yy, z]], ruv, tile, sk, bl, 255, r, g, b, tcode ? 1 : 0, true);
        return;
      }
      const f = meta & 3;
      const t = 1 / 16;
      const pts: Record<number, number[][]> = {
        0: [[x + 1, y, z + t], [x, y, z + t], [x, y + 1, z + t], [x + 1, y + 1, z + t]],
        1: [[x + 1 - t, y, z + 1], [x + 1 - t, y, z], [x + 1 - t, y + 1, z], [x + 1 - t, y + 1, z + 1]],
        2: [[x, y, z + 1 - t], [x + 1, y, z + 1 - t], [x + 1, y + 1, z + 1 - t], [x, y + 1, z + 1 - t]],
        3: [[x + t, y, z], [x + t, y, z + 1], [x + t, y + 1, z + 1], [x + t, y + 1, z]],
      };
      quadRaw(cut, pts[f], [[0, 1], [1, 1], [1, 0], [0, 0]], tile, sk, bl, 220, r, g, b, tcode ? 1 : 0, true);
      return;
    }
    case 11: {
      const t = 1 / 16;
      const above = y + 1 < H ? bid(region[ridx(rx, y + 1, rz)]) : 0;
      const below = y > 0 ? bid(region[ridx(rx, y - 1, rz)]) : 1;
      const tl = (d: number) => tiles[id * FS + d], full = () => [[0, 1], [1, 1], [1, 0], [0, 0]];
      boxFaces(cut, x, y, z, x + 1, y + 1, z + 1, tl, sk, bl, 255, 255, 255,
        (d) => d < 2 || d > 3 || (d === 2 && (above === id || OPAQUE[above] === 1)) || (d === 3 && (below === id || OPAQUE[below] === 1)), () => null);
      boxFaces(cut, x, y, z + t, x + 1, y + 1, z + 1 - t, tl, sk, bl, 255, 255, 255, (d) => d < 4, full);
      boxFaces(cut, x + t, y, z, x + 1 - t, y + 1, z + 1, tl, sk, bl, 255, 255, 255, (d) => d > 1, full);
      void smooth;
      return;
    }
  }
}

const RS_TORCH_SIDE_UV = [[7 / 16, 1], [9 / 16, 1], [9 / 16, 6 / 16], [7 / 16, 6 / 16]];
const RS_TORCH_TOP_UV = [[7 / 16, 8 / 16], [9 / 16, 8 / 16], [9 / 16, 6 / 16], [7 / 16, 6 / 16]];

function wireColor(p: number): [number, number, number] {
  const f = p / 15;
  const r = f * 0.6 + (f > 0 ? 0.4 : 0.3), g = Math.max(0, Math.min(1, f * f * 0.7 - 0.5)), b = Math.max(0, Math.min(1, f * f * 0.6 - 0.7));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

function placeBox(face: number, b: number[]): number[] {
  const [x0, y0, z0, x1, y1, z1] = b;
  switch (face) {
    case 0: return b;
    case 5: return [x0, 1 - y1, z0, x1, 1 - y0, z1];
    case 1: return [x0, z0, y0, x1, z1, y1];
    case 3: return [x0, z0, 1 - y1, x1, z1, 1 - y0];
    case 4: return [y0, z0, x0, y1, z1, x1];
    case 2: return [1 - y1, z0, x0, 1 - y0, z1, x1];
    default: return b;
  }
}

const D6_TO_BOX = [1, 0, 3, 2, 5, 4];
const D6V: number[][] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];

function orientPt(f: number, x: number, y: number, z: number): number[] {
  switch (f) {
    case 2: return [x, 1 - y, 1 - z];
    case 4: return [x, z, 1 - y];
    case 5: return [x, 1 - z, y];
    case 1: return [y, 1 - x, z];
    case 0: return [1 - y, x, z];
    default: return [x, y, z];
  }
}

function cross(a: number[], b: number[]): number[] { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

const bakedCache = new Map<string, BakedFace[]>();

function modelMesh(key: string, model: () => ModelElement[], rot: { x: number; y: number }, tex: Record<string, number>, x: number, y: number, z: number, sk0: number, bl0: number, f: number, flags = 0, rgb: [number, number, number] = [255, 255, 255]): void {
  const ck = `${key}:${f}`;
  let faces = bakedCache.get(ck);
  if (!faces) bakedCache.set(ck, (faces = bake({ model: model(), x: rot.x, y: rot.y })));
  const rx = x + 16, rz = z + 16;
  for (const fc of faces) {
    const d = DIR_INDEX[fc.dir], n = NORMALS[d];
    const edge = fc.pts.every((p) => (n[0] > 0 ? p[0] === 1 : n[0] < 0 ? p[0] === 0 : n[1] > 0 ? p[1] === 1 : n[1] < 0 ? p[1] === 0 : n[2] > 0 ? p[2] === 1 : p[2] === 0));
    const ny = y + n[1];
    if (fc.cull && edge && ny >= 0 && ny < H && OPAQUE[bid(region[ridx(rx + n[0], ny, rz + n[2])])]) continue;
    const sk = edge ? cellSky(rx + n[0], ny, rz + n[2]) * 17 : sk0, bl = edge ? (ny < 0 || ny >= H ? 0 : blk[ridx(rx + n[0], ny, rz + n[2])]) * 17 : bl0;
    quadRaw(builders[1], fc.pts.map((p) => [x + p[0], y + p[1], z + p[2]]), fc.uvs, tex[fc.tex] ?? tex.side, sk, bl, SHADE[d], rgb[0], rgb[1], rgb[2], flags, false);
  }
}

function rs6Mesh(ctx: MesherContext, id: number, meta: number, x: number, y: number, z: number, sk0: number, bl0: number): void {
  const sp = ctx.atlas.special;
  const cut = builders[1];
  const rx = x + 16, rz = z + 16;
  const f = meta & 7;
  const fv = D6V[f > 5 ? 3 : f];
  const full = id === B.OBSERVER || id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER || ((id === B.PISTON || id === B.STICKY_PISTON) && !(meta & 8));
  const light = (d: number): [number, number] => {
    const n = NORMALS[d];
    const ax = rx + n[0], ay = y + n[1], az = rz + n[2];
    if (!full && (sk0 || bl0)) return [sk0, bl0];
    return [cellSky(ax, ay, az) * 17, (ay < 0 || ay >= H ? 0 : blk[ridx(ax, ay, az)]) * 17];
  };
  const upFor = (n: number[]): number[] => {
    const dot = n[0] * fv[0] + n[1] * fv[1] + n[2] * fv[2];
    if (dot === 0) return fv;
    if (n[1] !== 0) return [0, 0, -1];
    return [0, 1, 0];
  };
  const obox = (lb: number[], tileFor: (d: number, along: number) => number, skipD?: (d: number) => boolean, flags = 0, cull = false, uvFn?: (d: number, p: number[]) => number[]) => {
    const a = orientPt(f, lb[0], lb[1], lb[2]), b = orientPt(f, lb[3], lb[4], lb[5]);
    const x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), z0 = Math.min(a[2], b[2]);
    const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]), z1 = Math.max(a[2], b[2]);
    const faces: number[][][] = [
      [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
      [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
      [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
      [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    ];
    for (let d = 0; d < 6; d++) {
      if (skipD?.(d)) continue;
      const n = NORMALS[d];
      const onEdge = (n[0] > 0 && x1 === 1) || (n[0] < 0 && x0 === 0) || (n[1] > 0 && y1 === 1) || (n[1] < 0 && y0 === 0) || (n[2] > 0 && z1 === 1) || (n[2] < 0 && z0 === 0);
      if (cull && onEdge) {
        const ny = y + n[1];
        if (ny >= 0 && ny < H && OPAQUE[bid(region[ridx(rx + n[0], ny, rz + n[2])])]) continue;
      }
      const along = n[0] * fv[0] + n[1] * fv[1] + n[2] * fv[2];
      const up = upFor(n), right = cross(up, n);
      const uvs = faces[d].map((pt) => {
        if (uvFn) return uvFn(d, pt);
        const q = [pt[0] - 0.5, pt[1] - 0.5, pt[2] - 0.5];
        return [0.5 + q[0] * right[0] + q[1] * right[1] + q[2] * right[2], 0.5 - (q[0] * up[0] + q[1] * up[1] + q[2] * up[2])];
      });
      const [sk, bl] = onEdge || !(sk0 || bl0) ? light(d) : [sk0, bl0];
      quadRaw(cut, faces[d].map((pt) => [x + pt[0], y + pt[1], z + pt[2]]), uvs, tileFor(d, along), sk, bl, SHADE[d], 255, 255, 255, flags, false);
    }
  };
  if (id === B.OBSERVER) {
    const on = !!(meta & 8);
    modelMesh(on ? 'observer_on' : 'observer', () => MODELS.observer('back'), facingRot(f, false), { front: sp.observer_front, back: on ? sp.observer_back_on : sp.observer_back, top: sp.observer_top, side: sp.observer_side }, x, y, z, sk0, bl0, f);
    return;
  }
  if (id === EB.CRAFTER) {
    const vert = f === 2 || f === 3, busy = (meta & 16) !== 0, trig = (meta & 8) !== 0;
    const pick = (k: string, alt: string) => sp[k] ?? sp[alt] ?? ctx.atlas.blockTiles[id * FS];
    const front = busy ? pick('crafter_north_crafting', 'crafter_north') : pick('crafter_north', 'crafter_north');
    const side = trig ? pick('crafter_east_triggered', 'crafter_east') : busy ? pick('crafter_east_crafting', 'crafter_east') : pick('crafter_east', 'crafter_east');
    const top = trig ? pick('crafter_top_triggered', 'crafter_top') : busy ? pick('crafter_top_crafting', 'crafter_top') : pick('crafter_top', 'crafter_top');
    modelMesh(vert ? 'orientable_vertical' : 'orientable', () => (vert ? MODELS.orientableVertical : MODELS.orientable), facingRot(f, true), vert ? { front, side: top } : { front, side, top }, x, y, z, sk0, bl0, f);
    return;
  }
  if (id === B.DROPPER || id === B.DISPENSER) {
    const vert = f === 2 || f === 3, dr = id === B.DROPPER;
    const front = dr ? (vert ? sp.dropper_front_vertical : sp.dropper_front) : vert ? sp.dispenser_front_vertical : sp.dispenser_front;
    modelMesh(vert ? 'orientable_vertical' : 'orientable', () => (vert ? MODELS.orientableVertical : MODELS.orientable), facingRot(f, true), vert ? { front, side: sp.furnace_top } : { front, side: sp.furnace_side, top: sp.furnace_top }, x, y, z, sk0, bl0, f);
    return;
  }
  const sticky = id === B.STICKY_PISTON || (id === B.PISTON_HEAD && !!(meta & 8));
  const top = sticky ? sp.piston_top_sticky : sp.piston_top;
  if (id === B.PISTON || id === B.STICKY_PISTON) {
    const ext = !!(meta & 8);
    modelMesh(ext ? 'piston_base' : 'piston', () => (ext ? MODELS.pistonBase : MODELS.piston), facingRot(f, false), { platform: top, side: sp.piston_side, bottom: sp.piston_bottom, inside: sp.piston_inner }, x, y, z, sk0, bl0, f);
    return;
  }
  if (id === B.PISTON_HEAD) {
    obox([0, 12 / 16, 0, 1, 1, 1], (_d, al) => (al > 0 ? top : al < 0 ? sp.piston_top : sp.piston_side));
    const arm = (d: number, pt: number[]): number[] => {
      const along = (pt[0] - 0.5) * fv[0] + (pt[1] - 0.5) * fv[1] + (pt[2] - 0.5) * fv[2];
      const n = NORMALS[d];
      const side = cross(n, fv);
      const across = (pt[0] - 0.5) * side[0] + (pt[1] - 0.5) * side[1] + (pt[2] - 0.5) * side[2];
      return [along + 0.75, across + 0.125];
    };
    obox([6 / 16, -4 / 16, 6 / 16, 10 / 16, 12 / 16, 10 / 16], () => sp.piston_side, (d) => { const n = NORMALS[d]; return n[0] * fv[0] + n[1] * fv[1] + n[2] * fv[2] !== 0; }, 0, false, arm);
    return;
  }
  if (id === B.HOPPER) {
    const out = sp.hopper_outside, inside = sp.hopper_inside;
    const hb = (b: number[], t: (d: number) => number, skip?: (d: number) => boolean) => boxFaces(cut, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], t, sk0, bl0, 255, 255, 255, skip);
    const yy = 10 / 16, w = 2 / 16;
    hb([0, yy, 0, 1, 1, w], (d) => (d === 2 ? sp.hopper_top : d === 4 ? inside : out));
    hb([0, yy, 1 - w, 1, 1, 1], (d) => (d === 2 ? sp.hopper_top : d === 5 ? inside : out));
    hb([0, yy, w, w, 1, 1 - w], (d) => (d === 2 ? sp.hopper_top : d === 0 ? inside : out), (d) => d === 4 || d === 5);
    hb([1 - w, yy, w, 1, 1, 1 - w], (d) => (d === 2 ? sp.hopper_top : d === 1 ? inside : out), (d) => d === 4 || d === 5);
    hb([w, yy, w, 1 - w, 11 / 16, 1 - w], (d) => (d === 2 ? inside : out), (d) => d !== 2 && d !== 3);
    hb([4 / 16, 4 / 16, 4 / 16, 12 / 16, yy, 12 / 16], () => out, (d) => d === 2);
    const o = meta & 7;
    const spout = o === 2 ? [6 / 16, 0, 6 / 16, 10 / 16, 4 / 16, 10 / 16]
      : o === 0 ? [0, 4 / 16, 6 / 16, 4 / 16, 8 / 16, 10 / 16]
      : o === 1 ? [12 / 16, 4 / 16, 6 / 16, 1, 8 / 16, 10 / 16]
      : o === 4 ? [6 / 16, 4 / 16, 0, 10 / 16, 8 / 16, 4 / 16]
      : [6 / 16, 4 / 16, 12 / 16, 10 / 16, 8 / 16, 1];
    hb(spout, () => out);
  }
}

function redstoneMesh(ctx: MesherContext, id: number, v: number, x: number, y: number, z: number, sk: number, bl: number): void {
  const tiles = ctx.atlas.blockTiles;
  const cut = builders[1];
  const meta = v >>> 8;
  const rx = x + 16, rz = z + 16;
  const box = (b: number[], tileFor: (d: number) => number, flags = 0, uv?: (d: number) => number[][] | null, rr = 255, gg = 255, bb = 255) =>
    boxFaces(cut, x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5], tileFor, sk, bl, rr, gg, bb, undefined, uv, flags);
  if (id === B.REDSTONE_WIRE) {
    const get = (a: number, b: number, c: number) => (b < 0 || b >= H ? 0 : region[ridx(a - x + rx, b, c - z + rz)]);
    const shape = wireShape(get, x, y, z);
    const [r, g, b] = wireColor(meta & 15);
    const dot = tiles[id * FS + 2], line0 = tiles[id * FS + 0], line1 = tiles[id * FS + 4];
    const h = y + 1 / 64;
    const conn = [shape & 3, (shape >> 2) & 3, (shape >> 4) & 3, (shape >> 6) & 3];
    const straightX = conn[0] && conn[1] && !conn[2] && !conn[3], straightZ = conn[2] && conn[3] && !conn[0] && !conn[1];
    const flat = (x0: number, z0: number, x1: number, z1: number, tile: number, uvs: number[][]) =>
      quadRaw(cut, [[x + x0, h, z + z1], [x + x1, h, z + z1], [x + x1, h, z + z0], [x + x0, h, z + z0]], uvs, tile, sk, bl, 255, r, g, b, F_TINT, false);
    const rx2 = (x0: number, z0: number, x1: number, z1: number) => [[z1, x0], [z1, x1], [z0, x1], [z0, x0]];
    if (straightX) flat(0, 0, 1, 1, line1, rx2(0, 0, 1, 1));
    else if (straightZ) flat(0, 0, 1, 1, line0, [[0, 1], [1, 1], [1, 0], [0, 0]]);
    else {
      flat(0, 0, 1, 1, dot, [[0, 1], [1, 1], [1, 0], [0, 0]]);
      if (conn[0]) flat(0, 0, 0.5, 1, line1, rx2(0, 0, 0.5, 1));
      if (conn[1]) flat(0.5, 0, 1, 1, line1, rx2(0.5, 0, 1, 1));
      if (conn[2]) flat(0, 0, 1, 0.5, line0, [[0, 0.5], [1, 0.5], [1, 0], [0, 0]]);
      if (conn[3]) flat(0, 0.5, 1, 1, line0, [[0, 1], [1, 1], [1, 0.5], [0, 0.5]]);
    }
    const sides: [number, number, number][] = [[0, -1, 0], [1, 1, 0], [2, 0, -1], [3, 0, 1]];
    for (const [i, dx, dz] of sides) {
      if (conn[i] !== 2) continue;
      const e = 1 / 64;
      const px = dx < 0 ? x + e : dx > 0 ? x + 1 - e : 0, pz = dz < 0 ? z + e : dz > 0 ? z + 1 - e : 0;
      const pts = dx ? [[px, y, z], [px, y, z + 1], [px, y + 1, z + 1], [px, y + 1, z]] : [[x, y, pz], [x + 1, y, pz], [x + 1, y + 1, pz], [x, y + 1, pz]];
      quadRaw(cut, pts, [[0, 1], [1, 1], [1, 0], [0, 0]], line0, sk, bl, 230, r, g, b, F_TINT, true);
    }
    return;
  }
  if (id === KB.TRIPWIRE) {
    const get = (a: number, b: number, c: number) => (b < 0 || b >= H ? 0 : region[ridx(a - x + rx, b, c - z + rz)]);
    const links = (dx: number, dz: number) => {
      const n = get(x + dx, y, z + dz), nid = (n & 0xff) | ((n >>> 8) & 0xf00);
      if (nid === KB.TRIPWIRE) return true;
      if (nid !== KB.TRIPWIRE_HOOK) return false;
      const [ox, , oz] = DIR6[attachOut((n >>> 8) & 7)];
      return ox === -dx && oz === -dz;
    };
    const e = links(1, 0), w = links(-1, 0), n = links(0, -1), s = links(0, 1);
    const alongX = e || w || !(n || s), alongZ = n || s || !(e || w);
    const h = y + ((meta & TW_ATTACHED) ? 1.5 / 16 : 0.5 / 16), tile = tiles[id * FS];
    if (alongX) quadRaw(cut, [[x, h, z + 8.5 / 16], [x + 1, h, z + 8.5 / 16], [x + 1, h, z + 7.5 / 16], [x, h, z + 7.5 / 16]], [[0, 8 / 16], [1, 8 / 16], [1, 6 / 16], [0, 6 / 16]], tile, sk, bl, 255, 255, 255, 255, 0, true);
    if (alongZ) quadRaw(cut, [[x + 7.5 / 16, h, z + 1], [x + 8.5 / 16, h, z + 1], [x + 8.5 / 16, h, z], [x + 7.5 / 16, h, z]], [[1, 6 / 16], [1, 8 / 16], [0, 8 / 16], [0, 6 / 16]], tile, sk, bl, 255, 255, 255, 255, 0, true);
    return;
  }
  if (id === KB.TRIPWIRE_HOOK) {
    const face = meta & 7, attached = !!(meta & HOOK_ATTACHED);
    const wood = () => tiles[id * FS], hook = () => tiles[id * FS + 2], line = tiles[id * FS + 4];
    box(placeBox(face, [6 / 16, 0, 1 / 16, 10 / 16, 2 / 16, 9 / 16]), wood);
    box(placeBox(face, attached ? [7.5 / 16, 2 / 16, 1 / 16, 8.5 / 16, 10 / 16, 2.5 / 16] : [7.5 / 16, 2 / 16, 4 / 16, 8.5 / 16, 6 / 16, 5.5 / 16]), hook);
    if (attached) {
      const b = placeBox(face, [7.75 / 16, 10 / 16, 1.5 / 16, 8.25 / 16, 1, 1.5 / 16]);
      const h = y + 1.5 / 16;
      if (b[0] === b[3] || b[3] - b[0] < 0.1) quadRaw(cut, [[x + 7.5 / 16, h, z + b[5]], [x + 8.5 / 16, h, z + b[5]], [x + 8.5 / 16, h, z + b[2]], [x + 7.5 / 16, h, z + b[2]]], [[1, 6 / 16], [1, 8 / 16], [0, 8 / 16], [0, 6 / 16]], line, sk, bl, 255, 255, 255, 255, 0, true);
      else quadRaw(cut, [[x + b[0], h, z + 8.5 / 16], [x + b[3], h, z + 8.5 / 16], [x + b[3], h, z + 7.5 / 16], [x + b[0], h, z + 7.5 / 16]], [[0, 8 / 16], [1, 8 / 16], [1, 6 / 16], [0, 6 / 16]], line, sk, bl, 255, 255, 255, 255, 0, true);
    }
    return;
  }
  if (id === B.LEVER || isButtonBlock(id) || isPlateBlock(id)) {
    const t = (d: number) => tiles[id * FS + d];
    if (isPlateBlock(id)) { box([1 / 16, 0, 1 / 16, 15 / 16, plateLevel(id, meta & 255) ? 0.5 / 16 : 1 / 16, 15 / 16], t); return; }
    const face = meta & 7, on = !!(meta & 8);
    if (id !== B.LEVER) {
      const hgt = on ? 1 / 16 : 2 / 16;
      const flr = face === 0 || face === 5 ? [5 / 16, 0, 6 / 16, 11 / 16, hgt, 10 / 16] : [5 / 16, 0, 6 / 16, 11 / 16, hgt, 10 / 16];
      box(placeBox(face, face === 0 || face === 5 ? flr : [flr[0], flr[1], flr[2], flr[3], flr[4], flr[5]]), t);
      return;
    }
    const alongX = !!(meta & 16);
    const base = alongX ? [4 / 16, 0, 5 / 16, 12 / 16, 3 / 16, 11 / 16] : [5 / 16, 0, 4 / 16, 11 / 16, 3 / 16, 12 / 16];
    const baseTile = tiles[id * FS + 3];
    box(placeBox(face, base), () => baseTile);
    const lean = on ? 3 / 16 : -3 / 16;
    const hx = alongX ? lean : 0, hz = alongX ? 0 : lean;
    const handle = [7 / 16 + hx, 3 / 16, 7 / 16 + hz, 9 / 16 + hx, 11 / 16, 9 / 16 + hz];
    box(placeBox(face, handle), () => tiles[id * FS + 4], 0, (d) => (d === 2 || d === 3 ? RS_TORCH_TOP_UV : RS_TORCH_SIDE_UV));
    return;
  }
  if ((id >= B.OBSERVER && id <= B.DISPENSER && id !== B.MOVING_PISTON) || id === EB.CRAFTER) { rs6Mesh(ctx, id, meta, x, y, z, sk, bl); return; }
  if (id === B.REPEATER || id === B.COMPARATOR) {
    const out = meta & 3;
    const powered = id === B.REPEATER ? !!(meta & 16) : !!(meta & 8);
    const topTile = powered && tiles[id * FS + 6] >= 0 ? tiles[id * FS + 6] : tiles[id * FS + 2];
    const rot = (lx: number, lz: number): number[] => out === 0 ? [lx, lz] : out === 2 ? [1 - lx, 1 - lz] : out === 1 ? [lz, 1 - lx] : [1 - lz, lx];
    box([0, 0, 0, 1, 2 / 16, 1], (d) => (d === 2 ? topTile : tiles[id * FS + d]), 0, (d) => (d === 2 ? [rot(0, 1), rot(1, 1), rot(1, 0), rot(0, 0)] : null));
    const [fx, fz] = FACING_DIRS[out];
    const torchAt = (f: number, l: number, lit: boolean) => {
      const cx = 0.5 + fx * f - fz * l, cz = 0.5 + fz * f + fx * l;
      const tile = tiles[(lit ? B.REDSTONE_TORCH : B.UNLIT_REDSTONE_TORCH) * FS + 4];
      box([cx - 1 / 16, 2 / 16, cz - 1 / 16, cx + 1 / 16, 7 / 16, cz + 1 / 16], () => tile, lit ? F_EMIT : 0, (d) => (d === 2 || d === 3 ? RS_TORCH_TOP_UV : RS_TORCH_SIDE_UV));
    };
    if (id === B.REPEATER) {
      const delay = ((meta >> 2) & 3) + 1;
      torchAt(5 / 16, 0, powered);
      const back = 1 / 16 - (delay - 1) * 2 / 16;
      if (meta & 32) {
        const bt = tiles[B.BEDROCK * FS + 2];
        const w = 1 / 16, cx = 0.5 + fx * back, cz = 0.5 + fz * back;
        box(fx ? [cx - w, 2 / 16, 2 / 16, cx + w, 4 / 16, 14 / 16] : [2 / 16, 2 / 16, cz - w, 14 / 16, 4 / 16, cz + w], () => bt);
      } else torchAt(back, 0, powered);
    } else {
      torchAt(-5 / 16, 3 / 16, powered);
      torchAt(-5 / 16, -3 / 16, powered);
      torchAt(5 / 16, 0, !!(meta & 4));
    }
  }
}
