import { SEA_LEVEL } from '../constants';
import { GH, DETAIL_LEVEL, ERA_LEVEL } from './genLevel';
import { B, makeBlock, doorMeta, FACING_DIRS, NB, FENCE_BASE, X, XV, DIRT_PATH, sp, CB } from '../blocks';
import { I, toolId } from '../items';
import { Rng, hash2 } from '../rng';
import type { ItemStack } from '../inventory';
import { PROFESSIONS, JOB_BLOCK, type Profession } from '../trades';
import type { Column, GenBlockEntity } from './WorldGenerator';
import type { Era } from './era';
import { MODERN_TEMPLATES, modernPalette, stampTemplate, templateHeight, type Template, type LootKind } from './templates';
import { Plot, home, buildTower, buildMidrise, buildTerrace, buildHouse, buildFarmhouse, buildBarn, buildField, buildPasture, furnishTemplate, type TownPal } from './townBuild';
import { eraLook, eraLamp, roundhouse, longhouse, firepit, field, domus, casa, insula, temple, granary, aqueduct, timber, brickhouse, brickterrace, market, church, windmill, forge, factory, warehouse, station, type EraLook } from './eraBuild';
import { RT, BLOCK_P, ROAD_HALF, gradeGrid, gradeProfile, segY, segTile, nodeTile } from './roads';

export const VILLAGE_REGION = 384;
export const TOWN_REACH = 256;
const VILLAGE_BIOMES = new Set(['plains', 'desert', 'snowy_tundra', 'taiga']);

type Style = 'plains' | 'desert' | 'snowy' | 'taiga';
type Kind = 'well' | 'house' | 'bighouse' | 'farm' | 'smithy' | 'library' | 'lamp' | 'park' | 'tower' | 'midrise' | 'terrace' | 'farmhouse' | 'barn' | 'field' | 'pasture'
  | 'roundhouse' | 'longhouse' | 'firepit' | 'palisade' | 'stones' | 'domus' | 'insula' | 'casa' | 'temple' | 'granary' | 'aqueduct'
  | 'timber' | 'brickhouse' | 'market' | 'church' | 'windmill' | 'forge' | 'factory' | 'warehouse' | 'station' | 'brickterrace';

interface Rect { x0: number; z0: number; x1: number; z1: number; }
interface Building extends Rect {
  kind: Kind; y: number;
  ox: number; oz: number; ux: number; uz: number; vx: number; vz: number; w: number; d: number;
  seed: number; tall?: boolean; h?: number; era?: Era;
}
export interface VillageHome { x: number; z: number; prof: Profession; ix?: number; iz?: number; }
export interface RoadTile { x: number; z: number; y?: number; k?: number }
export interface VillagePlan {
  id: string; x: number; z: number; y: number; style: Style; seed: number; era?: Era;
  roads: RoadTile[]; buildings: Building[]; homes: VillageHome[]; bounds: Rect;
}

interface Palette { wall: number; corner: number; floor: number; roof: number; base: number; path: number; }
const PALETTES: Record<Style, Palette> = {
  plains: { wall: B.OAK_PLANKS, corner: B.OAK_LOG, floor: B.OAK_PLANKS, roof: B.SPRUCE_PLANKS, base: B.COBBLESTONE, path: B.GRAVEL },
  desert: { wall: B.SANDSTONE, corner: B.SANDSTONE, floor: B.SANDSTONE, roof: B.SANDSTONE, base: B.SANDSTONE, path: B.SANDSTONE },
  snowy: { wall: B.SPRUCE_PLANKS, corner: B.SPRUCE_LOG, floor: B.SPRUCE_PLANKS, roof: B.STONE_BRICKS, base: B.STONE_BRICKS, path: B.GRAVEL },
  taiga: { wall: B.SPRUCE_PLANKS, corner: B.SPRUCE_LOG, floor: B.COBBLESTONE, roof: B.SPRUCE_PLANKS, base: B.MOSSY_COBBLESTONE, path: B.GRAVEL },
};

const SIZE: Record<Kind, [number, number]> = { well: [5, 5], house: [5, 5], bighouse: [7, 7], farm: [7, 9], smithy: [7, 6], library: [7, 7], lamp: [1, 1], park: [1, 1], tower: [11, 12], midrise: [11, 12], terrace: [20, 10], farmhouse: [9, 7], barn: [9, 13], field: [18, 20], pasture: [14, 12],
  roundhouse: [9, 9], longhouse: [15, 7], firepit: [5, 5], palisade: [1, 1], stones: [11, 11], domus: [11, 11], insula: [11, 11], casa: [9, 9], temple: [17, 22], granary: [9, 7], aqueduct: [31, 3],
  timber: [7, 8], brickhouse: [7, 8], market: [13, 9], church: [11, 15], windmill: [9, 9], forge: [9, 7], factory: [23, 12], warehouse: [15, 11], station: [15, 7], brickterrace: [20, 10] };
const TOWN_SIZE: Record<Kind, [number, number]> = { ...SIZE, house: [11, 8], bighouse: [9, 9], farm: [7, 9], smithy: [11, 7], library: [11, 9] };

const PROF_FOR: Partial<Record<Kind, Profession[]>> = {
  farmhouse: ['farmer'], barn: ['farmer', 'butcher'], midrise: ['cleric', 'mason', 'librarian'], terrace: ['fletcher', 'butcher', 'mason'],
  farm: ['farmer'], smithy: ['toolsmith', 'armorer'], library: ['librarian'],
  house: ['butcher', 'fletcher', 'farmer', 'mason'], bighouse: ['cleric', 'mason', 'fletcher', 'butcher'],
  roundhouse: ['farmer', 'shepherd', 'fletcher', 'leatherworker', 'butcher'], longhouse: ['butcher', 'leatherworker'],
  domus: ['cleric', 'librarian', 'farmer', 'mason'], insula: ['mason', 'butcher', 'fletcher'], casa: ['farmer', 'shepherd', 'mason'], temple: ['cleric'], granary: ['farmer'],
  timber: ['shepherd', 'librarian', 'fletcher', 'butcher', 'cartographer'], brickhouse: ['mason', 'cartographer', 'librarian'], market: ['farmer', 'butcher'], church: ['cleric'],
  windmill: ['farmer'], forge: ['toolsmith', 'armorer', 'weaponsmith'], factory: ['toolsmith', 'armorer'], warehouse: ['mason', 'cartographer'], station: ['cartographer'],
  brickterrace: ['fletcher', 'butcher', 'mason', 'leatherworker'],
};

const GRID_ERAS = new Set<Era>(['ancient', 'earlymodern', 'industrial', 'modern']);
export function isGridEra(e?: Era): boolean { return !!e && GRID_ERAS.has(e); }
export function heritageEra(era: Era, dist: number, on: boolean): Era {
  if (!on) return era;
  if (era === 'modern') return dist <= 0.5 ? 'earlymodern' : dist <= 1.5 ? 'industrial' : 'modern';
  if (era === 'industrial') return dist <= 0.5 ? 'earlymodern' : 'industrial';
  return era;
}

const overlap = (a: Rect, b: Rect) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.z0 <= b.z1 && b.z0 <= a.z1;

export function villageSite(seed: number, rx: number, rz: number, column: (x: number, z: number) => Column, maxH = 110): { x: number; z: number; style: Style } | null {
  const h = hash2(rx, rz, seed ^ 0x7111a6e);
  if ((h & 255) > 150) return null;
  const x = rx * VILLAGE_REGION + 80 + ((h >>> 8) % (VILLAGE_REGION - 160));
  const z = rz * VILLAGE_REGION + 80 + ((h >>> 18) % (VILLAGE_REGION - 160));
  const c = column(x, z);
  if (!VILLAGE_BIOMES.has(c.biome.id) || c.height <= SEA_LEVEL + 1 || c.height > maxH) return null;
  let lo = c.height, hi = c.height;
  for (const [dx, dz] of [[-16, 0], [16, 0], [0, -16], [0, 16]]) {
    const hh = column(x + dx, z + dz).height;
    lo = Math.min(lo, hh); hi = Math.max(hi, hh);
  }
  if (hi - lo > 8 || lo <= SEA_LEVEL) return null;
  const b = c.biome.id;
  return { x, z, style: b === 'desert' ? 'desert' : b === 'snowy_tundra' ? 'snowy' : b === 'taiga' ? 'taiga' : 'plains' };
}

export function planVillage(seed: number, rx: number, rz: number, column: (x: number, z: number) => Column, era?: Era, maxH?: number, heritage = false): VillagePlan | null {
  if (isGridEra(era) && (rx | rz) & 1) return null;
  const site = villageSite(seed, rx, rz, column, maxH);
  if (!site) return null;
  if (isGridEra(era)) return planTown(seed, rx, rz, site, column, era!, heritage);
  if (era === 'prehistoric') return planHamlet(seed, rx, rz, site, column);
  const vs = hash2(site.x, site.z, seed ^ 0x5eed);
  const rng = new Rng(vs);
  const cy = column(site.x, site.z).height;
  const occupied: Rect[] = [];
  const roads: RoadTile[] = [];
  const buildings: Building[] = [];
  const homes: VillageHome[] = [];
  const well: Building = mkBuilding('well', site.x - 2, site.z - 2, 1, 0, 0, 1, cy, vs);
  buildings.push(well); occupied.push(well);
  const dirs: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const arms: { dx: number; dz: number; len: number }[] = [];
  for (const [dx, dz] of dirs) {
    const len = 14 + rng.int(18);
    arms.push({ dx, dz, len });
    for (let t = 3; t <= len; t++) for (let w = -1; w <= 1; w++) {
      const x = site.x + dx * t + -dz * w, z = site.z + dz * t + dx * w;
      roads.push({ x, z });
    }
    const x0 = Math.min(site.x + dx * 3 - Math.abs(dz), site.x + dx * len + Math.abs(dz));
    const x1 = Math.max(site.x + dx * 3 + Math.abs(dz), site.x + dx * len - Math.abs(dz));
    const z0 = Math.min(site.z + dz * 3 - Math.abs(dx), site.z + dz * len + Math.abs(dx));
    const z1 = Math.max(site.z + dz * 3 + Math.abs(dx), site.z + dz * len - Math.abs(dx));
    occupied.push({ x0, z0, x1, z1 });
  }
  const pool: Kind[] = ['house', 'house', 'house', 'bighouse', 'farm', 'farm', 'smithy', 'library', 'house', 'farm'];
  let n = 0;
  for (const arm of arms) {
    for (let t = 6; t <= arm.len - 2; t += 8) {
      for (const side of [1, -1]) {
        if (!rng.chance(0.8)) continue;
        const kind = n < 3 ? (['farm', 'smithy', 'library'] as Kind[])[n] : pool[rng.int(pool.length)];
        const [w, d] = SIZE[kind];
        const px = -arm.dz * side, pz = arm.dx * side;
        const ox = site.x + arm.dx * t + px * 3, oz = site.z + arm.dz * t + pz * 3;
        const u0 = -Math.floor(w / 2);
        const corners = [[u0, 0], [u0 + w - 1, 0], [u0, d - 1], [u0 + w - 1, d - 1]].map(([u, v]) => [ox + arm.dx * u + px * v, oz + arm.dz * u + pz * v]);
        const r: Rect = {
          x0: Math.min(...corners.map((c) => c[0])), x1: Math.max(...corners.map((c) => c[0])),
          z0: Math.min(...corners.map((c) => c[1])), z1: Math.max(...corners.map((c) => c[1])),
        };
        const pad = { x0: r.x0 - 1, z0: r.z0 - 1, x1: r.x1 + 1, z1: r.z1 + 1 };
        if (occupied.some((q) => overlap(q, pad))) continue;
        const cc = column((r.x0 + r.x1) >> 1, (r.z0 + r.z1) >> 1);
        if (cc.height <= SEA_LEVEL || Math.abs(cc.height - cy) > 7) continue;
        const b: Building = { ...r, kind, y: cc.height, ox, oz, ux: arm.dx, uz: arm.dz, vx: px, vz: pz, w, d, seed: hash2(ox, oz, vs) };
        buildings.push(b); occupied.push(r); n++;
        const profs = PROF_FOR[kind];
        if (profs) homes.push({ x: ox - px, z: oz - pz, prof: profs[hash2(ox, oz, vs ^ 9) % profs.length], ix: ox + px * Math.floor(d / 2), iz: oz + pz * Math.floor(d / 2) });
      }
      if (rng.chance(0.5)) {
        const lx = site.x + arm.dx * (t + 4) + -arm.dz * 2, lz = site.z + arm.dz * (t + 4) + arm.dx * 2;
        const r: Rect = { x0: lx, z0: lz, x1: lx, z1: lz };
        if (!occupied.some((q) => overlap(q, r))) {
          const lb = mkBuilding('lamp', lx, lz, 1, 0, 0, 1, column(lx, lz).height, vs);
          buildings.push(lb); occupied.push(r);
        }
      }
    }
  }
  if (homes.length < 2) homes.push({ x: site.x + 3, z: site.z, prof: 'farmer' }, { x: site.x - 3, z: site.z, prof: 'librarian' });
  const bounds: Rect = { x0: site.x, z0: site.z, x1: site.x, z1: site.z };
  for (const r of occupied) { bounds.x0 = Math.min(bounds.x0, r.x0); bounds.z0 = Math.min(bounds.z0, r.z0); bounds.x1 = Math.max(bounds.x1, r.x1); bounds.z1 = Math.max(bounds.z1, r.z1); }
  return { id: `${rx},${rz}`, x: site.x, z: site.z, y: cy, style: site.style, seed: vs, roads, buildings, homes, bounds };
}

