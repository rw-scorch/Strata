import type { MapMark } from '../core/maps';
import type { ClientMap } from './Session';
import type { EarthData } from '../core/earth/EarthData';
import type { Blueprint } from '../core/blueprint';
import { localSupporterColor, staffRole } from '../storage/Settings';
import { GenRegistry, GEN_LEVEL, LEGACY_LEVEL } from '../core/worldgen/genLevel';
import { ruleSnapshot } from '../core/sim/WorldSim';
import { fitBorder } from '../core/dimension';
import { WorldSim, SimPlayer, SimEvent, newPlayer, BlockEntity, entTypeCode, entExtra, freshEndState } from '../core/sim/WorldSim';
import { Minigame, GameState } from '../core/labs/minigames/Minigame';
import { WorldGenerator } from '../core/worldgen/WorldGenerator';
import { MOBS, MobType, PASTURE_TYPES, TIDE_TYPES, WILD_TYPES } from '../core/sim/mobs';
import { ENT_KIND } from '../core/protocol';
import { sanitizeInv, InvOp, cloneStack } from '../core/inventory';
import { cleanPackList } from '../core/datapack';
import type { DataRecipes } from '../core/crafting';
import type { ChunkManager } from './ChunkManager';
import type { GameSession, SessionEvents, SessionInfo } from './Session';
import { WorldStorage, WorldMeta, WorldState } from '../storage/WorldStorage';
import type { GenBlockEntity } from '../core/worldgen/WorldGenerator';
import { chunkKey } from '../core/chunk';
import type { RefreshHost } from '../core/refresh';
import type { Appearance } from '../core/sim/WorldSim';

export class LocalSession implements GameSession {
  readonly info: SessionInfo;
  readonly sim: WorldSim;
  readonly me: SimPlayer;
  gameTick(): number { return this.sim.tickCount; }
  private ev: SessionEvents;
  private meta: WorldMeta;
  private acc = 0;
  private beChunks: Set<string>;
  private built: Set<string>;
  private chunks: ChunkManager;
  private playStart = Date.now();
  flying = false;

