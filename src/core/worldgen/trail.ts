import { B, NB, RB, SB, makeBlock, terracottaId, isWaterLike, bid, type DyeColor } from '../blocks';
import { SEA_LEVEL } from '../constants';
import { hash2, mix32, Rng } from '../rng';

type Set = (x: number, y: number, z: number, v: number) => void;
type Get = (x: number, y: number, z: number) => number;

export const TRAIL_REGION = 16, TRAIL_BURY = 1, TRAIL_TOWER_H = 9;
export const TRAIL_BIOMES = new Set(['taiga', 'old_growth_taiga', 'birch_forest', 'jungle']);
export const TRAIL_COMMON = 4, TRAIL_RARE = 5;
export const TRAIL_CAPS = { house: [6, 3], road: [2, 0], tower: [2, 0] } as const;

export interface TrailPiece { kind: 'tower' | 'house' | 'road'; x0: number; z0: number; x1: number; z1: number }
export interface TrailPlan { id: string; x: number; z: number; y: number; pieces: TrailPiece[]; blocks: Map<string, number>; finds: { x: number; y: number; z: number; rare: boolean; piece: number }[] }

const TINTS: DyeColor[] = ['blue', 'light_blue', 'cyan', 'yellow', 'orange', 'red', 'brown', 'white', 'light_gray'];

export function trailAnchor(seed: number, rx: number, rz: number): { cx: number; cz: number } | null {
  const h = hash2(rx, rz, seed ^ 0x7a11);
  if ((h & 7) >= 5) return null;
  return { cx: rx * TRAIL_REGION + 3 + ((h >>> 3) % (TRAIL_REGION - 6)), cz: rz * TRAIL_REGION + 3 + ((h >>> 9) % (TRAIL_REGION - 6)) };
}

