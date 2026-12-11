import { B, CB, NB, PB, VB, OB, FB, WB, SB, COLORS, DIRT_PATH, FENCE_BASE, STRAW_BED, WOOL_SHAPE0, BAMBOO_THICK, FACING_DIRS, CAMPFIRE_LIT, COPPER_IDS, LOG_VALUES, statueId, STATUE_POSE_SHIFT, makeBlock, bid, woolId, shapeBlock, candleId } from '../blocks';
import { I, toolId, toolItemId, armorId, armorItemId, spearId, explorerId } from '../items';
import { JavaRandom } from '../enchants';
import { PT } from '../brewing';
import { Rng, hash2 } from '../rng';
import type { ItemStack } from '../inventory';
import type { GenBlockEntity } from './WorldGenerator';

export const CAMP_SPACING = 37, CAMP_SEPARATION = 8, CAMP_SALT = 91231127;
export const CAMP_REGION = CAMP_SPACING * 16;

export type CampVariant = 'meadow' | 'cherry_grove' | 'forest' | 'birch_forest' | 'dappled_forest' | 'taiga' | 'snowy_taiga' | 'old_growth_spruce_taiga'
  | 'bamboo_jungle' | 'swamp' | 'savanna' | 'wooded_badlands' | 'pale_garden';
export const CAMP_MAP_VARIANTS = ['bamboo_jungle', 'cherry_grove', 'birch_forest', 'dappled_forest', 'flower_forest', 'pale_garden', 'swamp', 'windswept_forest'] as const;
export const CAMP_NAMES: Record<string, string> = {
  meadow: 'Meadow', cherry_grove: 'Cherry Grove', forest: 'Forest', birch_forest: 'Birch Forest', dappled_forest: 'Dappled Forest', taiga: 'Taiga', snowy_taiga: 'Snowy Taiga',
  old_growth_spruce_taiga: 'Old Growth Spruce Taiga', bamboo_jungle: 'Bamboo Jungle', swamp: 'Swamp', savanna: 'Savanna', wooded_badlands: 'Wooded Badlands', pale_garden: 'Pale Garden',
  flower_forest: 'Flower Forest', windswept_forest: 'Windswept Forest',
};

export function campVariant(biome: string, cold: boolean): CampVariant | null {
  switch (biome) {
    case 'meadow': case 'cherry_grove': case 'forest': case 'birch_forest': case 'dappled_forest': case 'swamp': case 'savanna': case 'pale_garden': return biome;
    case 'taiga': return cold ? 'snowy_taiga' : 'taiga';
    case 'old_growth_taiga': return 'old_growth_spruce_taiga';
    case 'jungle': return 'bamboo_jungle';
    case 'badlands': return 'wooded_badlands';
    default: return null;
  }
}

export function campChunk(seed: number, rx: number, rz: number): [number, number] {
  const r = new JavaRandom();
  r.setSeedBig(BigInt(rx) * 341873128712n + BigInt(rz) * 132897987541n + BigInt(Math.trunc(seed)) + BigInt(CAMP_SALT));
  const range = CAMP_SPACING - CAMP_SEPARATION;
  const ox = r.nextInt(range), oz = r.nextInt(range);
  return [rx * CAMP_SPACING + ox, rz * CAMP_SPACING + oz];
}

export interface CampSite { height: number; biome: string; cold: boolean; wet: boolean }
export interface CampPlan { id: string; x: number; z: number; y: number; rot: number; variant: CampVariant; seed: number; secret: boolean; bounds: { x0: number; z0: number; x1: number; z1: number } }