  constructor(meta: WorldMeta, state: WorldState | null, chunks: ChunkManager, ev: SessionEvents, name: string, appearance: Appearance, earth: EarthData | null = null) {
    this.meta = meta;
    this.ev = ev;
    this.chunks = chunks;
    const gen = new WorldGenerator(meta.seed, meta.arena ?? null, meta.climate === undefined && !meta.studio && meta.secret === undefined && !meta.realistic && !earth && !meta.era && !meta.continuum ? undefined : { climate: meta.climate, studio: meta.studio, ...(meta.realistic ? { realistic: true } : {}), ...(meta.continuum ? { continuum: true } : {}), ...(meta.heritage ? { heritage: true } : {}), ...(earth ? { earth } : {}), ...(meta.era ? { era: meta.era } : {}), ...(meta.secret === undefined ? {} : { secret: meta.secret }) });
    this.sim = new WorldSim({
      seed: meta.seed, store: chunks, gen, difficulty: meta.difficulty, emit: (e) => this.onEvent(e),
      validateMoves: false, authoritative: true, spawn: state?.spawn ?? undefined,
    });
    gen.levelAt = (cx, cz) => this.levels.level(cx, cz, false);
    this.sim.settings.cheats = state?.cheats ?? meta.mode === 'creative';
    if (meta.arena) this.sim.game = new Minigame(this.sim, meta.arena);
    this.sim.settings.dayCycle = state?.dayCycle ?? true;
    Object.assign(this.sim.settings, state?.rules ?? {});
    if (this.sim.settings.border === undefined && meta.border !== undefined) this.sim.settings.border = meta.border;
    if (this.sim.settings.charter === undefined && meta.charter) this.sim.settings.charter = meta.charter;
    if (state?.claims) this.sim.claims.load(state.claims);
    this.sim.setDataPacks(cleanPackList(state?.datapacks));
    if (meta.studio) {
      this.sim.settings.mobSpawning = false;
      this.sim.settings.weatherCycle = false;
      this.sim.settings.cheats = true;
      if (!state) { this.sim.time = 6000; this.sim.settings.dayCycle = false; }
    }
    this.sim.keepPopulated = true;
    this.sim.populated = new Set(state?.populated ?? []);
    this.beChunks = new Set(state?.beChunks ?? []);
    this.built = new Set(state?.built ?? []);
    if (state) {
      this.sim.time = state.time;
      this.sim.weather = state.weather;
      this.sim.weatherTimer = state.weatherTimer;
      if (state.end) this.sim.endState = { ...freshEndState(), ...state.end };
      for (const [k, be] of state.blockEntities) {
        this.sim.blockEntities.set(k, be);
        if (be.type === 'furnace' || be.type === 'campfire') this.sim.activeFurnaces.add(k);
      }
      this.sim.reindexSigns();
    }
    const p = newPlayer('local', name, meta.mode, this.sim.spawn);
    p.appearance = appearance;
    p.op = true;
    if (state?.player) {
      const s = state.player;
      Object.assign(p, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch, mode: s.mode, health: s.health, food: s.food, sat: s.sat, air: s.air, xp: s.xp, dead: s.dead, spawn: s.spawn, anchor: s.anchor, bedAt: s.bedAt, awake: s.awake ?? 0, peakY: s.y });
      p.inv = sanitizeInv(s.inv);
      this.flying = s.flying;
      if (s.homes) p.homes = s.homes;
      if (s.back) p.back = s.back;
      if (Array.isArray(s.pearls)) p.pearls = s.pearls.filter((q) => q && [q.x, q.y, q.z, q.vx, q.vy, q.vz].every(Number.isFinite)).slice(0, 64);
    }
    p.supporter = localSupporterColor();
    this.me = p;
    if (!meta.arena) void staffRole().then((r) => { if (r && this.me === p) p.staff = r; });
    this.pendingMobs = state?.mobs ?? [];
    this.sim.villagersLoad(state?.villagers);
    if (state?.fixtures) this.sim.loadFixtures(state.fixtures);
    if (state?.inhabited) this.sim.inhabitedLoad(state.inhabited);
    if (state?.maps) this.sim.mapsLoad(state.maps, state.mapNext);
    this.info = { kind: 'local', name: meta.name, seed: meta.seed, climate: meta.climate, realistic: !!meta.realistic, ...(meta.earth ? { earth: meta.earth } : {}), ...(meta.era ? { era: meta.era } : {}), studio: !!meta.studio, mode: p.mode, difficulty: meta.difficulty, spawn: this.sim.spawn, isOwner: true, arena: meta.arena ?? null };
  }

  private pendingMobs: WorldState['mobs'];

  async start(): Promise<void> {
    this.sim.addPlayer(this.me);
    this.ev.time(this.sim.time, this.sim.settings.dayCycle);
    this.ev.weather(this.sim.weather);
    this.ev.rules?.(ruleSnapshot(this.sim.settings));
    this.ev.recipes?.(this.sim.dataPacks);
    this.ev.inventory(this.me.inv);
    this.emitVitals();
  }

  private levels = new GenRegistry(GEN_LEVEL);
  private stored: Set<string> = new Set();

  private refreshHost(): RefreshHost {
    return {
      explored: () => { const out = new Set<string>(this.levels.keys()); for (const k of this.stored) out.add(k); for (const k of this.beChunks) out.add(k); return out; },
      saved: () => { const out = new Set<string>(this.stored); for (const k of this.chunks.dirtyKeys()) out.add(k); return out; },
      built: () => this.built,
      level: (cx, cz) => this.levels.level(cx, cz, false),
      fresh: (cx, cz) => this.sim.gen.generate(cx, cz, this.levels.level(cx, cz, false), this.levels.oldMask(cx, cz)),
      load: (cx, cz) => this.chunks.raw(cx, cz) ?? (this.stored.has(chunkKey(cx, cz)) ? WorldStorage.loadChunk(this.meta.id, cx, cz) : null),
      apply: (keys) => {
        for (const k of keys) {
          const [cx, cz] = k.split(',').map(Number);
          this.chunks.reset(cx, cz);
          this.stored.delete(k); this.beChunks.delete(k); this.built.delete(k);
          this.levels.quiet(cx, cz, GEN_LEVEL);
        }
      },
    };
  }

  initLevels(state: WorldState | null, stored: Set<string>): void {
    this.stored = stored;
    if (!this.meta.arena && !this.meta.studio) this.sim.refreshHost = this.refreshHost();
    if (this.sim.settings.border === undefined && !this.meta.arena && !this.meta.studio) {
      const keys: [number, number][] = [];
      for (const k of [...stored, ...(state?.beChunks ?? [])]) { const [a, b] = k.split(',').map(Number); if (Number.isFinite(a) && Number.isFinite(b)) keys.push([a, b]); }
      for (const q of state?.genPts ?? []) keys.push(q);
      const p = state?.player;
      const fit = fitBorder(keys, [p, p?.spawn, state?.spawn, ...Object.values(p?.homes ?? {})].filter((q): q is { x: number; y: number; z: number } => !!q));
      if (fit) { this.sim.settings.border = fit; this.ev.rules?.(ruleSnapshot(this.sim.settings)); }
    }
    if (!state) { this.levels = new GenRegistry(GEN_LEVEL); return; }
    if (state.genBase === undefined) {
      const pts: [number, number][] = [];
      for (const k of stored) { const [a, b] = k.split(',').map(Number); if (Number.isFinite(a) && Number.isFinite(b)) pts.push([a, b]); }
      for (const k of state.beChunks ?? []) { const [a, b] = k.split(',').map(Number); if (Number.isFinite(a) && Number.isFinite(b)) pts.push([a, b]); }
      const p = state.player;
      for (const q of [p, p?.spawn, state.spawn, ...Object.values(p?.homes ?? {})]) if (q) pts.push([Math.floor(q.x / 16), Math.floor(q.z / 16)]);
      if (!pts.length) pts.push([0, 0]);
      this.levels = new GenRegistry(LEGACY_LEVEL, pts);
    } else this.levels = new GenRegistry(state.genBase, state.genPts ?? [], state.genLv);
  }

  markBuilt(cx: number, cz: number): void { this.built.add(chunkKey(cx, cz)); }
  builtChunks(): ReadonlySet<string> { return this.built; }

  chunkLevel(cx: number, cz: number): number { return this.meta.arena ? GEN_LEVEL : this.levels.level(cx, cz); }
  chunkOld(cx: number, cz: number): Uint8Array | null { return this.meta.arena ? null : this.levels.oldMask(cx, cz); }

  onGenerated(cx: number, cz: number, ents: GenBlockEntity[]): void {
    const k = chunkKey(cx, cz);
    if (this.beChunks.has(k)) return;
    this.beChunks.add(k);
    for (const e of ents) this.sim.addGeneratedChest(cx * 16 + e.x, e.y, cz * 16 + e.z, e.items, e.type, e.mob, e.face, e.yaw, e.sh);
  }

  private emitVitals(): void {
    const p = this.me;
    this.ev.vitals({ health: p.health, food: p.food, sat: p.sat, air: p.air, xp: p.xp, dead: p.dead, mode: p.mode, fire: p.fireT > 0, absorb: p.absorb ?? 0 });
  }

  private onEvent(e: SimEvent): void {
    const ev = this.ev;
    switch (e.e) {
      case 'block': ev.block(e.x, e.y, e.z, e.v, e.old); return;
      case 'sound': if (!e.to || e.to === this.me.id) ev.sound(e.s, e.x, e.y, e.z, e.vol, e.pitch); return;
      case 'particles': ev.fx(e.k, e.x, e.y, e.z, e.d); return;
      case 'spawn': {
        const x = e.ent;
        ev.entity(String(x.id), x.kind, entTypeCode(x), x.x, x.y, x.z, x.yaw, x.flags, entExtra(x));
        return;
      }
      case 'remove': ev.entityRemove(String(e.id), e.why === 'death', e.by); return;
      case 'vitals': if (e.p === this.me) this.emitVitals(); return;
      case 'inv': if (e.p === this.me) ev.inventory(this.me.inv); return;
      case 'container': {
        const [bx, , bz] = e.key.split(',').map(Number);
        if (Number.isFinite(bx) && Number.isFinite(bz)) this.sim.refreshForget(bx >> 4, bz >> 4);
        const v = this.sim.containerView(this.me);
        if (v && v.keys.includes(e.key)) {
          if (v.type === 'furnace') ev.container(v.key, 'furnace', v.items, v.burn, v.burnMax, v.cook);
          else ev.container(v.key, 'chest', v.items);
        }
        return;
      }
      case 'chestLid': ev.chestLid?.(e.x, e.y, e.z, e.n); return;
      case 'sign': ev.sign?.(e.x, e.y, e.z); return;
      case 'decor': ev.sign?.(e.x, e.y, e.z); return;
      case 'map': this.mapVer.set(e.id, (this.mapVer.get(e.id) ?? 0) + 1); return;
      case 'signEdit': if (e.p === this.me) ev.signEdit?.(e.x, e.y, e.z, e.b); return;
      case 'lectern': if (e.to === this.me.id) ev.lectern?.(e.x, e.y, e.z, e.book, e.page); return;
      case 'screen': {
        const sc = e.p.screen;
        ev.screen(sc.type, sc.x, sc.y, sc.z, e.p.screenTitle);
        if (sc.type === 'chest' || sc.type === 'furnace' || sc.type === 'crafter' || sc.type === 'beacon' || sc.type === 'brew') this.onEvent({ e: 'container', key: `${sc.x},${sc.y},${sc.z}` });
        return;
      }
      case 'hurt': ev.hurt(e.amount, e.cause, e.fx, e.fz, e.kb); return;
      case 'death': ev.death(e.msg); return;
      case 'respawn': ev.respawn(e.p.x, e.p.y, e.p.z); return;
      case 'tp': ev.teleport(e.p.x, e.p.y, e.p.z, e.yaw); return;
      case 'warm': if (e.id === this.me.id) this.chunks.warmUp(e.cx, e.cz); return;
      case 'chunkReset': { const k = chunkKey(e.cx, e.cz); this.beChunks.delete(k); this.built.delete(k); if (!this.meta.arena) this.levels.set(e.cx, e.cz, GEN_LEVEL); return; }
      case 'msg': if (e.to && e.to !== this.me.id) return; ev.chat(null, e.text, e.kind === 'death' ? 'death' : e.kind === 'error' ? 'error' : 'info', Date.now()); return;
      case 'lightning': ev.lightning(e.x, e.y, e.z); return;
      case 'pmove': ev.pistonMove?.(e.l); return;
      case 'ride': if (e.p === this.me) ev.ride?.(e.id, e.seat ?? 0); return;
      case 'work': if (e.p === this.me) { ev.container('work', 'chest', e.items.map((s) => s ? cloneStack(s) : null)); if (e.offers) ev.enchantOffers?.(e.offers); } return;
      case 'knock': if (e.p === this.me) ev.knock?.(e.x, e.y, e.z, !!e.set, e.spin ?? 0); return;
      case 'effect': if (e.p === this.me) ev.effect?.(e.k, e.t); return;
      case 'dark': if (e.p === this.me) ev.dark?.(e.t); return;
      case 'rsdebug': if (e.p === this.me) ev.redstoneLens?.(e.t, e.order, e.power, !!e.off); return;
      case 'sleep': if (e.p === this.me) ev.sleep?.(e.on, e.x, e.y, e.z, e.f); return;
      case 'travel': if (e.p === this.me) ev.travel?.(e.phase, e.nether, e.end); return;
      case 'boom': ev.boom?.(e.x, e.y, e.z, e.r); return;
      case 'weather': ev.weather(e.w, e.d); return;
      case 'time': ev.time(this.sim.time, this.sim.settings.dayCycle); return;
      case 'rules': ev.rules?.(ruleSnapshot(this.sim.settings)); return;
      case 'mode': this.info.mode = e.p.mode; ev.mode(e.p.mode); return;
      case 'crafted': ev.crafted(e.recipe.id, e.times); return;
      case 'game': ev.game(e.state as GameState); return;
      case 'title': if (!e.to || e.to === this.me.id) ev.title(e.text, e.sub); return;
      case 'crucible': ev.crucible?.(e.v); return;
      case 'mobname': ev.mobName?.(String(e.id), e.name); return;
      case 'trade': if (e.p === this.me) ev.trade?.({ id: String(e.v.id), prof: e.v.prof ?? 0, xp: e.v.vxp ?? 0, uses: [...(e.v.uses ?? [])], seed: e.v.tseed ?? 0, vt: e.v.vt ?? 0, cut: this.sim.tradeCut(e.p, e.v), ...(e.v.dem?.length ? { dem: [...e.v.dem] } : {}) }); return;
      case 'reject': return;
    }
  }

  tick(dt: number, nowMs: number): void {
    this.acc += Math.min(dt, 0.25);
    let n = 0;
    while (this.acc >= 0.05 && n < 5) {
      this.acc -= 0.05;
      this.sim.setNow(nowMs);
      if (this.pendingMobs.length && this.chunks.isLoaded(Math.floor(this.me.x), Math.floor(this.me.z))) {
        this.pendingMobs = this.pendingMobs.filter((m) => {
          if (!MOBS[m.type]) return false;
          if (!this.chunks.isLoaded(Math.floor(m.x), Math.floor(m.z))) return m.type === 'shellward' || m.type === 'elderwarden' || WILD_TYPES.has(m.type) || !!(m.tag && (m.tag.t || m.tag.b || m.tag.c || m.tag.sd));
          const e = this.sim.spawnMob(m.type, m.x, m.y, m.z, m.size); e.health = m.health;
          if (m.cube) e.cube = m.cube;
          if (m.tag) { this.sim.applyPastureTag(e, m.tag); e.health = Math.min(e.maxHealth, m.health); }
          if (m.vg) e.vgid = m.vg;
          if (m.hm) e.home = m.hm;
          if (m.name) { e.cname = m.name; e.persistent = true; }
          if (m.type === 'shellward') { e.persistent = true; e.att = m.att; }
          if (m.ln && !e.leash) this.sim.tieMob(e, { knot: m.ln });
          return false;
        });
      }
      this.sim.tick();
      n++;
    }
    for (const e of this.sim.entities.values()) {
      const type = entTypeCode(e);
      this.ev.entity(String(e.id), e.kind, type, e.x, e.y, e.z, e.yaw, e.flags, entExtra(e));
    }
    void ENT_KIND;
  }

  move(x: number, y: number, z: number, yaw: number, pitch: number, flags: number): void { this.sim.setNow(performance.now()); this.sim.move(this.me, x, y, z, yaw, pitch, flags); }
  digStart(x: number, y: number, z: number): void { this.sim.setNow(performance.now()); this.sim.digStart(this.me, x, y, z); }
  digAbort(): void { this.sim.digAbort(this.me); }
  digDone(x: number, y: number, z: number): void { this.sim.setNow(performance.now()); this.sim.digFinish(this.me, x, y, z); }
  use(x: number, y: number, z: number, nx: number, ny: number, nz: number, force = false, hy = 0.5, hx = 0.5, hz = 0.5): void { this.sim.use(this.me, x, y, z, nx, ny, nz, force, hy, hx, hz); }
  eat(): void { this.sim.setNow(performance.now()); this.sim.eat(this.me); }
  swing(): void { this.sim.setNow(performance.now()); this.sim.swing(this.me); }
  shoot(power: number, yaw: number, pitch: number): void { this.sim.setNow(performance.now()); this.sim.shootBow(this.me, power, yaw, pitch); }
  trade(id: string, index: number, times: number): void { this.sim.setNow(performance.now()); this.sim.trade(this.me, Number(id), index, times); }
  useEntity(id: string): void { this.sim.setNow(performance.now()); this.sim.useEntity(this.me, Number(id)); }
  enchant(i: number): void { this.sim.enchant(this.me, i); }
  anvil(n: string | null): void { this.sim.anvil(this.me, n); }
  editSign(x: number, y: number, z: number, lines: string[]): void { this.sim.editSign(this.me, x, y, z, lines); }
  editBook(slot: number, pages: string[], title?: string): void { this.sim.editBook(this.me, slot, pages, title); }
  lecternPage(x: number, y: number, z: number, page: number): void { this.sim.lecternPage(this.me, x, y, z, page); }
  lecternTake(x: number, y: number, z: number): void { this.sim.lecternTake(this.me, x, y, z); }
  attack(id: string): void { this.sim.setNow(performance.now()); this.sim.attack(this.me, Number(id)); }
  attackPlayer(): void { /* single player */ }
  invOp(op: InvOp): void { this.sim.invOp(this.me, op); this.ev.inventory(this.me.inv); }
  buy(key: string): void { this.sim.buy(this.me, key); }

  respawn(): void { this.sim.respawn(this.me); }
  placeBlueprint(bp: Blueprint, x: number, y: number, z: number, replace = false): void {
    this.sim.setNow(performance.now());
    const r = this.sim.placeBlueprint(this.me, bp, x, y, z, replace);
    if (r) this.ev.chat(null, r, 'info', Date.now());
  }

  getBlockEntity(key: string): BlockEntity | undefined { return this.sim.blockEntities.get(key); }
  private mapVer = new Map<number, number>();
  private markCache = new Map<number, { at: number; marks: MapMark[] }>();
  getMap(id: number): ClientMap | null {
    const data = this.sim.maps.get(id);
    if (!data) return null;
    const now = performance.now();
    let mc = this.markCache.get(id);
    if (!mc || now - mc.at > 200) this.markCache.set(id, (mc = { at: now, marks: this.sim.mapMarks(id) }));
    return { data, marks: mc.marks, ver: this.mapVer.get(id) ?? 0 };
  }

  chat(text: string): void {
    const t = text.trim();
    if (!t) return;
    if (t.startsWith('/')) {
      const out = this.sim.command(this.me, t);
      if (out) this.ev.chat(null, out, out.startsWith('Unknown') || out.startsWith('You do not') ? 'error' : 'info', Date.now());
      return;
    }
    this.ev.chat({ id: this.me.id, name: this.me.name }, t, 'chat', Date.now());
  }

  setDifficulty(d: WorldMeta['difficulty']): void {
    this.meta.difficulty = d;
    this.sim.difficulty = d;
    this.info.difficulty = d;
  }

  async save(_manual: boolean): Promise<void> {
    const p = this.me;
    const chunks = this.chunks.collectDirtySaves();
    if (!this.meta.arena) await WorldStorage.saveChunks(this.meta.id, chunks);
    const mobs: WorldState['mobs'] = [];
    for (const e of this.sim.entities.values()) if (e.kind === 'mob' && !(e.persistent && (e.type === 'villager' || e.type === 'hollowkin')) && ((!MOBS[e.type as MobType].hostile && e.type !== 'riftcore') || e.type === 'shellward' || e.type === 'elderwarden')) mobs.push({ type: e.type as MobType, x: e.x, y: e.y, z: e.z, health: e.health, att: e.att, ...(e.type === 'sulfur_cube' ? { size: e.size, cube: e.cube, name: e.cname } : {}), ...(PASTURE_TYPES.has(e.type as MobType) || TIDE_TYPES.has(e.type as MobType) || WILD_TYPES.has(e.type as MobType) ? { tag: this.sim.pastureTag(e), name: e.cname, ...(e.vgid ? { vg: e.vgid } : {}), ...(e.home ? { hm: e.home } : {}) } : {}), ...(e.leash?.knot ? { ln: e.leash.knot } : {}) });
    const now = Date.now();
    this.meta.playTime += now - this.playStart;
    this.playStart = now;
    this.meta.mode = this.me.mode;
    if (this.sim.charter !== 'frontier') this.meta.charter = this.sim.charter; else delete this.meta.charter;
    await WorldStorage.saveState(this.meta, {
      player: { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, mode: p.mode, flying: this.flying, inv: p.inv, health: p.health, food: p.food, sat: p.sat, air: p.air, xp: p.xp, dead: p.dead, spawn: p.spawn, anchor: p.anchor, bedAt: p.bedAt, awake: p.awake ?? 0, homes: p.homes, back: p.back, pearls: this.sim.pearlsOf(p.id) },
      time: this.sim.time, weather: this.sim.weather, weatherTimer: this.sim.weatherTimer, spawn: this.sim.spawn, end: this.sim.endState,
      blockEntities: [...this.sim.blockEntities.entries()].filter(([k]) => !k.includes(',-64,')), beChunks: [...this.beChunks], mobs, fixtures: this.sim.fixtures(), inhabited: this.sim.inhabitedSave(true) ?? undefined, claims: this.sim.claims.size ? this.sim.claims.save() : undefined,
      dayCycle: this.sim.settings.dayCycle, cheats: this.sim.settings.cheats,
      populated: [...this.sim.populated],
      genBase: this.levels.base, genPts: this.levels.points.length ? this.levels.points : undefined, genLv: this.levels.encode(), villagers: this.sim.villagersSave(), built: this.built.size ? [...this.built] : undefined,
      rules: ruleSnapshot(this.sim.settings),
      datapacks: this.sim.dataPacks.length ? this.sim.dataPacks : undefined,
      maps: this.sim.maps.size ? this.sim.mapsSave() : undefined, mapNext: this.sim.nextMapId || undefined,
    });
  }

  setDataPacks(d: DataRecipes[]): void {
    this.sim.setDataPacks(cleanPackList(d));
    this.ev.recipes?.(this.sim.dataPacks);
    void this.save(false);
  }

  close(): void { /* nothing to tear down */ }
  stats() { return { rtt: 0, inRate: 0, outRate: 0, state: 'local' }; }
  get worldMeta(): WorldMeta { return this.meta; }
}