function planTown(seed: number, rx: number, rz: number, site: { x: number; z: number; style: Style }, column: (x: number, z: number) => Column, era: Era = 'modern', heritage = false): VillagePlan | null {
  const vs = hash2(site.x, site.z, seed ^ 0x5eed);
  const rng = new Rng(vs ^ 0x70e7);
  const P = BLOCK_P, H = ROAD_HALF;
  const cap = era === 'modern' || era === 'industrial' ? 4 : 3;
  const kx = Math.min(cap, 2 + rng.int(3)), kz = Math.min(cap, 2 + rng.int(3));
  const cy = column(site.x, site.z).height;
  const nx = (i: number) => site.x + i * P, nz = (j: number) => site.z + j * P;
  const raw: number[][] = [], ground: number[][] = [];
  for (let i = -kx; i <= kx; i++) {
    const col: number[] = [], gr: number[] = [];
    for (let j = -kz; j <= kz; j++) {
      const hs = [[0, 0], [-3, -3], [3, -3], [-3, 3], [3, 3]].map(([dx, dz]) => column(nx(i) + dx, nz(j) + dz).height).sort((a, b) => a - b);
      gr.push(i === 0 && j === 0 ? cy : hs[2]);
      col.push(i === 0 && j === 0 ? cy : Math.max(SEA_LEVEL + 1, hs[2]));
    }
    raw.push(col); ground.push(gr);
  }
  const skip = ground.map((c, i) => c.map((g, j) => !(i === kx && j === kz) && (g <= SEA_LEVEL || Math.abs(g - cy) > 48)));
  const hh = gradeGrid(raw, kx, kz, 16, skip);
  const ny = (i: number, j: number) => hh[i + kx][j + kz];
  const nodeOk = (i: number, j: number) => { const g = ground[i + kx][j + kz]; return !skip[i + kx][j + kz] && g > SEA_LEVEL && g - ny(i, j) <= 10 && ny(i, j) - g <= 16; };
  const segOk = (i: number, j: number, di: number, dj: number) => {
    if (!nodeOk(i, j) || !nodeOk(i + di, j + dj)) return false;
    for (const t of [P >> 2, P >> 1, (3 * P) >> 2]) {
      const g = column(nx(i) + di * t, nz(j) + dj * t).height, d = g - segY(ny(i, j), ny(i + di, j + dj), t);
      if (d > 12 || d < -32) return false;
    }
    return true;
  };
  const sk = (i: number, j: number, di: number, dj: number) => `${i},${j},${di}`;
  const good = new Set<string>();
  for (let i = -kx; i <= kx; i++) for (let j = -kz; j <= kz; j++) {
    if (i < kx && segOk(i, j, 1, 0)) good.add(sk(i, j, 1, 0));
    if (j < kz && segOk(i, j, 0, 1)) good.add(sk(i, j, 0, 1));
  }
  const reach = new Set<string>(['0,0']);
  const queue: [number, number][] = [[0, 0]];
  while (queue.length) {
    const [i, j] = queue.shift()!;
    for (const [di, dj, a, b] of [[1, 0, i, j], [-1, 0, i - 1, j], [0, 1, i, j], [0, -1, i, j - 1]]) {
      if (!good.has(sk(a, b, Math.abs(di), Math.abs(dj)))) continue;
      const k = `${i + di},${j + dj}`;
      if (!reach.has(k)) { reach.add(k); queue.push([i + di, j + dj]); }
    }
  }
  const seg = (i: number, j: number, di: number, dj: number) => good.has(sk(i, j, di, dj)) && reach.has(`${i},${j}`);
  let segs = 0;
  for (let i = -kx; i <= kx; i++) for (let j = -kz; j <= kz; j++) { if (seg(i, j, 1, 0)) segs++; if (seg(i, j, 0, 1)) segs++; }
  if (segs < 8) return null;
  const tiles = new Map<string, RoadTile>();
  const put = (x: number, z: number, y: number, k: number) => { const key = `${x},${z}`; if (!tiles.has(key)) tiles.set(key, { x, z, y, k }); };
  const occupied: Rect[] = [];
  for (let i = -kx; i <= kx; i++) for (let j = -kz; j <= kz; j++) {
    if (!reach.has(`${i},${j}`)) continue;
    const open = { e: seg(i, j, 1, 0), w: seg(i - 1, j, 1, 0), s: seg(i, j, 0, 1), n: seg(i, j - 1, 0, 1) };
    for (let dz = -H; dz <= H; dz++) for (let dx = -H; dx <= H; dx++) put(nx(i) + dx, nz(j) + dz, ny(i, j), nodeTile(dx, dz, open, i === 0 && j === 0));
    occupied.push({ x0: nx(i) - H, x1: nx(i) + H, z0: nz(j) - H, z1: nz(j) + H });
  }
  for (let i = -kx; i <= kx; i++) for (let j = -kz; j <= kz; j++) {
    if (seg(i, j, 1, 0)) {
      for (let t = H + 1; t <= P - H - 1; t++) for (let w = -H; w <= H; w++) put(nx(i) + t, nz(j) + w, segY(ny(i, j), ny(i + 1, j), t), segTile(t, w));
      occupied.push({ x0: nx(i) + H + 1, x1: nx(i) + P - H - 1, z0: nz(j) - H, z1: nz(j) + H });
    }
    if (seg(i, j, 0, 1)) {
      for (let t = H + 1; t <= P - H - 1; t++) for (let w = -H; w <= H; w++) put(nx(i) + w, nz(j) + t, segY(ny(i, j), ny(i, j + 1), t), segTile(t, w));
      occupied.push({ x0: nx(i) - H, x1: nx(i) + H, z0: nz(j) + H + 1, z1: nz(j) + P - H - 1 });
    }
  }
  const buildings: Building[] = [];
  const homes: VillageHome[] = [];
  const blocks: [number, number][] = [];
  for (let bi = -kx; bi < kx; bi++) for (let bj = -kz; bj < kz; bj++) blocks.push([bi, bj]);
  const K = Math.max(kx, kz), city = K >= 3;
  const bdist = (bi: number, bj: number) => Math.max(Math.abs(bi + 0.5), Math.abs(bj + 0.5));
  const density = (bi: number, bj: number) => 1 - (bdist(bi, bj) - 0.5) / K;
  const cbd = (bi: number, bj: number) => city && bdist(bi, bj) <= (K >= 4 ? 1.5 : 0.5);
  const townEra = era;
  const eraAt = (bi: number, bj: number): Era => heritageEra(era, bdist(bi, bj), heritage);
  const ring = blocks.filter(([bi, bj]) => !cbd(bi, bj) && density(bi, bj) > 0.15);
  const pick = () => ring.length ? ring.splice(rng.int(ring.length), 1)[0] : [99, 99];
  const school = pick(), park = pick();
  const place = (kind: Kind, ox0: number, oz0: number, ux: number, uz: number, vx: number, vz: number, t: number, ya: number, yb: number, extra: Partial<Building> = {}, size?: [number, number], setback = H + 2, slack = 8) => {
    const [w, d] = size ?? TOWN_SIZE[kind];
    const ox = ox0 + ux * t + vx * setback, oz = oz0 + uz * t + vz * setback;
    const u0 = -Math.floor(w / 2);
    const cs = [[u0, 0], [u0 + w - 1, 0], [u0, d - 1], [u0 + w - 1, d - 1]].map(([u, v]) => [ox + ux * u + vx * v, oz + uz * u + vz * v]);
    const r: Rect = { x0: Math.min(...cs.map((c) => c[0])), x1: Math.max(...cs.map((c) => c[0])), z0: Math.min(...cs.map((c) => c[1])), z1: Math.max(...cs.map((c) => c[1])) };
    if (occupied.some((q) => overlap(q, { x0: r.x0 - 1, z0: r.z0 - 1, x1: r.x1 + 1, z1: r.z1 + 1 }))) return false;
    const y = segY(ya, yb, t);
    const cc = column((r.x0 + r.x1) >> 1, (r.z0 + r.z1) >> 1);
    if (cc.height <= SEA_LEVEL || Math.abs(cc.height - y) > slack) return false;
    const b: Building = { ...r, kind, y, ox, oz, ux, uz, vx, vz, w, d, seed: hash2(ox, oz, vs), ...extra };
    buildings.push(b); occupied.push(r);
    const profs = PROF_FOR[kind];
    if (profs) homes.push({ x: ox - vx, z: oz - vz, prof: profs[hash2(ox, oz, vs ^ 9) % profs.length], ix: ox + vx * Math.floor(d / 2), iz: oz + vz * Math.floor(d / 2) });
    return true;
  };
  type Put = (kind: Kind, t: number, extra?: Partial<Building>, size?: [number, number], setback?: number, slack?: number) => boolean;
  const eraSide = (zone: string, D: number, civic: boolean, si: number, put0: Put, era: Era) => {
    const put: Put = era === townEra ? put0 : (kind, t, extra = {}, size, setback, slack) => put0(kind, t, { ...extra, era }, size, setback, slack);
    const row = (kind: Kind, size: [number, number], extra: () => Partial<Building> = () => ({})) => { for (const t of size[0] <= 7 ? [8, 16, 24] : [11, 23]) put(kind, t, extra(), size); };
    if (era === 'ancient') {
      if (civic) { if (si === 0) put('temple', 17, {}, [17, 22], H + 2, 10); return; }
      if (zone === 'cbd') return row('insula', [11, 11], () => ({ h: 3 + (rng.chance(0.4) ? 1 : 0) }));
      if (zone === 'inner') return row(rng.chance(0.7) ? 'domus' : 'insula', [11, 11], () => ({ h: 2 }));
      if (zone === 'rural') { if (si === 0) { put('domus', 11, {}, [11, 11]); put('farm', 23, {}, [11, 10]); } else row('farm', [11, 10]); return; }
      for (const t of [11, 23]) put(rng.chance(0.15) ? 'granary' : 'casa', t, {}, rng.chance(0.15) ? [9, 7] : [9, 9]);
      return;
    }
    if (era === 'earlymodern') {
      if (civic) { if (si === 0) put('market', 17, {}, [13, 9]); else put('church', 17, {}, [11, 15], H + 2, 10); return; }
      if (zone === 'cbd') return row('brickhouse', [7, 8], () => ({ h: 2 + (rng.chance(0.5) ? 1 : 0) }));
      if (zone === 'inner') return row(rng.chance(0.25) ? 'brickhouse' : 'timber', [7, 8], () => ({ h: 2 }));
      if (zone === 'rural') { if (si === 0) { put('farmhouse', 11, {}, [9, 7]); put('windmill', 23, {}, [9, 9], H + 2, 10); } else row('farm', [11, 10]); return; }
      for (const t of [11, 23]) put(rng.chance(0.1) ? 'forge' : 'timber', t, {}, rng.chance(0.1) ? [9, 7] : [9, 8]);
      return;
    }
    if (civic) { if (si === 0) put('library', 17, { h: 2 }, [11, 9]); else put('warehouse', 17, {}, [15, 11], H + 2, 10); return; }
    if (zone === 'cbd') {
      const q = rng.next();
      if (q < 0.45) { put('factory', 17, {}, [23, 12], H + 2, 10); return; }
      if (q < 0.75) { put('warehouse', 17, {}, [15, 11], H + 2, 10); return; }
      return row('brickhouse', [7, 8], () => ({ h: 3 }));
    }
    if (zone === 'inner') { if (rng.chance(0.7)) put('brickterrace', 17, {}, [20, 10]); else row('brickhouse', [7, 8], () => ({ h: 2 + (rng.chance(0.4) ? 1 : 0) })); return; }
    if (zone === 'rural') { if (si === 0) { put('farmhouse', 11, {}, [9, 7]); put('farm', 23, {}, [11, 10]); } else row('farm', [11, 10]); return; }
    if (rng.chance(0.45)) { put('brickterrace', 17, {}, [20, 10]); return; }
    for (const t of [11, 23]) put(rng.chance(0.08) ? 'forge' : 'brickhouse', t, { h: 2 }, rng.chance(0.08) ? [9, 7] : [9, 8]);
  };
  for (const [bi, bj] of blocks) {
    const X = nx(bi), Z = nz(bj);
    if (bi === park[0] && bj === park[1] && (seg(bi, bj, 1, 0) || seg(bi, bj + 1, 1, 0))) {
      const y = Math.round((ny(bi, bj) + ny(bi + 1, bj) + ny(bi, bj + 1) + ny(bi + 1, bj + 1)) / 4);
      const r: Rect = { x0: X + H + 2, z0: Z + H + 2, x1: X + P - H - 2, z1: Z + P - H - 2 };
      buildings.push({ ...r, kind: 'park', y, ox: r.x0, oz: r.z0, ux: 1, uz: 0, vx: 0, vz: 1, w: r.x1 - r.x0 + 1, d: r.z1 - r.z0 + 1, seed: hash2(X, Z, vs) });
      occupied.push(r);
      continue;
    }
    const D = density(bi, bj);
    const edge = bi === -kx || bi === kx - 1 || bj === -kz || bj === kz - 1;
    const zone = cbd(bi, bj) ? 'cbd' : D > 0.5 ? 'inner' : edge && D <= 0.3 && rng.chance(0.5) ? 'rural' : 'suburb';
    const sides: [number, number, number, number, number, number, number, number][] = [
      [X, Z, 1, 0, 0, 1, ny(bi, bj), ny(bi + 1, bj)],
      [X, Z + P, 1, 0, 0, -1, ny(bi, bj + 1), ny(bi + 1, bj + 1)],
    ];
    sides.forEach(([ox, oz, ux, uz, vx, vz, ya, yb], si) => {
      if (!seg(bi, bj + si, 1, 0)) return;
      const be = eraAt(bi, bj);
      const old = be !== townEra, z2 = old && zone === 'cbd' ? 'inner' : zone, civic = old ? be === 'earlymodern' && bi === 0 && bj === 0 : bi === school[0] && bj === school[1];
      if (be !== 'modern') { eraSide(z2, D, civic, si, (kind, t, extra = {}, size, setback, slack) => place(kind, ox, oz, ux, uz, vx, vz, t, ya, yb, extra, size, setback, slack), be); return; }
      if (bi === school[0] && bj === school[1] && si === 0) { place('library', ox, oz, ux, uz, vx, vz, 17, ya, yb); return; }
      if (zone === 'cbd') {
        const tall = (lo: number) => Math.max(6, Math.min(36, Math.round((lo + 24 * D * D * (K / 4)) * (0.7 + rng.next() * 0.6))));
        if (rng.chance(0.3)) { place('tower', ox, oz, ux, uz, vx, vz, 17, ya, yb, { h: tall(12) }, [23, 12], H + 2, 10); return; }
        for (const t of [11, 23]) place('tower', ox, oz, ux, uz, vx, vz, t, ya, yb, { h: tall(8) }, [11, 12], H + 2, 10);
        return;
      }
      if (zone === 'inner') {
        if (rng.chance(0.4)) { place('terrace', ox, oz, ux, uz, vx, vz, 17, ya, yb, {}, [20, 10]); return; }
        for (const t of [11, 23]) place(rng.chance(0.2) ? 'smithy' : 'midrise', ox, oz, ux, uz, vx, vz, t, ya, yb, { h: 3 + Math.round(5 * D * (0.6 + rng.next() * 0.6)) }, undefined);
        return;
      }
      if (zone === 'rural') {
        if (si === 0) { place('farmhouse', ox, oz, ux, uz, vx, vz, 11, ya, yb); place('farm', ox, oz, ux, uz, vx, vz, 23, ya, yb); }
        else for (const t of [11, 23]) place('farm', ox, oz, ux, uz, vx, vz, t, ya, yb);
        return;
      }
      for (const t of [11, 23]) {
        const q = rng.next();
        place(q < 0.08 ? 'smithy' : 'house', ox, oz, ux, uz, vx, vz, t, ya, yb, {}, q > 0.75 ? [9, 8] : [11, 8]);
      }
    });
  }
  const rural: { x: number; z: number; dx: number; dz: number; len: number; prof: number[] }[] = [];
  for (const [i, j, dx, dz] of [[kx, 0, 1, 0], [-kx, 0, -1, 0], [0, kz, 0, 1], [0, -kz, 0, -1]] as [number, number, number, number][]) {
    if (!reach.has(`${i},${j}`)) continue;
    const x = nx(i), z = nz(j), len = 70 + rng.int(60);
    const prof = gradeProfile(x, z, dx, dz, len, 1, ny(i, j), column, SEA_LEVEL + 2);
    let end = len;
    for (let t = H + 1; t <= len; t++) { const g = column(x + dx * t, z + dz * t).height; if (g - prof[t] > 6 || prof[t] - g > 24 || (g <= SEA_LEVEL && t >= len - 8)) { end = t - 1; break; } }
    if (end < 24) continue;
    const railway = era === 'industrial' && rural.length === 0;
    rural.push({ x, z, dx, dz, len: end, prof });
    for (let t = H + 1; t <= end; t++) for (let w = -1; w <= 1; w++) put(x + dx * t - dz * w, z + dz * t + dx * w, prof[t], w !== 0 ? RT.VERGE : railway ? RT.RAIL + railShape(dx, dz, prof[t], prof[t + 1], prof[t - 1]) : RT.TRAIL);
    occupied.push({ x0: Math.min(x + dx * (H + 1), x + dx * end) - Math.abs(dz), x1: Math.max(x + dx * (H + 1), x + dx * end) + Math.abs(dz), z0: Math.min(z + dz * (H + 1), z + dz * end) - Math.abs(dx), z1: Math.max(z + dz * (H + 1), z + dz * end) + Math.abs(dx) });
  }
  for (const r of rural) {
    let farmstead = false;
    if (era !== 'modern' && r === rural[0]) {
      if (era === 'industrial' && r.len > 30) { const at = H + 14; place('station', r.x, r.z, r.dx, r.dz, -r.dz, r.dx, at, r.prof[at], r.prof[at], {}, [15, 7], 3, 6); }
      if (era === 'ancient' && r.len > 30) {
        const L = 5 * Math.floor((Math.min(r.len - 10, 61) - 1) / 5) + 1, at = H + 3 + (L >> 1);
        place('aqueduct', r.x, r.z, r.dx, r.dz, -r.dz, r.dx, at, r.prof[at], r.prof[at], {}, [L, 3], 3, 40);
      }
    }
    for (const side of [1, -1]) {
      const vx = -r.dz * side, vz = r.dx * side;
      for (let t = 12; t <= r.len - 8;) {
        const q = rng.next();
        const kind: Kind = !farmstead && t > 20 && q < 0.35 ? (era === 'ancient' ? 'domus' : 'farmhouse') : q < 0.75 ? 'field' : 'pasture';
        const size: [number, number] = kind === 'field' ? [14 + rng.int(10), 14 + rng.int(12)] : kind === 'pasture' ? [10 + rng.int(6), 9 + rng.int(6)] : kind === 'domus' ? [11, 11] : [9, 7];
        const at = t + (size[0] >> 1);
        if (at > r.len - 4) break;
        const y = r.prof[at];
        const house = kind === 'farmhouse' || kind === 'domus';
        const ok = place(kind, r.x, r.z, r.dx, r.dz, vx, vz, at, y, y, {}, size, house ? 4 : 3, house ? 6 : 3);
        if (ok && house) {
          farmstead = true;
          const [bk, bs]: [Kind, [number, number]] = era === 'ancient' ? ['granary', [9, 7]] : era === 'earlymodern' ? ['windmill', [9, 9]] : ['barn', [9, 13]];
          place(bk, r.x, r.z, r.dx, r.dz, vx, vz, at, y, y, {}, bs, 4 + size[1] + 2, 6);
        }
        t += size[0] + 2;
      }
    }
  }
  for (let j = -kz; j <= kz; j++) for (let i = -kx; i < kx; i++) for (const [t, side] of [[10, 1], [P - 10, -1]]) {
    if (!seg(i, j, 1, 0)) continue;
    const lx = nx(i) + t, lz = nz(j) + side * (H + 1);
    const r: Rect = { x0: lx, z0: lz, x1: lx, z1: lz };
    if (occupied.some((q) => overlap(q, r))) continue;
    buildings.push(mkBuilding('lamp', lx, lz, 1, 0, 0, 1, segY(ny(i, j), ny(i + 1, j), t), vs)); occupied.push(r);
  }
  for (let i = -kx; i <= kx; i++) for (let j = -kz; j < kz; j++) for (const [t, side] of [[10, -1], [P - 10, 1]]) {
    if (!seg(i, j, 0, 1)) continue;
    const lx = nx(i) + side * (H + 1), lz = nz(j) + t;
    const r: Rect = { x0: lx, z0: lz, x1: lx, z1: lz };
    if (occupied.some((q) => overlap(q, r))) continue;
    buildings.push(mkBuilding('lamp', lx, lz, 1, 0, 0, 1, segY(ny(i, j), ny(i, j + 1), t), vs)); occupied.push(r);
  }
  if (homes.length < 2) homes.push({ x: site.x + 5, z: site.z, prof: 'farmer' }, { x: site.x - 5, z: site.z, prof: 'librarian' });
  const bounds: Rect = { x0: site.x, z0: site.z, x1: site.x, z1: site.z };
  for (const r of occupied) { bounds.x0 = Math.min(bounds.x0, r.x0); bounds.z0 = Math.min(bounds.z0, r.z0); bounds.x1 = Math.max(bounds.x1, r.x1); bounds.z1 = Math.max(bounds.z1, r.z1); }
  return { id: `${rx},${rz}`, x: site.x, z: site.z, y: cy, style: site.style, seed: vs, era, roads: [...tiles.values()], buildings, homes, bounds };
}

