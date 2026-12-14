import type { EarthSpec } from '../core/earth/projection';
import { WarmCache } from './WarmCache';
import { RTP_WARM_RADIUS } from '../core/sim/rtpPool';
import type { Era } from '../core/worldgen/era';
import type { ArenaKind } from '../core/labs/minigames/arena';
import { CHUNK_SIZE, WORLD_HEIGHT } from '../core/constants';
import { ChunkData, chunkKey, type BlockArray } from '../core/chunk';
import { OPAQUE, LIGHT_EMIT, blockId, emitOf } from '../core/blocks';
import { lightNeutral, remeshBand } from './remesh';
import type { WorldStore } from '../core/sim/WorldSim';
import type { GenBlockEntity } from '../core/worldgen/WorldGenerator';
import type { MeshResult } from '../rendering/Mesher';
import type { AtlasData } from '../resources/TextureAtlas';
import { chunkWorkerCount, takeChunkWorker } from './WorkerPool';

export interface ChunkSourceHooks {
  loadStored(cx: number, cz: number): Promise<BlockArray | null> | null;
  requestRemote?(cx: number, cz: number): void;
  pinned?(): Iterable<number> | null;
  netDelay?(): number;
  onGenerated?(cx: number, cz: number, entities: GenBlockEntity[]): void;
  onMesh(key: string, cx: number, cz: number, r: MeshResult): boolean | void;
  onUnload(key: string): void;
  saveChunk?(cx: number, cz: number, data: BlockArray): void;
  stored?(cx: number, cz: number): void;
  loadGenerated?(cx: number, cz: number): Promise<BlockArray | null> | null;
  saveGenerated?(cx: number, cz: number, level: number | undefined, blocks: BlockArray): void;
  resetChunk?(cx: number, cz: number): void;
  builtChunk?(cx: number, cz: number): void;
  genLevel?(cx: number, cz: number): number;
  genOld?(cx: number, cz: number): Uint8Array | null;
  onLoaded?(cx: number, cz: number): void;
  onSurface?(cx: number, cz: number, blocks: BlockArray): void;
}

interface CChunk {
  cx: number; cz: number; key: string; nkey: number;
  data: ChunkData | null;
  gen: BlockArray | null;
  genRequested: boolean;
  remote: 'none' | 'waiting' | 'done';
  remoteData: BlockArray | null;
  pending: number[][];
  meshQueued: boolean;
  meshing: boolean;
  dirty: boolean;
  urgent: boolean;
  lazyAt: number;
  saveDirty: boolean;
  meshed: boolean;
  fresh: boolean;
  reqAt?: number;
  fails?: number;
  loadAt?: number;
  meshAt?: number;
  dirtyAt?: number;
  rowA?: number;
  rowB?: number;
  whole?: boolean;
  lv?: number;
  spec?: string;
  rlv?: number;
  rom?: Uint8Array | null;
}

type Job = { kind: 'gen' | 'mesh'; c: CChunk; pri: number; spec?: string; at?: number; seq?: number; level?: number; masked?: boolean };

const HOT_RANGE = 40, SETTLE_MS = 3000, SETTLE_PRI = 1 << 20;

function nk(cx: number, cz: number): number { return (cx + 32768) * 65536 + (cz + 32768); }

export class ChunkManager implements WorldStore {
  private chunks = new Map<number, CChunk>();
  private workers: Worker[] = [];
  private busy: boolean[] = [];
  private jobs = new Map<number, Job>();
  private queue: Job[] = [];
  private nextJob = 1;
  private hooks: ChunkSourceHooks;
  private lastC: CChunk | null = null;
  private topCache = new Map<number, number>();
  remote: boolean;
  renderDistance = 6;
  smooth = true;
  private retryAt = 0;
  meshOpts: { glass: boolean; grass: 'off' | 'fast' | 'fancy'; leaves?: boolean } = { glass: true, grass: 'fancy' };
  centerX = 0;
  centerZ = 0;
  meshTimes: number[] = [];
  private seed: number;

