import { DISCS, arrange } from '../core/discs';
type Env = { a: number; d: number; v: number };

const MATERIAL: Record<string, { f: number; q: number; type: BiquadFilterType; dur: number; tone?: number }> = {
  stone: { f: 900, q: 1.2, type: 'bandpass', dur: 0.16 },
  wood: { f: 420, q: 2.5, type: 'bandpass', dur: 0.14, tone: 180 },
  grass: { f: 3200, q: 0.6, type: 'highpass', dur: 0.18 },
  dirt: { f: 700, q: 0.8, type: 'lowpass', dur: 0.15 },
  sand: { f: 2200, q: 0.5, type: 'bandpass', dur: 0.2 },
  gravel: { f: 1500, q: 0.9, type: 'bandpass', dur: 0.2 },
  glass: { f: 4500, q: 4, type: 'bandpass', dur: 0.3, tone: 2400 },
  snow: { f: 1800, q: 0.4, type: 'lowpass', dur: 0.2 },
  cloth: { f: 800, q: 0.5, type: 'lowpass', dur: 0.14 },
  metal: { f: 2600, q: 8, type: 'bandpass', dur: 0.25, tone: 1300 },
  water: { f: 600, q: 0.7, type: 'lowpass', dur: 0.3 },
  lava: { f: 300, q: 0.7, type: 'lowpass', dur: 0.4 },
};

const MOB_VOICE: Record<string, { base: number; kind: 'bleat' | 'grunt' | 'cluck' | 'groan' | 'rattle' | 'hiss' | 'hum' | 'wail' | 'squelch' | 'chirp' | 'breath' | 'gust' }> = {
  woolhorn: { base: 420, kind: 'bleat' }, mudsnout: { base: 140, kind: 'grunt' }, fernhen: { base: 1300, kind: 'cluck' },
  hollowed: { base: 95, kind: 'groan' }, hollowkin: { base: 84, kind: 'groan' }, rattlebone: { base: 0, kind: 'rattle' }, duskweaver: { base: 0, kind: 'hiss' }, villager: { base: 210, kind: 'hum' },
  cinderhusk: { base: 120, kind: 'grunt' }, wailer: { base: 520, kind: 'wail' }, emberslime: { base: 90, kind: 'squelch' }, lavastrider: { base: 260, kind: 'chirp' },
  flarewisp: { base: 160, kind: 'breath' }, witherbone: { base: 0, kind: 'rattle' },
  piglin: { base: 170, kind: 'grunt' }, piglin_brute: { base: 105, kind: 'grunt' }, hoglin: { base: 75, kind: 'grunt' }, zoglin: { base: 62, kind: 'grunt' },
  sulfur_cube: { base: 150, kind: 'squelch' },
  breeze: { base: 900, kind: 'gust' },
  loamhide: { base: 105, kind: 'bleat' }, sporehide: { base: 115, kind: 'bleat' }, thistlekit: { base: 1700, kind: 'chirp' },
  windmane: { base: 330, kind: 'bleat' }, longear: { base: 240, kind: 'bleat' }, packtrot: { base: 285, kind: 'bleat' },
  greyfang: { base: 230, kind: 'grunt' }, hearthpaw: { base: 720, kind: 'chirp' }, junglepaw: { base: 620, kind: 'chirp' },
  echomaw: { base: 58, kind: 'groan' }, cogling: { base: 1100, kind: 'chirp' },
  gnarlwatch: { base: 140, kind: 'groan' }, driftling: { base: 880, kind: 'chirp' }, cloudhulk: { base: 320, kind: 'hum' }, blightking: { base: 90, kind: 'groan' }, rimewalker: { base: 72, kind: 'groan' },
  ironward: { base: 62, kind: 'grunt' }, frostward: { base: 520, kind: 'breath' },
  fusecreep: { base: 0, kind: 'hiss' }, bogslime: { base: 120, kind: 'squelch' }, mirehag: { base: 290, kind: 'hum' }, dunehusk: { base: 78, kind: 'groan' },
  frostbone: { base: 0, kind: 'rattle' }, tidewretch: { base: 66, kind: 'groan' }, mossbone: { base: 0, kind: 'rattle' }, venomweaver: { base: 0, kind: 'hiss' },
  stonemite: { base: 2300, kind: 'chirp' }, nightwing: { base: 760, kind: 'wail' },
  silverfin: { base: 260, kind: 'squelch' }, redrunner: { base: 230, kind: 'squelch' }, reefdart: { base: 300, kind: 'squelch' }, spinepuff: { base: 340, kind: 'squelch' }, wriggler: { base: 420, kind: 'squelch' },
  inkjet: { base: 150, kind: 'squelch' }, glimmerjet: { base: 180, kind: 'squelch' }, wavedancer: { base: 1900, kind: 'chirp' }, shellback: { base: 140, kind: 'grunt' },
  mudgill: { base: 1300, kind: 'chirp' }, bogleaper: { base: 170, kind: 'cluck' }, spinewarden: { base: 210, kind: 'hum' }, elderwarden: { base: 120, kind: 'hum' },
  coilshell: { base: 480, kind: 'breath' }, rotshell: { base: 72, kind: 'groan' },
  rustbrush: { base: 980, kind: 'chirp' }, hivewing: { base: 220, kind: 'hum' }, inkbear: { base: 160, kind: 'grunt' }, mimicwing: { base: 1500, kind: 'chirp' },
  cragleaper: { base: 360, kind: 'bleat' }, frostmaw: { base: 95, kind: 'grunt' }, spitwool: { base: 300, kind: 'bleat' }, wayfarer: { base: 230, kind: 'hum' },
  bolthand: { base: 190, kind: 'groan' }, cleaver: { base: 170, kind: 'groan' }, fangcaller: { base: 150, kind: 'groan' }, hexling: { base: 1250, kind: 'chirp' }, gorehorn: { base: 90, kind: 'grunt' },
    shellroller: { base: 1100, kind: 'chirp' }, dunestrider: { base: 130, kind: 'groan' }, mossnout: { base: 110, kind: 'breath' }, chimewisp: { base: 1400, kind: 'chirp' },
};

const NOTE_VOICE: Record<string, { f: number; type: OscillatorType | 'noise'; d: number; v: number; q?: number }> = {
  harp: { f: 185, type: 'triangle', d: 0.9, v: 0.22 }, bass: { f: 46.25, type: 'triangle', d: 0.7, v: 0.4 }, guitar: { f: 92.5, type: 'sawtooth', d: 0.6, v: 0.12 },
  bell: { f: 740, type: 'sine', d: 1.6, v: 0.2 }, chime: { f: 740, type: 'sine', d: 2.2, v: 0.16 }, flute: { f: 370, type: 'sine', d: 0.7, v: 0.2 },
  xylophone: { f: 740, type: 'sine', d: 0.3, v: 0.24 }, iron_xylophone: { f: 185, type: 'square', d: 0.45, v: 0.08 }, cow_bell: { f: 370, type: 'square', d: 0.3, v: 0.08 },
  didgeridoo: { f: 46.25, type: 'sawtooth', d: 0.8, v: 0.16 }, bit: { f: 185, type: 'square', d: 0.35, v: 0.08 }, banjo: { f: 185, type: 'sawtooth', d: 0.5, v: 0.1 },
  pling: { f: 185, type: 'triangle', d: 1.1, v: 0.24 }, basedrum: { f: 70, type: 'noise', d: 0.25, v: 0.6, q: 0.7 }, snare: { f: 1800, type: 'noise', d: 0.18, v: 0.45, q: 0.9 },
  hat: { f: 6500, type: 'noise', d: 0.07, v: 0.35, q: 1.5 },
  trumpet: { f: 370, type: 'sawtooth', d: 0.55, v: 0.1 }, trumpet_exposed: { f: 370, type: 'sawtooth', d: 0.5, v: 0.09 },
  trumpet_weathered: { f: 370, type: 'sawtooth', d: 0.45, v: 0.08 }, trumpet_oxidized: { f: 370, type: 'sawtooth', d: 0.4, v: 0.07 },
};

