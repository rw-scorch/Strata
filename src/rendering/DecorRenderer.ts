import * as THREE from 'three';
import { cubesGeometry, type VCube } from './VanillaModels';
import { createEntityMaterial, type WorldUniforms } from './ChunkMaterial';
import { bid, B, RB, bannerColor, STRAW_BED, BED_HEAD, isShelf, isStatue, statueStage, statuePose, LECTERN_BOOK } from '../core/blocks';
import { getItem } from '../core/items';
import { fromJson, defaultStrawBed, strawBedCanvas, bedGeometry } from './strawBed';
import type { TextureAtlas } from '../resources/TextureAtlas';
import { bannerCanvas, poleCanvas, potCanvas } from './bannerArt';
import { SHERDS } from '../core/sim/raid';

export interface DecorInfo { bp?: number[]; sh?: number[]; sf?: number[] }

interface DecorView {
  key: string; x: number; y: number; z: number; v: number; ver: string;
  obj: THREE.Group; mats: THREE.ShaderMaterial[]; flag: THREE.Object3D | null; phase: number;
  light: number; lightT: number;
}

const FLAG: VCube[] = [{ o: [-10, 0, -2], s: [20, 40, 1], uv: [0, 0] }];
const POLE: VCube[] = [{ o: [-1, -30, -1], s: [2, 42, 2], uv: [44, 0] }];
const BAR: VCube[] = [{ o: [-10, -32, -1], s: [20, 2, 2], uv: [0, 42] }];
const NECK: VCube[] = [{ o: [5, -17, 5], s: [6, 1, 6], uv: [0, 5] }, { o: [4.1, -19.9, 4.1], s: [7.8, 2.8, 7.8], uv: [0, 0] }];
const LIDS: VCube[] = [{ o: [1, -16, 1], s: [14, 0, 14], uv: [-14, 13] }];

const BOOK_LID_L: VCube[] = [{ o: [-6, -5, -0.005], s: [6, 10, 0.005], uv: [0, 0] }];
const BOOK_LID_R: VCube[] = [{ o: [0, -5, -0.005], s: [6, 10, 0.005], uv: [16, 0] }];
const BOOK_SEAM: VCube[] = [{ o: [-1, -5, 0], s: [2, 10, 0.005], uv: [12, 0] }];
const BOOK_PAGES_L: VCube[] = [{ o: [0, -4, -0.99], s: [5, 8, 1], uv: [0, 10] }];
const BOOK_PAGES_R: VCube[] = [{ o: [0, -4, -0.01], s: [5, 8, 1], uv: [12, 10] }];
const BOOK_FLIP: VCube[] = [{ o: [0, -4, 0], s: [5, 8, 0.005], uv: [24, 10] }];

function bookCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6b3f22'; g.fillRect(0, 0, 30, 10);
  g.fillStyle = '#4e2c17'; g.fillRect(0, 0, 30, 1); g.fillRect(0, 9, 30, 1); g.fillRect(12, 0, 4, 10);
  g.fillStyle = '#8a5a34'; g.fillRect(2, 2, 8, 6); g.fillRect(18, 2, 8, 6);
  g.fillStyle = '#c9a04a'; g.fillRect(5, 4, 2, 2); g.fillRect(21, 4, 2, 2);
  g.fillStyle = '#efe6cc'; g.fillRect(0, 10, 36, 9);
  g.fillStyle = '#d8cba8'; for (let y = 12; y < 18; y += 2) { g.fillRect(1, y, 4, 1); g.fillRect(13, y, 4, 1); g.fillRect(25, y, 4, 1); }
  g.fillStyle = '#cbbd98'; g.fillRect(0, 10, 36, 1); g.fillRect(5, 11, 1, 8); g.fillRect(17, 11, 1, 8);
  return c;
}

const tex = (c: HTMLCanvasElement): THREE.Texture => {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
  return t;
};

function quad(x0: number, x1: number, y0: number, y1: number, z: number, u0: number, u1: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 1, u1, 1, u1, 0, u0, 0], 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

export class DecorRenderer {
  readonly group = new THREE.Group();
  private chunks = new Map<string, Set<string>>();
  private views = new Map<string, DecorView>();
  private geo = new Map<string, THREE.BufferGeometry>();
  private texCache = new Map<string, THREE.Texture>();
  private packCanvases = new Map<string, HTMLCanvasElement>();
  private packTex = new Map<string, THREE.Texture>();
  private time = 0;

