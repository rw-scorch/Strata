import * as THREE from 'three';
import type { WorldUniforms } from './ChunkMaterial';
import type { BlockReader } from '../core/physics';
import { isSolid, BLOCKS, blockId, isBaseId, ID_LIMIT, CB, DRIP_DOWN, B, isSoulSand, CAMPFIRE_LIT, SU, OB } from '../core/blocks';
import { geyserAt, eruptionLeft, geyserHeight, type Geyser } from '../core/geyser';
import { SPARK_FRICTION, SPARK_GRAVITY, SWEEP_LIFE, type HitSpark } from '../core/sim/hitFx';

const MAX = 1400;

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; tile: number; su: number; sv: number; size: number; r: number; g: number; b: number; grav: number; bright: number; wander?: number; glow?: number; leaf?: boolean; anim?: number[]; whole?: boolean; drag?: number; }

export interface AmbientEnv { tick?: number; night: number; cave: number; rain: number; underwater: boolean; fx?: string | null; fxAmt?: number; day?: number; dust?: [number, number, number]; }
const LEAVES = new Uint8Array(ID_LIMIT);
const LEAF_FALL: [number, number, number][] = [[0.86, 0.42, 0.12], [0.95, 0.66, 0.2], [0.72, 0.2, 0.16], [0.9, 0.55, 0.18]];
for (const b of BLOCKS) if (b && isBaseId(b.id) && b.render === "leaves") LEAVES[b.id] = 1;

export class Particles {
  readonly points: THREE.Points;
  private ps: P[] = [];
  private pos = new Float32Array(MAX * 3);
  private data = new Float32Array(MAX * 4);
  private col = new Float32Array(MAX * 4);
  private geo: THREE.BufferGeometry;
  level: 'off' | 'low' | 'high' = 'high';
  fallingLeaves = true;
  tex: Record<string, number[]> = {};
  private sprite(name: string, r: number, g: number, b: number): Partial<P> {
    const a = this.tex[name];
    return a?.length ? { anim: a, tile: a[0], su: 4, r: 1, g: 1, b: 1 } : { r, g, b };
  }
  leafLook: ((id: number) => { tile: number; r: number; g: number; b: number }) | null = null;
  private leafT = 0;

  constructor(u: WorldUniforms) {
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aData', new THREE.BufferAttribute(this.data, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: u.uAtlas, uAtlasGrid: u.uAtlasGrid, uScale: { value: 600 }, uFogColor: u.uFogColor, uFogNear: u.uFogNear, uFogFar: u.uFogFar },
      vertexShader: `attribute vec4 aData; attribute vec4 aCol; uniform float uScale; varying vec4 vData; varying vec4 vCol; varying float vFog;
        void main(){ vData = aData; vCol = aCol; vec4 mv = modelViewMatrix * vec4(position,1.0); vFog = length(mv.xyz);
        gl_PointSize = max(1.0, aData.w * uScale / max(0.2, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D uAtlas; uniform vec2 uAtlasGrid; uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
        varying vec4 vData; varying vec4 vCol; varying float vFog;
        void main(){ vec4 c;
          if (vData.x >= 0.0) { float col = mod(vData.x, uAtlasGrid.x); float row = floor(vData.x / uAtlasGrid.x + 0.0001);
            vec2 f = vData.y > 3.5 ? gl_PointCoord : vec2(vData.y, vData.z) + gl_PointCoord * 0.25; c = texture2D(uAtlas, (vec2(col,row) + clamp(f, 0.02, 0.98)) / uAtlasGrid);
            if (c.a < 0.5) discard; c.rgb *= vCol.rgb; }
          else { c = vec4(vCol.rgb, 1.0); if (vData.y > 2.5) { vec2 cell = floor(gl_PointCoord * 8.0); vec2 q = (cell + 0.5) / 8.0; float r = length(q - 0.5); float n = fract(sin(dot(cell + vData.z, vec2(12.9898, 78.233))) * 43758.5453); if (r > 0.38 + n * 0.12) discard; c.rgb *= 0.8 + 0.2 * (1.0 - q.y) + n * 0.04; } else if (vData.y > 1.5) { float r = length(gl_PointCoord - 0.5); float a = (1.0 - r * 2.0) * 0.6; if (fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453) > a) discard; } else if (vData.y > 0.5) { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; c.rgb *= 1.0 - r * 1.4; } }
          c.rgb *= vCol.a;
          gl_FragColor = vec4(mix(c.rgb, uFogColor, smoothstep(uFogNear, uFogFar, vFog)), 1.0); }`,
      depthWrite: true,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.geo.setDrawRange(0, 0);
  }