function railShape(dx: number, dz: number, y: number, next: number | undefined, prev: number | undefined): number {
  if (next !== undefined && next === y + 1) return dx > 0 ? 2 : dx < 0 ? 3 : dz > 0 ? 5 : 4;
  if (prev !== undefined && prev === y + 1) return dx > 0 ? 3 : dx < 0 ? 2 : dz > 0 ? 4 : 5;
  return dx !== 0 ? 1 : 0;
}

function planHamlet(seed: number, rx: number, rz: number, site: { x: number; z: number; style: Style }, column: (x: number, z: number) => Column): VillagePlan | null {
  const vs = hash2(site.x, site.z, seed ^ 0x5eed);
  const rng = new Rng(vs ^ 0x4a11);
  const cy = column(site.x, site.z).height;
  const occupied: Rect[] = [], buildings: Building[] = [], homes: VillageHome[] = [];
  const tiles = new Map<string, RoadTile>();
  const track = (x: number, z: number) => { const k = `${x},${z}`; if (!tiles.has(k)) tiles.set(k, { x, z }); };
  const add = (kind: Kind, cx: number, cz: number, fx: number, fz: number, size: [number, number], slack = 5): Building | null => {
    const [w, d] = size, vx = -fx, vz = -fz, ux = -vz, uz = vx;
    const ox = cx - vx * (d >> 1), oz = cz - vz * (d >> 1), u0 = -Math.floor(w / 2);
    const cs = [[u0, 0], [u0 + w - 1, 0], [u0, d - 1], [u0 + w - 1, d - 1]].map(([u, v]) => [ox + ux * u + vx * v, oz + uz * u + vz * v]);
    const r: Rect = { x0: Math.min(...cs.map((c) => c[0])), x1: Math.max(...cs.map((c) => c[0])), z0: Math.min(...cs.map((c) => c[1])), z1: Math.max(...cs.map((c) => c[1])) };
    if (occupied.some((q) => overlap(q, { x0: r.x0 - 1, z0: r.z0 - 1, x1: r.x1 + 1, z1: r.z1 + 1 }))) return null;
    const c = column(cx, cz);
    if (c.height <= SEA_LEVEL || Math.abs(c.height - cy) > slack) return null;
    for (const [x, z] of cs) if (column(x, z).height <= SEA_LEVEL) return null;
    const b: Building = { ...r, kind, y: c.height, ox, oz, ux, uz, vx, vz, w, d, seed: hash2(ox, oz, vs) };
    buildings.push(b); occupied.push(r);
    const profs = PROF_FOR[kind];
    if (profs) homes.push({ x: ox - vx, z: oz - vz, prof: profs[hash2(ox, oz, vs ^ 9) % profs.length], ix: ox + vx * Math.floor(d / 2), iz: oz + vz * Math.floor(d / 2) });
    return b;
  };
  const face = (x: number, z: number): [number, number] => { const dx = site.x - x, dz = site.z - z; return Math.abs(dx) >= Math.abs(dz) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dz) || 1]; };
  const line = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let t = 0; t <= n; t++) {
      const x = Math.round(x0 + ((x1 - x0) * t) / Math.max(1, n)), z = Math.round(z0 + ((z1 - z0) * t) / Math.max(1, n));
      if (!occupied.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) track(x, z);
    }
  };
  if (!add('firepit', site.x, site.z, 0, -1, [5, 5], 0)) return null;
  const N = 5 + rng.int(4), R = 13 + rng.int(4), spin = rng.next() * Math.PI * 2;
  const doors: [number, number][] = [];
  for (let k = 0; k < N; k++) {
    const a = spin + (Math.PI * 2 * k) / N + (rng.next() - 0.5) * 0.3;
    const hx = site.x + Math.round(Math.cos(a) * R), hz = site.z + Math.round(Math.sin(a) * R);
    const [fx, fz] = face(hx, hz);
    const b = add('roundhouse', hx, hz, fx, fz, k === 0 ? [11, 11] : [9, 9]);
    if (b) doors.push([b.ox - b.vx, b.oz - b.vz]);
  }
  for (let n = 0; n < 4; n++) {
    const a = spin + (Math.PI * 2 * (n + 0.5)) / N;
    const lx = site.x + Math.round(Math.cos(a) * (R + 4)), lz = site.z + Math.round(Math.sin(a) * (R + 4));
    const [fx, fz] = face(lx, lz);
    const b = add('longhouse', lx, lz, fx, fz, [15, 7]);
    if (b) { doors.push([b.ox - b.vx, b.oz - b.vz]); break; }
  }
  if (buildings.length < 4) return null;
  const Rp = R + 12;
  for (const [x, z] of doors) line(x, z, site.x, site.z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let t = 3; t <= Rp + 16; t++) {
    const x = site.x + dx * t, z = site.z + dz * t;
    if (!occupied.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)) track(x, z);
  }
  const ring: Building = { kind: 'palisade', x0: site.x - Rp, z0: site.z - Rp, x1: site.x + Rp, z1: site.z + Rp, y: cy, ox: site.x, oz: site.z, ux: 1, uz: 0, vx: 0, vz: 1, w: 2 * Rp + 1, d: 2 * Rp + 1, seed: vs };
  buildings.push(ring);
  const diag = (k: number, dist: number): [number, number] => { const a = Math.PI / 4 + (Math.PI / 2) * k + (rng.next() - 0.5) * 0.4; return [site.x + Math.round(Math.cos(a) * dist), site.z + Math.round(Math.sin(a) * dist)]; };
  const order = [0, 1, 2, 3].sort(() => rng.next() - 0.5);
  const [sx, sz] = diag(order[0], Rp + 13);
  add('stones', sx, sz, 0, -1, [11, 11], 8);
  for (const k of order.slice(1)) {
    const [fxp, fzp] = diag(k, Rp + 12);
    const [fx, fz] = face(fxp, fzp);
    add(rng.chance(0.3) ? 'pasture' : 'field', fxp, fzp, fx, fz, rng.chance(0.3) ? [10, 9] : [9, 9], 6);
  }
  if (homes.length < 2) homes.push({ x: site.x + 4, z: site.z, prof: 'farmer' }, { x: site.x - 4, z: site.z, prof: 'shepherd' });
  const bounds: Rect = { x0: ring.x0, z0: ring.z0, x1: ring.x1, z1: ring.z1 };
  for (const r of [...occupied, ...[...tiles.values()].map((t) => ({ x0: t.x, z0: t.z, x1: t.x, z1: t.z }))]) { bounds.x0 = Math.min(bounds.x0, r.x0); bounds.z0 = Math.min(bounds.z0, r.z0); bounds.x1 = Math.max(bounds.x1, r.x1); bounds.z1 = Math.max(bounds.z1, r.z1); }
  return { id: `${rx},${rz}`, x: site.x, z: site.z, y: cy, style: site.style, seed: vs, era: 'prehistoric', roads: [...tiles.values()], buildings, homes, bounds };
}