export function planCamp(seed: number, rx: number, rz: number, site: (x: number, z: number) => CampSite): CampPlan | null {
  const [cx, cz] = campChunk(seed, rx, rz);
  const x = cx * 16 + 8, z = cz * 16 + 8;
  const s = site(x, z);
  const variant = campVariant(s.biome, s.cold);
  if (!variant || s.wet) return null;
  let lo = s.height, hi = s.height;
  for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6], [0, -6], [0, 6], [-6, 0], [6, 0]]) {
    const q = site(x + dx, z + dz);
    if (q.wet) return null;
    lo = Math.min(lo, q.height); hi = Math.max(hi, q.height);
  }
  if (hi - lo > 6) return null;
  const h = hash2(rx, rz, seed ^ CAMP_SALT) >>> 0;
  return { id: `${rx},${rz}`, x, z, y: s.height + 1, rot: h & 3, variant, seed: h, secret: ((h >>> 2) % 49) < (FOUR_TENT_VARIANTS.has(variant) ? 18 : 19), bounds: { x0: x - 8, z0: z - 8, x1: x + 8, z1: z + 8 } };
}
const FOUR_TENT_VARIANTS = new Set<CampVariant>(['birch_forest', 'old_growth_spruce_taiga', 'snowy_taiga', 'taiga']);

interface Look { tent: [string, string]; stump: number; pad: [number, number, number]; decor: (r: Rng) => number[] }
const V = (id: number) => makeBlock(id);
const flowers = (...ids: number[]) => (r: Rng) => [V(ids[r.int(ids.length)])];
const petals = (id: number) => (r: Rng) => [makeBlock(id, r.int(4) | (r.int(4) << 2))];
const LOOKS: Record<CampVariant, Look> = {
  meadow: { tent: ['white', 'yellow'], stump: B.OAK_LOG, pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: flowers(B.DANDELION, B.POPPY, B.OXEYE_DAISY, B.AZURE_BLUET, B.CORNFLOWER) },
  cherry_grove: { tent: ['white', 'pink'], stump: LOG_VALUES[6], pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: petals(OB.PINK_PETALS) },
  forest: { tent: ['white', 'green'], stump: B.OAK_LOG, pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: flowers(B.FERN, B.POPPY, B.DANDELION) },
  birch_forest: { tent: ['white', 'light_gray'], stump: B.BIRCH_LOG, pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: flowers(B.LILY_OF_THE_VALLEY, B.FERN) },
  dappled_forest: { tent: ['white', 'orange'], stump: V(PB.POPLAR_LOG), pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: (r) => [r.next() < 0.6 ? makeBlock(PB.LEAF_LITTER, r.int(4) | (r.int(4) << 2)) : makeBlock(PB.RED_SHRUB)] },
  taiga: { tent: ['brown', 'green'], stump: B.SPRUCE_LOG, pad: [DIRT_PATH, B.GRAVEL, SB.COARSE_DIRT], decor: (r) => [r.next() < 0.4 ? makeBlock(FB.SWEET_BERRY_BUSH, 2) : V(B.FERN)] },
  snowy_taiga: { tent: ['white', 'light_blue'], stump: B.SPRUCE_LOG, pad: [DIRT_PATH, B.GRAVEL, B.SNOW], decor: flowers(B.FERN) },
  old_growth_spruce_taiga: { tent: ['brown', 'gray'], stump: B.SPRUCE_LOG, pad: [DIRT_PATH, SB.PODZOL, B.MOSSY_COBBLESTONE], decor: flowers(B.FERN, B.FERN, B.BROWN_MUSHROOM) },
  bamboo_jungle: { tent: ['lime', 'green'], stump: B.JUNGLE_LOG, pad: [DIRT_PATH, B.GRAVEL, B.DIRT], decor: (r) => Array.from({ length: 1 + r.int(3) }, () => makeBlock(WB.BAMBOO, BAMBOO_THICK)) },
  swamp: { tent: ['green', 'brown'], stump: B.OAK_LOG, pad: [DIRT_PATH, B.DIRT, B.CLAY], decor: flowers(B.BLUE_ORCHID, B.FERN) },
  savanna: { tent: ['orange', 'yellow'], stump: LOG_VALUES[4], pad: [DIRT_PATH, B.GRAVEL, SB.COARSE_DIRT], decor: flowers(OB.SHORT_DRY_GRASS, B.DEAD_BUSH) },
  wooded_badlands: { tent: ['red', 'orange'], stump: B.OAK_LOG, pad: [SB.COARSE_DIRT, SB.RED_SAND, B.GRAVEL], decor: flowers(B.DEAD_BUSH, OB.SHORT_DRY_GRASS) },
  pale_garden: { tent: ['light_gray', 'gray'], stump: V(VB.PALE_OAK_LOG), pad: [DIRT_PATH, B.GRAVEL, VB.PALE_MOSS_BLOCK], decor: (r) => [r.next() < 0.6 ? makeBlock(VB.PALE_MOSS_CARPET) : makeBlock(VB.CLOSED_EYEBLOSSOM)] },
};

