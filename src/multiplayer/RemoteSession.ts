import { decodeColors, applyPatch, type MapMark } from '../core/maps';
import type { ClientMap } from '../game/Session';
import type { EarthData } from '../core/earth/EarthData';
import { cleanSign } from '../core/signs';
import { allowLeave } from '../controls/browserGuard';
import { Blueprint, encodeBlueprint, BP_PART, BP_MAX_PARTS } from '../core/blueprint';
import { loadCustomSkin } from '../resources/skins';
import { PROTOCOL_VERSION, GameMode } from '../core/constants';
import { WorldSim, SimPlayer, newPlayer, BlockEntity, Appearance, Weather } from '../core/sim/WorldSim';
import { WorldGenerator } from '../core/worldgen/WorldGenerator';
import { sanitizeInv, InvOp, invHash, validStack, cloneStack } from '../core/inventory';
import { cleanPackList } from '../core/datapack';
import type { DataRecipes } from '../core/crafting';
import { decodeRLE, base64ToU16, type BlockArray } from '../core/chunk';
import type { C2S, S2C, RoomMeta, PublicPlayer } from '../core/protocol';
import { effectTicks } from '../core/protocol';
import type { GameSession, SessionEvents, SessionInfo } from '../game/Session';
import type { ChunkManager } from '../game/ChunkManager';
import type { Identity } from '../storage/Settings';

function retryDelay(n: number): number {
  return n <= 1 ? 1500 + Math.random() * 3500 : Math.min(30000, 2000 * 2 ** (n - 1)) * (0.5 + Math.random());
}

const FATAL = new Set(['kicked', 'banned', 'auth', 'version', 'unavailable', 'full', 'duplicate', 'unpaid']);
const KIND = ['mob', 'item', 'arrow', 'tnt', 'cart', 'fireball', 'frame', 'boat', 'cushion', 'stand', 'painting'] as const;

