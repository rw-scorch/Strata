import { Sandbox, failed, type Reply, type ModInfo, type Cmd } from './Sandbox';
import { loadStore, saveStore, codeOf, KIT_ID, newId, scriptName, MAX_SCRIPTS, MAX_CODE, type BreachStore, type ScriptRec } from './store';
import { AI_BRIEF } from './brief';
import { BreachOverlay } from './Overlay';
import { getBlock, blockId, isSolid, isReplaceable } from '../core/blocks';
import { heldStack, type ItemStack } from '../core/inventory';
import { getItem, I, spearIndex } from '../core/items';
import { MOB_BY_CODE } from '../core/sim/mobs';
import { MF, breakTime } from '../core/sim/WorldSim';
import { attackStats, attackCharge } from '../core/sim/combat';
import type { LocalPlayer, PlayerHooks } from '../game/Player';
import type { InputState } from '../controls/InputState';
import type { GameSession, ChatKind } from '../game/Session';
import type { Renderer } from '../rendering/Renderer';
import type { BlockInteraction } from '../game/BlockInteraction';

export interface BreachHost {
  session: GameSession;
  player: LocalPlayer;
  world: { getBlock(x: number, y: number, z: number): number; isLoaded(x: number, z: number): boolean };
  renderer: Renderer;
  interaction: BlockInteraction;
  input: InputState;
  hudRoot: HTMLElement;
  isPlaying(): boolean;
  setModal(open: boolean): void;
  chatLine(text: string, kind: ChatKind): void;
  sendChat(text: string): void;
  swing(): void;
  touch(): boolean;
}

export interface LogLine { t: number; text: string; kind: 'info' | 'error' | 'out' | 'in' }