export type CampContainer = 'barrel' | 'chest' | 'secret';
export interface CampLayout {
  blocks: Map<string, number>;
  clear: Set<string>;
  containers: { x: number; y: number; z: number; kind: CampContainer }[];
  cushions: { x: number; y: number; z: number; color: number; yaw: number }[];
  decor: { x: number; z: number; v: number[] }[];
}

const layouts = new Map<string, CampLayout>();
const k3 = (x: number, y: number, z: number) => `${x},${y},${z}`;

export function campLayout(p: CampPlan): CampLayout {
  const hit = layouts.get(p.id + ':' + p.seed);
  if (hit) return hit;
  const r = new Rng(p.seed ^ 0x63616d70);
  const L = LOOKS[p.variant];
  const out: CampLayout = { blocks: new Map(), clear: new Set(), containers: [], cushions: [], decor: [] };
  const rot = p.rot;
  const wx = (u: number, v: number) => p.x + (rot === 0 ? u : rot === 1 ? -v : rot === 2 ? -u : v);
  const wz = (u: number, v: number) => p.z + (rot === 0 ? v : rot === 1 ? u : rot === 2 ? -v : -u);
  const face = (du: number, dv: number) => FACING_DIRS.findIndex(([dx, dz]) => dx === wx(du, dv) - wx(0, 0) && dz === wz(du, dv) - wz(0, 0));
  const put = (u: number, y: number, v: number, val: number) => out.blocks.set(k3(wx(u, v), p.y + y, wz(u, v)), val);
  const y0 = 0;
  const pad = (u: number, v: number) => { const t = r.next(); put(u, -1, v, V(t < 0.55 ? L.pad[0] : t < 0.8 ? L.pad[1] : L.pad[2])); for (let y = 0; y < 6; y++) out.clear.add(k3(wx(u, v), p.y + y, wz(u, v))); };
  for (let u = -4; u <= 4; u++) for (let v = -6; v <= 5; v++) {
    const inTent = Math.abs(u) <= 2 && v >= 1;
    const d = Math.hypot(u / 3.8, (v + 2) / 3.6);
    if (inTent || d < 1 || (d < 1.25 && r.next() < 0.5)) pad(u, v);
  }
  const [prim, acc] = L.tent.map((c) => COLORS.indexOf(c as typeof COLORS[number]));
  const stair = (ci: number, du: number) => shapeBlock(WOOL_SHAPE0 + ci, true, face(du, 0) << 5);
  for (let v = 2; v <= 5; v++) {
    put(-2, y0, v, stair(prim, 1)); put(2, y0, v, stair(prim, -1));
    put(-1, y0 + 1, v, stair(acc, 1)); put(1, y0 + 1, v, stair(acc, -1));
    put(0, y0 + 2, v, shapeBlock(WOOL_SHAPE0 + acc, false));
  }
  put(0, y0 + 2, 1, shapeBlock(WOOL_SHAPE0 + acc, false));
  for (const u of [-1, 0, 1]) put(u, y0, 5, woolId(COLORS[prim]));
  put(0, y0 + 1, 5, woolId(COLORS[acc]));
  put(0, y0, 1, makeBlock(FENCE_BASE)); put(0, y0 + 1, 1, makeBlock(FENCE_BASE));
  const tentA: CampContainer = r.next() < 0.5 ? 'barrel' : 'chest';
  put(-1, y0, 4, tentA === 'barrel' ? B.BARREL : makeBlock(B.CHEST, face(0, -1)));
  out.containers.push({ x: wx(-1, 4), y: p.y, z: wz(-1, 4), kind: tentA });
  const back = r.int(3);
  if (back === 0) put(1, y0, 4, V(B.WORKBENCH));
  else if (back === 1) put(1, y0, 4, V(B.CAULDRON));
  else { put(1, y0, 4, B.BARREL); out.containers.push({ x: wx(1, 4), y: p.y, z: wz(1, 4), kind: 'barrel' }); }
  if (r.next() < 0.6) put(0, y0, 3, makeBlock(STRAW_BED, face(0, 1)));
  put(0, y0, -2, makeBlock(CB.CAMPFIRE, face(0, 1) & ~CAMPFIRE_LIT));
  const siteA: CampContainer = r.next() < 0.5 ? 'barrel' : 'chest';
  put(2, y0, -3, siteA === 'barrel' ? B.BARREL : makeBlock(B.CHEST, face(-1, 0)));
  out.containers.push({ x: wx(2, -3), y: p.y, z: wz(2, -3), kind: siteA });
  if (p.secret) {
    put(-2, y0, -3, B.BARREL);
    out.containers.push({ x: wx(-2, -3), y: p.y, z: wz(-2, -3), kind: 'barrel' });
    put(-2, -1, -3, makeBlock(COPPER_IDS.chest[0][3], face(0, -1)));
    out.containers.push({ x: wx(-2, -3), y: p.y - 1, z: wz(-2, -3), kind: 'secret' });
  }
  const seats: [number, number][] = [[-2, -1], [2, -1], [0, -4], [-1, -4]];
  const n = 1 + r.int(3);
  for (let i = 0; i < n; i++) {
    const [u, v] = seats[i];
    if (i < 2 || r.next() < 0.5) {
      put(u, -1, v, V(L.pad[1]));
      out.cushions.push({ x: wx(u, v), y: p.y, z: wz(u, v), color: r.int(16), yaw: Math.atan2(-(wx(0, -2) - wx(u, v)), -(wz(0, -2) - wz(u, v))) });
    } else put(u, y0, v, L.stump);
  }
  const m = 5 + r.int(5);
  for (let i = 0; i < m; i++) {
    const a = r.next() * Math.PI * 2, d = 4.5 + r.next() * 2.5;
    const u = Math.round(Math.cos(a) * d), v = Math.round(Math.sin(a) * d) - 1;
    out.decor.push({ x: wx(u, v), z: wz(u, v), v: L.decor(r) });
  }
  if (layouts.size > 64) layouts.clear();
  layouts.set(p.id + ':' + p.seed, out);
  return out;
}

