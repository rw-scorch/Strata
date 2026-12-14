import type { MapData, MapMark } from '../core/maps';
export interface ClientMap { data: MapData; marks: MapMark[]; ver: number }
import type { EarthSpec } from '../core/earth/projection';
import type { Era } from '../core/worldgen/era';
import type { CrucibleView } from '../core/sim/crucible';
import type { Blueprint } from '../core/blueprint';
import type { BlockArray } from '../core/chunk';
import type { RuleSet } from '../core/sim/WorldSim';
export interface TradeInfo { id: string; prof: number; xp: number; uses: number[]; seed?: number; vt?: number; cut?: number; dem?: number[]; }
import type { GameMode, Difficulty } from '../core/constants';
import type { PlayerInv, InvOp, ItemStack } from '../core/inventory';
import type { Weather, Appearance, SimPlayer, BlockEntity, WorldSim, ScreenType } from '../core/sim/WorldSim';
import type { GameState } from '../core/labs/minigames/Minigame';
import type { ArenaKind } from '../core/labs/minigames/arena';
import type { RoomMeta, PublicPlayer, S2C } from '../core/protocol';
import type { DataRecipes } from '../core/crafting';

export type ChatKind = 'chat' | 'system' | 'death' | 'join' | 'leave' | 'info' | 'error';

export interface Vitals { health: number; food: number; sat: number; air: number; xp: number; dead: boolean; mode: GameMode; fire?: boolean; absorb?: number; }

export interface SessionEvents {
  block(x: number, y: number, z: number, v: number, old: number): void;
  entity(id: string, kind: 'mob' | 'item' | 'arrow' | 'tnt' | 'cart' | 'fireball' | 'frame' | 'boat' | 'cushion' | 'stand' | 'painting', type: number, x: number, y: number, z: number, yaw: number, flags: number, extra: number): void;
  entityRemove(id: string, death: boolean, pickupBy?: string): void;
  sound(name: string, x: number, y: number, z: number, vol?: number, pitch?: number): void;
  fx(kind: string, x: number, y: number, z: number, data?: number): void;
  vitals(v: Vitals): void;
  inventory(inv: PlayerInv): void;
  container(key: string, type: 'chest' | 'furnace', items: (ItemStack | null)[], burn?: number, burnMax?: number, cook?: number): void;
  screen(type: ScreenType | null, x: number, y: number, z: number, title?: string): void;
  eco?(m: Extract<S2C, { t: 'eco' }>): void;
  game(state: GameState): void;
  title(text: string, sub: string): void;
  trade?(info: TradeInfo): void;
  mobName?(id: string, name: string): void;
  chestLid?(x: number, y: number, z: number, n: number): void;
  sign?(x: number, y: number, z: number): void;
  signEdit?(x: number, y: number, z: number, back: boolean): void;
  lectern?(x: number, y: number, z: number, book: ItemStack | null, page: number): void;
  hurt(amount: number, cause: string, fx: number, fz: number, kb?: number): void;
  playerHurt?(id: string): void;
  death(msg: string): void;
  respawn(x: number, y: number, z: number): void;
  teleport(x: number, y: number, z: number, yaw?: number): void;
  chat(from: { id: string; name: string; sup?: string; cos?: import('../core/shop').Equipped; staff?: string } | null, text: string, kind: ChatKind, ts: number): void;
  time(time: number, cycle: boolean): void;
  weather(w: Weather, ticksLeft?: number): void;
  lightning(x: number, y: number, z: number): void;
  pistonMove?(list: number[]): void;
  ride?(id: number, seat?: number): void;
  knock?(x: number, y: number, z: number, set?: boolean, spin?: number): void;
  effect?(k: string, ticks: number): void;
  dark?(ticks: number): void;
  redstoneLens?(tick: number, order: number[], power: number[] | null, off: boolean): void;
  sleep?(on: boolean, x: number, y: number, z: number, f: number): void;
  travel?(phase: 'start' | 'end', nether: boolean, end?: boolean): void;
  equipment?(id: string, eq: number[]): void;
  enchantOffers?(o: { cost: number; clue: string | null; clueLvl: number }[]): void;
  boom?(x: number, y: number, z: number, r: number): void;
  player(p: PublicPlayer): void;
  playerLeft(id: string, name: string): void;
  playerMove(id: string, x: number, y: number, z: number, yaw: number, pitch: number, flags: number, health?: number, creative?: boolean): void;
  room(meta: RoomMeta, players: PublicPlayer[]): void;
  mode(mode: GameMode): void;
  crafted(recipeId: string, times: number): void;
  connection(state: 'connecting' | 'online' | 'reconnecting' | 'offline', detail?: string): void;
  chunkData(cx: number, cz: number, data: BlockArray | null): void;
  rules?(r: RuleSet): void;
  countdown?(ms: number, label: string): void;
  crucible?(v: CrucibleView | null): void;
  rtc?(from: string, d: unknown): void;
  recipes?(d: DataRecipes[]): void;
}