  constructor(seed: number, arena: ArenaKind | null, atlas: AtlasData, wopt: { climate?: number; studio?: boolean; secret?: number; realistic?: boolean; earth?: EarthSpec | null; era?: Era; continuum?: boolean; heritage?: boolean }, hooks: ChunkSourceHooks, remote: boolean) {
    this.seed = seed;
    this.wopt = wopt;
    this.hooks = hooks;
    this.remote = remote;
    this.init = { arena, atlas };
    const n = chunkWorkerCount();
    for (let i = 0; i < n; i++) { this.workers.push(this.spawnWorker(i)); this.busy.push(false); this.workJob.push(0); this.workAt.push(0); }
  }

  private init: { arena: ArenaKind | null; atlas: AtlasData };
  private wopt: { climate?: number; studio?: boolean; secret?: number; realistic?: boolean; earth?: EarthSpec | null; era?: Era; continuum?: boolean; heritage?: boolean };
  private workJob: number[] = [];
  private workAt: number[] = [];

  private spawnWorker(i: number): Worker {
    const w = takeChunkWorker();
    w.onmessage = (e) => { if (this.workers[i] === w) this.onWorker(i, e.data); };
    w.onerror = (e) => console.error('chunk worker error', e.message);
    w.postMessage(this.initMsg());
    return w;
  }

  private initMsg(): Record<string, unknown> {
    return { t: 'init', seed: this.seed, arena: this.init.arena, atlas: this.init.atlas, client: this.remote, climate: this.wopt.climate, studio: this.wopt.studio, secret: this.wopt.secret, realistic: this.wopt.realistic, earth: this.wopt.earth ?? null, era: this.wopt.era, continuum: this.wopt.continuum, heritage: this.wopt.heritage };
  }

  private requeue(job: Job | undefined): void {
    if (!job) return;
    const c = job.c;
    if (this.chunks.get(c.nkey) !== c) return;
    this.needScan = true;
    if (job.kind === 'mesh') { c.meshing = false; c.dirty = true; c.whole = true; return; }
    c.fails = (c.fails ?? 0) + 1;
    c.genRequested = false;
    if (c.fails < 6) this.requestGen(c, Math.hypot(c.cx - Math.floor(this.centerX / 16), c.cz - Math.floor(this.centerZ / 16)));
  }

  private watchdog(now: number): void {
    for (let i = 0; i < this.workers.length; i++) {
      if (!this.busy[i] || now - this.workAt[i] < 20000) continue;
      console.warn('chunk worker stalled, restarting');
      this.workers[i].terminate();
      this.workers[i] = this.spawnWorker(i);
      this.busy[i] = false;
      const job = this.jobs.get(this.workJob[i]);
      this.jobs.delete(this.workJob[i]);
      const wj = this.warmJobs.get(this.workJob[i]);
      if (wj) { this.warmJobs.delete(this.workJob[i]); this.warm.failed(wj.cx, wj.cz); }
      this.requeue(job);
    }
  }

  setAtlas(atlas: AtlasData): void {
    this.init.atlas = atlas;
    for (const w of this.workers) w.postMessage({ t: 'atlas', atlas });
    this.needScan = true;
    for (const c of this.chunks.values()) if (c.data) { c.dirty = true; c.whole = true; c.meshed = false; }
  }

  dispose(): void {
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.chunks.clear();
  }

  private get_(cx: number, cz: number): CChunk | undefined {
    const l = this.lastC;
    if (l && l.cx === cx && l.cz === cz) return l;
    const c = this.chunks.get(nk(cx, cz));
    if (c) this.lastC = c;
    return c;
  }

  getBlock(x: number, y: number, z: number): number {
    if (y < 0 || y >= WORLD_HEIGHT) return 0;
    const c = this.get_(x >> 4, z >> 4);
    if (!c || !c.data) return 0;
    return c.data.blocks[(y * 16 + (z & 15)) * 16 + (x & 15)] ?? 0;
  }