export function campStatue(p: CampPlan): { x: number; y: number; z: number; v: number } | null {
  const r = new Rng(p.seed ^ 0x67756c6d);
  if (r.next() >= 0.5) return null;
  const L = campLayout(p);
  const rot = p.rot;
  const wx = (u: number, v: number) => p.x + (rot === 0 ? u : rot === 1 ? -v : rot === 2 ? -u : v);
  const wz = (u: number, v: number) => p.z + (rot === 0 ? v : rot === 1 ? u : rot === 2 ? -v : -u);
  const taken = new Set([...L.cushions.map((c) => `${c.x},${c.z}`), ...L.containers.map((c) => `${c.x},${c.z}`)]);
  for (const [u, v] of [[-1, -1], [1, -1], [1, -4], [-2, -2], [2, -2]]) {
    const x = wx(u, v), z = wz(u, v);
    if (taken.has(`${x},${z}`) || L.blocks.has(k3(x, p.y, z)) || !L.blocks.has(k3(x, p.y - 1, z))) continue;
    const dx = wx(0, -2) - x, dz = wz(0, -2) - z;
    const face = Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0);
    return { x, y: p.y, z, v: makeBlock(statueId(3), face | (r.int(4) << STATUE_POSE_SHIFT)) };
  }
  return null;
}