  data: (key: string) => DecorInfo | null = () => null;
  itemModel: ((id: number) => { obj: THREE.Group; mats: THREE.ShaderMaterial[] }) | null = null;
  statueModel: ((stage: number, pose: number) => { obj: THREE.Object3D; mats: THREE.ShaderMaterial[] }) | null = null;
  private strawModels: [ReturnType<typeof fromJson>, ReturnType<typeof fromJson>] | null = null;

  constructor(private u: WorldUniforms, atlas: TextureAtlas, private probe: (x: number, y: number, z: number) => number) {
    this.load(atlas);
  }

  private load(atlas: TextureAtlas): void {
    for (const t of this.texCache.values()) t.dispose();
    this.texCache.clear();
    this.packCanvases = new Map();
    this.packTex = new Map();
    for (const [k, c] of atlas.entityCanvases) if (k.startsWith('banner_') || k.startsWith('pot')) this.packCanvases.set(k, c);
    for (const [k, t] of atlas.entityTextures) if (k.startsWith('banner_') || k.startsWith('pot') || k === 'straw_bed' || k === 'lectern_book') this.packTex.set(k, t);
    for (const g of [...this.geo.keys()].filter((k) => k.startsWith('straw:'))) { this.geo.get(g)!.dispose(); this.geo.delete(g); }
    const head = atlas.packModel('straw_bed_head'), foot = atlas.packModel('straw_bed_foot');
    this.strawModels = this.packTex.has('straw_bed') && head && foot ? [fromJson(foot), fromJson(head)] : null;
  }

  setAtlas(atlas: TextureAtlas): void {
    this.load(atlas);
    for (const v of [...this.views.values()]) { this.removeView(v.key); this.upsert(v.key, v.x, v.y, v.z, v.v, true); }
  }

  private cached(key: string, make: () => HTMLCanvasElement): THREE.Texture {
    let t = this.texCache.get(key);
    if (!t) { t = tex(make()); this.texCache.set(key, t); }
    return t;
  }

  private geometry(name: string, cubes: VCube[], w: number, h: number): THREE.BufferGeometry {
    let g = this.geo.get(name);
    if (!g) { g = cubesGeometry(cubes, w, h); this.geo.set(name, g); }
    return g;
  }

  private sideTex(n: number): THREE.Texture {
    const sherd = n > 0 ? SHERDS[n - 1] : null;
    const pk = sherd ? `potp_${sherd}` : 'pot_side';
    return this.packTex.get(pk) ?? this.packTex.get('pot_side') ?? this.cached(`pot:${sherd ?? 'side'}`, () => potCanvas(sherd ?? 'side'));
  }

  setChunk(key: string, cx: number, cz: number, list: Int32Array | number[] | null | undefined): void {
    const next = new Set<string>();
    const found: [string, number, number, number, number][] = [];
    if (list) for (let i = 0; i + 3 < list.length; i += 4) {
      const id = bid(list[i + 3]);
      if (id !== RB.BANNER && id !== RB.WALL_BANNER && id !== RB.DECORATED_POT && id !== STRAW_BED && !isShelf(id) && !isStatue(id) && !(id === B.LECTERN && ((list[i + 3] >>> 8) & LECTERN_BOOK))) continue;
      const x = cx * 16 + list[i], y = list[i + 1], z = cz * 16 + list[i + 2];
      const k = `${x},${y},${z}`;
      next.add(k);
      found.push([k, x, y, z, list[i + 3]]);
    }
    const prev = this.chunks.get(key);
    if (prev) for (const k of prev) if (!next.has(k)) this.removeView(k);
    this.chunks.set(key, next);
    for (const [k, x, y, z, v] of found) this.upsert(k, x, y, z, v);
  }

  refresh(x: number, y: number, z: number): void {
    const v = this.views.get(`${x},${y},${z}`);
    if (v) this.upsert(v.key, v.x, v.y, v.z, v.v);
  }

  remove(key: string): void {
    const s = this.chunks.get(key);
    if (!s) return;
    for (const k of s) this.removeView(k);
    this.chunks.delete(key);
  }

