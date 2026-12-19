import type { BlockArray } from '../chunk';
import { RAIL_EXITS, RAIL_POWERED, isAscending } from '../rails';
import { isGate, GATE_OPEN, GATE_POWERED, isBulbId, BULB_UNLIT, BULB_POWERED, isCopperChest , isStatue, statuePose } from '../blocks';
import { LECTERN_BOOK, LECTERN_POWERED, VB } from '../blocks';
import { occluded, isResonator } from './vibrations';
import { DB, NOTE_POWERED, JUKEBOX_DISC, isDaylight, EB, ROD_POWERED, isShelf, SHELF_POWERED, FLOWER_POT } from '../blocks';
import { B, BLOCKS, FACING_DIRS, blockId, blockMeta, makeBlock, getBlock, DOOR_UPPER, DOOR_OPEN, isTrapdoor, isTrapdoorId, isDoorBlock, isDoorId, TD_OPEN, bid, ID_LIMIT, isBaseId, CB, SENSOR_ACTIVE, SENSOR_COOL } from '../blocks';
import { isShulker, isHive, honeyLevel, isCandleCake, FRAME_EYE, RB, WB, KB, isButtonBlock, isPlateBlock, isWeightedPlate, isWoodButton, plateLevel, plateSensesAll, weightLevel } from '../blocks';
import { getItem } from '../items';
import { WORLD_HEIGHT } from '../constants';
import type { ItemStack } from '../inventory';

export const DIR6: [number, number, number][] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
export const W = 0, E = 1, D = 2, U = 3, N = 4, S = 5;
const opp = (d: number) => d ^ 1;
const NEIGHBOR_TORCH_ORDER = [D, U, N, S, W, E];
export const FACE_TO_DIR6 = [N, E, S, W];
export const DIR6_TO_FACE = [3, 1, -1, -1, 0, 2];
const JAVA_DIR_ORDER = [2, 3, 4, 5, 0, 1];

export const DOOR_POWERED = 16;
export const LEVER_ON = 8;
export const BELL_POWERED = 1;
export const HOOK_ATTACHED = 16;
export const TW_POWERED = 1, TW_ATTACHED = 2, TW_DISARMED = 4;
export const SENSOR_POWER_SHIFT = 4;
export function wallMeta(dx: number, dz: number): number { return FACING_DIRS.findIndex(([a, b]) => a === -dx && b === -dz) + 1; }
export function calibratedMeta(dx: number, dz: number): number { return FACING_DIRS.findIndex(([a, b]) => a === dx && b === dz) << 2; }
export const PLATE_ON = 1;
export const REP_POWERED = 16, REP_LOCKED = 32;
export const CMP_SUB = 4, CMP_POWERED = 8;
export const LENS_WIRE = 0, LENS_OUT = 1, LENS_STRONG = 2, LENS_WEAK = 3, LENS_IN = 4;
export const LENS_TICK = 0, LENS_UPDATE = 1, LENS_SCHEDULE = 2;

export interface RsHost {
  get(x: number, y: number, z: number): number;
  raw(cx: number, cz: number): BlockArray | null;
  setState(x: number, y: number, z: number, v: number): void;
  loaded(x: number, z: number): boolean;
  tick(): number;
  container(x: number, y: number, z: number): (ItemStack | null)[] | null;
  plateHasEntity(x: number, y: number, z: number, wooden: boolean): boolean;
  sound(s: string, x: number, y: number, z: number): void;
  smoke(x: number, y: number, z: number): void;
  breakBlock(x: number, y: number, z: number): void;
  moveEntities(cells: MoveCell[], dir: number, from: number, to: number): void;
  animate(list: number[]): void;
  primeTnt(x: number, y: number, z: number, fuse: number): void;
  dupeTnt?(x: number, y: number, z: number): void;
  cartAt(x: number, y: number, z: number): boolean;
  dispense(x: number, y: number, z: number, v: number, dir: number): void;
  guard?(px: number, pz: number, x: number, z: number): boolean;
  viewers?(x: number, y: number, z: number): number;
  note?(x: number, y: number, z: number): void;
  disc?(x: number, y: number, z: number): number;
  heartSignal?(x: number, y: number, z: number): number;
  shape?(x: number, y: number, z: number, from: number, limit: number, prev?: number): void;
  resonate?(x: number, y: number, z: number, freq: number): void;
  lecternSignal?(x: number, y: number, z: number): number;
  shelfPower?(x: number, y: number, z: number, on: boolean): void;
  ringBell?(x: number, y: number, z: number): void;
  shelfSignal?(x: number, y: number, z: number): number;
  crafterSlots?(x: number, y: number, z: number): number;
  plateCount?(x: number, y: number, z: number): number;
  tripwireHasEntity?(x: number, y: number, z: number, attached: boolean): boolean;
}

const AT_START = 0, AT_SIDE = 1, AT_BACK = 2, AT_FRONT = 3;

export interface MoveCell { x: number; y: number; z: number; sticky: boolean; slime?: boolean; ghost?: boolean }

export function isSticky(v: number): boolean { const id = bid(v); return id === B.SLIME_BLOCK || id === B.HONEY_BLOCK; }
export function stickTogether(a: number, b: number): boolean {
  const ia = bid(a), ib = bid(b);
  if ((ia === B.SLIME_BLOCK && ib === B.HONEY_BLOCK) || (ia === B.HONEY_BLOCK && ib === B.SLIME_BLOCK)) return false;
  return isSticky(a) || isSticky(b);
}

interface Sched { x: number; y: number; z: number; due: number; prio: number; seq: number; id: number }

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

const conductorTable = new Uint8Array(ID_LIMIT);
for (const b of BLOCKS) if (b && isBaseId(b.id) && b.solid && b.opaque && b.render === 'cube' && b.id !== B.REDSTONE_BLOCK && b.id !== B.GLOWSTONE) conductorTable[b.id] = 1;
conductorTable[B.DROPPER] = conductorTable[B.DISPENSER] = conductorTable[B.SLIME_BLOCK] = conductorTable[EB.CRAFTER] = 1;
conductorTable[EB.LIGHTNING_ROD] = 0;
for (const b of BLOCKS) {
  if (!b || !isBaseId(b.id)) continue;
  if (b.key === 'tnt' || b.key === 'farmland' || b.key === 'sea_lantern') conductorTable[b.id] = 0;
  if (b.key === 'mangrove_roots') conductorTable[b.id] = 1;
}

export function isConductor(v: number): boolean { return conductorTable[bid(v)] === 1; }

export function isWire(v: number): boolean { return (bid(v)) === B.REDSTONE_WIRE; }
export function isTorch(id: number): boolean { return id === B.REDSTONE_TORCH || id === B.UNLIT_REDSTONE_TORCH; }
export function isDiode(id: number): boolean { return id === B.REPEATER || id === B.COMPARATOR; }
export function isButton(id: number): boolean { return isButtonBlock(id); }
export function isPlate(id: number): boolean { return isPlateBlock(id); }
export function isLamp(id: number): boolean { return id === B.REDSTONE_LAMP || id === B.REDSTONE_LAMP_LIT; }

export function isSignalSource(id: number): boolean {
  return id === B.REDSTONE_WIRE || isTorch(id) || id === B.LEVER || isButton(id) || isPlate(id) || id === B.REDSTONE_BLOCK || isDiode(id) || id === B.OBSERVER || id === B.DETECTOR_RAIL || id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR || id === KB.TRIPWIRE_HOOK || id === B.LECTERN || id === DB.TARGET || id === DB.TRAPPED_CHEST || isDaylight(id) || id === EB.LIGHTNING_ROD;
}

function sensorPower(m: number): number { return (m >> 4) & 15 || 15; }

export function isPiston(id: number): boolean { return id === B.PISTON || id === B.STICKY_PISTON; }
export function isRedstoneId(id: number): boolean { return isSignalSource(id) || id === KB.TRIPWIRE || isLamp(id) || isPiston(id) || id === B.HOPPER || id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER || id === B.PISTON_HEAD || id === B.POWERED_RAIL || id === B.ACTIVATOR_RAIL || id === DB.NOTE_BLOCK; }
export const PISTON_EXT = 8, OBS_ON = 8, HOPPER_OFF = 8, DISP_TRIG = 8;

export type PushReaction = 'empty' | 'destroy' | 'block' | 'normal' | 'push_only';

const FIXED = /^(calibrated_sculk_sensor|obsidian|crying_obsidian|respawn_anchor|reinforced_deepslate|lodestone|grindstone|enchanting_table|ender_chest|beacon|conduit|spawner|trial_spawner|vault|creaking_heart|jukebox|lectern|bee_nest|beehive|bee_nest_full|beehive_full|sculk_sensor|sculk_shrieker|sculk_catalyst|daylight_detector|daylight_detector_inverted|campfire|soul_campfire|chest|trapped_chest|barrel|furnace|furnace_lit|blast_furnace|smoker|hopper|dropper|dispenser|crafter|brewing_stand|banner|wall_banner|piston_head|moving_piston|end_portal_frame|end_portal|end_gateway|nether_portal|bedrock)$|anvil$|copper_chest$|_shelf$|_sign$/;
const BREAKS = /^(melon|pumpkin|carved_pumpkin|jack_o_lantern|lantern|soul_lantern|bell|dragon_egg|scaffolding|moss_block|pale_moss_block|budding_amethyst|amethyst_cluster|turtle_egg|decorated_pot|flower_pot|chorus_plant|chorus_flower|bamboo|cobweb)$|_leaves$|_bed$|cake$|candle$|copper_lantern$|moss_carpet$|amethyst_bud$|^sea_pickle|shulker_box$|_head$|skull_block$|golem_statue$|^suspicious_(sand|gravel)/;
const SOFT_RENDER = new Set(['cross', 'crop', 'torch', 'ladder', 'door', 'redstone', 'cave', 'leaves', 'fire', 'cactus']);
const R_NORMAL = 0, R_DESTROY = 1, R_BLOCK = 2, R_PUSH_ONLY = 3;
let reactions: Uint8Array | null = null;

function buildReactions(): Uint8Array {
  const t = new Uint8Array(BLOCKS.length);
  for (const b of BLOCKS) {
    if (!b) continue;
    const k = b.key;
    if (b.hardness < 0 || FIXED.test(k)) t[b.id] = R_BLOCK;
    else if (/^dead_\w+_coral(_fan)?$/.test(k)) t[b.id] = R_NORMAL;
    else if (BREAKS.test(k)) t[b.id] = R_DESTROY;
    else if (k.endsWith('_glazed_terracotta')) t[b.id] = R_PUSH_ONLY;
    else if (k.endsWith('trapdoor') || k === 'copper_lamp' || k.endsWith('copper_bulb')) t[b.id] = R_NORMAL;
    else if (SOFT_RENDER.has(b.render)) t[b.id] = R_DESTROY;
  }
  return t;
}

export function pushReaction(v: number): PushReaction {
  const id = bid(v);
  if (id === 0) return 'empty';
  const base = BLOCKS[id];
  if (!base) return 'block';
  if (base.fluid) return 'empty';
  if (isPiston(id)) return (v >>> 8) & PISTON_EXT ? 'block' : 'normal';
  const r = (reactions ??= buildReactions())[getBlock(v).id];
  return r === R_DESTROY ? 'destroy' : r === R_BLOCK ? 'block' : r === R_PUSH_ONLY ? 'push_only' : 'normal';
}

export function riderSupport(v: number): [number, number, number] | null {
  const id = bid(v);
  if (id === B.LADDER) { const [dx, dz] = FACING_DIRS[blockMeta(v) & 3]; return [dx, 0, dz]; }
  if (id === B.TORCH || id === CB.SOUL_TORCH) { const m = blockMeta(v) & 7; if (m === 0) return [0, -1, 0]; const [dx, dz] = FACING_DIRS[(m - 1) & 3]; return [dx, 0, dz]; }
  return null;
}