type Set3 = (x: number, y: number, z: number, v: number) => void;
type Get3 = (x: number, y: number, z: number) => number;
const SOFT = (v: number) => {
  const id = bid(v);
  return id === 0 || id === B.TALL_GRASS || id === B.FERN || id === B.DEAD_BUSH || id === PB.LEAF_LITTER || id === OB.SHORT_DRY_GRASS || id === OB.TALL_DRY_GRASS || id === VB.PALE_MOSS_CARPET || id === CB.MOSS_CARPET || id === OB.PINK_PETALS || id === OB.WILDFLOWERS || id === OB.BUSH;
};

export function stampCamp(p: CampPlan, bx: number, bz: number, set: Set3, get: Get3, entities: GenBlockEntity[], top: number, statues = false): void {
  const L = campLayout(p);
  const inChunk = (x: number, z: number) => x >= bx && x < bx + 16 && z >= bz && z < bz + 16;
  for (const key of L.clear) {
    const [x, y, z] = key.split(',').map(Number);
    if (inChunk(x, z) && y < top) set(x - bx, y, z - bz, 0);
  }
  const fills = new Set<string>();
  for (const [key, v] of L.blocks) {
    const [x, y, z] = key.split(',').map(Number);
    if (!inChunk(x, z) || y >= top || y < 1) continue;
    set(x - bx, y, z - bz, v);
    if (y === p.y - 1) fills.add(`${x},${z}`);
  }
  for (const c of fills) {
    const [x, z] = c.split(',').map(Number);
    let fill = V(B.DIRT);
    for (let y = p.y - 2; y > 1 && y > p.y - 12; y--) { const w = get(x - bx, y, z - bz); if (w !== 0 && bid(w) !== B.WATER && !SOFT(w)) { fill = bid(w) === B.GRASS || bid(w) === B.SNOWY_GRASS ? V(B.DIRT) : w; break; } }
    for (let y = p.y - 2, n = 0; y > 1 && n < 8; y--, n++) {
      const w = get(x - bx, y, z - bz);
      if (w !== 0 && bid(w) !== B.WATER && !SOFT(w)) break;
      set(x - bx, y, z - bz, fill);
    }
  }
  const st = statues ? campStatue(p) : null;
  if (st && inChunk(st.x, st.z) && st.y < top) set(st.x - bx, st.y, st.z - bz, st.v);
  const r = new Rng(p.seed ^ 0x6c6f6f74);
  for (const c of L.containers) {
    const items = campLoot(c.kind, r);
    if (inChunk(c.x, c.z)) entities.push({ x: c.x - bx, y: c.y, z: c.z - bz, type: 'chest', items });
  }
  for (const c of L.cushions) if (inChunk(c.x, c.z)) entities.push({ x: c.x - bx, y: c.y, z: c.z - bz, type: 'cushion', items: [], face: c.color, yaw: c.yaw });
  for (const d of L.decor) {
    if (!inChunk(d.x, d.z)) continue;
    const lx = d.x - bx, lz = d.z - bz;
    let y = Math.min(top - 2, p.y + 6);
    while (y > 1 && SOFT(get(lx, y, lz))) y--;
    const g = bid(get(lx, y, lz));
    if (g !== B.GRASS && g !== B.DIRT && g !== B.SNOWY_GRASS && g !== SB.PODZOL && g !== SB.COARSE_DIRT && g !== VB.PALE_MOSS_BLOCK && g !== CB.MOSS_BLOCK && g !== SB.RED_SAND && g !== B.SAND && g !== B.MUD) continue;
    d.v.forEach((v, i) => { if (y + 1 + i < top && get(lx, y + 1 + i, lz) === 0) set(lx, y + 1 + i, lz, v); });
  }
}

const u = (r: Rng, a: number, b: number) => a + r.int(b - a + 1);
type Entry = [number, number, number] | ((r: Rng) => ItemStack | null);
const e = (id: number, a: number, b = a): Entry => [id, a, b];
const roll = (r: Rng, list: Entry[]): ItemStack | null => {
  const x = list[r.int(list.length)];
  if (typeof x === 'function') return x(r);
  return { id: x[0], count: u(r, x[1], x[2]) };
};

