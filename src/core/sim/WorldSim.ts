import { hasBit } from '../bits';
import type { BlockArray } from '../chunk';
import { fortressAt, fortressesNear, bastionsNear } from '../worldgen/fortress';
import { PORTAL_GRID } from '../worldgen/ruinedPortal';
import { smithResult } from '../smithing';
import { LandmarkKind, LANDMARK_KINDS, LANDMARK_NAMES } from '../worldgen/landmarks';
import { WardCfg, WardState, WardFlag, Check, CHECK_NAMES, LEVEL, newWardState, sanitizeWard, totalVl, decay as wardDecay, windowSpeed, speedBudget, aimAngle, clickRate, placeRate, wardClock, legacyRate } from './anticheat';
import { LootCfg, LOOT_DEFAULTS, parseLootArgs, lootArgs, sanitizeLootCfg, palette as lootPalette, pick as lootPick, chestLoot as lootChest, frameLoot as lootFrame } from './lootdrop';
import { isSignId, signKind, signAngle, SIGN_BASE, WALL_SIGN_BASE, HANGING_SIGN_BASE, WALL_HANGING_SIGN_BASE, SIGN_ATTACHED, CHAIN, isConnecting } from '../blocks';
import { blankSign, cleanSide, sideEmpty, signFacesFront, type SignData } from '../signs';
import { isSlabId, isStairsId, shapeMatIndex, SLAB2, isGate, isWoodFence, GATE_OPEN, NB, isLogLike, AXIS_X, AXIS_Z, strippedOf, STRIPPED_LOG_BASE, WOOD_BASE, STRIPPED_WOOD_BASE, LOG_VALUES } from '../blocks';
import { FRAME_EYE, CHORUS_DEAD, isFluid, CROPS, sp, SPECIES, speciesOf, tix, SB, isTrapdoor, isDoorBlock, TD_OPEN, TD_SPECIES_MIN, trapdoorMeta, ID_LIMIT, CB, DRIP_DOWN, SMALL_UPPER, DL_TILT_SHIFT, SHRIEK_ON, SHRIEK_SUMMON, isLantern, isCampfire, isSoulLight, LANTERN_HANGING, CAMPFIRE_LIT, ANCHOR_LIGHT, isSoulSand, isShulker } from '../blocks';
import { isRail, railShape, railPowered, railHeight, railLine, RAIL_EXITS, shapeFor, reshapeNeighbor, neighborRails } from '../rails';
import { CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, TICKS_PER_DAY, timeRate, DEFAULT_DAY_LENGTH, DEFAULT_NIGHT_LENGTH, REACH_CREATIVE, REACH_SURVIVAL, GameMode, Difficulty } from '../constants';
import {
  B, BLOCKS, CAULDRON_LAVA, isPowder, getBlock, blockId, blockMeta, makeBlock, isSolid, isReplaceable, blockBox, facingFromYaw,
  FACING_DIRS, DOOR_OPEN, DOOR_UPPER, doorMeta, doorFacing, LIGHT_EMIT, OPAQUE, isWaterPlant, isWaterLike,
  SHAPE_MATS, SLAB_TOP, STAIRS_UP, slabItem, stairsItem, BLAST_RES, X, XV, isFullCube,
} from '../blocks';
import { dyeId } from '../items';
import { COLORS, PB, POPLAR_LEAVES, SHELF_GROWN, litterCount, isSpike, SU, DIRT_PATH } from '../blocks';
import { archetypeOf, CUBE_FUSE, CUBE_GROW_TICKS } from './sulfurCube';
import { boatWood, isChestBoat, getItem, I, fuelSeconds, spearIndex, spearId, maxDurability, ITEM_BY_KEY, armorId, toolId, isSpecial, BUCKET_CAP } from '../items';
import { catOf, lvl, tableOffers, tableList, anvilResult, JavaRandom, ENCH, ENCHANTS, supports, compatible, enchantLabel, type TableOffer } from '../enchants';
import {
  PlayerInv, ItemStack, InvOp, applyInvOp, emptyInv, giveItem, heldStack, damageHeld, consumeHeld,
  armorPoints, damageArmor, allStacks, CHEST_SIZE, FURNACE_SIZE, invHash, sameKind, cloneStack, validStack,
  countItem, removeItem,
} from '../inventory';
import { findSmelt, campfireResult, CAMPFIRE_COOK, Recipe, RecipeBook, BASE_BOOK, DataRecipes, makeBook, ingredientMatches } from '../crafting';
import { mergeData } from '../datapack';
import { trialLoot, vaultLoot } from '../worldgen/structures';
import { Redstone, isButton, isPlate, isTorch, isDiode, attachOut, DIR6, LEVER_ON, isPiston, HOPPER_OFF } from './redstone';
import { TreeSet, megaJungle, megaSpruce, jungleVines, acacia, darkOak, cherry, mangrove, poplar } from '../worldgen/trees';
import { enchantBonus, WIND_BURST, attackStats, attackCharge, scaledDamage, armorReduce, armorToughness, knockResist, difficultyDamage, maceBonus, arrowDamage, attackRange, SPEAR_STATS, SPEAR_MIN, SPEAR_MARGIN, CHARGE_HURT_SPEED, CHARGE_KNOCK_SPEED, chargeDamage, SMASH_RANGE, SMASH_PUSH, SMASH_HEAVY, type AttackStats } from './combat';
import { JOB_SITES, JOB_BLOCK, PROFESSIONS, villagerOffers, unlocked, performTrade, tradeXp, levelFor, Profession } from '../trades';
import { BlockReader, Body, moveBody, raycast, boxCollides, sampleMedium, fluidFlow, bubbleColumn, sulfurGas, bubbleSurface, slipperiness } from '../physics';
import { Rng } from '../rng';
import { WorldGenerator } from '../worldgen/WorldGenerator';
import { MOBS, MobType, MobDef, PASSIVE_TYPES, HOSTILE_TYPES, MOB_BY_CODE } from './mobs';
import { findPath, standable, PathNode } from './pathfind';
import { hugeFungus, CNYL, WNYL } from '../worldgen/fungus';
import { dragonParts, rayPart, partDistance, pointPart, type DragonPart } from './dragon';
import { tickFluid, fluidDelay, FluidWorld } from './fluids';
import { ChunkInfo, chunkNum } from './light';
import { Mischief } from './mischief';
import { Starfall } from './starfall';
import { Crucible, type CrucibleCfg, type CrucibleView, type CrucibleStash } from './crucible';
import { KIT_PRESETS, presetKit, kitFromInv, kitInvOf, kitName, sanitizeKits, kitSummary, type KitBook, type KitDef } from './kits';
import { Blueprint, bpCosts, bpItem } from '../blueprint';
import { type Charter, CHARTERS, CHARTER_INFO, validCharter, CLAIM_LIMIT_DEFAULT, BREACH_HIT_BONUS, BREACH_BLOCK_BONUS, BREACH_SPEED_CAP, BREACH_RISE_CAP, BREACH_CPS_CAP, BREACH_PLACE_CAP } from '../charter';
import { ClaimBook, isPublicUse } from './claims';
import { isNether, isEnd, toNether, toOverworld, NETHER_HEIGHT, NETHER_LAVA, localX, cmdXYZ, END_X, END_SPAWN, dimOf, NETHER_EDGE, borderWidth, insideBorder, clampToBorder, BORDER_MIN, BORDER_MAX } from '../dimension';
import { portalRoomCenter } from '../worldgen/structures';
import { EXIT_Y, exitPortalCells, gatewaySpot } from '../worldgen/end';

export interface WorldStore extends BlockReader {
  setBlock(x: number, y: number, z: number, v: number): void;
  isLoaded(x: number, z: number): boolean;
  ensure?(x: number, z: number): void;
  raw?(cx: number, cz: number): BlockArray | null;
}

function getItemByName(key: string): ReturnType<typeof getItem> | undefined {
  const k = key.toLowerCase();
  const hit = ITEM_BY_KEY.get(k);
  if (hit) return hit;
  for (let i = 1; i < 8192; i++) { const d = getItem(i); if (d && (d.key === k || d.name.toLowerCase() === k)) return d; }
  return undefined;
}

export function entExtra(e: Entity): number {
  if (e.kind === 'item') return e.item!.count;
  if (e.type === 'sulfur_cube') return ((e.cube ?? 0) << 8) | Math.min(255, Math.ceil(Math.max(0, e.health)));
  if (e.kind === 'frame') return e.item?.id ?? 0;
  return Math.ceil(e.health);
}

export interface Appearance { skin: number; hair: number; shirt: number; pants: number; }

export function entTypeCode(e: Entity): number {
  if (e.kind === 'mob') return MOBS[e.type as MobType].code;
  if (e.kind === 'item') return e.item!.id;
  if (e.kind === 'cart') return e.type === 'tntcart' ? 1 : e.type === 'hoppercart' ? 2 : e.type === 'chestcart' ? 3 : 0;
  if (e.kind === 'boat') return (e.wood ?? 0) + (e.chest ? 8 : 0);
  if (e.kind === 'frame') return e.type === 'glowframe' ? 1 : 0;
  if (e.kind === 'fireball') return e.type === 'dfire' ? 1 : 0;
  if (e.kind === 'arrow' && e.type === 'bullet') return 60001;
  if (e.kind === 'arrow' && e.type === 'pearl') return I.ENDER_PEARL;
  if (e.kind === 'arrow' && e.type === 'xpbottle') return I.EXPERIENCE_BOTTLE;
  if (e.kind === 'arrow' && e.type === 'potion') return I.SPLASH_HEALING;
  if (e.kind === 'arrow' && e.type === 'eye') return I.EYE_OF_ENDER;
  if (e.kind === 'arrow' && e.type === 'wind') return I.WIND_CHARGE;
  return 0;
}

const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const;
const CART_ITEMS: Record<number, CartType> = { [I.MINECART]: 'cart', [I.TNT_MINECART]: 'tntcart', [I.HOPPER_MINECART]: 'hoppercart', [I.CHEST_MINECART]: 'chestcart' };
const EXP_Y = [0.1, 0.5, 0.9], EXP_X = [-0.8, 0.8], EXP_Y_FEW = [0.25, 0.75], EXP_X_FEW = [0];
const FLUID_ID = (() => { const t = new Uint8Array(ID_LIMIT); for (let i = 0; i < 256; i++) if (BLOCKS[i]?.fluid) t[i] = 1; return t; })();
const RAYS: Float32Array = (() => {
  const out: number[] = [];
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) for (let k = 0; k < 16; k++) {
    if (i !== 0 && i !== 15 && j !== 0 && j !== 15 && k !== 0 && k !== 15) continue;
    const rx = i / 15 * 2 - 1, ry = j / 15 * 2 - 1, rz = k / 15 * 2 - 1, l = Math.hypot(rx, ry, rz);
    out.push(rx / l, ry / l, rz / l);
  }
  return new Float32Array(out);
})();

export const MF = {
  GROUND: 1, CROUCH: 2, SPRINT: 4, FLY: 8, WATER: 16, EYE_WATER: 32, LAVA: 64, LADDER: 128, CACTUS: 256,
  JUMP: 512, SWING: 1024, EAT: 2048, FORWARD: 4096, RIDE: 8192, PRONE: 16384, CHARGE: 32768, BLOCK: 65536, GLIDE: 131072, LEVITATE: 262144, BACK: 524288, LEFT: 1048576, RIGHT: 2097152 } as const;

export interface SimPlayer {
  id: string;
  name: string;
  appearance: Appearance;
  x: number; y: number; z: number; yaw: number; pitch: number; flags: number;
  mode: GameMode;
  inv: PlayerInv;
  health: number; food: number; sat: number; exh: number; air: number; xp: number;
  dead: boolean;
  spawn: { x: number; y: number; z: number };
  anchor?: [number, number, number];
  screen: { type: ScreenType | null; x: number; y: number; z: number };
  dig: { x: number; y: number; z: number; t: number; mt?: number } | null;
  portalT?: number; portalLock?: boolean;
  endTrip?: { x: number; y: number; z: number; t: number; toEnd: boolean; gate?: { x: number; y: number; z: number } };
  levT?: number;
  claimNoteAt?: number;
  claimDenyAt?: number;
  claimHere?: string;
  glideWear?: number;
  glideH?: number;
  glideDir?: [number, number];
  rocketAt?: number;
  lastDragonHit?: number;
  travel?: { tx: number; ty: number; tz: number; t: number; ox: number; oy: number; oz: number; axis: number; nether: boolean; src?: string; dest?: { x: number; y: number; z: number; axis: number; exist: boolean } };
  hurtCd: number; fireT: number; peakY: number; absorb?: number; absorbT?: number; regenT?: number; witherT?: number; nauseaT?: number; windY?: number; windCd?: number; launchT?: number;
  t: { lava: number; suffocate?: number; drown: number; cactus: number; void: number; starve: number; regen: number; fire: number };
  riding?: number;
  speed?: number;
  vel?: { x: number; y: number; z: number };
  vref?: { x: number; y: number; z: number; t: number };
  eqId?: number;
  strengthAt?: number;
  charge?: { t0: number; hits: Record<string, number>; done: boolean };
  eseed?: number;
  lastAttack: number; lastEat: number; lastMove: number; lastShot?: number; blockAt?: number; shieldCd?: number; pearlCd?: number; wasFire?: boolean; lastSwing?: number; lastHurt?: number;
  op: boolean;
  sel: [number[] | null, number[] | null];
  homes?: Record<string, { x: number; y: number; z: number }>;
  supporter?: string;
  cos?: import('../shop').Equipped;
  staff?: 'owner' | 'admin' | 'mod';
  bot?: boolean;
  back?: { x: number; y: number; z: number };
  tpWarm?: { x: number; y: number; z: number; safe: boolean; at: number; ox: number; oy: number; oz: number; done: string; after?: () => void };
  combatT?: number;
  inCombat?: boolean;
  bpAt?: number;
  vanished?: boolean;
  ward?: WardState;
  skin?: { png: string; slim: boolean } | null;
  kills?: number; deaths?: number; playtime?: number;
  cru?: CrucibleStash;
  rtpSettle?: number;
  screenTitle?: string;
  stepAcc?: number; warn?: number; warnT?: number; shriekCd?: number;
}

export type EntityKind = 'mob' | 'item' | 'arrow' | 'tnt' | 'cart' | 'fireball' | 'frame' | 'boat';
export type CartType = 'cart' | 'tntcart' | 'hoppercart' | 'chestcart';
export const CARGO_X = 3_000_000;
export interface Fixture { k: string; x: number; y: number; z: number; yaw?: number; f?: number; r?: number; item?: ItemStack | null; cargo?: (ItemStack | null)[]; off?: boolean; w?: number; ch?: boolean }
export type ScreenType = 'chest' | 'furnace' | 'workbench' | 'shop' | 'trade' | 'enchant' | 'anvil' | 'smith';

export interface SimBank {
  on(): boolean;
  take(id: string, name: string, n: number): boolean;
  give(id: string, name: string, n: number): void;
}

export interface GameHooks {
  tick(): void;
  onJoin(p: SimPlayer): void;
  onLeave(p: SimPlayer): void;
  onKill(p: SimPlayer, cause: string, killer?: string): boolean;
  allowRespawn(p: SimPlayer): boolean;
  onRespawn(p: SimPlayer): void;
  canBreak(p: SimPlayer, x: number, y: number, z: number, v: number): boolean;
  canPlace(p: SimPlayer, x: number, y: number, z: number): boolean;
  onBroken(by: string | null, x: number, y: number, z: number, v: number): void;
  onAttackMob(p: SimPlayer, e: Entity): boolean;
  canHurtPlayer(a: SimPlayer, t: SimPlayer): boolean;
  protectedPlayer(p: SimPlayer): boolean;
  damageBonus(p: SimPlayer): number;
  damageScale(p: SimPlayer): number;
  tickNpc(e: Entity): boolean;
  mobInvulnerable(e: Entity): boolean;
  onMobDeath(e: Entity, by: string | null): void;
  command(p: SimPlayer, parts: string[]): string | null;
  buy(p: SimPlayer, key: string): string | null;
  state(): unknown;
  mobDamageScale?(e: Entity): number;
  blastable?(x: number, y: number, z: number, v: number): boolean;
}

export interface Entity extends Body {
  id: number;
  kind: EntityKind;
  type: MobType | 'item' | 'arrow' | 'tnt' | CartType | 'fireball' | 'pearl' | 'xpbottle' | 'potion' | 'boat' | 'eye' | 'bullet' | 'firework' | 'dfire' | 'frame' | 'glowframe' | 'wind';
  sup?: [number, number, number];
  face?: number;
  rot?: number;
  off?: boolean;
  tx?: number;
  tz?: number;
  ty?: number;
  size?: number;
  cube?: number;
  absorbCd?: number;
  grow?: number;
  charge?: number;
  wield?: number;
  tseed?: number;
  job?: [number, number, number];
  jobless?: number;
  cname?: string;
  saddled?: boolean;
  boost?: number;
  admire?: number;
  zomb?: number;
  scared?: [number, number] | null;
  goal?: [number, number, number];
  rider?: string;
  rider2?: string;
  crew?: number[];
  inBoat?: number;
  chest?: boolean;
  drot?: number;
  bdmg?: number;
  sunk?: number;
  fall?: number;
  wob?: number;
  wood?: number;
  fuse?: number;
  portalCd?: number;
  dodgeT?: number;
  count?: number;
  base?: number;
  crit?: boolean;
  punch?: number;
  pierce?: number;
  pierced?: number[];
  yaw: number;
  health: number;
  maxHealth: number;
  hurt: number;
  age: number;
  fire: number;
  flags: number;
  item?: ItemStack;
  pickupDelay?: number;
  keep?: string;
  keepUntil?: number;
  shooter?: number;
  los?: boolean;
  shooterP?: string;
  pickup?: boolean;
  dmg?: number;
  stuck?: number;
  sb?: number[];
  target?: string | null;
  path?: PathNode[] | null;
  pathT?: number;
  wanderT?: number;
  panic?: number;
  attackCd?: number;
  provoked?: number;
  attacker?: string;
  persistent?: boolean;
  phase?: string;
  pt?: number;
  ang?: number;
  gx?: number;
  gy?: number;
  gz?: number;
  pil?: number;
  att?: number;
  peek?: number;
  peekT?: number;
  taken?: number;
  bulletCd?: number;
  homeT?: number;
  inWater?: boolean;
  love?: number;
  breedCd?: number;
  baby?: number;
  prof?: number;
  vxp?: number;
  uses?: number[];
  home?: [number, number];
  vid?: string;
  vc?: [number, number];
  tradeWith?: string;
  restockAt?: number;
  lastHurt?: number;
  noAct?: number;
  dim?: boolean;
  wanderR?: number;
  work?: [number, number];
  bed?: [number, number];
  doors?: [number, number, number, number][];
}

export type BlockEntity =
  | { type: 'chest'; items: (ItemStack | null)[] }
  | { type: 'furnace'; items: (ItemStack | null)[]; burn: number; burnMax: number; cook: number; xp: number }
  | { type: 'spawner'; items: (ItemStack | null)[]; mob: string; delay: number }
  | { type: 'trial'; items: (ItemStack | null)[]; mob: string; state: 'idle' | 'active' | 'cooldown'; left: number; wave: number[]; until: number }
  | { type: 'vault'; items: (ItemStack | null)[]; opened: string[] }
  | { type: 'portal'; items: (ItemStack | null)[]; axis: number; link?: string }
  | { type: 'campfire'; items: (ItemStack | null)[]; cook: number[] }
  | { type: 'sign'; items: (ItemStack | null)[]; f: SignData['f']; b: SignData['b'] };

export type Weather = 'clear' | 'rain' | 'thunder';

export type SimEvent =
  | { e: 'block'; x: number; y: number; z: number; v: number; old: number; src?: string }
  | { e: 'sound'; s: string; x: number; y: number; z: number; vol?: number; pitch?: number; src?: string; to?: string }
  | { e: 'particles'; k: 'break' | 'hurt' | 'smoke' | 'splash' | 'xp' | 'crit' | 'heart' | 'sweep' | 'shriek' | 'portal' | 'breath' | 'firework' | 'dragon' | 'star' | 'gust'; x: number; y: number; z: number; d?: number; src?: string }
  | { e: 'spawn'; ent: Entity }
  | { e: 'remove'; id: number; why: 'death' | 'pickup' | 'despawn' | 'hit'; by?: string }
  | { e: 'vitals'; p: SimPlayer }
  | { e: 'inv'; p: SimPlayer }
  | { e: 'container'; key: string }
  | { e: 'screen'; p: SimPlayer }
  | { e: 'hurt'; p: SimPlayer; amount: number; cause: string; fx: number; fz: number; kb?: number }
  | { e: 'death'; p: SimPlayer; msg: string }
  | { e: 'respawn'; p: SimPlayer }
  | { e: 'tp'; p: SimPlayer; yaw?: number }
  | { e: 'kick'; p: SimPlayer; reason: string; banMs: number }
  | { e: 'crucible'; v: CrucibleView | null }
  | { e: 'msg'; text: string; kind: 'system' | 'death' | 'info' | 'error'; to?: string }
  | { e: 'lightning'; x: number; y: number; z: number }
  | { e: 'pmove'; l: number[] }
  | { e: 'pjoin'; p: SimPlayer }
  | { e: 'pquit'; p: SimPlayer }
  | { e: 'ride'; p: SimPlayer; id: number; seat?: number }
  | { e: 'knock'; p: SimPlayer; x: number; y: number; z: number; set?: boolean }
  | { e: 'dark'; p: SimPlayer; t: number }
  | { e: 'travel'; p: SimPlayer; phase: 'start' | 'end'; nether: boolean; end?: boolean }
  | { e: 'work'; p: SimPlayer; items: (ItemStack | null)[]; offers?: TableOffer[] }
  | { e: 'boom'; x: number; y: number; z: number; r: number }
  | { e: 'reject'; p: SimPlayer; x: number; y: number; z: number }
  | { e: 'stats'; p: SimPlayer }
  | { e: 'weather'; w: Weather; d?: number }
  | { e: 'time' }
  | { e: 'rules' }
  | { e: 'mode'; p: SimPlayer }
  | { e: 'crafted'; p: SimPlayer; recipe: Recipe; times: number }
  | { e: 'game'; state: unknown }
  | { e: 'title'; text: string; sub: string; to?: string }
  | { e: 'trade'; p: SimPlayer; v: Entity }
  | { e: 'mobname'; id: number; name: string }
  | { e: 'chestLid'; x: number; y: number; z: number; n: number }
  | { e: 'sign'; x: number; y: number; z: number; d: SignData | null }
  | { e: 'signEdit'; p: SimPlayer; x: number; y: number; z: number; b: boolean }
  | { e: 'effect'; p: SimPlayer; k: 'levitation' | 'nausea'; t: number };

export interface SimOptions {
  seed: number;
  store: WorldStore;
  gen: WorldGenerator;
  difficulty: Difficulty;
  emit: (ev: SimEvent) => void;
  validateMoves: boolean;
  authoritative: boolean;
  spawn?: { x: number; y: number; z: number };
}

export interface SimSettings {
  pvp: boolean; cheats: boolean; guestsBuild: boolean; dayCycle: boolean; weatherCycle: boolean;
  dayLength?: number; nightLength?: number;
  simDistance?: number; randomTickSpeed?: number; mobSpawning?: boolean; mobCap?: number;
  maxHomes?: number; tpa?: boolean; allowMinimap?: boolean; allowCoords?: boolean; allowBlueprints?: boolean; fireTick?: boolean; lootdrop?: LootCfg; anticheat?: WardCfg; crucible?: CrucibleCfg; kits?: KitBook;
  tpDelay?: number; combatTime?: number; border?: number; wornTrails?: boolean;
  charter?: Charter; claimLimit?: number;
}

const WOOD_NAMES = ['Oak', 'Birch', 'Spruce', 'Jungle', 'Acacia', 'Dark Oak', 'Cherry', 'Mangrove'];
const PLANK_ITEMS = [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS];
const PEARL_SPEED = 30;
const PEARL_GRAVITY = 0.6;
export const BREEZE_WIND_SPEED = 16;
export const WIND_SPEED = 30, WIND_COOLDOWN = 500, WIND_LIFE = 80, WIND_RADIUS = 3, WIND_PUSH = 1.6;
const DT = 1 / 20;
export const RULE_KEYS = ['simDistance', 'randomTickSpeed', 'mobSpawning', 'mobCap', 'maxHomes', 'tpa', 'allowMinimap', 'allowCoords', 'dayLength', 'nightLength', 'allowBlueprints', 'fireTick', 'tpDelay', 'combatTime', 'lootdrop', 'anticheat', 'crucible', 'kits', 'border', 'wornTrails', 'charter', 'claimLimit'] as const;
export type RuleSet = Partial<Pick<SimSettings, (typeof RULE_KEYS)[number]>>;
export function ruleSnapshot(s: SimSettings): RuleSet {
  const out: Record<string, unknown> = {};
  for (const k of RULE_KEYS) if (s[k] !== undefined) out[k] = s[k];
  return out as RuleSet;
}

export function villagerPhase(time: number): 'idle' | 'work' | 'meet' | 'rest' {
  const t = ((time % 24000) + 24000) % 24000;
  if (t < 10) return 'rest';
  if (t < 2000) return 'idle';
  if (t < 9000) return 'work';
  if (t < 11000) return 'meet';
  if (t < 12000) return 'idle';
  return 'rest';
}

const MONSTER_CAP = 70;
const FOLLOW: Record<string, number> = { hollowed: 35, cinderhusk: 35, piglin_brute: 16 };
const CREATURE_CAP = 10;
const CAVE_CAP = 8;
const SPAWN_RANGE = 128;
const DIR4H = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const FLAM: [number, number][] = [];
const WOOD_MAT: boolean[] = SHAPE_MATS.map((m) => /_planks$/.test(BLOCKS[m.id]?.key ?? '') && !/crimson|warped/.test(m.key));
for (const d of BLOCKS) {
  if (!d) continue;
  const k = d.key;
  if (/crimson|warped/.test(k)) continue;
  if (/_planks$|_fence$|_fence_gate$|bookshelf$|^lectern$|^composter$|^barrel$|^crafting_table$|^loom$|^cartography_table$|^fletching_table$|^smithing_table$|^beehive$|^chest$|_door$|_trapdoor$|^ladder$|^jukebox$|^note_block$/.test(k)) FLAM[d.id] = /bookshelf/.test(k) ? [30, 20] : [5, 20];
  else if (/_log$|_wood$|^stripped_|_stem$|^coal_block$/.test(k)) FLAM[d.id] = [5, 5];
  else if (/_leaves$|_wool$|^wool$|^dried_kelp_block$|^azalea|^moss_block$|^moss_carpet$|^leaf_litter$|^red_shrub$/.test(k)) FLAM[d.id] = [30, 60];
  else if (/_carpet$|^hay_block$|^target$/.test(k)) FLAM[d.id] = k === 'target' ? [15, 20] : [60, 20];
  else if (/^tnt$/.test(k)) FLAM[d.id] = [15, 100];
  else if (/^vine$|^glow_lichen$|^cave_vines/.test(k)) FLAM[d.id] = [15, 100];
  else if (/^short_grass$|^tall_grass$|^grass_plant$|^fern$|^large_fern$|^dead_bush$|^dandelion$|^poppy$|^cornflower$|^allium$|^azure_bluet$|_tulip$|^oxeye_daisy$|^lily_of_the_valley$|^blue_orchid$|^sweet_berry_bush$|^spore_blossom$|^big_dripleaf|^small_dripleaf|^hanging_roots$/.test(k)) FLAM[d.id] = [60, 100];
  else if (/^scaffolding$/.test(k)) FLAM[d.id] = [60, 60];
}
const GHAST_SPACING = 40;
type BpJobT = { bp: Blueprint; x0: number; y0: number; z0: number; rep?: boolean };
export type LocateKind = 'village' | 'stronghold' | 'trial_chamber' | 'ruined_portal' | 'fortress' | 'bastion_remnant';
const LOCATE_NAMES: Record<LocateKind, string> = { village: 'village', stronghold: 'stronghold', trial_chamber: 'trial chamber', ruined_portal: 'ruined portal', fortress: 'Nether fortress', bastion_remnant: 'bastion remnant' };
const LANDMARK_ALIASES: Record<string, LandmarkKind> = {
  desert_pyramid: 'desert_pyramid', pyramid: 'desert_pyramid', desert_temple: 'desert_pyramid', jungle_temple: 'jungle_temple', jungle_pyramid: 'jungle_temple', temple: 'jungle_temple',
  swamp_hut: 'swamp_hut', witch_hut: 'swamp_hut', hut: 'swamp_hut', igloo: 'igloo', desert_well: 'desert_well', well: 'desert_well',
  pillager_outpost: 'pillager_outpost', outpost: 'pillager_outpost', shipwreck: 'shipwreck', ship: 'shipwreck', ocean_ruin: 'ocean_ruin', ocean_ruins: 'ocean_ruin', ruins: 'ocean_ruin',
  ocean_monument: 'ocean_monument', monument: 'ocean_monument', dungeon: 'dungeon', monster_room: 'dungeon', mineshaft: 'mineshaft', mineshafts: 'mineshaft',
};
const LOCATE_ALIASES: Record<string, LocateKind> = {
  village: 'village', villages: 'village', village_plains: 'village', village_desert: 'village', village_savanna: 'village', village_snowy: 'village', village_taiga: 'village',
  stronghold: 'stronghold', trial: 'trial_chamber', trial_chamber: 'trial_chamber', trial_chambers: 'trial_chamber',
  ruined_portal: 'ruined_portal', ruined_portals: 'ruined_portal', portal: 'ruined_portal',
  fortress: 'fortress', nether_fortress: 'fortress', bastion: 'bastion_remnant', bastion_remnant: 'bastion_remnant',
};
const V_SCALE = 2.4;
const mobDist2 = (dx: number, dy: number, dz: number): number => dx * dx + (dy * V_SCALE) ** 2 + dz * dz;
const MAX_NATURAL = 480;
const TICKABLE = new Uint8Array(ID_LIMIT);
for (const id of [B.KELP, B.VINE, B.WEEPING_VINES, B.TWISTING_VINES, B.WHEAT, B.OAK_SAPLING, B.BIRCH_SAPLING, B.SPRUCE_SAPLING, B.JUNGLE_SAPLING, B.SUGAR_CANE, B.CACTUS, B.GRASS, B.SNOWY_GRASS, B.ICE, B.FIRE, B.NETHER_WART, B.CARROTS, B.POTATOES, B.BEETROOTS, CB.CAVE_VINES, CB.CAVE_VINES_LIT, B.NETHER_PORTAL, B.LAVA, CB.POINTED_DRIPSTONE, B.CAULDRON, CB.CHORUS_FLOWER, PB.POPLAR_SAPLING]) TICKABLE[id] = 1;
const PLAYER_HW = 0.3, PLAYER_H = 1.8;

export function posKey(x: number, y: number, z: number): string { return `${x},${y},${z}`; }

export function chestPartner(store: { getBlock(x: number, y: number, z: number): number }, x: number, y: number, z: number): [number, number, number, boolean] | null {
  const v = store.getBlock(x, y, z);
  if (blockId(v) !== B.CHEST) return null;
  const f = blockMeta(v) & 3;
  const ax = f === 0 || f === 2 ? 1 : 0, az = 1 - ax;
  const same = (k: number) => { const w = store.getBlock(x + ax * k, y, z + az * k); return blockId(w) === B.CHEST && (blockMeta(w) & 3) === f; };
  let back = 0;
  while (back < 32 && same(-(back + 1))) back++;
  if (back % 2 === 0) return same(1) ? [x + ax, y, z + az, true] : null;
  return [x - ax, y, z - az, false];
}
export function parsePosKey(k: string): [number, number, number] { const p = k.split(','); return [+p[0], +p[1], +p[2]]; }

export function xpLevel(total: number): { level: number; progress: number; need: number } {
  let level = 0, rem = total;
  for (;;) {
    const need = level < 16 ? 2 * level + 7 : level < 31 ? 5 * level - 38 : 9 * level - 158;
    if (rem < need) return { level, progress: rem / need, need };
    rem -= need;
    level++;
  }
}

export function toolFor(stack: ItemStack | null) {
  return stack ? getItem(stack.id)?.tool ?? null : null;
}

export function fireproof(id: number): boolean {
  return id === I.CINDERITE_SCRAP || id === I.CINDERITE_INGOT || id === 600 + XV.ANCIENT_DEBRIS || id === 600 + XV.CINDERITE_BLOCK || (id >= 325 && id < 330) || (id >= 346 && id < 350);
}

export const BLAST_OUT = new Set<number>([I.IRON_INGOT, I.GOLD_INGOT, I.COPPER_INGOT, I.IRON_NUGGET, I.GOLD_NUGGET, I.CINDERITE_SCRAP, I.AETHERITE, I.COAL, I.REDSTONE, I.LAPIS, I.QUARTZ, I.EMERALD]);
const COMPOST: Record<number, number> = {
  [I.SEEDS]: 0.3, [I.BEETROOT_SEEDS]: 0.3, [B.GRASS]: 0.3, [B.OAK_LEAVES]: 0.3, [I.DRIED_KELP]: 0.3, [B.OAK_SAPLING]: 0.3, [B.BIRCH_SAPLING]: 0.3, [B.SPRUCE_SAPLING]: 0.3, [B.JUNGLE_SAPLING]: 0.3, [PB.POPLAR_SAPLING]: 0.3, [PB.ORANGE_POPLAR_LEAVES]: 0.3, [PB.YELLOW_POPLAR_LEAVES]: 0.3, [PB.RED_POPLAR_LEAVES]: 0.3, [PB.LEAF_LITTER]: 0.3, [PB.RED_SHRUB]: 0.3, [PB.SHELF_MUSHROOM]: 0.65,
  [I.MELON_SLICE]: 0.5, [B.CACTUS]: 0.5, [B.SUGAR_CANE]: 0.5, [B.VINE]: 0.5, [600 + XV.DRIED_KELP_BLOCK]: 0.5,
  [I.APPLE]: 0.65, [I.BEETROOT]: 0.65, [I.CARROT]: 0.65, [I.POTATO]: 0.65, [I.WHEAT]: 0.65, [B.PUMPKIN]: 0.65, [B.MELON]: 0.65, [B.LILY_PAD]: 0.65, [I.NETHER_WART]: 0.65, [B.CRIMSON_FUNGUS]: 0.65, [B.WARPED_FUNGUS]: 0.65,
  [I.BAKED_POTATO]: 0.85, [I.BREAD]: 0.85, [I.COOKIE]: 0.85, [B.HAY_BLOCK]: 0.85,
  [I.PUMPKIN_PIE]: 1, [B.CAKE]: 1,
};

export function rideOffset(e: { type: string }): number { return e.type === 'lavastrider' ? 1.6 : e.type === 'boat' ? 0.1 : 0.35; }

export function wearsGold(p: SimPlayer): boolean { return p.inv.armor.some((a) => !!a && a.id >= 338 && a.id < 342); }

export function canHarvest(blockV: number, stack: ItemStack | null): boolean {
  const d = getBlock(blockV);
  if (d.tier <= 0) return true;
  const t = toolFor(stack);
  return !!t && t.type === d.tool && t.tier >= d.tier;
}

export function breakTime(blockV: number, stack: ItemStack | null, underwater: boolean, aqua = false): number {
  const d = getBlock(blockV);
  if (d.hardness < 0) return Infinity;
  if (d.hardness === 0) return 0.05;
  if (stack?.id === I.SHEARS && (d.render === 'leaves' || d.id === B.VINE || d.sound === 'cloth')) return d.render === 'leaves' ? 0.05 : Math.max(0.05, d.hardness * 0.3);
  const t = toolFor(stack);
  let speed = 1;
  if (t && (t.type === d.tool || (t.type === 'sword' && (d.render === 'leaves' || d.id === B.CACTUS)))) speed = t.type === 'sword' ? (d.id === NB.COBWEB ? 15 : 1.5) : t.speed;
  if (d.id === NB.COBWEB && stack?.id === I.SHEARS) speed = 15;
  const ef = lvl(stack, 'efficiency');
  if (ef > 0 && speed > 1) speed += ef * ef + 1;
  let time = d.hardness * (canHarvest(blockV, stack) ? 1.5 : 5) / speed;
  if (underwater && !aqua) time *= 5;
  return Math.max(0.05, time);
}

export function defaultAppearance(): Appearance { return { skin: 0, hair: 0, shirt: 0, pants: 0 }; }

export function newPlayer(id: string, name: string, mode: GameMode, spawn: { x: number; y: number; z: number }): SimPlayer {
  return {
    id, name, appearance: defaultAppearance(),
    x: spawn.x, y: spawn.y, z: spawn.z, yaw: 0, pitch: 0, flags: 0,
    mode, inv: emptyInv(), health: 20, food: 20, sat: 5, exh: 0, air: 300, xp: 0,
    dead: false, spawn: { ...spawn }, screen: { type: null, x: 0, y: 0, z: 0 }, dig: null,
    hurtCd: 0, fireT: 0, peakY: spawn.y,
    t: { lava: 0, drown: 0, cactus: 0, void: 0, starve: 0, regen: 0, fire: 0 },
    lastAttack: 0, lastEat: 0, lastMove: 0, op: false, sel: [null, null],
  };
}

export interface EndState { started: boolean; alive: boolean; kills: number; lastKill: number; exitOpen: boolean; gates: number[]; lost: number[]; warned?: boolean; summon?: number; auto?: boolean; hp?: number; }
export function freshEndState(): EndState { return { started: false, alive: true, kills: 0, lastKill: 0, exitOpen: false, gates: [], lost: [] }; }
export const DRAGON_RESPAWN_MS = 2 * 86400000, DRAGON_PEAK = 10;
const RIM: [number, number][] = [[0, 3], [0, -3], [3, 0], [-3, 0]];
const UNDEAD = new Set<MobType>(['hollowed', 'rattlebone', 'cinderhusk', 'witherbone', 'zoglin']);
const DRAGON_IMMUNE = new Set<number>([B.OBSIDIAN, B.BEDROCK, B.IRON_BARS, CB.END_STONE, CB.END_PORTAL, CB.END_GATEWAY, CB.END_PORTAL_FRAME, B.CRYING_OBSIDIAN, CB.RESPAWN_ANCHOR]);

export class WorldSim {
  readonly seed: number;
  readonly store: WorldStore;
  readonly info: ChunkInfo;
  readonly gen: WorldGenerator;
  difficulty: Difficulty;
  readonly emit: (ev: SimEvent) => void;
  onBotEvent?: (ev: SimEvent) => void;
  starfallOn = false;
  readonly validateMoves: boolean;
  readonly authoritative: boolean;
  settings: SimSettings = { pvp: true, cheats: true, guestsBuild: true, dayCycle: true, weatherCycle: true };
  book: RecipeBook = BASE_BOOK;
  serverMode = false;

  dataPacks: DataRecipes[] = [];

  setDataPacks(list: DataRecipes[]): void { this.dataPacks = list; this.book = makeBook(mergeData(list)); }
  spawn: { x: number; y: number; z: number };
  game: GameHooks | null = null;

  players = new Map<string, SimPlayer>();
  readonly mischief = new Mischief(this);
  readonly crucible = new Crucible(this);
  readonly starfall = new Starfall(this);
  bank: SimBank | null = null;
  entities = new Map<number, Entity>();
  blockEntities = new Map<string, BlockEntity>();
  activeFurnaces = new Set<string>();
  time = 1000;
  tickCount = 0;
  weather: Weather = 'clear';
  weatherTimer = 12000;
  endState: EndState = freshEndState();
  peakPlayers = 0;
  private clouds: { x: number; y: number; z: number; r: number; t: number; by?: number; grow?: number }[] = [];
  rng: Rng;
  private nextEntityId = 1;
  private fluidQueue = new Map<string, number>();
  private fireQueue = new Map<string, number>();

  private scheduleFire(x: number, y: number, z: number, delay: number): void {
    if (this.fireQueue.size > 20000) return;
    this.fireQueue.set(posKey(x, y, z), this.tickCount + delay);
  }

  private flam(v: number): [number, number] { return FLAM[tix(v)] ?? (isSlabId(blockId(v)) || isStairsId(blockId(v)) ? (WOOD_MAT[shapeMatIndex(v)] ? [5, 20] : [0, 0]) : isWoodFence(blockId(v)) || isGate(blockId(v)) ? (blockId(v) % 10 >= 8 ? [0, 0] : [5, 20]) : [0, 0]); }

  private fireCanLive(x: number, y: number, z: number): boolean {
    if (isSolid(this.get(x, y - 1, z))) return true;
    for (const [dx, dy, dz] of DIR6) if (this.flam(this.get(x + dx, y + dy, z + dz))[0] > 0) return true;
    return false;
  }

  private rainAt(x: number, y: number, z: number): boolean {
    if (this.weather === 'clear' || dimOf(x) !== 'overworld') return false;
    if (!this.info.exposed(x, y, z)) return false;
    const b = this.gen.column(x, z).biome.id;
    return b !== 'desert' && b !== 'badlands' && b !== 'savanna';
  }

  private tickFire(): void {
    if (!this.fireQueue.size || !this.authoritative) return;
    const due: string[] = [];
    for (const [k, t] of this.fireQueue) { if (t <= this.tickCount) { due.push(k); if (due.length >= 300) break; } }
    for (const k of due) {
      this.fireQueue.delete(k);
      const [x, y, z] = k.split(',').map(Number);
      const v = this.get(x, y, z);
      if (blockId(v) !== B.FIRE || !this.store.isLoaded(x, z)) continue;
      this.fireTick(x, y, z, v);
    }
  }

  private fireTick(x: number, y: number, z: number, v: number): void {
    if (this.settings.fireTick === false) return;
    if (!this.fireCanLive(x, y, z)) { this.setBlock(x, y, z, 0); return; }
    const below = this.get(x, y - 1, z);
    const infini = below === X(XV.NETHERRACK) || below === B.MAGMA_BLOCK || (blockId(below) === B.BEDROCK && isNether(x));
    const age = blockMeta(v) & 15;
    if (!infini && this.rng.next() < 0.2 + age * 0.03 && (this.rainAt(x, y, z) || DIR4H.some(([dx, dz]) => this.rainAt(x + dx, y, z + dz)))) { this.setBlock(x, y, z, 0); return; }
    const na = Math.min(15, age + (this.rng.int(3) >> 1));
    if (na !== age) this.store.setBlock(x, y, z, makeBlock(B.FIRE, na));
    this.scheduleFire(x, y, z, 30 + this.rng.int(10));
    if (!infini) {
      let near = false;
      for (const [dx, dy, dz] of DIR6) if (this.flam(this.get(x + dx, y + dy, z + dz))[0] > 0) { near = true; break; }
      if (!near) { if (!isSolid(below) || age > 3) this.setBlock(x, y, z, 0); return; }
      if (age === 15 && this.rng.int(4) === 0 && this.flam(below)[1] === 0) { this.setBlock(x, y, z, 0); return; }
    }
    const hum = 0;
    for (const [dx, dy, dz] of DIR6) this.catchFire(x + dx, y + dy, z + dz, (dy === 0 ? 300 : 250) + hum, age);
    const diff = this.difficulty === 'peaceful' ? 0 : this.difficulty === 'easy' ? 1 : this.difficulty === 'normal' ? 2 : 3;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 4; dy++) {
      if (!dx && !dy && !dz) continue;
      const tx = x + dx, ty = y + dy, tz = z + dz;
      if (ty < 1 || ty >= WORLD_HEIGHT - 1 || this.get(tx, ty, tz) !== 0 || !this.store.isLoaded(tx, tz) || this.havenSafe(tx, tz)) continue;
      let k = 100;
      if (dy > 1) k += (dy - 1) * 100;
      let enc = 0;
      for (const [ax, ay, az] of DIR6) enc = Math.max(enc, this.flam(this.get(tx + ax, ty + ay, tz + az))[0]);
      if (enc <= 0) continue;
      const odds = Math.floor((enc + 40 + diff * 7) / (age + 30));
      if (odds > 0 && this.rng.int(k) <= odds && !this.rainAt(tx, ty, tz)) this.setBlock(tx, ty, tz, makeBlock(B.FIRE, Math.min(15, age + (this.rng.int(5) >> 2))), 'fire');
    }
  }

  private catchFire(x: number, y: number, z: number, chance: number, age: number): void {
    if (this.havenSafe(x, z)) return;
    const v = this.get(x, y, z);
    const f = this.flam(v)[1];
    if (f <= 0 || this.rng.int(chance) >= f) return;
    if (blockId(v) === B.TNT) { this.setBlock(x, y, z, 0); this.spawnPrimed(x + 0.5, y, z + 0.5, 40 + this.rng.int(20)); return; }
    if (this.rng.int(age + 10) < 5 && !this.rainAt(x, y, z)) this.setBlock(x, y, z, makeBlock(B.FIRE, Math.min(15, age + (this.rng.int(5) >> 2))), 'fire');
    else this.setBlock(x, y, z, 0, 'fire');
  }
  readonly rs: Redstone;
  private hoppers = new Set<string>();
  private rsQuiet = false;
  private now = 0;

  constructor(o: SimOptions) {
    this.seed = o.seed;
    this.store = o.store;
    this.info = new ChunkInfo(o.store, (id) => TICKABLE[id] === 1);
    this.gen = o.gen;
    this.difficulty = o.difficulty;
    this.validateMoves = o.validateMoves;
    this.authoritative = o.authoritative;
    this.emit = (ev) => {
      if (ev.e === 'container' && this.authoritative) { const [x, y, z] = parsePosKey(ev.key); this.rs.containerChanged(x, y, z); }
      if (ev.e === 'tp') this.wardReset(ev.p, this.wardQuiet ? 0 : 1500);
      if (ev.e === 'knock') { const ms = 1500 + Math.hypot(ev.x, ev.y, ev.z) * 800; this.wardKnock(ev.p, ms); if (Math.hypot(ev.x, ev.y, ev.z) > 0.6) ev.p.launchT = Math.max(ev.p.launchT ?? 0, this.now + ms); }
      if ((ev.e === 'hurt' || ev.e === 'knock' || ev.e === 'tp' || ev.e === 'respawn') && ev.p.bot) this.onBotEvent?.(ev);
      o.emit(ev);
    };
    this.rs = new Redstone({
      get: (x, y, z) => this.get(x, y, z),
      guard: (px, pz, x, z) => !this.haven || this.claims.sameOwner(px, pz, x, z),
      raw: (cx, cz) => this.store.raw?.(cx, cz) ?? null,
      setState: (x, y, z, v) => { const q = this.rsQuiet; this.rsQuiet = true; try { this.setBlock(x, y, z, v); } finally { this.rsQuiet = q; } },
      loaded: (x, z) => this.store.isLoaded(x, z),
      tick: () => this.tickCount,
      container: (x, y, z) => {
        const be = this.getBlockEntity(x, y, z);
        if (!be) return null;
        if (be.type !== 'chest' || blockId(this.get(x, y, z)) !== B.CHEST) return be.items;
        const pr = chestPartner(this.store, x, y, z);
        const other = pr ? this.getBlockEntity(pr[0], pr[1], pr[2]) : undefined;
        return other ? [...be.items, ...other.items] : be.items;
      },
      plateHasEntity: (x, y, z, wooden) => this.plateOccupied(x, y, z, wooden),
      sound: (s, x, y, z) => this.emit({ e: 'sound', s, x: x + 0.5, y: y + 0.5, z: z + 0.5 }),
      smoke: (x, y, z) => this.emit({ e: 'particles', k: 'smoke', x: x + 0.5, y: y + 0.7, z: z + 0.5 }),
      breakBlock: (x, y, z) => {
        const v = this.get(x, y, z);
        if (!blockId(v)) return;
        this.setBlock(x, y, z, 0);
        this.spawnDrops(x, y, z, v, null, true);
        this.emit({ e: 'particles', k: 'break', x: x + 0.5, y: y + 0.5, z: z + 0.5, d: v });
      },
      moveEntities: (cells, dir, from, to) => this.moveEntities(cells, dir, from, to),
      animate: (l) => this.emit({ e: 'pmove', l }),
      primeTnt: (x, y, z, fuse) => this.primeTnt(x, y, z, fuse),
      dupeTnt: (x, y, z) => { this.spawnPrimed(x + 0.5, y, z + 0.5, 80); this.emit({ e: 'sound', s: 'tnt.primed', x: x + 0.5, y: y + 0.5, z: z + 0.5 }); },
      cartAt: (x, y, z) => [...this.entities.values()].some((e) => e.kind === 'cart' && Math.floor(e.x) === x && Math.floor(e.z) === z && Math.abs(Math.floor(e.y) - y) <= 1),
      dispense: (x, y, z, v, dir) => this.dispense(x, y, z, v, dir),
    });
    this.rs.arrivals = (x, y, z, v) => this.setBlock(x, y, z, v);
    this.rs.onHopper = (x, y, z) => this.hoppers.add(posKey(x, y, z));
    this.spawn = o.spawn ?? o.gen.findSpawn();
    this.rng = new Rng((o.seed ^ 0x5eed) >>> 0 || 1);
  }

  nowMs(): number { return this.now; }
  setNow(ms: number): void { this.now = ms; }
  get clock(): number { return this.now; }

  get(x: number, y: number, z: number): number { return this.store.getBlock(x, y, z); }

  private timeAcc = 0;

  dayFactor(): number {
    const t = this.time % TICKS_PER_DAY;
    const d = Math.cos(((t - 6000) / TICKS_PER_DAY) * Math.PI * 2);
    let f = Math.max(0, Math.min(1, d * 1.6 + 0.5));
    if (this.weather !== 'clear') f *= this.weather === 'thunder' ? 0.55 : 0.75;
    return f;
  }

  isNight(): boolean { return this.dayFactor() < 0.3; }

  allocId(): number { return this.nextEntityId++; }

  setBlock(x: number, y: number, z: number, v: number, src?: string): void {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    const old = this.get(x, y, z);
    if (v === 0 && isWaterPlant(blockId(old))) v = B.WATER;
    if (old === v) return;
    this.store.setBlock(x, y, z, v);
    this.emit({ e: 'block', x, y, z, v, old, src });
    this.afterChange(x, y, z, old, v);
  }

  private afterChange(x: number, y: number, z: number, old: number, v: number): void {
    const oid = blockId(old), nid = blockId(v);
    this.info.changed(x, y, z, old, v);
    if (this.authoritative && !this.rsQuiet) this.rs.blockChanged(x, y, z, old, v);
    if (this.authoritative) this.rs.observe(x, y, z);
    if (nid === B.HOPPER && oid !== B.HOPPER && this.authoritative) { this.ensureBlockEntity(x, y, z); this.hoppers.add(posKey(x, y, z)); }
    if (oid === B.CHEST || oid === B.FURNACE || oid === B.FURNACE_LIT) {
      if (!(nid === B.FURNACE || nid === B.FURNACE_LIT) || oid === B.CHEST) this.removeBlockEntity(x, y, z, true);
    }
    if ((oid === B.HOPPER || oid === B.DROPPER || oid === B.DISPENSER) && nid !== oid) this.removeBlockEntity(x, y, z, true);
    if (isShulker(oid) && nid !== oid) this.sealShulker(x, y, z, oid);
    if (isCampfire(oid) && !isCampfire(nid)) this.removeBlockEntity(x, y, z, true);
    if (isSignId(oid) && !isSignId(nid)) this.dropSign(x, y, z);
    if (nid === B.SPAWNER && this.authoritative && !this.blockEntities.has(posKey(x, y, z))) {
      const m = blockMeta(v), def = m ? MOB_BY_CODE[m - 1] : undefined;
      this.blockEntities.set(posKey(x, y, z), { type: 'spawner', items: [], mob: def && def.code === m - 1 ? def.type : 'hollowed', delay: 200 });
    }
    if (oid === B.SPAWNER && nid !== B.SPAWNER && this.blockEntities.get(posKey(x, y, z))?.type === 'spawner') this.blockEntities.delete(posKey(x, y, z));
    if (this.authoritative && nid !== oid && (oid === B.NETHER_PORTAL || oid === B.OBSIDIAN)) {
      if (oid === B.NETHER_PORTAL && this.blockEntities.delete(posKey(x, y, z))) this.emit({ e: 'container', key: posKey(x, y, z) });
      for (const [ax, ay, az] of DIR6) this.checkPortal(x + ax, y + ay, z + az);
    }
    if (this.authoritative && nid !== B.FIRE && blockId(this.get(x, y + 1, z)) === B.FIRE && !isSolid(v) && !this.fireCanLive(x, y + 1, z)) this.setBlock(x, y + 1, z, 0);
    if (this.authoritative && nid === B.FIRE && oid !== B.FIRE) this.scheduleFire(x, y, z, 30 + this.rng.int(10));
    this.scheduleFluidAround(x, y, z);
    this.fluidContact(x, y, z, isWaterPlant(nid) ? B.WATER : nid);
    this.checkSupport(x, y + 1, z);
    this.checkSupport(x, y - 1, z);
    for (let f = 0; f < 4; f++) {
      const [dx, dz] = FACING_DIRS[f];
      this.checkSupport(x - dx, y, z - dz);
    }
    if (this.authoritative && (oid === CB.CHORUS_PLANT || nid === CB.CHORUS_PLANT || oid === CB.CHORUS_FLOWER || nid === CB.CHORUS_FLOWER)) {
      for (const [dx, dy, dz] of SIX) this.fixChorus(x + dx, y + dy, z + dz);
      if (nid === CB.CHORUS_PLANT) this.fixChorus(x, y, z);
      if (nid === 0) for (const [dx, dy, dz] of SIX) if (dy >= 0) this.checkSupport(x + dx, y + dy, z + dz);
    }
    if (this.authoritative && (isSpike(oid) || isSpike(nid))) { this.fixDripstone(x, y + 1, z); this.fixDripstone(x, y - 1, z); if (nid === CB.POINTED_DRIPSTONE) this.fixDripstone(x, y, z); }
    if (!this.noLeafDecay && (oid === B.OAK_LOG || oid === B.BIRCH_LOG || oid === B.SPRUCE_LOG || oid === B.JUNGLE_LOG)) this.scheduleLeafDecay(x, y, z);
    if (nid === B.SAND || nid === B.GRAVEL || isPowder(nid)) this.fallQueue.push([x, y, z, this.tickCount + 2]);
    const up = blockId(this.get(x, y + 1, z));
    if (up === B.SAND || up === B.GRAVEL || isPowder(up)) this.fallQueue.push([x, y + 1, z, this.tickCount + 2]);
    if (isPowder(nid)) this.hardenPowder(x, y, z);
    if (nid === B.WATER) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (isPowder(blockId(this.get(x + dx, y + dy, z + dz)))) this.hardenPowder(x + dx, y + dy, z + dz);
  }

  private fallQueue: [number, number, number, number][] = [];

  private hardenPowder(x: number, y: number, z: number): void {
    const id = blockId(this.get(x, y, z));
    if (!isPowder(id)) return;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) {
      if (blockId(this.get(x + dx, y + dy, z + dz)) === B.WATER) { this.setBlock(x, y, z, id - 16); return; }
    }
  }

  private tickFalling(): void {
    if (!this.fallQueue.length) return;
    const due = this.fallQueue.filter((q) => q[3] <= this.tickCount).slice(0, 64);
    this.fallQueue = this.fallQueue.filter((q) => !due.includes(q));
    for (const [x, y, z] of due) {
      const v = this.get(x, y, z), id = blockId(v);
      if (id !== B.SAND && id !== B.GRAVEL && !isPowder(id)) continue;
      if (!this.store.isLoaded(x, z)) continue;
      const below = this.get(x, y - 1, z);
      const bid = blockId(below), bd = getBlock(below);
      const passable = bid === 0 || bid === B.WATER || bid === B.LAVA || bd.render === 'cross' || bd.render === 'crop' || bd.render === 'torch';
      if (!passable) continue;
      if (y - 1 < 1) { this.setBlock(x, y, z, 0); continue; }
      if (bid !== 0 && bid !== B.WATER && bid !== B.LAVA) this.spawnDrops(x, y - 1, z, below, null, true);
      this.setBlock(x, y - 1, z, v);
      this.setBlock(x, y, z, 0);
    }
  }

  private growSpeciesTree(x: number, y: number, z: number, spc: number): boolean {
    const sap = sp(B.OAK_SAPLING, spc);
    const set: TreeSet = (sx, sy, sz, v, isLeaf) => {
      const cur = this.get(sx, sy, sz);
      if (isLeaf) { if (isReplaceable(cur) && !getBlock(cur).fluid) this.setBlock(sx, sy, sz, v); }
      else if (isReplaceable(cur) || getBlock(cur).render === 'leaves' || cur === sap) this.setBlock(sx, sy, sz, v);
    };
    const rnd = (n: number) => this.rng.int(n);
    const clear = (tx: number, tz: number, w: number, h: number) => {
      for (let i = 1; i < h; i++) for (let a = 0; a < w; a++) for (let c = 0; c < w; c++) { const v = this.get(tx + a, y + i, tz + c); if (!isReplaceable(v) && getBlock(v).render !== 'leaves') return false; }
      return true;
    };
    if (spc === SPECIES.DARK_OAK) {
      for (const [ox, oz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const tx = x + ox, tz = z + oz;
        if (![[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, c]) => this.get(tx + a, y, tz + c) === sap)) continue;
        if (!clear(tx, tz, 2, 8)) return false;
        for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.setBlock(tx + a, y, tz + c, 0);
        darkOak(set, tx, y, tz, 6 + rnd(3), rnd);
        return true;
      }
      return false;
    }
    if (!clear(x, z, 1, 7)) return false;
    this.setBlock(x, y, z, 0);
    if (spc === SPECIES.CHERRY) cherry(set, x, y, z, 5 + rnd(3), rnd);
    else if (spc === SPECIES.MANGROVE) mangrove(set, x, y, z, 4 + rnd(3), rnd, 0);
    else acacia(set, x, y, z, 5 + rnd(3), rnd);
    return true;
  }

  growPoplar(x: number, y: number, z: number): boolean {
    const sap = makeBlock(PB.POPLAR_SAPLING);
    const h = 8 + this.rng.int(4);
    for (let i = 1; i < h + 3; i++) { const v = this.get(x, y + i, z); if (!isReplaceable(v) && getBlock(v).render !== 'leaves') return false; }
    const set: TreeSet = (sx, sy, sz, v, isLeaf) => {
      const cur = this.get(sx, sy, sz);
      if (isLeaf) { if (isReplaceable(cur) && !getBlock(cur).fluid) this.setBlock(sx, sy, sz, v); }
      else if (isReplaceable(cur) || getBlock(cur).render === 'leaves' || cur === sap) this.setBlock(sx, sy, sz, v);
    };
    this.setBlock(x, y, z, 0);
    poplar(set, x, y, z, h, (n) => this.rng.int(n), makeBlock(POPLAR_LEAVES[this.rng.int(3)]));
    return true;
  }

  private leafDecayQueue: [number, number, number, number][] = [];
  private scheduleLeafDecay(x: number, y: number, z: number): void {
    for (let dy = -3; dy <= 4; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const v = this.get(x + dx, y + dy, z + dz);
      if (getBlock(v).render === 'leaves' && (blockMeta(v) & 15) === 0) {
        this.leafDecayQueue.push([x + dx, y + dy, z + dz, this.tickCount + 60 + this.rng.int(900)]);
      }
    }
  }

  private hasLogNear(x: number, y: number, z: number): boolean {
    const seen = new Set<string>([`${x},${y},${z}`]);
    let frontier: [number, number, number][] = [[x, y, z]];
    for (let step = 0; step < 6 && frontier.length; step++) {
      const next: [number, number, number][] = [];
      for (const [cx, cy, cz] of frontier) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + dx, ny = cy + dy, nz = cz + dz, k = `${nx},${ny},${nz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const v = this.get(nx, ny, nz), id = blockId(v);
        if (id === B.OAK_LOG || id === B.BIRCH_LOG || id === B.SPRUCE_LOG || id === B.JUNGLE_LOG || id === PB.POPLAR_LOG || id === PB.POPLAR_WOOD) return true;
        if (getBlock(v).render === 'leaves') next.push([nx, ny, nz]);
      }
      frontier = next;
    }
    return false;
  }

  useEntity(p: SimPlayer, entityId: number): boolean {
    const e = this.entities.get(entityId);
    if (e && this.shielded(p, e, true)) return false;
    if (e?.kind === 'frame' && !p.dead) return this.useFrame(p, e);
    if (e?.kind === 'cart' && !p.dead && (e.type === 'hoppercart' || e.type === 'chestcart') && Math.hypot(e.x - p.x, e.z - p.z) <= 6) { this.openCargo(p, e); return true; }
    if (e?.kind === 'boat' && !p.dead && Math.hypot(e.x - p.x, e.z - p.z) <= 6) {
      if (p.riding === e.id) { this.dismount(p); return true; }
      if (e.chest && (p.flags & MF.CROUCH)) { this.openBoatCargo(p, e); return true; }
      return this.mount(p, e);
    }
    if (e?.kind === 'cart' && !p.dead && Math.hypot(e.x - p.x, e.z - p.z) <= 6) {
      const held = heldStack(p.inv);
      if (e.type === 'tntcart' && held?.id === I.FLINT_AND_STEEL) { this.cartFuse(e, 80); if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); } return true; }
      if (p.riding === e.id) { this.dismount(p); return true; }
      return this.mount(p, e);
    }
    if (!e || e.kind !== 'mob' || p.dead) return false;
    if (Math.hypot(e.x - p.x, e.z - p.z) > 6) return false;
    if (e.type === 'lavastrider' && !e.baby) {
      const held = heldStack(p.inv);
      if (p.riding === e.id) {
        if (held?.id === I.FUNGUS_STICK) {
          if ((e.boost ?? 0) > 0) return false;
          e.boost = 60 + this.rng.int(40);
          if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
          this.emit({ e: 'sound', s: 'mob.lavastrider.ambient', x: e.x, y: e.y + 1, z: e.z });
          return true;
        }
        this.dismount(p);
        return true;
      }
      if (!e.saddled && held?.id === I.SADDLE) {
        e.saddled = true; e.persistent = true;
        if (p.mode === 'survival') { held.count--; if (held.count <= 0) p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); }
        this.emit({ e: 'sound', s: 'armor.equip', x: e.x, y: e.y, z: e.z });
        return true;
      }
      if (e.saddled) return this.mount(p, e);
    }
    const def = MOBS[e.type as MobType];
    if (def?.trader && (e.prof === undefined || e.prof < 0)) {
      if (heldStack(p.inv)?.id === I.NAME_TAG && heldStack(p.inv)?.nm) return this.nameMob(p, e);
      this.emit({ e: 'sound', s: 'villager.no', x: e.x, y: e.y + 1.5, z: e.z });
      return true;
    }
    if (heldStack(p.inv)?.id === I.NAME_TAG && heldStack(p.inv)?.nm) return this.nameMob(p, e);
    if (e.type === 'sulfur_cube') return this.useSulfurCube(p, e);
    if (def?.trader) return this.openTrade(p, e);
    const held = heldStack(p.inv);
    if (!def?.lure || !held || !def.lure.includes(held.id)) return false;
    if (e.baby) { e.baby = Math.max(1, e.baby - 1200); }
    else if (e.love || e.breedCd) return false;
    else e.love = 600;
    if (p.mode === 'survival') { held.count--; if (held.count <= 0) p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); }
    this.emit({ e: 'particles', k: 'heart', x: e.x, y: e.y + e.h + 0.3, z: e.z });
    this.emit({ e: 'sound', s: 'mob.eat', x: e.x, y: e.y, z: e.z });
    e.persistent = true;
    return true;
  }

  nameMob(p: SimPlayer, e: Entity): boolean {
    const held = heldStack(p.inv)!;
    e.cname = held.nm!.slice(0, 32);
    e.persistent = true;
    if (p.mode === 'survival') { held.count--; if (held.count <= 0) p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); }
    this.emit({ e: 'mobname', id: e.id, name: e.cname });
    return true;
  }

  namedMobs(): { id: number; name: string }[] {
    const out: { id: number; name: string }[] = [];
    for (const e of this.entities.values()) if (e.cname) out.push({ id: e.id, name: e.cname });
    return out;
  }

  openTrade(p: SimPlayer, e: Entity): boolean {
    if (e.health <= 0 || e.baby) return false;
    for (const o of this.players.values()) if (o !== p && o.screen.type === 'trade' && e.tradeWith === o.id) { this.emit({ e: 'msg', text: 'That villager is busy trading.', kind: 'info', to: p.id }); return false; }
    this.restock(e);
    if (e.tseed === undefined) e.tseed = this.rng.int(0x7fffffff);
    e.tradeWith = p.id;
    this.openScreen(p, 'trade', Math.floor(e.x), Math.floor(e.y), Math.floor(e.z));
    this.emit({ e: 'trade', p, v: e });
    this.emit({ e: 'sound', s: 'villager.trade', x: e.x, y: e.y + 1.5, z: e.z });
    return true;
  }

  private restock(e: Entity): void {
    if (!e.uses) e.uses = [];
    if ((e.restockAt ?? 0) <= this.tickCount) { e.uses = []; e.restockAt = this.tickCount + 12000; }
  }

  trade(p: SimPlayer, entityId: number, index: number, times = 1): boolean {
    const e = this.entities.get(entityId);
    if (!e || p.dead || p.screen.type !== 'trade' || e.tradeWith !== p.id || !Number.isInteger(index)) return false;
    if (Math.hypot(e.x - p.x, e.z - p.z) > 8) return false;
    if (e.prof === undefined || e.prof < 0) return false;
    const prof = PROFESSIONS[e.prof] as Profession;
    if (!unlocked(prof, e.vxp ?? 0, e.tseed ?? 0, this.gen.era).includes(index)) return false;
    const of = villagerOffers(prof, e.tseed ?? 0, this.gen.era)[index];
    this.restock(e);
    const uses = e.uses!;
    let done = 0;
    times = Math.max(1, Math.min(64, Math.floor(times) || 1));
    while (done < times && (uses[index] ?? 0) < of.max) {
      const left = performTrade(p.inv, of);
      if (!left) break;
      if (left.count > 0) this.spawnItem(p.x, p.y + 1.2, p.z, left);
      uses[index] = (uses[index] ?? 0) + 1;
      const before = levelFor(e.vxp ?? 0);
      e.vxp = (e.vxp ?? 0) + tradeXp(of);
      if (levelFor(e.vxp) > before) this.emit({ e: 'particles', k: 'xp', x: e.x, y: e.y + 2.1, z: e.z });
      if (p.mode === 'survival') this.giveXp(p, 3 + this.rng.int(4));
      done++;
    }
    if (!done) return false;
    this.emit({ e: 'inv', p });
    this.emit({ e: 'trade', p, v: e });
    this.emit({ e: 'sound', s: 'villager.yes', x: e.x, y: e.y + 1.5, z: e.z });
    return true;
  }

  private bpJobs: { pid: string; name: string; bp: Blueprint; x0: number; y0: number; z0: number; phase: 'prep' | 'place'; t0: number; i: number; chunks: number[][]; rep?: boolean }[] = [];

  private bpSay(pid: string, text: string, kind: 'info' | 'error' = 'info'): void { this.emit({ e: 'msg', text, kind, to: pid }); }

  placeBlueprint(p: SimPlayer, bp: Blueprint, x0: number, y0: number, z0: number, replace = false): string {
    if (replace && !(p.op || !this.serverMode)) return 'Only operators can paste over terrain.';
    if (replace && p.mode !== 'creative') return 'Switch to creative to paste over terrain.';
    if (!this.authoritative) return '';
    if (this.settings.allowBlueprints === false) return 'Blueprints are turned off in this world.';
    if (this.game) return 'Blueprints cannot be used in arena games.';
    if (p.dead) return 'You cannot build while dead.';
    if (this.serverMode && !p.op && !this.settings.guestsBuild) return 'Only the owner can build in this world.';
    if (this.bpJobs.some((j) => j.pid === p.id)) return 'Your last blueprint is still being built.';
    if (p.bpAt && this.now - p.bpAt < 3000) return 'Wait a moment before placing another blueprint.';
    if (![x0, y0, z0].every(Number.isInteger)) return 'Bad position.';
    if (y0 < 1 || y0 + bp.h > (isNether(x0) ? NETHER_HEIGHT : WORLD_HEIGHT)) return 'The blueprint does not fit between the bottom and top of the world here.';
    const cx = x0 + bp.w / 2, cz = z0 + bp.d / 2;
    if (Math.hypot(cx - p.x, cz - p.z) > 48 + Math.max(bp.w, bp.d) / 2 || Math.abs(y0 - p.y) > 64) return 'Stand closer to where you want to build.';
    const chunks: number[][] = [];
    for (let qx = x0 >> 4; qx <= (x0 + bp.w - 1) >> 4; qx++) for (let qz = z0 >> 4; qz <= (z0 + bp.d - 1) >> 4; qz++) chunks.push([qx, qz]);
    if (this.haven && !p.op) for (const [qx, qz] of chunks) { const o = this.claims.ownerOfChunk(qx, qz); if (o && o.id !== p.id && !o.trust.some((t) => t.id === p.id)) return `That spot overlaps ${o.name}'s land.`; }
    p.bpAt = this.now;
    this.bpJobs.push({ pid: p.id, name: bp.name, bp, x0, y0, z0, phase: 'prep', t0: this.tickCount, i: 0, chunks, rep: replace || undefined });
    return `Preparing ${bp.name}${replace ? ' (replacing everything in its space)' : ''}...`;
  }

  private bpCheck(p: SimPlayer, j: BpJobT): string | null {
    const { bp, x0, y0, z0 } = j;
    let blocked = 0;
    for (let y = 0; y < bp.h; y++) for (let z = 0; z < bp.d; z++) for (let x = 0; x < bp.w; x++) {
      if (!bp.blocks[(y * bp.d + z) * bp.w + x]) continue;
      const v = this.get(x0 + x, y0 + y, z0 + z);
      if (blockId(v) && !isReplaceable(v)) blocked++;
    }
    if (blocked && !j.rep) return `${bp.name} would overlap ${blocked} existing block${blocked === 1 ? '' : 's'}. Find a clear spot.`;
    for (const o of this.players.values()) {
      if (o.dead) continue;
      for (let y = Math.floor(o.y); y <= Math.floor(o.y + 1.8); y++) for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
        const bx = Math.floor(o.x + dx) - x0, by = y - y0, bz = Math.floor(o.z + dz) - z0;
        if (bx < 0 || by < 0 || bz < 0 || bx >= bp.w || by >= bp.h || bz >= bp.d) continue;
        if (bp.blocks[(by * bp.d + bz) * bp.w + bx]) return `${o === p ? 'You are' : `${o.name} is`} standing where ${bp.name} would go.`;
      }
    }
    if (p.mode === 'creative') return null;
    const missing: string[] = [];
    for (const [id, n] of bpCosts(bp).items) {
      const have = countItem(p.inv, id);
      if (have < n) missing.push(`${n - have} ${getItem(id)?.name ?? `item ${id}`}`);
    }
    if (missing.length) return `Missing materials: ${missing.slice(0, 6).join(', ')}${missing.length > 6 ? ` and ${missing.length - 6} more` : ''}.`;
    return null;
  }

  private tickBlueprints(): void {
    const j = this.bpJobs[0];
    if (!j) return;
    const p = this.players.get(j.pid);
    if (j.phase === 'prep') {
      if (!p) { this.bpJobs.shift(); return; }
      let pending = 0, loaded = 0;
      for (const [qx, qz] of j.chunks) {
        if (this.store.isLoaded(qx * 16, qz * 16)) continue;
        pending++;
        if (loaded < 2 && this.store.ensure) { this.store.ensure(qx * 16, qz * 16); loaded++; }
      }
      if (pending > loaded || (pending && !this.store.ensure)) {
        if (this.tickCount - j.t0 > 400) { this.bpJobs.shift(); this.bpSay(j.pid, 'That area is not loaded. Move closer and try again.', 'error'); }
        return;
      }
      const err = this.bpCheck(p, j);
      if (err) { this.bpJobs.shift(); this.bpSay(j.pid, err, 'error'); return; }
      if (p.mode !== 'creative') {
        for (const [id, n] of bpCosts(j.bp).items) removeItem(p.inv, (q) => q === id, n);
        this.emit({ e: 'inv', p });
      }
      j.phase = 'place';
      return;
    }
    const { bp, x0, y0, z0 } = j;
    const total = bp.w * bp.h * bp.d;
    let n = 0;
    while (j.i < total && n < 2500) {
      const i = j.i++;
      const v = bp.blocks[i];
      if (!v && !j.rep) continue;
      const x = i % bp.w, z = Math.floor(i / bp.w) % bp.d, y = Math.floor(i / (bp.w * bp.d));
      const cur = this.get(x0 + x, y0 + y, z0 + z);
      if (j.rep) { if (cur === v || blockId(cur) === B.BEDROCK) continue; }
      else if (blockId(cur) && !isReplaceable(cur)) continue;
      this.setBlock(x0 + x, y0 + y, z0 + z, v, 'blueprint');
      n++;
    }
    if (j.i >= total) {
      this.bpJobs.shift();
      const c = bpCosts(bp);
      this.emit({ e: 'sound', s: 'block.place', x: x0 + bp.w / 2, y: y0, z: z0 + bp.d / 2, vol: 1.5 });
      this.bpSay(j.pid, `Built ${bp.name} (${c.blocks} blocks).`);
    }
  }

  locateStructure(kind: LocateKind, x: number, z: number): { x: number; y: number | null; z: number; nether: boolean } | null {
    const netherKind = kind === 'fortress' || kind === 'bastion_remnant';
    let sx = x, sz = z;
    if (netherKind && !isNether(x)) [sx, sz] = toNether(x, z);
    if (!netherKind && isNether(x)) [sx, sz] = toOverworld(x, z);
    if (kind === 'village') { const v = this.locateVillage(sx, sz); return v ? { x: v.x, y: v.y + 1, z: v.z, nether: false } : null; }
    if (kind === 'stronghold' || kind === 'trial_chamber') {
      const st = this.gen.locate(kind === 'stronghold' ? 'stronghold' : 'trial', sx, sz);
      return st ? { x: st.x, y: st.y + 1, z: st.z, nether: false } : null;
    }
    if (kind === 'ruined_portal') {
      const crx = Math.floor(sx / PORTAL_GRID), crz = Math.floor(sz / PORTAL_GRID);
      let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
      for (let ring = 0; ring <= 4 && !best; ring++) for (let rz = crz - ring; rz <= crz + ring; rz++) for (let rx = crx - ring; rx <= crx + ring; rx++) {
        if (Math.max(Math.abs(rx - crx), Math.abs(rz - crz)) !== ring) continue;
        const pp = this.gen.ruinedPortal(rx, rz);
        if (!pp) continue;
        const d = Math.hypot(pp.x - sx, pp.z - sz);
        if (d < bd) { bd = d; best = pp; }
      }
      return best ? { x: best.x, y: best.y, z: best.z, nether: false } : null;
    }
    const biome = (bx: number, bz: number) => this.gen.netherBiome(bx, bz);
    for (const r of [600, 1500, 3000]) {
      const list = kind === 'fortress' ? fortressesNear(this.gen.seed, sx - r, sz - r, sx + r, sz + r, biome) : bastionsNear(this.gen.seed, sx - r, sz - r, sx + r, sz + r, biome);
      let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
      for (const f of list) {
        const cx = (f.x0 + f.x1) / 2, cz = (f.z0 + f.z1) / 2;
        const d = Math.hypot(cx - sx, cz - sz);
        if (d < bd) { bd = d; best = { x: Math.floor(cx), y: f.y, z: Math.floor(cz) }; }
      }
      if (best) return { ...best, nether: true };
    }
    return null;
  }

  locateVillage(x: number, z: number): { x: number; y: number; z: number } | null {
    let best: { x: number; y: number; z: number } | null = null, bd = Infinity;
    for (const v of this.gen.villagesNear(x, z, 2400)) {
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < bd) { bd = d; best = { x: v.x, y: v.y, z: v.z }; }
    }
    return best;
  }

  private doorReader = { getBlock: (x: number, y: number, z: number): number => {
    const v = this.store.getBlock(x, y, z);
    return isDoorBlock(v) ? 0 : v;
  } };

  private setDoor(x: number, y: number, z: number, open: boolean): boolean {
    let v = this.get(x, y, z);
    if (!isDoorBlock(v)) return false;
    if (blockMeta(v) & DOOR_UPPER) { y--; v = this.get(x, y, z); if (!isDoorBlock(v)) return false; }
    if (!!(blockMeta(v) & DOOR_OPEN) === open) return false;
    for (let yy = y; yy <= y + 1; yy++) {
      const dv = this.get(x, yy, z);
      if (isDoorBlock(dv)) this.setBlock(x, yy, z, makeBlock(B.OAK_DOOR, blockMeta(dv) ^ DOOR_OPEN));
    }
    this.emit({ e: 'sound', s: open ? 'door.open' : 'door.close', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    return true;
  }

  private openDoorFor(e: Entity, x: number, y: number, z: number): void {
    for (let yy = y; yy <= y + 1; yy++) {
      if (!isDoorBlock(this.get(x, yy, z))) continue;
      const by = blockMeta(this.get(x, yy, z)) & DOOR_UPPER ? yy - 1 : yy;
      if (this.setDoor(x, by, z, true)) (e.doors ??= []).push([x, by, z, this.tickCount + 30]);
      else if (e.doors) for (const d of e.doors) if (d[0] === x && d[1] === by && d[2] === z) d[3] = this.tickCount + 30;
      return;
    }
  }

  private closeDoorsFor(e: Entity): void {
    e.doors = e.doors!.filter((d) => {
      if (d[3] > this.tickCount) return true;
      if (Math.abs(e.x - d[0] - 0.5) < 1.2 && Math.abs(e.z - d[2] - 0.5) < 1.2) return true;
      this.setDoor(d[0], d[1], d[2], false);
      return false;
    });
  }

  private populateVillages(p: SimPlayer): void {
    if (isNether(p.x)) return;
    for (const v of this.gen.villagesNear(p.x, p.z, 64)) {
      if (!this.store.isLoaded(v.x, v.z)) continue;
      let count = 0;
      for (const e of this.entities.values()) {
        if (e.vid !== v.id) continue;
        count++;
        if (e.bed && Math.hypot(e.x - e.bed[0], e.z - e.bed[1]) < 7 && e.y > v.y + 3) {
          const bx = Math.floor(e.bed[0]), bz = Math.floor(e.bed[1]);
          for (let yy = Math.max(2, v.y - 10); yy < v.y + 14; yy++) if (standable(this.store, bx, yy, bz, true)) { if (yy < e.y - 2) { e.x = e.bed[0]; e.y = yy; e.z = e.bed[1]; e.vx = e.vy = e.vz = 0; } break; }
        }
      }
      const target = Math.min(v.era && v.era !== 'medieval' && v.era !== 'prehistoric' ? 24 : 8, v.homes.length);
      if (count >= target) continue;
      const n = count === 0 ? target : this.rng.chance(0.05) ? 1 : 0;
      for (let i = 0; i < n; i++) {
        const home = v.homes[(count + i) % v.homes.length];
        if (!this.store.isLoaded(home.x, home.z)) continue;
        const sx = home.ix ?? home.x, sz = home.iz ?? home.z;
        if (!this.store.isLoaded(sx, sz)) continue;
        let y = -1;
        for (let yy = Math.max(2, v.y - 10); yy < Math.min(WORLD_HEIGHT - 3, v.y + 14); yy++) {
          if (standable(this.store, sx, yy, sz, true)) { y = yy; break; }
        }
        if (y < 0) continue;
        const e = this.spawnMob('villager', sx + 0.5, y, sz + 0.5);
        e.prof = Math.max(0, PROFESSIONS.indexOf(home.prof));
        e.vid = v.id; e.home = [home.x + 0.5, home.z + 0.5]; e.vc = [v.x + 0.5, v.z + 0.5];
        if (home.ix !== undefined && home.iz !== undefined) { e.bed = [home.ix + 0.5, home.iz + 0.5]; e.work = e.bed; }
        e.vxp = 0; e.uses = []; e.persistent = true;
        const taken = new Set<string>();
        for (const o of this.entities.values()) if (o.job) taken.add(posKey(o.job[0], o.job[1], o.job[2]));
        for (let dy = -2; dy <= 3 && !e.job; dy++) for (let dz = -4; dz <= 4 && !e.job; dz++) for (let dx = -4; dx <= 4 && !e.job; dx++) {
          const jx = sx + dx, jy = y + dy, jz = sz + dz;
          const jp = JOB_SITES[blockId(this.get(jx, jy, jz))];
          if (jp !== undefined && !taken.has(posKey(jx, jy, jz))) { e.job = [jx, jy, jz]; e.prof = jp; }
        }
        e.flags = (e.prof + 1) << 9;
      }
    }
  }

  private scheduleFluidAround(x: number, y: number, z: number): void {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const v = this.get(x + dx, y + dy, z + dz);
      const id = isWaterPlant(blockId(v)) ? B.WATER : blockId(v);
      if (id === B.WATER || id === B.LAVA) this.scheduleFluid(x + dx, y + dy, z + dz, fluidDelay(id));
    }
  }

  scheduleFluid(x: number, y: number, z: number, delay: number): void {
    const k = posKey(x, y, z);
    const due = this.tickCount + delay;
    const cur = this.fluidQueue.get(k);
    if (cur === undefined || cur > due) this.fluidQueue.set(k, due);
  }

  supported(x: number, y: number, z: number, v: number): boolean {
    const d = getBlock(v);
    const id = d.id;
    if (id === B.OAK_DOOR) {
      const m = blockMeta(v);
      if (m & DOOR_UPPER) return isDoorBlock(this.get(x, y - 1, z));
      return isSolid(this.get(x, y - 1, z)) && isDoorBlock(this.get(x, y + 1, z));
    }
    if (id === B.LEVER || isButton(id)) {
      const o = attachOut(blockMeta(v) & 7);
      const [dx, dy, dz] = DIR6[o ^ 1];
      return isSolid(this.get(x + dx, y + dy, z + dz));
    }
    if (isLantern(id)) return blockMeta(v) & LANTERN_HANGING ? isSolid(this.get(x, y + 1, z)) || blockId(this.get(x, y + 1, z)) === CHAIN : isSolid(this.get(x, y - 1, z));
    if (isSignId(id)) return this.signHeld(x, y, z, v);
    if (id === CHAIN) return true;
    if (id === B.TORCH || isTorch(id) || id === CB.SOUL_TORCH) {
      const m = blockMeta(v) & 7;
      if (m === 0) return isSolid(this.get(x, y - 1, z));
      const [dx, dz] = FACING_DIRS[(m - 1) & 3];
      return isSolid(this.get(x + dx, y, z + dz));
    }
    if (id === B.LADDER || id === B.VINE) {
      const [dx, dz] = FACING_DIRS[blockMeta(v) & 3];
      return isSolid(this.get(x + dx, y, z + dz)) || (id === B.VINE && blockId(this.get(x, y + 1, z)) === B.VINE);
    }
    if (id === B.LILY_PAD) return blockId(this.get(x, y - 1, z)) === B.WATER;
    if (id === PB.SHELF_MUSHROOM) { const [dx, dz] = FACING_DIRS[blockMeta(v) & 3]; return isLogLike(this.get(x + dx, y, z + dz)) && blockId(this.get(x + dx, y, z + dz)) !== CHAIN; }
    if (id >= CB.MOSS_BLOCK && id <= CB.COBBLED_DEEPSLATE) {
      if (id === CB.GLOW_LICHEN) { const [dx, dz] = FACING_DIRS[blockMeta(v) & 3]; return isSolid(this.get(x + dx, y, z + dz)); }
      if (id === CB.CAVE_VINES || id === CB.CAVE_VINES_LIT) { const a = this.get(x, y + 1, z), ai = blockId(a); return ai === CB.CAVE_VINES || ai === CB.CAVE_VINES_LIT || isSolid(a); }
      if (isSpike(id)) return isSolid(this.get(x, blockMeta(v) & DRIP_DOWN ? y + 1 : y - 1, z));
      if (id === CB.SMALL_DRIPLEAF && blockMeta(v) & SMALL_UPPER) return blockId(this.get(x, y - 1, z)) === CB.SMALL_DRIPLEAF;
      if (id === CB.BIG_DRIPLEAF || id === CB.BIG_DRIPLEAF_STEM) {
        const b = blockId(this.get(x, y - 1, z)), a = blockId(this.get(x, y + 1, z));
        if (id === CB.BIG_DRIPLEAF_STEM && a !== CB.BIG_DRIPLEAF && a !== CB.BIG_DRIPLEAF_STEM) return false;
        return b === CB.BIG_DRIPLEAF_STEM || b === B.GRASS || b === B.DIRT || b === B.CLAY || b === CB.MOSS_BLOCK || b === CB.ROOTED_DIRT || b === B.MUD || b === B.FARMLAND;
      }
    }
    if (id === CB.CHORUS_PLANT || id === CB.CHORUS_FLOWER) {
      const b = blockId(this.get(x, y - 1, z));
      if (b === CB.CHORUS_PLANT || b === CB.END_STONE) return true;
      for (const [dx, dz] of FACING_DIRS) {
        if (blockId(this.get(x + dx, y, z + dz)) !== CB.CHORUS_PLANT) continue;
        if (id === CB.CHORUS_FLOWER && b === 0) return true;
        const nb = blockId(this.get(x + dx, y - 1, z + dz));
        if (nb === CB.CHORUS_PLANT || nb === CB.END_STONE) return true;
      }
      return false;
    }
    const below = blockId(this.get(x, y - 1, z));
    if (d.needsSupport === 'nylium') { const bv = this.get(x, y - 1, z); return bv === X(XV.CRIMSON_NYLIUM) || bv === X(XV.WARPED_NYLIUM) || bv === X(XV.SOUL_SOIL) || below === B.GRASS || below === B.DIRT || below === B.FARMLAND || below === B.MUD; }
    if (d.needsSupport === 'hang') { const a = this.get(x, y + 1, z); return blockId(a) === id || isSolid(a); }
    if (id === B.TWISTING_VINES && below === id) return true;
    switch (d.needsSupport) {
      case 'soil': return below === B.GRASS || below === B.DIRT || below === B.FARMLAND || below === B.SNOWY_GRASS || below === B.MUD || below === CB.MOSS_BLOCK || below === CB.ROOTED_DIRT || (below === B.CLAY && id >= CB.MOSS_BLOCK) || (id >= B.OAK_SAPLING && id <= B.JUNGLE_SAPLING ? false : below === B.SAND && id === B.DEAD_BUSH);
      case 'sand': return below === B.SAND || below === B.DIRT || below === B.GRASS;
      case 'farmland': return below === B.FARMLAND;
      case 'soulsand': return this.get(x, y - 1, z) === X(XV.SOUL_SAND);
      case 'solid': return isSolid(this.get(x, y - 1, z));
      case 'cactus': {
        if (below !== B.SAND && below !== B.CACTUS) return false;
        for (const [dx, dz] of FACING_DIRS) if (isSolid(this.get(x + dx, y, z + dz))) return false;
        return true;
      }
      case 'water-plant': {
        if (id === B.KELP || id === B.KELP_PLANT) { if (below === B.KELP_PLANT || below === B.KELP) return true; }
        return isSolid(this.get(x, y - 1, z)) && below !== B.ICE && below !== B.PACKED_ICE;
      }
      case 'water-edge': {
        if (below === B.SUGAR_CANE) return true;
        if (below !== B.GRASS && below !== B.DIRT && below !== B.SAND && below !== B.MUD) return false;
        for (const [dx, dz] of FACING_DIRS) if (isWaterLike(this.get(x + dx, y - 1, z + dz))) return true;
        return false;
      }
      default: return true;
    }
  }

  private checkSupport(x: number, y: number, z: number, depth = 0): void {
    if (depth > 64) return;
    const v = this.get(x, y, z);
    const id = blockId(v);
    if (id === 0 || id === B.WATER || id === B.LAVA) return;
    if (this.supported(x, y, z, v)) return;
    if (isSignId(id)) this.dropSign(x, y, z);
    const rest = isWaterPlant(id) ? B.WATER : 0;
    this.store.setBlock(x, y, z, rest);
    this.emit({ e: 'block', x, y, z, v: rest, old: v });
    this.info.changed(x, y, z, v, rest);
    if (this.authoritative) { this.rs.blockChanged(x, y, z, v, rest); this.rs.observe(x, y, z); }
    if (!(isDoorBlock(v) && blockMeta(v) & DOOR_UPPER)) this.spawnDrops(x, y, z, v, null, true);
    this.emit({ e: 'particles', k: 'break', x: x + 0.5, y: y + 0.5, z: z + 0.5, d: v });
    this.checkSupport(x, y + 1, z, depth + 1);
    this.checkSupport(x, y - 1, z, depth + 1);
    this.scheduleFluidAround(x, y, z);
  }

  blockDrops(v: number, stack: ItemStack | null, natural: boolean): ItemStack[] {
    const d = getBlock(v);
    const id = d.id;
    if (isSlabId(id)) return [{ id: slabItem(shapeMatIndex(v)), count: 1 }];
    if (isStairsId(id)) return [{ id: stairsItem(shapeMatIndex(v)), count: 1 }];
    if (!natural && stack?.id === I.SHEARS && (d.render === 'leaves' || id === B.VINE || id === B.SEAGRASS || id === B.TALL_GRASS || id === B.FERN || id === B.DEAD_BUSH || id === NB.COBWEB)) return [{ id, count: 1 }];
    const silk = !natural && lvl(stack, 'silk_touch') > 0;
    if (silk && canHarvest(v, stack) && d.category !== 'hidden' && d.render !== 'crop' && d.render !== 'door' && !d.fluid && getItem(id)) return [{ id, count: 1 }];
    if (!d.drops) return [];
    if (!natural && !canHarvest(v, stack)) return [];
    const fortune = natural ? 0 : lvl(stack, 'fortune');
    if (id === B.WHEAT) {
      const stage = blockMeta(v) & 7;
      if (stage >= 7) return [{ id: I.WHEAT, count: 1 }, { id: I.SEEDS, count: 1 + this.rng.int(3) }];
      return [{ id: I.SEEDS, count: 1 }];
    }
    if (id === B.CARROTS || id === B.POTATOES) {
      const ripe = (blockMeta(v) & 7) >= 7, item = id === B.CARROTS ? I.CARROT : I.POTATO;
      const out: ItemStack[] = [{ id: item, count: ripe ? 2 + this.rng.int(3 + fortune) : 1 }];
      if (ripe && id === B.POTATOES && this.rng.chance(0.02)) out.push({ id: I.BEETROOT_SEEDS, count: 1 });
      return out;
    }
    if (id === B.BEETROOTS) return (blockMeta(v) & 3) >= 3 ? [{ id: I.BEETROOT, count: 1 }, { id: I.BEETROOT_SEEDS, count: 1 + this.rng.int(3) }] : [{ id: I.BEETROOT_SEEDS, count: 1 }];
    if (v === X(XV.GILDED_BLACKSTONE) && this.rng.chance([0.1, 0.14, 0.25, 1][Math.min(3, fortune)])) return [{ id: I.GOLD_NUGGET, count: 2 + this.rng.int(4) }];
    if (id === B.NETHER_WART) return [{ id: I.NETHER_WART, count: (blockMeta(v) & 3) >= 3 ? 2 + this.rng.int(3 + fortune) : 1 }];
    if (id === PB.LEAF_LITTER) return [{ id, count: litterCount(v) }];
    if (id === B.GRAVEL) return [{ id: this.rng.chance([0.1, 1 / 7, 0.25, 1][Math.min(3, fortune)]) ? I.FLINT : B.GRAVEL, count: 1 }];
    const out: ItemStack[] = [];
    for (const dr of d.drops) {
      if (dr.chance !== undefined && this.rng.next() >= dr.chance) continue;
      const itemId = dr.item === 'self' ? id : dr.item;
      const min = dr.min ?? 1, max = dr.max ?? min;
      let count = min + this.rng.int(max - min + 1);
      if (fortune > 0 && d.category === 'ore' && itemId !== id) {
        if (id === B.REDSTONE_ORE || id === B.LAPIS_ORE) count += this.rng.int(fortune + 1);
        else count *= Math.max(0, this.rng.int(fortune + 2) - 1) + 1;
      }
      if (count > 0 && getItem(itemId)) out.push({ id: itemId, count });
    }
    return out;
  }

  private spawnDrops(x: number, y: number, z: number, v: number, stack: ItemStack | null, natural: boolean): void {
    for (const s of this.blockDrops(v, stack, natural)) this.spawnItem(x + 0.5, y + 0.4, z + 0.5, s);
  }

  spawnItem(x: number, y: number, z: number, stack: ItemStack, vx?: number, vy?: number, vz?: number, delay = 10): Entity | null {
    if (!this.authoritative) return null;
    const e: Entity = {
      id: this.allocId(), kind: 'item', type: 'item', x, y, z,
      vx: vx ?? (this.rng.next() - 0.5) * 2.4, vy: vy ?? 3.5, vz: vz ?? (this.rng.next() - 0.5) * 2.4,
      hw: 0.125, h: 0.25, onGround: false, hitH: false, hitCeil: false, yaw: this.rng.next() * 6.28,
      health: 5, maxHealth: 5, hurt: 0, age: 0, fire: 0, flags: 0, item: cloneStack(stack)!, pickupDelay: delay,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    return e;
  }

  getBlockEntity(x: number, y: number, z: number): BlockEntity | undefined {
    return this.blockEntities.get(posKey(x, y, z));
  }

  ensureBlockEntity(x: number, y: number, z: number): BlockEntity | null {
    const k = posKey(x, y, z);
    let be = this.blockEntities.get(k);
    if (be) return be;
    const id = blockId(this.get(x, y, z));
    if (id === B.CHEST || id === B.BARREL || isShulker(id)) be = { type: 'chest', items: new Array(CHEST_SIZE).fill(null) };
    else if (id === B.FURNACE || id === B.FURNACE_LIT || id === B.BLAST_FURNACE || id === B.SMOKER) be = { type: 'furnace', items: new Array(FURNACE_SIZE).fill(null), burn: 0, burnMax: 0, cook: 0, xp: 0 };
    else if (isCampfire(id)) be = { type: 'campfire', items: [null, null, null, null], cook: [0, 0, 0, 0] };
    else if (id === B.HOPPER) be = { type: 'chest', items: new Array(5).fill(null) };
    else if (id === B.DROPPER || id === B.DISPENSER) be = { type: 'chest', items: new Array(9).fill(null) };
    else return null;
    this.blockEntities.set(k, be);
    return be;
  }

  private breaker: SimPlayer | null = null;
  private signIdx = new Map<string, Set<string>>();
  private signLocks = new Map<string, { pid: string; b: boolean; until: number }>();

  private signHeld(x: number, y: number, z: number, v: number): boolean {
    const k = signKind(blockId(v)), m = blockMeta(v);
    const holds = (w: number) => isSolid(w) || isConnecting(blockId(w));
    if (k === 'stand') return holds(this.get(x, y - 1, z));
    if (k === 'wall') { const [dx, dz] = FACING_DIRS[m & 3]; return isSolid(this.get(x + dx, y, z + dz)); }
    if (k === 'hang') { const a = this.get(x, y + 1, z); return holds(a) || blockId(a) === CHAIN; }
    if (k === 'wallhang') {
      for (const r of [1, 3]) {
        const [dx, dz] = FACING_DIRS[(m + r) & 3];
        const w = this.get(x + dx, y, z + dz);
        if (isSolid(w) || (signKind(blockId(w)) === 'wallhang' && ((blockMeta(w) ^ m) & 1) === 0)) return true;
      }
      return false;
    }
    return true;
  }

  private signKey(k: string): string { const [x, , z] = k.split(',').map(Number); return `${Math.floor(x / 16)},${Math.floor(z / 16)}`; }

  reindexSigns(): void {
    this.signIdx.clear();
    for (const [k, be] of this.blockEntities) if (be.type === 'sign') this.noteSign(k);
  }

  private noteSign(k: string): void {
    const c = this.signKey(k);
    let s = this.signIdx.get(c);
    if (!s) this.signIdx.set(c, (s = new Set()));
    s.add(k);
  }

  signsIn(cx: number, cz: number): [number, number, number, SignData][] {
    const s = this.signIdx.get(`${cx},${cz}`);
    if (!s) return [];
    const out: [number, number, number, SignData][] = [];
    for (const k of [...s]) {
      const be = this.blockEntities.get(k);
      if (!be || be.type !== 'sign') { s.delete(k); continue; }
      const [x, y, z] = k.split(',').map(Number);
      out.push([x, y, z, { f: be.f, b: be.b }]);
    }
    return out;
  }

  signAt(x: number, y: number, z: number): SignData | null {
    const be = this.blockEntities.get(posKey(x, y, z));
    return be && be.type === 'sign' ? { f: be.f, b: be.b } : null;
  }

  setSignData(x: number, y: number, z: number, d: SignData | null): void {
    const k = posKey(x, y, z);
    if (!d) { if (this.blockEntities.get(k)?.type === 'sign') this.blockEntities.delete(k); return; }
    this.blockEntities.set(k, { type: 'sign', items: [], f: cleanSide(d.f), b: cleanSide(d.b) });
    this.noteSign(k);
  }

  private signEntity(x: number, y: number, z: number): Extract<BlockEntity, { type: 'sign' }> {
    const k = posKey(x, y, z);
    const be = this.blockEntities.get(k);
    if (be && be.type === 'sign') return be;
    const n = { type: 'sign' as const, items: [], ...blankSign() };
    this.blockEntities.set(k, n);
    this.noteSign(k);
    return n;
  }

  private dropSign(x: number, y: number, z: number): void {
    const k = posKey(x, y, z);
    this.signLocks.delete(k);
    if (this.blockEntities.get(k)?.type !== 'sign') return;
    this.blockEntities.delete(k);
    this.emit({ e: 'sign', x, y, z, d: null });
  }

  private signEditable(p: SimPlayer, x: number, y: number, z: number): boolean {
    if (p.dead || !this.canBuild(p)) return false;
    if (this.game && !this.game.canPlace(p, x, y, z)) return false;
    if (this.crucible.locked(p, x, y, z)) return false;
    const dx = x + 0.5 - p.x, dy = y + 0.5 - (p.y + 1.62), dz = z + 0.5 - p.z;
    return dx * dx + dy * dy + dz * dz <= 64;
  }

  private openSignEditor(p: SimPlayer, x: number, y: number, z: number, back: boolean): void {
    const k = posKey(x, y, z);
    const lock = this.signLocks.get(k);
    if (lock && lock.pid !== p.id && lock.until > this.tickCount && this.players.has(lock.pid)) return;
    this.signLocks.set(k, { pid: p.id, b: back, until: this.tickCount + 6000 });
    this.emit({ e: 'signEdit', p, x, y, z, b: back });
  }

  private useSign(p: SimPlayer, x: number, y: number, z: number, v: number, stack: ItemStack | null): boolean {
    if (!this.signEditable(p, x, y, z)) return true;
    if (!this.authoritative) return true;
    const be = this.signEntity(x, y, z);
    const back = !signFacesFront(signAngle(v), x + 0.5, z + 0.5, p.x, p.z);
    const side = back ? be.b : be.f;
    const dye = stack ? COLORS.findIndex((c) => dyeId(c) === stack.id) : -1;
    if (!sideEmpty(side) && stack && (dye >= 0 || stack.id === I.GLOW_INK_SAC || stack.id === I.INK_SAC)) {
      let snd = '';
      if (dye >= 0 && side.c !== dye) { side.c = dye; snd = 'sign.dye'; }
      else if (stack.id === I.GLOW_INK_SAC && !side.g) { side.g = true; snd = 'sign.glow'; }
      else if (stack.id === I.INK_SAC && side.g) { side.g = false; snd = 'sign.dye'; }
      if (snd) {
        if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
        this.emit({ e: 'sound', s: snd, x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        this.emit({ e: 'sign', x, y, z, d: { f: be.f, b: be.b } });
        return true;
      }
    }
    this.openSignEditor(p, x, y, z, back);
    return true;
  }

  editSign(p: SimPlayer, x: number, y: number, z: number, lines: unknown): boolean {
    const k = posKey(x, y, z);
    const lock = this.signLocks.get(k);
    if (!lock || lock.pid !== p.id) return false;
    this.signLocks.delete(k);
    if (!isSignId(blockId(this.get(x, y, z))) || !this.signEditable(p, x, y, z)) return false;
    const be = this.signEntity(x, y, z);
    const side = lock.b ? be.b : be.f;
    side.t = cleanSide({ t: lines, c: side.c, g: side.g }).t;
    this.emit({ e: 'sign', x, y, z, d: { f: be.f, b: be.b } });
    return true;
  }


  private useCampfire(p: SimPlayer, x: number, y: number, z: number, v: number, stack: ItemStack | null): boolean {
    if (!stack) return false;
    const lit = (blockMeta(v) & CAMPFIRE_LIT) !== 0;
    const tool = stack.id === I.FLINT_AND_STEEL ? 'light' : catOf(stack.id) === 'shovel' ? 'douse' : null;
    if (tool) {
      if ((tool === 'light') === lit || !this.canBuild(p)) return false;
      if (this.authoritative) this.setBlock(x, y, z, makeBlock(blockId(v), lit ? blockMeta(v) & ~CAMPFIRE_LIT : blockMeta(v) | CAMPFIRE_LIT), p.id);
      this.emit({ e: 'sound', s: lit ? 'fire.extinguish' : 'fire.ignite', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
      if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (!campfireResult(stack.id, this.book)) return false;
    if (!this.authoritative) return true;
    const be = this.ensureBlockEntity(x, y, z);
    if (!be || be.type !== 'campfire') return false;
    const slot = be.items.findIndex((s) => !s);
    if (slot < 0) return false;
    be.items[slot] = { id: stack.id, count: 1 }; be.cook[slot] = 0;
    if (p.mode !== 'creative') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    this.activeFurnaces.add(posKey(x, y, z));
    this.emit({ e: 'container', key: posKey(x, y, z) });
    this.emit({ e: 'sound', s: 'block.place', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    return true;
  }

  private tickCampfire(k: string, be: Extract<BlockEntity, { type: 'campfire' }>): void {
    const [x, y, z] = parsePosKey(k);
    const v = this.get(x, y, z);
    if (!isCampfire(blockId(v))) { this.activeFurnaces.delete(k); return; }
    const lit = (blockMeta(v) & CAMPFIRE_LIT) !== 0;
    let any = false, changed = false;
    for (let i = 0; i < be.items.length; i++) {
      const s = be.items[i];
      if (!s) continue;
      any = true;
      if (!lit) { be.cook[i] = Math.max(0, be.cook[i] - 2); continue; }
      if (++be.cook[i] < CAMPFIRE_COOK) continue;
      const out = campfireResult(s.id, this.book);
      be.items[i] = null; be.cook[i] = 0; changed = true;
      if (out) this.spawnItem(x + 0.5, y + 1, z + 0.5, { id: out, count: 1 }, 0, 1.5, 0, 0);
    }
    if (lit && any && this.tickCount % 20 === 0) this.emit({ e: 'particles', k: 'smoke', x: x + 0.5, y: y + 0.8, z: z + 0.5 });
    if (changed) this.emit({ e: 'container', key: k });
    if (!any) this.activeFurnaces.delete(k);
  }

  private useAnchor(p: SimPlayer, x: number, y: number, z: number, v: number, stack: ItemStack | null): boolean {
    const c = blockMeta(v) & 7;
    if (stack?.id === B.GLOWSTONE && c < 4) {
      if (!this.canBuild(p)) return false;
      if (this.authoritative) this.setBlock(x, y, z, makeBlock(CB.RESPAWN_ANCHOR, c + 1), p.id);
      if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
      this.emit({ e: 'sound', s: 'anchor.charge', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
      return true;
    }
    if (c === 0) return false;
    if (!isNether(x)) {
      if (!this.canBuild(p)) return false;
      if (this.authoritative) { this.setBlock(x, y, z, 0, p.id); this.explode(x + 0.5, y + 0.5, z + 0.5, 5, { fire: true, tame: true }); }
      return true;
    }
    if (!this.authoritative) return true;
    const same = p.anchor && p.anchor[0] === x && p.anchor[1] === y && p.anchor[2] === z;
    p.anchor = [x, y, z];
    if (!same) this.emit({ e: 'msg', text: 'Respawn point set.', kind: 'info', to: p.id });
    this.emit({ e: 'sound', s: 'anchor.set', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
    return true;
  }

  private bindCompass(p: SimPlayer, x: number, y: number, z: number, stack: ItemStack): boolean {
    if (!this.authoritative) return true;
    const bound: ItemStack = { id: I.COMPASS, count: 1, lt: [x, y, z] };
    if (stack.count === 1) stack.lt = [x, y, z];
    else { stack.count--; if (giveItem(p.inv, bound) > 0) this.spawnItem(p.x, p.y + 1, p.z, bound); }
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'lodestone.bind', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
    return true;
  }

  private anchorSpot(p: SimPlayer): { x: number; y: number; z: number } | null {
    const a = p.anchor;
    if (!a) return null;
    const [ax, ay, az] = a;
    if (!this.store.isLoaded(ax, az)) return { x: ax + 0.5, y: ay + 1, z: az + 0.5 };
    const v = this.get(ax, ay, az);
    const c = blockId(v) === CB.RESPAWN_ANCHOR ? blockMeta(v) & 7 : 0;
    if (!c) { p.anchor = undefined; this.emit({ e: 'msg', text: blockId(v) === CB.RESPAWN_ANCHOR ? 'Your respawn anchor was out of charges.' : 'Your respawn anchor is missing.', kind: 'info', to: p.id }); return null; }
    this.setBlock(ax, ay, az, makeBlock(CB.RESPAWN_ANCHOR, c - 1));
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) for (const dy of [1, 0, -1]) {
      const sx = ax + dx, sy = ay + dy, sz = az + dz;
      if ((dx || dz || dy > 0) && standable(this.store, sx, sy, sz, true)) return { x: sx + 0.5, y: sy, z: sz + 0.5 };
    }
    return { x: ax + 0.5, y: ay + 1, z: az + 0.5 };
  }

  private sealShulker(x: number, y: number, z: number, oid: number = CB.SHULKER_BOX): void {
    const be = this.blockEntities.get(posKey(x, y, z));
    const kept: (ItemStack | null)[] = [];
    const loose: ItemStack[] = [];
    for (const s of be?.items ?? []) {
      if (s && (isShulker(s.id) || s.box)) { loose.push(s); kept.push(null); } else kept.push(s ? cloneStack(s) : null);
    }
    this.removeBlockEntity(x, y, z, false);
    if (!this.authoritative) return;
    for (const s of loose) this.spawnItem(x + 0.5, y + 0.5, z + 0.5, s);
    const full = kept.some((s) => s);
    if (!full && this.breaker?.mode === 'creative') return;
    const item: ItemStack = { id: oid, count: 1 };
    if (full) { while (kept.length && !kept[kept.length - 1]) kept.pop(); item.box = kept; }
    this.spawnItem(x + 0.5, y + 0.5, z + 0.5, item);
  }

  private removeBlockEntity(x: number, y: number, z: number, drop: boolean): void {
    const k = posKey(x, y, z);
    const be = this.blockEntities.get(k);
    if (!be) return;
    this.blockEntities.delete(k);
    this.activeFurnaces.delete(k);
    if (drop && (be.type === 'chest' || be.type === 'furnace' || be.type === 'campfire')) for (const s of be.items) if (s) this.spawnItem(x + 0.5, y + 0.5, z + 0.5, s);
    for (const p of this.players.values()) {
      if (p.screen.type && p.screen.x === x && p.screen.y === y && p.screen.z === z && p.screen.type !== 'workbench') this.closeScreen(p);
    }
    this.emit({ e: 'container', key: k });
  }

  addGeneratedChest(x: number, y: number, z: number, items: (ItemStack | null)[], type: 'chest' | 'spawner' | 'trial' | 'vault' | 'mob' | 'frame' = 'chest', mob = 'hollowed', face = 0): void {
    if (type === 'frame') { if (this.authoritative) this.spawnFrame(x, y, z, face, false, items[0] ?? null); return; }
    if (type === 'mob') {
      if (!this.authoritative || !MOBS[mob as MobType] || mob === 'riftcore' || mob === 'voidwyrm') return;
      const e = this.spawnMob(mob as MobType, x + 0.5, y, z + 0.5);
      e.persistent = true;
      return;
    }
    const k = posKey(x, y, z);
    if (this.blockEntities.has(k)) return;
    if (type === 'spawner') this.blockEntities.set(k, { type: 'spawner', items: [], mob, delay: 200 });
    else if (type === 'trial') this.blockEntities.set(k, { type: 'trial', items: [], mob, state: 'idle', left: 0, wave: [], until: 0 });
    else if (type === 'vault') this.blockEntities.set(k, { type: 'vault', items: [], opened: [] });
    else this.blockEntities.set(k, { type: 'chest', items: items.map(cloneStack) });
  }

  private tickSpawners(): void {
    if (this.tickCount % 10 !== 0 || !this.authoritative) return;
    for (const [k, be] of this.blockEntities) {
      if (be.type !== 'spawner' && be.type !== 'trial') continue;
      const [x, y, z] = k.split(',').map(Number);
      if (!this.store.isLoaded(x, z)) continue;
      const id = blockId(this.get(x, y, z));
      if ((be.type === 'spawner' && id !== B.SPAWNER) || (be.type === 'trial' && id !== B.TRIAL_SPAWNER)) { this.blockEntities.delete(k); continue; }
      const type = (MOBS[be.mob as MobType] ? be.mob : 'hollowed') as MobType;
      if (be.type === 'spawner') {
        const want = Math.min(255, MOBS[type].code + 1);
        if (blockMeta(this.get(x, y, z)) !== want) this.setBlock(x, y, z, makeBlock(B.SPAWNER, want));
      }
      let near: SimPlayer[] = [];
      for (const p of this.players.values()) {
        if (p.dead) continue;
        if (be.type === 'trial' ? p.mode === 'survival' && Math.abs(p.x - x) < 15 && Math.abs(p.y - y) < 10 && Math.abs(p.z - z) < 15 : Math.hypot(p.x - x - 0.5, p.y - y - 0.5, p.z - z - 0.5) <= 16) near.push(p);
      }
      if (this.difficulty === 'peaceful' && MOBS[type].hostile) near = [];
      const place = (): Entity | null => {
        for (let tries = 0; tries < 8; tries++) {
          const sx = x + this.rng.int(9) - 4, sz = z + this.rng.int(9) - 4, sy = y + this.rng.int(3) - 1;
          if (standable(this.store, sx, sy, sz, MOBS[type].h > 1) && (MOBS[type].hw <= 0.5 || standable(this.store, sx + 1, sy, sz, false)) && (!MOBS[type].hostile || be.type === 'trial' || this.info.blockLight(sx, sy, sz) <= 11)) { const e = this.spawnMob(type, sx + 0.5, sy, sz + 0.5); e.persistent = be.type === 'trial'; this.emit({ e: 'particles', k: 'smoke', x: sx + 0.5, y: sy + 1, z: sz + 0.5 }); return e; }
        }
        return null;
      };
      if (be.type === 'spawner') {
        if (!near.length) continue;
        be.delay -= 10;
        if (be.delay > 0) continue;
        be.delay = 200 + this.rng.int(600);
        let count = 0;
        for (const e of this.entities.values()) if (e.kind === 'mob' && e.type === type && Math.abs(e.x - x) < 9 && Math.abs(e.y - y) < 5 && Math.abs(e.z - z) < 9) count++;
        if (count >= 6) { be.delay = 40; continue; }
        let made = 0;
        for (let i = 0; i < 4 && count + made < 6; i++) if (place()) made++;
        if (!made) be.delay = 20;
        else this.emit({ e: 'particles', k: 'smoke', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
        continue;
      }
      if (be.state === 'cooldown') { if (this.now >= be.until) be.state = 'idle'; continue; }
      if (be.state === 'idle') {
        if (!near.length) continue;
        be.state = 'active'; be.left = 4 + 2 * (near.length - 1); be.wave = [];
        this.emit({ e: 'sound', s: 'mob.hurt', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      }
      be.wave = be.wave.filter((eid) => { const e = this.entities.get(eid); return !!e && e.health > 0; });
      if (be.left > 0 && be.wave.length < 2 && this.tickCount % 40 === 0) { const e = place(); if (e) { be.wave.push(e.id); be.left--; } }
      if (be.left <= 0 && !be.wave.length) {
        be.state = 'cooldown'; be.until = this.now + 30 * 60_000;
        const loot = trialLoot(this.rng);
        for (const st of loot) this.spawnItem(x + 0.5, y + 1.2, z + 0.5, st, (this.rng.next() - 0.5) * 2, 3, (this.rng.next() - 0.5) * 2, 10);
        this.emit({ e: 'sound', s: 'player.levelup', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      }
      if (!near.length && be.state === 'active' && be.wave.length === 0 && be.left > 0) { be.state = 'idle'; }
    }
  }

  openVault(p: SimPlayer, x: number, y: number, z: number): boolean {
    const k = posKey(x, y, z);
    let be = this.blockEntities.get(k);
    if (!be) { this.addGeneratedChest(x, y, z, [], 'vault'); be = this.blockEntities.get(k); }
    if (!be || be.type !== 'vault') return false;
    const held = heldStack(p.inv);
    if (be.opened.includes(p.id)) { this.emit({ e: 'msg', text: 'You have already opened this vault.', kind: 'info', to: p.id }); return true; }
    if (held?.id !== I.TRIAL_KEY) { this.emit({ e: 'msg', text: 'This vault needs a Trial Key. Clear a Trial Cage to get one.', kind: 'info', to: p.id }); return true; }
    consumeHeld(p.inv);
    be.opened.push(p.id);
    for (const st of vaultLoot(this.rng)) this.spawnItem(x + 0.5, y + 1.1, z + 0.5, st, (this.rng.next() - 0.5) * 2, 3, (this.rng.next() - 0.5) * 2, 10);
    this.emit({ e: 'sound', s: 'player.levelup', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'container', key: k });
    return true;
  }

  addPlayer(p: SimPlayer): void {
    this.players.set(p.id, p);
    if (this.game) this.game.onJoin(p); else this.makeSafe(p);
  }

  buy(p: SimPlayer, key: string): void {
    if (!this.game) return;
    const err = this.game.buy(p, String(key).slice(0, 32));
    if (err) this.emit({ e: 'msg', text: err, kind: 'error', to: p.id });
  }

  removePlayer(id: string): void {
    const p = this.players.get(id);
    if (!p) return;
    if (p.riding !== undefined) this.dismount(p);
    if (p.screen.type) this.closeScreen(p);
    else if (p.inv.cursor || p.inv.craft.some(Boolean)) applyInvOp(this.invCtx(p), { t: 'close' });
    this.game?.onLeave(p);
    this.crucible.onLeave(p);
    this.players.delete(id);
  }

  private portalEmpty(v: number): boolean { const id = blockId(v); return id === 0 || id === B.FIRE || id === B.NETHER_PORTAL; }

  portalShape(x: number, y: number, z: number, axis: number): { x: number; y: number; z: number; w: number; h: number } | null {
    const dx = axis === 0 ? 1 : 0, dz = 1 - dx;
    const lim = Math.max(1, y - 21);
    while (y > lim && this.portalEmpty(this.get(x, y - 1, z))) y--;
    const dist = (sx: number, sz: number, sg: number): number => {
      for (let i = 0; i <= 21; i++) {
        const px = sx + dx * sg * i, pz = sz + dz * sg * i;
        const v = this.get(px, y, pz);
        if (!this.portalEmpty(v)) return v === B.OBSIDIAN ? i : 0;
        if (this.get(px, y - 1, pz) !== B.OBSIDIAN) return 0;
      }
      return 0;
    };
    const left = dist(x, z, -1) - 1;
    if (left < 0) return null;
    const bx = x - dx * left, bz = z - dz * left;
    const w = dist(bx, bz, 1);
    if (w < 2 || w > 21) return null;
    let h = 0;
    scan: for (; h < 21; h++) {
      if (this.get(bx - dx, y + h, bz - dz) !== B.OBSIDIAN || this.get(bx + dx * w, y + h, bz + dz * w) !== B.OBSIDIAN) break;
      for (let i = 0; i < w; i++) if (!this.portalEmpty(this.get(bx + dx * i, y + h, bz + dz * i))) break scan;
    }
    if (h < 3) return null;
    for (let i = 0; i < w; i++) if (this.get(bx + dx * i, y + h, bz + dz * i) !== B.OBSIDIAN) return null;
    return { x: bx, y, z: bz, w, h };
  }

  lightPortal(x: number, y: number, z: number): boolean {
    if (isEnd(x)) return false;
    for (const axis of [0, 1]) {
      const sh = this.portalShape(x, y, z, axis);
      if (!sh) continue;
      const dx = axis === 0 ? 1 : 0, dz = 1 - dx;
      for (let h = 0; h < sh.h; h++) for (let i = 0; i < sh.w; i++) this.setBlock(sh.x + dx * i, sh.y + h, sh.z + dz * i, makeBlock(B.NETHER_PORTAL, axis));
      this.blockEntities.set(posKey(sh.x, sh.y, sh.z), { type: 'portal', items: [], axis });
      this.emit({ e: 'container', key: posKey(sh.x, sh.y, sh.z) });
      this.emit({ e: 'sound', s: 'portal.trigger', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      return true;
    }
    return false;
  }

  private checkPortal(x: number, y: number, z: number): void {
    const v = this.get(x, y, z);
    if (blockId(v) !== B.NETHER_PORTAL) return;
    const dx = (blockMeta(v) & 1) === 0 ? 1 : 0, dz = 1 - dx;
    for (const [ax, ay, az] of [[dx, 0, dz], [-dx, 0, -dz], [0, 1, 0], [0, -1, 0]]) {
      if (!this.store.isLoaded(x + ax, z + az)) continue;
      const n = this.get(x + ax, y + ay, z + az);
      if (n !== B.OBSIDIAN && blockId(n) !== B.NETHER_PORTAL) { this.setBlock(x, y, z, 0); return; }
    }
  }

  private tickPortal(p: SimPlayer): void {
    if (p.endTrip) { this.tickEndTrip(p); return; }
    if (p.travel) { this.tickTravel(p); return; }
    const bx = Math.floor(p.x), bz = Math.floor(p.z), by = Math.floor(p.y + 0.1);
    const v0 = this.get(bx, by, bz), v1 = this.get(bx, by + 1, bz);
    if (blockId(v0) === CB.END_PORTAL || blockId(this.get(bx, Math.floor(p.y), bz)) === CB.END_PORTAL) {
      if (!p.portalLock && p.riding === undefined && !p.dead) this.startEndTrip(p);
      return;
    }
    if (blockId(v0) === CB.END_GATEWAY || blockId(v1) === CB.END_GATEWAY) {
      if (!p.portalLock && p.riding === undefined && !p.dead && isEnd(p.x)) this.gatewayJump(p);
      return;
    }
    const pv = blockId(v0) === B.NETHER_PORTAL ? v0 : blockId(v1) === B.NETHER_PORTAL ? v1 : 0;
    if (!pv) { p.portalLock = false; if (p.portalT) p.portalT = Math.max(0, p.portalT - 4); return; }
    if (p.portalLock || p.riding !== undefined || isEnd(p.x)) return;
    p.portalT = (p.portalT ?? 0) + 1;
    if (p.portalT < (p.mode === 'creative' ? 1 : 80)) return;
    const nether = !isNether(p.x);
    const [tx, tz] = nether ? toNether(p.x, p.z) : toOverworld(p.x, p.z);
    const ty = Math.max(nether ? NETHER_LAVA + 4 : 8, Math.min(nether ? NETHER_HEIGHT - 12 : WORLD_HEIGHT - 12, Math.floor(p.y)));
    p.travel = { tx, ty, tz, t: 0, ox: p.x, oy: p.y, oz: p.z, axis: blockMeta(pv) & 1, nether, src: this.portalKeyNear(bx, blockId(v0) === B.NETHER_PORTAL ? by : by + 1, bz) };
    p.portalT = 0; p.portalLock = true;
    if (p.screen.type) this.closeScreen(p);
    this.emit({ e: 'sound', s: 'portal.travel', x: p.x, y: p.y, z: p.z, to: p.id });
    this.emit({ e: 'travel', p, phase: 'start', nether });
    this.movePlayerTo(p, tx + 0.5, ty, tz + 0.5);
  }

  private startEndTrip(p: SimPlayer): void {
    const toEnd = !isEnd(p.x);
    const dest = toEnd ? { x: END_X + END_SPAWN.x, y: END_SPAWN.y, z: END_SPAWN.z } : { x: Math.floor(p.spawn.x), y: Math.floor(p.spawn.y), z: Math.floor(p.spawn.z) };
    if (!toEnd && isEnd(dest.x)) { dest.x = Math.floor(this.spawn.x); dest.y = Math.floor(this.spawn.y); dest.z = Math.floor(this.spawn.z); }
    p.endTrip = { ...dest, t: 0, toEnd };
    p.portalLock = true;
    if (p.screen.type) this.closeScreen(p);
    this.emit({ e: 'sound', s: 'portal.travel', x: p.x, y: p.y, z: p.z, to: p.id });
    this.emit({ e: 'travel', p, phase: 'start', nether: false, end: toEnd });
    this.movePlayerTo(p, dest.x + 0.5, dest.y, dest.z + 0.5);
  }

  private tickEndTrip(p: SimPlayer): void {
    const tr = p.endTrip!;
    tr.t++;
    for (let ox = -16; ox <= 16; ox += 16) for (let oz = -16; oz <= 16; oz += 16) { this.store.ensure?.(tr.x + ox, tr.z + oz); if (!this.store.isLoaded(tr.x + ox, tr.z + oz)) { if (tr.t < 600) { p.vel = undefined; return; } } }
    if (tr.t < 3) return;
    p.endTrip = undefined;
    if (tr.gate) {
      const g = tr.gate;
      if (blockId(this.get(g.x, g.y, g.z)) !== CB.END_GATEWAY) { this.setBlock(g.x, g.y, g.z, makeBlock(CB.END_GATEWAY, 0)); this.setBlock(g.x, g.y - 1, g.z, B.BEDROCK); this.setBlock(g.x, g.y + 1, g.z, B.BEDROCK); }
      this.movePlayerTo(p, tr.x + 0.5, tr.y, tr.z + 0.5);
      this.makeSafe(p);
      this.emit({ e: 'tp', p });
      this.emit({ e: 'sound', s: 'portal.gateway', x: p.x, y: p.y, z: p.z, to: p.id });
      return;
    }
    if (tr.toEnd) {
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
        this.setBlock(tr.x + dx, tr.y - 1, tr.z + dz, B.OBSIDIAN);
        for (let dy = 0; dy < 3; dy++) if (this.get(tr.x + dx, tr.y + dy, tr.z + dz)) this.setBlock(tr.x + dx, tr.y + dy, tr.z + dz, 0);
      }
      this.movePlayerTo(p, tr.x + 0.5, tr.y, tr.z + 0.5);
      p.yaw = Math.PI / 2;
    } else {
      this.movePlayerTo(p, tr.x + 0.5, tr.y, tr.z + 0.5);
      this.makeSafe(p);
      this.emit({ e: 'tp', p });
    }
    p.fireT = Math.min(p.fireT, 0);
    this.emit({ e: 'travel', p, phase: 'end', nether: false, end: tr.toEnd });
    this.emit({ e: 'sound', s: 'portal.travel', x: p.x, y: p.y, z: p.z, to: p.id });
  }

  private endFrameRing(): [number, number][] {
    const out: [number, number][] = [];
    for (let d = -1; d <= 1; d++) out.push([d, -2], [d, 2], [-2, d], [2, d]);
    return out;
  }

  private tryOpenEndPortal(x: number, y: number, z: number): boolean {
    const ring = this.endFrameRing();
    for (const [ox, oz] of ring) {
      const cx = x - ox, cz = z - oz;
      if (!ring.every(([rx, rz]) => { const v = this.get(cx + rx, y, cz + rz); return blockId(v) === CB.END_PORTAL_FRAME && (blockMeta(v) & FRAME_EYE); })) continue;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.setBlock(cx + dx, y, cz + dz, makeBlock(CB.END_PORTAL, 0));
      this.emit({ e: 'sound', s: 'portal.end_open', x: cx + 0.5, y: y + 0.5, z: cz + 0.5 });
      this.emit({ e: 'particles', k: 'portal', x: cx + 0.5, y: y + 1, z: cz + 0.5 });
      return true;
    }
    return false;
  }

  private eggHop(x: number, y: number, z: number): void {
    for (let i = 0; i < 1000; i++) {
      const nx = x + this.rng.int(31) - 15, ny = y + this.rng.int(15) - 7, nz = z + this.rng.int(31) - 15;
      if (ny < 1 || ny >= WORLD_HEIGHT - 1 || !this.store.isLoaded(nx, nz) || this.get(nx, ny, nz) !== 0) continue;
      this.setBlock(x, y, z, 0);
      this.setBlock(nx, ny, nz, makeBlock(CB.DRAGON_EGG, 0));
      this.emit({ e: 'particles', k: 'portal', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      this.emit({ e: 'sound', s: 'pearl.land', x: nx + 0.5, y: ny + 0.5, z: nz + 0.5 });
      return;
    }
  }

  private throwEye(p: SimPlayer, yaw: number, pitch: number): boolean {
    if (this.now < (p.pearlCd ?? 0)) return false;
    const st = heldStack(p.inv);
    if (!st || st.id !== I.EYE_OF_ENDER) return false;
    if (isNether(p.x) || isEnd(p.x)) return false;
    const plan = this.gen.locate('stronghold', p.x, p.z);
    const c = plan ? portalRoomCenter(plan) : null;
    if (!c) return false;
    p.pearlCd = this.now + 600;
    if (p.mode !== 'creative' && --st.count <= 0) p.inv.slots[p.inv.selected] = null;
    const e: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'eye', x: p.x - Math.sin(yaw) * 0.4, y: p.y + 1.6, z: p.z - Math.cos(yaw) * 0.4,
      vx: 0, vy: 0, vz: 0, hw: 0.12, h: 0.24, onGround: false, hitH: false, hitCeil: false, yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
      shooterP: p.id, dmg: 0, tx: c.x + 0.5, tz: c.z + 0.5,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'eye.launch', x: p.x, y: p.y + 1.5, z: p.z });
    return true;
  }

  private tickEye(e: Entity): void {
    e.age++;
    const dx = (e.tx ?? e.x) - e.x, dz = (e.tz ?? e.z) - e.z, d = Math.hypot(dx, dz);
    const far = d > 12;
    const gx = far ? e.x + (dx / d) * 12 : e.tx!, gz = far ? e.z + (dz / d) * 12 : e.tz!;
    const gy = far ? e.y + 8 : e.y - 0.6;
    const hx = gx - e.x, hz = gz - e.z, hd = Math.hypot(hx, hz) || 1;
    const sp = Math.hypot(e.vx, e.vz) * 0.05;
    const target = Math.min(0.5, sp + (0.5 - sp) * 0.0025 * 20) * 20;
    e.vx = (hx / hd) * target; e.vz = (hz / hd) * target;
    e.vy += ((gy > e.y ? 1 : -1) * 3 - e.vy) * 0.15;
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    e.yaw = Math.atan2(-hx, -hz);
    if (e.age % 2 === 0) this.emit({ e: 'particles', k: 'portal', x: e.x, y: e.y, z: e.z });
    if (e.age < 80) return;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    if (this.rng.next() < 0.8) this.spawnItem(e.x, e.y, e.z, { id: I.EYE_OF_ENDER, count: 1 });
    else { this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y, z: e.z }); this.emit({ e: 'sound', s: 'glass.break', x: e.x, y: e.y, z: e.z }); }
  }

  private movePlayerTo(p: SimPlayer, x: number, y: number, z: number): void {
    p.x = x; p.y = y; p.z = z; p.peakY = y; p.vel = undefined;
    this.emit({ e: 'tp', p });
  }

  private nearestPortal(x: number, y: number, z: number, r: number, nether: boolean): { x: number; y: number; z: number; axis: number } | null {
    let best: { x: number; y: number; z: number; axis: number } | null = null, bd = Infinity;
    for (const [k, be] of this.blockEntities) {
      if (be.type !== 'portal') continue;
      const [px, py, pz] = k.split(',').map(Number);
      if (isNether(px) !== nether || Math.abs(px - x) > r || Math.abs(pz - z) > r) continue;
      const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
      if (d < bd) { bd = d; best = { x: px, y: py, z: pz, axis: be.axis }; }
    }
    return best;
  }

  private portalKeyNear(x: number, y: number, z: number): string | undefined {
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const k = posKey(x + dx, y + dy, z + dz);
      if (this.blockEntities.get(k)?.type === 'portal') return k;
    }
    return undefined;
  }

  private tickTravel(p: SimPlayer): void {
    const tr = p.travel!;
    if (++tr.t > 600) { p.travel = undefined; this.movePlayerTo(p, tr.ox, tr.oy, tr.oz); this.emit({ e: 'travel', p, phase: 'end', nether: isNether(tr.ox) }); return; }
    if (!tr.dest) {
      let found = this.nearestPortal(tr.tx, tr.ty, tr.tz, tr.nether ? 16 : 128, tr.nether);
      if (!found && tr.src) {
        const sb = this.blockEntities.get(tr.src);
        const lk = sb?.type === 'portal' ? sb.link : undefined;
        const lb = lk ? this.blockEntities.get(lk) : undefined;
        if (lk && lb?.type === 'portal') { const [lx, ly, lz] = lk.split(',').map(Number); found = { x: lx, y: ly, z: lz, axis: lb.axis }; }
      }
      tr.dest = found ? { ...found, exist: true } : { x: tr.tx, y: tr.ty, z: tr.tz, axis: tr.axis, exist: false };
      if (found) this.movePlayerTo(p, found.x + 0.5, found.y, found.z + 0.5);
    }
    const d = tr.dest;
    const R = d.exist ? 2 : 16;
    for (let ox = -R; ox <= R; ox += R) for (let oz = -R; oz <= R; oz += R) { this.store.ensure?.(d.x + ox, d.z + oz); if (!this.store.isLoaded(d.x + ox, d.z + oz)) return; }
    if (tr.t < 3) return;
    if (d.exist && blockId(this.get(d.x, d.y, d.z)) !== B.NETHER_PORTAL) {
      this.blockEntities.delete(posKey(d.x, d.y, d.z));
      this.emit({ e: 'container', key: posKey(d.x, d.y, d.z) });
      tr.dest = undefined;
      this.movePlayerTo(p, tr.tx + 0.5, tr.ty, tr.tz + 0.5);
      return;
    }
    const at = d.exist ? d : this.makePortal(d.x, d.y, d.z, d.axis, tr.nether);
    if (!d.exist && tr.src) {
      const nk = this.portalKeyNear(at.x, at.y, at.z);
      const sb = this.blockEntities.get(tr.src), nb = nk ? this.blockEntities.get(nk) : undefined;
      if (sb?.type === 'portal' && nb?.type === 'portal' && nk) { sb.link = nk; nb.link = tr.src; this.emit({ e: 'container', key: tr.src }); this.emit({ e: 'container', key: nk }); }
    }
    p.travel = undefined;
    p.portalLock = true;
    p.fireT = Math.min(p.fireT, 0);
    this.movePlayerTo(p, at.x + (at.axis === 0 ? 1 : 0.5), at.y, at.z + (at.axis === 0 ? 0.5 : 1));
    this.emit({ e: 'travel', p, phase: 'end', nether: tr.nether });
    this.emit({ e: 'sound', s: 'portal.travel', x: p.x, y: p.y, z: p.z, to: p.id });
  }

  private entityPortal(e: Entity): void {
    e.portalCd = 300;
    const nether = !isNether(e.x);
    const [tx, tz] = nether ? toNether(e.x, e.z) : toOverworld(e.x, e.z);
    const ty = Math.max(nether ? NETHER_LAVA + 4 : 8, Math.min(nether ? NETHER_HEIGHT - 12 : WORLD_HEIGHT - 12, Math.floor(e.y)));
    for (let ox = -16; ox <= 16; ox += 16) for (let oz = -16; oz <= 16; oz += 16) { this.store.ensure?.(tx + ox, tz + oz); if (!this.store.isLoaded(tx + ox, tz + oz)) return; }
    let at = this.nearestPortal(tx, ty, tz, nether ? 16 : 128, nether);
    if (at && blockId(this.get(at.x, at.y, at.z)) !== B.NETHER_PORTAL) { this.blockEntities.delete(posKey(at.x, at.y, at.z)); at = null; }
    at ??= this.makePortal(tx, ty, tz, blockMeta(this.get(Math.floor(e.x), Math.floor(e.y + 0.1), Math.floor(e.z))) & 1, nether);
    e.x = at.x + (at.axis === 0 ? 1 : 0.5); e.y = at.y; e.z = at.z + (at.axis === 0 ? 0.5 : 1);
    if (e.kind === 'mob') { e.path = null; e.goal = undefined; }
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    this.emit({ e: 'spawn', ent: e });
  }

  makePortal(tx: number, ty: number, tz: number, axis: number, nether: boolean): { x: number; y: number; z: number; axis: number } {
    const lo = nether ? NETHER_LAVA + 2 : 2, hi = nether ? NETHER_HEIGHT - 8 : WORLD_HEIGHT - 8;
    let best: [number, number, number, number] | null = null, bd = Infinity;
    const fits = (x: number, y: number, z: number, a: number): boolean => {
      const dx = a === 0 ? 1 : 0, dz = 1 - dx;
      for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) {
        const px = x + dx * i + dz * j, pz = z + dz * i + dx * j;
        if (!isSolid(this.get(px, y - 1, pz))) return false;
        for (let h = 0; h < 4; h++) if (this.get(px, y + h, pz) !== 0) return false;
      }
      return true;
    };
    for (let ox = -16; ox <= 16; ox++) for (let oz = -16; oz <= 16; oz++) {
      const x = tx + ox, z = tz + oz;
      let air = 0;
      for (let y = hi + 3; y >= lo; y--) {
        const v = this.get(x, y, z);
        if (v === 0) { air++; continue; }
        const run = air;
        air = 0;
        if (run < 4 || !isSolid(v)) continue;
        const d = (ox * ox + oz * oz) * 4 + (y + 1 - ty) ** 2;
        if (d >= bd) continue;
        for (const a of [axis, 1 - axis]) if (fits(x, y + 1, z, a)) { bd = d; best = [x, y + 1, z, a]; break; }
      }
    }
    let [x, y, z, a] = best ?? [tx - 1, Math.max(nether ? 40 : 70, Math.min(hi - 2, ty)), tz, axis];
    const dx = a === 0 ? 1 : 0, dz = 1 - dx;
    if (!best) {
      for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) {
        const px = x + dx * i + dz * j, pz = z + dz * i + dx * j;
        this.setBlock(px, y - 1, pz, B.OBSIDIAN);
        for (let h = 0; h < 4; h++) this.setBlock(px, y + h, pz, 0);
      }
    }
    for (let i = 0; i < 4; i++) for (let h = -1; h <= 3; h++) {
      if (i === 0 || i === 3 || h === -1 || h === 3) this.setBlock(x + dx * i, y + h, z + dz * i, B.OBSIDIAN);
    }
    for (let i = 1; i <= 2; i++) for (let h = 0; h < 3; h++) this.setBlock(x + dx * i, y + h, z + dz * i, makeBlock(B.NETHER_PORTAL, a));
    const k = posKey(x + dx, y, z + dz);
    this.blockEntities.set(k, { type: 'portal', items: [], axis: a });
    this.emit({ e: 'container', key: k });
    return { x: x + dx, y, z: z + dz, axis: a };
  }

  private wearTrail(x: number, y: number, z: number, sprint: boolean): void {
    if (!this.store.isLoaded(x, z)) return;
    const feet = this.get(x, y, z), fid = blockId(feet);
    if (fid === B.SNOW || fid === B.TALL_GRASS || fid === B.FERN || fid === B.DANDELION || fid === B.POPPY || fid === B.OXEYE_DAISY || fid === B.CORNFLOWER) {
      if (this.rng.chance(fid === B.SNOW ? 0.3 : 0.12)) this.setBlock(x, y, z, 0, 'trail');
      return;
    }
    const v = this.get(x, y - 1, z), id = blockId(v), rate = sprint ? 1.6 : 1;
    if (id === B.GRASS || id === B.SNOWY_GRASS) { if (this.rng.chance(0.06 * rate)) this.setBlock(x, y - 1, z, sp(B.DIRT, SPECIES.ACACIA), 'trail'); }
    else if (v === sp(B.DIRT, SPECIES.ACACIA) || id === B.DIRT && v === B.DIRT) { if (this.rng.chance(0.045 * rate)) this.setBlock(x, y - 1, z, makeBlock(DIRT_PATH), 'trail'); }
  }

  makeSafe(p: SimPlayer): void {
    if (!this.store.isLoaded(Math.floor(p.x), Math.floor(p.z))) return;
    let y = Math.max(1, Math.floor(p.y));
    for (let i = 0; i < WORLD_HEIGHT; i++) {
      if (!boxCollides(this.store, p.x - PLAYER_HW, y, p.z - PLAYER_HW, p.x + PLAYER_HW, y + PLAYER_H, p.z + PLAYER_HW)) break;
      y++;
    }
    if (y !== Math.floor(p.y)) { p.y = y; p.peakY = y; this.emit({ e: 'tp', p }); }
  }

  reach(p: SimPlayer): number { return (p.mode === 'creative' ? REACH_CREATIVE : REACH_SURVIVAL) + (this.breach ? BREACH_BLOCK_BONUS : 0); }

  hitBonus(): number { return this.breach ? BREACH_HIT_BONUS : 0; }

  private inReach(p: SimPlayer, x: number, y: number, z: number, extra = 1.2): boolean {
    const ex = p.x, ey = p.y + 1.62, ez = p.z;
    const dx = x + 0.5 - ex, dy = y + 0.5 - ey, dz = z + 0.5 - ez;
    return dx * dx + dy * dy + dz * dz <= (this.reach(p) + extra) ** 2;
  }

  wardLog: WardFlag[] = [];

  readonly claims = new ClaimBook();

  get charter(): Charter { return validCharter(this.settings.charter); }

  get breach(): boolean { return this.charter === 'breach'; }

  get haven(): boolean { return this.charter === 'haven'; }

  claimLimit(p: SimPlayer): number { return p.op ? Infinity : Math.max(0, this.settings.claimLimit ?? CLAIM_LIMIT_DEFAULT); }

  guarded(p: SimPlayer, x: number, z: number): boolean {
    if (!this.haven || p.op || this.claims.allows(p.id, x, z)) return false;
    if (this.now - (p.claimDenyAt ?? -1e9) > 1500) {
      p.claimDenyAt = this.now;
      const o = this.claims.ownerAt(x, z);
      this.emit({ e: 'msg', text: `This land belongs to ${o?.name ?? 'someone else'}. Ask them to /trust you.`, kind: 'error', to: p.id });
    }
    return true;
  }

  havenSafe(x: number, z: number): boolean { return this.haven && this.claims.ownerAt(x, z) !== null; }


  get wardCfg(): WardCfg { return sanitizeWard(this.settings.anticheat); }

  wardOn(p: SimPlayer): boolean {
    const c = this.wardCfg;
    return this.validateMoves && c.on && !(c.exemptOps && p.op) && p.mode !== 'creative' && !p.vanished && !p.dead;
  }

  wardReset(p: SimPlayer, graceMs: number): void {
    const s = (p.ward ??= newWardState(this.now));
    s.grace = Math.max(s.grace, this.now + graceMs);
    s.win.length = 0; s.yHist.length = 0; s.phase = 0;
    s.airAt = this.now; s.airY = p.y; s.airMaxY = p.y;
    s.safe = { x: p.x, y: p.y, z: p.z };
  }

  wardKnock(p: SimPlayer, ms = 1500): void { if (p.ward) p.ward.knock = Math.max(p.ward.knock, this.now + ms); }

  wardFlag(p: SimPlayer, check: Check, amount: number, info: string): void {
    if (!this.wardOn(p)) return;
    const s = (p.ward ??= newWardState(this.now));
    wardDecay(s, this.now);
    s.vl[check] = (s.vl[check] ?? 0) + amount;
    const vl = totalVl(s);
    this.wardLog.push({ t: Date.now(), id: p.id, name: p.name, check, vl: Math.round(vl), info });
    if (this.wardLog.length > 400) this.wardLog.splice(0, this.wardLog.length - 400);
    const cfg = this.wardCfg;
    if (cfg.alerts && vl >= 8 && this.now - s.alertAt > 10000) {
      s.alertAt = this.now;
      for (const o of this.players.values()) if (o.op && o !== p) this.emit({ e: 'msg', text: `[Warden] ${p.name} failed ${CHECK_NAMES[check]} (VL ${Math.round(vl)}): ${info}`, kind: 'error', to: o.id });
    }
    if (cfg.kick > 0 && vl >= cfg.kick) {
      const prev = this.wardKicks.get(p.id);
      const repeat = prev && Date.now() - prev.t < 1800000 ? prev.n : 0;
      this.wardKicks.set(p.id, { n: repeat + 1, t: Date.now() });
      s.vl = {};
      const ban = repeat >= 1 ? Math.min(60, 5 * 2 ** (repeat - 1)) * 60000 : 0;
      this.wardLog.push({ t: Date.now(), id: p.id, name: p.name, check, vl: Math.round(vl), info: ban ? `kicked and barred for ${ban / 60000} minutes` : 'kicked' });
      for (const o of this.players.values()) if (o !== p) this.emit({ e: 'msg', text: `[Warden] ${p.name} was removed for ${CHECK_NAMES[check]}.`, kind: 'info', to: o.id });
      this.emit({ e: 'kick', p, reason: `Removed by the Warden anticheat for ${CHECK_NAMES[check]}.${ban ? ` You can rejoin in ${ban / 60000} minutes.` : ''}`, banMs: ban });
    }
  }

  private wardKicks = new Map<string, { n: number; t: number }>();

  wardNow(p: SimPlayer): number { return p.ward?.clk ? p.ward.clk.mt : this.now; }

  private wardQuiet = false;

  private wardSetback(p: SimPlayer): void {
    const s = p.ward;
    if (s?.safe) { p.x = s.safe.x; p.y = s.safe.y; p.z = s.safe.z; p.vref = undefined; p.peakY = p.y; }
    if (s) s.pin = { x: p.x, y: p.y, z: p.z, until: this.now + 3000, sent: this.now };
    this.wardQuiet = true;
    try { this.emit({ e: 'tp', p }); } finally { this.wardQuiet = false; }
  }

  private wardSupport(x: number, y: number, z: number, flags: number, ox = x, oz = z): 'ground' | 'fluid' | 'climb' | null {
    if (flags & (MF.WATER | MF.LAVA)) return 'fluid';
    const r = { getBlock: (bx: number, by: number, bz: number) => this.get(bx, by, bz) };
    const hw = 0.3;
    for (let bx = Math.floor(x - hw - 0.05); bx <= Math.floor(x + hw + 0.05); bx++) for (let bz = Math.floor(z - hw - 0.05); bz <= Math.floor(z + hw + 0.05); bz++) for (let by = Math.floor(y - 0.6); by <= Math.floor(y + 1.8); by++) {
      const v = this.get(bx, by, bz), id = blockId(v);
      if (id === B.WATER || id === B.LAVA || isWaterPlant(id)) return 'fluid';
      if (getBlock(v).climbable || id === B.LADDER || id === B.VINE || id === NB.COBWEB || id === B.HONEY_BLOCK || id === B.WEEPING_VINES || id === B.TWISTING_VINES) return 'climb';
    }
    if (boxCollides(r, Math.min(x, ox) - hw - 0.04, y - 0.35, Math.min(z, oz) - hw - 0.04, Math.max(x, ox) + hw + 0.04, y + 0.02, Math.max(z, oz) + hw + 0.04)) return 'ground';
    return null;
  }

  private wardMove(p: SimPlayer, x: number, y: number, z: number, flags: number, ct?: number): { ok: boolean; flags: number } {
    if (!this.wardOn(p)) { if (p.ward) this.wardReset(p, 0); return { ok: true, flags }; }
    const s = (p.ward ??= newWardState(this.now));
    const now = this.now, L = LEVEL[this.wardCfg.level];
    wardDecay(s, now);
    const clock = wardClock(s, now, ct), mt = clock.mt;
    if (!s.clk) { if (s.lastAt !== undefined && now - s.lastAt > 300) s.lagAt = now; s.lastAt = now; }
    if (clock.ahead > 2500 && s.clk) { s.clk.anchor = s.clk.base; s.clk.anchorAt = now; this.wardFlag(p, 'speed', 3, `game clock ran ${(clock.ahead / 1000).toFixed(1)}s ahead of real time`); }
    if (s.pin) {
      if (now < s.pin.until && Math.hypot(x - s.pin.x, y - s.pin.y, z - s.pin.z) > 1.5) {
        if (now - s.pin.sent > 700) { s.pin.sent = now; const keep = { x: p.x, y: p.y, z: p.z }; p.x = s.pin.x; p.y = s.pin.y; p.z = s.pin.z; this.wardQuiet = true; try { this.emit({ e: 'tp', p }); } finally { this.wardQuiet = false; } p.x = keep.x; p.y = keep.y; p.z = keep.z; }
        return { ok: false, flags };
      }
      s.pin = undefined;
    }
    if (!this.store.isLoaded(Math.floor(x), Math.floor(z)) || !this.store.isLoaded(Math.floor(p.x), Math.floor(p.z))) { this.wardReset(p, 500); return { ok: true, flags }; }
    const free = (flags & (MF.GLIDE | MF.FLY | MF.RIDE | MF.LEVITATE)) !== 0 || p.riding !== undefined || (p.levT ?? 0) >= this.tickCount;
    if (free || p.flags & MF.GLIDE) s.knock = Math.max(s.knock, now + 2500);
    const grace = now < s.grace;
    const support = this.wardSupport(x, y, z, flags, p.x, p.z);
    const under = this.get(Math.floor(x), Math.floor(y - 0.6), Math.floor(z)), uid = blockId(under), ukey = getBlock(under).key;
    if (uid === B.ICE || /ice/.test(ukey)) s.ice = now + 2500;
    if (uid === B.SLIME_BLOCK || /_bed$/.test(ukey) || uid === B.HONEY_BLOCK) s.slime = now + 3000;
    const h = flags & MF.PRONE ? 0.6 : flags & MF.CROUCH ? 1.5 : 1.8;
    const r = { getBlock: (bx: number, by: number, bz: number) => this.get(bx, by, bz) };
    if (!grace && !free) {
      const len = Math.hypot(x - p.x, y - p.y, z - p.z), n = Math.min(40, Math.ceil(len / 0.25));
      for (let k = 1; k < n; k++) {
        const f = k / n, sx = p.x + (x - p.x) * f, sy = p.y + (y - p.y) * f, sz = p.z + (z - p.z) * f;
        if (boxCollides(r, sx - 0.1, sy + 0.3, sz - 0.1, sx + 0.1, sy + Math.min(h, 1.5) - 0.3, sz + 0.1)) { this.wardFlag(p, 'phase', 2, 'passed through solid blocks'); this.wardSetback(p); return { ok: false, flags }; }
      }
    }
    if (!grace && !free && boxCollides(r, x - 0.2, y + 0.2, z - 0.2, x + 0.2, y + h - 0.25, z + 0.2) && Math.hypot(x - p.x, z - p.z) + Math.abs(y - p.y) > 0.05) {
      if (++s.phase >= 3) { s.phase = 0; this.wardFlag(p, 'phase', 3, 'moved inside solid blocks'); this.wardSetback(p); return { ok: false, flags }; }
    } else s.phase = 0;
    const ws = windowSpeed(s, mt, x, z);
    if (!s.clk && legacyRate(s, now)) this.wardFlag(p, 'speed', 1, 'sent moves faster than the game does');
    if (this.breach) {
      if (!grace && ws.span >= 0.5 && ws.speed > BREACH_SPEED_CAP) { this.wardFlag(p, 'speed', 2, `${ws.speed.toFixed(1)} m/s (Breach cap ${BREACH_SPEED_CAP})`); this.wardSetback(p); this.wardReset(p, 300); return { ok: false, flags }; }
      if (support === 'ground' && !grace && s.phase === 0 && !(flags & MF.PRONE)) s.safe = { x, y, z };
      return { ok: true, flags };
    }
    if (!grace && !free && now > s.knock && ws.span >= 0.5) {
      const soul = isSoulSand(under) || under === X(XV.SOUL_SOIL);
      const budget = speedBudget({ water: support === 'fluid', ice: now < s.ice, soul, crouch: (flags & MF.CROUCH) !== 0 }) * L.speed;
      if (ws.speed > budget) {
        this.wardFlag(p, 'speed', Math.min(8, 1 + Math.round((ws.speed / budget - 1) * 10)), `${ws.speed.toFixed(1)} m/s (limit ${budget.toFixed(1)})`);
        if (ws.speed > budget * 1.2) { this.wardSetback(p); this.wardReset(p, 300); return { ok: false, flags }; }
      }
    }
    if (support || free || grace) {
      s.airAt = mt; s.airY = y; s.airMaxY = y; s.yHist.length = 0;
      if (support === 'ground' && !free && !grace && !(flags & MF.PRONE) && s.phase === 0) s.safe = { x, y, z };
    } else {
      s.airMaxY = Math.max(s.airMaxY, y);
      if (now <= s.knock) { s.airY = s.airMaxY; s.airAt = mt; }
      s.yHist.push({ t: mt, y });
      while (s.yHist.length > 2 && mt - s.yHist[0].t > 1200) s.yHist.shift();
      const air = (mt - s.airAt) / 1000, rise = s.airMaxY - s.airY;
      const maxRise = now < s.slime ? 14 : L.air + 0.1;
      if (now > s.knock && rise > maxRise) { this.wardFlag(p, 'fly', 4, `rose ${rise.toFixed(1)} blocks without support`); this.wardSetback(p); this.wardReset(p, 300); return { ok: false, flags }; }
      const span = s.yHist.length > 1 ? (s.yHist[s.yHist.length - 1].t - s.yHist[0].t) / 1000 : 0;
      if (now > s.knock && now > s.slime && air > 2 && span >= 0.9 && s.yHist[0].y - y < 0.5 && (s.clk || now - (s.lagAt ?? -1e9) > 2500)) { this.wardFlag(p, 'fly', 4, `hovered for ${air.toFixed(1)}s`); this.wardSetback(p); this.wardReset(p, 300); return { ok: false, flags }; }
    }
    if (flags & MF.GROUND && !support && !free && !grace) {
      flags &= ~MF.GROUND;
      if (now - (s.nofallAt ?? 0) > 1000) { s.nofallAt = now; this.wardFlag(p, 'nofall', 1, 'claimed to be on the ground in mid-air'); }
    }
    return { ok: true, flags };
  }

  private wardHit(p: SimPlayer, target: string, dx: number, dy: number, dz: number, range: number, th: number): boolean {
    if (!this.wardOn(p)) return true;
    const s = (p.ward ??= newWardState(this.now)), L = LEVEL[this.wardCfg.level];
    const dist = Math.hypot(dx, dy, dz);
    if (this.breach) {
      if (dist > range + this.hitBonus() + 0.5) { this.wardFlag(p, 'reach', 1, `hit from ${dist.toFixed(2)} blocks (Breach cap ${(range + this.hitBonus()).toFixed(1)})`); return false; }
      const c = clickRate(s, this.wardNow(p), target);
      return c.cps <= BREACH_CPS_CAP;
    }
    const ang = Math.min(aimAngle(p.yaw, p.pitch, dx, dy, dz), aimAngle(p.yaw, p.pitch, dx, dy + th * 0.45, dz), aimAngle(p.yaw, p.pitch, dx, dy - th * 0.45, dz));
    if (dist > 1.2 && ang > L.aim) { this.wardFlag(p, 'aim', 2, `hit a target ${Math.round(ang)} degrees off their view`); return false; }
    if (dist > range + L.reach) this.wardFlag(p, 'reach', 2, `hit from ${dist.toFixed(2)} blocks (limit ${range.toFixed(1)})`);
    const c = clickRate(s, this.wardNow(p), target);
    if (c.cps > L.cps) { this.wardFlag(p, 'clicks', 1, `${c.cps} hits per second`); return false; }
    if (c.distinct >= 3) { this.wardFlag(p, 'multiaura', 3, `hit ${c.distinct} targets within 150 ms`); return false; }
    return true;
  }

  pvpOk(a: SimPlayer, t: SimPlayer): boolean {
    const c = this.crucible.pvp(a, t);
    if (c !== null) return c;
    if (this.haven) return false;
    return (this.settings.pvp || this.breach) && (!this.game || this.game.canHurtPlayer(a, t));
  }

  canBuild(p: SimPlayer): boolean {
    return !p.dead && (p.op || this.settings.guestsBuild);
  }

  move(p: SimPlayer, x: number, y: number, z: number, yaw: number, pitch: number, flags: number, ct?: number): boolean {
    if (p.dead) return false;
    if (![x, y, z, yaw, pitch].every(Number.isFinite)) return false;
    if (p.riding !== undefined) {
      const cart = this.entities.get(p.riding);
      p.yaw = yaw; p.pitch = pitch; p.lastMove = this.now;
      p.flags = flags | MF.RIDE;
      if (!cart || flags & MF.CROUCH) { this.dismount(p); return true; }
      p.vel = { x: cart.vx, y: cart.vy, z: cart.vz };
      p.speed = Math.hypot(cart.vx, cart.vz);
      p.x = cart.x; p.y = cart.y + rideOffset(cart); p.z = cart.z; p.peakY = p.y;
      return true;
    }
    if (this.validateMoves && !p.bot && p.mode !== 'creative' && !this.breach) flags &= ~MF.FLY;
    if (this.validateMoves && !p.bot) {
      const dtMs = Math.max(50, this.now - p.lastMove);
      const dist = Math.hypot(x - p.x, z - p.z);
      const glide = !!(flags & MF.GLIDE) && this.wearsElytra(p);
      const launched = (p.launchT ?? 0) > this.now;
      const free = this.breach && p.mode !== 'creative';
      const maxH = (glide ? 100 : p.mode === 'creative' && flags & MF.FLY ? 32 : launched ? 40 : free ? BREACH_SPEED_CAP + 4 : 13) * (dtMs / 1000) + 1.5;
      const maxUp = (glide ? 60 : p.mode === 'creative' ? 32 : launched ? 50 : free ? BREACH_RISE_CAP + 2 : 14) * (dtMs / 1000) + 1.6;
      if (dist > maxH || y - p.y > maxUp || y < -64 || y > WORLD_HEIGHT + 64) {
        this.emit({ e: 'tp', p });
        return false;
      }
    }
    if (this.authoritative && !p.bot && this.borderW > 0 && insideBorder(p.x, p.z, this.borderW) && !insideBorder(x, z, this.borderW, -0.5)) {
      this.emit({ e: 'tp', p });
      return false;
    }
    if (this.validateMoves && !p.bot) {
      const w = this.wardMove(p, x, y, z, flags, ct);
      if (!w.ok) return false;
      flags = w.flags;
    }
    if (this.authoritative && !p.bot && flags & MF.GROUND && !(flags & MF.FLY) && p.mode !== 'creative' && this.settings.wornTrails !== false && (Math.floor(x) !== Math.floor(p.x) || Math.floor(z) !== Math.floor(p.z))) this.wearTrail(Math.floor(x), Math.floor(y), Math.floor(z), !!(flags & MF.SPRINT));
    const horiz = Math.hypot(x - p.x, z - p.z);
    const oy = p.y, mdt = Math.max(50, this.now - p.lastMove), mdx = x - p.x, mdz = z - p.z;
    this.trackVelocity(p, x, y, z);
    p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.pitch = pitch;
    p.lastMove = this.now;
    if (this.haven && this.authoritative && !p.bot) {
      const o = this.claims.ownerAt(x, z), k = o?.id ?? '';
      if (k !== (p.claimHere ?? '')) {
        p.claimHere = k;
        if (this.now - (p.claimNoteAt ?? -1e9) > 4000) { p.claimNoteAt = this.now; this.emit({ e: 'msg', text: o ? (o.id === p.id ? 'Entering your land.' : `Entering ${o.name}'s land.`) : 'Entering the wilderness.', kind: 'info', to: p.id }); }
      }
    }
    const prevFlags = p.flags;
    if (flags & MF.BLOCK && !(prevFlags & MF.BLOCK)) p.blockAt = this.now;
    if (flags & MF.BLOCK && !this.holdsShield(p)) flags &= ~MF.BLOCK;
    if (flags & MF.GLIDE && !this.wearsElytra(p)) flags &= ~MF.GLIDE;
    if (flags & MF.LEVITATE && (p.levT ?? 0) < this.tickCount) flags &= ~MF.LEVITATE;
    p.flags = flags;
    if (flags & MF.GLIDE && p.mode === 'survival' && this.now - (p.glideWear ?? 0) >= 1000) {
      p.glideWear = this.now;
      const el = p.inv.armor[1];
      const ub = el?.en?.unbreaking ?? 0;
      if (el && el.id === I.ELYTRA && (ub === 0 || this.rng.int(ub + 1) === 0)) { el.dmg = Math.min(maxDurability(I.ELYTRA) - 1, (el.dmg ?? 0) + 1); this.emit({ e: 'inv', p }); }
    }
    const boots = p.inv.armor[3];
    if (boots?.en?.soul_speed && p.mode === 'survival' && flags & MF.GROUND && horiz > 0.02) {
      const ub = this.get(Math.floor(x), Math.floor(y - 0.2), Math.floor(z));
      if ((isSoulSand(ub) || ub === X(XV.SOUL_SOIL)) && this.rng.next() < 1 - Math.pow(0.96, mdt / 50)) {
        boots.dmg = (boots.dmg ?? 0) + 1;
        if (boots.dmg >= maxDurability(boots.id)) { p.inv.armor[3] = null; this.emit({ e: 'sound', s: 'item.break', x: p.x, y: p.y, z: p.z }); }
        this.emit({ e: 'inv', p });
      }
    }
    const wasGliding = (prevFlags & MF.GLIDE) !== 0, gliding = (flags & MF.GLIDE) !== 0;
    if (gliding || wasGliding) {
      const ticks = mdt / 50, h = horiz / ticks;
      if (p.glideH !== undefined && p.glideDir && p.mode === 'survival') {
        const hurt = (p.glideH - h) * 10 - 3;
        const ax = x + p.glideDir[0] * 0.45, az = z + p.glideDir[1] * 0.45;
        if (hurt > 0 && (isSolid(this.get(Math.floor(ax), Math.floor(y + 0.2), Math.floor(az))) || isSolid(this.get(Math.floor(ax), Math.floor(y + 1.4), Math.floor(az))))) this.damage(p, hurt, 'kinetic', p.x, p.z, false);
      }
      p.glideH = gliding ? h : undefined;
      if (gliding && horiz > 0.01) p.glideDir = [mdx / horiz, mdz / horiz];
    } else p.glideH = undefined;
    if (p.mode === 'survival' && this.difficulty !== 'peaceful') {
      if (flags & MF.SPRINT) p.exh += horiz * 0.1;
      else if (flags & MF.WATER) p.exh += horiz * 0.01;
      if (flags & MF.JUMP && !(prevFlags & MF.JUMP)) p.exh += flags & MF.SPRINT ? 0.2 : 0.05;
    }
    const onSlime = !(flags & MF.CROUCH) && blockId(this.get(Math.floor(x), Math.floor(y - 0.6), Math.floor(z))) === B.SLIME_BLOCK;
    const safe = flags & (MF.WATER | MF.LADDER | MF.FLY | MF.LEVITATE) || p.mode === 'creative' || onSlime;
    if (safe) { p.peakY = y; p.windY = undefined; }
    else if (flags & MF.GROUND) {
      const under = blockId(this.get(Math.floor(x), Math.floor(y - 0.2), Math.floor(z)));
      let fall = p.peakY - y;
      if (p.windY !== undefined) { fall = Math.min(fall, Math.max(0, p.windY - y)); p.windY = undefined; }
      if (under === B.SLIME_BLOCK && !(flags & MF.CROUCH)) fall = 0;
      if (under === B.HONEY_BLOCK) fall = 3 + (fall - 3) * 0.2;
      const uv = this.get(Math.floor(x), Math.floor(y - 0.2), Math.floor(z));
      if (isSpike(under) && !(blockMeta(uv) & DRIP_DOWN) && (blockMeta(uv) & 7) <= 1 && fall > 1) this.damage(p, Math.max(1, Math.ceil((fall - 2) * 2)), 'stalagmite', p.x, p.z, false);
      else if (fall > 3.0001) this.damage(p, Math.ceil(fall - 3), 'fall', p.x, p.z, false);
      p.peakY = y;
    } else p.peakY = Math.max(p.peakY, y);
    if (flags & MF.GLIDE && (y - oy) / (mdt / 50) > -0.5) p.peakY = y + 1;
    if (p.screen.type && p.screen.y >= 0 && !this.inReach(p, p.screen.x, p.screen.y, p.screen.z, 3)) this.closeScreen(p);
    if (p.screen.type === 'chest' && p.screen.y === -64 && p.screen.x >= CARGO_X) { const c = this.entities.get(p.screen.x - CARGO_X); if (!c || Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) > 8) this.closeScreen(p); }
    if (this.authoritative && flags & MF.GROUND && !(flags & (MF.CROUCH | MF.FLY))) {
      p.stepAcc = (p.stepAcc ?? 0) + horiz;
      if (p.stepAcc > 1.4) { p.stepAcc = 0; this.vibrate(Math.floor(x), Math.floor(y), Math.floor(z), p.id); }
      const fv = this.get(Math.floor(x), Math.floor(y - 0.1), Math.floor(z));
      if (blockId(fv) === CB.SCULK_SHRIEKER) this.shriek(Math.floor(x), Math.floor(y - 0.1), Math.floor(z), p);
      else if (blockId(fv) === CB.BIG_DRIPLEAF) this.tiltDripleaf(Math.floor(x), Math.floor(y - 0.1), Math.floor(z));
    }
    return true;
  }

  private sculkTimers: { x: number; y: number; z: number; t: number; k: 'shriek' | 'leaf'; pid?: string }[] = [];

  vibrate(x: number, y: number, z: number, pid: string | null): void {
    const hit = this.rs.vibrate(x, y, z);
    if (!pid || !hit.length) return;
    const p = this.players.get(pid);
    if (!p) return;
    for (const [sx, sy, sz] of hit) for (const [kx, ky, kz] of this.rs.sculkNear(sx, sy, sz, 8, CB.SCULK_SHRIEKER)) this.shriek(kx, ky, kz, p);
  }

  private shriek(x: number, y: number, z: number, p: SimPlayer): void {
    const v = this.get(x, y, z);
    if (blockId(v) !== CB.SCULK_SHRIEKER || blockMeta(v) & SHRIEK_ON || p.mode !== 'survival' || (p.shriekCd ?? 0) > this.tickCount) return;
    p.shriekCd = this.tickCount + 200;
    this.setBlock(x, y, z, makeBlock(CB.SCULK_SHRIEKER, blockMeta(v) | SHRIEK_ON));
    this.emit({ e: 'sound', s: 'sculk.shriek', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    this.emit({ e: 'particles', k: 'shriek', x: x + 0.5, y: y + 0.6, z: z + 0.5 });
    this.sculkTimers.push({ x, y, z, t: this.tickCount + 90, k: 'shriek', pid: p.id });
  }

  private tiltDripleaf(x: number, y: number, z: number): void {
    const v = this.get(x, y, z), m = blockMeta(v);
    if ((m >> DL_TILT_SHIFT) & 3 || this.rs.hasNeighborSignal(x, y, z)) return;
    this.setBlock(x, y, z, makeBlock(CB.BIG_DRIPLEAF, (m & 3) | (1 << DL_TILT_SHIFT)));
    this.sculkTimers.push({ x, y, z, t: this.tickCount + 10, k: 'leaf' });
  }

  private tickSculk(): void {
    if (!this.sculkTimers.length) return;
    const due = this.sculkTimers.filter((t) => t.t <= this.tickCount);
    if (!due.length) return;
    this.sculkTimers = this.sculkTimers.filter((t) => t.t > this.tickCount);
    for (const t of due) {
      const v = this.get(t.x, t.y, t.z), m = blockMeta(v);
      if (t.k === 'leaf') {
        if (blockId(v) !== CB.BIG_DRIPLEAF) continue;
        const tilt = (m >> DL_TILT_SHIFT) & 3, next = tilt === 3 ? 0 : tilt + 1;
        this.setBlock(t.x, t.y, t.z, makeBlock(CB.BIG_DRIPLEAF, (m & 3) | (next << DL_TILT_SHIFT)));
        if (next === 2) this.emit({ e: 'sound', s: 'dripleaf.tilt', x: t.x + 0.5, y: t.y + 0.5, z: t.z + 0.5 });
        if (next) this.sculkTimers.push({ ...t, t: this.tickCount + (next === 3 ? 100 : 10) });
        continue;
      }
      if (blockId(v) !== CB.SCULK_SHRIEKER) continue;
      this.setBlock(t.x, t.y, t.z, makeBlock(CB.SCULK_SHRIEKER, m & ~SHRIEK_ON));
      if (!(m & SHRIEK_SUMMON)) continue;
      const src = t.pid ? this.players.get(t.pid) : undefined;
      if (src) { src.warn = Math.min(4, (src.warn ?? 0) + 1); src.warnT = this.tickCount + 12000; }
      for (const o of this.players.values()) {
        if (o.dead || o.mode !== 'survival') continue;
        if ((o.x - t.x) ** 2 + (o.y - t.y) ** 2 + (o.z - t.z) ** 2 > 40 * 40) continue;
        this.emit({ e: 'dark', p: o, t: 240 });
      }
      if (src && (src.warn ?? 0) >= 4) this.emit({ e: 'msg', text: 'Something stirs far below...', kind: 'info', to: src.id });
    }
  }

  private catalystBloom(x: number, y: number, z: number, xp: number): void {
    if (!this.authoritative || xp <= 0) return;
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    let found = false;
    for (let dy = -8; dy <= 8 && !found; dy++) for (let dz = -8; dz <= 8 && !found; dz++) for (let dx = -8; dx <= 8; dx++) if (blockId(this.get(bx + dx, by + dy, bz + dz)) === CB.SCULK_CATALYST) { found = true; this.emit({ e: 'particles', k: 'shriek', x: bx + dx + 0.5, y: by + dy + 1.1, z: bz + dz + 0.5 }); break; }
    if (!found) return;
    const SK = makeBlock(CB.SCULK), host = (v: number) => v === B.STONE || v === B.DIRT || v === B.GRASS || v === B.GRAVEL || v === B.SAND || v === makeBlock(CB.DEEPSLATE) || v === B.TUFF || v === X(XV.GRANITE) || v === X(XV.DIORITE) || v === X(XV.ANDESITE);
    let charge = Math.min(24, xp * 2);
    for (let i = 0; i < 80 && charge > 0; i++) {
      const tx = bx + this.rng.int(9) - 4, tz = bz + this.rng.int(9) - 4;
      for (let ty = by + 2; ty >= by - 3; ty--) {
        const v = this.get(tx, ty, tz);
        if (!host(v) || blockId(this.get(tx, ty + 1, tz)) !== 0) continue;
        this.setBlock(tx, ty, tz, SK);
        charge--;
        const r = this.rng.next();
        if (r < 0.06) this.setBlock(tx, ty + 1, tz, makeBlock(CB.SCULK_SENSOR));
        else if (r < 0.08) this.setBlock(tx, ty + 1, tz, makeBlock(CB.SCULK_SHRIEKER));
        else if (r < 0.3) this.setBlock(tx, ty + 1, tz, makeBlock(CB.SCULK_VEIN));
        break;
      }
    }
  }

  private fixChorus(x: number, y: number, z: number): void {
    const v = this.get(x, y, z);
    if (blockId(v) !== CB.CHORUS_PLANT) return;
    const c = (dx: number, dy: number, dz: number) => { const b = blockId(this.get(x + dx, y + dy, z + dz)); return b === CB.CHORUS_PLANT || b === CB.CHORUS_FLOWER || (dy === -1 && b === CB.END_STONE); };
    const m = (c(1, 0, 0) ? 1 : 0) | (c(-1, 0, 0) ? 2 : 0) | (c(0, 1, 0) ? 4 : 0) | (c(0, -1, 0) ? 8 : 0) | (c(0, 0, 1) ? 16 : 0) | (c(0, 0, -1) ? 32 : 0);
    if (m !== blockMeta(v)) { this.store.setBlock(x, y, z, makeBlock(CB.CHORUS_PLANT, m)); this.emit({ e: 'block', x, y, z, v: makeBlock(CB.CHORUS_PLANT, m), old: v }); }
  }

  private growChorus(x: number, y: number, z: number, v: number): void {
    const age = blockMeta(v) & 7;
    if (age >= CHORUS_DEAD || this.get(x, y + 1, z) !== 0 || y >= WORLD_HEIGHT - 2) return;
    if (!this.rng.chance(0.3)) return;
    let stem = 0;
    while (stem < 6 && blockId(this.get(x, y - 1 - stem, z)) === CB.CHORUS_PLANT) stem++;
    const onStone = blockId(this.get(x, y - 1 - stem, z)) === CB.END_STONE;
    const grow = stem < (onStone ? 4 : 2) || (stem < 5 && this.rng.chance(0.25));
    const free = (ax: number, ay: number, az: number) => this.get(ax, ay, az) === 0 && this.get(ax, ay - 1, az) === 0 && FACING_DIRS.every(([dx, dz]) => this.get(ax + dx, ay, az + dz) === 0 || (ax + dx === x && az + dz === z));
    if (grow && this.get(x, y + 2, z) === 0) {
      this.setBlock(x, y, z, makeBlock(CB.CHORUS_PLANT, 0));
      this.setBlock(x, y + 1, z, makeBlock(CB.CHORUS_FLOWER, age));
      return;
    }
    if (age < 4) {
      let placed = 0;
      for (let i = 0, n = 1 + this.rng.int(age === 0 ? 4 : 3); i < n; i++) {
        const [dx, dz] = FACING_DIRS[this.rng.int(4)];
        if (!free(x + dx, y, z + dz)) continue;
        this.setBlock(x + dx, y, z + dz, makeBlock(CB.CHORUS_FLOWER, age + 1));
        placed++;
      }
      if (placed) { this.setBlock(x, y, z, makeBlock(CB.CHORUS_PLANT, 0)); return; }
    }
    this.setBlock(x, y, z, makeBlock(CB.CHORUS_FLOWER, CHORUS_DEAD));
  }

  private chorusTeleport(p: SimPlayer): void {
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(p.x) + this.rng.int(17) - 8, z = Math.floor(p.z) + this.rng.int(17) - 8;
      let y = Math.min(WORLD_HEIGHT - 3, Math.floor(p.y) + this.rng.int(17) - 8);
      if (!this.store.isLoaded(x, z)) continue;
      while (y > 1 && !isSolid(this.get(x, y - 1, z))) y--;
      if (y <= 1 || this.get(x, y, z) !== 0 || this.get(x, y + 1, z) !== 0 || isFluid(this.get(x, y - 1, z))) continue;
      this.emit({ e: 'particles', k: 'portal', x: p.x, y: p.y + 1, z: p.z });
      this.teleportTo(p, x + 0.5, y, z + 0.5, false);
      this.emit({ e: 'sound', s: 'chorus.teleport', x: p.x, y: p.y, z: p.z });
      return;
    }
  }

  fixDripstone(x: number, y: number, z: number): void {
    const v = this.get(x, y, z);
    const sid = blockId(v);
    if (!isSpike(sid)) return;
    const dn = blockMeta(v) & DRIP_DOWN, step = dn ? 1 : -1, same = (yy: number) => { const w = this.get(x, yy, z); return blockId(w) === sid && (blockMeta(w) & DRIP_DOWN) === dn; };
    let root = y;
    while (same(root + step)) root += step;
    const cells: number[] = [];
    for (let yy = root; same(yy) && cells.length < 32; yy -= step) cells.push(yy);
    const n = cells.length, tipY = cells[n - 1], beyond = this.get(x, tipY - step, z);
    const merge = blockId(beyond) === sid && (blockMeta(beyond) & DRIP_DOWN) !== dn;
    cells.forEach((yy, k) => {
      const t = k === n - 1 ? (merge ? 0 : 1) : k === n - 2 ? 2 : k === 0 ? 4 : 3;
      const nv = makeBlock(sid, dn | t);
      if (this.get(x, yy, z) !== nv) this.store.setBlock(x, yy, z, nv), this.emit({ e: 'block', x, y: yy, z, v: nv, old: this.get(x, yy, z) });
    });
  }

  private protectionPoints(p: SimPlayer, cause: string): number {
    const fire = cause === 'fire' || cause === 'lava' || cause === 'small_fireball' || cause === 'fireball', blast = cause === 'explosion', proj = cause === 'arrow' || cause === 'small_fireball' || cause === 'fireball' || this.projectileHit, fall = cause === 'fall' || cause === 'stalagmite';
    let n = 0;
    for (const a of p.inv.armor) {
      if (!a?.en) continue;
      n += a.en.protection ?? 0;
      if (fire) n += 2 * (a.en.fire_protection ?? 0);
      if (blast) n += 2 * (a.en.blast_protection ?? 0);
      if (proj) n += 2 * (a.en.projectile_protection ?? 0);
      if (fall) n += 3 * (a.en.feather_falling ?? 0);
    }
    return n;
  }

  private projectileHit = false;

  private thorns(p: SimPlayer, by: { mob?: Entity; pl?: SimPlayer }): void {
    this.hitBy = null;
    for (let i = 0; i < 4; i++) {
      const a = p.inv.armor[i], l = a?.en?.thorns ?? 0;
      if (!a || l <= 0 || this.rng.next() >= 0.15 * l) continue;
      const d = l > 10 ? l - 10 : 1 + this.rng.int(4);
      if (by.mob) { const dx = by.mob.x - p.x, dz = by.mob.z - p.z, ll = Math.hypot(dx, dz) || 1; this.hurtMob(by.mob, d, p.id, dx / ll, dz / ll); }
      else if (by.pl && !by.pl.dead) this.damage(by.pl, d, 'thorns', p.x, p.z, true, false, p.name);
      const max = getItem(a.id)?.armor?.durability ?? 0;
      a.dmg = (a.dmg ?? 0) + 2;
      if (max && a.dmg >= max) p.inv.armor[i] = null;
      this.emit({ e: 'inv', p });
    }
  }

  private trackVelocity(p: SimPlayer, x: number, y: number, z: number): void {
    const r = p.vref;
    if (!r || this.now - r.t > 400) { p.vref = { x, y, z, t: this.now }; if (!r) p.vel = { x: 0, y: 0, z: 0 }; return; }
    const dt = (this.now - r.t) / 1000;
    if (dt < 0.045) return;
    const v = { x: (x - r.x) / dt, y: (y - r.y) / dt, z: (z - r.z) / dt };
    const o = p.vel ?? v;
    p.vel = { x: o.x * 0.3 + v.x * 0.7, y: o.y * 0.3 + v.y * 0.7, z: o.z * 0.3 + v.z * 0.7 };
    p.speed = Math.hypot(p.vel.x, p.vel.z);
    p.vref = { x, y, z, t: this.now };
  }

  damage(p: SimPlayer, amount: number, cause: string, fx: number, fz: number, knock = true, bypassArmor = false, killer?: string, kb = 0.4): void {
    if (knock) this.wardKnock(p, 1500 + kb * 2000);
    if (p.dead || p.mode === 'creative' || amount <= 0 || p.travel) return;
    if (this.crucible.shield(p)) return;
    if (this.game) { if (this.game.protectedPlayer(p)) return; amount *= this.game.damageScale(p); }
    const exempt = cause === 'void' || cause === 'drown' || cause === 'starve';
    if (!exempt && this.shieldBlocks(p, amount, cause, fx, fz)) return;
    if (p.hurtCd > 0 && !exempt) {
      if (amount <= (p.lastHurt ?? 0)) return;
      const add = amount - (p.lastHurt ?? 0);
      p.lastHurt = amount;
      amount = add;
      knock = false;
    } else { p.lastHurt = amount; p.hurtCd = 10; }
    let dmg = amount;
    kb *= 1 - knockResist(p.inv);
    if (!bypassArmor) {
      const ap = Math.min(20, armorPoints(p.inv));
      dmg = armorReduce(p.inv, amount, armorToughness(p.inv), this.hitBy?.breach ?? 0);
      if (ap > 0) { damageArmor(p.inv, amount); this.emit({ e: 'inv', p }); }
    }
    if (cause !== 'void' && cause !== 'starve' && cause !== 'kill') {
      const epf = this.protectionPoints(p, cause);
      if (epf > 0) dmg *= 1 - Math.min(20, epf) / 25;
    }
    if (this.hitBy && (cause === 'player' || MOBS[cause as MobType])) this.thorns(p, this.hitBy);
    dmg = Math.round(dmg * 100) / 100;
    if (dmg <= 0) return;
    if (p.tpWarm) { p.tpWarm = undefined; this.emit({ e: 'msg', text: 'Teleport cancelled: you took damage.', kind: 'error', to: p.id }); }
    if (cause === 'player' && killer) { this.tagCombat(p); const a = this.findPlayer(killer); if (a && a !== p) this.tagCombat(a); }
    else if (MOBS[cause as MobType] || cause === 'arrow' || cause === 'fireball' || cause === 'small_fireball') this.tagCombat(p);
    if (p.absorb && p.absorb > 0) {
      const take = Math.min(p.absorb, dmg);
      p.absorb = Math.round((p.absorb - take) * 100) / 100;
      dmg = Math.round((dmg - take) * 100) / 100;
      if (dmg <= 0) {
        this.emit({ e: 'hurt', p, amount: take, cause, fx: knock ? fx : p.x, fz: knock ? fz : p.z, kb: knock ? kb : 0 });
        this.emit({ e: 'sound', s: 'player.hurt', x: p.x, y: p.y + 1, z: p.z });
        this.emit({ e: 'vitals', p });
        return;
      }
    }
    p.health = Math.max(0, Math.round((p.health - dmg) * 100) / 100);
    p.exh += 0.1;
    this.emit({ e: 'hurt', p, amount: dmg, cause, fx: knock ? fx : p.x, fz: knock ? fz : p.z, kb: knock ? kb : 0 });
    this.emit({ e: 'sound', s: 'player.hurt', x: p.x, y: p.y + 1, z: p.z });
    this.emit({ e: 'vitals', p });
    if (p.health <= 0 && this.useTotem(p, cause)) return;
    if (p.health <= 0) this.kill(p, cause, killer);
  }

  private useTotem(p: SimPlayer, cause: string): boolean {
    if (cause === 'void' || cause === 'kill' || cause === 'combatlog') return false;
    const main = heldStack(p.inv), off = p.inv.off?.[0];
    const fromOff = off?.id === I.TOTEM;
    if (!fromOff && main?.id !== I.TOTEM) return false;
    if (fromOff) p.inv.off[0] = null; else p.inv.slots[p.inv.selected] = null;
    p.health = 1; p.fireT = 0;
    p.absorb = Math.max(p.absorb ?? 0, 8); p.absorbT = 100; p.regenT = 900;
    this.emit({ e: 'sound', s: 'player.levelup', x: p.x, y: p.y + 1, z: p.z });
    this.emit({ e: 'particles', k: 'heart', x: p.x, y: p.y + 1.2, z: p.z });
    this.emit({ e: 'msg', text: 'Your Totem of Undying shattered and saved you.', kind: 'info', to: p.id });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'vitals', p });
    return true;
  }

  private kill(p: SimPlayer, cause: string, killer?: string): void {
    p.tpWarm = undefined; p.combatT = 0; p.inCombat = false;
    if (p.riding !== undefined) this.dismount(p);
    p.dead = true;
    p.deaths = (p.deaths ?? 0) + 1;
    if (cause === 'player' && killer) { const k = this.findPlayer(killer); if (k && k !== p) { k.kills = (k.kills ?? 0) + 1; this.emit({ e: 'stats', p: k }); } }
    this.emit({ e: 'stats', p });
    p.back = { x: p.x, y: p.y, z: p.z };
    p.dig = null;
    const msgs: Record<string, string> = {
      fall: 'hit the ground too hard', kinetic: 'experienced kinetic energy', stalagmite: 'was impaled on a stalagmite', lava: 'tried to swim in lava', drown: 'ran out of air', suffocate: 'suffocated in a wall', sulfurCubeHot: 'got far too close to a hot sulfur cube', cactus: 'was pricked to death', wither: 'withered away', small_fireball: 'was fireballed by a Blaze', combatlog: 'was killed for logging out in combat', wind: 'was blown away by a gust',
      void: 'fell out of the world', breath: "was withered by the Ender Dragon's breath", starve: 'starved to death', fire: 'burned to a crisp', arrow: 'was shot by a Skeleton',
      kill: 'gave up on this life', player: `was struck down by ${killer ?? 'a rival'}`, crucible: "was consumed by the Crucible's edge",
    };
    const mob = MOBS[cause as MobType];
    const text = `${p.name} ${mob ? `was slain by a ${mob.name}` : msgs[cause] ?? 'died'}`;
    if (p.screen.type) this.closeScreen(p);
    applyInvOp(this.invCtx(p), { t: 'close' });
    if (this.crucible.onKill(p, cause, killer) || this.game?.onKill(p, cause, killer)) {
      this.emit({ e: 'inv', p });
      this.emit({ e: 'death', p, msg: text });
      this.emit({ e: 'msg', text, kind: 'death' });
      this.emit({ e: 'vitals', p });
      return;
    }
    for (const s of allStacks(p.inv)) {
      if (lvl(s, 'vanishing_curse') > 0) continue;
      const it = this.spawnItem(p.x, p.y + 1, p.z, s, (this.rng.next() - 0.5) * 5, 4, (this.rng.next() - 0.5) * 5, 40);
      if (it && this.haven) { it.keep = p.id; it.keepUntil = this.tickCount + 20 * 300; }
    }
    const keep = p.inv.selected, ender = p.inv.ender;
    p.inv = emptyInv();
    p.inv.selected = keep;
    if (ender) p.inv.ender = ender;
    p.xp = 0;
    this.emit({ e: 'inv', p });
    this.emit({ e: 'death', p, msg: text });
    this.emit({ e: 'msg', text, kind: 'death' });
    this.emit({ e: 'vitals', p });
  }

  respawn(p: SimPlayer): void {
    if (!p.dead) return;
    if (this.game && !this.game.allowRespawn(p)) return;
    p.dead = false;
    this.wardReset(p, 3000);
    p.health = 20; p.food = 20; p.sat = 5; p.exh = 0; p.air = 300; p.fireT = 0; p.witherT = 0;
    const at = this.authoritative && !this.game ? this.anchorSpot(p) : null;
    const to = at ?? p.spawn;
    p.x = to.x; p.y = to.y; p.z = to.z; p.peakY = p.y;
    p.hurtCd = 40;
    if (!this.game && !at) this.makeSafe(p);
    this.game?.onRespawn(p);
    this.crucible.onRespawn(p);
    this.emit({ e: 'respawn', p });
    this.emit({ e: 'vitals', p });
  }

  invCtx(p: SimPlayer) {
    let container: (ItemStack | null)[] | null = null;
    let kind: 'chest' | 'furnace' | 'enchant' | 'anvil' | 'smith' | null = null;
    let split: ((joined: (ItemStack | null)[]) => void) | null = null;
    if (p.screen.type === 'enchant' || p.screen.type === 'anvil' || p.screen.type === 'smith') { container = this.workSlots(p); kind = p.screen.type; }
    if (p.screen.type === 'chest' || p.screen.type === 'furnace') {
      const be = this.getBlockEntity(p.screen.x, p.screen.y, p.screen.z);
      if (be && be.type === p.screen.type) { container = be.items; kind = be.type; }
      const pr = be && be.type === 'chest' ? chestPartner(this.store, p.screen.x, p.screen.y, p.screen.z) : null;
      const other = pr ? this.ensureBlockEntity(pr[0], pr[1], pr[2]) : null;
      if (be && other && other.type === 'chest') {
        const [a, b] = pr![3] ? [be, other] : [other, be];
        container = [...a.items, ...b.items];
        split = (j) => { for (let i = 0; i < a.items.length; i++) a.items[i] = j[i]; for (let i = 0; i < b.items.length; i++) b.items[i] = j[a.items.length + i]; };
      }
    }
    return {
      inv: p.inv, container, containerKind: kind, creative: p.mode === 'creative', split,
      sealed: kind === 'chest' && isShulker(blockId(this.get(p.screen.x, p.screen.y, p.screen.z))),
      drop: (s: ItemStack) => {
        const yaw = p.yaw;
        this.spawnItem(p.x, p.y + 1.3, p.z, s, -Math.sin(yaw) * 5, 2.5, -Math.cos(yaw) * 5, 30);
      },
      crafted: (recipe: Recipe, times: number) => this.emit({ e: 'crafted', p, recipe, times }),
      book: this.book,
    };
  }

  invOp(p: SimPlayer, op: InvOp): { ok: boolean; hash: number } {
    if (p.dead && op.t !== 'close') return { ok: false, hash: invHash(p.inv) };
    const ctx = this.invCtx(p);
    const wasFurnaceOut = op.t === 'click' && op.s.c === 'cont' && op.s.i === 2 && ctx.containerKind === 'furnace' || op.t === 'quick' && op.s.c === 'cont' && op.s.i === 2 && ctx.containerKind === 'furnace';
    const ok = applyInvOp(ctx, op);
    if (ctx.split && ctx.container) ctx.split(ctx.container);
    if (ok && (ctx.containerKind === 'enchant' || ctx.containerKind === 'anvil' || ctx.containerKind === 'smith') && op.t !== 'close') this.emitWork(p);
    if (ok) {
      if (ctx.container && ctx.containerKind !== 'enchant' && ctx.containerKind !== 'anvil' && ctx.containerKind !== 'smith') {
        const k = posKey(p.screen.x, p.screen.y, p.screen.z);
        this.emit({ e: 'container', key: k });
        const pr = ctx.split ? chestPartner(this.store, p.screen.x, p.screen.y, p.screen.z) : null;
        if (pr) this.emit({ e: 'container', key: posKey(pr[0], pr[1], pr[2]) });
        if (ctx.containerKind === 'furnace') {
          this.activeFurnaces.add(k);
          if (wasFurnaceOut) {
            const be = this.getBlockEntity(p.screen.x, p.screen.y, p.screen.z);
            if (be && be.type === 'furnace' && be.xp >= 1) { const g = Math.floor(be.xp); be.xp -= g; this.giveXp(p, g); }
          }
        }
      }
      if (op.t === 'close') {
        const was = p.screen.type;
        this.returnWork(p);
        p.screen.type = null;
        if (this.authoritative) this.finishVirtual(p, p.screen.x, p.screen.y, p.screen.z);
        this.emit({ e: 'screen', p });
        if (was === 'chest') this.emit({ e: 'chestLid', x: p.screen.x, y: p.screen.y, z: p.screen.z, n: this.chestViewers(p.screen.x, p.screen.y, p.screen.z) });
      }
    }
    if (!ok) this.emit({ e: 'inv', p });
    return { ok, hash: invHash(p.inv) };
  }

  giveXp(p: SimPlayer, n: number): void {
    if (n <= 0) return;
    const mend = [heldStack(p.inv), p.inv.off?.[0] ?? null, ...p.inv.armor].filter((s): s is ItemStack => !!s && lvl(s, 'mending') > 0 && (s.dmg ?? 0) > 0 && !isSpecial(s.id));
    if (mend.length) {
      const s = mend[this.rng.int(mend.length)];
      const fix = Math.min(s.dmg!, n * 2);
      s.dmg! -= fix;
      if (s.dmg === 0) delete s.dmg;
      n -= Math.ceil(fix / 2);
      this.emit({ e: 'inv', p });
      if (n <= 0) { this.emit({ e: 'sound', s: 'player.xp', x: p.x, y: p.y, z: p.z, to: p.id }); return; }
    }
    const before = xpLevel(p.xp).level;
    p.xp += n;
    const after = xpLevel(p.xp).level;
    this.emit({ e: 'sound', s: after > before ? 'player.levelup' : 'player.xp', x: p.x, y: p.y, z: p.z, to: p.id });
    this.emit({ e: 'vitals', p });
  }

  containerView(p: SimPlayer): { key: string; keys: string[]; type: 'chest' | 'furnace'; items: (ItemStack | null)[]; burn?: number; burnMax?: number; cook?: number } | null {
    const sc = p.screen;
    if (sc.type !== 'chest' && sc.type !== 'furnace') return null;
    const be = this.getBlockEntity(sc.x, sc.y, sc.z);
    if (!be || be.type !== sc.type) return null;
    const key = posKey(sc.x, sc.y, sc.z);
    if (be.type === 'furnace') return { key, keys: [key], type: 'furnace', items: be.items, burn: be.burn, burnMax: be.burnMax, cook: be.cook };
    const pr = chestPartner(this.store, sc.x, sc.y, sc.z);
    const other = pr ? this.getBlockEntity(pr[0], pr[1], pr[2]) : undefined;
    if (!pr || !other || other.type !== 'chest') return { key, keys: [key], type: 'chest', items: be.items };
    const [a, b] = pr[3] ? [be, other] : [other, be];
    return { key, keys: [key, posKey(pr[0], pr[1], pr[2])], type: 'chest', items: [...a.items, ...b.items] };
  }

  chestViewers(x: number, y: number, z: number): number {
    const pr = chestPartner(this.store, x, y, z);
    let n = 0;
    for (const o of this.players.values()) {
      if (o.screen.type !== 'chest') continue;
      if ((o.screen.x === x && o.screen.y === y && o.screen.z === z) || (pr && o.screen.x === pr[0] && o.screen.y === pr[1] && o.screen.z === pr[2])) n++;
    }
    return n;
  }

  onVirtualClose: ((p: SimPlayer, kind: string, items: (ItemStack | null)[]) => void) | null = null;
  private virtualKinds = new Map<string, string>();
  private virtualSeq = 0;

  emitInv(p: SimPlayer): void { this.emit({ e: 'inv', p }); }

  openVirtual(p: SimPlayer, kind: string, size: number, title: string): void {
    if (p.screen.type) this.closeScreen(p);
    const x = 1_000_000 + (this.virtualSeq++ % 100000);
    const k = posKey(x, -64, 0);
    this.blockEntities.set(k, { type: 'chest', items: new Array(size).fill(null) });
    this.virtualKinds.set(k, kind);
    p.screen = { type: 'chest', x, y: -64, z: 0 };
    p.screenTitle = title;
    p.inv.craftSize = 2;
    this.emit({ e: 'screen', p });
    this.emit({ e: 'inv', p });
  }

  openEnder(p: SimPlayer, x: number, y: number, z: number): void {
    this.openVirtual(p, 'ender', 27, 'Ender Chest');
    const be = this.blockEntities.get(posKey(p.screen.x, -64, 0));
    if (be) be.items = (p.inv.ender ??= new Array(27).fill(null));
    this.emit({ e: 'sound', s: 'chest.open', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    this.emit({ e: 'inv', p });
  }

  private finishVirtual(p: SimPlayer, x: number, y: number, z: number): void {
    if (y !== -64) return;
    const k = posKey(x, y, z);
    if (x >= CARGO_X) { p.screenTitle = undefined; return; }
    const be = this.blockEntities.get(k);
    const kind = this.virtualKinds.get(k) ?? 'box';
    this.blockEntities.delete(k);
    this.virtualKinds.delete(k);
    p.screenTitle = undefined;
    if (!be || be.type !== 'chest') return;
    if (kind === 'ender') { p.inv.ender = be.items; this.emit({ e: 'inv', p }); return; }
    if (this.onVirtualClose) this.onVirtualClose(p, kind, be.items);
    else for (const st of be.items) if (st) { const left = giveItem(p.inv, st); if (left > 0) this.spawnItem(p.x, p.y + 1, p.z, { ...st, count: left }, 0, 2, 0, 20); }
    this.emit({ e: 'inv', p });
  }

  closeScreen(p: SimPlayer): void {
    if (!p.screen.type) return;
    { const ctx = this.invCtx(p); applyInvOp(ctx, { t: 'close' }); if (ctx.split && ctx.container) ctx.split(ctx.container); }
    this.returnWork(p);
    const was = p.screen.type;
    p.screen.type = null;
    this.finishVirtual(p, p.screen.x, p.screen.y, p.screen.z);
    if (was === 'chest') this.emit({ e: 'chestLid', x: p.screen.x, y: p.screen.y, z: p.screen.z, n: this.chestViewers(p.screen.x, p.screen.y, p.screen.z) });
    this.emit({ e: 'screen', p });
    this.emit({ e: 'inv', p });
  }

  openScreen(p: SimPlayer, type: ScreenType, x: number, y: number, z: number): void {
    const prev = p.screen.type === 'chest' ? { ...p.screen } : null;
    if (p.screen.type) { const ctx = this.invCtx(p); applyInvOp(ctx, { t: 'close' }); if (ctx.split && ctx.container) ctx.split(ctx.container); }
    this.returnWork(p);
    p.screen = { type, x, y, z };
    p.inv.craftSize = type === 'workbench' ? 3 : 2;
    if (prev) this.emit({ e: 'chestLid', x: prev.x, y: prev.y, z: prev.z, n: this.chestViewers(prev.x, prev.y, prev.z) });
    if (type === 'chest' || type === 'furnace') this.ensureBlockEntity(x, y, z);
    if (type === 'chest') this.angerPiglins(p, x, y, z);
    if (type === 'chest') { const pr = chestPartner(this.store, x, y, z); if (pr) this.ensureBlockEntity(pr[0], pr[1], pr[2]); this.emit({ e: 'chestLid', x, y, z, n: this.chestViewers(x, y, z) }); }
    this.emit({ e: 'screen', p });
    this.emit({ e: 'inv', p });
    if (type === 'enchant' || type === 'anvil' || type === 'smith') this.emitWork(p);
  }

  private work = new Map<string, (ItemStack | null)[]>();

  workSlots(p: SimPlayer): (ItemStack | null)[] {
    let w = this.work.get(p.id);
    if (!w) this.work.set(p.id, (w = [null, null, null]));
    return w;
  }

  setWork(p: SimPlayer, items: (ItemStack | null)[]): void { this.work.set(p.id, [items[0] ?? null, items[1] ?? null, items[2] ?? null]); }

  private returnWork(p: SimPlayer): void {
    const w = this.work.get(p.id);
    if (!w) return;
    this.work.delete(p.id);
    if (!this.authoritative) return;
    let any = false;
    for (const st of w) if (st) { any = true; const left = giveItem(p.inv, st); if (left > 0) this.spawnItem(p.x, p.y + 1, p.z, { ...st, count: left }, 0, 2, 0, 20); }
    if (any) this.emit({ e: 'inv', p });
  }

  bookshelves(x: number, y: number, z: number): number {
    let n = 0;
    for (let dy = 0; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
      if (blockId(this.get(x + dx, y + dy, z + dz)) !== B.BOOKSHELF) continue;
      const mid = this.get(x + Math.trunc(dx / 2), y + dy, z + Math.trunc(dz / 2));
      const md = getBlock(mid);
      if (blockId(mid) === 0 || md.replaceable || (!md.solid && md.render !== 'cube')) n++;
    }
    return n;
  }

  enchantOffers(p: SimPlayer): TableOffer[] {
    if (p.eseed === undefined || p.eseed === 0) p.eseed = (this.rng.next() * 0x7fffffff) | 0 || 1;
    const w = this.workSlots(p);
    return tableOffers(p.eseed, w[0], this.bookshelves(p.screen.x, p.screen.y, p.screen.z));
  }

  private emitWork(p: SimPlayer): void {
    const items = this.workSlots(p);
    this.emit({ e: 'work', p, items, offers: p.screen.type === 'enchant' ? this.enchantOffers(p) : undefined });
  }

  private levelOf(p: SimPlayer): number { return xpLevel(p.xp).level; }

  takeLevels(p: SimPlayer, n: number): void {
    const cur = xpLevel(p.xp);
    const target = Math.max(0, cur.level - n);
    let total = 0;
    for (let l = 0; l < target; l++) total += l < 16 ? 2 * l + 7 : l < 31 ? 5 * l - 38 : 9 * l - 158;
    const need = target < 16 ? 2 * target + 7 : target < 31 ? 5 * target - 38 : 9 * target - 158;
    p.xp = total + Math.floor(cur.progress * need);
    this.emit({ e: 'vitals', p });
  }

  enchant(p: SimPlayer, slot: number): boolean {
    if (p.dead || p.screen.type !== 'enchant' || !Number.isInteger(slot) || slot < 0 || slot > 2) return false;
    if (blockId(this.get(p.screen.x, p.screen.y, p.screen.z)) !== B.ENCHANTING_TABLE) return false;
    const w = this.workSlots(p);
    const item = w[0];
    if (!item) return false;
    const offer = this.enchantOffers(p)[slot];
    const creative = p.mode === 'creative';
    if (!offer || offer.cost <= 0) return false;
    if (!creative && (this.levelOf(p) < offer.cost || (w[1]?.count ?? 0) < slot + 1)) return false;
    const list = tableList(p.eseed!, item.id, slot, offer.cost);
    if (!list.length) return false;
    if (item.id === I.BOOK) item.id = I.ENCHANTED_BOOK;
    item.en = Object.fromEntries(list);
    if (!creative) {
      const lap = w[1]!;
      lap.count -= slot + 1;
      if (lap.count <= 0) w[1] = null;
      this.takeLevels(p, slot + 1);
    }
    p.eseed = (new JavaRandom(p.eseed!).nextInt()) || 1;
    this.emit({ e: 'sound', s: 'enchant.use', x: p.screen.x + 0.5, y: p.screen.y + 1, z: p.screen.z + 0.5 });
    this.emitWork(p);
    return true;
  }

  smith(p: SimPlayer): boolean {
    if (p.dead || p.screen.type !== 'smith' || p.inv.cursor) return false;
    if (blockId(this.get(p.screen.x, p.screen.y, p.screen.z)) !== B.SMITHING_TABLE) return false;
    const w = this.workSlots(p);
    const out = smithResult(w[0], w[1], w[2]);
    if (!out) return false;
    p.inv.cursor = out;
    for (const i of [0, 2]) { w[i]!.count--; if (w[i]!.count <= 0) w[i] = null; }
    w[1] = null;
    this.emit({ e: 'sound', s: 'anvil.use', x: p.screen.x + 0.5, y: p.screen.y + 1, z: p.screen.z + 0.5 });
    this.emit({ e: 'inv', p });
    this.emitWork(p);
    return true;
  }

  anvil(p: SimPlayer, name: string | null): boolean {
    if (p.screen.type === 'smith') return this.smith(p);
    if (p.dead || p.screen.type !== 'anvil') return false;
    if (blockId(this.get(p.screen.x, p.screen.y, p.screen.z)) !== B.ANVIL) return false;
    const w = this.workSlots(p);
    const creative = p.mode === 'creative';
    const r = anvilResult(w[0], w[1], typeof name === 'string' ? name : null, maxDurability, creative, (id) => ingredientMatches('planks', id));
    if (!r.stack || r.tooExpensive) return false;
    if (!creative && this.levelOf(p) < r.cost) return false;
    if (p.inv.cursor) return false;
    p.inv.cursor = r.stack;
    w[0] = null;
    if (w[1]) {
      if (r.useMaterial > 0) { w[1].count -= r.useMaterial; if (w[1].count <= 0) w[1] = null; }
      else w[1] = null;
    }
    if (!creative) this.takeLevels(p, r.cost);
    this.emit({ e: 'sound', s: 'anvil.use', x: p.screen.x + 0.5, y: p.screen.y + 1, z: p.screen.z + 0.5 });
    this.emit({ e: 'inv', p });
    this.emitWork(p);
    return true;
  }

  digStart(p: SimPlayer, x: number, y: number, z: number): boolean {
    if (p.dead || !this.canBuild(p) || this.guarded(p, x, z)) return false;
    if (!this.inReach(p, x, y, z)) return false;
    p.dig = { x, y, z, t: this.now, mt: this.wardNow(p) };
    return true;
  }

  digAbort(p: SimPlayer): void { p.dig = null; }

  digFinish(p: SimPlayer, x: number, y: number, z: number): boolean {
    const fail = () => { this.emit({ e: 'reject', p, x, y, z }); return false; };
    if (p.dead || !this.canBuild(p) || this.guarded(p, x, z)) return fail();
    if (!this.inReach(p, x, y, z)) { this.wardFlag(p, 'reach', 1, `broke a block ${Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y - 1.62, z + 0.5 - p.z).toFixed(1)} blocks away`); return fail(); }
    const v = this.get(x, y, z);
    const d = getBlock(v);
    if (blockId(v) === 0 || d.fluid) return fail();
    const stack = heldStack(p.inv);
    if (p.mode !== 'creative') {
      if (d.hardness < 0) return fail();
      const need = breakTime(v, stack, !!(p.flags & MF.EYE_WATER), lvl(p.inv.armor[0], 'aqua_affinity') > 0);
      const dg = p.dig && p.dig.x === x && p.dig.y === y && p.dig.z === z ? p.dig : null;
      if (need > 0.06) {
        if (!dg) { this.wardFlag(p, 'fastbreak', 1, `broke ${d.key} without digging`); return fail(); }
        const took = Math.max(this.now - dg.t, this.wardNow(p) - (dg.mt ?? dg.t)) / 1000;
        if (took < need * (this.breach ? 0.45 : 0.7) - 0.15) { this.wardFlag(p, 'fastbreak', 2, `broke ${d.key} in ${took.toFixed(2)}s, needs ${need.toFixed(2)}s`); return fail(); }
      }
    } else if (blockId(v) === B.BEDROCK && !p.op) return fail();
    if (this.game && !this.game.canBreak(p, x, y, z, v)) return fail();
    if (this.crucible.locked(p, x, y, z)) return fail();
    p.dig = null;
    this.breakBlock(x, y, z, p);
    this.game?.onBroken(p.name, x, y, z, v);
    if (stack && isSpecial(stack.id) && !(p.flags & MF.CROUCH) && this.authoritative) this.specialBreak(p, x, y, z, v, stack.id);
    return true;
  }

  private sideBreak(p: SimPlayer, x: number, y: number, z: number, ok: (v: number) => boolean): boolean {
    const v = this.get(x, y, z), d = getBlock(v);
    if (!blockId(v) || d.fluid || d.hardness < 0 || d.interactive || this.getBlockEntity(x, y, z) || !ok(v)) return false;
    if (this.game && !this.game.canBreak(p, x, y, z, v)) return false;
    if (this.crucible.locked(p, x, y, z)) return false;
    this.breakBlock(x, y, z, p);
    this.game?.onBroken(p.name, x, y, z, v);
    return true;
  }

  private specialBreak(p: SimPlayer, x: number, y: number, z: number, v: number, held: number): void {
    const still = () => heldStack(p.inv)?.id === held;
    const d0 = getBlock(v);
    if (held === I.AMETHYST_PICKAXE || held === I.AMETHYST_SHOVEL) {
      const type = held === I.AMETHYST_PICKAXE ? 'pickaxe' : 'shovel';
      if (d0.tool !== type) return;
      const cp = Math.cos(p.pitch), fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp;
      const ax = Math.abs(fx), ay = Math.abs(fy), az = Math.abs(fz);
      const plane: [number, number, number][] = [];
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue;
        plane.push(ay >= ax && ay >= az ? [a, 0, b] : ax >= az ? [0, a, b] : [a, b, 0]);
      }
      const stack = heldStack(p.inv);
      for (const [dx, dy, dz] of plane) {
        if (!still()) return;
        this.sideBreak(p, x + dx, y + dy, z + dz, (n) => { const d = getBlock(n); return d.tool === type && d.hardness <= d0.hardness + 1.5 && canHarvest(n, stack); });
      }
      return;
    }
    if (held === I.AMETHYST_AXE) {
      if (!/_(log|stem|wood|hyphae)$/.test(d0.key)) return;
      const id0 = blockId(v), seen = new Set<string>([`${x},${y},${z}`]);
      const queue: [number, number, number][] = [[x, y, z]];
      let n = 0;
      while (queue.length && n < 192 && still()) {
        const [cx, cy, cz] = queue.shift()!;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
          const nx = cx + dx, ny = cy + dy, nz = cz + dz, k = `${nx},${ny},${nz}`;
          if (seen.has(k) || ny < y) continue;
          seen.add(k);
          if (blockId(this.get(nx, ny, nz)) !== id0 || !still()) continue;
          if (this.sideBreak(p, nx, ny, nz, () => true)) { n++; queue.push([nx, ny, nz]); }
        }
      }
    }
  }

  breakBlock(x: number, y: number, z: number, p: SimPlayer | null): void {
    const v = this.get(x, y, z);
    const id = blockId(v);
    const d = getBlock(v);
    const stack = p ? heldStack(p.inv) : null;
    if (isDoorBlock(v)) {
      const upper = blockMeta(v) & DOOR_UPPER;
      const oy = upper ? y - 1 : y + 1;
      if (isDoorBlock(this.get(x, oy, z))) { this.store.setBlock(x, oy, z, 0); this.emit({ e: 'block', x, y: oy, z, v: 0, old: this.get(x, oy, z) }); }
    }
    const be = this.getBlockEntity(x, y, z);
    let replacement = 0;
    this.breaker = p;
    if (id === B.ICE && p?.mode === 'survival' && isSolid(this.get(x, y - 1, z))) replacement = B.WATER;
    this.setBlock(x, y, z, replacement, p?.id);
    this.breaker = null;
    if (this.authoritative && p) this.vibrate(x, y, z, p.id);
    if (be) this.removeBlockEntity(x, y, z, true);
    this.emit({ e: 'particles', k: 'break', x: x + 0.5, y: y + 0.5, z: z + 0.5, d: v, src: p?.id });
    this.emit({ e: 'sound', s: `break.${d.sound}`, x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p?.id });
    if (p && p.mode === 'survival') {
      if (getBlock(v).render === 'leaves' || getBlock(v).hardness > 0) {
        const broke = damageHeld(p.inv, toolFor(stack)?.type === 'sword' ? 2 : 1);
        if (toolFor(stack) || stack?.id === I.SHEARS) this.emit({ e: 'inv', p });
        if (broke) this.emit({ e: 'sound', s: 'tool.break', x: p.x, y: p.y + 1, z: p.z });
      }
      p.exh += 0.005;
      const crop = CROPS[id]?.max ?? (id === B.NETHER_WART ? 3 : -1);
      if (stack?.id === I.AMETHYST_HOE && crop >= 0 && (blockMeta(v) & 7) >= crop && this.authoritative) {
        const drops = this.blockDrops(v, stack, false);
        const seed = drops.find((s) => getItem(s.id)?.places === id);
        if (seed) {
          seed.count--;
          this.setBlock(x, y, z, makeBlock(id, 0), p.id);
          this.emit({ e: 'sound', s: 'place.grass', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
        }
        for (const s of drops) if (s.count > 0) this.spawnItem(x + 0.5, y + 0.4, z + 0.5, s);
      } else this.spawnDrops(x, y, z, v, stack, false);
      const [a, b] = d.xp;
      if (b > 0 && canHarvest(v, stack)) this.giveXp(p, a + this.rng.int(b - a + 1));
    }
  }

  use(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, forcePlace = false, hy = 0.5): boolean {
    if (this.useMain(p, x, y, z, nx, ny, nz, forcePlace, hy)) return true;
    const off = p.inv.off?.[0];
    if (!off || p.dead) return false;
    const main = heldStack(p.inv);
    if (main && getItem(main.id)?.places !== undefined) return false;
    return this.withOff(p, () => this.useMain(p, x, y, z, nx, ny, nz, true, hy));
  }

  private withOff<T>(p: SimPlayer, fn: () => T): T {
    const sel = p.inv.selected;
    const a = p.inv.slots[sel] ?? null, b = p.inv.off[0] ?? null;
    p.inv.slots[sel] = b; p.inv.off[0] = a;
    try { return fn(); }
    finally {
      const na = p.inv.slots[sel] ?? null, nb = p.inv.off[0] ?? null;
      p.inv.slots[sel] = nb; p.inv.off[0] = na && na.count > 0 ? na : null;
      this.emit({ e: 'inv', p });
    }
  }

  wearsElytra(p: SimPlayer): boolean {
    const el = p.inv.armor[1];
    return !!el && el.id === I.ELYTRA && (el.dmg ?? 0) < maxDurability(I.ELYTRA) - 1;
  }

  holdsShield(p: SimPlayer): boolean {
    return heldStack(p.inv)?.id === I.SHIELD || p.inv.off?.[0]?.id === I.SHIELD;
  }

  private useMain(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, forcePlace = false, hy = 0.5): boolean {
    if (p.dead) return false;
    if (Math.abs(nx) + Math.abs(ny) + Math.abs(nz) !== 1) return false;
    if (!this.inReach(p, x, y, z)) { this.emit({ e: 'reject', p, x: x + nx, y: y + ny, z: z + nz }); return false; }
    const v = this.get(x, y, z);
    const id = blockId(v);
    const d = getBlock(v);
    const crouch = !!(p.flags & MF.CROUCH);
    const stack = heldStack(p.inv);
    const item = stack ? getItem(stack.id) : undefined;
    if (this.haven && !p.op) {
      const opens = d.interactive && !(crouch && stack) && !(forcePlace && item?.places !== undefined);
      const lands = item?.kind === 'bucket' || item?.places !== undefined;
      if (opens ? !isPublicUse(d.key) && this.guarded(p, x, z) : lands ? this.guarded(p, x + nx, z + nz) || (item?.places === undefined && this.guarded(p, x, z)) : this.guarded(p, x, z)) { this.emit({ e: 'reject', p, x: x + nx, y: y + ny, z: z + nz }); return true; }
    }
    if (d.interactive && !(crouch && stack) && !(forcePlace && stack && getItem(stack.id)?.places !== undefined)) {
      if (isSignId(id)) return this.useSign(p, x, y, z, v, stack);
      if (id === B.WORKBENCH) { this.openScreen(p, 'workbench', x, y, z); return true; }
      if (id === B.ENCHANTING_TABLE) { this.openScreen(p, 'enchant', x, y, z); return true; }
      if (id === B.ANVIL) { this.openScreen(p, 'anvil', x, y, z); return true; }
      if (id === B.SMITHING_TABLE) { this.openScreen(p, 'smith', x, y, z); return true; }
      if (id === B.BARREL) { this.openScreen(p, 'chest', x, y, z); return true; }
      if (isShulker(id)) { if (isFullCube(this.get(x, y + 1, z))) return true; this.openScreen(p, 'chest', x, y, z); return true; }
      if (isCampfire(id)) { if (this.useCampfire(p, x, y, z, v, stack)) return true; }
      if (id === CB.RESPAWN_ANCHOR) { if (this.useAnchor(p, x, y, z, v, stack)) return true; }
      if (id === CB.LODESTONE && stack?.id === I.COMPASS) return this.bindCompass(p, x, y, z, stack);
      if (id === B.BLAST_FURNACE || id === B.SMOKER) { this.openScreen(p, 'furnace', x, y, z); return true; }
      if (id === B.BELL) { this.emit({ e: 'sound', s: 'bell.ring', x: x + 0.5, y: y + 0.5, z: z + 0.5 }); return true; }
      if (id === CB.END_PORTAL_FRAME) {
        if (stack?.id !== I.EYE_OF_ENDER || (blockMeta(v) & FRAME_EYE)) return true;
        this.setBlock(x, y, z, makeBlock(CB.END_PORTAL_FRAME, blockMeta(v) | FRAME_EYE), p.id);
        if (p.mode !== 'creative') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
        this.emit({ e: 'sound', s: 'portal.eye', x: x + 0.5, y: y + 1, z: z + 0.5 });
        this.tryOpenEndPortal(x, y, z);
        return true;
      }
      if (id === CB.DRAGON_EGG) { this.eggHop(x, y, z); return true; }
      if (id === CB.CAVE_VINES_LIT) {
        this.setBlock(x, y, z, makeBlock(CB.CAVE_VINES, blockMeta(v)), p.id);
        this.spawnItem(x + 0.5, y + 0.3, z + 0.5, { id: I.GLOW_BERRIES, count: 1 });
        this.emit({ e: 'sound', s: 'place.grass', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        return true;
      }
      if (id === B.CAKE) {
        if (p.food >= 20 && p.mode === 'survival' && this.difficulty !== 'peaceful') return false;
        p.food = Math.min(20, p.food + 2); p.sat = Math.min(p.food, p.sat + 0.4);
        const bites = (blockMeta(v) & 7) + 1;
        this.setBlock(x, y, z, bites >= 7 ? 0 : makeBlock(B.CAKE, bites), p.id);
        this.emit({ e: 'sound', s: 'player.eat', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
        this.emit({ e: 'vitals', p });
        return true;
      }
      if (id === B.COMPOSTER) return this.useComposter(p, x, y, z, v);
      if (JOB_SITES[id] !== undefined) return false;
      if (id === B.CHEST) { this.openScreen(p, 'chest', x, y, z); return true; }
      if (id === NB.ENDER_CHEST) { if (isFullCube(this.get(x, y + 1, z))) return true; this.openEnder(p, x, y, z); return true; }
      if (id === B.VAULT) return this.openVault(p, x, y, z);
      if (id === B.FURNACE || id === B.FURNACE_LIT) { this.openScreen(p, 'furnace', x, y, z); return true; }
      if (id === B.HOPPER || id === B.DROPPER || id === B.DISPENSER) { this.openScreen(p, 'chest', x, y, z); return true; }
    }
    if (stack && CART_ITEMS[stack.id] && isRail(id)) {
      if (!this.canBuild(p)) return false;
      if (this.authoritative && this.placeCart(p, x, y, z, CART_ITEMS[stack.id]) && p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (stack && (stack.id === I.ITEM_FRAME || stack.id === I.GLOW_ITEM_FRAME)) {
      if (!this.canBuild(p) || (this.game && !this.game.canPlace(p, x + nx, y + ny, z + nz)) || this.crucible.locked(p, x + nx, y + ny, z + nz)) return false;
      if (this.authoritative && this.placeFrame(x, y, z, nx, ny, nz, stack.id === I.GLOW_ITEM_FRAME, p.yaw)) {
        if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
      }
      return true;
    }
    if (stack?.id === I.FLINT_AND_STEEL && id !== B.TNT) {
      if (!this.canBuild(p)) return false;
      const fx = x + nx, fy = y + ny, fz = z + nz;
      const fv = this.get(fx, fy, fz);
      if ((blockId(fv) !== 0 && !getBlock(fv).replaceable) || blockId(fv) === B.WATER || blockId(fv) === B.LAVA || blockId(fv) === B.FIRE || !this.store.isLoaded(fx, fz)) return false;
      if ((this.game && !this.game.canPlace(p, fx, fy, fz)) || this.crucible.locked(p, fx, fy, fz)) return false;
      if (this.authoritative && !this.lightPortal(fx, fy, fz)) {
        if (!isSolid(this.get(fx, fy - 1, fz)) && !isSolid(v)) return false;
        this.setBlock(fx, fy, fz, B.FIRE, p.id);
      }
      this.emit({ e: 'sound', s: 'fire.ignite', x: fx + 0.5, y: fy + 0.5, z: fz + 0.5, src: p.id });
      if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (stack?.id === I.FLINT_AND_STEEL && id === B.TNT) {
      if (!this.canBuild(p)) return false;
      if (this.authoritative) this.primeTnt(x, y, z, 80);
      this.emit({ e: 'sound', s: 'fire.ignite', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
      if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (d.interactive && !(crouch && stack) && !(forcePlace && stack && getItem(stack.id)?.places !== undefined)) {
      if (id === B.LEVER || isButton(id) || isDiode(id)) { if (!this.canBuild(p)) return false; return this.authoritative ? this.rs.use(x, y, z, v) : true; }
      if (isGate(id)) {
        if (!this.canBuild(p)) return false;
        let m = blockMeta(v);
        if (!(m & GATE_OPEN)) { const lk = facingFromYaw(p.yaw); if (lk === ((m & 3) ^ 2)) m = (m & ~3) | lk; }
        this.setBlock(x, y, z, makeBlock(id, m ^ GATE_OPEN), p.id);
        this.emit({ e: 'sound', s: m & GATE_OPEN ? 'gate.close' : 'gate.open', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        return true;
      }
      if (isTrapdoor(v)) {
        if (!this.canBuild(p)) return false;
        const m = blockMeta(v);
        this.setBlock(x, y, z, makeBlock(B.OAK_DOOR, m ^ TD_OPEN), p.id);
        this.emit({ e: 'sound', s: m & TD_OPEN ? 'door.close' : 'door.open', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        return true;
      }
      if (id === B.OAK_DOOR) {
        if (!this.canBuild(p)) return false;
        const m = blockMeta(v);
        const by = m & DOOR_UPPER ? y - 1 : y;
        for (const yy of [by, by + 1]) {
          const dv = this.get(x, yy, z);
          if (isDoorBlock(dv)) this.setBlock(x, yy, z, makeBlock(B.OAK_DOOR, blockMeta(dv) ^ DOOR_OPEN), p.id);
        }
        this.emit({ e: 'sound', s: m & DOOR_OPEN ? 'door.close' : 'door.open', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        return true;
      }
    }
    if (!this.canBuild(p)) { this.emit({ e: 'reject', p, x: x + nx, y: y + ny, z: z + nz }); return false; }
    if (item?.tool?.type === 'hoe' && (id === B.GRASS || id === B.DIRT || id === B.SNOWY_GRASS) && blockId(this.get(x, y + 1, z)) === 0 && tix(v) !== SB.PODZOL) {
      this.setBlock(x, y, z, tix(v) === SB.COARSE_DIRT ? B.DIRT : B.FARMLAND, p.id);
      this.emit({ e: 'sound', s: 'place.dirt', x: x + 0.5, y: y + 1, z: z + 0.5, src: p.id });
      if (p.mode === 'survival') { damageHeld(p.inv); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (item?.tool?.type === 'shovel' && (id === B.GRASS || id === B.DIRT || id === B.SNOWY_GRASS || id === B.MUD) && blockId(this.get(x, y + 1, z)) === 0) {
      this.setBlock(x, y, z, makeBlock(DIRT_PATH), p.id);
      this.emit({ e: 'sound', s: 'place.dirt', x: x + 0.5, y: y + 1, z: z + 0.5, src: p.id });
      if (p.mode === 'survival') { damageHeld(p.inv); this.emit({ e: 'inv', p }); }
      return true;
    }
    if (item?.tool?.type === 'axe' && !(p.flags & MF.CROUCH)) {
      const sv = strippedOf(v);
      if (sv !== null && this.crucible.locked(p, x, y, z) === false) {
        this.setBlock(x, y, z, sv, p.id);
        this.emit({ e: 'sound', s: 'place.wood', x: x + 0.5, y: y + 0.5, z: z + 0.5, src: p.id });
        if (p.mode === 'survival') { damageHeld(p.inv); this.emit({ e: 'inv', p }); }
        return true;
      }
    }
    if (stack?.id === I.BONE_MEAL) return this.boneMeal(p, x, y, z);
    if (stack?.id === I.END_CRYSTAL && this.placeCrystal(p, x, y, z, ny)) return true;
    if (stack?.id === I.FIREWORK_ROCKET) return this.useFirework(p, [x + nx + 0.5, y + ny, z + nz + 0.5]);
    if (stack?.id === I.GLASS_BOTTLE && this.clouds.length && this.bottleBreath(p)) return true;
    const bw = boatWood(stack?.id ?? 0);
    if (bw >= 0) {
      const water = blockId(this.get(x, y, z)) === B.WATER;
      const ch = isChestBoat(stack!.id);
      const ok = water ? this.placeBoat(p, x, y, z, bw, ch) : this.placeBoat(p, x + nx, y + ny, z + nz, bw, ch);
      if (ok && p.mode !== 'creative') { p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); }
      return ok;
    }
    if (item?.kind === 'bucket') return this.useBucket(p, x, y, z, nx, ny, nz, stack!);
    if (item?.kind === 'food' && !(item.places)) return false;
    const off = p.inv.off?.[0];
    if ((!item || item.places === undefined) && off && getItem(off.id)?.places !== undefined) {
      const sel = p.inv.selected, main = p.inv.slots[sel];
      p.inv.slots[sel] = off;
      const ok = this.place(p, x, y, z, nx, ny, nz, hy);
      p.inv.off[0] = p.inv.slots[sel];
      p.inv.slots[sel] = main;
      if (ok) this.emit({ e: 'inv', p });
      return ok;
    }
    return this.place(p, x, y, z, nx, ny, nz, hy);
  }

  applyBoneMeal(x: number, y: number, z: number, src?: string): boolean {
    const v = this.get(x, y, z), id = blockId(v);
    let used = false;
    if (CROPS[id] && (blockMeta(v) & 7) < CROPS[id].max) {
      const mx = CROPS[id].max;
      this.setBlock(x, y, z, makeBlock(id, Math.min(mx, (blockMeta(v) & 7) + (mx === 3 ? (this.rng.chance(0.75) ? 1 : 0) : 2 + this.rng.int(4)))), src);
      used = true;
    } else if (id === B.OAK_SAPLING || id === B.BIRCH_SAPLING || id === B.SPRUCE_SAPLING || id === B.JUNGLE_SAPLING) {
      if (this.rng.chance(0.45)) this.growTree(x, y, z, id, speciesOf(v));
      used = true;
    } else if (id === PB.POPLAR_SAPLING) {
      if (this.rng.chance(0.45)) this.growPoplar(x, y, z);
      used = true;
    } else if (id === PB.SHELF_MUSHROOM && !(blockMeta(v) & SHELF_GROWN)) {
      this.setBlock(x, y, z, makeBlock(id, blockMeta(v) | SHELF_GROWN), src);
      used = true;
    } else if ((id === B.GRASS || id === B.SNOWY_GRASS) && blockId(this.get(x, y + 1, z)) === 0) {
      for (let i = 0; i < 24; i++) {
        const tx = x + this.rng.int(7) - 3, tz = z + this.rng.int(7) - 3;
        for (let ty = y + 1; ty >= y - 1; ty--) {
          if (blockId(this.get(tx, ty, tz)) === B.GRASS && blockId(this.get(tx, ty + 1, tz)) === 0) {
            const r = this.rng.next();
            this.setBlock(tx, ty + 1, tz, r < 0.8 ? B.TALL_GRASS : r < 0.9 ? B.DANDELION : B.POPPY, src);
            break;
          }
        }
      }
      used = true;
    }
    if (!used) used = this.netherBoneMeal(x, y, z, v, id, src);
    if (!used) used = this.caveBoneMeal(x, y, z, v, id, src);
    if (!used) return false;
    this.emit({ e: 'particles', k: 'heart', x: x + 0.5, y: y + 1, z: z + 0.5 });
    this.emit({ e: 'sound', s: 'place.grass', x: x + 0.5, y: y + 0.5, z: z + 0.5, src });
    return true;
  }

  private netherBoneMeal(x: number, y: number, z: number, v: number, id: number, src?: string): boolean {
    const set = (a: number, b: number, c: number, nv: number) => this.setBlock(a, b, c, nv, src);
    const get = (a: number, b: number, c: number) => this.get(a, b, c);
    if (id === B.CRIMSON_FUNGUS || id === B.WARPED_FUNGUS) {
      const crimson = id === B.CRIMSON_FUNGUS;
      if (this.get(x, y - 1, z) !== (crimson ? CNYL : WNYL)) return false;
      if (this.rng.chance(0.4)) hugeFungus(get, set, this.rng, x, y, z, crimson, true, WORLD_HEIGHT - 1);
      return true;
    }
    if ((v === CNYL || v === WNYL) && blockId(this.get(x, y + 1, z)) === 0) {
      const crimson = v === CNYL;
      const pick = () => { const r = this.rng.int(100); return crimson ? (r < 87 ? B.CRIMSON_ROOTS : r < 98 ? B.CRIMSON_FUNGUS : B.WARPED_FUNGUS) : (r < 85 ? B.WARPED_ROOTS : r < 98 ? B.WARPED_FUNGUS : B.CRIMSON_FUNGUS); };
      const scatter = (choose: () => number) => {
        for (let i = 0; i < 9; i++) {
          const tx = x + this.rng.int(3) - this.rng.int(3), tz = z + this.rng.int(3) - this.rng.int(3);
          const below = this.get(tx, y, tz);
          if (blockId(this.get(tx, y + 1, tz)) === 0 && (below === CNYL || below === WNYL || below === X(XV.SOUL_SOIL))) set(tx, y + 1, tz, choose());
        }
      };
      scatter(pick);
      if (!crimson) {
        scatter(() => B.NETHER_SPROUTS);
        if (this.rng.int(8) === 0) { const len = 1 + this.rng.int(4); for (let k = 1; k <= len && blockId(this.get(x, y + k, z)) === 0; k++) set(x, y + k, z, B.TWISTING_VINES); }
      }
      return true;
    }
    if (v === X(XV.NETHERRACK) && blockId(this.get(x, y + 1, z)) === 0) {
      const found: number[] = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const n = this.get(x + dx, y + dy, z + dz); if ((n === CNYL || n === WNYL) && !found.includes(n)) found.push(n); }
      if (!found.length) return false;
      set(x, y, z, found[this.rng.int(found.length)]);
      return true;
    }
    if (id === B.WEEPING_VINES || id === B.TWISTING_VINES) {
      const dir = id === B.WEEPING_VINES ? -1 : 1;
      let ty = y;
      while (blockId(this.get(x, ty + dir, z)) === id) ty += dir;
      let n = 1;
      while (this.rng.next() < 0.826) n++;
      let grew = false;
      for (let i = 0; i < n && blockId(this.get(x, ty + dir, z)) === 0 && ty + dir > 0 && ty + dir < WORLD_HEIGHT - 1; i++) { ty += dir; set(x, ty, z, id); grew = true; }
      return grew;
    }
    return false;
  }

  private caveBoneMeal(x: number, y: number, z: number, v: number, id: number, src?: string): boolean {
    if (id === CB.CAVE_VINES) { this.setBlock(x, y, z, makeBlock(CB.CAVE_VINES_LIT, blockMeta(v)), src); return true; }
    if (id === CB.MOSS_BLOCK && blockId(this.get(x, y + 1, z)) === 0) {
      const MOSS = makeBlock(CB.MOSS_BLOCK), ok = (w: number) => w === B.STONE || w === B.DIRT || w === B.GRASS || w === B.GRAVEL || w === B.TUFF || w === makeBlock(CB.DEEPSLATE) || w === X(XV.GRANITE) || w === X(XV.DIORITE) || w === X(XV.ANDESITE);
      for (let i = 0; i < 40; i++) {
        const tx = x + this.rng.int(7) - 3, tz = z + this.rng.int(7) - 3;
        for (let ty = y + 1; ty >= y - 1; ty--) {
          const w = this.get(tx, ty, tz);
          if ((!ok(w) && w !== MOSS) || blockId(this.get(tx, ty + 1, tz)) !== 0) continue;
          this.setBlock(tx, ty, tz, MOSS, src);
          const r = this.rng.next();
          if (r < 0.25) this.setBlock(tx, ty + 1, tz, makeBlock(CB.MOSS_CARPET), src);
          else if (r < 0.5) this.setBlock(tx, ty + 1, tz, B.TALL_GRASS, src);
          else if (r < 0.54) this.setBlock(tx, ty + 1, tz, makeBlock(CB.AZALEA), src);
          else if (r < 0.56) this.setBlock(tx, ty + 1, tz, makeBlock(CB.FLOWERING_AZALEA), src);
          break;
        }
      }
      return true;
    }
    if (id === CB.AZALEA || id === CB.FLOWERING_AZALEA) { if (this.rng.chance(0.45)) this.growAzalea(x, y, z); return true; }
    if (id === CB.BIG_DRIPLEAF) {
      let top = y;
      while (blockId(this.get(x, top + 1, z)) === CB.BIG_DRIPLEAF) top++;
      if (blockId(this.get(x, top + 1, z)) !== 0) return false;
      const m = blockMeta(this.get(x, top, z)) & 3;
      this.setBlock(x, top, z, makeBlock(CB.BIG_DRIPLEAF_STEM, m), src);
      this.setBlock(x, top + 1, z, makeBlock(CB.BIG_DRIPLEAF, m), src);
      return true;
    }
    if (id === CB.SMALL_DRIPLEAF) {
      const by = blockMeta(v) & SMALL_UPPER ? y - 1 : y;
      let h = 2 + this.rng.int(4);
      while (h > 2 && blockId(this.get(x, by + h - 1, z)) !== 0) h--;
      const f = this.rng.int(4);
      for (let k = 0; k < h - 1; k++) this.store.setBlock(x, by + k, z, makeBlock(CB.BIG_DRIPLEAF_STEM, f));
      for (let k = 0; k < h - 1; k++) this.emit({ e: 'block', x, y: by + k, z, v: makeBlock(CB.BIG_DRIPLEAF_STEM, f), old: 0 });
      this.setBlock(x, by + h - 1, z, makeBlock(CB.BIG_DRIPLEAF, f), src);
      return true;
    }
    return false;
  }

  private growAzalea(x: number, y: number, z: number): void {
    const h = 4 + this.rng.int(2);
    for (let k = 1; k <= h + 1; k++) if (k > 0 && !isReplaceable(this.get(x, y + k, z)) && blockId(this.get(x, y + k, z)) !== CB.AZALEA_LEAVES) return;
    const below = blockId(this.get(x, y - 1, z));
    if (below === B.DIRT || below === B.GRASS || below === CB.MOSS_BLOCK) this.setBlock(x, y - 1, z, makeBlock(CB.ROOTED_DIRT));
    for (let k = 0; k < h; k++) this.setBlock(x, y + k, z, B.OAK_LOG);
    for (let dy = -1; dy <= 1; dy++) for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 3 || (dy === 1 && Math.abs(dx) + Math.abs(dz) > 1)) continue;
      const tx = x + dx, ty = y + h - 1 + dy, tz = z + dz;
      if (!isReplaceable(this.get(tx, ty, tz))) continue;
      this.setBlock(tx, ty, tz, makeBlock(this.rng.chance(0.25) ? CB.FLOWERING_AZALEA_LEAVES : CB.AZALEA_LEAVES));
    }
  }

  private boneMeal(p: SimPlayer, x: number, y: number, z: number): boolean {
    if (!this.applyBoneMeal(x, y, z, p.id)) return false;
    if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    return true;
  }

  private useBucket(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, stack: ItemStack): boolean {
    const v = this.get(x, y, z);
    if (stack.id === I.AMETHYST_BUCKET) return this.amethystBucket(p, x, y, z, nx, ny, nz, stack, v);
    if (stack.id === I.SULFUR_CUBE_BUCKET) return this.releaseCube(p, x, y, z, nx, ny, nz, stack, v);
    if (blockId(v) === B.CAULDRON && !(p.flags & MF.CROUCH)) return this.bucketCauldron(p, x, y, z, v, stack);
    if (stack.id === I.BUCKET) {
      const id = blockId(v);
      if ((id === B.WATER || id === B.LAVA) && blockMeta(v) === 0) {
        this.setBlock(x, y, z, 0, p.id);
        this.emit({ e: 'sound', s: id === B.WATER ? 'bucket.fill' : 'bucket.fill_lava', x, y, z });
        if (p.mode === 'survival') {
          consumeHeld(p.inv);
          const full = { id: id === B.WATER ? I.WATER_BUCKET : I.LAVA_BUCKET, count: 1 };
          if (!p.inv.slots[p.inv.selected]) p.inv.slots[p.inv.selected] = full;
          else if (giveItem(p.inv, full) > 0) this.invCtx(p).drop(full);
          this.emit({ e: 'inv', p });
        }
        return true;
      }
      return false;
    }
    let tx = x, ty = y, tz = z;
    if (!isReplaceable(v) || blockId(v) === B.WATER || blockId(v) === B.LAVA) { tx += nx; ty += ny; tz += nz; }
    if (!this.inReach(p, tx, ty, tz) || this.crucible.locked(p, tx, ty, tz)) return false;
    const tv = this.get(tx, ty, tz);
    if (!isReplaceable(tv)) { this.emit({ e: 'reject', p, x: tx, y: ty, z: tz }); return false; }
    const fluid = stack.id === I.WATER_BUCKET ? B.WATER : B.LAVA;
    if (fluid === B.WATER && isNether(tx)) {
      this.emit({ e: 'sound', s: 'fire.fizz', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
      this.emit({ e: 'particles', k: 'smoke', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
    } else {
      if (blockId(tv) !== 0 && blockId(tv) !== B.WATER && blockId(tv) !== B.LAVA) this.spawnDrops(tx, ty, tz, tv, null, true);
      this.setBlock(tx, ty, tz, fluid, p.id);
      this.scheduleFluid(tx, ty, tz, 2);
      this.emit({ e: 'sound', s: 'bucket.empty', x: tx, y: ty, z: tz });
    }
    if (p.mode === 'survival') { p.inv.slots[p.inv.selected] = { id: I.BUCKET, count: 1 }; this.emit({ e: 'inv', p }); }
    return true;
  }

  private amethystBucket(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, stack: ItemStack, v: number): boolean {
    const have = stack.wt ?? 0;
    if (blockId(v) === B.WATER && blockMeta(v) === 0 && have < BUCKET_CAP && !(p.flags & MF.CROUCH)) {
      this.setBlock(x, y, z, 0, p.id);
      stack.wt = have + 1;
      this.emit({ e: 'sound', s: 'bucket.fill', x, y, z });
      this.emit({ e: 'inv', p });
      return true;
    }
    if (have <= 0) return false;
    let tx = x, ty = y, tz = z;
    if (!isReplaceable(v) || blockId(v) === B.WATER || blockId(v) === B.LAVA) { tx += nx; ty += ny; tz += nz; }
    if (!this.inReach(p, tx, ty, tz) || this.crucible.locked(p, tx, ty, tz)) return false;
    const tv = this.get(tx, ty, tz);
    if (!isReplaceable(tv) || (blockId(tv) === B.WATER && blockMeta(tv) === 0)) { this.emit({ e: 'reject', p, x: tx, y: ty, z: tz }); return false; }
    if (isNether(tx)) {
      this.emit({ e: 'sound', s: 'fire.fizz', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
      this.emit({ e: 'particles', k: 'smoke', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
    } else {
      if (blockId(tv) !== 0 && blockId(tv) !== B.WATER && blockId(tv) !== B.LAVA) this.spawnDrops(tx, ty, tz, tv, null, true);
      this.setBlock(tx, ty, tz, B.WATER, p.id);
      this.scheduleFluid(tx, ty, tz, 2);
      this.emit({ e: 'sound', s: 'bucket.empty', x: tx, y: ty, z: tz });
    }
    if (p.mode === 'survival') { if (have - 1 > 0) stack.wt = have - 1; else delete stack.wt; }
    this.emit({ e: 'inv', p });
    return true;
  }

  private bucketCauldron(p: SimPlayer, x: number, y: number, z: number, v: number, stack: ItemStack): boolean {
    const cm = blockMeta(v), lava = !!(cm & CAULDRON_LAVA), lvl = cm & 3;
    let give: number | null = null, nv = v, snd = '';
    if (stack.id === I.BUCKET) {
      if (lava) { give = I.LAVA_BUCKET; nv = B.CAULDRON; snd = 'bucket.fill_lava'; }
      else if (lvl === 3) { give = I.WATER_BUCKET; nv = B.CAULDRON; snd = 'bucket.fill'; }
      else return true;
    } else if (stack.id === I.WATER_BUCKET) { if (lava || lvl === 3) return true; give = I.BUCKET; nv = makeBlock(B.CAULDRON, 3); snd = 'bucket.empty'; }
    else if (stack.id === I.LAVA_BUCKET) { if (lava || lvl > 0) return true; give = I.BUCKET; nv = makeBlock(B.CAULDRON, CAULDRON_LAVA | 3); snd = 'bucket.empty_lava'; }
    else return false;
    this.setBlock(x, y, z, nv, p.id);
    this.emit({ e: 'sound', s: snd, x: x + 0.5, y: y + 0.8, z: z + 0.5 });
    if (p.mode === 'survival' && give !== null) {
      const out = { id: give, count: 1 };
      if (stack.count <= 1) p.inv.slots[p.inv.selected] = out;
      else { consumeHeld(p.inv); if (giveItem(p.inv, out) > 0) this.invCtx(p).drop(out); }
      this.emit({ e: 'inv', p });
    }
    return true;
  }

  place(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, hy = 0.5): boolean {
    const stack = heldStack(p.inv);
    const item = stack ? getItem(stack.id) : undefined;
    if (!stack || !item || item.places === undefined) return false;
    let bid = item.places;
    const clicked = this.get(x, y, z);
    let tx = x, ty = y, tz = z;
    const clickedReplaceable = isReplaceable(clicked) && blockId(clicked) !== bid && blockId(clicked) !== 0 && !getBlock(clicked).fluid;
    if (!clickedReplaceable) { tx += nx; ty += ny; tz += nz; }
    const fail = () => { this.emit({ e: 'reject', p, x: tx, y: ty, z: tz }); return false; };
    if (this.wardOn(p) && placeRate((p.ward ??= newWardState(this.now)), this.wardNow(p)) > (this.breach ? BREACH_PLACE_CAP : LEVEL[this.wardCfg.level].place)) { this.wardFlag(p, 'fastplace', 1, `${p.ward.places.length} blocks in one second`); return fail(); }
    if (this.game && !this.game.canPlace(p, tx, ty, tz)) return fail();
    if (this.crucible.locked(p, tx, ty, tz)) return fail();
    if (this.guarded(p, tx, tz)) return fail();
    if (ty < 1 || ty >= WORLD_HEIGHT - 1) return fail();
    if (!this.store.isLoaded(tx, tz)) return fail();
    if (!this.inReach(p, tx, ty, tz)) return fail();
    let target = this.get(tx, ty, tz);
    let combine = -1;
    if (isSlabId(bid)) {
      const mat = item.placeMeta ?? 0, full = SHAPE_MATS[mat + (bid === SLAB2 ? 32 : 0)].id;
      const same = (v: number) => blockId(v) === bid && (blockMeta(v) & 31) === mat;
      if (same(clicked) && ((ny === 1 && !(blockMeta(clicked) & SLAB_TOP)) || (ny === -1 && blockMeta(clicked) & SLAB_TOP))) { tx = x; ty = y; tz = z; target = clicked; combine = full; }
      else if (same(target)) combine = full;
    }
    let litter = -1;
    if (bid === PB.LEAF_LITTER) {
      if (blockId(clicked) === bid && litterCount(clicked) < 4) { tx = x; ty = y; tz = z; target = clicked; }
      if (blockId(target) === bid) { if (litterCount(target) >= 4) return fail(); litter = makeBlock(bid, blockMeta(target) + 1); }
    }
    if (!isReplaceable(target) && combine < 0) return fail();
    let meta = 0;
    const look = facingFromYaw(p.yaw);
    if (bid === B.EXT) meta = item.placeMeta ?? 0;
    if (isSlabId(bid)) meta = (item.placeMeta ?? 0) | (ny === -1 || (ny === 0 && hy > 0.5) ? SLAB_TOP : 0);
    if (isStairsId(bid)) meta = (item.placeMeta ?? 0) | (look << 5) | (ny === -1 || (ny === 0 && hy > 0.5) ? STAIRS_UP : 0);
    if (isGate(bid)) meta = look;
    if (isSignId(bid)) {
      const w = (bid - SIGN_BASE) & 7, rot16 = Math.round(-p.yaw / (Math.PI / 8)) & 15;
      if (bid < HANGING_SIGN_BASE) {
        if (ny === -1) return fail();
        if (ny === 1) { bid = SIGN_BASE + w; meta = rot16; }
        else { bid = WALL_SIGN_BASE + w; meta = FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz); }
      } else {
        const ceiling = () => {
          const a = this.get(tx, ty + 1, tz);
          bid = HANGING_SIGN_BASE + w;
          meta = !isFullCube(a) || (p.flags & MF.CROUCH) ? rot16 | SIGN_ATTACHED : (Math.round(rot16 / 4) * 4) & 15;
        };
        if (ny === 0) {
          const px = Math.sin(p.yaw), pz = Math.cos(p.yaw);
          bid = WALL_HANGING_SIGN_BASE + w;
          meta = nx !== 0 ? (pz >= 0 ? 2 : 0) : (px >= 0 ? 1 : 3);
          if (!this.signHeld(tx, ty, tz, makeBlock(bid, meta))) ceiling();
        } else ceiling();
      }
    }
    const def = BLOCKS[bid];
    if (bid === B.LILY_PAD) {
      if (blockId(clicked) !== B.WATER) return fail();
      tx = x; ty = y + 1; tz = z;
      if (blockId(this.get(tx, ty, tz)) !== 0) return fail();
    }
    if (def.orientable) meta = (look + 2) & 3;
    if (bid === B.CHEST && !(p.flags & MF.CROUCH)) {
      for (const [dx, dz] of FACING_DIRS) {
        const nv = this.get(tx + dx, ty, tz + dz);
        if (blockId(nv) !== B.CHEST) continue;
        const g = blockMeta(nv) & 3;
        const [fx, fz] = FACING_DIRS[g];
        if (fx * dx + fz * dz !== 0) continue;
        if (chestPartner(this.store, tx + dx, ty, tz + dz)) continue;
        meta = g;
        break;
      }
    }
    if (bid === B.LEVER || isButton(bid)) {
      if (ny === 1) meta = 0; else if (ny === -1) meta = 5;
      else meta = FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz) + 1;
      if (bid === B.LEVER && (meta === 0 || meta === 5) && (look & 1)) meta |= 16;
    }
    if (isDiode(bid)) meta = look & 3;
    if (bid === B.OBSERVER || isPiston(bid) || bid === B.DROPPER || bid === B.DISPENSER) {
      const cp = Math.cos(p.pitch), fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp;
      const ax = Math.abs(fx), ay = Math.abs(fy), az = Math.abs(fz);
      const lookDir = ay > ax && ay > az ? (fy > 0 ? 3 : 2) : ax > az ? (fx > 0 ? 1 : 0) : (fz > 0 ? 5 : 4);
      meta = bid === B.OBSERVER ? lookDir : lookDir ^ 1;
    }
    if (bid === B.HOPPER) meta = ny !== 0 ? 2 : DIR6.findIndex(([a, b, c]) => a === -nx && b === 0 && c === -nz);
    if (bid === B.TORCH || bid === B.REDSTONE_TORCH || bid === CB.SOUL_TORCH) {
      if (ny === 1) meta = 0;
      else if (ny === -1) return fail();
      else {
        const f = FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz);
        meta = f + 1;
      }
    }
    if (bid === PB.LEAF_LITTER) meta = look << 2;
    if (bid === PB.SHELF_MUSHROOM) {
      if (ny !== 0) return fail();
      meta = FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz);
    }
    if (bid === B.LADDER || bid === CB.GLOW_LICHEN) {
      if (ny !== 0) return fail();
      meta = FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz);
    }
    if (isSpike(bid)) meta = (ny === -1 ? DRIP_DOWN : ny === 1 ? 0 : isSolid(this.get(tx, ty + 1, tz)) && !isSolid(this.get(tx, ty - 1, tz)) ? DRIP_DOWN : 0) | 1;
    if (bid === CB.BIG_DRIPLEAF) meta = (look + 2) & 3;
    if (bid === CB.DRAGON_HEAD) { const [dx, dz] = FACING_DIRS[(look + 2) & 3]; meta = dx > 0 ? 0 : dz > 0 ? 1 : dx < 0 ? 2 : 3; }
    if (isLantern(bid)) {
      const up = this.get(tx, ty + 1, tz), upOk = isSolid(up) || blockId(up) === CHAIN;
      const hang = ny === -1 ? upOk : !isSolid(this.get(tx, ty - 1, tz)) && upOk;
      if (!hang && !isSolid(this.get(tx, ty - 1, tz))) return fail();
      meta = hang ? LANTERN_HANGING : 0;
    }
    if (isCampfire(bid)) meta = (look & 3) | (blockId(this.get(tx, ty, tz)) === B.WATER ? 0 : CAMPFIRE_LIT);
    if (bid === CB.SMALL_DRIPLEAF && !isReplaceable(this.get(tx, ty + 1, tz))) return fail();
    if (def.render === 'leaves') meta = 1;
    if (item.placeMeta && bid !== B.EXT && !isSlabId(bid) && !isStairsId(bid)) meta = (meta & 15) | item.placeMeta;
    if (isLogLike(makeBlock(bid))) meta = (meta & ~3) | (nx !== 0 ? AXIS_X : nz !== 0 ? AXIS_Z : 0);
    const td = bid === B.OAK_DOOR && (item.placeMeta ?? 0) >= TD_SPECIES_MIN << 4;
    if (td) {
      const hinge = ny === 0 ? FACING_DIRS.findIndex(([dx, dz]) => dx === -nx && dz === -nz) : look;
      meta = trapdoorMeta((item.placeMeta ?? 0) >> 4, hinge, ny === -1 || (ny === 0 && hy > 0.5), false);
    }
    if (bid === B.ANVIL) meta = look === 1 || look === 3 ? 0 : 1;
    if (isRail(bid)) meta = shapeFor((a, b, c) => this.get(a, b, c), tx, ty, tz, bid, look === 1 || look === 3 ? 1 : 0);
    let v = combine >= 0 ? makeBlock(combine, 0) : litter >= 0 ? litter : makeBlock(bid, meta);
    if (bid === B.OAK_DOOR && !td) {
      const above = this.get(tx, ty + 1, tz);
      if (!isReplaceable(above) || !isSolid(this.get(tx, ty - 1, tz))) return fail();
      v = makeBlock(B.OAK_DOOR, doorMeta(look, false, false));
    }
    if (def.solid) {
      for (const op of this.players.values()) {
        if (op.dead) continue;
        const bb = blockBox(v)!;
        if (op.x + PLAYER_HW > tx + bb[0] && op.x - PLAYER_HW < tx + bb[3] && op.y + PLAYER_H > ty + bb[1] && op.y < ty + bb[4] && op.z + PLAYER_HW > tz + bb[2] && op.z - PLAYER_HW < tz + bb[5]) return fail();
      }
      for (const e of this.entities.values()) {
        if (e.kind !== 'mob') continue;
        if (e.x + e.hw > tx && e.x - e.hw < tx + 1 && e.y + e.h > ty && e.y < ty + 1 && e.z + e.hw > tz && e.z - e.hw < tz + 1) return fail();
      }
    }
    if (bid !== B.LILY_PAD && !this.supported(tx, ty, tz, v)) {
      if (!(bid === B.OAK_DOOR && !td)) return fail();
    }
    if (blockId(target) !== 0 && !getBlock(target).fluid && litter < 0) this.spawnDrops(tx, ty, tz, target, null, true);
    this.setBlock(tx, ty, tz, v, p.id);
    if (isRail(bid)) {
      const g = (a: number, b: number, c: number) => this.get(a, b, c);
      for (const [nx, ny, nz] of neighborRails(g, tx, ty, tz)) { const nv = reshapeNeighbor(g, nx, ny, nz, tx, ty, tz); if (nv !== null) this.setBlock(nx, ny, nz, nv, p.id); }
    }
    if (bid === B.OAK_DOOR && !td) this.setBlock(tx, ty + 1, tz, makeBlock(B.OAK_DOOR, doorMeta(look, true, false)), p.id);
    if (bid === CB.SMALL_DRIPLEAF) this.setBlock(tx, ty + 1, tz, makeBlock(CB.SMALL_DRIPLEAF, SMALL_UPPER), p.id);
    if (isShulker(bid) && stack.box && this.authoritative) {
      const be = this.ensureBlockEntity(tx, ty, tz);
      if (be) for (let i = 0; i < be.items.length; i++) be.items[i] = cloneStack(stack.box[i] ?? null);
    }
    if (isSignId(bid) && this.authoritative) { this.dropSign(tx, ty, tz); this.signEntity(tx, ty, tz); this.emit({ e: 'sign', x: tx, y: ty, z: tz, d: blankSign() }); this.openSignEditor(p, tx, ty, tz, false); }
    if (this.authoritative) this.vibrate(tx, ty, tz, p.id);
    if (this.haven && this.authoritative && !p.bot && (bid === B.CHEST || bid === B.BARREL || isShulker(bid) || bid === B.FURNACE || bid === B.BLAST_FURNACE || bid === B.SMOKER || bid === B.HOPPER) && !this.claims.ownerAt(tx, tz)) this.autoClaim(p, tx, tz);
    this.emit({ e: 'sound', s: `place.${def.sound}`, x: tx + 0.5, y: ty + 0.5, z: tz + 0.5, src: p.id });
    if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    return true;
  }

  private autoClaim(p: SimPlayer, x: number, z: number): void {
    if (this.claims.countOf(p.id) >= this.claimLimit(p)) { this.emit({ e: 'msg', text: 'This container is not protected: you have used all your land claims. /unclaim somewhere to free one up.', kind: 'error', to: p.id }); return; }
    const first = this.claims.countOf(p.id) === 0;
    this.claims.claim({ id: p.id, name: p.name }, Math.floor(x / 16), Math.floor(z / 16));
    this.claimSparks(Math.floor(x / 16), Math.floor(z / 16), p.y);
    this.emit({ e: 'msg', text: first ? 'Your container is protected: this chunk is now your land. Nobody else can build, break or open containers here. /claim to add land, /trust <player> to share, /claims for a summary.' : 'Container protected: this chunk is now part of your land.', kind: 'info', to: p.id });
  }

  private claimSparks(cx: number, cz: number, y: number): void {
    const x0 = cx * 16, z0 = cz * 16;
    for (let i = 0; i <= 16; i += 2) for (const [x, z] of [[x0 + i, z0], [x0 + i, z0 + 16], [x0, z0 + i], [x0 + 16, z0 + i]]) this.emit({ e: 'particles', k: 'star', x, y: y + 1, z });
  }

  eat(p: SimPlayer): boolean {
    if (p.dead) return false;
    const mainFood = getItem(heldStack(p.inv)?.id ?? -1)?.food;
    const offFood = getItem(p.inv.off?.[0]?.id ?? -1)?.food;
    if (!mainFood && offFood) return this.withOff(p, () => this.eatMain(p));
    return this.eatMain(p);
  }

  private eatMain(p: SimPlayer): boolean {
    if (p.dead) return false;
    const stack = heldStack(p.inv);
    const food = stack ? getItem(stack.id)?.food : undefined;
    if (!food) return false;
    if (p.food >= 20 && p.mode === 'survival' && this.difficulty !== 'peaceful' && stack!.id !== I.GOLDEN_APPLE) return false;
    if (this.now - p.lastEat < 1300) return false;
    p.lastEat = this.now;
    p.food = Math.min(20, p.food + food.hunger);
    p.sat = Math.min(p.food, p.sat + food.saturation);
    const eatenId = stack!.id;
    if (eatenId === I.ROTTEN_FLESH && this.rng.chance(0.8)) p.exh += 6;
    if (eatenId === I.GOLDEN_APPLE) { p.absorb = Math.max(p.absorb ?? 0, 4); p.absorbT = 2400; p.regenT = 100; }
    if (eatenId === I.CHORUS_FRUIT) this.chorusTeleport(p);
    if (p.mode === 'survival') {
      consumeHeld(p.inv);
      if (eatenId === I.MUSHROOM_STEW) { if (!heldStack(p.inv)) p.inv.slots[p.inv.selected] = { id: I.BOWL, count: 1 }; else if (giveItem(p.inv, { id: I.BOWL, count: 1 }) > 0) this.spawnItem(p.x, p.y + 1, p.z, { id: I.BOWL, count: 1 }); }
      this.emit({ e: 'inv', p });
    }
    this.emit({ e: 'sound', s: 'player.burp', x: p.x, y: p.y + 1.5, z: p.z });
    this.emit({ e: 'vitals', p });
    return true;
  }

  swing(p: SimPlayer): void {
    const held = heldStack(p.inv), st = attackStats(held);
    if (st.spear && lvl(held, 'lunge') > 0 && attackCharge(this.now - Math.max(p.strengthAt ?? 0, p.lastSwing ?? 0), st.speed) >= 1) { p.strengthAt = this.now; p.lastSwing = this.now; this.lunge(p); return; }
    if (this.now - (p.lastSwing ?? 0) > 40) p.lastSwing = this.now;
  }

  private strike(p: SimPlayer, mobType: string | null = null): { dmg: number; charge: number; crit: boolean; sweep: boolean; knock: number; stats: AttackStats; attr: AttackStats; smash: boolean; fall: number; base: number } {
    const held = heldStack(p.inv);
    const stats = attackStats(held);
    const attr = p.eqId !== undefined ? attackStats(p.eqId ? { id: p.eqId, count: 1 } : null) : stats;
    const since = this.now - Math.max(p.strengthAt ?? 0, p.lastSwing ?? 0);
    const charge = attackCharge(since, attr.speed);
    p.lastAttack = this.now;
    p.strengthAt = this.now;
    this.lastStriker = p;
    let dmg = scaledDamage(attr.damage + (this.game?.damageBonus(p) ?? 0), charge);
    const strong = charge > 0.9;
    const fall = Math.max(0, p.peakY - p.y);
    let smash = false;
    if (stats.mace && !(p.flags & MF.FLY) && p.riding === undefined) {
      const bonus = maceBonus(fall);
      if (bonus > 0) { dmg += bonus + 0.5 * lvl(held, 'density') * fall; smash = true; }
    }
    const base = dmg;
    const falling = !(p.flags & MF.GROUND) && fall > 0;
    const crit = !stats.spear && strong && falling && !(p.flags & (MF.WATER | MF.LADDER | MF.FLY | MF.SPRINT)) && p.riding === undefined;
    if (crit) dmg *= 1.5;
    dmg += enchantBonus(held, mobType) * charge;
    const sweep = strong && stats.sword && !!(p.flags & MF.GROUND) && !(p.flags & MF.SPRINT) && !crit;
    const knock = 0.4 + (!stats.spear && strong && p.flags & MF.SPRINT ? 0.5 : 0) + 0.5 * lvl(held, 'knockback');
    return { dmg, charge, crit, sweep, knock, stats, attr, smash, fall, base };
  }

  private afterStrike(p: SimPlayer, st: ReturnType<WorldSim['strike']>): void {
    if (st.smash) {
      p.peakY = p.y;
      const wb = Math.min(3, lvl(heldStack(p.inv), 'wind_burst'));
      if (wb > 0) {
        p.windY = p.y;
        this.wardKnock(p, 2500 + WIND_BURST[wb] * 1500);
        this.emit({ e: 'particles', k: 'gust', x: p.x, y: p.y + 0.2, z: p.z });
        this.emit({ e: 'sound', s: 'wind.burst', x: p.x, y: p.y, z: p.z });
      }
      this.emit({ e: 'knock', p, x: 0, y: wb > 0 ? WIND_BURST[wb] : 0.01, z: 0, set: true });
    }
    if (p.mode === 'survival') { p.exh += 0.1; if (st.stats.wear) { damageHeld(p.inv, st.stats.wear); this.emit({ e: 'inv', p }); } }
  }

  private lookDir(p: SimPlayer): { x: number; y: number; z: number; ey: number } {
    const cp = Math.cos(p.pitch);
    return { x: -Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cp, ey: p.y + (p.flags & MF.CROUCH ? 1.27 : 1.62) };
  }

  private rayBox(p: SimPlayer, bx: number, by: number, bz: number, hw: number, h: number, margin: number): number | null {
    const d = this.lookDir(p);
    const o = [p.x, d.ey, p.z], v = [d.x, d.y, d.z];
    const lo = [bx - hw - margin, by - margin, bz - hw - margin], hi = [bx + hw + margin, by + h + margin, bz + hw + margin];
    let t0 = 0, t1 = 64;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(v[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
      let a = (lo[i] - o[i]) / v[i], b = (hi[i] - o[i]) / v[i];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return null;
    }
    return t0;
  }

  private spearTargets(p: SimPlayer, max: number): { mob?: Entity; pl?: SimPlayer; dist: number }[] {
    const out: { mob?: Entity; pl?: SimPlayer; dist: number }[] = [];
    for (const e of this.entities.values()) {
      if (e.kind !== 'mob' || e.health <= 0 || Math.abs(e.x - p.x) > max + 2 || Math.abs(e.z - p.z) > max + 2) continue;
      const d = this.rayBox(p, e.x, e.y, e.z, e.hw, e.h, SPEAR_MARGIN);
      if (d !== null && d >= SPEAR_MIN && d <= max) out.push({ mob: e, dist: d });
    }
    for (const o of this.players.values()) {
      if (o === p || o.dead || o.mode === 'spectator' as GameMode || !this.pvpOk(p, o)) continue;
      if (Math.abs(o.x - p.x) > max + 2 || Math.abs(o.z - p.z) > max + 2) continue;
      const d = this.rayBox(p, o.x, o.y, o.z, PLAYER_HW, PLAYER_H, SPEAR_MARGIN);
      if (d !== null && d >= SPEAR_MIN && d <= max) out.push({ pl: o, dist: d });
    }
    return out;
  }

  private jab(p: SimPlayer, first: { mob?: Entity; pl?: SimPlayer }): boolean {
    const held = heldStack(p.inv);
    const stats = attackStats(held);
    const attr = p.eqId !== undefined ? attackStats(p.eqId ? { id: p.eqId, count: 1 } : null) : stats;
    if (attackCharge(this.now - Math.max(p.strengthAt ?? 0, p.lastSwing ?? 0), attr.speed) < 1) return false;
    const max = attackRange(stats, p.mode === 'creative');
    const list = this.spearTargets(p, max + 0.5);
    if (!list.some((t) => (first.mob && t.mob === first.mob) || (first.pl && t.pl === first.pl))) {
      const fx = first.mob ?? first.pl!, fh = first.mob ? first.mob.h : PLAYER_H, fw = first.mob ? first.mob.hw : PLAYER_HW;
      const d = this.rayBox(p, fx.x, fx.y, fx.z, fw, fh, SPEAR_MARGIN + 0.6);
      if (d === null || d < SPEAR_MIN - 0.6 || d > max + 1) return false;
      list.push({ ...first, dist: d });
    }
    const st = this.strike(p, first.mob ? first.mob.type as string : null);
    const fa = lvl(held, 'fire_aspect');
    for (const t of list) {
      if (t.mob) {
        const dx = t.mob.x - p.x, dz = t.mob.z - p.z, l = Math.hypot(dx, dz) || 1;
        if (this.game?.onAttackMob(p, t.mob)) continue;
        this.hurtMob(t.mob, p.mode === 'creative' ? Math.max(st.dmg, 20) : st.dmg, p.id, dx / l, dz / l, st.knock);
        if (fa > 0 && t.mob.health > 0) t.mob.fire = Math.max(t.mob.fire, 80 * fa);
      } else if (t.pl) {
        this.damage(t.pl, st.dmg, 'player', p.x, p.z, true, false, p.name, st.knock);
        if (fa > 0 && !t.pl.dead) t.pl.fireT = Math.max(t.pl.fireT, 80 * fa);
      }
    }
    this.emit({ e: 'sound', s: 'spear.jab', x: p.x, y: p.y + 1.5, z: p.z });
    this.afterStrike(p, st);
    this.lunge(p);
    return true;
  }

  private lunge(p: SimPlayer): void {
    const held = heldStack(p.inv);
    const l = Math.min(3, lvl(held, 'lunge'));
    if (l <= 0 || p.riding !== undefined || p.flags & (MF.WATER | MF.FLY) || (p.food < 6 && p.mode !== 'creative')) return;
    const d = this.lookDir(p), h = Math.hypot(d.x, d.z) || 1;
    const v = 0.458 * l;
    this.emit({ e: 'knock', p, x: (d.x / h) * v, y: 0, z: (d.z / h) * v });
    this.emit({ e: 'sound', s: 'spear.lunge', x: p.x, y: p.y + 1, z: p.z });
    if (p.mode === 'survival') { p.exh += 4 * l; damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
  }

  private tickCharge(p: SimPlayer, si: number): void {
    const c = p.charge!, t = SPEAR_STATS[si];
    const age = (this.now - c.t0) / 1000 - t.delay;
    if (age < 0) return;
    if (age > t.s1 + t.s2 + t.s3) { c.done = true; return; }
    const engaged = age < t.s1, knockable = age < t.s1 + t.s2;
    const look = this.lookDir(p);
    const pv = p.vel ?? { x: 0, y: 0, z: 0 };
    const max = attackRange(attackStats({ id: spearId(si), count: 1 }), p.mode === 'creative');
    for (const tg of this.spearTargets(p, max)) {
      const key = tg.mob ? `m${tg.mob.id}` : `p${tg.pl!.id}`;
      if (c.hits[key] !== undefined && this.tickCount - c.hits[key] < 10) continue;
      const tv = tg.mob ? { x: tg.mob.vx, y: tg.mob.vy, z: tg.mob.vz } : (tg.pl!.vel ?? { x: 0, y: 0, z: 0 });
      const closing = (pv.x - tv.x) * look.x + (pv.y - tv.y) * look.y + (pv.z - tv.z) * look.z;
      if (closing < CHARGE_HURT_SPEED) continue;
      c.hits[key] = this.tickCount;
      const dmg = chargeDamage(t.mult, closing);
      const knock = knockable && closing >= CHARGE_KNOCK_SPEED ? 0.4 : 0;
      const l = Math.hypot(look.x, look.z) || 1;
      if (tg.mob) {
        if (this.game?.onAttackMob(p, tg.mob)) continue;
        this.hurtMob(tg.mob, dmg, p.id, look.x / l, look.z / l, knock);
      } else {
        const o = tg.pl!;
        if (engaged && closing >= t.dismount && o.riding !== undefined) this.dismount(o);
        this.damage(o, dmg, 'player', o.x - look.x, o.z - look.z, knock > 0, false, p.name, knock);
      }
      this.emit({ e: 'sound', s: 'spear.hit', x: p.x, y: p.y + 1.5, z: p.z });
      if (p.mode === 'survival') { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
    }
  }

  private shielded(p: SimPlayer, e: Entity, use: boolean): boolean {
    if (!this.haven || p.op || this.claims.allows(p.id, e.x, e.z)) return false;
    const def = e.kind === 'mob' ? MOBS[e.type as MobType] : undefined;
    const open = e.kind === 'frame' || (e.kind === 'cart' && (!use || e.type === 'hoppercart' || e.type === 'chestcart' || e.type === 'tntcart')) || (e.kind === 'boat' && (!use || (!!e.chest && (p.flags & MF.CROUCH) !== 0)));
    const tame = !!def && !def.hostile && !(use && def.trader);
    return (open || tame) && this.guarded(p, e.x, e.z);
  }

  attack(p: SimPlayer, entityId: number): boolean {
    if (p.dead) return false;
    const e = this.entities.get(entityId);
    if (e && this.shielded(p, e, false)) return false;
    if (e?.kind === 'frame') return this.hitFrame(p, e);
    if (e?.kind === 'boat') return this.hitBoat(p, e);
    if (e?.kind === 'cart') {
      if (Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) > 6 || this.now - p.lastAttack < 45) return false;
      if (attackStats(heldStack(p.inv)).mace) { p.lastAttack = this.now; p.strengthAt = this.now; if (e.type === 'tntcart' && p.mode !== 'creative') this.hitCart(p, e, 100); else this.removeCart(e, p.mode !== 'creative'); return true; }
      this.hitCart(p, e, this.strike(p).dmg);
      return true;
    }
    if (e?.kind === 'fireball') {
      if (e.flags & 1) return false;
      if (Math.hypot(e.x - p.x, e.y - p.y - 1.6, e.z - p.z) > 6) return false;
      const cp = Math.cos(p.pitch), sp = Math.hypot(e.vx, e.vy, e.vz) * 1.1 + 2;
      e.vx = -Math.sin(p.yaw) * cp * sp; e.vy = Math.sin(p.pitch) * sp; e.vz = -Math.cos(p.yaw) * cp * sp;
      e.shooterP = p.id; e.shooter = undefined;
      this.emit({ e: 'sound', s: 'arrow.hit', x: e.x, y: e.y, z: e.z });
      return true;
    }
    if (!e || e.kind !== 'mob') return false;
    if (this.game?.onAttackMob(p, e)) return true;
    const dx = e.x - p.x, dy = e.y + e.h / 2 - (p.y + 1.62), dz = e.z - p.z;
    const ws = attackStats(heldStack(p.inv));
    if (e.type !== 'voidwyrm' && !this.wardHit(p, `m${e.id}`, dx, dy, dz, attackRange(ws, p.mode === 'creative') + e.hw, e.h)) return false;
    this.dragonPart = null;
    if (e.type === 'voidwyrm') {
      const range = attackRange(ws, p.mode === 'creative') + 1;
      const parts = dragonParts(e.x, e.y, e.z, e.yaw), cp = Math.cos(p.pitch);
      const ey = p.y + 1.62, hit = rayPart(parts, p.x, ey, p.z, -Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp, range, 0.6);
      let part = hit?.part ?? null;
      if (!part) { let bd = range + 0.5; for (const q of parts) { const d = partDistance(q, p.x, ey, p.z); if (d < bd) { bd = d; part = q; } } }
      if (!part) return false;
      this.dragonPart = part;
    } else if (Math.hypot(dx, dy, dz) > attackRange(ws, p.mode === 'creative') + e.hw + 1.5) return false;
    if (this.now - p.lastAttack < 45) return false;
    if (ws.spear) return this.jab(p, { mob: e });
    const fa = lvl(heldStack(p.inv), 'fire_aspect');
    const st = this.strike(p, e.type as string);
    if (st.smash) this.smashAround(p, e.x, e.y, e.z, e.id, null, st.fall);
    let dmg = st.dmg;
    if (p.mode === 'creative') dmg = Math.max(dmg, 20);
    this.afterStrike(p, st);
    const len = Math.hypot(dx, dz) || 1;
    this.hurtMob(e, dmg, p.id, dx / len, dz / len, st.knock);
    if (fa > 0 && e.health > 0) e.fire = Math.max(e.fire, 80 * fa);
    if (st.crit) this.emit({ e: 'particles', k: 'crit', x: e.x, y: e.y + e.h, z: e.z });
    if (st.sweep) this.sweepAround(p, e.x, e.y, e.z, e.id, null, this.sweepDamage(st));
    return true;
  }

  private sweepDamage(st: { base: number; charge: number; stats: AttackStats }): number {
    const se = lvl(heldStack(this.lastStriker!.inv), 'sweeping_edge');
    return 1 + st.base * (se / (se + 1));
  }

  private lastStriker: SimPlayer | null = null;
  private hitBy: { mob?: Entity; pl?: SimPlayer; breach: number } | null = null;

  private sweepAround(p: SimPlayer, x: number, y: number, z: number, skipEnt: number | null, skipPlayer: string | null, sdmg = 1): void {
    this.emit({ e: 'particles', k: 'sweep', x, y: y + 1, z });
    this.emit({ e: 'sound', s: 'player.sweep', x, y, z });
    for (const o of this.entities.values()) {
      if (o.kind !== 'mob' || o.id === skipEnt || o.health <= 0) continue;
      if (Math.abs(o.x - x) > 1.3 || Math.abs(o.z - z) > 1.3 || Math.abs(o.y - y) > 0.6) continue;
      const l = Math.hypot(o.x - p.x, o.z - p.z) || 1;
      this.hurtMob(o, sdmg, p.id, (o.x - p.x) / l, (o.z - p.z) / l, 0.4);
    }
    for (const o of this.players.values()) {
      if (o === p || o.id === skipPlayer || o.dead) continue;
      if (Math.abs(o.x - x) > 1.3 || Math.abs(o.z - z) > 1.3 || Math.abs(o.y - y) > 0.6) continue;
      if (!this.pvpOk(p, o)) continue;
      this.damage(o, sdmg, 'player', p.x, p.z, true, false, p.name, 0.4);
    }
  }

  private shieldBlocks(p: SimPlayer, amount: number, cause: string, fx: number, fz: number): boolean {
    if (!(p.flags & MF.BLOCK) || !this.holdsShield(p)) return false;
    if (this.now - (p.blockAt ?? this.now) < 250 || this.now < (p.shieldCd ?? 0)) return false;
    const blockable = cause === 'player' || cause === 'arrow' || cause === 'explosion' || cause === 'fireball' || !!MOBS[cause as MobType];
    if (!blockable) return false;
    const dx = fx - p.x, dz = fz - p.z, d = Math.hypot(dx, dz);
    if (d > 0.01) {
      const lx = -Math.sin(p.yaw), lz = -Math.cos(p.yaw);
      if ((dx * lx + dz * lz) / d < 0) return false;
    }
    const inMain = heldStack(p.inv)?.id === I.SHIELD;
    if (p.mode === 'survival' && amount >= 3) {
      const st = inMain ? p.inv.slots[p.inv.selected]! : p.inv.off[0]!;
      st.dmg = (st.dmg ?? 0) + 1 + Math.floor(amount);
      if (st.dmg >= 336) { if (inMain) p.inv.slots[p.inv.selected] = null; else p.inv.off[0] = null; this.emit({ e: 'sound', s: 'item.break', x: p.x, y: p.y + 1, z: p.z }); }
      this.emit({ e: 'inv', p });
    }
    if (this.hitBy?.mob && d > 0.01) { const m = this.hitBy.mob; m.vx = (m.vx ?? 0) - (dx / d) * 4; m.vz = (m.vz ?? 0) - (dz / d) * 4; }
    this.emit({ e: 'sound', s: 'shield.block', x: p.x, y: p.y + 1, z: p.z });
    return true;
  }

  private tickEnderman(e: Entity, inWater: boolean): void {
    const wet = inWater || ((this.weather === 'rain' || this.weather === 'thunder') && dimOf(e.x) === 'overworld' && e.age % 10 === 0 && this.skyExposed(e.x, e.y + e.h, e.z));
    if (wet && e.age % 10 === 0) { this.hurtMob(e, 1, null, 0, 0); return; }
    if (e.age % 5 === 0 && !(e.provoked! > 0 && e.target) && this.difficulty !== 'peaceful') {
      const ex = e.x, ey = e.y + 2.55, ez = e.z;
      for (const p of this.players.values()) {
        if (p.dead || p.mode !== 'survival') continue;
        const vx = ex - p.x, vy = ey - (p.y + 1.62), vz = ez - p.z, d = Math.hypot(vx, vy, vz);
        if (d > 64 || d < 0.5) continue;
        const cp = Math.cos(p.pitch);
        const lx = -Math.sin(p.yaw) * cp, ly = Math.sin(p.pitch), lz = -Math.cos(p.yaw) * cp;
        if ((vx * lx + vy * ly + vz * lz) / d > 1 - 0.025 / d && this.lineOfSight(e, p)) {
          e.target = p.id; e.provoked = 600; e.path = null;
          e.yaw = Math.atan2(vx, vz);
          this.emit({ e: 'sound', s: 'enderman.scream', x: e.x, y: e.y + 2.5, z: e.z });
          break;
        }
      }
    }
    const t = e.target ? this.players.get(e.target) : undefined;
    if (t && e.provoked! > 0) {
      const d = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z);
      if (d < 32) e.provoked = Math.max(e.provoked!, 200);
      if (d > 16 && e.age % 30 === 0 && this.rng.chance(0.5)) this.endermanTeleportNear(e, t.x, t.y, t.z);
    } else if (e.age % 400 === 0 && this.rng.chance(0.1)) this.endermanTeleport(e);
  }

  private endermanTeleport(e: Entity): boolean {
    return this.endermanTeleportNear(e, e.x + (this.rng.next() - 0.5) * 64, e.y + this.rng.int(64) - 32, e.z + (this.rng.next() - 0.5) * 64);
  }

  private endermanTeleportNear(e: Entity, tx: number, ty: number, tz: number): boolean {
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = Math.floor(attempt ? tx + (this.rng.next() - 0.5) * 16 : tx), z = Math.floor(attempt ? tz + (this.rng.next() - 0.5) * 16 : tz);
      let y = Math.min(WORLD_HEIGHT - 4, Math.max(2, Math.floor(ty)));
      while (y > 1 && !isSolid(this.get(x, y - 1, z))) y--;
      if (y <= 1 || isNether(x) !== isNether(e.x)) continue;
      let clear = true;
      for (let dy = 0; dy < 3; dy++) { const v = this.get(x, y + dy, z); if (isSolid(v) || getBlock(v).fluid) { clear = false; break; } }
      if (!clear || getBlock(this.get(x, y - 1, z)).fluid) continue;
      this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + 1.5, z: e.z });
      this.emit({ e: 'sound', s: 'enderman.teleport', x: e.x, y: e.y + 1.5, z: e.z });
      e.x = x + 0.5; e.y = y; e.z = z + 0.5; e.vx = e.vy = e.vz = 0; e.path = null;
      this.emit({ e: 'sound', s: 'enderman.teleport', x: e.x, y: e.y + 1.5, z: e.z });
      return true;
    }
    return false;
  }

  private tickPearl(e: Entity): void {
    e.age++;
    const owner = e.shooterP ? this.players.get(e.shooterP) : undefined;
    if (!owner || owner.dead || e.age > 1200 || e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1e-6;
    const step = sp * DT;
    const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    let hit: [number, number, number] | null = wall && isSolid(wall.value) ? [e.x + dx * wall.dist, e.y + dy * wall.dist, e.z + dz * wall.dist] : null;
    const reach = hit ? wall!.dist : step;
    let mobHit = false;
    outer: for (const m of this.entities.values()) {
      if (m.kind !== 'mob' || m.health <= 0) continue;
      for (let k = 0; k <= 4; k++) {
        const t = (reach * k) / 4, px = e.x + dx * t, py = e.y + dy * t, pz = e.z + dz * t;
        if (Math.abs(px - m.x) < m.hw + 0.15 && py > m.y - 0.1 && py < m.y + m.h + 0.1 && Math.abs(pz - m.z) < m.hw + 0.15) {
          this.hurtMob(m, 0.01, owner.id, dx * 0.3, dz * 0.3, 0.2);
          hit = [px, py, pz]; mobHit = true;
          break outer;
        }
      }
    }
    if (!mobHit && e.age > 2) outer2: for (const t of this.players.values()) {
      if (t === owner || t.dead) continue;
      for (let k = 0; k <= 4; k++) {
        const u = (reach * k) / 4, px = e.x + dx * u, py = e.y + dy * u, pz = e.z + dz * u;
        if (Math.abs(px - t.x) < 0.42 && py > t.y - 0.1 && py < t.y + 1.9 && Math.abs(pz - t.z) < 0.42) {
          if (this.pvpOk(owner, t)) this.emit({ e: 'knock', p: t, x: dx * 2.4, y: 2, z: dz * 2.4 });
          hit = [px, py, pz]; mobHit = true;
          break outer2;
        }
      }
    }
    if (isEnd(e.x) && !owner.portalLock) for (let k = 1; k <= 4; k++) {
      const t = (reach * k) / 4;
      if (blockId(this.get(Math.floor(e.x + dx * t), Math.floor(e.y + dy * t), Math.floor(e.z + dz * t))) !== CB.END_GATEWAY) continue;
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'hit' });
      this.gatewayJump(owner);
      return;
    }
    if (!hit) {
      e.x += dx * step; e.y += dy * step; e.z += dz * step; e.yaw = Math.atan2(-dx, -dz);
      const inWater = blockId(this.get(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z))) === B.WATER;
      const drag = inWater ? 0.8 : 0.99;
      e.vx *= drag; e.vy *= drag; e.vz *= drag;
      e.vy -= PEARL_GRAVITY;
      return;
    }
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'hit' });
    for (let i = 0; i < 6; i++) this.emit({ e: 'particles', k: 'portal', x: hit[0], y: hit[1], z: hit[2] });
    let tx = hit[0] - dx * 0.3, ty = hit[1] - dy * 0.3, tz = hit[2] - dz * 0.3;
    if (!mobHit && wall && isSolid(wall.value) && wall.ny === 1) ty = wall.y + 1;
    else ty = Math.floor(ty);
    for (let n = 0; n < 3 && (this.solidAt(tx, ty, tz) || this.solidAt(tx, ty + 1, tz)); n++) ty++;
    if (owner.travel || (isNether(owner.x) !== isNether(tx))) return;
    if (owner.riding !== undefined) this.dismount(owner);
    if (this.rng.chance(0.05) && this.difficulty !== 'peaceful' && this.settings.mobSpawning !== false && !this.game) this.spawnMob('voidmite', tx, ty, tz);
    owner.x = tx; owner.y = ty; owner.z = tz; owner.peakY = ty;
    this.emit({ e: 'tp', p: owner });
    this.emit({ e: 'sound', s: 'pearl.land', x: owner.x, y: owner.y + 1, z: owner.z });
    if (owner.mode === 'survival') this.damage(owner, 5, 'fall', owner.x, owner.z, false, true);
  }

  private throwXpBottle(p: SimPlayer, yaw: number, pitch: number): boolean {
    if (this.now < (p.pearlCd ?? 0) - 750) return false;
    const st = heldStack(p.inv);
    if (!st || (st.id !== I.EXPERIENCE_BOTTLE && st.id !== I.SPLASH_HEALING)) return false;
    const potion = st.id === I.SPLASH_HEALING;
    p.pearlCd = this.now + 250;
    if (p.mode !== 'creative' && --st.count <= 0) p.inv.slots[p.inv.selected] = null;
    const pt = pitch + 20 * Math.PI / 180, cy = Math.cos(pt), sp = 14;
    const e: Entity = {
      id: this.allocId(), kind: 'arrow', type: potion ? 'potion' : 'xpbottle', x: p.x - Math.sin(yaw) * 0.3, y: p.y + 1.5, z: p.z - Math.cos(yaw) * 0.3,
      vx: -Math.sin(yaw) * cy * sp + (p.vel?.x ?? 0), vy: Math.sin(pt) * sp, vz: -Math.cos(yaw) * cy * sp + (p.vel?.z ?? 0),
      hw: 0.12, h: 0.24, onGround: false, hitH: false, hitCeil: false, yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
      shooterP: p.id, dmg: 0,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'pearl.throw', x: p.x, y: p.y + 1.5, z: p.z });
    return true;
  }

  private splashHeal(x: number, y: number, z: number): void {
    this.emit({ e: 'particles', k: 'heart', x, y: y + 0.5, z });
    this.emit({ e: 'particles', k: 'splash', x, y, z });
    for (const o of this.players.values()) {
      if (o.dead || dimOf(o.x) !== dimOf(x)) continue;
      const d = Math.hypot(o.x - x, o.y + 0.9 - y, o.z - z);
      if (d > 4.1) continue;
      const amt = Math.round(8 * Math.min(1, 1 - (d - 1) / 4) * 10) / 10;
      if (amt <= 0) continue;
      o.health = Math.min(20, o.health + amt);
      this.emit({ e: 'vitals', p: o });
    }
  }

  private tickXpBottle(e: Entity): void {
    e.age++;
    if (e.age > 600 || e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    e.vy -= 28 * DT;
    e.vx *= 0.99; e.vy *= 0.99; e.vz *= 0.99;
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1e-6, step = sp * DT;
    const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    let hit: [number, number, number] | null = wall && isSolid(wall.value) ? [e.x + dx * wall.dist, e.y + dy * wall.dist, e.z + dz * wall.dist] : null;
    if (!hit) for (const m of this.entities.values()) {
      if (m.kind !== 'mob' || m.health <= 0) continue;
      if (Math.abs(e.x - m.x) < m.hw + 0.15 && e.y > m.y - 0.1 && e.y < m.y + m.h + 0.1 && Math.abs(e.z - m.z) < m.hw + 0.15) { hit = [e.x, e.y, e.z]; break; }
    }
    if (!hit) for (const o of this.players.values()) {
      if (o.id === e.shooterP && e.age < 5 || o.dead) continue;
      if (Math.abs(e.x - o.x) < 0.45 && e.y > o.y - 0.1 && e.y < o.y + 1.9 && Math.abs(e.z - o.z) < 0.45) { hit = [e.x, e.y, e.z]; break; }
    }
    if (!hit) { e.x += dx * step; e.y += dy * step; e.z += dz * step; return; }
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'hit' });
    this.emit({ e: 'sound', s: 'block.break.glass', x: hit[0], y: hit[1], z: hit[2] });
    if (e.type === 'potion') { this.splashHeal(hit[0], hit[1], hit[2]); return; }
    this.emit({ e: 'particles', k: 'xp', x: hit[0], y: hit[1], z: hit[2] });
    const amount = 3 + this.rng.int(5) + this.rng.int(5);
    let best: SimPlayer | null = null, bd = 8;
    for (const o of this.players.values()) {
      if (o.dead || dimOf(o.x) !== dimOf(hit[0])) continue;
      const d = Math.hypot(o.x - hit[0], o.y + 0.9 - hit[1], o.z - hit[2]);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) { this.giveXp(best, amount); this.emit({ e: 'sound', s: 'xp.orb', x: best.x, y: best.y + 1, z: best.z }); }
  }

  private solidAt(x: number, y: number, z: number): boolean { return isSolid(this.get(Math.floor(x), Math.floor(y), Math.floor(z))); }

  private throwPearl(p: SimPlayer, yaw: number, pitch: number): boolean {
    if (this.now < (p.pearlCd ?? 0)) return false;
    const st = heldStack(p.inv);
    if (!st || st.id !== I.ENDER_PEARL) return false;
    p.pearlCd = this.now + 1000;
    if (p.mode !== 'creative' && --st.count <= 0) p.inv.slots[p.inv.selected] = null;
    const cy = Math.cos(pitch), sp = PEARL_SPEED;
    const jit = () => (this.rng.next() + this.rng.next() - 1) * 0.0075;
    let ux = -Math.sin(yaw) * cy + jit(), uy = Math.sin(pitch) + jit(), uz = -Math.cos(yaw) * cy + jit();
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const pv = p.vel ?? { x: 0, y: 0, z: 0 };
    const grounded = (p.flags & MF.GROUND) !== 0;
    const e: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'pearl', x: p.x, y: p.y + 1.52, z: p.z,
      vx: ux * sp + pv.x, vy: uy * sp + (grounded ? 0 : pv.y), vz: uz * sp + pv.z,
      hw: 0.12, h: 0.24, onGround: false, hitH: false, hitCeil: false, yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
      shooterP: p.id, dmg: 0,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'pearl.throw', x: p.x, y: p.y + 1.5, z: p.z });
    return true;
  }

  private throwWind(p: SimPlayer, yaw: number, pitch: number): boolean {
    if (this.now < (p.windCd ?? 0)) return false;
    const st = heldStack(p.inv);
    if (!st || st.id !== I.WIND_CHARGE) return false;
    p.windCd = this.now + WIND_COOLDOWN;
    if (p.mode !== 'creative' && --st.count <= 0) p.inv.slots[p.inv.selected] = null;
    const cy = Math.cos(pitch);
    const ux = -Math.sin(yaw) * cy, uy = Math.sin(pitch), uz = -Math.cos(yaw) * cy;
    this.launchWind(p.x + ux * 0.3, p.y + 1.5 + uy * 0.3, p.z + uz * 0.3, ux, uy, uz, WIND_SPEED, { pl: p.id });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'wind.throw', x: p.x, y: p.y + 1.5, z: p.z });
    return true;
  }

  launchWind(x: number, y: number, z: number, ux: number, uy: number, uz: number, sp: number, by: { pl?: string; mob?: number }): Entity {
    const l = Math.hypot(ux, uy, uz) || 1;
    const e: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'wind', x, y, z, vx: (ux / l) * sp, vy: (uy / l) * sp, vz: (uz / l) * sp,
      hw: 0.15, h: 0.3, onGround: false, hitH: false, hitCeil: false, yaw: Math.atan2(-ux, -uz), health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
      shooterP: by.pl, shooter: by.mob, dmg: 1,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    return e;
  }

  private tickWind(e: Entity): void {
    e.age++;
    if (e.age > WIND_LIFE || e.y < -16 || e.y > WORLD_HEIGHT + 64) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1e-6, step = sp * DT;
    const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    const solid = wall && (isSolid(wall.value) || isFluid(wall.value));
    const reach = solid ? wall!.dist : step;
    let hit: [number, number, number] | null = solid ? [e.x + dx * Math.max(0, wall!.dist - 0.05), e.y + dy * Math.max(0, wall!.dist - 0.05), e.z + dz * Math.max(0, wall!.dist - 0.05)] : null;
    let direct: Entity | SimPlayer | null = null;
    for (let k = 0; k <= 4 && !direct; k++) {
      const t = (reach * k) / 4, px = e.x + dx * t, py = e.y + dy * t, pz = e.z + dz * t;
      for (const m of this.entities.values()) {
        if (m.kind !== 'mob' || m.health <= 0 || m.id === e.shooter || m.type === 'breeze') continue;
        if (Math.abs(px - m.x) < m.hw + 0.15 && py > m.y - 0.1 && py < m.y + m.h + 0.1 && Math.abs(pz - m.z) < m.hw + 0.15) { direct = m; hit = [px, py, pz]; break; }
      }
      if (direct) break;
      for (const o of this.players.values()) {
        if (o.dead || o.id === e.shooterP && e.age < 4) continue;
        if (Math.abs(px - o.x) < 0.45 && py > o.y - 0.1 && py < o.y + 1.9 && Math.abs(pz - o.z) < 0.45) { direct = o; hit = [px, py, pz]; break; }
      }
    }
    if (!hit) { e.x += dx * step; e.y += dy * step; e.z += dz * step; return; }
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'hit' });
    const owner = e.shooterP ? this.players.get(e.shooterP) : undefined;
    if (direct) {
      if ('inv' in direct) {
        if (!owner || owner === direct || this.pvpOk(owner, direct)) {
          const mob = e.shooter !== undefined ? this.entities.get(e.shooter) : undefined;
          if (mob) this.hitBy = { mob, breach: 0 };
          this.projectileHit = true;
          this.damage(direct, 1, owner ? 'player' : mob ? (mob.type as string) : 'wind', e.x, e.z, false, false, owner?.name);
          this.projectileHit = false;
          this.hitBy = null;
        }
      } else this.hurtMob(direct, 1, owner?.id ?? null, 0, 0, 0);
    }
    this.windBurst(hit[0], hit[1], hit[2], owner ?? null, e.shooter !== undefined ? 'breeze' : 'player');
  }

  windBurst(x: number, y: number, z: number, owner: SimPlayer | null, from: 'player' | 'breeze' = 'player'): void {
    const R = WIND_RADIUS, pow = from === 'breeze' ? 0.85 : 1;
    this.emit({ e: 'particles', k: 'gust', x, y, z });
    this.emit({ e: 'sound', s: 'wind.burst', x, y, z });
    const push = (cx: number, cy: number, cz: number): { x: number; y: number; z: number; k: number } | null => {
      let ox = cx - x, oy = cy - y, oz = cz - z;
      const d = Math.hypot(ox, oy, oz);
      if (d > R) return null;
      if (d < 0.05) { ox = 0; oy = 1; oz = 0; } else { ox /= d; oy /= d; oz /= d; }
      const f = 1 - d / R, k = WIND_PUSH * f * pow;
      return { x: ox * k, y: oy * k + 0.12 * f, z: oz * k, k };
    };
    for (const o of this.players.values()) {
      if (o.dead || dimOf(o.x) !== dimOf(x)) continue;
      if (owner && o !== owner && !this.pvpOk(owner, o)) continue;
      const v = push(o.x, o.y + 0.9, o.z);
      if (!v) continue;
      if (v.y > 0) { o.windY = Math.max(o.y, o.windY ?? -1e9); o.peakY = o.y; }
      this.wardKnock(o, 2500 + v.k * 2500);
      this.emit({ e: 'knock', p: o, x: v.x, y: v.y, z: v.z });
    }
    for (const m of this.entities.values()) {
      if (m.kind === 'mob') {
        if (m.health <= 0 || m.type === 'breeze' || m.type === 'voidwyrm' || m.type === 'riftcore' || m.type === 'shellward' || MOBS[m.type as MobType]?.npc) continue;
      } else if (m.kind !== 'item' && m.kind !== 'tnt') continue;
      const v = push(m.x, m.y + m.h / 2, m.z);
      if (!v) continue;
      m.vx += v.x * 20; m.vz += v.z * 20; m.vy = Math.max(m.vy, v.y * 20); m.onGround = false;
    }
    if (!this.authoritative) return;
    const r = Math.ceil(R / 2), seen = new Set<string>();
    for (let bx = Math.floor(x) - r; bx <= Math.floor(x) + r; bx++) for (let by = Math.floor(y) - r; by <= Math.floor(y) + r; by++) for (let bz = Math.floor(z) - r; bz <= Math.floor(z) + r; bz++) {
      if (Math.hypot(bx + 0.5 - x, by + 0.5 - y, bz + 0.5 - z) > R * 0.6) continue;
      const v = this.get(bx, by, bz);
      if (!v) continue;
      const id = blockId(v), d = getBlock(v);
      if (id === B.LEVER || isButton(id)) { if (!(id !== B.LEVER && blockMeta(v) & LEVER_ON)) this.rs.use(bx, by, bz, v); continue; }
      if (!d.interactive) continue;
      if (isGate(id)) {
        this.setBlock(bx, by, bz, makeBlock(id, blockMeta(v) ^ GATE_OPEN));
        this.emit({ e: 'sound', s: blockMeta(v) & GATE_OPEN ? 'gate.close' : 'gate.open', x: bx + 0.5, y: by + 0.5, z: bz + 0.5 });
      } else if (isTrapdoor(v)) {
        this.setBlock(bx, by, bz, makeBlock(B.OAK_DOOR, blockMeta(v) ^ TD_OPEN));
        this.emit({ e: 'sound', s: blockMeta(v) & TD_OPEN ? 'door.close' : 'door.open', x: bx + 0.5, y: by + 0.5, z: bz + 0.5 });
      } else if (isDoorBlock(v)) {
        const base = blockMeta(v) & DOOR_UPPER ? by - 1 : by, key = `${bx},${base},${bz}`;
        if (seen.has(key)) continue;
        seen.add(key);
        this.setDoor(bx, base, bz, !(blockMeta(this.get(bx, base, bz)) & DOOR_OPEN));
      }
    }
  }

  attackPlayer(p: SimPlayer, targetId: string): boolean {
    if (p.dead) return false;
    const t = this.players.get(targetId);
    if (!t || t.dead || t === p) return false;
    if (!this.pvpOk(p, t)) return false;
    const dx = t.x - p.x, dy = t.y + 0.9 - (p.y + 1.62), dz = t.z - p.z;
    const ws = attackStats(heldStack(p.inv));
    if (!p.bot && !this.wardHit(p, `p${t.id}`, dx, dy, dz, attackRange(ws, p.mode === 'creative') + 0.3, 1.8)) return false;
    if (Math.hypot(dx, dy, dz) > attackRange(ws, p.mode === 'creative') + 0.3 + 1.5 + this.hitBonus()) return false;
    if (this.now - p.lastAttack < 45) return false;
    if (ws.spear) return this.jab(p, { pl: t });
    const fa = lvl(heldStack(p.inv), 'fire_aspect');
    const st = this.strike(p);
    if (st.smash) this.smashAround(p, t.x, t.y, t.z, null, t.id, st.fall);
    if (st.crit) this.emit({ e: 'particles', k: 'crit', x: t.x, y: t.y + 1.8, z: t.z });
    this.afterStrike(p, st);
    if (getItem(heldStack(p.inv)?.id ?? -1)?.tool?.type === 'axe' && t.flags & MF.BLOCK && this.holdsShield(t)) {
      t.shieldCd = this.now + 5000;
      this.emit({ e: 'sound', s: 'shield.break', x: t.x, y: t.y + 1, z: t.z });
    }
    this.hitBy = { pl: p, breach: lvl(heldStack(p.inv), 'breach') };
    this.damage(t, st.dmg, 'player', p.x, p.z, true, false, p.name, st.knock);
    this.hitBy = null;
    if (fa > 0 && !t.dead) t.fireT = Math.max(t.fireT, 80 * fa);
    if (st.sweep) this.sweepAround(p, t.x, t.y, t.z, null, t.id, this.sweepDamage(st));
    return true;
  }

  hurtMob(e: Entity, dmg: number, by: string | null, kx: number, kz: number, knock = 0.4): void {
    if (e.health <= 0) return;
    if (this.game?.mobInvulnerable(e)) return;
    if (this.game?.mobDamageScale) dmg *= this.game.mobDamageScale(e);
    if (e.type === 'riftcore') { this.burstCrystal(e); return; }
    if (e.type === 'sulfur_cube' && e.cube) {
      const a = archetypeOf(e.cube);
      const k = (a?.kb ?? 1) * Math.max(0.3, knock) * 22;
      e.vx += kx * k; e.vz += kz * k; e.vy = Math.max(e.vy, 2.5 + (a?.kb ?? 1) * 1.5);
      if (a?.boom && !e.fuse && by === null && dmg > 3) e.fuse = 15 + this.rng.int(45);
      this.emit({ e: 'sound', s: 'mob.sulfur_cube.hit', x: e.x, y: e.y + 0.5, z: e.z });
      return;
    }
    if (e.type === 'voidwyrm') { this.hurtDragon(e, dmg, by); return; }
    if (e.type === 'shellward') {
      if ((e.peek ?? 0) < 0.3) dmg = Math.max(0, dmg - 8);
      if (e.health - dmg < e.maxHealth / 2 && e.health - dmg > 0 && this.rng.chance(0.25)) this.shulkerTeleport(e);
    }
    let fresh = true;
    if (e.hurt > 0) {
      if (dmg <= (e.lastHurt ?? 0)) return;
      const add = dmg - (e.lastHurt ?? 0);
      e.lastHurt = dmg;
      dmg = add;
      fresh = false;
    } else { e.lastHurt = dmg; e.hurt = 10; }
    e.noAct = 0;
    e.health -= dmg;
    if (fresh) { e.vx = e.vx / 2 + kx * knock * 20; e.vz = e.vz / 2 + kz * knock * 20; if (e.onGround) e.vy = Math.max(e.vy, 8); }
    const def = MOBS[e.type as MobType];
    if (by) {
      e.attacker = by; e.provoked = 400;
      if (def.neutral) {
        e.target = by; e.provoked = 400 + this.rng.int(400);
        for (const o of this.entities.values()) if (o.type === e.type && o !== e && Math.abs(o.x - e.x) < 20 && Math.abs(o.z - e.z) < 20 && Math.abs(o.y - e.y) < 10) { o.target = by; o.provoked = 400 + this.rng.int(400); }
      } else if (!def.hostile) e.panic = 80; else e.target = by;
      if (e.type === 'flarewisp' && this.players.has(by)) for (const o of this.entities.values()) if (o.type === 'flarewisp' && o !== e && !o.target && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < 24) o.target = by;
    }
    this.emit({ e: 'sound', s: `mob.${e.type}.hurt`, x: e.x, y: e.y + 0.5, z: e.z });
    if (e.type === 'voidstalker' && !by && e.health > 0 && this.rng.chance(0.9)) this.endermanTeleport(e);
    this.emit({ e: 'particles', k: 'hurt', x: e.x, y: e.y + e.h * 0.6, z: e.z });
    if (e.health <= 0) {
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'death', by: by ?? undefined });
      this.emit({ e: 'sound', s: `mob.${e.type}.death`, x: e.x, y: e.y + 0.5, z: e.z });
      this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + e.h / 2, z: e.z });
      const killer = by ? this.players.get(by) : undefined;
      const siphon = !!killer && heldStack(killer.inv)?.id === I.AMETHYST_SWORD;
      const drop = (st: ItemStack) => {
        if (siphon) { const left = giveItem(killer!.inv, st); this.emit({ e: 'inv', p: killer! }); if (left <= 0) return; st = { ...st, count: left }; }
        this.spawnItem(e.x, e.y + 0.5, e.z, st);
      };
      if (killer || e.fire > 0) {
        for (const dr of def.drops) {
          if (dr.chance !== undefined && !this.rng.chance(dr.chance)) continue;
          const loot = killer ? lvl(heldStack(killer.inv), 'looting') : 0;
          const n = dr.min + this.rng.int(dr.max - dr.min + 1) + (loot > 0 ? this.rng.int(loot + 1) : 0);
          let item = dr.item;
          if (e.fire > 0) { if (item === I.RAW_PORK) item = I.COOKED_PORK; if (item === I.RAW_MUTTON) item = I.COOKED_MUTTON; if (item === I.RAW_POULTRY) item = I.COOKED_POULTRY; }
          if (n > 0) drop({ id: item, count: n });
        }
      }
      if (e.rider) { const r = this.players.get(e.rider); if (r) this.dismount(r); }
      if (e.saddled) this.spawnItem(e.x, e.y + 0.5, e.z, { id: I.SADDLE, count: 1 });
      if (killer && killer.mode === 'survival') this.giveXp(killer, def.xp);
      const wpn = e.type === 'piglin' ? (e.wield === 1 ? I.CROSSBOW : toolId(3, 3)) : e.type === 'piglin_brute' ? toolId(3, 1) : e.type === 'cinderhusk' ? toolId(3, 3) : 0;
      if (wpn && killer && this.rng.chance(0.085)) drop({ id: wpn, count: 1, dmg: Math.floor(this.rng.next() * maxDurability(wpn) * 0.8) });
      if (e.type === 'sulfur_cube' && (e.size ?? 2) > 1) {
        for (let i = 0; i < 2; i++) { const c = this.spawnMob('sulfur_cube', e.x + (this.rng.next() - 0.5) * 0.4, e.y + 0.3, e.z + (this.rng.next() - 0.5) * 0.4, 1); c.persistent = e.persistent; if (e.cname) { c.cname = e.cname; this.emit({ e: 'mobname', id: c.id, name: c.cname }); } }
      }
      if (e.type === 'emberslime' && (e.size ?? 1) > 1) {
        const n = 2 + this.rng.int(3), half = (e.size ?? 2) / 2;
        for (let i = 0; i < n; i++) { const c = this.spawnMob('emberslime', e.x + (this.rng.next() - 0.5) * half * 0.5, e.y + 0.5, e.z + (this.rng.next() - 0.5) * half * 0.5, half); c.target = e.target; c.persistent = e.persistent; }
      }
      this.game?.onMobDeath(e, by);
      this.catalystBloom(e.x, e.y, e.z, def.xp);
    }
  }

  private sizeSulfur(e: Entity, n: number): void {
    e.size = n > 1 ? 2 : 1;
    if (e.size === 2) { e.hw = 0.56; e.h = 1.12; e.health = e.maxHealth = 12; } else { e.hw = 0.31; e.h = 0.62; e.health = e.maxHealth = 4; }
  }

  private sizeCube(e: Entity, n: number): void {
    e.size = n; e.hw = 0.26 * n; e.h = 0.52 * n; e.health = e.maxHealth = n * n;
  }

  spawnMob(type: MobType, x: number, y: number, z: number, size?: number): Entity {
    const def = MOBS[type];
    const e: Entity = {
      id: this.allocId(), kind: 'mob', type, x, y, z, vx: 0, vy: 0, vz: 0, hw: def.hw, h: def.h,
      onGround: false, hitH: false, hitCeil: false, yaw: this.rng.next() * Math.PI * 2,
      health: def.health, maxHealth: def.health, hurt: 0, age: 0, fire: 0, flags: 0,
      target: null, path: null, pathT: 0, wanderT: this.rng.int(100), panic: 0, attackCd: 0, provoked: 0,
    };
    if (type === 'emberslime') this.sizeCube(e, size ?? [1, 2, 4][this.rng.int(3)]);
    if (type === 'sulfur_cube') this.sizeSulfur(e, size ?? 2);
    if (type === 'piglin') { e.wield = this.rng.chance(0.5) ? 1 : 0; if (e.wield) e.flags = 32; }
    if (type === 'piglin_brute') { e.wield = 2; e.persistent = true; }
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    return e;
  }

  tick(): void {
    this.tickCount++;
    this.now += 50;
    if (this.settings.dayCycle) {
      this.timeAcc += timeRate(this.time, this.settings.dayLength, this.settings.nightLength);
      const step = Math.floor(this.timeAcc);
      if (step > 0) { this.time += step; this.timeAcc -= step; }
    }
    if (this.tickCount % 200 === 0) this.emit({ e: 'time' });
    this.tickSculk();
    if (this.tickCount % 200 === 0) for (const p of this.players.values()) if (p.warn && (p.warnT ?? 0) <= this.tickCount) { p.warn--; p.warnT = this.tickCount + 12000; }
    this.tickWeather();
    this.tickSpawners();
    for (const p of this.players.values()) this.tickPlayer(p);
    if (!this.authoritative) return;
    this.info.builds = this.store.raw ? 32 : 6;
    this.info.budget = 20000;
    if (this.tickCount % 10 === 1 || this.players.size !== this.tickingFor) this.refreshTicking();
    if (this.tickCount % 600 === 0) this.info.prune();
    this.rs.tickScheduled();
    this.tickFluids();
    this.tickRandom();
    this.rs.tickBlockEvents();
    this.tickLeafDecay();
    this.tickFalling();
    this.mergeTnt();
    for (const e of [...this.entities.values()]) this.tickEntity(e);
    if (this.tickCount % 20 === 7 || this.endState.summon !== undefined) this.tickEndFight();
    if (this.clouds.length) this.tickClouds();
    if (this.fireworkShows.length) this.fireworkShows = this.fireworkShows.filter((f) => { if (f.t > this.tickCount) return true; this.emit({ e: 'particles', k: 'firework', x: f.x, y: f.y, z: f.z }); this.emit({ e: 'sound', s: 'firework.blast', x: f.x, y: f.y, z: f.z, vol: 3 }); return false; });
    this.runBlasts();
    this.tickPlates();
    this.rs.tickMoving();
    this.tickHoppers();
    this.tickWarps();
    this.tickFurnaces();
    this.mischief.tick();
    if (this.authoritative) this.crucible.tick();
    this.starfall.tick();
    this.tickBlueprints();
    this.tickFire();
    if (this.game) this.game.tick();
    else {
      this.naturalSpawn();
      if (this.tickCount % 20 === 0) for (const p of this.players.values()) if (!p.dead) this.populateVillages(p);
    }
  }

  setWeather(w: Weather, duration?: number): void {
    this.weather = w;
    this.weatherTimer = duration ?? (w === 'clear' ? 6000 + this.rng.int(12000) : 2400 + this.rng.int(6000));
    this.emit({ e: 'weather', w, d: this.settings.weatherCycle ? this.weatherTimer : undefined });
  }

  private tickWeather(): void {
    if (!this.authoritative) return;
    if (this.settings.weatherCycle && --this.weatherTimer <= 0) {
      if (this.weather === 'clear') this.setWeather(this.rng.chance(0.25) ? 'thunder' : 'rain');
      else this.setWeather('clear');
    }
    const outside = this.weather === 'thunder' ? [...this.players.values()].filter((o) => dimOf(o.x) === 'overworld') : [];
    if (outside.length && this.rng.chance(1 / 160)) {
      const ps = outside;
      const p = ps[this.rng.int(ps.length)];
      const x = Math.floor(p.x + (this.rng.next() - 0.5) * 80), z = Math.floor(p.z + (this.rng.next() - 0.5) * 80);
      if (this.store.isLoaded(x, z)) {
        let y = WORLD_HEIGHT - 1;
        while (y > 0 && blockId(this.get(x, y, z)) === 0) y--;
        this.emit({ e: 'lightning', x: x + 0.5, y: y + 1, z: z + 0.5 });
        for (const op of this.players.values()) {
          if (Math.hypot(op.x - x, op.z - z) < 3 && Math.abs(op.y - y) < 4) { this.damage(op, 5, 'fire', x, z); op.fireT = 160; }
        }
      }
    }
  }

  private tickPlayer(p: SimPlayer): void {
    if (p.hurtCd > 0) p.hurtCd--;
    const held = heldStack(p.inv);
    const hid = held?.id ?? 0;
    if (hid !== p.eqId) { if (p.eqId !== undefined) p.strengthAt = this.now; p.eqId = hid; }
    if (p.riding === undefined && this.now - p.lastMove > 150 && p.vel) { p.vel = { x: 0, y: 0, z: 0 }; p.speed = 0; p.vref = undefined; }
    if (p.dead || !this.authoritative) return;
    const si = spearIndex(hid);
    if (si < 0 || !(p.flags & MF.CHARGE)) p.charge = undefined;
    else {
      if (!p.charge) p.charge = { t0: this.now, hits: {}, done: false };
      if (!p.charge.done) this.tickCharge(p, si);
    }
    const f = p.flags;
    let changed = false;
    this.tickPortal(p);
    if (p.mode === 'survival' && !p.travel) {
      const fbx = Math.floor(p.x), fby = Math.floor(p.y + 0.05), fbz = Math.floor(p.z);
      if (blockId(this.get(fbx, fby, fbz)) === B.FIRE) p.fireT = Math.max(p.fireT, 160);
      if (!(f & MF.CROUCH) && this.get(fbx, Math.floor(p.y - 0.05), fbz) === B.MAGMA_BLOCK && p.y - Math.floor(p.y) < 0.02 && this.tickCount % 10 === 0) this.damage(p, 1, 'fire', p.x, p.z, false);
      const camp = this.get(fbx, Math.floor(p.y - 0.05), fbz);
      if (isCampfire(blockId(camp)) && (blockMeta(camp) & CAMPFIRE_LIT) && p.y - Math.floor(p.y - 0.05) < 0.5 && this.tickCount % 10 === 0) this.damage(p, blockId(camp) === CB.SOUL_CAMPFIRE ? 2 : 1, 'fire', p.x, p.z, false);
    }
    if (p.mode === 'survival') {
      const med = sampleMedium(this.store, p.x, p.y, p.z, f & MF.LAVA ? 0.3 : 0.15, f & MF.CROUCH ? 1.5 : 1.8, 1.62);
      if (med.lava) { p.fireT = 300; if (--p.t.lava <= 0) { p.t.lava = 10; this.damage(p, 4, 'lava', p.x, p.z, false); } }
      if (med.water || (f & MF.WATER && !med.lava)) p.fireT = 0;
      if ((p.fireT > 0) !== !!p.wasFire) { p.wasFire = p.fireT > 0; changed = true; }
      if (p.fireT > 0) { p.fireT--; if (--p.t.fire <= 0) { p.t.fire = 20; if (!med.lava) this.damage(p, 1, 'fire', p.x, p.z, false); } }
      if (p.absorbT && --p.absorbT <= 0) { p.absorb = 0; changed = true; }
      if (p.witherT && p.witherT > 0) { if (p.witherT-- % 40 === 0) this.damage(p, 1, 'wither', p.x, p.z, false, true); }
      if (p.nauseaT && p.nauseaT > 0) p.nauseaT--;
      if (this.tickCount % 20 === 0 && (p.nauseaT ?? 0) < 120 && sulfurGas(this.store, p.x, p.y, p.z)) { p.nauseaT = 240; this.emit({ e: 'effect', p, k: 'nausea', t: 240 }); }
      if (p.regenT && p.regenT > 0) { if (p.regenT-- % 25 === 0 && p.health < 20) { p.health = Math.min(20, p.health + 1); changed = true; } }
      if (f & MF.EYE_WATER && bubbleColumn(this.store, p.x, p.y + 1.62, p.z)) { if (p.air < 300) { p.air = 300; changed = true; } }
      else if (f & MF.EYE_WATER) {
        const resp = lvl(p.inv.armor[0], 'respiration');
        if (resp <= 0 || this.rng.int(resp + 1) === 0) p.air--;
        if (p.air <= 0) { p.air = 0; if (--p.t.drown <= 0) { p.t.drown = 20; this.damage(p, 2, 'drown', p.x, p.z, false, true); } }
        if (p.air % 20 === 0) changed = true;
      } else if (p.air < 300) { p.air = Math.min(300, p.air + 5); changed = true; }
      const hb = getBlock(this.get(Math.floor(p.x), Math.floor(p.y + ((f & MF.PRONE) || ((f & MF.WATER) && (f & MF.SPRINT)) ? 0.4 : f & MF.CROUCH ? 1.27 : 1.62)), Math.floor(p.z)));
      if (hb.solid && hb.opaque && hb.render === 'cube' && this.store.isLoaded(Math.floor(p.x), Math.floor(p.z)) && !(p.rtpSettle !== undefined && this.tickCount <= p.rtpSettle)) { p.t.suffocate = (p.t.suffocate ?? 10) - 1; if (p.t.suffocate <= 0) { p.t.suffocate = 10; this.damage(p, 1, 'suffocate', p.x, p.z, false, true); } }
      if (f & MF.CACTUS) { if (--p.t.cactus <= 0) { p.t.cactus = 10; this.damage(p, 1, 'cactus', p.x, p.z, false); } }
      if (p.y < -8) { if (--p.t.void <= 0) { p.t.void = 10; this.damage(p, 4, 'void', p.x, p.z, false, true); } }
      if (this.difficulty === 'peaceful') {
        if (this.tickCount % 20 === 0) {
          if (p.health < 20) { p.health = Math.min(20, p.health + 1); changed = true; }
          if (p.food < 20) { p.food = Math.min(20, p.food + 1); changed = true; }
        }
      } else {
        while (p.exh >= 4) {
          p.exh -= 4;
          if (p.sat > 0) p.sat = Math.max(0, p.sat - 1);
          else { p.food = Math.max(0, p.food - 1); changed = true; }
        }
        if (p.food >= 18 && p.health < 20) {
          if (++p.t.regen >= (p.sat > 0 && p.food >= 20 ? 10 : 80)) { p.t.regen = 0; p.health = Math.min(20, p.health + 1); p.exh += 6; changed = true; }
        } else if (p.food <= 0) {
          if (++p.t.starve >= 80) {
            p.t.starve = 0;
            const floor = this.difficulty === 'easy' ? 10 : this.difficulty === 'normal' ? 1 : 0;
            if (p.health > floor) this.damage(p, 1, 'starve', p.x, p.z, false, true);
          }
        }
      }
    } else {
      if (p.air < 300) { p.air = 300; changed = true; }
      if (p.health < 20 || p.food < 20) { p.health = 20; p.food = 20; changed = true; }
    }
    if (changed) this.emit({ e: 'vitals', p });
  }

  private fluidWorld: FluidWorld = {
    get: (x, y, z) => this.get(x, y, z),
    guard: (fx, fz, x, z) => !this.haven || this.claims.sameOwner(fx, fz, x, z),
    set: (x, y, z, v) => this.setBlockNoFluid(x, y, z, v),
    loaded: (x, z) => this.store.isLoaded(x, z),
    schedule: (x, y, z, d) => this.scheduleFluid(x, y, z, d),
    breakDrop: (x, y, z, v) => this.spawnDrops(x, y, z, v, null, true),
  };

  private setBlockNoFluid(x: number, y: number, z: number, v: number): void {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    const old = this.get(x, y, z);
    if (old === v) return;
    this.store.setBlock(x, y, z, v);
    this.emit({ e: 'block', x, y, z, v, old });
    if (this.authoritative) { this.rs.blockChanged(x, y, z, old, v); this.rs.observe(x, y, z); }
    this.checkSupport(x, y + 1, z);
    const nid = isWaterPlant(blockId(v)) ? B.WATER : blockId(v), oid = isWaterPlant(blockId(old)) ? B.WATER : blockId(old);
    if (nid === B.LAVA || oid === B.LAVA || nid === B.WATER || oid === B.WATER) {
      for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const n0 = blockId(this.get(x + dx, y + dy, z + dz)), n = isWaterPlant(n0) ? B.WATER : n0;
        if ((n === B.WATER && (nid === B.LAVA || oid === B.LAVA)) || (n === B.LAVA && (nid === B.WATER || oid === B.WATER))) this.scheduleFluid(x + dx, y + dy, z + dz, 1);
      }
    }
    this.fluidContact(x, y, z, nid);
  }

  private fluidContact(x: number, y: number, z: number, nid: number): void {
    if (nid !== B.LAVA && nid !== B.WATER) return;
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const n0 = blockId(this.get(x + dx, y + dy, z + dz)), n = isWaterPlant(n0) ? B.WATER : n0;
      if (nid === B.LAVA && n === B.WATER && dy !== -1) { this.scheduleFluid(x, y, z, 1); return; }
      if (nid === B.WATER && n === B.LAVA && dy !== 1) this.scheduleFluid(x + dx, y + dy, z + dz, 1);
    }
  }

  private moveEntities(cells: { x: number; y: number; z: number; sticky: boolean; slime?: boolean }[], dir: number, from: number, to: number): void {
    const [dx, dy, dz] = DIR6[dir];
    const axis = dx ? 0 : dy ? 1 : 2, sgn = dx + dy + dz;
    const shift = new Map<Entity | SimPlayer, number>();
    const launch = new Set<Entity | SimPlayer>();
    const bodies: { o: Entity | SimPlayer; hw: number; h: number }[] = [];
    for (const e of this.entities.values()) if (e.kind !== 'mob' || e.health > 0) bodies.push({ o: e, hw: e.hw, h: e.h });
    for (const p of this.players.values()) if (!p.dead && !(p.flags & MF.FLY && p.mode === 'creative' && false)) bodies.push({ o: p, hw: 0.3, h: p.flags & MF.CROUCH ? 1.5 : 1.8 });
    for (const c of cells) {
      const off = -(1 - to);
      const bx = c.x + dx * off, by = c.y + dy * off, bz = c.z + dz * off;
      const box = [bx, by, bz, bx + 1, by + 1, bz + 1];
      for (const b of bodies) {
        const o = b.o;
        if (Math.abs(o.x - bx - 0.5) > 2 || Math.abs(o.z - bz - 0.5) > 2 || Math.abs(o.y - by) > 3) continue;
        const lo = [o.x - b.hw, o.y, o.z - b.hw], hi = [o.x + b.hw, o.y + b.h, o.z + b.hw];
        const hits = lo[0] < box[3] && hi[0] > box[0] && lo[1] < box[4] && hi[1] > box[1] && lo[2] < box[5] && hi[2] > box[2];
        let need = 0;
        if (hits) need = (sgn > 0 ? box[3 + axis] - lo[axis] : hi[axis] - box[axis]) + 0.01;
        else if (c.sticky && dir !== 3) {
          const prevTop = box[4] - dy * (to - from);
          const over = lo[0] < box[3] && hi[0] > box[0] && lo[2] < box[5] && hi[2] > box[2];
          if (over && Math.abs(o.y - prevTop) < 0.1) need = to - from;
        }
        if (need > 0) { shift.set(o, Math.max(shift.get(o) ?? 0, Math.min(1.01, need))); if (c.slime && hits && to >= 1) launch.add(o); }
      }
    }
    for (const [o, n] of shift) {
      o.x += dx * n; o.y += dy * n; o.z += dz * n;
      if ('inv' in o) { (o as SimPlayer).peakY = o.y; this.emit({ e: 'tp', p: o as SimPlayer }); }
    }
    for (const o of launch) {
      if ('inv' in o) this.emit({ e: 'knock', p: o as SimPlayer, x: dx, y: dy > 0 ? 1 : dy < 0 ? -1 : 0.01, z: dz, set: dy !== 0 });
      else { const e = o as Entity; if (dx) e.vx = dx * 20; if (dy) e.vy = dy * 20; if (dz) e.vz = dz * 20; }
    }
  }

  primeTnt(x: number, y: number, z: number, fuse: number, vx?: number, vy?: number, vz?: number): void {
    if (blockId(this.get(x, y, z)) !== B.TNT) return;
    this.setBlock(x, y, z, 0);
    this.spawnPrimed(x + 0.5, y, z + 0.5, fuse, vx, vy, vz);
    this.emit({ e: 'sound', s: 'tnt.primed', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
  }

  spawnPrimed(x: number, y: number, z: number, fuse: number, vx?: number, vy?: number, vz?: number): Entity {
    const a = this.rng.next() * Math.PI * 2;
    const e: Entity = {
      id: this.allocId(), kind: 'tnt', type: 'tnt', x, y, z, vx: vx ?? -Math.sin(a) * 0.4, vy: vy ?? 4, vz: vz ?? -Math.cos(a) * 0.4,
      hw: 0.49, h: 0.98, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, fuse, count: 1,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    return e;
  }

  private tickTnt(e: Entity): void {
    const med = sampleMedium(this.store, e.x, e.y, e.z, e.hw, e.h, 0.5);
    if (med.water || med.lava) { this.pushByFluid(e, 0.3); e.vx *= 0.9; e.vz *= 0.9; e.vy *= 0.9; }
    e.vy -= 0.8;
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    e.vx *= 0.98; e.vy *= 0.98; e.vz *= 0.98;
    if (e.onGround) { e.vx *= 0.7; e.vz *= 0.7; e.vy *= -0.5; if (Math.abs(e.vy) < 1) e.vy = 0; }
    e.fuse = (e.fuse ?? 80) - 1;
    e.flags = (e.fuse >> 2) & 1;
    if (e.fuse > 0) return;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    for (let k = 0; k < (e.count ?? 1); k++) this.blasts.push({ x: e.x, y: e.y + 0.0625, z: e.z, power: 4 });
  }

  private blasts: { x: number; y: number; z: number; power: number }[] = [];

  placeCart(p: SimPlayer | null, x: number, y: number, z: number, kind: boolean | CartType): Entity | null {
    const rv = this.get(x, y, z);
    if (!isRail(blockId(rv))) return null;
    const shape = railShape(rv);
    const e: Entity = {
      id: this.allocId(), kind: 'cart', type: kind === true ? 'tntcart' : kind === false ? 'cart' : kind, x: x + 0.5, y: y + 1 / 16 + railHeight(shape, 0.5, 0.5), z: z + 0.5, vx: 0, vy: 0, vz: 0,
      hw: 0.49, h: 0.7, onGround: true, hitH: false, hitCeil: false, yaw: p ? p.yaw : 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, wob: 0, fall: 0,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    this.emit({ e: 'sound', s: 'place.stone', x: e.x, y: e.y, z: e.z });
    return e;
  }

  boatCap(e: Entity): number { return e.chest ? 1 : 2; }
  boatLoad(e: Entity): number { return (e.rider ? 1 : 0) + (e.rider2 ? 1 : 0) + (e.crew?.length ?? 0); }

  mount(p: SimPlayer, e: Entity): boolean {
    const strider = e.type === 'lavastrider' && !!e.saddled;
    if (p.riding !== undefined || p.dead) return false;
    if (e.kind === 'boat') {
      if (this.boatLoad(e) >= this.boatCap(e)) return false;
      if (!e.rider) e.rider = p.id; else e.rider2 = p.id;
    } else {
      if ((!strider && (e.kind !== 'cart' || e.type !== 'cart')) || e.rider) return false;
      e.rider = p.id;
    }
    p.riding = e.id;
    p.x = e.x; p.y = e.y + rideOffset(e); p.z = e.z; p.peakY = p.y;
    this.emit({ e: 'ride', p, id: e.id, seat: e.rider2 === p.id ? 1 : 0 });
    return true;
  }

  private dismountSpot(e: Entity): [number, number, number] {
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    const tries: [number, number][] = [[-fz, fx], [fz, -fx], [fx * 1.2, fz * 1.2], [-fx * 1.2, -fz * 1.2], [-fz + fx, fx + fz], [fz + fx, -fx + fz], [-fz - fx, fx - fz], [fz - fx, -fx - fz]];
    for (const [ox, oz] of tries) for (const dy of [0, 1, -1]) {
      const x = e.x + ox * 1.1, z = e.z + oz * 1.1, y = Math.floor(e.y) + dy;
      const bx = Math.floor(x), bz = Math.floor(z);
      const floor = this.get(bx, y - 1, bz);
      if (!isSolid(floor) || isSolid(this.get(bx, y, bz)) || isSolid(this.get(bx, y + 1, bz))) continue;
      if (blockId(this.get(bx, y, bz)) === B.LAVA) continue;
      return [x, y + 0.01, z];
    }
    return [e.x, e.y + 0.75, e.z];
  }

  dismount(p: SimPlayer): void {
    if (p.riding === undefined) return;
    const e = this.entities.get(p.riding);
    p.riding = undefined;
    if (e) {
      if (e.rider === p.id) { e.rider = e.rider2; e.rider2 = undefined; }
      else if (e.rider2 === p.id) e.rider2 = undefined;
      if (e.kind === 'boat') { const [x, y, z] = this.dismountSpot(e); p.x = x; p.y = y; p.z = z; }
      else { p.x = e.x; p.y = e.y + 0.75; p.z = e.z; }
      if (e.rider) { const d = this.players.get(e.rider); if (d) this.emit({ e: 'ride', p: d, id: e.id, seat: 0 }); }
    }
    p.peakY = p.y;
    this.emit({ e: 'ride', p, id: -1 });
    this.emit({ e: 'tp', p });
  }

  private cartFuse(e: Entity, fuse: number): void {
    if (e.type !== 'tntcart' || (e.fuse !== undefined && e.fuse >= 0 && e.fuse <= fuse)) return;
    e.fuse = fuse;
    this.emit({ e: 'sound', s: 'tnt.primed', x: e.x, y: e.y, z: e.z });
  }

  private cartExplode(e: Entity, bonus: number): void {
    if (!this.entities.has(e.id)) return;
    this.removeCart(e, false);
    this.blasts.push({ x: e.x, y: e.y + 0.35, z: e.z, power: 4 + this.rng.next() * 1.5 * Math.min(5, bonus) });
  }

  placeBoat(p: SimPlayer, x: number, y: number, z: number, wood: number, chest = false): boolean {
    const v = this.get(x, y, z), here = blockId(v);
    const onWater = here === B.WATER;
    if (!onWater && !isReplaceable(v)) return false;
    if (!onWater && !isSolid(this.get(x, y - 1, z)) && blockId(this.get(x, y - 1, z)) !== B.WATER) return false;
    const e: Entity = {
      id: this.allocId(), kind: 'boat', type: 'boat', wood, chest: chest || undefined, x: x + 0.5, y: onWater ? y + 0.6 : y, z: z + 0.5, vx: 0, vy: 0, vz: 0, drot: 0, bdmg: 0,
      hw: 0.6875, h: 0.5625, onGround: false, hitH: false, hitCeil: false, yaw: p.yaw, health: 4, maxHealth: 4, hurt: 0, age: 0, fire: 0, flags: 0,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    this.emit({ e: 'sound', s: 'place.wood', x: e.x, y: e.y, z: e.z });
    return true;
  }

  private removeBoat(e: Entity, drop: boolean, wreck = false): void {
    for (const id of [e.rider, e.rider2]) if (id) { const r = this.players.get(id); if (r && r.riding === e.id) this.dismount(r); }
    for (const mid of e.crew ?? []) { const m = this.entities.get(mid); if (m) { m.inBoat = undefined; m.y += 0.4; } }
    e.crew = undefined;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    const ck = posKey(CARGO_X + e.id, -64, 0), cargo = this.blockEntities.get(ck);
    if (cargo) {
      for (const p of this.players.values()) if (p.screen.type === 'chest' && p.screen.x === CARGO_X + e.id && p.screen.y === -64) this.closeScreen(p);
      this.blockEntities.delete(ck);
      if (drop || wreck) for (const s of cargo.items) if (s) this.spawnItem(e.x, e.y + 0.3, e.z, s);
    }
    if (wreck) {
      const plank = PLANK_ITEMS[e.wood ?? 0] ?? B.OAK_PLANKS;
      this.spawnItem(e.x, e.y + 0.4, e.z, { id: plank, count: 3 });
      this.spawnItem(e.x, e.y + 0.4, e.z, { id: I.STICK, count: 2 });
      if (e.chest) this.spawnItem(e.x, e.y + 0.4, e.z, { id: B.CHEST, count: 1 });
      return;
    }
    if (drop) this.spawnItem(e.x, e.y + 0.4, e.z, { id: (e.chest ? I.CHEST_BOAT_BASE : I.BOAT_BASE) + (e.wood ?? 0), count: 1 });
  }

  boatCargo(e: Entity): (ItemStack | null)[] | null {
    if (e.kind !== 'boat' || !e.chest) return null;
    const k = posKey(CARGO_X + e.id, -64, 0);
    let be = this.blockEntities.get(k);
    if (!be) { be = { type: 'chest', items: new Array(27).fill(null) }; this.blockEntities.set(k, be); }
    return be.items;
  }

  private openBoatCargo(p: SimPlayer, e: Entity): void {
    if (p.screen.type) this.closeScreen(p);
    this.boatCargo(e);
    p.screen = { type: 'chest', x: CARGO_X + e.id, y: -64, z: 0 };
    p.screenTitle = `${WOOD_NAMES[e.wood ?? 0]} Boat with Chest`;
    p.inv.craftSize = 2;
    this.emit({ e: 'screen', p });
    this.emit({ e: 'inv', p });
  }

  private hitBoat(p: SimPlayer, e: Entity): boolean {
    if (Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) > 6 || this.now - p.lastAttack < 100) return false;
    if (p.riding === e.id) return false;
    p.lastAttack = this.now;
    const dmg = Math.max(1, this.strike(p).dmg);
    e.hurt = 10;
    e.wob = -(e.wob ?? 1) || 1;
    e.bdmg = (e.bdmg ?? 0) + dmg * 10;
    this.emit({ e: 'sound', s: 'place.wood', x: e.x, y: e.y, z: e.z });
    if (p.mode === 'creative' || e.bdmg > 40) this.removeBoat(e, p.mode !== 'creative');
    return true;
  }

  private boatWater(x: number, y: number, z: number): number | null {
    for (let dy = 1; dy >= -1; dy--) {
      const by = Math.floor(y) + dy, v = this.get(Math.floor(x), by, Math.floor(z));
      if (blockId(v) === B.WATER) { const above = blockId(this.get(Math.floor(x), by + 1, Math.floor(z))); return above === B.WATER ? by + 1 : by + 0.9; }
    }
    return null;
  }

  private boatFriction(e: Entity): number {
    let sum = 0, n = 0;
    const y = Math.floor(e.y - 0.05);
    for (const [ox, oz] of [[0, 0], [-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
      const v = this.get(Math.floor(e.x + ox), y, Math.floor(e.z + oz));
      if (!isSolid(v)) continue;
      sum += slipperiness(v); n++;
    }
    return n ? sum / n : 0.6;
  }

  private tickBoat(e: Entity): void {
    e.age++;
    if (e.hurt > 0) e.hurt--;
    if ((e.bdmg ?? 0) > 0) e.bdmg = Math.max(0, e.bdmg! - 1);
    for (const k of ['rider', 'rider2'] as const) {
      const id = e[k];
      if (!id) continue;
      const pl = this.players.get(id);
      if (!pl || pl.riding !== e.id || pl.dead) e[k] = undefined;
    }
    if (!e.rider && e.rider2) { e.rider = e.rider2; e.rider2 = undefined; }
    if (e.crew) e.crew = e.crew.filter((id) => { const m = this.entities.get(id); return !!m && m.health > 0 && m.inBoat === e.id; });
    const r = e.rider ? this.players.get(e.rider) : undefined;
    const f = r?.flags ?? 0;
    const surf = this.boatWater(e.x, e.y, e.z);
    const topV = this.get(Math.floor(e.x), Math.floor(e.y + e.h + 0.05), Math.floor(e.z));
    const under = blockId(topV) === B.WATER && surf !== null && surf > e.y + e.h + 0.05;
    const inWater = !under && surf !== null && e.y < surf + 0.05;
    let inv: number;
    if (under) { inv = 0.45; e.sunk = (e.sunk ?? 0) + 1; }
    else { e.sunk = 0; inv = inWater ? 0.9 : e.onGround ? this.boatFriction(e) : 0.9; }
    if (under && (e.sunk ?? 0) >= 60) {
      for (const id of [e.rider, e.rider2]) if (id) { const pl = this.players.get(id); if (pl) this.dismount(pl); }
      for (const mid of e.crew ?? []) { const m = this.entities.get(mid); if (m) m.inBoat = undefined; }
      e.crew = undefined;
    }
    e.vx *= inv; e.vz *= inv;
    e.drot = (e.drot ?? 0) * inv;
    if (inWater) { e.vy += (surf! - 0.1 - e.y) * 6 - e.vy * 0.25; }
    else if (under) { e.vy = Math.min(e.vy + 0.8, 2); }
    else e.vy -= 0.8;
    const bc = bubbleColumn(this.store, e.x, e.y + 0.2, e.z);
    if (bc) e.vy = bc > 0 ? Math.min(14, e.vy + 1.4) : Math.max(-6, e.vy - 0.6);
    let paddles = 0;
    if (r) {
      const L = (f & MF.LEFT) !== 0, R = (f & MF.RIGHT) !== 0, U = (f & MF.FORWARD) !== 0, D = (f & MF.BACK) !== 0;
      let acc = 0;
      if (L) e.drot! += 1;
      if (R) e.drot! -= 1;
      if (R !== L && !U && !D) acc += 0.005;
      if (U) acc += 0.04;
      if (D) acc -= 0.005;
      e.vx += -Math.sin(e.yaw) * acc * 20; e.vz += -Math.cos(e.yaw) * acc * 20;
      if ((R && !L) || U) paddles |= 2;
      if ((L && !R) || U) paddles |= 4;
    }
    e.yaw += (e.drot ?? 0) * Math.PI / 180;
    if (Math.abs(e.vx) < 0.003) e.vx = 0;
    if (Math.abs(e.vz) < 0.003) e.vz = 0;
    const wasGround = e.onGround;
    const y0 = e.y;
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (e.hitH) { e.vx *= 0.3; e.vz *= 0.3; }
    if (!inWater && !under && !e.onGround && e.y < y0) e.fall = (e.fall ?? 0) + (y0 - e.y);
    else if (inWater || under) e.fall = 0;
    if (e.onGround && !wasGround) {
      const fell = e.fall ?? 0;
      e.fall = 0;
      if (fell > 3 && this.boatWater(e.x, e.y, e.z) === null) {
        for (const id of [e.rider, e.rider2]) if (id) { const pl = this.players.get(id); if (pl) this.damage(pl, Math.ceil(fell - 3), 'fall', pl.x, pl.z, false, true); }
        this.removeBoat(e, false, true);
        return;
      }
    }
    if (e.y < -64) { this.removeBoat(e, false); return; }
    if (this.boatLoad(e) < this.boatCap(e) && e.age % 2 === 0) {
      for (const m of this.entities.values()) {
        if (m.kind !== 'mob' || m.inBoat !== undefined || m.health <= 0 || m.rider) continue;
        if (m.hw * 2 >= e.hw * 2 || m.type === 'voidwyrm' || m.type === 'riftcore' || m.type === 'shellward' || m.type === 'wailer' || m.type === 'quartermaster' || m.type === 'rival') continue;
        if (Math.abs(m.x - e.x) > e.hw + m.hw + 0.2 || Math.abs(m.z - e.z) > e.hw + m.hw + 0.2 || m.y > e.y + e.h || m.y + m.h < e.y) continue;
        (e.crew ??= []).push(m.id);
        m.inBoat = e.id;
        if (this.boatLoad(e) >= this.boatCap(e)) break;
      }
    }
    const seats: ({ p: SimPlayer } | { m: Entity })[] = [];
    if (r) seats.push({ p: r });
    if (e.rider2) { const p2 = this.players.get(e.rider2); if (p2) seats.push({ p: p2 }); }
    for (const id of e.crew ?? []) { const m = this.entities.get(id); if (m) seats.push({ m }); }
    const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
    seats.forEach((s, i) => {
      const off = seats.length > 1 ? (i === 0 ? 0.2 : -0.6) : 0;
      const x = e.x + fx * off, z = e.z + fz * off;
      if ('p' in s) { s.p.x = x; s.p.y = e.y + rideOffset(e); s.p.z = z; s.p.peakY = s.p.y; s.p.vel = { x: e.vx, y: e.vy, z: e.vz }; }
      else { s.m.x = x; s.m.y = e.y + 0.2; s.m.z = z; s.m.yaw = e.yaw; }
    });
    e.flags = (e.hurt > 0 ? 1 : 0) | paddles | (seats.length > 1 ? 8 : 0) | (e.chest ? 16 : 0);
  }

  private removeCart(e: Entity, drop: boolean): void {
    if (e.rider) { const r = this.players.get(e.rider); if (r) this.dismount(r); }
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    const ck = posKey(CARGO_X + e.id, -64, 0), cargo = this.blockEntities.get(ck);
    if (cargo) {
      for (const p of this.players.values()) if (p.screen.type === 'chest' && p.screen.x === CARGO_X + e.id && p.screen.y === -64) this.closeScreen(p);
      this.blockEntities.delete(ck);
      if (drop) for (const s of cargo.items) if (s) this.spawnItem(e.x, e.y + 0.3, e.z, s);
    }
    if (!drop) return;
    if (e.type === 'hoppercart' || e.type === 'chestcart') { this.spawnItem(e.x, e.y + 0.3, e.z, { id: e.type === 'hoppercart' ? I.HOPPER_MINECART : I.CHEST_MINECART, count: 1 }); return; }
    this.spawnItem(e.x, e.y + 0.3, e.z, { id: I.MINECART, count: 1 });
    if (e.type === 'tntcart') this.spawnItem(e.x, e.y + 0.3, e.z, { id: B.TNT, count: 1 });
  }

  cargo(e: Entity): (ItemStack | null)[] | null {
    if (e.kind !== 'cart' || (e.type !== 'hoppercart' && e.type !== 'chestcart')) return null;
    const k = posKey(CARGO_X + e.id, -64, 0);
    let be = this.blockEntities.get(k);
    if (!be) { be = { type: 'chest', items: new Array(e.type === 'hoppercart' ? 5 : 27).fill(null) }; this.blockEntities.set(k, be); }
    return be.items;
  }

  private cartAt(x: number, y: number, z: number): Entity | null {
    for (const e of this.entities.values()) if (e.kind === 'cart' && (e.type === 'hoppercart' || e.type === 'chestcart') && Math.floor(e.x) === x && Math.floor(e.y) === y && Math.floor(e.z) === z) return e;
    return null;
  }

  private openCargo(p: SimPlayer, e: Entity): void {
    if (p.screen.type) this.closeScreen(p);
    this.cargo(e);
    p.screen = { type: 'chest', x: CARGO_X + e.id, y: -64, z: 0 };
    p.screenTitle = e.type === 'hoppercart' ? 'Minecart with Hopper' : 'Minecart with Chest';
    p.inv.craftSize = 2;
    this.emit({ e: 'screen', p });
    this.emit({ e: 'inv', p });
  }

  private tickHopperCart(e: Entity): void {
    if (!this.authoritative || e.off) return;
    const items = this.cargo(e)!;
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    const put = (s: ItemStack): boolean => {
      const max = getItem(s.id)?.maxStack ?? 64;
      const at = items.findIndex((t) => t && t.id === s.id && !t.dmg && !s.dmg && !t.en && !s.en && t.count < max);
      const slot = at >= 0 ? at : items.findIndex((t) => !t);
      if (slot < 0) return false;
      if (items[slot]) items[slot]!.count++; else items[slot] = { ...cloneStack(s)!, count: 1 };
      return true;
    };
    let moved = false;
    const above = this.containerSlots(bx, by + 1, bz);
    if (above) {
      const aid = blockId(this.get(bx, by + 1, bz));
      outer: for (const group of above) {
        const order = aid === B.FURNACE || aid === B.FURNACE_LIT ? [2] : group.map((_, i) => i);
        for (const i of order) {
          const s = group[i];
          if (!s || !put(s)) continue;
          s.count--; if (s.count <= 0) group[i] = null;
          this.containerTouched(bx, by + 1, bz);
          moved = true;
          break outer;
        }
      }
    }
    for (const it of this.entities.values()) {
      if (it.kind !== 'item' || !it.item || (it.pickupDelay ?? 0) > 0) continue;
      if (Math.abs(it.x - e.x) > 0.75 || Math.abs(it.z - e.z) > 0.75 || it.y < e.y - 0.25 || it.y > e.y + 1.5) continue;
      let n = 0;
      while (n < it.item.count && put(it.item)) n++;
      if (!n) continue;
      moved = true;
      if (n >= it.item.count) { this.entities.delete(it.id); this.emit({ e: 'remove', id: it.id, why: 'pickup' }); }
      else it.item.count -= n;
    }
    if (moved) this.emit({ e: 'container', key: posKey(CARGO_X + e.id, -64, 0) });
  }

  placeFrame(x: number, y: number, z: number, nx: number, ny: number, nz: number, glow: boolean, yaw = 0, item?: ItemStack | null): Entity | null {
    const f = SIX.findIndex(([a, b, c]) => a === nx && b === ny && c === nz);
    if (f < 0 || !isSolid(this.get(x, y, z)) || isSolid(this.get(x + nx, y + ny, z + nz))) return null;
    for (const o of this.entities.values()) if (o.kind === 'frame' && o.face === f && o.sup && o.sup[0] === x && o.sup[1] === y && o.sup[2] === z) return null;
    const rot = ny !== 0 ? ((Math.round(-yaw / (Math.PI / 2)) % 4) + 4) % 4 * 2 : 0;
    return this.spawnFrame(x, y, z, f, glow, item ?? null, ny > 0 ? (8 - rot) % 8 : rot, true);
  }

  spawnFrame(x: number, y: number, z: number, f: number, glow: boolean, item: ItemStack | null, rot = 0, sound = false): Entity {
    const [nx, ny, nz] = SIX[f], o = 0.5 + 1 / 32;
    const e: Entity = {
      id: this.allocId(), kind: 'frame', type: glow ? 'glowframe' : 'frame', x: x + 0.5 + nx * o, y: y + 0.5 + ny * o - 0.375, z: z + 0.5 + nz * o, vx: 0, vy: 0, vz: 0,
      hw: 0.375, h: 0.75, onGround: true, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: f | (rot << 3),
      sup: [x, y, z], face: f, rot, item: item ? { ...cloneStack(item)!, count: 1 } : undefined, persistent: true,
    };
    this.entities.set(e.id, e);
    this.emit({ e: 'spawn', ent: e });
    if (sound) this.emit({ e: 'sound', s: 'frame.place', x: e.x, y: e.y + 0.375, z: e.z });
    return e;
  }

  private frameSync(e: Entity): void { e.flags = (e.face ?? 0) | ((e.rot ?? 0) << 3); }

  breakFrame(e: Entity, drop: boolean): void {
    if (!this.entities.has(e.id)) return;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    this.emit({ e: 'sound', s: 'frame.break', x: e.x, y: e.y + 0.375, z: e.z });
    if (!drop) return;
    if (e.item) this.spawnItem(e.x, e.y + 0.375, e.z, e.item);
    this.spawnItem(e.x, e.y + 0.375, e.z, { id: e.type === 'glowframe' ? I.GLOW_ITEM_FRAME : I.ITEM_FRAME, count: 1 });
  }

  private tickFrame(e: Entity): void {
    if (!this.authoritative || ++e.age % 10) return;
    const s = e.sup!, [nx, ny, nz] = SIX[e.face ?? 0];
    if (!this.store.isLoaded(s[0], s[2])) return;
    if (!isSolid(this.get(s[0], s[1], s[2])) || isSolid(this.get(s[0] + nx, s[1] + ny, s[2] + nz))) this.breakFrame(e, true);
  }

  private useFrame(p: SimPlayer, e: Entity): boolean {
    if (Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) > 6 || !this.canBuild(p)) return false;
    if (e.item) {
      e.rot = ((e.rot ?? 0) + 1) % 8;
      this.frameSync(e);
      this.emit({ e: 'sound', s: 'frame.rotate', x: e.x, y: e.y + 0.375, z: e.z });
      return true;
    }
    const held = heldStack(p.inv);
    if (!held) return false;
    e.item = { ...cloneStack(held)!, count: 1 };
    e.rot = 0;
    this.frameSync(e);
    if (p.mode === 'survival') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    this.emit({ e: 'sound', s: 'frame.add', x: e.x, y: e.y + 0.375, z: e.z });
    return true;
  }

  private hitFrame(p: SimPlayer, e: Entity): boolean {
    if (Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) > 6 || this.now - p.lastAttack < 45 || !this.canBuild(p)) return false;
    p.lastAttack = this.now;
    if (e.item) {
      const it = e.item;
      e.item = undefined; e.rot = 0;
      this.frameSync(e);
      if (p.mode !== 'creative') this.spawnItem(e.x, e.y + 0.375, e.z, it);
      this.emit({ e: 'sound', s: 'frame.remove', x: e.x, y: e.y + 0.375, z: e.z });
      return true;
    }
    this.breakFrame(e, p.mode !== 'creative');
    return true;
  }

  fixtures(): Fixture[] {
    const out: Fixture[] = [];
    for (const e of this.entities.values()) {
      if (e.kind === 'frame') out.push({ k: e.type, x: e.sup![0], y: e.sup![1], z: e.sup![2], f: e.face, r: e.rot, item: e.item ?? null });
      else if (e.kind === 'cart' && !e.rider) {
        const c = this.blockEntities.get(posKey(CARGO_X + e.id, -64, 0));
        out.push({ k: e.type, x: Math.round(e.x * 100) / 100, y: Math.round(e.y * 100) / 100, z: Math.round(e.z * 100) / 100, yaw: Math.round(e.yaw * 100) / 100, cargo: c?.items, off: e.off || undefined });
      }
      else if (e.kind === 'boat') {
        const c = e.chest ? this.blockEntities.get(posKey(CARGO_X + e.id, -64, 0)) : undefined;
        out.push({ k: 'boat', x: Math.round(e.x * 100) / 100, y: Math.round(e.y * 100) / 100, z: Math.round(e.z * 100) / 100, yaw: Math.round(e.yaw * 100) / 100, w: e.wood ?? 0, ch: e.chest || undefined, cargo: c?.items });
      }
      if (out.length >= 20000) break;
    }
    return out;
  }

  loadFixtures(list: unknown): void {
    if (!Array.isArray(list)) return;
    const n = (v: unknown, lim = 3e7) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim;
    for (const r of list.slice(0, 20000) as Fixture[]) {
      if (!r || typeof r !== 'object' || !n(r.x) || !n(r.y, 4096) || !n(r.z)) continue;
      if (r.k === 'frame' || r.k === 'glowframe') {
        const f = Number(r.f), rot = Number(r.r ?? 0);
        if (!Number.isInteger(f) || f < 0 || f > 5 || !Number.isInteger(rot) || rot < 0 || rot > 7) continue;
        this.spawnFrame(Math.floor(r.x), Math.floor(r.y), Math.floor(r.z), f, r.k === 'glowframe', validStack(r.item) ? r.item : null, rot);
      } else if (r.k === 'cart' || r.k === 'tntcart' || r.k === 'hoppercart' || r.k === 'chestcart') {
        const e: Entity = {
          id: this.allocId(), kind: 'cart', type: r.k, x: r.x, y: r.y, z: r.z, vx: 0, vy: 0, vz: 0, hw: 0.49, h: 0.7, onGround: true, hitH: false, hitCeil: false,
          yaw: n(r.yaw, 10) ? r.yaw! : 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, wob: 0, fall: 0, off: !!r.off,
        };
        this.entities.set(e.id, e);
        this.emit({ e: 'spawn', ent: e });
        const items = this.cargo(e);
        if (items && Array.isArray(r.cargo)) r.cargo.slice(0, items.length).forEach((s, i) => { items[i] = validStack(s) ? cloneStack(s) : null; });
      } else if (r.k === 'boat') {
        const w = Number(r.w ?? 0);
        const e: Entity = {
          id: this.allocId(), kind: 'boat', type: 'boat', wood: Number.isInteger(w) && w >= 0 && w < 8 ? w : 0, chest: r.ch === true || undefined, x: r.x, y: r.y, z: r.z, vx: 0, vy: 0, vz: 0, drot: 0, bdmg: 0,
          hw: 0.6875, h: 0.5625, onGround: false, hitH: false, hitCeil: false, yaw: n(r.yaw, 10) ? r.yaw! : 0, health: 4, maxHealth: 4, hurt: 0, age: 0, fire: 0, flags: r.ch === true ? 16 : 0,
        };
        this.entities.set(e.id, e);
        this.emit({ e: 'spawn', ent: e });
        const items = this.boatCargo(e);
        if (items && Array.isArray(r.cargo)) r.cargo.slice(0, items.length).forEach((s, i) => { items[i] = validStack(s) ? cloneStack(s) : null; });
      }
    }
  }

  private cartBlasted(e: Entity): void {
    if (e.type === 'tntcart') this.cartFuse(e, 1 + this.rng.int(38));
    else this.removeCart(e, true);
  }

  hitCart(p: SimPlayer, e: Entity, dmg: number): void {
    if (p.mode === 'creative') { this.removeCart(e, false); return; }
    e.wob = (e.wob ?? 0) + dmg * 10;
    e.hurt = 10;
    if (e.wob <= 40) return;
    const moving = Math.hypot(e.vx, e.vz) > 0.2;
    if (e.type === 'tntcart' && moving) { this.cartFuse(e, 1 + this.rng.int(38)); return; }
    this.removeCart(e, true);
  }

  private tickCart(e: Entity): void {
    if (e.wob) e.wob = Math.max(0, e.wob - 1);
    if (e.type === 'hoppercart') this.tickHopperCart(e);
    if (e.fuse !== undefined && e.fuse >= 0) {
      e.fuse--;
      e.flags = (e.fuse >> 2) & 1;
      if (e.fuse <= 0) { this.cartExplode(e, Math.hypot(e.vx, e.vz) * DT); return; }
    }
    {
      const fx = Math.floor(e.x), fy = Math.floor(e.y), fz = Math.floor(e.z);
      if (!isRail(blockId(this.get(fx, fy, fz))) && !isRail(blockId(this.get(fx, fy - 1, fz)))) {
        const fl = blockId(this.get(fx, Math.floor(e.y + 0.2), fz));
        if (fl === B.WATER || fl === B.LAVA) this.pushByFluid(e, 0.3);
      }
    }
    let vx = e.vx * DT, vy = e.vy * DT, vz = e.vz * DT;
    let bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    let rv = this.get(bx, by, bz);
    if (!isRail(blockId(rv))) { const below = this.get(bx, by - 1, bz); if (isRail(blockId(below))) { rv = below; by--; } }
    const here = blockId(this.get(bx, Math.floor(e.y + 0.2), bz));
    if (here === B.LAVA && e.type === 'tntcart') this.cartFuse(e, 1 + this.rng.int(38));
    const wet = here === B.WATER;
    if (isRail(blockId(rv))) {
      const id = blockId(rv), shape = railShape(rv), powered = railPowered(rv);
      e.fall = 0;
      const SL = 0.0078125;
      if (shape === 2) vx -= SL; else if (shape === 3) vx += SL; else if (shape === 4) vz += SL; else if (shape === 5) vz -= SL;
      const [a, b] = RAIL_EXITS[shape];
      let dx = b[0] - a[0], dz = b[2] - a[2];
      const dl = Math.hypot(dx, dz);
      dx /= dl; dz /= dl;
      if (e.rider) {
        const r = this.players.get(e.rider);
        if (r && r.flags & MF.FORWARD && vx * vx + vz * vz < 0.01) { vx += -Math.sin(r.yaw) * 0.1; vz += -Math.cos(r.yaw) * 0.1; }
      }
      if (vx * dx + vz * dz < 0) { dx = -dx; dz = -dz; }
      let speed = Math.hypot(vx, vz);
      vx = dx * speed; vz = dz * speed;
      if (id === B.POWERED_RAIL) {
        if (powered) {
          if (speed > 0.01) { vx += dx * 0.06; vz += dz * 0.06; }
          else if (shape === 1) { if (isSolid(this.get(bx - 1, by, bz))) vx = 0.02; else if (isSolid(this.get(bx + 1, by, bz))) vx = -0.02; }
          else if (shape === 0) { if (isSolid(this.get(bx, by, bz - 1))) vz = 0.02; else if (isSolid(this.get(bx, by, bz + 1))) vz = -0.02; }
        } else if (speed < 0.03) { vx = 0; vz = 0; } else { vx *= 0.5; vz *= 0.5; }
      }
      const max = wet ? 0.2 : 0.4;
      vx = Math.max(-max, Math.min(max, vx)); vz = Math.max(-max, Math.min(max, vz));
      speed = Math.hypot(vx, vz);
      if (speed > 0) {
        const ahead = this.get(Math.floor(e.x + Math.sign(vx) * 0.55), by, Math.floor(e.z + Math.sign(vz) * 0.55));
        const aheadUp = shape >= 2 && shape <= 5;
        if (isSolid(ahead) && !aheadUp && !isRail(blockId(ahead))) {
          if (e.type === 'tntcart' && speed > 0.2) { this.cartExplode(e, speed); return; }
          vx = 0; vz = 0;
        }
      }
      const [lax, laz, lbx, lbz] = railLine(shape);
      const Ax = bx + lax, Az = bz + laz, Bx = bx + lbx, Bz = bz + lbz;
      const nx = e.x + vx, nz = e.z + vz;
      const ux = Bx - Ax, uz = Bz - Az, ul = ux * ux + uz * uz;
      const t = ((nx - Ax) * ux + (nz - Az) * uz) / ul;
      e.x = Ax + ux * t; e.z = Az + uz * t;
      const fx = Math.max(0, Math.min(1, e.x - bx)), fz = Math.max(0, Math.min(1, e.z - bz));
      e.y = by + 1 / 16 + railHeight(shape, fx, fz);
      if (Math.floor(e.x) !== bx || Math.floor(e.z) !== bz) {
        const nb = this.get(Math.floor(e.x), by, Math.floor(e.z));
        const up = this.get(Math.floor(e.x), by + 1, Math.floor(e.z));
        if (!isRail(blockId(nb)) && isRail(blockId(up))) e.y = by + 1 + 1 / 16;
      }
      const fr = e.rider ? 0.997 : 0.96;
      vx *= wet ? 0.95 : fr; vz *= wet ? 0.95 : fr;
      if (speed > 0.001) e.yaw = Math.atan2(-vx, -vz);
      if (id === B.DETECTOR_RAIL && this.authoritative) this.rs.setDetector(bx, by, bz, true);
      if (id === B.ACTIVATOR_RAIL && e.type === 'hoppercart') e.off = powered;
      if (id === B.ACTIVATOR_RAIL && powered) {
        if (e.type === 'tntcart') this.cartFuse(e, 80);
        if (e.rider) { const r = this.players.get(e.rider); if (r) this.dismount(r); }
      }
      e.onGround = true;
      vy = 0;
    } else {
      const wasAir = !e.onGround;
      vy -= 0.04;
      moveBody(e, vx, vy, vz, this.store);
      if (e.onGround) {
        if (wasAir && e.type === 'tntcart' && (e.fall ?? 0) > 3) { this.cartExplode(e, (e.fall ?? 0) / 10); return; }
        e.fall = 0;
        vx *= 0.5; vz *= 0.5; vy = 0;
      } else if (vy < 0) e.fall = (e.fall ?? 0) - vy;
      vx *= 0.95; vz *= 0.95; vy *= 0.98;
      const max = 0.4;
      vx = Math.max(-max, Math.min(max, vx)); vz = Math.max(-max, Math.min(max, vz));
    }
    for (const o of this.entities.values()) {
      if (o === e || o.kind !== 'cart') continue;
      const ddx = o.x - e.x, ddz = o.z - e.z, d2 = ddx * ddx + ddz * ddz;
      if (d2 > 0.8 || Math.abs(o.y - e.y) > 0.7) continue;
      const d = Math.sqrt(d2) || 0.01;
      vx -= (ddx / d) * 0.01; vz -= (ddz / d) * 0.01;
    }
    for (const p of this.players.values()) {
      if (p.dead || p.riding === e.id) continue;
      const ddx = e.x - p.x, ddz = e.z - p.z;
      if (Math.abs(ddx) > 0.8 || Math.abs(ddz) > 0.8 || p.y > e.y + e.h || p.y + 1.8 < e.y) continue;
      const d = Math.hypot(ddx, ddz) || 0.01;
      vx += (ddx / d) * 0.02; vz += (ddz / d) * 0.02;
    }
    e.vx = vx / DT; e.vy = vy / DT; e.vz = vz / DT;
    if (e.rider) {
      const r = this.players.get(e.rider);
      if (!r || r.dead) e.rider = undefined;
      else { r.x = e.x; r.y = e.y + 0.35; r.z = e.z; r.peakY = r.y; r.flags |= MF.RIDE; }
    }
  }


  private mergeTnt(): void {
    let seen: Map<string, Entity> | null = null;
    for (const e of this.entities.values()) {
      if (e.kind !== 'tnt') continue;
      seen ??= new Map();
      const k = `${Math.round(e.x * 64)},${Math.round(e.y * 64)},${Math.round(e.z * 64)},${e.fuse},${Math.round(e.vx * 8)},${Math.round(e.vy * 8)},${Math.round(e.vz * 8)}`;
      const first = seen.get(k);
      if (!first) { seen.set(k, e); continue; }
      first.count = (first.count ?? 1) + (e.count ?? 1);
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'despawn' });
    }
  }

  private runBlasts(): void {
    let n = 0;
    while (this.blasts.length && n < 24) {
      const b = this.blasts.shift()!;
      const lb = this.lastBlast;
      n += lb && lb.broke === 0 && lb.power === b.power && Math.abs(lb.x - b.x) < 0.01 && Math.abs(lb.y - b.y) < 0.01 && Math.abs(lb.z - b.z) < 0.01 ? 0.05 : 1;
      this.explode(b.x, b.y, b.z, b.power, { tame: true });
    }
    this.exposureCache.clear();
    this.lastBlast = null;
  }

  private exposureCache = new Map<string, number>();
  private blastSeen = new Int32Array(0);
  private blastStamp = 0;
  private lastBlast: { x: number; y: number; z: number; power: number; broke: number } | null = null;

  private resAt(v: number): number {
    const id = blockId(v);
    if (isSlabId(id) || isStairsId(id)) return BLAST_RES[SHAPE_MATS[shapeMatIndex(v)]?.id ?? 1];
    return BLAST_RES[id];
  }

  explode(x: number, y: number, z: number, power: number, opts: { fire?: boolean; noBlocks?: boolean; tame?: boolean } = {}): void {
    const cv = this.get(Math.floor(x), Math.floor(y), Math.floor(z));
    const wet = !!getBlock(cv).fluid || opts.noBlocks;
    const lb = this.lastBlast;
    const repeat = !!lb && lb.broke === 0 && lb.power === power && Math.abs(lb.x - x) < 0.01 && Math.abs(lb.y - y) < 0.01 && Math.abs(lb.z - z) < 0.01;
    const hit: number[] = [];
    if (!wet && !repeat) {
      const span = Math.ceil(power * 1.85) + 2, G = span * 2 + 1, G3 = G * G * G;
      if (this.blastSeen.length < G3) this.blastSeen = new Int32Array(G3);
      const seen = this.blastSeen;
      const st = ++this.blastStamp;
      const ox = Math.floor(x) - span, oy = Math.floor(y) - span, oz = Math.floor(z) - span;
      const raw = this.store.raw ? (cx: number, cz: number) => this.store.raw!(cx, cz) : null;
      let ccx = 0x7fffffff, ccz = 0x7fffffff, arr: BlockArray | null = null, loaded = false;
      const R = RAYS;
      for (let r = 0; r < R.length; r += 3) {
        const rx = R[r] * 0.3, ry = R[r + 1] * 0.3, rz = R[r + 2] * 0.3;
        let f = power * (0.7 + this.rng.next() * 0.6);
        let px = x, py = y, pz = z;
        while (f > 0) {
          const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz);
          if (by < 0 || by >= WORLD_HEIGHT) break;
          const kx = bx >> 4, kz = bz >> 4;
          if (kx !== ccx || kz !== ccz) { ccx = kx; ccz = kz; loaded = this.store.isLoaded(bx, bz); arr = loaded && raw ? raw(kx, kz) : null; }
          if (!loaded) break;
          const v = arr ? arr[(by * 16 + (bz & 15)) * 16 + (bx & 15)] : this.get(bx, by, bz);
          if (v) {
            f -= (this.resAt(v) + 0.3) * 0.3;
            if (f > 0) {
              const gx = bx - ox, gy = by - oy, gz = bz - oz;
              if (gx >= 0 && gy >= 0 && gz >= 0 && gx < G && gy < G && gz < G) {
                const gi = (gx * G + gy) * G + gz;
                if (seen[gi] !== st && !FLUID_ID[blockId(v)]) { seen[gi] = st; hit.push(bx, by, bz); }
              }
            }
          }
          px += rx; py += ry; pz += rz;
          f -= 0.22500001;
        }
      }
    }
    const r = power * 2;
    const rayMemo = new Map<number, boolean>();
    const exposure = (id: string | number, bx: number, by: number, bz: number, hw: number, h: number): number => {
      const ck = `${id}|${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
      const c = this.exposureCache.get(ck);
      if (c !== undefined) return c;
      let seen = 0, n = 0;
      const few = typeof id === 'number' && this.entities.get(id)?.kind === 'tnt';
      for (const sy of few ? EXP_Y_FEW : EXP_Y) for (const sx of few ? EXP_X_FEW : EXP_X) {
        const tx = bx + sx * hw, ty = by + sy * h, tz = bz;
        const ddx = tx - x, ddy = ty - y, ddz = tz - z, len = Math.hypot(ddx, ddy, ddz);
        n++;
        if (len < 0.01) { seen++; continue; }
        const qk = (Math.floor(tx * 4) + 4194304) * 8388608 + (Math.floor(ty * 4) + 1024) * 8192 + (Math.floor(tz * 4) & 8191);
        let open = rayMemo.get(qk);
        if (open === undefined) { const rh = raycast(this.store, x, y, z, ddx / len, ddy / len, ddz / len, len); open = !rh || !isSolid(rh.value); rayMemo.set(qk, open); }
        if (open) seen++;
      }
      const out = seen / n;
      this.exposureCache.set(ck, out);
      return out;
    };
    const impactOf = (id: string | number, bx: number, by: number, bz: number, hw: number, h: number): number => {
      const dist = Math.hypot(bx - x, by + h / 2 - y, bz - z) / r;
      if (dist > 1) return 0;
      return (1 - dist) * exposure(id, bx, by, bz, hw, h);
    };
    for (const e of [...this.entities.values()]) {
      if (Math.abs(e.x - x) > r + 1 || Math.abs(e.y - y) > r + 1 || Math.abs(e.z - z) > r + 1) continue;
      const imp = impactOf(e.id, e.x, e.y, e.z, e.hw, e.h);
      if (imp <= 0) continue;
      const ddx = e.x - x, ddy = e.y + e.h / 2 - y, ddz = e.z - z, dl = Math.hypot(ddx, ddy, ddz) || 1;
      if (e.type === 'sulfur_cube' && e.cube === B.TNT && !e.fuse) e.fuse = 15 + this.rng.int(45);
      if ((e.kind === 'cart' || e.kind === 'frame' || (e.kind === 'mob' && !MOBS[e.type as MobType]?.hostile)) && this.havenSafe(e.x, e.z)) continue;
      if (e.kind === 'mob') this.hurtMob(e, Math.floor((imp * imp + imp) / 2 * 7 * r + 1), null, ddx / dl * imp, ddz / dl * imp, imp);
      else if (e.kind === 'item' && imp > 0.5) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); continue; }
      else if (e.kind === 'cart') { this.cartBlasted(e); if (!this.entities.has(e.id)) continue; }
      else if (e.kind === 'frame') { this.breakFrame(e, true); continue; }
      e.vx += ddx / dl * imp * 20; e.vy += ddy / dl * imp * 20; e.vz += ddz / dl * imp * 20;
    }
    for (const p of this.players.values()) {
      if (p.dead || p.mode === 'creative' || (opts.tame && this.haven)) continue;
      if (Math.abs(p.x - x) > r + 1 || Math.abs(p.y - y) > r + 1 || Math.abs(p.z - z) > r + 1) continue;
      const imp = impactOf(p.id, p.x, p.y, p.z, 0.3, 1.8);
      if (imp <= 0) continue;
      this.damage(p, Math.floor((imp * imp + imp) / 2 * 7 * r + 1), 'explosion', x, z, true, false, undefined, imp * 1.6);
    }
    if (this.game?.blastable && hit.length) {
      const keep: number[] = [];
      for (let i = 0; i < hit.length; i += 3) if (this.game.blastable(hit[i], hit[i + 1], hit[i + 2], this.get(hit[i], hit[i + 1], hit[i + 2]))) keep.push(hit[i], hit[i + 1], hit[i + 2]);
      hit.length = 0;
      hit.push(...keep);
    }
    if (this.haven && this.claims.size && hit.length) {
      const keep: number[] = [];
      for (let i = 0; i < hit.length; i += 3) if (!this.claims.ownerAt(hit[i], hit[i + 2])) keep.push(hit[i], hit[i + 1], hit[i + 2]);
      hit.length = 0;
      hit.push(...keep);
    }
    this.lastBlast = { x, y, z, power, broke: hit.length / 3 };
    if (hit.length) this.bulkBlast(hit, x, y, z);
    this.emit({ e: 'boom', x, y, z, r: power });
    this.emit({ e: 'sound', s: 'explode', x, y, z, vol: 4 });
  }

  private bulkBlast(hit: number[], cx: number, cy: number, cz: number): void {
    const removed = new Set<number>();
    const olds: number[] = [];
    const drops = new Map<number, number>();
    const kegs: [number, number, number][] = [];
    const key = (x: number, y: number, z: number) => ((x + 1048576) * 512 + y) * 2097152 + (z + 1048576);
    for (let i = 0; i < hit.length; i += 3) {
      const x = hit[i], y = hit[i + 1], z = hit[i + 2];
      const old = this.get(x, y, z);
      if (!blockId(old)) { olds.push(0); continue; }
      if (blockId(old) === B.TNT) { kegs.push([x, y, z]); olds.push(0); continue; }
      for (const d of this.blockDrops(old, null, true)) drops.set(d.id, (drops.get(d.id) ?? 0) + d.count);
      const nv = isWaterPlant(blockId(old)) ? B.WATER : 0;
      this.store.setBlock(x, y, z, nv);
      this.emit({ e: 'block', x, y, z, v: nv, old });
      removed.add(key(x, y, z));
      olds.push(old);
    }
    const logs: [number, number, number][] = [];
    for (let i = 0, j = 0; i < hit.length; i += 3, j++) {
      const old = olds[j];
      if (!old) continue;
      const x = hit[i], y = hit[i + 1], z = hit[i + 2];
      let surface = false;
      for (const [dx, dy, dz] of SIX) {
        if (removed.has(key(x + dx, y + dy, z + dz))) continue;
        if (blockId(this.get(x + dx, y + dy, z + dz))) { surface = true; break; }
      }
      const oid = blockId(old);
      if (oid === B.OAK_LOG || oid === B.BIRCH_LOG || oid === B.SPRUCE_LOG || oid === B.JUNGLE_LOG) logs.push([x, y, z]);
      if (surface) { this.noLeafDecay = true; this.afterChange(x, y, z, old, this.get(x, y, z)); this.noLeafDecay = false; }
      else {
        this.info.changed(x, y, z, old, 0);
        if (oid === B.CHEST || oid === B.BARREL || oid === B.FURNACE || oid === B.FURNACE_LIT || oid === B.BLAST_FURNACE || oid === B.SMOKER || oid === B.HOPPER || oid === B.DROPPER || oid === B.DISPENSER) this.removeBlockEntity(x, y, z, true);
      }
    }
    const cells = new Set<string>();
    for (const [x, y, z] of logs) { const c = `${x >> 3},${y >> 3},${z >> 3}`; if (!cells.has(c)) { cells.add(c); this.scheduleLeafDecay(x, y, z); } }
    for (const [id, count] of drops) {
      const max = getItem(id)?.maxStack ?? 64;
      for (let left = count; left > 0; left -= max) this.spawnItem(cx + (this.rng.next() - 0.5) * 2, cy, cz + (this.rng.next() - 0.5) * 2, { id, count: Math.min(max, left) });
    }
    for (const [x, y, z] of kegs) this.primeTnt(x, y, z, 10 + this.rng.int(20));
  }

  private noLeafDecay = false;

  private containerSlots(x: number, y: number, z: number): (ItemStack | null)[][] | null {
    const id = blockId(this.get(x, y, z));
    if (id !== B.CHEST && id !== B.BARREL && id !== B.HOPPER && id !== B.DROPPER && id !== B.DISPENSER && id !== B.FURNACE && id !== B.FURNACE_LIT && id !== B.BLAST_FURNACE && id !== B.SMOKER && !isShulker(id)) {
      if (isSolid(this.get(x, y, z))) return null;
      const c = this.cartAt(x, y, z);
      return c ? [this.cargo(c)!] : null;
    }
    const be = this.ensureBlockEntity(x, y, z);
    if (!be) return null;
    if (id !== B.CHEST) return [be.items];
    const pr = chestPartner(this.store, x, y, z);
    const other = pr ? this.ensureBlockEntity(pr[0], pr[1], pr[2]) : null;
    if (!other) return [be.items];
    return pr![3] ? [be.items, other.items] : [other.items, be.items];
  }

  private fits(items: (ItemStack | null)[], idx: number, s: ItemStack): boolean {
    const t = items[idx];
    if (!t) return true;
    return t.id === s.id && !t.dmg && !s.dmg && t.count < (getItem(t.id)?.maxStack ?? 64);
  }

  insertOne(x: number, y: number, z: number, s: ItemStack, from: number): boolean {
    const id = blockId(this.get(x, y, z));
    const groups = this.containerSlots(x, y, z);
    if (!groups) return false;
    let slots: number[] | null = null;
    if (isShulker(id) && (isShulker(s.id) || s.box)) return false;
    if (id === B.FURNACE || id === B.FURNACE_LIT) {
      if (from === 2) slots = [0];
      else if (getItem(s.id)?.fuel) slots = [1];
      else return false;
    }
    for (const items of groups) {
      const order = slots ?? items.map((_, i) => i);
      for (const i of order) if (items[i] && this.fits(items, i, s)) { items[i]!.count++; this.containerTouched(x, y, z); return true; }
      for (const i of order) if (!items[i]) { items[i] = { ...s, count: 1 }; this.containerTouched(x, y, z); return true; }
    }
    return false;
  }

  private containerTouched(x: number, y: number, z: number): void {
    const c = isSolid(this.get(x, y, z)) ? null : this.cartAt(x, y, z);
    if (c) { this.emit({ e: 'container', key: posKey(CARGO_X + c.id, -64, 0) }); return; }
    const k = posKey(x, y, z);
    this.emit({ e: 'container', key: k });
    const id = blockId(this.get(x, y, z));
    if ((id === B.FURNACE || id === B.FURNACE_LIT || id === B.BLAST_FURNACE || id === B.SMOKER) && !this.activeFurnaces.has(k)) this.activeFurnaces.add(k);
  }

  private tickHoppers(): void {
    for (const k of [...this.hoppers]) {
      const [x, y, z] = parsePosKey(k);
      if (!this.store.isLoaded(x, z)) continue;
      const v = this.get(x, y, z);
      if (blockId(v) !== B.HOPPER) { this.hoppers.delete(k); continue; }
      const be = this.ensureBlockEntity(x, y, z) as { items: (ItemStack | null)[]; cd?: number } | null;
      if (!be) continue;
      be.cd = (be.cd ?? 0) - 1;
      if (be.cd > 0 || blockMeta(v) & HOPPER_OFF) continue;
      let moved = false;
      const f = blockMeta(v) & 7;
      const [dx, dy, dz] = DIR6[f];
      for (let i = 0; i < be.items.length && !moved; i++) {
        const s = be.items[i];
        if (!s) continue;
        if (this.insertOne(x + dx, y + dy, z + dz, s, f)) { s.count--; if (s.count <= 0) be.items[i] = null; moved = true; }
      }
      const above = this.containerSlots(x, y + 1, z);
      if (above) {
        const aid = blockId(this.get(x, y + 1, z));
        outer: for (const items of above) {
          const order = aid === B.FURNACE || aid === B.FURNACE_LIT ? [2] : items.map((_, i) => i);
          for (const i of order) {
            const s = items[i];
            if (!s) continue;
            const slot = be.items.findIndex((t, j) => t && this.fits(be.items, j, s));
            const empty = be.items.findIndex((t) => !t);
            const at = slot >= 0 ? slot : empty;
            if (at < 0) continue;
            if (be.items[at]) be.items[at]!.count++; else be.items[at] = { ...s, count: 1 };
            s.count--; if (s.count <= 0) items[i] = null;
            this.containerTouched(x, y + 1, z);
            moved = true;
            break outer;
          }
        }
      } else {
        for (const e of this.entities.values()) {
          if (e.kind !== 'item' || !e.item) continue;
          if (e.x < x || e.x > x + 1 || e.z < z || e.z > z + 1 || e.y < y + 0.6 || e.y > y + 2) continue;
          if (e.y >= y + 1.01 && isFullCube(this.get(x, y + 1, z))) continue;
          let left = e.item.count;
          for (let j = 0; j < be.items.length && left > 0; j++) {
            const t = be.items[j];
            const max = getItem(e.item.id)?.maxStack ?? 64;
            if (!t) { const n = Math.min(left, max); be.items[j] = { ...e.item, count: n }; left -= n; }
            else if (t.id === e.item.id && !t.dmg && !e.item.dmg && t.count < max) { const n = Math.min(left, max - t.count); t.count += n; left -= n; }
          }
          if (left === e.item.count) continue;
          if (left <= 0) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'pickup' }); }
          else e.item.count = left;
          this.emit({ e: 'container', key: k });
        }
      }
      if (moved) { be.cd = 8; this.emit({ e: 'container', key: k }); }
    }
  }

  private dispense(x: number, y: number, z: number, v: number, dir: number): void {
    const be = this.ensureBlockEntity(x, y, z);
    if (!be) return;
    const filled = be.items.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
    if (!filled.length) { this.emit({ e: 'sound', s: 'click', x: x + 0.5, y: y + 0.5, z: z + 0.5, pitch: 1.2 }); return; }
    const i = filled[this.rng.int(filled.length)];
    const s = be.items[i]!;
    const [dx, dy, dz] = DIR6[dir];
    const tx = x + dx, ty = y + dy, tz = z + dz;
    const take = () => { s.count--; if (s.count <= 0) be.items[i] = null; this.emit({ e: 'container', key: posKey(x, y, z) }); };
    const eject = () => {
      take();
      const e = this.spawnItem(x + 0.5 + dx * 0.7, y + 0.5 + dy * 0.7 - (dy === 0 ? 0.15 : 0), z + 0.5 + dz * 0.7, { ...s, count: 1 }, dx * 2.5 + (this.rng.next() - 0.5) * 0.3, dy * 2.5 + (dy === 0 ? 1 : 0), dz * 2.5 + (this.rng.next() - 0.5) * 0.3, 10);
      if (e) this.emit({ e: 'sound', s: 'click', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    };
    if (blockId(v) === B.DROPPER) {
      if (this.containerSlots(tx, ty, tz)) { if (this.insertOne(tx, ty, tz, s, dir)) take(); return; }
      eject();
      return;
    }
    const tv = this.get(tx, ty, tz), tid = blockId(tv);
    if (this.haven && !this.claims.sameOwner(x, z, tx, tz)) { eject(); return; }
    if (s.id === I.WATER_BUCKET || s.id === I.LAVA_BUCKET) {
      if (!isReplaceable(tv) || (getBlock(tv).fluid && blockMeta(tv) === 0)) { eject(); return; }
      if (tid !== 0 && !getBlock(tv).fluid) this.spawnDrops(tx, ty, tz, tv, null, true);
      if (!(s.id === I.WATER_BUCKET && isNether(tx))) this.setBlock(tx, ty, tz, s.id === I.WATER_BUCKET ? B.WATER : B.LAVA);
      this.scheduleFluid(tx, ty, tz, 2);
      be.items[i] = { id: I.BUCKET, count: 1 };
      this.emit({ e: 'container', key: posKey(x, y, z) });
      this.emit({ e: 'sound', s: 'bucket.empty', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
      return;
    }
    if (s.id === I.BUCKET) {
      if ((tid === B.WATER || tid === B.LAVA) && blockMeta(tv) === 0) {
        this.setBlock(tx, ty, tz, 0);
        const full: ItemStack = { id: tid === B.WATER ? I.WATER_BUCKET : I.LAVA_BUCKET, count: 1 };
        take();
        const slot = be.items.findIndex((t) => !t);
        if (slot >= 0) be.items[slot] = full; else this.spawnItem(tx + 0.5, ty + 0.5, tz + 0.5, full);
        this.emit({ e: 'sound', s: 'bucket.fill', x: tx + 0.5, y: ty + 0.5, z: tz + 0.5 });
        return;
      }
      eject();
      return;
    }
    if (s.id === I.BONE_MEAL) { if (this.applyBoneMeal(tx, ty, tz)) take(); return; }
    if (s.id === B.TNT) {
      if (!isReplaceable(tv) || getBlock(tv).fluid) { eject(); return; }
      take();
      this.setBlock(tx, ty, tz, B.TNT);
      this.primeTnt(tx, ty, tz, 80);
      return;
    }
    if (s.id === I.FLINT_AND_STEEL) {
      if (tid === B.TNT) { this.primeTnt(tx, ty, tz, 80); s.dmg = (s.dmg ?? 0) + 1; if (s.dmg >= 64) be.items[i] = null; this.emit({ e: 'container', key: posKey(x, y, z) }); }
      return;
    }
    if (s.id === I.ARROW) {
      take();
      const sp = 30;
      const a: Entity = {
        id: this.allocId(), kind: 'arrow', type: 'arrow', x: x + 0.5 + dx * 0.7, y: y + 0.5 + dy * 0.7, z: z + 0.5 + dz * 0.7,
        vx: dx * sp, vy: dy * sp + 2, vz: dz * sp, hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: Math.atan2(-dx, -dz), health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
        pickup: true, dmg: 3,
      };
      this.entities.set(a.id, a);
      this.emit({ e: 'spawn', ent: a });
      this.emit({ e: 'sound', s: 'arrow.shoot', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      return;
    }
    eject();
  }

  private plateOccupied(x: number, y: number, z: number, wooden: boolean): boolean {
    const x0 = x + 1 / 16, x1 = x + 15 / 16, z0 = z + 1 / 16, z1 = z + 15 / 16, y0 = y, y1 = y + 0.25;
    for (const p of this.players.values()) {
      if (p.dead || (p as { spectating?: unknown }).spectating) continue;
      if (p.x + 0.3 > x0 && p.x - 0.3 < x1 && p.z + 0.3 > z0 && p.z - 0.3 < z1 && p.y < y1 && p.y + 1.8 > y0) return true;
    }
    for (const e of this.entities.values()) {
      if (e.kind !== 'mob' && !wooden) continue;
      if (e.kind === 'mob' && e.health <= 0) continue;
      if (e.x + e.hw > x0 && e.x - e.hw < x1 && e.z + e.hw > z0 && e.z - e.hw < z1 && e.y < y1 && e.y + e.h > y0) return true;
    }
    return false;
  }

  private tickPlates(): void {
    const check = (x: number, y: number, z: number, hw: number, mobOrPlayer: boolean) => {
      const by = Math.floor(y + 0.01);
      for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw); bx++) for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw); bz++) {
        const v = this.get(bx, by, bz), id = blockId(v);
        if (!isPlate(id) || blockMeta(v) & 1) continue;
        if (!mobOrPlayer && id !== B.OAK_PRESSURE_PLATE) continue;
        if (this.plateOccupied(bx, by, bz, id === B.OAK_PRESSURE_PLATE)) this.rs.pressPlate(bx, by, bz);
      }
    };
    for (const p of this.players.values()) if (!p.dead) check(p.x, p.y, p.z, 0.3, true);
    for (const e of this.entities.values()) if (e.kind !== 'mob' || e.health > 0) check(e.x, e.y, e.z, e.hw, e.kind === 'mob');
  }

  private tickFluids(): void {
    if (this.fluidQueue.size === 0) return;
    const due: string[] = [];
    for (const [k, t] of this.fluidQueue) if (t <= this.tickCount) due.push(k);
    let n = 0;
    for (const k of due) {
      this.fluidQueue.delete(k);
      if (++n > 600) { this.fluidQueue.set(k, this.tickCount + 1); continue; }
      const [x, y, z] = parsePosKey(k);
      tickFluid(this.fluidWorld, x, y, z);
    }
  }

  private tickFurnaces(): void {
    for (const k of [...this.activeFurnaces]) {
      const be = this.blockEntities.get(k);
      if (be?.type === 'campfire') { this.tickCampfire(k, be); continue; }
      if (!be || be.type !== 'furnace') { this.activeFurnaces.delete(k); continue; }
      const [x, y, z] = parsePosKey(k);
      const input = be.items[0], fuel = be.items[1], out = be.items[2];
      const fid = blockId(this.get(x, y, z));
      let smelt = input ? findSmelt(input.id, this.book) : null;
      if (smelt && fid === B.BLAST_FURNACE && !BLAST_OUT.has(smelt.result)) smelt = null;
      if (smelt && fid === B.SMOKER && !getItem(smelt.result)?.food) smelt = null;
      const cookTime = fid === B.BLAST_FURNACE || fid === B.SMOKER ? 100 : 200;
      const canCook = !!smelt && (!out || (out.id === smelt.result && out.count < (getItem(out.id)?.maxStack ?? 64)));
      let changed = false;
      if (be.burn <= 0 && canCook && fuel && fuelSeconds(fuel.id) > 0) {
        be.burnMax = be.burn = fuelSeconds(fuel.id) * 20;
        if (fuel.id === I.LAVA_BUCKET) be.items[1] = { id: I.BUCKET, count: 1 };
        else { fuel.count--; if (fuel.count <= 0) be.items[1] = null; }
        changed = true;
      }
      if (be.burn > 0) {
        be.burn--;
        if (canCook) {
          be.cook++;
          if (be.cook >= cookTime) {
            be.cook = 0;
            input!.count--;
            if (input!.count <= 0) be.items[0] = null;
            if (out) out.count++; else be.items[2] = { id: smelt!.result, count: 1 };
            be.xp += smelt!.xp;
            changed = true;
          }
        } else if (be.cook > 0) be.cook = 0;
      } else if (be.cook > 0) be.cook = Math.max(0, be.cook - 2);
      const v = this.get(x, y, z);
      const lit = be.burn > 0;
      const id = blockId(v);
      if (lit && id === B.FURNACE) this.store.setBlock(x, y, z, makeBlock(B.FURNACE_LIT, blockMeta(v))), this.emit({ e: 'block', x, y, z, v: makeBlock(B.FURNACE_LIT, blockMeta(v)), old: v });
      else if (!lit && id === B.FURNACE_LIT) this.store.setBlock(x, y, z, makeBlock(B.FURNACE, blockMeta(v))), this.emit({ e: 'block', x, y, z, v: makeBlock(B.FURNACE, blockMeta(v)), old: v });
      if (changed || this.tickCount % 10 === 0) this.emit({ e: 'container', key: k });
      if (!lit && be.cook === 0 && !canCook) this.activeFurnaces.delete(k);
      else if (!lit && !(fuel && fuelSeconds(fuel.id) > 0) && be.cook === 0) this.activeFurnaces.delete(k);
    }
  }

  private ticking = new Set<number>();
  private spawnChunks = new Map<number, number[]>();
  private tickingFor = -1;
  populated = new Set<number>();
  keepPopulated = false;

  simDistance(): number { return Math.max(2, Math.min(16, this.settings.simDistance ?? 8)); }

  private refreshTicking(): void {
    this.ticking.clear();
    this.spawnChunks.clear();
    this.tickingFor = this.players.size;
    const sd = this.simDistance();
    const ps = [...this.players.values()];
    const r = Math.ceil(SPAWN_RANGE / CHUNK_SIZE);
    ps.forEach((p, i) => {
      const pcx = Math.floor(p.x / CHUNK_SIZE), pcz = Math.floor(p.z / CHUNK_SIZE);
      for (let dz = -sd; dz <= sd; dz++) for (let dx = -sd; dx <= sd; dx++) this.ticking.add(chunkNum(pcx + dx, pcz + dz));
      if (p.dead) return;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) > sd || Math.abs(dz) > sd) continue;
        const cx = pcx + dx, cz = pcz + dz;
        const mx = cx * CHUNK_SIZE + 8 - p.x, mz = cz * CHUNK_SIZE + 8 - p.z;
        if (mx * mx + mz * mz > SPAWN_RANGE * SPAWN_RANGE) continue;
        const k = chunkNum(cx, cz);
        const list = this.spawnChunks.get(k);
        if (list) list.push(i); else this.spawnChunks.set(k, [i]);
      }
    });
    if (this.game || this.settings.mobSpawning === false) return;
    let budget = 24;
    for (const k of this.spawnChunks.keys()) {
      if (this.populated.has(k)) continue;
      const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768;
      if (!this.store.isLoaded(cx * 16, cz * 16) || !this.info.heightMap(cx, cz)) continue;
      this.populated.add(k);
      if (this.rng.next() < 0.1) this.populateChunk(cx, cz);
      if (--budget <= 0) break;
    }
    if (!this.keepPopulated && this.tickCount % 600 === 1) {
      for (const k of this.populated) {
        const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768;
        if (!this.store.isLoaded(cx * 16, cz * 16)) this.populated.delete(k);
      }
    }
  }

  private populateChunk(cx: number, cz: number): void {
    const def = this.pickSpawn(false);
    if (!def) return;
    const n = def.spawn!.min + this.rng.int(def.spawn!.max - def.spawn!.min + 1);
    let x = cx * 16 + this.rng.int(16), z = cz * 16 + this.rng.int(16);
    let placed = 0;
    for (let tries = 0; tries < n * 4 && placed < n; tries++) {
      const y = this.info.top(x, z) + 1;
      const g = blockId(this.get(x, y - 1, z));
      if ((g === B.GRASS || g === B.SNOWY_GRASS) && this.spawnRoom(def, x, y, z)) {
        const e = this.spawnMob(def.type, x + 0.5, y, z + 0.5);
        e.yaw = this.rng.next() * Math.PI * 2;
        placed++;
      }
      x += this.rng.int(5) - this.rng.int(5);
      z += this.rng.int(5) - this.rng.int(5);
      x = Math.max(cx * 16, Math.min(cx * 16 + 15, x));
      z = Math.max(cz * 16, Math.min(cz * 16 + 15, z));
    }
  }

  isTicking(x: number, z: number): boolean {
    return this.ticking.has(chunkNum(Math.floor(x) >> 4, Math.floor(z) >> 4));
  }

  skyDarken(): number {
    if (this.weather === 'thunder') return 10;
    return Math.round((1 - this.dayFactor()) * 11);
  }

  brightAtLeast(x: number, y: number, z: number, n: number): boolean {
    if (n <= 0) return true;
    const d = this.skyDarken();
    if (n + d <= 15 && this.info.exposed(x, y, z)) return true;
    if (this.info.blockLight(x, y, z) >= n) return true;
    if (n + d > 15) return false;
    return this.info.skyLight(x, y, z, n + d) - d >= n;
  }

  private darkEnoughForMonsters(x: number, y: number, z: number): boolean {
    const r1 = this.rng.int(32);
    if (r1 < 15 && this.info.skyAbove(x, y, z, r1) !== false) return false;
    if (this.info.blockLight(x, y, z) > 0) return false;
    const need = this.rng.int(8) + this.skyDarken() + 1;
    if (need > 15) return true;
    return this.info.skyAbove(x, y, z, need - 1) === false;
  }

  private tickRandom(): void {
    const speed = Math.max(0, Math.min(64, this.settings.randomTickSpeed ?? 3));
    if (!speed) return;
    for (const k of this.spawnChunks.keys()) {
      const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768;
      const mask = this.info.tickMask(cx, cz);
      if (!mask) continue;
      for (let sct = 0; sct * 16 < WORLD_HEIGHT; sct++) {
        if (!hasBit(mask, sct)) continue;
        for (let n = 0; n < speed; n++) {
          const x = cx * 16 + this.rng.int(16), z = cz * 16 + this.rng.int(16), y = sct * 16 + this.rng.int(16);
          if (y >= WORLD_HEIGHT) continue;
          const v = this.get(x, y, z);
          const id = blockId(v);
          if (TICKABLE[id]) this.randomTick(x, y, z, v, id);
        }
      }
    }
  }

  private moistFarmland(x: number, y: number, z: number): boolean {
    for (let dy = 0; dy <= 1; dy++) for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      if (blockId(this.get(x + dx, y + dy, z + dz)) === B.WATER) return true;
    }
    return false;
  }

  private cropSpeed(x: number, y: number, z: number, id: number): number {
    let f = 1;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (blockId(this.get(x + dx, y - 1, z + dz)) !== B.FARMLAND) continue;
      let g = this.moistFarmland(x + dx, y - 1, z + dz) ? 3 : 1;
      if (dx || dz) g /= 4;
      f += g;
    }
    const same = (dx: number, dz: number) => blockId(this.get(x + dx, y, z + dz)) === id;
    const row = (same(-1, 0) || same(1, 0)) && (same(0, -1) || same(0, 1));
    const diag = same(-1, -1) || same(1, -1) || same(1, 1) || same(-1, 1);
    if (row || diag) f /= 2;
    return f;
  }

  private dripInto(x: number, y: number, z: number, v: number): void {
    const m = blockMeta(v);
    if (!(m & DRIP_DOWN) || (m & 7) > 1) return;
    let root = y;
    while (root < WORLD_HEIGHT - 3 && blockId(this.get(x, root + 1, z)) === CB.POINTED_DRIPSTONE && blockMeta(this.get(x, root + 1, z)) & DRIP_DOWN) root++;
    if (!isSolid(this.get(x, root + 1, z))) return;
    const src = this.get(x, root + 2, z), sid = blockId(src);
    const water = (sid === B.WATER && blockMeta(src) === 0) || (isWaterPlant(sid) && sid !== B.WATER);
    const lava = sid === B.LAVA && blockMeta(src) === 0;
    if (!water && !lava) return;
    if (water && isNether(x)) return;
    for (let yy = y - 1; yy >= Math.max(0, y - 11); yy--) {
      const b = this.get(x, yy, z), id = blockId(b);
      if (id === 0) continue;
      if (id !== B.CAULDRON) return;
      const cm = blockMeta(b);
      if (lava) { if (cm === 0 && this.rng.int(256) < 15) { this.setBlock(x, yy, z, makeBlock(B.CAULDRON, CAULDRON_LAVA | 3)); this.emit({ e: 'sound', s: 'drip.lava', x: x + 0.5, y: yy + 1, z: z + 0.5 }); } }
      else if (!(cm & CAULDRON_LAVA) && (cm & 3) < 3 && this.rng.int(256) < 45) { this.setBlock(x, yy, z, makeBlock(B.CAULDRON, (cm & 3) + 1)); this.emit({ e: 'sound', s: 'drip.water', x: x + 0.5, y: yy + 1, z: z + 0.5 }); }
      return;
    }
  }

  private randomTick(x: number, y: number, z: number, v: number, id: number): void {
    switch (id) {
      case CB.POINTED_DRIPSTONE: this.dripInto(x, y, z, v); break;
      case CB.CHORUS_FLOWER: this.growChorus(x, y, z, v); break;
      case B.CAULDRON: {
        const cm = blockMeta(v);
        if (this.weather !== 'clear' && !(cm & CAULDRON_LAVA) && (cm & 3) < 3 && dimOf(x) === 'overworld' && this.info.exposed(x, y + 1, z) && this.rng.int(20) === 0) this.setBlock(x, y, z, makeBlock(B.CAULDRON, (cm & 3) + 1));
        break;
      }
      case B.NETHER_PORTAL: {
        if (isNether(x) || this.game || this.settings.mobSpawning === false || this.difficulty === 'peaceful') break;
        const lvl = this.difficulty === 'easy' ? 1 : this.difficulty === 'normal' ? 2 : 3;
        if (this.rng.int(2000) >= lvl) break;
        let fy = y;
        while (fy > 1 && blockId(this.get(x, fy - 1, z)) === B.NETHER_PORTAL) fy--;
        if (!isSolid(this.get(x, fy - 1, z))) break;
        const e = this.spawnMob('cinderhusk', x + 0.5, fy, z + 0.5);
        e.portalCd = 300;
        break;
      }
      case CB.CAVE_VINES: case CB.CAVE_VINES_LIT: {
        if (blockId(this.get(x, y - 1, z)) === 0 && this.rng.chance(0.1)) {
          let len = 0;
          for (let k = 1; k <= 25; k++) { const a = blockId(this.get(x, y + k, z)); if (a !== CB.CAVE_VINES && a !== CB.CAVE_VINES_LIT) break; len++; }
          if (len < 24) this.setBlock(x, y - 1, z, makeBlock(this.rng.chance(0.11) ? CB.CAVE_VINES_LIT : CB.CAVE_VINES));
        }
        break;
      }
      case B.FIRE: {
        if (!this.fireQueue.has(posKey(x, y, z))) this.scheduleFire(x, y, z, 1 + this.rng.int(20));
        break;
      }
      case B.LAVA: {
        if (this.settings.fireTick === false || this.game) break;
        const n = this.rng.int(3);
        if (n > 0) {
          let px = x, py = y, pz = z;
          for (let k = 0; k < n; k++) {
            px += this.rng.int(3) - 1; py++; pz += this.rng.int(3) - 1;
            if (py >= WORLD_HEIGHT) break;
            const t = this.get(px, py, pz);
            if (blockId(t) === 0) {
              let near = false;
              for (const [dx, dy, dz] of SIX) if (this.flam(this.get(px + dx, py + dy, pz + dz))[0] > 0) { near = true; break; }
              if (near) { this.setBlock(px, py, pz, B.FIRE); break; }
            } else if (isSolid(t)) break;
          }
        } else {
          for (let k = 0; k < 3; k++) {
            const px = x + this.rng.int(3) - 1, pz = z + this.rng.int(3) - 1;
            if (blockId(this.get(px, y + 1, pz)) === 0 && this.flam(this.get(px, y, pz))[0] > 0) this.setBlock(px, y + 1, pz, B.FIRE);
          }
        }
        break;
      }
      case B.WHEAT: case B.CARROTS: case B.POTATOES: case B.BEETROOTS: {
        const st = blockMeta(v) & 7;
        if (st >= CROPS[id].max || !this.brightAtLeast(x, y + 1, z, 9)) break;
        const f = this.cropSpeed(x, y, z, id);
        if (this.rng.int(Math.floor(25 / f) + 1) === 0) this.setBlock(x, y, z, makeBlock(id, st + 1));
        break;
      }
      case B.NETHER_WART: {
        const st = blockMeta(v) & 3;
        if (st < 3 && this.rng.int(10) === 0) this.setBlock(x, y, z, makeBlock(B.NETHER_WART, st + 1));
        break;
      }
      case B.OAK_SAPLING: case B.BIRCH_SAPLING: case B.SPRUCE_SAPLING: case B.JUNGLE_SAPLING:
        if (this.rng.int(7) !== 0 || this.rng.int(2) !== 0 || !this.brightAtLeast(x, y + 1, z, 9)) break;
        this.growTree(x, y, z, id, speciesOf(v));
        break;
      case PB.POPLAR_SAPLING:
        if (this.rng.int(7) !== 0 || this.rng.int(2) !== 0 || !this.brightAtLeast(x, y + 1, z, 9)) break;
        this.growPoplar(x, y, z);
        break;
      case B.SUGAR_CANE: case B.CACTUS: {
        if (blockId(this.get(x, y + 1, z)) !== 0) break;
        let h = 1;
        while (blockId(this.get(x, y - h, z)) === id) h++;
        if (h < 3 && this.rng.int(16) === 0 && this.supported(x, y + 1, z, id)) this.setBlock(x, y + 1, z, id);
        break;
      }
      case B.GRASS: case B.SNOWY_GRASS: {
        const above = this.get(x, y + 1, z);
        if (getBlock(above).opaque || blockId(above) === B.WATER) { this.setBlock(x, y, z, B.DIRT); break; }
        if (!this.brightAtLeast(x, y + 1, z, 9)) break;
        for (let i = 0; i < 4; i++) {
          const tx = x + this.rng.int(3) - 1, ty = y + this.rng.int(5) - 3, tz = z + this.rng.int(3) - 1;
          if (this.get(tx, ty, tz) !== B.DIRT) continue;
          const up = this.get(tx, ty + 1, tz);
          if (getBlock(up).opaque || blockId(up) === B.WATER || isSolid(up)) continue;
          if (!this.brightAtLeast(tx, ty + 1, tz, 4)) continue;
          this.setBlock(tx, ty, tz, B.GRASS);
        }
        break;
      }
      case B.ICE:
        if (this.info.blockLight(x, y, z) > 11) this.setBlock(x, y, z, B.WATER);
        break;
      case B.KELP: {
        const age = blockMeta(v);
        const up = this.get(x, y + 1, z);
        if (age >= 25 || blockId(up) !== B.WATER || blockMeta(up) !== 0 || !this.rng.chance(0.14)) break;
        this.setBlock(x, y, z, B.KELP_PLANT);
        this.setBlock(x, y + 1, z, makeBlock(B.KELP, age + 1));
        break;
      }
      case B.WEEPING_VINES: case B.TWISTING_VINES: {
        const dir = id === B.WEEPING_VINES ? -1 : 1;
        if (!this.rng.chance(0.1) || blockId(this.get(x, y + dir, z)) !== 0 || y + dir <= 0 || y + dir >= WORLD_HEIGHT - 1) break;
        let n = 1;
        for (let i = 1; i <= 25 && blockId(this.get(x, y - dir * i, z)) === id; i++) n++;
        if (n < 25) this.setBlock(x, y + dir, z, id);
        break;
      }
      case B.VINE: {
        if (!this.rng.chance(0.25) || blockId(this.get(x, y - 1, z)) !== 0) break;
        let n = 0;
        for (let i = 1; i <= 8 && blockId(this.get(x, y + i, z)) === B.VINE; i++) n++;
        if (n < 6) this.setBlock(x, y - 1, z, v);
        break;
      }
    }
  }

  growTree(x: number, y: number, z: number, sapling: number, spc = 0): boolean {
    if (spc) return this.growSpeciesTree(x, y, z, spc);
    const kind = sapling - B.OAK_SAPLING;
    if (kind >= 2) {
      for (const [ox, oz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
        const tx = x + ox, tz = z + oz;
        if (![[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, c]) => blockId(this.get(tx + a, y, tz + c)) === sapling)) continue;
        const h = kind === 3 ? 14 + this.rng.int(10) : 16 + this.rng.int(9);
        for (let i = 1; i < h + 2; i++) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = this.get(tx + a, y + i, tz + c); if (!isReplaceable(v) && getBlock(v).render !== 'leaves') return false; }
        for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) this.setBlock(tx + a, y, tz + c, 0);
        const set: TreeSet = (sx, sy, sz, v, isLeaf) => {
          const cur = this.get(sx, sy, sz);
          if (isLeaf) { if (isReplaceable(cur) && !getBlock(cur).fluid) this.setBlock(sx, sy, sz, v); }
          else if (isReplaceable(cur) || getBlock(cur).render === 'leaves' || blockId(cur) === sapling) this.setBlock(sx, sy, sz, v);
        };
        const rnd = (n: number) => this.rng.int(n);
        if (kind === 3) megaJungle(set, tx, y, tz, h, rnd); else megaSpruce(set, tx, y, tz, h, rnd);
        return true;
      }
    }
    const LOG = [B.OAK_LOG, B.BIRCH_LOG, B.SPRUCE_LOG, B.JUNGLE_LOG][kind];
    const LEAF = [B.OAK_LEAVES, B.BIRCH_LEAVES, B.SPRUCE_LEAVES, B.JUNGLE_LEAVES][kind];
    const h = [5, 6, 7, 9][kind] + this.rng.int(2);
    for (let i = 1; i <= h + 1; i++) if (!isReplaceable(this.get(x, y + i, z)) && getBlock(this.get(x, y + i, z)).render !== 'leaves') return false;
    const leaf = (lx: number, ly: number, lz: number) => { if (isReplaceable(this.get(lx, ly, lz)) && !getBlock(this.get(lx, ly, lz)).fluid) this.setBlock(lx, ly, lz, LEAF); };
    const top = y + h;
    if (kind === 2) {
      let r = 0;
      for (let ly = top; ly >= y + 2; ly--) {
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.abs(dx) + Math.abs(dz) <= r + (r > 1 ? 1 : 0)) leaf(x + dx, ly, z + dz);
        r = r >= 2 ? ((top - ly) & 1 ? 1 : 2) : r + 1;
      }
      leaf(x, top + 1, z);
    } else {
      const R = kind === 3 ? 3 : 2;
      for (let ly = top - 3; ly <= top; ly++) {
        const rad = ly >= top - 1 ? R - 1 : R;
        for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && (ly === top || this.rng.chance(0.5))) continue;
          leaf(x + dx, ly, z + dz);
        }
      }
    }
    for (let i = 0; i < h; i++) this.setBlock(x, y + i, z, LOG);
    if (kind === 3) {
      const set: TreeSet = (sx, sy, sz, v) => { if (blockId(this.get(sx, sy, sz)) === 0) this.setBlock(sx, sy, sz, v); };
      jungleVines(set, x, y, z, h - 2, (n) => this.rng.int(n));
    }
    return true;
  }

  private tickLeafDecay(): void {
    if (!this.leafDecayQueue.length) return;
    const keep: [number, number, number, number][] = [];
    let n = 0;
    for (const item of this.leafDecayQueue) {
      if (item[3] > this.tickCount || n > 40) { keep.push(item); continue; }
      n++;
      const [x, y, z] = item;
      const v = this.get(x, y, z);
      if (getBlock(v).render !== 'leaves' || blockMeta(v) !== 0) continue;
      if (this.hasLogNear(x, y, z)) continue;
      this.setBlock(x, y, z, 0);
      this.emit({ e: 'particles', k: 'break', x: x + 0.5, y: y + 0.5, z: z + 0.5, d: v });
      this.spawnDrops(x, y, z, v, null, true);
    }
    this.leafDecayQueue = keep;
  }

  private skyExposed(x: number, y: number, z: number): boolean {
    return this.info.exposed(Math.floor(x), Math.floor(y), Math.floor(z));
  }

  private mobCounts(): { mon: number[]; cre: number[]; cave: number[]; total: number } {
    const ps = [...this.players.values()];
    const mon = new Array(ps.length).fill(0), cre = new Array(ps.length).fill(0), cave = new Array(ps.length).fill(0);
    let total = 0;
    for (const e of this.entities.values()) {
      if (e.kind !== 'mob') continue;
      const def = MOBS[e.type as MobType];
      if (def.npc || def.trader) continue;
      total++;
      for (let i = 0; i < ps.length; i++) {
        if (mobDist2(e.x - ps[i].x, e.y - ps[i].y, e.z - ps[i].z) > SPAWN_RANGE * SPAWN_RANGE) continue;
        if (def.hostile || def.neutral) mon[i]++; else if (e.type === 'sulfur_cube') cave[i]++; else cre[i]++;
      }
    }
    return { mon, cre, cave, total };
  }

  private naturalSpawn(): void {
    if (this.settings.mobSpawning === false || !this.spawnChunks.size) return;
    const monsters = this.difficulty !== 'peaceful';
    const creatures = this.tickCount % 400 === 0;
    const caves = this.tickCount % 100 === 50;
    if (!monsters && !creatures && !caves) return;
    const counts = this.mobCounts();
    if (counts.total >= MAX_NATURAL) return;
    const cap = this.settings.mobCap ?? MONSTER_CAP;
    const keys = [...this.spawnChunks.keys()];
    for (let i = keys.length - 1; i > 0; i--) { const j = this.rng.int(i + 1); const t = keys[i]; keys[i] = keys[j]; keys[j] = t; }
    if (keys.length > 2400) keys.length = 2400;
    for (const k of keys) {
      const near = this.spawnChunks.get(k)!;
      const cx = Math.floor(k / 65536) - 32768, cz = (k % 65536) - 32768;
      if (monsters && near.some((i) => counts.mon[i] < cap)) {
        const n = this.spawnForChunk(true, cx, cz);
        if (n) near.forEach((i) => (counts.mon[i] += n));
      }
      if (creatures && near.some((i) => counts.cre[i] < CREATURE_CAP)) {
        const n = this.spawnForChunk(false, cx, cz);
        if (n) near.forEach((i) => (counts.cre[i] += n));
      }
      if (caves && near.some((i) => counts.cave[i] < CAVE_CAP)) {
        const n = this.spawnCaveChunk(cx, cz);
        if (n) near.forEach((i) => (counts.cave[i] += n));
      }
      if (this.info.budget < 0) break;
    }
  }

  private pickSpawn(hostile: boolean): MobDef | null {
    const list = (hostile ? HOSTILE_TYPES : PASSIVE_TYPES).map((t) => MOBS[t]).filter((d) => d.spawn);
    let total = 0;
    for (const d of list) total += d.spawn!.weight;
    let r = this.rng.int(Math.max(1, total));
    for (const d of list) { r -= d.spawn!.weight; if (r < 0) return d; }
    return null;
  }

  private spawnRoom(def: MobDef, x: number, y: number, z: number): boolean {
    const below = this.get(x, y - 1, z), bid = blockId(below);
    if (!OPAQUE[bid] || !isSolid(below) || bid === B.BEDROCK) return false;
    const r = def.hw > 0.5 ? 1 : 0;
    const hc = Math.ceil(def.h);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (let dy = 0; dy < hc; dy++) {
      const v = this.get(x + dx, y + dy, z + dz);
      if (isSolid(v) || getBlock(v).fluid) return false;
    }
    return true;
  }

  private spawnForChunk(hostile: boolean, cx: number, cz: number): number {
    if (isNether(cx * 16)) return this.spawnNether(hostile, cx, cz);
    if (isEnd(cx * 16)) return this.spawnEnd(hostile, cx, cz);
    const sx = cx * 16 + this.rng.int(16), sz = cz * 16 + this.rng.int(16);
    const top = this.info.top(sx, sz);
    if (top < 0 && !this.info.heightMap(cx, cz)) return 0;
    const y = this.rng.int(Math.min(WORLD_HEIGHT - 2, top + 1) + 1);
    if (y < 1 || isSolid(this.get(sx, y, sz))) return 0;
    let spawned = 0;
    for (let g = 0; g < 3; g++) {
      let x = sx, z = sz;
      let def: MobDef | null = null;
      let size = Math.ceil(this.rng.next() * 4), inGroup = 0;
      for (let q = 0; q < size; q++) {
        x += this.rng.int(6) - this.rng.int(6);
        z += this.rng.int(6) - this.rng.int(6);
        if (!this.store.isLoaded(x, z) || !this.isTicking(x, z)) continue;
        let nearest = Infinity, reach = Infinity;
        for (const p of this.players.values()) {
          nearest = Math.min(nearest, (p.x - x - 0.5) ** 2 + (p.y - y) ** 2 + (p.z - z - 0.5) ** 2);
          reach = Math.min(reach, mobDist2(p.x - x - 0.5, p.y - y, p.z - z - 0.5));
        }
        if (nearest <= 576 || reach > SPAWN_RANGE * SPAWN_RANGE) continue;
        if (!def) {
          def = this.pickSpawn(hostile);
          if (!def) break;
          size = def.spawn!.min + this.rng.int(def.spawn!.max - def.spawn!.min + 1);
        }
        if (!this.spawnRoom(def, x, y, z)) continue;
        if (hostile) {
          if (!this.darkEnoughForMonsters(x, y, z)) continue;
        } else {
          const g2 = blockId(this.get(x, y - 1, z));
          if (g2 !== B.GRASS && g2 !== B.SNOWY_GRASS) continue;
          if (!this.brightAtLeast(x, y, z, 9)) continue;
        }
        const e = this.spawnMob(def.type, x + 0.5, y, z + 0.5);
        e.yaw = this.rng.next() * Math.PI * 2;
        spawned++; inGroup++;
        if (spawned >= 4) return spawned;
        if (inGroup >= size) break;
      }
    }
    return spawned;
  }

  private spawnCaveChunk(cx: number, cz: number): number {
    if (isNether(cx * 16) || isEnd(cx * 16)) return 0;
    const sx = cx * 16 + this.rng.int(16), sz = cz * 16 + this.rng.int(16);
    const top = this.info.top(sx, sz);
    if (top < 0 && !this.info.heightMap(cx, cz)) return 0;
    const y = this.rng.int(Math.min(WORLD_HEIGHT - 2, top + 1) + 1);
    if (y < 1 || isSolid(this.get(sx, y, sz)) || !this.isTicking(sx, sz)) return 0;
    let reach = Infinity;
    for (const p of this.players.values()) if (!p.dead) reach = Math.min(reach, mobDist2(p.x - sx - 0.5, p.y - y, p.z - sz - 0.5));
    if (reach > SPAWN_RANGE * SPAWN_RANGE) return 0;
    return this.spawnSulfurCubes(sx, y, sz);
  }

  private spawnSulfurCubes(sx: number, sy: number, sz: number): number {
    let y = sy;
    while (y > 2 && sy - y < 16 && !isSolid(this.get(sx, y - 1, sz))) y--;
    const fl = blockId(this.get(sx, y - 1, sz));
    if (fl !== SU.SULFUR && fl !== SU.CINNABAR && fl !== SU.POTENT_SULFUR) return 0;
    for (const p of this.players.values()) if ((p.x - sx) ** 2 + (p.y - y) ** 2 + (p.z - sz) ** 2 <= 576) return 0;
    let near = 0;
    for (const o of this.entities.values()) if (o.type === 'sulfur_cube' && Math.abs(o.x - sx) < 32 && Math.abs(o.z - sz) < 32) near++;
    if (near >= 6) return 0;
    const n = 2 + this.rng.int(3);
    let spawned = 0;
    for (let i = 0; i < n * 2 && spawned < n; i++) {
      const x = sx + (i ? this.rng.int(5) - 2 : 0), z = sz + (i ? this.rng.int(5) - 2 : 0);
      if (!this.store.isLoaded(x, z) || !this.spawnRoom(MOBS.sulfur_cube, x, y, z)) continue;
      this.spawnMob('sulfur_cube', x + 0.5, y, z + 0.5, 2);
      spawned++;
    }
    return spawned;
  }

  private checkDespawn(e: Entity): boolean {
    const def = MOBS[e.type as MobType];
    if (def.hostile && this.difficulty === 'peaceful') return true;
    if ((!def.hostile && !def.neutral && !def.nether) || e.persistent || def.npc || def.trader) return false;
    let d = Infinity;
    for (const p of this.players.values()) d = Math.min(d, mobDist2(p.x - e.x, p.y - e.y, p.z - e.z));
    if (d === Infinity) return false;
    if (d > 128 * 128) return true;
    e.noAct = (e.noAct ?? 0) + 20;
    if (d < 32 * 32) { e.noAct = 0; return false; }
    return e.noAct > 600 && this.rng.int(40) === 0;
  }

  private nearestPlayer(e: Entity, range: number, survivalOnly: boolean): SimPlayer | null {
    let best: SimPlayer | null = null, bd = range;
    for (const p of this.players.values()) {
      if (p.dead || (survivalOnly && p.mode !== 'survival')) continue;
      const d = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  private lineOfSight(e: Entity, p: SimPlayer): boolean {
    const ox = e.x, oy = e.y + e.h * 0.85, oz = e.z;
    const dx = p.x - ox, dy = p.y + 1.5 - oy, dz = p.z - oz;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.5) return true;
    const hit = raycast(this.store, ox, oy, oz, dx / len, dy / len, dz / len, len);
    return !hit || !isSolid(hit.value);
  }

  private tickEntity(e: Entity): void {
    const loaded = this.store.isLoaded(Math.floor(e.x), Math.floor(e.z));
    if (e.kind === 'mob' && !this.game && e.inBoat === undefined && (this.tickCount + e.id) % 20 === 0) {
      if (!loaded || this.checkDespawn(e)) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    }
    if (!loaded || !this.isTicking(e.x, e.z)) return;
    e.age++;
    if (e.hurt > 0) e.hurt--;
    if (e.portalCd) e.portalCd--;
    else if (e.kind !== 'fireball' && e.age % 4 === 0 && !isEnd(e.x) && blockId(this.get(Math.floor(e.x), Math.floor(e.y + 0.1), Math.floor(e.z))) === B.NETHER_PORTAL && !e.rider && !this.game) { this.entityPortal(e); return; }
    if (e.kind === 'item') return this.tickItem(e);
    if (e.kind === 'arrow' && e.type === 'pearl') return this.tickPearl(e);
    if (e.kind === 'arrow' && e.type === 'wind') return this.tickWind(e);
    if (e.kind === 'arrow' && (e.type === 'xpbottle' || e.type === 'potion')) return this.tickXpBottle(e);
    if (e.kind === 'arrow' && e.type === 'eye') return this.tickEye(e);
    if (e.kind === 'arrow' && e.type === 'bullet') return this.tickBullet(e);
    if (e.kind === 'arrow') return this.tickArrow(e);
    if (e.kind === 'tnt') return this.tickTnt(e);
    if (e.kind === 'cart') return this.tickCart(e);
    if (e.kind === 'boat') return this.tickBoat(e);
    if (e.kind === 'frame') return this.tickFrame(e);
    if (e.kind === 'fireball' && e.type === 'dfire') return this.tickDragonFire(e);
    if (e.kind === 'fireball') return this.tickFireball(e);
    if (e.kind === 'mob' && e.inBoat !== undefined) {
      const b = this.entities.get(e.inBoat);
      if (b && b.kind === 'boat' && b.crew?.includes(e.id)) { e.vx = 0; e.vz = 0; e.vy = 0; if (e.health <= 0) return; return; }
      e.inBoat = undefined;
    }
    this.tickMob(e);
  }

  private pushByFluid(e: Entity, k: number): void {
    const bc = e.kind === 'arrow' ? 0 : bubbleColumn(this.store, e.x, e.y + 0.1, e.z);
    if (bc) {
      const top = bubbleSurface(this.store, e.x, e.y + 0.1, e.z);
      e.vy = bc > 0 ? Math.min(top ? 20 : 14, e.vy + (top ? 2 : 1.2)) : Math.max(top ? -12 : -6, e.vy - 0.6);
    }
    const f = fluidFlow(this.store, e.x, e.y, e.z);
    if (!f) return;
    const m = f.lava ? (isNether(e.x) ? 0.5 : 0.17) : 1;
    e.vx += f.x * k * m; e.vz += f.z * k * m;
  }

  private tickItem(e: Entity): void {
    if (e.age > 6000) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    const med = sampleMedium(this.store, e.x, e.y, e.z, e.hw, e.h, 0.1);
    if (med.water) { e.vy = Math.min(e.vy + 22 * DT, 1.5); e.vx *= 0.9; e.vz *= 0.9; }
    else e.vy -= 18 * DT;
    const fp = !!e.item && fireproof(e.item.id);
    if (med.water || (med.lava && fp)) this.pushByFluid(e, 0.3);
    if (med.lava && fp) { e.vy = Math.min(e.vy + 40 * DT, 1.5); e.vx *= 0.9; e.vz *= 0.9; }
    else if (med.lava) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y, z: e.z }); return; }
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    const fr = e.onGround ? 0.6 : 0.98;
    e.vx *= fr; e.vz *= fr;
    if (e.pickupDelay! > 0) e.pickupDelay!--;
    if (this.tickCount % 20 === e.id % 20) {
      for (const o of this.entities.values()) {
        if (o === e || o.kind !== 'item' || !sameKind(o.item!, e.item!)) continue;
        if (Math.abs(o.x - e.x) < 1 && Math.abs(o.y - e.y) < 0.6 && Math.abs(o.z - e.z) < 1) {
          const max = getItem(e.item!.id)?.maxStack ?? 64;
          if (e.item!.count + o.item!.count <= max) {
            e.item!.count += o.item!.count;
            this.entities.delete(o.id);
            this.emit({ e: 'remove', id: o.id, why: 'despawn' });
          }
        }
      }
    }
    if (e.pickupDelay! > 0) return;
    for (const p of this.players.values()) {
      if (p.dead) continue;
      if (e.keep && e.keep !== p.id && this.tickCount < (e.keepUntil ?? 0) && this.haven) continue;
      if (Math.abs(p.x - e.x) < 1.3 && Math.abs(p.z - e.z) < 1.3 && e.y > p.y - 0.8 && e.y < p.y + 2.2) {
        const before = e.item!.count;
        const left = giveItem(p.inv, e.item!);
        if (left === before) continue;
        this.emit({ e: 'sound', s: 'item.pickup', x: e.x, y: e.y, z: e.z });
        this.emit({ e: 'inv', p });
        if (left <= 0) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'pickup', by: p.id }); return; }
        e.item!.count = left;
      }
    }
  }

  private tickArrow(e: Entity): void {
    if (e.age > 400 && e.stuck === undefined) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.stuck !== undefined) {
      e.stuck++;
      if (e.sb && e.stuck % 4 === 0) {
        const sv = this.get(e.sb[0], e.sb[1], e.sb[2]);
        if (!isSolid(sv) && blockId(sv) !== B.OAK_BUTTON) { e.stuck = undefined; e.sb = undefined; e.vx = e.vz = 0; e.vy = -1; e.crit = false; e.flags &= ~4; return; }
      }
      if (e.pickup && e.stuck > 5) {
        for (const p of this.players.values()) {
          if (p.dead || Math.abs(p.x - e.x) > 1.3 || Math.abs(p.z - e.z) > 1.3 || e.y < p.y - 0.8 || e.y > p.y + 2.2) continue;
          if (giveItem(p.inv, { id: I.ARROW, count: 1 }) > 0) continue;
          this.emit({ e: 'sound', s: 'item.pickup', x: e.x, y: e.y, z: e.z });
          this.emit({ e: 'inv', p });
          this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'pickup', by: p.id });
          return;
        }
      }
      if (e.stuck > 1200) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); }
      return;
    }
    const here = blockId(this.get(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)));
    const wet = here === B.WATER || isWaterPlant(here);
    if (wet) { this.pushByFluid(e, 0.2); e.fire = 0; if (e.age % 4 === 0) this.emit({ e: 'particles', k: 'splash', x: e.x, y: e.y, z: e.z }); }
    else if (here === B.LAVA || here === B.FIRE) e.fire = 1;
    e.vy -= 20 * DT;
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1e-6;
    const step = sp * DT;
    const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    const drag = wet ? 0.6 : 0.99;
    e.vx *= drag; e.vy *= drag; e.vz *= drag;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    if (wall && blockId(wall.value) === B.OAK_BUTTON && !(blockMeta(wall.value) & LEVER_ON) && this.authoritative) this.rs.use(wall.x, wall.y, wall.z, wall.value);
    const reach = wall && isSolid(wall.value) ? wall.dist : step;
    if (e.shooterP) {
      for (const m of this.entities.values()) {
        if (m.kind !== 'mob' || m.health <= 0) continue;
        const parts = m.type === 'voidwyrm' ? dragonParts(m.x, m.y, m.z, m.yaw) : null;
        for (let s = 0; s <= 6; s++) {
          const t = (s / 6) * reach;
          const ax = e.x + dx * t, ay = e.y + dy * t, az = e.z + dz * t;
          const part = parts ? pointPart(parts, ax, ay, az, 0.15) : null;
          if (parts ? part : Math.abs(ax - m.x) < m.hw + 0.15 && Math.abs(az - m.z) < m.hw + 0.15 && ay > m.y && ay < m.y + m.h) {
            if (e.pierced?.includes(m.id)) continue;
            if (part && (m.phase === 'perch' || m.phase === 'takeoff' && (m.pt ?? 0) < 10)) {
              e.vx *= -0.1; e.vy = Math.abs(e.vy) * 0.1; e.vz *= -0.1; e.shooterP = undefined; e.fire = Math.max(e.fire, 20);
              this.emit({ e: 'sound', s: 'arrow.hit', x: e.x, y: e.y, z: e.z });
              return;
            }
            this.dragonPart = part;
            if (m.type === 'voidstalker') { if (!m.dodgeT || this.tickCount - m.dodgeT > 4) { m.dodgeT = this.tickCount; this.endermanTeleport(m); } break; }
            if (m.type === 'breeze') { this.deflectByBreeze(e, dx, dy, dz); return; }
            if (m.type === 'shellward' && (m.peek ?? 0) < 0.3) { e.vx *= -0.1; e.vy = Math.abs(e.vy) * 0.1; e.vz *= -0.1; e.shooterP = undefined; this.emit({ e: 'sound', s: 'shulker.bounce', x: e.x, y: e.y, z: e.z }); return; }
            const l = Math.hypot(dx, dz) || 1;
            this.hurtMob(m, this.arrowHit(e, sp), e.shooterP, dx / l * 0.6, dz / l * 0.6, 0.4 + 0.6 * (e.punch ?? 0));
            if (m.fire === 0 && e.fire > 0) m.fire = 100;
            this.emit({ e: 'sound', s: 'arrow.hit', x: e.x, y: e.y, z: e.z });
            if ((e.pierce ?? 0) > 0) { e.pierce!--; (e.pierced ??= []).push(m.id); break; }
            this.entities.delete(e.id);
            this.emit({ e: 'remove', id: e.id, why: 'hit' });
            return;
          }
        }
      }
    }
    for (const p of this.players.values()) {
      if (p.dead || p.mode === 'creative' || p.id === e.shooterP) continue;
      if (e.shooterP) {
        const sh = this.players.get(e.shooterP);
        if (sh ? !this.pvpOk(sh, p) : this.haven || !(this.settings.pvp || this.breach)) continue;
      }
      for (let s = 0; s <= 4; s++) {
        const t = (s / 4) * reach;
        const ax = e.x + dx * t, ay = e.y + dy * t, az = e.z + dz * t;
        if (Math.abs(ax - p.x) < 0.45 && Math.abs(az - p.z) < 0.45 && ay > p.y && ay < p.y + 1.85) {
          const sh = e.shooterP ? this.players.get(e.shooterP) : undefined;
          if (e.fire > 0) p.fireT = Math.max(p.fireT, 100);
          this.projectileHit = true;
          this.damage(p, e.shooterP ? this.arrowHit(e, sp) : difficultyDamage(e.dmg ?? 3, this.difficulty), e.shooterP ? 'player' : 'arrow', e.x - e.vx, e.z - e.vz, true, false, sh?.name);
          this.projectileHit = false;
          this.entities.delete(e.id);
          this.emit({ e: 'remove', id: e.id, why: 'hit' });
          return;
        }
      }
    }
    const hit = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    if (hit && (isSolid(hit.value) || blockId(hit.value) === B.OAK_BUTTON)) {
      e.x = hit.hx - dx * 0.1; e.y = hit.hy - dy * 0.1; e.z = hit.hz - dz * 0.1;
      e.vx = e.vy = e.vz = 0;
      e.stuck = 0; e.sb = [hit.x, hit.y, hit.z];
      if (e.fire > 0 && blockId(hit.value) === B.TNT && this.authoritative) { this.primeTnt(hit.x, hit.y, hit.z, 80); }
      this.emit({ e: 'sound', s: 'arrow.hit', x: e.x, y: e.y, z: e.z });
      return;
    }
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    e.yaw = Math.atan2(-e.vx, -e.vz);
  }

  private tickMob(e: Entity): void {
    if (this.game?.tickNpc(e)) return;
    if (e.type === 'voidwyrm') return this.tickDragon(e);
    if (e.type === 'riftcore') { e.age++; e.vx = e.vy = e.vz = 0; return; }
    if (e.type === 'shellward') return this.tickShulker(e);
    const def = MOBS[e.type as MobType];
    const med = sampleMedium(this.store, e.x, e.y, e.z, e.hw, e.h, e.h * 0.8);
    e.inWater = med.water;
    if (med.water || (med.lava && !def.lavaWalker)) this.pushByFluid(e, 0.5);
    if (e.type === 'sulfur_cube') return this.tickSulfurCube(e, med);
    if (e.type === 'breeze') return this.tickBreeze(e, def, med);
    if (def.fireImmune) { e.fire = 0; if (e.type === 'wailer') return this.tickGhast(e, def); if (e.type === 'emberslime') return this.tickCube(e, def, med); if (e.type === 'lavastrider') return this.tickStrider(e, def, med); if (e.type === 'flarewisp') return this.tickBlaze(e, def, med); }
    if (med.lava && !def.fireImmune) { e.fire = 160; if (e.age % 10 === 0) this.hurtMob(e, 4, null, 0, 0); }
    if (def.burnsInDay && dimOf(e.x) === 'overworld' && this.dayFactor() > 0.6 && this.weather === 'clear' && !med.water && e.age % 20 === 0 && this.skyExposed(e.x, e.y + e.h, e.z)) e.fire = 100;
    if (med.water) e.fire = 0;
    if (e.fire > 0) { e.fire--; if (e.fire % 20 === 0) this.hurtMob(e, 1, null, 0, 0); if (!this.entities.has(e.id)) return; }
    if (med.cactus && e.age % 10 === 0) { this.hurtMob(e, 1, null, 0, 0); if (!this.entities.has(e.id)) return; }
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.attackCd! > 0) e.attackCd!--;
    if (e.provoked! > 0) e.provoked!--;
    let goalX: number | null = null, goalZ: number | null = null, speed = def.speed;
    let flags = 0;
    if ((e.type === 'piglin' || e.type === 'piglin_brute') && !isNether(e.x)) {
      e.zomb = (e.zomb ?? 0) + 1;
      if (e.zomb > 300) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); const z = this.spawnMob('cinderhusk', e.x, e.y, e.z); z.persistent = e.persistent; this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + 1, z: e.z }); return; }
    }
    if (e.type === 'hoglin' && !isNether(e.x)) {
      e.zomb = (e.zomb ?? 0) + 1;
      if (e.zomb > 300) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); const z = this.spawnMob('zoglin', e.x, e.y, e.z); z.persistent = e.persistent; z.yaw = e.yaw; this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + 1, z: e.z }); this.emit({ e: 'sound', s: 'mob.zoglin.hurt', x: e.x, y: e.y, z: e.z }); return; }
    }
    if (e.type === 'piglin' && !e.admire && !e.target && e.age % 10 === 3 && this.difficulty !== 'peaceful') {
      const near = this.nearestPlayer(e, 16, true);
      if (near && !wearsGold(near) && this.lineOfSight(e, near)) { e.target = near.id; e.provoked = 300; }
    }
    if (e.type === 'hoglin' && e.age % 20 === 5) e.scared = this.findNear(e, B.WARPED_FUNGUS, 7);
    if (e.type === 'piglin' && e.age % 20 === 6) e.scared = this.findNearAny(e, isSoulLight, 8);
    if (e.admire && e.admire > 0) {
      e.admire--; e.path = null; flags |= 64;
      if (e.admire === 0) this.barter(e);
    }
    if (e.type === 'voidstalker') { this.tickEnderman(e, med.water); if (!this.entities.has(e.id)) return; }
    if (e.type === 'voidmite' && e.age > 2400 && !e.persistent) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + 0.2, z: e.z }); return; }
    const angry = !e.admire && (def.hostile || (def.neutral && e.provoked! > 0 && !!e.target));
    if (def.neutral && !angry) e.target = null;
    if (angry) {
      if (e.type === 'duskweaver' && e.age % 20 === 1) e.dim = !this.brightAtLeast(Math.floor(e.x), Math.floor(e.y + 0.5), Math.floor(e.z), 12);
      const aggressive = e.type !== 'duskweaver' || e.provoked! > 0 || e.dim !== false;
      let target = e.target ? this.players.get(e.target) : undefined;
      const follow = def.follow ?? FOLLOW[e.type] ?? 16;
      if (target && (target.dead || target.mode !== 'survival' || Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z) > Math.max(32, follow + 6))) { target = undefined; e.target = null; }
      if (!target && aggressive && def.hostile && e.age % 10 === 0) {
        const near = this.nearestPlayer(e, follow, true);
        if (near && this.lineOfSight(e, near)) { e.target = near.id; target = near; }
      }
      if (target && this.difficulty !== 'peaceful') {
        flags |= 16;
        const dx = target.x - e.x, dz = target.z - e.z;
        const dist = Math.hypot(dx, dz);
        const dy = target.y - e.y;
        e.yaw = Math.atan2(-dx, -dz);
        if (e.scared) { goalX = e.x + (e.x - e.scared[0]) * 3; goalZ = e.z + (e.z - e.scared[1]) * 3; speed *= 1.3; }
        else if (def.ranged || (e.type === 'piglin' && e.wield === 1)) {
          if (e.age % 5 === 0 || e.los === undefined) e.los = this.lineOfSight(e, target);
          const los = e.los;
          if (dist > 10 || !los) { goalX = target.x; goalZ = target.z; }
          else if (dist < 5) { goalX = e.x - dx; goalZ = e.z - dz; speed *= 0.9; }
          else { e.path = null; }
          if (dist < 14 && los && e.attackCd! <= 0) {
            e.attackCd = 40 + this.rng.int(20);
            this.shootArrow(e, target);
            flags |= 4;
          }
        } else {
          goalX = target.x; goalZ = target.z;
          if (e.type === 'duskweaver' && dist < 4 && dist > 1.5 && e.onGround && e.attackCd! <= 0 && this.rng.chance(0.15)) {
            e.vy = 6.5; e.vx = (dx / dist) * 7; e.vz = (dz / dist) * 7;
          }
          if (dist < 1.1 + e.hw && Math.abs(dy) < 1.6 && e.attackCd! <= 0) {
            e.attackCd = 20;
            flags |= 4;
            this.hitBy = { mob: e, breach: 0 };
            this.damage(target, difficultyDamage(e.type === 'hoglin' || e.type === 'zoglin' ? def.damage / 2 + this.rng.int(def.damage) : e.type === 'piglin' && e.wield === 1 ? 5 : def.damage, this.difficulty), e.type, e.x, e.z, true, false, undefined, e.type === 'hoglin' || e.type === 'zoglin' ? 1.2 : 0.4);
            this.hitBy = null;
            if (e.type === 'witherbone' && !target.dead) target.witherT = 200;
          }
        }
      }
    } else {
      if (e.type === 'piglin' && !e.admire && e.age % 10 === 0) {
        let best: Entity | null = null, bd = 64;
        for (const o of this.entities.values()) {
          if (o.kind !== 'item' || o.item?.id !== I.GOLD_INGOT) continue;
          const d = (o.x - e.x) ** 2 + (o.y - e.y) ** 2 + (o.z - e.z) ** 2;
          if (d < bd) { bd = d; best = o; }
        }
        if (best && bd < 2.2) {
          best.item!.count--;
          if (best.item!.count <= 0) { this.entities.delete(best.id); this.emit({ e: 'remove', id: best.id, why: 'pickup' }); }
          e.admire = 120;
          this.emit({ e: 'sound', s: 'mob.piglin.ambient', x: e.x, y: e.y + 1.5, z: e.z });
        } else if (best) e.goal = [best.x, best.y, best.z];
        else e.goal = undefined;
      }
      if (e.type === 'piglin' && e.goal && !e.admire) { goalX = e.goal[0]; goalZ = e.goal[2]; }
      if ((e.type === 'hoglin' || e.type === 'piglin') && e.scared) { goalX = e.x + (e.x - e.scared[0]) * 3; goalZ = e.z + (e.z - e.scared[1]) * 3; }
      if (def.trader && !e.baby && (this.tickCount + e.id) % 100 === 0) this.tickJob(e);
      if (def.trader && e.job && e.prof !== undefined && e.prof >= 0 && !e.tradeWith && !e.panic && !this.isNight() && (this.tickCount + e.id) % 600 < 120) {
        const dj = Math.hypot(e.job[0] + 0.5 - e.x, e.job[2] + 0.5 - e.z);
        if (dj > 1.8 && dj < 48) { goalX = e.job[0] + 0.5; goalZ = e.job[2] + 0.5; }
      }
      if (def.trader) {
        const tp = e.tradeWith ? this.players.get(e.tradeWith) : undefined;
        if (tp && tp.screen.type === 'trade' && !tp.dead) {
          e.path = null; e.wanderT = 40;
          e.yaw = Math.atan2(-(tp.x - e.x), -(tp.z - e.z));
        } else {
          e.tradeWith = undefined;
          if (!e.panic && e.age % 10 === 0) {
            for (const o of this.entities.values()) {
              if (o.kind !== 'mob' || !MOBS[o.type as MobType].hostile) continue;
              if (Math.abs(o.x - e.x) < 7 && Math.abs(o.z - e.z) < 7 && Math.abs(o.y - e.y) < 4) { e.panic = 40; e.attacker = undefined; e.home && (e.path = null); break; }
            }
          }
          if (!e.panic) {
            const phase = villagerPhase(this.time);
            const [tx, tz] = phase === 'rest' ? e.bed ?? e.home ?? e.vc ?? [e.x, e.z]
              : phase === 'work' ? e.work ?? e.home ?? e.vc ?? [e.x, e.z]
              : e.vc ?? [e.x, e.z];
            const d = Math.hypot(tx - e.x, tz - e.z);
            const reach = phase === 'rest' ? 0.9 : phase === 'work' ? 3 : phase === 'meet' ? 4 : 24;
            e.wanderR = phase === 'idle' ? 7 : 2;
            if (d > reach) { goalX = tx; goalZ = tz; }
            else if (phase === 'rest') { e.path = null; e.wanderT = 40; }
            else if (e.age % 40 === 0) {
              const near = this.nearestPlayer(e, 4, false);
              if (near && this.rng.chance(0.5)) { e.path = null; e.wanderT = 30; e.yaw = Math.atan2(-(near.x - e.x), -(near.z - e.z)); }
            }
          } else if (e.vc) { goalX = e.vc[0]; goalZ = e.vc[1]; }
        }
      }
      if (e.panic! > 0) {
        e.panic!--;
        const att = e.attacker ? this.players.get(e.attacker) : undefined;
        if (att) { goalX = e.x + (e.x - att.x) * 2; goalZ = e.z + (e.z - att.z) * 2; }
        speed *= 1.8;
      } else if (def.lure && e.age % 10 === 0) {
        const near = this.nearestPlayer(e, 9, false);
        const held = near ? heldStack(near.inv) : null;
        if (near && held && def.lure.includes(held.id)) e.target = near.id; else e.target = null;
      }
      if (e.breedCd) e.breedCd--;
      if (e.baby && --e.baby <= 0) { e.baby = 0; }
      if (e.love && e.love > 0) {
        e.love--;
        if (e.age % 20 === 0) this.emit({ e: 'particles', k: 'heart', x: e.x, y: e.y + e.h + 0.2, z: e.z });
        let mate: Entity | null = null, md = 64;
        for (const o of this.entities.values()) {
          if (o === e || o.type !== e.type || !o.love || o.baby) continue;
          const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
          if (d < md) { md = d; mate = o; }
        }
        if (mate) {
          if (md < 2.2) {
            e.love = 0; mate.love = 0; e.breedCd = 6000; mate.breedCd = 6000;
            const b = this.spawnMob(e.type as MobType, (e.x + mate.x) / 2, e.y, (e.z + mate.z) / 2);
            b.baby = 24000; b.persistent = true;
            this.emit({ e: 'particles', k: 'heart', x: b.x, y: b.y + 0.8, z: b.z });
          } else { goalX = mate.x; goalZ = mate.z; e.target = null; }
        }
      }
      const t = e.target ? this.players.get(e.target) : undefined;
      if (t && !e.panic && goalX === null) {
        const d = Math.hypot(t.x - e.x, t.z - e.z);
        if (d > 2) { goalX = t.x; goalZ = t.z; } else { e.path = null; e.yaw = Math.atan2(-(t.x - e.x), -(t.z - e.z)); }
      }
    }
    if (goalX === null && !angry || goalX === null && !e.target) {
      if (--e.wanderT! <= 0) {
        e.wanderT = 80 + this.rng.int(200);
        if (this.rng.chance(0.6)) {
          const wr = (e.wanderR ?? 7) * 2;
          const wx = Math.floor(e.x + (this.rng.next() - 0.5) * wr), wz = Math.floor(e.z + (this.rng.next() - 0.5) * wr);
          e.path = findPath(def.trader ? this.doorReader : this.store, e.x, e.y, e.z, wx, e.y, wz, e.h > 1, 160);
          e.pathT = 200;
        }
      }
    } else if (goalX !== null && goalZ !== null) {
      if (--e.pathT! <= 0 || !e.path || e.path.length === 0) {
        e.path = findPath(def.trader ? this.doorReader : this.store, e.x, e.y, e.z, goalX, e.y, goalZ, e.h > 1, 260);
        e.pathT = 20;
      }
    }
    if (e.doors?.length) this.closeDoorsFor(e);
    let wantX = 0, wantZ = 0;
    if (e.path && e.path.length) {
      const n = e.path[0];
      const dx = n.x + 0.5 - e.x, dz = n.z + 0.5 - e.z;
      const d = Math.hypot(dx, dz);
      if (def.trader && d < 1.6) this.openDoorFor(e, n.x, n.y, n.z);
      if (d < 0.35) e.path.shift();
      else {
        wantX = (dx / d) * speed; wantZ = (dz / d) * speed;
        e.yaw = Math.atan2(-dx, -dz);
        if (n.y > Math.floor(e.y) && e.onGround) e.vy = 8.2;
      }
    } else if (goalX !== null && goalZ !== null && angry) {
      const dx = goalX - e.x, dz = goalZ - e.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 0.8) { wantX = (dx / d) * speed; wantZ = (dz / d) * speed; }
    }
    const acc = e.onGround ? 0.35 : med.water ? 0.15 : 0.06;
    e.vx += (wantX - e.vx) * acc;
    e.vz += (wantZ - e.vz) * acc;
    if (med.water) {
      e.vy = Math.min(e.vy + 24 * DT, 2.2);
      e.vx *= 0.9; e.vz *= 0.9;
      flags |= 8;
    } else e.vy = Math.max(e.vy - 28 * DT, -40);
    if (e.hitH && (wantX || wantZ)) {
      if (def.climbs) e.vy = 3.5;
      else if (e.onGround) e.vy = 8.2;
    }
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (e.hurt > 0) flags |= 1;
    if (e.baby) flags |= 128;
    if (e.fire > 0) flags |= 2;
    if (e.prof !== undefined && e.prof >= 0) flags |= (e.prof + 1) << 9;
    if (e.wield === 1) flags |= 32;
    e.flags = flags;
  }

  private spawnEnd(hostile: boolean, cx: number, cz: number): number {
    if (!hostile || this.difficulty === 'peaceful') return 0;
    const sx = cx * 16 + this.rng.int(16), sz = cz * 16 + this.rng.int(16);
    if (!this.store.isLoaded(sx, sz) || !this.isTicking(sx, sz)) return 0;
    let y = WORLD_HEIGHT - 2;
    while (y > 1 && this.get(sx, y - 1, sz) === 0) y--;
    if (y <= 1 || blockId(this.get(sx, y - 1, sz)) !== CB.END_STONE || this.get(sx, y, sz) !== 0 || this.get(sx, y + 1, sz) !== 0 || this.get(sx, y + 2, sz) !== 0) return 0;
    if (this.info.blockLight(sx, y, sz) > 0) return 0;
    for (const p of this.players.values()) if (Math.hypot(p.x - sx, p.y - y, p.z - sz) < 24) return 0;
    let n = 0;
    for (let i = 0, k = 1 + this.rng.int(4); i < k; i++) {
      const x = sx + this.rng.int(5) - 2, z = sz + this.rng.int(5) - 2;
      if (this.get(x, y, z) !== 0 || this.get(x, y + 1, z) !== 0 || this.get(x, y + 2, z) !== 0 || blockId(this.get(x, y - 1, z)) !== CB.END_STONE) continue;
      this.spawnMob('voidstalker', x + 0.5, y, z + 0.5);
      n++;
    }
    return n;
  }

  private spawnNether(hostile: boolean, cx: number, cz: number): number {
    const sx = cx * 16 + this.rng.int(16), sz = cz * 16 + this.rng.int(16);
    if (!this.store.isLoaded(sx, sz) || !this.isTicking(sx, sz)) return 0;
    if (hostile && this.difficulty !== 'peaceful') {
      const fort = fortressAt(this.gen.seed, sx, sz, (x, z) => this.gen.netherBiome(x, z));
      if (fort && sx >= fort.x0 && sx <= fort.x1 && sz >= fort.z0 && sz <= fort.z1) {
        const n = this.spawnFortress(fort.y, sx, sz);
        if (n >= 0) return n;
      }
    }
    const biome = this.gen.netherBiome(sx, sz);
    const list = Object.values(MOBS).filter((d) => d.nether?.[biome] && (hostile ? d.hostile || d.neutral : !d.hostile && !d.neutral) && (!hostile || this.difficulty !== 'peaceful'));
    let total = 0;
    for (const d of list) total += d.nether![biome]!.weight;
    if (!total) return 0;
    let r = this.rng.int(total), def: MobDef | null = null;
    for (const d of list) { r -= d.nether![biome]!.weight; if (r < 0) { def = d; break; } }
    if (!def) return 0;
    const sp = def.nether![biome]!;
    let y = NETHER_LAVA + 1 + this.rng.int(90);
    if (def.lavaWalker) {
      y = NETHER_LAVA;
      if (blockId(this.get(sx, y, sz)) !== B.LAVA || this.get(sx, y + 1, sz) !== 0 || this.get(sx, y + 2, sz) !== 0) return 0;
      y += 1;
    } else {
      let k = 0;
      while (k < 24 && (this.get(sx, y, sz) !== 0 || this.get(sx, y - 1, sz) === 0)) { y--; k++; }
      if (this.get(sx, y, sz) !== 0 || !isSolid(this.get(sx, y - 1, sz))) return 0;
      if (def.flying) { y += 2; for (let dy = 0; dy < 5; dy++) for (let dx = -2; dx <= 2; dx += 2) for (let dz = -2; dz <= 2; dz += 2) if (this.get(sx + dx, y + dy, sz + dz) !== 0) return 0; }
    }
    for (const p of this.players.values()) if ((p.x - sx) ** 2 + (p.y - y) ** 2 + (p.z - sz) ** 2 < 576) return 0;
    if (def.type === 'wailer') for (const o of this.entities.values()) if (o.type === 'wailer' && (o.x - sx) ** 2 + (o.y - y) ** 2 + (o.z - sz) ** 2 < GHAST_SPACING * GHAST_SPACING) return 0;
    const n = def.flying ? 1 : sp.min + this.rng.int(sp.max - sp.min + 1);
    let spawned = 0;
    for (let i = 0; i < n; i++) {
      const x = sx + (i ? this.rng.int(5) - 2 : 0), z = sz + (i ? this.rng.int(5) - 2 : 0);
      if (!def.flying && !def.lavaWalker && (!this.spawnRoom(def, x, y, z))) continue;
      const e = this.spawnMob(def.type, x + 0.5, y, z + 0.5);
      if (def.flying) e.goal = [e.x, e.y, e.z];
      spawned++;
    }
    return spawned;
  }

  private findNearAny(e: Entity, test: (id: number) => boolean, r: number): [number, number] | null {
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    let best: [number, number] | null = null, bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (!test(blockId(this.get(bx + dx, by + dy, bz + dz)))) continue;
      const d = dx * dx + dz * dz + dy * dy;
      if (d < bd) { bd = d; best = [bx + dx + 0.5, bz + dz + 0.5]; }
    }
    return best;
  }

  private findNear(e: Entity, id: number, r: number): [number, number] | null {
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    for (let dy = -1; dy <= 1; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (blockId(this.get(bx + dx, by + dy, bz + dz)) === id) return [bx + dx + 0.5, bz + dz + 0.5];
    return null;
  }

  private barter(e: Entity): void {
    const r = this.rng;
    const table: [number, () => ItemStack][] = [
      [5, () => ({ id: I.ENCHANTED_BOOK, count: 1, en: { soul_speed: 1 + r.int(3) } })], [8, () => ({ id: armorId(1, 3), count: 1, en: { soul_speed: 1 + r.int(3) } })],
      [10, () => ({ id: I.ENDER_PEARL, count: 2 + r.int(3) })], [10, () => ({ id: I.IRON_NUGGET, count: 10 + r.int(27) })], [20, () => ({ id: I.STRING, count: 3 + r.int(7) })],
      [20, () => ({ id: I.QUARTZ, count: 5 + r.int(8) })], [40, () => ({ id: B.OBSIDIAN, count: 1 })], [40, () => ({ id: B.CRYING_OBSIDIAN, count: 1 + r.int(3) })],
      [40, () => ({ id: I.LEATHER, count: 2 + r.int(3) })], [40, () => ({ id: 600 + XV.SOUL_SAND, count: 2 + r.int(7) })], [40, () => ({ id: 600 + XV.NETHER_BRICKS, count: 1 + r.int(2) })],
      [40, () => ({ id: I.ARROW, count: 6 + r.int(7) })], [40, () => ({ id: B.GRAVEL, count: 8 + r.int(9) })], [40, () => ({ id: 600 + XV.BLACKSTONE, count: 8 + r.int(9) })],
    ];
    let q = r.int(table.reduce((n, t) => n + t[0], 0));
    for (const [w, mk] of table) if ((q -= w) < 0) {
      const near = this.nearestPlayer(e, 8, false);
      const dx = near ? near.x - e.x : -Math.sin(e.yaw), dz = near ? near.z - e.z : -Math.cos(e.yaw), l = Math.hypot(dx, dz) || 1;
      this.spawnItem(e.x, e.y + 1.2, e.z, mk(), (dx / l) * 3, 3, (dz / l) * 3, 10);
      break;
    }
    this.emit({ e: 'sound', s: 'mob.piglin.ambient', x: e.x, y: e.y + 1.5, z: e.z });
  }

  private tickJob(e: Entity): void {
    if (e.job) {
      const [jx, jy, jz] = e.job;
      if (!this.store.isLoaded(jx, jz)) return;
      const ok = JOB_SITES[blockId(this.get(jx, jy, jz))] === e.prof;
      if (ok) return;
      e.job = undefined;
      if (!e.vxp) { e.prof = -1; e.uses = []; e.tseed = undefined; this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y + 2, z: e.z }); }
      return;
    }
    const legacy = e.prof !== undefined && e.prof >= 0 && e.job === undefined && !e.vxp && e.jobless === undefined;
    if (legacy) { e.jobless = 1; return; }
    const want = e.prof !== undefined && e.prof >= 0 && e.vxp ? JOB_BLOCK[e.prof] : -1;
    if (e.prof !== undefined && e.prof >= 0 && !e.vxp && e.jobless) return;
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    const taken = new Set<string>();
    for (const o of this.entities.values()) if (o.job && o !== e) taken.add(posKey(o.job[0], o.job[1], o.job[2]));
    let best: [number, number, number] | null = null, bd = Infinity;
    for (let dy = -4; dy <= 4; dy++) for (let dz = -16; dz <= 16; dz++) for (let dx = -16; dx <= 16; dx++) {
      const id = blockId(this.get(bx + dx, by + dy, bz + dz));
      if (JOB_SITES[id] === undefined || (want >= 0 && id !== want)) continue;
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= bd || taken.has(posKey(bx + dx, by + dy, bz + dz))) continue;
      best = [bx + dx, by + dy, bz + dz]; bd = d;
    }
    if (!best) return;
    e.job = best;
    const np = JOB_SITES[blockId(this.get(best[0], best[1], best[2]))];
    if (np !== e.prof) { e.prof = np; e.uses = []; e.tseed = undefined; }
    this.emit({ e: 'particles', k: 'xp', x: best[0] + 0.5, y: best[1] + 1.2, z: best[2] + 0.5 });
    this.emit({ e: 'sound', s: 'villager.yes', x: e.x, y: e.y + 1.5, z: e.z });
  }

  private useComposter(p: SimPlayer, x: number, y: number, z: number, v: number): boolean {
    const lv = blockMeta(v) & 15;
    if (lv >= 8) {
      this.setBlock(x, y, z, makeBlock(B.COMPOSTER, 0), p.id);
      this.spawnItem(x + 0.5, y + 1.1, z + 0.5, { id: I.BONE_MEAL, count: 1 }, 0, 2, 0, 5);
      this.emit({ e: 'sound', s: 'composter.empty', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      return true;
    }
    const held = heldStack(p.inv);
    const chance = held ? COMPOST[held.id] : undefined;
    if (chance === undefined || lv >= 7) return false;
    if (p.mode === 'survival') { held!.count--; if (held!.count <= 0) p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); }
    const up = lv === 0 || this.rng.next() < chance;
    if (up) this.setBlock(x, y, z, makeBlock(B.COMPOSTER, lv + 1 === 7 ? 8 : lv + 1), p.id);
    this.emit({ e: 'particles', k: 'heart', x: x + 0.5, y: y + 1, z: z + 0.5 });
    this.emit({ e: 'sound', s: up ? 'composter.fill_success' : 'composter.fill', x: x + 0.5, y: y + 0.5, z: z + 0.5 });
    return true;
  }

  angerPiglins(p: SimPlayer, x: number, y: number, z: number): void {
    if (!isNether(x) || p.mode !== 'survival') return;
    for (const o of this.entities.values()) if (o.type === 'piglin' && Math.hypot(o.x - x, o.y - y, o.z - z) < 16 && this.lineOfSight(o, p)) { o.target = p.id; o.provoked = 600; o.admire = 0; }
  }

  private spawnFortress(fy: number, sx: number, sz: number): number {
    const NBV = X(XV.NETHER_BRICKS);
    let y = -1;
    for (let yy = fy + 6; yy >= fy; yy--) if (this.get(sx, yy - 1, sz) === NBV && this.get(sx, yy, sz) === 0 && this.get(sx, yy + 1, sz) === 0 && this.get(sx, yy + 2, sz) === 0) { y = yy; break; }
    if (y < 0) return -1;
    for (const p of this.players.values()) if ((p.x - sx) ** 2 + (p.y - y) ** 2 + (p.z - sz) ** 2 < 576) return 0;
    const list = Object.values(MOBS).filter((d) => d.fortress);
    let r = this.rng.int(list.reduce((n, d) => n + d.fortress!.weight, 0)), def: MobDef = list[0];
    for (const d of list) { r -= d.fortress!.weight; if (r < 0) { def = d; break; } }
    const sp = def.fortress!;
    const n = sp.min + this.rng.int(sp.max - sp.min + 1);
    let spawned = 0;
    for (let i = 0; i < n; i++) {
      const x = sx + (i ? this.rng.int(5) - 2 : 0), z = sz + (i ? this.rng.int(5) - 2 : 0);
      if (this.get(x, y - 1, z) !== NBV || this.get(x, y, z) !== 0 || this.get(x, y + 1, z) !== 0 || (def.h > 2 && this.get(x, y + 2, z) !== 0)) continue;
      const e = this.spawnMob(def.type, x + 0.5, y, z + 0.5, def.type === 'emberslime' ? [1, 2, 4][this.rng.int(3)] : undefined);
      if (def.flying) e.goal = [e.x, e.y, e.z];
      spawned++;
    }
    return spawned;
  }

  private tickGhast(e: Entity, def: MobDef): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.attackCd! > 0) e.attackCd!--;
    let target = e.target ? this.players.get(e.target) : undefined;
    if (target && (target.dead || target.mode !== 'survival' || Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z) > 64)) { target = undefined; e.target = null; }
    if (!target && e.age % 20 === 0 && this.difficulty !== 'peaceful') {
      const near = this.nearestPlayer(e, 64, true);
      if (near && this.lineOfSight(e, near)) { e.target = near.id; target = near; }
    }
    if (!e.goal || Math.hypot(e.goal[0] - e.x, e.goal[1] - e.y, e.goal[2] - e.z) < 2 || this.rng.int(200) === 0) {
      const gx = e.x + (this.rng.next() - 0.5) * 32, gy = Math.max(NETHER_LAVA + 4, Math.min(NETHER_HEIGHT - 10, e.y + (this.rng.next() - 0.5) * 16)), gz = e.z + (this.rng.next() - 0.5) * 32;
      e.goal = [gx, gy, gz];
    }
    const [gx, gy, gz] = e.goal;
    const dx = gx - e.x, dy = gy - e.y, dz = gz - e.z, d = Math.hypot(dx, dy, dz) || 1;
    e.vx += ((dx / d) * def.speed - e.vx) * 0.05; e.vy += ((dy / d) * def.speed - e.vy) * 0.05; e.vz += ((dz / d) * def.speed - e.vz) * 0.05;
    let flags = 0;
    if (target) {
      e.yaw = Math.atan2(-(target.x - e.x), -(target.z - e.z));
      if (e.age % 5 === 0 || e.los === undefined) e.los = this.lineOfSight(e, target);
      if (e.los) {
        e.charge = (e.charge ?? 0) + 1;
        if (e.charge === 10) this.emit({ e: 'sound', s: 'mob.wailer.warn', x: e.x, y: e.y + 2, z: e.z });
        if (e.charge >= 20) {
          e.charge = -40;
          const ox = e.x - Math.sin(e.yaw) * 2.2, oy = e.y + 2, oz = e.z - Math.cos(e.yaw) * 2.2;
          const tx = target.x - ox, ty = target.y + 1 - oy, tz = target.z - oz, tl = Math.hypot(tx, ty, tz) || 1;
          const sp = 16;
          const f: Entity = { id: this.allocId(), kind: 'fireball', type: 'fireball', x: ox, y: oy, z: oz, vx: (tx / tl) * sp, vy: (ty / tl) * sp, vz: (tz / tl) * sp, hw: 0.5, h: 1, onGround: false, hitH: false, hitCeil: false, yaw: e.yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, shooter: e.id };
          this.entities.set(f.id, f);
          this.emit({ e: 'spawn', ent: f });
          this.emit({ e: 'sound', s: 'mob.wailer.shoot', x: ox, y: oy, z: oz });
        }
      } else if ((e.charge ?? 0) > 0) e.charge = (e.charge ?? 0) - 1;
      else if ((e.charge ?? 0) < 0) e.charge!++;
      if ((e.charge ?? 0) > 10) flags |= 4;
      flags |= 16;
    } else { e.charge = Math.min(0, e.charge ?? 0) + (e.charge && e.charge < 0 ? 1 : 0); if (Math.hypot(e.vx, e.vz) > 0.2) e.yaw = Math.atan2(-e.vx, -e.vz); }
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (e.hitH || e.hitCeil || e.onGround) { e.goal = undefined; if (e.onGround) e.vy = 1.5; }
    if (e.hurt > 0) flags |= 1;
    e.flags = flags;
    if (e.age % 300 === 0 && this.rng.chance(0.5)) this.emit({ e: 'sound', s: 'mob.wailer.ambient', x: e.x, y: e.y + 2, z: e.z });
  }

  private endPillarsWorld(): { i: number; x: number; z: number; r: number; h: number; caged: boolean }[] {
    return this.gen.endGen().pillars().map((p, i) => ({ i, x: END_X + p.x, z: p.z, r: p.r, h: p.h, caged: p.caged }));
  }

  private say(text: string): void { this.emit({ e: 'msg', text, kind: 'info' }); }

  private tickEndFight(): void {
    const st = this.endState;
    const here = [...this.players.values()].filter((p) => !p.dead && isEnd(p.x) && Math.hypot(p.x - END_X, p.z) < 260);
    if (st.summon !== undefined) { this.tickSummon(here.length > 0); return; }
    if (!st.alive && st.kills > 0 && this.peakPlayers >= DRAGON_PEAK) {
      const now = Date.now(), due = st.lastKill + DRAGON_RESPAWN_MS;
      if (!st.warned && now >= due - 300000) { st.warned = true; this.say('The End stirs. The Ender Dragon returns within five minutes.'); }
      if (now >= due && here.length && this.store.isLoaded(END_X, 0)) { st.auto = true; this.beginSummon(); return; }
    }
    if (!here.length || !this.store.isLoaded(END_X, 0)) return;
    if (!st.started) { st.started = true; st.alive = true; }
    if (!st.alive) { this.checkRespawnCrystals(); return; }
    let dragon: Entity | null = null;
    for (const e of this.entities.values()) if (e.type === 'voidwyrm') { dragon = e; break; }
    if (!dragon) dragon = this.spawnDragon();
    if (dragon.phase !== 'dying') st.hp = Math.round(dragon.health * 10) / 10;
    for (const p of this.endPillarsWorld()) {
      if (st.lost.includes(p.i) || !this.store.isLoaded(p.x, p.z)) continue;
      let has = false;
      for (const e of this.entities.values()) if (e.type === 'riftcore' && e.pil === p.i) { has = true; break; }
      if (!has) { const c = this.spawnMob('riftcore', p.x + 0.5, p.h + 1, p.z + 0.5); c.persistent = true; c.pil = p.i; }
    }
  }

  private spawnDragon(): Entity {
    const e = this.spawnMob('voidwyrm', END_X + 0.5, EXIT_Y + 40, 30.5);
    e.persistent = true; e.phase = 'circle'; e.pt = 0; e.ang = this.rng.next() * Math.PI * 2; e.taken = 0;
    const hp = this.endState.hp;
    if (hp !== undefined && hp > 0 && hp < e.maxHealth) e.health = hp;
    return e;
  }

  private burstCrystal(e: Entity): void {
    if (e.health <= 0) return;
    e.health = 0;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'death' });
    if (e.pil !== undefined && !this.endState.lost.includes(e.pil)) this.endState.lost.push(e.pil);
    for (const d of this.entities.values()) if (d.type === 'voidwyrm' && d.phase !== 'dying' && Math.hypot(d.x - e.x, d.y - e.y, d.z - e.z) < 32 && d.pil === e.id) { d.pil = undefined; this.hurtDragon(d, 10, null, true); }
    this.explode(e.x, e.y, e.z, 6, { noBlocks: isEnd(e.x) && Math.hypot(e.x - END_X, e.z) < 12, tame: true });
  }

  private dragonPart: DragonPart | null = null;

  private hurtDragon(e: Entity, dmg: number, by: string | null, head = false): void {
    const part = this.dragonPart;
    this.dragonPart = null;
    if (e.phase === 'dying' || e.health <= 0) return;
    if (!head && !part?.head) dmg = dmg / 4 + Math.min(dmg, 1);
    if (dmg < 0.01) return;
    if (e.hurt > 0 && dmg <= (e.lastHurt ?? 0)) return;
    const was = e.health;
    e.health -= e.hurt > 0 ? dmg - (e.lastHurt ?? 0) : dmg;
    e.lastHurt = dmg; e.hurt = 10;
    e.taken = (e.taken ?? 0) + (was - e.health);
    this.emit({ e: 'sound', s: 'mob.voidwyrm.hurt', x: e.x, y: e.y + 2, z: e.z, vol: 3 });
    if (e.phase === 'perch' && e.taken > 0.25 * e.maxHealth) { e.phase = 'takeoff'; e.pt = 0; }
    if (by) e.target = by;
    if (e.health <= 0) {
      e.health = 0.01; e.phase = 'dying'; e.pt = 0; e.vx = e.vy = e.vz = 0; e.flags |= 0x10000;
      e.attacker = by ?? e.attacker;
      this.emit({ e: 'sound', s: 'mob.voidwyrm.death', x: e.x, y: e.y, z: e.z, vol: 4 });
    }
  }

  private tickDragon(e: Entity): void {
    this.dragonPart = null;
    e.age++;
    if (e.hurt > 0) e.hurt--;
    const cx = END_X + 0.5, cz = 0.5;
    if (!isEnd(e.x)) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.phase === 'dying') {
      e.pt = (e.pt ?? 0) + 1;
      e.y += 0.1;
      if (e.pt % 4 === 0) this.emit({ e: 'particles', k: 'dragon', x: e.x + (this.rng.next() - 0.5) * 6, y: e.y + this.rng.next() * 4, z: e.z + (this.rng.next() - 0.5) * 6 });
      if (e.pt >= 200) this.dragonDeath(e);
      return;
    }
    let best: Entity | null = null, bd = 32;
    for (const c of this.entities.values()) if (c.type === 'riftcore') { const d = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); if (d < bd) { bd = d; best = c; } }
    e.pil = best ? best.id : undefined;
    if (best && e.age % 10 === 0 && e.health < e.maxHealth) e.health = Math.min(e.maxHealth, e.health + 1);
    const players = [...this.players.values()].filter((p) => !p.dead && p.mode === 'survival' && isEnd(p.x) && Math.hypot(p.x - cx, p.z - cz) < 200);
    const crystals = [...this.entities.values()].filter((c) => c.type === 'riftcore').length;
    e.pt = (e.pt ?? 0) + 1;
    let tx = e.gx ?? cx, ty = e.gy ?? EXIT_Y + 40, tz = e.gz ?? cz, speed = 18;
    const reach = (x: number, y: number, z: number, r: number) => Math.hypot(x - e.x, y - e.y, z - e.z) < r;
    switch (e.phase) {
      case 'circle': {
        const R = 46 + Math.sin((e.ang ?? 0) * 3) * 10;
        tx = cx + Math.cos(e.ang!) * R; tz = cz + Math.sin(e.ang!) * R; ty = EXIT_Y + 22 + Math.sin((e.ang ?? 0) * 2) * 8;
        if (reach(tx, ty, tz, 10)) {
          e.ang = (e.ang ?? 0) + 0.45;
          const roll = this.rng.next();
          if (roll < 1 / (crystals + 3)) { e.phase = 'approach'; e.pt = 0; }
          else if (players.length && roll > 0.78) { e.phase = 'strafe'; e.pt = 0; e.target = players[this.rng.int(players.length)].id; }
        }
        break;
      }
      case 'strafe': {
        const t = e.target ? this.players.get(e.target) : undefined;
        if (!t || t.dead || !isEnd(t.x) || e.pt > 300) { e.phase = 'circle'; break; }
        tx = t.x; ty = t.y + 14; tz = t.z;
        if (reach(t.x, t.y, t.z, 48) && e.pt % 30 === 0) this.dragonFireball(e, t);
        if (e.pt > 90 && reach(tx, ty, tz, 18)) { e.phase = 'circle'; e.pt = 0; }
        break;
      }
      case 'approach': {
        tx = cx; tz = cz; ty = EXIT_Y + 4.6; speed = 12;
        if (reach(tx, ty + 6, tz, 30)) { ty = EXIT_Y + 4.6; speed = 8; }
        if (reach(tx, ty, tz, 2.2)) { e.phase = 'perch'; e.pt = 0; e.taken = 0; e.x = cx; e.y = EXIT_Y + 4.6; e.z = cz; }
        if (e.pt > 600) { e.phase = 'circle'; e.pt = 0; }
        break;
      }
      case 'perch': {
        e.vx = e.vy = e.vz = 0; e.x = cx; e.y = EXIT_Y + 4.6; e.z = cz;
        let near: SimPlayer | null = null, nd = 40;
        for (const p of players) { const d = Math.hypot(p.x - cx, p.z - cz); if (d < nd) { nd = d; near = p; } }
        if (near) e.yaw = Math.atan2(-(near.x - cx), -(near.z - cz));
        if (near && e.pt % 50 === 25) {
          const dx = near.x - cx, dz = near.z - cz, l = Math.hypot(dx, dz) || 1;
          const bx = cx + (dx / l) * Math.min(8, l), bz = cz + (dz / l) * Math.min(8, l);
          this.addCloud(bx, EXIT_Y + 1, bz, 5, 200);
          this.emit({ e: 'sound', s: 'mob.voidwyrm.breath', x: cx, y: e.y, z: cz, vol: 3 });
        }
        if (e.pt > 260) { e.phase = 'takeoff'; e.pt = 0; }
        return this.dragonContact(e);
      }
      case 'takeoff': {
        tx = cx + Math.cos(e.ang ?? 0) * 30; tz = cz + Math.sin(e.ang ?? 0) * 30; ty = EXIT_Y + 30; speed = 14;
        if (reach(tx, ty, tz, 8) || e.pt > 200) { e.phase = 'circle'; e.pt = 0; }
        break;
      }
      default: e.phase = 'circle';
    }
    e.gx = tx; e.gy = ty; e.gz = tz;
    const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z, l = Math.hypot(dx, dy, dz) || 1;
    const want = Math.min(speed, l * 3);
    const k = 0.06;
    e.vx += ((dx / l) * want - e.vx) * k; e.vy += ((dy / l) * want - e.vy) * k; e.vz += ((dz / l) * want - e.vz) * k;
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    const hs = Math.hypot(e.vx, e.vz);
    if (hs > 0.5) e.yaw = Math.atan2(-e.vx, -e.vz);
    if (e.age % 2 === 0) this.dragonCrush(e);
    this.dragonContact(e);
  }

  private dragonContact(e: Entity): void {
    if (e.hurt > 0) return;
    const parts = dragonParts(e.x, e.y, e.z, e.yaw);
    const within = (pt: DragonPart, p: SimPlayer, gx: number, gy: number, down: number) => {
      const y0 = pt.y - gy - down, y1 = pt.y + pt.h + gy - down;
      return Math.abs(p.x - pt.x) < pt.hw + gx + 0.3 && Math.abs(p.z - pt.z) < pt.hw + gx + 0.3 && p.y + 1.8 > y0 && p.y < y1;
    };
    const sitting = e.phase === 'perch';
    const scale = (d: number) => difficultyDamage(d, this.difficulty);
    const body = parts.find((q) => q.n === 'body')!;
    for (const p of this.players.values()) {
      if (p.dead || p.mode !== 'survival' || (p.lastDragonHit ?? 0) > this.now - 500) continue;
      if (parts.some((q) => (q.n === 'head' || q.n === 'neck') && within(q, p, 1, 1, 0))) {
        p.lastDragonHit = this.now;
        this.damage(p, scale(10), 'voidwyrm', e.x, e.z, true, false, undefined, 1);
        continue;
      }
      if (parts.some((q) => q.n.startsWith('wing') && within(q, p, 4, 2, 2))) {
        const dx = p.x - body.x, dz = p.z - body.z, l = Math.max(0.32, Math.hypot(dx, dz));
        if (e.age % 5 === 0) this.emit({ e: 'knock', p, x: (dx / l) * Math.min(24, 80 / l), y: 4, z: (dz / l) * Math.min(24, 80 / l), set: true });
        if (!sitting) { p.lastDragonHit = this.now; this.damage(p, scale(5), 'voidwyrm', e.x, e.z, true, false, undefined, 0); }
      }
    }
  }

  private dragonCrush(e: Entity): void {
    if (this.game) return;
    let broke = false;
    for (const pt of dragonParts(e.x, e.y, e.z, e.yaw)) {
      if (pt.n === 'body' && e.phase === 'perch') continue;
      const x0 = Math.floor(pt.x - pt.hw), x1 = Math.floor(pt.x + pt.hw), z0 = Math.floor(pt.z - pt.hw), z1 = Math.floor(pt.z + pt.hw), y0 = Math.floor(pt.y), y1 = Math.floor(pt.y + pt.h);
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const v = this.get(x, y, z);
        if (!v || DRAGON_IMMUNE.has(blockId(v)) || getBlock(v).hardness < 0 || isFluid(v)) continue;
        this.setBlock(x, y, z, 0);
        broke = true;
      }
    }
    if (broke) this.emit({ e: 'sound', s: 'mob.voidwyrm.crush', x: e.x, y: e.y, z: e.z });
  }

  private dragonFireball(e: Entity, t: SimPlayer): void {
    const ox = e.x - Math.sin(e.yaw) * 4, oy = e.y + 1.5, oz = e.z - Math.cos(e.yaw) * 4;
    const dx = t.x - ox, dy = t.y + 1 - oy, dz = t.z - oz, l = Math.hypot(dx, dy, dz) || 1;
    const f: Entity = {
      id: this.allocId(), kind: 'fireball', type: 'dfire', x: ox, y: oy, z: oz, vx: (dx / l) * 14, vy: (dy / l) * 14, vz: (dz / l) * 14,
      hw: 0.5, h: 1, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 2, shooter: e.id,
    };
    this.entities.set(f.id, f);
    this.emit({ e: 'spawn', ent: f });
    this.emit({ e: 'sound', s: 'mob.voidwyrm.shoot', x: ox, y: oy, z: oz, vol: 3 });
  }

  private tickDragonFire(e: Entity): void {
    e.age++;
    if (e.age > 200) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1, step = sp * DT, dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    let hit = !!(wall && isSolid(wall.value));
    if (!hit) for (const p of this.players.values()) if (!p.dead && Math.abs(p.x - e.x) < 0.9 && Math.abs(p.z - e.z) < 0.9 && e.y > p.y - 0.5 && e.y < p.y + 2.2) { hit = true; break; }
    if (hit) {
      const hx = wall ? e.x + dx * wall.dist : e.x, hy = wall ? e.y + dy * wall.dist : e.y, hz = wall ? e.z + dz * wall.dist : e.z;
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'hit' });
      this.addCloud(hx, hy, hz, 3, 600, (7 - 3) / 600);
      return;
    }
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (e.age % 3 === 0) this.emit({ e: 'particles', k: 'breath', x: e.x, y: e.y, z: e.z });
  }

  private addCloud(x: number, y: number, z: number, r: number, t: number, grow = 0): void {
    if (this.clouds.length > 32) this.clouds.shift();
    this.clouds.push({ x, y, z, r, t, grow });
  }

  private tickClouds(): void {
    for (const c of this.clouds) {
      c.t--;
      c.r += c.grow ?? 0;
      if (this.tickCount % 6 === 0) this.emit({ e: 'particles', k: 'breath', x: c.x + (this.rng.next() - 0.5) * c.r * 2, y: c.y + 0.2, z: c.z + (this.rng.next() - 0.5) * c.r * 2 });
      if (this.tickCount % 20 !== 0) continue;
      for (const p of this.players.values()) if (!p.dead && p.mode === 'survival' && Math.hypot(p.x - c.x, p.z - c.z) < c.r && p.y > c.y - 1.5 && p.y < c.y + 2) this.damage(p, 6, 'breath', c.x, c.z, false, true);
      for (const m of [...this.entities.values()]) {
        if (m.kind !== 'mob' || m.health <= 0 || m.type === 'voidwyrm' || m.type === 'riftcore' || UNDEAD.has(m.type as MobType)) continue;
        if (Math.hypot(m.x - c.x, m.z - c.z) < c.r && m.y > c.y - 1.5 && m.y < c.y + 2) this.hurtMob(m, 6, null, 0, 0, 0);
      }
    }
    this.clouds = this.clouds.filter((c) => c.t > 0 && c.r > 0.4);
  }

  private bottleBreath(p: SimPlayer): boolean {
    const st = heldStack(p.inv);
    if (st?.id !== I.GLASS_BOTTLE) return false;
    const c = this.clouds.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 1.5 && Math.abs(p.y - q.y) < 3);
    if (!c) return false;
    c.r -= 0.5;
    if (p.mode !== 'creative') consumeHeld(p.inv);
    if (giveItem(p.inv, { id: I.DRAGON_BREATH, count: 1 }) > 0) this.invCtx(p).drop({ id: I.DRAGON_BREATH, count: 1 });
    this.emit({ e: 'inv', p });
    this.emit({ e: 'sound', s: 'bottle.fill_dragonbreath', x: p.x, y: p.y + 1, z: p.z });
    return true;
  }

  private dragonDeath(e: Entity): void {
    const st = this.endState;
    this.entities.delete(e.id);
    this.emit({ e: 'remove', id: e.id, why: 'death', by: e.attacker ?? undefined });
    this.emit({ e: 'boom', x: e.x, y: e.y, z: e.z, r: 6 });
    const first = st.kills === 0;
    st.kills++; st.alive = false; st.lastKill = Date.now(); st.warned = false; st.auto = false; st.hp = undefined;
    const near = [...this.players.values()].filter((p) => !p.dead && p.mode === 'survival' && isEnd(p.x) && Math.hypot(p.x - e.x, p.z - e.z) < 160);
    for (const p of near) this.giveXp(p, Math.floor((first ? 12000 : 500) / near.length));
    this.setExitPortal(true);
    if (first) this.setBlock(END_X, EXIT_Y + 4, 0, makeBlock(CB.DRAGON_EGG, 0));
    this.spawnGateway();
    this.clouds = [];
    const killer = e.attacker ? this.players.get(e.attacker) : undefined;
    this.say(killer ? `${killer.name} defeated the Ender Dragon!` : 'The Ender Dragon has been defeated!');
    this.emit({ e: 'title', text: 'The Ender Dragon falls', sub: 'The exit portal is open', to: undefined });
  }

  private setExitPortal(open: boolean): void {
    for (const [dx, dz] of exitPortalCells()) this.setBlock(END_X + dx, EXIT_Y, dz, open ? makeBlock(CB.END_PORTAL, 0) : 0);
    this.endState.exitOpen = open;
  }

  private gatewayOrder(): number[] {
    const r = new Rng(this.gen.seed ^ 0x6a7e);
    const o = Array.from({ length: 20 }, (_, i) => i);
    for (let i = 19; i > 0; i--) { const j = r.int(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    return o;
  }

  private spawnGateway(): void {
    const st = this.endState;
    if (st.gates.length >= 20) return;
    const i = this.gatewayOrder()[st.gates.length];
    st.gates.push(i);
    const g = gatewaySpot(i);
    const x = END_X + g.x;
    this.setBlock(x, g.y, g.z, makeBlock(CB.END_GATEWAY, 0));
    this.setBlock(x, g.y - 1, g.z, B.BEDROCK);
    this.setBlock(x, g.y + 1, g.z, B.BEDROCK);
    this.emit({ e: 'sound', s: 'portal.end_open', x, y: g.y, z: g.z });
  }

  private checkRespawnCrystals(): void {
    const found: Entity[] = [];
    for (const [dx, dz] of RIM) {
      for (const e of this.entities.values()) if (e.type === 'riftcore' && e.pil === undefined && Math.abs(e.x - (END_X + dx + 0.5)) < 0.6 && Math.abs(e.z - (dz + 0.5)) < 0.6 && Math.abs(e.y - (EXIT_Y + 1)) < 0.6) { found.push(e); break; }
    }
    if (found.length === 4) { this.endState.auto = false; this.beginSummon(); }
  }

  private beginSummon(): void {
    this.endState.summon = 0;
    this.say(this.endState.auto ? 'The Ender Dragon is returning to the End!' : 'The crystals sing. The Ender Dragon is being summoned!');
  }

  private tickSummon(anyone: boolean): void {
    const st = this.endState;
    const t = st.summon!;
    if (!anyone && t === 0) return;
    st.summon = t + 1;
    if (t % 10 === 0) for (const [dx, dz] of RIM) this.emit({ e: 'particles', k: 'portal', x: END_X + dx + 0.5, y: EXIT_Y + 2 + (t % 40) / 10, z: dz + 0.5 });
    if (t === 100) {
      for (const p of this.endPillarsWorld()) {
        if (!this.store.isLoaded(p.x, p.z)) continue;
        for (let dz = -p.r; dz <= p.r; dz++) for (let dx = -p.r; dx <= p.r; dx++) if (dx * dx + dz * dz <= p.r * p.r + 1) for (let y = p.h - 14; y < p.h; y++) if (!this.get(p.x + dx, y, p.z + dz)) this.setBlock(p.x + dx, y, p.z + dz, B.OBSIDIAN);
        this.setBlock(p.x, p.h, p.z, B.BEDROCK);
        for (let y = p.h + 1; y <= p.h + 4; y++) if (blockId(this.get(p.x, y, p.z)) !== B.IRON_BARS) this.setBlock(p.x, y, p.z, 0);
      }
      st.lost = [];
    }
    if (t === 200) {
      for (const e of [...this.entities.values()]) if (e.type === 'riftcore' && e.pil === undefined && isEnd(e.x) && Math.hypot(e.x - END_X - 0.5, e.z - 0.5) < 5) this.burstCrystal(e);
      this.setExitPortal(false);
      st.alive = true; st.summon = undefined; st.warned = false;
      this.spawnDragon();
      this.say('The Ender Dragon has returned!');
    }
  }

  private placeCrystal(p: SimPlayer, x: number, y: number, z: number, ny: number): boolean {
    const b = blockId(this.get(x, y, z));
    if (ny !== 1 || (b !== B.OBSIDIAN && b !== B.BEDROCK)) return false;
    if (this.get(x, y + 1, z) !== 0 || this.get(x, y + 2, z) !== 0) return true;
    for (const e of this.entities.values()) if (e.kind === 'mob' && Math.abs(e.x - x - 0.5) < 1 && Math.abs(e.z - z - 0.5) < 1 && Math.abs(e.y - y - 1) < 2) return true;
    const c = this.spawnMob('riftcore', x + 0.5, y + 1, z + 0.5);
    c.persistent = true;
    if (p.mode !== 'creative') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    if (!this.endState.alive && isEnd(x)) this.checkRespawnCrystals();
    return true;
  }

  private gatewayJump(p: SimPlayer): void {
    const lx = p.x - END_X, lz = p.z, d = Math.hypot(lx, lz) || 1;
    const eg = this.gen.endGen();
    let dest: { x: number; y: number; z: number } | null = null, gate: { x: number; y: number; z: number } | undefined;
    if (d < 400) {
      const ux = lx / d, uz = lz / d;
      for (let r = 1024; r < 1800 && !dest; r += 6) {
        const X = Math.round(ux * r), Z = Math.round(uz * r), top = eg.topAt(X, Z);
        if (top > 0) dest = { x: END_X + X, y: top + 1, z: Z };
      }
      dest ??= { x: END_X + Math.round(ux * 1030), y: 70, z: Math.round(uz * 1030) };
      gate = { x: dest.x + 3, y: dest.y + 6, z: dest.z };
    } else {
      let bi = -1, ba = Infinity;
      const a = Math.atan2(lz, lx);
      for (const i of this.endState.gates) { const g = gatewaySpot(i); const da = Math.abs(Math.atan2(Math.sin(Math.atan2(g.z, g.x) - a), Math.cos(Math.atan2(g.z, g.x) - a))); if (da < ba) { ba = da; bi = i; } }
      const g = bi >= 0 ? gatewaySpot(bi) : { x: 80, y: EXIT_Y, z: 0 };
      const X = Math.round(g.x * 0.8), Z = Math.round(g.z * 0.8);
      dest = { x: END_X + X, y: Math.max(eg.topAt(X, Z) + 1, 40), z: Z };
    }
    p.endTrip = { x: dest.x, y: dest.y, z: dest.z, t: 0, toEnd: false, gate };
    p.portalLock = true;
    this.emit({ e: 'sound', s: 'portal.gateway', x: p.x, y: p.y, z: p.z, to: p.id });
  }

  private attachFace(x: number, y: number, z: number): number {
    if (isSolid(this.get(x, y - 1, z))) return 3;
    for (let i = 0; i < 6; i++) { const [dx, dy, dz] = SIX[i]; if (isSolid(this.get(x + dx, y + dy, z + dz))) return i; }
    return -1;
  }

  private tickShulker(e: Entity): void {
    e.age++;
    e.vx = e.vy = e.vz = 0;
    if (e.hurt > 0) e.hurt--;
    if (e.attackCd! > 0) e.attackCd!--;
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    if (e.att === undefined) e.att = this.attachFace(bx, by, bz);
    if (e.age % 10 === 0) {
      const [dx, dy, dz] = e.att >= 0 ? SIX[e.att] : [0, -1, 0];
      if (!isSolid(this.get(bx + dx, by + dy, bz + dz))) { const f = this.attachFace(bx, by, bz); if (f >= 0) e.att = f; else this.shulkerTeleport(e); }
    }
    const t = this.difficulty !== 'peaceful' ? this.nearestPlayer(e, 16, true) : null;
    const sees = !!t && this.lineOfSight(e, t);
    if (sees) {
      e.target = t!.id;
      e.peekT = 0.5;
      e.bulletCd = (e.bulletCd ?? 20) - 1;
      if (e.bulletCd <= 0) { e.bulletCd = 20 + this.rng.int(10) * 10; this.shulkerBullet(e, t!); }
    } else {
      e.target = null;
      if (e.peekT && e.peekT > 0 && this.rng.chance(0.02)) e.peekT = 0;
      else if (!e.peekT && this.rng.chance(1 / 120)) e.peekT = 0.3 + this.rng.next() * 0.7;
    }
    const want = e.peekT ?? 0, cur = e.peek ?? 0;
    e.peek = Math.abs(want - cur) < 0.05 ? want : cur + Math.sign(want - cur) * 0.05;
    e.flags = (e.flags & ~0xf00) | (Math.round(e.peek * 15) << 8) | ((e.att ?? 3) << 12);
  }

  private shulkerBullet(e: Entity, t: SimPlayer): void {
    const b: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'bullet', x: e.x, y: e.y + 0.5, z: e.z, vx: 0, vy: 0, vz: 0, hw: 0.15, h: 0.3,
      onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, shooter: e.id, target: t.id, dmg: 4,
    };
    this.entities.set(b.id, b);
    this.emit({ e: 'spawn', ent: b });
    this.emit({ e: 'sound', s: 'shulker.shoot', x: e.x, y: e.y + 0.5, z: e.z });
  }

  private tickBullet(e: Entity): void {
    e.age++;
    const gone = () => { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'hit' }); this.emit({ e: 'particles', k: 'crit', x: e.x, y: e.y, z: e.z }); };
    if (e.age > 300) return gone();
    const t = e.target ? this.players.get(e.target) : undefined;
    if (t && !t.dead) {
      const dx = t.x - e.x, dy = t.y + 1 - e.y, dz = t.z - e.z, l = Math.hypot(dx, dy, dz) || 1;
      e.vx += ((dx / l) * 6 - e.vx) * 0.15; e.vy += ((dy / l) * 6 - e.vy) * 0.15; e.vz += ((dz / l) * 6 - e.vz) * 0.15;
    } else e.vy -= 0.4;
    const nx = e.x + e.vx * DT, ny = e.y + e.vy * DT, nz = e.z + e.vz * DT;
    if (isSolid(this.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) return gone();
    e.x = nx; e.y = ny; e.z = nz;
    for (const p of this.players.values()) {
      if (p.dead || p.mode !== 'survival') continue;
      if (Math.abs(p.x - e.x) < 0.5 && Math.abs(p.z - e.z) < 0.5 && e.y > p.y - 0.1 && e.y < p.y + 1.9) {
        this.damage(p, 4, 'shellward', e.x, e.z, true, false);
        this.levitate(p, 200);
        return gone();
      }
    }
    for (const m of this.entities.values()) {
      if (m.kind !== 'mob' || m.id === e.shooter || m.health <= 0) continue;
      if (Math.abs(m.x - e.x) < m.hw + 0.15 && Math.abs(m.z - e.z) < m.hw + 0.15 && e.y > m.y && e.y < m.y + m.h) {
        if (m.type === 'shellward') this.shulkerBulletHit(m);
        else { this.hurtMob(m, 4, null, 0, 0); if (m.health > 0) m.vy = 8; }
        return gone();
      }
    }
  }

  private shulkerBulletHit(m: Entity): void {
    const ox = m.x, oy = m.y, oz = m.z, open = (m.peek ?? 0) >= 0.3;
    this.hurtMob(m, 4, null, 0, 0);
    if (!open || m.health <= 0 || !this.entities.has(m.id)) return;
    if (!this.shulkerTeleport(m)) return;
    let count = 0;
    for (const o of this.entities.values()) if (o.type === 'shellward' && Math.abs(o.x - ox) < 8.5 && Math.abs(o.y - oy) < 8.5 && Math.abs(o.z - oz) < 8.5) count++;
    if (this.rng.next() < (count - 1) / 5) return;
    const c = this.spawnMob('shellward', ox, oy, oz);
    c.persistent = true;
    this.emit({ e: 'sound', s: 'shulker.duplicate', x: ox, y: oy + 0.5, z: oz });
  }

  shulkerTeleport(e: Entity): boolean {
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    for (let i = 0; i < 5; i++) {
      const x = bx + this.rng.int(17) - 8, y = by + this.rng.int(17) - 8, z = bz + this.rng.int(17) - 8;
      if (y < 1 || y >= WORLD_HEIGHT - 1 || !this.store.isLoaded(x, z) || this.get(x, y, z) !== 0) continue;
      const f = this.attachFace(x, y, z);
      if (f < 0) continue;
      let blocked = false;
      for (const o of this.entities.values()) if (o !== e && o.kind === 'mob' && Math.abs(o.x - x - 0.5) < o.hw + 0.5 && Math.abs(o.z - z - 0.5) < o.hw + 0.5 && o.y < y + 1 && o.y + o.h > y) { blocked = true; break; }
      if (blocked) continue;
      this.emit({ e: 'particles', k: 'portal', x: e.x, y: e.y + 0.5, z: e.z });
      e.x = x + 0.5; e.y = y; e.z = z + 0.5; e.att = f; e.peek = 0; e.peekT = 0;
      this.emit({ e: 'sound', s: 'shulker.teleport', x: e.x, y: e.y + 0.5, z: e.z });
      return true;
    }
    return false;
  }

  private useFirework(p: SimPlayer, at: [number, number, number] | null): boolean {
    if (p.dead || this.now - (p.rocketAt ?? -1e9) < 400) return false;
    const st = heldStack(p.inv);
    if (!st || st.id !== I.FIREWORK_ROCKET) return false;
    p.rocketAt = this.now;
    if (p.mode !== 'creative') { consumeHeld(p.inv); this.emit({ e: 'inv', p }); }
    if (!at && p.flags & MF.GLIDE) { this.emit({ e: 'sound', s: 'firework.launch', x: p.x, y: p.y, z: p.z }); this.emit({ e: 'particles', k: 'firework', x: p.x, y: p.y, z: p.z }); return true; }
    const [x, y, z] = at ?? [p.x - Math.sin(p.yaw) * 1.5, p.y + 1.5, p.z - Math.cos(p.yaw) * 1.5];
    this.emit({ e: 'sound', s: 'firework.launch', x, y, z });
    this.fireworkShows.push({ x, y: y + 10 + this.rng.int(4), z, t: this.tickCount + 22 });
    return true;
  }

  fireworkShows: { x: number; y: number; z: number; t: number }[] = [];

  levitate(p: SimPlayer, ticks: number): void {
    p.levT = this.tickCount + ticks;
    this.emit({ e: 'effect', p, k: 'levitation', t: ticks });
  }

  private tickFireball(e: Entity): void {
    if (e.age > 200) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    const sp = Math.hypot(e.vx, e.vy, e.vz) || 1;
    const step = sp * DT;
    const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp;
    let hit = false;
    const wall = raycast(this.store, e.x, e.y, e.z, dx, dy, dz, step);
    if (wall && isSolid(wall.value)) hit = true;
    const small = (e.flags & 1) !== 0;
    if (!hit) for (const p of this.players.values()) {
      if (p.dead) continue;
      const r = small ? 0.5 : 0.9;
      if (Math.abs(p.x - e.x) < r && Math.abs(p.z - e.z) < r && e.y > p.y - (small ? 0.2 : 0.5) && e.y < p.y + (small ? 1.9 : 2.2)) {
        hit = true;
        if (small) { this.damage(p, difficultyDamage(5, this.difficulty), 'small_fireball', e.x, e.z); if (p.mode === 'survival' && !p.dead) p.fireT = Math.max(p.fireT, 100); }
        else this.damage(p, difficultyDamage(6, this.difficulty), 'fireball', e.x, e.z);
        break;
      }
    }
    if (!hit) for (const m of this.entities.values()) {
      if (m.kind !== 'mob' || m.id === e.shooter || m.health <= 0) continue;
      if (small && MOBS[m.type as MobType]?.fireImmune) continue;
      if (Math.abs(m.x - e.x) < m.hw + 0.5 && Math.abs(m.z - e.z) < m.hw + 0.5 && e.y > m.y - 0.5 && e.y < m.y + m.h + 0.5) { hit = true; if (small) { this.hurtMob(m, 5, null, dx, dz); m.fire = 100; } else this.hurtMob(m, m.type === 'wailer' && e.shooterP ? 1000 : 6, e.shooterP ?? null, dx, dz); break; }
    }
    if (hit && small) {
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'hit' });
      if (wall && !this.game) {
        const fx = wall.x + wall.nx, fy = wall.y + wall.ny, fz = wall.z + wall.nz;
        if (this.get(fx, fy, fz) === 0 && isSolid(this.get(fx, fy - 1, fz))) this.setBlock(fx, fy, fz, B.FIRE);
      }
      this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y, z: e.z });
      return;
    }
    if (hit) {
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'hit' });
      this.explode(e.x, e.y, e.z, 1, { fire: true });
      return;
    }
    e.x += e.vx * DT; e.y += e.vy * DT; e.z += e.vz * DT;
    if (e.age % 4 === 0) this.emit({ e: 'particles', k: 'smoke', x: e.x, y: e.y, z: e.z });
  }

  private tickCube(e: Entity, def: MobDef, med: { lava: boolean; water: boolean }): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.attackCd! > 0) e.attackCd!--;
    const n = e.size ?? 1;
    let target = e.target ? this.players.get(e.target) : undefined;
    if (target && (target.dead || target.mode !== 'survival' || Math.hypot(target.x - e.x, target.z - e.z) > 24)) { target = undefined; e.target = null; }
    if (!target && e.age % 10 === 0 && this.difficulty !== 'peaceful') { const near = this.nearestPlayer(e, 16, true); if (near) { e.target = near.id; target = near; } }
    let flags = 0;
    if (target) { e.yaw = Math.atan2(-(target.x - e.x), -(target.z - e.z)); flags |= 16; }
    if (e.onGround) {
      e.vx *= 0.5; e.vz *= 0.5;
      e.wanderT = (e.wanderT ?? 0) - 1;
      if (e.wanderT! <= 0) {
        e.wanderT = target ? 10 + this.rng.int(10) : 20 + this.rng.int(40);
        if (!target) e.yaw += (this.rng.next() - 0.5) * 1.5;
        const sp = def.speed * (target ? 1.4 : 0.8) * (0.8 + n * 0.1);
        e.vx = -Math.sin(e.yaw) * sp; e.vz = -Math.cos(e.yaw) * sp;
        e.vy = 7 + n * 0.8 + (target ? 2 : 0);
        this.emit({ e: 'sound', s: 'mob.emberslime.jump', x: e.x, y: e.y, z: e.z });
      }
    }
    if (med.lava) e.vy = Math.min(e.vy + 30 * DT, 4); else e.vy = Math.max(e.vy - 28 * DT, -40);
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (target && e.attackCd! <= 0 && Math.abs(target.x - e.x) < e.hw + 0.4 && Math.abs(target.z - e.z) < e.hw + 0.4 && target.y < e.y + e.h && target.y + 1.8 > e.y) {
      e.attackCd = 20;
      flags |= 4;
      this.hitBy = { mob: e, breach: 0 };
      this.damage(target, difficultyDamage([0, 3, 4, 0, 6][n], this.difficulty), e.type, e.x, e.z);
      this.hitBy = null;
    }
    if (!e.onGround) flags |= 4096;
    if (e.hurt > 0) flags |= 1;
    flags |= (n === 4 ? 2 : n === 2 ? 1 : 0) << 13;
    e.flags = flags;
  }

  private tickSulfurCube(e: Entity, med: { lava: boolean; water: boolean }): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (e.absorbCd) e.absorbCd--;
    let big = (e.size ?? 2) > 1;
    if (!big) {
      e.grow = (e.grow ?? 0) + 1;
      if (e.grow >= CUBE_GROW_TICKS) { e.grow = 0; this.sizeSulfur(e, 2); big = true; this.emit({ e: 'sound', s: 'mob.sulfur_cube.grow', x: e.x, y: e.y, z: e.z }); }
    }
    let flags = big ? 1 << 13 : 0;
    const arch = e.cube ? archetypeOf(e.cube) : null;
    if (arch) {
      e.fire = 0;
      if (arch.boom) {
        if (!e.fuse && (med.lava || blockId(this.get(Math.floor(e.x), Math.floor(e.y + 0.2), Math.floor(e.z))) === B.FIRE)) e.fuse = CUBE_FUSE;
        if (e.fuse) {
          e.fuse--;
          if ((e.fuse >> 2) & 1) flags |= 64;
          if (e.fuse <= 0) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); this.explode(e.x, e.y + e.h / 2, e.z, 4); return; }
        }
      }
      if (med.water) { if (arch.floats) e.vy = Math.min(e.vy + 34 * DT, 3); else e.vy = Math.max(e.vy - 8 * DT, -3); e.vx *= 0.92; e.vz *= 0.92; }
      else e.vy = Math.max(e.vy - (28 / (1 + arch.drag * 2)) * DT, -40);
      const pvx = e.vx, pvy = e.vy, pvz = e.vz;
      moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
      if (e.vx === 0 && Math.abs(pvx) > 0.5) e.vx = -pvx * arch.bounce;
      if (e.vz === 0 && Math.abs(pvz) > 0.5) e.vz = -pvz * arch.bounce;
      if (e.hitCeil && pvy > 0) e.vy = -pvy * arch.bounce;
      if (e.onGround && pvy < -2.5 && arch.bounce > 0) {
        e.vy = -pvy * arch.bounce;
        if (e.vy < 1.5) e.vy = 0; else { e.onGround = false; this.emit({ e: 'sound', s: 'mob.sulfur_cube.bounce', x: e.x, y: e.y, z: e.z, vol: Math.min(1, -pvy / 14) }); }
      }
      const f = e.onGround ? Math.max(0, 1 - arch.friction * 0.22) : 1 - Math.min(0.3, arch.drag * 0.04);
      e.vx *= f; e.vz *= f;
      if (Math.abs(e.vx) < 0.03) e.vx = 0;
      if (Math.abs(e.vz) < 0.03) e.vz = 0;
      if (arch.hot && e.age % 10 === 0) {
        for (const p of this.players.values()) {
          if (p.dead || p.mode !== 'survival') continue;
          if (Math.abs(p.x - e.x) < e.hw + 0.4 && Math.abs(p.z - e.z) < e.hw + 0.4 && p.y < e.y + e.h + 0.1 && p.y + 1.8 > e.y - 0.1) this.damage(p, 2, 'sulfurCubeHot', e.x, e.z, false);
        }
        for (const o of [...this.entities.values()]) if (o !== e && o.kind === 'mob' && !MOBS[o.type as MobType]?.fireImmune && Math.abs(o.x - e.x) < e.hw + o.hw && Math.abs(o.z - e.z) < e.hw + o.hw && o.y < e.y + e.h && o.y + o.h > e.y) this.hurtMob(o, 2, null, 0, 0);
      }
    } else {
      if (med.lava) { e.fire = 100; if (e.age % 10 === 0) { this.hurtMob(e, 4, null, 0, 0); if (!this.entities.has(e.id)) return; } }
      if (e.fire > 0) { e.fire--; if (e.fire % 20 === 0) { this.hurtMob(e, 1, null, 0, 0); if (!this.entities.has(e.id)) return; } }
      let goal: { x: number; z: number } | null = null;
      if (big && !e.absorbCd && e.age % 10 === 0) {
        let best = 64;
        for (const p of this.players.values()) {
          if (p.dead) continue;
          const st = heldStack(p.inv), d2 = (p.x - e.x) ** 2 + (p.z - e.z) ** 2;
          if (st && archetypeOf(st.id) && d2 < best && Math.abs(p.y - e.y) < 4) { best = d2; goal = { x: p.x, z: p.z }; }
        }
        if (!goal) for (const o of this.entities.values()) {
          if (o.kind !== 'item' || !o.item || !archetypeOf(o.item.id)) continue;
          const d2 = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
          if (d2 < 36 && d2 < best && Math.abs(o.y - e.y) < 3) { best = d2; goal = { x: o.x, z: o.z }; }
        }
        if (goal) { e.gx = goal.x; e.gz = goal.z; e.pt = e.age + 40; }
      }
      if (e.pt !== undefined && e.age > e.pt) { e.gx = undefined; e.gz = undefined; e.pt = undefined; }
      if (e.onGround) {
        e.vx *= 0.5; e.vz *= 0.5;
        e.wanderT = (e.wanderT ?? 0) - 1;
        const chase = e.gx !== undefined && Math.hypot(e.gx - e.x, e.gz! - e.z) > 1.6;
        if (e.wanderT! <= 0 || (chase && e.wanderT! > 12)) {
          e.wanderT = chase ? 8 + this.rng.int(8) : 30 + this.rng.int(60);
          if (chase) e.yaw = Math.atan2(-(e.gx! - e.x), -(e.gz! - e.z)); else e.yaw += (this.rng.next() - 0.5) * 2;
          const sp = MOBS.sulfur_cube.speed * (big ? 1 : 1.2) * (chase ? 1.4 : 0.8);
          e.vx = -Math.sin(e.yaw) * sp; e.vz = -Math.cos(e.yaw) * sp;
          e.vy = big ? 6.5 : 5.5;
          this.emit({ e: 'sound', s: 'mob.sulfur_cube.jump', x: e.x, y: e.y, z: e.z, vol: big ? 0.5 : 0.35 });
        }
      }
      if (med.water) e.vy = Math.min(e.vy + 34 * DT, 2.5); else e.vy = Math.max(e.vy - 28 * DT, -40);
      moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
      if (big && !e.absorbCd) {
        for (const o of this.entities.values()) {
          if (o.kind !== 'item' || !o.item || (o.pickupDelay ?? 0) > 0 || !archetypeOf(o.item.id)) continue;
          if (Math.abs(o.x - e.x) > e.hw + 0.3 || Math.abs(o.z - e.z) > e.hw + 0.3 || o.y < e.y - 0.3 || o.y > e.y + e.h) continue;
          this.absorbInto(e, o.item.id);
          o.item.count--;
          if (o.item.count <= 0) { this.entities.delete(o.id); this.emit({ e: 'remove', id: o.id, why: 'pickup' }); }
          break;
        }
      }
    }
    if (!e.onGround) flags |= 4096;
    if (e.hurt > 0) flags |= 1;
    e.flags = flags;
  }

  private absorbInto(e: Entity, id: number): void {
    if (e.cube) this.spawnItem(e.x, e.y + e.h + 0.2, e.z, { id: e.cube, count: 1 });
    e.cube = id; e.vx = e.vz = 0; e.gx = undefined; e.gz = undefined; e.persistent = true;
    this.emit({ e: 'sound', s: 'mob.sulfur_cube.absorb', x: e.x, y: e.y + 0.5, z: e.z });
  }

  private useSulfurCube(p: SimPlayer, e: Entity): boolean {
    const held = heldStack(p.inv);
    const big = (e.size ?? 2) > 1;
    const survival = p.mode === 'survival';
    const take = () => { if (survival && held) { held.count--; if (held.count <= 0) p.inv.slots[p.inv.selected] = null; this.emit({ e: 'inv', p }); } };
    if (held?.id === I.SHEARS && e.cube && !e.fuse) {
      this.spawnItem(e.x, e.y + e.h, e.z, { id: e.cube, count: 1 });
      e.cube = undefined; e.absorbCd = 100;
      if (survival) { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
      this.emit({ e: 'sound', s: 'mob.sulfur_cube.eject', x: e.x, y: e.y + 0.5, z: e.z });
      return true;
    }
    if (held?.id === I.BUCKET && big && !e.fuse) {
      this.entities.delete(e.id);
      this.emit({ e: 'remove', id: e.id, why: 'pickup' });
      const st: ItemStack = { id: I.SULFUR_CUBE_BUCKET, count: 1, ...(e.cube ? { cb: e.cube } : {}), ...(e.cname ? { nm: e.cname } : {}) };
      if (held.count <= 1) p.inv.slots[p.inv.selected] = st;
      else { held.count--; if (giveItem(p.inv, st) > 0) this.invCtx(p).drop(st); }
      this.emit({ e: 'inv', p });
      this.emit({ e: 'sound', s: 'bucket.fill', x: e.x, y: e.y, z: e.z });
      return true;
    }
    if (held?.id === I.FLINT_AND_STEEL && e.cube === B.TNT && !e.fuse) {
      e.fuse = CUBE_FUSE;
      if (survival) { damageHeld(p.inv, 1); this.emit({ e: 'inv', p }); }
      this.emit({ e: 'sound', s: 'fire.ignite', x: e.x, y: e.y + 0.5, z: e.z });
      return true;
    }
    if (held && !big && held.id === SU.SULFUR) {
      e.grow = (e.grow ?? 0) + CUBE_GROW_TICKS / 4;
      take();
      this.emit({ e: 'sound', s: 'mob.sulfur_cube.eat', x: e.x, y: e.y + 0.3, z: e.z });
      this.emit({ e: 'particles', k: 'heart', x: e.x, y: e.y + e.h + 0.2, z: e.z });
      return true;
    }
    if (held && big && !e.fuse && !e.absorbCd && archetypeOf(held.id) && held.id !== e.cube) {
      this.absorbInto(e, held.id);
      take();
      return true;
    }
    return false;
  }

  private releaseCube(p: SimPlayer, x: number, y: number, z: number, nx: number, ny: number, nz: number, stack: ItemStack, v: number): boolean {
    let tx = x, ty = y, tz = z;
    if (!isReplaceable(v)) { tx += nx; ty += ny; tz += nz; }
    if (!this.inReach(p, tx, ty, tz) || this.crucible.locked(p, tx, ty, tz)) return false;
    if (!isReplaceable(this.get(tx, ty, tz))) return false;
    const e = this.spawnMob('sulfur_cube', tx + 0.5, ty, tz + 0.5, 2);
    e.persistent = true;
    if (stack.cb && archetypeOf(stack.cb)) e.cube = stack.cb;
    if (stack.nm) { e.cname = stack.nm.slice(0, 32); this.emit({ e: 'mobname', id: e.id, name: e.cname }); }
    this.emit({ e: 'sound', s: 'bucket.empty', x: tx, y: ty, z: tz });
    if (p.mode === 'survival') { p.inv.slots[p.inv.selected] = { id: I.BUCKET, count: 1 }; this.emit({ e: 'inv', p }); }
    return true;
  }

  private tickBlaze(e: Entity, def: MobDef, med: { lava: boolean; water: boolean }): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (med.water && e.age % 10 === 0) { this.hurtMob(e, 1, null, 0, 0); if (!this.entities.has(e.id)) return; }
    if (e.attackCd! > 0) e.attackCd!--;
    let target = e.target ? this.players.get(e.target) : undefined;
    if (target && (target.dead || target.mode !== 'survival' || Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z) > 48)) { target = undefined; e.target = null; }
    if (!target && e.age % 10 === 0 && this.difficulty !== 'peaceful') {
      const near = this.nearestPlayer(e, 24, true);
      if (near && this.lineOfSight(e, near)) { e.target = near.id; target = near; }
    }
    let flags = 0, wx = 0, wz = 0, wy = -2.28;
    if (target && this.difficulty !== 'peaceful') {
      flags |= 16;
      const dx = target.x - e.x, dz = target.z - e.z, dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(-dx, -dz);
      if (e.age % 5 === 0 || e.los === undefined) e.los = this.lineOfSight(e, target);
      if (e.y < target.y + 1.6 + (e.id % 3) * 0.5) wy = 2.4;
      if (dist < 2 && Math.abs(target.y - e.y) < 2.5) {
        wx = (dx / dist) * def.speed; wz = (dz / dist) * def.speed;
        if (e.attackCd! <= 0) {
          e.attackCd = 20; flags |= 4;
          this.hitBy = { mob: e, breach: 0 };
          this.damage(target, difficultyDamage(def.damage, this.difficulty), e.type, e.x, e.z);
          this.hitBy = null;
        }
      } else if (!e.los || dist > 12) { wx = (dx / dist) * def.speed; wz = (dz / dist) * def.speed; }
      else if (dist < 5) { wx = -(dx / dist) * def.speed * 0.5; wz = -(dz / dist) * def.speed * 0.5; }
      if (e.los && dist < 24) {
        e.charge = (e.charge ?? 0) + 1;
        const c = e.charge;
        if (c === 1) this.emit({ e: 'sound', s: 'mob.flarewisp.warn', x: e.x, y: e.y + 1, z: e.z });
        if (c > 60 && c <= 72 && (c - 60) % 6 === 0 || c === 61) {
          const ox = e.x, oy = e.y + 1.3, oz = e.z;
          const spread = Math.sqrt(Math.hypot(target.x - ox, target.z - oz)) * 0.25;
          const tx = target.x - ox + (this.rng.next() - 0.5) * spread, ty = target.y + 1 - oy, tz = target.z - oz + (this.rng.next() - 0.5) * spread;
          const tl = Math.hypot(tx, ty, tz) || 1, sp = 14;
          const f: Entity = { id: this.allocId(), kind: 'fireball', type: 'fireball', x: ox - Math.sin(e.yaw) * 0.6, y: oy, z: oz - Math.cos(e.yaw) * 0.6, vx: (tx / tl) * sp, vy: (ty / tl) * sp, vz: (tz / tl) * sp, hw: 0.2, h: 0.4, onGround: false, hitH: false, hitCeil: false, yaw: e.yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 1, shooter: e.id };
          this.entities.set(f.id, f);
          this.emit({ e: 'spawn', ent: f });
          this.emit({ e: 'sound', s: 'mob.flarewisp.shoot', x: ox, y: oy, z: oz });
        }
        if (c > 72) e.charge = -100;
      } else if ((e.charge ?? 0) > 0) e.charge = 0;
      if ((e.charge ?? 0) > 0) flags |= 2;
    } else {
      if (--e.wanderT! <= 0) { e.wanderT = 40 + this.rng.int(80); e.yaw += (this.rng.next() - 0.5) * 2.5; e.panic = this.rng.chance(0.5) ? 1 : 0; }
      if (e.panic) { wx = -Math.sin(e.yaw) * def.speed * 0.4; wz = -Math.cos(e.yaw) * def.speed * 0.4; }
      let ground = 0;
      for (let k = 1; k <= 3 && !ground; k++) if (isSolid(this.get(Math.floor(e.x), Math.floor(e.y) - k, Math.floor(e.z)))) ground = k;
      wy = ground && ground < 2 ? 1.2 : -1.2;
      if ((e.charge ?? 0) > 0) e.charge = 0;
    }
    if ((e.charge ?? 0) < 0) e.charge!++;
    e.vx += (wx - e.vx) * 0.12; e.vz += (wz - e.vz) * 0.12;
    e.vy += (wy - e.vy) * 0.12;
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (e.hitH && (wx || wz)) e.vy = 3;
    if (e.hurt > 0) flags |= 1;
    e.flags = flags;
    if (e.age % 160 === 0 && this.rng.chance(0.5)) this.emit({ e: 'sound', s: 'mob.flarewisp.ambient', x: e.x, y: e.y + 1, z: e.z });
    if (e.age % 6 === 0) this.emit({ e: 'particles', k: 'smoke', x: e.x + (this.rng.next() - 0.5) * 0.6, y: e.y + 0.6 + this.rng.next(), z: e.z + (this.rng.next() - 0.5) * 0.6 });
  }

  private tickBreeze(e: Entity, def: MobDef, med: { lava: boolean; water: boolean }): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    if (med.lava) { e.fire = 100; if (e.age % 10 === 0) { this.hurtMob(e, 4, null, 0, 0); if (!this.entities.has(e.id)) return; } }
    if (e.fire > 0) { e.fire--; if (e.fire % 20 === 0) { this.hurtMob(e, 1, null, 0, 0); if (!this.entities.has(e.id)) return; } }
    if (e.attackCd! > 0) e.attackCd!--;
    let target = e.target ? this.players.get(e.target) : undefined;
    if (target && (target.dead || target.mode !== 'survival' || dimOf(target.x) !== dimOf(e.x) || Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z) > 24)) { target = undefined; e.target = null; }
    if (!target && e.age % 10 === 0 && this.difficulty !== 'peaceful') {
      const near = this.nearestPlayer(e, 16, true);
      if (near && this.lineOfSight(e, near)) { e.target = near.id; target = near; }
    }
    let flags = 0;
    const grounded = e.onGround;
    if (grounded) { e.vx *= 0.6; e.vz *= 0.6; } else { e.vx *= 0.98; e.vz *= 0.98; }
    if (target && this.difficulty !== 'peaceful') {
      flags |= 16;
      const dx = target.x - e.x, dz = target.z - e.z, dist = Math.hypot(dx, dz) || 1;
      e.yaw = Math.atan2(-dx, -dz);
      if (e.age % 5 === 0 || e.los === undefined) e.los = this.lineOfSight(e, target);
      if (grounded && e.attackCd! <= 0 && (dist < 4 || !e.los || this.rng.chance(1 / 50)) && (e.charge ?? 0) <= 0) {
        let ang: number;
        if (dist < 4) ang = Math.atan2(-dx, -dz) + Math.PI + (this.rng.next() - 0.5) * 1.4;
        else if (!e.los) ang = Math.atan2(-dx, -dz) + (this.rng.next() - 0.5) * 2.4;
        else ang = Math.atan2(-dx, -dz) + (this.rng.chance(0.5) ? 1 : -1) * (0.9 + this.rng.next() * 0.8);
        const hs = 3.5 + this.rng.next() * 2.5;
        e.vx = -Math.sin(ang) * hs; e.vz = -Math.cos(ang) * hs; e.vy = 11 + this.rng.next() * 4;
        e.attackCd = 30 + this.rng.int(30);
        this.emit({ e: 'sound', s: 'mob.breeze.jump', x: e.x, y: e.y, z: e.z });
      } else if (e.los && dist < 16 && Math.abs(target.y - e.y) < 12) {
        e.charge = (e.charge ?? 0) + 1;
        if (e.charge === 1) this.emit({ e: 'sound', s: 'mob.breeze.inhale', x: e.x, y: e.y + 1, z: e.z });
        if (e.charge === 20) {
          const ox = e.x - Math.sin(e.yaw) * 0.5, oy = e.y + 1.1, oz = e.z - Math.cos(e.yaw) * 0.5;
          const tx = target.x - ox + (this.rng.next() - 0.5) * 0.6, ty = target.y + 0.5 - oy, tz = target.z - oz + (this.rng.next() - 0.5) * 0.6;
          this.launchWind(ox, oy, oz, tx, ty, tz, BREEZE_WIND_SPEED, { mob: e.id });
          this.emit({ e: 'sound', s: 'mob.breeze.shoot', x: ox, y: oy, z: oz });
          e.charge = -(30 + this.rng.int(30));
        }
      } else if ((e.charge ?? 0) > 0) e.charge = 0;
      if ((e.charge ?? 0) > 0) flags |= 2;
    } else {
      if ((e.charge ?? 0) > 0) e.charge = 0;
      if (--e.wanderT! <= 0) {
        e.wanderT = 60 + this.rng.int(140);
        if (grounded && this.rng.chance(0.6)) {
          e.yaw += (this.rng.next() - 0.5) * 3;
          e.vx = -Math.sin(e.yaw) * 2.5; e.vz = -Math.cos(e.yaw) * 2.5; e.vy = 8 + this.rng.next() * 3;
          this.emit({ e: 'sound', s: 'mob.breeze.jump', x: e.x, y: e.y, z: e.z });
        }
      }
    }
    if ((e.charge ?? 0) < 0) e.charge!++;
    e.vy = med.water ? Math.min(e.vy + 20 * DT, 2) : Math.max(e.vy - 28 * DT, -30);
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (!e.onGround) flags |= 8;
    if (e.hurt > 0) flags |= 1;
    e.flags = flags;
    if (e.age % 140 === 0 && this.rng.chance(0.5)) this.emit({ e: 'sound', s: 'mob.breeze.idle', x: e.x, y: e.y + 1, z: e.z });
  }

  private deflectByBreeze(a: Entity, dx: number, dy: number, dz: number): void {
    const ang = Math.atan2(dx, dz) + Math.PI + (this.rng.next() - 0.5) * 1.6;
    const sp = Math.hypot(a.vx, a.vy, a.vz) * 0.6, h = Math.sqrt(Math.max(0, 1 - dy * dy * 0.25));
    a.vx = Math.sin(ang) * sp * h; a.vz = Math.cos(ang) * sp * h; a.vy = Math.abs(a.vy) * 0.3 + 2;
    a.shooterP = undefined; a.dmg = 2;
    this.emit({ e: 'sound', s: 'mob.breeze.deflect', x: a.x, y: a.y, z: a.z });
  }

  private tickStrider(e: Entity, def: MobDef, med: { lava: boolean; water: boolean }): void {
    if (e.y < -16) { this.entities.delete(e.id); this.emit({ e: 'remove', id: e.id, why: 'despawn' }); return; }
    let flags = 0;
    const below = blockId(this.get(Math.floor(e.x), Math.floor(e.y - 0.05), Math.floor(e.z)));
    const onLava = med.lava || below === B.LAVA;
    if (--e.wanderT! <= 0) { e.wanderT = 60 + this.rng.int(120); e.yaw += (this.rng.next() - 0.5) * 2.4; e.panic = this.rng.chance(0.75) ? 1 : 0; }
    const sp = e.panic ? def.speed : 0;
    let wx = -Math.sin(e.yaw) * sp, wz = -Math.cos(e.yaw) * sp;
    const rider = e.rider ? this.players.get(e.rider) : undefined;
    if (e.rider && (!rider || rider.dead || rider.riding !== e.id)) e.rider = undefined;
    if (rider) {
      e.panic = 0;
      if (heldStack(rider.inv)?.id === I.FUNGUS_STICK || (rider.inv.off[0]?.id === I.FUNGUS_STICK)) {
        const boost = (e.boost ?? 0) > 0 ? 1.8 : 1;
        const rs = (onLava ? 3.4 : 1.6) * boost * (onLava ? 1 : 0.8);
        e.yaw = rider.yaw;
        wx = -Math.sin(rider.yaw) * rs; wz = -Math.cos(rider.yaw) * rs;
      } else { wx = 0; wz = 0; }
    }
    if ((e.boost ?? 0) > 0) e.boost!--;
    if (onLava && !rider) {
      const ax = Math.floor(e.x + wx * 0.6), az = Math.floor(e.z + wz * 0.6), ay = Math.floor(e.y - 0.5);
      const ahead = blockId(this.get(ax, ay, az));
      if (ahead !== B.LAVA && !isSolid(this.get(ax, ay, az)) && !isSolid(this.get(ax, ay + 1, az))) { e.yaw += Math.PI * 0.7; wx = 0; wz = 0; }
    }
    e.vx += (wx - e.vx) * 0.3; e.vz += (wz - e.vz) * 0.3;
    if (med.lava) {
      const surf = Math.floor(e.y) + 1;
      e.vy = blockId(this.get(Math.floor(e.x), surf, Math.floor(e.z))) === B.LAVA ? 3 : Math.max(0, (surf - e.y) * 6);
      if (e.y > surf - 0.02 && e.vy <= 0) { e.vy = 0; e.y = Math.max(e.y, surf); }
    } else if (below === B.LAVA) e.vy = 0;
    else e.vy = Math.max(e.vy - 28 * DT, -40);
    if (e.hitH && e.onGround) e.vy = 8.2;
    moveBody(e, e.vx * DT, e.vy * DT, e.vz * DT, this.store);
    if (below === B.LAVA && e.y - Math.floor(e.y) < 0.05) { e.onGround = true; }
    if (!rider && Math.hypot(e.vx, e.vz) > 0.1) e.yaw = Math.atan2(-e.vx, -e.vz);
    if (!onLava) flags |= 32;
    if (e.saddled) flags |= 64;
    if (e.hurt > 0) flags |= 1;
    e.flags = flags;
  }

  private shootArrow(e: Entity, t: SimPlayer): void {
    const ox = e.x, oy = e.y + e.h * 0.85, oz = e.z;
    const dx = t.x - ox, dz = t.z - oz, dy = t.y + 1.2 - oy;
    const dist = Math.hypot(dx, dz);
    const speed = 32;
    const time = dist / speed;
    const inacc = { easy: 0.12, normal: 0.07, hard: 0.035, peaceful: 0 }[this.difficulty];
    const a: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'arrow', x: ox + (dx / dist) * 0.6, y: oy, z: oz + (dz / dist) * 0.6,
      vx: (dx / dist) * speed + (this.rng.next() - 0.5) * speed * inacc, vy: dy / time + 10 * time + (this.rng.next() - 0.5) * speed * inacc,
      vz: (dz / dist) * speed + (this.rng.next() - 0.5) * speed * inacc,
      hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: e.yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
      shooter: e.id, dmg: Math.ceil(1.6 * (2 + { easy: 1, normal: 2, hard: 3, peaceful: 0 }[this.difficulty] * 0.11 + (this.rng.next() - this.rng.next()) * 0.57425)),
    };
    this.entities.set(a.id, a);
    this.emit({ e: 'spawn', ent: a });
    this.emit({ e: 'sound', s: 'arrow.shoot', x: ox, y: oy, z: oz });
  }

  shootBow(p: SimPlayer, power: number, yaw: number, pitch: number): boolean {
    if (p.dead || !isFinite(power) || !isFinite(yaw) || !isFinite(pitch)) return false;
    const held = heldStack(p.inv);
    if (held?.id === I.ENDER_PEARL) return this.throwPearl(p, yaw, pitch);
    if (held?.id === I.WIND_CHARGE) return this.throwWind(p, yaw, pitch);
    if (held?.id === I.EYE_OF_ENDER) return this.throwEye(p, yaw, pitch);
    if (held?.id === I.EXPERIENCE_BOTTLE || held?.id === I.SPLASH_HEALING) return this.throwXpBottle(p, yaw, pitch);
    if (held?.id === I.FIREWORK_ROCKET) return this.useFirework(p, null);
    if (held?.id === I.CROSSBOW) return this.crossbow(p, held, power < 0, yaw, pitch);
    if (p.inv.off?.[0]?.id === I.ENDER_PEARL && (!held || (held.id !== I.BOW && getItem(held.id)?.places === undefined && !getItem(held.id)?.food))) return this.withOff(p, () => this.throwPearl(p, yaw, pitch));
    if (!held || held.id !== I.BOW) return false;
    if (this.now - (p.lastShot ?? -1e9) < 250) return false;
    power = Math.max(0, Math.min(1, power));
    if (power < 0.1) return false;
    const creative = p.mode === 'creative';
    const infinity = lvl(held, 'infinity') > 0;
    const offA = !creative && p.inv.off?.[0]?.id === I.ARROW;
    const ai = creative || offA ? -1 : p.inv.slots.findIndex((s) => s?.id === I.ARROW);
    if (!creative && !offA && ai < 0) return false;
    p.lastShot = this.now;
    if (!creative) {
      const st = offA ? p.inv.off[0]! : p.inv.slots[ai]!;
      if (!infinity && --st.count <= 0) { if (offA) p.inv.off[0] = null; else p.inv.slots[ai] = null; }
      damageHeld(p.inv, 1);
      this.emit({ e: 'inv', p });
    }
    const powerLv = lvl(held, 'power');
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
    const cp = Math.cos(pitch);
    const dx = -Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yaw) * cp;
    const speed = 60 * power;
    const ey = p.y + (p.flags & MF.CROUCH ? 1.27 : 1.62) - 0.1;
    const crit = power >= 1;
    const a: Entity = {
      id: this.allocId(), kind: 'arrow', type: 'arrow', x: p.x + dx * 0.4, y: ey + dy * 0.4, z: p.z + dz * 0.4,
      vx: dx * speed, vy: dy * speed, vz: dz * speed,
      hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: lvl(held, 'flame') > 0 ? 1 : 0, flags: crit ? 4 : 0,
      shooterP: p.id, pickup: !creative && !infinity, base: 2 + (powerLv > 0 ? 0.5 * powerLv + 0.5 : 0), crit, punch: lvl(held, 'punch'),
    };
    this.entities.set(a.id, a);
    this.emit({ e: 'spawn', ent: a });
    this.emit({ e: 'sound', s: 'arrow.shoot', x: p.x, y: ey, z: p.z });
    return true;
  }

  private smashAround(p: SimPlayer, x: number, y: number, z: number, skipMob: number | null, skipPlayer: string | null, fall: number): void {
    this.emit({ e: 'sound', s: fall > SMASH_HEAVY ? 'mace.smash_heavy' : 'mace.smash', x, y, z, vol: 2 });
    this.emit({ e: 'particles', k: 'break', x, y: y + 0.1, z, d: this.get(Math.floor(x), Math.floor(y) - 1, Math.floor(z)) });
    const heavy = fall > SMASH_HEAVY ? 2 : 1;
    const push = (dx: number, dy: number, dz: number): [number, number, number] | null => {
      const d = Math.hypot(dx, dy, dz);
      if (d > SMASH_RANGE) return null;
      const pw = (SMASH_RANGE - d) * SMASH_PUSH * heavy;
      if (pw <= 0) return null;
      return [(dx / (d || 1)) * pw, SMASH_PUSH, (dz / (d || 1)) * pw];
    };
    for (const e of this.entities.values()) {
      if (e.kind !== 'mob' || e.id === skipMob || e.health <= 0) continue;
      const v = push(e.x - x, e.y - y, e.z - z);
      if (!v) continue;
      e.vx += v[0] * 20; e.vy += v[1] * 20; e.vz += v[2] * 20;
    }
    for (const o of this.players.values()) {
      if (o === p || o.id === skipPlayer || o.dead) continue;
      if (this.game && !this.game.canHurtPlayer(p, o)) continue;
      if (this.crucible.pvp(p, o) === false) continue;
      const v = push(o.x - x, o.y - y, o.z - z);
      if (v) this.emit({ e: 'knock', p: o, x: v[0], y: v[1], z: v[2] });
    }
  }

  private crossbow(p: SimPlayer, held: ItemStack, load: boolean, yaw: number, pitch: number): boolean {
    const creative = p.mode === 'creative';
    if (load) {
      if (held.ld) return false;
      if (this.now - (p.lastShot ?? -1e9) < Math.max(200, 1000 - 250 * lvl(held, 'quick_charge'))) return false;
      const offA = !creative && p.inv.off?.[0]?.id === I.ARROW;
      const ai = creative || offA ? -1 : p.inv.slots.findIndex((s) => s?.id === I.ARROW);
      if (!creative && !offA && ai < 0) return false;
      if (offA) { const st = p.inv.off[0]!; if (--st.count <= 0) p.inv.off[0] = null; }
      else if (!creative) { const st = p.inv.slots[ai]!; if (--st.count <= 0) p.inv.slots[ai] = null; }
      held.ld = 1;
      p.lastShot = this.now;
      this.emit({ e: 'inv', p });
      this.emit({ e: 'sound', s: 'crossbow.load', x: p.x, y: p.y + 1.5, z: p.z });
      return true;
    }
    if (!held.ld || this.now - (p.lastShot ?? -1e9) < 100) return false;
    held.ld = 0;
    p.lastShot = this.now;
    const multi = lvl(held, 'multishot') > 0, pierce = lvl(held, 'piercing');
    if (!creative) damageHeld(p.inv, multi ? 3 : 1);
    this.emit({ e: 'inv', p });
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
    const ey = p.y + (p.flags & MF.CROUCH ? 1.27 : 1.62) - 0.1;
    for (const off of multi ? [0, -0.1745, 0.1745] : [0]) {
      const yw = yaw + off;
      const cp = Math.cos(pitch);
      const dx = -Math.sin(yw) * cp, dy = Math.sin(pitch), dz = -Math.cos(yw) * cp;
      const speed = 63;
      const a: Entity = {
        id: this.allocId(), kind: 'arrow', type: 'arrow', x: p.x + dx * 0.4, y: ey + dy * 0.4, z: p.z + dz * 0.4,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: yw, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0,
        shooterP: p.id, pickup: !creative && (off === 0 || pierce > 0), base: 2, crit: true, pierce,
      };
      this.entities.set(a.id, a);
      this.emit({ e: 'spawn', ent: a });
    }
    this.emit({ e: 'sound', s: 'crossbow.shoot', x: p.x, y: ey, z: p.z });
    return true;
  }

  private arrowHit(e: Entity, sp: number): number {
    return e.base !== undefined ? arrowDamage(sp / 20, e.base, !!e.crit, (n) => this.rng.int(n)) : (e.dmg ?? 3);
  }

  setTime(ticks: number): void {
    this.time = Math.max(0, Math.floor(ticks));
    this.emit({ e: 'time' });
  }

  private tpaReq = new Map<string, { from: string; here: boolean; until: number }>();
  lootdrop: { x: number; y: number; z: number; until: number; by: string } | null = null;

  giveKit(p: SimPlayer, tier: 'diamond' | 'netherite'): number {
    const m = tier === 'netherite' ? 5 : 4, am = tier === 'netherite' ? 4 : 3;
    let n = 0;
    for (let s = 0; s < 4; s++) {
      const st: ItemStack = { id: armorId(am, s), count: 1 };
      this.maxEnchant(st);
      if (!p.inv.armor[s]) p.inv.armor[s] = st; else this.giveOrDrop(p, st);
      n++;
    }
    for (const t of [3, 0, 1, 2, 4]) { const st: ItemStack = { id: toolId(m, t), count: 1 }; this.maxEnchant(st); this.giveOrDrop(p, st); n++; }
    for (const id of [I.BOW, I.CROSSBOW, I.SHIELD, I.MACE]) { const st: ItemStack = { id, count: 1 }; this.maxEnchant(st); this.giveOrDrop(p, st); n++; }
    this.giveOrDrop(p, { id: I.ARROW, count: 64 });
    this.emit({ e: 'inv', p });
    return n;
  }

  private giveOrDrop(p: SimPlayer, st: ItemStack): void {
    const left = giveItem(p.inv, st);
    if (left > 0) this.spawnItem(p.x, p.y + 1, p.z, { ...st, count: left }, 0, 2, 0, 20);
  }

  enchantSome(st: ItemStack): void {
    const r = this.rng;
    const book = st.id === I.ENCHANTED_BOOK;
    const opts = ENCHANTS.filter((e) => !e.curse && (book || supports(e.key, st.id)));
    if (!opts.length) return;
    const en: Record<string, number> = { ...(st.en ?? {}) };
    for (let k = 0, n = book ? 1 : 1 + r.int(3); k < n; k++) {
      const e = opts[r.int(opts.length)];
      if (Object.keys(en).some((o) => o !== e.key && !compatible(o, e.key))) continue;
      en[e.key] = 1 + r.int(e.max);
    }
    if (Object.keys(en).length) st.en = en;
  }

  get lootCfg(): LootCfg { return sanitizeLootCfg(this.settings.lootdrop); }

  spawnLootdrop(p: SimPlayer, cfg: LootCfg = this.lootCfg): string {
    if (!this.authoritative) return '';
    const cx = Math.floor(p.x), cz = Math.floor(p.z), fy = Math.floor(p.y) - 1;
    if (fy < 1 || fy > WORLD_HEIGHT - 20 || !isSolid(this.get(cx, fy, cz))) return 'Stand on solid ground to drop loot.';
    const r = this.rng, R = cfg.radius;
    const pal = lootPalette(cfg, getItemByName);
    const deco = () => lootPick(r, pal);
    const byName = getItemByName;
    const soft = (v: number) => { const id = blockId(v); if (!id) return true; const d = getBlock(v); return !d.solid || d.replaceable || d.render === 'leaves' || d.render === 'cross' || isWaterLike(v); };
    const tree = (v: number) => { const d = getBlock(v); return d.render === 'leaves' || /_log$|_stem$|mushroom_block/.test(d.key); };
    const phase = r.next() * Math.PI * 2, wob = 1 + r.int(3);
    const tops = new Map<number, number>();
    const key = (dx: number, dz: number) => (dx + 64) * 128 + (dz + 64);
    for (let dx = -R - 1; dx <= R + 1; dx++) for (let dz = -R - 1; dz <= R + 1; dz++) {
      const x = cx + dx, z = cz + dz;
      if (!this.store.isLoaded(x, z)) continue;
      const ang = Math.atan2(dz, dx), d = Math.hypot(dx, dz);
      const edge = cfg.morph ? R * (0.86 + 0.14 * Math.sin(ang * wob + phase) + (r.next() - 0.5) * 0.12) : R + 0.5;
      if (d > edge) continue;
      let top = -1;
      for (let y = Math.min(WORLD_HEIGHT - 2, fy + 14); y >= Math.max(1, fy - 14); y--) {
        const v = this.get(x, y, z);
        if (soft(v) || (cfg.clear && tree(v))) continue;
        top = y; break;
      }
      if (top < 0) continue;
      if (cfg.clear) for (let y = top + 1; y <= Math.min(WORLD_HEIGHT - 2, top + 24); y++) { const v = this.get(x, y, z); if (blockId(v) && (soft(v) || tree(v)) && !isWaterLike(v)) this.setBlock(x, y, z, 0); }
      const t = 1 - d / Math.max(1, edge);
      const bump = cfg.shape === 'flat' ? fy - top : Math.round(Math.pow(Math.max(0, t), 1.4) * Math.max(1, R * 0.35)) * (cfg.shape === 'crater' ? -1 : 1);
      let nt = top;
      if (cfg.shape === 'flat') nt = fy;
      else nt = top + bump;
      if (nt > top) for (let y = top + 1; y <= nt; y++) this.setBlock(x, y, z, deco());
      else if (nt < top) for (let y = top; y > nt; y--) if (blockId(this.get(x, y, z)) !== B.BEDROCK) this.setBlock(x, y, z, 0);
      const rim = cfg.morph && d > edge - 1.6;
      for (let k = 0; k < cfg.layers; k++) {
        const y = nt - k;
        if (y < 1 || blockId(this.get(x, y, z)) === B.BEDROCK) break;
        if (rim && r.chance(0.45 + k * 0.15)) continue;
        this.setBlock(x, y, z, deco());
      }
      tops.set(key(dx, dz), nt);
    }
    const spots: [number, number, number][] = [];
    const place = (n: number, ring: number, jitter: number) => {
      const out: [number, number, number][] = [];
      for (let i = 0; i < n; i++) {
        for (let tries = 0; tries < 60; tries++) {
          const a = tries < 12 ? (i / Math.max(1, n)) * Math.PI * 2 + phase + (r.next() - 0.5) * jitter : r.next() * Math.PI * 2;
          const rr = Math.max(1, Math.round(tries < 12 ? R * ring + (r.next() - 0.5) * 2 : 1 + r.next() * (R - 1)));
          const dx = Math.round(Math.cos(a) * rr), dz = Math.round(Math.sin(a) * rr);
          const top = tops.get(key(dx, dz));
          if (top === undefined || spots.some(([sx, , sz]) => sx === dx && sz === dz) || out.some(([sx, , sz]) => Math.abs(sx - dx) <= 1 && Math.abs(sz - dz) <= 1)) continue;
          if (this.get(cx + dx, top + 1, cz + dz) !== 0) continue;
          out.push([dx, top, dz]); spots.push([dx, top, dz]); break;
        }
      }
      return out;
    };
    let chests = 0;
    for (const [dx, top, dz] of place(cfg.chests, 0.5, 0.6)) {
      const x = cx + dx, z = cz + dz, f = Math.abs(dx) >= Math.abs(dz) ? (dx > 0 ? 3 : 1) : (dz > 0 ? 0 : 2);
      this.setBlock(x, top + 1, z, makeBlock(B.CHEST, f));
      this.addGeneratedChest(x, top + 1, z, lootChest(r, cfg, byName, (st) => this.maxEnchant(st), (st) => this.enchantSome(st)));
      chests++;
    }
    let frames = 0;
    for (const [dx, top, dz] of place(cfg.frames, 0.82, 0.8)) {
      const x = cx + dx, z = cz + dz;
      const h = cfg.pillars ? 2 : 0;
      for (let y = top + 1; y <= top + h; y++) this.setBlock(x, y, z, deco());
      const sy = top + h;
      const fx = Math.abs(dx) >= Math.abs(dz) ? -Math.sign(dx) : 0, fz = fx ? 0 : -Math.sign(dz) || 1;
      const f = SIX.findIndex(([a, b2, c]) => a === fx && b2 === 0 && c === fz);
      if (f < 0 || !isSolid(this.get(x, sy, z)) || this.get(x + fx, sy, z + fz) !== 0) continue;
      this.spawnFrame(x, sy, z, f, true, lootFrame(r, cfg, byName, (st) => this.maxEnchant(st), (st) => this.enchantSome(st)));
      frames++;
    }
    const top0 = tops.get(key(0, 0)) ?? fy;
    let ely = false;
    if (cfg.elytra > 0 && r.chance(cfg.elytra) && chests) {
      for (const [dx, top, dz] of spots) { const be = this.getBlockEntity(cx + dx, top + 1, cz + dz); if (!be || be.type !== 'chest') continue; const i = be.items.findIndex((s) => !s); if (i >= 0) { be.items[i] = { id: I.ELYTRA, count: 1, en: { unbreaking: 3 } }; ely = true; } break; }
    }
    const stand = top0 + 1;
    this.lootdrop = { x: cx + 0.5, y: stand, z: cz + 0.5, until: this.tickCount + 20 * cfg.tp, by: p.name };
    if (p.y < stand) this.teleportTo(p, cx + 0.5, stand, cz + 0.5, false);
    const where = `${Math.round(localX(cx))} ${stand} ${cz}${isNether(cx) ? ' in the Nether' : ''}`;
    const mins = cfg.tp >= 60 ? `${Math.round(cfg.tp / 60)} minute${Math.round(cfg.tp / 60) === 1 ? '' : 's'}` : `${cfg.tp} seconds`;
    const what = [`${chests} chest${chests === 1 ? '' : 's'}`, frames ? `${frames} framed prize${frames === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
    this.emit({ e: 'msg', text: cfg.tp > 0 ? `[Lootdrop] ${p.name} dropped ${what} at ${where}! Type /lootdrop tp to teleport there (${mins} left).` : `[Lootdrop] ${p.name} dropped ${what} at ${where}!`, kind: 'info' });
    this.emit({ e: 'title', text: 'LOOTDROP', sub: cfg.tp > 0 ? `${p.name} dropped loot - open chat and tap Teleport` : `${p.name} dropped loot at ${where}`, to: undefined });
    this.emit({ e: 'sound', s: 'player.levelup', x: p.x, y: p.y + 1, z: p.z });
    return `Lootdrop placed: radius ${R}, ${cfg.layers} layer${cfg.layers === 1 ? '' : 's'}, ${what}${ely ? ', plus an Elytra' : ''}.`;
  }


  private findPlayer(name: string | undefined): SimPlayer | null {
    if (!name) return null;
    const n = name.toLowerCase().replace(/^@/, '');
    const all = [...this.players.values()].filter((o) => !o.vanished);
    return all.find((o) => o.name.toLowerCase() === n) ?? all.find((o) => o.name.toLowerCase().startsWith(n)) ?? null;
  }

  teleportTo(p: SimPlayer, x: number, y: number, z: number, safe = true): void {
    p.back = { x: p.x, y: p.y, z: p.z };
    p.x = x; p.y = y; p.z = z; p.peakY = y;
    this.store.ensure?.(Math.floor(x), Math.floor(z));
    if (safe) {
      if (this.store.isLoaded(Math.floor(x), Math.floor(z))) this.makeSafe(p);
      else p.rtpSettle = this.tickCount + 30 * 20;
    }
    this.emit({ e: 'tp', p });
  }

  combatLeft(p: SimPlayer): number { return Math.max(0, (p.combatT ?? 0) - this.tickCount); }

  tagCombat(p: SimPlayer): void {
    const t = Math.round((this.settings.combatTime ?? 15) * 20);
    if (t <= 0 || p.mode === 'creative' || p.dead || !this.authoritative) return;
    if (!p.inCombat) this.emit({ e: 'msg', text: `You are in combat for ${t / 20}s. Teleports are blocked and logging out will kill you.`, kind: 'error', to: p.id });
    p.inCombat = true;
    p.combatT = this.tickCount + t;
  }

  combatLog(p: SimPlayer): boolean {
    if (!p.inCombat || this.combatLeft(p) <= 0 || p.dead || p.mode === 'creative') return false;
    this.kill(p, 'combatlog');
    return true;
  }

  warpPlayer(p: SimPlayer, x: number, y: number, z: number, safe: boolean, done: string, after?: () => void): { ok: boolean; msg: string } {
    if (p.dead) return { ok: false, msg: 'You cannot do that while dead.' };
    const c = this.combatLeft(p);
    if (p.inCombat && c > 0) return { ok: false, msg: `You cannot teleport while in combat (${Math.ceil(c / 20)}s left).` };
    if (!insideBorder(x, z, this.borderW)) return { ok: false, msg: `That spot is outside the world border (${this.borderW.toLocaleString()} blocks wide).` };
    const d = Math.round((this.settings.tpDelay ?? 3) * 20);
    if (d <= 0) { this.teleportTo(p, x, y, z, safe); after?.(); return { ok: true, msg: done }; }
    p.tpWarm = { x, y, z, safe, at: this.tickCount + d, ox: p.x, oy: p.y, oz: p.z, done, after };
    this.emit({ e: 'sound', s: 'portal.trigger', x: p.x, y: p.y + 1, z: p.z, vol: 0.3 });
    return { ok: true, msg: `Teleporting in ${d / 20} second${d === 20 ? '' : 's'}. Do not move.` };
  }

  get kits(): KitBook { return sanitizeKits(this.settings.kits); }

  private kitAt = new Map<string, number>();

  private saveKits(book: KitBook): void { this.settings.kits = book; this.emit({ e: 'rules' }); }

  giveKitTo(t: SimPlayer, k: KitDef): number {
    const inv = kitInvOf(k);
    let n = 0;
    for (let a = 0; a < 4; a++) { const s = inv.armor[a]; if (!s) continue; n++; if (!t.inv.armor[a]) t.inv.armor[a] = s; else this.giveOrDrop(t, s); }
    if (inv.off[0]) { n++; if (!t.inv.off[0]) t.inv.off[0] = inv.off[0]; else this.giveOrDrop(t, inv.off[0]); }
    inv.slots.forEach((s, i) => { if (!s) return; n++; if (!t.inv.slots[i]) t.inv.slots[i] = s; else this.giveOrDrop(t, s); });
    this.emit({ e: 'inv', p: t });
    return n;
  }

  private kitCommand(p: SimPlayer, sub: string, args: string[], allowed: boolean, book: KitBook): string | null {
    const need = 'Only operators can change kits.';
    const names = Object.keys(book);
    if (sub === '' || sub === 'list') {
      const mine = names.filter((n) => book[n].pub === true || allowed);
      return mine.length ? `Kits: ${mine.map((n) => `${n} (${kitSummary(book[n])})`).join(', ')}. Use /kit <name>.${allowed ? ' Operators: /kit save|delete|preset|cooldown|public|give. New kits are operator-only until you run /kit public <name> on.' : ''}` : allowed ? 'No custom kits yet. Arrange your inventory and use /kit save <name>, or /kit preset <name> to start from a popular PvP kit.' : 'This world has no kits.';
    }
    if (sub === 'presets') return `Presets: ${Object.entries(KIT_PRESETS).map(([k, v]) => `${k} (${v.blurb})`).join(' | ')}`;
    if (sub === 'save') {
      if (!allowed) return need;
      const n = kitName(args[0] ?? '');
      if (!n) return 'Usage: /kit save <name> (letters, numbers, - and _). Saves your whole inventory, armour and offhand.';
      if (!book[n] && names.length >= 40) return 'This world already has 40 kits.';
      const k = kitFromInv(p.inv);
      const pub = book[n]?.pub === true;
      this.saveKits({ ...book, [n]: { ...k, cd: book[n]?.cd ?? 0, ops: !pub, pub, by: p.name } });
      return `Saved your inventory as kit ${n} (${kitSummary({ ...k, pub })}).${pub ? '' : ` Only operators can claim it. Use /kit public ${n} on to let everyone claim it.`}`;
    }
    if (sub === 'preset') {
      if (!allowed) return need;
      const pre = (args[0] ?? '').toLowerCase(), n = kitName(args[1] ?? pre);
      const k = presetKit(pre);
      if (!k || !n) return `Usage: /kit preset <${Object.keys(KIT_PRESETS).join('|')}> [name]`;
      this.saveKits({ ...book, [n]: { ...k, ops: true, pub: false, by: p.name } });
      return `Added the ${KIT_PRESETS[pre].label} kit as ${n} (${kitSummary({ ...k, pub: false })}). Only operators can claim it. Use /kit public ${n} on to let everyone claim it.`;
    }
    if (sub === 'delete' || sub === 'remove') {
      if (!allowed) return need;
      const n = kitName(args[0] ?? '');
      if (!n || !book[n]) return 'No kit by that name.';
      const next = { ...book }; delete next[n]; this.saveKits(next);
      return `Deleted kit ${n}.`;
    }
    if (sub === 'cooldown' || sub === 'cd') {
      if (!allowed) return need;
      const n = kitName(args[0] ?? ''), s = Math.max(0, Math.min(86400, Math.floor(Number(args[1]))));
      if (!n || !book[n] || !Number.isFinite(s)) return 'Usage: /kit cooldown <name> <seconds>';
      this.saveKits({ ...book, [n]: { ...book[n], cd: s } });
      return s ? `Kit ${n} can be claimed once every ${s}s.` : `Kit ${n} has no cooldown.`;
    }
    if (sub === 'ops' || sub === 'public' || sub === 'open') {
      if (!allowed) return need;
      const n = kitName(args[0] ?? '');
      if (!n || !book[n]) return `Usage: /kit ${sub === 'ops' ? 'ops' : 'public'} <name> on|off`;
      const flag = (args[1] ?? 'on').toLowerCase() !== 'off';
      const pub = sub === 'ops' ? !flag : flag;
      const cd = pub && !book[n].cd ? 600 : book[n].cd;
      this.saveKits({ ...book, [n]: { ...book[n], ops: !pub, pub, cd } });
      if (!pub) return `Only operators can claim ${n}.`;
      return `Everyone can now claim ${n}${cd ? `, once every ${cd}s` : ''}.${!book[n].cd ? ` It had no cooldown, so it now has a 10 minute one. Change it with /kit cooldown ${n} <seconds>.` : ''}`;
    }
    if (sub === 'give') {
      if (!allowed) return need;
      const t = this.findPlayer(args[0] ?? ''), n = kitName(args[1] ?? '');
      if (!t || !n || !book[n]) return 'Usage: /kit give <player> <kit>';
      const c = this.giveKitTo(t, book[n]);
      this.emit({ e: 'msg', text: `${p.name} gave you the ${n} kit.`, kind: 'info', to: t.id });
      return `Gave ${t.name} the ${n} kit (${c} stacks).`;
    }
    const n = kitName(sub);
    if (!n || !book[n]) return null;
    const k = book[n];
    if (k.pub !== true && !allowed) return 'That kit is for operators only.';
    if (p.dead) return 'You cannot do that while dead.';
    const key = `${p.id}:${n}`, wait = (this.kitAt.get(key) ?? -1e12) + k.cd * 20 - this.tickCount;
    if (k.cd && wait > 0 && !allowed) return `You can claim ${n} again in ${Math.ceil(wait / 20)}s.`;
    this.kitAt.set(key, this.tickCount);
    const c = this.giveKitTo(p, k);
    this.emit({ e: 'sound', s: 'player.levelup', x: p.x, y: p.y + 1, z: p.z });
    return `Claimed the ${n} kit (${c} stacks).`;
  }

  private rtpAt = new Map<string, number>();
  static readonly RTP_RANGE = 2500;

  randomTeleport(p: SimPlayer, allowed: boolean): string {
    if (!this.authoritative) return '';
    if (dimOf(Math.floor(p.x)) !== 'overworld') return 'Random teleport only works in the Overworld.';
    const wait = (this.rtpAt.get(p.id) ?? -1e9) + 30 * 20 - this.tickCount;
    if (wait > 0 && !allowed) return `You can random teleport again in ${Math.ceil(wait / 20)}s.`;
    const R = this.borderW > 0 ? Math.max(64, Math.min(WorldSim.RTP_RANGE, this.borderW / 2 - 32)) : WorldSim.RTP_RANGE;
    for (let tries = 0; tries < 40; tries++) {
      const x = Math.floor((this.rng.next() * 2 - 1) * R), z = Math.floor((this.rng.next() * 2 - 1) * R);
      if (Math.hypot(x - this.spawn.x, z - this.spawn.z) < Math.min(200, R / 2) || !insideBorder(x, z, this.borderW, 8)) continue;
      const col = this.gen.column(x, z);
      const b = col.biome.id;
      if (col.height <= SEA_LEVEL + 1 || /ocean|river|beach/.test(b)) continue;
      if (col.height > WORLD_HEIGHT - 6) continue;
      this.rtpAt.set(p.id, this.tickCount);
      const r = this.warpPlayer(p, x + 0.5, col.height + 1, z + 0.5, true, `Sent somewhere wild: ${x} ${col.height + 1} ${z}.`, () => { p.rtpSettle = this.tickCount + 20 * 20; });
      return r.msg;
    }
    return 'Could not find dry land this time. Try again.';
  }

  private settleRtp(): void {
    for (const p of this.players.values()) {
      if (p.rtpSettle === undefined) continue;
      if (this.tickCount > p.rtpSettle) { p.rtpSettle = undefined; continue; }
      if (!this.store.isLoaded(Math.floor(p.x), Math.floor(p.z))) continue;
      p.rtpSettle = undefined;
      this.makeSafe(p);
    }
  }

  get borderW(): number { return borderWidth(this.settings.border); }

  private tickBorder(): void {
    const w = this.borderW;
    if (w <= 0 || !this.authoritative || this.tickCount % 20 !== 7) return;
    for (const p of this.players.values()) {
      if (p.dead || p.bot || insideBorder(p.x, p.z, w, -1)) continue;
      const [x, z] = clampToBorder(p.x, p.z, w, 2);
      const surf = dimOf(Math.floor(x)) === 'overworld' ? Math.max(SEA_LEVEL, this.gen.column(Math.floor(x), Math.floor(z)).height) + 1 : p.y;
      this.teleportTo(p, Math.floor(x) + 0.5, Math.max(p.y, surf), Math.floor(z) + 0.5, true);
      this.emit({ e: 'msg', text: 'You were outside the world border, so you were brought back to its edge.', kind: 'info', to: p.id });
    }
  }

  private tickWarps(): void {
    this.settleRtp();
    this.tickBorder();
    for (const p of this.players.values()) {
      if (p.inCombat && this.combatLeft(p) <= 0) { p.inCombat = false; this.emit({ e: 'msg', text: 'You are no longer in combat.', kind: 'info', to: p.id }); }
      const w = p.tpWarm;
      if (!w) continue;
      if (p.dead) { p.tpWarm = undefined; continue; }
      if (Math.hypot(p.x - w.ox, p.y - w.oy, p.z - w.oz) > 0.6) { p.tpWarm = undefined; this.emit({ e: 'msg', text: 'Teleport cancelled: you moved.', kind: 'error', to: p.id }); continue; }
      if (this.tickCount < w.at) continue;
      p.tpWarm = undefined;
      this.teleportTo(p, w.x, w.y, w.z, w.safe);
      w.after?.();
      this.emit({ e: 'msg', text: w.done, kind: 'info', to: p.id });
    }
  }

  maxEnchant(held: ItemStack): string[] {
    const pref = ['protection', 'sharpness', 'fortune', 'mending', 'depth_strider', 'multishot', 'density', 'power', 'efficiency', 'unbreaking'];
    const order = [...new Set([...pref, ...ENCHANTS.map((e) => e.key)])];
    const en: Record<string, number> = {};
    for (const k of order) {
      const def = ENCH.get(k);
      if (!def || def.curse || !supports(k, held.id)) continue;
      if (Object.keys(en).some((o) => !compatible(o, k))) continue;
      en[k] = def.max;
    }
    if (Object.keys(en).length) held.en = en;
    return Object.keys(en);
  }

  private claimCommand(p: SimPlayer, cmd: string, parts: string[]): string {
    if (!this.haven) return `Land claims are a Haven feature. This world runs the ${CHARTER_INFO[this.charter].name} charter.`;
    const cx = Math.floor(p.x / 16), cz = Math.floor(p.z / 16), arg = (parts[1] ?? '').toLowerCase();
    const me = { id: p.id, name: p.name }, limit = this.claimLimit(p), lim = Number.isFinite(limit) ? String(limit) : 'unlimited';
    if (cmd === 'claims' || (cmd === 'claim' && (arg === 'info' || arg === 'here'))) {
      const here = this.claims.ownerOfChunk(cx, cz);
      const mine = this.claims.owner(p.id);
      const trust = mine?.trust.map((t) => t.name).join(', ');
      return `${here ? `This chunk belongs to ${here.id === p.id ? 'you' : here.name}${here.trust.length ? ` (trusted: ${here.trust.map((t) => t.name).join(', ')})` : ''}.` : 'This chunk is unclaimed wilderness.'} You own ${this.claims.countOf(p.id)} of ${lim} chunks.${trust ? ` You trust: ${trust}.` : ''} Commands: /claim [radius 0-3], /unclaim [all], /trust <player>, /untrust <player>.`;
    }
    if (cmd === 'claim') {
      const r = arg === '' ? 0 : Math.floor(Number(arg));
      if (!Number.isFinite(r) || r < 0 || r > 3) return 'Usage: /claim [radius 0-3], /claim info';
      let got = 0, taken = 0, full = false;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const owner = this.claims.ownerOfChunk(cx + dx, cz + dz);
        if (owner) { if (owner.id !== p.id) taken++; continue; }
        if (this.claims.countOf(p.id) >= limit) { full = true; continue; }
        this.claims.claim(me, cx + dx, cz + dz);
        this.claimSparks(cx + dx, cz + dz, p.y);
        got++;
      }
      if (!got) return taken ? 'That land already belongs to someone else.' : full ? `You have used all ${lim} of your claims. /unclaim somewhere first.` : 'You already own this land.';
      return `Claimed ${got} chunk${got === 1 ? '' : 's'}${taken ? ` (${taken} already belonged to others)` : ''}${full ? ' before reaching your limit' : ''}. You own ${this.claims.countOf(p.id)} of ${lim}.`;
    }
    if (cmd === 'unclaim') {
      if (arg === 'all') { const n = this.claims.unclaimAll(p.id); return n ? `Released all ${n} of your chunks.` : 'You do not own any land.'; }
      const here = this.claims.ownerOfChunk(cx, cz);
      if (!here) return 'This chunk is not claimed.';
      if (here.id !== p.id && !p.op) return `This chunk belongs to ${here.name}. Only they or an operator can release it.`;
      this.claims.unclaim(cx, cz);
      if (here.id !== p.id) this.emit({ e: 'msg', text: `${p.name} released one of your chunks at ${cx * 16} ${cz * 16}.`, kind: 'info', to: here.id });
      return here.id === p.id ? 'Released this chunk.' : `Released ${here.name}'s chunk.`;
    }
    const name = parts[1] ?? '';
    if (!name) return `Usage: /${cmd} <player>`;
    if (cmd === 'trust') {
      const t = this.findPlayer(name);
      if (!t) return `${name} is not online. They need to be here to be trusted.`;
      if (t === p) return 'You always have access to your own land.';
      if (!this.claims.trust(me, { id: t.id, name: t.name })) return `${t.name} is already trusted (or you have reached 64 trusted players).`;
      this.emit({ e: 'msg', text: `${p.name} trusted you on their land. You can now build there.`, kind: 'info', to: t.id });
      return `${t.name} can now build and open containers on all your land.`;
    }
    const gone = this.claims.untrust(p.id, name);
    return gone ? `${gone.name} no longer has access to your land.` : `${name} was not on your trusted list.`;
  }

  private homeCommand(p: SimPlayer, cmd: string, parts: string[]): string {
    const base = this.settings.maxHomes ?? 2;
    if (base <= 0) return 'Homes are turned off in this world.';
    const max = base + (p.supporter ? 2 : 0);
    const homes = (p.homes ??= {});
    const name = (parts[1] ?? 'home').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16) || 'home';
    const list = Object.keys(homes);
    if (cmd === 'homes') return list.length ? `Homes (${list.length}/${max}): ${list.join(', ')}` : 'You have no homes. Set one with /sethome [name].';
    if (cmd === 'sethome') {
      if (!homes[name] && list.length >= max) return `You can only have ${max} home${max === 1 ? '' : 's'}. Remove one with /delhome <name>.`;
      homes[name] = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10 };
      return `Home "${name}" set.`;
    }
    if (cmd === 'delhome') {
      if (!homes[name]) return `You have no home called "${name}".`;
      delete homes[name];
      return `Home "${name}" removed.`;
    }
    const h = homes[name] ?? (parts[1] ? undefined : homes[list[0]]);
    if (!h) return list.length ? `No home called "${name}". Your homes: ${list.join(', ')}` : 'You have no homes. Set one with /sethome [name].';
    return this.warpPlayer(p, h.x, h.y, h.z, true, `Teleported home.`).msg;
  }

  private tpaCommand(p: SimPlayer, cmd: string, parts: string[]): string {
    if (this.settings.tpa === false) return 'Teleport requests are turned off in this world.';
    const now = this.tickCount;
    if (cmd === 'tpa' || cmd === 'tpahere') {
      const t = this.findPlayer(parts[1]);
      if (!t) return `Usage: /${cmd} <player>. No player found with that name.`;
      if (t === p) return 'You cannot send a request to yourself.';
      this.tpaReq.set(t.id, { from: p.id, here: cmd === 'tpahere', until: now + 20 * 120 });
      this.emit({ e: 'msg', text: cmd === 'tpa' ? `${p.name} wants to teleport to you. Type /tpaccept or /tpdeny.` : `${p.name} wants you to teleport to them. Type /tpaccept or /tpdeny.`, kind: 'info', to: t.id });
      return `Request sent to ${t.name}. It expires in 2 minutes.`;
    }
    const r = this.tpaReq.get(p.id);
    if (!r || r.until < now) { this.tpaReq.delete(p.id); return 'You have no pending teleport requests.'; }
    this.tpaReq.delete(p.id);
    const from = this.players.get(r.from);
    if (!from) return 'That player has left.';
    if (cmd === 'tpdeny') { this.emit({ e: 'msg', text: `${p.name} declined your teleport request.`, kind: 'info', to: from.id }); return 'Request declined.'; }
    const mover = r.here ? p : from, target = r.here ? from : p;
    if (mover.dead) return 'That player is dead right now.';
    const w = this.warpPlayer(mover, target.x, target.y, target.z, false, `Teleported to ${target.name}.`, () => { if (mover !== p) this.emit({ e: 'msg', text: `${mover.name} teleported to you.`, kind: 'info', to: p.id }); });
    if (mover === p) return w.msg;
    this.emit({ e: 'msg', text: w.msg, kind: w.ok ? 'info' : 'error', to: mover.id });
    return w.ok ? `${mover.name} is on the way.` : `${mover.name} cannot teleport right now.`;
  }

  command(p: SimPlayer, raw: string): string {
    const parts = raw.trim().replace(/^\//, '').split(/\s+/);
    const cmd = (parts[0] ?? '').toLowerCase();
    const allowed = p.op || (this.settings.cheats && p.mode === 'creative');
    const need = () => 'You do not have permission for that command.';
    const caged = this.crucible.blocks(p, cmd);
    if (caged) return caged;
    if (this.game) { const r = this.game.command(p, [cmd, ...parts.slice(1)]); if (r !== null) return r; }
    switch (cmd) {
      case 'starfall': case 'star':
        return this.starfall.command(p, parts.slice(1));
      case 'crucible': case 'pvpevent':
        return this.crucible.command(p, parts, allowed);
      case 'sethome': case 'home': case 'delhome': case 'homes':
        return this.homeCommand(p, cmd, parts);
      case 'claim': case 'unclaim': case 'trust': case 'untrust': case 'claims':
        return this.claimCommand(p, cmd, parts);
      case 'charter': {
        const cur = this.charter, want = (parts[1] ?? '').toLowerCase();
        if (!want) return `This world runs the ${CHARTER_INFO[cur].name} charter: ${CHARTER_INFO[cur].desc}${p.op ? ' Operators can switch with /charter frontier|haven|breach.' : ''}`;
        if (!p.op) return 'Only operators can change the world charter.';
        if (!(CHARTERS as string[]).includes(want)) return 'Usage: /charter frontier|haven|breach';
        if (want === cur) return `This world already runs ${CHARTER_INFO[cur].name}.`;
        this.settings.charter = want as Charter;
        for (const o of this.players.values()) { if (o.ward) this.wardReset(o, 1500); this.emit({ e: 'msg', text: `${p.name} switched this world to the ${CHARTER_INFO[want as Charter].name} charter. ${CHARTER_INFO[want as Charter].desc}`, kind: 'info', to: o.id }); }
        this.emit({ e: 'rules' });
        return `Charter set to ${CHARTER_INFO[want as Charter].name}.`;
      }
      case 'tpa': case 'tpahere': case 'tpaccept': case 'tpdeny': case 'tpyes': case 'tpno':
        return this.tpaCommand(p, cmd === 'tpyes' ? 'tpaccept' : cmd === 'tpno' ? 'tpdeny' : cmd, parts);
      case 'back': {
        if (this.settings.tpa === false && (this.settings.maxHomes ?? 2) <= 0) return 'Teleport commands are turned off in this world.';
        if (!p.back) return 'There is nowhere to go back to.';
        const b = p.back;
        return this.warpPlayer(p, b.x, b.y, b.z, true, 'Returned to your previous location.').msg;
      }
      case 'help': {
        const base = 'Teleports: /spawn, /sethome [name], /home [name], /delhome <name>, /homes, /tpa <player>, /tpahere <player>, /tpaccept, /tpdeny, /back, /rtp (random spot within 2500 blocks). Kits: /kit list, /kit <name>. World: /worldborder, /charter. Teleports take a short warm-up and are blocked in combat. Other: /coords, /clearsel, /help.' + (this.haven ? ' Land: /claim [radius], /claim info, /unclaim [all], /trust <player>, /untrust <player>, /claims.' : '') + (this.breach ? ' Breach: Right Shift opens the ClickGUI, dot commands like .t <module> and .help run in your client.' : '');
        if (!allowed) return base;
        return `${base} Admin and creative: /time set day|noon|night|midnight|<n>, /time cycle on|off, /weather clear|rain|thunder, /give <item> [n], /enchant <enchantment> [level], /unenchant [enchantment|all], /enchantmax, /kit maxdiamond|maxnetherite, /lootdrop, /repair, /heal, /tp <x> <y> <z> [overworld|nether] (~ for relative), ${this.gen.earth ? '/tpll <latitude> <longitude>, ' : ''}/setspawn, ${p.op ? '/worldborder set <width>|off, ' : ''}/summon <creature> [n], /kill, /pos1, /pos2, /fill <block> [hollow|outline], /replace <from> <to>, /seed, /locate <${Object.keys(LOCATE_NAMES).join('|')}>, /gamerule <rule> [value]${p.op ? ', /gamemode survival|creative, /troll <prank> <player>, /anticheat status|on|off|level|kick|log' : ''}${p.op && this.serverMode ? ', /countdown <time> [label], /resetworld <time> confirm (owner)' : ''}.`;
      }
      case 'seed': if (this.serverMode && !p.op) return 'Only operators can see the seed on a server.'; return `Seed: ${this.seed}`;
      case 'gamerule': {
        const rules: Record<string, [() => string, (v: string) => string | null]> = {
          teleportdelay: [() => String(this.settings.tpDelay ?? 3), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 10) return 'Use seconds from 0 to 10.'; this.settings.tpDelay = Math.round(n * 2) / 2; return null; }],
          combattimer: [() => String(this.settings.combatTime ?? 15), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 120) return 'Use seconds from 0 to 120 (0 turns it off).'; this.settings.combatTime = n; return null; }],
          randomtickspeed: [() => String(this.settings.randomTickSpeed ?? 3), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 64) return 'Use a number from 0 to 64.'; this.settings.randomTickSpeed = n; return null; }],
          dofiretick: [() => String(this.settings.fireTick !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.fireTick = v === 'true'; return null; }],
          domobspawning: [() => String(this.settings.mobSpawning !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.mobSpawning = v === 'true'; return null; }],
          simulationdistance: [() => String(this.simDistance()), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 2 || n > 16) return 'Use a number from 2 to 16.'; this.settings.simDistance = n; this.tickingFor = -1; return null; }],
          mobcap: [() => String(this.settings.mobCap ?? MONSTER_CAP), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 200) return 'Use a number from 0 to 200.'; this.settings.mobCap = n; return null; }],
          maxhomes: [() => String(this.settings.maxHomes ?? 2), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 20) return 'Use a number from 0 to 20.'; this.settings.maxHomes = n; return null; }],
          allowtpa: [() => String(this.settings.tpa !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.tpa = v === 'true'; return null; }],
          showminimap: [() => String(this.settings.allowMinimap !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.allowMinimap = v === 'true'; return null; }],
          allowblueprints: [() => String(this.settings.allowBlueprints !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.allowBlueprints = v === 'true'; return null; }],
          showcoordinates: [() => String(this.settings.allowCoords !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.allowCoords = v === 'true'; return null; }],
          daylength: [() => String(this.settings.dayLength ?? DEFAULT_DAY_LENGTH), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 0.25 || n > 10) return 'Use a multiplier from 0.25 to 10 (3 means daytime lasts three times as long as Java).'; this.settings.dayLength = Math.round(n * 100) / 100; return null; }],
          nightlength: [() => String(this.settings.nightLength ?? DEFAULT_NIGHT_LENGTH), (v) => { const n = Number(v); if (!Number.isFinite(n) || n < 0.25 || n > 10) return 'Use a multiplier from 0.25 to 10 (1 is the Java night length).'; this.settings.nightLength = Math.round(n * 100) / 100; return null; }],
          claimlimit: [() => String(this.settings.claimLimit ?? CLAIM_LIMIT_DEFAULT), (v) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < 0 || n > 10000) return 'Use a number of chunks from 0 to 10000.'; this.settings.claimLimit = n; return null; }],
          worntrails: [() => String(this.settings.wornTrails !== false), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.wornTrails = v === 'true'; return null; }],
          dodaylightcycle: [() => String(this.settings.dayCycle), (v) => { if (v !== 'true' && v !== 'false') return 'Use true or false.'; this.settings.dayCycle = v === 'true'; return null; }],
        };
        const name = (parts[1] ?? '').toLowerCase();
        const rule = rules[name];
        if (!rule) return 'Rules: claimLimit, wornTrails, randomTickSpeed, doMobSpawning, simulationDistance, mobCap, doDaylightCycle, dayLength, nightLength, maxHomes, allowTpa, allowBlueprints, showMinimap, showCoordinates';
        if (parts[2] === undefined) return `Gamerule ${parts[1]} is currently set to: ${rule[0]()}`;
        if (!allowed) return need();
        const err = rule[1](parts[2].toLowerCase());
        if (err) return err;
        this.emit({ e: 'rules' });
        return `Gamerule ${parts[1]} is now set to: ${rule[0]()}`;
      }
      case 'locate': {
        if (!allowed) return need();
        const raw = (parts[1] === 'structure' ? parts[2] : parts[1]) ?? '';
        const lkey = raw.toLowerCase().replace(/^minecraft:/, '').replace(/^#/, '');
        const lm = LANDMARK_ALIASES[lkey];
        if (lm && this.gen && 'locateLandmark' in this.gen) {
          if (isNether(p.x)) return `The ${LANDMARK_NAMES[lm]} is an Overworld structure.`;
          const q = (this.gen as WorldGenerator).locateLandmark(lm, p.x, p.z, lm === 'ocean_monument' ? 10 : 8);
          if (!q) return `No ${LANDMARK_NAMES[lm]} found nearby.`;
          return `Nearest ${LANDMARK_NAMES[lm]} is at ${Math.floor(localX(q.x))} ${q.y} ${Math.floor(q.z)} (${Math.round(Math.hypot(q.x - p.x, q.z - p.z))} blocks away).`;
        }
        const kind = LOCATE_ALIASES[lkey];
        if (!kind) return `Usage: /locate <${[...Object.keys(LOCATE_NAMES), ...LANDMARK_KINDS].join('|')}>`;
        const r = this.locateStructure(kind, p.x, p.z);
        if (!r) return `No ${LOCATE_NAMES[kind]} found nearby.`;
        const here = isNether(p.x) === r.nether;
        const dist = here ? ` (${Math.round(Math.hypot(r.x - p.x, r.z - p.z))} blocks away)` : '';
        return `Nearest ${LOCATE_NAMES[kind]} is at ${Math.floor(localX(r.x))} ${r.y === null ? '~' : r.y} ${Math.floor(r.z)}${r.nether ? ' in the Nether' : here ? '' : ' in the Overworld'}${dist}.`;
      }
      case 'time': {
        if (!allowed) return need();
        if (parts[1] === 'cycle') { this.settings.dayCycle = parts[2] !== 'off'; return `Day cycle ${this.settings.dayCycle ? 'on' : 'off'}.`; }
        const named: Record<string, number> = { day: 1000, noon: 6000, sunset: 12000, night: 13000, midnight: 18000, sunrise: 23000 };
        const v = parts[2] ?? parts[1];
        const n = named[v] ?? Number(v);
        if (!Number.isFinite(n)) return 'Usage: /time set day|noon|night|midnight|<ticks>';
        const base = Math.floor(this.time / TICKS_PER_DAY) * TICKS_PER_DAY;
        this.setTime(base + (n % TICKS_PER_DAY) + (n % TICKS_PER_DAY < this.time % TICKS_PER_DAY ? TICKS_PER_DAY : 0));
        return `Time set to ${v}.`;
      }
      case 'weather': {
        if (!allowed) return need();
        const w = parts[1] as Weather;
        if (!['clear', 'rain', 'thunder'].includes(w)) return 'Usage: /weather clear|rain|thunder';
        this.setWeather(w);
        return `Weather set to ${w}.`;
      }
      case 'gamemode': case 'gm': {
        if (!this.settings.cheats) return 'Game modes are locked in this world. The mode is chosen when the world is created.';
        if (!p.op) return need();
        const m = parts[1]?.startsWith('c') ? 'creative' : parts[1]?.startsWith('s') ? 'survival' : null;
        if (!m) return 'Usage: /gamemode survival|creative';
        p.mode = m;
        this.emit({ e: 'mode', p });
        this.emit({ e: 'vitals', p });
        return `Game mode set to ${m}.`;
      }
      case 'enchant': {
        if (!allowed) return need();
        const held = heldStack(p.inv);
        if (!held) return 'Hold the item you want to enchant.';
        const key = (parts[1] ?? '').replace(/^minecraft:/, '').toLowerCase();
        const def = ENCH.get(key);
        if (!def) return `Unknown enchantment: ${key || '(none)'}. Try one of: ${ENCHANTS.map((e) => e.key).join(', ')}`;
        const level = Math.max(1, Math.min(def.max, Math.floor(Number(parts[2] ?? 1) || 1)));
        if (held.id === I.BOOK) held.id = I.ENCHANTED_BOOK;
        if (held.id !== I.ENCHANTED_BOOK && !supports(key, held.id)) return `${def.name} cannot go on that item.`;
        const clash = Object.keys(held.en ?? {}).find((k) => k !== key && !compatible(k, key));
        if (clash) return `${def.name} cannot be combined with ${ENCH.get(clash)?.name ?? clash}.`;
        held.en = { ...(held.en ?? {}), [key]: level };
        this.emit({ e: 'inv', p });
        return `Applied ${enchantLabel(key, level)}.`;
      }
      case 'unenchant': {
        if (!allowed) return need();
        const held = heldStack(p.inv);
        if (!held?.en) return 'That item has no enchantments.';
        const key = (parts[1] ?? 'all').replace(/^minecraft:/, '').toLowerCase();
        if (key === 'all') delete held.en;
        else { if (!(key in held.en)) return 'That enchantment is not on the item.'; delete held.en[key]; if (!Object.keys(held.en).length) delete held.en; }
        this.emit({ e: 'inv', p });
        return key === 'all' ? 'Removed every enchantment.' : `Removed ${ENCH.get(key)?.name ?? key}.`;
      }
      case 'kit': case 'kits': {
        const sub = (parts[1] ?? '').toLowerCase();
        const book = this.kits;
        const r = this.kitCommand(p, sub, parts.slice(2), allowed, book);
        if (r !== null) return r;
        if (!allowed) return need();
        const t = sub;
        const tier = t === 'maxnetherite' || t === 'netherite' ? 'netherite' : t === 'maxdiamond' || t === 'diamond' ? 'diamond' : null;
        if (!tier) return `No kit called ${t}. Try /kit list.`;
        const n = this.giveKit(p, tier);
        this.emit({ e: 'sound', s: 'player.levelup', x: p.x, y: p.y + 1, z: p.z });
        return `Gave a maxed-out ${tier === 'netherite' ? 'Netherite' : 'Diamond'} kit (${n} pieces).`;
      }
      case 'anticheat': case 'ac': case 'warden': {
        if (!p.op) return 'Only operators can manage the Warden anticheat.';
        const sub = (parts[1] ?? 'status').toLowerCase(), arg = (parts[2] ?? '').toLowerCase();
        const c = this.wardCfg;
        const save = (patch: Partial<WardCfg>, msg: string) => { this.settings.anticheat = sanitizeWard({ ...c, ...patch }); this.emit({ e: 'rules' }); return msg; };
        if (sub === 'on' || sub === 'off') return save({ on: sub === 'on' }, `Warden anticheat ${sub === 'on' ? 'enabled' : 'disabled'}.`);
        if (sub === 'level') { if (arg !== 'low' && arg !== 'normal' && arg !== 'high') return 'Usage: /anticheat level low|normal|high'; return save({ level: arg }, `Warden sensitivity set to ${arg}.`); }
        if (sub === 'kick') { const n = arg === 'off' ? 0 : Number(arg); if (!Number.isFinite(n) || n < 0) return 'Usage: /anticheat kick <violation points>|off'; return save({ kick: Math.round(n) }, n ? `Players are removed at ${Math.round(n)} violation points.` : 'The Warden will flag but never remove players.'); }
        if (sub === 'ops') return save({ exemptOps: arg !== 'off' }, arg === 'off' ? 'Operators are now checked too.' : 'Operators are exempt from checks.');
        if (sub === 'alerts') return save({ alerts: arg !== 'off' }, `Operator alerts ${arg === 'off' ? 'off' : 'on'}.`);
        if (sub === 'log') {
          const who = arg ? this.findPlayer(arg) : null;
          const rows = this.wardLog.filter((f) => !arg || f.name.toLowerCase() === arg || f.id === who?.id).slice(-8).reverse();
          return rows.length ? rows.map((f) => `${new Date(f.t).toISOString().slice(11, 19)} ${f.name} ${CHECK_NAMES[f.check]} VL${f.vl}: ${f.info}`).join(' | ') : 'No flags recorded.';
        }
        if (sub === 'reset') { const t = this.findPlayer(arg); if (!t) return 'Usage: /anticheat reset <player>'; if (t.ward) t.ward.vl = {}; this.wardKicks.delete(t.id); return `Cleared ${t.name}'s violations.`; }
        if (sub === 'status') {
          const top = [...this.players.values()].map((o) => [o, o.ward ? totalVl(o.ward) : 0] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([o, v]) => `${o.name} ${Math.round(v)}`);
          return `Warden ${c.on ? 'on' : 'off'}${this.validateMoves ? '' : ' (only checks on servers)'}, sensitivity ${c.level}, ${c.kick ? `removes at ${c.kick} points` : 'never removes'}, operators ${c.exemptOps ? 'exempt' : 'checked'}. ${top.length ? `Highest: ${top.join(', ')}.` : 'Nobody flagged right now.'} Commands: on|off, level low|normal|high, kick <n>|off, ops on|off, alerts on|off, log [player], reset <player>.`;
        }
        return 'Usage: /anticheat status|on|off|level|kick|ops|alerts|log|reset';
      }
      case 'lootdrop': {
        const sub = (parts[1] ?? '').toLowerCase();
        if (sub === 'tp') {
          const d = this.lootdrop;
          if (!d || d.until < this.tickCount) return 'There is no lootdrop right now.';
          return this.warpPlayer(p, d.x, d.y, d.z, true, `Teleported to ${d.by}'s lootdrop.`).msg;
        }
        if (!allowed) return need();
        if (sub === 'show' || sub === 'config') return `Lootdrop settings: ${lootArgs(this.lootCfg)}`;
        if (sub === 'reset') { this.settings.lootdrop = { ...LOOT_DEFAULTS }; this.emit({ e: 'rules' }); return 'Lootdrop settings reset to the defaults.'; }
        if (sub === 'help') return 'Usage: /lootdrop [set] [r=2-24] [l=layers 1-8] [c=chests] [f=frames] [shape=mound|flat|crater] [tier=light|normal|rich] [rare=0-1] [elytra=0-1] [tp=seconds] [morph=on|off] [pillars=on|off] [clear=on|off] [b=block:weight,...] [i=item:min-max:chance,...] [fi=item:1:weight,...]. Add + after an item name for max enchants. /lootdrop show, /lootdrop reset, /lootdrop tp.';
        const save = sub === 'set' || sub === 'save';
        const args = parts.slice(save ? 2 : 1).filter(Boolean);
        const { cfg, err } = parseLootArgs(this.lootCfg, args);
        if (err) return `${err}. Try /lootdrop help.`;
        if (args.length) { this.settings.lootdrop = cfg; this.emit({ e: 'rules' }); }
        if (save) return `Lootdrop settings saved: ${lootArgs(cfg)}`;
        if (p.dead) return 'You cannot do that while dead.';
        return this.spawnLootdrop(p, cfg);
      }
      case 'enchantmax': case 'maxenchant': {
        if (!allowed) return need();
        const held = heldStack(p.inv);
        if (!held || held.id === I.BOOK || held.id === I.ENCHANTED_BOOK) return 'Hold a tool, weapon or piece of armour.';
        const got = this.maxEnchant(held);
        if (!got.length) return 'That item cannot be enchanted.';
        this.emit({ e: 'inv', p });
        this.emit({ e: 'sound', s: 'player.levelup', x: p.x, y: p.y + 1, z: p.z });
        return `Applied ${got.map((k) => enchantLabel(k, held.en![k])).join(', ')}.`;
      }
      case 'repair': {
        if (!allowed) return need();
        const held = heldStack(p.inv);
        if (!held || !held.dmg) return 'Hold a damaged item to repair it.';
        if (isSpecial(held.id)) return 'Special items cannot be repaired.';
        held.dmg = 0;
        this.emit({ e: 'inv', p });
        return 'Repaired.';
      }
      case 'heal': {
        if (!allowed) return need();
        if (p.dead) return 'You cannot do that while dead.';
        p.health = 20; p.food = 20; p.sat = 20; p.exh = 0; p.fireT = 0; p.air = 300; p.witherT = 0;
        this.emit({ e: 'vitals', p });
        return 'Healed and fed.';
      }
      case 'give': {
        if (!allowed) return need();
        let args = parts.slice(1);
        let target = p;
        if (args[0] && (args[0].startsWith('@') || (args.length > 1 && this.findPlayer(args[0]) && !getItemByName(args[0])))) {
          const t = args[0] === '@s' || args[0] === '@p' ? p : this.findPlayer(args[0]);
          if (!t) return 'No player by that name.';
          target = t; args = args.slice(1);
        }
        const key = (args[0] ?? '').replace(/^minecraft:/, '');
        const it = getItemByName(key);
        if (!it) return `Unknown item: ${key || '(none)'}`;
        const n = Math.max(1, Math.min(640, Number(args[1] ?? 1) || 1));
        let left = n;
        while (left > 0) {
          const c = Math.min(left, it.maxStack);
          const rem = giveItem(target.inv, { id: it.id, count: c });
          if (rem > 0) this.invCtx(target).drop({ id: it.id, count: rem });
          left -= c;
        }
        this.emit({ e: 'inv', p: target });
        return `Gave ${n} ${it.name}${target === p ? '' : ` to ${target.name}`}.`;
      }
      case 'tp': {
        if (!allowed) return need();
        if (parts.length === 2 || parts.length === 3) {
          const who = parts.length === 3 ? this.findPlayer(parts[1]) : p;
          const to = this.findPlayer(parts[parts.length - 1]);
          if (!who || !to) return 'No player by that name.';
          const w = this.warpPlayer(who, to.x, to.y, to.z, false, `Teleported to ${to.name}.`);
          if (who !== p) { this.emit({ e: 'msg', text: w.msg, kind: w.ok ? 'info' : 'error', to: who.id }); return w.ok ? `Sending ${who.name} to ${to.name}.` : `${who.name} cannot teleport right now.`; }
          return w.msg;
        }
        const xyz = cmdXYZ(p, parts.slice(1, 4), parts[4]);
        if (!xyz) return 'Usage: /tp <x> <y> <z> [overworld|nether] (use ~ for relative) or /tp <player> or /tp <player> <player>';
        return this.warpPlayer(p, xyz[0], xyz[1], xyz[2], false, `Teleported to ${+localX(xyz[0]).toFixed(2)} ${+xyz[1].toFixed(2)} ${+xyz[2].toFixed(2)}${isNether(xyz[0]) ? ' in the Nether' : ''}.`).msg;
      }
      case 'spawn': {
        return this.warpPlayer(p, this.spawn.x, this.spawn.y, this.spawn.z, true, 'Teleported to the world spawn.').msg;
      }
      case 'tpll': {
        if (!allowed) return need();
        const E = this.gen.earth;
        if (!E) return 'This is not a Terra world, so it has no latitude and longitude.';
        const nums = parts.slice(1).join(' ').replace(/,/g, ' ').trim().split(/\s+/).map(Number);
        if (nums.length < 2 || !nums.slice(0, 2).every(Number.isFinite) || Math.abs(nums[0]) > 84 || Math.abs(nums[1]) > 180) return 'Usage: /tpll <latitude> <longitude>, for example /tpll -41.29 174.78';
        const [x, z] = E.proj.xz(nums[0], nums[1]);
        if (Math.abs(x) > NETHER_EDGE - 64 || Math.abs(z) > 2.9e7) return `That place is outside this world. At 1:${E.spec.scale} the world spans about ${Math.round(((NETHER_EDGE - 64) * 2 * E.spec.scale) / 1000).toLocaleString()} km east to west around its start.`;
        const y = Math.max(SEA_LEVEL, this.gen.column(Math.floor(x), Math.floor(z)).height) + 2;
        return this.warpPlayer(p, Math.floor(x) + 0.5, y, Math.floor(z) + 0.5, true, `Teleported to ${nums[0].toFixed(4)}, ${nums[1].toFixed(4)}.`).msg;
      }
      case 'rtp': case 'wild': case 'randomtp':
        return this.randomTeleport(p, allowed);
      case 'worldborder': case 'border': {
        const w = this.borderW;
        const sub = (parts[1] ?? '').toLowerCase();
        const show = () => w > 0 ? `The world border is ${w.toLocaleString()} by ${w.toLocaleString()} blocks, centred on 0 0 (the Nether border is ${Math.round(w / 8).toLocaleString()} wide).` : 'This world has no border.';
        if (!sub || sub === 'get') return show();
        if (!p.op) return 'Only operators can change the world border.';
        if (sub === 'off') { this.settings.border = 0; this.emit({ e: 'rules' }); return 'World border removed.'; }
        if (sub === 'set' || sub === 'add') {
          const n = Number((parts[2] ?? '').replace(/[,_]/g, '').replace(/k$/i, '000'));
          if (!Number.isFinite(n)) return 'Usage: /worldborder set <width> (for example /worldborder set 25000), /worldborder add <blocks>, /worldborder off';
          const next = sub === 'add' ? (w || 0) + n : n;
          if (next < BORDER_MIN || next > BORDER_MAX) return `Use a width from ${BORDER_MIN} to ${BORDER_MAX.toLocaleString()} blocks.`;
          this.settings.border = Math.round(next); this.emit({ e: 'rules' });
          return `World border set to ${this.borderW.toLocaleString()} by ${this.borderW.toLocaleString()} blocks.`;
        }
        return 'Usage: /worldborder [get], /worldborder set <width>, /worldborder add <blocks>, /worldborder off';
      }
      case 'setspawn': {
        if (!allowed) return need();
        p.spawn = { x: p.x, y: p.y, z: p.z };
        return 'Personal spawn point set here.';
      }
      case 'summon': {
        if (!allowed) return need();
        const raw = (parts[1] ?? '').toLowerCase().replace(/^minecraft:/, '');
        const ALIAS: Record<string, MobType> = { sheep: 'woolhorn', pig: 'mudsnout', chicken: 'fernhen', zombie: 'hollowed', skeleton: 'rattlebone', spider: 'duskweaver', zombified_piglin: 'cinderhusk', zombified_hogman: 'cinderhusk', ghast: 'wailer', magma_cube: 'emberslime', sulfur_cube: 'sulfur_cube', breeze: 'breeze', strider: 'lavastrider', blaze: 'flarewisp', wither_skeleton: 'witherbone', piglin: 'piglin', piglin_brute: 'piglin_brute', hoglin: 'hoglin', zoglin: 'zoglin', enderman: 'voidstalker' };
        const t = (ALIAS[raw] ?? raw) as MobType;
        if (!MOBS[t] || MOBS[t].npc) return `Unknown creature. Try: ${[...Object.keys(ALIAS), 'villager'].join(', ')}`;
        if (!this.authoritative) return '';
        const n = Math.max(1, Math.min(10, Number(parts[2] ?? 1) || 1));
        for (let i = 0; i < n; i++) {
          const sx = Math.floor(p.x - Math.sin(p.yaw) * 3.5) + (i % 3) - (n > 1 ? 1 : 0), sz = Math.floor(p.z - Math.cos(p.yaw) * 3.5) + Math.floor(i / 3);
          let sy = Math.floor(p.y) + 3;
          while (sy > Math.floor(p.y) - 6 && !isSolid(this.get(sx, sy - 1, sz))) sy--;
          while (sy < WORLD_HEIGHT - 2 && isSolid(this.get(sx, sy, sz))) sy++;
          this.spawnMob(t, sx + 0.5, sy, sz + 0.5);
        }
        return `Summoned ${n} ${MOBS[t].name}.`;
      }
      case 'kill': if (!allowed) return need(); this.damage(p, 1000, 'kill', p.x, p.z, false, true); return '';
      case 'troll': case 'mischief': {
        if (!p.op) return need();
        if (!this.authoritative) return '';
        return this.mischief.run(p, parts);
      }
      case 'pos1': case 'pos2': {
        if (!allowed) return need();
        const i = cmd === 'pos1' ? 0 : 1;
        const xyz = parts.length >= 4 ? cmdXYZ(p, parts.slice(1, 4)) : [p.x, p.y - 1, p.z];
        if (!xyz) return 'Usage: /pos1 [x y z] (use ~ for relative)';
        p.sel[i] = xyz.map(Math.floor);
        return `Corner ${i + 1} set to ${localX(p.sel[i]![0])} ${p.sel[i]![1]} ${p.sel[i]![2]}.`;
      }
      case 'clearsel': p.sel = [null, null]; return 'Selection cleared.';
      case 'fill': case 'replace': {
        if (!allowed) return need();
        const [a, b] = p.sel;
        if (!a || !b) return 'Set both corners first with /pos1 and /pos2 (or the World Shaper panel).';
        const vol = (Math.abs(a[0] - b[0]) + 1) * (Math.abs(a[1] - b[1]) + 1) * (Math.abs(a[2] - b[2]) + 1);
        if (vol > 32768) return `Selection too large (${vol} blocks, max 32768).`;
        const lookup = (k?: string) => {
          if (!k) return -1;
          if (k === 'air') return 0;
          const d = BLOCKS.find((bd) => bd && (bd.key === k || bd.name.toLowerCase() === k.toLowerCase()));
          return d ? d.id : -1;
        };
        const target = lookup(cmd === 'fill' ? parts[1] : parts[2]);
        const from = cmd === 'replace' ? lookup(parts[1]) : -1;
        if (target < 0 || (cmd === 'replace' && from < 0)) return 'Unknown block.';
        const mode = cmd === 'fill' ? parts[2] : undefined;
        const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
        const [y0, y1] = [Math.max(0, Math.min(a[1], b[1])), Math.min(WORLD_HEIGHT - 1, Math.max(a[1], b[1]))];
        const [z0, z1] = [Math.min(a[2], b[2]), Math.max(a[2], b[2])];
        let n = 0;
        for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
          if (!this.store.isLoaded(x, z)) continue;
          const edge = x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1;
          let v = target;
          if (cmd === 'replace' && blockId(this.get(x, y, z)) !== from) continue;
          if (mode === 'hollow' && !edge) v = 0;
          if (mode === 'outline' && !edge) continue;
          if (this.get(x, y, z) !== v) { this.store.setBlock(x, y, z, v); this.emit({ e: 'block', x, y, z, v, old: -1 }); n++; }
        }
        return `${n} blocks changed.`;
      }
      default:
        return `Unknown command: /${cmd}. Try /help.`;
    }
  }
}

export { cmdXYZ } from '../dimension';