export function diodeOut(v: number): number { return FACE_TO_DIR6[blockMeta(v) & 3]; }
export function repeaterDelay(v: number): number { return ((blockMeta(v) >> 2) & 3) + 1; }

export function attachFace(id: number, meta: number): number {
  if (isTorch(id)) return meta & 7;
  return meta & 7;
}

export function attachOut(face: number): number {
  if (face === 0) return U;
  if (face === 5) return D;
  return opp(FACE_TO_DIR6[(face - 1) & 3]);
}

export type Getter = (x: number, y: number, z: number) => number;

export function wireLinks(get: Getter, x: number, y: number, z: number, out: [number, number, number][], feeds = false): void {
  out.length = 0;
  const aboveCond = isConductor(get(x, y + 1, z));
  const down = !feeds || isConductor(get(x, y - 1, z));
  for (const d of [W, E, N, S]) {
    const [dx, , dz] = DIR6[d];
    const sx = x + dx, sz = z + dz;
    const side = get(sx, y, sz);
    if (isWire(side)) { out.push([sx, y, sz]); continue; }
    if (!aboveCond && isWire(get(sx, y + 1, sz))) out.push([sx, y + 1, sz]);
    if (down && !isConductor(side) && isWire(get(sx, y - 1, sz))) out.push([sx, y - 1, sz]);
  }
}

function connectsTo(v: number, side: number): boolean {
  const id = bid(v);
  if (id === B.REDSTONE_WIRE) return true;
  if (id === B.REPEATER) { const o = diodeOut(v); return o === side || o === opp(side); }
  if (id === B.OBSERVER) return side === opp((v >>> 8) & 7);
  return isSignalSource(id);
}

export function wireShape(get: Getter, x: number, y: number, z: number): number {
  let m = 0;
  const aboveCond = isConductor(get(x, y + 1, z));
  const sides = [W, E, N, S];
  for (let i = 0; i < 4; i++) {
    const d = sides[i];
    const [dx, , dz] = DIR6[d];
    const side = get(x + dx, y, z + dz);
    let c = 0;
    if (connectsTo(side, opp(d))) c = 1;
    else if (!aboveCond && isWire(get(x + dx, y + 1, z + dz))) c = 2;
    else if (!isConductor(side) && isWire(get(x + dx, y - 1, z + dz))) c = 1;
    m |= c << (i * 2);
  }
  const w = m & 3, e = (m >> 2) & 3, n = (m >> 4) & 3, s = (m >> 6) & 3;
  const count = (w ? 1 : 0) + (e ? 1 : 0) + (n ? 1 : 0) + (s ? 1 : 0);
  if (count === 0) return 0b01010101;
  if (count === 1) {
    if (w || e) m |= w ? 1 << 2 : 1;
    else m |= n ? 1 << 6 : 1 << 4;
  }
  return m;
}

export function wireConnected(shape: number, side: number): boolean {
  const i = side === W ? 0 : side === E ? 1 : side === N ? 2 : side === S ? 3 : -1;
  return i >= 0 && ((shape >> (i * 2)) & 3) !== 0;
}

export function isAnalogSource(id: number): boolean {
  return id === VB.CREAKING_HEART || isStatue(id) || isShelf(id) || isBulbId(id) || id === B.CHEST || id === DB.TRAPPED_CHEST || isCopperChest(id) || id === DB.JUKEBOX || id === B.FURNACE || id === B.FURNACE_LIT || id === B.HOPPER || id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER || id === B.CAULDRON || id === B.BREWING_STAND
    || id === B.BARREL || isShulker(id) || id === B.BLAST_FURNACE || id === B.SMOKER || id === RB.DECORATED_POT || id === B.CAKE || isCandleCake(id) || id === B.COMPOSTER
    || id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR || id === B.LECTERN || id === CB.END_PORTAL_FRAME || id === CB.RESPAWN_ANCHOR || isHive(id) || id === WB.BEE_NEST_FULL || id === WB.BEEHIVE_FULL;
}

export function analogOf(items: (ItemStack | null)[]): number {
  let sum = 0, any = false;
  for (const s of items) {
    if (!s || s.count <= 0) continue;
    any = true;
    sum += s.count / (getItem(s.id)?.maxStack ?? 64);
  }
  if (!any) return 0;
  return Math.floor(1 + (sum / items.length) * 14);
}

type Upd = { x: number; y: number; z: number; i: number; skip: number; one: boolean; shape?: number; prev?: number };

export const SHAPE_ORDER = [0, 1, 4, 5, 2, 3];
export const SHAPE_LIMIT = 512;

export function javaHashOrder<T extends [number, number, number]>(pts: T[]): T[] {
  return pts
    .map((p, i) => { const h = (Math.imul((p[1] + Math.imul(p[2], 31)) | 0, 31) + p[0]) | 0; return { p, i, k: (h ^ (h >>> 16)) & 15 }; })
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((e) => e.p);
}

export class Redstone {
  private sched = new Map<string, Sched>();
  private seq = 0;
  private toggles = new Map<string, number[]>();
  private compOut = new Map<string, number>();
  private wiresSignal = true;
  private solving: Set<string> | null = null;
  private stack: Upd[] = [];
  private added: Upd[] = [];
  private running = false;
  updates = 0;
  budget = 300000;
  trace: ((k: number, x: number, y: number, z: number) => void) | null = null;
  overBudget = 0;
  private links: [number, number, number][] = [];

  constructor(private h: RsHost) {}

  get pending(): number { return this.sched.size; }

  private g(x: number, y: number, z: number): number { return y < 0 || y >= WORLD_HEIGHT ? 0 : this.h.get(x, y, z); }

  hasScheduled(x: number, y: number, z: number): boolean { return this.sched.has(key(x, y, z)); }

  schedule(x: number, y: number, z: number, delay: number, prio = 0): void {
    const k = key(x, y, z);
    if (this.sched.has(k)) return;
    if (this.sched.size >= 65536) return;
    this.sched.set(k, { x, y, z, due: this.h.tick() + Math.max(1, delay), prio, seq: this.seq++, id: blockId(this.g(x, y, z)) });
    this.trace?.(2, x, y, z);
  }

  private reval: [number, number][] = [];

  queueRevalidate(cx: number, cz: number): void { if (this.reval.length < 4096) this.reval.push([cx, cz]); }

  tickScheduled(): void {
    this.updates = 0;
    if (this.reval.length) {
      const list = this.reval; this.reval = [];
      for (const [cx, cz] of list) { const b = this.h.raw(cx, cz); if (b) this.revalidateChunk(b, cx, cz); }
    }
    if (!this.sched.size) return;
    const now = this.h.tick();
    const due: Sched[] = [];
    for (const s of this.sched.values()) if (s.due <= now && this.h.loaded(s.x, s.z)) due.push(s);
    if (!due.length) return;
    due.sort((a, b) => a.due - b.due || a.prio - b.prio || a.seq - b.seq);
    for (const s of due.slice(0, 65536)) {
      const k = key(s.x, s.y, s.z);
      if (this.sched.get(k) !== s) continue;
      this.sched.delete(k);
      const v = this.g(s.x, s.y, s.z), id = blockId(v);
      if (!sameFamily(id, s.id)) continue;
      this.trace?.(0, s.x, s.y, s.z);
      this.onTick(s.x, s.y, s.z, v);
    }
  }

  updateNeighbors(x: number, y: number, z: number, skip = -1): void {
    this.enqueue({ x, y, z, i: 0, skip, one: false });
  }

  notify(x: number, y: number, z: number): void {
    this.enqueue({ x, y, z, i: 0, skip: -1, one: true });
  }

  shapeUpdates(x: number, y: number, z: number, limit = SHAPE_LIMIT, prev?: number): void {
    if (limit <= 0) return;
    this.enqueue({ x, y, z, i: 0, skip: -1, one: false, shape: limit, prev });
  }

  private shapeChanged(x: number, y: number, z: number, from: number, limit: number, prev?: number): void {
    if (y < 0 || y >= WORLD_HEIGHT || !this.h.loaded(x, z)) return;
    if (++this.updates > this.budget) { this.overBudget++; return; }
    const v = this.g(x, y, z), id = blockId(v);
    if (id === B.OBSERVER) {
      if ((blockMeta(v) & 7) === from && !(blockMeta(v) & OBS_ON) && !this.hasScheduled(x, y, z)) this.schedule(x, y, z, 2);
    } else if (id === B.REPEATER && from !== D && from !== U) {
      const out = diodeOut(v);
      if (from !== out && from !== opp(out)) this.repeaterLockCheck(x, y, z, v);
    }
    if (id !== 0) this.h.shape?.(x, y, z, from, limit, prev);
  }

  private enqueue(u: Upd): void {
    if (this.running) { this.added.push(u); return; }
    this.stack.push(u);
    this.running = true;
    try {
      while (this.stack.length || this.added.length) {
        for (let k = this.added.length - 1; k >= 0; k--) this.stack.push(this.added[k]);
        this.added.length = 0;
        const t = this.stack[this.stack.length - 1];
        while (!this.added.length) {
          if (t.one ? t.i > 0 : t.i >= 6) { this.stack.pop(); break; }
          const d = t.i++;
          if (t.shape !== undefined) { const s = SHAPE_ORDER[d], [dx, dy, dz] = DIR6[s]; this.shapeChanged(t.x + dx, t.y + dy, t.z + dz, opp(s), t.shape - 1, t.prev); continue; }
          if (t.one) { this.neighborChanged(t.x, t.y, t.z); continue; }
          if (d === t.skip) continue;
          const [dx, dy, dz] = DIR6[d];
          this.neighborChanged(t.x + dx, t.y + dy, t.z + dz);
        }
      }
    } finally { this.running = false; this.stack.length = 0; this.added.length = 0; }
  }