function mkBuilding(kind: Kind, x: number, z: number, ux: number, uz: number, vx: number, vz: number, y: number, seed: number): Building {
  const [w, d] = SIZE[kind];
  return { kind, x0: x, z0: z, x1: x + w - 1, z1: z + d - 1, y, ox: x, oz: z, ux, uz, vx, vz, w, d, seed: hash2(x, z, seed) };
}

type Setter = (x: number, y: number, z: number, v: number) => void;
type Getter = (x: number, y: number, z: number) => number;

const SOFT = new Set<number>([0, B.TALL_GRASS, B.FERN, B.DANDELION, B.POPPY, B.DEAD_BUSH, B.OAK_LEAVES, B.BIRCH_LEAVES, B.SPRUCE_LEAVES, B.JUNGLE_LEAVES,
  B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, B.SNOW, B.SUGAR_CANE, B.CACTUS, B.RED_MUSHROOM, B.BROWN_MUSHROOM]);

export function stampVillage(plan: VillagePlan, bx: number, bz: number, size: number, set: Setter, get: Getter, column: (x: number, z: number) => Column, entities: GenBlockEntity[], level = 7): void {
  const inChunk = (x: number, z: number) => x >= bx && x < bx + size && z >= bz && z < bz + size;
  const P = PALETTES[plan.style];
  const M = plan.era === 'modern' ? modernPalette(plan.style, plan.seed) : null;
  const S = (x: number, y: number, z: number, v: number) => { if (inChunk(x, z) && y > 0 && y < GH.top) set(x - bx, y, z - bz, v); };
  const G = (x: number, y: number, z: number) => (inChunk(x, z) ? get(x - bx, y, z - bz) : -1);

  const bb = plan.bounds;
  for (let x = Math.max(bx, bb.x0 - 3); x <= Math.min(bx + size - 1, bb.x1 + 3); x++) {
    for (let z = Math.max(bz, bb.z0 - 3); z <= Math.min(bz + size - 1, bb.z1 + 3); z++) {
      const h = column(x, z).height;
      for (let y = h + 1; y <= Math.min(GH.top - 1, h + (M ? 72 : plan.era ? 48 : 24)); y++) { const c = G(x, y, z); if (c !== 0 && SOFT.has(c)) S(x, y, z, 0); }
    }
  }
  if (plan.era && plan.era !== 'modern') { stampEra(plan, bx, bz, S, G, inChunk, column, entities, level); return; }
  const heritageB = plan.buildings.filter((b) => b.era && b.era !== 'modern');

  for (const r of plan.roads) {
    if (!inChunk(r.x, r.z)) continue;
    if (M && r.y !== undefined) { stampRoad(r, r.y, M, S, G, column(r.x, r.z).height); continue; }
    const h = column(r.x, r.z).height;
    const top = G(r.x, h, r.z);
    if (h < SEA_LEVEL || top === B.WATER) { S(r.x, SEA_LEVEL, r.z, P.roof); continue; }
    S(r.x, h, r.z, P.path);
    if (G(r.x, h - 1, r.z) === 0) S(r.x, h - 1, r.z, P.base);
    for (let y = h + 1; y <= h + 6; y++) if (SOFT.has(G(r.x, y, r.z))) S(r.x, y, r.z, 0);
  }

  if (heritageB.length) stampEraBuildings(plan, heritageB, bx, bz, S, G, inChunk, column, entities);
  for (const b of plan.buildings) {
    if (b.x1 < bx || b.x0 >= bx + size || b.z1 < bz || b.z0 >= bz + size) continue;
    if (b.era && b.era !== 'modern') continue;
    const rr = new Rng(b.seed);
    const at = (u: number, v: number): [number, number] => [b.ox + b.ux * u + b.vx * v, b.oz + b.uz * u + b.vz * v];
    const u0 = -Math.floor(b.w / 2), u1 = u0 + b.w - 1;
    const y = b.y;
    const foundation = (x: number, z: number, top: number) => {
      for (let yy = top; yy > top - 8; yy--) { const c = G(x, yy, z); if (c !== 0 && c !== B.WATER && !SOFT.has(c)) break; S(x, yy, z, P.base); }
    };
    const clear = (x: number, z: number, from: number, to: number) => { for (let yy = from; yy <= to; yy++) S(x, yy, z, 0); };
    const front = FACING_DIRS.findIndex(([fx, fz]) => fx === -b.vx && fz === -b.vz);

    if (M) {
      if (b.kind === 'well') continue;
      if (b.kind === 'park') { stampPark(b, M, S, G); continue; }
      if (b.kind === 'lamp') {
        const x = b.x0, z = b.z0;
        settle(x, y, z, S, G, M.base, 9);
        S(x, y, z, makeBlock(M.pave));
        for (let k = 1; k <= 4; k++) S(x, y + k, z, B.IRON_BARS);
        S(x, y + 5, z, makeBlock(NB.SEA_LANTERN));
        continue;
      }
      const proc = PROCEDURAL.has(b.kind);
      const t = proc ? null : modernTemplate(b);
      const H = t ? templateHeight(t) : clearHeight(b);
      const yard = b.kind !== 'field' && b.kind !== 'pasture';
      for (let v = yard ? -1 : 0; v < b.d; v++) for (let u = u0; u <= u1; u++) {
        const [x, z] = at(u, v);
        if (!inChunk(x, z)) continue;
        settle(x, y, z, S, G, M.base);
        if (v < 0) {
          const drive = u === 0 || (b.kind === 'house' && b.w >= 11 && u >= 3 && u <= 4);
          S(x, y, z, drive ? makeBlock(M.path) : B.GRASS);
          for (let yy = y + 1; yy <= y + 6; yy++) S(x, yy, z, 0);
          if (!drive && (u === u0 || u === u1) && (b.seed >>> (u & 7)) % 3 === 0) S(x, y + 1, z, B.POPPY);
          continue;
        }
        for (let yy = y + 1; yy <= y + H + 3; yy++) S(x, yy, z, 0);
      }
      const ctx = {
        S, G, inChunk,
        chest: (x: number, yy: number, z: number, loot: LootKind) => entities.push({ x: x - bx, y: yy, z: z - bz, type: 'chest', items: lootFor(loot, rr) }),
        mob: (x: number, yy: number, z: number, type: string) => entities.push({ x: x - bx, y: yy, z: z - bz, type: 'mob', items: [], mob: type }),
        crop: (k: number) => { const c = level >= 8 ? [B.WHEAT, B.WHEAT, B.CARROTS, B.POTATOES, B.BEETROOTS][((k % 5) + 5) % 5] : B.WHEAT; return makeBlock(c, rr.int(c === B.BEETROOTS ? 4 : 8)); },
      };
      const lot = { ox: b.ox, oz: b.oz, ux: b.ux, uz: b.uz, vx: b.vx, vz: b.vz, y, w: b.w, d: b.d };
      const raw = modernPalette(plan.style, b.seed);
      if (t) {
        stampTemplate(t, lot, raw, ctx);
        if (t.id === 'shops' || t.id === 'school') furnishTemplate(new Plot(lot, ctx), t.id, new Rng(b.seed ^ 0xf00d));
        continue;
      }
      const tp: TownPal = { wall: makeBlock(raw.wall), trim: makeBlock(raw.trim), roof: makeBlock(raw.roof), floor: makeBlock(raw.floor), base: makeBlock(raw.base), accent: makeBlock(raw.accent), path: makeBlock(raw.path), glass: makeBlock(B.GLASS) };
      const plot = new Plot(lot, ctx), br = new Rng(b.seed ^ 0xb11d);
      switch (b.kind) {
        case 'tower': buildTower(plot, br, tp, b.h ?? 10); break;
        case 'midrise': case 'bighouse': buildMidrise(plot, br, tp, b.h ?? 4); break;
        case 'terrace': buildTerrace(plot, br, tp); break;
        case 'farmhouse': buildFarmhouse(plot, br); break;
        case 'barn': buildBarn(plot, br); break;
        case 'field': buildField(plot, br); break;
        case 'pasture': buildPasture(plot, br); break;
        default: buildHouse(plot, br, tp);
      }
      continue;
    }

    if (b.kind === 'lamp') {
      const x = b.x0, z = b.z0;
      foundation(x, z, y);
      S(x, y + 1, z, P.base); S(x, y + 2, z, P.corner); S(x, y + 3, z, P.corner); S(x, y + 4, z, makeBlock(B.TORCH));
      continue;
    }

    if (b.kind === 'well') {
      for (let dz = 0; dz < 5; dz++) for (let dx = 0; dx < 5; dx++) {
        const x = b.x0 + dx, z = b.z0 + dz;
        foundation(x, z, y - 1);
        S(x, y, z, P.path); clear(x, z, y + 1, y + 6);
        const edge = dx === 0 || dz === 0 || dx === 4 || dz === 4;
        if (edge) continue;
        const ring = dx === 1 || dz === 1 || dx === 3 || dz === 3;
        if (ring) { S(x, y + 1, z, P.base); if ((dx === 1 || dx === 3) && (dz === 1 || dz === 3)) { S(x, y + 2, z, P.corner); S(x, y + 3, z, P.corner); } }
        else { for (let yy = y - 3; yy <= y; yy++) S(x, yy, z, B.WATER); S(x, y - 4, z, P.base); }
        if (ring || !edge) S(x, y + 4, z, P.roof);
      }
      continue;
    }

    if (b.kind === 'farm') {
      for (let v = 0; v < b.d; v++) for (let u = u0; u <= u1; u++) {
        const [x, z] = at(u, v);
        foundation(x, z, y - 1);
        clear(x, z, y + 1, y + 5);
        const border = u === u0 || u === u1 || v === 0 || v === b.d - 1;
        if (border) S(x, y, z, P.corner);
        else if (u === 0) S(x, y, z, B.WATER);
        else { S(x, y, z, makeBlock(B.FARMLAND, 1)); const crop = level >= 8 ? [B.WHEAT, B.WHEAT, B.CARROTS, B.POTATOES, B.BEETROOTS][(b.seed >>> (Math.abs(u) & 7)) % 5] : B.WHEAT; S(x, y + 1, z, makeBlock(crop, rr.int(crop === B.BEETROOTS ? 4 : 8))); }
      }
      continue;
    }

    const big = b.kind !== 'house';
    const H = big ? 4 : 3;
    for (let v = 0; v < b.d; v++) for (let u = u0; u <= u1; u++) {
      const [x, z] = at(u, v);
      foundation(x, z, y - 1);
      S(x, y, z, P.floor);
      clear(x, z, y + 1, y + H + 5);
      const wallU = u === u0 || u === u1, wallV = v === 0 || v === b.d - 1;
      if (!wallU && !wallV) continue;
      const corner = wallU && wallV;
      for (let k = 1; k <= H; k++) {
        let blk = corner ? P.corner : k === 1 && big ? P.base : P.wall;
        const mid = (wallV && Math.abs(u) === Math.max(1, Math.floor(b.w / 4)) && u !== 0) || (wallU && v === Math.floor(b.d / 2));
        if (!corner && k === 2 && mid) blk = B.GLASS;
        S(x, y + k, z, blk);
      }
    }
    for (let k = 0; k <= Math.ceil(b.d / 2); k++) {
      const yy = y + H + 1 + k;
      for (let v = k - 1; v <= b.d - k; v++) for (let u = u0 - (k === 0 ? 1 : 0); u <= u1 + (k === 0 ? 1 : 0); u++) {
        if (v < -1 || v > b.d) continue;
        const [x, z] = at(u, v);
        const edgeU = u === u0 || u === u1;
        const rim = v === k - 1 || v === b.d - k;
        if (rim || k === 0) S(x, yy, z, P.roof);
        else if (edgeU) S(x, yy, z, P.wall);
      }
      if (b.d - 2 * k < 0) break;
    }
    const [dx, dz] = at(0, 0);
    S(dx, y + 1, dz, makeBlock(B.OAK_DOOR, doorMeta(front, false, false)));
    S(dx, y + 2, dz, makeBlock(B.OAK_DOOR, doorMeta(front, true, false)));
    const [sx, sz] = at(0, -1);
    const sh = column(sx, sz).height;
    if (sh < y) for (let yy = sh + 1; yy <= y; yy++) S(sx, yy, sz, P.base);
    clear(sx, sz, y + 1, y + 3);
    const [tx, tz] = at(0, Math.floor(b.d / 2));
    S(tx, y + H + 1, tz, B.GLOWSTONE);
    const back = b.d - 2;
    if (b.kind === 'library') {
      for (let u = u0 + 1; u <= u1 - 1; u++) { const [x, z] = at(u, back); S(x, y + 1, z, B.BOOKSHELF); S(x, y + 2, z, B.BOOKSHELF); }
      const [wx, wz] = at(u0 + 1, 1); S(wx, y + 1, wz, B.WORKBENCH);
    } else if (b.kind === 'smithy') {
      const [fx, fz] = at(u0 + 1, back); S(fx, y + 1, fz, makeBlock(B.FURNACE, front));
      const [gx, gz] = at(u0 + 2, back); S(gx, y + 1, gz, makeBlock(B.FURNACE, front));
      const [cx2, cz2] = at(u1 - 1, back);
      S(cx2, y + 1, cz2, makeBlock(B.CHEST, front));
      if (inChunk(cx2, cz2)) entities.push({ x: cx2 - bx, y: y + 1, z: cz2 - bz, type: 'chest', items: smithLoot(rr) });
      const [lx, lz] = at(u1 - 1, 1); S(lx, y + 1, lz, B.IRON_BLOCK);
    } else if (level >= DETAIL_LEVEL) {
      const ctx = {
        S, G, inChunk,
        chest: (x: number, yy: number, z: number, loot: LootKind) => entities.push({ x: x - bx, y: yy, z: z - bz, type: 'chest', items: lootFor(loot, rr) }),
        mob: () => {}, crop: () => B.WHEAT,
      };
      home(new Plot({ ox: b.ox, oz: b.oz, ux: b.ux, uz: b.uz, vx: b.vx, vz: b.vz, y, w: b.w, d: b.d }, ctx), { i0: 1, v0: 1, i1: b.w - 2, v1: b.d - 2, k: 0, h: H - 1 }, new Rng(b.seed ^ 0x40e), big ? 'ground' : 'flat', level >= ERA_LEVEL ? 'classic' : 'modern');
    } else {
      const [wx, wz] = at(u1 - 1, back); S(wx, y + 1, wz, B.WORKBENCH);
      const [bx2, bz2] = at(u0 + 1, back); S(bx2, y + 1, bz2, B.RED_WOOL);
      const [bx3, bz3] = at(u0 + 1, back - 1); S(bx3, y + 1, bz3, B.WHITE_WOOL);
      if (big) {
        const [cx3, cz3] = at(u1 - 1, 1);
        S(cx3, y + 1, cz3, makeBlock(B.CHEST, front));
        if (inChunk(cx3, cz3)) entities.push({ x: cx3 - bx, y: y + 1, z: cz3 - bz, type: 'chest', items: houseLoot(rr) });
      }
    }
  }
  if (level >= 8) {
    for (const hm of plan.homes) {
      if (hm.ix === undefined || hm.iz === undefined) continue;
      const b = plan.buildings.find((q) => hm.ix! >= q.x0 && hm.ix! <= q.x1 && hm.iz! >= q.z0 && hm.iz! <= q.z1);
      if (!b) continue;
      const jx = hm.ix + b.ux, jz = hm.iz + b.uz;
      if (!inChunk(jx, jz) || G(jx, b.y + 1, jz) !== 0) continue;
      S(jx, b.y + 1, jz, JOB_BLOCK[PROFESSIONS.indexOf(hm.prof)] ?? B.COMPOSTER);
    }
    if (M) {
      if (inChunk(plan.x, plan.z)) S(plan.x, plan.y + 1, plan.z, B.BELL);
    } else if (inChunk(plan.x + 1, plan.z + 1)) {
      const h = column(plan.x + 1, plan.z + 1).height;
      if (G(plan.x + 1, h + 1, plan.z + 1) === 0) S(plan.x + 1, h + 1, plan.z + 1, B.BELL);
    }
  }
}