  setScale(px: number): void { (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = px; }

  private add(p: P): void {
    if (this.level === 'off') return;
    if (this.ps.length >= MAX) { this.ps[this.head] = p; this.head = (this.head + 1) % MAX; return; }
    this.ps.push(p);
  }
  private head = 0;
  private ambT = 0;
  waterfallMist = false;
  private mistScanT = 9;
  private mistPts: number[] = [];
  private mistT = 0;
  private caveScanT = 9;
  private spores: number[] = [];
  private drips: number[] = [];
  private springs: Geyser[] = [];
  private geyserScanT = 9;
  private geyserAcc = new Map<string, number>();
  private sporeT = 0;
  private dripT = 0;
  private camps: number[] = [];
  private flies: number[] = [];
  private flyT = 0;
  private campT = 0;

  private geyserFx(dt: number, tick: number): void {
    const k = this.level === 'low' ? 0.35 : 1;
    for (const g of this.springs) {
      const key = `${g.x},${g.y},${g.z}`;
      let acc = (this.geyserAcc.get(key) ?? 0) + dt;
      const left = eruptionLeft(g, tick), H = geyserHeight(g), x0 = g.x + 0.5, z0 = g.z + 0.5;
      const rate = (left > 0 ? 70 : g.heat ? 3 : 4) * k;
      while (acc * rate >= 1) {
        acc -= 1 / rate;
        const ox = (Math.random() - 0.5) * 0.7, oz = (Math.random() - 0.5) * 0.7;
        if (left > 0) {
          const r = Math.random();
          if (r < 0.62) {
            const t = 0.9 + Math.random() * 0.5, up = Math.max(0.5, H - 0.5 - Math.random() * 2) / t;
            this.add({ x: x0 + ox * 1.1, y: g.top - 0.4, z: z0 + oz * 1.1, vx: ox * 0.45, vy: up, vz: oz * 0.3, life: 0, max: t, tile: -1, su: 3, sv: Math.random() * 64, size: 0.48 + Math.random() * 0.36 + g.n * 0.06, grav: 0, bright: 1.05, wander: 0.25, ...this.sprite('geyser_plume', 0.96, 0.97, 0.98) } as P);
          } else if (r < 0.84) {
            this.add({ x: x0 + ox * 1.4, y: g.top + H - 1 - Math.random() * 2, z: z0 + oz * 1.4, vx: ox * 2, vy: 0.3 + Math.random() * 0.4, vz: oz * 2, life: 0, max: 1.4 + Math.random(), tile: -1, su: 3, sv: Math.random() * 64, size: 0.8 + Math.random() * 0.6 + g.n * 0.1, grav: 0, bright: 1.05, wander: 0.5, ...this.sprite('geyser_poof', 0.97, 0.97, 0.98) } as P);
          } else {
            const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 1.2 * g.n;
            this.add({ x: x0, y: g.top + 0.05, z: z0, vx: Math.cos(a) * sp, vy: 0.2 + Math.random() * 0.3, vz: Math.sin(a) * sp, life: 0, max: 0.8 + Math.random() * 0.5, tile: -1, su: 3, sv: Math.random() * 64, size: 0.35 + Math.random() * 0.25, grav: 0, bright: 1, wander: 0.3, ...this.sprite('geyser_base', 0.93, 0.95, 0.96) } as P);
          }
        } else if (!g.heat && Math.random() < 0.5) {
          const a = Math.random() * Math.PI * 2, d = Math.random() * 3;
          this.add({ x: x0 + Math.cos(a) * d, y: g.top + 0.05, z: z0 + Math.sin(a) * d, vx: (Math.random() - 0.5) * 0.2, vy: 0.08 + Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.2, life: 0, max: 3 + Math.random() * 2.5, tile: -1, su: 3, sv: Math.random() * 64, size: 0.26 + Math.random() * 0.2, grav: -0.02, bright: 0.85, wander: 0.4, ...this.sprite('noxious_gas', 0.8, 0.84, 0.42) } as P);
        } else {
          this.add({ x: x0 + ox, y: g.y + 1.05, z: z0 + oz, vx: 0, vy: 1.4 + Math.random(), vz: 0, life: 0, max: Math.max(0.3, (g.top - g.y - 1) / 2), tile: -1, su: 1, sv: 0, size: 0.06, grav: 0, bright: 1, wander: 0.15, ...this.sprite('bubble', 0.85, 0.95, 1) } as P);
        }
      }
      this.geyserAcc.set(key, acc);
    }
    if (this.geyserAcc.size > 64) this.geyserAcc.clear();
  }

  ambient(dt: number, cx: number, cy: number, cz: number, env: AmbientEnv, world: BlockReader): void {
    if (this.level === 'off') return;
    this.ambT += dt;
    const rate = this.level === 'low' ? 0.08 : 0.035;
    while (this.ambT > rate) {
      this.ambT -= rate;
      const x = cx + (Math.random() - 0.5) * 28, z = cz + (Math.random() - 0.5) * 28, y = cy + (Math.random() - 0.4) * 12;
      const here = world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
      if (blockId(here) !== 0) continue;
      const roll = Math.random();
      const ff = env.fx === 'fireflies' ? (env.fxAmt ?? 0) : 0;
      if (env.night > 0.6 - ff * 0.3 && env.rain < 0.2 && !env.underwater && env.cave < 0.3 && roll < 0.35 + ff * 0.4) {
        let ground = false;
        for (let k = 1; k <= 3 && !ground; k++) ground = isSolid(world.getBlock(Math.floor(x), Math.floor(y) - k, Math.floor(z)));
        if (!ground) continue;
        this.add({ x, y, z, vx: 0, vy: 0, vz: 0, life: 0, max: 4 + Math.random() * 4, tile: -1, su: 1, sv: 0, size: 0.06, r: 0.75, g: 1, b: 0.35, grav: 0, bright: 1.8, wander: 0.8, glow: Math.random() * 6 });
      } else if (env.cave > 0.5 && roll < 0.5) {
        this.add({ x, y, z, vx: (Math.random() - 0.5) * 0.1, vy: (Math.random() - 0.5) * 0.06, vz: (Math.random() - 0.5) * 0.1, life: 0, max: 5 + Math.random() * 4, tile: -1, su: 1, sv: 0, size: 0.025, r: 0.8, g: 0.78, b: 0.72, grav: 0, bright: 0.5, wander: 0.08 });
      } else if (roll < 0.6 && env.cave < 0.5 && !this.fallingLeaves) {
        const above = world.getBlock(Math.floor(x), Math.floor(y) + 1, Math.floor(z));
        if (!LEAVES[blockId(above)]) continue;
        this.add({ x, y: Math.floor(y) + 0.95, z, vx: 0, vy: -0.4, vz: 0, life: 0, max: 6, tile: -1, su: 0, sv: 0, size: 0.07, r: 0.32, g: 0.5, b: 0.18, grav: 0, bright: 0.85, wander: 0.6 });
      }
    }
    if (env.fx?.startsWith('n:') && !env.underwater) this.netherFx(dt, cx, cy, cz, env.fx.slice(2), world);
    else if (env.fx && env.fx !== 'fireflies' && env.cave < 0.5 && !env.underwater) this.biomeFx(dt, cx, cy, cz, env, world);
    this.caveScanT += dt;
    if (this.caveScanT > 1.5) {
      this.caveScanT = 0;
      const sp: number[] = [], dr: number[] = [], cf: number[] = [], ff: number[] = [];
      const bx = Math.floor(cx), by = Math.floor(cy), bz = Math.floor(cz);
      for (let dz = -10; dz <= 10; dz++) for (let dx = -10; dx <= 10; dx++) for (let dy = -6; dy <= 10; dy++) {
        const v = world.getBlock(bx + dx, by + dy, bz + dz), id = blockId(v);
        if (id === CB.SPORE_BLOSSOM && sp.length < 60) sp.push(bx + dx, by + dy, bz + dz);
        else if (id === CB.POINTED_DRIPSTONE && (v >>> 8 & DRIP_DOWN) && ((v >>> 8) & 7) === 1 && dr.length < 90) dr.push(bx + dx, by + dy, bz + dz);
        else if ((id === CB.CAMPFIRE || id === CB.SOUL_CAMPFIRE) && ((v >>> 8) & CAMPFIRE_LIT) && cf.length < 48) cf.push(bx + dx, by + dy, bz + dz);
        else if (id === OB.FIREFLY_BUSH && ff.length < 60) ff.push(bx + dx, by + dy, bz + dz);
      }
      this.spores = sp; this.drips = dr; this.camps = cf; this.flies = ff;
    }
    if (this.flies.length && (env.night > 0.5 || env.cave > 0.5)) {
      this.flyT += dt * (this.flies.length / 3) * (this.level === 'low' ? 2 : 6);
      while (this.flyT >= 1) {
        this.flyT -= 1;
        const i = Math.floor(Math.random() * this.flies.length / 3) * 3;
        const fx = this.flies[i] + 0.5 + (Math.random() - 0.5) * 10, fy = this.flies[i + 1] + Math.random() * 5, fz = this.flies[i + 2] + 0.5 + (Math.random() - 0.5) * 10;
        if (blockId(world.getBlock(Math.floor(fx), Math.floor(fy), Math.floor(fz))) !== 0) continue;
        this.add({ x: fx, y: fy, z: fz, vx: 0, vy: 0, vz: 0, life: 0, max: 1.8 + Math.random() * 7, tile: -1, su: 1, sv: 0, size: 0.06, r: 0.75, g: 1, b: 0.35, grav: 0, bright: 1.8, wander: 0.8, glow: Math.random() * 6 });
      }
    }
    if (this.camps.length) {
      this.campT += dt * (this.camps.length / 3) * (this.level === 'low' ? 1.2 : 3);
      while (this.campT >= 1) {
        this.campT -= 1;
        const i = Math.floor(Math.random() * this.camps.length / 3) * 3;
        const g = 0.62 + Math.random() * 0.12;
        this.add({ x: this.camps[i] + 0.3 + Math.random() * 0.4, y: this.camps[i + 1] + 0.6, z: this.camps[i + 2] + 0.3 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 0.15, vy: 1.4 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.15, life: 0, max: 4 + Math.random() * 3, tile: -1, su: 2, sv: 0, size: 0.22 + Math.random() * 0.14, r: g, g, b: g, grav: -0.05, bright: 0.85, wander: 0.35, ...this.sprite('campfire_cosy_smoke', g, g, g) } as P);
      }
    }
    this.geyserScanT += dt;
    if (this.geyserScanT > 3) {
      this.geyserScanT = 0;
      const gs: Geyser[] = [];
      const bx = Math.floor(cx), by = Math.floor(cy), bz = Math.floor(cz);
      for (let dz = -24; dz <= 24; dz++) for (let dx = -24; dx <= 24; dx++) for (let dy = -20; dy <= 12 && gs.length < 24; dy++) {
        if (blockId(world.getBlock(bx + dx, by + dy, bz + dz)) !== SU.POTENT_SULFUR) continue;
        const g = geyserAt(world, bx + dx, by + dy, bz + dz);
        if (g) gs.push(g);
      }
      this.springs = gs;
    }
    if (this.springs.length) this.geyserFx(dt, env.tick ?? 0);
    if (this.spores.length && !env.underwater) {
      this.sporeT += dt * this.spores.length / 3 * (this.level === 'low' ? 1.5 : 5);
      while (this.sporeT >= 1) {
        this.sporeT -= 1;
        const i = Math.floor(Math.random() * this.spores.length / 3) * 3;
        this.add({ x: this.spores[i] + 0.5 + (Math.random() - 0.5) * 9, y: this.spores[i + 1] + 0.8 - Math.random() * 1.5, z: this.spores[i + 2] + 0.5 + (Math.random() - 0.5) * 9, vx: 0, vy: -0.25, vz: 0, life: 0, max: 7 + Math.random() * 4, tile: -1, su: 1, sv: 0, size: 0.025, r: 0.55, g: 0.9, b: 0.4, grav: 0, bright: 1.2, wander: 0.25 });
      }
    }
    if (this.drips.length && !env.underwater) {
      this.dripT += dt * this.drips.length / 3 * 0.35;
      while (this.dripT >= 1) {
        this.dripT -= 1;
        const i = Math.floor(Math.random() * this.drips.length / 3) * 3;
        this.add({ x: this.drips[i] + 0.5, y: this.drips[i + 1] + 0.3, z: this.drips[i + 2] + 0.5, vx: 0, vy: -0.2, vz: 0, life: 0, max: 2.2, tile: -1, su: 1, sv: 0, size: 0.035, r: 0.55, g: 0.7, b: 1, grav: 9, bright: 0.9 , ...this.sprite('falling_water', 0.55, 0.7, 1) } as P);
      }
    }
    this.mistScanT += dt;
    if (this.waterfallMist && this.mistScanT > 1.2) {
      this.mistScanT = 0;
      const pts: number[] = [];
      const bx = Math.floor(cx), by = Math.floor(cy), bz = Math.floor(cz);
      for (let dz = -14; dz <= 14 && pts.length < 96; dz++) for (let dx = -14; dx <= 14 && pts.length < 96; dx++) {
        let prevFall = false;
        for (let y = by + 12; y >= by - 12; y--) {
          const v = world.getBlock(bx + dx, y, bz + dz);
          const fall = blockId(v) === 12 && ((v >>> 8) & 8) !== 0;
          if (prevFall && !fall) { const X = bx + dx, Z = bz + dz; if (blockId(world.getBlock(X + 1, y + 1, Z)) === 0 || blockId(world.getBlock(X - 1, y + 1, Z)) === 0 || blockId(world.getBlock(X, y + 1, Z + 1)) === 0 || blockId(world.getBlock(X, y + 1, Z - 1)) === 0) pts.push(X, y + 1, Z); break; }
          prevFall = fall;
        }
      }
      this.mistPts = pts;
    }
    if (this.mistPts.length && !env.underwater) {
      this.mistT += dt;
      const n = this.mistPts.length / 3, mrate = (this.level === 'low' ? 0.12 : 0.03) / Math.min(4, Math.sqrt(n));
      while (this.mistT > mrate) {
        this.mistT -= mrate;
        const i = Math.floor(Math.random() * n) * 3;
        const a = Math.random() * Math.PI * 2, rr = 0.55 + Math.random() * 0.35, sp = 0.6 + Math.random() * 1.4;
        const px = this.mistPts[i] + 0.5 + Math.cos(a) * rr, py = this.mistPts[i + 1] + 0.1, pz = this.mistPts[i + 2] + 0.5 + Math.sin(a) * rr;
        if (Math.random() < 0.55) this.add({ x: px, y: py, z: pz, vx: Math.cos(a) * sp, vy: 1.6 + Math.random() * 1.8, vz: Math.sin(a) * sp, life: 0, max: 0.6 + Math.random() * 0.4, tile: -1, su: 0, sv: 0, size: 0.05 + Math.random() * 0.03, r: 0.9, g: 0.96, b: 1, grav: 9, bright: 1.25, wander: 0 });
        else this.add({ x: px, y: py + Math.random() * 0.6, z: pz, vx: Math.cos(a) * 0.5, vy: 0.5 + Math.random() * 0.5, vz: Math.sin(a) * 0.5, life: 0, max: 1.6 + Math.random() * 1.2, tile: -1, su: 2, sv: 0, size: 0.35 + Math.random() * 0.3, r: 0.92, g: 0.96, b: 1, grav: -0.1, bright: 1.15, wander: 0.5 });
      }
    }
    if (this.fallingLeaves && env.cave < 0.5 && !env.underwater) {
      this.leafT += dt;
      const lrate = (this.level === 'low' ? 0.05 : 0.016) * (env.rain > 0.3 ? 0.6 : 1);
      let tries = 0;
      while (this.leafT > lrate && tries++ < 40) {
        this.leafT -= lrate;
        const x = Math.floor(cx + (Math.random() - 0.5) * 40), z = Math.floor(cz + (Math.random() - 0.5) * 40);
        let y = Math.floor(cy + 10);
        let leaf = 0;
        for (let k = 0; k < 22; k++, y--) { const v = world.getBlock(x, y, z); if (LEAVES[blockId(v)]) { leaf = blockId(v); break; } }
        if (!leaf || blockId(world.getBlock(x, y - 1, z)) !== 0) continue;
        const look = this.leafLook?.(leaf) ?? { tile: -1, r: 0.36, g: 0.56, b: 0.2 };
        this.add({ x: x + Math.random(), y: y - 0.05, z: z + Math.random(), vx: (Math.random() - 0.5) * 0.4 + (env.rain > 0.3 ? 0.8 : 0.2), vy: -0.5 - Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.4, life: 0, max: 9 + Math.random() * 4, tile: look.tile, su: Math.floor(Math.random() * 3) * 0.25, sv: Math.floor(Math.random() * 3) * 0.25, size: 0.13 + Math.random() * 0.05, r: look.r, g: look.g, b: look.b, grav: 0, bright: 0.9, wander: 0.9, leaf: true });
      }
    }
  }

  private nfxT = 0;
  private netherFx(dt: number, cx: number, cy: number, cz: number, biome: string, world: BlockReader): void {
    const rate = ({ crimson_forest: 34, warped_forest: 30, soul_sand_valley: 22, basalt_deltas: 70, nether_wastes: 5 } as Record<string, number>)[biome] ?? 0;
    this.nfxT += dt * rate * (this.level === 'low' ? 0.35 : 1);
    let tries = 0;
    while (this.nfxT >= 1 && tries++ < 40) {
      this.nfxT -= 1;
      const x = cx + (Math.random() - 0.5) * 24, y = cy + (Math.random() - 0.4) * 14, z = cz + (Math.random() - 0.5) * 24;
      if (blockId(world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z))) !== 0) continue;
      const base = { x, y, z, life: 0, tile: -1, su: 1, sv: 0, grav: 0 };
      if (biome === 'crimson_forest') this.add({ ...base, vx: (Math.random() - 0.5) * 0.2, vy: -0.12 - Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.2, max: 6 + Math.random() * 4, size: 0.022 + Math.random() * 0.012, r: 0.85, g: 0.18, b: 0.16, bright: 1.1, wander: 0.2 });
      else if (biome === 'warped_forest') this.add({ ...base, vx: (Math.random() - 0.5) * 0.15, vy: 0.08 + Math.random() * 0.1, vz: (Math.random() - 0.5) * 0.15, max: 6 + Math.random() * 4, size: 0.022 + Math.random() * 0.012, r: 0.15, g: 0.85, b: 0.78, bright: 1.15, wander: 0.18 });
      else if (biome === 'soul_sand_valley') this.add({ ...base, vx: 0.25 + Math.random() * 0.2, vy: -0.2 - Math.random() * 0.15, vz: (Math.random() - 0.5) * 0.2, max: 5 + Math.random() * 4, size: 0.03 + Math.random() * 0.02, r: 0.62, g: 0.66, b: 0.68, bright: 0.8, wander: 0.3 });
      else if (biome === 'basalt_deltas') this.add({ ...base, vx: (Math.random() - 0.5) * 0.3, vy: -0.35 - Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.3, max: 4 + Math.random() * 3, size: 0.03 + Math.random() * 0.025, r: 0.88, g: 0.88, b: 0.9, bright: 0.85, wander: 0.35 });
      else this.add({ ...base, vx: (Math.random() - 0.5) * 0.2, vy: 0.3 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.2, max: 3 + Math.random() * 2, size: 0.025, r: 1, g: 0.55, b: 0.15, bright: 2, wander: 0.4, glow: Math.random() * 6 });
    }
  }

  private fxT = 0;
  private biomeFx(dt: number, cx: number, cy: number, cz: number, env: AmbientEnv, world: BlockReader): void {
    const amt = env.fxAmt ?? 1, day = env.day ?? 1, fx = env.fx;
    let rate = 0;
    if (fx === 'petals') rate = 22 * (1 - env.rain * 0.6);
    else if (fx === 'leaves') rate = 14 * (1 - env.rain * 0.4);
    else if (fx === 'spores') rate = 16;
    else if (fx === 'dust') rate = 14 * Math.max(0, day - 0.3) * (1 - env.rain);
    else if (fx === 'pollen') rate = 8 * Math.max(0, day - 0.4) * (1 - env.rain);
    else if (fx === 'sparkle') rate = 18 * (1 - env.rain);
    rate *= amt * (this.level === 'low' ? 0.35 : 1);
    if (rate <= 0) return;
    this.fxT += dt * rate;
    let tries = 0;
    while (this.fxT >= 1 && tries++ < 24) {
      this.fxT -= 1;
      const x = cx + (Math.random() - 0.5) * 30, z = cz + (Math.random() - 0.5) * 30;
      const y = fx === 'petals' || fx === 'leaves' || fx === 'sparkle' ? cy + 2 + Math.random() * 9 : cy - 2 + Math.random() * 7;
      const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
      if (blockId(world.getBlock(bx, by, bz)) !== 0) continue;
      let open = true;
      for (let k = 1; k < 12 && open; k++) { const id = blockId(world.getBlock(bx, by + k, bz)); if (id !== 0 && !LEAVES[id]) open = false; }
      if (!open && fx !== 'spores') continue;
      if (fx === 'petals') {
        const pk = Math.random();
        this.add({ x, y, z, vx: 0.35 + Math.random() * 0.3, vy: -0.45 - Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.3, life: 0, max: 10 + Math.random() * 5, tile: -1, su: 0, sv: 0, size: 0.045 + Math.random() * 0.02, r: 1, g: 0.66 + pk * 0.16, b: 0.8 + pk * 0.1, grav: 0, bright: 1.05, wander: 0.7, leaf: true });
      } else if (fx === 'leaves') {
        const c = LEAF_FALL[Math.floor(Math.random() * LEAF_FALL.length)];
        this.add({ x, y, z, vx: 0.2 + Math.random() * 0.35, vy: -0.55 - Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.4, life: 0, max: 9 + Math.random() * 5, tile: -1, su: 0, sv: 0, size: 0.05 + Math.random() * 0.025, r: c[0], g: c[1], b: c[2], grav: 0, bright: 0.95, wander: 0.9, leaf: true });
      } else if (fx === 'spores') {
        this.add({ x, y, z, vx: (Math.random() - 0.5) * 0.1, vy: 0.08 + Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.1, life: 0, max: 6 + Math.random() * 5, tile: -1, su: 1, sv: 0, size: 0.03 + Math.random() * 0.015, r: 0.82, g: 0.72, b: 0.95, grav: -0.01, bright: 0.9 + env.night * 0.6, wander: 0.12, glow: Math.random() * 6 });
      } else if (fx === 'dust') {
        const c = env.dust ?? [0.95, 0.8, 0.6];
        this.add({ x, y, z, vx: 0.9 + Math.random() * 0.8, vy: (Math.random() - 0.5) * 0.15, vz: 0.3 + (Math.random() - 0.5) * 0.4, life: 0, max: 5 + Math.random() * 3, tile: -1, su: 2, sv: 0, size: 0.06 + Math.random() * 0.06, r: c[0], g: c[1], b: c[2], grav: 0, bright: 0.85, wander: 0.25 });
      } else if (fx === 'pollen') {
        this.add({ x, y, z, vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.3) * 0.08, vz: (Math.random() - 0.5) * 0.15, life: 0, max: 6 + Math.random() * 4, tile: -1, su: 1, sv: 0, size: 0.018 + Math.random() * 0.01, r: 1, g: 0.97, b: 0.75, grav: 0, bright: 1.3, wander: 0.18 });
      } else if (fx === 'sparkle') {
        this.add({ x, y, z, vx: 0.08, vy: -0.12 - Math.random() * 0.08, vz: 0, life: 0, max: 6 + Math.random() * 4, tile: -1, su: 0, sv: 0, size: 0.02, r: 0.92, g: 0.96, b: 1, grav: 0, bright: 2.2, wander: 0.08, glow: Math.random() * 6 });
      }
    }
  }

  blockBreak(x: number, y: number, z: number, tile: number, tint: [number, number, number] | null, bright: number, many = true): void {
    if (this.level === 'off') return;
    const n = this.level === 'low' ? (many ? 6 : 2) : (many ? 18 : 4);
    for (let i = 0; i < n; i++) {
      this.add({
        x: x + (Math.random() - 0.5) * 0.8, y: y + (Math.random() - 0.5) * 0.8, z: z + (Math.random() - 0.5) * 0.8,
        vx: (Math.random() - 0.5) * 4, vy: Math.random() * 4 + 1, vz: (Math.random() - 0.5) * 4,
        life: 0, max: 0.5 + Math.random() * 0.7, tile, su: Math.floor(Math.random() * 3) * 0.25, sv: Math.floor(Math.random() * 3) * 0.25,
        size: 0.09 + Math.random() * 0.05, r: tint ? tint[0] : 1, g: tint ? tint[1] : 1, b: tint ? tint[2] : 1, grav: 18, bright,
      });
    }
  }

  private cols: [number, number, number, number, number][] = [];
  private colScan = 0;
  private colEmit = 0;

  bubbles(dt: number, cx: number, cy: number, cz: number, world: BlockReader): void {
    if (this.level === 'off') return;
    this.colScan -= dt;
    if (this.colScan <= 0) {
      this.colScan = 0.6;
      this.cols.length = 0;
      const bx = Math.floor(cx), by = Math.floor(cy), bz = Math.floor(cz);
      for (let dz = -10; dz <= 10 && this.cols.length < 48; dz++) for (let dx = -10; dx <= 10 && this.cols.length < 48; dx++) {
        for (let y = by - 14; y <= by + 4; y++) {
          const bv = world.getBlock(bx + dx, y, bz + dz), id = blockId(bv);
          if (!isSoulSand(bv) && id !== B.MAGMA_BLOCK) continue;
          const src = (w: number) => blockId(w) === B.WATER && ((w >>> 8) & 255) === 0;
          if (!src(world.getBlock(bx + dx, y + 1, bz + dz))) continue;
          let top = y + 1;
          while (top < y + 48 && src(world.getBlock(bx + dx, top + 1, bz + dz))) top++;
          this.cols.push([bx + dx, y + 1, bz + dz, top + 1, id === B.MAGMA_BLOCK ? -1 : 1]);
          break;
        }
      }
    }
    if (!this.cols.length) return;
    this.colEmit += dt * this.cols.length * (this.level === 'low' ? 3 : 8);
    while (this.colEmit >= 1) {
      this.colEmit--;
      const [x, y0, z, y1, dir] = this.cols[Math.floor(Math.random() * this.cols.length)];
      const h = y1 - y0;
      const sy = dir > 0 ? y0 + Math.random() * h * 0.5 : y0 + h * (0.5 + Math.random() * 0.5);
      const vy = dir > 0 ? 2.5 + Math.random() : -1.2 - Math.random() * 0.6;
      this.add({ x: x + 0.2 + Math.random() * 0.6, y: sy, z: z + 0.2 + Math.random() * 0.6, vx: 0, vy, vz: 0, life: 0, max: Math.min(2.5, Math.max(0.3, dir > 0 ? (y1 - sy) / vy : (sy - y0) / -vy)), tile: -1, su: 0, sv: 0, size: 0.05 + Math.random() * 0.04, r: 0.85, g: 0.95, b: 1, grav: 0, bright: 1.2, wander: 0.4 , ...this.sprite('bubble', 0.8, 0.9, 1) } as P);
    }
  }

  puff(x: number, y: number, z: number, r: number, g: number, b: number, n: number, speed = 1.5, grav = -1, size = 0.12, life = 0.9, sprite?: string): void {
    if (this.level === 'off') return;
    const spr = sprite && this.tex[sprite]?.length ? this.sprite(sprite, r, g, b) : null;
    if (spr) size *= 1.8;
    const count = this.level === 'low' ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      this.add({
        x: x + (Math.random() - 0.5) * 0.5, y: y + (Math.random() - 0.5) * 0.5, z: z + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * speed, vy: (Math.random() - 0.2) * speed, vz: (Math.random() - 0.5) * speed,
        life: 0, max: life * (0.6 + Math.random() * 0.6), tile: -1, su: 0, sv: 0, size: size * (0.7 + Math.random() * 0.6),
        r, g, b, grav, bright: 1, ...spr,
      });
    }
  }

  sparks(kind: 'crit' | 'magic' | 'dmg', list: HitSpark[]): void {
    if (this.level === 'off') return;
    const name = kind === 'crit' ? 'crit' : kind === 'magic' ? 'enchanted_hit' : 'damage_indicator';
    const tiles = this.tex[name];
    const step = this.level === 'low' ? 3 : 1;
    for (let i = 0; i < list.length; i += step) {
      const q = list[i], f = q.tint;
      const [r, g, b] = kind === 'magic' ? [f * 0.3, f * 0.8, f] : kind === 'dmg' ? [1, 1, 1] : [f, f, f];
      const size = (0.1 * (Math.random() * 0.5 + 0.5) * 2 * 0.75 * 2) / 1.27;
      this.add({ x: q.x, y: q.y, z: q.z, vx: q.vx, vy: q.vy, vz: q.vz, life: 0, max: q.life, tile: tiles?.length ? tiles[Math.floor(Math.random() * tiles.length)] : -1, su: tiles?.length ? 4 : 0, sv: 0, size: tiles?.length ? size : size * 0.6, r, g, b, grav: SPARK_GRAVITY, bright: 1.15, drag: SPARK_FRICTION });
    }
  }

  sweep(x: number, y: number, z: number, quad: number): void {
    if (this.level === 'off') return;
    const tiles = this.tex.sweep_attack, f = Math.random() * 0.6 + 0.4;
    if (!tiles?.length) { this.puff(x, y, z, f, f, f, 14, 1.5, 1, 0.08, 0.35); return; }
    this.add({ x, y, z, vx: 0, vy: 0, vz: 0, life: 0, max: SWEEP_LIFE, tile: tiles[0], su: 4, sv: 0, anim: tiles, size: (quad * 2) / 1.27, r: f, g: f, b: f, grav: 0, bright: 1.2 });
  }

  update(dt: number, world: BlockReader): void {
    let n = 0;
    const ps = this.ps;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life = p.life === 0 ? Math.min(dt, p.max * 0.5) : p.life + dt;
      if (p.life >= p.max) continue;
      if (p.wander) {
        p.vx += (Math.random() - 0.5) * p.wander * dt * 6; p.vz += (Math.random() - 0.5) * p.wander * dt * 6; p.vy += (Math.random() - 0.5) * p.wander * dt * 3;
        const damp = Math.max(0, 1 - dt * 1.5); p.vx *= damp; p.vz *= damp; if (!p.grav && !p.leaf) p.vy *= damp;
        if (p.leaf) { p.vy = Math.max(-0.9, Math.min(-0.25, p.vy)); p.vx += Math.sin(p.life * 2.3 + p.max) * dt * 0.8; }
      }
      p.vy -= p.grav * dt;
      if (p.drag !== undefined) { const k = Math.pow(p.drag, dt * 20); p.vx *= k; p.vy *= k; p.vz *= k; }
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
      if ((p.grav > 0 || p.wander) && isSolid(world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) {
        p.vx *= 0.3; p.vz *= 0.3; p.vy = 0;
        if (p.wander && p.life < p.max - 0.6) p.max = p.life + (p.leaf ? 2.5 : 0.6);
      } else { p.x = nx; p.y = ny; p.z = nz; }
      ps[n] = p;
      const fade = p.glow !== undefined ? Math.max(0, Math.sin(p.life * 2.2 + p.glow)) * Math.min(1, (p.max - p.life) * 2, p.life * 2) : 1;
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      if (p.anim) { this.data[n * 4] = p.anim[Math.min(p.anim.length - 1, Math.floor(p.life / p.max * p.anim.length))]; this.data[n * 4 + 1] = 4; this.data[n * 4 + 2] = 0; this.data[n * 4 + 3] = p.size; }
      else { this.data[n * 4] = p.tile; this.data[n * 4 + 1] = p.su; this.data[n * 4 + 2] = p.sv; this.data[n * 4 + 3] = p.size * (p.tile < 0 && !p.wander ? 1 - p.life / p.max * 0.5 : 1); }
      this.col[n * 4] = p.r; this.col[n * 4 + 1] = p.g; this.col[n * 4 + 2] = p.b; this.col[n * 4 + 3] = p.bright * fade;
      n++;
    }
    ps.length = n;
    if (this.head >= n) this.head = 0;
    this.geo.setDrawRange(0, n);
    for (const name of ['position', 'aData', 'aCol']) {
      const a = this.geo.getAttribute(name) as THREE.BufferAttribute;
      a.clearUpdateRanges();
      if (n) a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
