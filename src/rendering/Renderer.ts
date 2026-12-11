import type { EarthSpec } from '../core/earth/projection';
import { LightVolume, VOL_X, VOL_Y, VOL_Z, type RawChunk } from './lightVolume';
import { allBits, hasBit, withBit } from '../core/bits';
import { BlueprintGhost } from './BlueprintGhost';
import type { BlockArray } from '../core/chunk';
import * as THREE from 'three';
import { Atmosphere } from './Atmosphere';
import { WORLD_HEIGHT } from '../core/constants';
import { TerrainBatch } from './TerrainBatch';
import { createWorldUniforms, createChunkMaterial, chunkGeometry, DEPTH_MATERIAL, WorldUniforms, createTerrainDepthMaterial, setChunkFx, FX_LOW } from './ChunkMaterial';
import { PostFX } from './PostFX';
import { deriveGfx, GfxConfig } from './Graphics';
import type { Settings } from '../storage/Settings';
import { POS_SCALE, SECTIONS, Y_BIAS, facePair, spliceMesh } from './Mesher';
import { LodManager, LOD_SAMPLES, LOD_SPLIT } from './lod/LodManager';
import { WaypointBeams } from './WaypointBeams';
import { BorderWall } from './BorderWall';
import type { ArenaKind } from '../core/labs/minigames/arena';
import type { MeshResult } from './Mesher';
import { Sky, computeSky, SkyState } from './Sky';
import { Explosions } from './Explosions';
import { Particles } from './Particles';
import { Weather } from './Weather';
import { EntityRenderer, LightProbe } from './EntityRenderer';
import { MovingBlocks } from './MovingBlocks';
import { ChestRenderer } from './ChestRenderer';
import { SignRenderer } from './SignRenderer';
import { DecorRenderer } from './DecorRenderer';
import type { TextureAtlas } from '../resources/TextureAtlas';
import { getItem, I, isMapItem } from '../core/items';
import { firstPersonArmMatrix, heldItemMatrix } from './VanillaModels';
import { beamSections, BeamSection } from '../core/sim/veil';

interface ChunkMeshes { cx: number; cz: number; vis: Uint16Array | null; mask: number; nm: number; chests: Int32Array | null; signs: Int32Array | null; cages: Int32Array | null; }

const OPP = [1, 0, 3, 2, 5, 4];
const DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const cnum = (cx: number, cz: number) => (cx + 32768) * 65536 + (cz + 32768);

export interface FrameEnv {
  dark?: number;
  fog?: boolean;
  time: number;
  rain: number;
  thunder: number;
  underwater: boolean;
  inLava: boolean;
  renderDistance: number;
  flash: number;
  cave?: number;
  lensRain?: number;
  wind?: number;
  nether?: boolean;
  netherFog?: [number, number, number];
  end?: boolean;
}

const ZERO = new THREE.Vector3(), UP_Y = new THREE.Vector3(0, 1, 0), UP_Z = new THREE.Vector3(0, 0, 1);

const LANCE_POSE = [0, -0.02, 0, 0.9, -0.45, 0.95];

const mapTmp = new THREE.Object3D();
function mapHoldMatrix(out: THREE.Matrix4, x: number, y: number, z: number, size: number): void {
  mapTmp.position.set(x, y, z);
  mapTmp.rotation.set(-0.5, 0, 0);
  mapTmp.scale.setScalar(size);
  mapTmp.updateMatrix();
  out.copy(mapTmp.matrix);
}