export function planTrail(seed: number, rx: number, rz: number, top: (x: number, z: number) => number, biome: (x: number, z: number) => string): TrailPlan | null {
  const a = trailAnchor(seed, rx, rz);
  if (!a) return null;
  const x = a.cx * 16 + 8, z = a.cz * 16 + 8;
  if (!TRAIL_BIOMES.has(biome(x, z))) return null;
  const h = top(x, z);
  if (h <= SEA_LEVEL + 1) return null;
  const r = new Rng(mix32(seed ^ Math.imul(rx, 0x3c6ef372) ^ Math.imul(rz, 0x1b873593) ^ 0x5eed));
  const yTop = h - TRAIL_BURY, y = yTop - TRAIL_TOWER_H + 1;
  const tint = TINTS[r.int(TINTS.length)], tint2 = TINTS[r.int(TINTS.length)];
  const blocks = new Map<string, number>();
  const key = (bx: number, by: number, bz: number) => `${bx},${by},${bz}`;
  const put = (bx: number, by: number, bz: number, v: number) => blocks.set(key(bx, by, bz), v);
  const noise = (bx: number, by: number, bz: number, s: number) => hash2(bx * 31 + by, bz, seed ^ s) % 100;
  const mud = (bx: number, by: number, bz: number) => makeBlock(noise(bx, by, bz, 0x3d1) < 10 ? NB.PACKED_MUD : NB.MUD_BRICKS);
  const clay = (bx: number, by: number, bz: number) => { const n = noise(bx, by, bz, 0x8c2); return makeBlock(n < 45 ? terracottaId(tint) : n < 75 ? terracottaId(tint2) : B.TERRACOTTA); };
  const gravel = (bx: number, by: number, bz: number) => { const n = noise(bx, by, bz, 0x6a7); return n < 20 ? makeBlock(B.DIRT) : n < 28 ? makeBlock(SB.COARSE_DIRT) : makeBlock(B.GRAVEL); };
  const pieces: TrailPiece[] = [];
  const gravels: [number, number, number][][] = [];
  const floor = (pi: number, bx: number, by: number, bz: number) => { const v = gravel(bx, by, bz); put(bx, by, bz, v); if (v === makeBlock(B.GRAVEL)) gravels[pi].push([bx, by, bz]); };

  pieces.push({ kind: 'tower', x0: x - 2, z0: z - 2, x1: x + 2, z1: z + 2 }); gravels.push([]);
  for (let ty = y; ty <= yTop; ty++) for (let tx = x - 2; tx <= x + 2; tx++) for (let tz = z - 2; tz <= z + 2; tz++) {
    const edge = Math.abs(tx - x) === 2 || Math.abs(tz - z) === 2, corner = Math.abs(tx - x) === 2 && Math.abs(tz - z) === 2;
    if (edge) { if (ty === yTop && !corner && noise(tx, ty, tz, 0x11) < 35) continue; put(tx, ty, tz, corner || ty === y ? mud(tx, ty, tz) : clay(tx, ty, tz)); }
    else if (ty === y || ty === yTop - 1) floor(0, tx, ty, tz);
  }

  const free = (p: TrailPiece) => pieces.every((q) => p.x1 + 2 < q.x0 || p.x0 - 2 > q.x1 || p.z1 + 2 < q.z0 || p.z0 - 2 > q.z1);
  const houses = 2 + r.int(3);
  for (let i = 0, tries = 0; i < houses && tries < 24; tries++) {
    const ang = r.next() * Math.PI * 2, dist = 9 + r.int(8), w = 5 + r.int(4), d = 5 + r.int(4);
    const hx = Math.round(x + Math.cos(ang) * dist), hz = Math.round(z + Math.sin(ang) * dist);
    const p: TrailPiece = { kind: 'house', x0: hx - (w >> 1), z0: hz - (d >> 1), x1: hx - (w >> 1) + w - 1, z1: hz - (d >> 1) + d - 1 };
    if (!free(p)) continue;
    i++;
    const pi = pieces.push(p) - 1; gravels.push([]);
    const dx = Math.sign(x - hx), dz = Math.sign(z - hz), doorX = Math.abs(x - hx) >= Math.abs(z - hz);
    const door = doorX ? [dx > 0 ? p.x1 : p.x0, hz] : [hx, dz > 0 ? p.z1 : p.z0];
    const tall = 3 + r.int(2);
    for (let bx = p.x0; bx <= p.x1; bx++) for (let bz = p.z0; bz <= p.z1; bz++) {
      const edge = bx === p.x0 || bx === p.x1 || bz === p.z0 || bz === p.z1;
      if (!edge) { floor(pi, bx, y - 1, bz); continue; }
      put(bx, y - 1, bz, mud(bx, y - 1, bz));
      const isDoor = bx === door[0] && bz === door[1];
      const wall = tall - (noise(bx, 0, bz, 0x2f) < 30 ? 1 + (noise(bx, 1, bz, 0x2f) & 1) : 0);
      for (let k = 0; k < wall; k++) if (!(isDoor && k < 2)) put(bx, y + k, bz, k === 2 ? clay(bx, y + k, bz) : mud(bx, y + k, bz));
    }
    const sx = doorX ? x + 3 * Math.sign(hx - x) : x, sz = doorX ? z : z + 3 * Math.sign(hz - z);
    const road: TrailPiece = { kind: 'road', x0: Math.min(sx, door[0]), z0: Math.min(sz, door[1]), x1: Math.max(sx, door[0]), z1: Math.max(sz, door[1]) };
    const ri = pieces.push(road) - 1; gravels.push([]);
    const lay = (bx: number, bz: number, alongX: boolean) => { for (let o = -1; o <= 1; o++) { const [ax, az] = alongX ? [bx, bz + o] : [bx + o, bz]; if (!blocks.has(key(ax, y - 1, az))) floor(ri, ax, y - 1, az); } };
    for (let bx = Math.min(sx, door[0]); bx <= Math.max(sx, door[0]); bx++) lay(bx, sz, true);
    for (let bz = Math.min(sz, door[1]); bz <= Math.max(sz, door[1]); bz++) lay(door[0], bz, false);
  }

  const finds: TrailPlan['finds'] = [];
  pieces.forEach((p, pi) => {
    const [common, rare] = TRAIL_CAPS[p.kind];
    const pool = gravels[pi].slice();
    for (let k = 0; k < common + rare && pool.length; k++) {
      const [fx, fy, fz] = pool.splice(r.int(pool.length), 1)[0];
      const isRare = k >= common;
      finds.push({ x: fx, y: fy, z: fz, rare: isRare, piece: pi });
      put(fx, fy, fz, makeBlock(RB.SUSPICIOUS_GRAVEL, isRare ? TRAIL_RARE : TRAIL_COMMON));
    }
  });
  return { id: `r${rx},${rz}`, x, z, y, pieces, blocks, finds };
}

export function stampTrail(plan: TrailPlan, cx: number, cz: number, set: Set, get: Get, top: (lx: number, lz: number) => number): number {
  const bx = cx * 16, bz = cz * 16;
  let n = 0;
  for (const [k, v] of plan.blocks) {
    const [x, y, z] = k.split(',').map(Number);
    const lx = x - bx, lz = z - bz;
    if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 2) continue;
    if (y > top(lx, lz)) continue;
    const old = get(lx, y, lz);
    if (isWaterLike(old) || bid(old) === B.BEDROCK) continue;
    set(lx, y, lz, v);
    n++;
  }
  return n;
}