const BARREL1: Entry[] = [e(I.ARROW, 1, 3), e(I.GLASS_BOTTLE, 1, 3), e(I.LEATHER, 1, 3), e(candleId('white'), 1, 3), e(I.BREAD, 1, 3), e(I.BOWL, 1, 2), e(I.STRING, 1, 2), e(I.CUSHION_BASE, 1, 2), e(I.RABBIT_HIDE, 1, 4), e(I.WHEAT, 1, 4), e(I.BONE, 2, 4), e(I.COAL, 2, 4), e(STRAW_BED, 2, 4), e(NB.COBWEB, 1)];
const BARREL2: Entry[] = [e(I.BUNDLE, 1), e(toolId(0, 1), 1), e(I.FISHING_ROD, 1)];
const CHEST1: Entry[] = [e(I.ARROW, 4), e(I.BONE, 2, 4), e(I.GUNPOWDER, 2, 4), e(I.GLASS_BOTTLE, 1, 4), e(I.LEATHER, 1, 4), e(I.RABBIT_HIDE, 1, 4), e(I.LEAD, 1, 3), e(candleId('white'), 1, 3), e(I.EMPTY_MAP, 1, 2), e(I.EMPTY_MAP, 1), e(NB.COBWEB, 1), e(I.COMPASS, 1), e(I.FISHING_ROD, 1), e(I.FLINT_AND_STEEL, 1), e(I.BUNDLE, 1), e(I.SADDLE, 1)];
const CHEST2: Entry[] = [e(I.BOW, 1), e(I.BUCKET, 1), e(toolItemId(6, 1), 1), e(armorItemId(5, 3), 1), e(armorItemId(5, 1), 1), e(armorItemId(5, 2), 1), e(spearId(5), 1), e(toolItemId(6, 3), 1), e(I.SPYGLASS, 1), e(I.SHEARS, 1)];
const potion = (key: string): Entry => () => ({ id: I.POTION, count: 1, pt: PT[key] });
const SECRET1: Entry[] = [e(I.AETHERITE, 1), potion('healing'), potion('leaping'), potion('night_vision'), potion('swiftness')];
const SECRET2: Entry[] = [e(I.EMPTY_MAP, 1), e(I.COPPER_INGOT, 1, 2), e(I.GOLD_INGOT, 1, 2), e(I.IRON_INGOT, 1)];
const SECRET3: Entry[] = [e(toolId(2, 1), 1), e(armorId(1, 3), 1), e(armorId(1, 2), 1), e(spearId(2), 1)];
export const SECRET_MAPS = ['buried_ancient_city_map', 'buried_trial_chambers_map', 'buried_mineshaft_map', 'desert_pyramid_map', 'jungle_pyramid_map', 'warm_ocean_ruins_map', 'woodland_mansion_map'];

export function campLoot(kind: CampContainer, r: Rng): (ItemStack | null)[] {
  const got: ItemStack[] = [];
  const add = (s: ItemStack | null) => { if (s) got.push(s); };
  if (kind === 'barrel') {
    for (let i = u(r, 4, 8); i > 0; i--) add(roll(r, BARREL1));
    for (let i = 0; i < 2; i++) add(roll(r, BARREL2));
  } else if (kind === 'chest') {
    for (let i = u(r, 4, 6); i > 0; i--) add(roll(r, CHEST1));
    for (let i = 0; i < 2; i++) add(roll(r, CHEST2));
    add({ id: explorerId('abandoned_camp_map'), count: 1 });
  } else {
    for (let i = 0; i < 2; i++) add(roll(r, SECRET1));
    for (let i = u(r, 4, 6); i > 0; i--) add(roll(r, SECRET2));
    for (let i = r.int(2); i > 0; i--) add(roll(r, SECRET3));
    const id = explorerId(SECRET_MAPS[r.int(SECRET_MAPS.length)]);
    if (id >= 0) add({ id, count: 1 });
  }
  const slots: (ItemStack | null)[] = new Array(27).fill(null);
  for (const s of got) {
    if (s.id < 0) continue;
    const free = slots.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) break;
    slots[free[r.int(free.length)]] = s;
  }
  return slots;
}

