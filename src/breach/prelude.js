(function () {
  'use strict';
  const host = globalThis.__host;
  delete globalThis.__host;
  const CATS = ['Combat', 'Movement', 'Render', 'Player', 'World', 'Misc', 'Exploit', 'Fun'];
  const S = {
    scripts: new Map(), mods: [], byName: new Map(), cmds: new Map(), out: [], draws: [], st: null, cur: '', loading: null,
    tick: 0, tasks: [], timers: [], tid: 1, warned: new Set(), dirty: true, ents: null, store: new Map(), sig: '',
  };
  const fin = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const emit = (...a) => { if (S.out.length < 4000) S.out.push(a); };
  const say = (m) => emit('msg', String(m).slice(0, 600));
  const warnOnce = (k, m) => { if (!S.warned.has(k)) { S.warned.add(k); say(m); } };
  const lineOf = (e) => { const m = /:(\d+)(?::\d+)?\)?\s*$/m.exec(String((e && e.stack) || '')); return m ? ` (line ${m[1]})` : ''; };
  const errText = (e) => `${(e && e.name) || 'Error'}: ${(e && e.message) || String(e)}${lineOf(e)}`;

  class Vec3d {
    constructor(x, y, z) { this.x = fin(x, 0); this.y = fin(y, 0); this.z = fin(z, 0); }
    getX() { return this.x; } getY() { return this.y; } getZ() { return this.z; }
    add(x, y, z) { return typeof x === 'object' ? new Vec3d(this.x + x.x, this.y + x.y, this.z + x.z) : new Vec3d(this.x + x, this.y + y, this.z + z); }
    subtract(x, y, z) { return typeof x === 'object' ? new Vec3d(this.x - x.x, this.y - x.y, this.z - x.z) : new Vec3d(this.x - x, this.y - y, this.z - z); }
    multiply(x, y, z) { return y === undefined ? new Vec3d(this.x * x, this.y * x, this.z * x) : new Vec3d(this.x * x, this.y * y, this.z * z); }
    scale(k) { return this.multiply(k); }
    length() { return Math.hypot(this.x, this.y, this.z); }
    lengthSquared() { return this.x * this.x + this.y * this.y + this.z * this.z; }
    horizontalLength() { return Math.hypot(this.x, this.z); }
    horizontalDistance() { return this.horizontalLength(); }
    normalize() { const l = this.length() || 1; return new Vec3d(this.x / l, this.y / l, this.z / l); }
    distanceTo(o) { return Math.hypot(this.x - o.x, this.y - o.y, this.z - o.z); }
    squaredDistanceTo(o) { const a = this.x - o.x, b = this.y - o.y, c = this.z - o.z; return a * a + b * b + c * c; }
    distanceToSqr(o) { return this.squaredDistanceTo(o); }
    dotProduct(o) { return this.x * o.x + this.y * o.y + this.z * o.z; }
    dot(o) { return this.dotProduct(o); }
    withY(y) { return new Vec3d(this.x, y, this.z); }
    toString() { return `(${this.x.toFixed(2)}, ${this.y.toFixed(2)}, ${this.z.toFixed(2)})`; }
  }
  Vec3d.ZERO = new Vec3d(0, 0, 0);
  class BlockPos {
    constructor(x, y, z) { if (typeof x === 'object') { z = x.z; y = x.y; x = x.x; } this.x = Math.floor(fin(x, 0)); this.y = Math.floor(fin(y, 0)); this.z = Math.floor(fin(z, 0)); }
    getX() { return this.x; } getY() { return this.y; } getZ() { return this.z; }
    up(n) { return new BlockPos(this.x, this.y + (n === undefined ? 1 : n), this.z); }
    down(n) { return new BlockPos(this.x, this.y - (n === undefined ? 1 : n), this.z); }
    above(n) { return this.up(n); } below(n) { return this.down(n); }
    north(n) { return new BlockPos(this.x, this.y, this.z - (n === undefined ? 1 : n)); }
    south(n) { return new BlockPos(this.x, this.y, this.z + (n === undefined ? 1 : n)); }
    east(n) { return new BlockPos(this.x + (n === undefined ? 1 : n), this.y, this.z); }
    west(n) { return new BlockPos(this.x - (n === undefined ? 1 : n), this.y, this.z); }
    add(x, y, z) { return typeof x === 'object' ? new BlockPos(this.x + x.x, this.y + x.y, this.z + x.z) : new BlockPos(this.x + x, this.y + y, this.z + z); }
    offset(x, y, z) { return this.add(x, y, z); }
    toCenterPos() { return new Vec3d(this.x + 0.5, this.y + 0.5, this.z + 0.5); }
    getCenter() { return this.toCenterPos(); }
    equals(o) { return !!o && o.x === this.x && o.y === this.y && o.z === this.z; }
    toString() { return `${this.x} ${this.y} ${this.z}`; }
  }
  class Rotation { constructor(yaw, pitch) { this.yaw = fin(yaw, 0); this.pitch = clamp(fin(pitch, 0), -90, 90); } getYaw() { return this.yaw; } getPitch() { return this.pitch; } }
  class Text { constructor(s) { this.s = String(s); } getString() { return this.s; } getLiteralString() { return this.s; } toString() { return this.s; } }

  const blockAt = (x, y, z) => {
    const r = String(host('blk', Math.floor(x), Math.floor(y), Math.floor(z)) || 'air|0');
    const i = r.indexOf('|'), key = r.slice(0, i), f = Number(r.slice(i + 1)) | 0;
    return { key, solid: (f & 1) !== 0, liquid: (f & 2) !== 0, replaceable: (f & 4) !== 0, air: key === 'air' };
  };
  class BlockState {
    constructor(x, y, z) { this.pos = new BlockPos(x, y, z); this.b = blockAt(x, y, z); }
    getBlock() { const k = this.b.key; return { key: k, getName: () => new Text(k), getTranslationKey: () => `block.minecraft.${k}`, getDescriptionId: () => `block.minecraft.${k}`, toString: () => k }; }
    isAir() { return this.b.air; }
    isSolid() { return this.b.solid; }
    isSolidBlock() { return this.b.solid; }
    isLiquid() { return this.b.liquid; }
    isReplaceable() { return this.b.replaceable; }
    canBeReplaced() { return this.b.replaceable; }
    get key() { return this.b.key; }
  }
  const posArgs = (a, b, c) => (typeof a === 'object' && a ? [a.x, a.y, a.z] : [a, b, c]);

  const COERCE = {
    bool: (d, v) => !!v,
    int: (d, v) => Math.round(clamp(fin(Number(v), d.def), d.min, d.max)),
    float: (d, v) => clamp(fin(Number(v), d.def), d.min, d.max),
    irange: (d, v) => { const a = Array.isArray(v) ? v : d.def; const lo = Math.round(clamp(fin(Number(a[0]), d.def[0]), d.min, d.max)), hi = Math.round(clamp(fin(Number(a[1]), d.def[1]), d.min, d.max)); return [Math.min(lo, hi), Math.max(lo, hi)]; },
    frange: (d, v) => { const a = Array.isArray(v) ? v : d.def; const lo = clamp(fin(Number(a[0]), d.def[0]), d.min, d.max), hi = clamp(fin(Number(a[1]), d.def[1]), d.min, d.max); return [Math.min(lo, hi), Math.max(lo, hi)]; },
    text: (d, v) => String(v === undefined || v === null ? '' : v).slice(0, 200),
    choose: (d, v) => (d.choices.includes(String(v)) ? String(v) : d.def),
    multi: (d, v) => (Array.isArray(v) ? v.map(String).filter((c) => d.choices.includes(c)) : d.def.slice()),
    key: (d, v) => String(v || '').slice(0, 24),
  };
  const rng = (o, int) => { const r = Array.isArray(o.range) ? o.range : [o.min, o.max]; const lo = fin(Number(r[0]), 0), hi = fin(Number(r[1]), int ? 10 : 1); return [Math.min(lo, hi), Math.max(lo, hi)]; };
  const Setting = {
    boolean: (o) => ({ type: 'bool', name: String(o.name || 'Toggle'), def: !!o.default }),
    int: (o) => { const [min, max] = rng(o, true); return { type: 'int', name: String(o.name || 'Value'), def: Math.round(clamp(fin(o.default, min), min, max)), min, max, suffix: o.suffix ? String(o.suffix) : '' }; },
    float: (o) => { const [min, max] = rng(o, false); return { type: 'float', name: String(o.name || 'Value'), def: clamp(fin(o.default, min), min, max), min, max, suffix: o.suffix ? String(o.suffix) : '' }; },
    intRange: (o) => { const [min, max] = rng(o, true); const d = Array.isArray(o.default) ? o.default : [min, max]; return { type: 'irange', name: String(o.name || 'Range'), def: [Math.round(fin(d[0], min)), Math.round(fin(d[1], max))], min, max, suffix: o.suffix ? String(o.suffix) : '' }; },
    floatRange: (o) => { const [min, max] = rng(o, false); const d = Array.isArray(o.default) ? o.default : [min, max]; return { type: 'frange', name: String(o.name || 'Range'), def: [fin(d[0], min), fin(d[1], max)], min, max, suffix: o.suffix ? String(o.suffix) : '' }; },
    text: (o) => ({ type: 'text', name: String(o.name || 'Text'), def: String(o.default === undefined ? '' : o.default) }),
    choose: (o) => { const c = (Array.isArray(o.choices) ? o.choices : []).map(String); return { type: 'choose', name: String(o.name || 'Mode'), def: c.includes(String(o.default)) ? String(o.default) : c[0] || '', choices: c }; },
    multiChoose: (o) => { const c = (Array.isArray(o.choices) ? o.choices : []).map(String); return { type: 'multi', name: String(o.name || 'Options'), def: (Array.isArray(o.default) ? o.default : []).map(String).filter((x) => c.includes(x)), choices: c }; },
    key: (o) => ({ type: 'key', name: String(o.name || 'Key'), def: String(o.default || '') }),
  };
  Setting.bool = Setting.boolean;
  Setting.choice = Setting.choose;

  class Value {
    constructor(mod, key, d) { this.mod = mod; this.key = key; this.d = d; this.name = d.name; this.v = Array.isArray(d.def) ? d.def.slice() : d.def; }
    get() { return Array.isArray(this.v) ? this.v.slice() : this.v; }
    getValue() { return this.get(); }
    set(v) { const n = COERCE[this.d.type](this.d, v); if (JSON.stringify(n) !== JSON.stringify(this.v)) { this.v = n; S.dirty = true; } }
    setValue(v) { this.set(v); }
    get value() { return this.get(); }
    set value(v) { this.set(v); }
    getName() { return this.name; }
    get min() { return this.d.min; } get max() { return this.d.max; }
    get choices() { return this.d.choices ? this.d.choices.slice() : undefined; }
    toString() { return String(this.v); }
  }

  class Ev {
    constructor(o) { Object.assign(this, o); this.isCancelled = false; }
    cancelEvent() { this.isCancelled = true; }
    cancel() { this.isCancelled = true; }
    isCanceled() { return this.isCancelled; }
  }

  const fire = (m, name, ev) => {
    const hs = m.hs.get(name);
    if (!hs) return;
    for (const h of hs) {
      S.cur = m.name;
      try { h.call(m, ev); } catch (e) { fault(m, e, name); if (!m.on_) return; }
    }
  };
  const fault = (m, e, name) => {
    const msg = errText(e);
    emit('err', m.name, `${name}: ${msg}`);
    m.errs.push(S.tick);
    while (m.errs.length && S.tick - m.errs[0] > 100) m.errs.shift();
    if (m.errs.length >= 6 && m.on_) { m.errs = []; setOn(m, false); say(`${m.name} was switched off after repeated errors. Last: ${msg}`); }
  };
  const setOn = (m, on) => {
    on = !!on;
    if (m.on_ === on) return;
    m.on_ = on;
    S.dirty = true;
    fire(m, on ? 'enable' : 'disable', new Ev({}));
    emit('state', m.name, on ? 1 : 0);
  };
  const normCat = (c) => { const s = String(c || 'Misc'); const f = CATS.find((x) => x.toLowerCase() === s.toLowerCase()); return f || 'Misc'; };

  class Module {
    constructor(script, o) {
      this.script = script;
      this.name = String(o.name || 'Unnamed').replace(/[^\w .+-]/g, '').slice(0, 32) || 'Unnamed';
      this.category = normCat(o.category);
      this.description = String(o.description || '').slice(0, 300);
      this.hs = new Map(); this.errs = []; this.on_ = false; this.tag_ = null; this.hidden = !!o.hidden;
      this.settings = {};
      const st = o.settings && typeof o.settings === 'object' ? o.settings : {};
      for (const k of Object.keys(st).slice(0, 40)) { const d = st[k]; if (d && COERCE[d.type]) this.settings[k] = new Value(this, k, d); }
      this.value = this.settings;
    }
    on(name, fn) { if (typeof fn !== 'function') return this; const k = String(name); if (!this.hs.has(k)) this.hs.set(k, []); this.hs.get(k).push(fn); S.dirty = true; return this; }
    get enabled() { return this.on_; }
    set enabled(v) { setOn(this, v); }
    getEnabled() { return this.on_; } setEnabled(v) { setOn(this, v); } isEnabled() { return this.on_; }
    toggle() { setOn(this, !this.on_); }
    getName() { return this.name; } getCategory() { return this.category; } getDescription() { return this.description; }
    get tag() { return this.tag_; }
    set tag(v) { const t = v === null || v === undefined ? null : String(v).slice(0, 40); if (t !== this.tag_) { this.tag_ = t; S.dirty = true; } }
    getTag() { return this.tag_; } setTag(v) { this.tag = v; }
    get(k) { return this.settings[k]; }
  }

  class Script {
    constructor(id, o) {
      this.id = id; this.name = String((o && o.name) || id).slice(0, 48); this.version = String((o && o.version) || '1.0'); this.authors = Array.isArray(o && o.authors) ? o.authors.map(String) : [];
      this.hs = new Map(); this.mods = [];
    }
    registerModule(o, cb) {
      const m = new Module(this, o || {});
      const prev = S.byName.get(m.name.toLowerCase());
      if (prev) { say(`Module ${m.name} from ${this.name} replaces the one from ${prev.script.name}.`); dropModule(prev); }
      S.mods.push(m); S.byName.set(m.name.toLowerCase(), m); this.mods.push(m); S.dirty = true;
      if (typeof cb === 'function') { S.cur = m.name; try { cb(m); } catch (e) { fault(m, e, 'setup'); } }
      return m;
    }
    registerCommand(o) {
      if (!o || !o.name) return;
      const c = { name: String(o.name).toLowerCase(), aliases: (Array.isArray(o.aliases) ? o.aliases : []).map((a) => String(a).toLowerCase()), run: o.onExecute || o.execute || o.handler || o.run, spread: typeof o.onExecute === 'function', script: this, desc: String(o.description || '') };
      if (typeof c.run !== 'function') return;
      for (const n of [c.name, ...c.aliases]) S.cmds.set(n, c);
    }
    on(name, fn) { if (typeof fn !== 'function') return; const k = String(name); if (!this.hs.has(k)) this.hs.set(k, []); this.hs.get(k).push(fn); }
  }
  const dropModule = (m) => {
    if (m.on_) setOn(m, false);
    S.mods = S.mods.filter((x) => x !== m);
    if (S.byName.get(m.name.toLowerCase()) === m) S.byName.delete(m.name.toLowerCase());
    m.script.mods = m.script.mods.filter((x) => x !== m);
    S.dirty = true;
  };

  const registerScript = function (o) {
    if (!S.loading) throw new Error('registerScript can only be called while a script loads');
    const s = new Script(S.loading, o);
    const list = S.scripts.get(S.loading) || [];
    list.push(s);
    S.scripts.set(S.loading, list);
    return s;
  };
  registerScript.apply = function (_t, a) { return registerScript(Array.isArray(a) ? a[0] : _t); };

  const me = () => (S.st && S.st.me) || null;
  const ents = () => {
    if (S.ents) return S.ents;
    const list = [player];
    for (const e of (S.st && S.st.ents) || []) list.push(new Ent(e));
    S.ents = list;
    return list;
  };
  const byId = (id) => ents().find((e) => e.id === id) || null;

  class EntBase {
    get x() { return this.d().x; } get y() { return this.d().y; } get z() { return this.d().z; }
    getX() { return this.d().x; } getY() { return this.d().y; } getZ() { return this.d().z; }
    getPos() { const d = this.d(); return new Vec3d(d.x, d.y, d.z); }
    position() { return this.getPos(); }
    getEyePos() { const d = this.d(); return new Vec3d(d.x, d.y + this.getEyeHeight(), d.z); }
    getEyeY() { return this.d().y + this.getEyeHeight(); }
    getEyeHeight() { return this.d().eye || (this.d().h || 1.8) * 0.9; }
    getBlockPos() { const d = this.d(); return new BlockPos(d.x, d.y, d.z); }
    blockPosition() { return this.getBlockPos(); }
    getYaw() { return this.d().yaw || 0; } getPitch() { return this.d().pitch || 0; }
    getYRot() { return this.getYaw(); } getXRot() { return this.getPitch(); }
    get yaw() { return this.getYaw(); } get pitch() { return this.getPitch(); }
    getVelocity() { const d = this.d(); return new Vec3d(d.vx || 0, d.vy || 0, d.vz || 0); }
    getDeltaMovement() { return this.getVelocity(); }
    get velocity() { return this.getVelocity(); }
    getHealth() { return fin(this.d().hp, 20); }
    getMaxHealth() { return fin(this.d().mhp, 20); }
    getWidth() { return (this.d().w || 0.3) * 2; } getHeight() { return this.d().h || 1.8; }
    getBbWidth() { return this.getWidth(); } getBbHeight() { return this.getHeight(); }
    getBoundingBox() { const d = this.d(), w = d.w || 0.3, h = d.h || 1.8; return { minX: d.x - w, minY: d.y, minZ: d.z - w, maxX: d.x + w, maxY: d.y + h, maxZ: d.z + w, getCenter: () => new Vec3d(d.x, d.y + h / 2, d.z) }; }
    distanceTo(o) { const a = this.d(), b = o && o.d ? o.d() : o; return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); }
    squaredDistanceTo(o, y, z) { const a = this.d(); const b = typeof o === 'number' ? { x: o, y, z } : (o && o.d ? o.d() : o); const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return dx * dx + dy * dy + dz * dz; }
    distanceToSqr(o, y, z) { return this.squaredDistanceTo(o, y, z); }
    isAlive() { return !this.d().dead; } isDead() { return !!this.d().dead; } isRemoved() { return false; }
    isOnGround() { return !!this.d().ground; } onGround() { return !!this.d().ground; }
    isSneaking() { return !!this.d().sneak; } isShiftKeyDown() { return this.isSneaking(); } isCrouching() { return this.isSneaking(); }
    isSprinting() { return !!this.d().sprint; }
    isInvisible() { return false; }
    isTouchingWater() { return !!this.d().water; } isInWater() { return !!this.d().water; } isInLava() { return !!this.d().lava; }
    isPlayer() { return this.d().k === 'player'; }
    isLiving() { const k = this.d().k; return k === 'player' || k === 'mob'; }
    isHostile() { return !!this.d().hostile; }
    getName() { return new Text(this.d().n || this.d().t || 'Entity'); }
    getDisplayName() { return this.getName(); }
    getId() { return this.d().i; }
    get id() { return this.d().i; }
    getType() { const t = this.d().t || this.d().k; return { name: t, toString: () => t, getName: () => new Text(t) }; }
    get kind() { return this.d().k; }
    get type() { return this.d().t; }
    get hurtTime() { return this.d().hurt || 0; }
    getHurtTime() { return this.hurtTime; }
  }
  class Ent extends EntBase { constructor(e) { super(); this.e = e; } d() { return this.e; } }

  const Abilities = {
    get flying() { const m = me(); return !!(m && m.fly); },
    set flying(v) { const m = me(); if (m) m.fly = !!v; emit('fly', v ? 1 : 0); },
    get allowFlying() { return true; }, set allowFlying(_v) { /* always allowed in Breach */ },
    get mayfly() { return true; },
    setFlySpeed(v) { emit('flyspeed', clamp(fin(Number(v), 0.05), 0.01, 0.5)); },
    getFlySpeed() { return 0.05; },
  };
  const stackOf = (s) => {
    if (!s) return { isEmpty: () => true, getCount: () => 0, getItem: () => ({ key: 'air', toString: () => 'air' }), getName: () => new Text('Air'), key: 'air', count: 0, isBlock: false, isWeapon: false, isFood: false };
    return { isEmpty: () => false, getCount: () => s.c, count: s.c, key: s.k, getItem: () => ({ key: s.k, toString: () => s.k, getName: () => new Text(s.n) }), getName: () => new Text(s.n), getHoverName: () => new Text(s.n), isBlock: !!s.b, isWeapon: !!s.w, isFood: !!s.f, tool: s.t || null, damage: s.d || 0 };
  };
  const Inventory = {
    get selectedSlot() { const m = me(); return m ? m.sel : 0; },
    set selectedSlot(i) { const n = Math.floor(fin(Number(i), -1)); if (n >= 0 && n < 9) { const m = me(); if (m) m.sel = n; emit('slot', n); } },
    get selected() { return this.selectedSlot; }, set selected(i) { this.selectedSlot = i; },
    getSelectedSlot() { return this.selectedSlot; }, setSelectedSlot(i) { this.selectedSlot = i; },
    getStack(i) { const m = me(); return stackOf(m && m.inv ? m.inv[i] : null); },
    getItem(i) { return this.getStack(i); },
    getMainHandStack() { const m = me(); return stackOf(m && m.inv ? m.inv[m.sel] : null); },
    getSelected() { return this.getMainHandStack(); },
    size() { return 9; },
  };
  class LocalPlayerShim extends EntBase {
    d() { return me() || { x: 0, y: 0, z: 0, k: 'player', i: 'me' }; }
    setVelocity(x, y, z) { const [a, b, c] = posArgs(x, y, z); const m = me(); if (!m) return; m.vx = fin(a, 0); m.vy = fin(b, 0); m.vz = fin(c, 0); emit('vel', m.vx, m.vy, m.vz); }
    setDeltaMovement(x, y, z) { this.setVelocity(x, y, z); }
    addVelocity(x, y, z) { const [a, b, c] = posArgs(x, y, z); const m = me(); if (m) this.setVelocity(m.vx + fin(a, 0), m.vy + fin(b, 0), m.vz + fin(c, 0)); }
    push(x, y, z) { this.addVelocity(x, y, z); }
    set velocity(v) { this.setVelocity(v); }
    get velocity() { return this.getVelocity(); }
    setYaw(v) { const m = me(); if (!m) return; m.yaw = fin(Number(v), m.yaw); emit('look', m.yaw, m.pitch); }
    setPitch(v) { const m = me(); if (!m) return; m.pitch = clamp(fin(Number(v), m.pitch), -90, 90); emit('look', m.yaw, m.pitch); }
    setYRot(v) { this.setYaw(v); } setXRot(v) { this.setPitch(v); }
    set yaw(v) { this.setYaw(v); } get yaw() { return this.getYaw(); }
    set pitch(v) { this.setPitch(v); } get pitch() { return this.getPitch(); }
    setPosition(x, y, z) { const [a, b, c] = posArgs(x, y, z); const m = me(); if (!m) return; m.x = fin(a, m.x); m.y = fin(b, m.y); m.z = fin(c, m.z); emit('pos', m.x, m.y, m.z); }
    setPos(x, y, z) { this.setPosition(x, y, z); }
    jump() { emit('jump'); }
    jumpFromGround() { emit('jump'); }
    setSprinting(v) { const m = me(); if (m) m.sprint = !!v; emit('sprint', v ? 1 : 0); }
    setSneaking(v) { const m = me(); if (m) m.sneak = !!v; emit('sneak', v ? 1 : 0); }
    setShiftKeyDown(v) { this.setSneaking(v); }
    setOnGround(v) { const m = me(); if (m) m.ground = !!v; emit('ground', v ? 1 : 0); }
    get fallDistance() { return fin(me() && me().fall, 0); }
    set fallDistance(v) { if (fin(Number(v), 1) === 0) emit('ground', 1); }
    getAbilities() { return Abilities; }
    get abilities() { return Abilities; }
    getInventory() { return Inventory; }
    get inventory() { return Inventory; }
    getMainHandStack() { return Inventory.getMainHandStack(); }
    getMainHandItem() { return Inventory.getMainHandStack(); }
    getHungerManager() { const m = me() || {}; return { getFoodLevel: () => fin(m.food, 20), getSaturationLevel: () => fin(m.sat, 5) }; }
    getFoodData() { return this.getHungerManager(); }
    getAir() { return fin(me() && me().air, 300); }
    swingHand() { emit('swing'); } swing() { emit('swing'); }
    isFallFlying() { return !!(me() && me().glide); } isGliding() { return this.isFallFlying(); }
    isUsingItem() { return !!(me() && me().using); }
    getAttackCooldownProgress() { return fin(me() && me().cd, 1); }
    getAttackStrengthScale() { return this.getAttackCooldownProgress(); }
    get attackCooldown() { return this.getAttackCooldownProgress(); }
    isCreative() { return !!(me() && me().creative); }
    sendMessage(t) { say(t && t.getString ? t.getString() : t); }
    displayClientMessage(t) { this.sendMessage(t); }
    get horizontalCollision() { return !!(me() && me().hitH); }
    get verticalCollision() { return !!(me() && me().hitV); }
    get isCollidedHorizontally() { return this.horizontalCollision; }
  }
  const player = new LocalPlayerShim();

  const attack = (e) => {
    const id = e && (e.id !== undefined ? e.id : e.i);
    if (id === undefined || id === 'me') return;
    emit('atk', String(id));
    if (S.inAtk) return;
    S.inAtk = true;
    try { fireAll('attack', () => new Ev({ entity: e && e.d ? e : byId(id) })); } finally { S.inAtk = false; }
  };
  const world = {
    getEntities() { return ents().slice(); },
    entitiesForRendering() { return ents().slice(); },
    getEntityList() { return ents().slice(); },
    getPlayers() { return ents().filter((e) => e === player || e.d().k === 'player'); },
    players() { return this.getPlayers(); },
    getEntityById(id) { return byId(id); },
    getBlockState(a, b, c) { const [x, y, z] = posArgs(a, b, c); return new BlockState(x, y, z); },
    getBlock(a, b, c) { return this.getBlockState(a, b, c).getBlock(); },
    isAir(a, b, c) { return this.getBlockState(a, b, c).isAir(); },
    isEmptyBlock(a, b, c) { return this.isAir(a, b, c); },
    getTime() { return S.tick; },
    getGameTime() { return S.tick; },
    raycast(from, to) { return host('ray', from.x, from.y, from.z, to.x, to.y, to.z) === 1; },
  };
  const keyState = (k) => ({ isPressed: () => !!(S.st && S.st.input && S.st.input[k]), isDown: () => !!(S.st && S.st.input && S.st.input[k]), setPressed: (v) => emit('key', k, v ? 1 : 0), setDown: (v) => emit('key', k, v ? 1 : 0) });
  const options = { jumpKey: keyState('jump'), forwardKey: keyState('f'), backKey: keyState('b'), leftKey: keyState('l'), rightKey: keyState('r'), sneakKey: keyState('sneak'), sprintKey: keyState('sprint'), attackKey: keyState('attack'), useKey: keyState('use') };
  options.keyJump = options.jumpKey; options.keyUp = options.forwardKey; options.keyDown = options.backKey; options.keyLeft = options.leftKey; options.keyRight = options.rightKey; options.keyShift = options.sneakKey; options.keySprint = options.sprintKey; options.keyAttack = options.attackKey; options.keyUse = options.useKey;
  const gameMode = {
    attackEntity(_p, e) { attack(e === undefined ? _p : e); },
    attack(_p, e) { attack(e === undefined ? _p : e); },
    interactItem() { emit('use'); }, useItem() { emit('use'); },
    interactEntity(_p, e) { const t = e === undefined ? _p : e; if (t && t.id !== undefined) emit('ient', String(t.id)); },
    interact(_p, e) { this.interactEntity(_p, e); },
  };
  const mc = {
    get player() { return me() ? player : null; },
    get level() { return world; }, get world() { return world; },
    options, gameMode, interactionManager: gameMode,
    get crosshairTarget() { const a = S.st && S.st.aim; return a ? { entity: byId(a), getEntity() { return byId(a); }, getType: () => 'ENTITY', type: 'ENTITY' } : null; },
    get hitResult() { return this.crosshairTarget; },
    get targetedEntity() { const a = S.st && S.st.aim; return a ? byId(a) : null; },
    getConnection() { warnOnce('net', 'Network access is not available in Strata scripts.'); return null; },
    getNetworkHandler() { return this.getConnection(); },
    execute(fn) { if (typeof fn === 'function') fn(); },
    get currentScreen() { return null; }, get screen() { return null; },
    getFps() { return S.st ? S.st.fps || 60 : 60; },
  };

  const yawTo = (dx, dz) => -Math.atan2(dx, dz) * 180 / Math.PI;
  const rotTo = (x, y, z) => { const m = me(); if (!m) return new Rotation(0, 0); const dx = x - m.x, dy = y - (m.y + (m.eye || 1.62)), dz = z - m.z; return new Rotation(yawTo(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI); };
  const RotationUtil = {
    newRotationEntity(e) { const d = e.d ? e.d() : e; return rotTo(d.x, d.y + (d.h || 1.8) / 2, d.z); },
    newRaytracedRotationEntity(e, range, walls) {
      const d = e.d ? e.d() : e, m = me(); if (!m) return null;
      const ey = m.y + (m.eye || 1.62), cx = d.x, cy = d.y + (d.h || 1.8) / 2, cz = d.z, dist = Math.hypot(cx - m.x, cy - ey, cz - m.z);
      if (dist > fin(Number(range), 3) + (d.w || 0.3)) return null;
      const clear = host('ray', m.x, ey, m.z, cx, cy, cz) === 1;
      if (!clear && dist > fin(Number(walls), 0)) return null;
      return rotTo(cx, cy, cz);
    },
    rotationTo(v) { return rotTo(v.x, v.y, v.z); },
    makeRotation(v) { return rotTo(v.x, v.y, v.z); },
    aimAtRotation(r) { if (!r) return; emit('rot', fin(r.yaw, 0), clamp(fin(r.pitch, 0), -90, 90)); },
    angleDifference(a, b) { return ((((a - b) % 360) + 540) % 360) - 180; },
  };
  const MovementUtil = {
    getSpeed() { const m = me(); return m ? Math.hypot(m.vx, m.vz) : 0; },
    isMoving() { const i = S.st && S.st.input; return !!i && (i.f || i.b || i.l || i.r); },
    direction() {
      const m = me(), i = (S.st && S.st.input) || {};
      let yaw = m ? m.yaw : 0, fw = 1;
      if (i.b) { yaw += 180; fw = -0.5; }
      if (i.f && fw < 0) fw = 0.5;
      if (i.l) yaw -= 90 * fw;
      if (i.r) yaw += 90 * fw;
      return yaw * Math.PI / 180;
    },
    strafe(speed) {
      if (!MovementUtil.isMoving()) return;
      const m = me(); if (!m) return;
      const s = speed === undefined ? MovementUtil.getSpeed() : fin(Number(speed), 0), a = MovementUtil.direction();
      player.setVelocity(-Math.sin(a) * s, m.vy, Math.cos(a) * s);
    },
  };
  const InteractionUtil = {
    attackEntity(e) { attack(e); },
    interactEntity(e) { if (e && e.id !== undefined) emit('ient', String(e.id)); },
    useItem() { emit('use'); },
    placeBlock(a, b, c) { const [x, y, z] = posArgs(a, b, c); emit('place', Math.floor(x), Math.floor(y), Math.floor(z)); },
    breakBlock(a, b, c) { const [x, y, z] = posArgs(a, b, c); emit('break', Math.floor(x), Math.floor(y), Math.floor(z)); },
  };
  const BlockUtil = {
    getBlock(a, b, c) { return world.getBlock(a, b, c); },
    getState(a, b, c) { return world.getBlockState(a, b, c); },
    isSolid(a, b, c) { return world.getBlockState(a, b, c).isSolid(); },
    isAir(a, b, c) { return world.getBlockState(a, b, c).isAir(); },
    isReplaceable(a, b, c) { return world.getBlockState(a, b, c).isReplaceable(); },
  };
  const ItemUtil = {
    isWeapon(s) { return !!(s && s.isWeapon); },
    isBlock(s) { return !!(s && s.isBlock); },
    isFood(s) { return !!(s && s.isFood); },
    findHotbarSlot(pred) { for (let i = 0; i < 9; i++) { const s = Inventory.getStack(i); try { if (pred(s, i)) return i; } catch (e) { return -1; } } return -1; },
    findBlockSlot() { return ItemUtil.findHotbarSlot((s) => s.isBlock); },
  };
  const deny = (what) => () => { throw new Error(`${what} is not available in Strata scripts`); };
  const NetworkUtil = { sendPacket() { warnOnce('pkt', 'Packets are not available in Strata, so NetworkUtil does nothing here.'); }, sendPacketSilently() { NetworkUtil.sendPacket(); } };
  const ReflectionUtil = { getField: deny('Reflection'), getMethod: deny('Reflection'), invokeMethod: deny('Reflection'), getDeclaredField: deny('Reflection') };
  const later = (fn, ticks) => { if (typeof fn !== 'function' || S.timers.length > 500) return 0; const id = S.tid++; S.timers.push({ id, at: S.tick + Math.max(0, ticks | 0), fn, owner: S.cur }); return id; };
  const AsyncUtil = { scheduleTask(fn) { return later(fn, 1); }, createPromise(fn) { return new Promise(fn); } };
  const UnsafeThread = { run(fn) { later(fn, 1); } };
  const ParameterValidator = { validateInt(s, min, max) { const n = parseInt(s, 10); const ok = isFinite(n) && n >= fin(min, -Infinity) && n <= fin(max, Infinity); return { accept: ok, value: ok ? n : null }; } };
  const Primitives = { INT: 'int', FLOAT: 'float', DOUBLE: 'double', BOOLEAN: 'boolean', LONG: 'long', SHORT: 'short', BYTE: 'byte', CHAR: 'char' };
  const Hand = { MAIN_HAND: 'MAIN_HAND', OFF_HAND: 'OFF_HAND' };
  const InteractionHand = Hand;
  const MathHelper = {
    clamp, sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil,
    lerp: (t, a, b) => a + (b - a) * t,
    wrapDegrees: (d) => ((((fin(d, 0) + 180) % 360) + 360) % 360) - 180,
    sin: Math.sin, cos: Math.cos, atan2: Math.atan2, square: (v) => v * v, sign: Math.sign,
  };
  const Mth = MathHelper;
  const Java = { type: (n) => { throw new Error(`Java classes are not available in Strata (${n}). Use the mc, world and util objects instead.`); }, from: (a) => Array.from(a || []), to: (a) => a };
  const storage = {
    getItem: (k) => (S.store.has(String(k)) ? S.store.get(String(k)) : null),
    setItem: (k, v) => { if (S.store.size < 500) S.store.set(String(k), String(v).slice(0, 4000)); },
    removeItem: (k) => { S.store.delete(String(k)); },
    clear: () => S.store.clear(),
    get length() { return S.store.size; },
  };

  const colour = (c) => {
    if (typeof c === 'number' && isFinite(c)) return [c & 0xffffff, 1];
    if (Array.isArray(c)) { const r = clamp(fin(c[0], 255), 0, 255), g = clamp(fin(c[1], 255), 0, 255), b = clamp(fin(c[2], 255), 0, 255), a = c.length > 3 ? clamp(fin(c[3], 255) / (c[3] > 1 ? 255 : 1), 0, 1) : 1; return [(r << 16) | (g << 8) | b, a]; }
    if (typeof c === 'string') { const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c.trim()); if (m) return [parseInt(m[1], 16), m[2] ? parseInt(m[2], 16) / 255 : 1]; const named = { red: 0xff5555, green: 0x55ff55, blue: 0x5555ff, yellow: 0xffff55, white: 0xffffff, aqua: 0x55ffff, purple: 0xff55ff, orange: 0xffaa00, gold: 0xffaa00, gray: 0xaaaaaa, grey: 0xaaaaaa, black: 0 }; if (named[c.toLowerCase()] !== undefined) return [named[c.toLowerCase()], 1]; }
    return [0xffffff, 1];
  };
  const target = (t) => {
    if (t && typeof t.d === 'function') { const d = t.d(); return { id: d === me() ? 'me' : String(d.i), x: d.x, y: d.y, z: d.z, w: d.w || 0.3, h: d.h || 1.8 }; }
    if (t && typeof t === 'object') return { id: null, x: fin(t.x, 0), y: fin(t.y, 0), z: fin(t.z, 0), w: 0.5, h: 1, block: true };
    return null;
  };
  const draw = (...a) => { if (S.draws.length < 1500) S.draws.push(a); };
  const Render = {
    box(t, color, opts) { const q = target(t); if (!q) return; const [c, a] = colour(color); if (q.block) draw('box', null, Math.floor(q.x), Math.floor(q.y), Math.floor(q.z), 0.5, 1, c, a, 1); else draw('box', q.id, q.x, q.y, q.z, q.w, q.h, c, a, opts && opts.fill ? 1 : 0); },
    blockBox(a, b, c, color) { const [x, y, z] = posArgs(a, b, c); const [cc, al] = colour(color); draw('box', null, Math.floor(x), Math.floor(y), Math.floor(z), 0.5, 1, cc, al, 1); },
    line(from, to, color) { const p = target(from), q = target(to); if (!p || !q) return; const [c, a] = colour(color); draw('line', p.id, p.x, p.y + (p.block ? 0.5 : 0), p.z, q.id, q.x, q.y + (q.block ? 0.5 : q.h / 2), q.z, c, a); },
    tracer(t, color) { const q = target(t); if (!q) return; const [c, a] = colour(color); draw('tracer', q.id, q.x, q.y + (q.block ? 0.5 : q.h / 2), q.z, c, a); },
    text(t, text, color, opts) { const q = target(t); if (!q) return; const [c] = colour(color); draw('text', q.id, q.x, q.y + (q.block ? 1.2 : q.h + 0.45), q.z, String(text).slice(0, 80), c, opts && opts.scale ? clamp(fin(opts.scale, 1), 0.5, 3) : 1); },
    hud(x, y, text, color) { const [c] = colour(color); draw('hud', clamp(fin(x, 0), 0, 4000), clamp(fin(y, 0), 0, 4000), String(text).slice(0, 120), c); },
  };
  const strata = {
    version: 1,
    get tick() { return S.tick; },
    log: (m) => say(m),
    chat: (t) => emit('say', String(t).slice(0, 256)),
    reach: (n) => emit('reach', clamp(fin(Number(n), 0), 0, 3)),
    fullbright: (on) => emit('bright', on ? 1 : 0),
    timerless: true,
    place: (a, b, c) => InteractionUtil.placeBlock(a, b, c),
    breakBlock: (a, b, c) => InteractionUtil.breakBlock(a, b, c),
    select: (i) => { Inventory.selectedSlot = i; },
    setStep: (h) => { S.step = clamp(fin(Number(h), 0.6), 0, 2.5); },
  };
  const consoleShim = { log: (...a) => say(a.join(' ')), info: (...a) => say(a.join(' ')), warn: (...a) => say(`warning: ${a.join(' ')}`), error: (...a) => say(`error: ${a.join(' ')}`), debug: () => {} };

  const G = {
    registerScript, Setting, Vec3d, Vec3: Vec3d, BlockPos, Rotation, mc, Client: null, RotationUtil, MovementUtil, InteractionUtil, BlockUtil, ItemUtil,
    NetworkUtil, ReflectionUtil, AsyncUtil, UnsafeThread, ParameterValidator, Primitives, Hand, InteractionHand, MathHelper, Mth, Java, localStorage: storage,
    Render, RenderUtil: Render, strata, console: consoleShim,
    setTimeout: (fn, ms) => later(fn, Math.ceil(fin(ms, 0) / 50)), clearTimeout: (id) => { S.timers = S.timers.filter((t) => t.id !== id); },
    setInterval: (fn, ms) => { const every = Math.max(1, Math.ceil(fin(ms, 50) / 50)); const id = S.tid++; S.timers.push({ id, at: S.tick + every, every, fn, owner: S.cur }); return id; },
    clearInterval: (id) => { S.timers = S.timers.filter((t) => t.id !== id); },
    require: (p) => { throw new Error(`require('${p}') is not supported: Strata scripts are single files`); },
  };
  G.Client = {
    displayChatMessage: (m) => say(m && m.getString ? m.getString() : m),
    moduleManager: {
      getModule: (n) => S.byName.get(String(n).toLowerCase()) || null,
      getModuleByName: (n) => S.byName.get(String(n).toLowerCase()) || null,
      get: (n) => S.byName.get(String(n).toLowerCase()) || null,
      getModules: () => S.mods.slice(),
      get modules() { return S.mods.slice(); },
      [Symbol.iterator]: function* () { yield* S.mods; },
    },
    commandManager: { executeCommand: (line) => emit('cmd', String(line).slice(0, 200)), execute: (line) => emit('cmd', String(line).slice(0, 200)) },
    eventManager: { callEvent: () => {} },
    get clientName() { return 'Strata Breach'; },
  };
  G.client = G.Client;
  for (const k of Object.keys(G)) Object.defineProperty(globalThis, k, { value: G[k], writable: true, configurable: true, enumerable: false });

  function fireAll(name, mk) {
    let ev = null;
    for (const m of S.mods) if (m.on_ && m.hs.has(name)) { ev = ev || mk(); fire(m, name, ev); }
    return ev;
  }
  const runTimers = () => {
    if (!S.timers.length) return;
    const due = S.timers.filter((t) => t.at <= S.tick);
    if (!due.length) return;
    S.timers = S.timers.filter((t) => t.at > S.tick || t.every);
    for (const t of due) {
      if (t.every) t.at = S.tick + t.every;
      const m = S.byName.get(String(t.owner).toLowerCase());
      S.cur = t.owner;
      try { t.fn(); } catch (e) { if (m) fault(m, e, 'timer'); else say(`Timer error: ${errText(e)}`); }
    }
  };
  const hooks = () => { const h = new Set(); for (const m of S.mods) if (m.on_) for (const k of m.hs.keys()) h.add(k); return [...h]; };
  const listing = () => S.mods.map((m) => ({
    name: m.name, cat: m.category, desc: m.description, on: m.on_, tag: m.tag_, script: m.script.id, hidden: m.hidden,
    set: Object.keys(m.settings).map((k) => { const v = m.settings[k], d = v.d; return { key: k, name: d.name, type: d.type, value: v.get(), min: d.min, max: d.max, choices: d.choices, suffix: d.suffix || '' }; }),
  }));
  const done = (extra) => {
    const r = Object.assign({ out: S.out, draws: S.draws }, extra || {});
    if (S.dirty) { S.dirty = false; r.mods = listing(); r.hooks = hooks(); }
    S.out = []; S.draws = [];
    return JSON.stringify(r);
  };

  const H = {
    begin(a) { S.loading = String(a.id); S.cur = ''; return done(); },
    end(a) {
      const id = S.loading; S.loading = null;
      const list = S.scripts.get(id) || [];
      if (a.error) { for (const s of list) for (const m of s.mods.slice()) dropModule(m); S.scripts.delete(id); return done({ ok: false }); }
      for (const s of list) for (const f of s.hs.get('load') || []) { try { f(); } catch (e) { say(`${s.name} load error: ${errText(e)}`); } }
      for (const s of list) for (const f of s.hs.get('enable') || []) { try { f(); } catch (e) { say(`${s.name} enable error: ${errText(e)}`); } }
      return done({ ok: true, names: list.reduce((n, s) => n.concat(s.mods.map((m) => m.name)), []) });
    },
    unload(a) {
      const list = S.scripts.get(String(a.id)) || [];
      for (const s of list) { for (const f of s.hs.get('disable') || []) { try { f(); } catch (e) { /* ignore */ } } for (const m of s.mods.slice()) dropModule(m); }
      for (const [k, c] of [...S.cmds]) if (list.includes(c.script)) S.cmds.delete(k);
      S.scripts.delete(String(a.id));
      S.dirty = true;
      return done();
    },
    toggle(a) { const m = S.byName.get(String(a.name).toLowerCase()); if (m) setOn(m, a.on === undefined ? !m.on_ : !!a.on); return done({ found: !!m }); },
    set(a) { const m = S.byName.get(String(a.name).toLowerCase()); const v = m && m.settings[a.key]; if (v) v.set(a.value); S.dirty = true; return done({ found: !!v }); },
    list() { S.dirty = true; return done(); },
    tick(a) {
      S.tick++; S.st = a.st; S.ents = null; S.step = undefined;
      runTimers();
      const i = a.st.input || {};
      if (S.mods.some((m) => m.on_ && m.hs.has('movementInput'))) {
        const ev = new Ev({ directionalInput: { forwards: !!i.f, backwards: !!i.b, left: !!i.l, right: !!i.r }, jump: !!i.jump, sneak: !!i.sneak });
        fireAll('movementInput', () => ev);
        const di = ev.directionalInput || {};
        emit('input', di.forwards ? 1 : 0, di.backwards ? 1 : 0, di.left ? 1 : 0, di.right ? 1 : 0, ev.jump ? 1 : 0, ev.sneak ? 1 : 0);
        i.f = !!di.forwards; i.b = !!di.backwards; i.l = !!di.left; i.r = !!di.right; i.jump = !!ev.jump; i.sneak = !!ev.sneak;
      }
      fireAll('gameTick', () => new Ev({}));
      fireAll('playerTick', () => new Ev({}));
      const sp = fireAll('sprint', () => new Ev({ sprint: !!(a.st.me && a.st.me.sprint) }));
      if (sp) emit('sprint', sp.sprint ? 1 : 0);
      const st = fireAll('playerStep', () => new Ev({ height: 0.6 }));
      const sw = fireAll('playerSafeWalk', () => new Ev({ isSafeWalk: false }));
      fireAll('worldRender', () => new Ev({ partialTicks: 1 }));
      fireAll('overlayRender', () => new Ev({ partialTicks: 1 }));
      fireAll('render3d', () => new Ev({}));
      fireAll('render2d', () => new Ev({}));
      const step = st ? clamp(fin(Number(st.height), 0.6), 0, 2.5) : S.step;
      return done({ step: step === undefined ? null : step, safe: !!(sw && sw.isSafeWalk) });
    },
    post() { fireAll('playerPostTick', () => new Ev({})); return done(); },
    move(a) {
      const ev = fireAll('playerMove', () => new Ev({ movement: new Vec3d(a.x, a.y, a.z), type: 'SELF' }));
      const v = ev && ev.movement ? ev.movement : null;
      return done({ x: v ? fin(v.x, a.x) : a.x, y: v ? fin(v.y, a.y) : a.y, z: v ? fin(v.z, a.z) : a.z, cancel: !!(ev && ev.isCancelled) });
    },
    jump(a) {
      const ev = fireAll('playerJump', () => new Ev({ motion: fin(a.motion, 0.42) }));
      fireAll('playerAfterJump', () => new Ev({}));
      return done({ motion: ev ? fin(Number(ev.motion), 0.42) : fin(a.motion, 0.42), cancel: !!(ev && ev.isCancelled) });
    },
    knock(a) {
      const ev = fireAll('knockback', () => new Ev({ x: a.x, y: a.y, z: a.z }));
      fireAll('velocity', () => ev || new Ev({ x: a.x, y: a.y, z: a.z }));
      return done({ x: ev ? fin(Number(ev.x), a.x) : a.x, y: ev ? fin(Number(ev.y), a.y) : a.y, z: ev ? fin(Number(ev.z), a.z) : a.z, cancel: !!(ev && ev.isCancelled) });
    },
    event(a) {
      const name = String(a.name), data = a.data || {};
      if (name === 'attack' && data.id !== undefined) { fireAll('attack', () => new Ev({ entity: byId(String(data.id)) })); return done(); }
      const ev = fireAll(name, () => new Ev(data));
      const back = {};
      if (ev) for (const k of Object.keys(data)) back[k] = ev[k];
      return done({ data: back, cancel: !!(ev && ev.isCancelled) });
    },
    command(a) {
      const line = String(a.line || '').trim().replace(/^\./, ''), parts = line.split(/\s+/), c = S.cmds.get((parts[0] || '').toLowerCase());
      if (!c) return done({ handled: false });
      try { if (c.spread) c.run(...parts.slice(1)); else c.run(parts.slice(1)); } catch (e) { say(`.${parts[0]}: ${errText(e)}`); }
      return done({ handled: true });
    },
    cur() { return JSON.stringify({ cur: S.cur }); },
  };
  Object.defineProperty(globalThis, '__d', {
    value: function (name, json) {
      const f = H[name];
      if (!f) return JSON.stringify({ out: [], draws: [] });
      let a = {};
      try { a = json ? JSON.parse(json) : {}; } catch (e) { a = {}; }
      return f(a);
    },
    writable: false, configurable: false, enumerable: false,
  });
})();