export interface SessionInfo {
  kind: 'local' | 'remote';
  name: string;
  seed: number;
  climate?: number;
  realistic?: boolean;
  earth?: EarthSpec;
  era?: Era;
  studio?: boolean;
  mode: GameMode;
  difficulty: Difficulty;
  spawn: { x: number; y: number; z: number };
  roomCode?: string;
  isOwner: boolean;
  arena?: ArenaKind | null;
}

export interface GameSession {
  gameTick?(): number;
  readonly info: SessionInfo;
  readonly sim: WorldSim;
  readonly me: SimPlayer;
  start(): Promise<void>;
  tick(dt: number, nowMs: number): void;
  move(x: number, y: number, z: number, yaw: number, pitch: number, flags: number): void;
  digStart(x: number, y: number, z: number): void;
  digAbort(): void;
  digDone(x: number, y: number, z: number): void;
  use(x: number, y: number, z: number, nx: number, ny: number, nz: number, forcePlace?: boolean, hy?: number, hx?: number, hz?: number): void;
  eat(): void;
  attack(entityId: string): void;
  useEntity(entityId: string): void;
  enchant?(slot: number): void;
  anvil?(name: string | null): void;
  getMap?(id: number): ClientMap | null;
  editSign?(x: number, y: number, z: number, lines: string[]): void;
  editBook?(slot: number, pages: string[], title?: string): void;
  lecternPage?(x: number, y: number, z: number, page: number): void;
  lecternTake?(x: number, y: number, z: number): void;
  shoot(power: number, yaw: number, pitch: number): void;
  swing?(): void;
  trade(entityId: string, index: number, times: number): void;
  attackPlayer(pid: string): void;
  invOp(op: InvOp): void;
  chat(text: string): void;
  respawn(): void;
  buy?(key: string): void;
  roomUpdate?(patch: { name?: string; difficulty?: Difficulty; maxPlayers?: number; settings?: Partial<RoomMeta['settings']>; pack?: RoomMeta['pack'] }): void;
  kick?(pid: string): void;
  mute?(pid: string, on: boolean): void;
  requestChunk?(cx: number, cz: number): void;
  setAppearance?(a: Appearance): void;
  getBlockEntity(key: string): BlockEntity | undefined;
  save?(manual: boolean): Promise<void>;
  close(): void;
  stats(): { rtt: number; inRate: number; outRate: number; state: string };
  snapTime?: number | null;
  netJitter?: number;
  setDataPacks?(d: DataRecipes[]): void;
  placeBlueprint?(bp: Blueprint, x: number, y: number, z: number, replace?: boolean): void;
  sharedPositions?(): { id: string; name: string; x: number; y: number; z: number }[];
  roster?(): { id: string; name: string }[];
  shareState?(): { all: boolean; to: string[] };
  setShare?(to: string[], all: boolean): void;
}