  neighborChanged(x: number, y: number, z: number): void {
    if (y < 0 || y >= WORLD_HEIGHT || !this.h.loaded(x, z)) return;
    if (++this.updates > this.budget) { this.overBudget++; return; }
    const v = this.g(x, y, z);
    const id = blockId(v);
    if (id === 0) return;
    if (this.trace && (isRedstoneId(id) || isBulbId(id))) this.trace(1, x, y, z);
    if (id === B.REDSTONE_WIRE) { this.wirePower(x, y, z, blockMeta(v) & 15); return; }
    if (isTorch(id)) { const lit = id === B.REDSTONE_TORCH; if (lit === this.torchPowered(x, y, z, v) && !this.hasScheduled(x, y, z)) this.schedule(x, y, z, 2); return; }
    if (id === B.REPEATER) { this.repeaterLockCheck(x, y, z, v); this.diodeCheck(x, y, z, this.g(x, y, z)); return; }
    if (id === B.COMPARATOR) { this.diodeCheck(x, y, z, v); return; }
    if (isBulbId(id)) {
      const m = blockMeta(v), p = this.hasNeighborSignal(x, y, z);
      if (p === !!(m & BULB_POWERED)) return;
      const nm = p ? (m | BULB_POWERED) ^ BULB_UNLIT : m & ~BULB_POWERED;
      this.h.setState(x, y, z, makeBlock(id, nm));
      if ((nm ^ m) & BULB_UNLIT) this.h.sound(nm & BULB_UNLIT ? 'button.off' : 'button.on', x, y, z);
      this.updateNeighbors(x, y, z);
      return;
    }
    if (isLamp(id)) {
      const lit = id === B.REDSTONE_LAMP_LIT, p = this.hasNeighborSignal(x, y, z);
      if (lit && !p) { if (!this.hasScheduled(x, y, z)) this.schedule(x, y, z, 4); }
      else if (!lit && p) this.h.setState(x, y, z, B.REDSTONE_LAMP_LIT);
      return;
    }
    if (isDoorId(id) || isTrapdoorId(id)) { if (isTrapdoor(v)) this.trapdoorCheck(x, y, z, v); else this.doorCheck(x, y, z, v); return; }
    if (isGate(id)) { this.gateCheck(x, y, z, v); return; }
    if (id === B.TNT) { if (this.hasNeighborSignal(x, y, z)) this.h.primeTnt(x, y, z, 80); return; }
    if (id === DB.NOTE_BLOCK) {
      const p = this.hasNeighborSignal(x, y, z), m = blockMeta(v);
      if (p && !(m & NOTE_POWERED)) { this.h.setState(x, y, z, makeBlock(id, m | NOTE_POWERED)); this.h.note?.(x, y, z); this.updateNeighbors(x, y, z); }
      else if (!p && m & NOTE_POWERED) { this.h.setState(x, y, z, makeBlock(id, m & ~NOTE_POWERED)); this.updateNeighbors(x, y, z); }
      return;
    }
    if (id === B.POWERED_RAIL || id === B.ACTIVATOR_RAIL) { this.railPower(x, y, z, v); return; }
    if (id === B.BELL) {
      const m = blockMeta(v), p = this.hasNeighborSignal(x, y, z);
      if (p === !!(m & BELL_POWERED)) return;
      if (p) this.h.ringBell?.(x, y, z);
      this.h.setState(x, y, z, makeBlock(id, p ? m | BELL_POWERED : m & ~BELL_POWERED));
      this.updateNeighbors(x, y, z);
      return;
    }
    if (isShelf(id)) { const p = this.hasNeighborSignal(x, y, z); if (p !== !!(blockMeta(v) & SHELF_POWERED)) { this.h.shelfPower?.(x, y, z, p); this.updateNeighbors(x, y, z); } return; }
    if (isPiston(id)) { this.pistonCheck(x, y, z, v); return; }
    if (id === B.HOPPER) {
      const off = this.hasNeighborSignal(x, y, z), m = blockMeta(v);
      if (off !== !!(m & HOPPER_OFF)) this.h.setState(x, y, z, makeBlock(id, off ? m | HOPPER_OFF : m & ~HOPPER_OFF));
      return;
    }
    if (id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER) {
      const p = this.hasNeighborSignal(x, y, z) || (id !== EB.CRAFTER && this.hasNeighborSignal(x, y + 1, z)), m = blockMeta(v);
      if (p && !(m & DISP_TRIG)) { this.schedule(x, y, z, 4); this.h.setState(x, y, z, makeBlock(id, m | DISP_TRIG)); }
      else if (!p && m & DISP_TRIG) this.h.setState(x, y, z, makeBlock(id, m & ~DISP_TRIG));
      return;
    }
  }

