import type { EarthSpec } from './earth/projection';
import type { Era } from './worldgen/era';
import type { Charter } from './charter';
import type { SignData } from './signs';
import type { Equipped } from './shop';
import type { HostView } from './hosting';
import type { RuleSet } from './sim/WorldSim';
import type { CrucibleView } from './sim/crucible';
import type { ArenaKind } from './labs/minigames/arena';
import type { GameState } from './labs/minigames/Minigame';
import type { ScreenType } from './sim/WorldSim';
import type { GameMode, Difficulty } from './constants';
import type { Appearance } from './sim/WorldSim';
import type { PlayerInv, ItemStack, InvOp } from './inventory';
import type { DataRecipes } from './crafting';
import type { EcoView } from './economy';

export interface PackRef { name: string; hash: string; }

export interface RoomSettings {
  pvp: boolean;
  guestsBuild: boolean;
  cheats: boolean;
  personalPacks: boolean;
  voice?: boolean;
  economy?: boolean;
}

export interface RoomMeta {
  code: string;
  name: string;
  ownerId: string;
  ownerName: string;
  mode: GameMode;
  difficulty: Difficulty;
  maxPlayers: number;
  seed: number;
  createdAt: number;
  version: number;
  pack: PackRef | null;
  settings: RoomSettings;
  region: string;
  arena?: ArenaKind | null;
  climate?: number;
  realistic?: boolean;
  earth?: EarthSpec;
  era?: Era;
  charter?: Charter;
  continuum?: boolean;
  heritage?: boolean;
}

export interface RoomInfo {
  exists: boolean;
  code: string;
  name?: string;
  ownerName?: string;
  mode?: GameMode;
  difficulty?: Difficulty;
  maxPlayers?: number;
  players?: { id: string; name: string }[];
  version?: number;
  min?: number;
  pack?: PackRef | null;
  arena?: ArenaKind | null;
  charter?: Charter;
  host?: HostView;
}

export interface SkinRef { png: string; slim: boolean }
export interface PublicPlayer { id: string; name: string; appearance: Appearance; op: boolean; mode: GameMode; muted?: boolean; skin?: SkinRef | null; sup?: string; cos?: Equipped; staff?: string }

export interface YouState {
  id: string; x: number; y: number; z: number; yaw: number; pitch: number;
  mode: GameMode; inv: PlayerInv; health: number; food: number; sat: number; air: number; xp: number; dead: boolean;
  spawn: { x: number; y: number; z: number }; op: boolean; sup?: string;
}

export type C2S =
  | { t: 'hello'; v: number; id: string; secret: string; name: string; appearance: Appearance; admin?: string; at?: string; skin?: SkinRef | null }
  | { t: 'mv'; p: number[] }
  | { t: 'chunks'; want: number[][] }
  | { t: 'dig'; a: 'start' | 'abort' | 'done'; x: number; y: number; z: number }
  | { t: 'mapq'; id: number }
  | { t: 'use'; x: number; y: number; z: number; nx: number; ny: number; nz: number; f?: number; h?: number; hx?: number; hz?: number }
  | { t: 'eat' }
  | { t: 'bow'; p: number; y: number; x: number }
  | { t: 'sw' }
  | { t: 'trd'; id: number; i: number; n: number }
  | { t: 'atk'; id: number }
  | { t: 'pvp'; pid: string }
  | { t: 'inv'; op: InvOp; s: number }
  | { t: 'chat'; text: string }
  | { t: 'respawn' }
  | { t: 'room'; name?: string; difficulty?: Difficulty; maxPlayers?: number; settings?: Partial<RoomSettings>; pack?: PackRef | null }
  | { t: 'kick'; pid: string }
  | { t: 'mute'; pid: string; on: boolean }
  | { t: 'bpc'; i: number; n: number; s: string }
  | { t: 'bp'; x: number; y: number; z: number; n: number; name: string; rep?: boolean }
  | { t: 'ping'; c: number }
  | { t: 'resync' }
  | { t: 'share'; to: string[]; all?: boolean }
  | { t: 'buy'; k: string }
  | { t: 'ue'; id: number }
  | { t: 'ench'; i: number }
  | { t: 'anvil'; n: string | null }
  | { t: 'sign'; x: number; y: number; z: number; l: string[] }
  | { t: 'book'; s: number; p: string[]; ti?: string }
  | { t: 'lpage'; x: number; y: number; z: number; pg: number }
  | { t: 'ltake'; x: number; y: number; z: number }
  | { t: 'rtc'; to: string; d: unknown }
  | { t: 'skin'; skin: SkinRef | null }
  | { t: 'datapacks'; d: DataRecipes[] }
  | { t: 'eco'; a: string; [k: string]: unknown };