  private upsert(key: string, x: number, y: number, z: number, v: number, force = false): void {
    const id = bid(v), d = this.data(key), ver = d ? JSON.stringify(d) : '';
    const old = this.views.get(key);
    if (!force && old && old.v === v && old.ver === ver) return;
    if (old) this.removeView(key);
    const obj = new THREE.Group(), mats: THREE.ShaderMaterial[] = [];
    const mesh = (g: THREE.BufferGeometry, t: THREE.Texture, parent: THREE.Object3D) => {
      const m = createEntityMaterial(this.u, t);
      mats.push(m);
      const me = new THREE.Mesh(g, m);
      me.castShadow = true; me.layers.enable(1);
      parent.add(me);
      return m;
    };
    let flag: THREE.Object3D | null = null;
    const meta = (v >>> 8) & 0xff;
    if (id === B.LECTERN) {
      const t = this.packTex.get('lectern_book') ?? this.cached('lectern_book', bookCanvas);
      const f = 1.5, sf = Math.sin(f);
      const model = new THREE.Group();
      model.scale.setScalar(1 / 16);
      const part = (name: string, cubes: VCube[], px: number, pz: number, ry: number) => {
        const gr = new THREE.Group();
        gr.position.set(px, 0, pz);
        gr.rotation.y = ry;
        mesh(this.geometry(name, cubes, 64, 32), t, gr).side = THREE.DoubleSide;
        model.add(gr);
      };
      part('book_lid_l', BOOK_LID_L, 0, -1, Math.PI + f);
      part('book_lid_r', BOOK_LID_R, 0, 1, -f);
      part('book_seam', BOOK_SEAM, 0, 0, Math.PI / 2);
      part('book_pages_l', BOOK_PAGES_L, sf, 0, f);
      part('book_pages_r', BOOK_PAGES_R, sf, 0, -f);
      part('book_flip', BOOK_FLIP, sf, 0, f - f * 2 * 0.1);
      part('book_flip', BOOK_FLIP, sf, 0, f - f * 2 * 0.9);
      const lift = new THREE.Group(); lift.position.y = -0.125; lift.add(model);
      const tilt = new THREE.Group(); tilt.rotation.z = 67.5 * Math.PI / 180; tilt.add(lift);
      const turn = new THREE.Group(); turn.position.y = 1.0625; turn.rotation.y = -(((meta & 3) + 3) & 3) * Math.PI / 2; turn.add(tilt);
      obj.add(turn);
    } else if (isStatue(id)) {
      const m = this.statueModel?.(statueStage(id), statuePose(v));
      if (m) { obj.add(m.obj); mats.push(...m.mats); }
      obj.rotation.y = -(meta & 3) * Math.PI / 2;
    } else if (isShelf(id)) {
      const sf = d?.sf ?? [];
      if (this.itemModel) for (let j = 0; j < 3; j++) {
        const code = sf[j] | 0, iid = code & 0xffff;
        if (!iid || !getItem(iid)) continue;
        const it = this.itemModel(iid), block = getItem(iid)?.kind === 'block' && getItem(iid)?.blockIcon;
        const holder = new THREE.Group();
        holder.position.set((1 - j) * 5.333 / 16, 0.5, 4.5 / 16);
        holder.rotation.y = Math.PI;
        it.obj.scale.setScalar(block ? 1.1 : 0.79);
        holder.add(it.obj);
        obj.add(holder);
        for (const m of it.mats) { if (code >> 16 && m.uniforms.uGlint) m.uniforms.uGlint.value = 1; mats.push(m); }
      }
      obj.rotation.y = -(meta & 3) * Math.PI / 2;
    } else if (id === STRAW_BED) {
      const head = (meta & BED_HEAD) !== 0, yRot = [0, 90, 180, 270][meta & 3];
      const gk = `straw:${head ? 1 : 0}:${yRot}:${this.strawModels ? 'p' : 'd'}`;
      let g = this.geo.get(gk);
      if (!g) { g = bedGeometry(this.strawModels ? this.strawModels[head ? 1 : 0] : defaultStrawBed(head), yRot); this.geo.set(gk, g); }
      const t = this.strawModels ? this.packTex.get('straw_bed')! : this.cached('straw_bed', strawBedCanvas);
      mesh(g, t, obj).side = THREE.DoubleSide;
    } else if (id === RB.DECORATED_POT) {
      const sh = d?.sh && d.sh.length === 4 ? d.sh : [0, 0, 0, 0];
      const model = new THREE.Group();
      model.scale.set(1 / 16, -1 / 16, 1 / 16);
      model.position.set(-0.5, 0, -0.5);
      const base = this.packTex.get('pot_base') ?? this.cached('pot:base', () => potCanvas('base'));
      mesh(this.geometry('pot_neck', NECK, 32, 32), base, model);
      const lid = mesh(this.geometry('pot_lid', LIDS, 32, 32), base, model);
      lid.side = THREE.DoubleSide;
      const bottom = new THREE.Group(); bottom.position.y = 16;
      mesh(this.geometry('pot_lid', LIDS, 32, 32), base, bottom).side = THREE.DoubleSide;
      model.add(bottom);
      obj.add(model);
      for (let i = 0; i < 4; i++) {
        const side = new THREE.Group();
        side.rotation.y = i * Math.PI / 2;
        mesh(this.potSideGeo(), this.sideTex(sh[i] | 0), side).side = THREE.DoubleSide;
        obj.add(side);
      }
      obj.rotation.y = -(meta & 3) * Math.PI / 2 + Math.PI;
    } else {
      const col = bannerColor(v), layers = d?.bp ?? [];
      const ck = `ban:${col}:${layers.join('.')}`;
      const flagTex = this.cached(ck, () => bannerCanvas(col, layers, this.packCanvases));
      const poleTex = this.packTex.get('banner_base') ?? this.cached('ban:pole', poleCanvas);
      const model = new THREE.Group();
      const k = (2 / 3) / 16;
      model.scale.set(k, -k, -k);
      const wall = id === RB.WALL_BANNER;
      if (wall) model.position.set(0, -0.48 + 0.5, -0.4375); else model.position.y = 0.5;
      if (!wall) mesh(this.geometry('ban_pole', POLE, 64, 64), poleTex, model);
      mesh(this.geometry('ban_bar', BAR, 64, 64), poleTex, model);
      const fp = new THREE.Group();
      fp.position.y = -32;
      mesh(this.geometry('ban_flag', FLAG, 64, 64), flagTex, fp);
      model.add(fp);
      flag = fp;
      obj.add(model);
      obj.rotation.y = wall ? -(meta & 3) * Math.PI / 2 : -(meta & 15) * Math.PI / 8;
    }
    obj.position.set(x + 0.5, y, z + 0.5);
    this.group.add(obj);
    const light = old?.light ?? this.lightAt(x, y, z);
    for (const m of mats) m.uniforms.uLight.value = Math.max(0.12, light);
    this.views.set(key, { key, x, y, z, v, ver, obj, mats, flag, phase: ((x * 7 + z * 13) % 100) / 100, light, lightT: 0 });
  }