interface RoadLook { road: number[]; pave: number; trail: number; base: number; deck: number; rail: number }
function roadLook(L: EraLook): RoadLook {
  const m = makeBlock;
  if (L.era === 'ancient') return L.dry
    ? { road: [m(B.CUT_SANDSTONE), m(B.SANDSTONE), m(B.SMOOTH_SANDSTONE)], pave: m(B.SMOOTH_SANDSTONE), trail: m(B.SANDSTONE), base: B.SANDSTONE, deck: m(B.CUT_SANDSTONE), rail: m(B.CUT_SANDSTONE) }
    : { road: [m(B.STONE_BRICKS), m(B.CRACKED_STONE_BRICKS), X(XV.ANDESITE), m(B.STONE_BRICKS)], pave: m(B.SMOOTH_STONE), trail: m(B.GRAVEL), base: B.STONE_BRICKS, deck: m(B.STONE_BRICKS), rail: m(B.STONE_BRICKS) };
  if (L.era === 'earlymodern') return L.dry
    ? { road: [m(B.SANDSTONE), m(B.CUT_SANDSTONE)], pave: m(B.SMOOTH_SANDSTONE), trail: sp(B.DIRT, 1), base: B.SANDSTONE, deck: m(B.SPRUCE_PLANKS), rail: m(FENCE_BASE) }
    : { road: L.cold ? [m(B.COBBLESTONE), X(XV.ANDESITE)] : [m(B.COBBLESTONE), m(B.COBBLESTONE), m(B.MOSSY_COBBLESTONE), m(B.COBBLESTONE)], pave: m(B.STONE_BRICKS), trail: m(DIRT_PATH), base: B.COBBLESTONE, deck: m(B.SPRUCE_PLANKS), rail: m(FENCE_BASE) };
  return L.dry
    ? { road: [m(B.SMOOTH_SANDSTONE), m(B.CUT_SANDSTONE)], pave: m(B.SMOOTH_STONE), trail: m(B.GRAVEL), base: B.SANDSTONE, deck: m(B.SPRUCE_PLANKS), rail: m(B.IRON_BARS) }
    : { road: [X(XV.POLISHED_ANDESITE), X(XV.ANDESITE), X(XV.POLISHED_ANDESITE), m(B.STONE)], pave: m(B.SMOOTH_STONE), trail: m(B.GRAVEL), base: B.STONE_BRICKS, deck: m(B.SPRUCE_PLANKS), rail: m(B.IRON_BARS) };
}

