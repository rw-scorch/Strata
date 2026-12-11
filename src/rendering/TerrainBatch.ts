import * as THREE from 'three';
import { WORLD_HEIGHT } from '../core/constants';
import { POS_SCALE, SECTIONS, Y_BIAS, type MeshBuffers } from './Mesher';

export const BATCH_SPAN = 4;
export const BATCH_QUIET = 2500;

interface Part { cx: number; cz: number; b: MeshBuffers; base: number; lo: number; hi: number; shown: boolean; loose: THREE.Mesh | null }
type MultiMesh = THREE.Mesh & { isBatchedMesh: boolean; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _colorsTexture: null };
interface Region { rx: number; rz: number; parts: Map<number, Part>; mesh: MultiMesh | null; list: boolean; bytes: number; quietAt: number; touched: boolean; loose: number; waste: number }

const pk = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);

function release(this: THREE.BufferAttribute): void { (this as unknown as { array: null }).array = null; }
const attr = (a: Int16Array | Uint8Array | Uint16Array | Uint32Array, size: number, norm = false) => new THREE.BufferAttribute(a, size, norm).onUpload(release);

export class TerrainBatch {
  private regions = new Map<number, Region>();
  private order: Part[] = [];
  private everything = false;
  regionCount = 0;
  looseCount = 0;

  private camCx = NaN;
  private camCz = NaN;

  constructor(private parent: THREE.Object3D, private material: THREE.Material, private renderOrder: number, private blend: boolean) {}

  private region(cx: number, cz: number, make: boolean): Region | undefined {
    const rx = Math.floor(cx / BATCH_SPAN), rz = Math.floor(cz / BATCH_SPAN), k = pk(rx, rz);
    let r = this.regions.get(k);
    if (!r && make) { r = { rx, rz, parts: new Map(), mesh: null, list: false, bytes: 4, quietAt: 0, touched: false, loose: 0, waste: 0 }; this.regions.set(k, r); }
    return r;
  }

  get(cx: number, cz: number): MeshBuffers | null {
    return this.region(cx, cz, false)?.parts.get(pk(cx, cz))?.b ?? null;
  }

  private style(m: THREE.Mesh): void {
    m.scale.setScalar(1 / POS_SCALE);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    m.renderOrder = this.renderOrder;
    m.frustumCulled = false;
    if (this.blend) m.layers.set(2); else m.layers.enable(1);
  }