export function wsURL(code: string): string {
  const base = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (base) return `${base.replace(/^http/, 'ws').replace(/\/$/, '')}/ws/${code}`;
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${location.host}/ws/${code}`;
}

export function apiURL(path: string): string {
  const base = import.meta.env.VITE_SERVER_URL as string | undefined;
  return `${(base ?? '').replace(/\/$/, '')}${path}`;
}

export class RemoteSession implements GameSession {
  info!: SessionInfo;
  sim!: WorldSim;
  me!: SimPlayer;
  private tickBase = 0;
  private tickAt = 0;
  private syncTick(gt: number): void { this.tickBase = gt; this.tickAt = performance.now(); }
  gameTick(): number { return this.tickBase + Math.floor((performance.now() - this.tickAt) / 50); }
  room!: RoomMeta;
  players = new Map<string, PublicPlayer>();
  private ws: WebSocket | null = null;
  private ev: SessionEvents | null = null;
  private code: string;
  private id: Identity;
  private name: string;
  private appearance: Appearance;
  private closed = false;
  private attempts = 0;
  private lastMoveSent = 0;
  private lastMoveKey = '';
  private moveState: number[] | null = null;
  private seq = 1;
  private expected = new Map<number, number>();
  private lastSent = 0;
  private lastSentAt = 0;
  private staleView = false;
  private contKey = '';
  private lastPing = 0;
  rtt = 0;
  snapTime: number | null = null;
  netJitter = 0;
  private netOff = NaN;

  private stamp(ts: number | undefined): void {
    if (typeof ts !== 'number' || !Number.isFinite(ts)) { this.snapTime = null; return; }
    const d = performance.now() - ts;
    if (!(Math.abs(d - this.netOff) < 5000)) { this.netOff = d; this.netJitter = 0; }
    else if (d < this.netOff) this.netOff = d;
    else this.netOff += Math.min(d - this.netOff, 0.25);
    this.netJitter = Math.max(d - this.netOff, this.netJitter * 0.99);
    this.snapTime = ts + this.netOff;
  }
  private inCount = 0;
  private outCount = 0;
  private rateT = 0;
  inRate = 0;
  outRate = 0;
  state: 'connecting' | 'online' | 'reconnecting' | 'offline' = 'connecting';
  private entKinds = new Map<number, [number, number]>();
  private welcomeWaiter: ((w: Extract<S2C, { t: 'welcome' }>) => void) | null = null;
  private errorWaiter: ((e: Error) => void) | null = null;
  lastError = '';
  private chunks: ChunkManager | null = null;
  private earlyChunks: Extract<S2C, { t: 'chunk' }>[] = [];
  private chunkReqs: number[][] = [];

  constructor(code: string, id: Identity, name: string, appearance: Appearance) {
    this.code = code; this.id = id; this.name = name; this.appearance = appearance;
  }

  connect(): Promise<Extract<S2C, { t: 'welcome' }>> {
    return new Promise((resolve, reject) => {
      this.welcomeWaiter = (w) => { try { sessionStorage.removeItem('strata.vreload'); } catch { /* ignore */ } resolve(w); };
      this.errorWaiter = reject;
      this.open();
      setTimeout(() => { if (this.welcomeWaiter) { this.welcomeWaiter = null; this.errorWaiter = null; this.closed = true; this.ws?.close(); reject(new Error('Connection timed out. The world may be very busy, or check the room code and your network.')); } }, 50000);
    });
  }

  private open(): void {
    this.state = this.attempts ? 'reconnecting' : 'connecting';
    this.ev?.connection(this.state);
    let ws: WebSocket;
    try { ws = new WebSocket(wsURL(this.code)); } catch (e) { this.fail(new Error('Could not open a connection.')); return; }
    this.ws = ws;
    ws.onopen = () => {
      let spec: { code?: string; key?: string; at?: string } = {};
      try { spec = JSON.parse(sessionStorage.getItem('strata.spectate') ?? '{}'); } catch { /* none */ }
      const admin = spec.code === this.code && spec.key ? { admin: spec.key, at: spec.at } : {};
      this.send({ t: 'hello', v: PROTOCOL_VERSION, id: this.id.id, secret: this.id.secret, name: this.name, appearance: this.appearance, skin: loadCustomSkin(), ...admin });
    };
    ws.onmessage = (e) => {
      this.inCount++;
      let m: S2C;
      try { m = JSON.parse(e.data as string) as S2C; } catch { return; }
      this.handle(m);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.closed) return;
      const older = this.lastErrorCode === 'version' && Number(/protocol (\d+)/.exec(this.lastError)?.[1] ?? 0) < PROTOCOL_VERSION;
      if (older && this.attempts < 12) {
        this.lastErrorCode = ''; this.attempts++;
        this.state = 'reconnecting';
        if (this.welcomeWaiter) this.ev?.connection?.('reconnecting', 'The world is finishing an update, retrying...');
        else this.ev?.connection('reconnecting', 'The world is finishing an update, retrying...');
        setTimeout(() => { if (!this.closed) this.open(); }, 3000 + Math.random() * 2000);
        return;
      }
      if (this.lastErrorCode === 'version') {
        try {
          if (!sessionStorage.getItem('strata.vreload')) { sessionStorage.setItem('strata.vreload', '1'); void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).finally(() => { allowLeave(); location.reload(); }); return; }
        } catch { /* storage blocked */ }
      }
      if (this.welcomeWaiter && !FATAL.has(this.lastErrorCode) && this.attempts < 4) {
        this.attempts++;
        this.lastErrorCode = '';
        setTimeout(() => { if (!this.closed) this.open(); }, retryDelay(this.attempts));
        return;
      }
      if (this.welcomeWaiter) { this.fail(new Error(this.lastError || `Connection failed (code ${e.code}).`)); return; }
      if (FATAL.has(this.lastErrorCode) || this.attempts >= 12) {
        this.state = 'offline';
        this.ev?.connection('offline', this.lastError || 'Disconnected from the world.');
        return;
      }
      this.attempts++;
      this.state = 'reconnecting';
      this.ev?.connection('reconnecting', `Reconnecting (attempt ${this.attempts})...`);
      setTimeout(() => { if (!this.closed) this.open(); }, retryDelay(this.attempts));
    };
    ws.onerror = () => { /* close handler follows */ };
  }

  private lastErrorCode = '';

  private fail(e: Error): void {
    const rej = this.errorWaiter;
    this.welcomeWaiter = null;
    this.errorWaiter = null;
    this.closed = true;
    rej?.(e);
  }

  private send(m: C2S): void {
    if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); this.outCount++; }
  }

  private earth: EarthData | null = null;

  attach(chunks: ChunkManager, ev: SessionEvents, w: Extract<S2C, { t: 'welcome' }>, earth: EarthData | null = null): void {
    this.chunks = chunks;
    this.ev = ev;
    this.earth = earth;
    this.applyWelcome(w, true);
    for (const c of this.earlyChunks) this.handle(c);
    this.earlyChunks = [];
  }

  private applyWelcome(w: Extract<S2C, { t: 'welcome' }>, first: boolean): void {
    this.room = w.room;
    if (first) {
      this.sim = new WorldSim({
        seed: w.room.seed, store: this.chunks!, gen: new WorldGenerator(w.room.seed, w.room.arena ?? null, { secret: null, climate: w.room.climate, ...(w.room.realistic ? { realistic: true } : {}), ...(w.room.continuum ? { continuum: true } : {}), ...(this.earth ? { earth: this.earth } : {}), ...(w.room.era ? { era: w.room.era } : {}), ...(w.room.heritage ? { heritage: true } : {}) }), difficulty: w.room.difficulty, emit: (e) => {
          if (e.e === 'sound' && e.src && e.src === this.me?.id) this.ev?.sound(e.s, e.x, e.y, e.z, e.vol, e.pitch);
          else if (e.e === 'particles' && e.src && e.src === this.me?.id) this.ev?.fx(e.k, e.x, e.y, e.z, e.d);
        },
        validateMoves: false, authoritative: false, spawn: w.worldSpawn,
      });
      this.me = newPlayer(w.you.id, this.name, w.you.mode, w.you.spawn);
      this.me.appearance = this.appearance;
      this.sim.addPlayer(this.me);
    }
    const y = w.you;
    Object.assign(this.me, { x: y.x, y: y.y, z: y.z, yaw: y.yaw, pitch: y.pitch, mode: y.mode, health: y.health, food: y.food, sat: y.sat, air: y.air, xp: y.xp, dead: y.dead, spawn: y.spawn, op: y.op, supporter: y.sup });
    this.me.inv = sanitizeInv(y.inv);
    if (this.share.all || this.share.to.length) this.send({ t: 'share', to: this.share.to, all: this.share.all });
    this.sim.time = w.time;
    if (typeof w.gt === 'number') this.syncTick(w.gt);
    this.sim.settings.dayCycle = w.cycle;
    this.sim.weather = w.weather as Weather;
    this.sim.settings.pvp = w.room.settings.pvp;
    this.sim.settings.guestsBuild = w.room.settings.guestsBuild;
    this.sim.settings.cheats = w.room.settings.cheats;
    if (w.rules) { Object.assign(this.sim.settings, w.rules); this.ev?.rules?.(w.rules); }
    this.sim.setDataPacks(cleanPackList(w.recipes ?? []));
    this.ev?.recipes?.(this.sim.dataPacks);
    this.info = {
      kind: 'remote', name: w.room.name, seed: w.room.seed, climate: w.room.climate, realistic: !!w.room.realistic, ...(w.room.earth ? { earth: w.room.earth } : {}), ...(w.room.era ? { era: w.room.era } : {}), mode: y.mode, difficulty: w.room.difficulty, spawn: w.worldSpawn,
      roomCode: w.room.code, isOwner: y.op,
    };
    this.players.clear();
    for (const p of w.players) this.players.set(p.id, p);
    for (const p of w.players) if (p.id !== this.me.id) this.addShadow(p);
    if (this.ev) {
      this.ev.time(w.time, w.cycle);
      this.ev.weather(w.weather as Weather, w.wd);
      this.ev.inventory(this.me.inv);
      this.ev.vitals({ health: y.health, food: y.food, sat: y.sat, air: y.air, xp: y.xp, dead: y.dead, mode: y.mode });
      this.ev.room(w.room, w.players);
      for (const p of w.players) if (p.id !== this.me.id) this.ev.player(p);
      if (!first) this.ev.teleport(y.x, y.y, y.z);
    }
  }

  private addShadow(p: PublicPlayer): void {
    if (this.sim.players.has(p.id)) return;
    const sp = newPlayer(p.id, p.name, p.mode, this.sim.spawn);
    sp.y = -1000;
    this.sim.players.set(p.id, sp);
  }

  private handle(m: S2C): void {
    const ev = this.ev;
    if (m.t === 'welcome') {
      this.state = 'online';
      this.attempts = 0;
      if (this.welcomeWaiter) { const w = this.welcomeWaiter; this.welcomeWaiter = null; this.errorWaiter = null; w(m); return; }
      this.applyWelcome(m, false);
      ev?.connection('online', 'reconnected');
      return;
    }
    if (m.t === 'err') {
      this.lastError = m.msg;
      this.lastErrorCode = m.code;
      if (this.welcomeWaiter) this.fail(new Error(m.msg));
      else ev?.connection('offline', m.msg);
      return;
    }
    if (m.t === 'chunk' && !this.chunks) { this.earlyChunks.push(m); return; }
    if (!ev || !this.sim) return;
    switch (m.t) {
      case 'warm': if (Number.isInteger(m.cx) && Number.isInteger(m.cz)) this.chunks?.warmUp(m.cx, m.cz); return;
      case 'chunkReset': if (Number.isInteger(m.cx) && Number.isInteger(m.cz)) this.chunks?.reset(m.cx, m.cz); return;
      case 'chunk': {
        let data: BlockArray | null = null;
        if (m.d) { try { data = decodeRLE(base64ToU16(m.d)); } catch { data = null; } }
        this.chunks!.setLevel(m.cx, m.cz, m.lv);
        if (!m.d) this.chunks!.remoteSpec(m.cx, m.cz, m.lv, Array.isArray(m.om) && m.om.length === 49 ? m.om : undefined);
        if (this.chunks!.chunkReady(m.cx, m.cz)) { ev.chunkData(m.cx, m.cz, data); if (m.o) this.chunks!.applyOres(m.cx, m.cz, m.o); }
        else this.chunks!.receiveRemote(m.cx, m.cz, data, m.o);
        return;
      }
      case 'ores': if (Array.isArray(m.o)) this.chunks?.applyOres(m.cx, m.cz, m.o); return;
      case 'blk': for (const u of m.u) this.chunks!.applyRemote(u[0], u[1], u[2], u[3]); return;
      case 'pl':
        this.stamp(m.ts);
        for (const r of m.u) {
          const [id, x, y, z, yaw, pitch, flags, hp, cr, eq] = r as [string, number, number, number, number, number, number, number?, number?, number[]?];
          if (Array.isArray(eq) && eq.length === 7 && eq.every((n) => Number.isInteger(n))) ev.equipment?.(id, eq);
          const sp = this.sim.players.get(id);
          if (sp) { sp.x = x; sp.y = y; sp.z = z; sp.dead = !!(flags & (1 << 14)); if (typeof hp === 'number') sp.health = hp; }
          ev.playerMove(id, x, y, z, yaw, pitch, flags, typeof hp === 'number' ? hp : -1, cr === 1);
        }
        this.snapTime = null;
        return;
      case 'pj': {
        const known = this.players.has(m.p.id);
        this.players.set(m.p.id, m.p);
        if (m.p.id === this.me.id) { this.me.op = m.p.op; return; }
        if (!known) this.addShadow(m.p);
        ev.player(m.p);
        return;
      }
      case 'pq': this.players.delete(m.id); this.sim.players.delete(m.id); ev.playerLeft(m.id, m.name); return;
      case 'ent':
        this.stamp(m.ts);
        for (const a of m.a) {
          this.entKinds.set(a[0], [a[1], a[2]]);
          ev.entity(String(a[0]), KIND[a[1]], a[2], a[3], a[4], a[5], a[6], a[7], a[8]);
        }
        for (const u of m.u) {
          const k = this.entKinds.get(u[0]);
          if (k) ev.entity(String(u[0]), KIND[k[0]], k[1], u[1], u[2], u[3], u[4], u[5], u[6]);
        }
        for (const id of m.r) { this.entKinds.delete(id); ev.entityRemove(String(id), false); }
        this.snapTime = null;
        return;
      case 'vit':
        Object.assign(this.me, { health: m.h, food: m.f, sat: m.s, air: m.a, xp: m.xp, dead: m.dead, mode: m.mode });
        ev.vitals({ health: m.h, food: m.f, sat: m.s, air: m.a, xp: m.xp, dead: m.dead, mode: m.mode, fire: !!m.fire, absorb: m.ab ?? 0 });
        return;
      case 'inv':
        if (m.q !== undefined && m.q < this.lastSent) { if (Date.now() - this.lastSentAt < 1500) { this.staleView = true; return; } this.lastSent = m.q; this.staleView = false; }
        Object.assign(this.me.inv, sanitizeInv(m.inv)); this.expected.clear(); ev.inventory(this.me.inv); return;
      case 'ack': {
        const exp = this.expected.get(m.s);
        this.expected.delete(m.s);
        if (exp !== undefined && exp !== m.h) { this.staleView = false; this.send({ t: 'resync' }); }
        else if (m.s >= this.lastSent && this.staleView) { this.staleView = false; this.send({ t: 'resync' }); }
        return;
      }
      case 'cont': {
        if (m.q !== undefined && m.q < this.lastSent && m.k === this.contKey) { if (Date.now() - this.lastSentAt < 1500) { this.staleView = true; return; } this.lastSent = m.q; }
        this.contKey = m.k;
        const items = m.items.map((s) => (validStack(s) ? cloneStack(s) : null));
        if (m.k === 'work') { this.sim.setWork(this.me, items); ev.container('work', 'chest', items); return; }
        const be: BlockEntity = m.type === 'furnace' ? { type: 'furnace', items, burn: m.burn ?? 0, burnMax: m.burnMax ?? 0, cook: m.cook ?? 0, xp: 0 } : { type: 'chest', items, ...(typeof m.dis === 'number' ? { dis: m.dis & 511 } : {}) };
        this.sim.blockEntities.set(m.k, be);
        ev.container(m.k, m.type, items, m.burn, m.burnMax, m.cook);
        return;
      }
      case 'scr':
        this.me.screen = { type: m.type, x: m.x, y: m.y, z: m.z };
        this.me.inv.craftSize = m.type === 'workbench' ? 3 : 2;
        ev.screen(m.type, m.x, m.y, m.z, m.title);
        return;
      case 'eco': ev.eco?.(m); return;
      case 'snd': ev.sound(m.s, m.x, m.y, m.z, m.v, m.p); return;
      case 'fx': ev.fx(m.k, m.x, m.y, m.z, m.d); return;
      case 'hurt': ev.hurt(m.a, m.c, m.fx, m.fz, m.k); return;
      case 'phurt': ev.playerHurt?.(m.id); return;
      case 'death': this.me.dead = true; ev.death(m.msg); return;
      case 'respawn': Object.assign(this.me, { x: m.x, y: m.y, z: m.z, dead: false }); ev.respawn(m.x, m.y, m.z); return;
      case 'tp': Object.assign(this.me, { x: m.x, y: m.y, z: m.z }); ev.teleport(m.x, m.y, m.z, m.yaw); return;
      case 'chat': ev.chat(m.from, m.text, m.kind, m.ts); return;
      case 'time': if (typeof m.gt === 'number') this.syncTick(m.gt); this.sim.time = m.time; this.sim.settings.dayCycle = m.cycle; ev.time(m.time, m.cycle); return;
      case 'wx': this.sim.weather = m.w as Weather; ev.weather(m.w as Weather, m.d); return;
      case 'bolt': ev.lightning(m.x, m.y, m.z); return;
      case 'pmove': ev.pistonMove?.(m.l); return;
      case 'ride': ev.ride?.(m.id, m.s ?? 0); return;
      case 'knock': ev.knock?.(m.x, m.y, m.z, m.s === 1, Number(m.sp) > 0 ? Math.min(40, Number(m.sp)) : 0); return;
      case 'eff': ev.effect?.(String(m.k), effectTicks(m.d)); return;
      case 'dark': ev.dark?.(m.d); return;
      case 'rsl': ev.redstoneLens?.(Number(m.k) || 0, Array.isArray(m.o) ? m.o.slice(0, 4096).map(Number) : [], Array.isArray(m.w) ? m.w.slice(0, 8000).map(Number) : null, m.x === 1); return;
      case 'slp': ev.sleep?.(m.o === 1, Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0, (Number(m.f) || 0) & 3); return;
      case 'trv': ev.travel?.(m.s === 1 ? 'end' : 'start', m.n === 1, m.n === 2); return;
      case 'eo': if (Array.isArray(m.o) && m.o.length === 3) ev.enchantOffers?.(m.o); return;
      case 'boom': ev.boom?.(m.x, m.y, m.z, m.r); return;
      case 'room':
        this.room = m.room;
        this.info.name = m.room.name;
        this.info.difficulty = m.room.difficulty;
        this.sim.difficulty = m.room.difficulty;
        Object.assign(this.sim.settings, { pvp: m.room.settings.pvp, guestsBuild: m.room.settings.guestsBuild, cheats: m.room.settings.cheats });
        for (const p of m.players) this.players.set(p.id, p);
        ev.room(m.room, m.players);
        return;
      case 'mode': this.me.mode = m.mode; this.info.mode = m.mode; ev.mode(m.mode); return;
      case 'crafted': ev.crafted(m.r, m.n); return;
      case 'game': ev.game(m.s); return;
      case 'title': ev.title(m.text, m.sub); return;
      case 'rules': Object.assign(this.sim.settings, m.r); ev.rules?.(m.r); return;
      case 'recipes': this.sim.setDataPacks(cleanPackList(m.d)); ev.recipes?.(this.sim.dataPacks); return;
      case 'rtc': ev.rtc?.(m.from, m.d); return;
      case 'lid': ev.chestLid?.(m.x, m.y, m.z, m.n); return;
      case 'map': this.onMap(m); return;
      case 'decor': if (Array.isArray(m.l)) for (const r of m.l) { if (!Array.isArray(r) || !r.slice(0, 3).every(Number.isInteger)) continue; const d = r[3] && typeof r[3] === 'object' ? { bp: Array.isArray(r[3].bp) ? r[3].bp : undefined, sh: Array.isArray(r[3].sh) ? r[3].sh : undefined, sf: Array.isArray(r[3].sf) ? r[3].sf.slice(0, 3) : undefined } : null; this.sim.setDecorData(r[0], r[1], r[2], d); ev.sign?.(r[0], r[1], r[2]); } return;
      case 'signs': if (Array.isArray(m.l)) for (const r of m.l) { if (!Array.isArray(r) || !r.slice(0, 3).every(Number.isInteger)) continue; this.sim.setSignData(r[0], r[1], r[2], r[3] ? cleanSign(r[3]) : null); ev.sign?.(r[0], r[1], r[2]); } return;
      case 'signEdit': if (Number.isInteger(m.x) && Number.isInteger(m.y) && Number.isInteger(m.z)) ev.signEdit?.(m.x, m.y, m.z, !!m.b); return;
      case 'lect': if (Number.isInteger(m.x) && Number.isInteger(m.y) && Number.isInteger(m.z) && Number.isInteger(m.pg)) ev.lectern?.(m.x, m.y, m.z, m.b && validStack(m.b) ? cloneStack(m.b) : null, m.pg); return;
      case 'mn': ev.mobName?.(String(m.id), m.n); return;
      case 'trade': ev.trade?.({ id: String(m.id), prof: m.prof, xp: m.xp, uses: m.uses, seed: m.seed ?? 0, vt: m.vt ?? 0, cut: typeof m.cut === 'number' && m.cut > 0 ? Math.floor(m.cut) : 0, ...(Array.isArray(m.dem) ? { dem: m.dem.slice(0, 32).map((d) => (Number.isFinite(d) ? Math.max(-1000, Math.min(1000, Math.trunc(d))) : 0)) } : {}) }); return;
      case 'pong': this.rtt = Date.now() - m.c; return;
      case 'cru': ev.crucible?.(m.s && typeof m.s === 'object' ? m.s : null); return;
      case 'cd': ev.countdown?.(Number(m.ms) || 0, String(m.l ?? '').slice(0, 60)); return;
      case 'reset': {
        try { sessionStorage.setItem('strata.rejoin', this.code); } catch { /* storage blocked */ }
        this.closed = true;
        try { this.ws?.close(); } catch { /* ignore */ }
        ev.connection('offline', String(m.msg ?? 'The world was refreshed.'));
        setTimeout(() => { allowLeave(); location.reload(); }, 1500);
        return;
      }
      case 'spos': this.shared = Array.isArray(m.l) ? m.l.filter((r) => Array.isArray(r) && r.length === 5).map(([id, name, x, y, z]) => ({ id: String(id), name: String(name), x: Number(x), y: Number(y), z: Number(z) })) : []; return;
    }
  }

  async start(): Promise<void> { /* attach() completes setup */ }

  requestChunk(cx: number, cz: number): void { this.chunkReqs.push([cx, cz]); }

  tick(dt: number, nowMs: number): void {
    if (this.chunkReqs.length) {
      for (let i = 0; i < this.chunkReqs.length; i += 48) this.send({ t: 'chunks', want: this.chunkReqs.slice(i, i + 48) });
      this.chunkReqs = [];
    }
    if (this.sim) {
      this.sim.setNow(nowMs);
      if (this.sim.settings.dayCycle) this.sim.time += dt * 20;
    }
    const now = Date.now();
    if (this.moveState && now - this.lastMoveSent > 100) {
      const key = this.moveState.map((n) => Math.round(n * 100)).join(',');
      if (key !== this.lastMoveKey || now - this.lastMoveSent > 1000) {
        this.send({ t: 'mv', p: [...this.moveState, Math.round(performance.now())] });
        this.lastMoveKey = key;
        this.lastMoveSent = now;
      }
    }
    if (now - this.lastPing > 3000) { this.lastPing = now; this.send({ t: 'ping', c: now }); }
    this.rateT += dt;
    if (this.rateT >= 1) { this.inRate = this.inCount / this.rateT; this.outRate = this.outCount / this.rateT; this.inCount = 0; this.outCount = 0; this.rateT = 0; }
  }

  move(x: number, y: number, z: number, yaw: number, pitch: number, flags: number): void {
    this.moveState = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000, Math.round(z * 1000) / 1000, Math.round(yaw * 1000) / 1000, Math.round(pitch * 1000) / 1000, flags];
    this.sim.move(this.me, x, y, z, yaw, pitch, flags);
  }

  private flushMove(): void {
    if (this.moveState) { this.send({ t: 'mv', p: [...this.moveState, Math.round(performance.now())] }); this.lastMoveSent = Date.now(); }
  }

  digStart(x: number, y: number, z: number): void { this.flushMove(); this.sim.digStart(this.me, x, y, z); this.send({ t: 'dig', a: 'start', x, y, z }); }
  digAbort(): void { this.sim.digAbort(this.me); this.send({ t: 'dig', a: 'abort', x: 0, y: 0, z: 0 }); }
  digDone(x: number, y: number, z: number): void {
    this.flushMove();
    this.sim.digFinish(this.me, x, y, z);
    this.send({ t: 'dig', a: 'done', x, y, z });
  }
  use(x: number, y: number, z: number, nx: number, ny: number, nz: number, force = false, hy = 0.5, hx = 0.5, hz = 0.5): void {
    this.flushMove();
    this.sim.use(this.me, x, y, z, nx, ny, nz, force, hy, hx, hz);
    this.send({ t: 'use', x, y, z, nx, ny, nz, f: force ? 1 : 0, h: Math.round(hy * 100) / 100, hx: Math.round(hx * 100) / 100, hz: Math.round(hz * 100) / 100 });
    this.ev?.inventory(this.me.inv);
  }
  eat(): void { this.sim.eat(this.me); this.send({ t: 'eat' }); this.ev?.inventory(this.me.inv); }
  swing(): void { this.send({ t: 'sw' }); }
  shoot(power: number, yaw: number, pitch: number): void { this.flushMove(); this.send({ t: 'bow', p: power, y: yaw, x: pitch }); }
  trade(id: string, index: number, times: number): void { this.send({ t: 'trd', id: Number(id), i: index, n: times }); }
  useEntity(id: string): void { this.flushMove(); this.send({ t: 'ue', id: Number(id) }); }
  enchant(i: number): void { this.send({ t: 'ench', i }); }
  anvil(n: string | null): void { this.send({ t: 'anvil', n }); }
  editSign(x: number, y: number, z: number, lines: string[]): void { this.send({ t: 'sign', x, y, z, l: lines.slice(0, 4) }); }
  editBook(slot: number, pages: string[], title?: string): void { this.send(title === undefined ? { t: 'book', s: slot, p: pages } : { t: 'book', s: slot, p: pages, ti: title }); }
  lecternPage(x: number, y: number, z: number, page: number): void { this.send({ t: 'lpage', x, y, z, pg: page }); }
  lecternTake(x: number, y: number, z: number): void { this.send({ t: 'ltake', x, y, z }); }
  private shared: { id: string; name: string; x: number; y: number; z: number }[] = [];
  private share = { all: false, to: [] as string[] };
  sharedPositions(): { id: string; name: string; x: number; y: number; z: number }[] { return this.shared; }
  roster(): { id: string; name: string }[] { return [...this.players.values()].filter((p) => p.id !== this.me.id).map((p) => ({ id: p.id, name: p.name })); }
  shareState(): { all: boolean; to: string[] } { return { all: this.share.all, to: [...this.share.to] }; }
  setShare(to: string[], all: boolean): void { this.share = { all, to: to.slice(0, 64) }; this.send({ t: 'share', to: this.share.to, all }); }

  placeBlueprint(bp: Blueprint, x: number, y: number, z: number, replace = false): void {
    const enc = encodeBlueprint(bp);
    const n = Math.ceil(enc.length / BP_PART);
    if (n > BP_MAX_PARTS) { this.ev?.chat(null, 'That blueprint is too detailed to send.', 'error', Date.now()); return; }
    for (let i = 0; i < n; i++) this.send({ t: 'bpc', i, n, s: enc.slice(i * BP_PART, (i + 1) * BP_PART) });
    this.send({ t: 'bp', x, y, z, n, name: bp.name, rep: replace || undefined });
  }

  attack(id: string): void { this.flushMove(); this.send({ t: 'atk', id: Number(id) }); }
  attackPlayer(pid: string): void { this.flushMove(); this.send({ t: 'pvp', pid }); }
  invOp(op: InvOp): void {
    const s = this.seq++;
    this.lastSent = s;
    this.lastSentAt = Date.now();
    this.sim.invOp(this.me, op);
    this.expected.set(s, invHash(this.me.inv));
    this.send({ t: 'inv', op, s });
    if (op.t === 'close') this.me.screen.type = null;
    this.ev?.inventory(this.me.inv);
  }
  chat(text: string): void { const t = text.trim(); if (t) this.send({ t: 'chat', text: t.slice(0, /^\/(lootdrop|crucible)\b/i.test(t) ? 1500 : 200) }); }
  respawn(): void { this.send({ t: 'respawn' }); }
  buy(k: string): void { this.send({ t: 'buy', k }); }
  roomUpdate(patch: Omit<Extract<C2S, { t: 'room' }>, 't'>): void { this.send({ t: 'room', ...patch }); }
  kick(pid: string): void { this.send({ t: 'kick', pid }); }
  mute(pid: string, on: boolean): void { this.send({ t: 'mute', pid, on }); }
  rtc(to: string, d: unknown): void { this.send({ t: 'rtc', to, d }); }
  sendSkin(skin: { png: string; slim: boolean } | null): void { this.send({ t: 'skin', skin }); }
  setDataPacks(d: DataRecipes[]): void { this.send({ t: 'datapacks', d }); }
  ecoAction(a: Record<string, unknown>): void { this.send({ ...a, t: 'eco', a: String(a.a ?? '') }); }
  getBlockEntity(key: string): BlockEntity | undefined { return this.sim?.blockEntities.get(key); }
  private clientMaps = new Map<number, ClientMap>();
  private mapAsked = new Map<number, number>();
  getMap(id: number): ClientMap | null {
    const m = this.clientMaps.get(id);
    if (m) return m;
    const now = Date.now();
    if (now - (this.mapAsked.get(id) ?? 0) > 5000 && this.mapAsked.size < 256) { this.mapAsked.set(id, now); this.send({ t: 'mapq', id }); }
    return null;
  }
  private onMap(m: Extract<S2C, { t: 'map' }>): void {
    if (!Number.isInteger(m.id) || m.id < 0) return;
    let cm = this.clientMaps.get(m.id);
    if (typeof m.c === 'string') {
      const c = decodeColors(m.c, 16384);
      if (!c) return;
      const sc = Math.max(0, Math.min(4, (m.s ?? 0) | 0));
      cm = { data: { id: m.id, cx: (m.x ?? 0) | 0, cz: (m.z ?? 0) | 0, scale: sc, dim: m.d === 'n' || m.d === 'e' ? m.d : 'o', locked: !!m.l, c }, marks: cm?.marks ?? [], ver: (cm?.ver ?? 0) + 1 };
      this.clientMaps.set(m.id, cm);
      this.sim.maps.set(m.id, cm.data);
    }
    if (!cm) return;
    if (Array.isArray(m.p) && m.p.length === 5) {
      const [x0, z0, w, h, b] = m.p, patch = typeof b === 'string' ? decodeColors(b, (w | 0) * (h | 0)) : null;
      if (patch) applyPatch(cm.data.c, x0 | 0, z0 | 0, w | 0, h | 0, patch);
    }
    if (Array.isArray(m.m)) cm.marks = m.m.slice(0, 80).filter((k: unknown) => Array.isArray(k) && typeof k[0] === 'string' && /^[a-z_]{1,32}$/.test(k[0])).map(([t, x, z, r, n]: (string | number)[]) => {
      const k: MapMark = { t: t as string, x: Math.max(-128, Math.min(127, (x as number) | 0)), z: Math.max(-128, Math.min(127, (z as number) | 0)), r: ((r as number) | 0) & 15 };
      if (typeof n === 'string' && n) k.n = n.slice(0, 50);
      return k;
    });
    cm.ver++;
  }
  close(): void { this.closed = true; this.ws?.close(1000, 'leaving'); this.ws = null; this.state = 'offline'; }
  stats() { return { rtt: this.rtt, inRate: this.inRate, outRate: this.outRate, state: this.state }; }
  get mode(): GameMode { return this.me.mode; }
}
