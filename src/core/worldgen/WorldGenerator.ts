import { CHUNK_SIZE, SEA_LEVEL, CHUNK_VOLUME, WORLD_HEIGHT } from '../constants';
import { planCamp, stampCamp, CAMP_REGION, type CampPlan, type CampSite } from './camp';
import { validEra, type Era } from './era';
import { Simplex, smoothstep, lerp } from '../noise';
import { Rng, hash2, hash3, hashFloat2, mix32 } from '../rng';
import { EB, IB, VB, B, CB, FB, DOUBLE_UPPER, makeBlock, X, XV, sp, SPECIES, terracottaId, bid, VINE_BODY, DL_TILT_SHIFT, SMALL_UPPER, DRIP_DOWN, SHRIEK_SUMMON, FACING_DIRS, deepslateOreOf, PB, POPLAR_LEAVES, AXIS_X, AXIS_Z, SU, EMERALD_ORE, DIRT_PATH, FENCE_BASE } from '../blocks';
import { I, toolId } from '../items';
import { BIOMES, Biome, BiomeId, biome } from './biomes';
import type { ItemStack } from '../inventory';
import { ArenaKind, arenaLayout, generateArenaChunk } from '../labs/minigames/arena';
import { VillagePlan, VILLAGE_REGION, TOWN_REACH, planVillage, stampVillage, isGridEra } from './village';
import { boardwalkPlan } from './boardwalk';
import { BOARDWALK_LEVEL, SEABED_LEVEL, KARST2_LEVEL } from './genLevel';
import { karstOpen } from './karst';
import { wreckChunk, placeWreck } from './wreck';
import { ruinChunk, placeRuin } from './ruin';
import { RUIN_LEVEL, TRAIL_LEVEL, MANSION_LEVEL, STRONGHOLD4_LEVEL } from './genLevel';
import { planMansion, stampMansion, MANSION_REGION, mansionAnchor, type MansionPlan } from './mansion';
import { planTrail, stampTrail, TRAIL_REGION, type TrailPlan } from './trail';
import { templeChunk } from '../sim/tide';
import { TB } from '../blocks';
import { CAMP_LEVEL, STATUE_LEVEL, FROST_LEVEL, PALE_LEVEL, ECHO_LEVEL, WILD_LEVEL, TIDE_LEVEL, GEN_LEVEL, DETAIL_LEVEL, CLIMATE_LEVEL, LANDFORM_LEVEL, RIVER_LEVEL, BIOME_LEVEL, BIOME2_LEVEL, CAVE_LEVEL, STRUCT_LEVEL, DEEP_LEVEL, DEEPSLATE_TOP, DEEPSLATE_SOLID, DAPPLED_LEVEL, SULFUR_LEVEL, TALL_LEVEL, STRUCT3_LEVEL, ORDER_LEVEL, ORE_LEVEL, WATERSHED_LEVEL, BRIDGE2_LEVEL, SPRING2_LEVEL, RELIEF_LEVEL, KARST_LEVEL, PLAN_LEVEL, FLORA_LEVEL, DUSK_LEVEL, GH, topFor } from './genLevel';
import { placeDusk } from './dusk';
import { placeTide } from './tide';
import { placeGeodes, placeCities } from './echo';
import { placeWild } from './wild';
import { NetherGen, type NetherBiome } from './nether';
import { isNether, isEnd, END_X } from '../dimension';
import { EndGen } from './end';
import { PortalPlan, PORTAL_GRID, planRuinedPortal, stampRuinedPortal } from './ruinedPortal';
import { StreamNet, TRUESCALE, type NetScale } from './streams';
import type { EarthData } from '../earth/EarthData';
import { vertScale } from '../earth/projection';
import { riverWidthM } from '../earth/water';
import { grandOak, silverBirch, spire, canopyGiant, rainforestTree, duskOak } from './bigtrees';
import { TreeSet, vine, megaJungle, megaSpruce, jungleVines, hangingVines, acacia, darkOak, cherry, mangrove, hugeMushroom, iceSpike, poplar, shelfMushroom, paleOak } from './trees';
import { StructurePlan, STRONGHOLD_REGION, TRIAL_REGION, planStronghold, planTrial, stampStructure, portalRoomCenter } from './structures';
import { LandmarkKind, LandmarkPlan, LANDMARKS, LANDMARK_KINDS, SURFACE_LANDMARKS, planLandmark, stampLandmark, landmarkTouches } from './landmarks';
import { naturalDetails } from './nature';
import { BridgePlan, BRIDGE_REGION, bridgeMaterials, pickStyle, deckClearance, bridgeHalfWidth, stampBridge } from './bridges';
import { ridged, softCap, crest } from './relief';
import { KARST, KARST_BIOME, karstHost, karstCell, karstProfile, karstRock, type KarstKind, type KarstCell } from './karst';
import { Continuum, pickBiome, JAG_FALL, JAG_AMP, JAG_REACH, JAG_RELIEF, type Climate } from './continuum';

export interface Column {
  height: number;
  biome: Biome;
  temp: number;
  humid: number;
  mountain: number;
  river: number;
  water?: number;
  wlv?: number;
  hf?: number;
  jag?: number;
  lake?: boolean;
}

export interface GenBlockEntity { x: number; y: number; z: number; type: 'chest' | 'spawner' | 'trial' | 'vault' | 'mob' | 'frame' | 'hut' | 'cushion' | 'pot'; items: (ItemStack | null)[]; mob?: string; face?: number; yaw?: number; sh?: number[] }
export interface GeneratedChunk { blocks: Uint32Array; entities: GenBlockEntity[]; special?: boolean; }
export interface GenOptions { secret?: number | null; climate?: number; studio?: boolean; realistic?: boolean; earth?: EarthData | null; era?: Era; continuum?: boolean; heritage?: boolean; }
export const STUDIO_FLOOR = 6, STUDIO_PLOT = 64;

const S = CHUNK_SIZE;
const M = 5;
const RG = 16;
export const ICE_CAVE_NAME = 'Rimehollow Caverns';
const SITE_REACH = 150, PERCH = 5, KARST_LO = 0.36, KARST_HI = 0.5;
const REAL_BIOME = 8;
const W = S + M * 2;
const CONT_NET: NetScale = { minAcc: 4, node: 40, widthK: 0.34, maxWidth: 18, maxDepth: 6, valley: 3, deltaAcc: 40 };
const CONT_NET_R: NetScale = { ...CONT_NET, bank: 84, bankTail: 56, bankSlope: 0.9, cells: 3 };
const TRUESCALE_R: NetScale = { ...TRUESCALE, bank: 108, bankTail: 76, bankSlope: 0.85 };

export class WorldGenerator {
  readonly seed: number;
  private nCont: Simplex; private nErode: Simplex; private nPeak: Simplex; private nTemp: Simplex; private nHum: Simplex;
  private nDetail: Simplex; private nHill: Simplex; private nRiver: Simplex; private nLake: Simplex; private nIsland: Simplex;
  private nCave1: Simplex; private nCave2: Simplex; private nCave3: Simplex; private nRavine: Simplex; private nRavMask: Simplex;
  private nPatch: Simplex;
  private nRidge: Simplex; private nWarp: Simplex; private nValley: Simplex; private nPlateau: Simplex; private nPlatH: Simplex;
  private nHilly: Simplex; private nRoll: Simplex; private nCrag: Simplex;
  private nVariety: Simplex; private nBand: Simplex; private nLush: Simplex; private nDrip: Simplex; private nDeep: Simplex; private nSulfur: Simplex; private nKarst: Simplex;

  readonly arena: ArenaKind | null;
  private flatCol: Column | null = null;
  private campCache = new Map<string, CampPlan | null>();

  campSite(x: number, z: number): CampSite {
    const lv = this.lv, bl = this.blend, st = this.sites;
    this.lv = GEN_LEVEL; this.blend = null; this.sites = null;
    try {
      const c = this.column(x, z);
      return { height: c.height, biome: c.biome.id, cold: c.temp < -0.5, wet: c.water !== undefined ? c.water > c.height : c.height < SEA_LEVEL };
    } finally { this.lv = lv; this.blend = bl; this.sites = st; }
  }

  camp(rx: number, rz: number): CampPlan | null {
    if (this.earth || this.studio || this.arena) return null;
    const k = `${rx},${rz}`;
    if (this.campCache.has(k)) return this.campCache.get(k)!;
    const p = planCamp(this.seed, rx, rz, (x, z) => this.campSite(x, z));
    if (this.campCache.size > 256) this.campCache.clear();
    this.campCache.set(k, p);
    return p;
  }

  campsNear(x0: number, z0: number, x1: number, z1: number): CampPlan[] {
    const out: CampPlan[] = [];
    for (let rz = Math.floor((z0 - 24) / CAMP_REGION); rz <= Math.floor((z1 + 24) / CAMP_REGION); rz++) for (let rx = Math.floor((x0 - 24) / CAMP_REGION); rx <= Math.floor((x1 + 24) / CAMP_REGION); rx++) {
      const p = this.camp(rx, rz);
      if (p && p.bounds.x1 >= x0 && p.bounds.x0 <= x1 && p.bounds.z1 >= z0 && p.bounds.z0 <= z1) out.push(p);
    }
    return out;
  }

  locateCamp(x: number, z: number, range: number, want?: (p: CampPlan) => boolean): CampPlan | null {
    const crx = Math.floor(x / CAMP_REGION), crz = Math.floor(z / CAMP_REGION), rings = Math.ceil(range / CAMP_REGION) + 1;
    let best: CampPlan | null = null, bd = Infinity;
    for (let ring = 0; ring <= rings; ring++) {
      for (let rz = crz - ring; rz <= crz + ring; rz++) for (let rx = crx - ring; rx <= crx + ring; rx++) {
        if (Math.max(Math.abs(rx - crx), Math.abs(rz - crz)) !== ring) continue;
        const p = this.camp(rx, rz);
        if (!p || (want && !want(p))) continue;
        const d = Math.hypot(p.x - x, p.z - z);
        if (d <= range && d < bd) { bd = d; best = p; }
      }
      if (best && bd < (ring - 1) * CAMP_REGION) break;
    }
    return best;
  }

  private villageCache = new Map<string, VillagePlan | null>();

  village(rx: number, rz: number): VillagePlan | null {
    if (this.arena || this.studio) return null;
    const k = `${rx},${rz}`;
    if (!this.villageCache.has(k)) {
      if (this.villageCache.size > 256) this.villageCache.clear();
      if (this.earth && !this.earth.regionReady(rx, rz)) return null;
      const col = this.earth ? (x: number, z: number) => this.column(x, z) : (x: number, z: number) => this.columnV1(x, z);
      this.villageCache.set(k, planVillage(this.seed, rx, rz, col, this.era === 'medieval' ? undefined : this.era, this.earth ? WORLD_HEIGHT - 48 : undefined, this.heritage));
    }
    return this.villageCache.get(k)!;
  }

  villagesNear(x: number, z: number, r: number): VillagePlan[] {
    const out: VillagePlan[] = [];
    const R = VILLAGE_REGION, m = isGridEra(this.era) ? TOWN_REACH : 80;
    for (let rz = Math.floor((z - r - m) / R); rz <= Math.floor((z + r + m) / R); rz++) {
      for (let rx = Math.floor((x - r - m) / R); rx <= Math.floor((x + r + m) / R); rx++) {
        const v = this.village(rx, rz);
        if (!v) continue;
        if (v.bounds.x1 + r < x || v.bounds.x0 - r > x || v.bounds.z1 + r < z || v.bounds.z0 - r > z) continue;
        out.push(v);
      }
    }
    return out;
  }

  private mansionCache = new Map<string, MansionPlan | null>();
  mansionIn(rx: number, rz: number): MansionPlan | null {
    const k = `${rx},${rz}`;
    if (!this.mansionCache.has(k)) {
      if (this.mansionCache.size > 32) this.mansionCache.clear();
      let plan = planMansion(this.seed, rx, rz, (x, z) => this.column(x, z).height, (x, z) => this.biomeAt(x, z, MANSION_LEVEL).id);
      if (plan && this.villagesNear(plan.x0 + (plan.w >> 1), plan.z0 + (plan.d >> 1), 64).length) plan = null;
      this.mansionCache.set(k, plan);
    }
    return this.mansionCache.get(k)!;
  }
  locateMansion(x: number, z: number, rings = 4): { x: number; y: number; z: number } | null {
    const crx = Math.floor(x / 16 / MANSION_REGION), crz = Math.floor(z / 16 / MANSION_REGION);
    let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
    for (let ring = 0; ring <= rings && !best; ring++) for (let rz = crz - ring; rz <= crz + ring; rz++) for (let rx = crx - ring; rx <= crx + ring; rx++) {
      if (Math.max(Math.abs(rx - crx), Math.abs(rz - crz)) !== ring) continue;
      const a = mansionAnchor(this.seed, rx, rz);
      if (Math.hypot(a.cx * 16 - x, a.cz * 16 - z) >= bd) continue;
      const m = this.mansionIn(rx, rz);
      if (!m) continue;
      const mx = m.x0 + (m.w >> 1), mz = m.z0 + (m.d >> 1), d = Math.hypot(mx - x, mz - z);
      if (d < bd) { bd = d; best = { x: mx, y: m.y0, z: mz }; }
    }
    return best;
  }
  private ruinTrailCache = new Map<string, TrailPlan | null>();
  trailRuinIn(cx: number, cz: number): TrailPlan | null {
    const rx = Math.floor(cx / TRAIL_REGION), rz = Math.floor(cz / TRAIL_REGION), k = `${rx},${rz}`;
    if (!this.ruinTrailCache.has(k)) {
      if (this.ruinTrailCache.size > 64) this.ruinTrailCache.clear();
      let plan = planTrail(this.seed, rx, rz, (x, z) => this.column(x, z).height, (x, z) => this.biomeAt(x, z, TRAIL_LEVEL).id);
      if (plan && this.villagesNear(plan.x, plan.z, 48).length) plan = null;
      this.ruinTrailCache.set(k, plan);
    }
    return this.ruinTrailCache.get(k)!;
  }

  readonly oreSeed: number | null;
  private structCache = new Map<string, StructurePlan | null>();
  levelAt: ((cx: number, cz: number) => number) | null = null;

  private structure(type: 'stronghold' | 'trial', rx: number, rz: number): StructurePlan | null {
    if (this.arena || this.studio || this.oreSeed === null) return null;
    const v3 = this.lv >= STRUCT3_LEVEL, v2 = !v3 && this.lv >= STRUCT_LEVEL, v4 = v3 && this.lv >= TRAIL_LEVEL;
    const java = type === 'stronghold' && v3 && this.lv >= STRONGHOLD4_LEVEL;
    const k = `${type[0]}${java ? 5 : v4 ? 4 : v3 ? 3 : v2 ? 2 : 1}${rx},${rz}`;
    if (!this.structCache.has(k)) {
      if (this.structCache.size > 96) this.structCache.clear();
      const sec = this.oreSeed;
      this.structCache.set(k, type === 'stronghold' ? planStronghold(sec, rx, rz, (x, z) => this.planHeight(x, z), v2, v3, java) : planTrial(sec, rx, rz, v2, v3, v4));
    }
    return this.structCache.get(k)!;
  }

  structuresNear(x0: number, z0: number, x1: number, z1: number): StructurePlan[] {
    const out: StructurePlan[] = [];
    if (this.arena || this.studio || this.oreSeed === null) return out;
    for (const [type, R, pad] of [['stronghold', STRONGHOLD_REGION, 0], ['trial', TRIAL_REGION, 0]] as const) {
      for (let rz = Math.floor((z0 - R / 2) / R); rz <= Math.floor((z1 + R / 2) / R); rz++) for (let rx = Math.floor((x0 - R / 2) / R); rx <= Math.floor((x1 + R / 2) / R); rx++) {
        const p = this.structure(type, rx, rz);
        if (!p) continue;
        const b = p.bounds;
        if (b.x1 + pad < x0 || b.x0 - pad > x1 || b.z1 + pad < z0 || b.z0 - pad > z1) continue;
        out.push(p);
      }
    }
    return out;
  }

  hasStructure(cx: number, cz: number): boolean {
    if (this.structuresNear(cx * S, cz * S, cx * S + S - 1, cz * S + S - 1).length > 0) return true;
    return this.oreSeed !== null && this.landmarksNear(cx * S, cz * S, cx * S + S - 1, cz * S + S - 1, ['dungeon', 'mineshaft']).some((p) => landmarkTouches(p, cx, cz));
  }

