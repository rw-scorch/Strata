import { B, CB, makeBlock, sp, SPECIES, SHAPE_MATS, shapeBlock, VINE_BODY, FENCE_BASE, wallId, LANTERN_HANGING, AXIS_X, AXIS_Z, FACING_DIRS, bid, isSolid } from '../blocks';
import { hash2 } from '../rng';

export type BridgeStyle = 'footbridge' | 'keep' | 'ruin' | 'viaduct';
export const BRIDGE_STYLES: BridgeStyle[] = ['footbridge', 'keep', 'ruin', 'viaduct'];
export const BRIDGE_REGION = 112;

export interface Timber { log: number; logSp: number; plank: number; fence: number; mat: number }
export interface Masonry { main: number; alt: number; mossy: number; cracked: number; crown: number; wall: number; mossyWall: number; slabMat: number; mossyMat: number }

export interface BridgePlan {
  style: BridgeStyle;
  ax: 0 | 1;
  c: number;
  s0: number;
  s1: number;
  a0: number;
  a1: number;
  half: number;
  deck: number;
  water: number;
  steps: number[];
  seed: number;
  wood: Timber;
  stone: Masonry;
  cold: boolean;
  bounds: { x0: number; z0: number; x1: number; z1: number };
}

const mi = (id: number) => Math.max(0, SHAPE_MATS.findIndex((m) => m.id === id));
const mk = (key: string) => Math.max(0, SHAPE_MATS.findIndex((m) => m.key === key));
const WOOD: Record<string, Timber> = {
  oak: { log: B.OAK_LOG, logSp: 0, plank: B.OAK_PLANKS, fence: makeBlock(FENCE_BASE), mat: mk('oak') },
  spruce: { log: B.SPRUCE_LOG, logSp: 0, plank: B.SPRUCE_PLANKS, fence: makeBlock(FENCE_BASE + 1), mat: mk('spruce') },
  birch: { log: B.BIRCH_LOG, logSp: 0, plank: B.BIRCH_PLANKS, fence: makeBlock(FENCE_BASE + 2), mat: mk('birch') },
  jungle: { log: B.JUNGLE_LOG, logSp: 0, plank: B.JUNGLE_PLANKS, fence: makeBlock(FENCE_BASE + 3), mat: mk('jungle') },
  acacia: { log: B.OAK_LOG, logSp: SPECIES.ACACIA, plank: sp(B.OAK_PLANKS, SPECIES.ACACIA), fence: makeBlock(FENCE_BASE + 4), mat: mk('acacia') },
  dark_oak: { log: B.OAK_LOG, logSp: SPECIES.DARK_OAK, plank: sp(B.OAK_PLANKS, SPECIES.DARK_OAK), fence: makeBlock(FENCE_BASE + 5), mat: mk('dark_oak') },
};
const BRICK: Masonry = { main: B.STONE_BRICKS, alt: B.STONE_BRICKS, mossy: B.MOSSY_STONE_BRICKS, cracked: B.CRACKED_STONE_BRICKS, crown: B.CHISELED_STONE_BRICKS, wall: makeBlock(wallId(2)), mossyWall: makeBlock(wallId(3)), slabMat: mi(B.STONE_BRICKS), mossyMat: mi(B.MOSSY_STONE_BRICKS) };
const COBBLE: Masonry = { main: B.STONE_BRICKS, alt: B.COBBLESTONE, mossy: B.MOSSY_COBBLESTONE, cracked: B.CRACKED_STONE_BRICKS, crown: B.CHISELED_STONE_BRICKS, wall: makeBlock(wallId(0)), mossyWall: makeBlock(wallId(1)), slabMat: mi(B.STONE_BRICKS), mossyMat: mi(B.MOSSY_COBBLESTONE) };
const SAND: Masonry = { main: B.CUT_SANDSTONE, alt: B.SANDSTONE, mossy: B.SANDSTONE, cracked: B.SMOOTH_SANDSTONE, crown: B.CHISELED_SANDSTONE, wall: makeBlock(wallId(5)), mossyWall: makeBlock(wallId(5)), slabMat: mi(B.CUT_SANDSTONE), mossyMat: mi(B.SANDSTONE) };