function stampEraRoad(r: RoadTile, y: number, look: RoadLook, S: Setter, G: Getter, h: number): void {
  const k = r.k ?? RT.TRAIL, rail = k >= RT.RAIL, rural = k === RT.TRAIL || k === RT.VERGE || rail;
  const gap = gapBelow(r.x, y, r.z, G), bridge = gap >= 4;
  const top = k === RT.ISLAND || (k === RT.VERGE && !bridge) ? B.GRASS : bridge ? look.deck : rail ? makeBlock(B.GRAVEL) : rural ? look.trail : k === RT.PAVE ? look.pave : look.road[(hash2(r.x, r.z, 0x5e77) >>> 3) % look.road.length];
  S(r.x, y, r.z, top);
  const fence = bridge && (k === RT.PAVE || k === RT.VERGE);
  if (bridge) {
    if (fence) S(r.x, y + 1, r.z, rural ? makeBlock(FENCE_BASE) : look.rail);
    S(r.x, y - 1, r.z, makeBlock(look.base));
    if ((r.x & 7) === 0 && (r.z & 7) === 0) for (let yy = y - 2; yy > y - 2 - gap && yy > 0; yy--) S(r.x, yy, r.z, makeBlock(look.base));
  } else settle(r.x, y, r.z, S, G, look.base, 13);
  for (let yy = y + (fence ? 2 : 1); yy <= Math.max(y + 6, Math.min(h + 2, y + 40)); yy++) S(r.x, yy, r.z, 0);
  if (rail) S(r.x, y + 1, r.z, makeBlock(B.RAIL, k - RT.RAIL));
  if (k === RT.ISLAND && (r.x + r.z) & 1) S(r.x, y + 1, r.z, B.POPPY);
}

const CROPS: Record<string, number[]> = { prehistoric: [B.WHEAT], ancient: [B.WHEAT, B.WHEAT, B.BEETROOTS], earlymodern: [B.WHEAT, B.WHEAT, B.POTATOES, B.CARROTS], industrial: [B.WHEAT, B.CARROTS, B.POTATOES, B.BEETROOTS] };

function eraClear(b: Building): number {
  switch (b.kind) {
    case 'temple': return 22;
    case 'factory': return 36;
    case 'church': return 26;
    case 'windmill': return 18;
    case 'insula': return (b.h ?? 3) * 4 + 8;
    case 'brickhouse': case 'library': return (b.h ?? 2) * 4 + 10;
    case 'field': case 'pasture': case 'farm': return 5;
    default: return 16;
  }
}