const NOTE_MOB: Record<string, string> = { zombie: 'hollowed', skeleton: 'rattlebone', creeper: 'hollowed', dragon: 'hollowed', wither_skeleton: 'rattlebone', piglin: 'cinderhusk' };

const DISC_VOICE: Record<string, { type: OscillatorType; a: number; d: number; v: number; oct?: number }> = {
  bell: { type: 'sine', a: 0.005, d: 1.4, v: 0.16 }, pluck: { type: 'triangle', a: 0.004, d: 0.5, v: 0.2 }, reed: { type: 'sawtooth', a: 0.05, d: 0.6, v: 0.06 },
  glass: { type: 'sine', a: 0.01, d: 1.8, v: 0.14, oct: 1 }, pad: { type: 'triangle', a: 0.25, d: 1.6, v: 0.12 }, square: { type: 'square', a: 0.01, d: 0.35, v: 0.05 },
  bass: { type: 'triangle', a: 0.02, d: 0.9, v: 0.22 }, arp: { type: 'sine', a: 0.005, d: 0.35, v: 0.06 },
};

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private musicBus!: GainNode;
  private ambient!: GainNode;
  private lowpass!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private reverb!: ConvolverNode;
  private rainNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private packBuffers = new Map<string, AudioBuffer[]>();
  private packLazy = new Map<string, Uint8Array[]>();
  private packWait = new Map<string, number>();
  private listener = { x: 0, y: 0, z: 0, yaw: 0 };
  private nextMusic = 30;
  private musicT = 0;
  volumes = { master: 0.8, music: 0.5, effects: 0.8, ambient: 0.6, muted: false };
  private unlocked = false;
  soundPhysics = true;
  cave = 0;
  occlusion: ((x: number, y: number, z: number) => number) | null = null;
  private room!: ConvolverNode;
  private roomGain!: GainNode;
  private curOcc = 0;

  unlock(): void {
    if (this.unlocked && this.ctx?.state === 'running') return;
    try {
      if (!this.ctx) this.init();
      void this.ctx!.resume();
      this.unlocked = true;
    } catch { /* audio unavailable */ }
  }

  private init(): void {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 20000;
    this.master.connect(this.lowpass).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.ambient = ctx.createGain(); this.ambient.connect(this.master);
    this.room = ctx.createConvolver();
    const rlen = Math.floor(ctx.sampleRate * 1.8);
    const rir = ctx.createBuffer(2, rlen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = rir.getChannelData(ch); for (let i = 0; i < rlen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rlen, 3.2) * (i < 300 ? i / 300 : 1); }
    this.room.buffer = rir;
    this.roomGain = ctx.createGain();
    this.roomGain.gain.value = 0;
    this.room.connect(this.roomGain).connect(this.sfx);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.reverb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.5, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 2.6);
    }
    this.reverb.buffer = ir;
    const rv = ctx.createGain(); rv.gain.value = 0.55;
    this.reverb.connect(rv).connect(this.musicBus);
    this.applyVolumes();
    this.buildPending();
  }

  setVolumes(v: Partial<AudioEngine['volumes']>): void {
    Object.assign(this.volumes, v);
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const m = this.volumes.muted ? 0 : this.volumes.master;
    this.master.gain.value = m;
    this.sfx.gain.value = this.volumes.effects;
    this.musicBus.gain.value = this.volumes.music * 0.6;
    this.ambient.gain.value = this.volumes.ambient;
  }

  private pendingPack: Map<string, Uint8Array[]> | null = null;
  async setPackSounds(map: Map<string, Uint8Array[]>): Promise<number> {
    this.pendingPack = map;
    if (!this.ctx) return 0;
    return this.buildPending();
  }

  private async buildPending(): Promise<number> {
    if (!this.ctx || !this.pendingPack) return 0;
    const map = this.pendingPack;
    this.pendingPack = null;
    this.packBuffers.clear();
    this.packLazy.clear();
    this.packWait.clear();
    let ok = 0;
    for (const [ev, list] of map) {
      if (/^(mob|enderman|shulker)\./.test(ev)) { this.packLazy.set(ev, list); ok += list.length; continue; }
      const bufs: AudioBuffer[] = [];
      for (const b of list) {
        try { bufs.push(await this.ctx.decodeAudioData(b.slice().buffer)); ok++; } catch { /* format not supported by this browser */ }
      }
      if (bufs.length) this.packBuffers.set(ev, bufs);
    }
    return ok;
  }

  private decodeLater(key: string, name: string, x?: number, y?: number, z?: number, vol = 1, pitch = 1): void {
    if (this.packWait.has(key)) return;
    const raw = this.packLazy.get(key)!, ctx = this.ctx!, asked = performance.now();
    this.packWait.set(key, asked);
    void (async () => {
      const bufs: AudioBuffer[] = [];
      for (const b of raw) { try { bufs.push(await ctx.decodeAudioData(b.slice().buffer)); } catch { /* format not supported by this browser */ } }
      if (this.packLazy.get(key) !== raw) return;
      this.packLazy.delete(key);
      this.packWait.delete(key);
      if (bufs.length) this.packBuffers.set(key, bufs);
      if (performance.now() - asked < 400) this.play(name, x, y, z, vol, pitch);
    })();
  }

  setListener(x: number, y: number, z: number, yaw: number): void {
    this.listener.x = x; this.listener.y = y; this.listener.z = z; this.listener.yaw = yaw;
  }

  setUnderwater(on: boolean): void {
    if (!this.ctx) return;
    this.lowpass.frequency.setTargetAtTime(on ? 700 : 20000, this.ctx.currentTime, 0.1);
  }

  private spatial(x?: number, y?: number, z?: number, range = 24): { gain: number; pan: number } {
    if (x === undefined || y === undefined || z === undefined) return { gain: 1, pan: 0 };
    const dx = x - this.listener.x, dy = y - this.listener.y, dz = z - this.listener.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > range) return { gain: 0, pan: 0 };
    const gain = Math.max(0, 1 - dist / range) ** 1.3;
    const yaw = this.listener.yaw;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const pan = dist > 0.5 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0;
    return { gain, pan };
  }

  setCave(c: number): void {
    this.cave = c;
    if (this.ctx && this.roomGain) this.roomGain.gain.setTargetAtTime(this.soundPhysics ? 0.12 + c * 0.55 : 0, this.ctx.currentTime, 0.4);
  }

  private out(gain: number, pan: number, bus?: AudioNode): AudioNode {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const occ = this.soundPhysics && !bus ? this.curOcc : 0;
    g.gain.value = gain * Math.pow(0.78, occ);
    let tail: AudioNode = g;
    if (occ > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.max(350, 9000 * Math.pow(0.45, occ));
      g.connect(lp);
      tail = lp;
    }
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      tail.connect(p).connect(bus ?? this.sfx);
    } else tail.connect(bus ?? this.sfx);
    if (this.soundPhysics && !bus && this.room) {
      const send = ctx.createGain();
      send.gain.value = Math.min(1, 0.5 + occ * 0.15);
      tail.connect(send).connect(this.room);
    }
    return g;
  }

  private env(g: GainNode, t: number, e: Env): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, e.v), t + e.a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + e.a + e.d);
  }

  private noiseHit(dest: AudioNode, t: number, f: number, q: number, type: BiquadFilterType, e: Env, rate = 1): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const flt = ctx.createBiquadFilter();
    flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, e);
    src.connect(flt).connect(g).connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + e.a + e.d + 0.05);
  }

  private tone(dest: AudioNode, t: number, f: number, type: OscillatorType, e: Env, slideTo?: number, vib?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + e.a + e.d);
    if (vib) {
      const l = ctx.createOscillator(); const lg = ctx.createGain();
      l.frequency.value = vib; lg.gain.value = f * 0.06;
      l.connect(lg).connect(o.frequency);
      l.start(t); l.stop(t + e.a + e.d + 0.05);
    }
    const g = ctx.createGain();
    this.env(g, t, e);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + e.a + e.d + 0.05);
  }

  private discs = new Map<string, { gain: GainNode; x: number; y: number; z: number; end: number; srcs: OscillatorNode[] }>();

  private startDisc(n: number, x: number, y: number, z: number): void {
    const ctx = this.ctx!;
    const k = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    this.stopDisc(k);
    const d = DISCS[n];
    if (!d) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.musicBus);
    gain.connect(this.reverb);
    const { notes, length } = arrange(d);
    const t0 = ctx.currentTime + 0.15, srcs: OscillatorNode[] = [];
    for (const nt of notes) {
      const vc = DISC_VOICE[nt.voice] ?? DISC_VOICE.pluck;
      const f = 440 * Math.pow(2, (nt.midi + 12 * (vc.oct ?? 0) - 69) / 12);
      const o = ctx.createOscillator(); o.type = vc.type; o.frequency.value = f;
      const g = ctx.createGain(), t = t0 + nt.t, len = Math.max(vc.d * 0.5, Math.min(vc.d * 2, nt.len));
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vc.v * nt.vel), t + vc.a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + vc.a + len);
      o.connect(g).connect(gain);
      o.start(t); o.stop(t + vc.a + len + 0.05);
      srcs.push(o);
    }
    this.discs.set(k, { gain, x, y, z, end: t0 + length, srcs });
    this.musicT = 0;
    this.updateDiscs();
  }

  private stopDisc(k: string): void {
    const d = this.discs.get(k);
    if (!d) return;
    this.discs.delete(k);
    const t = this.ctx!.currentTime;
    d.gain.gain.setTargetAtTime(0, t, 0.05);
    for (const o of d.srcs) { try { o.stop(t + 0.3); } catch { /* already stopped */ } }
    setTimeout(() => d.gain.disconnect(), 600);
  }

  updateDiscs(): void {
    const ctx = this.ctx;
    if (!ctx || !this.discs.size) return;
    for (const [k, d] of this.discs) {
      if (ctx.currentTime > d.end) { this.discs.delete(k); setTimeout(() => d.gain.disconnect(), 200); continue; }
      const dist = Math.hypot(d.x - this.listener.x, d.y - this.listener.y, d.z - this.listener.z);
      const g = Math.max(0, 1 - dist / 64) ** 1.4 * 1.6;
      d.gain.gain.setTargetAtTime(g, ctx.currentTime, 0.1);
      if (g > 0.05) this.musicT = 0;
    }
  }

  private note(dest: AudioNode, t: number, inst: string, pitch: number): void {
    if (NOTE_MOB[inst]) {
      if (inst === 'creeper') { this.noiseHit(dest, t, 1600, 0.8, 'highpass', { a: 0.15, d: 0.9, v: 0.3 }); return; }
      if (inst === 'dragon') { this.tone(dest, t, 70, 'sawtooth', { a: 0.08, d: 1.4, v: 0.18 }, 45); this.noiseHit(dest, t, 300, 0.7, 'lowpass', { a: 0.1, d: 1.2, v: 0.4 }, 0.5); return; }
      const v = MOB_VOICE[NOTE_MOB[inst]];
      if (v?.kind === 'rattle') { for (let i = 0; i < 4; i++) this.noiseHit(dest, t + i * 0.05, inst === 'wither_skeleton' ? 1400 : 2400, 4, 'bandpass', { a: 0.002, d: 0.04, v: 0.3 }); return; }
      this.tone(dest, t, (v?.base || 100) * (inst === 'piglin' ? 1.6 : 1), 'sawtooth', { a: 0.05, d: 0.6, v: 0.14 }, (v?.base || 100) * 0.8);
      return;
    }
    const nv = NOTE_VOICE[inst] ?? NOTE_VOICE.harp;
    if (nv.type === 'noise') {
      this.noiseHit(dest, t, nv.f * (inst === 'basedrum' ? 1 : pitch), nv.q ?? 1, inst === 'hat' ? 'highpass' : inst === 'basedrum' ? 'lowpass' : 'bandpass', { a: 0.002, d: nv.d, v: nv.v }, pitch);
      if (inst === 'basedrum') this.tone(dest, t, 110 * pitch, 'sine', { a: 0.002, d: 0.22, v: 0.5 }, 45 * pitch);
      return;
    }
    const f = nv.f * pitch;
    this.tone(dest, t, f, nv.type, { a: inst === 'flute' ? 0.04 : 0.003, d: nv.d, v: nv.v }, undefined, inst === 'flute' ? 5 : undefined);
    if (inst === 'bell' || inst === 'chime') { this.tone(dest, t, f * 2.76, 'sine', { a: 0.002, d: nv.d * 0.6, v: nv.v * 0.35 }); this.tone(dest, t, f * 5.4, 'sine', { a: 0.002, d: nv.d * 0.3, v: nv.v * 0.15 }); }
    if (inst === 'pling') this.tone(dest, t, f * 2, 'sine', { a: 0.002, d: nv.d * 0.7, v: nv.v * 0.5 });
    if (inst === 'xylophone') this.tone(dest, t, f * 3.9, 'sine', { a: 0.001, d: 0.12, v: nv.v * 0.3 });
  }

  play(name: string, x?: number, y?: number, z?: number, vol = 1, pitch = 1): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volumes.muted) return;
    if (name.startsWith('disc.') && x !== undefined && y !== undefined && z !== undefined) {
      const sub = name.slice(5);
      if (sub === 'stop') this.stopDisc(`${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`);
      else this.startDisc(Number(sub) | 0, x, y, z);
      return;
    }
    const { gain, pan } = this.spatial(x, y, z, name.startsWith('note.') ? 48 : name.startsWith('mob.') || name === 'thunder' ? 40 : 24);
    if (gain <= 0.01) return;
    this.curOcc = this.soundPhysics && this.occlusion && x !== undefined && y !== undefined && z !== undefined && name !== 'thunder' ? Math.min(4, this.occlusion(x, y, z)) : 0;
    const t = ctx.currentTime + 0.005;
    const [cat, sub] = name.split('.');
    const packKey = cat === 'dig' ? `break.${sub}` : name;
    const pb = this.packBuffers.get(packKey);
    const creature = cat === 'mob' || cat === 'enderman' || cat === 'shulker';
    if (!pb && creature && this.packLazy.has(packKey)) { this.decodeLater(packKey, name, x, y, z, vol, pitch); return; }
    if (pb && (cat === 'break' || cat === 'place' || cat === 'step' || cat === 'dig' || cat === 'item' || cat === 'player' || cat === 'note' || creature)) {
      const s = ctx.createBufferSource();
      s.buffer = pb[Math.floor(Math.random() * pb.length)];
      s.playbackRate.value = cat === 'note' ? pitch : pitch * (0.9 + Math.random() * 0.2) * (cat === 'dig' ? 1.3 : 1);
      s.connect(this.out(gain * vol * (cat === 'step' ? 0.35 : cat === 'dig' ? 0.4 : 0.9), pan));
      s.start(t);
      return;
    }
    const dest = this.out(gain * vol, pan);
    const rnd = () => 0.9 + Math.random() * 0.2;
    switch (cat) {
      case 'break': case 'place': case 'dig': case 'step': {
        const m = MATERIAL[sub] ?? MATERIAL.stone;
        const v = cat === 'step' ? 0.13 : cat === 'dig' ? 0.22 : cat === 'place' ? 0.4 : 0.55;
        const dur = m.dur * (cat === 'step' ? 0.6 : cat === 'break' ? 1.3 : 0.8);
        this.noiseHit(dest, t, m.f * rnd() * pitch * (cat === 'place' ? 0.8 : 1), m.q, m.type, { a: 0.004, d: dur, v });
        if (cat === 'break') this.noiseHit(dest, t + 0.03, m.f * 0.6 * rnd(), m.q, m.type, { a: 0.004, d: dur * 0.8, v: v * 0.6 });
        if (m.tone && cat !== 'step') this.tone(dest, t, m.tone * rnd(), sub === 'glass' ? 'triangle' : 'sine', { a: 0.002, d: dur * (sub === 'glass' ? 2 : 0.6), v: v * 0.5 }, sub === 'glass' ? m.tone * 0.7 : undefined);
        if (sub === 'glass' && cat === 'break') for (let i = 0; i < 4; i++) this.tone(dest, t + 0.02 * i, 3000 + Math.random() * 2500, 'sine', { a: 0.001, d: 0.15, v: 0.08 });
        break;
      }
      case 'player':
        if (sub === 'hurt') { this.noiseHit(dest, t, 400, 1, 'lowpass', { a: 0.005, d: 0.15, v: 0.5 }); this.tone(dest, t, 220, 'square', { a: 0.005, d: 0.12, v: 0.12 }, 120); }
        else if (sub === 'levelup') [523, 659, 784, 1047].forEach((f, i) => this.tone(dest, t + i * 0.09, f, 'triangle', { a: 0.01, d: 0.4, v: 0.18 }));
        else if (sub === 'xp') this.tone(dest, t, 1400 + Math.random() * 600, 'sine', { a: 0.003, d: 0.12, v: 0.12 });
        else if (sub === 'burp') { this.tone(dest, t, 160, 'sawtooth', { a: 0.02, d: 0.25, v: 0.12 }, 90, 22); }
        else if (sub === 'eat') this.noiseHit(dest, t, 1800 * rnd(), 1.5, 'bandpass', { a: 0.003, d: 0.08, v: 0.3 });
        else if (sub === 'fall') this.noiseHit(dest, t, 250, 0.8, 'lowpass', { a: 0.003, d: 0.2, v: 0.5 });
        else if (sub === 'sweep') this.noiseHit(dest, t, 2200, 0.7, 'bandpass', { a: 0.02, d: 0.22, v: 0.35 }, 0.6);
        break;
      case 'item':
        if (sub === 'pickup') this.tone(dest, t, 700 * rnd(), 'sine', { a: 0.002, d: 0.08, v: 0.22 }, 1400);
        else if (sub === 'book_page') { this.noiseHit(dest, t, 3200 * rnd(), 1.2, 'bandpass', { a: 0.01, d: 0.12, v: 0.22 }, 1.6); this.noiseHit(dest, t + 0.05, 2200, 1, 'highpass', { a: 0.005, d: 0.06, v: 0.1 }); }
        else if (sub === 'book_put') { this.noiseHit(dest, t, 500, 1.5, 'lowpass', { a: 0.003, d: 0.12, v: 0.45 }, 0.8); this.noiseHit(dest, t + 0.03, 2600, 1, 'bandpass', { a: 0.01, d: 0.1, v: 0.12 }); }
        break;
      case 'ui':
        if (sub === 'click') this.tone(dest, t, 900, 'square', { a: 0.001, d: 0.04, v: 0.06 });
        else if (sub === 'craft') { this.noiseHit(dest, t, 2500, 0.8, 'bandpass', { a: 0.01, d: 0.12, v: 0.2 }); this.tone(dest, t + 0.06, 880, 'triangle', { a: 0.005, d: 0.2, v: 0.12 }); }
        else if (sub === 'open') this.tone(dest, t, 440, 'triangle', { a: 0.005, d: 0.1, v: 0.08 }, 660);
        else if (sub === 'error') this.tone(dest, t, 180, 'square', { a: 0.005, d: 0.15, v: 0.08 });
        break;
      case 'note': this.note(dest, t, sub, pitch); break;
      case 'chest': this.noiseHit(dest, t, 300, 3, 'bandpass', { a: 0.02, d: 0.35, v: 0.4 }); this.tone(dest, t, 110, 'triangle', { a: 0.01, d: 0.3, v: 0.15 }, 80); break;
      case 'sculk':
        if (sub === 'shriek') { this.tone(dest, t, 520, 'sawtooth', { a: 0.25, d: 3.6, v: 0.09 }, 880); this.tone(dest, t + 0.1, 780, 'square', { a: 0.4, d: 3.2, v: 0.03 }, 1240); this.noiseHit(dest, t, 1800, 3, 'bandpass', { a: 0.3, d: 3.2, v: 0.12 }); }
        else { this.noiseHit(dest, t, 2600, 8, 'bandpass', { a: 0.002, d: 0.05, v: 0.35 }); this.noiseHit(dest, t + 0.07, 2200, 8, 'bandpass', { a: 0.002, d: 0.05, v: 0.25 }); }
        break;
      case 'dripleaf': this.noiseHit(dest, t, 380, 3, 'lowpass', { a: 0.01, d: 0.25, v: 0.35 }); break;
      case 'door': case 'gate': this.noiseHit(dest, t, sub === 'open' ? 500 : 350, 4, 'bandpass', { a: 0.01, d: 0.22, v: 0.4 }); this.tone(dest, t, sub === 'open' ? 260 : 200, 'sawtooth', { a: 0.01, d: 0.18, v: 0.06 }, sub === 'open' ? 320 : 150); break;
      case 'lever': case 'button': case 'plate': case 'click': {
        const on = sub === 'on' || cat === 'click';
        const f = cat === 'plate' ? 700 : cat === 'lever' ? 1500 : 1900;
        this.noiseHit(dest, t, f * (on ? 1.15 : 0.85) * rnd(), 6, 'bandpass', { a: 0.001, d: 0.05, v: 0.35 });
        this.tone(dest, t, (on ? 600 : 480) * rnd(), 'square', { a: 0.001, d: 0.03, v: 0.06 });
        break;
      }
      case 'piston': this.noiseHit(dest, t, sub === 'out' ? 520 : 420, 2, 'bandpass', { a: 0.005, d: 0.22, v: 0.45 }, sub === 'out' ? 1.4 : 0.7); this.tone(dest, t, sub === 'out' ? 140 : 120, 'sawtooth', { a: 0.005, d: 0.15, v: 0.08 }, sub === 'out' ? 180 : 90); break;
      case 'crossbow': this.noiseHit(dest, t, sub === 'load' ? 1800 : 1200, 3, 'bandpass', { a: 0.002, d: sub === 'load' ? 0.12 : 0.18, v: 0.5 }, sub === 'load' ? 1.6 : 0.9); break;
      case 'spear': this.noiseHit(dest, t, sub === 'hit' ? 900 : 2400, 2, 'bandpass', { a: 0.002, d: sub === 'hit' ? 0.16 : 0.08, v: 0.6 }, 0.8); break;
      case 'mace': this.noiseHit(dest, t, 300, 0.7, 'lowpass', { a: 0.003, d: 0.45, v: 1 }, 0.4); this.tone(dest, t, 90, 'sine', { a: 0.003, d: 0.3, v: 0.4 }, 40); break;
      case 'tnt': this.noiseHit(dest, t, 3500, 1, 'highpass', { a: 0.02, d: 0.9, v: 0.3 }, 0.8); break;
      case 'portal': this.tone(dest, t, sub === 'travel' ? 70 : 110, 'sine', { a: 0.3, d: sub === 'travel' ? 2.2 : 1.2, v: 0.35 }, sub === 'travel' ? 220 : 60, 5); this.noiseHit(dest, t, 500, 0.6, 'lowpass', { a: 0.4, d: 1.5, v: 0.25 }, 0.6); break;
      case 'shield': this.noiseHit(dest, t, sub === 'break' ? 700 : 1100, 2, 'bandpass', { a: 0.002, d: sub === 'break' ? 0.35 : 0.14, v: 0.6 }, 0.7); this.tone(dest, t, sub === 'break' ? 160 : 240, 'triangle', { a: 0.002, d: 0.12, v: 0.2 }, 120); break;
      case 'wind': if (sub === 'burst') { this.noiseHit(dest, t, 700, 0.8, 'bandpass', { a: 0.004, d: 0.55, v: 0.7 }, 0.6); this.noiseHit(dest, t + 0.03, 2600, 1, 'highpass', { a: 0.01, d: 0.4, v: 0.25 }, 1.3); this.tone(dest, t, 180, 'sine', { a: 0.003, d: 0.25, v: 0.25 }, 70); } else this.noiseHit(dest, t, 1600, 1.5, 'bandpass', { a: 0.01, d: 0.22, v: 0.35 }, 1.6); break;
      case 'pearl': if (sub === 'land') { this.tone(dest, t, 300, 'sine', { a: 0.01, d: 0.5, v: 0.35 }, 900, 3); this.noiseHit(dest, t, 1500, 1, 'bandpass', { a: 0.01, d: 0.3, v: 0.2 }); } else this.noiseHit(dest, t, 2200, 2, 'bandpass', { a: 0.004, d: 0.12, v: 0.35 }, 1.4); break;
      case 'enderman': this.tone(dest, t, sub === 'scream' ? 520 : sub === 'teleport' ? 260 : 140, 'sawtooth', { a: 0.02, d: sub === 'scream' ? 0.9 : 0.45, v: sub === 'scream' ? 0.22 : 0.14 }, sub === 'scream' ? 380 : sub === 'teleport' ? 820 : 90, 6); break;
      case 'sign': this.noiseHit(dest, t, sub === 'glow' ? 2600 : 900, 1.4, 'bandpass', { a: 0.005, d: 0.18, v: 0.35 }, sub === 'glow' ? 1.5 : 0.8); if (sub === 'glow') this.tone(dest, t, 1200, 'sine', { a: 0.01, d: 0.3, v: 0.08 }, 1800); break;
      case 'bubble': this.tone(dest, t, 600 + Math.random() * 500, 'sine', { a: 0.005, d: 0.08, v: 0.12 }, 1400); break;
      case 'bell': for (const [f, v] of [[784, 0.3], [1568, 0.12], [2350, 0.06]] as const) this.tone(dest, t, f, 'sine', { a: 0.002, d: 2.4, v }, f * 0.998); break;
      case 'composter': this.noiseHit(dest, t, sub === 'empty' ? 500 : 900, 1.5, 'bandpass', { a: 0.01, d: sub === 'fill_success' ? 0.35 : 0.2, v: 0.35 }); break;
      case 'fire': this.noiseHit(dest, t, 2500, 2, 'bandpass', { a: 0.002, d: 0.25, v: 0.35 }, 1.3); break;
      case 'anchor':
        if (sub === 'charge') { this.tone(dest, t, 180, 'sawtooth', { a: 0.02, d: 0.5, v: 0.16 }, 420, 8); this.noiseHit(dest, t, 900, 2, 'bandpass', { a: 0.02, d: 0.4, v: 0.2 }); }
        else { this.tone(dest, t, 220, 'sine', { a: 0.05, d: 1.2, v: 0.25 }, 330, 4); this.tone(dest, t + 0.1, 440, 'triangle', { a: 0.05, d: 0.9, v: 0.08 }); }
        break;
      case 'frame':
        if (sub === 'rotate') this.noiseHit(dest, t, 1600 * rnd(), 5, 'bandpass', { a: 0.002, d: 0.07, v: 0.3 });
        else if (sub === 'add' || sub === 'remove') { this.noiseHit(dest, t, (sub === 'add' ? 1100 : 900) * rnd(), 3, 'bandpass', { a: 0.003, d: 0.12, v: 0.35 }); this.tone(dest, t, sub === 'add' ? 520 : 420, 'triangle', { a: 0.003, d: 0.08, v: 0.08 }); }
        else { const m = MATERIAL.wood ?? MATERIAL.stone; this.noiseHit(dest, t, m.f * rnd() * (sub === 'break' ? 1 : 0.8), m.q, m.type, { a: 0.004, d: m.dur, v: sub === 'break' ? 0.5 : 0.4 }); }
        break;
      case 'lodestone': this.tone(dest, t, 660, 'sine', { a: 0.005, d: 0.6, v: 0.2 }, 990); this.noiseHit(dest, t, 3000, 4, 'bandpass', { a: 0.002, d: 0.1, v: 0.15 }); break;
      case 'explode': {
        this.noiseHit(dest, t, 900, 0.5, 'lowpass', { a: 0.003, d: 0.5, v: 1 }, 0.3);
        this.noiseHit(dest, t + 0.02, 160, 0.5, 'lowpass', { a: 0.01, d: 1.8, v: 0.9 }, 0.5);
        break;
      }
      case 'redstone': this.noiseHit(dest, t, 4000, 1, 'highpass', { a: 0.01, d: 0.35, v: 0.25 }, 0.4); break;
      case 'bucket': this.noiseHit(dest, t, sub === 'empty' ? 900 : 600, 1, 'lowpass', { a: 0.01, d: 0.4, v: 0.4 }); break;
      case 'tide': if (sub === 'soak') this.noiseHit(dest, t, 500, 1, 'lowpass', { a: 0.05, d: 0.6, v: 0.35 }); else for (let i = 0; i < (sub === 'hatch' ? 3 : 1); i++) this.noiseHit(dest, t + i * 0.08, 2200 * rnd(), 5, 'bandpass', { a: 0.002, d: 0.05, v: 0.3 }); break;
      case 'tool': this.noiseHit(dest, t, 3000, 3, 'bandpass', { a: 0.002, d: 0.3, v: 0.5 }); this.tone(dest, t, 1800, 'square', { a: 0.002, d: 0.2, v: 0.08 }, 900); break;
      case 'arrow':
        if (sub === 'shoot') this.noiseHit(dest, t, 1800, 2, 'bandpass', { a: 0.005, d: 0.18, v: 0.25 }, 1.5);
        else this.noiseHit(dest, t, 700, 2, 'bandpass', { a: 0.002, d: 0.1, v: 0.3 });
        break;
      case 'splash': this.noiseHit(dest, t, 1200, 0.6, 'lowpass', { a: 0.01, d: 0.5, v: 0.5 }); break;
      case 'swim': this.noiseHit(dest, t, 800, 0.6, 'lowpass', { a: 0.03, d: 0.3, v: 0.15 }); break;
      case 'thunder': {
        this.noiseHit(dest, t, 180, 0.5, 'lowpass', { a: 0.05, d: 3.5, v: 0.9 }, 0.5);
        this.noiseHit(dest, t + 0.3, 90, 0.5, 'lowpass', { a: 0.2, d: 4, v: 0.7 }, 0.4);
        break;
      }
      case 'mob': {
        const voice = MOB_VOICE[sub];
        if (!voice) break;
        const kind = name.split('.')[2], mob = sub;
        if (kind === 'sway' || (kind === 'step' && mob === 'gnarlwatch')) { this.noiseHit(dest, t, 260, 4, 'bandpass', { a: 0.02, d: kind === 'sway' ? 0.6 : 0.2, v: 0.4 }, 0.7); this.tone(dest, t, 120, 'sawtooth', { a: 0.05, d: 0.5, v: 0.08 }, 80, 6); break; }
        if (kind === 'shoot' && mob === 'blightking') { this.noiseHit(dest, t, 500, 1, 'lowpass', { a: 0.005, d: 0.4, v: 0.5 }, 0.5); this.tone(dest, t, 180, 'square', { a: 0.005, d: 0.3, v: 0.1 }, 60); break; }
        if ((kind === 'spawn' && mob === 'blightking') || kind === 'break') { this.noiseHit(dest, t, 300, 0.7, 'lowpass', { a: 0.01, d: kind === 'break' ? 0.5 : 2.4, v: 0.7 }, 0.4); this.tone(dest, t, 60, 'sawtooth', { a: 0.2, d: kind === 'break' ? 0.4 : 2.2, v: 0.25 }, 35, 3); break; }
        if (kind === 'armor') { this.noiseHit(dest, t, 3000, 3, 'bandpass', { a: 0.002, d: 0.12, v: 0.3 }, 1.4); break; }
        if (kind === 'eat' || kind === 'harness' || kind === 'unharness' || kind === 'ride' || kind === 'hatch' || kind === 'grow') { for (let i = 0; i < 3; i++) this.tone(dest, t + i * 0.08, (mob === 'driftling' ? 900 : 420) * (1 + i * 0.2), 'sine', { a: 0.01, d: 0.18, v: 0.12 }, 0); if (kind !== 'eat') this.noiseHit(dest, t, 1400, 2, 'bandpass', { a: 0.01, d: 0.2, v: 0.2 }); break; }
        if (kind === 'heartbeat') { for (let i = 0; i < 2; i++) this.tone(dest, t + i * 0.22, 52, 'sine', { a: 0.01, d: 0.18, v: 0.5 - i * 0.15 }, 38); break; }
        if (kind.startsWith('nearby_') || kind === 'listening_angry') { const n = kind === 'nearby_close' ? 1 : kind === 'nearby_closer' ? 2 : 3; for (let i = 0; i < n; i++) this.tone(dest, t + i * 0.35, 58 - i * 4, 'sawtooth', { a: 0.15, d: 0.9, v: 0.12 + n * 0.04 }, 44, 3); this.noiseHit(dest, t, 160, 1, 'lowpass', { a: 0.2, d: 1.4, v: 0.25 + n * 0.08 }, 0.5); break; }
        if (kind === 'tendril_clicks') { for (let i = 0; i < 4; i++) this.noiseHit(dest, t + i * 0.05, 2200, 4, 'bandpass', { a: 0.002, d: 0.03, v: 0.25 }, 1.2); break; }
        if (kind === 'listening' || kind === 'emerge') { this.tone(dest, t, kind === 'emerge' ? 46 : 70, 'sawtooth', { a: 0.3, d: kind === 'emerge' ? 3 : 1.2, v: 0.22 }, 40, 3); this.noiseHit(dest, t, 220, 1, 'lowpass', { a: 0.4, d: kind === 'emerge' ? 3.2 : 1, v: 0.35 }); break; }
        if (kind === 'sonic_charge') { this.tone(dest, t, 90, 'sawtooth', { a: 1.2, d: 0.6, v: 0.2 }, 480, 4); this.noiseHit(dest, t, 1800, 2, 'bandpass', { a: 1.4, d: 0.3, v: 0.2 }, 1.5); break; }
        if (kind === 'sonic_boom') { this.tone(dest, t, 140, 'square', { a: 0.005, d: 0.9, v: 0.35 }, 35); this.noiseHit(dest, t, 700, 0.7, 'lowpass', { a: 0.005, d: 1.2, v: 0.7 }, 0.4); this.tone(dest, t, 1900, 'sine', { a: 0.005, d: 0.5, v: 0.12 }, 600); break; }
        if (kind === 'attack') { this.noiseHit(dest, t, 260, 1, 'lowpass', { a: 0.003, d: 0.3, v: 0.7 }, 0.6); break; }
        if (kind === 'scrape' || kind === 'wax') { this.noiseHit(dest, t, kind === 'wax' ? 2400 : 3400, 3, 'bandpass', { a: 0.02, d: 0.4, v: 0.3 }, 1.3); break; }
        if (kind === 'statue' || kind === 'spawn') { for (let i = 0; i < 3; i++) this.tone(dest, t + i * 0.09, (kind === 'statue' ? 900 : 700) * (1 + (kind === 'statue' ? -i : i) * 0.25), 'triangle', { a: 0.004, d: 0.25, v: 0.12 }, 0); this.noiseHit(dest, t, 1500, 4, 'bandpass', { a: 0.002, d: 0.2, v: 0.2 }); break; }
        if (kind === 'fuse') { this.noiseHit(dest, t, 3800, 0.8, 'highpass', { a: 0.15, d: 1.3, v: 0.3 }, 0.8); break; }
        if (kind === 'charge') { this.tone(dest, t, voice.base * 1.5, 'sawtooth', { a: 0.3, d: 1.6, v: 0.12 }, voice.base * 4, 6); break; }
        if (kind === 'zap') { this.noiseHit(dest, t, 2600, 3, 'bandpass', { a: 0.005, d: 0.3, v: 0.4 }); this.tone(dest, t, 880, 'square', { a: 0.005, d: 0.2, v: 0.12 }, 220); break; }
        if (kind === 'curse') { this.tone(dest, t, 96, 'sine', { a: 0.4, d: 2.2, v: 0.3 }, 60, 3); this.tone(dest, t + 0.2, 144, 'triangle', { a: 0.5, d: 1.8, v: 0.14 }, 90, 5); break; }
        if (kind === 'croak') { for (let i = 0; i < 2; i++) this.tone(dest, t + i * 0.22, voice.base * (1 - i * 0.12), 'square', { a: 0.02, d: 0.16, v: 0.16 }, voice.base * 0.7, 28); break; }
        if (kind === 'squirt' || kind === 'flop' || kind === 'dash' || kind === 'puff') { this.noiseHit(dest, t, kind === 'puff' ? 500 : 900, 1.4, 'bandpass', { a: 0.01, d: kind === 'flop' ? 0.08 : 0.3, v: kind === 'flop' ? 0.12 : 0.25 }); break; }
        if (kind === 'sting' || kind === 'spit' || kind === 'sneeze' || kind === 'sniff') { this.noiseHit(dest, t, kind === 'sting' ? 2600 : kind === 'sniff' ? 1400 : 1000, 2, 'bandpass', { a: 0.004, d: kind === 'sniff' ? 0.4 : 0.14, v: 0.32 }, kind === 'sneeze' ? 0.6 : 1.2); if (kind === 'sneeze') this.tone(dest, t + 0.08, voice.base * 2, 'square', { a: 0.005, d: 0.1, v: 0.1 }, voice.base); break; }
        if (kind === 'ram' || kind === 'horn_break' || kind === 'dash' || kind === 'armor_hit' || kind === 'armor_break' || kind === 'roll' || kind === 'scute') { this.noiseHit(dest, t, kind === 'scute' || kind === 'roll' ? 1800 : 420, 1.4, kind === 'dash' ? 'bandpass' : 'lowpass', { a: 0.003, d: kind === 'armor_break' || kind === 'horn_break' ? 0.4 : 0.2, v: 0.5 }, 0.8); if (kind === 'armor_break' || kind === 'horn_break') this.tone(dest, t, 300, 'triangle', { a: 0.002, d: 0.2, v: 0.15 }, 120); break; }
        if (kind === 'dig' || kind === 'lay') { this.noiseHit(dest, t, kind === 'lay' ? 300 : 600, 1, 'lowpass', { a: 0.02, d: 0.35, v: 0.35 }); break; }
        if (kind === 'take_none' || kind === 'give_none') { this.tone(dest, t, kind === 'take_none' ? 760 : 620, 'sine', { a: 0.004, d: 0.16, v: 0.08 }, 420); break; }
        if (kind === 'collect' || kind === 'give' || kind === 'take') { for (let i = 0; i < 3; i++) this.tone(dest, t + i * 0.06, (kind === 'take' ? 1200 : 1600) * (1 + i * (kind === 'give' ? -0.12 : 0.15)), 'sine', { a: 0.004, d: 0.12, v: 0.1 }, 2000); break; }
        if (kind === 'roar') { this.tone(dest, t, voice.base * rnd(), 'sawtooth', { a: 0.08, d: 1.4, v: 0.3 }, voice.base * 0.6, 40); this.noiseHit(dest, t, 260, 1, 'lowpass', { a: 0.05, d: 1.2, v: 0.4 }); break; }
        if (kind === 'cast' || kind === 'summon') { this.tone(dest, t, kind === 'summon' ? 330 : 440, 'triangle', { a: 0.15, d: 0.9, v: 0.12 }, kind === 'summon' ? 660 : 880, 8); this.noiseHit(dest, t, 3000, 2, 'bandpass', { a: 0.2, d: 0.6, v: 0.1 }); break; }
        if (kind === 'fangs') { this.noiseHit(dest, t, 1200, 3, 'bandpass', { a: 0.002, d: 0.12, v: 0.4 }); this.noiseHit(dest, t + 0.1, 800, 3, 'bandpass', { a: 0.002, d: 0.1, v: 0.35 }); break; }
        if (kind === 'throw' || kind === 'drink') { this.noiseHit(dest, t, kind === 'drink' ? 700 : 1600, 2, 'bandpass', { a: 0.01, d: kind === 'drink' ? 0.5 : 0.15, v: 0.3 }); break; }
        const p = kind === 'hurt' ? 1.25 : kind === 'death' ? 0.8 : 1;
        const len = kind === 'death' ? 0.7 : 0.35;
        switch (voice.kind) {
          case 'bleat': this.tone(dest, t, voice.base * p * rnd(), 'sawtooth', { a: 0.03, d: len, v: 0.14 }, voice.base * 0.85 * p, 9); break;
          case 'grunt': this.tone(dest, t, voice.base * p * rnd(), 'sawtooth', { a: 0.02, d: len * 0.7, v: 0.2 }, voice.base * 0.7, 30); this.noiseHit(dest, t, 500, 1, 'lowpass', { a: 0.01, d: 0.15, v: 0.15 }); break;
          case 'cluck': for (let i = 0; i < (kind === 'death' ? 4 : 2); i++) this.tone(dest, t + i * 0.09, voice.base * p * rnd(), 'square', { a: 0.003, d: 0.05, v: 0.08 }, voice.base * 0.6); break;
          case 'groan': this.tone(dest, t, voice.base * p * rnd(), 'sawtooth', { a: 0.12, d: len * 2, v: 0.18 }, voice.base * 0.75, 4); this.noiseHit(dest, t, 300, 2, 'bandpass', { a: 0.1, d: len * 1.5, v: 0.1 }); break;
          case 'rattle': for (let i = 0; i < 6; i++) this.noiseHit(dest, t + i * 0.035, 2500 * rnd(), 6, 'bandpass', { a: 0.001, d: 0.03, v: 0.25 }); break;
          case 'hiss': this.noiseHit(dest, t, 4500 * p, 1, 'highpass', { a: 0.05, d: len, v: 0.2 }); break;
          case 'hum': this.hum(dest, t, voice.base * p * rnd(), len, kind === 'hurt' ? -1 : 0); break;
          case 'wail': { const k2 = kind === 'shoot' ? 0.6 : kind === 'warn' ? 0.9 : 1.6; this.tone(dest, t, voice.base * p * rnd(), 'sine', { a: 0.15, d: k2, v: kind === 'shoot' ? 0.25 : 0.18 }, voice.base * 0.55 * p, 12); this.tone(dest, t + 0.05, voice.base * 1.5 * p, 'triangle', { a: 0.2, d: k2 * 0.8, v: 0.08 }, voice.base * 0.9, 6); if (kind === 'shoot') this.noiseHit(dest, t, 700, 1, 'lowpass', { a: 0.01, d: 0.35, v: 0.3 }); break; }
          case 'gust': { const d = kind === 'inhale' ? 0.9 : kind === 'death' ? 1.1 : kind === 'jump' ? 0.35 : 0.5; this.noiseHit(dest, t, voice.base * p * rnd() * (kind === 'inhale' ? 0.6 : 1), 1.2, 'bandpass', { a: kind === 'inhale' ? 0.6 : 0.04, d, v: kind === 'deflect' ? 0.4 : 0.28 }, kind === 'inhale' ? 0.7 : 1.4); if (kind === 'hurt' || kind === 'death' || kind === 'idle') this.tone(dest, t, 620 * p * rnd(), 'triangle', { a: 0.05, d: d * 0.8, v: 0.07 }, 380, 8); break; }
          case 'squelch': this.noiseHit(dest, t, 400 * rnd(), 2, 'lowpass', { a: 0.005, d: 0.18, v: 0.3 }); this.tone(dest, t, voice.base * p * rnd(), 'sine', { a: 0.005, d: 0.15, v: 0.18 }, voice.base * 0.5, 0); break;
          case 'breath': { const k2 = kind === 'shoot' ? 0.3 : kind === 'warn' ? 1.2 : 0.9; this.noiseHit(dest, t, kind === 'shoot' ? 900 : 380 * rnd(), 1, 'lowpass', { a: kind === 'shoot' ? 0.005 : 0.25, d: k2, v: kind === 'shoot' ? 0.3 : 0.18 }); if (kind !== 'shoot') this.tone(dest, t, voice.base * p * rnd(), 'sawtooth', { a: 0.2, d: k2 * 0.8, v: 0.05 }, voice.base * 0.7 * p, 18); break; }
          case 'chirp': for (let i = 0; i < 3; i++) this.tone(dest, t + i * 0.07, voice.base * p * rnd(), 'triangle', { a: 0.005, d: 0.06, v: 0.1 }, voice.base * 1.3); break;
        }
        break;
      }
      case 'horn': {
        const songs = ['ponder', 'sing', 'seek', 'feel', 'admire', 'call', 'yearn', 'dream'], i = Math.max(0, songs.indexOf(sub)), f = [196, 262, 233, 175, 294, 220, 165, 247][i];
        this.tone(dest, t, f, 'sawtooth', { a: 0.12, d: i >= 4 ? 2.8 : 2.2, v: 0.16 }, f * (i % 2 ? 1.12 : 0.93), i >= 4 ? 14 : 6);
        this.tone(dest, t + 0.06, f * 1.5, 'triangle', { a: 0.18, d: 1.8, v: 0.07 }, f * 1.42, 5);
        break;
      }
      case 'bottle': this.noiseHit(dest, t, 900, 2, 'bandpass', { a: 0.01, d: 0.3, v: 0.3 }); this.tone(dest, t, 500, 'sine', { a: 0.01, d: 0.25, v: 0.08 }, 950); break;
      case 'villager': this.hum(dest, t, 210 * rnd(), sub === 'yes' ? 0.28 : 0.4, sub === 'yes' ? 1 : 0); break;
      case 'raid':
        if (sub === 'horn') { for (const [f, d] of [[110, 3.2], [165, 2.6]] as const) this.tone(dest, t, f, 'sawtooth', { a: 0.4, d, v: 0.22 }, f * 0.94, 3); this.noiseHit(dest, t, 300, 1, 'lowpass', { a: 0.4, d: 2.4, v: 0.12 }); }
        else for (let i = 0; i < 4; i++) this.tone(dest, t + i * 0.16, [523, 659, 784, 1047][i], 'triangle', { a: 0.01, d: 0.5, v: 0.14 }, [523, 659, 784, 1047][i]);
        break;
      case 'omen': this.tone(dest, t, 220, 'sine', { a: 0.3, d: 1.8, v: 0.22 }, 110, 4); this.tone(dest, t + 0.2, 330, 'triangle', { a: 0.4, d: 1.4, v: 0.08 }, 165, 6); break;
      case 'brush': this.noiseHit(dest, t, sub.startsWith('sand') ? 3200 : 2200, 1.2, 'bandpass', { a: 0.03, d: sub.endsWith('done') ? 0.5 : 0.22, v: sub.endsWith('done') ? 0.4 : 0.22 }, 1.3); if (sub.endsWith('done')) this.tone(dest, t + 0.1, 880, 'sine', { a: 0.01, d: 0.25, v: 0.08 }, 1320); break;
      case 'pot':
        if (sub === 'shatter') { for (let i = 0; i < 5; i++) this.noiseHit(dest, t + i * 0.03, 2400 * rnd(), 4, 'bandpass', { a: 0.002, d: 0.12, v: 0.35 }); }
        else if (sub === 'insert') { this.noiseHit(dest, t, 1100, 2, 'bandpass', { a: 0.005, d: 0.15, v: 0.3 }); this.tone(dest, t, 420, 'triangle', { a: 0.005, d: 0.15, v: 0.08 }, 360); }
        else this.noiseHit(dest, t, 700 * rnd(), 3, 'bandpass', { a: 0.005, d: 0.1, v: 0.25 });
        break;
      case 'candle': this.noiseHit(dest, t, 1600, 1, 'highpass', { a: 0.01, d: 0.2, v: 0.15 }); break;
      case 'crafter':
        if (sub === 'craft') { this.noiseHit(dest, t, 900, 2, 'bandpass', { a: 0.004, d: 0.12, v: 0.35 }); this.noiseHit(dest, t + 0.08, 1400, 2, 'bandpass', { a: 0.004, d: 0.1, v: 0.3 }); this.tone(dest, t + 0.08, 660, 'triangle', { a: 0.004, d: 0.15, v: 0.08 }, 880); }
        else this.noiseHit(dest, t, 500, 2, 'bandpass', { a: 0.004, d: 0.1, v: 0.3 });
        break;
      case 'block':
        if (sub.startsWith('eyeblossom')) { for (let i = 0; i < 2; i++) this.tone(dest, t + i * 0.05, (sub.endsWith('open') ? 700 : 500) * (1 + i * 0.3), 'sine', { a: 0.005, d: 0.25, v: 0.05 }, 0); }
        else if (sub.startsWith('beacon')) { const up = !sub.endsWith('deactivate'); this.tone(dest, t, up ? 220 : 440, 'sine', { a: 0.4, d: 1.4, v: 0.12 }, up ? 440 : 220); this.tone(dest, t, up ? 330 : 660, 'triangle', { a: 0.5, d: 1.2, v: 0.06 }, up ? 660 : 330); }
        else if (sub.startsWith('dried_ghast')) this.noiseHit(dest, t, 700, 1, 'lowpass', { a: 0.02, d: 0.3, v: 0.25 });
        break;
      case 'amethyst': for (let i = 0; i < 3; i++) { const f = [1568, 2093, 2637][(i + Math.floor(Math.random() * 3)) % 3] * rnd(); this.tone(dest, t + i * 0.05, f, 'sine', { a: 0.003, d: 0.9, v: 0.06 }, f); } break;
      case 'spyglass': this.noiseHit(dest, t, 2600, 3, 'bandpass', { a: 0.01, d: 0.15, v: 0.15 }); this.tone(dest, t, 1200, 'sine', { a: 0.01, d: 0.12, v: 0.05 }, 1500); break;
      case 'loom': this.noiseHit(dest, t, 1300, 2, 'bandpass', { a: 0.01, d: 0.25, v: 0.3 }); this.noiseHit(dest, t + 0.12, 900, 2, 'bandpass', { a: 0.01, d: 0.2, v: 0.25 }); break;
    }
  }

  private hum(dest: AudioNode, t: number, f: number, len: number, bend: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * (bend > 0 ? 1.35 : bend < 0 ? 0.7 : 0.92), t + len);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.04);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(bp); bp.connect(g); g.connect(dest);
    o.start(t); o.stop(t + len + 0.05);
  }

  setRain(intensity: number, thunder: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (intensity > 0.02 && !this.rainNode) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 2800;
      const f2 = ctx.createBiquadFilter();
      f2.type = 'highpass'; f2.frequency.value = 300;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(f2).connect(g).connect(this.ambient);
      src.start();
      this.rainNode = { src, gain: g };
    }
    if (this.rainNode) {
      this.rainNode.gain.gain.setTargetAtTime(intensity * (thunder ? 0.22 : 0.16), ctx.currentTime, 0.5);
      if (intensity <= 0.02 && this.rainNode.gain.gain.value < 0.003) { this.rainNode.src.stop(); this.rainNode = null; }
    }
  }

  tickMusic(dt: number, night: boolean, underground: boolean): void {
    this.updateDiscs();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volumes.music <= 0 || this.volumes.muted) return;
    this.musicT += dt;
    if (this.musicT < this.nextMusic) return;
    this.musicT = 0;
    this.nextMusic = 70 + Math.random() * 150;
    const roots = night || underground ? [220, 196, 174.6] : [261.6, 293.7, 329.6];
    const root = roots[Math.floor(Math.random() * roots.length)];
    const scale = night || underground ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14];
    const t0 = ctx.currentTime + 0.1;
    const n = 10 + Math.floor(Math.random() * 10);
    let step = Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      step = Math.max(0, Math.min(scale.length - 1, step + Math.floor(Math.random() * 3) - 1));
      const f = root * Math.pow(2, scale[step] / 12) * (Math.random() < 0.15 ? 0.5 : 1);
      const t = t0 + i * (0.55 + Math.random() * 0.5);
      const g = ctx.createGain();
      g.connect(this.musicBus);
      g.connect(this.reverb);
      this.tone(g, t, f, 'sine', { a: 0.02, d: 2.2, v: 0.12 });
      this.tone(g, t, f * 2, 'triangle', { a: 0.01, d: 0.8, v: 0.03 });
      if (i % 4 === 0) this.tone(g, t, f / 2, 'sine', { a: 0.3, d: 3, v: 0.06 });
    }
  }

  private nether = new Map<string, { gain: GainNode; stop: () => void }>();
  private netherBiome: string | null = null;
  private netherT = 4;

  private netherLoop(biome: string): { gain: GainNode; stop: () => void } {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.ambient);
    const nodes: AudioScheduledSourceNode[] = [];
    const noise = (type: BiquadFilterType, f: number, q: number, v: number, lfo = 0, depth = 0) => {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = v;
      src.connect(flt).connect(g).connect(gain);
      if (lfo) { const o = ctx.createOscillator(); o.frequency.value = lfo; const d = ctx.createGain(); d.gain.value = depth; o.connect(d).connect(flt.frequency); o.start(); nodes.push(o); }
      src.start(); nodes.push(src);
    };
    const drone = (f: number, v: number, type: OscillatorType = 'sine', wob = 0) => {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = v;
      if (wob) { const l = ctx.createOscillator(); l.frequency.value = wob; const d = ctx.createGain(); d.gain.value = v * 0.6; l.connect(d).connect(g.gain); l.start(); nodes.push(l); }
      o.connect(g).connect(gain); o.start(); nodes.push(o);
    };
    switch (biome) {
      case 'crimson_forest': noise('lowpass', 180, 0.7, 0.5); drone(49, 0.08, 'sine', 0.07); drone(73.5, 0.03, 'triangle', 0.11); break;
      case 'warped_forest': noise('bandpass', 1100, 1.2, 0.12, 0.05, 500); noise('lowpass', 140, 0.7, 0.3); drone(82.4, 0.05, 'sine', 0.05); drone(123.5, 0.02, 'sine', 0.09); break;
      case 'soul_sand_valley': noise('bandpass', 420, 2.2, 0.35, 0.08, 260); drone(98, 0.04, 'sine', 0.06); drone(146.8, 0.025, 'triangle', 0.04); break;
      case 'basalt_deltas': noise('lowpass', 240, 0.8, 0.55); noise('highpass', 3000, 0.5, 0.025); drone(41.2, 0.07, 'sine', 0.05); break;
      default: noise('lowpass', 130, 0.7, 0.55); drone(55, 0.07, 'sine', 0.04); drone(82.4, 0.02, 'sawtooth', 0.03);
    }
    return { gain, stop: () => { for (const n of nodes) try { n.stop(); } catch { /* stopped */ } gain.disconnect(); } };
  }

  setNetherAmbient(biome: string | null, dt: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (biome && !this.nether.has(biome)) this.nether.set(biome, this.netherLoop(biome));
    for (const [k, n] of this.nether) {
      const on = k === biome;
      n.gain.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, on ? 1.2 : 0.8);
      if (!on && k !== this.netherBiome && n.gain.gain.value < 0.002) { n.stop(); this.nether.delete(k); }
    }
    this.netherBiome = biome;
    if (!biome) return;
    this.netherT -= dt;
    if (this.netherT > 0) return;
    this.netherT = 4 + Math.random() * 8;
    const t = ctx.currentTime, g = this.out(0.6, (Math.random() - 0.5) * 1.6, this.ambient);
    switch (biome) {
      case 'crimson_forest': this.tone(g, t, 60 + Math.random() * 30, 'sawtooth', { a: 0.4, d: 1.6, v: 0.06 }, 40, 3); break;
      case 'warped_forest': for (let i = 0; i < 3; i++) this.tone(g, t + i * 0.25, 900 + Math.random() * 700, 'sine', { a: 0.05, d: 1.4, v: 0.03 }); break;
      case 'soul_sand_valley': this.tone(g, t, 300 + Math.random() * 120, 'sine', { a: 0.8, d: 2.8, v: 0.05 }, 180, 4); this.noiseHit(g, t, 600, 3, 'bandpass', { a: 1, d: 2, v: 0.08 }); break;
      case 'basalt_deltas': for (let i = 0; i < 6; i++) this.noiseHit(g, t + Math.random() * 1.2, 2500 + Math.random() * 2500, 4, 'bandpass', { a: 0.001, d: 0.04, v: 0.12 }); break;
      default: this.noiseHit(g, t, 90, 0.8, 'lowpass', { a: 0.6, d: 2.4, v: 0.18 }, 0.5);
    }
  }

  ambientCave(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const g = this.out(0.5, (Math.random() - 0.5) * 1.6, this.ambient);
    this.tone(g, t, 55 + Math.random() * 40, 'sine', { a: 1.5, d: 3, v: 0.12 }, 40);
    this.noiseHit(g, t + 0.5, 200, 3, 'bandpass', { a: 1, d: 2, v: 0.05 });
  }
}

export const audio = new AudioEngine();