export function bridgeMaterials(biomeId: string): { wood: Timber; stone: Masonry; cold: boolean; dry: boolean } {
  const dry = biomeId === 'desert' || biomeId === 'badlands' || biomeId === 'beach';
  const cold = /snow|ice|taiga|frozen/.test(biomeId);
  const wood = biomeId === 'savanna' || biomeId === 'badlands' ? WOOD.acacia : cold ? WOOD.spruce : /birch/.test(biomeId) ? WOOD.birch
    : biomeId === 'jungle' ? WOOD.jungle : biomeId === 'dark_forest' || biomeId === 'swamp' ? WOOD.dark_oak : WOOD.oak;
  return { wood, stone: dry ? SAND : cold ? COBBLE : BRICK, cold, dry };
}

export function pickStyle(span: number, roll: number, dry: boolean): BridgeStyle {
  if (span >= 17) return 'viaduct';
  if (span <= 6) return roll < 0.65 ? 'footbridge' : 'ruin';
  if (span <= 10) return roll < 0.4 ? 'footbridge' : roll < 0.7 ? 'keep' : dry ? 'keep' : 'ruin';
  return roll < 0.55 ? 'keep' : dry ? 'viaduct' : 'ruin';
}

export function deckClearance(style: BridgeStyle, span: number): number {
  if (style === 'footbridge') return 2;
  if (style === 'viaduct') return Math.max(6, Math.min(11, Math.round(span / 3) + 4));
  return Math.max(4, Math.min(9, Math.ceil(span / 2) + 2));
}

export function bridgeHalfWidth(style: BridgeStyle): number { return style === 'footbridge' ? 2 : 2; }

interface Arch { a: number; b: number }

function archesFor(p: BridgePlan): Arch[] {
  const L = p.s1 - p.s0 + 1;
  if (p.style === 'footbridge') return [];
  const n = p.style === 'viaduct' ? Math.max(2, Math.round(L / 7)) : L >= 13 ? 2 : 1;
  const out: Arch[] = [];
  const pier = 2;
  const room = L - pier * (n - 1);
  let u = p.s0;
  for (let i = 0; i < n; i++) {
    const w = Math.round(room / n + (i < room % n ? 0.5 : 0));
    const end = i === n - 1 ? p.s1 : u + w - 1;
    out.push({ a: u, b: end });
    u = end + 1 + pier;
  }
  return out;
}