  storedTop(x: number, z: number): number {
    const c = this.get_(x >> 4, z >> 4);
    return c?.data ? c.data.top : 0;
  }

  raw(cx: number, cz: number): BlockArray | null {
    const c = this.get_(cx, cz);
    return c?.data?.blocks ?? null;
  }

  isLoaded(x: number, z: number): boolean {
    const c = this.get_(x >> 4, z >> 4);
    return !!c && !!c.data;
  }

  chunkReady(cx: number, cz: number): boolean { const c = this.get_(cx, cz); return !!c?.data; }

  setLevel(cx: number, cz: number, lv: number | undefined): void { const c = this.get_(cx, cz); if (c && c.lv !== lv) { c.lv = lv; if (c.data) { c.dirty = true; c.whole = true; this.needScan = true; } } }

  levelAt(x: number, z: number): number | undefined { const c = this.get_(Math.floor(x / 16), Math.floor(z / 16)); return c?.lv; }
  chunkMeshed(cx: number, cz: number): boolean { const c = this.get_(cx, cz); return !!c?.meshed; }

  setBlock(x: number, y: number, z: number, v: number): void {
    if (y < 0 || y >= WORLD_HEIGHT) return;
    const cx = x >> 4, cz = z >> 4;
    const c = this.get_(cx, cz);
    if (!c || !c.data) return;
    const lx = x & 15, lz = z & 15;
    const old = c.data.get(lx, y, lz);
    if (old === v) return;
    c.data.set(lx, y, lz, v);
    c.data.modified = true;
    c.saveDirty = true;
    this.topCache.delete(x * 100003 + z);
    const now = performance.now();
    this.needScan = true;
    const hot = Math.abs(x + 0.5 - this.centerX) <= HOT_RANGE && Math.abs(z + 0.5 - this.centerZ) <= HOT_RANGE;
    const lightChange = OPAQUE[blockId(old)] !== OPAQUE[blockId(v)] || emitOf(old) !== emitOf(v);
    const row = lightNeutral(old, v) ? y : -1;
    this.touch(c, hot, now, row);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const n = this.get_(cx + dx, cz + dz);
      if (!n || !n.data) continue;
      const border = (dx === -1 && lx === 0) || (dx === 1 && lx === 15) || (dz === -1 && lz === 0) || (dz === 1 && lz === 15);
      const nearX = dx === 0 || (dx === -1 ? lx < 15 : lx > 0);
      const nearZ = dz === 0 || (dz === -1 ? lz < 15 : lz > 0);
      if (border && (dx === 0 || dz === 0)) this.touch(n, hot, now, row);
      else if (lightChange && nearX && nearZ) { n.whole = true; if (!n.dirty) { n.dirty = true; if (!hot) n.dirtyAt = now; } if (!n.urgent && n.lazyAt <= now) n.lazyAt = now + 250; }
    }
  }

  applyOres(cx: number, cz: number, ores: number[]): void {
    for (let i = 0; i + 1 < ores.length; i += 2) { const n = ores[i]; this.applyRemote(cx * 16 + (n & 15), n >> 8, cz * 16 + ((n >> 4) & 15), ores[i + 1]); }
  }

  applyRemote(x: number, y: number, z: number, v: number): void {
    const c = this.get_(x >> 4, z >> 4);
    if (!c) return;
    if (!c.data) { if (c.remote === 'done') c.pending.push([x, y, z, v]); return; }
    this.setBlock(x, y, z, v);
  }

  private markDirty(c: CChunk, urgent: boolean): void {
    c.dirty = true;
    c.whole = true;
    if (urgent) { c.urgent = true; c.lazyAt = 0; }
  }

  private touch(c: CChunk, hot: boolean, now: number, row: number): void {
    if (row < 0) c.whole = true;
    else { if (c.rowA === undefined || row < c.rowA) c.rowA = row; if (c.rowB === undefined || row > c.rowB) c.rowB = row; }
    if (hot) { c.dirty = true; c.urgent = true; c.lazyAt = 0; return; }
    if (!c.dirty) { c.dirty = true; c.dirtyAt = now; }
    if (c.urgent) return;
    const d = Math.hypot(c.cx * 16 + 8 - this.centerX, c.cz * 16 + 8 - this.centerZ) / 16;
    const wait = (c.meshAt ?? -1e9) + Math.max(250, Math.min(1500, d * 100));
    if (wait > now) { if (wait > c.lazyAt) c.lazyAt = wait; } else if (c.lazyAt > now) c.lazyAt = 0;
  }

  remoteSpec(cx: number, cz: number, lv: number | undefined, om: number[] | undefined): void {
    const c = this.get_(cx, cz);
    if (!c) return;
    const spec = `${lv ?? ''}|${om ? om.join(',') : ''}`;
    if ((c.spec ?? '|') === spec) return;
    c.spec = spec;
    c.rlv = lv;
    c.rom = om ? Uint8Array.from(om) : null;
    c.gen = null;
    if (c.data && !c.data.modified) { c.data = null; c.remote = 'done'; }
    c.genRequested = true;
    this.enqueue({ kind: 'gen', c, pri: -5, spec });
    this.dispatch();
  }

  receiveRemote(cx: number, cz: number, data: BlockArray | null, ores?: number[]): void {
    const c = this.get_(cx, cz);
    if (!c || c.data) return;
    c.remote = 'done';
    if (data) c.remoteData = data;
    if (ores) for (let i = 0; i + 1 < ores.length; i += 2) { const n = ores[i]; c.pending.push([cx * 16 + (n & 15), n >> 8, cz * 16 + ((n >> 4) & 15), ores[i + 1]]); }
    this.tryFinalize(c);
  }

  private tryFinalize(c: CChunk): void {
    if (c.data) return;
    let blocks: BlockArray | null = null;
    let fresh = false;
    if (this.remote) {
      if (c.remote !== 'done') return;
      if (c.remoteData) blocks = c.remoteData;
      else if (c.gen) { blocks = c.gen; fresh = true; }
      else return;
    } else {
      if (!c.gen) return;
      blocks = c.gen;
      fresh = c.fresh;
    }
    c.data = new ChunkData(c.cx, c.cz, blocks);
    this.needScan = true;
    c.data.modified = !fresh;
    c.gen = null;
    c.remoteData = null;
    for (const [x, y, z, v] of c.pending) c.data.set(x & 15, y, z & 15, v);
    c.pending = [];
    this.hooks.onLoaded?.(c.cx, c.cz);
    this.hooks.onSurface?.(c.cx, c.cz, c.data.blocks);
    c.dirty = true;
    c.whole = true;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const n = this.get_(c.cx + dx, c.cz + dz);
      if (n && n.data && (dx || dz)) { n.dirty = true; n.whole = true; }
    }
  }

  private scanAt = 0;
  private scanCx = NaN;
  private scanCz = NaN;
  private scanRd = 0;
  private needScan = true;

  update(px: number, pz: number, vx = 0, vz = 0): void {
    this.centerX = px; this.centerZ = pz;
    const pcx = Math.floor(px / CHUNK_SIZE), pcz = Math.floor(pz / CHUNK_SIZE);
    const t0 = performance.now();
    if (!this.needScan && pcx === this.scanCx && pcz === this.scanCz && this.scanRd === this.renderDistance && t0 - this.scanAt < 200) { this.dispatch(); return; }
    this.needScan = false; this.scanAt = t0; this.scanCx = pcx; this.scanCz = pcz; this.scanRd = this.renderDistance;
    const rd = this.renderDistance;
    const sp = Math.hypot(vx, vz), reach = sp > 0.4 ? Math.min(rd * 0.6, (sp * 40) / CHUNK_SIZE) : 0;
    const lx = reach ? (vx / sp) * reach : 0, lz = reach ? (vz / sp) * reach : 0;
    const lead = (dx: number, dz: number, r: number) => (reach ? Math.hypot(dx - lx, dz - lz) : r);
    const load = rd + 1;
    const wantRemote: number[][] = [];
    const want = (cx: number, cz: number, dx: number, dz: number, r: number): void => {
      const key = nk(cx, cz);
      if (this.chunks.has(key)) return;
      const c: CChunk = {
        cx, cz, key: chunkKey(cx, cz), nkey: key, data: null, gen: null, genRequested: false, remote: this.remote ? 'waiting' : 'none',
        remoteData: null, pending: [], meshQueued: false, meshing: false, dirty: false, urgent: false, lazyAt: 0, saveDirty: false, meshed: false, fresh: true,
      };
      this.chunks.set(key, c);
      if (this.remote) { wantRemote.push([cx, cz]); this.requestGen(c, lead(dx, dz, r)); }
      else {
        const stored = this.hooks.loadStored(cx, cz);
        if (stored) {
          c.fresh = false;
          c.loadAt = performance.now();
          stored.then((d) => {
            if (this.chunks.get(key) !== c || c.data) return;
            if (d) { c.gen = d; c.fresh = false; this.tryFinalize(c); }
            else { c.fresh = true; this.requestGen(c, lead(dx, dz, r)); }
          }).catch(() => { c.fresh = true; this.requestGen(c, lead(dx, dz, r)); });
        } else {
          const kept = this.hooks.loadGenerated?.(cx, cz);
          if (kept) {
            c.loadAt = performance.now();
            kept.then((d) => {
              if (this.chunks.get(key) !== c || c.data || c.genRequested) return;
              if (d) { c.gen = d; c.fresh = true; this.tryFinalize(c); }
              else this.requestGen(c, lead(dx, dz, r));
            }).catch(() => { if (this.chunks.get(key) === c && !c.data) this.requestGen(c, lead(dx, dz, r)); });
          } else this.requestGen(c, lead(dx, dz, r));
        }
      }
    };
    for (let r = 0; r <= load; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (dx * dx + dz * dz > (load + 0.5) ** 2) continue;
        want(pcx + dx, pcz + dz, dx, dz, r);
      }
    }
    const pins = this.remote ? null : this.hooks.pinned?.() ?? null;
    const pinned = pins ? new Set<number>(pins) : null;
    if (pinned) for (const n of pinned) { const cx = Math.floor(n / 65536) - 32768, cz = (n % 65536) - 32768; want(cx, cz, cx - pcx, cz - pcz, Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz))); }
    const tnow = performance.now();
    if (tnow - this.retryAt > 2500) {
      this.retryAt = tnow;
      this.watchdog(tnow);
      const stuck: [number, CChunk][] = [];
      const lag = Math.min(8000, (this.hooks.netDelay?.() ?? 0) * 4);
      for (const c of this.chunks.values()) {
        if (c.data) continue;
        const d = (c.cx - pcx) ** 2 + (c.cz - pcz) ** 2;
        if (d > (load + 0.5) ** 2) continue;
        if (this.remote) {
          if (c.remote === 'waiting' && tnow - (c.reqAt ?? tnow) > (d <= 8 ? 2400 : 6000) + lag) stuck.push([d, c]);
          else if (c.reqAt === undefined) c.reqAt = tnow;
        } else if (!c.genRequested && c.loadAt !== undefined && tnow - c.loadAt > 8000) {
          c.loadAt = tnow;
          const stored = this.hooks.loadStored(c.cx, c.cz);
          if (stored) stored.then((dd) => { if (this.chunks.get(c.nkey) !== c || c.data) return; if (dd) { c.gen = dd; c.fresh = false; this.tryFinalize(c); } else { c.fresh = true; this.requestGen(c, 0); } }).catch(() => {});
          else { c.fresh = true; this.requestGen(c, 0); }
        }
      }
      stuck.sort((a, b) => a[0] - b[0]);
      for (const [, c] of stuck.slice(0, 16)) { c.reqAt = tnow; wantRemote.push([c.cx, c.cz]); }
    }
    if (reach && wantRemote.length > 1) wantRemote.sort((a, b) => Math.hypot(a[0] - pcx - lx, a[1] - pcz - lz) - Math.hypot(b[0] - pcx - lx, b[1] - pcz - lz));
    if (wantRemote.length && this.hooks.requestRemote) for (const [cx, cz] of wantRemote) this.hooks.requestRemote(cx, cz);
    const unload = rd + 2.5;
    for (const c of [...this.chunks.values()]) {
      const dx = c.cx - pcx, dz = c.cz - pcz;
      if (dx * dx + dz * dz > unload * unload && !pinned?.has(c.nkey)) this.unload(c);
    }
    const now = performance.now();
    for (const c of this.chunks.values()) {
      if (!c.data || !c.dirty || c.meshQueued || c.meshing) continue;
      if (c.lazyAt && now < c.lazyAt) continue;
      const dx = c.cx - pcx, dz = c.cz - pcz;
      if (dx * dx + dz * dz > (rd + 0.5) ** 2) continue;
      let ok = true;
      for (let oz = -1; oz <= 1 && ok; oz++) for (let ox = -1; ox <= 1; ox++) if (!this.get_(c.cx + ox, c.cz + oz)?.data) { ok = false; break; }
      if (!ok) continue;
      c.dirty = false;
      c.meshQueued = true;
      const settle = !c.urgent && c.meshed && c.dirtyAt !== undefined && now - c.dirtyAt < SETTLE_MS;
      const pri = c.urgent ? -1000 : dx * dx + dz * dz + (settle ? SETTLE_PRI : 0);
      c.urgent = false;
      this.enqueue({ kind: 'mesh', c, pri, at: c.dirtyAt });
      c.dirtyAt = undefined;
    }
    for (const j of this.queue) if (j.pri >= SETTLE_PRI && now - (j.at ?? 0) >= SETTLE_MS) { j.pri -= SETTLE_PRI; this.queueDirty = true; }
    this.dispatch();
  }

  readonly warm = new WarmCache();
  private warmJobs = new Map<number, { cx: number; cz: number; spec: string }>();

  warmUp(cx: number, cz: number, r = RTP_WARM_RADIUS): void { this.warm.target(cx, cz, r); }

  private takeWarm(c: CChunk): { blocks: BlockArray; entities: GenBlockEntity[] } | null {
    if (!this.warm.size) return null;
    if (this.remote) return this.warm.take(c.cx, c.cz, c.spec ?? '|');
    if (this.hooks.genOld?.(c.cx, c.cz)) return null;
    return this.warm.take(c.cx, c.cz, `${this.hooks.genLevel?.(c.cx, c.cz) ?? ''}|`);
  }

  private dispatchWarm(): void {
    if (!this.warm.active || this.warmJobs.size) return;
    const i = this.busy.indexOf(false);
    if (i < 0) return;
    for (let n = this.warm.next(); n; n = this.warm.next()) {
      const [cx, cz] = n;
      if (this.chunks.has(nk(cx, cz))) continue;
      let level: number | undefined, spec = '|';
      if (!this.remote) { if (this.hooks.genOld?.(cx, cz)) continue; level = this.hooks.genLevel?.(cx, cz); spec = `${level ?? ''}|`; }
      const id = this.nextJob++;
      this.warmJobs.set(id, { cx, cz, spec });
      this.busy[i] = true; this.workJob[i] = id; this.workAt[i] = performance.now();
      this.workers[i].postMessage({ t: 'gen', id, cx, cz, level, old: null });
      return;
    }
  }

  private requestGen(c: CChunk, dist: number): void {
    if (c.genRequested) return;
    c.genRequested = true;
    const w = this.takeWarm(c);
    if (w) {
      c.gen = w.blocks;
      if (!this.remote && c.fresh && w.entities.length) this.hooks.onGenerated?.(c.cx, c.cz, w.entities);
      if (!this.remote && c.fresh && !w.entities.length) this.hooks.saveGenerated?.(c.cx, c.cz, this.hooks.genLevel?.(c.cx, c.cz), w.blocks);
      this.tryFinalize(c);
      return;
    }
    this.enqueue({ kind: 'gen', c, pri: dist * dist - 0.5 });
  }

  private queueDirty = false;
  private enqueue(j: Job): void {
    j.seq = this.nextSeq++;
    this.queue.push(j);
    this.queueDirty = true;
  }
  private nextSeq = 1;

  private dispatch(): void {
    if (!this.queue.length) { this.dispatchWarm(); return; }
    if (this.queueDirty) { this.queue.sort((a, b) => b.pri - a.pri || b.seq! - a.seq!); this.queueDirty = false; }
    for (let i = 0; i < this.workers.length && this.queue.length; i++) {
      if (this.busy[i]) continue;
      let job: Job | undefined;
      while (this.queue.length) {
        job = this.queue.pop();
        if (job && this.chunks.get(job.c.nkey) === job.c) break;
        job = undefined;
      }
      if (!job) break;
      const id = this.nextJob++;
      this.jobs.set(id, job);
      this.busy[i] = true;
      this.workJob[i] = id; this.workAt[i] = performance.now();
      if (job.kind === 'gen') {
        const level = this.remote ? job.c.rlv : this.hooks.genLevel?.(job.c.cx, job.c.cz), old = this.remote ? job.c.rom ?? null : this.hooks.genOld?.(job.c.cx, job.c.cz) ?? null;
        job.spec = job.c.spec ?? '|'; job.level = level; job.masked = !!old;
        this.workers[i].postMessage({ t: 'gen', id, cx: job.c.cx, cz: job.c.cz, level, old });
      }
      else {
        job.c.meshQueued = false;
        job.c.meshing = true;
        job.c.meshAt = performance.now();
        const arr: (BlockArray | null)[] = [];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const n = this.get_(job.c.cx + dx, job.c.cz + dz);
          arr.push(n?.data ? n.data.blocks.slice() : null);
        }
        if (!this.remote && job.c.lv === undefined) job.c.lv = this.hooks.genLevel?.(job.c.cx, job.c.cz);
        const jc = job.c;
        const range = remeshBand(!!jc.meshed, !!jc.whole, jc.rowA, jc.rowB);
        jc.whole = false; jc.rowA = undefined; jc.rowB = undefined;
        this.workers[i].postMessage({ t: 'mesh', id, cx: job.c.cx, cz: job.c.cz, chunks: arr, smooth: this.smooth, opts: this.meshOpts, lv: job.c.lv, range }, arr.filter(Boolean).map((a) => a!.buffer));
      }
    }
  }

  private onWorker(i: number, m: { t: string; id: number; cx: number; cz: number; blocks?: BlockArray; entities?: GenBlockEntity[]; result?: MeshResult; ms?: number; message?: string }): void {
    this.busy[i] = false;
    const wj = this.warmJobs.get(m.id);
    if (wj) {
      this.warmJobs.delete(m.id);
      if (m.t === 'gen' && m.blocks) this.warm.put(wj.cx, wj.cz, wj.spec, m.blocks, m.entities ?? []); else this.warm.failed(wj.cx, wj.cz);
      this.dispatch();
      return;
    }
    this.needScan = true;
    const job = this.jobs.get(m.id);
    this.jobs.delete(m.id);
    if (m.t === 'error') { console.error('worker job failed', m.message); if (/not initialised/.test(String(m.message))) this.workers[i]?.postMessage(this.initMsg()); this.requeue(job); this.dispatch(); return; }
    if (!job) { this.dispatch(); return; }
    const c = job.c;
    const alive = this.chunks.get(c.nkey) === c;
    const stale = this.remote && job.spec !== (c.spec ?? '|');
    if (m.t === 'gen' && alive && !stale) {
      c.gen = m.blocks!;
      if (!this.remote && c.fresh && m.entities?.length) this.hooks.onGenerated?.(c.cx, c.cz, m.entities);
      if (!this.remote && c.fresh && !m.entities?.length && !job.masked) this.hooks.saveGenerated?.(c.cx, c.cz, job.level, m.blocks!);
      this.tryFinalize(c);
    } else if (m.t === 'mesh') {
      c.meshing = false;
      if (alive) {
        if (this.hooks.onMesh(c.key, c.cx, c.cz, m.result!) === false) { c.dirty = true; c.whole = true; }
        else c.meshed = true;
        if (m.ms) { this.meshTimes.push(m.ms); if (this.meshTimes.length > 30) this.meshTimes.shift(); }
      }
    }
    this.dispatch();
  }

  private unload(c: CChunk): void {
    if (c.data && c.data.modified) this.hooks.onSurface?.(c.cx, c.cz, c.data.blocks);
    if (c.saveDirty && c.data) { this.hooks.stored?.(c.cx, c.cz); this.hooks.saveChunk?.(c.cx, c.cz, c.data.blocks); c.saveDirty = false; }
    this.chunks.delete(c.nkey);
    if (this.lastC === c) this.lastC = null;
    this.hooks.onUnload(c.key);
  }

  reset(cx: number, cz: number): boolean {
    this.hooks.resetChunk?.(cx, cz);
    this.warm.drop(cx, cz);
    for (const c of this.chunks.values()) {
      if (c.cx !== cx || c.cz !== cz) continue;
      c.saveDirty = false;
      this.chunks.delete(c.nkey);
      if (this.lastC === c) this.lastC = null;
      this.hooks.onUnload(c.key);
      break;
    }
    return true;
  }

  built(cx: number, cz: number): void {
    this.hooks.builtChunk?.(cx, cz);
  }

  dirtyKeys(): string[] {
    const out: string[] = [];
    for (const c of this.chunks.values()) if (c.saveDirty && c.data) out.push(c.key);
    return out;
  }

  collectDirtySaves(): { cx: number; cz: number; data: BlockArray }[] {
    const out: { cx: number; cz: number; data: BlockArray }[] = [];
    for (const c of this.chunks.values()) if (c.saveDirty && c.data) { this.hooks.stored?.(c.cx, c.cz); out.push({ cx: c.cx, cz: c.cz, data: c.data.blocks.slice() }); c.saveDirty = false; }
    return out;
  }

  topAt(x: number, z: number): number {
    const k = x * 100003 + z;
    const hit = this.topCache.get(k);
    if (hit !== undefined) return hit;
    const c = this.get_(x >> 4, z >> 4);
    if (!c || !c.data) return 0;
    const b = c.data.blocks, lx = x & 15, lz = z & 15;
    let y = Math.min(WORLD_HEIGHT, b.length >> 8) - 1;
    while (y > 0 && b[(y * 16 + lz) * 16 + lx] === 0) y--;
    const top = y + 1;
    if (this.topCache.size > 20000) this.topCache.clear();
    this.topCache.set(k, top);
    return top;
  }

  lightProbe(x: number, y: number, z: number, day: number): number {
    const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
    const exposed = fy >= this.topAt(fx, fz) - 1;
    let torch = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const e = emitOf(this.getBlock(fx + dx, fy + dy, fz + dz));
      if (e) torch = Math.max(torch, (e - Math.abs(dx) - Math.abs(dy) - Math.abs(dz)) / 15);
    }
    const sky = exposed ? day : day * 0.2;
    return Math.max(0.08, sky, torch * 0.95);
  }

  get loadedCount(): number { let n = 0; for (const c of this.chunks.values()) if (c.data) n++; return n; }
  get pendingJobs(): number { return this.queue.length + this.jobs.size; }
  get seedValue(): number { return this.seed; }
}