  locate(type: 'stronghold' | 'trial', x: number, z: number): StructurePlan | null {
    if (this.arena || this.studio || this.oreSeed === null) return null;
    const R = type === 'stronghold' ? STRONGHOLD_REGION : TRIAL_REGION;
    const crx = Math.floor(x / R), crz = Math.floor(z / R);
    let best: StructurePlan | null = null, bd = Infinity;
    for (let ring = 0; ring <= 4 && !best; ring++) for (let rz = crz - ring; rz <= crz + ring; rz++) for (let rx = crx - ring; rx <= crx + ring; rx++) {
      if (Math.max(Math.abs(rx - crx), Math.abs(rz - crz)) !== ring) continue;
      const p = this.builtPlan(type, rx, rz);
      if (!p) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  private builtPlan(type: 'stronghold' | 'trial', rx: number, rz: number): StructurePlan | null {
    const p = this.structure(type, rx, rz);
    if (!p?.java || !this.levelAt) return p;
    const c = portalRoomCenter(p);
    if (!c || this.levelAt(c.x >> 4, c.z >> 4) >= STRONGHOLD4_LEVEL) return p;
    const lv = this.lv;
    this.lv = STRONGHOLD4_LEVEL - 1;
    try { return this.structure(type, rx, rz); } finally { this.lv = lv; }
  }

  private planHeight(x: number, z: number): number {
    const lv = this.lv;
    if (lv > PLAN_LEVEL) this.lv = PLAN_LEVEL;
    try { return this.column(x, z).height; } finally { this.lv = lv; }
  }

  private landmarkCache = new Map<string, LandmarkPlan | null>();
  private reserved: { x0: number; z0: number; x1: number; z1: number }[] | null = null;

  private probe(x: number, z: number): Column {
    const lv = this.lv, bl = this.blend, st = this.sites;
    this.lv = TALL_LEVEL - 1; this.blend = null; this.sites = null;
    try { return this.column(x, z); } finally { this.lv = lv; this.blend = bl; this.sites = st; }
  }

  landmark(kind: LandmarkKind, rx: number, rz: number): LandmarkPlan | null {
    const hidden = kind === 'dungeon' || kind === 'mineshaft';
    if (this.arena || this.studio || (hidden && this.oreSeed === null)) return null;
    const secret = hidden ? this.oreSeed! : mix32(this.seed ^ 0x1a2d3c4b);
    const k = `${kind}${rx},${rz}`;
    if (!this.landmarkCache.has(k)) {
      if (this.landmarkCache.size > 512) this.landmarkCache.clear();
      const blocked = (x: number, z: number, r: number) => !this.earth && this.villagesNear(x, z, r).length > 0;
      this.landmarkCache.set(k, planLandmark(kind, secret, rx, rz, (x, z) => this.probe(x, z), blocked));
    }
    return this.landmarkCache.get(k)!;
  }

  landmarksNear(x0: number, z0: number, x1: number, z1: number, kinds: readonly LandmarkKind[] = LANDMARK_KINDS): LandmarkPlan[] {
    if (this.earth) kinds = kinds.filter((k) => !SURFACE_LANDMARKS.includes(k));
    const out: LandmarkPlan[] = [];
    if (this.arena || this.studio) return out;
    for (const kind of kinds) {
      const { grid: R, ext } = LANDMARKS[kind];
      for (let rz = Math.floor((z0 - ext) / R); rz <= Math.floor((z1 + ext) / R); rz++) for (let rx = Math.floor((x0 - ext) / R); rx <= Math.floor((x1 + ext) / R); rx++) {
        const p = this.landmark(kind, rx, rz);
        if (!p) continue;
        const b = p.bounds;
        if (b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1) continue;
        out.push(p);
      }
    }
    return out;
  }

  locateLandmark(kind: LandmarkKind, x: number, z: number, rings = 6, want?: (p: LandmarkPlan) => boolean): LandmarkPlan | null {
    const R = LANDMARKS[kind].grid;
    const crx = Math.floor(x / R), crz = Math.floor(z / R);
    let best: LandmarkPlan | null = null, bd = Infinity;
    for (let ring = 0; ring <= rings && !best; ring++) for (let rz = crz - ring; rz <= crz + ring; rz++) for (let rx = crx - ring; rx <= crx + ring; rx++) {
      if (Math.max(Math.abs(rx - crx), Math.abs(rz - crz)) !== ring) continue;
      const p = this.landmark(kind, rx, rz);
      if (!p || (want && !want(p))) continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  private nether: NetherGen | null = null;
  private endG: EndGen | null = null;
  endGen(): EndGen { return (this.endG ??= new EndGen(this.seed)); }
  netherBiome(x: number, z: number): NetherBiome { return (this.nether ??= new NetherGen(this.seed)).biome(x, z); }
  private portalPlans = new Map<string, PortalPlan | null>();

  ruinedPortal(rx: number, rz: number): PortalPlan | null {
    const k = `${rx},${rz}`;
    if (this.portalPlans.has(k)) return this.portalPlans.get(k)!;
    const p = planRuinedPortal(this.seed, rx, rz, (x, z) => this.columnV1(x, z));
    if (this.portalPlans.size > 64) this.portalPlans.clear();
    this.portalPlans.set(k, p);
    return p;
  }

  private bridgeCache = new Map<number, BridgePlan | null>();

  private planLv = PLAN_LEVEL;

  private planCol(x: number, z: number): Column {
    const lv = this.lv, bl = this.blend, st = this.sites;
    this.lv = this.planLv; this.blend = null; this.sites = null;
    try { return this.column(x, z); } finally { this.lv = lv; this.blend = bl; this.sites = st; }
  }

  bridge(rx: number, rz: number, legacy = false, older = false): BridgePlan | null {
    const k = (rx * 65536 + rz) * 3 + (legacy ? 1 : older ? 2 : 0);
    if (this.bridgeCache.has(k)) return this.bridgeCache.get(k)!;
    const was = this.planLv;
    this.planLv = legacy ? WATERSHED_LEVEL : older ? PLAN_LEVEL : RELIEF_LEVEL;
    let p: BridgePlan | null;
    try { p = this.planBridge(rx, rz, legacy); } finally { this.planLv = was; }
    if (this.bridgeCache.size > 256) this.bridgeCache.clear();
    this.bridgeCache.set(k, p);
    return p;
  }

  private planBridge(rx: number, rz: number, legacy: boolean): BridgePlan | null {
    if (this.arena || this.studio || this.earth) return null;
    const R = BRIDGE_REGION, h0 = hash2(rx, rz, this.seed ^ 0xb41d6e);
    if ((h0 & 255) >= (legacy ? 200 : 236)) return null;
    const wetC = (c: Column) => (c.water !== undefined ? c.water > c.height : c.height < SEA_LEVEL) && !c.lake && !/ocean/.test(c.biome.id) && c.biome.id !== 'swamp';
    for (let t = 0; t < (legacy ? 12 : 24); t++) {
      const ht = hash2(rx * 13 + t, rz * 7 - t, this.seed ^ 0x6b1d);
      const x = rx * R + 20 + (ht % (R - 40)), z = rz * R + 20 + ((ht >>> 10) % (R - 40));
      const c0 = this.planCol(x, z);
      if (!wetC(c0) || (c0.biome.id !== 'river' && c0.river < 0.5)) continue;
      const wl = c0.water ?? SEA_LEVEL;
      const run = (ax: 0 | 1, sgn: 1 | -1): number => {
        for (let d = 1; d <= 40; d++) { const c = ax === 0 ? this.planCol(x + d * sgn, z) : this.planCol(x, z + d * sgn); if (!wetC(c)) return d - 1; }
        return 99;
      };
      const wx = run(0, 1) + run(0, -1) + 1, wz = run(1, 1) + run(1, -1) + 1;
      const ax: 0 | 1 = wx <= wz ? 0 : 1;
      const span0 = Math.min(wx, wz), along = Math.max(wx, wz);
      if (span0 < 3 || span0 > 34 || along < span0 + 4) continue;
      const cr = ax === 0 ? z : x;
      const pos = (u: number, w: number) => (ax === 0 ? this.planCol(u, cr + w) : this.planCol(cr + w, u));
      const u0 = ax === 0 ? x : z;
      let s0 = u0, s1 = u0;
      while (s0 > u0 - 40 && wetC(pos(s0 - 1, 0))) s0--;
      while (s1 < u0 + 40 && wetC(pos(s1 + 1, 0))) s1++;
      const span = s1 - s0 + 1;
      let straight = true;
      for (const w of [-4, 4]) {
        let a = u0, b = u0;
        if (!wetC(pos(u0, w))) { straight = false; break; }
        while (a > u0 - 44 && wetC(pos(a - 1, w))) a--;
        while (b < u0 + 44 && wetC(pos(b + 1, w))) b++;
        if (Math.abs(a - s0) > 3 || Math.abs(b - s1) > 3) straight = false;
      }
      if (!straight) continue;
      const bankL = pos(s0 - 1, 0), bankR = pos(s1 + 1, 0);
      const hL = bankL.height, hR = bankR.height;
      if (Math.abs(hL - hR) > 5 || hL > wl + 10 || hR > wl + 10 || hL < wl || hR < wl) continue;
      const mats = bridgeMaterials(bankL.biome.id);
      const roll = ((h0 >>> 8) & 1023) / 1024;
      const style = pickStyle(span, roll, mats.dry);
      const deck = Math.max(hL, hR, wl + deckClearance(style, span));
      const steps: number[] = [];
      for (const dir of [-1, 1]) {
        let n = 0;
        for (let k = 1; k <= 9; k++) { const g = pos(dir < 0 ? s0 - k : s1 + k, 0).height; if (deck - k + 1 <= g) break; n = k; }
        steps.push(n);
      }
      if (steps[0] >= 9 || steps[1] >= 9) continue;
      const a0 = s0 - Math.max(1, steps[0]) - 1, a1 = s1 + Math.max(1, steps[1]) + 1;
      if (a1 - a0 > 46) continue;
      const half = bridgeHalfWidth(style), wpad = half + 3;
      const limitAt = (u: number): number => {
        if (u >= s0 && u <= s1) return deck;
        const side = u < s0 ? 0 : 1, k = side ? u - s1 : s0 - u;
        return k <= steps[side] ? deck - k : deck - steps[side] + 1 + Math.max(0, k - steps[side] - 1);
      };
      let buried = false;
      for (let u = a0 - 3; u <= a1 + 3 && !buried; u++) for (let w = -half - 1; w <= half + 1 && !buried; w++) {
        const c = pos(u, w);
        if (wetC(c)) continue;
        if (c.height > limitAt(u) + (Math.abs(w) > half ? 1 : 0)) buried = true;
      }
      if (buried && !legacy) continue;
      const bounds = ax === 0 ? { x0: a0, z0: cr - wpad, x1: a1, z1: cr + wpad } : { x0: cr - wpad, z0: a0, x1: cr + wpad, z1: a1 };
      const mx = (bounds.x0 + bounds.x1) >> 1, mz = (bounds.z0 + bounds.z1) >> 1;
      if (this.villagesNear(mx, mz, 72).length) continue;
      if (this.landmarksNear(bounds.x0 - 24, bounds.z0 - 24, bounds.x1 + 24, bounds.z1 + 24).length) continue;
      if (this.portalsNear(mx - 8, mz - 8).some((pp) => Math.abs(pp.x - mx) < 48 && Math.abs(pp.z - mz) < 48)) continue;
      if (this.ruinNear(bounds.x0 - 9, bounds.z0 - 9, bounds.x1 + 9, bounds.z1 + 9)) continue;
      return { style, ax, c: cr, s0, s1, a0, a1, half, deck, water: wl, steps, seed: mix32(h0 ^ 0x9e3779b9), wood: mats.wood, stone: mats.stone, cold: mats.cold, bounds };
    }
    return null;
  }

  private ruinNear(x0: number, z0: number, x1: number, z1: number): boolean {
    for (let rz = Math.floor(z0 / 64); rz <= Math.floor(z1 / 64); rz++) for (let rx = Math.floor(x0 / 64); rx <= Math.floor(x1 / 64); rx++) {
      const h = hash2(rx, rz, this.seed ^ 0xca1e5);
      if ((h & 255) > 90) continue;
      const wx = rx * 64 + 8 + ((h >>> 8) % 48), wz = rz * 64 + 8 + ((h >>> 16) % 48);
      if (wx >= x0 && wx <= x1 && wz >= z0 && wz <= z1) return true;
    }
    return false;
  }

  bridgesNear(x0: number, z0: number, x1: number, z1: number, legacy = false, older = false): BridgePlan[] {
    const out: BridgePlan[] = [], R = BRIDGE_REGION;
    for (let rz = Math.floor((z0 - 60) / R); rz <= Math.floor((z1 + 60) / R); rz++) for (let rx = Math.floor((x0 - 60) / R); rx <= Math.floor((x1 + 60) / R); rx++) {
      const p = this.bridge(rx, rz, legacy, older);
      if (p && p.bounds.x1 >= x0 && p.bounds.x0 <= x1 && p.bounds.z1 >= z0 && p.bounds.z0 <= z1) out.push(p);
    }
    return out;
  }

  private bridgeFits(p: BridgePlan, cx: number, cz: number, mode: 'v25' | 'carry' | 'new' | 'carry27' | 'fresh'): boolean {
    const m = this.blend;
    let carried = false;
    if (mode === 'carry27' || mode === 'fresh') {
      for (let qz = Math.floor(p.bounds.z0 / S); qz <= Math.floor(p.bounds.z1 / S); qz++) for (let qx = Math.floor(p.bounds.x0 / S); qx <= Math.floor(p.bounds.x1 / S); qx++) {
        const dx = qx - cx, dz = qz - cz;
        if (Math.abs(dx) > 3 || Math.abs(dz) > 3) return false;
        const v = m ? m[(dz + 3) * 7 + dx + 3] : 0;
        if (v && v <= WATERSHED_LEVEL) return false;
        if (v && v < RELIEF_LEVEL) { if (mode === 'fresh') return false; carried = true; }
      }
      return mode === 'fresh' || carried;
    }
    for (let qz = Math.floor(p.bounds.z0 / S); qz <= Math.floor(p.bounds.z1 / S); qz++) for (let qx = Math.floor(p.bounds.x0 / S); qx <= Math.floor(p.bounds.x1 / S); qx++) {
      const dx = qx - cx, dz = qz - cz;
      if (Math.abs(dx) > 3 || Math.abs(dz) > 3) return false;
      const v = m ? m[(dz + 3) * 7 + dx + 3] : 0;
      if (v && v < WATERSHED_LEVEL) return false;
      if (v === WATERSHED_LEVEL) { if (mode === 'new') return false; carried = true; }
    }
    return mode === 'carry' ? carried : true;
  }

  private stampBridges(bx: number, bz: number, cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
    if (this.lv < WATERSHED_LEVEL) return;
    const x1 = bx + S - 1, z1 = bz + S - 1;
    if (this.lv < BRIDGE2_LEVEL) { for (const p of this.bridgesNear(bx, bz, x1, z1, true)) if (this.bridgeFits(p, cx, cz, 'v25')) stampBridge(p, bx, bz, S, set, get); return; }
    for (const p of this.bridgesNear(bx, bz, x1, z1, true)) if (this.bridgeFits(p, cx, cz, 'carry')) stampBridge(p, bx, bz, S, set, get);
    if (this.lv < RELIEF_LEVEL) { for (const p of this.bridgesNear(bx, bz, x1, z1, false, true)) if (this.bridgeFits(p, cx, cz, 'new')) stampBridge(p, bx, bz, S, set, get); return; }
    for (const p of this.bridgesNear(bx, bz, x1, z1, false, true)) if (this.bridgeFits(p, cx, cz, 'carry27')) stampBridge(p, bx, bz, S, set, get);
    for (const p of this.bridgesNear(bx, bz, x1, z1)) if (this.bridgeFits(p, cx, cz, 'fresh')) stampBridge(p, bx, bz, S, set, get);
  }

  portalsNear(bx: number, bz: number): PortalPlan[] {
    if (this.earth) return [];
    const out: PortalPlan[] = [];
    const seen = new Set<string>();
    for (const [ox, oz] of [[-24, -24], [40, -24], [-24, 40], [40, 40]]) {
      const rx = Math.floor((bx + ox) / PORTAL_GRID), rz = Math.floor((bz + oz) / PORTAL_GRID);
      const k = `${rx},${rz}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const p = this.ruinedPortal(rx, rz);
      if (p) out.push(p);
    }
    return out;
  }

  private readonly climate: number | undefined;
  readonly studio: boolean;
  readonly real: boolean;
  readonly earth: EarthData | null;
  readonly era: Era;
  readonly heritage: boolean;
  private readonly ck: number;
  private readonly net: StreamNet | null;
  private netR: StreamNet | null = null;
  private cnetR: StreamNet | null = null;

  private realNetR(): StreamNet { return (this.netR ??= new StreamNet(this.seed, (x, z) => this.baseHeight(x, z, RELIEF_LEVEL), TRUESCALE_R)); }
  private contNet(rw: number): StreamNet { return rw < 0.5 ? this.cnet! : this.contNetR(); }
  private contNetR(): StreamNet { return (this.cnetR ??= new StreamNet(mix32(this.seed ^ 0x5a7e2b), (x, z) => this.contBase(x, z, true), CONT_NET_R)); }

  constructor(seed: number, arena: ArenaKind | null = null, opts?: GenOptions) {
    this.seed = seed >>> 0;
    this.earth = !arena && !opts?.studio ? opts?.earth ?? null : null;
    this.era = !arena && !opts?.studio ? validEra(opts?.era) : 'medieval';
    this.heritage = !!opts?.heritage && (this.era === 'modern' || this.era === 'industrial');
    this.real = (!!opts?.realistic || !!this.earth) && !arena && !opts?.studio;
    this.climate = opts?.climate === undefined ? (this.real ? 1 : undefined) : Math.max(0.5, Math.min(4, opts.climate));
    this.ck = (this.climate ?? 1) * (this.real ? REAL_BIOME : 1);
    this.studio = !!opts?.studio && !arena;
    this.arena = arena;
    this.oreSeed = opts && 'secret' in opts ? (opts.secret === null || opts.secret === undefined ? null : opts.secret >>> 0) : mix32(this.seed ^ 0x0a5e7c11);
    let k = 0;
    const mk = () => new Simplex(mix32(this.seed + 0x1234567 * ++k));
    this.nCont = mk(); this.nErode = mk(); this.nPeak = mk(); this.nTemp = mk(); this.nHum = mk();
    this.nDetail = mk(); this.nHill = mk(); this.nRiver = mk(); this.nLake = mk(); this.nIsland = mk();
    this.nCave1 = mk(); this.nCave2 = mk(); this.nCave3 = mk(); this.nRavine = mk(); this.nRavMask = mk();
    this.nPatch = mk();
    this.nRidge = mk(); this.nWarp = mk(); this.nValley = mk(); this.nPlateau = mk(); this.nPlatH = mk();
    this.nHilly = mk(); this.nRoll = mk(); this.nCrag = mk();
    this.nVariety = mk(); this.nBand = mk();
    this.nLush = mk(); this.nDrip = mk(); this.nDeep = mk();
    this.nSulfur = mk();
    this.nKarst = mk();
    this.net = this.real && !this.earth ? new StreamNet(this.seed, (x, z) => this.baseHeight(x, z)) : null;
    this.cont = !!opts?.continuum && !arena && !opts?.studio && !this.real ? new Continuum(this.seed, this.climate ?? 1) : null;
    this.cnet = this.cont ? new StreamNet(mix32(this.seed ^ 0x5a7e2b), (x, z) => this.contBase(x, z), CONT_NET) : null;
  }

  readonly cnet: StreamNet | null;
  private contTmp: Climate = { t: 0, h: 0, c: 0, e: 0, w: 0, pv: 0, d: 0 };
  private contBase(x: number, z: number, relief = false): number { const c = this.cont!; return c.height(c.climate(x, z, this.contTmp), x, z, relief); }

  readonly cont: Continuum | null;
  private contCl: Climate = { t: 0, h: 0, c: 0, e: 0, w: 0, pv: 0, d: 0 };

  private contColumn(x: number, z: number): Column {
    const c = this.cont!, cl = c.climate(x, z, this.contCl);
    const rw = this.lv >= RELIEF_LEVEL ? this.reliefW(x, z) : 0;
    const hf = rw <= 0 ? c.height(cl, x, z) : rw >= 1 ? c.height(cl, x, z, true) : lerp(c.height(cl, x, z), c.height(cl, x, z, true), rw);
    const height = Math.max(4, Math.min(topFor(this.lv) - 12, Math.floor(hf)));
    let id = pickBiome(cl);
    if ((id === 'river' || (id === 'snowy_tundra' && cl.pv < -0.9)) && height >= SEA_LEVEL) { const pv = cl.pv; cl.pv = 0; id = pickBiome(cl); cl.pv = pv; }
    if (this.lv >= PALE_LEVEL && id === 'dark_forest' && this.paleAt(x, z)) id = 'pale_garden';
    if (id === 'beach' && height > SEA_LEVEL + 4) id = cl.t < -0.45 ? 'snowy_tundra' : 'plains';
    const col: Column = { height, biome: biome(id), temp: cl.t, humid: cl.h, mountain: c.mountain(cl), river: c.valley(cl), hf, jag: c.jag(cl) * (1 - (1 - JAG_RELIEF) * rw) };
    return this.cnet && this.lv >= WATERSHED_LEVEL ? this.contStream(x, z, col, rw) : col;
  }

  private contStream(x: number, z: number, col: Column, rw: number): Column {
    const n = this.contNet(rw).sample(x, z);
    if (n.water < 0 && n.river <= 0 && n.cap >= col.height && !(n.raise > col.height)) return col;
    if (rw >= 0.5 && Math.max(n.water, n.raise) > col.height + PERCH) return col;
    let h = col.height;
    if (n.cap < h) h = Math.max(4, n.cap);
    if (n.raise > h && !(n.water > h) && col.height >= SEA_LEVEL && col.biome.id !== 'river') h = Math.min(topFor(this.lv) - 12, n.raise);
    if (h === col.height && n.water <= h) return col;
    const out: Column = { ...col, height: h, hf: h + 0.5, river: Math.max(col.river, n.river), jag: (col.jag ?? 0) * Math.max(0, 1 - n.river * 2.5) };
    if (n.water > h) {
      out.water = n.water;
      const id = col.biome.id;
      if (n.wide && !/ocean/.test(id) && !(n.lake && id === 'swamp')) out.biome = biome(col.temp < -0.45 ? 'snowy_tundra' : 'river');
      if (n.lake) out.lake = true;
    }
    if (n.delta && h <= SEA_LEVEL + 1) out.biome = biome('beach');
    return out;
  }

  private contCurrent(x: number, z: number): [number, number] | null {
    const c = this.cont!, at = (px: number, pz: number) => c.climate(px, pz, { t: 0, h: 0, c: 0, e: 0, w: 0, pv: 0, d: 0 });
    const here = at(x, z);
    if (c.valley(here) < 0.5) return null;
    const e = 2, gx = at(x + e, z).w - at(x - e, z).w, gz = at(x, z + e).w - at(x, z - e).w;
    let tx = -gz, tz = gx;
    const tl = Math.hypot(tx, tz);
    if (tl < 1e-9) return null;
    tx /= tl; tz /= tl;
    if (at(x + tx * 24, z + tz * 24).c > at(x - tx * 24, z - tz * 24).c) { tx = -tx; tz = -tz; }
    return [tx, tz];
  }

  private baseHeight(x: number, z: number, at = PLAN_LEVEL): number {
    const lv = this.lv, bl = this.blend, st = this.sites, r = this.raw;
    this.lv = at; this.blend = null; this.sites = null; this.raw = { ...r };
    try { this.columnV2(x, z, true); return this.raw.h2; } finally { this.lv = lv; this.blend = bl; this.sites = st; this.raw = r; }
  }

  earthHeight(elev: number): number {
    const vs = vertScale(this.earth!.spec.scale);
    if (elev >= 0) { let b = elev / vs; if (b > 380) b = 380 + 80 * (1 - Math.exp(-(b - 380) / 80)); return SEA_LEVEL + b; }
    return SEA_LEVEL - Math.max(1, 50 * (1 - Math.exp(-(-elev / vs) / 50)));
  }

  private earthColumn(x: number, z: number): Column {
    const E = this.earth!, sc = E.spec.scale;
    const elev = E.elevation(x, z);
    const [lat, lon] = E.proj.latLon(x, z);
    const d = this.nDetail.fbm2(x / 24, z / 24, 2);
    const sea = elev < 0.5;
    const hb = sea ? this.earthHeight(Math.min(elev, -1)) : this.earthHeight(elev) + d * Math.min(1.5, 0.4 + sc * 0.05);
    let height = Math.floor(hb);
    if (!sea && height < SEA_LEVEL) height = SEA_LEVEL;
    if (sea && height >= SEA_LEVEL) height = SEA_LEVEL - 1;
    let k = E.climate.at(lat, lon);
    const al = Math.abs(lat);
    if (k === 0) k = al > 66 ? 29 : al < 23 ? 3 : 15;
    const tempC = KOPPEN_TEMP[k] ?? 10;
    const temp = Math.max(-1, Math.min(1, (tempC - 10) / 18));
    const humid = KOPPEN_HUMID[k] ?? 0;
    const treeline = Math.max(0, 4200 - 30 * al - 0.6 * al * al), snowline = treeline + 900;
    const P = Math.max(250, 4000 / sc);
    const patch = this.nTemp.fbm2(x / P + 17.3, z / P - 4.1, 3);
    let id: BiomeId;
    const mountain = elev > treeline * 0.8 ? Math.min(1, (elev - treeline * 0.8) / Math.max(200, treeline * 0.4)) : 0;
    if (height < SEA_LEVEL) id = tempC > 22 && al < 30 ? 'warm_ocean' : SEA_LEVEL - height > 25 ? 'deep_ocean' : 'ocean';
    else if (k === 30 || elev > snowline) id = 'snowy_mountains';
    else if (k === 29) id = mountain > 0.3 ? 'snowy_mountains' : 'snowy_tundra';
    else if (elev > treeline) id = 'mountains';
    else if (elev < 3 && al < 60) id = 'beach';
    else id = earthBiome(k, patch);
    let col: Column = { height, biome: biome(id), temp, humid, mountain, river: 0 };
    const lake = E.water.lakeAt(lat, lon);
    if (lake) {
      const r = Math.max(2, 60 / sc);
      const lv = Math.min(elev, E.elevation(x + r, z), E.elevation(x - r, z), E.elevation(x, z + r), E.elevation(x, z - r));
      const W = Math.floor(this.earthHeight(Math.max(lv, 0.5)));
      if (W > SEA_LEVEL) {
        const shoreB = (lake.shore * 111320 * Math.cos(lat * Math.PI / 180)) / sc;
        const bed = W - Math.min(18, 1 + shoreB * 0.3);
        col = { ...col, height: Math.min(col.height, Math.floor(bed)), water: W, river: 0.6 };
      }
    }
    const maxDeg = (900 / 2 + 400) / 111320;
    const hit = E.water.riverNear(lat, lon, Math.max(maxDeg, (6 * sc) / 111320));
    if (hit) {
      const half = Math.max(1.5, riverWidthM(hit.rank) / 2 / sc);
      const db = (hit.dist * 111320) / sc;
      const bank = 4 + half * 0.6;
      if (db < half + bank) {
        const [rx, rz] = E.proj.xz(hit.lat, hit.lon);
        const W = Math.max(SEA_LEVEL, Math.floor(this.earthHeight(E.elevation(rx, rz))) - 1);
        if (db < half) {
          const bed = W - Math.max(1, Math.min(8, 1 + half * 0.35) * Math.sqrt(1 - (db / half) * (db / half)));
          const h2 = Math.min(col.height, Math.floor(bed));
          if (W > h2) col = { ...col, height: h2, water: Math.max(col.water ?? -1, W), river: 1, biome: half >= 2 && col.water === undefined ? biome(tempC < -2 ? 'snowy_tundra' : 'river') : col.biome };
        } else if (col.water === undefined && col.height > W) col = { ...col, height: Math.min(col.height, Math.floor(W + (db - half) * 0.8)), river: Math.max(col.river, 0.4) };
      }
    }
    return col;
  }

  private realColumn(x: number, z: number): Column {
    const base = this.columnV2(x, z, true);
    const fresh = this.lv >= RELIEF_LEVEL && this.reliefW(x, z) >= 0.5;
    const n = (fresh ? this.realNetR() : this.net!).sample(x, z);
    if (fresh && Math.max(n.water, n.raise) > base.height + PERCH) return base;
    let height = base.height;
    if (n.cap < height) height = Math.max(4, n.cap);
    if (n.raise > height && !(n.water > height)) height = Math.min(topFor(this.lv) - 12, n.raise);
    if (n.water < 0 && n.river <= 0 && height === base.height) return base;
    const out: Column = { ...base, height, river: Math.max(base.river, n.river) };
    if (n.water > height) {
      out.water = n.water;
      if (n.wide && base.biome.id !== 'ocean' && base.biome.id !== 'deep_ocean' && base.biome.id !== 'warm_ocean') out.biome = biome(base.temp < -0.45 ? 'snowy_tundra' : 'river');
    }
    if (n.delta && height <= SEA_LEVEL + 1) out.biome = biome('beach');
    return out;
  }

  private studioCol: Column | null = null;
  private raw = { h: 0, land: 0, swamp: 0, lake: 0, d: 0, hills: 0, h2: 0 };

  column(x: number, z: number): Column {
    if (this.studio && !isNether(x)) return this.studioCol ??= { height: STUDIO_FLOOR, biome: BIOMES.find((b) => b.id === 'plains') ?? BIOMES[0], temp: 0.6, humid: 0.5, mountain: 0, river: 0 };
    if (this.arena) return this.columnV1(x, z);
    if (this.earth) return this.earthColumn(x, z);
    const c = this.columnRaw(x, z);
    return this.lv >= KARST_LEVEL && !this.karstBusy && !isNether(x) ? this.karstify(x, z, c) : c;
  }

  private karstBusy = false;
  private karstCells = new Map<string, { cell: KarstCell; k: number } | null>();

  private karstMask(x: number, z: number): number {
    const R = this.real ? 2600 : (this.cont ? 1500 : 1100) * this.ck;
    return this.nKarst.fbm2(x / R + 311, z / R - 97, 3);
  }

  private karstSite(kind: KarstKind, gx: number, gz: number, sc: number): { cell: KarstCell; k: number } | null {
    const solo = this.lv >= KARST2_LEVEL;
    const key = `${kind[0]}${gx},${gz}${solo ? '+' : ''}`;
    if (this.karstCells.has(key)) return this.karstCells.get(key)!;
    if (this.karstCells.size > 4096) this.karstCells.clear();
    let out: { cell: KarstCell; k: number } | null = null;
    const cell = karstCell(this.seed, kind, gx, gz, sc);
    if (cell) {
      const k = smoothstep(KARST_LO, KARST_HI, this.karstMask(cell.x, cell.z));
      if (k > 0.04) {
        const r = this.raw, bl = this.blend, st = this.sites, lv = this.lv;
        this.raw = { ...r }; this.karstBusy = true; this.blend = null; this.sites = null; this.lv = KARST_LEVEL;
        try {
          const cx = Math.floor(cell.x), cz = Math.floor(cell.z), c = this.columnRaw(cx, cz);
          const wet = (c.water !== undefined && c.water > c.height) || c.height <= SEA_LEVEL + 1 || c.river > 0.3;
          const ok = !wet && (karstHost(c.biome.id) === kind || (solo && kind === 'pillar' && !karstHost(c.biome.id) && karstOpen(c.biome.id, c.biome.cold))) && c.height < SEA_LEVEL + (this.real ? 90 : 46) && c.mountain < 0.3 && this.siteDist(cx, cz) > cell.r * 1.3 + 20 && this.bridgesNear(cx - cell.r * 1.4 - 8, cz - cell.r * 1.4 - 8, cx + cell.r * 1.4 + 8, cz + cell.r * 1.4 + 8).length === 0;
          if (ok) out = { cell, k };
        } finally { this.raw = r; this.karstBusy = false; this.blend = bl; this.sites = st; this.lv = lv; }
      }
    }
    this.karstCells.set(key, out);
    return out;
  }

  private karstify(x: number, z: number, c: Column): Column {
    const m = this.karstMask(x, z);
    if (m < KARST_LO - 0.12) return c;
    if (c.water !== undefined && c.water > c.height) return c;
    const sc = this.real ? 2 : 1;
    let lift = 0, kindHere: KarstKind | null = null;
    for (const kind of ['tower', 'pillar'] as const) {
      const C = KARST[kind].cell * sc, gx0 = Math.floor(x / C), gz0 = Math.floor(z / C);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const s = this.karstSite(kind, gx0 + dx, gz0 + dz, sc);
        if (!s) continue;
        const l = karstProfile(kind, s.cell, x, z) * (0.35 + 0.65 * s.k);
        if (l > lift) { lift = l; kindHere = kind; }
      }
    }
    const host = karstHost(c.biome.id), strong = smoothstep(KARST_LO, KARST_HI, m) > 0.5;
    const solo = !host && strong && this.lv >= KARST2_LEVEL && karstOpen(c.biome.id, c.biome.cold) && c.mountain < 0.3 && c.height > SEA_LEVEL + 1 && c.height < SEA_LEVEL + (this.real ? 90 : 46);
    const rename = host && strong ? host : lift >= 1 ? kindHere : solo ? 'pillar' as const : null;
    if (lift < 1 && !rename) return c;
    const out: Column = { ...c, biome: rename ? biome(KARST_BIOME[rename]) : c.biome };
    if (lift >= 1 && c.height > SEA_LEVEL) {
      const h = Math.min(topFor(this.lv) - 12, c.height + Math.floor(lift));
      out.height = h;
      if (c.hf !== undefined) out.hf = h + 0.5;
      if (c.jag) out.jag = 0;
    }
    return out;
  }

  private karstWalls(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
    const bx = cx * S, bz = cz * S;
    for (let lz = -1; lz <= S; lz++) for (let lx = -1; lx <= S; lx++) {
      const col = cols[(lz + M) * W + (lx + M)], b = col.biome.id;
      if (b !== 'tower_karst' && b !== 'pillar_forest') continue;
      const h = col.height, wx = bx + lx, wz = bz + lz;
      for (const [dx, dz] of FACING_DIRS) {
        const nx = lx + dx, nz = lz + dz;
        if (nx < 0 || nx >= S || nz < 0 || nz >= S) continue;
        const low = cols[(nz + M) * W + (nx + M)].height;
        if (h - low < 5) continue;
        const hv = hash2(wx * 4 + dx + 2, wz * 4 + dz + 2, this.seed ^ 0x71e5);
        const lush = b === 'tower_karst' ? 0.62 : 0.34;
        if ((hv & 0xff) / 256 < lush) {
          const len = 3 + ((hv >>> 8) % Math.max(4, Math.min(28, h - low - 1)));
          const top = h - ((hv >>> 16) & 3);
          for (let y = top; y > Math.max(low, top - len); y--) if (get(nx, y, nz) === 0) set(nx, y, nz, vine(-dx, -dz));
        }
        if (lx >= 0 && lx < S && lz >= 0 && lz < S && b === 'tower_karst') {
          for (let y = h - 1; y > low; y -= 1) if ((hash2(wx + y * 31, wz - y * 17, this.seed ^ 0x3055) & 7) === 0 && bid(get(lx, y, lz)) !== B.GRASS) set(lx, y, lz, makeBlock(CB.MOSS_BLOCK));
        }
      }
    }
  }

  private karstStone(b: BiomeId, y: number, wx: number, wz: number): number {
    return b === 'tower_karst'
      ? karstRock('tower', y, wx, wz, B.STONE, X(XV.ANDESITE), B.TUFF, this.lv >= FROST_LEVEL ? makeBlock(EB.CALCITE) : B.STONE)
      : karstRock('pillar', y, wx, wz, B.STONE, X(XV.ANDESITE), B.TUFF, X(XV.GRANITE));
  }


  private columnRaw(x: number, z: number): Column {
    if (this.real) return this.realColumn(x, z);
    if (this.cont) return this.contColumn(x, z);
    const c1 = this.columnV1(x, z);
    if (this.lv < RELIEF_LEVEL) return this.lv >= RIVER_LEVEL && c1.river > 0.02 ? this.riverColumn(x, z, c1) : this.columnV2(x, z, false, c1);
    const k = c1.river > 0.02 ? 1 - smoothstep(0.04, 0.3, this.classicMass(x, z)) : 0;
    if (k > 0) return this.riverColumn(x, z, c1, k);
    const c = c1.river > 0.02 ? this.columnV2(x, z, true) : this.columnV2(x, z, false, c1);
    const h = Math.max(4, Math.floor(this.bank(x, z, this.raw.h2, this.raw.land)));
    return h < c.height ? { ...c, height: h } : c;
  }

  private bank(x: number, z: number, h: number, land: number): number {
    if (h <= SEA_LEVEL + 8 || land <= 0) return h;
    const rv = Math.abs(this.nRiver.fbm2(x / 420, z / 420, 4));
    if (rv >= 0.2) return h;
    const sf = this.riverSurface(x, z), over = h - sf - 8;
    return over <= 0 ? h : h - over * (1 - smoothstep(0.03, 0.2, rv)) * land * 0.9 * this.reliefW(x, z);
  }



  private columnV2(x: number, z: number, noRiver = false, pre?: Column): Column {
    const c1 = pre ?? this.columnV1(x, z, noRiver);
    if (this.lv < LANDFORM_LEVEL) return c1;
    const r = this.raw, h1 = r.h, land = r.land, sw = r.swamp, lk = r.lake, d = r.d, hills = r.hills;
    r.h2 = h1;
    let w = this.blendW(x, z);
    if (w <= 0) return c1;
    const relief = this.lv >= RELIEF_LEVEL, sd = relief ? this.siteDist(x, z) : 0;
    if (!relief) w *= this.siteAtten(x, z);
    if (w <= 0 || (relief && sd <= 0)) { r.h = h1; r.d = d; r.h2 = h1; return c1; }
    let h2 = this.landform(x, z, c1, h1, land, sw, lk, d, hills);
    if (this.lv >= RELIEF_LEVEL) {
      const rw = this.reliefW(x, z);
      if (rw < 1) {
        const lv = this.lv;
        this.lv = PLAN_LEVEL;
        try { h2 = lerp(this.landform(x, z, c1, h1, land, sw, lk, d, hills), h2, rw); } finally { this.lv = lv; }
      }
    }
    if (relief && sd < SITE_REACH) w *= smoothstep(0, SITE_REACH - 30, sd);
    const h = h1 + (h2 - h1) * w;
    r.h = h1; r.d = d; r.h2 = h;
    const height = Math.max(4, Math.min(topFor(this.lv) - 12, Math.floor(h)));
    return height === c1.height ? c1 : { ...c1, height };
  }

  private classicMass(x: number, z: number): number {
    const e = smoothstep(0.04, 0.7, this.nErode.fbm2(x / 600, z / 600, 2));
    return e > 0 ? e * this.coastFade(x, z) : 0;
  }

  private coastFade(x: number, z: number): number {
    const wide = smoothstep(-0.15, 0.5, this.contAt(x, z, 2));
    return wide > 0 ? wide * smoothstep(-0.19, -0.05 + wide * 0.55, this.contAt(x, z, this.real ? 5 : 4)) : 0;
  }

  private contAt(x: number, z: number, oct: number): number {
    return this.real ? this.nCont.fbm2(x / 4500, z / 4500, oct) * 1.4 + 0.2 : this.nCont.fbm2(x / 900, z / 900, oct) * 1.4 + 0.18;
  }

  private landform(x: number, z: number, col: Column, h1: number, land: number, swampW: number, lakeW: number, d: number, hills: number): number {
    const rmass = this.lv >= RELIEF_LEVEL && !this.real ? this.classicMass(x, z) : 0;
    if (h1 < SEA_LEVEL - 0.5 && col.mountain < 0.05 && rmass <= 0) return h1;
    if (this.real) return this.realLandform(x, z, col, h1, land, swampW, d, hills);
    const b = col.biome.id;
    if (b === 'ocean' || b === 'deep_ocean' || b === 'river' || b === 'warm_ocean') return h1;
    const mw = col.mountain, riverW = col.river;
    const coast = b === 'beach' || b === 'island' || b === 'mushroom_fields' ? 0 : smoothstep(SEA_LEVEL + 1, SEA_LEVEL + 5, h1);
    let h = h1;
    const wx = x + this.nWarp.fbm2(x / 160, z / 160, 2) * 38, wz = z + this.nWarp.fbm2(z / 160 + 31.7, x / 160 - 12.3, 2) * 38;
    if (rmass > 0) {
      const mass = rmass;
      const qx = x + this.nWarp.fbm2(x / 420, z / 420, 2) * 40, qz = z + this.nWarp.fbm2(z / 420 + 31.7, x / 420 - 12.3, 2) * 40;
      const main = crest(this.nRidge, qx, qz, 1 / 760, 12, 230), spur = crest(this.nValley, qx + 911, qz - 377, 1 / 340, 8, 120);
      const sum = 0.66 + 0.34 * this.nPeak.fbm2(qx / 520, qz / 520, 2);
      const rise = Math.max(main, spur * 0.72) * sum;
      const gully = ridged(this.nCrag, x, z, 1 / 70, 2, 0.5) - 0.45;
      const peak = softCap(SEA_LEVEL + 10 + mass * (48 + rise * 200 + gully * rise * 22) + d * 2 + hills * 5, 232, 0.5);
      h = lerp(h, peak, peak >= h ? smoothstep(0, 0.3, mass) : smoothstep(0.25, 0.65, mass));
    } else if (mw > 0.01 && this.lv < RELIEF_LEVEL) {
      let ridge = 0, amp = 1, f = 1 / 430, sum = 0, prev = 1;
      for (let o = 0; o < 5; o++) {
        const n = 1 - Math.abs(this.nRidge.noise2(wx * f, wz * f));
        const v = n * n * prev;
        ridge += v * amp; sum += amp; prev = Math.min(1, v * 1.7);
        amp *= 0.48; f *= 2.1;
      }
      ridge /= sum;
      const mass = smoothstep(0.02, 0.6, mw);
      const crag = Math.abs(this.nCrag.fbm2(x / 17, z / 17, 2));
      const tall = this.lv >= TALL_LEVEL;
      let peak = SEA_LEVEL + 10 + mass * (8 + Math.pow(ridge, tall ? 1.3 : 1.25) * (tall ? 196 : 92)) + crag * (tall ? 6 : 4) * ridge * mass + d * 3 + hills * 5;
      const vn = Math.abs(this.nValley.fbm2(wx / 260, wz / 260, 3));
      const valley = (1 - smoothstep(0.02, tall ? 0.26 : 0.22, vn)) * mass;
      peak = lerp(peak, Math.max(SEA_LEVEL + (tall ? 4 : 8), Math.min(peak, SEA_LEVEL + 10 + ridge * (tall ? 34 : 22) + d * 3)), valley * (tall ? 0.9 : 0.8));
      if (tall) { if (peak > 230) peak = 230 + (peak - 230) * 0.5; }
      else if (peak > 124) peak = 124 + (peak - 124) * 0.55;
      h = lerp(h, Math.max(h * 0.4 + peak * 0.6, peak), smoothstep(0.01, 0.35, mw) * (1 - riverW * 0.7));
    }
    const flat = land * (1 - smoothstep(0.05, 0.45, mw)) * (1 - riverW) * (1 - swampW) * (1 - lakeW) * coast;
    if (flat > 0.01) {
      const hil = smoothstep(-0.15, 0.45, this.nHilly.fbm2(x / 520, z / 520, 2));
      const roll = this.nRoll.fbm2(wx / 85, wz / 85, 3);
      h += hil * roll * 11 * flat;
      const rv = Math.abs(this.nValley.fbm2(x / 330 + 77.1, z / 330 - 41.9, 3));
      const dale = (1 - smoothstep(0.03, 0.2, rv)) * flat;
      h = lerp(h, Math.max(SEA_LEVEL + 2.2, SEA_LEVEL + 2 + (h - SEA_LEVEL - 2) * 0.3), dale * 0.75);
      const pm = this.nPlateau.fbm2(x / 640, z / 640, 3);
      const mask = smoothstep(0.2, 0.3, pm) * flat * (b === 'swamp' || b === 'jungle' || b === 'mangrove_swamp' ? 0.3 : 1);
      if (mask > 0.01) {
        const top = SEA_LEVEL + 20 + this.nPlatH.fbm2(x / 280, z / 280, 2) * 14 + d * 1.5;
        const edge = smoothstep(0.24, 0.27, pm + this.nCrag.fbm2(x / 23, z / 23, 2) * 0.025);
        let t = lerp(h, Math.max(h, top), edge);
        const step = 6, fl = Math.floor(t / step) * step, fr = (t - fl) / step;
        t = fl + step * smoothstep(0.62, 0.88, fr);
        h = lerp(h, t, mask);
      }
    }
    if (h1 >= SEA_LEVEL + 1 && h < SEA_LEVEL + 1) h = SEA_LEVEL + 1;
    return h;
  }

  private realLandform(x: number, z: number, col: Column, h1: number, land: number, swampW: number, d: number, hills: number): number {
    const b = col.biome.id;
    if (b === 'ocean' || b === 'deep_ocean' || b === 'warm_ocean') return h1;
    const mw = col.mountain;
    const coast = b === 'beach' || b === 'island' || b === 'mushroom_fields' ? 0 : smoothstep(SEA_LEVEL + 1, SEA_LEVEL + 7, h1);
    let h = h1;
    const wx = x + this.nWarp.fbm2(x / 420, z / 420, 2) * 95, wz = z + this.nWarp.fbm2(z / 420 + 31.7, x / 420 - 12.3, 2) * 95;
    let rmass = 0;
    if (this.lv >= RELIEF_LEVEL) {
      const tx = x + this.nWarp.fbm2(x / 2400 - 71, z / 2400 + 13, 2) * 420, tz = z + this.nWarp.fbm2(z / 2400 + 47, x / 2400 - 29, 2) * 420;
      const e2 = this.nErode.fbm2(x / 2500, z / 2500, 2);
      const belt = smoothstep(0.45, 0.97, 1 - Math.abs(this.nRidge.fbm2(tx / 3200 + 19, tz / 3200 - 7, 2))) * smoothstep(-0.45, 0.3, e2);
      rmass = Math.max(belt, smoothstep(0.22, 0.9, e2)) * this.coastFade(x, z);
    }
    if (rmass > 0) {
      const mass = rmass;
      const qx = x + this.nWarp.fbm2(x / 950, z / 950, 2) * 90, qz = z + this.nWarp.fbm2(z / 950 + 31.7, x / 950 - 12.3, 2) * 90;
      const main = crest(this.nRidge, qx, qz, 1 / 1700, 24, 480), spur = crest(this.nValley, qx + 911, qz - 377, 1 / 680, 16, 220);
      const sum = 0.66 + 0.34 * this.nPeak.fbm2(qx / 1150, qz / 1150, 2);
      const rise = Math.max(main, spur * 0.55) * sum;
      const gully = ridged(this.nCrag, x, z, 1 / 150, 2, 0.5) - 0.45;
      const peak = softCap(SEA_LEVEL + 14 + mass * (50 + rise * 480 + gully * rise * 36) + d * 2 + hills * 8, 460, 0.45);
      h = lerp(h, peak, smoothstep(0, 0.3, mass));
    } else if (mw > 0.01 && this.lv < RELIEF_LEVEL) {
      let ridge = 0, amp = 1, f = 1 / 1150, sum = 0, prev = 1;
      for (let o = 0; o < 6; o++) {
        const n = 1 - Math.abs(this.nRidge.noise2(wx * f, wz * f));
        const v = n * n * prev;
        ridge += v * amp; sum += amp; prev = Math.min(1, v * 1.7);
        amp *= 0.5; f *= 2.05;
      }
      ridge /= sum;
      const mass = smoothstep(0.02, 0.6, mw);
      const crag = Math.abs(this.nCrag.fbm2(x / 23, z / 23, 2));
      let peak = SEA_LEVEL + 14 + mass * (10 + Math.pow(ridge, 1.35) * 450) + crag * 10 * ridge * mass + d * 3 + hills * 8;
      const vn = Math.abs(this.nValley.fbm2(wx / 700, wz / 700, 3));
      const valley = (1 - smoothstep(0.02, 0.24, vn)) * mass;
      peak = lerp(peak, Math.max(SEA_LEVEL + 6, Math.min(peak, SEA_LEVEL + 14 + ridge * 70 + d * 3)), valley * 0.85);
      if (peak > 470) peak = 470 + (peak - 470) * 0.4;
      h = lerp(h, Math.max(h * 0.4 + peak * 0.6, peak), smoothstep(0.01, 0.35, mw));
    }
    const flat = land * (1 - smoothstep(0.05, 0.45, mw)) * (1 - swampW) * coast;
    if (flat > 0.01) {
      const hil = smoothstep(-0.15, 0.45, this.nHilly.fbm2(x / 1300, z / 1300, 2));
      h += hil * this.nRoll.fbm2(wx / 180, wz / 180, 3) * 22 * flat;
      const pm = this.nPlateau.fbm2(x / 1600, z / 1600, 3);
      const mask = smoothstep(0.2, 0.3, pm) * flat * (b === 'swamp' || b === 'jungle' || b === 'mangrove_swamp' ? 0.3 : 1);
      if (mask > 0.01) {
        const top = SEA_LEVEL + 30 + this.nPlatH.fbm2(x / 700, z / 700, 2) * 24 + d * 1.5;
        const edge = smoothstep(0.24, 0.27, pm + this.nCrag.fbm2(x / 31, z / 31, 2) * 0.025);
        let t = lerp(h, Math.max(h, top), edge);
        const step = 8, fl = Math.floor(t / step) * step, fr = (t - fl) / step;
        t = fl + step * smoothstep(0.62, 0.88, fr);
        h = lerp(h, t, mask);
      }
    }
    if (h1 >= SEA_LEVEL + 1 && h < SEA_LEVEL + 1) h = SEA_LEVEL + 1;
    return h;
  }

  private blend: ArrayLike<number> | null = null;
  private bcx = 0;
  private bcz = 0;

  private blendW(x: number, z: number): number {
    const m = this.blend;
    if (!m) return 1;
    let best = 1e9;
    for (let i = 0; i < 49; i++) {
      if (!m[i] || m[i] >= LANDFORM_LEVEL) continue;
      const ox = (this.bcx + (i % 7) - 3) * S, oz = (this.bcz + Math.floor(i / 7) - 3) * S;
      const dx = x < ox ? ox - x : x > ox + S - 1 ? x - (ox + S - 1) : 0;
      const dz = z < oz ? oz - z : z > oz + S - 1 ? z - (oz + S - 1) : 0;
      const dd = Math.hypot(dx, dz);
      if (dd < best) best = dd;
    }
    return best >= 1e8 ? 1 : smoothstep(1, 28, best);
  }

  private reliefW(x: number, z: number): number {
    const m = this.blend;
    if (!m) return 1;
    let best = 1e9;
    for (let i = 0; i < 49; i++) {
      if (!m[i] || m[i] >= RELIEF_LEVEL) continue;
      const ox = (this.bcx + (i % 7) - 3) * S, oz = (this.bcz + Math.floor(i / 7) - 3) * S;
      const dx = x < ox ? ox - x : x > ox + S - 1 ? x - (ox + S - 1) : 0;
      const dz = z < oz ? oz - z : z > oz + S - 1 ? z - (oz + S - 1) : 0;
      best = Math.min(best, Math.hypot(dx, dz));
    }
    return best >= 1e8 ? 1 : smoothstep(1, 46, best);
  }

  private riverBlendW(x: number, z: number): number {
    const m = this.blend;
    if (!m) return 1;
    let best = 1e9;
    for (let i = 0; i < 49; i++) {
      if (!m[i] || m[i] >= RIVER_LEVEL) continue;
      const ox = (this.bcx + (i % 7) - 3) * S, oz = (this.bcz + Math.floor(i / 7) - 3) * S;
      const dx = x < ox ? ox - x : x > ox + S - 1 ? x - (ox + S - 1) : 0;
      const dz = z < oz ? oz - z : z > oz + S - 1 ? z - (oz + S - 1) : 0;
      best = Math.min(best, Math.hypot(dx, dz));
    }
    return best >= 1e8 ? 1 : smoothstep(1, 28, best);
  }

  private hsCache = new Map<number, number>();

  private terrainAt(x: number, z: number): number {
    const lv = this.lv, bl = this.blend, st = this.sites;
    this.lv = lv >= RELIEF_LEVEL ? RELIEF_LEVEL : lv >= TALL_LEVEL ? PLAN_LEVEL : TALL_LEVEL - 1; this.blend = null; this.sites = null;
    try { this.columnV2(x, z, true); return this.raw.h2; } finally { this.lv = lv; this.blend = bl; this.sites = st; }
  }

  private hsCorner(gx: number, gz: number): number {
    if (this.hsCache.size > 8192) this.hsCache.clear();
    const k = ((gx + 32768) * 65536 + (gz + 32768)) * 3 + (this.lv >= RELIEF_LEVEL ? 2 : this.lv >= TALL_LEVEL ? 1 : 0);
    let v = this.hsCache.get(k);
    if (v === undefined) { v = this.terrainAt(gx * RG, gz * RG); this.hsCache.set(k, v); }
    return v;
  }

  private smoothTerrain(x: number, z: number, c1 = false): number {
    const gx = Math.floor(x / RG), gz = Math.floor(z / RG);
    let fx = x / RG - gx, fz = z / RG - gz;
    if (c1) { fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz); }
    const a = this.hsCorner(gx, gz), b = this.hsCorner(gx + 1, gz), c = this.hsCorner(gx, gz + 1), d = this.hsCorner(gx + 1, gz + 1);
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
  }

  riverSurface(x: number, z: number): number {
    const hs = this.smoothTerrain(x, z, this.lv >= RELIEF_LEVEL);
    return SEA_LEVEL + Math.max(0, hs - SEA_LEVEL - 4) * 0.85 * this.riverBlendW(x, z);
  }

  private riverColumn(x: number, z: number, c1: Column, k = 1): Column {
    const d = this.raw.d;
    const riverW = Math.min(1, c1.river / Math.max(0.05, this.raw.land * (1 - c1.mountain * 0.75))) * k;
    const base = this.columnV2(x, z, true);
    const T = this.lv >= RELIEF_LEVEL ? this.bank(x, z, this.raw.h2, this.raw.land) : this.raw.h2;
    const Sf = this.riverSurface(x, z);
    const Sq = Math.floor(Sf);
    const core = smoothstep(0.35, 1, riverW);
    const bottom = Sq - (1 + 2.5 * core) + d * 0.6;
    let h = T + (Math.min(bottom, T) - T) * riverW;
    const wR = this.riverBlendW(x, z);
    if (wR < 1) { this.columnV2(x, z); h = this.raw.h2 + (h - this.raw.h2) * wR; }
    const height = Math.max(4, Math.min(topFor(this.lv) - 12, Math.floor(h)));
    const out: Column = { ...base, biome: c1.biome, river: c1.river * k, mountain: c1.mountain, height };
    if (height < Sq && riverW > 0.04 && Sq > SEA_LEVEL) {
      const gx = this.riverSurface(x + 1, z) - this.riverSurface(x - 1, z), gz = this.riverSurface(x, z + 1) - this.riverSurface(x, z - 1);
      const g = Math.hypot(gx, gz) * 0.5;
      const dEdge = (Sf - Sq) / Math.max(g, 1e-3);
      out.water = Sq;
      out.wlv = dEdge < 6 ? Math.min(6, Math.max(1, Math.ceil(6 - dEdge))) : 0;
    }
    return out;
  }

  riverCurrent(x: number, z: number): [number, number] | null {
    if (this.arena || this.studio || isNether(x)) return null;
    if (this.net) {
      const n = this.net.sample(x, z);
      if (n.water > 0 && n.river >= 1) return n.dir;
      const r = this.realNetR().sample(x, z);
      return r.water > 0 && r.river >= 1 ? r.dir : null;
    }
    if (this.cont) {
      if (this.cnet) {
        const n = this.cnet.sample(x, z); if (n.water > SEA_LEVEL && n.river >= 1 && n.dir) return n.dir;
        const r = this.contNetR().sample(x, z);
        if (r.water > SEA_LEVEL && r.river >= 1 && r.dir) return r.dir;
      }
      return this.contCurrent(x, z);
    }
    if (this.earth) {
      const E = this.earth, [lat, lon] = E.proj.latLon(x, z);
      const hit = E.water.riverNear(lat, lon, 0.02);
      if (!hit || (hit.dist * 111320) / E.spec.scale > Math.max(1.5, riverWidthM(hit.rank) / 2 / E.spec.scale)) return null;
      const [ax, az] = E.proj.xz(hit.lat, hit.lon), [bx, bz] = E.proj.xz(hit.lat + hit.dirLat * 0.01, hit.lon + hit.dirLon * 0.01);
      let dx = bx - ax, dz = bz - az;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      if (E.elevation(ax + dx * 40, az + dz * 40) > E.elevation(ax - dx * 40, az - dz * 40)) { dx = -dx; dz = -dz; }
      return [dx, dz];
    }
    const lv = this.lv, bl = this.blend;
    this.lv = PLAN_LEVEL; this.blend = null;
    try {
      const c = this.columnV1(x, z);
      if (c.river < 0.3) return null;
      const e = 2;
      const f = (px: number, pz: number) => this.nRiver.fbm2(px / 420, pz / 420, 4);
      const v = f(x, z), gx = (f(x + e, z) - f(x - e, z)) * Math.sign(v || 1), gz = (f(x, z + e) - f(x, z - e)) * Math.sign(v || 1);
      let tx = -gz, tz = gx;
      const tl = Math.hypot(tx, tz);
      if (tl < 1e-9) return null;
      tx /= tl; tz /= tl;
      const sx = this.smoothTerrain(x + 8, z) - this.smoothTerrain(x - 8, z), sz = this.smoothTerrain(x, z + 8) - this.smoothTerrain(x, z - 8);
      if (tx * sx + tz * sz > 0) { tx = -tx; tz = -tz; }
      return [tx, tz];
    } finally { this.lv = lv; this.blend = bl; }
  }

  private sites: { x0: number; z0: number; x1: number; z1: number }[] | null = null;

  private sitesNear(x0: number, z0: number, x1: number, z1: number): { x0: number; z0: number; x1: number; z1: number }[] {
    if (this.earth) return [];
    const out: { x0: number; z0: number; x1: number; z1: number }[] = [];
    const far = this.lv >= RELIEF_LEVEL ? SITE_REACH : 40;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, r = Math.max(x1 - x0, z1 - z0) / 2 + far;
    for (const v of this.villagesNear(cx, cz, r)) out.push({ x0: v.bounds.x0 - 6, z0: v.bounds.z0 - 6, x1: v.bounds.x1 + 6, z1: v.bounds.z1 + 6 });
    for (const [ox, oz] of [[x0 - far, z0 - far], [x1 + far, z0 - far], [x0 - far, z1 + far], [x1 + far, z1 + far], [cx, cz]]) {
      const p = this.ruinedPortal(Math.floor(ox / PORTAL_GRID), Math.floor(oz / PORTAL_GRID));
      if (p && !out.some((q) => q.x0 === p.x - 14 && q.z0 === p.z - 14)) out.push({ x0: p.x - 14, z0: p.z - 14, x1: p.x + 14, z1: p.z + 14 });
    }
    return out;
  }

  private siteDist(x: number, z: number): number {
    const list = this.sites ?? this.sitesNear(x, z, x, z);
    let best = Infinity;
    for (const q of list) {
      const dx = x < q.x0 ? q.x0 - x : x > q.x1 ? x - q.x1 : 0;
      const dz = z < q.z0 ? q.z0 - z : z > q.z1 ? z - q.z1 : 0;
      best = Math.min(best, Math.hypot(dx, dz));
    }
    return best;
  }

  private siteAtten(x: number, z: number): number {
    const list = this.sites ?? this.sitesNear(x, z, x, z);
    let a = 1;
    for (const q of list) {
      const dx = x < q.x0 ? q.x0 - x : x > q.x1 ? x - q.x1 : 0;
      const dz = z < q.z0 ? q.z0 - z : z > q.z1 ? z - q.z1 : 0;
      a = Math.min(a, smoothstep(0, 24, Math.hypot(dx, dz)));
      if (a <= 0) return 0;
    }
    return a;
  }

  columnV1(x: number, z: number, noRiver = false): Column {
    if (this.arena) return this.flatCol ??= { height: 64, biome: BIOMES.find((b) => b.id === 'plains') ?? BIOMES[0], temp: 0.6, humid: 0.5, mountain: 0, river: 0 };
    const R = this.real;
    const c = R ? this.nCont.fbm2(x / 4500, z / 4500, 5) * 1.4 + 0.2 : this.nCont.fbm2(x / 900, z / 900, 4) * 1.4 + 0.18;
    const e = R ? this.nErode.fbm2(x / 1500, z / 1500, 3) : this.nErode.fbm2(x / 480, z / 480, 3);
    const p = R ? 1 - Math.abs(this.nPeak.fbm2(x / 520, z / 520, 4)) : 1 - Math.abs(this.nPeak.fbm2(x / 230, z / 230, 4));
    const cl = this.climate !== undefined;
    let tx = x, tz = z;
    if (R) { tx = x + this.nWarp.fbm2(x / 2400 - 71, z / 2400 + 13, 3) * 1400; tz = z + this.nWarp.fbm2(z / 2400 + 47, x / 2400 - 29, 3) * 1400; }
    const temp = R ? this.nTemp.fbm2(tx / (820 * this.ck), tz / (820 * this.ck), 4) * 1.45 : cl ? this.nTemp.fbm2(x / (820 * this.ck), z / (820 * this.ck), 2) * 1.4 : this.nTemp.fbm2(x / 820, z / 820, 3) * 1.3;
    const humid = R ? this.nHum.fbm2(tx / (700 * this.ck), tz / (700 * this.ck), 4) * 1.45 : cl ? this.nHum.fbm2(x / (700 * this.ck), z / (700 * this.ck), 2) * 1.4 : this.nHum.fbm2(x / 700, z / 700, 3) * 1.3;
    const d = this.nDetail.fbm2(x / 48, z / 48, 3);
    const hills = R ? this.nHill.fbm2(x / 360, z / 360, 4) : this.nHill.fbm2(x / 140, z / 140, 4);

    const land = smoothstep(-0.32, -0.05, c);
    const deep = smoothstep(-0.55, -0.85, c);
    let oceanH = R ? SEA_LEVEL - 16 + d * 4 - smoothstep(-0.32, -0.62, c) * 22 - deep * 12 : SEA_LEVEL - 12 + d * 5 - deep * 14;
    const isl = R ? this.nIsland.fbm2(x / 300, z / 300, 3) : this.nIsland.fbm2(x / 95, z / 95, 3);
    if (isl > 0.42) oceanH = lerp(oceanH, SEA_LEVEL + 4 + (isl - 0.42) * 30, smoothstep(0.42, 0.55, isl) * (1 - land));
    const landH = R ? SEA_LEVEL + 5 + hills * 15 + d * 3 + smoothstep(-0.05, 0.4, c) * 14 : SEA_LEVEL + 4 + hills * 9 + d * 3 + smoothstep(-0.05, 0.4, c) * 6;
    const mw = R ? Math.max(smoothstep(0.8, 0.93, 1 - Math.abs(this.nRidge.fbm2(tx / 3200 + 19, tz / 3200 - 7, 3))) * smoothstep(-0.2, 0.2, e), smoothstep(0.45, 0.7, e)) * land : smoothstep(0.12, 0.5, e) * land;
    const mountainH = R ? SEA_LEVEL + 30 + p * p * 170 + d * 6 + hills * 10 : SEA_LEVEL + 16 + p * p * 74 + d * 6 + hills * 6;
    let h = lerp(oceanH, landH, land);
    h = lerp(h, mountainH, mw);

    const swampW = smoothstep(0.3, 0.55, humid) * smoothstep(-0.15, 0.15, temp) * (1 - smoothstep(0.35, 0.6, temp)) * (1 - mw) * land;
    h = lerp(h, SEA_LEVEL + 0.6 + d * 1.6, swampW * 0.85);

    const rv = Math.abs(this.nRiver.fbm2(x / 420, z / 420, 4));
    const riverW = noRiver || R ? 0 : (1 - smoothstep(0.012, 0.05, rv)) * land * (1 - mw * 0.75);
    h = lerp(h, SEA_LEVEL - 3.5 + d, riverW);

    const lk = this.nLake.fbm2(x / 150, z / 150, 3);
    const lakeW = R ? 0 : smoothstep(0.5, 0.68, lk) * land * (1 - mw) * (1 - swampW);
    h = lerp(h, SEA_LEVEL - 5 + d * 2, lakeW);

    const height = Math.max(4, Math.min(topFor(this.lv) - 12, Math.floor(h)));
    const rw = this.raw; rw.h = h; rw.land = land; rw.swamp = swampW; rw.lake = lakeW; rw.d = d; rw.hills = hills;

    let id: BiomeId;
    if (height < SEA_LEVEL - 1 && land < 0.5) id = height < SEA_LEVEL - 18 ? 'deep_ocean' : 'ocean';
    else if (riverW > 0.55 && height < SEA_LEVEL + 1) id = temp < -0.45 ? 'snowy_tundra' : 'river';
    else if (land < 0.5 && height >= SEA_LEVEL + 2) id = 'island';
    else if (height <= SEA_LEVEL + 2 && land < 0.85 && temp > -0.45 && swampW < 0.4) id = 'beach';
    else if (mw > 0.45) {
      const snowLine = this.lv >= CLIMATE_LEVEL ? (R ? 250 : 112) + Math.max(0, temp) * (R ? 160 : 70) : R ? 250 : 112;
      const hot = this.lv >= CLIMATE_LEVEL && temp > 0.3;
      id = !hot && ((height > snowLine && !(cl && temp > 0.25)) || temp < -0.3) ? 'snowy_mountains' : 'mountains';
    }
    else if (swampW > 0.4) id = 'swamp';
    else if (temp > 0.42) id = humid < 0.05 ? 'desert' : humid > 0.25 ? 'jungle' : 'plains';
    else if (temp < -0.45) id = humid > -0.1 ? 'taiga' : 'snowy_tundra';
    else if (temp < -0.2 && humid > 0.1) id = 'taiga';
    else if (humid > 0.08) id = d > 0.25 ? 'birch_forest' : 'forest';
    else id = 'plains';
    if (this.lv >= BIOME_LEVEL) id = this.refineBiome(id, x, z, temp, humid, height);
    if (this.lv >= BIOME2_LEVEL) id = this.refineBiome2(id, x, z, temp, height);
    if (this.lv >= DAPPLED_LEVEL && (id === 'forest' || id === 'birch_forest') && this.nVariety.fbm2(x / (340 * this.ck) - 610, z / (340 * this.ck) + 275, 2) > 0.16) id = 'dappled_forest';
    if (this.lv >= PALE_LEVEL && id === 'dark_forest' && this.paleAt(x, z)) id = 'pale_garden';

    return { height, biome: biome(id), temp, humid, mountain: mw, river: riverW };
  }

  private refineBiome(id: BiomeId, x: number, z: number, temp: number, humid: number, height: number): BiomeId {
    if (id !== 'plains' && id !== 'forest' && id !== 'birch_forest' && id !== 'desert' && id !== 'jungle' && id !== 'taiga') return id;
    if (temp > 0.42) {
      if (humid < -0.2 && this.nVariety.fbm2(x / (360 * this.ck) + 51, z / (360 * this.ck), 2) + (height > SEA_LEVEL + 9 ? 0.12 : 0) > 0.22) return 'badlands';
      if (humid < 0.05) return 'desert';
      if (humid > 0.19) return 'jungle';
      return 'savanna';
    }
    if (id === 'taiga') return humid > 0.3 ? 'old_growth_taiga' : 'taiga';
    if ((id === 'forest' || id === 'birch_forest') && humid > 0.34) return 'dark_forest';
    if ((id === 'plains' || id === 'forest') && this.nVariety.fbm2(x / (420 * this.ck), z / (420 * this.ck), 2) > 0.42) return 'meadow';
    return id;
  }

  private refineBiome2(id: BiomeId, x: number, z: number, temp: number, height: number): BiomeId {
    switch (id) {
      case 'ocean': return temp > 0.42 ? 'warm_ocean' : id;
      case 'island': {
        if (this.lv < STRUCT_LEVEL) return this.nVariety.fbm2(x / (260 * this.ck) - 300, z / (260 * this.ck) + 170, 2) > 0.18 ? 'mushroom_fields' : id;
        if (this.raw.land > 0.22) return id;
        const rx = Math.floor(x / 1536), rz = Math.floor(z / 1536);
        if ((hash2(rx, rz, this.seed ^ 0x5b0c4a) & 255) >= 56) return id;
        return this.nVariety.fbm2(x / (220 * this.ck) - 300, z / (220 * this.ck) + 170, 2) > 0.3 ? 'mushroom_fields' : id;
      }
      case 'snowy_tundra': return this.nVariety.fbm2(x / (300 * this.ck) + 400, z / (300 * this.ck), 2) > 0.22 ? 'ice_spikes' : id;
      case 'swamp': return temp > 0.25 ? 'mangrove_swamp' : id;
      case 'forest': case 'meadow': case 'plains': case 'birch_forest':
        return height > SEA_LEVEL + 13 && this.nVariety.fbm2(x / (380 * this.ck) + 200, z / (380 * this.ck) - 90, 2) > 0.24 ? 'cherry_grove' : id;
      default: return id;
    }
  }

  private bandAt(y: number, x: number, z: number): number {
    const k = y + Math.round(this.nBand.noise2(x / 140, z / 140) * 2.5);
    const h = hash2(k, 0, this.seed ^ 0xba4d) % 13;
    const pal = [B.TERRACOTTA, terracottaId('orange'), B.TERRACOTTA, terracottaId('yellow'), terracottaId('brown'), B.TERRACOTTA, terracottaId('red'), terracottaId('white'), B.TERRACOTTA, terracottaId('light_gray'), terracottaId('orange'), B.TERRACOTTA, terracottaId('brown')];
    return pal[h];
  }

  heightAt(x: number, z: number): number {
    return this.column(x, z).height;
  }

  surface(col: Column, wx: number, wz: number, slope: number): [number, number, number] {
    const h = col.height;
    const b = col.biome.id;
    const patch = this.nPatch.noise2(wx / 9, wz / 9);
    let top: number = B.GRASS, filler: number = B.DIRT, depth = 3 + (hash2(wx, wz, this.seed) & 1);
    const underwater = h < (col.water ?? SEA_LEVEL);
    if (b === 'desert') { top = B.SAND; filler = B.SAND; depth = 4; }
    else if (b === 'beach' || b === 'island' && h <= SEA_LEVEL + 2) { top = B.SAND; filler = B.SAND; depth = 3; }
    else if (b === 'snowy_tundra' || b === 'taiga' && col.temp < -0.5) { top = B.SNOWY_GRASS; }
    else if (b === 'snowy_mountains') {
      if (slope > 4) { top = B.STONE; filler = B.STONE; }
      else if (this.earth || h > (this.real ? 200 : 92) || slope > 1) { top = B.SNOW; filler = B.SNOW; depth = 2 + (hash2(wx, wz, this.seed) & 1); }
      else top = B.SNOWY_GRASS;
    } else if (b === 'mountains') {
      if (slope > 4) { top = B.STONE; filler = B.STONE; }
      else if (!this.earth && h > (this.real ? 310 + patch * 14 : this.lv >= TALL_LEVEL ? 158 + patch * 10 : 104)) { top = B.SNOW; filler = B.SNOW; depth = 2; }
      else if (patch > 0.55) { top = B.GRAVEL; filler = B.GRAVEL; }
      else if ((this.earth || this.lv >= TALL_LEVEL) && h > (this.earth ? 0 : this.real ? 260 : 128) && patch < -0.35) { top = B.STONE; filler = B.STONE; }
    } else if (b === 'swamp' && patch > 0.3) { top = B.MUD; filler = B.MUD; }
    else if (b === 'savanna' && patch > 0.42) top = sp(B.DIRT, SPECIES.ACACIA);
    else if (b === 'badlands') { top = sp(B.SAND, 1); filler = B.TERRACOTTA; depth = 2; }
    else if (b === 'old_growth_taiga') { if (patch > -0.15) top = patch > 0.55 ? sp(B.DIRT, 1) : sp(B.DIRT, 2); }
    else if (b === 'mushroom_fields') top = X(XV.MYCELIUM);
    else if (b === 'ice_spikes') { top = B.SNOW; filler = B.DIRT; }
    else if (b === 'mangrove_swamp') { top = patch > -0.2 ? B.MUD : B.GRASS; filler = B.MUD; depth = 4; }
    else if (b === 'tower_karst' || b === 'pillar_forest') depth = 1 + (hash2(wx, wz, this.seed) & 1);
    if (this.lv >= LANDFORM_LEVEL && slope >= 5 && !underwater && b !== 'desert' && b !== 'beach') { top = B.STONE; filler = B.STONE; }
    if (!this.earth && this.lv >= TALL_LEVEL && h > (this.real ? 360 + patch * 12 : 205 + patch * 8) && b !== 'desert' && b !== 'badlands' && slope < 7) { top = B.SNOW; filler = B.SNOW; depth = 2; }
    if (underwater) {
      if (b === 'ocean' || b === 'deep_ocean') { top = h < SEA_LEVEL - 16 ? B.GRAVEL : patch > 0.4 ? B.CLAY : B.SAND; filler = B.SAND; }
      else if (b === 'warm_ocean') { top = B.SAND; filler = B.SAND; }
      else if (b === 'mangrove_swamp') { top = B.MUD; filler = B.MUD; }
      else if (b === 'mushroom_fields') { top = B.SAND; filler = B.SAND; }
      else if (b === 'river' || b === 'swamp') { top = patch > 0.35 ? B.CLAY : patch < -0.4 ? B.GRAVEL : B.SAND; filler = B.DIRT; if (b === 'swamp') top = patch > 0 ? B.MUD : B.DIRT; }
      else if (top === B.GRASS || top === B.SNOWY_GRASS) { top = patch > 0.2 ? B.SAND : patch < -0.3 ? B.CLAY : B.DIRT; }
      else if (top === B.SNOW) top = B.STONE;
    }
    return [top, filler, depth];
  }

  private lv = GEN_LEVEL;

  generate(cx: number, cz: number, level = GEN_LEVEL, old: ArrayLike<number> | null = null): GeneratedChunk {
    if (this.arena) return { blocks: generateArenaChunk(this.arena, cx, cz), entities: [] };
    if (this.studio && !isNether(cx * S) && !isEnd(cx * S + S - 1)) return { blocks: studioChunk(cx, cz), entities: [] };
    if (isNether(cx * S)) return (this.nether ??= new NetherGen(this.seed)).generate(cx, cz, level);
    if (isEnd(cx * S + S - 1)) return this.endGen().generate(cx, cz, level);
    this.lv = level;
    this.blend = old && Array.prototype.some.call(old, (v: number) => v) ? old : null;
    this.bcx = cx; this.bcz = cz;
    const gtop = GH.top;
    GH.top = topFor(level);
    try {
      if (level >= LANDFORM_LEVEL) this.sites = this.sitesNear(cx * S - M, cz * S - M, cx * S + S + M, cz * S + S + M);
      return this.generateOverworld(cx, cz);
    } finally {
      this.lv = GEN_LEVEL; this.blend = null; this.sites = null; GH.top = gtop;
    }
  }

  private generateOverworld(cx: number, cz: number): GeneratedChunk {
    const blocks = new Uint32Array(CHUNK_VOLUME);
    const entities: GenBlockEntity[] = [];
    const bx = cx * S, bz = cz * S;
    const cols: Column[] = new Array(W * W);
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) cols[z * W + x] = this.column(bx + x - M, bz + z - M);
    const colAt = (lx: number, lz: number) => cols[(lz + M) * W + (lx + M)];
    const rng = new Rng(hash2(cx, cz, this.seed ^ 0x51ed270b));

    const set = (x: number, y: number, z: number, v: number) => {
      if (x < 0 || x >= S || z < 0 || z >= S || y < 0 || y >= GH.top) return;
      blocks[(y * S + z) * S + x] = v;
    };
    const get = (x: number, y: number, z: number) => {
      if (x < 0 || x >= S || z < 0 || z >= S || y < 0 || y >= GH.top) return -1;
      return blocks[(y * S + z) * S + x];
    };

    if (this.cont) this.contFill(cx, cz, cols, set);
    else for (let z = 0; z < S; z++) {
      for (let x = 0; x < S; x++) {
        const col = colAt(x, z);
        const h = col.height;
        const wx = bx + x, wz = bz + z;
        const slope = Math.max(
          Math.abs(colAt(x + 1, z).height - h), Math.abs(colAt(x - 1, z).height - h),
          Math.abs(colAt(x, z + 1).height - h), Math.abs(colAt(x, z - 1).height - h),
        );
        const b = col.biome.id;
        const [top, filler, depth] = this.surface(col, wx, wz, slope);
        set(x, 0, z, makeBlock(B.BEDROCK));
        for (let y = 1; y <= h; y++) {
          let v: number;
          if (y <= 3 && (hash2(wx * 7 + y, wz, this.seed) & 3) < 4 - y) v = B.BEDROCK;
          else if (y === h) v = b === 'badlands' && slope >= 3 ? this.bandAt(y, wx, wz) : top;
          else if (y > h - depth) v = filler;
          else if (b === 'badlands' && y >= SEA_LEVEL - 6 && y > h - 26) v = this.bandAt(y, wx, wz);
          else if (b === 'desert' && y > h - depth - 4) v = B.SANDSTONE;
          else if ((b === 'beach') && y > h - depth - 2) v = B.SANDSTONE;
          else if ((b === 'tower_karst' || b === 'pillar_forest') && y > SEA_LEVEL - 4) v = this.karstStone(b, y, wx, wz);
          else v = B.STONE;
          set(x, y, z, v);
        }
        for (let y = h + 1; y <= SEA_LEVEL; y++) set(x, y, z, B.WATER);
        if (h < SEA_LEVEL && col.biome.cold) set(x, SEA_LEVEL, z, B.ICE);
        if (col.water !== undefined && col.water > SEA_LEVEL) {
          for (let y = Math.max(h, SEA_LEVEL) + 1; y < col.water; y++) set(x, y, z, B.WATER);
          set(x, col.water, z, col.wlv ? makeBlock(B.WATER, col.wlv) : col.biome.cold ? B.ICE : B.WATER);
        }
      }
    }
    if (this.lv >= RIVER_LEVEL) this.shapeRiverBanks(cols, colAt, set, get);

    this.carveCaves(cx, cz, blocks, colAt);
    if (this.lv >= CAVE_LEVEL) this.decorateCaves(cx, cz, blocks, colAt);
    this.placeOres(rng, blocks, colAt, cx, cz);
    if (this.lv >= DEEP_LEVEL) this.deepen(cx, cz, blocks);
    this.reserved = this.lv >= STRUCT_LEVEL ? this.landmarksNear(bx - 8, bz - 8, bx + S + 7, bz + S + 7, SURFACE_LANDMARKS).map((p) => ({ x0: p.bounds.x0 - 4, z0: p.bounds.z0 - 4, x1: p.bounds.x1 + 4, z1: p.bounds.z1 + 4 })) : null;
    if (this.reserved && this.lv >= ORDER_LEVEL) {
      for (const v of this.villagesNear(bx + 8, bz + 8, 40)) this.reserved.push({ x0: v.bounds.x0 - 5, z0: v.bounds.z0 - 5, x1: v.bounds.x1 + 5, z1: v.bounds.z1 + 5 });
      if (this.lv >= CAMP_LEVEL && !isNether(bx) && !isEnd(bx)) for (const c of this.campsNear(bx - 16, bz - 16, bx + S + 15, bz + S + 15)) this.reserved.push({ x0: c.x - 7, z0: c.z - 7, x1: c.x + 7, z1: c.z + 7 });
      for (const pp of this.portalsNear(bx - 16, bz - 16)) this.reserved.push({ x0: pp.x - 12, z0: pp.z - 12, x1: pp.x + 12, z1: pp.z + 12 });
      for (let rz = Math.floor((bz - 16) / 64); rz <= Math.floor((bz + 32) / 64); rz++) for (let rx = Math.floor((bx - 16) / 64); rx <= Math.floor((bx + 32) / 64); rx++) {
        const h = hash2(rx, rz, this.seed ^ 0xca1e5);
        if ((h & 255) > 90) continue;
        const wx = rx * 64 + 8 + ((h >>> 8) % 48), wz = rz * 64 + 8 + ((h >>> 16) % 48);
        this.reserved.push({ x0: wx - 7, z0: wz - 7, x1: wx + 7, z1: wz + 7 });
      }
    }
    this.placeFeatures(cx, cz, cols, set, get, entities);
    if (this.lv >= KARST_LEVEL) this.karstWalls(cx, cz, cols, set, get);
    this.reserved = null;
    const structs = this.structuresNear(bx, bz, bx + S - 1, bz + S - 1);
    for (const p of structs) stampStructure(p, this.oreSeed!, bx, bz, S, set, entities, this.lv);
    for (const v of this.villagesNear(bx + 8, bz + 8, 12)) stampVillage(v, bx, bz, S, set, get, (x, z) => this.column(x, z), entities, this.lv);
    if (this.lv >= 5) for (const pp of this.portalsNear(bx, bz)) stampRuinedPortal(pp, bx, bz, S, set, get, entities);
    if (this.lv >= BIOME_LEVEL) {
      const near = this.lv >= DETAIL_LEVEL || this.era !== 'medieval' ? this.villagesNear(bx + 8, bz + 8, 24) : [];
      this.placeBoulders(cx, cz, cols, set, near.length ? (x, z) => near.some((v) => x >= v.bounds.x0 - 4 && x <= v.bounds.x1 + 4 && z >= v.bounds.z0 - 4 && z <= v.bounds.z1 + 4) : null);
    }
    if (this.lv >= STRUCT_LEVEL) for (const lm of this.landmarksNear(bx, bz, bx + S - 1, bz + S - 1)) stampLandmark(lm, bx, bz, set, get, entities, this.lv);
    if (this.lv >= DETAIL_LEVEL) {
      const trees: { lx: number; lz: number; big: boolean }[] = [];
      for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (this.treeAt(bx + x, bz + z, colAt(x, z))) trees.push({ lx: x, lz: z, big: false });
      if (this.real) for (let gz = Math.floor(bz / 7); gz <= Math.floor((bz + S - 1) / 7); gz++) for (let gx = Math.floor(bx / 7); gx <= Math.floor((bx + S - 1) / 7); gx++) {
        const t = this.tallTree(gx, gz);
        if (t && t.wx >= bx && t.wx < bx + S && t.wz >= bz && t.wz < bz + S) trees.push({ lx: t.wx - bx, lz: t.wz - bz, big: true });
      }
      const towns = this.villagesNear(bx + 8, bz + 8, 24);
      const blocked = (x: number, z: number) => towns.some((v) => x >= v.bounds.x0 - 4 && x <= v.bounds.x1 + 4 && z >= v.bounds.z0 - 4 && z <= v.bounds.z1 + 4);
      naturalDetails({ seed: this.seed, cx, cz, set, get, colAt, noise: (x, z) => this.nVariety.noise2(x, z), trees, blocked, settled: this.lv >= WATERSHED_LEVEL });
      if (!this.earth) this.stampTrails(cx, cz, set, get, colAt);
    }
    this.placeVegetation(cx, cz, rng, set, get, colAt);
    if (this.lv >= FLORA_LEVEL) this.placeFlora(cx, cz, set, get, colAt);
    if (this.lv >= DUSK_LEVEL && !this.earth) placeDusk(this.seed, cx, cz, set, get, colAt, entities, structs.length > 0 || this.villagesNear(bx + 8, bz + 8, 28).length > 0 || this.landmarksNear(bx - 8, bz - 8, bx + S + 7, bz + S + 7, SURFACE_LANDMARKS).length > 0, (x, z) => this.biomeAt(x, z, this.lv).id, GH.top - 1);
    if (this.lv >= TIDE_LEVEL && !this.earth) placeTide(this.seed, cx, cz, set, get, entities, structs.length > 0, (x, z) => this.biomeAt(x, z, this.lv).id);
    if (this.lv >= KARST2_LEVEL && !this.earth && !structs.length && wreckChunk(this.seed, cx, cz) && !templeChunk(this.seed, cx, cz)) placeWreck(this.seed, cx, cz, set, get, entities, (x, z) => this.biomeAt(x, z, this.lv).id);
    if (this.lv >= RUIN_LEVEL && !this.earth && !structs.length && ruinChunk(this.seed, cx, cz) && !templeChunk(this.seed, cx, cz)) placeRuin(this.seed, cx, cz, set, get, entities, (x, z) => this.biomeAt(x, z, this.lv).id);
    if (this.lv >= TRAIL_LEVEL && !this.earth && !this.studio && !this.arena && !structs.length && !isNether(bx) && !isEnd(bx)) { const tp = this.trailRuinIn(cx, cz); if (tp) stampTrail(tp, cx, cz, set, get, (lx, lz) => colAt(lx, lz).height); }
    if (this.lv >= MANSION_LEVEL && !this.earth && !this.studio && !this.arena && !structs.length && !isNether(bx) && !isEnd(bx)) { const mp = this.mansionIn(Math.floor(cx / MANSION_REGION), Math.floor(cz / MANSION_REGION)); if (mp) stampMansion(mp, cx, cz, set, get, entities); }
    if (this.lv >= WILD_LEVEL && !this.earth) placeWild(this.seed, cx, cz, set, get, entities, structs.length > 0 || this.villagesNear(bx + 8, bz + 8, 28).length > 0, (x, z) => this.biomeAt(x, z, this.lv).id, GH.top - 1);
    if (this.lv >= ECHO_LEVEL && !this.earth && !this.studio && !this.arena && !isNether(bx) && !isEnd(bx)) { placeGeodes(this.seed, cx, cz, set); placeCities(this.seed, cx, cz, set, get, entities); }
    if (this.lv >= CAMP_LEVEL && !isNether(bx) && !isEnd(bx)) for (const p of this.campsNear(bx, bz, bx + S - 1, bz + S - 1)) stampCamp(p, bx, bz, set, get, entities, GH.top, this.lv >= STATUE_LEVEL);
    this.placeWaterfalls(rng, set, get, colAt);
    if (this.lv >= SPRING2_LEVEL) this.sulfurSpring2(cx, cz, set, colAt);
    else if (this.lv >= SULFUR_LEVEL) this.sulfurSpring(cx, cz, set, colAt);
    this.stampBridges(bx, bz, cx, cz, set, get);
    return structs.length ? { blocks, entities, special: true } : { blocks, entities };
  }

  private contFill(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void): void {
    const c = this.cont!, bx = cx * S, bz = cz * S, n = W * W, top0 = topFor(this.lv) - 12;
    const marks = this.lv >= STRUCT_LEVEL ? this.landmarksNear(bx - M - 24, bz - M - 24, bx + S + M + 24, bz + S + M + 24, SURFACE_LANDMARKS) : [];
    const markAtten = (x: number, z: number) => {
      let a = 1;
      for (const p of marks) {
        const dx = x < p.bounds.x0 ? p.bounds.x0 - x : x > p.bounds.x1 ? x - p.bounds.x1 : 0, dz = z < p.bounds.z0 ? p.bounds.z0 - z : z > p.bounds.z1 ? z - p.bounds.z1 : 0;
        a = Math.min(a, smoothstep(2, 20, Math.hypot(dx, dz)));
      }
      return a;
    };
    const hf = new Float32Array(n), jg = new Float32Array(n), lo = new Int32Array(n), hi = new Int32Array(n), tops = new Int32Array(n);
    let ylo = Infinity, yhi = -Infinity;
    for (let i = 0; i < n; i++) {
      const col = cols[i], wx = bx + (i % W) - M, wz = bz + Math.floor(i / W) - M;
      hf[i] = Math.min(top0, Math.max(4, col.hf ?? col.height));
      let j = col.jag ?? 0;
      if (j > 0.01) j *= this.siteAtten(wx, wz) * (marks.length ? markAtten(wx, wz) : 1);
      jg[i] = j > 0.01 ? j : 0;
      if (jg[i]) {
        lo[i] = Math.max(5, Math.floor(hf[i] - JAG_REACH * jg[i]));
        hi[i] = Math.min(top0, Math.ceil(hf[i] + JAG_REACH * jg[i]));
        if (lo[i] < ylo) ylo = lo[i];
        if (hi[i] > yhi) yhi = hi[i];
      }
    }
    const GX = 9, gy0 = Number.isFinite(ylo) ? Math.floor(ylo / 4) * 4 : 0, NY = Number.isFinite(ylo) ? Math.floor((Math.ceil(yhi / 4) * 4 - gy0) / 4) + 2 : 0;
    const grid = new Float32Array(GX * GX * NY);
    for (let gk = 0; gk < GX && NY; gk++) for (let gi = 0; gi < GX; gi++) {
      const wx = bx - 8 + gi * 4, wz = bz - 8 + gk * 4;
      for (let gj = 0; gj < NY; gj++) grid[(gk * GX + gi) * NY + gj] = c.shape(wx, gy0 + gj * 4, wz);
    }
    const noiseAt = (lx: number, y: number, lz: number): number => {
      const fx = (lx + 8) / 4, fz = (lz + 8) / 4, fy = (y - gy0) / 4;
      const i0 = Math.min(GX - 2, Math.floor(fx)), k0 = Math.min(GX - 2, Math.floor(fz)), j0 = Math.max(0, Math.min(NY - 2, Math.floor(fy)));
      const tx = fx - i0, tz = fz - k0, ty = Math.max(0, Math.min(1, fy - j0));
      const g = (a: number, b: number, d: number) => grid[((k0 + b) * GX + (i0 + a)) * NY + j0 + d];
      const x00 = g(0, 0, 0) + (g(1, 0, 0) - g(0, 0, 0)) * tx, x10 = g(0, 1, 0) + (g(1, 1, 0) - g(0, 1, 0)) * tx;
      const x01 = g(0, 0, 1) + (g(1, 0, 1) - g(0, 0, 1)) * tx, x11 = g(0, 1, 1) + (g(1, 1, 1) - g(0, 1, 1)) * tx;
      const y0 = x00 + (x10 - x00) * tz, y1 = x01 + (x11 - x01) * tz;
      return y0 + (y1 - y0) * ty;
    };
    const solid = (i: number, y: number): boolean => {
      if (!jg[i]) return y <= Math.floor(hf[i]);
      if (y < lo[i]) return true;
      if (y > hi[i]) return false;
      return (hf[i] - y) / JAG_FALL + jg[i] * JAG_AMP * noiseAt((i % W) - M, y, Math.floor(i / W) - M) > 0;
    };
    for (let i = 0; i < n; i++) {
      if (!jg[i]) { tops[i] = Math.floor(hf[i]); continue; }
      let t = lo[i] - 1;
      for (let y = hi[i]; y >= lo[i]; y--) if (solid(i, y)) { t = y; break; }
      tops[i] = t;
    }
    for (let i = 0; i < n; i++) if (tops[i] !== cols[i].height) cols[i] = { ...cols[i], height: tops[i] };
    const colAt = (lx: number, lz: number) => cols[(lz + M) * W + (lx + M)];
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const i = (z + M) * W + (x + M), col = cols[i], h = col.height, wx = bx + x, wz = bz + z, b = col.biome.id;
      const slope = Math.max(Math.abs(colAt(x + 1, z).height - h), Math.abs(colAt(x - 1, z).height - h), Math.abs(colAt(x, z + 1).height - h), Math.abs(colAt(x, z - 1).height - h));
      const [top, filler, depth] = this.contSurface(col, wx, wz, slope);
      const wl = col.water !== undefined && col.water > SEA_LEVEL ? col.water : SEA_LEVEL;
      const maxY = Math.max(jg[i] ? hi[i] : h, wl);
      set(x, 0, z, makeBlock(B.BEDROCK));
      let run = -1;
      for (let y = maxY; y >= 1; y--) {
        if (!solid(i, y)) {
          run = -1;
          if (y <= SEA_LEVEL) set(x, y, z, y === SEA_LEVEL && col.biome.cold && h < SEA_LEVEL ? B.ICE : B.WATER);
          else if (y <= wl && y > h) set(x, y, z, y === wl && col.biome.cold ? B.ICE : B.WATER);
          continue;
        }
        run++;
        const ledge = y !== h;
        let v: number;
        if (y <= 3 && (hash2(wx * 7 + y, wz, this.seed) & 3) < 4 - y) v = B.BEDROCK;
        else if (run === 0) v = b === 'badlands' && (slope >= 3 || ledge) ? this.bandAt(y, wx, wz) : ledge && jg[i] > 0.5 && top === B.SNOW ? B.SNOW : top;
        else if (run < (ledge ? Math.min(2, depth) : depth)) v = filler;
        else if (b === 'badlands' && y >= SEA_LEVEL - 6 && y > h - 26) v = this.bandAt(y, wx, wz);
        else if (b === 'desert' && run < depth + 4) v = B.SANDSTONE;
        else if (b === 'beach' && run < depth + 2) v = B.SANDSTONE;
        else if ((b === 'tower_karst' || b === 'pillar_forest') && y > SEA_LEVEL - 4) v = this.karstStone(b, y, wx, wz);
        else v = B.STONE;
        set(x, y, z, v);
      }
    }
  }

  private contSurface(col: Column, wx: number, wz: number, slope: number): [number, number, number] {
    const r = this.surface(col, wx, wz, slope);
    const b = col.biome.id, h = col.height, line = this.cont!.snowLine(col.temp) + this.nPatch.noise2(wx / 9, wz / 9) * 6;
    if (h < (col.water ?? SEA_LEVEL)) return r;
    if (b === 'desert' || b === 'badlands' || b === 'beach') return r;
    if (h >= line && slope < 6) return [B.SNOW, B.SNOW, 2];
    if (r[0] === B.SNOW && !col.biome.cold) return slope > 3 || b === 'mountains' ? [B.STONE, B.STONE, 1] : [B.GRASS, B.DIRT, 3];
    if (b === 'mountains' && slope <= 2 && h < line - 30) return [B.GRASS, B.DIRT, 3];
    return r;
  }

  private trailCache = new Map<string, [number, number][] | null>();
  private wetCache = new Map<string, Uint8Array>();

  private trailWet(key: string, pts: [number, number][]): Uint8Array {
    const hit = this.wetCache.get(key);
    if (hit && hit.length === pts.length) return hit;
    if (this.wetCache.size > 512) this.wetCache.clear();
    const depths = pts.map(([x, z]) => { const c = this.column(x, z); return c.water !== undefined && c.water > c.height ? c.water - c.height : 0; });
    const plan = boardwalkPlan(depths);
    this.wetCache.set(key, plan);
    return plan;
  }

  private trailPoints(rx: number, rz: number, dir: 0 | 1): [number, number][] | null {
    const key = `${rx},${rz},${dir}`;
    if (this.trailCache.has(key)) return this.trailCache.get(key)!;
    if (this.trailCache.size > 512) this.trailCache.clear();
    let out: [number, number][] | null = null;
    const a = this.village(rx, rz);
    if (a) {
      let b: VillagePlan | null = null;
      for (let k = 1; k <= 2 && !b; k++) b = dir === 0 ? this.village(rx + k, rz) : this.village(rx, rz + k);
      if (b) {
        const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.round(L / 40));
        const px = -(b.z - a.z) / L, pz = (b.x - a.x) / L;
        let ctrl: [number, number][] = [];
        for (let i = 0; i <= n; i++) {
          const t = i / n, off = i === 0 || i === n ? 0 : ((hash2(rx * 7 + i, rz * 13 + dir, this.seed ^ 0x7a1) & 1023) / 1023 - 0.5) * Math.min(36, L * 0.12);
          ctrl.push([a.x + (b.x - a.x) * t + px * off, a.z + (b.z - a.z) * t + pz * off]);
        }
        for (let pass = 0; pass < 2; pass++) {
          const sm: [number, number][] = [ctrl[0]];
          for (let i = 0; i < ctrl.length - 1; i++) { const [x0, z0] = ctrl[i], [x1, z1] = ctrl[i + 1]; sm.push([x0 * 0.75 + x1 * 0.25, z0 * 0.75 + z1 * 0.25], [x0 * 0.25 + x1 * 0.75, z0 * 0.25 + z1 * 0.75]); }
          sm.push(ctrl[ctrl.length - 1]); ctrl = sm;
        }
        const pts: [number, number][] = [];
        for (let i = 0; i < ctrl.length - 1; i++) {
          const [x0, z0] = ctrl[i], [x1, z1] = ctrl[i + 1], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0)));
          for (let j = 0; j < m; j++) { const p: [number, number] = [Math.round(x0 + ((x1 - x0) * j) / m), Math.round(z0 + ((z1 - z0) * j) / m)]; const q = pts[pts.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) pts.push(p); }
        }
        const inside = (x: number, z: number) => [a, b!].some((v) => x >= v.bounds.x0 - 3 && x <= v.bounds.x1 + 3 && z >= v.bounds.z0 - 3 && z <= v.bounds.z1 + 3);
        out = pts.filter(([x, z]) => !inside(x, z));
      }
    }
    this.trailCache.set(key, out);
    return out;
  }

  private stampTrails(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, colAt: (x: number, z: number) => Column): void {
    if (this.arena || this.studio) return;
    const bx = cx * S, bz = cz * S, R = VILLAGE_REGION;
    const towns = this.villagesNear(bx + 8, bz + 8, 24);
    const blocked = (x: number, z: number) => towns.some((v) => x >= v.bounds.x0 - 2 && x <= v.bounds.x1 + 2 && z >= v.bounds.z0 - 2 && z <= v.bounds.z1 + 2);
    const PLANT = new Set<number>([B.TALL_GRASS, B.FERN, B.DANDELION, B.POPPY, B.SNOW, B.DEAD_BUSH, B.OXEYE_DAISY, B.AZURE_BLUET, B.CORNFLOWER, B.ALLIUM]);
    const COARSE = sp(B.DIRT, 1), PODZOL = sp(B.DIRT, 2);
    const LOGLIKE = new Set<number>([B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG]);
    for (let rz = Math.floor((bz - 2 * R - 320) / R); rz <= Math.floor((bz + S + 40) / R); rz++) for (let rx = Math.floor((bx - 2 * R - 320) / R); rx <= Math.floor((bx + S + 40) / R); rx++) for (const dir of [0, 1] as const) {
      const pts = this.trailPoints(rx, rz, dir);
      if (!pts || !pts.length) continue;
      const wet = this.lv >= BOARDWALK_LEVEL ? this.trailWet(`${rx},${rz},${dir}`, pts) : null;
      for (let i = 0; i < pts.length; i++) {
        const [wx, wz] = pts[i];
        if (wx < bx - 2 || wx > bx + S + 1 || wz < bz - 2 || wz > bz + S + 1) continue;
        if (wet && wet[i] === 2) continue;
        const [nx2, nz2] = pts[Math.min(pts.length - 1, i + 1)], dx = Math.sign(nx2 - wx), dz = Math.sign(nz2 - wz);
        for (const w of [0, 1]) {
          const x = wx - bx + (w ? -dz || 0 : 0), z = wz - bz + (w ? dx || 0 : 0);
          if (x < 0 || x >= S || z < 0 || z >= S || blocked(x + bx, z + bz)) continue;
          const c = colAt(x, z);
          let y = c.height + 2;
          while (y > 1 && (get(x, y, z) === 0 || PLANT.has(bid(get(x, y, z))))) { if (get(x, y, z) !== 0) set(x, y, z, 0); y--; }
          const top = get(x, y, z);
          const deck = Math.max(c.height, SEA_LEVEL);
          if (top === B.WATER || deck - y >= 4) {
            if (top === B.WATER && (wet ? wet[i] !== 1 : c.water !== undefined && c.water - c.height > 12)) continue;
            const dy = top === B.WATER ? (wet ? Math.max(y, c.water ?? y) + 1 : y) : deck;
            set(x, dy, z, B.SPRUCE_PLANKS);
            for (let k = 1; k <= 3; k++) if (get(x, dy + k, z) !== 0 && !LOGLIKE.has(bid(get(x, dy + k, z)))) set(x, dy + k, z, 0);
            const ex = x + (w ? -dz || 0 : dz || 0), ez = z + (w ? dx || 0 : -dx || 0);
            if (ex >= 0 && ex < S && ez >= 0 && ez < S && get(ex, dy, ez) !== B.SPRUCE_PLANKS) { set(ex, dy + 1, ez, makeBlock(FENCE_BASE)); if (get(ex, dy, ez) === 0 || get(ex, dy, ez) === B.WATER) set(ex, dy, ez, B.SPRUCE_PLANKS); }
            if ((wet || top !== B.WATER) && ((wx + wz) % 6) === 0) for (let yy = dy - 1; yy > dy - 40 && yy > 0 && (get(x, yy, z) === 0 || get(x, yy, z) === B.WATER); yy--) set(x, yy, z, B.SPRUCE_LOG);
            continue;
          }
          if (top === B.GRASS || top === B.DIRT || top === COARSE || top === PODZOL || top === B.SNOWY_GRASS || top === B.MUD) set(x, y, z, makeBlock(DIRT_PATH));
          else if (top === B.SAND) set(x, y, z, B.SANDSTONE);
          else if (top === B.STONE) set(x, y, z, B.GRAVEL);
          if (w === 0 && (hash2(wx, wz, this.seed ^ 0x1a77) % 61) === 0) {
            const lx = x + (dz || 0) * 2, lz = z - (dx || 0) * 2;
            if (lx < 0 || lx >= S || lz < 0 || lz >= S) continue;
            let ly = colAt(lx, lz).height + 2;
            while (ly > 1 && get(lx, ly, lz) === 0) ly--;
            if (get(lx, ly + 1, lz) !== 0 || get(lx, ly, lz) === B.WATER) continue;
            const cold = /taiga|snowy|mountain/.test(c.biome.id);
            if (cold) { set(lx, ly + 1, lz, B.COBBLESTONE); set(lx, ly + 2, lz, B.MOSSY_COBBLESTONE); set(lx, ly + 3, lz, B.COBBLESTONE); }
            else { set(lx, ly + 1, lz, makeBlock(FENCE_BASE)); set(lx, ly + 2, lz, makeBlock(FENCE_BASE)); set(lx, ly + 3, lz, makeBlock(B.LANTERN)); }
          }
        }
      }
    }
  }

  private sulfurSpring(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, colAt: (x: number, z: number) => Column): void {
    const hh = hash2(cx, cz, this.seed ^ 0x5f1e7a9);
    if ((hh & 3) !== 0 || !this.sulfurAt(cx * S + 8, cz * S + 8)) return;
    const lx = 5 + ((hh >>> 2) & 5), lz = 5 + ((hh >>> 5) & 5), r = 2 + ((hh >>> 9) & 1);
    const c = colAt(lx, lz), h0 = c.height;
    if (h0 <= SEA_LEVEL + 1 || h0 > 150 || (c.water !== undefined && c.water > h0) || /ocean|river|beach|swamp/.test(c.biome.id)) return;
    for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const n = colAt(lx + dx, lz + dz);
      if (Math.abs(n.height - h0) > 1 || (n.water !== undefined && n.water > n.height)) return;
    }
    const S1 = makeBlock(SU.SULFUR), C1 = makeBlock(SU.CINNABAR), PS = makeBlock(SU.POTENT_SULFUR);
    for (let dz = -r - 1; dz <= r + 1; dz++) for (let dx = -r - 1; dx <= r + 1; dx++) {
      const d = Math.hypot(dx, dz), x = lx + dx, z = lz + dz;
      if (d > r + 1.2) continue;
      for (let y = h0 + 1; y <= h0 + 7; y++) set(x, y, z, 0);
      if (d <= r - 0.3) {
        const deep = d <= r - 1.3 ? 2 : 1;
        for (let k = 0; k < deep; k++) set(x, h0 - k, z, B.WATER);
        set(x, h0 - deep, z, PS);
        set(x, h0 - deep - 1, z, dx === 0 && dz === 0 ? B.MAGMA_BLOCK : S1);
      } else set(x, h0, z, ((hh >>> ((dx + dz * 3 + 20) & 15)) & 1) ? C1 : S1);
    }
  }

  private sulfurSpring2(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, colAt: (x: number, z: number) => Column): void {
    const hh = hash2(cx, cz, this.seed ^ 0x5f1e7a9);
    if ((hh & 7) !== 0 || !this.sulfurAt(cx * S + 8, cz * S + 8)) return;
    const lx = 7 + ((hh >>> 2) % 3), lz = 7 + ((hh >>> 4) % 3), r = 1 + ((hh >>> 6) & 1);
    const c = colAt(lx, lz), h0 = c.height;
    if (h0 <= SEA_LEVEL + 1 || h0 > 150 || (c.water !== undefined && c.water > h0) || /ocean|river|beach|swamp/.test(c.biome.id)) return;
    for (let dz = -r - 2; dz <= r + 2; dz++) for (let dx = -r - 2; dx <= r + 2; dx++) {
      const n = colAt(lx + dx, lz + dz);
      if (Math.abs(n.height - h0) > 1 || (n.water !== undefined && n.water > n.height)) return;
    }
    const S1 = makeBlock(SU.SULFUR), C1 = makeBlock(SU.CINNABAR), PS = makeBlock(SU.POTENT_SULFUR), TF = B.TUFF, GR = X(XV.GRANITE);
    const SPIKE = (t: number) => makeBlock(SU.SULFUR_SPIKE, t);
    const rnd = (a: number, b: number, k: number) => (hash3(lx + a, k, lz + b, this.seed ^ 0x5b2a1) & 1023) / 1024;
    const depth = 2 + ((hh >>> 7) % 3);
    const ring = (dx: number, dz: number) => { const d = Math.max(Math.abs(dx), Math.abs(dz)); return Math.abs(dx) === Math.abs(dz) && d > 1 ? d + 1 : d; };
    for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
      const x = lx + dx, z = lz + dz;
      if (x < 0 || x >= S || z < 0 || z >= S) continue;
      const d = ring(dx, dz), hy = colAt(x, z).height;
      if (d > r + 3) {
        if (d <= r + 5 && rnd(dx, dz, 1) < 0.22) set(x, hy, z, rnd(dx, dz, 2) < 0.6 ? TF : B.STONE);
        continue;
      }
      for (let y = h0 + 1; y <= h0 + 6; y++) set(x, y, z, 0);
      if (d <= r) {
        const centre = dx === 0 && dz === 0, deep = centre ? depth : d === 0 || rnd(dx, dz, 3) < 0.5 ? 2 : 1;
        for (let k = 0; k < deep; k++) set(x, h0 - k, z, B.WATER);
        set(x, h0 - deep, z, centre ? PS : S1);
        set(x, h0 - deep - 1, z, centre ? B.MAGMA_BLOCK : S1);
      } else if (d === r + 1) {
        set(x, h0, z, S1);
        const tall = rnd(dx, dz, 4) < 0.35 ? 2 : 1;
        for (let k = 1; k <= tall; k++) set(x, h0 + k, z, S1);
        const sp = rnd(dx, dz, 5);
        if (sp < 0.3) set(x, h0 + tall + 1, z, SPIKE(1));
        else if (sp < 0.4) { set(x, h0 + tall + 1, z, SPIKE(2)); set(x, h0 + tall + 2, z, SPIKE(1)); }
      } else if (d === r + 2) {
        set(x, h0, z, rnd(dx, dz, 6) < 0.6 ? C1 : GR);
        if (rnd(dx, dz, 7) < 0.15) set(x, h0 + 1, z, S1);
      } else {
        set(x, h0, z, rnd(dx, dz, 8) < 0.6 ? TF : B.STONE);
        if (rnd(dx, dz, 9) < 0.2) set(x, h0 - 1, z, TF);
      }
    }
  }

  private deepen(cx: number, cz: number, blocks: Uint32Array): void {
    const DS = makeBlock(CB.DEEPSLATE);
    const G = X(XV.GRANITE), D = X(XV.DIORITE), A = X(XV.ANDESITE);
    const bx = cx * S, bz = cz * S;
    for (let y = 1; y < DEEPSLATE_TOP; y++) {
      const full = y <= DEEPSLATE_SOLID;
      const p = full ? 1 : (DEEPSLATE_TOP - y) / (DEEPSLATE_TOP - DEEPSLATE_SOLID);
      for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
        const i = (y * S + z) * S + x, v = blocks[i];
        const id = bid(v);
        if (id !== B.STONE && v !== G && v !== D && v !== A && !deepslateOreOf(v)) continue;
        if (!full && ((hash3(bx + x, y, bz + z, this.seed ^ 0x0de5a7e) & 0xffff) / 65536) >= p) continue;
        blocks[i] = id === B.STONE || v === G || v === D || v === A ? DS : deepslateOreOf(v)!;
      }
    }
  }

  private nearWater(colAt: (x: number, z: number) => Column, x: number, z: number): boolean {
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const n = colAt(x + dx, z + dz); if (n.water !== undefined || n.height < SEA_LEVEL + 2 || n.river > 0.04) return true; }
    return false;
  }

  private carveCaves(cx: number, cz: number, blocks: Uint32Array, colAt: (x: number, z: number) => Column): void {
    let tall = 0;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const ch = colAt(x, z).height; if (ch > tall) tall = ch; }
    const GX = 5, GY = Math.min(Math.ceil(GH.top / 4) + 1, ((tall + 1) >> 2) + 2);
    const f1 = new Float32Array(GX * GX * GY), f2 = new Float32Array(GX * GX * GY), f3 = new Float32Array(GX * GX * GY);
    const bx = cx * S, bz = cz * S;
    for (let gy = 0; gy < GY; gy++) for (let gz = 0; gz < GX; gz++) for (let gx = 0; gx < GX; gx++) {
      const wx = bx + gx * 4, wy = gy * 4, wz = bz + gz * 4;
      const i = (gy * GX + gz) * GX + gx;
      f1[i] = this.nCave1.noise3(wx / 42, wy / 26, wz / 42);
      f2[i] = this.nCave2.noise3(wx / 42 + 100, wy / 26, wz / 42 - 100);
      f3[i] = this.nCave3.fbm3(wx / 72, wy / 48, wz / 72, 2);
    }
    const sample = (f: Float32Array, x: number, y: number, z: number) => {
      const gx = x >> 2, gy = y >> 2, gz = z >> 2;
      const tx = (x & 3) / 4, ty = (y & 3) / 4, tz = (z & 3) / 4;
      const i000 = (gy * GX + gz) * GX + gx;
      const dy = GX * GX, dz = GX;
      const c00 = f[i000] + (f[i000 + 1] - f[i000]) * tx;
      const c01 = f[i000 + dz] + (f[i000 + dz + 1] - f[i000 + dz]) * tx;
      const c10 = f[i000 + dy] + (f[i000 + dy + 1] - f[i000 + dy]) * tx;
      const c11 = f[i000 + dy + dz] + (f[i000 + dy + dz + 1] - f[i000 + dy + dz]) * tx;
      const c0 = c00 + (c01 - c00) * tz;
      const c1 = c10 + (c11 - c10) * tz;
      return c0 + (c1 - c0) * ty;
    };
    let trunks: Uint8Array | null = null;
    if (this.real) {
      trunks = new Uint8Array(S * S);
      for (let gz = Math.floor((bz - 5) / 7); gz <= Math.floor((bz + S + 4) / 7); gz++) for (let gx = Math.floor((bx - 5) / 7); gx <= Math.floor((bx + S + 4) / 7); gx++) {
        const t = this.tallTree(gx, gz);
        if (!t) continue;
        for (let dz = -4; dz <= 5; dz++) for (let dx = -4; dx <= 5; dx++) { const lx = t.wx + dx - bx, lz = t.wz + dz - bz; if (lx >= 0 && lx < S && lz >= 0 && lz < S) trunks[lz * S + lx] = 1; }
      }
    }
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const col = colAt(x, z);
      const h = col.height;
      const wx = bx + x, wz = bz + z;
      const wet = h < SEA_LEVEL + 2;
      let near = false, guard = false;
      if (this.lv >= ORDER_LEVEL && !wet) {
        near = this.nearWater(colAt, x, z);
        guard = near || (trunks !== null && trunks[z * S + x] === 1);
        for (let dz = -1; dz <= 1 && !guard; dz++) for (let dx = -1; dx <= 1; dx++) if (this.treeAt(wx + dx, wz + dz, colAt(x + dx, z + dz))) { guard = true; break; }
      }
      const topLimit = wet ? h - 6 : guard ? h - 5 : h + 1;
      const rav = Math.abs(this.nRavine.fbm2(wx / 260, wz / 260, 2));
      const ravMask = this.nRavMask.noise2(wx / 600, wz / 600);
      const ravine = !wet && !near && ravMask > 0.35 && rav < 0.018 * (ravMask - 0.2) * 3;
      const ravBottom = Math.max(6, h - 46 + Math.floor(this.nDetail.noise2(wx / 20, wz / 20) * 6));
      for (let y = 4; y <= topLimit && y < GH.top - 1; y++) {
        const idx = (y * S + z) * S + x;
        const cur = bid(blocks[idx]);
        if (cur === B.BEDROCK || cur === B.WATER || cur === 0) continue;
        let carve = false;
        if (ravine && y >= ravBottom) carve = true;
        else {
          const a = sample(f1, x, y, z), b2 = sample(f2, x, y, z);
          const depthFade = y > h - 4 ? 0.0028 : 0.0055;
          if (a * a + b2 * b2 < depthFade) carve = true;
          else if (y < h - 10 && y < 70) {
            const cheese = sample(f3, x, y, z);
            if (cheese > 0.52 - (y < 30 ? 0.06 : 0)) carve = true;
          }
        }
        if (carve) {
          if (y <= h && y > 0) {
            const above = y + 1 < GH.top ? bid(blocks[idx + S * S]) : 0;
            if (above === B.WATER || above === B.SAND || above === B.GRAVEL && y > h - 3) continue;
          }
          blocks[idx] = y <= 10 ? B.LAVA : 0;
        }
      }
      for (let y = h; y > 1; y--) {
        const idx = (y * S + z) * S + x;
        const id = bid(blocks[idx]);
        if (id === 0) continue;
        if (id === B.DIRT && y < h && (bid(blocks[idx + S * S])) === 0) {
          const top = col.biome.cold ? B.SNOWY_GRASS : B.GRASS;
          if (y > SEA_LEVEL) blocks[idx] = top;
        }
        break;
      }
    }
  }

  caveKind(wx: number, wy: number, wz: number, h: number, cold = false): number {
    if (this.arena) return 0;
    if (wy <= 26 && h > 70 && this.nDeep.noise2(wx / 230, wz / 230) > 0.4) return 3;
    if (wy > h - 7 || wy < 6) return 0;
    if (this.lv >= SULFUR_LEVEL && wy > 8 && wy < h - 9 && this.sulfurAt(wx, wz)) return 4;
    if (this.lv >= FROST_LEVEL && cold && wy > 8 && wy < h - 8 && this.frostAt(wx, wz)) return 5;
    if (this.nLush.noise2(wx / 190, wz / 190) > 0.42) return 1;
    if (this.nDrip.noise2(wx / 170 + 300, wz / 170 - 200) > 0.42) return 2;
    return 0;
  }

  sulfurAt(wx: number, wz: number): boolean { return this.nSulfur.noise2(wx / 210, wz / 210) > 0.62; }

  frostAt(wx: number, wz: number): boolean { return this.nSulfur.noise2(wx / 160 + 517, wz / 160 - 733) > 0.05; }

  caveBiomeName(x: number, y: number, z: number, lv?: number): string | null {
    const prev = this.lv;
    this.lv = lv ?? GEN_LEVEL;
    try {
      if (this.lv < CAVE_LEVEL) return null;
      const col = this.column(Math.floor(x), Math.floor(z)), h = col.height;
      if (y > h - 4) return null;
      const k = this.caveKind(Math.floor(x), Math.floor(y), Math.floor(z), h, !!col.biome.cold);
      return k === 1 ? 'Verdant Hollow' : k === 2 ? 'Fangspire Caverns' : k === 3 ? 'The Hushdeep' : k === 4 ? 'Brimstone Hollows' : k === 5 ? ICE_CAVE_NAME : null;
    } finally { this.lv = prev; }
  }

  private decorateCaves(cx: number, cz: number, blocks: Uint32Array, colAt: (x: number, z: number) => Column): void {
    const bx = cx * S, bz = cz * S;
    const G = X(XV.GRANITE), D = X(XV.DIORITE), A = X(XV.ANDESITE), DRIP = X(XV.DRIPSTONE_BLOCK);
    const DS = makeBlock(CB.DEEPSLATE), MOSS = makeBlock(CB.MOSS_BLOCK);
    const host = (v: number) => v === B.STONE || v === B.DIRT || v === B.GRAVEL || v === B.TUFF || v === G || v === D || v === A || v === DS || v === B.CLAY;
    const at = (x: number, y: number, z: number) => (x < 0 || x >= S || z < 0 || z >= S || y < 0 || y >= GH.top ? -1 : blocks[(y * S + z) * S + x]);
    const put = (x: number, y: number, z: number, v: number) => { if (x >= 0 && x < S && z >= 0 && z < S && y > 0 && y < GH.top) blocks[(y * S + z) * S + x] = v; };
    const settled = this.lv >= WATERSHED_LEVEL;
    const drip = (down: boolean, t: number) => makeBlock(CB.POINTED_DRIPSTONE, (down ? DRIP_DOWN : 0) | t);
    const thick = (k: number, len: number) => (k === len - 1 ? 1 : k === len - 2 ? 2 : k === 0 ? 4 : 3);
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const cc = colAt(x, z), h = cc.height, wx = bx + x, wz = bz + z, cold = !!cc.biome.cold;
      const top = Math.min(h - 5, GH.top - 3);
      if (this.caveKind(wx, 20, wz, h) === 3) for (let y = 4; y <= 26; y++) { const i = (y * S + z) * S + x; if (host(blocks[i]) && blocks[i] !== B.CLAY) blocks[i] = DS; }
      for (let y = 5; y <= top; y++) {
        if (blocks[(y * S + z) * S + x] !== 0) continue;
        const kind = this.caveKind(wx, y, wz, h, cold);
        if (!kind) continue;
        const hh = hash3(wx, y, wz, this.seed ^ 0x3c6ef372);
        const r = (hh & 0xffff) / 65536, r2 = ((hh >>> 16) & 0xffff) / 65536;
        const below = at(x, y - 1, z), above = at(x, y + 1, z);
        const floor = host(below) && (!settled || at(x, y - 2, z) !== 0), ceil = host(above);
        if (kind === 1) {
          if (floor) {
            const pool = this.nLush.noise2(wx / 9 + 50, wz / 9 - 80) > 0.45;
            let ground: number = MOSS;
            if (pool) {
              let closed = host(at(x, y - 2, z));
              for (const [dx, dz] of FACING_DIRS) { const n = at(x + dx, y - 1, z + dz); if (n !== B.WATER && !host(n)) closed = false; }
              if (closed) { put(x, y - 1, z, B.WATER); put(x, y - 2, z, B.CLAY); continue; }
              ground = B.CLAY;
            }
            if (ground === B.CLAY || r2 < 0.9) put(x, y - 1, z, ground);
            if (r < 0.28) put(x, y, z, makeBlock(CB.MOSS_CARPET));
            else if (r < 0.38) put(x, y, z, B.TALL_GRASS);
            else if (r < 0.41) put(x, y, z, makeBlock(CB.AZALEA));
            else if (r < 0.425) put(x, y, z, makeBlock(CB.FLOWERING_AZALEA));
            else if (r < 0.46 && at(x, y + 1, z) === 0) { const f = hh & 3; put(x, y, z, makeBlock(CB.SMALL_DRIPLEAF, f << 1)); put(x, y + 1, z, makeBlock(CB.SMALL_DRIPLEAF, SMALL_UPPER | (f << 1))); }
            else if (r < 0.5) {
              const f = (hh >>> 3) & 3; let n = 1 + Math.floor(r2 * 3);
              while (n > 1 && at(x, y + n - 1, z) !== 0) n--;
              for (let k = 0; k < n - 1; k++) put(x, y + k, z, makeBlock(CB.BIG_DRIPLEAF_STEM, f));
              put(x, y + n - 1, z, makeBlock(CB.BIG_DRIPLEAF, f));
            }
          } else if (ceil) {
            if (r2 < 0.7) put(x, y + 1, z, MOSS);
            if (r < 0.11) {
              const len = 1 + Math.floor(r2 * 6);
              for (let k = 0; k < len && at(x, y - k, z) === 0; k++) {
                const lit = ((hh >>> (k + 4)) & 7) === 0;
                put(x, y - k, z, makeBlock(lit ? CB.CAVE_VINES_LIT : CB.CAVE_VINES, k ? VINE_BODY : 0));
              }
            } else if (r < 0.122) put(x, y, z, makeBlock(CB.SPORE_BLOSSOM));
          } else if (r < 0.03) {
            for (let f = 0; f < 4; f++) { const [dx, dz] = FACING_DIRS[f]; if (host(at(x + dx, y, z + dz))) { put(x, y, z, makeBlock(CB.GLOW_LICHEN, f)); break; } }
          }
        } else if (kind === 2) {
          if (floor && r2 < 0.75) put(x, y - 1, z, DRIP);
          if (ceil && r2 < 0.75) put(x, y + 1, z, DRIP);
          if (ceil && r < 0.1) {
            let len = 1 + Math.floor(r2 * 5);
            let gap = 0;
            while (gap < 10 && at(x, y - gap, z) === 0) gap++;
            len = Math.min(len, gap);
            const mite = host(at(x, y - gap, z)) || at(x, y - gap, z) === DRIP;
            const up = mite && (hh >>> 20) % 10 < 6 ? Math.min(1 + ((hh >>> 24) & 3), gap - len) : 0;
            const merge = mite && up > 0 && len + up === gap;
            for (let k = 0; k < len; k++) put(x, y - k, z, drip(true, merge && k === len - 1 ? 0 : thick(k, len)));
            for (let k = 0; k < up; k++) put(x, y - gap + 1 + k, z, drip(false, merge && k === up - 1 ? 0 : thick(k, up)));
          } else if (floor && r < 0.14 && at(x, y, z) === 0) {
            let len = 1 + Math.floor(r2 * 3);
            while (len > 1 && at(x, y + len - 1, z) !== 0) len--;
            for (let k = 0; k < len; k++) put(x, y + k, z, drip(false, thick(k, len)));
          }
        } else if (kind === 5) {
          this.decorateIceCave(x, y, z, wx, wz, hh, r, r2, at, put, host);
        } else if (kind === 4) {
          const S1 = makeBlock(SU.SULFUR), C1 = makeBlock(SU.CINNABAR), PS = makeBlock(SU.POTENT_SULFUR);
          const hs = (v: number) => host(v) || v === S1 || v === C1 || v === PS || v === DRIP;
          const rock = (yy: number) => (this.nSulfur.noise3(wx / 9, yy / 6, wz / 9) > 0.22 ? C1 : S1);
          const sfloor = hs(below), sceil = hs(above);
          for (const [dx, dz] of FACING_DIRS) { const n = at(x + dx, y, z + dz); if (host(n) && ((hh >>> (dx + 2 * dz + 8)) & 3)) put(x + dx, y, z + dz, rock(y)); }
          if (sceil) put(x, y + 1, z, rock(y + 1));
          if (sfloor) {
            const pool = this.nSulfur.noise2(wx / 8 + 90, wz / 8 - 40) > 0.35;
            if (pool) {
              let closed = hs(at(x, y - 2, z));
              for (const [dx, dz] of FACING_DIRS) { const n = at(x + dx, y - 1, z + dz); if (n !== B.WATER && !hs(n)) closed = false; }
              if (closed) {
                put(x, y - 1, z, B.WATER); put(x, y - 2, z, PS);
                if (((hh >>> 12) & 15) === 0 && hs(at(x, y - 3, z))) put(x, y - 3, z, B.MAGMA_BLOCK);
                continue;
              }
            }
            put(x, y - 1, z, r2 < 0.05 ? PS : rock(y - 1));
          }
          if (sceil && r < 0.09) {
            let len = 1 + Math.floor(r2 * 5);
            let gap = 0;
            while (gap < 10 && at(x, y - gap, z) === 0) gap++;
            len = Math.min(len, gap);
            const mite = hs(at(x, y - gap, z));
            const up = mite && (hh >>> 20) % 10 < 6 ? Math.min(1 + ((hh >>> 24) & 3), gap - len) : 0;
            const merge = mite && up > 0 && len + up === gap;
            const sp = (down: boolean, t: number) => makeBlock(SU.SULFUR_SPIKE, (down ? DRIP_DOWN : 0) | t);
            for (let k = 0; k < len; k++) put(x, y - k, z, sp(true, merge && k === len - 1 ? 0 : thick(k, len)));
            for (let k = 0; k < up; k++) put(x, y - gap + 1 + k, z, sp(false, merge && k === up - 1 ? 0 : thick(k, up)));
          } else if (sfloor && r < 0.12 && at(x, y, z) === 0) {
            let len = 1 + Math.floor(r2 * 3);
            while (len > 1 && at(x, y + len - 1, z) !== 0) len--;
            for (let k = 0; k < len; k++) put(x, y + k, z, makeBlock(SU.SULFUR_SPIKE, thick(k, len)));
          }
        } else {
          if (floor) {
            const patch = this.nDeep.noise2(wx / 7, wz / 7 + y) > -0.25;
            if (patch) put(x, y - 1, z, r2 < 0.004 ? makeBlock(CB.SCULK_CATALYST) : makeBlock(CB.SCULK));
            if (patch && r < 0.1) put(x, y, z, makeBlock(CB.SCULK_VEIN));
            else if (patch && r < 0.118) put(x, y, z, makeBlock(CB.SCULK_SENSOR));
            else if (patch && r < 0.124) put(x, y, z, makeBlock(CB.SCULK_SHRIEKER, SHRIEK_SUMMON));
          } else if (ceil && r2 < 0.35) put(x, y + 1, z, makeBlock(CB.SCULK));
        }
      }
    }
  }

  private decorateIceCave(x: number, y: number, z: number, wx: number, wz: number, hh: number, r: number, r2: number, at: (x: number, y: number, z: number) => number, put: (x: number, y: number, z: number, v: number) => void, host: (v: number) => boolean): void {
    const PI = makeBlock(77), CA = makeBlock(EB.CALCITE), BR = makeBlock(IB.BRITTLE_ICE);
    const rock = (yy: number) => (this.nSulfur.noise3(wx / 11 + 40, yy / 7, wz / 11 - 40) > -0.05 ? PI : CA);
    const hs = (v: number) => host(v) || v === PI || v === CA;
    const below = at(x, y - 1, z), above = at(x, y + 1, z), floor = hs(below), ceil = hs(above);
    for (const [dx, dz] of FACING_DIRS) { const n = at(x + dx, y, z + dz); if (host(n) && ((hh >>> (dx + 2 * dz + 8)) & 3)) put(x + dx, y, z + dz, rock(y)); }
    if (ceil && host(above)) put(x, y + 1, z, rock(y + 1));
    const ice = (down: boolean, t: number) => makeBlock(IB.ICICLE, (down ? DRIP_DOWN : 0) | t);
    const thick = (k: number, len: number) => (k === len - 1 ? 1 : k === len - 2 ? 2 : k === 0 ? 4 : 3);
    if (floor) {
      const crev = Math.abs(this.nSulfur.noise2(wx / 23 + 211, wz / 23 + 97)) < 0.035;
      if (crev && host(at(x, y - 2, z)) || crev && at(x, y - 2, z) === PI || crev && at(x, y - 2, z) === CA) {
        const depth = 4 + ((hh >>> 9) % 5);
        let d = 1;
        for (; d <= depth && y - d > 2; d++) { const v = at(x, y - d, z); if (!hs(v) && v !== 0) break; put(x, y - d, z, 0); }
        if (((hh >>> 14) & 3) === 0 && y - d > 2) put(x, y - d + 1, z, B.WATER);
        put(x, y - 1, z, BR);
        return;
      }
      if (host(below)) put(x, y - 1, z, rock(y - 1));
      if (r2 < 0.06 && this.nSulfur.noise2(wx / 6 + 50, wz / 6 + 50) > 0.25) put(x, y - 1, z, B.SNOW);
    }
    if (ceil && r < 0.085) {
      let len = 1 + Math.floor(r2 * 5), gap = 0;
      while (gap < 10 && at(x, y - gap, z) === 0) gap++;
      len = Math.min(len, gap);
      const mite = hs(at(x, y - gap, z));
      const up = mite && (hh >>> 20) % 10 < 5 ? Math.min(1 + ((hh >>> 24) & 3), gap - len) : 0;
      const merge = mite && up > 0 && len + up === gap;
      for (let k = 0; k < len; k++) put(x, y - k, z, ice(true, merge && k === len - 1 ? 0 : thick(k, len)));
      for (let k = 0; k < up; k++) put(x, y - gap + 1 + k, z, ice(false, merge && k === up - 1 ? 0 : thick(k, up)));
    } else if (floor && r < 0.11 && at(x, y, z) === 0) {
      let len = 1 + Math.floor(r2 * 3);
      while (len > 1 && at(x, y + len - 1, z) !== 0) len--;
      for (let k = 0; k < len; k++) put(x, y + k, z, ice(false, thick(k, len)));
    } else if (floor && r < 0.125 && at(x, y, z) === 0) put(x, y, z, makeBlock(IB.ICE_CRYSTAL, 3));
    else if (ceil && r < 0.135 && at(x, y, z) === 0) put(x, y, z, makeBlock(IB.ICE_CRYSTAL, 2));
    else if (r < 0.14 && at(x, y, z) === 0) {
      for (let f = 0; f < 4; f++) { const [dx, dz] = FACING_DIRS[f]; if (hs(at(x + dx, y, z + dz))) { put(x, y, z, makeBlock(IB.ICE_CRYSTAL, dx < 0 ? 1 : dx > 0 ? 0 : dz < 0 ? 5 : 4)); break; } }
    }
  }

  private placeOres(pub: Rng, blocks: Uint32Array, colAt: (x: number, z: number) => Column, cx: number, cz: number): void {
    if (this.lv >= ORE_LEVEL) return this.placeOres2(blocks, colAt, cx, cz);
    let rng = pub;
    let write = false;
    const vein = (ore: number, count: number, size: number, minY: number, maxY: number) => {
      for (let n = 0; n < count; n++) {
        let x = rng.int(S), y = minY + rng.int(maxY - minY), z = rng.int(S);
        for (let k = 0; k < size; k++) {
          if (write && x >= 0 && x < S && z >= 0 && z < S && y > 0 && y < GH.top) {
            const i = (y * S + z) * S + x;
            if ((bid(blocks[i])) === B.STONE) blocks[i] = ore;
          }
          const d = rng.int(6);
          if (d === 0) x++; else if (d === 1) x--; else if (d === 2) y++; else if (d === 3) y--; else if (d === 4) z++; else z--;
        }
      }
    };
    const mountain = colAt(8, 8).mountain > 0.4;
    const ores = () => {
      vein(B.COAL_ORE, 18, 10, 6, mountain ? 130 : 90);
      vein(B.IRON_ORE, 12, 7, 4, 70);
      vein(B.GOLD_ORE, 3, 7, 4, 34);
      vein(B.AETHERITE_ORE, rng.chance(0.75) ? 2 : 1, 5, 3, 18);
      vein(B.COPPER_ORE, 8, 9, 20, 90);
    };
    ores();
    write = true;
    vein(B.GRAVEL, 4, 24, 8, 70);
    vein(B.DIRT, 5, 24, 8, 80);
    vein(B.TUFF, 3, 32, 3, 22);
    write = false;
    if (mountain) vein(B.IRON_ORE, 4, 6, 70, 120);
    if (this.lv >= 8) {
      const keep = rng;
      rng = new Rng(hash2(cx, cz, this.seed ^ 0x57a7e));
      write = true;
      vein(X(XV.GRANITE), 2, 33, 0, 80); vein(X(XV.DIORITE), 2, 33, 0, 80); vein(X(XV.ANDESITE), 2, 33, 0, 80);
      if (rng.chance(0.15)) vein(X(XV.DRIPSTONE_BLOCK), 1, 28, 0, 50);
      write = false;
      rng = keep;
    }
    if (this.oreSeed === null) return;
    rng = new Rng(hash2(cx, cz, this.oreSeed));
    write = true;
    ores();
    if (mountain) vein(B.IRON_ORE, 4, 6, 70, 120);
    if (this.lv >= CAVE_LEVEL && this.caveKind(cx * S + 8, 40, cz * S + 8, colAt(8, 8).height) === 2) vein(B.COPPER_ORE, 12, 10, 10, 90);
    if (this.lv >= 4) { vein(B.REDSTONE_ORE, 7, 7, 2, 18); vein(B.LAPIS_ORE, 2, 7, 3, 34); }
  }

  private placeOres2(blocks: Uint32Array, colAt: (x: number, z: number) => Column, cx: number, cz: number): void {
    const G = X(XV.GRANITE), D = X(XV.DIORITE), A = X(XV.ANDESITE), TF = B.TUFF;
    const top = GH.top;
    const stoneLike = (v: number) => bid(v) === B.STONE || v === G || v === D || v === A || v === TF;
    const exposedAt = (x: number, y: number, z: number) => {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        if (nx < 0 || nx >= S || nz < 0 || nz >= S || ny <= 0 || ny >= top) continue;
        const n = blocks[(ny * S + nz) * S + nx];
        if (n === 0 || bid(n) === B.WATER || bid(n) === B.LAVA) return true;
      }
      return false;
    };
    let rng = new Rng(hash2(cx, cz, this.seed ^ 0x0e5a21));
    const blob = (v: number, size: number, sx: number, sy: number, sz: number, replace: (v: number) => boolean, discard: number) => {
      const f = rng.next() * Math.PI, g = size / 8;
      const x0 = sx + 0.5 + Math.sin(f) * g, x1 = sx + 0.5 - Math.sin(f) * g, z0 = sz + 0.5 + Math.cos(f) * g, z1 = sz + 0.5 - Math.cos(f) * g;
      const y0 = sy + rng.int(3) - 1 + 0.5, y1 = sy + rng.int(3) - 1 + 0.5;
      for (let i = 0; i < size; i++) {
        const t = i / size, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, pz = z0 + (z1 - z0) * t;
        const r = ((Math.sin(Math.PI * t) + 1) * rng.next() * size / 16 + 1) / 2, r2 = r * r;
        const ya = Math.max(1, Math.floor(py - r)), yb = Math.min(top - 1, Math.floor(py + r));
        const za = Math.max(0, Math.floor(pz - r)), zb = Math.min(S - 1, Math.floor(pz + r));
        const xa = Math.max(0, Math.floor(px - r)), xb = Math.min(S - 1, Math.floor(px + r));
        for (let y = ya; y <= yb; y++) {
          const dy = (y + 0.5 - py) ** 2;
          for (let z = za; z <= zb; z++) {
            const dz = (z + 0.5 - pz) ** 2;
            if (dy + dz >= r2) continue;
            for (let x = xa; x <= xb; x++) {
              if ((x + 0.5 - px) ** 2 + dy + dz >= r2) continue;
              const i2 = (y * S + z) * S + x, cur = blocks[i2];
              if (!replace(cur)) continue;
              if (discard > 0 && exposedAt(x, y, z) && rng.next() < discard) continue;
              blocks[i2] = v;
            }
          }
        }
      }
    };
    const jy = (j: number) => (j <= 8 ? (j + 64) / 3 : j <= 63 ? 24 + (j - 8) * 32 / 55 : 56 + (j - 63));
    const feature = (v: number, tries: number, size: number, lo: number, hi: number, tri: boolean, discard: number, replace = stoneLike) => {
      const a = Math.max(lo, -64), b = Math.min(hi, 400);
      const n = tries * (b > a ? (jy(b) - jy(a)) / (b - a) : 1);
      const count = Math.floor(n) + (rng.next() < n - Math.floor(n) ? 1 : 0);
      for (let k = 0; k < count; k++) {
        const j = tri ? lo + (rng.next() + rng.next()) / 2 * (hi - lo) : lo + rng.next() * (hi - lo);
        if (j < -64) continue;
        const y = Math.round(jy(j));
        if (y <= 0 || y >= top) continue;
        blob(v, size, rng.int(S), y, rng.int(S), replace, discard);
      }
    };
    const soft = (v: number) => stoneLike(v) && v !== TF;
    feature(B.DIRT, 7, 33, 0, 160, false, 0, soft);
    feature(B.GRAVEL, 14, 33, -64, 320, false, 0, soft);
    for (const v of [G, D, A]) { feature(v, 2, 64, 0, 60, false, 0, soft); if (rng.next() < 1 / 6) feature(v, 1, 64, 64, 128, false, 0, soft); }
    feature(TF, 2, 64, -64, 0, false, 0, (c) => bid(c) === B.STONE);
    if (this.lv >= 8 && rng.chance(0.15)) feature(X(XV.DRIPSTONE_BLOCK), 1, 28, -32, 40, false, 0, soft);
    if (this.oreSeed === null) return;
    rng = new Rng(hash2(cx, cz, this.oreSeed ^ 0x0e521));
    const biome = colAt(8, 8).biome.id;
    const onlyStone = (c: number) => bid(c) === B.STONE;
    feature(B.COAL_ORE, 30, 17, 136, 320, false, 0, onlyStone);
    feature(B.COAL_ORE, 20, 17, 0, 192, true, 0.5, onlyStone);
    feature(B.IRON_ORE, 90, 9, 80, 384, true, 0, onlyStone);
    feature(B.IRON_ORE, 10, 9, -24, 56, true, 0, onlyStone);
    feature(B.IRON_ORE, 10, 4, -64, 72, false, 0, onlyStone);
    feature(B.GOLD_ORE, 4, 9, -64, 32, true, 0.5, onlyStone);
    if (rng.chance(0.5)) feature(B.GOLD_ORE, 1, 9, -64, -48, false, 0, onlyStone);
    if (biome === 'badlands') feature(B.GOLD_ORE, 50, 9, 32, 256, false, 0, onlyStone);
    const drip = this.lv >= CAVE_LEVEL && this.caveKind(cx * S + 8, 40, cz * S + 8, colAt(8, 8).height) === 2;
    feature(B.COPPER_ORE, 16, drip ? 20 : 10, -16, 112, true, 0, onlyStone);
    feature(B.REDSTONE_ORE, 4, 8, -64, 15, false, 0, onlyStone);
    feature(B.REDSTONE_ORE, 8, 8, -96, -32, true, 0, onlyStone);
    feature(B.AETHERITE_ORE, 7, 4, -144, 16, true, 0.5, onlyStone);
    if (rng.chance(1 / 9)) feature(B.AETHERITE_ORE, 1, 12, -144, 16, true, 0.7, onlyStone);
    feature(B.AETHERITE_ORE, 4, 8, -144, 16, true, 1, onlyStone);
    feature(B.AETHERITE_ORE, 2, 8, -64, -4, false, 0.5, onlyStone);
    feature(B.LAPIS_ORE, 2, 7, -32, 32, true, 0, onlyStone);
    feature(B.LAPIS_ORE, 4, 7, -64, 64, false, 1, onlyStone);
    if (biome === 'mountains' || biome === 'snowy_mountains' || biome === 'meadow' || biome === 'cherry_grove') feature(makeBlock(EMERALD_ORE), 100, 3, -16, 480, true, 0, onlyStone);
  }

  private treeAt(wx: number, wz: number, col: Column): { kind: number; height: number } | null {
    const b = col.biome.id;
    const cell = b === 'jungle' ? 4 : b === 'forest' || b === 'birch_forest' || b === 'taiga' || b === 'dark_forest' || b === 'pale_garden' || b === 'old_growth_taiga' ? 4 : b === 'savanna' || b === 'cherry_grove' ? 7 : b === 'mangrove_swamp' || b === 'dappled_forest' ? 5 : b === 'mushroom_fields' || b === 'ice_spikes' ? 9 : 6;
    const gx = Math.floor(wx / cell), gz = Math.floor(wz / cell);
    const hh = hash2(gx, gz, this.seed ^ 0x7ee5);
    const jx = gx * cell + (hh % cell), jz = gz * cell + ((hh >>> 8) % cell);
    if (jx !== wx || jz !== wz) return null;
    const density: Partial<Record<BiomeId, number>> = {
      forest: 0.8, birch_forest: 0.8, taiga: 0.7, jungle: 0.95, plains: 0.07, swamp: 0.45, mountains: 0.12,
      snowy_tundra: 0.05, snowy_mountains: 0.04, island: 0.25, river: 0, beach: 0,
      savanna: 0.16, badlands: 0, dark_forest: 0.9, meadow: 0.05, old_growth_taiga: 0.85,
      cherry_grove: 0.5, mangrove_swamp: 0.75, mushroom_fields: 0.08, ice_spikes: 0.3, warm_ocean: 0, dappled_forest: 0.8,
      tower_karst: 0.5, pillar_forest: 0.62, pale_garden: 0.85,
    };
    const p = density[b] ?? 0;
    const roll = ((hh >>> 16) & 0xffff) / 65536;
    if (roll >= p) return null;
    if (b === 'mangrove_swamp') { if (col.height < SEA_LEVEL - 3 || col.height > 100) return null; }
    else if (col.height <= SEA_LEVEL || col.height > (this.earth ? Infinity : b === 'tower_karst' || b === 'pillar_forest' ? (this.real ? 420 : 230) : this.real ? 290 : 125) || (col.water !== undefined && col.height < col.water)) return null;
    const r2 = hash2(wx, wz, this.seed ^ 0xa11);
    let kind = 0;
    if (b === 'birch_forest') kind = (r2 & 7) < 6 ? 1 : 0;
    else if (b === 'forest') kind = (r2 & 7) < 2 ? 1 : 0;
    else if (b === 'taiga' || b === 'snowy_tundra' || b === 'snowy_mountains' || b === 'mountains') kind = this.lv >= 3 && b === 'taiga' && ((r2 >>> 4) & 15) === 3 ? 7 : 2;
    else if (b === 'jungle') kind = this.lv >= 3 && ((r2 >>> 4) & 7) === 5 ? 6 : (r2 & 3) === 0 ? 4 : 3;
    else if (b === 'swamp') kind = 5;
    else if (b === 'savanna') kind = (r2 & 7) < 6 ? 8 : 0;
    else if (b === 'dark_forest') kind = (r2 & 15) < 11 ? 9 : (r2 & 15) < 14 ? 0 : 1;
    else if (b === 'pale_garden') kind = 16;
    else if (b === 'meadow') kind = (r2 & 3) === 0 ? 1 : 0;
    else if (b === 'old_growth_taiga') kind = ((r2 >>> 4) & 7) < 3 ? 7 : 2;
    else if (b === 'cherry_grove') kind = 10;
    else if (b === 'mangrove_swamp') kind = 11;
    else if (b === 'mushroom_fields') kind = 12;
    else if (b === 'ice_spikes') kind = 13;
    else if (b === 'dappled_forest') kind = (r2 & 15) === 0 ? 15 : (r2 & 15) < 3 ? 1 : 14;
    else if (b === 'tower_karst') kind = (r2 & 3) === 0 ? 0 : (r2 & 3) === 1 ? 4 : 3;
    else if (b === 'pillar_forest') kind = ((r2 >>> 4) & 7) === 0 ? 0 : 2;
    if (b === 'jungle' && this.lv >= BIOME_LEVEL && kind !== 6 && ((r2 >>> 4) & 7) === 2) kind = 6;
    if (this.real && (kind <= 3 || kind === 6 || kind === 7 || kind === 9)) return null;
    const base = [4, 5, 6, 9, 1, 4, 14, 16, 5, 6, 5, 5, 5, 6, 8, 4, 6][kind];
    const varr = [3, 3, 4, 6, 1, 2, 10, 9, 3, 3, 3, 4, 3, 9, 4, 3, 3][kind];
    let height = base + ((r2 >>> 8) % varr);
    if (kind === 13 && ((r2 >>> 20) & 15) === 0) height = 18 + ((r2 >>> 12) & 15);
    return { kind, height };
  }

  private placeFeatures(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, entities: GenBlockEntity[]): void {
    const bx = cx * S, bz = cz * S;
    const leaf = (x: number, y: number, z: number, v: number) => { const cur = get(x, y, z); if (cur === 0 || cur === B.TALL_GRASS || cur === B.FERN) set(x, y, z, v); };
    for (let lz = -M; lz < S + M; lz++) {
      for (let lx = -M; lx < S + M; lx++) {
        const col = cols[(lz + M) * W + (lx + M)];
        const wx = bx + lx, wz = bz + lz;
        const t = this.reserved && this.reserved.some((r) => wx >= r.x0 && wx <= r.x1 && wz >= r.z0 && wz <= r.z1) ? null : this.treeAt(wx, wz, col);
        if (t) {
          const y0 = col.height + 1;
          const LOGS = [B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG, B.JUNGLE_LOG, B.OAK_LOG];
          const LEAVES = [B.OAK_LEAVES, B.BIRCH_LEAVES, B.SPRUCE_LEAVES, B.JUNGLE_LEAVES, B.JUNGLE_LEAVES, B.OAK_LEAVES];
          const log = LOGS[t.kind], lv = LEAVES[t.kind];
          const top = y0 + t.height;
          const hr = hash2(wx, wz, this.seed ^ 0x3c);
          if (t.kind >= 8) {
            let hs = hr;
            const rnd = (n: number) => { hs = Math.imul(hs ^ (hs >>> 15), 0x2c1b3c6d) ^ 0x297a2d39; return ((hs >>> 8) & 0xffff) % n; };
            const tset: TreeSet = (x, y, z, v, isLeaf) => { if (isLeaf) leaf(x, y, z, v); else set(x, y, z, v); };
            if (t.kind === 13) { iceSpike(tset, lx, y0, lz, t.height, rnd); continue; }
            if (t.kind === 16) { for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (lx + ox >= 0 && lx + ox < S && lz + oz >= 0 && lz + oz < S) set(lx + ox, y0 - 1, lz + oz, B.DIRT); paleOak(tset, lx, y0, lz, t.height, rnd, rnd(4) === 0); continue; }
            if (t.kind === 14) { poplar(tset, lx, y0, lz, t.height, rnd, makeBlock(POPLAR_LEAVES[rnd(3)])); continue; }
            if (t.kind === 15) { if (this.column(wx, wz).height === col.height) this.fallenLog(tset, wx, wz, lx, y0, lz, t.height, rnd); continue; }
            if (t.kind === 12) { hugeMushroom(tset, lx, y0, lz, t.height, (hr & 1) === 0); continue; }
            if (t.kind === 10) { cherry(tset, lx, y0, lz, t.height, rnd); continue; }
            if (t.kind === 11) { const ys = Math.max(y0, SEA_LEVEL + 1); mangrove(tset, lx, ys - 2, lz, t.height, rnd, ys - 2 - y0); continue; }
            if (t.kind === 8) acacia(tset, lx, y0, lz, t.height, rnd);
            else { for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (lx + ox >= 0 && lx + ox < S && lz + oz >= 0 && lz + oz < S) set(lx + ox, y0 - 1, lz + oz, B.DIRT); darkOak(tset, lx, y0, lz, t.height, rnd); }
            continue;
          }
          if (t.kind >= 6) {
            let hs = hr;
            const rnd = (n: number) => { hs = Math.imul(hs ^ (hs >>> 15), 0x2c1b3c6d) ^ 0x297a2d39; return ((hs >>> 8) & 0xffff) % n; };
            const tset: TreeSet = (x, y, z, v, isLeaf) => { if (isLeaf) leaf(x, y, z, v); else set(x, y, z, v); };
            for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (lx + ox >= 0 && lx + ox < S && lz + oz >= 0 && lz + oz < S) set(lx + ox, y0 - 1, lz + oz, B.DIRT);
            if (t.kind === 6) megaJungle(tset, lx, y0, lz, t.height, rnd); else megaSpruce(tset, lx, y0, lz, t.height, rnd);
            continue;
          }
          if (t.kind === 4) {
            set(lx, y0, lz, log);
            for (let dy = 0; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
              if (Math.abs(dx) + Math.abs(dz) + dy > 3) continue;
              leaf(lx + dx, y0 + dy, lz + dz, lv);
            }
            continue;
          }
          for (let y = y0; y < top; y++) set(lx, y, lz, log);
          if (lx >= 0 && lx < S && lz >= 0 && lz < S && get(lx, y0 - 1, lz) === B.GRASS) set(lx, y0 - 1, lz, B.DIRT);
          if (t.kind === 2) {
            let r = 0;
            for (let y = top; y >= y0 + 2; y--) {
              const rad = r;
              for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
                if (Math.abs(dx) + Math.abs(dz) > rad + (rad > 1 ? 1 : 0)) continue;
                leaf(lx + dx, y, lz + dz, lv);
              }
              r = r >= 2 ? ((top - y) & 1 ? 1 : 2) : r + 1;
            }
            leaf(lx, top + 1, lz, lv);
          } else {
            const R = t.kind === 3 ? 3 : 2;
            for (let y = top - 3; y <= top; y++) {
              const rad = y >= top - 1 ? R - 1 : R;
              for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
                const corner = Math.abs(dx) === rad && Math.abs(dz) === rad;
                if (corner && (y === top || ((hr >>> ((dx + dz + y) & 15)) & 1))) continue;
                leaf(lx + dx, y, lz + dz, lv);
              }
            }
            if (t.kind === 3) {
              for (let y = top - 3; y < top; y++) set(lx, y, lz, log);
              if (this.lv < 3) continue;
              let hs = hr;
              const rnd = (n: number) => { hs = Math.imul(hs ^ (hs >>> 15), 0x2c1b3c6d) ^ 0x297a2d39; return ((hs >>> 8) & 0xffff) % n; };
              const tset: TreeSet = (x, y, z, v) => leaf(x, y, z, v);
              jungleVines(tset, lx, y0, lz, t.height - 3, rnd);
              hangingVines(tset, get, lx, top - 3, lz, 3, rnd);
            }
          }
          continue;
        }
        const b = col.biome.id;
        if ((b === 'forest' || b === 'taiga' || b === 'mountains') && col.height > SEA_LEVEL) {
          const h = hash2(wx, wz, this.seed ^ 0xb0b);
          if ((h & 1023) === 7) {
            const r = 1 + ((h >>> 10) & 1);
            const cyb = col.height + r - 1;
            for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dy * dy + dz * dz > r * r + 1) continue;
              set(lx + dx, cyb + dy, lz + dz, ((h >>> (dx + dy + dz + 12)) & 3) === 0 ? B.COBBLESTONE : B.MOSSY_COBBLESTONE);
            }
          }
        }
      }
    }
    if (this.real) this.placeTallTrees(cx, cz, set, get);
    if (this.lv >= 3) this.placeWaterPlants(cx, cz, cols, set, get);
    this.placeRuins(cx, cz, cols, set, get, entities);
  }

  tallTree(gx: number, gz: number): { wx: number; wz: number; kind: number; height: number; col: Column } | null {
    const C = 7;
    const hh = hash2(gx, gz, this.seed ^ 0x7a11);
    const wx = gx * C + (hh % C), wz = gz * C + ((hh >>> 8) % C);
    const dens: Partial<Record<BiomeId, number>> = {
      forest: 0.6, birch_forest: 0.6, taiga: 0.55, old_growth_taiga: 0.65, jungle: 0.75, dark_forest: 0.65, dappled_forest: 0.25,
      plains: 0.03, meadow: 0.02, swamp: 0.18, mountains: 0.08, snowy_tundra: 0.03, snowy_mountains: 0.03, island: 0.15, savanna: 0.02,
      tower_karst: 0.45, pillar_forest: 0.5,
    };
    const roll = ((hh >>> 16) & 0xffff) / 65536;
    const col = this.column(wx, wz);
    const b = col.biome.id;
    if (roll >= (dens[b] ?? 0)) return null;
    if (col.height <= SEA_LEVEL || (!this.earth && col.height > (b === 'tower_karst' || b === 'pillar_forest' ? 440 : 290)) || (col.water !== undefined && col.height < col.water)) return null;
    const r = hash2(wx, wz, this.seed ^ 0x7a12), pick = r & 15, hr = (r >>> 8) & 255;
    let kind = 0, lo = 15, span = 10;
    if (b === 'birch_forest' || b === 'dappled_forest') { kind = pick < 12 ? 1 : 0; }
    else if (b === 'forest') { kind = pick < 4 ? 1 : 0; }
    else if (b === 'taiga' || b === 'mountains' || b === 'snowy_mountains' || b === 'snowy_tundra') { kind = 2; lo = 25; span = 20; }
    else if (b === 'old_growth_taiga') { if (pick < 7) { kind = 7; lo = 45; span = 26; } else { kind = 2; lo = 28; span = 18; } }
    else if (b === 'jungle') { if (pick < 5) { kind = 6; lo = 40; span = 23; } else { kind = 3; lo = 15; span = 10; } }
    else if (b === 'dark_forest') { if (pick < 11) { kind = 9; lo = 15; span = 8; } }
    else if (b === 'tower_karst') { kind = pick < 9 ? 3 : 0; lo = 14; span = 10; }
    else if (b === 'pillar_forest') { kind = 2; lo = 18; span = 14; }
    if (kind === 1) { lo = 15; span = 8; }
    return { wx, wz, kind, height: lo + (hr % span), col };
  }

  private placeTallTrees(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
    const bx = cx * S, bz = cz * S, RM = 12, C = 7;
    const leaf = (x: number, y: number, z: number, v: number) => { const cur = get(x, y, z); if (cur === 0 || cur === B.TALL_GRASS || cur === B.FERN) set(x, y, z, v); };
    const tset: TreeSet = (x, y, z, v, isLeaf) => { if (isLeaf) leaf(x, y, z, v); else set(x, y, z, v); };
    for (let gz = Math.floor((bz - RM) / C); gz <= Math.floor((bz + S + RM) / C); gz++) for (let gx = Math.floor((bx - RM) / C); gx <= Math.floor((bx + S + RM) / C); gx++) {
      const t = this.tallTree(gx, gz);
      if (!t) continue;
      if (t.wx < bx - RM || t.wx >= bx + S + RM || t.wz < bz - RM || t.wz >= bz + S + RM) continue;
      if (this.reserved && this.reserved.some((q) => t.wx >= q.x0 - 3 && t.wx <= q.x1 + 3 && t.wz >= q.z0 - 3 && t.wz <= q.z1 + 3)) continue;
      const lx = t.wx - bx, lz = t.wz - bz, y0 = t.col.height + 1;
      let hs = hash2(t.wx, t.wz, this.seed ^ 0x3d);
      const rnd = (n: number) => { hs = Math.imul(hs ^ (hs >>> 15), 0x2c1b3c6d) ^ 0x297a2d39; return ((hs >>> 8) & 0xffff) % n; };
      const ground = (x: number, z: number) => (x === lx && z === lz ? t.col.height : this.column(x + bx, z + bz).height);
      for (const [ox, oz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (lx + ox >= 0 && lx + ox < S && lz + oz >= 0 && lz + oz < S && get(lx + ox, ground(lx + ox, lz + oz), lz + oz) === B.GRASS) set(lx + ox, ground(lx + ox, lz + oz), lz + oz, B.DIRT);
      switch (t.kind) {
        case 1: silverBirch(tset, lx, y0, lz, t.height, rnd, ground); break;
        case 2: spire(tset, lx, y0, lz, t.height, rnd, ground); break;
        case 7: spire(tset, lx, y0, lz, t.height, rnd, ground, true); break;
        case 3: rainforestTree(tset, lx, y0, lz, t.height, rnd, ground); break;
        case 6: canopyGiant(tset, lx, y0, lz, t.height, rnd, ground); break;
        case 9: duskOak(tset, lx, y0, lz, t.height, rnd, ground); break;
        default: grandOak(tset, lx, y0, lz, t.height, rnd, ground);
      }
    }
  }

  private placeWaterPlants(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
    for (let lz = 0; lz < S; lz++) for (let lx = 0; lx < S; lx++) {
      const col = cols[(lz + M) * W + (lx + M)];
      const fy = col.height;
      if (fy >= SEA_LEVEL - 1) continue;
      if ((bid(get(lx, fy + 1, lz))) !== B.WATER || (get(lx, fy + 1, lz) >>> 8) !== 0) continue;
      const floor = bid(get(lx, fy, lz));
      if (floor !== B.SAND && floor !== B.GRAVEL && floor !== B.DIRT && floor !== B.CLAY && floor !== B.MUD) continue;
      const h = hash2(cx * S + lx, cz * S + lz, this.seed ^ 0x5ea9);
      const b = col.biome.id;
      const depth = SEA_LEVEL - fy;
      const ocean = b === 'ocean' || b === 'deep_ocean' || b === 'island' || b === 'warm_ocean';
      if (b === 'warm_ocean' && depth > 2) {
        const reef = this.nVariety.noise2((cx * S + lx) / 14, (cz * S + lz) / 14);
        const kind = (h >>> 6) % 5;
        if (reef > 0.15) {
          const tall = depth > 5 && reef > 0.4 ? 1 + ((h >>> 9) % 3) : 0;
          for (let k = 0; k < tall; k++) set(lx, fy + 1 + k, lz, X(XV.TUBE_CORAL_BLOCK + ((kind + k) % 5)));
          set(lx, fy, lz, X(XV.TUBE_CORAL_BLOCK + kind));
          if ((h & 3) !== 0) set(lx, fy + 1 + tall, lz, sp(B.SEAGRASS, 1 + ((h >>> 12) % 5)));
          else if (this.lv >= SEABED_LEVEL && depth > tall + 2) set(lx, fy + 1 + tall, lz, makeBlock(TB.SEA_PICKLE + ((h >>> 14) & 3), 0));
          continue;
        }
        if ((h & 15) < 4) { set(lx, fy + 1, lz, (h & 1) ? B.SEAGRASS : sp(B.SEAGRASS, 1 + ((h >>> 12) % 5))); continue; }
        continue;
      }
      if (this.lv >= SEABED_LEVEL && ocean) {
        const wx = cx * S + lx, wz = cz * S + lz, r = h & 15;
        const forest = this.nVariety.noise2(wx / 46 + 91, wz / 46 - 37), meadow = this.nVariety.noise2(wx / 30 - 55, wz / 30 + 12);
        const kelp = (len: number) => {
          let y = fy + 1;
          for (let k = 0; k < len; k++, y++) {
            const w = get(lx, y + 1, lz);
            if ((bid(w)) !== B.WATER || (w >>> 8) !== 0 || k === len - 1) { set(lx, y, lz, makeBlock(B.KELP, Math.min(25, 10 + ((h >>> 9) & 7)))); break; }
            set(lx, y, lz, B.KELP_PLANT);
          }
        };
        if (depth > 9 && (h >>> 16) % 700 === 0) { set(lx, fy, lz, B.MAGMA_BLOCK); continue; }
        if (depth > 4 && forest > 0.22) {
          if (r < (forest > 0.5 ? 10 : 5)) kelp(Math.min(depth - 2, 4 + ((h >>> 4) % 18)));
          else if (r === 15) set(lx, fy + 1, lz, makeBlock(TB.SEA_PICKLE + ((h >>> 14) & 3), 0));
          continue;
        }
        if (meadow > 0.18) {
          if (r < 9) { if (depth > 3 && (h & 48) === 0) { set(lx, fy + 1, lz, makeBlock(TB.TALL_SEAGRASS, 0)); set(lx, fy + 2, lz, makeBlock(TB.TALL_SEAGRASS, DOUBLE_UPPER)); } else set(lx, fy + 1, lz, B.SEAGRASS); }
          continue;
        }
        if (depth > 3 && (h >>> 8) % 90 === 0) { set(lx, fy + 1, lz, makeBlock(TB.SEA_PICKLE + ((h >>> 14) & 3), 0)); continue; }
        if (depth > 4 && r === 0) kelp(Math.min(depth - 2, 2 + ((h >>> 4) % 10)));
        else if (r < 3) set(lx, fy + 1, lz, B.SEAGRASS);
        continue;
      }
      if (ocean && depth > 4 && (h & 15) < 2) {
        const len = Math.min(depth - 2, 2 + ((h >>> 4) % 14));
        let y = fy + 1;
        for (let k = 0; k < len; k++, y++) {
          const w = get(lx, y + 1, lz);
          if ((bid(w)) !== B.WATER || (w >>> 8) !== 0 || k === len - 1) { set(lx, y, lz, makeBlock(B.KELP, Math.min(25, 10 + ((h >>> 9) & 7)))); break; }
          set(lx, y, lz, B.KELP_PLANT);
        }
      } else if ((h & 15) < (ocean ? 6 : 3)) set(lx, fy + 1, lz, B.SEAGRASS);
    }
  }

  private placeRuins(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, entities: GenBlockEntity[]): void {
    if (this.earth) return;
    const REG = 64;
    const bx = cx * S, bz = cz * S;
    const regs = new Set<string>();
    for (const [ox, oz] of [[0, 0], [S - 1, 0], [0, S - 1], [S - 1, S - 1]]) regs.add(`${Math.floor((bx + ox) / REG)},${Math.floor((bz + oz) / REG)}`);
    for (const r of regs) {
      const [rx, rz] = r.split(',').map(Number);
      const h = hash2(rx, rz, this.seed ^ 0xca1e5);
      if ((h & 255) > 90) continue;
      const wx = rx * REG + 8 + ((h >>> 8) % (REG - 16));
      const wz = rz * REG + 8 + ((h >>> 16) % (REG - 16));
      const lx = wx - bx, lz = wz - bz;
      if (lx < -4 || lx > S + 3 || lz < -4 || lz > S + 3) continue;
      const col = this.column(wx, wz);
      const okBiome = ['plains', 'forest', 'birch_forest', 'desert', 'taiga', 'snowy_tundra', 'mountains', 'jungle'].includes(col.biome.id);
      if (!okBiome || col.height <= SEA_LEVEL + 1 || col.height > 120) continue;
      const y0 = col.height;
      const desert = col.biome.id === 'desert';
      const brick = desert ? B.SANDSTONE : B.STONE_BRICKS;
      const mossy = desert ? B.SANDSTONE : B.MOSSY_STONE_BRICKS;
      const rr = new Rng(h);
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        set(lx + dx, y0, lz + dz, rr.chance(0.35) ? mossy : brick);
        for (let y = y0 + 1; y <= y0 + 5; y++) {
          const cur = get(lx + dx, y, lz + dz);
          if (cur !== -1 && cur !== B.WATER) set(lx + dx, y, lz + dz, 0);
        }
        for (let y = y0 - 1; y > y0 - 6; y--) {
          const cur = get(lx + dx, y, lz + dz);
          if (cur === 0 || cur === B.WATER) set(lx + dx, y, lz + dz, B.COBBLESTONE);
        }
      }
      for (const [px, pz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        const ph = 1 + rr.int(4);
        for (let y = 1; y <= ph; y++) set(lx + px, y0 + y, lz + pz, rr.chance(0.4) ? mossy : brick);
      }
      for (let i = -2; i <= 2; i++) {
        if (rr.chance(0.6)) set(lx + i, y0 + 1, lz - 3, brick);
        if (rr.chance(0.6)) set(lx - 3, y0 + 1, lz + i, mossy);
      }
      set(lx, y0 + 1, lz, makeBlock(B.CHEST, 2));
      set(lx + 1, y0 + 1, lz + 1, B.TORCH);
      if (lx >= 0 && lx < S && lz >= 0 && lz < S) {
        entities.push({ x: lx, y: y0 + 1, z: lz, type: 'chest', items: this.ruinLoot(rr) });
      }
    }
  }

  private ruinLoot(r: Rng): (ItemStack | null)[] {
    const items: (ItemStack | null)[] = new Array(27).fill(null);
    const table: [number, number, number, number][] = [
      [I.BREAD, 1, 4, 0.6], [I.APPLE, 1, 4, 0.5], [I.COAL, 3, 10, 0.6], [I.IRON_INGOT, 1, 5, 0.5],
      [B.TORCH, 4, 12, 0.5], [I.SEEDS, 2, 6, 0.4], [I.STRING, 1, 4, 0.3], [I.BONE, 1, 5, 0.3],
      [I.GOLD_INGOT, 1, 3, 0.25], [I.AETHERITE, 1, 2, 0.12], [toolId(2, 0), 1, 1, 0.12], [I.BUCKET, 1, 1, 0.15],
      [B.OAK_SAPLING, 1, 3, 0.3], [I.LEATHER, 1, 3, 0.25],
    ];
    for (const [id, a, b, p] of table) {
      if (!r.chance(p)) continue;
      let slot = r.int(27);
      for (let k = 0; k < 27 && items[slot]; k++) slot = (slot + 1) % 27;
      items[slot] = { id, count: a + r.int(b - a + 1) };
    }
    return items;
  }

  private placeVegetation(cx: number, cz: number, rng: Rng, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, colAt: (x: number, z: number) => Column): void {
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const col = colAt(x, z);
      let y = col.height;
      while (y > 0 && get(x, y, z) === 0) y--;
      const ground = get(x, y, z);
      const above = get(x, y + 1, z);
      if (above !== 0) {
        if (above === B.WATER && col.biome.id === 'swamp' && get(x, y + 2, z) === 0 && y + 1 === SEA_LEVEL && rng.chance(0.06)) {
          set(x, y + 2, z, makeBlock(B.LILY_PAD, rng.int(4)));
        }
        continue;
      }
      const b = col.biome.id;
      const r = rng.next();
      if (ground === B.GRASS && this.lv >= 8) {
        const hh = hash2(cx * S + x, cz * S + z, this.seed ^ 0x9a3b);
        const gate = b === 'jungle' ? 5 : b === 'plains' || b === 'forest' || b === 'taiga' || b === 'birch_forest' ? 2 : 0;
        if ((hh & 2047) < gate && (hash2(cx >> 1, cz >> 1, this.seed ^ 0x51) & 3) === 0) { set(x, y + 1, z, b === 'jungle' ? B.MELON : B.PUMPKIN); continue; }
      }
      if (this.lv >= BIOME_LEVEL && this.newVegetation(b, ground, x, y, z, r, rng, set)) continue;
      if (ground === B.GRASS) {
        const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => get(x + dx, y, z + dz) === B.WATER);
        if (nearWater && rng.chance(b === 'swamp' || b === 'jungle' ? 0.35 : 0.12)) {
          const hgt = 1 + rng.int(3);
          for (let k = 1; k <= hgt; k++) set(x, y + k, z, B.SUGAR_CANE);
          continue;
        }
        const grassP = b === 'plains' ? 0.32 : b === 'jungle' ? 0.45 : b === 'swamp' ? 0.25 : b === 'forest' || b === 'birch_forest' ? 0.18 : b === 'taiga' ? 0.12 : 0.1;
        if (r < grassP) set(x, y + 1, z, b === 'taiga' || b === 'jungle' ? (rng.chance(0.5) ? B.FERN : B.TALL_GRASS) : B.TALL_GRASS);
        else if (r < grassP + (b === 'plains' ? 0.025 : b === 'forest' ? 0.02 : b === 'swamp' ? 0.012 : 0.006)) {
          const pick = rng.next();
          const fl = b === 'swamp' ? B.BLUE_ORCHID
            : b === 'plains' ? [B.DANDELION, B.POPPY, B.OXEYE_DAISY, B.AZURE_BLUET, B.CORNFLOWER, B.ORANGE_TULIP, B.PINK_TULIP, B.WHITE_TULIP, B.RED_TULIP][Math.floor(pick * 9)]
            : b === 'forest' || b === 'birch_forest' ? [B.DANDELION, B.POPPY, B.LILY_OF_THE_VALLEY, B.ALLIUM, B.LILY_OF_THE_VALLEY][Math.floor(pick * 5)]
            : pick < 0.5 ? B.DANDELION : B.POPPY;
          set(x, y + 1, z, fl);
        }
        else if ((b === 'swamp' || b === 'forest' || b === 'taiga') && r > 0.993) set(x, y + 1, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
      } else if (ground === B.SAND && b === 'desert') {
        if (r < 0.006 && x > 0 && x < S - 1 && z > 0 && z < S - 1) {
          const hgt = 1 + rng.int(3);
          for (let k = 1; k <= hgt; k++) set(x, y + k, z, B.CACTUS);
        } else if (r < 0.014) set(x, y + 1, z, B.DEAD_BUSH);
      } else if (ground === B.SNOWY_GRASS && r < 0.04) {
        set(x, y + 1, z, B.FERN);
      } else if (ground === B.STONE && y < 50 && r < 0.004) {
        set(x, y + 1, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
      }
    }
  }

  private placeFlora(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, colAt: (x: number, z: number) => Column): void {
    const ch = hash2(cx, cz, this.seed ^ 0x5f10a);
    const clusterKind = [FB.LILAC, FB.ROSE_BUSH, FB.PEONY][ch % 3], ccx = 3 + ((ch >>> 4) % 10), ccz = 3 + ((ch >>> 9) % 10), cluster = ((ch >>> 14) & 7) === 0;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const col = colAt(x, z);
      let y = Math.min(col.height + 3, WORLD_HEIGHT - 4);
      while (y > 0 && get(x, y, z) === 0) y--;
      if (y + 3 >= WORLD_HEIGHT) continue;
      const top = get(x, y, z);
      if (top === B.TALL_GRASS || top === B.FERN) y--;
      const ground = bid(get(x, y, z)), above = get(x, y + 1, z), two = get(x, y + 2, z);
      if (two !== 0) continue;
      const wx = cx * S + x, wz = cz * S + z, b = col.biome.id;
      const u = (hash2(wx, wz, this.seed ^ 0x7f1047) & 0xffff) / 65536;
      const pair = (id: number) => { set(x, y + 1, z, makeBlock(id, 0)); set(x, y + 2, z, makeBlock(id, DOUBLE_UPPER)); };
      if (above === B.TALL_GRASS) {
        const p = b === 'meadow' || b === 'jungle' || b === 'tower_karst' ? 0.2 : b === 'savanna' ? 0.16 : b === 'plains' ? 0.12 : b === 'forest' || b === 'birch_forest' || b === 'dappled_forest' ? 0.08 : 0.05;
        if (u < p) pair(FB.TALL_GRASS);
        continue;
      }
      if (above === B.FERN) {
        const p = b === 'taiga' || b === 'old_growth_taiga' || b === 'pillar_forest' || b === 'jungle' ? 0.25 : 0.1;
        if (u < p) pair(FB.LARGE_FERN);
        continue;
      }
      if (above !== 0 || (ground !== B.GRASS && ground !== B.SNOWY_GRASS)) continue;
      if ((b === 'taiga' || b === 'old_growth_taiga' || b === 'snowy_tundra') && u < 0.007) { set(x, y + 1, z, makeBlock(FB.SWEET_BERRY_BUSH, 2 + (Math.floor(u * 1e6) & 1))); continue; }
      if (ground !== B.GRASS) continue;
      if (b === 'plains' && this.nVariety.noise2(wx / 48 + 91, wz / 48 - 37) > 0.42 && u < 0.09) { pair(FB.SUNFLOWER); continue; }
      const flowery = b === 'forest' || b === 'birch_forest' || b === 'dappled_forest' || b === 'meadow' || b === 'cherry_grove' || b === 'plains' || b === 'dark_forest';
      if (flowery && cluster && Math.hypot(x - ccx, z - ccz) < 3.2 && u < 0.4) { pair(b === 'cherry_grove' ? FB.PEONY : clusterKind); continue; }
      if (flowery && u < 0.0025) pair(clusterKind);
    }
  }

  private newVegetation(b: BiomeId, ground: number, x: number, y: number, z: number, r: number, rng: Rng, set: (x: number, y: number, z: number, v: number) => void): boolean {
    const grassy = ground === B.GRASS || (bid(ground)) === B.DIRT;
    switch (b) {
      case 'savanna':
        if (!grassy) return true;
        if (r < 0.34) set(x, y + 1, z, B.TALL_GRASS);
        else if (r < 0.345) set(x, y + 1, z, rng.chance(0.5) ? B.DANDELION : B.ORANGE_TULIP);
        return true;
      case 'badlands':
        if ((bid(ground)) !== B.SAND) return true;
        if (r < 0.005 && x > 0 && x < S - 1 && z > 0 && z < S - 1) { const hgt = 1 + rng.int(3); for (let k = 1; k <= hgt; k++) set(x, y + k, z, B.CACTUS); }
        else if (r < 0.03) set(x, y + 1, z, B.DEAD_BUSH);
        return true;
      case 'meadow':
        if (!grassy) return true;
        if (r < 0.3) set(x, y + 1, z, B.TALL_GRASS);
        else if (r < 0.52) {
          const patch = this.nVariety.noise2((x + this.bcx * S) / 18, (z + this.bcz * S) / 18);
          const kinds = [B.CORNFLOWER, B.AZURE_BLUET, B.OXEYE_DAISY, B.ALLIUM, B.DANDELION, B.POPPY, B.PINK_TULIP, B.WHITE_TULIP, B.LILY_OF_THE_VALLEY];
          set(x, y + 1, z, kinds[Math.min(8, Math.floor((patch * 0.5 + 0.5) * 9 + rng.next() * 1.5))]);
        }
        return true;
      case 'tower_karst':
        if (!grassy) return true;
        if (r < 0.3) set(x, y + 1, z, rng.chance(0.4) ? B.FERN : B.TALL_GRASS);
        else if (r < 0.33) set(x, y + 1, z, makeBlock(CB.MOSS_CARPET));
        else if (r < 0.336) set(x, y + 1, z, makeBlock(rng.chance(0.5) ? CB.AZALEA : CB.FLOWERING_AZALEA));
        return true;
      case 'pillar_forest':
        if (!grassy) return true;
        if (r < 0.24) set(x, y + 1, z, rng.chance(0.6) ? B.FERN : B.TALL_GRASS);
        else if (r < 0.32) set(x, y + 1, z, makeBlock(CB.MOSS_CARPET));
        else if (r < 0.325) set(x, y + 1, z, B.LILY_OF_THE_VALLEY);
        return true;
      case 'dark_forest':
        if (!grassy) return true;
        if (r < 0.1) set(x, y + 1, z, B.TALL_GRASS);
        else if (r < 0.125) set(x, y + 1, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
        else if (r < 0.13) set(x, y + 1, z, B.LILY_OF_THE_VALLEY);
        return true;
      case 'cherry_grove':
        if (!grassy) return true;
        if (r < 0.22) set(x, y + 1, z, B.TALL_GRASS);
        else if (r < 0.26) set(x, y + 1, z, rng.chance(0.6) ? B.PINK_TULIP : B.ALLIUM);
        return true;
      case 'pale_garden': {
        if (!grassy) return true;
        const patch = this.nVariety.noise2((x + this.bcx * S) / 7 - 53, (z + this.bcz * S) / 7 + 29) * 0.5 + 0.5;
        if (patch > 0.42) {
          set(x, y, z, makeBlock(VB.PALE_MOSS_BLOCK));
          if (r < 0.35) set(x, y + 1, z, makeBlock(VB.PALE_MOSS_CARPET));
          else if (r < 0.39) set(x, y + 1, z, makeBlock(VB.CLOSED_EYEBLOSSOM));
        } else if (r < 0.18) set(x, y + 1, z, B.TALL_GRASS);
        else if (r < 0.2) set(x, y + 1, z, makeBlock(VB.CLOSED_EYEBLOSSOM));
        return true;
      }
      case 'dappled_forest': {
        if (!grassy) return true;
        const patch = this.nVariety.noise2((x + this.bcx * S) / 9 + 37, (z + this.bcz * S) / 9 - 11) * 0.5 + 0.5;
        if (r < patch * 0.55) set(x, y + 1, z, makeBlock(PB.LEAF_LITTER, rng.int(4) | (rng.int(4) << 2)));
        else if (r < patch * 0.55 + 0.16) set(x, y + 1, z, rng.chance(0.25) ? B.FERN : B.TALL_GRASS);
        else if (r < patch * 0.55 + 0.19) set(x, y + 1, z, makeBlock(PB.RED_SHRUB));
        else if (r < patch * 0.55 + 0.2) set(x, y + 1, z, rng.chance(0.5) ? B.BROWN_MUSHROOM : B.RED_MUSHROOM);
        return true;
      }
      case 'mangrove_swamp':
        if (ground === B.GRASS && r < 0.2) set(x, y + 1, z, B.TALL_GRASS);
        return true;
      case 'mushroom_fields':
        if (r < 0.04) set(x, y + 1, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
        return true;
      case 'ice_spikes':
        return true;
      case 'old_growth_taiga':
        if (!grassy) return true;
        if (r < 0.28) set(x, y + 1, z, rng.chance(0.7) ? B.FERN : B.TALL_GRASS);
        else if (r < 0.29) set(x, y + 1, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM);
        return true;
      default:
        return false;
    }
  }

  private fallenLog(set: TreeSet, wx: number, wz: number, lx: number, y0: number, lz: number, len: number, rnd: (n: number) => number): void {
    const alongX = rnd(2) === 0, a0 = -1 - rnd(2), a1 = a0 + len - 1, side = rnd(2) ? 2 : -2;
    const h = y0 - 1;
    const at = (a: number, b: number) => (alongX ? [a, b] : [b, a]);
    for (let a = a0; a <= a1; a++) { const [ox, oz] = at(a, 0); const c = this.column(wx + ox, wz + oz); if (c.height !== h || (c.water !== undefined && c.water > h)) return; }
    const [sx, sz] = at(a0 + 1, side);
    const sc = this.column(wx + sx, wz + sz);
    const stump = sc.height === h && !(sc.water !== undefined && sc.water > h);
    for (let a = a0; a <= a1; a++) {
      const [ox, oz] = at(a, 0);
      set(lx + ox, y0, lz + oz, makeBlock(PB.POPLAR_LOG, alongX ? AXIS_X : AXIS_Z), true);
      if (rnd(5) === 0) { const s2 = rnd(2) ? 1 : -1; set(lx + ox + (alongX ? 0 : s2), y0, lz + oz + (alongX ? s2 : 0), makeBlock(PB.SHELF_MUSHROOM, alongX ? (s2 > 0 ? 0 : 2) : (s2 > 0 ? 3 : 1)), true); }
    }
    if (stump) { set(lx + sx, y0, lz + sz, makeBlock(PB.POPLAR_LOG), true); shelfMushroom(set, lx + sx, y0, lz + sz, rnd, 4); }
  }

  private placeBoulders(cx: number, cz: number, cols: Column[], set: (x: number, y: number, z: number, v: number) => void, blocked: ((x: number, z: number) => boolean) | null = null): void {
    for (let lz = -M; lz < S + M; lz++) for (let lx = -M; lx < S + M; lx++) {
      const col = cols[(lz + M) * W + (lx + M)];
      if (col.biome.id !== 'old_growth_taiga' || (col.water !== undefined && col.height < col.water)) continue;
      const wx = cx * S + lx, wz = cz * S + lz;
      if (blocked?.(wx, wz)) continue;
      const hh = hash2(wx, wz, this.seed ^ 0xb01d);
      if ((hh & 1023) >= 3) continue;
      const r = 1 + ((hh >>> 10) & 1), y0 = col.height;
      for (let dy = -1; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy + dz * dz > r * r + 1) continue;
        set(lx + dx, y0 + dy, lz + dz, ((hh >>> (12 + ((dx + dz + dy) & 7))) & 3) ? B.MOSSY_COBBLESTONE : B.COBBLESTONE);
      }
    }
  }

  private shapeRiverBanks(cols: Column[], colAt: (x: number, z: number) => Column, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number): void {
    const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const wet = (c: Column) => c.water !== undefined && c.height < c.water;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const c = colAt(x, z);
      let up = -1;
      for (const [dx, dz] of N4) { const n = colAt(x + dx, z + dz); if (wet(n) && n.water! > up) up = n.water!; }
      if (up < 0) continue;
      if (!wet(c)) {
        if (c.height >= up) continue;
        const top = get(x, c.height, z);
        for (let y = c.height; y < up; y++) set(x, y, z, B.DIRT);
        set(x, up, z, top > 0 && top !== B.WATER ? top : B.GRASS);
        cols[(z + M) * W + (x + M)] = { ...c, height: up };
      } else if (up > c.water!) {
        for (let y = c.water! + 1; y <= up; y++) if (get(x, y, z) === 0) set(x, y, z, makeBlock(B.WATER, 8 | 1));
      }
    }
  }

  private placeWaterfalls(rng: Rng, set: (x: number, y: number, z: number, v: number) => void, get: (x: number, y: number, z: number) => number, colAt: (x: number, z: number) => Column): void {
    const tries = colAt(8, 8).mountain > 0.3 ? 6 : 1;
    for (let t = 0; t < tries; t++) {
      if (!rng.chance(0.35)) continue;
      const x = 1 + rng.int(S - 2), z = 1 + rng.int(S - 2);
      const h = colAt(x, z).height;
      if (h < SEA_LEVEL + 14) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        const nh = colAt(nx, nz).height;
        if (h - nh < 5) continue;
        const sy = h - 2;
        if (get(nx, sy, nz) !== 0) continue;
        set(x, sy, z, B.WATER);
        set(x, sy + 1, z, get(x, sy + 1, z) === 0 ? B.STONE : get(x, sy + 1, z));
        for (let y = sy; y > nh; y--) {
          if (get(nx, y, nz) !== 0) break;
          set(nx, y, nz, makeBlock(B.WATER, 8 | 1));
        }
        break;
      }
    }
  }

  findSpawn(): { x: number; y: number; z: number } {
    if (this.arena) { const l = arenaLayout(this.arena).lobby; return { x: l[0], y: l[1], z: l[2] }; }
    if (this.studio) return { x: 0.5, y: STUDIO_FLOOR + 1, z: 0.5 };
    if (this.earth) {
      for (let r = 0; r < 3000; r += 8) for (let a = 0; a < 16; a++) {
        const x = Math.round(Math.cos((a / 16) * Math.PI * 2) * r), z = Math.round(Math.sin((a / 16) * Math.PI * 2) * r);
        const c = this.column(x, z);
        if (c.height > SEA_LEVEL && c.water === undefined) return { x: x + 0.5, y: c.height + 1, z: z + 0.5 };
      }
      return { x: 0.5, y: this.column(0, 0).height + 1, z: 0.5 };
    }
    for (let r = 0; r < (this.real ? 24000 : 4000); r += this.real ? 48 : 16) {
      for (let a = 0; a < 8; a++) {
        const x = Math.round(Math.cos((a / 8) * Math.PI * 2) * r);
        const z = Math.round(Math.sin((a / 8) * Math.PI * 2) * r);
        const c = this.column(x, z);
        const b = c.biome.id;
        if (c.height > SEA_LEVEL && c.height < 100 && b !== 'ocean' && b !== 'deep_ocean' && b !== 'river' && b !== 'swamp') {
          return { x: x + 0.5, y: c.height + 1, z: z + 0.5 };
        }
      }
    }
    return { x: 0.5, y: this.heightAt(0, 0) + 2, z: 0.5 };
  }

  biomeIndex(x: number, z: number, lv?: number): number {
    if (isNether(x) || this.arena) return this.column(x, z).biome.index;
    const old = this.lv;
    this.lv = lv ?? GEN_LEVEL;
    try { return this.columnV1(x, z).biome.index; } finally { this.lv = old; }
  }

  private paleAt(x: number, z: number): boolean { return this.nVariety.fbm2(x / (260 * this.ck) + 413, z / (260 * this.ck) - 177, 2) > 0.1; }

  biomeAt(x: number, z: number, lv?: number): Biome {
    return BIOMES[this.biomeIndex(Math.floor(x), Math.floor(z), lv)];
  }
}

const KOPPEN_TEMP: Record<number, number> = { 1: 26, 2: 26, 3: 25, 4: 25, 5: 10, 6: 22, 7: 9, 8: 17, 9: 14, 10: 8, 11: 19, 12: 15, 13: 8, 14: 17, 15: 11, 16: 5, 17: 9, 18: 5, 19: 0, 20: -8, 21: 8, 22: 3, 23: -3, 24: -12, 25: 8, 26: 4, 27: -3, 28: -12, 29: -6, 30: -25 };
const KOPPEN_HUMID: Record<number, number> = { 1: 0.9, 2: 0.8, 3: 0.3, 4: -0.9, 5: -0.8, 6: -0.4, 7: -0.4, 8: -0.2, 9: -0.1, 10: 0, 11: 0.3, 12: 0.3, 13: 0.2, 14: 0.5, 15: 0.5, 16: 0.4, 17: -0.1, 18: 0, 19: 0, 20: 0, 21: 0.2, 22: 0.2, 23: 0.1, 24: 0, 25: 0.4, 26: 0.4, 27: 0.3, 28: 0.2, 29: 0, 30: 0 };

function earthBiome(k: number, patch: number): BiomeId {
  if (k === 1 || k === 2) return 'jungle';
  if (k === 3) return patch > 0.25 ? 'forest' : 'savanna';
  if (k === 4 || k === 5) return 'desert';
  if (k === 6) return 'savanna';
  if (k === 7) return 'plains';
  if (k >= 8 && k <= 9) return patch > 0.1 ? 'forest' : 'plains';
  if (k === 10 || k === 13 || k === 16) return 'taiga';
  if (k === 11 || k === 12) return patch > -0.15 ? 'forest' : 'plains';
  if (k === 14) return patch > 0.35 ? 'dark_forest' : patch > -0.1 ? 'forest' : 'plains';
  if (k === 15) return patch > 0.05 ? 'forest' : 'plains';
  if (k === 17 || k === 21 || k === 25) return patch > 0 ? 'forest' : 'plains';
  if (k === 18 || k === 22 || k === 26) return patch > 0.2 ? 'birch_forest' : patch > -0.15 ? 'forest' : 'plains';
  return patch > 0.3 ? 'old_growth_taiga' : 'taiga';
}

export function biomeNameAt(gen: WorldGenerator, x: number, z: number, lv?: number): string {
  if (isEnd(x)) return Math.hypot(x - END_X, z) < 1000 ? 'The End' : 'End Highlands';
  if (isNether(x)) return gen.netherBiome(Math.floor(x), Math.floor(z)).split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return gen.biomeAt(x, z, lv).name;
}

export { BIOMES, hashFloat2 };

function studioChunk(cx: number, cz: number): Uint32Array {
  const b = new Uint32Array(CHUNK_VOLUME);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const wx = cx * S + x, wz = cz * S + z;
    const edge = (Math.abs(wx + 0.5) === STUDIO_PLOT + 0.5 || Math.abs(wz + 0.5) === STUDIO_PLOT + 0.5) && Math.abs(wx + 0.5) <= STUDIO_PLOT + 0.5 && Math.abs(wz + 0.5) <= STUDIO_PLOT + 0.5;
    const col = (y: number, v: number) => { b[(y * S + z) * S + x] = v; };
    col(0, B.BEDROCK);
    for (let y = 1; y <= 3; y++) col(y, B.STONE);
    col(4, B.DIRT); col(5, B.DIRT);
    col(STUDIO_FLOOR, edge ? B.COBBLESTONE : B.GRASS);
  }
  return b;
}