  private potSideGeo(): THREE.BufferGeometry {
    let g = this.geo.get('pot_side_q');
    if (!g) { g = quad(-7 / 16, 7 / 16, 0, 1, 7 / 16, 1 / 16, 15 / 16); this.geo.set('pot_side_q', g); }
    return g;
  }

  private lightAt(x: number, y: number, z: number): number {
    let l = this.probe(x + 0.5, y + 0.5, z + 0.5);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) l = Math.max(l, this.probe(x + 0.5 + dx, y + 0.5, z + 0.5 + dz) * 0.9);
    return l;
  }

  private removeView(key: string): void {
    const v = this.views.get(key);
    if (!v) return;
    this.group.remove(v.obj);
    for (const m of v.mats) m.dispose();
    this.views.delete(key);
  }

  update(dt: number, camX: number, camY: number, camZ: number, maxDist: number): void {
    this.time += dt;
    const md2 = maxDist * maxDist;
    for (const v of this.views.values()) {
      const dx = v.x - camX, dy = v.y - camY, dz = v.z - camZ;
      const d2 = dx * dx + dy * dy + dz * dz;
      v.obj.visible = d2 < md2;
      if (!v.obj.visible) continue;
      if (v.flag && d2 < 40 * 40) v.flag.rotation.x = (-0.0125 + 0.01 * Math.cos((this.time / 5 + v.phase) * Math.PI * 2)) * Math.PI;
      v.lightT -= dt;
      if (v.lightT <= 0) {
        v.lightT = 0.4 + Math.random() * 0.2;
        v.light = this.lightAt(v.x, v.y, v.z);
        for (const m of v.mats) m.uniforms.uLight.value = Math.max(0.12, v.light);
      }
    }
  }

  count(): number { return this.views.size; }

  dispose(): void {
    for (const k of [...this.views.keys()]) this.removeView(k);
    for (const g of this.geo.values()) g.dispose();
    for (const t of this.texCache.values()) t.dispose();
  }
}