const RAD = Math.PI / 180;
const NEIGH: [number, number, number][] = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
const KEY_ALIASES: Record<string, string> = { rshift: 'ShiftRight', lshift: 'ShiftLeft', rctrl: 'ControlRight', lctrl: 'ControlLeft', ralt: 'AltRight', lalt: 'AltLeft', space: 'Space', tab: 'Tab', grave: 'Backquote', backquote: 'Backquote', insert: 'Insert', delete: 'Delete', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

export function keyCodeOf(name: string): string | null {
  const n = name.trim();
  if (!n) return null;
  const l = n.toLowerCase();
  if (KEY_ALIASES[l]) return KEY_ALIASES[l];
  if (/^[a-z]$/.test(l)) return `Key${l.toUpperCase()}`;
  if (/^[0-9]$/.test(l)) return `Digit${l}`;
  if (/^f([1-9]|1[0-2])$/.test(l)) return l.toUpperCase();
  if (/^(Key[A-Z]|Digit\d|F\d{1,2}|Numpad\w+|Arrow\w+|Shift\w+|Control\w+|Alt\w+|Backquote|Insert|Delete|Home|End|Page\w+|Space|Tab|Minus|Equal|Bracket\w+|Semicolon|Quote|Comma|Period|Slash|Backslash)$/.test(n)) return n;
  return null;
}

export function keyLabel(code: string | undefined): string {
  if (!code) return '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  const rev = Object.entries(KEY_ALIASES).find(([, v]) => v === code);
  return rev ? rev[0].toUpperCase() : code;
}

export const toStrataYaw = (deg: number): number => Math.PI - deg * RAD;
export const toMcYaw = (yaw: number): number => { const d = 180 - yaw / RAD; return ((((d + 180) % 360) + 360) % 360) - 180; };

export class BreachClient {
  readonly store: BreachStore;
  mods: ModInfo[] = [];
  logs: LogLine[] = [];
  errors = new Map<string, string>();
  status: 'loading' | 'ready' | 'failed' = 'loading';
  private sb: Sandbox | null = null;
  private hooks = new Set<string>();
  private ticking = false;
  private draws: Cmd[] = [];
  private rot: [number, number] | null = null;
  private spoof = false;
  private atkTimes: number[] = [];
  private lastAtk = -1e9;
  private heldId = -1;
  private placeTimes: number[] = [];
  private sayTimes: number[] = [];
  private msgTimes: number[] = [];
  private recent = new Map<string, number>();
  private dig: { x: number; y: number; z: number; at: number } | null = null;
  private strikes: number[] = [];
  private errAt = new Map<string, number>();
  private listeners = new Set<() => void>();
  private overlay: BreachOverlay;
  private hud: HTMLElement;
  private saveT: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private restarting = false;
  private tickN = 0;
  private gui: { open: boolean; show(): void; hide(silent?: boolean): void; refresh(): void; dispose(): void } | null = null;
  private console: { open: boolean; show(): void; hide(silent?: boolean): void; refresh(): void; dispose(): void } | null = null;
  private touchBtn: HTMLElement | null = null;

  constructor(private host: BreachHost, private storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage) {
    this.store = loadStore(storage);
    this.overlay = new BreachOverlay(host.renderer, host.hudRoot);
    this.hud = document.createElement('div');
    this.hud.className = 'breach-list';
    host.hudRoot.appendChild(this.hud);
    const p = host.player;
    p.mayFly = true;
    const hooks: PlayerHooks = {
      preTick: (inp) => this.preTick(inp),
      move: (dx, dy, dz) => this.hookMove(dx, dy, dz),
      jump: (m) => this.hookJump(m),
      knock: (x, y, z) => this.hookKnock(x, y, z),
      postTick: () => { if (this.hooks.has('playerPostTick')) this.call('post', {}, 15); },
    };
    p.hooks = hooks;
    host.interaction.onAttack = (id) => { this.lastAtk = performance.now(); if (this.hooks.has('attack')) this.call('event', { name: 'attack', data: { id } }, 15); };
    window.addEventListener('keydown', this.onKeyDown, true);
    window.addEventListener('keyup', this.onKeyUp, true);
    if (host.touch()) {
      this.touchBtn = document.createElement('button');
      this.touchBtn.className = 'breach-touch';
      this.touchBtn.textContent = 'Hacks';
      this.touchBtn.addEventListener('click', (e) => { e.preventDefault(); this.openGui(); });
      host.hudRoot.appendChild(this.touchBtn);
    }
    this.log('Strata Breach client starting. Right Shift opens the ClickGUI, .help lists commands.', 'info');
    void this.start();
  }

  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private changed(): void { for (const f of this.listeners) { try { f(); } catch { /* ui error */ } } this.renderList(); }

  log(text: string, kind: LogLine['kind'] = 'out'): void {
    this.logs.push({ t: Date.now(), text, kind });
    if (this.logs.length > 400) this.logs.splice(0, this.logs.length - 400);
    for (const f of this.listeners) { try { f(); } catch { /* ui error */ } }
  }

  private say(text: string, kind: ChatKind = 'info'): void {
    const now = performance.now();
    while (this.msgTimes.length && now - this.msgTimes[0] > 1000) this.msgTimes.shift();
    if (this.msgTimes.length >= 12) return;
    this.msgTimes.push(now);
    this.host.chatLine(`[Breach] ${text}`, kind);
  }

  private async start(): Promise<void> {
    try {
      this.sb = await Sandbox.create({ block: (x, y, z) => this.blockInfo(x, y, z), ray: (a, b, c, d, e, f) => this.clear(a, b, c, d, e, f) });
    } catch (e) {
      this.status = 'failed';
      this.log(`The script engine could not start: ${(e as Error).message}`, 'error');
      this.say('The script engine could not start on this device.', 'error');
      this.changed();
      return;
    }
    if (this.disposed) { this.sb.dispose(); this.sb = null; return; }
    this.host.renderer.fullbright = false;
    this.host.interaction.reachBonus = 0;
    for (const s of this.store.scripts) if (s.on) this.loadScript(s, false);
    this.status = 'ready';
    const n = this.mods.length;
    this.log(`Engine ready: ${n} module${n === 1 ? '' : 's'} from ${this.store.scripts.filter((s) => s.on).length} script${this.store.scripts.filter((s) => s.on).length === 1 ? '' : 's'}.`, 'info');
    this.changed();
  }

  private loadScript(s: ScriptRec, announce = true): boolean {
    if (!this.sb) return false;
    const r = this.sb.load(s.id, s.name, codeOf(s));
    if (r.reply) this.absorb(r.reply);
    if (!r.ok) {
      this.errors.set(s.id, r.error ?? 'failed to load');
      this.log(`${s.name}: ${r.error}`, 'error');
      if (announce) this.say(`${s.name} failed to load: ${r.error}`, 'error');
      this.changed();
      return false;
    }
    this.errors.delete(s.id);
    for (const name of r.names ?? []) this.restore(name);
    if (announce) this.log(`Loaded ${s.name}${r.names?.length ? `: ${r.names.join(', ')}` : ''}.`, 'info');
    this.changed();
    return true;
  }

  private restore(name: string): void {
    const cfg = this.store.mods[name];
    if (!cfg) return;
    for (const [k, v] of Object.entries(cfg.set ?? {})) this.call('set', { name, key: k, value: v }, 20);
    if (cfg.on) this.call('toggle', { name, on: true }, 20);
  }

  private unloadScript(id: string): void { this.call('unload', { id }, 50); this.changed(); }

  private call(name: string, payload: unknown, budget = 15): Reply | null {
    if (!this.sb || this.restarting) return null;
    const r = this.sb.call(name, payload, budget);
    if (failed(r)) { this.fail(r.error, r.interrupted); return null; }
    this.absorb(r);
    return r;
  }

  private absorb(r: Reply): void {
    if (r.hooks) { this.hooks = new Set(r.hooks); this.ticking = r.hooks.some((k) => k !== 'enable' && k !== 'disable'); }
    if (r.mods) { this.mods = r.mods; this.changed(); }
    if (r.out?.length) this.applyOut(r.out, null);
  }

  private fail(error: string, interrupted: boolean): void {
    const now = performance.now();
    this.strikes.push(now);
    while (this.strikes.length && now - this.strikes[0] > 5000) this.strikes.shift();
    const who = interrupted && this.sb ? this.sb.culprit() : '';
    if (who && this.mods.some((m) => m.name === who && m.on)) {
      this.cfg(who).on = false;
      this.queueSave();
      this.call('toggle', { name: who, on: false }, 20);
      this.say(`${who} took too long and was switched off.`, 'error');
      this.log(`${who}: ${error}`, 'error');
    } else this.log(`Engine: ${error}`, 'error');
    if (this.strikes.length >= 3 || /out of memory/i.test(error)) { this.strikes = []; void this.restart('The script engine was restarted after repeated faults.'); }
  }

  async restart(reason?: string): Promise<void> {
    if (this.restarting) return;
    this.restarting = true;
    this.sb?.dispose();
    this.sb = null;
    this.mods = []; this.hooks.clear(); this.ticking = false; this.draws = [];
    if (reason) this.say(reason, 'error');
    this.restarting = false;
    this.status = 'loading';
    this.changed();
    await this.start();
  }

  private cfg(name: string): NonNullable<BreachStore['mods'][string]> { return (this.store.mods[name] ??= {}); }

  queueSave(): void {
    if (this.saveT) return;
    this.saveT = setTimeout(() => { this.saveT = null; saveStore(this.storage, this.store); }, 400);
  }

  toggle(name: string, on?: boolean): boolean {
    const m = this.mods.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (!m) return false;
    this.call('toggle', { name: m.name, on: on ?? !m.on }, 20);
    return true;
  }

  setSetting(name: string, key: string, value: unknown): void {
    this.call('set', { name, key, value }, 10);
    const m = this.mods.find((x) => x.name === name), s = m?.set.find((x) => x.key === key);
    if (s) { const c = this.cfg(name); (c.set ??= {})[key] = s.value; this.queueSave(); }
  }

  bind(name: string, code: string | null): void {
    const c = this.cfg(name);
    if (code) { for (const [n, o] of Object.entries(this.store.mods)) if (o.bind === code && n !== name) delete o.bind; c.bind = code; } else delete c.bind;
    this.queueSave();
    this.changed();
  }

  bindOf(name: string): string | undefined { return this.store.mods[name]?.bind; }

  get scripts(): ScriptRec[] { return this.store.scripts; }

  saveScript(id: string, name: string, code: string): boolean {
    const s = this.store.scripts.find((x) => x.id === id);
    if (!s) return false;
    s.name = name.slice(0, 48) || s.name;
    s.code = s.kit && code === codeOf({ ...s, code: '' }) ? '' : code.slice(0, MAX_CODE);
    this.queueSave();
    if (s.on && this.sb) { this.unloadScript(id); return this.loadScript(s); }
    this.changed();
    return true;
  }

  addScript(code: string, name?: string): ScriptRec | null {
    if (this.store.scripts.length >= MAX_SCRIPTS) { this.log(`You can keep up to ${MAX_SCRIPTS} scripts.`, 'error'); return null; }
    const s: ScriptRec = { id: newId(), name: (name ?? scriptName(code, 'New script')).slice(0, 48), code: code.slice(0, MAX_CODE), on: true };
    this.store.scripts.push(s);
    this.queueSave();
    if (this.sb) this.loadScript(s); else this.changed();
    return s;
  }

  removeScript(id: string): void {
    if (id === KIT_ID) { this.setScriptOn(id, false); return; }
    const s = this.store.scripts.find((x) => x.id === id);
    if (!s) return;
    if (s.on) this.unloadScript(id);
    this.store.scripts = this.store.scripts.filter((x) => x.id !== id);
    this.errors.delete(id);
    this.queueSave();
    this.changed();
  }

  setScriptOn(id: string, on: boolean): void {
    const s = this.store.scripts.find((x) => x.id === id);
    if (!s || s.on === on) return;
    s.on = on;
    this.queueSave();
    if (on) this.loadScript(s); else { this.unloadScript(id); this.errors.delete(id); }
  }

  resetKit(): void { const s = this.store.scripts.find((x) => x.id === KIT_ID); if (s) this.saveScript(KIT_ID, 'Breach Kit', codeOf({ ...s, code: '' })); }

  repl(line: string): void {
    if (!this.sb) { this.log('The engine is not ready yet.', 'error'); return; }
    this.log(`> ${line}`, 'in');
    const id = `repl${Date.now().toString(36)}`;
    const expr = `const __v = (${line}\n); if (__v !== undefined) console.log(typeof __v === 'object' ? JSON.stringify(__v, null, 1).slice(0, 2000) : String(__v));`;
    let r = this.sb.load(id, 'repl', expr, 200);
    if (!r.ok && /SyntaxError/.test(r.error ?? '')) r = this.sb.load(id, 'repl', line, 200);
    if (r.reply) this.absorb(r.reply);
    if (!r.ok) this.log(r.error ?? 'error', 'error');
    this.call('unload', { id }, 20);
  }

  panic(): void { for (const m of this.mods) if (m.on) this.toggle(m.name, false); this.say('Every module is off.'); }

  brief(): string { return AI_BRIEF; }

  private rate(list: number[], perSec: number): boolean {
    const now = performance.now();
    while (list.length && now - list[0] > 1000) list.shift();
    if (list.length >= perSec) return false;
    list.push(now);
    return true;
  }

  private blockInfo(x: number, y: number, z: number): string {
    const w = this.host.world;
    if (!w.isLoaded(x, z)) return 'unloaded|1';
    const v = w.getBlock(x, y, z), id = blockId(v);
    if (!id) return 'air|4';
    const d = getBlock(v);
    return `${d.key}|${(isSolid(v) ? 1 : 0) | (d.fluid ? 2 : 0) | (isReplaceable(v) ? 4 : 0)}`;
  }

  private clear(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): boolean {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, len = Math.hypot(dx, dy, dz);
    if (len > 96) return false;
    const n = Math.max(1, Math.ceil(len * 4));
    for (let i = 1; i < n; i++) {
      const t = i / n, v = this.host.world.getBlock(Math.floor(x1 + dx * t), Math.floor(y1 + dy * t), Math.floor(z1 + dz * t));
      if (blockId(v) && getBlock(v).opaque) return false;
    }
    return true;
  }

  private stack(s: ItemStack | null): unknown {
    if (!s) return null;
    const d = getItem(s.id), t = d?.tool?.type;
    return { k: d?.key ?? `item_${s.id}`, n: d?.name ?? 'Item', c: s.count, b: d?.places !== undefined ? 1 : 0, w: t === 'sword' || t === 'axe' || s.id === I.MACE || spearIndex(s.id) >= 0 ? 1 : 0, f: d?.food ? 1 : 0, t: t ?? null, d: s.dmg ?? 0 };
  }

  private snap(inp: InputState): unknown {
    const h = this.host, p = h.player, b = p.body, me = h.session.me;
    const inv: unknown[] = [];
    for (let i = 0; i < 9; i++) inv.push(this.stack(me.inv.slots[i] ?? null));
    const ents: unknown[] = [];
    const list: { v: { id: string; kind: string; type: number; x: number; y: number; z: number; yaw: number; h: number; hw: number; extra: number; name?: string; dying: number }; d: number }[] = [];
    for (const v of h.renderer.entities.views.values()) {
      if (v.id === 'me' || (v.kind !== 'mob' && v.kind !== 'player' && v.kind !== 'item')) continue;
      const d = Math.hypot(v.x - b.x, v.y - b.y, v.z - b.z);
      if (d <= 72) list.push({ v, d });
    }
    list.sort((a, c) => a.d - c.d);
    for (const { v } of list.slice(0, 96)) {
      const def = v.kind === 'mob' ? MOB_BY_CODE[v.type] : undefined;
      ents.push({
        i: v.id, k: v.kind, t: v.kind === 'player' ? 'player' : def ? def.name.toLowerCase().replace(/\s+/g, '_') : v.kind, n: v.name ?? def?.name ?? (v.kind === 'player' ? 'Player' : 'Item'),
        x: v.x, y: v.y, z: v.z, yaw: toMcYaw(v.yaw), h: v.h, w: v.hw, hostile: def?.hostile ? 1 : 0, ...(v.kind === 'player' ? { hp: v.extra & 255 } : def ? { mhp: def.health } : {}), dead: v.dying > 0 ? 1 : 0,
      });
    }
    const aim = h.interaction.entityTarget;
    const held = heldStack(me.inv);
    if ((held?.id ?? 0) !== this.heldId) { this.heldId = held?.id ?? 0; this.lastAtk = Math.max(this.lastAtk, performance.now()); }
    const cd = attackCharge(performance.now() - this.lastAtk, attackStats(held).speed);
    return {
      t: this.tickN++,
      me: {
        i: 'me', k: 'player', n: me.name, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, yaw: toMcYaw(p.yaw), pitch: -p.pitch / RAD, ground: b.onGround,
        hp: me.health, mhp: 20, food: me.food, sat: me.sat, air: me.air, sneak: p.crouching, sprint: p.sprinting, fly: p.flying, glide: p.gliding, water: p.medium.water, lava: p.medium.lava,
        hitH: b.hitH, hitV: b.hitCeil, fall: p.fallDistance, cd, sel: me.inv.selected, inv, eye: p.eyeHeight, h: b.h, w: 0.3, using: p.usingItem, creative: me.mode === 'creative', dead: me.dead,
      },
      ents,
      aim: aim && (aim.kind === 'mob' || aim.kind === 'player') ? aim.id : null,
      input: { f: inp.moveZ > 0.3, b: inp.moveZ < -0.3, l: inp.moveX < -0.3, r: inp.moveX > 0.3, jump: inp.jump, sneak: inp.crouch, sprint: inp.sprint, attack: h.input.breaking, use: h.input.using },
    };
  }

  private preTick(input: InputState): InputState {
    this.rot = null; this.spoof = false;
    const p = this.host.player;
    if (!this.sb || !this.ticking || this.host.session.me.dead) { p.stepOverride = null; p.safeWalk = false; if (!this.ticking) this.draws = []; return input; }
    const inp = Object.assign(Object.create(Object.getPrototypeOf(input)), input) as InputState;
    const r = this.call('tick', { st: this.snap(inp) }, 25);
    if (!r) return input;
    this.applyOut(r.out, inp);
    r.out = [];
    this.draws = r.draws;
    p.stepOverride = typeof r.step === 'number' ? r.step : null;
    p.safeWalk = r.safe === true;
    return inp;
  }

  private hookMove(dx: number, dy: number, dz: number): [number, number, number] | null {
    if (!this.hooks.has('playerMove')) return [dx, dy, dz];
    const r = this.call('move', { x: dx, y: dy, z: dz }, 15);
    if (!r) return [dx, dy, dz];
    if (r.cancel) return null;
    const c = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-3, Math.min(3, v)) : d);
    return [c(r.x, dx), c(r.y, dy), c(r.z, dz)];
  }

  private hookJump(m: number): number | null {
    if (!this.hooks.has('playerJump') && !this.hooks.has('playerAfterJump')) return m;
    const r = this.call('jump', { motion: m }, 15);
    if (!r) return m;
    if (r.cancel) return null;
    return typeof r.motion === 'number' && Number.isFinite(r.motion) ? Math.max(0, Math.min(2.5, r.motion)) : m;
  }

  private hookKnock(x: number, y: number, z: number): [number, number, number] | null {
    if (!this.hooks.has('knockback') && !this.hooks.has('velocity')) return [x, y, z];
    const r = this.call('knock', { x, y, z }, 15);
    if (!r) return [x, y, z];
    if (r.cancel) return null;
    const c = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-4, Math.min(4, v)) : d);
    return [c(r.x, x), c(r.y, y), c(r.z, z)];
  }

  private applyOut(out: Cmd[], inp: InputState | null): void {
    const h = this.host, p = h.player, b = p.body, s = h.session;
    const n = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    for (const c of out) {
      switch (c[0]) {
        case 'msg': this.say(String(c[1])); this.log(String(c[1])); break;
        case 'err': {
          const k = String(c[1]), now = performance.now();
          this.log(`${k} ${String(c[2])}`, 'error');
          if (now - (this.errAt.get(k) ?? -1e9) > 5000) { this.errAt.set(k, now); this.say(`${k}: ${String(c[2])}`, 'error'); }
          break;
        }
        case 'state': {
          const name = String(c[1]), on = c[2] === 1;
          this.cfg(name).on = on;
          this.queueSave();
          this.overlay.notify(`${name} ${on ? 'enabled' : 'disabled'}`, on);
          break;
        }
        case 'say': { const t = String(c[1]).trim(); if (t.startsWith('.')) this.command(t); else if (t.startsWith('/')) this.log('Scripts cannot run slash commands; type them yourself.', 'error'); else if (t && this.rate(this.sayTimes, 1)) h.sendChat(t); break; }
        case 'cmd': this.command(String(c[1])); break;
        case 'vel': b.vx = Math.max(-3, Math.min(3, n(c[1], b.vx))); b.vy = Math.max(-3, Math.min(3, n(c[2], b.vy))); b.vz = Math.max(-3, Math.min(3, n(c[3], b.vz))); break;
        case 'pos': { const x = n(c[1], b.x), y = n(c[2], b.y), z = n(c[3], b.z); if (Math.hypot(x - b.x, y - b.y, z - b.z) <= 10) { b.x = x; b.y = y; b.z = z; } break; }
        case 'look': p.yaw = toStrataYaw(n(c[1])); p.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, -n(c[2]) * RAD)); break;
        case 'rot': this.rot = [n(c[1]), Math.max(-90, Math.min(90, n(c[2])))]; break;
        case 'jump': if (inp) inp.jump = true; else if (b.onGround) b.vy = Math.max(b.vy, 0.42); break;
        case 'sprint': if (inp) inp.sprint = c[1] === 1; if (c[1] !== 1) p.sprinting = false; break;
        case 'sneak': if (inp) inp.crouch = c[1] === 1; break;
        case 'input': if (inp) { inp.moveZ = (c[1] === 1 ? 1 : 0) - (c[2] === 1 ? 1 : 0); inp.moveX = (c[4] === 1 ? 1 : 0) - (c[3] === 1 ? 1 : 0); inp.jump = c[5] === 1; inp.crouch = c[6] === 1; } break;
        case 'key': if (inp) { const k = String(c[1]), on = c[2] === 1; if (k === 'jump') inp.jump = on; else if (k === 'sneak') inp.crouch = on; else if (k === 'sprint') inp.sprint = on; else if (k === 'f') inp.moveZ = on ? 1 : Math.min(0, inp.moveZ); else if (k === 'b') inp.moveZ = on ? -1 : Math.max(0, inp.moveZ); else if (k === 'l') inp.moveX = on ? -1 : Math.max(0, inp.moveX); else if (k === 'r') inp.moveX = on ? 1 : Math.min(0, inp.moveX); else if (k === 'attack') { h.input.attackPressed = on; h.input.breaking = on; } else if (k === 'use') { h.input.usePressed = on; h.input.using = on; } } break;
        case 'fly': p.flying = c[1] === 1; if (p.flying) b.vy = Math.max(b.vy, 0); break;
        case 'flyspeed': p.flySpeed = Math.max(0.01, Math.min(0.5, n(c[1], 0.05))); break;
        case 'ground': this.spoof = c[1] === 1; break;
        case 'atk': this.attack(String(c[1])); break;
        case 'ient': if (h.renderer.entities.views.has(String(c[1]))) s.useEntity(String(c[1])); break;
        case 'use': h.input.usePressed = true; break;
        case 'place': this.place(Math.floor(n(c[1])), Math.floor(n(c[2])), Math.floor(n(c[3]))); break;
        case 'break': this.startDig(Math.floor(n(c[1])), Math.floor(n(c[2])), Math.floor(n(c[3]))); break;
        case 'slot': { const i = Math.floor(n(c[1], -1)); if (i >= 0 && i < 9 && i !== s.me.inv.selected) s.invOp({ t: 'select', i }); break; }
        case 'swing': h.swing(); s.swing?.(); break;
        case 'reach': h.interaction.reachBonus = Math.max(0, Math.min(3, n(c[1]))); break;
        case 'bright': h.renderer.fullbright = c[1] === 1; break;
        default: break;
      }
    }
  }

  private attack(id: string): void {
    const h = this.host, v = h.renderer.entities.views.get(id);
    if (!v || !this.rate(this.atkTimes, 20)) return;
    if (v.kind === 'player') { if (v.extra & 256) return; h.session.attackPlayer(id.replace(/^p:/, '')); }
    else if (v.kind === 'mob') h.session.attack(id);
    else return;
    this.lastAtk = performance.now();
    h.swing();
  }

  private place(x: number, y: number, z: number): void {
    const h = this.host, s = h.session, w = h.world;
    const held = heldStack(s.me.inv), d = held ? getItem(held.id) : undefined;
    if (!d || d.places === undefined) return;
    const cur = w.getBlock(x, y, z);
    if (blockId(cur) && !isReplaceable(cur)) return;
    const k = `${x},${y},${z}`, now = performance.now();
    if ((this.recent.get(k) ?? 0) > now) return;
    const b = h.player.body;
    if (x + 1 > b.x - 0.3 && x < b.x + 0.3 && z + 1 > b.z - 0.3 && z < b.z + 0.3 && y + 1 > b.y && y < b.y + b.h) return;
    for (const [dx, dy, dz] of NEIGH) {
      const nv = w.getBlock(x + dx, y + dy, z + dz);
      if (!blockId(nv) || !isSolid(nv)) continue;
      if (!this.rate(this.placeTimes, 20)) return;
      s.use(x + dx, y + dy, z + dz, -dx, -dy, -dz, true, 0.5);
      this.recent.set(k, now + 600);
      if (this.recent.size > 256) for (const [rk, t] of this.recent) if (t < now) this.recent.delete(rk);
      h.swing();
      return;
    }
  }

  private startDig(x: number, y: number, z: number): void {
    const h = this.host, v = h.world.getBlock(x, y, z);
    if (!blockId(v) || getBlock(v).fluid) return;
    if (this.dig && this.dig.x === x && this.dig.y === y && this.dig.z === z) return;
    if (this.dig) h.session.digAbort();
    const need = breakTime(v, heldStack(h.session.me.inv), h.player.medium.eyeWater);
    if (need < 0) return;
    h.session.digStart(x, y, z);
    this.dig = { x, y, z, at: performance.now() + Math.max(0, need * 0.5) * 1000 + 60 };
  }

  moveOut(yaw: number, pitch: number, flags: number): [number, number, number] {
    if (this.rot) { yaw = toStrataYaw(this.rot[0]); pitch = -this.rot[1] * RAD; }
    if (this.spoof) flags |= MF.GROUND;
    return [yaw, pitch, flags];
  }

  chatSend(text: string): boolean {
    if (!this.hooks.has('chatSend')) return false;
    const r = this.call('event', { name: 'chatSend', data: { message: text } }, 15);
    return !!r?.cancel;
  }

  chatReceive(text: string): boolean {
    if (!this.hooks.has('chatReceive') || text.startsWith('[Breach]')) return false;
    const r = this.call('event', { name: 'chatReceive', data: { message: text } }, 15);
    return !!r?.cancel;
  }

  health(hp: number, prev: number, food: number, sat: number): void {
    if (this.hooks.has('healthUpdate')) this.call('event', { name: 'healthUpdate', data: { health: hp, previousHealth: prev, food, saturation: sat } }, 15);
  }

  died(): void { if (this.hooks.has('death')) this.call('event', { name: 'death', data: {} }, 15); }

  command(raw: string): void {
    const line = raw.trim().replace(/^\./, ''), parts = line.split(/\s+/), cmd = (parts[0] ?? '').toLowerCase(), a = parts.slice(1);
    const find = (n: string) => this.mods.find((m) => m.name.toLowerCase() === n.toLowerCase());
    switch (cmd) {
      case '': case 'help':
        this.say('.t <module> toggles, .bind <module> <key|none>, .binds, .modules [category], .set <module> <setting> <value>, .panic, .gui, .scripts, .script reload|list|enable <name>|disable <name>, .brief copies the AI brief, .guikey <key>.');
        return;
      case 't': case 'toggle': {
        const m = find(a[0] ?? '');
        if (!m) { this.say(a[0] ? `No module called ${a[0]}.` : 'Usage: .t <module> [on|off]', 'error'); return; }
        this.toggle(m.name, a[1] === 'on' ? true : a[1] === 'off' ? false : undefined);
        return;
      }
      case 'bind': {
        const m = find(a[0] ?? '');
        if (!m || !a[1]) { this.say('Usage: .bind <module> <key|none>', 'error'); return; }
        if (a[1].toLowerCase() === 'none') { this.bind(m.name, null); this.say(`${m.name} is unbound.`); return; }
        const code = keyCodeOf(a[1]);
        if (!code) { this.say(`Unknown key ${a[1]}.`, 'error'); return; }
        this.bind(m.name, code);
        this.say(`${m.name} is bound to ${keyLabel(code)}.`);
        return;
      }
      case 'binds': {
        const b = Object.entries(this.store.mods).filter(([, c]) => c.bind).map(([n, c]) => `${n}: ${keyLabel(c.bind)}`);
        this.say(b.length ? b.join(', ') : 'No modules are bound. Try .bind fly f');
        return;
      }
      case 'modules': case 'list': case 'mods': {
        const cat = (a[0] ?? '').toLowerCase();
        const ms = this.mods.filter((m) => !cat || m.cat.toLowerCase() === cat);
        this.say(ms.length ? ms.map((m) => `${m.name}${m.on ? ' (on)' : ''}`).join(', ') : 'No modules loaded.');
        return;
      }
      case 'set': {
        const m = find(a[0] ?? ''), st = m?.set.find((x) => x.key.toLowerCase() === (a[1] ?? '').toLowerCase() || x.name.toLowerCase().replace(/\s+/g, '') === (a[1] ?? '').toLowerCase());
        if (!m || !st || a[2] === undefined) { this.say('Usage: .set <module> <setting> <value>', 'error'); return; }
        const raw2 = a.slice(2).join(' ');
        const val = st.type === 'bool' ? /^(true|on|yes|1)$/i.test(raw2) : st.type === 'int' || st.type === 'float' ? Number(raw2) : st.type === 'irange' || st.type === 'frange' ? raw2.split(/[\s,-]+/).map(Number) : st.type === 'multi' ? raw2.split(/\s*,\s*/) : raw2;
        this.setSetting(m.name, st.key, val);
        const now = this.mods.find((x) => x.name === m.name)?.set.find((x) => x.key === st.key);
        this.say(`${m.name} ${st.name}: ${JSON.stringify(now?.value)}`);
        return;
      }
      case 'panic': this.panic(); return;
      case 'gui': case 'clickgui': this.openGui(); return;
      case 'scripts': case 'console': this.openConsole(); return;
      case 'guikey': {
        const code = keyCodeOf(a[0] ?? '');
        if (!code) { this.say('Usage: .guikey <key>', 'error'); return; }
        this.store.gui.key = code; this.queueSave();
        this.say(`The ClickGUI now opens with ${keyLabel(code)}.`);
        return;
      }
      case 'brief': {
        void navigator.clipboard?.writeText(AI_BRIEF).then(() => this.say('AI brief copied. Paste it into your AI chat, then ask for the hack you want.'), () => { this.say('Could not reach the clipboard; opening the script console instead.'); this.openConsole(); });
        return;
      }
      case 'script': case 'scripts2': {
        const sub = (a[0] ?? 'list').toLowerCase(), name = a.slice(1).join(' ').toLowerCase();
        const s = this.store.scripts.find((x) => x.name.toLowerCase() === name || x.id === name);
        if (sub === 'list') { this.say(this.store.scripts.map((x) => `${x.name}${x.on ? '' : ' (off)'}${this.errors.has(x.id) ? ' (error)' : ''}`).join(', ')); return; }
        if (sub === 'reload') { void this.restart(); this.say('Reloading scripts.'); return; }
        if (sub === 'load' || sub === 'open' || sub === 'edit') { this.openConsole(); return; }
        if ((sub === 'enable' || sub === 'disable') && s) { this.setScriptOn(s.id, sub === 'enable'); this.say(`${s.name} ${sub}d.`); return; }
        this.say('Usage: .script list|reload|enable <name>|disable <name>', 'error');
        return;
      }
      default: {
        const r = this.call('command', { line }, 20);
        if (!r?.handled) this.say(`Unknown command .${cmd}. Type .help`, 'error');
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (this.gui?.open || this.console?.open) return;
    if (!this.host.isPlaying()) return;
    if (e.code === this.store.gui.key) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.openGui(); return; }
    if (!e.repeat) {
      const hit = Object.entries(this.store.mods).find(([, c]) => c.bind === e.code);
      if (hit && this.mods.some((m) => m.name === hit[0])) { e.preventDefault(); e.stopImmediatePropagation(); this.toggle(hit[0]); }
      if (this.hooks.has('key')) this.call('event', { name: 'key', data: { key: e.code, action: 1 } }, 15);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === this.store.gui.key && this.host.isPlaying()) { e.stopImmediatePropagation(); return; }
    if (this.hooks.has('key') && this.host.isPlaying()) this.call('event', { name: 'key', data: { key: e.code, action: 0 } }, 15);
  };

  async openGui(): Promise<void> {
    if (!this.gui) { const { ClickGui } = await import('./ClickGui'); if (this.disposed) return; this.gui = new ClickGui(this, () => this.host.setModal(false)); }
    if (this.console?.open) this.console.hide(true);
    this.host.setModal(true);
    this.gui?.show();
  }

  async openConsole(): Promise<void> {
    if (!this.console) { const { ScriptConsole } = await import('./ScriptConsole'); if (this.disposed) return; this.console = new ScriptConsole(this, () => this.host.setModal(false)); }
    if (this.gui?.open) this.gui.hide(true);
    this.host.setModal(true);
    this.console?.show();
  }

  frame(): void {
    if (this.dig && performance.now() >= this.dig.at) {
      const d = this.dig;
      this.dig = null;
      if (blockId(this.host.world.getBlock(d.x, d.y, d.z))) this.host.session.digDone(d.x, d.y, d.z);
    }
    this.overlay.update(this.draws);
  }

  private listSig = '';
  private renderList(): void {
    const on = this.store.gui.list ? this.mods.filter((m) => m.on && !m.hidden) : [];
    const sig = on.map((m) => `${m.name}|${m.tag ?? ''}`).join(';') + (this.status === 'ready' ? '' : this.status);
    if (sig === this.listSig) return;
    this.listSig = sig;
    this.hud.replaceChildren();
    if (!this.store.gui.list) return;
    const head = document.createElement('div');
    head.className = 'breach-mark';
    head.textContent = this.status === 'ready' ? 'Strata Breach' : this.status === 'failed' ? 'Strata Breach (engine failed)' : 'Strata Breach (loading)';
    this.hud.appendChild(head);
    const rows = on.map((m) => ({ m, w: m.name.length + (m.tag ? m.tag.length + 1 : 0) })).sort((a, b) => b.w - a.w);
    rows.forEach(({ m }, i) => {
      const r = document.createElement('div');
      r.className = 'breach-row';
      r.style.setProperty('--hue', String((i * 23 + 180) % 360));
      r.textContent = m.name;
      if (m.tag) { const t = document.createElement('span'); t.textContent = ` ${m.tag}`; r.appendChild(t); }
      this.hud.appendChild(r);
    });
  }

  setArrayList(on: boolean): void { this.store.gui.list = on; this.queueSave(); this.listSig = ''; this.renderList(); }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.saveT) { clearTimeout(this.saveT); this.saveT = null; }
    saveStore(this.storage, this.store);
    window.removeEventListener('keydown', this.onKeyDown, true);
    window.removeEventListener('keyup', this.onKeyUp, true);
    const p = this.host.player;
    p.hooks = null; p.mayFly = false; p.stepOverride = null; p.safeWalk = false; p.flySpeed = 0.05;
    if (p.flying && this.host.session.me.mode !== 'creative') p.flying = false;
    this.host.interaction.onAttack = null;
    this.host.interaction.reachBonus = 0;
    this.host.renderer.fullbright = false;
    this.gui?.dispose(); this.console?.dispose();
    this.overlay.dispose();
    this.hud.remove();
    this.touchBtn?.remove();
    this.sb?.dispose();
    this.sb = null;
    this.listeners.clear();
  }
}