export type S2C =
  | { t: 'rules'; r: RuleSet }
  | { t: 'recipes'; d: DataRecipes[] }
  | { t: 'eco'; k: 'stats'; money: number; kills: number; deaths: number; playtime: number }
  | { t: 'eco'; k: 'prices'; sell: Record<number, number>; shop: Record<string, number>; cat?: import('./economy').ShopCategory[]; on?: boolean }
  | { t: 'eco'; k: 'view'; view: EcoView }
  | { t: 'eco'; k: 'shards'; n: number; exempt?: boolean }
  | { t: 'rtc'; from: string; d: unknown }
  | { t: 'welcome'; you: YouState; room: RoomMeta; players: PublicPlayer[]; time: number; cycle: boolean; gt?: number; weather: string; wd?: number; worldSpawn: { x: number; y: number; z: number }; rules?: RuleSet; recipes?: DataRecipes[] }
  | { t: 'err'; code: 'invalid' | 'full' | 'version' | 'auth' | 'kicked' | 'banned' | 'unavailable' | 'duplicate' | 'unpaid'; msg: string }
  | { t: 'chunk'; cx: number; cz: number; d: string | null; o?: number[]; lv?: number; om?: number[] }
  | { t: 'ores'; cx: number; cz: number; o: number[] }
  | { t: 'blk'; u: number[][] }
  | { t: 'pl'; u: (string | number | number[])[][]; ts?: number }
  | { t: 'pj'; p: PublicPlayer }
  | { t: 'pq'; id: string; name: string }
  | { t: 'ent'; a: number[][]; u: number[][]; r: number[]; ts?: number }
  | { t: 'vit'; h: number; f: number; s: number; a: number; xp: number; dead: boolean; mode: GameMode; fire?: boolean; ab?: number }
  | { t: 'inv'; inv: PlayerInv; q?: number }
  | { t: 'ack'; s: number; ok: boolean; h: number }
  | { t: 'cont'; k: string; type: 'chest' | 'furnace'; items: (ItemStack | null)[]; burn?: number; burnMax?: number; cook?: number; q?: number; dis?: number }
  | { t: 'scr'; type: ScreenType | null; x: number; y: number; z: number; title?: string }
  | { t: 'snd'; s: string; x: number; y: number; z: number; v?: number; p?: number }
  | { t: 'fx'; k: string; x: number; y: number; z: number; d?: number }
  | { t: 'hurt'; a: number; c: string; fx: number; fz: number; k?: number }
  | { t: 'phurt'; id: string }
  | { t: 'pmove'; l: number[] }
  | { t: 'ride'; id: number; s?: number }
  | { t: 'knock'; x: number; y: number; z: number; s?: number; sp?: number }
  | { t: 'dark'; d: number }
  | { t: 'rsl'; k: number; o: number[]; w?: number[]; x?: 1 }
  | { t: 'slp'; o: number; x: number; y: number; z: number; f: number }
  | { t: 'trv'; s: 0 | 1; n: 0 | 1 | 2 }
  | { t: 'eo'; o: { cost: number; clue: string | null; clueLvl: number }[] }
  | { t: 'boom'; x: number; y: number; z: number; r: number }
  | { t: 'death'; msg: string }
  | { t: 'respawn'; x: number; y: number; z: number }
  | { t: 'tp'; x: number; y: number; z: number; yaw?: number }
  | { t: 'warm'; cx: number; cz: number }
  | { t: 'chunkReset'; cx: number; cz: number }
  | { t: 'chat'; from: { id: string; name: string; sup?: string; cos?: Equipped; staff?: string } | null; text: string; kind: 'chat' | 'system' | 'death' | 'join' | 'leave' | 'info' | 'error'; ts: number }
  | { t: 'time'; time: number; cycle: boolean; gt?: number }
  | { t: 'wx'; w: string; d?: number }
  | { t: 'bolt'; x: number; y: number; z: number }
  | { t: 'room'; room: RoomMeta; players: PublicPlayer[] }
  | { t: 'pong'; c: number; s: number }
  | { t: 'spos'; l: [string, string, number, number, number][] }
  | { t: 'cd'; ms: number; l: string }
  | { t: 'eff'; k: string; d: number }
  | { t: 'reset'; msg: string }
  | { t: 'mode'; mode: GameMode }
  | { t: 'crafted'; r: string; n: number }
  | { t: 'game'; s: GameState }
  | { t: 'title'; text: string; sub: string }
  | { t: 'cru'; s: CrucibleView | null }
  | { t: 'mn'; id: number; n: string }
  | { t: 'trade'; id: number; prof: number; xp: number; uses: number[]; seed?: number; vt?: number; cut?: number; dem?: number[] }
  | { t: 'lid'; x: number; y: number; z: number; n: number }
  | { t: 'signs'; l: [number, number, number, SignData | null][] }
  | { t: 'decor'; l: [number, number, number, { bp?: number[]; sh?: number[]; sf?: number[] } | null][] }
  | { t: 'map'; id: number; x?: number; z?: number; s?: number; d?: string; l?: boolean; c?: string; p?: [number, number, number, number, string]; m?: ([string, number, number, number] | [string, number, number, number, string])[] }
  | { t: 'signEdit'; x: number; y: number; z: number; b: boolean }
  | { t: 'lect'; x: number; y: number; z: number; b: ItemStack | null; pg: number };

export const ENT_KIND = { mob: 0, item: 1, arrow: 2, tnt: 3, cart: 4, fireball: 5, frame: 6, boat: 7, cushion: 8, stand: 9, painting: 10 } as const;

export function q2(n: number): number { return Math.round(n * 100) / 100; }

export function isNum(v: unknown, min = -1e7, max = 1e7): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

export function isInt(v: unknown, min = -1e7, max = 1e7): v is number {
  return Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
}

export function cleanName(raw: unknown): string {
  const s = typeof raw === 'string' ? raw : '';
  const t = s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return t || 'Wanderer';
}

export function cleanText(raw: unknown, max = 200): string {
  const s = typeof raw === 'string' ? raw : '';
  return s.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

export function cleanAppearance(raw: unknown): Appearance {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = (v: unknown, n: number) => (isInt(v, 0, n - 1) ? v : 0);
  return { skin: pick(o.skin, 8), hair: pick(o.hair, 8), shirt: pick(o.shirt, 12), pants: pick(o.pants, 12) };
}

export const EFFECT_MAX_TICKS = 200000;
export function effectTicks(d: unknown): number { return Math.max(0, Math.min(EFFECT_MAX_TICKS, Number(d) || 0)); }