export function stampBridge(p: BridgePlan, bx: number, bz: number, S: number, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
  const toW = (u: number, w: number): [number, number] => (p.ax === 0 ? [u, p.c + w] : [p.c + w, u]);
  const inside = (u: number, w: number) => { const [x, z] = toW(u, w); return x >= bx && x < bx + S && z >= bz && z < bz + S; };
  const put = (u: number, y: number, w: number, v: number) => { const [x, z] = toW(u, w); if (x >= bx && x < bx + S && z >= bz && z < bz + S) set(x - bx, y, z - bz, v); };
  const at = (u: number, y: number, w: number) => { const [x, z] = toW(u, w); return x >= bx && x < bx + S && z >= bz && z < bz + S ? get(x - bx, y, z - bz) : -1; };
  const rnd = (u: number, y: number, w: number, salt: number) => (hash2(u * 31 + w, y * 17 + salt, p.seed) & 1023) / 1024;
  const groundBelow = (u: number, w: number, from: number) => {
    for (let y = from; y > 2; y--) { const v = at(u, y, w); if (v > 0 && isSolid(v) && bid(v) !== B.WATER) return y; }
    return 2;
  };
  const fwd = (dir: 1 | -1) => {
    const [dx, dz] = p.ax === 0 ? [dir, 0] : [0, dir];
    return FACING_DIRS.findIndex(([a, c]) => a === dx && c === dz);
  };
  const side = (w: number) => {
    const [dx, dz] = p.ax === 0 ? [0, Math.sign(w)] : [Math.sign(w), 0];
    return FACING_DIRS.findIndex(([a, c]) => a === dx && c === dz);
  };
  const vineOn = (w: number) => makeBlock(B.VINE, side(-w));
  const logAxis = p.ax === 0 ? AXIS_X : AXIS_Z;
  const W = p.wood, M = p.stone, D = p.deck, H = p.half;
  const log = (axis: number) => (W.logSp ? sp(W.log, W.logSp, axis) : makeBlock(W.log, axis));
  const plankMat = W.mat;
  const ruin = p.style === 'ruin';
  const stoneAt = (u: number, y: number, w: number) => {
    if (!ruin) return rnd(u, y, w, 1) < 0.12 ? M.cracked : rnd(u, y, w, 2) < 0.1 ? M.mossy : M.main;
    const r = rnd(u, y, w, 3);
    return r < 0.42 ? M.mossy : r < 0.62 ? M.cracked : r < 0.7 ? M.alt : M.main;
  };

  const arches = archesFor(p);
  const archTop = (u: number): number => {
    for (const a of arches) if (u >= a.a && u <= a.b) {
      const mid = (a.a + a.b) / 2, r = (a.b - a.a) / 2 + 0.75;
      const t = (u - mid) / r, rise = D - 2 - (p.water + 1);
      return p.water + 1 + Math.floor(Math.max(0, rise) * Math.sqrt(Math.max(0, 1 - t * t)) + 0.35);
    }
    return -1;
  };
  const inSpan = (u: number) => u >= p.s0 && u <= p.s1;
  const deckAt = (u: number): number => {
    if (u < p.s0) { const k = p.s0 - u; return k <= p.steps[0] ? D - k : -999; }
    if (u > p.s1) { const k = u - p.s1; return k <= p.steps[1] ? D - k : -999; }
    if (p.style === 'footbridge' && p.s1 - p.s0 >= 6) { const e = Math.min(u - p.s0, p.s1 - u); return e >= 2 ? D + 1 : D; }
    return D;
  };

  for (let u = p.a0; u <= p.a1; u++) {
    let any = false;
    for (let w = -H - 1; w <= H + 1 && !any; w++) if (inside(u, w)) any = true;
    if (!any) continue;
    const dU = deckAt(u);
    const ramp = !inSpan(u);
    const dir: 1 | -1 = u < p.s0 ? 1 : -1;
    for (let w = -H; w <= H; w++) {
      if (!inside(u, w)) continue;
      const edge = Math.abs(w) === H;
      if (ramp && dU < -900) continue;
      const g = groundBelow(u, w, Math.max(D + 3, p.water + 2));
      for (let y = Math.max(dU, D) + 5; y > dU; y--) { const v = at(u, y, w); if (v > 0 && bid(v) !== B.WATER) put(u, y, w, 0); }
      if (p.style === 'footbridge') {
        if (ramp) {
          if (dU <= g) continue;
          put(u, dU, w, shapeBlock(plankMat, true, fwd(dir) << 5));
          for (let y = dU - 1; y > g; y--) if (edge || w === 0) put(u, y, w, edge ? log(0) : W.plank);
          if (edge) put(u, dU + 1, w, W.fence);
          continue;
        }
        const e = Math.min(u - p.s0, p.s1 - u), hump = p.s1 - p.s0 >= 6;
        const ey = hump && e >= 1 ? D + 1 : D;
        if (edge) { put(u, ey, w, log(logAxis)); if (ey > D) put(u, D, w, log(logAxis)); put(u, ey + 1, w, W.fence); }
        else if (hump && e === 1) { put(u, D, w, W.plank); put(u, D + 1, w, shapeBlock(plankMat, true, fwd(u - p.s0 < p.s1 - u ? 1 : -1) << 5)); }
        else put(u, dU, w, W.plank);
        if (Math.abs(w) === H - 1) put(u, D - 1, w, log(logAxis));
        const post = (u - p.s0) % 4 === 0 || u === p.s1;
        if (post && Math.abs(w) === H - 1) for (let y = D - 2; y > g; y--) put(u, y, w, log(0));
        continue;
      }
      if (ramp) {
        if (dU <= g) continue;
        put(u, dU, w, edge ? stoneAt(u, dU, w) : shapeBlock(p.style === 'viaduct' && !edge ? plankMat : ruin && rnd(u, dU, w, 9) < 0.4 ? M.mossyMat : M.slabMat, true, fwd(dir) << 5));
        for (let y = dU - 1; y > g - 1; y--) { if (y <= p.water && bid(at(u, y, w)) === B.WATER) break; put(u, y, w, stoneAt(u, y, w)); }
        if (edge) {
          if (p.style === 'viaduct') put(u, dU + 1, w, W.fence);
          else if (!(ruin && rnd(u, dU + 1, w, 7) < 0.35)) put(u, dU + 1, w, ruin && rnd(u, 0, w, 8) < 0.5 ? M.mossyWall : M.wall);
        }
        continue;
      }
      const top = archTop(u);
      const deckBlock = p.style === 'viaduct' && !edge ? W.plank : stoneAt(u, D, w);
      if (!(ruin && !edge && Math.abs(w) === H - 1 && rnd(u, D, w, 11) < 0.05)) put(u, D, w, deckBlock);
      if (p.style === 'viaduct' && !edge) put(u, D - 1, w, stoneAt(u, D - 1, w));
      const lowY = top < 0 ? g : top + 1;
      for (let y = D - (p.style === 'viaduct' && !edge ? 2 : 1); y >= lowY; y--) put(u, y, w, top >= 0 && y === top + 1 && !edge ? (ruin ? M.mossy : M.main) : stoneAt(u, y, w));
      if (top < 0) for (let y = g; y > g - 2; y--) put(u, y, w, stoneAt(u, y, w));
      if (top >= 0) for (let y = top; y > p.water; y--) { const v = at(u, y, w); if (v > 0 && bid(v) !== B.WATER) put(u, y, w, 0); }
      if (edge) {
        if (p.style === 'viaduct') {
          put(u, D + 1, w, (u - p.s0) % 4 === 0 ? log(0) : W.fence);
          if ((u - p.s0) % 4 === 0) { put(u, D + 2, w, log(0)); put(u, D + 3, w, W.fence); put(u, D + 3, w - Math.sign(w), W.fence); put(u, D + 2, w - Math.sign(w), makeBlock(B.LANTERN, LANTERN_HANGING)); }
        } else {
          const merlon = (u - p.s0) % 2 === 0;
          const gone = ruin && rnd(u, D + 1, w, 12) < 0.3;
          if (!gone) {
            put(u, D + 1, w, ruin ? stoneAt(u, D + 1, w) : M.main);
            if (merlon && !(ruin && rnd(u, D + 2, w, 13) < 0.5)) put(u, D + 2, w, ruin && rnd(u, D + 2, w, 14) < 0.5 ? M.mossyWall : M.wall);
          }
        }
        if (ruin) {
          const out = w + Math.sign(w);
          if (rnd(u, 0, w, 15) < 0.45) { const len = 2 + Math.floor(rnd(u, 1, w, 16) * Math.max(1, D - p.water - 2)); for (let k = 0; k < len; k++) { const y = D - k; if (y <= p.water) break; if (at(u, y, out) === 0) put(u, y, out, vineOn(out)); } }
        }
      }
      if (ruin && !edge && rnd(u, D + 1, w, 17) < 0.22 && at(u, D + 1, w) === 0) put(u, D + 1, w, makeBlock(CB.MOSS_CARPET));
      if (ruin && top >= 0 && !edge && rnd(u, top, w, 18) < 0.3) { const len = 1 + Math.floor(rnd(u, top, w, 19) * 3); for (let k = 0; k < len; k++) { const y = top - k; if (y <= p.water) break; if (at(u, y, w) !== 0) break; put(u, y, w, makeBlock(CB.CAVE_VINES, k ? VINE_BODY : 0)); } }
    }
    if (p.style === 'viaduct' && inSpan(u) && archTop(u) < 0) {
      for (const w of [-H - 1, H + 1]) {
        if (!inside(u, w)) continue;
        const g = groundBelow(u, w, p.water + 1);
        for (let y = p.water + 1; y > g; y--) put(u, y, w, stoneAt(u, y, w));
        put(u, p.water + 2, w, shapeBlock(M.slabMat, true, (side(-w)) << 5));
      }
    }
  }

  const ends: [number, 1 | -1][] = [[p.s0 - 1, -1], [p.s1 + 1, 1]];
  for (const [ue, dir] of ends) for (const w of [-H, H]) {
    if (!inside(ue, w)) continue;
    const g = groundBelow(ue, w, D + 3);
    if (p.style === 'footbridge') {
      for (let y = Math.max(g + 1, D - 3); y <= D + 3; y++) put(ue, y, w, log(0));
      put(ue, D + 4, w, W.fence);
      if (inside(ue - dir, w)) { put(ue - dir, D + 4, w, W.fence); put(ue - dir, D + 3, w, makeBlock(B.LANTERN, LANTERN_HANGING)); }
    } else if (p.style === 'keep' || p.style === 'ruin') {
      const h = p.style === 'keep' ? 4 : 2 + Math.floor(rnd(ue, 0, w, 20) * 3);
      for (let y = g; y <= D + h; y++) put(ue, y, w, stoneAt(ue, y, w));
      if (p.style === 'keep') { put(ue, D + h + 1, w, M.crown); put(ue, D + h + 2, w, M.wall); put(ue, D + h + 3, w, makeBlock(B.LANTERN, 0)); }
      else if (rnd(ue, 1, w, 21) < 0.6) put(ue, D + h + 1, w, makeBlock(CB.MOSS_CARPET));
    } else {
      for (let y = g; y <= D + 2; y++) put(ue, y, w, y > D ? log(0) : stoneAt(ue, y, w));
      put(ue, D + 3, w, makeBlock(B.LANTERN, 0));
    }
  }
  if (p.style === 'ruin') {
    for (const [ue, dir] of ends) {
      const u = ue - dir * 2, w = (p.seed & 1) ? H + 2 : -H - 2;
      if (!inside(u, w) || rnd(u, 0, w, 22) < 0.35) continue;
      const g = groundBelow(u, w, D + 6);
      if (g <= p.water) continue;
      const top = at(u, g, w);
      if (bid(top) !== B.GRASS && bid(top) !== B.DIRT) continue;
      const hgt = 4 + Math.floor(rnd(u, g, w, 23) * 2);
      for (let y = g + 1; y <= g + hgt; y++) put(u, y, w, makeBlock(B.OAK_LOG, 0));
      for (let dy = -1; dy <= 1; dy++) for (let du = -2; du <= 2; du++) for (let dw = -2; dw <= 2; dw++) {
        if (Math.abs(du) + Math.abs(dw) + Math.abs(dy) * 2 > 3) continue;
        const y = g + hgt + dy;
        if (at(u + du, y, w + dw) === 0) put(u + du, y, w + dw, makeBlock(B.OAK_LEAVES));
      }
    }
    for (let u = p.s0; u <= p.s1; u++) for (const w of [-H - 2, H + 2]) if (inside(u, w) && rnd(u, 0, w, 25) < 0.18 && bid(at(u, p.water, w)) === B.WATER && at(u, p.water + 1, w) === 0) put(u, p.water + 1, w, makeBlock(B.LILY_PAD));
  }
}