  blockChanged(x: number, y: number, z: number, old: number, v: number): void {
    const oid = blockId(old), nid = blockId(v);
    if (nid !== oid) {
      if (nid === CB.SCULK_SENSOR || nid === CB.SCULK_SHRIEKER || nid === KB.CALIBRATED_SCULK_SENSOR) this.sculk.set(key(x, y, z), [x, y, z, nid]);
      else if (oid === CB.SCULK_SENSOR || oid === CB.SCULK_SHRIEKER || oid === KB.CALIBRATED_SCULK_SENSOR) { this.sculk.delete(key(x, y, z)); this.waves.delete(key(x, y, z)); this.sculkKind.delete(key(x, y, z)); }
      if (isDaylight(nid)) this.daylight.set(key(x, y, z), [x, y, z]);
      else if (isDaylight(oid)) this.daylight.delete(key(x, y, z));
    }
    if (oid === KB.TRIPWIRE || nid === KB.TRIPWIRE || oid === KB.TRIPWIRE_HOOK || nid === KB.TRIPWIRE_HOOK) this.tripChanged(x, y, z, old, v);
    if (oid === nid && oid !== B.REDSTONE_WIRE && !isRedstoneId(oid)) { this.updateNeighbors(x, y, z); return; }
    if (oid === B.REDSTONE_WIRE || nid === B.REDSTONE_WIRE) {
      if (oid === B.REDSTONE_WIRE && nid !== B.REDSTONE_WIRE) {
        for (const d of NEIGHBOR_TORCH_ORDER) { const [dx, dy, dz] = DIR6[d]; this.updateNeighbors(x + dx, y + dy, z + dz); }
        this.wirePower(x, y, z, blockMeta(old) & 15);
        this.wireCorners(x, y, z);
      } else if (nid === B.REDSTONE_WIRE && oid !== B.REDSTONE_WIRE) {
        this.wirePower(x, y, z, blockMeta(v) & 15);
        this.updateNeighbors(x, y + 1, z);
        this.updateNeighbors(x, y - 1, z);
        this.wireCorners(x, y, z);
      }
      if (nid === B.REDSTONE_WIRE || !isRedstoneId(nid)) { this.updateNeighbors(x, y, z); return; }
    }
    if (oid === B.LECTERN && blockMeta(old) & LECTERN_POWERED && nid !== B.LECTERN) this.updateNeighbors(x, y - 1, z);
    if (isTorch(oid) || isTorch(nid)) this.torchUpdates(x, y, z);
    if ((oid === B.LEVER || isButton(oid) || oid === KB.TRIPWIRE_HOOK) && blockMeta(old) & LEVER_ON) this.updateNeighborsAttach(x, y, z, blockMeta(old));
    if (isPlate(oid) && plateLevel(oid, blockMeta(old))) { this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z); }
    if (oid === B.OBSERVER && nid !== B.OBSERVER && blockMeta(old) & OBS_ON) this.frontUpdates(x, y, z, opp(blockMeta(old) & 7));
    if (isDiode(oid) && oid !== nid) this.frontUpdates(x, y, z, diodeOut(old));
    if (oid === B.COMPARATOR && nid !== B.COMPARATOR) this.compOut.delete(key(x, y, z));
    if (isDiode(nid)) { this.frontUpdates(x, y, z, diodeOut(v)); this.diodeCheck(x, y, z, v); }
    if (isTorch(nid)) this.neighborChanged(x, y, z);
    if (isLamp(nid)) this.neighborChanged(x, y, z);
    if (isBulbId(nid) && !isBulbId(oid)) this.neighborChanged(x, y, z);
    if (isTrapdoor(old) && !isTrapdoor(v)) this.tdPow.delete(key(x, y, z));
    if (isDoorId(nid) || isTrapdoorId(nid)) { if (isTrapdoor(v)) this.trapdoorCheck(x, y, z, v); else this.doorCheck(x, y, z, v); }
    if (isGate(nid) && !isGate(oid)) this.gateCheck(x, y, z, v);
    if (nid === B.TNT && oid !== B.TNT) this.neighborChanged(x, y, z);
    if (isShelf(nid) && oid !== nid) this.neighborChanged(x, y, z);
    if ((nid === B.POWERED_RAIL || nid === B.ACTIVATOR_RAIL) && oid !== nid) this.railPower(x, y, z, v);
    if (isPiston(nid) || nid === B.HOPPER || nid === B.DROPPER || nid === B.DISPENSER || nid === EB.CRAFTER) this.neighborChanged(x, y, z);
    if (oid === B.PISTON_HEAD && nid !== B.PISTON_HEAD) {
      const f = blockMeta(old) & 7, [dx, dy, dz] = DIR6[opp(f)];
      const bv = this.g(x + dx, y + dy, z + dz);
      if (isPiston(blockId(bv)) && (blockMeta(bv) & 7) === f && blockMeta(bv) & PISTON_EXT) this.h.breakBlock(x + dx, y + dy, z + dz);
    }
    if (isPiston(oid) && blockMeta(old) & PISTON_EXT && !isPiston(nid)) {
      const f = blockMeta(old) & 7, [dx, dy, dz] = DIR6[f];
      const hv = this.g(x + dx, y + dy, z + dz);
      if (blockId(hv) === B.PISTON_HEAD && (blockMeta(hv) & 7) === f) { this.h.setState(x + dx, y + dy, z + dz, 0); this.updateNeighbors(x + dx, y + dy, z + dz); }
    }
    this.updateNeighbors(x, y, z);
    if (isAnalogSource(oid) || isAnalogSource(nid)) this.containerChanged(x, y, z);
  }

  containerChanged(x: number, y: number, z: number): void {
    for (const d of [N, E, S, W]) {
      const [dx, , dz] = DIR6[d];
      const v = this.g(x + dx, y, z + dz);
      if (blockId(v) === B.COMPARATOR) this.notify(x + dx, y, z + dz);
      else if (isConductor(v)) { const v2 = this.g(x + 2 * dx, y, z + 2 * dz); if (blockId(v2) === B.COMPARATOR && diodeOut(v2) === opp(d)) this.notify(x + 2 * dx, y, z + 2 * dz); }
    }
  }

  private torchUpdates(x: number, y: number, z: number): void {
    for (const d of NEIGHBOR_TORCH_ORDER) { const [dx, dy, dz] = DIR6[d]; this.updateNeighbors(x + dx, y + dy, z + dz); }
  }

  private toggleUpdates(x: number, y: number, z: number, meta: number): void {
    this.updateNeighbors(x, y, z);
    this.updateNeighborsAttach(x, y, z, meta);
  }

  private updateNeighborsAttach(x: number, y: number, z: number, meta: number): void {
    const o = attachOut(meta & 7);
    const [dx, dy, dz] = DIR6[opp(o)];
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x + dx, y + dy, z + dz);
  }

  private frontUpdates(x: number, y: number, z: number, out: number): void {
    const [dx, dy, dz] = DIR6[out];
    this.notify(x + dx, y + dy, z + dz);
    this.updateNeighbors(x + dx, y + dy, z + dz, opp(out));
  }

  blockSignal(x: number, y: number, z: number, d: number): number {
    const v = this.g(x, y, z), id = blockId(v), m = blockMeta(v);
    if (isButton(id) || id === KB.TRIPWIRE_HOOK) return m & LEVER_ON ? 15 : 0;
    if (isPlate(id)) return plateLevel(id, m);
    if (id === KB.CALIBRATED_SCULK_SENSOR) return m & SENSOR_ACTIVE && d !== opp(FACE_TO_DIR6[(m >> 2) & 3]) ? sensorPower(m) : 0;
    switch (id) {
      case B.REDSTONE_WIRE: {
        if (!this.wiresSignal || d === D) return 0;
        const p = m & 15;
        if (!p) return 0;
        if (d === U) return p;
        return wireConnected(wireShape((a, b, c) => this.g(a, b, c), x, y, z), opp(d)) ? p : 0;
      }
      case B.REDSTONE_TORCH: return attachOut(m & 7) === d ? 0 : 15;
      case B.LEVER: return m & LEVER_ON ? 15 : 0;
      case B.REDSTONE_BLOCK: return 15;
      case B.REPEATER: return m & REP_POWERED && d === opp(diodeOut(v)) ? 15 : 0;
      case B.COMPARATOR: return d === opp(diodeOut(v)) ? this.compOut.get(key(x, y, z)) ?? 0 : 0;
      case B.OBSERVER: return m & OBS_ON && d === (m & 7) ? 15 : 0;
      case B.DETECTOR_RAIL: return m & RAIL_POWERED ? 15 : 0;
      case CB.SCULK_SENSOR: return m & SENSOR_ACTIVE ? sensorPower(m) : 0;
      case DB.TARGET: return m & 15;
      case EB.LIGHTNING_ROD: return m & ROD_POWERED && d === (m & 7) ? 15 : 0;
      case DB.DAYLIGHT_DETECTOR: case DB.DAYLIGHT_INVERTED: return m & 15;
      case DB.TRAPPED_CHEST: return Math.min(15, this.h.viewers?.(x, y, z) ?? 0);
      case B.LECTERN: return m & LECTERN_POWERED ? 15 : 0;
      default: return 0;
    }
  }

  directSignal(x: number, y: number, z: number, d: number): number {
    const v = this.g(x, y, z), id = blockId(v), m = blockMeta(v);
    if (isButton(id) || id === KB.TRIPWIRE_HOOK) return m & LEVER_ON && attachOut(m & 7) === d ? 15 : 0;
    if (isPlate(id)) return d === U ? plateLevel(id, m) : 0;
    if (id === KB.CALIBRATED_SCULK_SENSOR) return m & SENSOR_ACTIVE && d === U ? sensorPower(m) : 0;
    switch (id) {
      case B.REDSTONE_WIRE: case B.REPEATER: case B.COMPARATOR: case B.OBSERVER: return this.blockSignal(x, y, z, d);
      case B.REDSTONE_TORCH: return d === D ? this.blockSignal(x, y, z, d) : 0;
      case B.DETECTOR_RAIL: return m & RAIL_POWERED && d === U ? 15 : 0;
      case B.LEVER: return m & LEVER_ON && attachOut(m & 7) === d ? 15 : 0;
      case CB.SCULK_SENSOR: return m & SENSOR_ACTIVE && d === U ? sensorPower(m) : 0;
      case DB.TRAPPED_CHEST: return d === U ? Math.min(15, this.h.viewers?.(x, y, z) ?? 0) : 0;
      case EB.LIGHTNING_ROD: return m & ROD_POWERED && d === (m & 7) ? 15 : 0;
      case B.LECTERN: return d === U && m & LECTERN_POWERED ? 15 : 0;
      default: return 0;
    }
  }

  directSignalTo(x: number, y: number, z: number): number {
    let best = 0;
    for (let d = 0; d < 6 && best < 15; d++) { const [dx, dy, dz] = DIR6[d]; best = Math.max(best, this.directSignal(x + dx, y + dy, z + dz, d)); }
    return best;
  }

  signal(x: number, y: number, z: number, d: number): number {
    const v = this.g(x, y, z);
    if (!isConductor(v)) return this.blockSignal(x, y, z, d);
    const direct = this.directSignalTo(x, y, z);
    return blockId(v) === DB.TARGET ? Math.max(direct, blockMeta(v) & 15) : direct;
  }

  bestNeighborSignal(x: number, y: number, z: number): number {
    let best = 0;
    for (let d = 0; d < 6 && best < 15; d++) { const [dx, dy, dz] = DIR6[d]; best = Math.max(best, this.signal(x + dx, y + dy, z + dz, d)); }
    return best;
  }

  lensPower(x: number, y: number, z: number): [number, number] | null {
    const v = this.g(x, y, z), id = blockId(v);
    if (!id) return null;
    if (id === B.REDSTONE_WIRE) return [blockMeta(v) & 15, LENS_WIRE];
    if (isSignalSource(id)) { let o = 0; for (let d = 0; d < 6; d++) o = Math.max(o, this.blockSignal(x, y, z, d)); return [o, LENS_OUT]; }
    if (isRedstoneId(id) || isBulbId(id)) return [this.bestNeighborSignal(x, y, z), LENS_IN];
    if (!isConductor(v)) return null;
    let strong = 0, weak = 0;
    for (let d = 0; d < 6; d++) {
      const [dx, dy, dz] = DIR6[d], nx = x + dx, ny = y + dy, nz = z + dz;
      if (isWire(this.g(nx, ny, nz))) weak = Math.max(weak, this.directSignal(nx, ny, nz, d));
      else strong = Math.max(strong, this.directSignal(nx, ny, nz, d));
    }
    return strong ? [strong, LENS_STRONG] : weak ? [weak, LENS_WEAK] : null;
  }

  hasNeighborSignal(x: number, y: number, z: number): boolean {
    for (let d = 0; d < 6; d++) { const [dx, dy, dz] = DIR6[d]; if (this.signal(x + dx, y + dy, z + dz, d) > 0) return true; }
    return false;
  }

  private torchPowered(x: number, y: number, z: number, v: number): boolean {
    const toAttach = opp(attachOut(blockMeta(v) & 7));
    const [dx, dy, dz] = DIR6[toAttach];
    return this.signal(x + dx, y + dy, z + dz, toAttach) > 0;
  }

  private toggledTooOften(x: number, y: number, z: number, add: boolean): boolean {
    const k = key(x, y, z), now = this.h.tick();
    let a = this.toggles.get(k);
    if (!a) { if (!add) return false; this.toggles.set(k, (a = [])); }
    while (a.length && a[0] < now - 60) a.shift();
    if (add) a.push(now);
    if (!a.length) this.toggles.delete(k);
    return a.length >= 8;
  }

  private railPower(x: number, y: number, z: number, v: number): void {
    const id = blockId(v), m = blockMeta(v);
    const powered = this.hasNeighborSignal(x, y, z) || this.railChain(x, y, z, v, 0) || this.railChain(x, y, z, v, 1);
    if (powered === !!(m & RAIL_POWERED)) return;
    this.h.setState(x, y, z, makeBlock(id, powered ? m | RAIL_POWERED : m & ~RAIL_POWERED));
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x, y - 1, z);
    if (isAscending(m & 15)) this.updateNeighbors(x, y + 1, z);
  }

  private railChain(x: number, y: number, z: number, v: number, end: number): boolean {
    const id = blockId(v);
    let cx = x, cy = y, cz = z, px = x, pz = z, shape = blockMeta(v) & 15;
    const axis = RAIL_EXITS[shape][0][0] !== 0 || RAIL_EXITS[shape][1][0] !== 0 ? 'x' : 'z';
    let ex = RAIL_EXITS[shape][end];
    for (let depth = 0; depth < 8; depth++) {
      const nx = cx + ex[0], nz = cz + ex[2];
      let found = -1;
      for (const dy of [0, 1, -1]) if (blockId(this.g(nx, cy + dy, nz)) === id) { found = dy; break; }
      if (found === -1) return false;
      const ny = cy + found, nv = this.g(nx, ny, nz), ns = blockMeta(nv) & 15;
      const nAxis = RAIL_EXITS[ns][0][0] !== 0 || RAIL_EXITS[ns][1][0] !== 0 ? 'x' : 'z';
      if (nAxis !== axis) return false;
      if (this.hasNeighborSignal(nx, ny, nz)) return true;
      px = cx; pz = cz; cx = nx; cy = ny; cz = nz; shape = ns;
      const a = RAIL_EXITS[shape][0], b = RAIL_EXITS[shape][1];
      ex = cx + a[0] === px && cz + a[2] === pz ? b : a;
    }
    return false;
  }

  setDetector(x: number, y: number, z: number, on: boolean): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== B.DETECTOR_RAIL) return;
    const m = blockMeta(v);
    if (on) this.schedule(x, y, z, 20);
    if (on === !!(m & RAIL_POWERED)) return;
    this.h.setState(x, y, z, makeBlock(B.DETECTOR_RAIL, on ? m | RAIL_POWERED : m & ~RAIL_POWERED));
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x, y - 1, z);
  }

  private onTick(x: number, y: number, z: number, v: number): void {
    const id = blockId(v), m = blockMeta(v);
    if (id === B.DETECTOR_RAIL) { if (m & RAIL_POWERED) this.setDetector(x, y, z, this.h.cartAt(x, y, z)); return; }
    if (isTorch(id)) {
      const powered = this.torchPowered(x, y, z, v);
      if (id === B.REDSTONE_TORCH) {
        if (powered) {
          this.h.setState(x, y, z, makeBlock(B.UNLIT_REDSTONE_TORCH, m));
          this.torchUpdates(x, y, z);
          this.updateNeighbors(x, y, z);
          if (this.toggledTooOften(x, y, z, true)) { this.h.smoke(x, y, z); this.h.sound('redstone.burnout', x, y, z); this.schedule(x, y, z, 160); }
        }
      } else if (!powered && !this.toggledTooOften(x, y, z, false)) {
        this.h.setState(x, y, z, makeBlock(B.REDSTONE_TORCH, m));
        this.torchUpdates(x, y, z);
        this.updateNeighbors(x, y, z);
      }
      return;
    }
    if (id === DB.TARGET) { if (m & 15) { this.h.setState(x, y, z, makeBlock(id, m & ~15)); this.updateNeighbors(x, y, z); } return; }
    if (id === KB.TRIPWIRE) { if (m & TW_POWERED) this.tripCheck(x, y, z); return; }
    if (id === KB.TRIPWIRE_HOOK) { this.calcHook(x, y, z, false); return; }
    if (id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR) {
      const k = key(x, y, z), wave = this.waves.get(k), keep = id === KB.CALIBRATED_SCULK_SENSOR ? m & 12 : 0;
      if (m & SENSOR_ACTIVE) {
        this.h.setState(x, y, z, makeBlock(id, SENSOR_COOL | keep));
        this.sculkKind.delete(k);
        this.updateNeighbors(x, y, z); this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z);
        this.containerChanged(x, y, z);
        this.schedule(x, y, z, 10);
      } else if (m & SENSOR_COOL) { this.h.setState(x, y, z, makeBlock(id, keep)); this.updateNeighbors(x, y, z); }
      else if (wave && wave.due > this.h.tick()) this.schedule(x, y, z, wave.due - this.h.tick());
      else if (wave) {
        this.waves.delete(k);
        this.sculkKind.set(k, wave.kind);
        this.h.setState(x, y, z, makeBlock(id, SENSOR_ACTIVE | (wave.power << 4) | keep));
        this.updateNeighbors(x, y, z); this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z);
        this.containerChanged(x, y, z);
        this.schedule(x, y, z, id === KB.CALIBRATED_SCULK_SENSOR ? 10 : 30);
        this.h.sound('sculk.click', x, y, z);
        for (const [dx, dy, dz] of DIR6) if (isResonator(this.g(x + dx, y + dy, z + dz))) this.h.resonate?.(x + dx, y + dy, z + dz, wave.kind);
      }
      return;
    }
    if (isButton(id)) {
      if (m & LEVER_ON) { this.h.setState(x, y, z, makeBlock(id, m & ~LEVER_ON)); this.h.sound('button.off', x, y, z); this.toggleUpdates(x, y, z, m); }
      return;
    }
    if (isPlate(id)) {
      if (isWeightedPlate(id)) { if (m & 15) this.weighPlate(x, y, z); return; }
      if (!(m & PLATE_ON)) return;
      if (this.h.plateHasEntity(x, y, z, plateSensesAll(id))) { this.schedule(x, y, z, 20); return; }
      this.h.setState(x, y, z, makeBlock(id, m & ~PLATE_ON));
      this.h.sound('plate.off', x, y, z);
      this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z);
      return;
    }
    if (isLamp(id)) {
      if (id === B.REDSTONE_LAMP_LIT && !this.hasNeighborSignal(x, y, z)) this.h.setState(x, y, z, B.REDSTONE_LAMP);
      return;
    }
    if (id === B.REPEATER) {
      if (m & REP_LOCKED) return;
      const powered = !!(m & REP_POWERED), should = this.diodeInput(x, y, z, v) > 0;
      if (powered && !should) { this.h.setState(x, y, z, makeBlock(id, m & ~REP_POWERED)); this.frontUpdates(x, y, z, diodeOut(v)); }
      else if (!powered) {
        this.h.setState(x, y, z, makeBlock(id, m | REP_POWERED));
        this.frontUpdates(x, y, z, diodeOut(v));
        if (!should) this.schedule(x, y, z, repeaterDelay(v) * 2, -2);
      }
      return;
    }
    if (id === B.COMPARATOR) { this.refreshComparator(x, y, z, v); return; }
    if (id === B.OBSERVER) {
      const out = opp(m & 7);
      if (m & OBS_ON) this.h.setState(x, y, z, makeBlock(id, m & ~OBS_ON));
      else { this.h.setState(x, y, z, makeBlock(id, m | OBS_ON)); this.schedule(x, y, z, 2); }
      this.frontUpdates(x, y, z, out);
      return;
    }
    if (id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER) { this.h.dispense(x, y, z, v, m & 7); return; }
    if (id === B.LECTERN) { if (m & LECTERN_POWERED) { this.h.setState(x, y, z, makeBlock(id, m & ~LECTERN_POWERED)); this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z); } return; }
    if (id === EB.LIGHTNING_ROD) { if (m & ROD_POWERED) { this.h.setState(x, y, z, makeBlock(id, m & ~ROD_POWERED)); this.rodUpdates(x, y, z, m); } return; }
  }

  strikeRod(x: number, y: number, z: number): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== EB.LIGHTNING_ROD) return;
    this.h.setState(x, y, z, makeBlock(EB.LIGHTNING_ROD, blockMeta(v) | ROD_POWERED));
    this.rodUpdates(x, y, z, blockMeta(v));
    this.sched.delete(key(x, y, z));
    this.schedule(x, y, z, 8);
  }

  lecternPulse(x: number, y: number, z: number): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== B.LECTERN) return;
    this.h.setState(x, y, z, makeBlock(B.LECTERN, blockMeta(v) | LECTERN_POWERED));
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x, y - 1, z);
    this.schedule(x, y, z, 2);
  }

  private rodUpdates(x: number, y: number, z: number, m: number): void {
    const [dx, dy, dz] = DIR6[m & 7] ?? DIR6[U];
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x - dx, y - dy, z - dz);
  }

  hitTarget(x: number, y: number, z: number, power: number, ticks: number): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== DB.TARGET) return;
    const p = Math.max(1, Math.min(15, Math.round(power)));
    if ((blockMeta(v) & 15) !== p) { this.h.setState(x, y, z, makeBlock(DB.TARGET, p)); this.updateNeighbors(x, y, z); }
    this.sched.delete(key(x, y, z));
    this.schedule(x, y, z, ticks);
  }

  readonly daylight = new Map<string, [number, number, number]>();

  tickDaylight(level: (x: number, y: number, z: number, inverted: boolean) => number): void {
    for (const [k, [x, y, z]] of this.daylight) {
      if (!this.h.loaded(x, z)) continue;
      const v = this.g(x, y, z), id = blockId(v);
      if (!isDaylight(id)) { this.daylight.delete(k); continue; }
      const p = Math.max(0, Math.min(15, level(x, y, z, id === DB.DAYLIGHT_INVERTED)));
      if ((blockMeta(v) & 15) === p) continue;
      this.h.setState(x, y, z, makeBlock(id, p));
      this.updateNeighbors(x, y, z);
    }
  }

  chestViewers(x: number, y: number, z: number): void {
    this.updateNeighbors(x, y, z);
    this.updateNeighbors(x, y - 1, z);
  }

  observe(x: number, y: number, z: number): void {
    for (let d = 0; d < 6; d++) {
      const [dx, dy, dz] = DIR6[d];
      const nx = x + dx, ny = y + dy, nz = z + dz;
      const v = this.g(nx, ny, nz);
      if (blockId(v) !== B.OBSERVER || (blockMeta(v) & 7) !== opp(d)) continue;
      if (!(blockMeta(v) & OBS_ON) && !this.hasScheduled(nx, ny, nz)) this.schedule(nx, ny, nz, 2);
    }
  }

  private events: { x: number; y: number; z: number; type: number }[] = [];
  private eventKeys = new Set<string>();
  private moving: { x: number; y: number; z: number; v: number; due: number; pid: string }[] = [];
  private retracting = new Map<string, number>();

  private pistonSignal(x: number, y: number, z: number, facing: number): boolean {
    for (let d = 0; d < 6; d++) {
      if (d === facing) continue;
      const [dx, dy, dz] = DIR6[d];
      if (this.signal(x + dx, y + dy, z + dz, d) > 0) return true;
    }
    for (let d = 0; d < 6; d++) {
      if (d === D) continue;
      const [dx, dy, dz] = DIR6[d];
      if (this.signal(x + dx, y + 1 + dy, z + dz, d) > 0) return true;
    }
    return false;
  }

  private pistonCheck(x: number, y: number, z: number, v: number): void {
    const m = blockMeta(v), f = m & 7, ext = !!(m & PISTON_EXT);
    const k = key(x, y, z);
    if (this.eventKeys.has(k) || this.retracting.has(k)) return;
    const should = this.pistonSignal(x, y, z, f);
    if (should && !ext) { if (this.resolve(x, y, z, f, true)) { this.events.push({ x, y, z, type: 0 }); this.eventKeys.add(k); } }
    else if (!should && ext) { this.events.push({ x, y, z, type: 1 }); this.eventKeys.add(k); }
  }

  private resolve(x: number, y: number, z: number, f: number, extending: boolean): { push: [number, number, number][]; destroy: [number, number, number][] } | null {
    const pd = extending ? f : opp(f);
    const [pdx, pdy, pdz] = DIR6[pd];
    const [fx, fy, fz] = DIR6[f];
    const sx = extending ? x + fx : x + fx * 2, sy = extending ? y + fy : y + fy * 2, sz = extending ? z + fz : z + fz * 2;
    const push: [number, number, number][] = [];
    const destroy: [number, number, number][] = [];
    const pk = new Set<string>();
    const isBase = (a: number, b: number, c: number) => a === x && b === y && c === z;
    const can = (a: number, b: number, c: number, allowDestroy: boolean, where: number): boolean => {
      if (b < 0 || b >= WORLD_HEIGHT || b + pdy < 0 || b + pdy >= WORLD_HEIGHT || !this.h.loaded(a, c)) return false;
      if (this.h.guard && (!this.h.guard(x, z, a, c) || !this.h.guard(x, z, a + pdx, c + pdz))) return false;
      if (this.retracting.has(key(a, b, c))) return false;
      const r = pushReaction(this.g(a, b, c));
      if (r === 'block') return false;
      if (r === 'destroy') return allowDestroy;
      if (r === 'push_only') return where === AT_FRONT || (where === AT_START && extending);
      return true;
    };
    const empty = (a: number, b: number, c: number) => pushReaction(this.g(a, b, c)) === 'empty';
    const add = (a: number, b: number, c: number) => { push.push([a, b, c]); pk.add(key(a, b, c)); };
    const line = (ox: number, oy: number, oz: number, side = false): boolean => {
      let st = this.g(ox, oy, oz);
      if (empty(ox, oy, oz)) return true;
      if (!can(ox, oy, oz, false, side ? AT_SIDE : AT_START)) return true;
      if (isBase(ox, oy, oz) || pk.has(key(ox, oy, oz))) return true;
      let i = 1;
      if (i + push.length > 12) return false;
      while (isSticky(st)) {
        const bx = ox - pdx * i, by = oy - pdy * i, bz = oz - pdz * i;
        const old = st;
        st = this.g(bx, by, bz);
        if (empty(bx, by, bz) || !stickTogether(old, st) || !can(bx, by, bz, false, AT_BACK) || isBase(bx, by, bz)) break;
        i++;
        if (i + push.length > 12) return false;
      }
      let l = 0;
      for (let j = i - 1; j >= 0; j--) { add(ox - pdx * j, oy - pdy * j, oz - pdz * j); l++; }
      for (let i1 = 1; ; i1++) {
        const nx = ox + pdx * i1, ny = oy + pdy * i1, nz = oz + pdz * i1;
        const j1 = push.findIndex((q) => q[0] === nx && q[1] === ny && q[2] === nz);
        if (j1 > -1) {
          const head = push.slice(0, j1), mid = push.slice(push.length - l), tail = push.slice(j1, push.length - l);
          push.length = 0;
          push.push(...head, ...mid, ...tail);
          for (let k = 0; k <= j1 + l && k < push.length; k++) if (isSticky(this.g(...push[k])) && !branch(...push[k])) return false;
          return true;
        }
        if (empty(nx, ny, nz)) return true;
        if (!can(nx, ny, nz, true, AT_FRONT) || isBase(nx, ny, nz)) return false;
        if (pushReaction(this.g(nx, ny, nz)) === 'destroy') { destroy.push([nx, ny, nz]); return true; }
        if (push.length >= 12) return false;
        add(nx, ny, nz);
        l++;
      }
    };
    const riders: [number, number, number][] = [];
    const branch = (bx: number, by: number, bz: number): boolean => {
      const st = this.g(bx, by, bz);
      for (const d of JAVA_DIR_ORDER) {
        const [dx, dy, dz] = DIR6[d];
        const nx = bx + dx, ny = by + dy, nz = bz + dz;
        const nv = this.g(nx, ny, nz);
        const sup = riderSupport(nv);
        if (sup && nx + sup[0] === bx && ny + sup[1] === by && nz + sup[2] === bz && !pk.has(key(nx, ny, nz)) && !riders.some((q) => q[0] === nx && q[1] === ny && q[2] === nz)) { riders.push([nx, ny, nz]); continue; }
        if ((d >> 1) === (pd >> 1)) continue;
        if (stickTogether(nv, st) && !line(nx, ny, nz, true)) return false;
      }
      return true;
    };
    if (extending && (sy < 0 || sy >= WORLD_HEIGHT)) return null;
    if (!can(sx, sy, sz, false, AT_START)) {
      if (extending && pushReaction(this.g(sx, sy, sz)) === 'destroy') { destroy.push([sx, sy, sz]); return { push, destroy }; }
      if (empty(sx, sy, sz)) return { push, destroy };
      return null;
    }
    if (!line(sx, sy, sz)) return null;
    for (let k = 0; k < push.length; k++) if (isSticky(this.g(...push[k])) && !branch(...push[k])) return null;
    for (const [a, b, c] of riders) {
      const tx = a + pdx, ty = b + pdy, tz = c + pdz;
      if (pk.has(key(a, b, c)) || push.length >= 12 || destroy.some((q) => q[0] === a && q[1] === b && q[2] === c)) continue;
      if (!pk.has(key(tx, ty, tz)) && !empty(tx, ty, tz) && !(isBase(tx, ty, tz) && !extending)) continue;
      add(a, b, c);
    }
    return { push, destroy };
  }

  tickBlockEvents(): void {
    let n = 0;
    while (this.events.length && n++ < 4096) {
      const e = this.events.shift()!;
      this.eventKeys.delete(key(e.x, e.y, e.z));
      const v = this.g(e.x, e.y, e.z);
      if (!isPiston(blockId(v))) continue;
      this.pistonEvent(e.x, e.y, e.z, v, e.type);
    }
  }

  private pistonEvent(x: number, y: number, z: number, v: number, type: number): void {
    const id = blockId(v), m = blockMeta(v), f = m & 7;
    const powered = this.pistonSignal(x, y, z, f);
    const [dx, dy, dz] = DIR6[f];
    const pid = key(x, y, z);
    if (type === 0) {
      if (!powered || m & PISTON_EXT) return;
      const r = this.resolve(x, y, z, f, true);
      if (!r) return;
      const head = makeBlock(B.PISTON_HEAD, f | (id === B.STICKY_PISTON ? 8 : 0));
      this.h.setState(x, y, z, makeBlock(id, m | PISTON_EXT));
      this.moveBlocks(x, y, z, f, r, pid, [x + dx, y + dy, z + dz, head]);
      this.h.sound('piston.out', x, y, z);
      return;
    }
    if (powered || !(m & PISTON_EXT)) return;
    const hx = x + dx, hy = y + dy, hz = z + dz;
    const headMv = this.moving.find((mv) => mv.pid === pid && mv.x === hx && mv.y === hy && mv.z === hz);
    if (headMv) { this.moving = this.moving.filter((mv) => mv !== headMv); this.h.setState(hx, hy, hz, 0); this.updateNeighbors(hx, hy, hz); }
    this.h.setState(x, y, z, makeBlock(id, m & ~PISTON_EXT));
    this.retracting.set(pid, this.h.tick() + 2);
    this.updateNeighbors(x, y, z);
    const hv = this.g(hx, hy, hz), isHead = blockId(hv) === B.PISTON_HEAD;
    const anim: number[] = isHead ? [hx, hy, hz, x, y, z, hv] : [];
    if (id === B.STICKY_PISTON) {
      const tx = hx + dx, ty = hy + dy, tz = hz + dz;
      const two = this.moving.find((mv) => mv.pid === pid && mv.x === tx && mv.y === ty && mv.z === tz);
      if (two) {
        this.moving = this.moving.filter((mv) => mv !== two);
        this.place(two);
        if (anim.length) this.h.animate(anim);
        this.h.sound('piston.in', x, y, z);
        return;
      }
      if (isHead) this.h.setState(hx, hy, hz, 0);
      const r = this.resolve(x, y, z, f, false);
      if (r && r.push.length) { this.moveBlocks(x, y, z, opp(f), r, pid, null, anim); this.h.sound('piston.in', x, y, z); return; }
      if (anim.length) this.h.animate(anim);
      this.h.sound('piston.in', x, y, z);
      if (isHead) this.updateNeighbors(hx, hy, hz);
      return;
    }
    if (anim.length) this.h.animate(anim);
    this.h.sound('piston.in', x, y, z);
    if (isHead) { this.h.setState(hx, hy, hz, 0); this.updateNeighbors(hx, hy, hz); }
  }

  private moveBlocks(x: number, y: number, z: number, dir: number, r: { push: [number, number, number][]; destroy: [number, number, number][] }, pid: string, head: [number, number, number, number] | null, anim: number[] = []): void {
    const [dx, dy, dz] = DIR6[dir];
    const states = r.push.map(([a, b, c]) => this.g(a, b, c));
    if (this.h.dupeTnt) {
      for (let k = 0; k < r.push.length; k++) {
        if (blockId(states[k]) !== B.TNT) continue;
        const [a, b, c] = r.push[k];
        const hit = r.push.some(([q, w, e], j) => riderSupport(states[j]) && Math.abs(q - a) + Math.abs(w - b) + Math.abs(e - c) === 1);
        if (hit) this.h.dupeTnt(a, b, c);
      }
    }
    for (let k = r.destroy.length - 1; k >= 0; k--) this.h.breakBlock(...r.destroy[k]);
    const left = new Set(r.push.map(([a, b, c]) => key(a, b, c)));
    const due = this.h.tick() + 2;
    const cells: MoveCell[] = [];
    for (let k = r.push.length - 1; k >= 0; k--) {
      const [a, b, c] = r.push[k];
      const tx = a + dx, ty = b + dy, tz = c + dz;
      left.delete(key(tx, ty, tz));
      this.h.setState(tx, ty, tz, B.MOVING_PISTON);
      this.moving.push({ x: tx, y: ty, z: tz, v: states[k], due, pid });
      cells.push({ x: tx, y: ty, z: tz, sticky: isSticky(states[k]), slime: blockId(states[k]) === B.SLIME_BLOCK, ghost: !getBlock(states[k]).solid });
      anim.push(a, b, c, tx, ty, tz, states[k]);
    }
    if (head) {
      left.delete(key(head[0], head[1], head[2]));
      this.h.setState(head[0], head[1], head[2], B.MOVING_PISTON);
      this.moving.push({ x: head[0], y: head[1], z: head[2], v: head[3], due, pid });
      cells.push({ x: head[0], y: head[1], z: head[2], sticky: false });
      anim.push(x, y, z, head[0], head[1], head[2], head[3]);
    }
    for (const k of left) { const [a, b, c] = k.split(',').map(Number); this.h.setState(a, b, c, 0); }
    if (cells.length) this.motion.push({ cells, dir, step: 0 });
    this.stepMotion(this.motion[this.motion.length - 1]);
    if (anim.length) this.h.animate(anim);
    for (let k = r.destroy.length - 1; k >= 0; k--) this.updateNeighbors(...r.destroy[k]);
    for (let k = r.push.length - 1; k >= 0; k--) this.updateNeighbors(...r.push[k]);
    if (head) { this.updateNeighbors(head[0], head[1], head[2]); this.updateNeighbors(x, y, z); }
  }

  private motion: { cells: MoveCell[]; dir: number; step: number }[] = [];

  private stepMotion(mo: { cells: MoveCell[]; dir: number; step: number } | undefined): void {
    if (!mo) return;
    mo.step++;
    this.h.moveEntities(mo.cells, mo.dir, (mo.step - 1) * 0.5, mo.step * 0.5);
  }

  private place(mv: { x: number; y: number; z: number; v: number }): void {
    if (blockId(this.g(mv.x, mv.y, mv.z)) !== B.MOVING_PISTON) return;
    const lit = blockId(mv.v) === B.OBSERVER && !!(blockMeta(mv.v) & OBS_ON);
    this.arrivals(mv.x, mv.y, mv.z, lit ? makeBlock(B.OBSERVER, blockMeta(mv.v) & ~OBS_ON) : mv.v);
    if (blockId(mv.v) === B.OBSERVER && !lit) this.schedule(mv.x, mv.y, mv.z, 2);
    this.notify(mv.x, mv.y, mv.z);
  }

  arrivals: (x: number, y: number, z: number, v: number) => void = () => {};
  onHopper: (x: number, y: number, z: number) => void = () => {};

  tickMoving(): void {
    for (const mo of this.motion) if (mo.step < 2) this.stepMotion(mo);
    this.motion = this.motion.filter((mo) => mo.step < 2);
    const now = this.h.tick();
    if (this.retracting.size) {
      for (const [k, due] of [...this.retracting]) {
        if (due > now) continue;
        this.retracting.delete(k);
        const [x, y, z] = k.split(',').map(Number);
        this.neighborChanged(x, y, z);
        this.observe(x, y, z);
        this.updateNeighbors(x, y, z);
        this.notify(x, y, z);
      }
    }
    if (!this.moving.length) return;
    const keep: typeof this.moving = [];
    const done: typeof this.moving = [];
    for (const mv of this.moving) (mv.due <= now ? done : keep).push(mv);
    this.moving = keep;
    this.arriving = new Set(done.map((mv) => key(mv.x, mv.y, mv.z)));
    try { for (const mv of done) { this.place(mv); this.arriving.delete(key(mv.x, mv.y, mv.z)); } } finally { this.arriving = null; }
    this.afterArrivals();
  }

  /** Positions still holding a moving block that finishes this tick; Java treats these as solid support while the batch lands. */
  arriving: Set<string> | null = null;
  afterArrivals: () => void = () => {};

  get movingCount(): number { return this.moving.length; }

  private diodeInput(x: number, y: number, z: number, v: number): number {
    const back = opp(diodeOut(v));
    const [dx, dy, dz] = DIR6[back];
    const bx = x + dx, by = y + dy, bz = z + dz;
    let i = this.signal(bx, by, bz, back);
    const bv = this.g(bx, by, bz);
    if (i < 15 && isWire(bv)) i = Math.max(i, blockMeta(bv) & 15);
    if (blockId(v) === B.COMPARATOR) {
      const a = this.analogAt(bx, by, bz);
      if (a >= 0) i = a;
      else if (i < 15 && isConductor(bv)) { const a2 = this.analogAt(bx + dx, by + dy, bz + dz); if (a2 >= 0) i = a2; }
    }
    return i;
  }

  private analogAt(x: number, y: number, z: number): number {
    const id = blockId(this.g(x, y, z));
    if (!isAnalogSource(id)) return -1;
    if (id === B.CAULDRON) { const m = blockMeta(this.g(x, y, z)); return m & 4 ? 3 : m & 3; }
    if (isBulbId(id)) return blockMeta(this.g(x, y, z)) & BULB_UNLIT ? 0 : 15;
    if (isStatue(id)) return statuePose(this.g(x, y, z)) + 1;
    if (id === DB.JUKEBOX) return this.h.disc?.(x, y, z) ?? 0;
    if (id === VB.CREAKING_HEART) return this.h.heartSignal?.(x, y, z) ?? 0;
    if (id === B.LECTERN) return blockMeta(this.g(x, y, z)) & LECTERN_BOOK ? this.h.lecternSignal?.(x, y, z) ?? 0 : 0;
    if (isShelf(id)) return this.h.shelfSignal?.(x, y, z) ?? 0;
    if (id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR) return blockMeta(this.g(x, y, z)) & SENSOR_ACTIVE ? this.sculkKind.get(key(x, y, z)) ?? 0 : 0;
    if (id === EB.CRAFTER) return this.h.crafterSlots?.(x, y, z) ?? 0;
    if (id === B.CAKE) return (7 - (blockMeta(this.g(x, y, z)) & 7)) * 2;
    if (isCandleCake(id)) return 14;
    if (id === B.COMPOSTER) return Math.min(8, blockMeta(this.g(x, y, z)) & 15);
    if (id === CB.END_PORTAL_FRAME) return blockMeta(this.g(x, y, z)) & FRAME_EYE ? 15 : 0;
    if (id === CB.RESPAWN_ANCHOR) return Math.floor((Math.min(4, blockMeta(this.g(x, y, z)) & 7) / 4) * 15);
    if (isHive(id)) return honeyLevel(this.g(x, y, z));
    if (id === WB.BEE_NEST_FULL || id === WB.BEEHIVE_FULL) return 5;
    const items = this.h.container(x, y, z);
    return items ? analogOf(items) : 0;
  }

  private sideInput(x: number, y: number, z: number, v: number, diodesOnly: boolean): number {
    const out = diodeOut(v);
    let best = 0;
    for (const s of out === N || out === S ? [W, E] : [N, S]) {
      const [dx, dy, dz] = DIR6[s];
      const nv = this.g(x + dx, y + dy, z + dz), nid = blockId(nv);
      if (diodesOnly ? !isDiode(nid) : !isSignalSource(nid)) continue;
      const p = nid === B.REDSTONE_BLOCK ? 15 : nid === B.REDSTONE_WIRE ? blockMeta(nv) & 15 : this.directSignal(x + dx, y + dy, z + dz, s);
      best = Math.max(best, p);
    }
    return best;
  }

  private repeaterLockCheck(x: number, y: number, z: number, v: number): void {
    const locked = this.sideInput(x, y, z, v, true) > 0;
    const m = blockMeta(v);
    if (locked !== !!(m & REP_LOCKED)) this.h.setState(x, y, z, makeBlock(B.REPEATER, locked ? m | REP_LOCKED : m & ~REP_LOCKED));
  }

  private compOutput(x: number, y: number, z: number, v: number): number {
    const i = this.diodeInput(x, y, z, v);
    if (i === 0) return 0;
    const j = this.sideInput(x, y, z, v, false);
    if (j > i) return 0;
    return blockMeta(v) & CMP_SUB ? i - j : i;
  }

  private shouldTurnOn(x: number, y: number, z: number, v: number): boolean {
    const i = this.diodeInput(x, y, z, v);
    if (blockId(v) === B.REPEATER) return i > 0;
    if (i === 0) return false;
    const j = this.sideInput(x, y, z, v, false);
    return i > j || (i === j && !(blockMeta(v) & CMP_SUB));
  }

  private prioritized(x: number, y: number, z: number, v: number): boolean {
    const out = diodeOut(v);
    const [dx, dy, dz] = DIR6[out];
    const f = this.g(x + dx, y + dy, z + dz);
    return isDiode(blockId(f)) && diodeOut(f) !== opp(out);
  }

  private diodeCheck(x: number, y: number, z: number, v: number): void {
    const id = blockId(v), m = blockMeta(v);
    if (id === B.REPEATER) {
      if (m & REP_LOCKED) return;
      const powered = !!(m & REP_POWERED);
      if (powered !== this.shouldTurnOn(x, y, z, v) && !this.hasScheduled(x, y, z)) {
        this.schedule(x, y, z, repeaterDelay(v) * 2, this.prioritized(x, y, z, v) ? -3 : powered ? -2 : -1);
      }
      return;
    }
    if (this.hasScheduled(x, y, z)) return;
    const out = this.compOutput(x, y, z, v);
    const stored = this.compOut.get(key(x, y, z)) ?? 0;
    if (out !== stored || !!(m & CMP_POWERED) !== this.shouldTurnOn(x, y, z, v)) this.schedule(x, y, z, 2, this.prioritized(x, y, z, v) ? -1 : 0);
  }

  private refreshComparator(x: number, y: number, z: number, v: number): void {
    const k = key(x, y, z);
    const out = this.compOutput(x, y, z, v);
    const old = this.compOut.get(k) ?? 0;
    if (out) this.compOut.set(k, out); else this.compOut.delete(k);
    const m = blockMeta(v);
    if (old !== out || !(m & CMP_SUB)) {
      const should = this.shouldTurnOn(x, y, z, v), powered = !!(m & CMP_POWERED);
      if (powered && !should) this.h.setState(x, y, z, makeBlock(B.COMPARATOR, m & ~CMP_POWERED));
      else if (!powered && should) this.h.setState(x, y, z, makeBlock(B.COMPARATOR, m | CMP_POWERED));
      this.frontUpdates(x, y, z, diodeOut(v));
    }
  }

  private tdPow = new Map<string, boolean>();
  trapdoorPowered(x: number, y: number, z: number): boolean { return this.tdPow.get(key(x, y, z)) === true; }

  private trapdoorCheck(x: number, y: number, z: number, v: number): void {
    const powered = this.hasNeighborSignal(x, y, z);
    const k = key(x, y, z), prev = this.tdPow.get(k);
    this.tdPow.set(k, powered);
    if (prev === undefined ? !powered : prev === powered) return;
    const m = blockMeta(v), open = !!(m & TD_OPEN);
    if (open === powered) return;
    this.h.setState(x, y, z, makeBlock(blockId(v), powered ? m | TD_OPEN : m & ~TD_OPEN));
    this.h.sound(powered ? 'door.open' : 'door.close', x, y, z);
  }

  private gateCheck(x: number, y: number, z: number, v: number): void {
    const m = blockMeta(v), powered = this.hasNeighborSignal(x, y, z);
    if (powered === !!(m & GATE_POWERED)) return;
    const open = !!(m & GATE_OPEN);
    const nm = powered ? m | GATE_POWERED | GATE_OPEN : m & ~(GATE_POWERED | GATE_OPEN);
    this.h.setState(x, y, z, makeBlock(blockId(v), nm));
    if (open !== powered) this.h.sound(powered ? 'gate.open' : 'gate.close', x, y, z);
  }

  private doorCheck(x: number, y: number, z: number, v: number): void {
    const m = blockMeta(v);
    const by = m & DOOR_UPPER ? y - 1 : y;
    const lower = this.g(x, by, z), upper = this.g(x, by + 1, z);
    if (!isDoorBlock(lower) || !isDoorBlock(upper)) return;
    const powered = this.hasNeighborSignal(x, by, z) || this.hasNeighborSignal(x, by + 1, z);
    if (powered === !!(blockMeta(lower) & DOOR_POWERED)) return;
    const open = !!(blockMeta(lower) & DOOR_OPEN);
    for (const [yy, dv] of [[by, lower], [by + 1, upper]] as const) {
      let nm = blockMeta(dv);
      nm = powered ? nm | DOOR_POWERED : nm & ~DOOR_POWERED;
      nm = powered ? nm | DOOR_OPEN : nm & ~DOOR_OPEN;
      this.h.setState(x, yy, z, makeBlock(blockId(dv), nm));
    }
    if (open !== powered) this.h.sound(powered ? 'door.open' : 'door.close', x, by, z);
  }

  private wireSource(x: number, y: number, z: number): number {
    this.wiresSignal = false;
    const s = this.bestNeighborSignal(x, y, z);
    this.wiresSignal = true;
    return s;
  }

  private wirePower(x: number, y: number, z: number, cur: number): void {
    let t = this.wireSource(x, y, z);
    if (t < 15) t = Math.max(t, this.wireIncoming(x, y, z));
    if (t === cur) return;
    const v = this.g(x, y, z);
    if (isWire(v) && (blockMeta(v) & 15) === cur) this.h.setState(x, y, z, makeBlock(B.REDSTONE_WIRE, t));
    const pts: [number, number, number][] = [[x, y, z]];
    for (const d of NEIGHBOR_TORCH_ORDER) { const [dx, dy, dz] = DIR6[d]; pts.push([x + dx, y + dy, z + dz]); }
    for (const [a, b, c] of javaHashOrder(pts)) this.updateNeighbors(a, b, c);
  }

  private wireIncoming(x: number, y: number, z: number): number {
    const pw = (v: number) => (isWire(v) ? blockMeta(v) & 15 : 0);
    const roof = isConductor(this.g(x, y + 1, z));
    let s = 0;
    for (const d of [N, E, S, W]) {
      const [dx, , dz] = DIR6[d];
      const nv = this.g(x + dx, y, z + dz);
      s = Math.max(s, pw(nv));
      if (isConductor(nv)) { if (!roof) s = Math.max(s, pw(this.g(x + dx, y + 1, z + dz))); }
      else s = Math.max(s, pw(this.g(x + dx, y - 1, z + dz)));
    }
    return Math.max(0, s - 1);
  }

  private wireCorners(x: number, y: number, z: number): void {
    for (const d of [N, E, S, W]) { const [dx, , dz] = DIR6[d]; this.wireCorner(x + dx, y, z + dz); }
    for (const d of [N, E, S, W]) {
      const [dx, , dz] = DIR6[d];
      this.wireCorner(x + dx, isConductor(this.g(x + dx, y, z + dz)) ? y + 1 : y - 1, z + dz);
    }
  }

  private wireCorner(x: number, y: number, z: number): void {
    if (!isWire(this.g(x, y, z))) return;
    this.updateNeighbors(x, y, z);
    for (const d of NEIGHBOR_TORCH_ORDER) { const [dx, dy, dz] = DIR6[d]; this.updateNeighbors(x + dx, y + dy, z + dz); }
  }

  solveWires(starts: [number, number, number][]): void {
    const get: Getter = (a, b, c) => this.g(a, b, c);
    const net = new Map<string, [number, number, number]>();
    const q: [number, number, number][] = [];
    for (const p of starts) { const k = key(p[0], p[1], p[2]); if (!net.has(k) && isWire(this.g(p[0], p[1], p[2]))) { net.set(k, p); q.push(p); } }
    while (q.length) {
      const [x, y, z] = q.pop()!;
      wireLinks(get, x, y, z, this.links);
      for (const n of this.links) {
        const k = key(n[0], n[1], n[2]);
        if (net.has(k) || !this.h.loaded(n[0], n[2])) continue;
        net.set(k, [n[0], n[1], n[2]]);
        q.push([n[0], n[1], n[2]]);
        if (net.size > 20000) break;
      }
    }
    if (!net.size) return;
    const pow = new Map<string, number>();
    const buckets: string[][] = Array.from({ length: 16 }, () => []);
    for (const [k, [x, y, z]] of net) { const s = this.wireSource(x, y, z); pow.set(k, s); if (s > 0) buckets[s].push(k); }
    for (let lv = 15; lv >= 2; lv--) {
      for (const k of buckets[lv]) {
        if (pow.get(k) !== lv) continue;
        const [x, y, z] = net.get(k)!;
        wireLinks(get, x, y, z, this.links, true);
        for (const n of this.links) {
          const nk = key(n[0], n[1], n[2]);
          const cur = pow.get(nk);
          if (cur === undefined || cur >= lv - 1) continue;
          pow.set(nk, lv - 1);
          buckets[lv - 1].push(nk);
        }
      }
    }
    const changed: { k: string; p: [number, number, number]; old: number; now: number }[] = [];
    for (const [k, p] of net) {
      const v = this.g(p[0], p[1], p[2]);
      const old = blockMeta(v) & 15, now = pow.get(k)!;
      if (old !== now) changed.push({ k, p, old, now });
    }
    if (!changed.length) return;
    changed.sort((a, b) => Math.max(b.now, b.old) - Math.max(a.now, a.old));
    for (const c of changed) this.h.setState(c.p[0], c.p[1], c.p[2], makeBlock(B.REDSTONE_WIRE, c.now));
    const prev = this.solving;
    this.solving = new Set(net.keys());
    try {
      const done = new Set<string>();
      const upd = (x: number, y: number, z: number) => { const k = key(x, y, z); if (done.has(k)) return; done.add(k); this.updateNeighbors(x, y, z); };
      for (const c of changed) {
        const [x, y, z] = c.p;
        upd(x, y, z);
        for (const [dx, dy, dz] of DIR6) upd(x + dx, y + dy, z + dz);
      }
    } finally { this.solving = prev; }
  }

  use(x: number, y: number, z: number, v: number): boolean {
    const id = blockId(v), m = blockMeta(v);
    if (id === B.LEVER) {
      const nm = m ^ LEVER_ON;
      this.h.setState(x, y, z, makeBlock(id, nm));
      this.h.sound(nm & LEVER_ON ? 'lever.on' : 'lever.off', x, y, z);
      this.toggleUpdates(x, y, z, nm);
      return true;
    }
    if (isButton(id)) {
      if (m & LEVER_ON) return true;
      this.h.setState(x, y, z, makeBlock(id, m | LEVER_ON));
      this.h.sound('button.on', x, y, z);
      this.toggleUpdates(x, y, z, m);
      this.schedule(x, y, z, isWoodButton(id) ? 30 : 20);
      return true;
    }
    if (id === B.REPEATER) {
      const d = ((m >> 2) & 3) + 1 & 3, nv = makeBlock(id, (m & ~12) | (d << 2));
      this.h.setState(x, y, z, nv);
      this.h.sound('click', x, y, z);
      this.frontUpdates(x, y, z, diodeOut(nv));
      this.updateNeighbors(x, y, z);
      return true;
    }
    if (id === B.COMPARATOR) {
      const nm = m ^ CMP_SUB;
      this.h.setState(x, y, z, makeBlock(id, nm));
      this.h.sound('click', x, y, z);
      this.refreshComparator(x, y, z, makeBlock(id, nm));
      return true;
    }
    return false;
  }

  pressPlate(x: number, y: number, z: number): void {
    const v = this.g(x, y, z), id = blockId(v), m = blockMeta(v);
    if (isWeightedPlate(id)) { if (!(m & 15)) this.weighPlate(x, y, z); return; }
    if (!isPlate(id) || m & PLATE_ON) return;
    this.h.setState(x, y, z, makeBlock(id, m | PLATE_ON));
    this.h.sound('plate.on', x, y, z);
    this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z);
    this.schedule(x, y, z, 20);
  }

  private weighPlate(x: number, y: number, z: number): void {
    const v = this.g(x, y, z), id = blockId(v), m = blockMeta(v);
    const lv = weightLevel(id, this.h.plateCount?.(x, y, z) ?? 0);
    if (lv !== (m & 15)) {
      this.h.setState(x, y, z, makeBlock(id, (m & ~15) | lv));
      if (!lv !== !(m & 15)) this.h.sound(lv ? 'plate.on' : 'plate.off', x, y, z);
      this.updateNeighbors(x, y, z); this.updateNeighbors(x, y - 1, z);
    }
    if (lv) this.schedule(x, y, z, 10);
  }

  tripTouch(x: number, y: number, z: number): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== KB.TRIPWIRE || blockMeta(v) & TW_POWERED) return;
    this.tripCheck(x, y, z);
  }

  private tripCheck(x: number, y: number, z: number): void {
    const m = blockMeta(this.g(x, y, z));
    const has = this.h.tripwireHasEntity?.(x, y, z, !!(m & TW_ATTACHED)) ?? false;
    const nm = has ? m | TW_POWERED : m & ~TW_POWERED;
    if (nm !== m) { this.h.setState(x, y, z, makeBlock(KB.TRIPWIRE, nm)); this.tripSource(x, y, z, false); }
    if (has) this.schedule(x, y, z, 10);
  }

  private hooksFrom(x: number, y: number, z: number): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const d of [N, E, S, W]) {
      const [dx, , dz] = DIR6[d];
      for (let i = 1; i <= 41; i++) {
        const w = this.g(x + dx * i, y, z + dz * i), id = blockId(w);
        if (id === KB.TRIPWIRE) continue;
        if (id === KB.TRIPWIRE_HOOK && attachOut(blockMeta(w) & 7) === opp(d)) out.push([x + dx * i, y, z + dz * i]);
        break;
      }
    }
    return out;
  }

  private tripSource(x: number, y: number, z: number, pulse: boolean): void {
    for (const [hx, hy, hz] of this.hooksFrom(x, y, z)) {
      this.calcHook(hx, hy, hz, pulse);
      if (pulse) this.schedule(hx, hy, hz, 10);
    }
  }

  private tripChanged(x: number, y: number, z: number, old: number, v: number): void {
    const oid = blockId(old), nid = blockId(v);
    if (nid === KB.TRIPWIRE_HOOK && oid !== KB.TRIPWIRE_HOOK) { this.calcHook(x, y, z, false); return; }
    if (oid === KB.TRIPWIRE_HOOK && nid !== KB.TRIPWIRE_HOOK) {
      const dir = attachOut(blockMeta(old) & 7);
      if (dir === U || dir === D) return;
      const [dx, , dz] = DIR6[dir];
      for (let i = 1; i <= 41; i++) {
        const w = this.g(x + dx * i, y, z + dz * i), id = blockId(w);
        if (id === KB.TRIPWIRE) { if (blockMeta(w) & TW_ATTACHED) this.h.setState(x + dx * i, y, z + dz * i, makeBlock(KB.TRIPWIRE, blockMeta(w) & ~TW_ATTACHED)); continue; }
        if (id === KB.TRIPWIRE_HOOK) this.calcHook(x + dx * i, y, z + dz * i, false);
        break;
      }
      return;
    }
    if (nid === KB.TRIPWIRE) { this.tripSource(x, y, z, false); return; }
    if (oid === KB.TRIPWIRE) this.tripSource(x, y, z, !(blockMeta(old) & TW_DISARMED) && !!(blockMeta(old) & TW_ATTACHED));
  }

  private calcHook(x: number, y: number, z: number, pulse: boolean): void {
    const v = this.g(x, y, z);
    if (blockId(v) !== KB.TRIPWIRE_HOOK) return;
    const dir = attachOut(blockMeta(v) & 7);
    if (dir === U || dir === D) return;
    const [dx, , dz] = DIR6[dir];
    let far = -1, on = false, n = 0;
    for (let i = 1; i <= 41; i++) {
      const w = this.g(x + dx * i, y, z + dz * i), id = blockId(w);
      if (id === KB.TRIPWIRE_HOOK) { if (attachOut(blockMeta(w) & 7) === opp(dir)) far = i; break; }
      if (id !== KB.TRIPWIRE) break;
      n = i;
      const wm = blockMeta(w);
      if (wm & TW_POWERED && !(wm & TW_DISARMED)) on = true;
    }
    const attached = far > 1;
    on = (attached && on) || pulse;
    this.setHook(x, y, z, attached, on);
    if (attached) this.setHook(x + dx * far, y, z + dz * far, attached, on);
    for (let i = 1; i <= n; i++) {
      const wm = blockMeta(this.g(x + dx * i, y, z + dz * i)), nm = attached ? wm | TW_ATTACHED : wm & ~TW_ATTACHED;
      if (nm !== wm) this.h.setState(x + dx * i, y, z + dz * i, makeBlock(KB.TRIPWIRE, nm));
    }
  }

  private setHook(x: number, y: number, z: number, attached: boolean, on: boolean): void {
    const m = blockMeta(this.g(x, y, z)), nm = (m & 7) | (attached ? HOOK_ATTACHED : 0) | (on ? LEVER_ON : 0);
    if (nm === m) return;
    this.h.setState(x, y, z, makeBlock(KB.TRIPWIRE_HOOK, nm));
    if ((nm ^ m) & HOOK_ATTACHED) this.h.sound(attached ? 'tripwire.attach' : 'tripwire.detach', x, y, z);
    if ((nm ^ m) & LEVER_ON) { this.h.sound(on ? 'tripwire.click_on' : 'tripwire.click_off', x, y, z); this.toggleUpdates(x, y, z, nm); }
  }

  private calInput(x: number, y: number, z: number, m: number): number {
    const d = FACE_TO_DIR6[(m >> 2) & 3], [dx, dy, dz] = DIR6[d];
    let i = this.signal(x + dx, y + dy, z + dz, d);
    const bv = this.g(x + dx, y + dy, z + dz);
    if (i < 15 && isWire(bv)) i = Math.max(i, blockMeta(bv) & 15);
    return i;
  }

  readonly sculk = new Map<string, [number, number, number, number]>();

  sculkNear(x: number, y: number, z: number, r: number, kind: number): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const [k, [sx, sy, sz, id]] of this.sculk) {
      if (id !== kind || (sx - x) ** 2 + (sy - y) ** 2 + (sz - z) ** 2 > r * r) continue;
      if (blockId(this.g(sx, sy, sz)) !== id) { this.sculk.delete(k); continue; }
      out.push([sx, sy, sz]);
    }
    return out;
  }

  private waves = new Map<string, { due: number; power: number; kind: number; d2: number; at: number }>();
  private sculkKind = new Map<string, number>();

  vibrate(x: number, y: number, z: number, kind = 1, self?: boolean): [number, number, number][] {
    if (!this.sculk.size) return [];
    const hit: [number, number, number][] = [];
    const now = this.h.tick();
    const near = [...this.sculkNear(x, y, z, 8, CB.SCULK_SENSOR).map((p) => [...p, 8]), ...this.sculkNear(x, y, z, 16, KB.CALIBRATED_SCULK_SENSOR).map((p) => [...p, 16])];
    for (const [sx, sy, sz, range] of near) {
      const m = blockMeta(this.g(sx, sy, sz));
      if (m & (SENSOR_ACTIVE | SENSOR_COOL) || (self && sx === x && sy === y && sz === z)) continue;
      if (occluded((a, b, c) => this.g(a, b, c), x, y, z, sx, sy, sz)) continue;
      if (range === 16) { const want = this.calInput(sx, sy, sz, m); if (want && want !== kind) continue; }
      const k = key(sx, sy, sz), d2 = (sx - x) ** 2 + (sy - y) ** 2 + (sz - z) ** 2;
      const cur = this.waves.get(k), busy = !!cur && cur.due >= now;
      if (busy && (cur.at !== now || cur.d2 < d2 || (cur.d2 === d2 && cur.kind >= kind))) continue;
      const d = Math.sqrt(d2), delay = Math.max(1, Math.floor(d));
      this.waves.set(k, { due: now + delay, power: Math.max(1, 15 - Math.floor((15 / range) * d)), kind, d2, at: now });
      this.sched.delete(k);
      this.schedule(sx, sy, sz, delay);
      if (!busy) hit.push([sx, sy, sz]);
    }
    return hit;
  }

  revalidateChunk(blocks: BlockArray, cx: number, cz: number): void {
    const wires: [number, number, number][] = [];
    const table = (revalTable ??= buildRevalTable());
    let shriekers: number[] | null = null;
    for (let i = 0; i < blocks.length; i++) {
      const raw = blocks[i];
      if (raw === 0) continue;
      const id = bid(raw), fl = table[id];
      if (fl === 0) continue;
      if (fl & 2) (shriekers ??= []).push(i);
      if (!(fl & 1)) continue;
      if (id === B.MOVING_PISTON && !this.moving.some((mv) => mv.x === cx * 16 + (i & 15) && mv.y === Math.floor(i / 256) && mv.z === cz * 16 + ((i >> 4) & 15))) { this.h.setState(cx * 16 + (i & 15), Math.floor(i / 256), cz * 16 + ((i >> 4) & 15), 0); continue; }
      if (!isRedstoneId(id) && !isDoorId(id) && !isTrapdoorId(id)) continue;
      const y = Math.floor(i / 256), z = cz * 16 + ((i >> 4) & 15), x = cx * 16 + (i & 15);
      const v = blocks[i], m = v >>> 8;
      if (id === B.REDSTONE_WIRE) wires.push([x, y, z]);
      else if (((isButton(id) || id === KB.TRIPWIRE_HOOK) && m & LEVER_ON) || (isPlate(id) && plateLevel(id, m)) || (id === B.OBSERVER && m & OBS_ON) || (id === KB.TRIPWIRE && m & TW_POWERED)) this.schedule(x, y, z, 1);
      else if (isTorch(id) || isDiode(id) || isLamp(id) || isPiston(id) || id === B.DROPPER || id === B.DISPENSER || id === EB.CRAFTER || id === B.HOPPER) this.neighborChanged(x, y, z);
      if (id === B.HOPPER) this.onHopper(x, y, z);
      if (isDaylight(id)) this.daylight.set(key(x, y, z), [x, y, z]);
      if (id === DB.NOTE_BLOCK) this.neighborChanged(x, y, z);
      if (id === CB.SCULK_SENSOR || id === KB.CALIBRATED_SCULK_SENSOR) { this.sculk.set(key(x, y, z), [x, y, z, id]); if (m & (SENSOR_ACTIVE | SENSOR_COOL)) this.schedule(x, y, z, 1); }
    }
    if (shriekers) for (const i of shriekers) {
      const y = Math.floor(i / 256), z = cz * 16 + ((i >> 4) & 15), x = cx * 16 + (i & 15);
      this.sculk.set(key(x, y, z), [x, y, z, CB.SCULK_SHRIEKER]);
    }
    if (wires.length) this.solveWires(wires);
  }
}

let revalTable: Uint8Array | null = null;
function buildRevalTable(): Uint8Array {
  const t = new Uint8Array(4096);
  for (let id = 0; id < 4096; id++) t[id] = (id === B.MOVING_PISTON || isRedstoneId(id) || isDoorId(id) || isTrapdoorId(id) ? 1 : 0) | (id === CB.SCULK_SHRIEKER ? 2 : 0);
  return t;
}

function sameFamily(a: number, b: number): boolean {
  if (a === b) return true;
  if (isTorch(a) && isTorch(b)) return true;
  if (isLamp(a) && isLamp(b)) return true;
  return false;
}
