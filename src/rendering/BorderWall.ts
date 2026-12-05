import * as THREE from 'three';
import { borderBox } from '../core/dimension';

const SPAN = 192, TALL = 720, BASE = -96, NEAR = 72;

const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `uniform float uTime; uniform float uAlpha; uniform vec2 uSize; varying vec2 vUv;
void main(){
  vec2 p = vUv * uSize;
  float s = fract((p.x + p.y) / 3.0 - uTime * 0.15);
  float stripe = smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.42, 0.5, s));
  float ends = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
  float a = stripe * ends * uAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(0.33, 0.75, 1.0) * a, a);
}`;

export class BorderWall {
  readonly group = new THREE.Group();
  private walls: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial }[] = [];
  width = 0;

  constructor() {
    const geo = new THREE.PlaneGeometry(SPAN, TALL);
    geo.translate(0, TALL / 2, 0);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VS, fragmentShader: FS,
        uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uSize: { value: new THREE.Vector2(SPAN, TALL) } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 7;
      mesh.visible = false;
      this.group.add(mesh);
      this.walls.push({ mesh, mat });
    }
  }

  update(x: number, z: number, t: number): void {
    const b = this.width > 0 ? borderBox(x, this.width) : null;
    const sides: [number, number, number][] = b ? [[b.x0, z, Math.PI / 2], [b.x1, z, -Math.PI / 2], [x, b.z0, 0], [x, b.z1, Math.PI]] : [];
    for (let i = 0; i < 4; i++) {
      const w = this.walls[i];
      const s = sides[i];
      const d = s ? (i < 2 ? Math.abs(x - s[0]) : Math.abs(z - s[1])) : Infinity;
      if (!s || d > NEAR) { w.mesh.visible = false; continue; }
      let px = s[0], pz = s[1];
      if (b) {
        if (i < 2) pz = Math.min(b.z1 - SPAN * 0.3, Math.max(b.z0 + SPAN * 0.3, pz));
        else px = Math.min(b.x1 - SPAN * 0.3, Math.max(b.x0 + SPAN * 0.3, px));
      }
      w.mesh.visible = true;
      w.mesh.position.set(px, BASE, pz);
      w.mesh.rotation.set(0, s[2], 0);
      w.mat.uniforms.uTime.value = t;
      w.mat.uniforms.uAlpha.value = 0.75 * (1 - d / NEAR) ** 1.5;
    }
  }
}