function stampEraBuildings(plan: VillagePlan, list: Building[], bx: number, bz: number, S: Setter, G: Getter, inChunk: (x: number, z: number) => boolean, column: (x: number, z: number) => Column, entities: GenBlockEntity[]): void {
  const looks = new Map<Era, { L: EraLook; look: RoadLook | null; base: number }>();
  for (const b of list) {
    if (b.x1 < bx || b.x0 >= bx + 16 || b.z1 < bz || b.z0 >= bz + 16) continue;
    const era = b.era ?? plan.era!;
    let lk = looks.get(era);
    if (!lk) { const L0 = eraLook(era, plan.style, plan.seed), rl = era === 'prehistoric' ? null : roadLook(L0); lk = { L: L0, look: rl, base: era === 'prehistoric' ? B.DIRT : rl!.base }; looks.set(era, lk); }
    const { L, look, base } = lk;
    const rr = new Rng(b.seed);
    const y = b.y;
    const ctx = {
      S, G, inChunk,
      chest: (x: number, yy: number, z: number, loot: LootKind) => entities.push({ x: x - bx, y: yy, z: z - bz, type: 'chest', items: lootFor(loot, rr, era) }),
      mob: (x: number, yy: number, z: number, type: string) => entities.push({ x: x - bx, y: yy, z: z - bz, type: 'mob', items: [], mob: type }),
      crop: () => B.WHEAT,
    };
    const lot = { ox: b.ox, oz: b.oz, ux: b.ux, uz: b.uz, vx: b.vx, vz: b.vz, y, w: b.w, d: b.d };
    const plot = new Plot(lot, ctx), br = new Rng(b.seed ^ 0xb11d);
    if (b.kind === 'palisade') { stampPalisade(b, L, S, G, inChunk, column); continue; }
    if (b.kind === 'stones') { stampStones(b, S, inChunk, column); continue; }
    if (b.kind === 'park') {
      if (era === 'ancient') stampForum(b, L, S, G);
      else stampPark(b, { ...modernPalette(plan.style, plan.seed), base: look!.base, path: era === 'earlymodern' ? B.COBBLESTONE : B.GRAVEL }, S, G);
      continue;
    }
    if (b.kind === 'lamp') { settle(b.x0, y, b.z0, S, G, base, 9); S(b.x0, y, b.z0, look ? look.pave : makeBlock(B.COBBLESTONE)); eraLamp(plot, L); continue; }
    if (b.kind === 'aqueduct') {
      aqueduct(plot, br, L, (i, v, k) => { const g = plot.get(i, v, k); return g !== 0 && g !== -1 && g !== B.WATER && !SOFT.has(g); });
      continue;
    }
    const u0 = -Math.floor(b.w / 2), u1 = u0 + b.w - 1;
    const yard = b.kind !== 'field' && b.kind !== 'pasture' && b.kind !== 'farm' && b.kind !== 'station' && b.kind !== 'firepit';
    const Hc = eraClear(b);
    for (let v = yard ? -1 : 0; v < b.d; v++) for (let u = u0; u <= u1; u++) {
      const x = b.ox + b.ux * u + b.vx * v, z = b.oz + b.uz * u + b.vz * v;
      if (!inChunk(x, z)) continue;
      settle(x, y, z, S, G, base);
      if (v < 0) {
        S(x, y, z, u === 0 ? (look ? look.pave : makeBlock(DIRT_PATH)) : L.dry ? makeBlock(B.SAND) : B.GRASS);
        for (let yy = y + 1; yy <= y + 6; yy++) S(x, yy, z, 0);
        continue;
      }
      S(x, y, z, L.dry ? makeBlock(B.SAND) : B.GRASS);
      for (let yy = y + 1; yy <= y + Hc + 3; yy++) S(x, yy, z, 0);
    }
    switch (b.kind) {
      case 'roundhouse': roundhouse(plot, br, L); break;
      case 'longhouse': longhouse(plot, br, L); break;
      case 'firepit': firepit(plot); break;
      case 'domus': domus(plot, br, L); break;
      case 'insula': insula(plot, br, L, b.h ?? 3); break;
      case 'temple': temple(plot, br, L); break;
      case 'granary': granary(plot, br, L); break;
      case 'timber': timber(plot, br, L, b.w >= 9); break;
      case 'brickhouse': brickhouse(plot, br, L, b.h ?? 2, era === 'industrial', 'home'); break;
      case 'library': brickhouse(plot, br, L, b.h ?? 2, true, 'school'); break;
      case 'brickterrace': brickterrace(plot, br, L); break;
      case 'market': market(plot, br, L); break;
      case 'church': church(plot, br, L); break;
      case 'windmill': windmill(plot, br, L); break;
      case 'forge': case 'smithy': forge(plot, br, L); break;
      case 'factory': factory(plot, br, L); break;
      case 'warehouse': warehouse(plot, br, L); break;
      case 'station': station(plot, br, L); break;
      case 'farmhouse': buildFarmhouse(plot, br, 'classic'); break;
      case 'barn': buildBarn(plot, br); break;
      case 'field': case 'farm': field(plot, br, CROPS[era] ?? [B.WHEAT], era === 'prehistoric'); break;
      case 'pasture': buildPasture(plot, br); break;
      default: casa(plot, br, L);
    }
  }
}

function stampEra(plan: VillagePlan, bx: number, bz: number, S: Setter, G: Getter, inChunk: (x: number, z: number) => boolean, column: (x: number, z: number) => Column, entities: GenBlockEntity[], level: number): void {
  const era = plan.era!;
  const L = eraLook(era, plan.style, plan.seed);
  const look = era === 'prehistoric' ? null : roadLook(L);
  for (const r of plan.roads) {
    if (!inChunk(r.x, r.z)) continue;
    if (look && r.y !== undefined) { stampEraRoad(r, r.y, look, S, G, column(r.x, r.z).height); continue; }
    const h = column(r.x, r.z).height;
    if (h <= SEA_LEVEL || G(r.x, h, r.z) === B.WATER) continue;
    S(r.x, h, r.z, makeBlock(DIRT_PATH));
    for (let y = h + 1; y <= h + 4; y++) if (SOFT.has(G(r.x, y, r.z))) S(r.x, y, r.z, 0);
  }
  stampEraBuildings(plan, plan.buildings, bx, bz, S, G, inChunk, column, entities);
  if (level >= 8) {
    for (const hm of plan.homes) {
      if (hm.ix === undefined || hm.iz === undefined) continue;
      const b = plan.buildings.find((q) => q.kind !== 'palisade' && hm.ix! >= q.x0 && hm.ix! <= q.x1 && hm.iz! >= q.z0 && hm.iz! <= q.z1);
      if (!b) continue;
      const jx = hm.ix + b.ux, jz = hm.iz + b.uz;
      const ky = b.kind === 'granary' || b.kind === 'temple' ? b.y + 3 : b.kind === 'station' ? b.y + 2 : b.y + 1;
      if (!inChunk(jx, jz) || G(jx, ky, jz) !== 0) continue;
      S(jx, ky, jz, JOB_BLOCK[PROFESSIONS.indexOf(hm.prof)] ?? B.COMPOSTER);
    }
    if (era !== 'prehistoric' && inChunk(plan.x, plan.z)) S(plan.x, plan.y + 1, plan.z, B.BELL);
  }
}

function stampPalisade(b: Building, L: EraLook, S: Setter, G: Getter, inChunk: (x: number, z: number) => boolean, column: (x: number, z: number) => Column): void {
  const cx = b.ox, cz = b.oz, R = (b.x1 - b.x0) / 2;
  const log = L.wood.log >= 4096 ? L.wood.log : makeBlock(L.wood.log);
  for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) {
    if (!inChunk(x, z)) continue;
    const d = Math.hypot(x - cx, z - cz);
    if (d < R - 0.5 || d > R + 0.5) continue;
    const ax = Math.abs(x - cx), az = Math.abs(z - cz);
    if (ax <= 1 || az <= 1) continue;
    const h = column(x, z).height;
    if (h <= SEA_LEVEL || G(x, h, z) === B.WATER) continue;
    settle(x, h + 1, z, S, G);
    const gate = ax === 2 || az === 2;
    const top = gate ? 5 : 4;
    for (let k = 1; k <= top; k++) S(x, h + k, z, log);
    if (gate) S(x, h + top + 1, z, makeBlock(B.TORCH));
    else if ((x + z) & 1) S(x, h + top + 1, z, makeBlock(FENCE_BASE));
  }
}

function stampStones(b: Building, S: Setter, inChunk: (x: number, z: number) => boolean, column: (x: number, z: number) => Column): void {
  const cx = (b.x0 + b.x1) >> 1, cz = (b.z0 + b.z1) >> 1;
  const mats = [makeBlock(B.STONE), makeBlock(B.MOSSY_COBBLESTONE), X(XV.ANDESITE), makeBlock(B.COBBLESTONE)];
  for (let k = 0; k < 9; k++) {
    const a = (Math.PI * 2 * k) / 9;
    const x = cx + Math.round(Math.cos(a) * 5), z = cz + Math.round(Math.sin(a) * 5);
    if (!inChunk(x, z)) continue;
    const h = column(x, z).height;
    if (h <= SEA_LEVEL) continue;
    const hs = hash2(x, z, b.seed);
    for (let yy = 1; yy <= 2 + (hs & 1); yy++) S(x, h + yy, z, mats[(hs >>> (yy + 2)) % mats.length]);
  }
  if (inChunk(cx, cz)) { const h = column(cx, cz).height; if (h > SEA_LEVEL) { S(cx, h + 1, cz, makeBlock(B.SMOOTH_STONE)); S(cx, h + 2, cz, makeBlock(CB.CAMPFIRE)); } }
}

function stampForum(b: Building, L: EraLook, S: Setter, G: Getter): void {
  const y = b.y, cxm = (b.x0 + b.x1) >> 1, czm = (b.z0 + b.z1) >> 1;
  const a = makeBlock(L.dry ? B.SMOOTH_SANDSTONE : B.SMOOTH_STONE), c = L.dry ? makeBlock(B.CUT_SANDSTONE) : X(XV.POLISHED_ANDESITE);
  const col = L.dry ? makeBlock(B.SANDSTONE) : X(XV.QUARTZ_PILLAR), cap = makeBlock(L.dry ? B.CHISELED_SANDSTONE : NB.CHISELED_QUARTZ);
  const roof = makeBlock(L.dry ? B.CUT_SANDSTONE : B.SMOOTH_STONE);
  for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) {
    if (G(x, y, z) < 0) continue;
    settle(x, y, z, S, G, L.dry ? B.SANDSTONE : B.STONE_BRICKS);
    for (let yy = y + 1; yy <= y + 10; yy++) S(x, yy, z, 0);
    const du = Math.abs(x - cxm), dv = Math.abs(z - czm), m = Math.max(du, dv);
    S(x, y, z, (x + z) & 1 ? a : c);
    if (m <= 1) { S(x, y, z, B.WATER); S(x, y - 1, z, makeBlock(B.STONE_BRICKS)); continue; }
    if (m === 2) { S(x, y + 1, z, makeBlock(B.CHISELED_STONE_BRICKS)); continue; }
    if (du === 5 && dv === 5) { S(x, y + 1, z, makeBlock(B.CHISELED_STONE_BRICKS)); S(x, y + 2, z, makeBlock(CB.CAMPFIRE, 4)); continue; }
    const ox = x - b.x0, oz = z - b.z0, ex = b.x1 - x, ez = b.z1 - z;
    const stoa = Math.min(ox, oz, ex, ez);
    if (stoa > 2) continue;
    if (stoa === 2 && (ox === 2 || ex === 2 ? oz % 3 === 2 : ox % 3 === 2)) for (let k = 1; k <= 4; k++) S(x, y + k, z, k === 4 ? cap : col);
    S(x, y + 5, z, roof);
    if (stoa === 0) S(x, y + 6, z, makeBlock(B.SMOOTH_STONE));
  }
}

function settle(x: number, y: number, z: number, S: Setter, G: Getter, base?: number, depth = 10): void {
  for (let yy = y - 1; yy > y - depth; yy--) {
    const c = G(x, yy, z);
    if (c === B.GRASS || c === B.SNOWY_GRASS || c === B.MUD) { S(x, yy, z, B.DIRT); return; }
    if (c !== 0 && c !== B.WATER && !SOFT.has(c)) return;
    if (base === undefined) return;
    S(x, yy, z, makeBlock(base));
  }
}

const PROCEDURAL = new Set<Kind>(['house', 'bighouse', 'midrise', 'tower', 'terrace', 'farmhouse', 'barn', 'field', 'pasture']);
function clearHeight(b: Building): number {
  switch (b.kind) {
    case 'tower': return (b.h ?? 10) * 4 + 18;
    case 'midrise': case 'bighouse': return (b.h ?? 4) * 4 + 6;
    case 'terrace': return 24;
    case 'field': case 'pasture': return 5;
    default: return 14;
  }
}

function modernTemplate(b: Building): Template {
  const T = MODERN_TEMPLATES;
  return b.kind === 'smithy' ? T.shops : b.kind === 'library' ? T.school : T.greenhouse;
}