export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly ghost: BlueprintGhost;
  readonly uniforms: WorldUniforms;
  readonly terrain = new THREE.Group();
  readonly sky: Sky;
  readonly particles: Particles;
  readonly explosions: Explosions;
  readonly weather: Weather;
  readonly entities: EntityRenderer;
  readonly moving: MovingBlocks;
  readonly chests: ChestRenderer;
  readonly signs: SignRenderer;
  readonly decor: DecorRenderer;
  atlas: TextureAtlas;
  private mats: { opaque: THREE.ShaderMaterial; cutout: THREE.ShaderMaterial; trans: THREE.ShaderMaterial };
  private moveMats: { opaque: THREE.ShaderMaterial; cutout: THREE.ShaderMaterial; trans: THREE.ShaderMaterial };
  private batches: TerrainBatch[];
  private chunks = new Map<string, ChunkMeshes>();
  private cageLists = new Map<string, Int32Array>();
  private cageOn = new Set<string>();
  private cageT = 0;
  private byNum = new Map<number, ChunkMeshes>();
  private frustum = new THREE.Frustum();
  private projView = new THREE.Matrix4();
  private box = new THREE.Box3();
  private visKeyNow = new Float64Array(9);
  private visKeyLast = new Float64Array(9).fill(NaN);
  private visDirty = true;
  private visStamp = new Uint32Array(0);
  private visDirs = new Uint8Array(0);
  private visQ = new Int32Array(0);
  private visEntry = new Uint8Array(0);
  private visProc = new Uint32Array(0);
  private stamp = 0;
  cullRadius = 8;
  lod: LodManager | null = null;
  readonly beams = new WaypointBeams();
  selfSkin: { png: string; slim: boolean } | null = null;
  refreshHand(): void { this.handItemId = -2; }
  private lodScene = new THREE.Scene();
  private lodCam = new THREE.PerspectiveCamera(70, 1, 2, 10000);
  private lodWorld: { seed: number; arena: ArenaKind | null; climate?: number; studio?: boolean; realistic?: boolean; earth?: EarthSpec | null; continuum?: boolean } | null = null;
  private lodOn = false;
  private lodHook: THREE.Mesh | null = null;
  private lightVol: LightVolume | null = null;
  private volTex: [THREE.Data3DTexture, THREE.Data3DTexture] | null = null;
  private volAt = 0;
  private volDirty = true;
  private volSun = new THREE.Vector3(0, 1, 0);
  volMs = 0;
  lightSource: RawChunk | null = null;
  deferLod = true;
  lodDeferred = false;
  caveCulling = true;
  visibleSections = 0;
  private outline: THREE.LineSegments;
  private crack: THREE.Mesh;
  private crackMat: THREE.ShaderMaterial;
  private handScene = new THREE.Scene();
  private handCam: THREE.PerspectiveCamera;
  private hand = new THREE.Group();
  private handItem: THREE.Object3D | null = null;
  private handItemId = -2;
  private offHand = new THREE.Group();
  private offItem: THREE.Object3D | null = null;
  private offItemId = -1;
  private mainId = -1;
  blocking = false;
  private handSkin = 0;
  private armVanilla = false;
  private shadowRT: THREE.WebGLRenderTarget | null = null;
  private shadowCam = new THREE.OrthographicCamera(-48, 48, 48, -48, 1, 400);
  private shadowSun = new THREE.Vector3();
  private shadowBasis = new THREE.Matrix4();
  private tmpA = new THREE.Vector3(); private tmpB = new THREE.Vector3(); private tmpC = new THREE.Vector3(); private tmpD = new THREE.Vector3();
  private terrainDepth: THREE.ShaderMaterial;
  shadows = false;
  private gfx: GfxConfig;
  private post: PostFX | null = null;
  private postKey = '';
  private pressure = 0;
  private slowT = 0;
  private settingsRef: Settings | null = null;
  private tmpV = new THREE.Vector3();
  private viewW = 1;
  private viewH = 1;
  private resScale = 1;
  maxResScale = 1;
  adaptive = true;
  private frameTimes: number[] = [];
  private lastAdapt = 0;
  skyState: SkyState = computeSky(6000, 0, 0);
  readonly atmo = new Atmosphere();
  private heatU = { value: 0 };
  handSwing = 0;
  handEat = 0;
  lance = 0;
  lancePose: number[] | null = null;
  lanceShake = 0;
  private lanceK = 0;
  handBob = 0;
  showHand = true;
  thirdPerson = false;
  private overlay: HTMLDivElement;
  private waterVision = 0;
  drawCalls = 0;
  triangles = 0;

  constructor(canvas: HTMLCanvasElement, atlas: TextureAtlas, probe: LightProbe, overlay: HTMLDivElement) {
    this.overlay = overlay;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, preserveDrawingBuffer: false });
    this.gfx = { post: null, fx: FX_LOW, shadowRes: 0, shadowDist: 48, entityShadows: false, lodScale: 1, lensRain: false };
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.autoClear = false;
    this.gl.setClearColor(0x87b5ff, 1);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1000);
    this.camera.rotation.order = 'YXZ';
    this.handCam = new THREE.PerspectiveCamera(70, 1, 0.01, 10);
    this.atlas = atlas;
    this.uniforms = createWorldUniforms();
    this.applyAtlasUniforms();
    this.mats = { opaque: createChunkMaterial(this.uniforms, 'opaque'), cutout: createChunkMaterial(this.uniforms, 'cutout'), trans: createChunkMaterial(this.uniforms, 'trans') };
    this.terrainDepth = createTerrainDepthMaterial(this.uniforms);
    this.sky = new Sky(atlas);
    this.particles = new Particles(this.uniforms);
    this.particles.tex = atlas.particleTiles;
    this.explosions = new Explosions(this.uniforms);
    this.weather = new Weather();
    this.entities = new EntityRenderer(this.uniforms, atlas, probe);
    this.entities.particles = this.particles;
    this.chests = new ChestRenderer(this.uniforms, atlas, probe);
    this.signs = new SignRenderer(this.uniforms, atlas, probe);
    this.decor = new DecorRenderer(this.uniforms, atlas, probe);
    this.decor.itemModel = (id) => this.entities.itemModel(id);
    this.decor.statueModel = (st, pose) => this.entities.statueModel(st, pose);
    this.moveMats = { opaque: createChunkMaterial(this.uniforms, 'opaque'), cutout: createChunkMaterial(this.uniforms, 'cutout'), trans: createChunkMaterial(this.uniforms, 'trans') };
    this.moving = new MovingBlocks(this.moveMats);
    this.batches = [new TerrainBatch(this.terrain, this.mats.opaque, 0, false), new TerrainBatch(this.terrain, this.mats.cutout, 1, false), new TerrainBatch(this.terrain, this.mats.trans, 2, true)];
    canvas.addEventListener('webglcontextrestored', () => { for (const b of this.batches) b.invalidate(); });
    this.ghost = new BlueprintGhost(this.uniforms);
    this.entities.cull = (x, y, z) => this.sectionVisible(x, y, z);
    this.particles.leafLook = (id) => {
      const d = this.atlas.data;
      const tile = d.blockTiles[id * 8 + 2];
      const tint = d.tintTable[id * 2];
      const c = tint === 3 ? [128, 167, 85] : tint === 4 ? [97, 153, 97] : tint ? [104, 168, 52] : [255, 255, 255];
      return { tile, r: c[0] / 255, g: c[1] / 255, b: c[2] / 255 };
    };
    this.scene.add(this.sky.group, this.terrain, this.sky.cloudMesh, this.particles.points, this.explosions.points, this.weather.group, this.entities.group, this.chests.group, this.signs.group, this.decor.group, this.moving.group, this.ghost.group);
    const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.outline = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }));
    this.outline.visible = false;
    this.outline.renderOrder = 10;
    this.crackMat = new THREE.ShaderMaterial({
      uniforms: { uAtlas: this.uniforms.uAtlas, uAtlasGrid: this.uniforms.uAtlasGrid, uTile: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D uAtlas; uniform vec2 uAtlasGrid; uniform float uTile; varying vec2 vUv;
        void main(){ float col = mod(uTile, uAtlasGrid.x); float row = floor(uTile / uAtlasGrid.x + 0.0001);
        vec4 c = texture2D(uAtlas, (vec2(col,row) + clamp(vec2(vUv.x, 1.0 - vUv.y), 0.01, 0.99)) / uAtlasGrid);
        if (c.a < 0.1) discard; gl_FragColor = vec4(c.rgb * 0.3, c.a * 0.85); }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.crackMat);
    this.crack.visible = false;
    this.crack.renderOrder = 9;
    this.scene.add(this.outline, this.crack, this.beams.group, this.borderWall.group);
    for (const o of [this.outline, this.crack, this.particles.points, this.explosions.points]) o.layers.set(2);
    this.weather.group.traverse((o) => o.layers.set(2));
    this.uniforms.uCloudMap.value = atlas.cloudTexture;
    this.handScene.add(this.hand);
    this.handScene.add(this.offHand);
    this.handScene.add(new THREE.AmbientLight(0xffffff, 1));
    this.resize();
  }

  private applyAtlasUniforms(): void {
    const d = this.atlas.data;
    this.uniforms.uAtlas.value = this.atlas.texture;
    this.uniforms.uAtlasGrid.value.set(d.cols, d.rows);
    this.uniforms.uTexel.value = 0.5 / d.tileSize;
    this.uniforms.uCloudMap.value = this.atlas.cloudTexture;
  }

  applyGraphics(s: Settings): void {
    this.settingsRef = s;
    this.gfx = deriveGfx(s, this.pressure);
    const g = this.gfx;
    this.shadows = g.shadowRes > 0;
    setChunkFx(this.mats.opaque, g.fx, 'opaque');
    setChunkFx(this.mats.cutout, g.fx, 'cutout');
    setChunkFx(this.mats.trans, g.fx, 'trans');
    setChunkFx(this.moveMats.opaque, g.fx, 'opaque');
    setChunkFx(this.moveMats.cutout, g.fx, 'cutout');
    setChunkFx(this.moveMats.trans, g.fx, 'trans');
    this.uniforms.uLodScale.value = g.lodScale;
    this.uniforms.uCloudShadow.value = g.fx.cloudShadows && !g.post?.volClouds ? 1 : 0;
    if (this.shadowRT && this.shadowRT.width !== g.shadowRes) { this.shadowRT.dispose(); this.shadowRT = null; }
    const key = g.post ? `${g.post.msaa}|${g.post.sceneTextures}` : '';
    if (key !== this.postKey) {
      this.post?.dispose();
      this.post = g.post ? new PostFX(this.gl, g.post) : null;
      this.post?.bindAtmo(this.uniforms, this.heatU);
      this.postKey = key;
    } else if (this.post && g.post) this.post.cfg = g.post;
    this.uniforms.uEmitBoost.value = this.post?.hdr ? 1.6 : 1.0;
    this.caveCulling = s.caveCulling !== false;
    this.visDirty = true;
    this.configureLod();
    this.resize();
  }

  setLodWorld(seed: number, arena: ArenaKind | null, climate?: number, studio = false, realistic = false, earth: EarthSpec | null = null, continuum = false): void {
    this.lodWorld = { seed, arena, climate, studio, realistic, earth, continuum };
    this.configureLod();
  }

  private configureLod(): void {
    const s = this.settingsRef;
    const dist = s && this.lodWorld && !this.lodWorld.arena ? s.lodDistance ?? 0 : 0;
    if (!dist) {
      if (this.lod) { this.lodScene.remove(this.lod.group); this.lod.dispose(); this.lod = null; }
      return;
    }
    if (!this.lod) {
      this.lod = new LodManager(this.lodWorld!.seed, this.lodWorld!.arena, this.atlas.lodColors(), this.uniforms, this.lodWorld!.climate, this.lodWorld!.studio, this.lodWorld!.realistic, this.lodWorld!.earth ?? null, !!this.lodWorld!.continuum);
      this.lodScene.add(this.lod.group);
    }
    this.lod.configure(Math.max(dist, (s!.renderDistance + 2)), LOD_SAMPLES[s!.lodQuality ?? 'medium'], LOD_SPLIT[s!.lodQuality ?? 'medium']);
  }

  disposeLod(): void {
    if (this.lod) { this.lodScene.remove(this.lod.group); this.lod.dispose(); this.lod = null; }
    this.lodWorld = null;
  }

  private placeSky(inLod: boolean): void {
    if (inLod === this.lodOn) return;
    this.lodOn = inLod;
    if (inLod) this.lodScene.add(this.sky.group); else this.scene.add(this.sky.group);
  }

  private drawLod(): void {
    const c = this.camera, l = this.lodCam;
    l.position.copy(c.position).sub(this.origin); l.quaternion.copy(c.quaternion);
    l.fov = c.fov; l.aspect = c.aspect; l.near = 2; l.far = (this.lod?.distance ?? 1000) + 600;
    l.updateProjectionMatrix(); l.updateMatrixWorld();
    const lg = this.lod!.group, sg = this.sky.group, skyVis = sg.visible;
    lg.visible = false;
    if (skyVis) this.gl.render(this.lodScene, l);
    lg.visible = true; sg.visible = false;
    this.gl.clearDepth();
    this.gl.render(this.lodScene, l);
    sg.visible = skyVis;
    if (this.post) this.post.captureLod(l, this.post.sceneRT);
    this.gl.clearDepth();
  }

  private updateLightVolume(): void {
    const u = this.uniforms;
    if (!this.gfx.fx.colorLight || !this.lightSource) { u.uVolOn.value = 0; return; }
    const v = (this.lightVol ??= new LightVolume());
    const c = this.camera.position, now = performance.now();
    const sd = this.skyState.sunDir, up = sd.y > 0.05 ? 1 : -1;
    const lx = sd.x * up, ly = Math.max(0.12, sd.y * up), lz = sd.z * up, ll = Math.hypot(lx, ly, lz);
    const first = !this.volTex;
    const moved = first || Math.abs(c.x - (v.ox + VOL_X / 2)) > 8 || Math.abs(c.y - (v.oy + VOL_Y / 2)) > 6 || Math.abs(c.z - (v.oz + VOL_Z / 2)) > 8;
    const turned = this.volSun.x * (lx / ll) + this.volSun.y * (ly / ll) + this.volSun.z * (lz / ll) < 0.997;
    if ((moved || turned || this.volDirty) && now - this.volAt > (moved ? 120 : 450)) {
      this.volAt = now; this.volDirty = false;
      this.volSun.set(lx / ll, ly / ll, lz / ll);
      if (!v.albedo && this.atlas) v.albedo = this.atlas.lodColors();
      const t0 = performance.now();
      v.compute(this.lightSource, moved ? c.x : v.ox + VOL_X / 2, moved ? c.y : v.oy + VOL_Y / 2, moved ? c.z : v.oz + VOL_Z / 2, [this.volSun.x, this.volSun.y, this.volSun.z]);
      this.volMs = performance.now() - t0;
      if (!this.volTex) {
        const mk = (d: Uint8Array) => { const t = new THREE.Data3DTexture(d, VOL_X, VOL_Y, VOL_Z); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.colorSpace = THREE.NoColorSpace; return t; };
        this.volTex = [mk(v.block), mk(v.sky)];
        u.uLightVol.value = this.volTex[0]; u.uSkyVol.value = this.volTex[1];
      }
      this.volTex[0].needsUpdate = true; this.volTex[1].needsUpdate = true;
    }
    u.uVolMin.value.set(v.ox - this.origin.x, v.oy, v.oz - this.origin.z);
    u.uVolOn.value = this.volTex && (v.emitters > 0 || v.tinted > 0 || v.bounced > 0) ? 1 : 0;
  }

  private ensureLodHook(): THREE.Mesh {
    if (this.lodHook) return this.lodHook;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const h = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, colorWrite: false }));
    h.frustumCulled = false;
    h.renderOrder = -1e9;
    h.visible = false;
    h.onBeforeRender = () => this.drawLodBehind();
    this.scene.add(h);
    this.lodHook = h;
    return h;
  }

  private drawLodBehind(): void {
    if (!this.lod) return;
    const glc = this.gl.getContext(), info = this.gl.info;
    const calls = info.render.calls, tris = info.render.triangles, auto = info.autoReset;
    info.autoReset = false;
    const c = this.camera, l = this.lodCam;
    l.position.copy(c.position).sub(this.origin); l.quaternion.copy(c.quaternion);
    l.fov = c.fov; l.aspect = c.aspect; l.near = 2; l.far = this.lod.distance + 600;
    l.updateProjectionMatrix(); l.updateMatrixWorld();
    const lg = this.lod.group, sg = this.sky.group, skyVis = sg.visible;
    glc.depthRange(LOD_DEPTH_SPLIT, 1);
    sg.visible = false; lg.visible = true;
    this.gl.render(this.lodScene, l);
    if (skyVis) {
      const dome = this.sky.dome.material as THREE.Material, was = dome.depthTest;
      dome.depthTest = true;
      glc.depthRange(1, 1);
      lg.visible = false; sg.visible = true;
      this.gl.render(this.lodScene, l);
      dome.depthTest = was;
    }
    lg.visible = true; sg.visible = skyVis;
    glc.depthRange(0, LOD_DEPTH_SPLIT);
    info.render.calls = calls; info.render.triangles = tris; info.autoReset = auto;
  }

  get postActive(): boolean { return !!this.post; }
  get pressureLevel(): number { return this.pressure; }

  capturePanorama(x: number, y: number, z: number, size = 512): string[] | null {
    try {
      const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.UnsignedByteType });
      const cc = new THREE.CubeCamera(0.1, 1000, rt);
      cc.position.set(x, y, z);
      const skyWasLod = this.lodOn;
      this.placeSky(false);
      const outline = this.outline.visible, crack = this.crack.visible, ent = this.entities.group.visible;
      this.outline.visible = this.crack.visible = false;
      this.scene.add(cc);
      this.scene.updateMatrixWorld(true);
      cc.update(this.gl, this.scene);
      this.scene.remove(cc);
      this.placeSky(skyWasLod);
      this.outline.visible = outline; this.crack.visible = crack; this.entities.group.visible = ent;
      const buf = new Uint8Array(size * size * 4);
      const out: string[] = [];
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d')!;
      for (let f = 0; f < 6; f++) {
        this.gl.readRenderTargetPixels(rt as unknown as THREE.WebGLRenderTarget, 0, 0, size, size, buf, f);
        const img = g.createImageData(size, size);
        img.data.set(buf);
        for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
        g.putImageData(img, 0, 0);
        out.push(c.toDataURL('image/jpeg', 0.82));
      }
      rt.dispose();
      return out;
    } catch (e) {
      console.warn('panorama capture failed', e);
      return null;
    }
  }

  setAtlas(a: TextureAtlas): void {
    const old = this.atlas;
    this.atlas = a;
    this.applyAtlasUniforms();
    this.sky.setTextures(a);
    this.particles.tex = a.particleTiles;
    this.entities.setAtlas(a);
    this.chests.setAtlas(a);
    this.signs.setAtlas(a);
    this.decor.setAtlas(a);
    this.moving.clear();
    if (this.moving.ctx) this.moving.ctx = { ...this.moving.ctx, atlas: a.data };
    if (this.ghost.ctx) this.ghost.ctx = { ...this.ghost.ctx, atlas: a.data };
    this.lod?.setColors(a.lodColors());
    this.handItemId = -2;
    if (old !== a) old.dispose();
  }

  private canvasKey = '';

  addSurface(cx: number, cz: number, blocks: BlockArray): void {
    if (this.lod) this.lod.addSurface(cx, cz, blocks);
    else if (this.lodWorld && !this.lodWorld.arena) LodManager.record(LodManager.surfKey(this.lodWorld.seed, this.lodWorld.realistic, this.lodWorld.earth ?? null, !!this.lodWorld.continuum), cx, cz, blocks);
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = dpr * this.resScale * this.maxResScale;
    if (this.post) {
      const key = `${w}x${h}@${dpr}`;
      if (key !== this.canvasKey) { this.canvasKey = key; this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); }
      this.post.setSize(w * scale, h * scale);
      this.viewW = this.post.width; this.viewH = this.post.height;
    } else {
      const key = `${w}x${h}@${scale}`;
      if (key !== this.canvasKey) { this.canvasKey = key; this.gl.setPixelRatio(scale); this.gl.setSize(w, h, false); }
      const v = this.gl.getDrawingBufferSize(new THREE.Vector2());
      this.viewW = v.x; this.viewH = v.y;
    }
    this.uniforms.uResolution.value.set(this.viewW, this.viewH);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.handCam.aspect = w / h;
    this.handCam.updateProjectionMatrix();
    this.particles.setScale(h * dpr * this.resScale * this.maxResScale * 0.9);
    this.explosions.setScale(h * dpr * this.resScale * this.maxResScale * 0.9);
  }

  setFov(f: number): void { this.camera.fov = f; this.camera.updateProjectionMatrix(); }

  setChunkMesh(key: string, cx: number, cz: number, m: MeshResult): boolean {
    const lv = this.lightVol;
    if (lv && cx * 16 + 16 > lv.ox && cx * 16 < lv.ox + VOL_X && cz * 16 + 16 > lv.oz && cz * 16 < lv.oz + VOL_Z) this.volDirty = true;
    let r = m;
    if (m.part) {
      const old = this.chunks.get(key);
      const joined = old && old.cx === cx && old.cz === cz ? spliceMesh({ opaque: this.batches[0].get(cx, cz), cutout: this.batches[1].get(cx, cz), trans: this.batches[2].get(cx, cz), chests: old.chests, signs: old.signs, cages: old.cages, vis: old.vis ?? undefined }, m) : null;
      if (!joined) return false;
      r = joined;
    }
    this.removeTerrain(key);
    this.batches[0].set(cx, cz, r.opaque);
    this.batches[1].set(cx, cz, r.cutout);
    this.batches[2].set(cx, cz, r.trans);
    const cm: ChunkMeshes = { cx, cz, vis: r.vis ?? null, mask: allBits(SECTIONS), nm: 0, chests: r.chests ?? null, signs: r.signs ?? null, cages: r.cages ?? null };
    this.chunks.set(key, cm);
    this.byNum.set(cnum(cx, cz), cm);
    this.chests.setChunk(key, cx, cz, r.chests);
    this.signs.setChunk(key, cx, cz, r.signs);
    this.decor.setChunk(key, cx, cz, r.signs);
    if (r.cages) { const a = new Int32Array(r.cages); for (let i = 0; i < a.length; i += 4) { a[i] += cx * 16; a[i + 2] += cz * 16; } this.cageLists.set(key, a); } else this.cageLists.delete(key);
    this.cageT = 0;
    this.visDirty = true;
    return true;
  }

  private removeTerrain(key: string): void {
    const c = this.chunks.get(key);
    if (!c) return;
    for (const b of this.batches) b.set(c.cx, c.cz, null);
    this.chunks.delete(key);
    this.byNum.delete(cnum(c.cx, c.cz));
    this.visDirty = true;
  }

  sectionVisible(x: number, y: number, z: number): boolean {
    const c = this.byNum.get(cnum(Math.floor(x) >> 4, Math.floor(z) >> 4));
    if (!c) return true;
    const sy = Math.floor(y) >> 4;
    if (sy < 0 || sy >= SECTIONS) return true;
    return hasBit(c.mask, sy);
  }

  private applyMask(c: ChunkMeshes, mask: number, force = false): void {
    if (!force && c.mask === mask) return;
    c.mask = mask;
    let lo = 0, hi = SECTIONS - 1;
    if (mask) {
      while (lo < SECTIONS && !hasBit(mask, lo)) lo++;
      while (hi > lo && !hasBit(mask, hi)) hi--;
    }
    for (const b of this.batches) b.setRange(c.cx, c.cz, lo, hi, mask !== 0);
  }

  private rangesReset = false;
  private syncBatches(merges: number): void {
    const p = this.camera.position, now = performance.now();
    for (const b of this.batches) b.sync(p.x, p.z, now, merges);
  }

  private fullRanges(): void {
    this.rangesReset = true;
    for (const b of this.batches) b.showAll(true);
  }

  readonly borderWall = new BorderWall();
  private borderT = 0;
  setBorder(width: number): void { this.borderWall.width = width; }
  origin = new THREE.Vector3();
  fullbright = false;
  visionUntil = 0;
  private handPt = -1;
  private absView = new THREE.Matrix4();
  private rebase(): void {
    const c = this.camera.position;
    this.origin.set(Math.round(c.x / 4096) * 4096, 0, Math.round(c.z / 4096) * 4096);
    if (this.camera.parent !== this.scene) this.scene.add(this.camera);
    this.scene.matrixAutoUpdate = false;
    this.scene.matrixWorldAutoUpdate = false;
    this.lodScene.matrixAutoUpdate = false;
    if (this.scene.position.x !== -this.origin.x || this.scene.position.z !== -this.origin.z || !this.rebased) {
      this.rebased = true;
      this.scene.position.copy(this.origin).negate();
      this.lodScene.position.copy(this.scene.position);
      this.scene.updateMatrix();
      this.lodScene.updateMatrix();
      this.scene.updateMatrixWorld(true);
    }
  }
  private rebased = false;

  private cull(): void {
    const cam = this.camera;
    const p = cam.position;
    const q = cam.quaternion, k = this.visKeyNow;
    k[0] = Math.round(p.x * 10); k[1] = Math.round(p.y * 10); k[2] = Math.round(p.z * 10);
    k[3] = Math.round(q.x * 1000); k[4] = Math.round(q.y * 1000); k[5] = Math.round(q.z * 1000); k[6] = Math.round(q.w * 1000);
    k[7] = cam.fov; k[8] = Math.round(cam.aspect * 1000);
    let same = !this.visDirty;
    for (let i = 0; i < 9 && same; i++) if (k[i] !== this.visKeyLast[i]) same = false;
    if (same) {
      if (this.rangesReset) { this.rangesReset = false; for (const b of this.batches) b.showAll(false); for (const c of this.chunks.values()) this.applyMask(c, c.mask, true); }
      return;
    }
    const reapply = this.rangesReset;
    if (reapply) { for (const b of this.batches) b.showAll(false); }
    this.visKeyLast.set(k); this.visDirty = false; this.rangesReset = false;
    cam.updateMatrix();
    this.projView.multiplyMatrices(cam.projectionMatrix, this.absView.copy(cam.matrix).invert());
    this.frustum.setFromProjectionMatrix(this.projView);
    const pcx = Math.floor(p.x / 16), pcz = Math.floor(p.z / 16), psy = Math.floor(p.y / 16);
    const R = this.cullRadius + 2, G = R * 2 + 1, N = G * G * SECTIONS;
    if (this.visStamp.length < N) { this.visStamp = new Uint32Array(N); this.visDirs = new Uint8Array(N); this.visQ = new Int32Array(N); this.visEntry = new Uint8Array(N); this.visProc = new Uint32Array(N); }
    const st = ++this.stamp;
    for (const c of this.chunks.values()) c.nm = 0;
    const inFrustum = (cx: number, sy: number, cz: number) => {
      this.box.min.set(cx * 16, sy * 16, cz * 16);
      this.box.max.set(cx * 16 + 16, sy * 16 + 16, cz * 16 + 16);
      return this.frustum.intersectsBox(this.box);
    };
    let count = 0;
    if (!this.caveCulling || psy < 0 || psy >= SECTIONS) {
      for (const c of this.chunks.values()) {
        let m = 0;
        for (let sy = 0; sy < SECTIONS; sy++) if (inFrustum(c.cx, sy, c.cz)) { m = withBit(m, sy); count++; }
        c.nm = m;
      }
    } else {
      const idx = (dx: number, sy: number, dz: number) => ((dz + R) * G + (dx + R)) * SECTIONS + sy;
      let head = 0, tail = 0;
      const s0 = idx(0, psy, 0);
      this.visStamp[s0] = st; this.visDirs[s0] = 0; this.visEntry[s0] = 128;
      this.visQ[tail++] = s0;
      while (head < tail) {
        const i = this.visQ[head++];
        this.visProc[i] = st;
        const sy = i % SECTIONS, cell = (i - sy) / SECTIONS;
        const dx = (cell % G) - R, dz = Math.floor(cell / G) - R;
        const c = this.byNum.get(cnum(pcx + dx, pcz + dz));
        if (c) { c.nm = withBit(c.nm, sy); count++; }
        else if (dx || dz) continue;
        const conn = c?.vis ? c.vis[sy] : 0x7fff;
        const entry = this.visEntry[i], dirs = this.visDirs[i];
        for (let d = 0; d < 6; d++) {
          if (dirs & (1 << OPP[d])) continue;
          if (!(entry & 128)) {
            let ok = false;
            for (let e = 0; e < 6 && !ok; e++) if (entry & (1 << e) && e !== d && conn & (1 << facePair(e, d))) ok = true;
            if (!ok) continue;
          }
          const nx = dx + DIR[d][0], ny = sy + DIR[d][1], nz = dz + DIR[d][2];
          if (ny < 0 || ny >= SECTIONS || Math.abs(nx) > R - 1 || Math.abs(nz) > R - 1) continue;
          const j = idx(nx, ny, nz);
          if (this.visStamp[j] === st) {
            if (this.visEntry[j] && this.visProc[j] !== st) { this.visEntry[j] |= 1 << OPP[d]; this.visDirs[j] &= dirs | (1 << d); }
            continue;
          }
          this.visStamp[j] = st;
          if (!inFrustum(pcx + nx, ny, pcz + nz)) { this.visEntry[j] = 0; continue; }
          this.visDirs[j] = dirs | (1 << d);
          this.visEntry[j] = 1 << OPP[d];
          this.visQ[tail++] = j;
        }
      }
    }
    this.visibleSections = count;
    for (const c of this.chunks.values()) this.applyMask(c, c.nm, reapply);
    if (this.lod) {
      const data = new Uint8Array(G * G);
      for (const c of this.chunks.values()) {
        const dx = c.cx - pcx + R, dz = c.cz - pcz + R;
        if (dx >= 0 && dz >= 0 && dx < G && dz < G) data[dz * G + dx] = 255;
      }
      this.lod.setMask(data, G, pcx - R, pcz - R);
    }
  }

  removeChunk(key: string): void {
    this.removeTerrain(key);
    this.chests.remove(key);
    this.signs.remove(key);
    this.decor.remove(key);
    if (this.cageLists.delete(key)) this.cageT = 0;
  }

  private crystalBeams: THREE.Mesh[] = [];
  private beamMat: THREE.MeshBasicMaterial | null = null;
  setBeams(list: [number, number, number, number, number, number][]): void {
    this.beamMat ??= new THREE.MeshBasicMaterial({ color: 0xf6c8f0, transparent: true, opacity: 0.75, depthWrite: false });
    while (this.crystalBeams.length < list.length) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1), this.beamMat); m.frustumCulled = false; this.scene.add(m); this.crystalBeams.push(m); }
    for (let i = 0; i < this.crystalBeams.length; i++) {
      const b = this.crystalBeams[i], l = list[i];
      b.visible = !!l;
      if (!l) continue;
      const [ax, ay, az, bx, by, bz] = l;
      b.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
      b.scale.set(1, 1, Math.hypot(bx - ax, by - ay, bz - az));
      b.lookAt(bx - this.origin.x, by, bz - this.origin.z);
    }
  }

  private endSky: THREE.Mesh | null = null;
  private endSkyUpdate(on: boolean): void {
    if (!on) { if (this.endSky) this.endSky.visible = false; return; }
    if (!this.endSky) {
      const t = this.atlas.endSkyTexture;
      if (t) t.repeat.set(6, 6);
      const m = new THREE.MeshBasicMaterial({ map: t ?? null, color: 0x3a3440, side: THREE.BackSide, fog: false, depthWrite: false });
      this.endSky = new THREE.Mesh(new THREE.BoxGeometry(700, 700, 700), m);
      this.endSky.renderOrder = -10;
      this.endSky.frustumCulled = false;
      this.scene.add(this.endSky);
    }
    this.endSky.visible = true;
    this.endSky.position.copy(this.camera.position);
  }

  private beaconBeams = new Map<string, THREE.Group>();
  private beamTex: THREE.Texture | null = null;
  private beamMats = new Map<number, [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]>();
  private beamAtlas: TextureAtlas | null = null;
  beamGet: ((x: number, y: number, z: number) => number) | null = null;

  private beamTexture(): THREE.Texture {
    if (this.beamAtlas !== this.atlas) {
      this.beamAtlas = this.atlas;
      this.beamTex?.dispose(); this.beamTex = null;
      for (const [a, b] of this.beamMats.values()) { a.dispose(); b.dispose(); }
      this.beamMats.clear();
    }
    if (this.beamTex) return this.beamTex;
    const src = this.atlas.entityCanvases.get('beacon_beam');
    let c: HTMLCanvasElement;
    if (src) c = src;
    else {
      c = document.createElement('canvas'); c.width = 16; c.height = 64;
      const g = c.getContext('2d')!;
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 16, 64);
      let r = 7;
      for (let i = 0; i < 150; i++) { r = (r * 1103515245 + 12345) & 0x7fffffff; const x = r % 16, y = (r >> 8) % 64, l = (r >> 16) % 6 + 2; g.fillStyle = `rgba(150,160,170,${0.25 + ((r >> 4) % 4) * 0.1})`; g.fillRect(x, y, 1, l); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
    t.colorSpace = THREE.NoColorSpace;
    this.beamTex = t;
    return t;
  }

  private beaconMat(rgb: number): [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] {
    let m = this.beamMats.get(rgb);
    if (!m) {
      const tex = this.beamTexture();
      const inner = new THREE.MeshBasicMaterial({ color: rgb, map: tex, side: THREE.DoubleSide, fog: false });
      const outer = new THREE.MeshBasicMaterial({ color: rgb, map: tex, transparent: true, opacity: 0.125, depthWrite: false, side: THREE.DoubleSide, fog: false });
      m = [inner, outer];
      this.beamMats.set(rgb, m);
    }
    return m;
  }

  private beamPart(pts: [number, number][], y0: number, h: number, vs: number): THREE.BufferGeometry {
    const pos: number[] = [], uv: number[] = [];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
      pos.push(ax, y0, az, bx, y0, bz, bx, y0 + h, bz, ax, y0, az, bx, y0 + h, bz, ax, y0 + h, az);
      uv.push(0, 0, 1, 0, 1, h * vs, 0, 0, 1, h * vs, 0, h * vs);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }

  private addBeam(k: string, x: number, y: number, z: number, secs: BeamSection[]): void {
    const g = new THREE.Group(), spin = new THREE.Group();
    const r = 0.2, q = 0.25, top = 1024;
    secs.forEach((sec, i) => {
      const h = i === secs.length - 1 ? top : sec.h, y0 = sec.y - y;
      const [inner, outer] = this.beaconMat(sec.rgb);
      spin.add(new THREE.Mesh(this.beamPart([[0, r], [r, 0], [0, -r], [-r, 0]], y0, h, 0.5 / r), inner));
      const o = new THREE.Mesh(this.beamPart([[-q, -q], [q, -q], [q, q], [-q, q]], y0, h, 1), outer);
      o.renderOrder = 2;
      g.add(o);
    });
    g.add(spin);
    g.position.set(x + 0.5, y, z + 0.5);
    g.userData.spin = spin;
    g.userData.sig = secs.map((s) => `${s.y}:${s.h}:${s.rgb}`).join(',');
    g.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(g); this.beaconBeams.set(k, g);
  }

  private removeBeam(k: string): void {
    const g = this.beaconBeams.get(k);
    if (!g) return;
    this.scene.remove(g);
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.beaconBeams.delete(k);
  }

  spinBeams(dt: number): void {
    if (!this.beaconBeams.size) return;
    const t = performance.now() / 1000;
    if (this.beamTex) this.beamTex.offset.y = -((t * 4) % 1);
    for (const g of this.beaconBeams.values()) (g.userData.spin as THREE.Object3D).rotation.y = (((t * 20) % 40) * 2.25 - 45) * Math.PI / 180;
    void dt;
  }

  updateCages(dt: number, px: number, py: number, pz: number): void {
    this.cageT -= dt;
    if (this.cageT > 0) return;
    this.cageT = 0.5;
    const want = new Map<string, number[]>();
    const lit = new Set<string>();
    for (const a of this.cageLists.values()) for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] >= 10000) {
        if (Math.abs(a[i] - px) < 192 && Math.abs(a[i + 2] - pz) < 192) {
          const k = `${a[i]},${a[i + 1]},${a[i + 2]}`;
          const secs = this.beamGet ? beamSections(this.beamGet, a[i], a[i + 1], a[i + 2], WORLD_HEIGHT) : [{ y: a[i + 1], h: 1, rgb: 0xf9fffe }];
          if (!secs.length) continue;
          lit.add(k);
          const sig = secs.map((s) => `${s.y}:${s.h}:${s.rgb}`).join(',');
          const cur = this.beaconBeams.get(k);
          if (cur && cur.userData.sig !== sig) this.removeBeam(k);
          if (!this.beaconBeams.has(k)) this.addBeam(k, a[i], a[i + 1], a[i + 2], secs);
        }
        continue;
      }
      if (Math.abs(a[i] + 0.5 - px) > 32 || Math.abs(a[i + 1] - py) > 24 || Math.abs(a[i + 2] + 0.5 - pz) > 32) continue;
      want.set(`cage:${a[i]},${a[i + 1]},${a[i + 2]}:${a[i + 3]}`, [a[i], a[i + 1], a[i + 2], a[i + 3]]);
    }
    for (const k of [...this.beaconBeams.keys()]) if (!lit.has(k)) this.removeBeam(k);
    for (const id of this.cageOn) if (!want.has(id)) { this.entities.removeNow(id); this.cageOn.delete(id); }
    for (const [id, [x, y, z, code]] of want) {
      if (this.cageOn.has(id) && this.entities.views.has(id)) continue;
      if (this.cageOn.size >= 24 && !this.cageOn.has(id)) break;
      const v = this.entities.upsert(id, 'mob', code, x + 0.5, y, z + 0.5, 0, 0, 0, 0, performance.now());
      v.cage = true;
      this.cageOn.add(id);
    }
  }

  clearChunks(): void { for (const k of [...this.chunks.keys()]) this.removeChunk(k); }

  markVisDirty(): void { this.visDirty = true; }

  get chunkCount(): number { return this.chunks.size; }

  setSelection(box: [number, number, number, number, number, number] | null, x = 0, y = 0, z = 0, stage = -1): void {
    if (!box) { this.outline.visible = false; this.crack.visible = false; return; }
    const sx = box[3] - box[0], sy = box[4] - box[1], sz = box[5] - box[2];
    this.outline.visible = true;
    this.outline.position.set(x + box[0] + sx / 2, y + box[1] + sy / 2, z + box[2] + sz / 2);
    this.outline.scale.set(sx + 0.004, sy + 0.004, sz + 0.004);
    if (stage >= 0) {
      this.crack.visible = true;
      this.crack.position.copy(this.outline.position);
      this.crack.scale.set(sx + 0.006, sy + 0.006, sz + 0.006);
      this.crackMat.uniforms.uTile.value = this.atlas.data.special[`destroy${Math.min(9, stage)}`];
    } else this.crack.visible = false;
  }

  private offPt = -1;
  setOffHeld(itemId: number | null, pt = -1): void {
    const id = itemId ?? -1;
    if (id === this.offItemId && pt === this.offPt) return;
    this.offItemId = id;
    this.offPt = pt;
    if (this.offItem) { this.offHand.remove(this.offItem); this.offItem.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); this.offItem = null; }
    if (id < 0) return;
    const m = this.entities.firstPersonModel(id, pt);
    m.obj.matrixAutoUpdate = false;
    for (const mat of m.mats) { mat.uniforms.uFogFar = { value: 1e9 }; mat.uniforms.uFogNear = { value: 1e9 }; }
    this.offItem = m.obj;
    (this.offItem as THREE.Object3D & { mats?: THREE.ShaderMaterial[] }).mats = m.mats;
    this.offHand.add(this.offItem);
  }

  setHeld(itemId: number | null, skin: number, pt = -1): void {
    const id = itemId ?? -1;
    this.mainId = id;
    if (id === this.handItemId && skin === this.handSkin && pt === this.handPt) return;
    this.handItemId = id;
    this.handSkin = skin;
    this.handPt = pt;
    if (this.handItem) { this.hand.remove(this.handItem); this.handItem.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); }); }
    if (id < 0) {
      const m = this.entities.armModel(skin, this.selfSkin);
      this.armVanilla = m.vanilla;
      if (m.vanilla) { m.obj.matrixAutoUpdate = false; firstPersonArmMatrix(0, m.obj.matrix); }
      else { m.obj.position.set(0.5, -0.5, -0.62); m.obj.rotation.set(1.2, 0.1, 0.25); }
      for (const mat of m.mats) { mat.uniforms.uFogFar = { value: 1e9 }; mat.uniforms.uFogNear = { value: 1e9 }; }
      this.handItem = m.obj;
      (this.handItem as THREE.Object3D & { mats?: THREE.ShaderMaterial[] }).mats = m.mats;
    } else {
      this.armVanilla = false;
      const m = this.entities.firstPersonModel(id, pt);
      m.obj.matrixAutoUpdate = false;
      for (const mat of m.mats) { mat.uniforms.uFogFar = { value: 1e9 }; mat.uniforms.uFogNear = { value: 1e9 }; }
      this.handItem = m.obj;
      (this.handItem as THREE.Object3D & { mats?: THREE.ShaderMaterial[] }).mats = m.mats;
    }
    this.hand.add(this.handItem);
  }

  private updateHand(dt: number, light: number): void {
    const bob = Math.sin(this.handBob) * 0.012, bobY = -Math.abs(Math.cos(this.handBob)) * 0.015;
    const mainBlock = this.blocking && this.mainId === I.SHIELD;
    const offBlock = this.blocking && this.offItemId === I.SHIELD && !mainBlock;
    this.offHand.position.set(-bob, bobY, 0);
    this.offHand.rotation.set(0, 0, 0);
    if (this.offItem && isMapItem(this.offItemId)) mapHoldMatrix(this.offItem.matrix, -0.36, -0.4, -0.6, 0.32);
    else if (this.offItem) heldItemMatrix(this.entities.heldKind(this.offItemId, offBlock), true, 0, 0, this.offItem.matrix);
    const om = (this.offItem as THREE.Object3D & { mats?: THREE.ShaderMaterial[] } | null)?.mats;
    if (om) for (const m of om) m.uniforms.uLight.value = Math.max(0.12, light);
    const swing = this.handSwing;
    const prog = swing > 0 ? 1 - swing : 0;
    this.hand.position.set(bob, bobY, 0);
    this.hand.rotation.order = 'XYZ';
    this.hand.rotation.set(0, 0, 0);
    if (this.handItem && isMapItem(this.mainId)) {
      const two = this.offItemId < 0, dip = Math.sin(prog * Math.PI) * 0.12;
      if (two) mapHoldMatrix(this.handItem.matrix, 0, -0.25 - dip, -0.5, 0.42);
      else mapHoldMatrix(this.handItem.matrix, 0.36, -0.4 - dip, -0.6, 0.32);
    } else if (this.armVanilla && this.handItem) firstPersonArmMatrix(prog, this.handItem.matrix);
    else if (this.handItem && this.mainId >= 0) heldItemMatrix(this.entities.heldKind(this.mainId, mainBlock), false, prog, this.handEat > 0 ? this.handEat : 0, this.handItem.matrix);
    else if (this.handItem) {
      const s = Math.sin(swing * Math.PI);
      this.hand.position.set(-s * 0.18 + bob, -s * 0.12 + bobY, -s * 0.05);
      this.hand.rotation.set(-s * 0.9, -s * 0.25, s * 0.15);
    }
    this.lanceK += (this.lance - this.lanceK) * Math.min(1, dt * 9);
    if (this.lanceK > 0.01 && this.mainId >= 0) {
      const k = this.lanceK, t = performance.now() / 1000, j = this.lanceShake * k;
      const L = (window as unknown as { __lance?: number[] }).__lance ?? this.lancePose ?? LANCE_POSE;
      this.hand.rotation.order = 'YXZ';
      this.hand.rotation.set(L[3] * k + Math.sin(t * 23) * 0.03 * j, L[4] * k + Math.sin(t * 19) * 0.02 * j, L[5] * k);
      const grip = this.tmpV.set(0.56, -0.52, -0.72), turned = this.tmpA.copy(grip).applyEuler(this.hand.rotation);
      this.hand.position.set(bob + grip.x - turned.x + L[0] * k, bobY + grip.y - turned.y + L[1] * k, grip.z - turned.z + L[2] * k);
    }
    if (this.handSwing > 0) this.handSwing = Math.max(0, this.handSwing - dt * 3.6);
    const mats = (this.handItem as THREE.Object3D & { mats?: THREE.ShaderMaterial[] } | null)?.mats;
    if (mats) for (const m of mats) m.uniforms.uLight.value = Math.max(0.12, light);
  }

  private updateShadows(): void {
    const g = this.gfx;
    if (!g.shadowRes || this.skyState.sunDir.y < 0.08) { this.uniforms.uShadowOn.value = 0; return; }
    const size = g.shadowRes;
    if (!this.shadowRT) {
      this.shadowRT = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
      const dt = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
      dt.compareFunction = THREE.LessEqualCompare;
      dt.minFilter = THREE.LinearFilter; dt.magFilter = THREE.LinearFilter;
      this.shadowRT.depthTexture = dt;
    }
    this.uniforms.uShadowTexel.value = 1 / size;
    const range = g.shadowDist;
    const cam = this.shadowCam;
    if (cam.right !== range) { cam.left = -range; cam.right = range; cam.top = range; cam.bottom = -range; cam.updateProjectionMatrix(); }
    const c = this.camera.position;
    const live = this.skyState.sunDir;
    if (this.shadowSun.lengthSq() === 0 || this.shadowSun.angleTo(live) > 0.007) this.shadowSun.copy(live).normalize();
    const sd = this.shadowSun;
    const texel = (range * 2) / size;
    this.shadowBasis.lookAt(sd, ZERO, Math.abs(sd.z) > 0.95 ? UP_Y : UP_Z);
    const ax = this.tmpA.setFromMatrixColumn(this.shadowBasis, 0), ay = this.tmpB.setFromMatrixColumn(this.shadowBasis, 1), az = this.tmpC.setFromMatrixColumn(this.shadowBasis, 2);
    const abs = this.tmpD.copy(c);
    const px = Math.round(abs.dot(ax) / texel) * texel, py = Math.round(abs.dot(ay) / texel) * texel, pz = abs.dot(az);
    const center = this.tmpV.copy(ax).multiplyScalar(px).addScaledVector(ay, py).addScaledVector(az, pz).sub(this.origin);
    cam.position.copy(center).addScaledVector(sd, 180);
    cam.up.copy(ay);
    cam.lookAt(center);
    cam.updateMatrixWorld();
    this.uniforms.uShadowBias.value.set(texel * 1.2, 0.35 / (cam.far - cam.near) * texel * 4);
    const hide = [this.sky.group, this.sky.cloudMesh, this.particles.points, this.explosions.points, this.weather.group, this.outline, this.crack, this.beams.group];
    const was = hide.map((o) => o.visible);
    for (const o of hide) o.visible = false;
    const entVis = this.entities.group.visible;
    this.entities.group.visible = false;
    this.gl.setRenderTarget(this.shadowRT);
    this.gl.clear(true, true, false);
    cam.layers.set(1);
    this.scene.overrideMaterial = this.terrainDepth;
    this.gl.render(this.scene, cam);
    if (g.entityShadows && entVis) {
      this.terrain.visible = false;
      this.entities.group.visible = true;
      cam.layers.set(0);
      this.scene.overrideMaterial = DEPTH_MATERIAL;
      this.gl.render(this.scene, cam);
      this.terrain.visible = true;
    }
    this.entities.group.visible = entVis;
    hide.forEach((o, i) => { o.visible = was[i]; });
    this.scene.overrideMaterial = null;
    this.gl.setRenderTarget(null);
    this.uniforms.uShadowMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.uniforms.uShadowMap.value = this.shadowRT.depthTexture;
    this.uniforms.uShadowOn.value = 1;
  }

  private resizeDue = false;
  struggling = false;

  render(dt: number, env: FrameEnv, playerLight: number): void {
    const u = this.uniforms;
    this.entities.maps.update();
    if (this.resizeDue) { this.resizeDue = false; this.resize(); }
    this.rebase();
    u.uWorldOrigin.value.set(this.origin.x, this.origin.z);
    this.explosions.origin.copy(this.origin); this.explosions.points.position.copy(this.origin); this.explosions.update(dt);
    this.borderT += dt;
    this.borderWall.update(this.camera.position.x, this.camera.position.z, this.borderT);
    if (this.lod) this.lod.material.uniforms.uOrigin.value.set(this.origin.x / 16, this.origin.z / 16);
    this.skyState = computeSky(env.time, env.rain, env.thunder);
    const st = this.skyState;
    if (!env.nether) this.atmo.tintSky(st, env.rain);
    u.uDay.value = st.day;
    u.uSkyColor.value.copy(st.skyLight);
    u.uSkyTop.value.copy(st.skyTop);
    u.uSunDir.value.copy(st.sunDir);
    u.uTime.value += dt;
    u.uFlash.value = env.flash;
    u.uRain.value = env.rain;
    u.uWind.value = env.wind ?? env.rain * 0.8 + env.thunder * 0.6;
    u.uUnderwater.value = env.underwater ? 1 : 0;
    if (!env.underwater) this.waterVision = 0;
    u.uCloudShift.value = this.sky.t * 0.6;
    const fogFar = Math.max(24, env.renderDistance * 16);
    const fogBand = Math.max(4, Math.min(64, fogFar / 10));
    if (env.inLava) { u.uFogColor.value.setRGB(0.9, 0.35, 0.05); u.uFogNear.value = 0; u.uFogFar.value = 2.5; }
    else if (env.underwater) { this.waterVision = Math.min(1, this.waterVision + 1 / 600); const vis = 28 + 56 * this.waterVision * this.waterVision; u.uFogColor.value.setRGB(0.07, 0.22, 0.45).multiplyScalar(0.35 + st.day * 0.65); u.uFogNear.value = 2; u.uFogFar.value = Math.min(fogFar, vis); }
    else {
      u.uFogColor.value.copy(st.horizon);
      u.uFogNear.value = fogFar - fogBand;
      u.uFogFar.value = fogFar;
    }
    if (env.nether && !env.inLava) { const far = env.end ? fogFar : Math.min(fogFar, 112); const nf = env.netherFog ?? [0.2, 0.03, 0.03]; u.uFogColor.value.setRGB(nf[0], nf[1], nf[2]); u.uFogNear.value = far * (env.end ? 0.45 : 0.12); u.uFogFar.value = far; }
    u.uAmbient.value = Math.max(env.end ? 0.42 : env.nether ? 0.34 : 0, this.fullbright ? 0.95 : 0);
    u.uVision.value = this.visionUntil > 0 ? visionLevel(this.visionUntil - performance.now()) : 0;
    this.endSkyUpdate(!!env.end && !env.underwater && !env.inLava);
    const clearAir = env.fog === false && !env.underwater && !env.inLava;
    if (clearAir) { u.uFogNear.value = 1e7; u.uFogFar.value = 1e7 + 1; }
    const atmoActive = !env.nether && !env.underwater && !env.inLava && !clearAir;
    this.atmo.apply(u, st, env.rain, atmoActive);
    u.uAtmoOn.value = this.post ? 0 : 1;
    this.heatU.value = atmoActive ? this.atmo.heat * Math.max(0, Math.min(1, st.sunDir.y * 2.2 - 0.7)) * (1 - env.rain) * (1 - (env.cave ?? 0)) : 0;
    const lodActive = !env.nether && !!this.lod && this.lod.distance > 0 && !env.underwater && !env.inLava && (env.cave ?? 0) < 0.6;
    this.placeSky(lodActive);
    if (lodActive) {
      this.lod!.update(this.camera.position.x, this.camera.position.z, env.renderDistance);
      u.uFogNear.value = 1e7; u.uFogFar.value = 1e7 + 1;
    }
    if (env.dark && !env.inLava) { const d = env.dark; u.uFogColor.value.lerp(new THREE.Color(0.01, 0.01, 0.015), Math.min(1, d * 1.2)); u.uFogNear.value = Math.min(u.uFogNear.value, 2 + (1 - d) * 30); u.uFogFar.value = Math.min(u.uFogFar.value, 10 + (1 - d) * 60); }
    this.camera.updateMatrixWorld();
    u.uProj.value.copy(this.camera.projectionMatrix);
    u.uCamNear.value = this.camera.near;
    u.uCamFar.value = this.camera.far;
    this.sky.update(this.camera, st, env.time, env.rain);
    this.sky.group.visible = !env.underwater && !env.inLava && !env.nether;
    this.sky.cloudMesh.visible = this.sky.cloudMesh.visible && !env.nether && !this.post?.cfg.volClouds;
    this.cullRadius = env.renderDistance + 1;
    this.beams.update(this.camera.position);
    if (this.shadows && this.gfx.shadowRes) this.fullRanges();
    this.syncBatches(Math.max(1, Math.min(8, Math.round(dt * 30))));
    this.scene.updateMatrixWorld();
    this.updateLightVolume();
    this.updateShadows();
    this.cull();
    this.syncBatches(0);
    const post = this.post;
    const hand = this.showHand && !this.thirdPerson;
    if (hand) this.updateHand(dt, playerLight);
    if (!post) {
      this.gl.setRenderTarget(null);
      this.gl.setClearColor(u.uFogColor.value, 1);
      this.gl.clear(true, true, false);
      const behind = lodActive && this.deferLod;
      this.lodDeferred = behind;
      if (behind) { this.ensureLodHook().visible = true; this.gl.getContext().depthRange(0, LOD_DEPTH_SPLIT); }
      else if (lodActive) this.drawLod();
      this.camera.layers.enableAll();
      this.gl.render(this.scene, this.camera);
      if (behind) { this.lodHook!.visible = false; this.gl.getContext().depthRange(0, 1); }
      this.drawCalls = this.gl.info.render.calls;
      this.triangles = this.gl.info.render.triangles;
      if (hand) { this.gl.clearDepth(); this.gl.render(this.handScene, this.handCam); }
      this.overlay.style.background = env.underwater ? 'rgba(20,70,150,0.14)' : env.inLava ? 'rgba(255,90,10,0.55)' : 'transparent';
      this.adapt(dt);
      return;
    }
    this.overlay.style.background = 'transparent';
    this.gl.setRenderTarget(post.sceneRT);
    this.gl.setClearColor(u.uFogColor.value, 1);
    this.gl.clear(true, true, false);
    if (lodActive) this.drawLod();
    let calls = 0, tris = 0;
    if (post.cfg.sceneTextures) {
      this.camera.layers.set(0);
      this.gl.render(this.scene, this.camera);
      calls += this.gl.info.render.calls; tris += this.gl.info.render.triangles;
      u.uSceneColor.value = post.sceneRT.texture;
      u.uSceneDepth.value = post.sceneRT.depthTexture;
      this.gl.setRenderTarget(post.sceneRT);
      this.camera.layers.set(2);
      this.gl.render(this.scene, this.camera);
      calls += this.gl.info.render.calls; tris += this.gl.info.render.triangles;
    } else {
      this.camera.layers.enableAll();
      this.gl.render(this.scene, this.camera);
      calls += this.gl.info.render.calls; tris += this.gl.info.render.triangles;
    }
    this.camera.layers.enableAll();
    this.drawCalls = calls;
    this.triangles = tris;
    const sharpen = this.effectiveScale < 0.95 ? 0.35 : 0;
    const needFinal = post.cfg.fxaa || sharpen > 0;
    const sunColor = new THREE.Color(1, 0.92, 0.78).lerp(new THREE.Color(1, 0.55, 0.3), Math.max(0, 1 - Math.abs(st.sunDir.y) * 4));
    post.process({
      camera: this.camera, sunDir: st.sunDir, sunColor, fogColor: u.uFogColor.value, day: st.day, night: st.night, rain: env.rain,
      underwater: env.underwater ? 1 : 0, lava: env.inLava ? 1 : 0, flash: env.flash, time: u.uTime.value, dt,
      skyTop: u.uSkyTop.value, origin: this.origin, nether: !!env.nether,
      cave: env.cave ?? 0, lensRain: this.gfx.lensRain && !this.thirdPerson ? env.lensRain ?? 0 : 0,
    }, !needFinal && !hand);
    if (needFinal || hand) {
      if (hand) {
        this.gl.setRenderTarget(post.ldrRT);
        this.gl.clearDepth();
        this.gl.render(this.handScene, this.handCam);
      }
      post.final(sharpen);
    }
    this.adapt(dt);
  }

  private adapt(dt: number): void {
    if (!this.adaptive) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 60) this.frameTimes.shift();
    const now = performance.now();
    if (now - this.lastAdapt < 1500 || this.frameTimes.length < 40) return;
    const sorted = [...this.frameTimes].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length * 0.5)];
    const floor = 0.6;
    let changed = false;
    if (p50 > 1 / 27 && this.resScale > floor) { this.resScale = Math.max(floor, this.resScale - 0.08); changed = true; }
    else if (p50 < 1 / 52 && this.resScale < 1) { this.resScale = Math.min(1, this.resScale + 0.05); changed = true; }
    if (p50 > 1 / 24 && this.resScale <= floor) this.slowT += (now - this.lastAdapt) / 1000; else this.slowT = 0;
    if (this.slowT > 4 && this.pressure < 3 && this.settingsRef) { this.pressure++; this.slowT = 0; this.applyGraphics(this.settingsRef); changed = false; }
    else if (this.slowT > 8 && this.pressure >= 3) this.struggling = true;
    this.lastAdapt = now;
    if (changed) { this.frameTimes.length = 0; this.resizeDue = true; }
  }

  get effectiveScale(): number { return this.resScale * this.maxResScale; }
}

export const LOD_DEPTH_SPLIT = 0.75;

export function visionLevel(ms: number): number { return ms <= 0 ? 0 : ms > 10000 ? 1 : 0.7 + 0.3 * Math.sin(ms * 0.0063); }