  private single(p: Part): THREE.Mesh {
    const g = new THREE.BufferGeometry(), b = p.b;
    g.setAttribute('position', attr(b.pos, 3));
    g.setAttribute('aUV', attr(b.uv, 4));
    g.setAttribute('aLight', attr(b.light, 4, true));
    g.setAttribute('aTint', attr(b.tint, 4, true));
    g.setIndex(attr(b.idx, 1));
    const mid = (WORLD_HEIGHT / 2 - Y_BIAS) * POS_SCALE;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(8 * POS_SCALE, mid, 8 * POS_SCALE), Math.hypot(8, 8, WORLD_HEIGHT / 2) * POS_SCALE);
    const m = new THREE.Mesh(g, this.material);
    m.position.set(p.cx * 16, Y_BIAS, p.cz * 16);
    this.style(m);
    this.parent.add(m);
    return m;
  }

  private drop(r: Region, p: Part): void {
    if (p.loose) { this.parent.remove(p.loose); p.loose.geometry.dispose(); p.loose = null; r.loose--; }
    if (p.base >= 0) { r.waste += p.b.idx.length; p.base = -1; r.list = true; }
  }

  private range(p: Part): void {
    const m = p.loose;
    if (!m) return;
    const sec = p.b.sec, all = this.everything || !sec;
    const from = all ? 0 : sec[p.lo], to = all ? p.b.idx.length : sec[p.hi + 1];
    m.geometry.setDrawRange(from, Math.max(0, to - from));
    m.visible = (this.everything || p.shown) && to > from;
  }

  set(cx: number, cz: number, b: MeshBuffers | null): void {
    const keep = !!b && b.idx.length > 0;
    const r = this.region(cx, cz, keep);
    if (!r) return;
    const k = pk(cx, cz), old = r.parts.get(k);
    if (!keep && !old) return;
    if (old) this.drop(r, old);
    r.touched = true;
    if (!keep) {
      r.parts.delete(k);
      if (!r.parts.size) this.scrap(r);
      return;
    }
    const p: Part = { cx, cz, b: b!, base: -1, lo: 0, hi: SECTIONS - 1, shown: true, loose: null };
    r.parts.set(k, p);
    p.loose = this.single(p);
    r.loose++;
    this.range(p);
  }

  setRange(cx: number, cz: number, lo: number, hi: number, shown: boolean): void {
    const r = this.region(cx, cz, false);
    const p = r?.parts.get(pk(cx, cz));
    if (!r || !p) return;
    if (p.lo === lo && p.hi === hi && p.shown === shown) return;
    p.lo = lo; p.hi = hi; p.shown = shown;
    if (p.loose) this.range(p); else r.list = true;
  }

  showAll(on: boolean): void {
    if (this.everything === on) return;
    this.everything = on;
    for (const r of this.regions.values()) { r.list = true; if (r.loose) for (const p of r.parts.values()) this.range(p); }
  }

  private scrap(r: Region): void {
    if (r.mesh) { this.parent.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh = null; }
    this.regions.delete(pk(r.rx, r.rz));
  }

  private merge(r: Region): void {
    let nv = 0, ni = 0;
    for (const p of r.parts.values()) { nv += p.b.pos.length / 3; ni += p.b.idx.length; }
    if (r.mesh) { this.parent.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh = null; }
    const pos = new Int16Array(nv * 3), uv = new Int16Array(nv * 4), light = new Uint8Array(nv * 4), tint = new Uint8Array(nv * 4);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    for (const p of r.parts.values()) {
      const b = p.b, n = b.pos.length / 3;
      const dx = (p.cx - r.rx * BATCH_SPAN) * 16 * POS_SCALE, dz = (p.cz - r.rz * BATCH_SPAN) * 16 * POS_SCALE;
      if (!dx && !dz) pos.set(b.pos, v * 3);
      else for (let s = 0, d = v * 3, e = n * 3; s < e; s += 3, d += 3) { pos[d] = b.pos[s] + dx; pos[d + 1] = b.pos[s + 1]; pos[d + 2] = b.pos[s + 2] + dz; }
      uv.set(b.uv, v * 4); light.set(b.light, v * 4); tint.set(b.tint, v * 4);
      const src = b.idx;
      if (!v) idx.set(src, i);
      else for (let s = 0; s < src.length; s++) idx[i + s] = src[s] + v;
      if (p.loose) { this.parent.remove(p.loose); p.loose.geometry.dispose(); p.loose = null; }
      p.base = i;
      v += n; i += src.length;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(pos, 3));
    g.setAttribute('aUV', attr(uv, 4));
    g.setAttribute('aLight', attr(light, 4, true));
    g.setAttribute('aTint', attr(tint, 4, true));
    g.setIndex(attr(idx, 1));
    const half = BATCH_SPAN * 8 * POS_SCALE, mid = (WORLD_HEIGHT / 2 - Y_BIAS) * POS_SCALE;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(half, mid, half), Math.hypot(half, half, WORLD_HEIGHT / 2 * POS_SCALE));
    const m = new THREE.Mesh(g, this.material) as unknown as MultiMesh;
    m.isBatchedMesh = true;
    m._colorsTexture = null;
    m._multiDrawStarts = new Int32Array(r.parts.size);
    m._multiDrawCounts = new Int32Array(r.parts.size);
    m._multiDrawCount = 0;
    m.position.set(r.rx * BATCH_SPAN * 16, Y_BIAS, r.rz * BATCH_SPAN * 16);
    this.style(m);
    this.parent.add(m);
    r.mesh = m;
    r.bytes = idx.BYTES_PER_ELEMENT;
    r.loose = 0; r.waste = 0;
    r.list = true;
  }

  private due(r: Region, now: number): boolean {
    if (now < r.quietAt) return false;
    return r.loose > 0 || (!!r.mesh && r.waste * 2 > r.mesh.geometry.index!.count);
  }

  sync(camX: number, camZ: number, now: number, merges: number): void {
    let n = 0, loose = 0, budget = merges;
    const ccx = Math.floor(camX / 16), ccz = Math.floor(camZ / 16), moved = ccx !== this.camCx || ccz !== this.camCz;
    this.camCx = ccx; this.camCz = ccz;
    const sign = this.blend ? -1 : 1;
    for (const r of this.regions.values()) {
      if (r.touched) { r.touched = false; r.quietAt = now + BATCH_QUIET; }
      if (moved) r.list = true;
      if (budget > 0 && this.due(r, now)) { budget--; this.merge(r); }
      loose += r.loose;
      const m = r.mesh;
      if (!m) continue;
      n++;
      if (!r.list) continue;
      r.list = false;
      const order = this.order;
      order.length = 0;
      for (const p of r.parts.values()) if (p.base >= 0 && (this.everything || p.shown)) order.push(p);
      if (order.length > 1) order.sort((a, b) => sign * ((a.cx - ccx) ** 2 + (a.cz - ccz) ** 2 - (b.cx - ccx) ** 2 - (b.cz - ccz) ** 2));
      let c = 0;
      for (const p of order) {
        const sec = p.b.sec;
        const from = this.everything || !sec ? 0 : sec[p.lo], to = this.everything || !sec ? p.b.idx.length : sec[p.hi + 1];
        if (to <= from) continue;
        m._multiDrawStarts[c] = (p.base + from) * r.bytes;
        m._multiDrawCounts[c] = to - from;
        c++;
      }
      m._multiDrawCount = c;
      m.visible = c > 0;
    }
    this.regionCount = n;
    this.looseCount = loose;
  }

  invalidate(): void {
    for (const r of [...this.regions.values()]) this.merge(r);
  }

  dispose(): void {
    for (const r of this.regions.values()) {
      if (r.mesh) { this.parent.remove(r.mesh); r.mesh.geometry.dispose(); }
      for (const p of r.parts.values()) if (p.loose) { this.parent.remove(p.loose); p.loose.geometry.dispose(); }
    }
    this.regions.clear();
  }
}