function stampPark(b: Building, M: ReturnType<typeof modernPalette>, S: Setter, G: Getter): void {
  const y = b.y, cxm = (b.x0 + b.x1) >> 1, czm = (b.z0 + b.z1) >> 1;
  const r = new Rng(b.seed);
  for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) {
    if (G(x, y, z) < 0) continue;
    settle(x, y, z, S, G, M.base);
    for (let yy = y + 1; yy <= y + 12; yy++) S(x, yy, z, 0);
    const du = Math.abs(x - cxm), dv = Math.abs(z - czm), m = Math.max(du, dv);
    if (m <= 1) { S(x, y, z, B.WATER); S(x, y - 1, z, makeBlock(B.SMOOTH_STONE)); continue; }
    if (m === 2) { S(x, y, z, makeBlock(B.SMOOTH_STONE)); S(x, y + 1, z, makeBlock(B.SMOOTH_STONE)); continue; }
    if (du === 0 || dv === 0 || m === 3) { S(x, y, z, makeBlock(M.path)); continue; }
    S(x, y, z, B.GRASS);
    const ox = x - b.x0, oz = z - b.z0;
    if (ox % 7 === 3 && oz % 7 === 3) continue;
    if (r.chance(0.07)) S(x, y + 1, z, [B.POPPY, B.DANDELION, B.CORNFLOWER, B.OXEYE_DAISY][r.int(4)]);
  }
  for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) {
    if ((x - b.x0) % 7 !== 3 || (z - b.z0) % 7 !== 3 || Math.max(Math.abs(x - cxm), Math.abs(z - czm)) <= 4 || x === cxm || z === czm) continue;
    for (let k = 1; k <= 4; k++) S(x, y + k, z, B.OAK_LOG);
    for (let dy = 3; dy <= 6; dy++) {
      const rad = dy >= 6 ? 1 : 2;
      for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
        if ((dx || dz) === 0 && dy <= 4) continue;
        if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
        const px = x + dx, pz = z + dz;
        if (px < b.x0 || px > b.x1 || pz < b.z0 || pz > b.z1) continue;
        if (G(px, y + dy, pz) === 0) S(px, y + dy, pz, B.OAK_LEAVES);
      }
    }
  }
}

function gapBelow(x: number, y: number, z: number, G: Getter): number {
  let n = 0;
  for (let yy = y - 1; yy > y - 48 && yy > 0; yy--) { const c = G(x, yy, z); if (c !== 0 && c !== B.WATER && !SOFT.has(c)) break; n++; }
  return n;
}

function stampRoad(r: RoadTile, y: number, M: ReturnType<typeof modernPalette>, S: Setter, G: Getter, h: number): void {
  const rural = r.k === RT.TRAIL || r.k === RT.VERGE;
  const gap = gapBelow(r.x, y, r.z, G);
  const bridge = gap >= 4;
  const top = r.k === RT.ISLAND || (r.k === RT.VERGE && !bridge) ? B.GRASS : rural ? makeBlock(bridge ? B.SPRUCE_PLANKS : M.trail) : makeBlock(r.k === RT.PAVE ? M.pave : r.k === RT.MARK || r.k === RT.CROSS ? M.mark : M.asphalt);
  S(r.x, y, r.z, top);
  if (bridge) {
    if (r.k === RT.PAVE || r.k === RT.VERGE) S(r.x, y + 1, r.z, rural ? makeBlock(FENCE_BASE) : B.IRON_BARS);
    S(r.x, y - 1, r.z, makeBlock(rural ? B.SPRUCE_PLANKS : M.base));
    if ((r.x & 7) === 0 && (r.z & 7) === 0) for (let yy = y - 2; yy > y - 2 - gap && yy > 0; yy--) S(r.x, yy, r.z, makeBlock(rural ? B.SPRUCE_LOG : M.base));
  } else settle(r.x, y, r.z, S, G, M.base, 13);
  for (let yy = y + (bridge && (r.k === RT.PAVE || r.k === RT.VERGE) ? 2 : 1); yy <= Math.max(y + 6, Math.min(h + 2, y + 40)); yy++) S(r.x, yy, r.z, 0);
  if (r.k === RT.ISLAND && (r.x + r.z) & 1) S(r.x, y + 1, r.z, B.POPPY);
}

function lootFor(k: LootKind, r: Rng, era?: Era): (ItemStack | null)[] {
  if (k === 'hut') return fill(r, [[I.WHEAT, 2, 6, 0.6], [I.SEEDS, 2, 6, 0.5], [I.FLINT, 1, 4, 0.6], [I.BONE, 1, 4, 0.5], [I.LEATHER, 1, 3, 0.4], [I.STICK, 2, 8, 0.5], [I.RAW_PORK, 1, 3, 0.3], [I.STRING, 1, 3, 0.3], [I.APPLE, 1, 3, 0.3]]);
  if (k === 'temple') return fill(r, [[I.GOLD_NUGGET, 2, 9, 0.6], [I.GOLD_INGOT, 1, 3, 0.3], [I.EMERALD, 1, 4, 0.5], [I.LAPIS, 2, 8, 0.4], [I.BOOK, 1, 2, 0.3], [I.GLASS_BOTTLE, 1, 3, 0.3], [I.BREAD, 1, 3, 0.4], [I.QUARTZ, 2, 6, 0.3], [I.ENCHANTED_BOOK, 1, 1, 0.05]]);
  if (k === 'granary') return fill(r, [[I.WHEAT, 4, 16, 0.9], [I.SEEDS, 4, 12, 0.6], [I.BREAD, 2, 6, 0.5], [I.POTATO, 2, 6, 0.3], [B.HAY_BLOCK, 1, 3, 0.4], [I.APPLE, 1, 4, 0.4]]);
  if (k === 'factory') return fill(r, [[I.IRON_INGOT, 2, 8, 0.7], [I.COAL, 4, 16, 0.8], [B.RAIL, 4, 16, 0.5], [I.REDSTONE, 2, 8, 0.4], [I.IRON_NUGGET, 3, 9, 0.5], [I.MINECART, 1, 1, 0.15], [I.BRICK, 4, 12, 0.4], [I.COPPER_INGOT, 2, 6, 0.3], [B.POWERED_RAIL, 1, 4, 0.15]]);
  if (era === 'ancient' && k === 'house') return fill(r, [[I.BREAD, 1, 4, 0.6], [I.WHEAT, 2, 6, 0.4], [I.APPLE, 1, 3, 0.5], [I.EMERALD, 1, 2, 0.3], [I.PAPER, 1, 3, 0.3], [I.GOLD_NUGGET, 1, 4, 0.3], [I.LEATHER, 1, 3, 0.3]]);
  if (era === 'ancient' && k === 'shop') return fill(r, [[I.BREAD, 2, 6, 0.6], [I.EMERALD, 1, 4, 0.45], [I.GOLD_NUGGET, 2, 6, 0.4], [B.TERRACOTTA, 2, 6, 0.3], [I.APPLE, 1, 4, 0.4], [I.WHEAT, 2, 8, 0.4], [I.LEATHER, 1, 4, 0.3]]);
  if (era === 'earlymodern' && k === 'house') return fill(r, [[I.BREAD, 1, 4, 0.6], [I.APPLE, 1, 3, 0.5], [I.WHEAT, 2, 7, 0.4], [I.POTATO, 1, 4, 0.4], [I.EMERALD, 1, 2, 0.3], [B.TORCH, 2, 6, 0.4], [I.PAPER, 1, 4, 0.3], [I.BOOK, 1, 1, 0.2], [I.COMPASS, 1, 1, 0.05]]);
  if (era === 'earlymodern' && k === 'shop') return fill(r, [[I.BREAD, 2, 6, 0.6], [I.EMERALD, 1, 4, 0.45], [I.PAPER, 2, 8, 0.4], [I.BOOK, 1, 3, 0.3], [I.WHEAT, 2, 8, 0.3], [I.LEATHER, 1, 4, 0.3], [B.WHITE_WOOL, 2, 6, 0.3], [I.COMPASS, 1, 1, 0.08]]);
  if (era === 'industrial' && k === 'house') return fill(r, [[I.BREAD, 1, 4, 0.6], [I.COAL, 2, 8, 0.5], [I.PAPER, 1, 4, 0.3], [I.CLOCK, 1, 1, 0.08], [I.IRON_NUGGET, 2, 6, 0.4], [I.EMERALD, 1, 2, 0.3], [I.COOKIE, 2, 6, 0.4], [I.POTATO, 2, 5, 0.4]]);
  if (era === 'industrial' && k === 'shop') return fill(r, [[I.BREAD, 2, 6, 0.6], [I.COOKIE, 2, 8, 0.4], [I.EMERALD, 1, 4, 0.45], [I.IRON_INGOT, 1, 4, 0.35], [I.CLOCK, 1, 1, 0.12], [I.COMPASS, 1, 1, 0.12], [B.GLASS, 4, 12, 0.3], [I.COAL, 2, 8, 0.4], [B.RAIL, 2, 8, 0.2]]);
  if (k === 'shop') return fill(r, [[I.BREAD, 2, 6, 0.6], [I.COOKIE, 2, 8, 0.4], [I.BAKED_POTATO, 1, 4, 0.4], [I.EMERALD, 1, 4, 0.45], [I.IRON_INGOT, 1, 4, 0.35], [B.GLASS, 4, 12, 0.3], [I.CLOCK, 1, 1, 0.1], [I.COMPASS, 1, 1, 0.1]]);
  if (k === 'school') return fill(r, [[I.PAPER, 2, 9, 0.7], [I.BOOK, 1, 4, 0.5], [I.WRITABLE_BOOK, 1, 1, 0.25], [I.INK_SAC, 1, 3, 0.3], [I.FEATHER, 1, 4, 0.3], [I.APPLE, 1, 3, 0.4], [I.COMPASS, 1, 1, 0.1]]);
  if (k === 'smith') return smithLoot(r);
  return houseLoot(r);
}

function fill(r: Rng, table: [number, number, number, number][]): (ItemStack | null)[] {
  const items: (ItemStack | null)[] = new Array(27).fill(null);
  for (const [id, a, b, p] of table) {
    if (!r.chance(p)) continue;
    let slot = r.int(27);
    for (let k = 0; k < 27 && items[slot]; k++) slot = (slot + 1) % 27;
    items[slot] = { id, count: a + r.int(b - a + 1) };
  }
  return items;
}

function smithLoot(r: Rng): (ItemStack | null)[] {
  return fill(r, [[I.IRON_INGOT, 1, 5, 0.7], [I.BREAD, 1, 3, 0.5], [I.COAL, 2, 8, 0.6], [I.EMERALD, 1, 3, 0.35], [toolId(2, 0), 1, 1, 0.2], [toolId(2, 3), 1, 1, 0.15], [I.GOLD_INGOT, 1, 3, 0.2], [B.OBSIDIAN, 1, 3, 0.15]]);
}

function houseLoot(r: Rng): (ItemStack | null)[] {
  return fill(r, [[I.BREAD, 1, 4, 0.6], [I.APPLE, 1, 3, 0.5], [I.WHEAT, 2, 7, 0.4], [I.SEEDS, 2, 6, 0.4], [I.EMERALD, 1, 2, 0.3], [B.TORCH, 2, 6, 0.4], [I.PAPER, 1, 4, 0.3]]);
}
