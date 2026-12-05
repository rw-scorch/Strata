import * as THREE from 'three';
import type { Renderer } from '../rendering/Renderer';
import type { Cmd } from './Sandbox';

const CAP = 12000;
const EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

export class BreachOverlay {
  private geo = new THREE.BufferGeometry();
  private pos = new Float32Array(CAP * 3);
  private col = new Float32Array(CAP * 4);
  private lines: THREE.LineSegments;
  private labels: HTMLElement[] = [];
  private labelRoot: HTMLElement;
  private hudRoot: HTMLElement;
  private notes: HTMLElement;
  private v = new THREE.Vector3();
  private c = new THREE.Color();
  private n = 0;

  constructor(private r: Renderer, root: HTMLElement) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false });
    this.lines = new THREE.LineSegments(this.geo, mat);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 999;
    r.scene.add(this.lines);
    this.labelRoot = document.createElement('div');
    this.labelRoot.className = 'breach-labels';
    this.hudRoot = document.createElement('div');
    this.hudRoot.className = 'breach-hudtext';
    this.notes = document.createElement('div');
    this.notes.className = 'breach-notes';
    root.append(this.labelRoot, this.hudRoot, this.notes);
  }

  notify(text: string, on: boolean): void {
    const el = document.createElement('div');
    el.className = `breach-note ${on ? 'on' : 'off'}`;
    el.textContent = text;
    this.notes.appendChild(el);
    while (this.notes.children.length > 5) this.notes.firstElementChild?.remove();
    setTimeout(() => el.classList.add('gone'), 1600);
    setTimeout(() => el.remove(), 2100);
  }

  private vert(x: number, y: number, z: number, rgb: number, a: number): void {
    if (this.n >= CAP) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.c.setHex(rgb);
    this.col[i * 4] = this.c.r; this.col[i * 4 + 1] = this.c.g; this.col[i * 4 + 2] = this.c.b; this.col[i * 4 + 3] = a;
  }

  private where(id: unknown, x: number, y: number, z: number): [number, number, number] | null {
    if (typeof id !== 'string' || !id) return [x, y, z];
    if (id === 'me') { const c = this.r.camera.position; return [c.x, c.y - 1.6, c.z]; }
    const v = this.r.entities.views.get(id);
    return v ? [v.x, v.y, v.z] : null;
  }

  private lift(id: unknown): number {
    if (typeof id !== 'string' || !id) return 0;
    if (id === 'me') return 0.9;
    return (this.r.entities.views.get(id)?.h ?? 1.8) / 2;
  }

  update(draws: Cmd[]): void {
    this.n = 0;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const cam = this.r.camera;
    let li = 0;
    const hud: Cmd[] = [];
    const eye = this.v.set(0, 0, -0.6).applyQuaternion(cam.quaternion).add(cam.position).clone();
    for (const d of draws) {
      const k = d[0];
      if (k === 'box') {
        const p = this.where(d[1], num(d[2]), num(d[3]), num(d[4]));
        if (!p) continue;
        const w = num(d[5]), h = num(d[6]), rgb = num(d[7]), a = num(d[8]) || 1;
        const block = d[1] === null && num(d[9]) === 1;
        const x0 = block ? p[0] : p[0] - w, x1 = block ? p[0] + 1 : p[0] + w, y0 = p[1], y1 = p[1] + h, z0 = block ? p[2] : p[2] - w, z1 = block ? p[2] + 1 : p[2] + w;
        const cs = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
        for (const [i, j] of EDGES) { this.vert(cs[i][0], cs[i][1], cs[i][2], rgb, a); this.vert(cs[j][0], cs[j][1], cs[j][2], rgb, a); }
      } else if (k === 'line') {
        const p = this.where(d[1], num(d[2]), num(d[3]), num(d[4])), q = this.where(d[5], num(d[6]), num(d[7]), num(d[8]));
        if (!p || !q) continue;
        this.vert(p[0], p[1] + this.lift(d[1]), p[2], num(d[9]), num(d[10]) || 1);
        this.vert(q[0], q[1] + this.lift(d[5]), q[2], num(d[9]), num(d[10]) || 1);
      } else if (k === 'tracer') {
        const p = this.where(d[1], num(d[2]), num(d[3]), num(d[4]));
        if (!p) continue;
        this.vert(eye.x, eye.y, eye.z, num(d[5]), num(d[6]) || 1);
        this.vert(p[0], p[1] + this.lift(d[1]), p[2], num(d[5]), num(d[6]) || 1);
      } else if (k === 'text') {
        const p = this.where(d[1], num(d[2]), num(d[3]), num(d[4]));
        if (!p) continue;
        const lift = typeof d[1] === 'string' ? (this.r.entities.views.get(d[1])?.h ?? 1.8) + 0.45 : 0;
        this.v.set(p[0], p[1] + lift, p[2]).applyMatrix4(this.r.scene.matrixWorld).project(cam);
        if (this.v.z > 1 || this.v.z < -1) continue;
        const el = this.labels[li] ?? this.labelRoot.appendChild(document.createElement('div'));
        this.labels[li++] = el;
        el.className = 'breach-label';
        el.textContent = String(d[5]);
        el.style.color = `#${num(d[6]).toString(16).padStart(6, '0')}`;
        el.style.transform = `translate(-50%, -100%) translate(${((this.v.x + 1) / 2) * window.innerWidth}px, ${((1 - this.v.y) / 2) * window.innerHeight}px) scale(${num(d[7]) || 1})`;
        el.style.display = '';
      } else if (k === 'hud') hud.push(d);
    }
    for (let i = li; i < this.labels.length; i++) this.labels[i].style.display = 'none';
    const sig = hud.map((d) => d.join('|')).join(';');
    if (sig !== this.hudRoot.dataset.sig) {
      this.hudRoot.dataset.sig = sig;
      this.hudRoot.replaceChildren(...hud.slice(0, 40).map((d) => {
        const el = document.createElement('div');
        el.className = 'breach-hudline';
        el.textContent = String(d[3]);
        el.style.left = `${num(d[1])}px`; el.style.top = `${num(d[2])}px`;
        el.style.color = `#${num(d[4]).toString(16).padStart(6, '0')}`;
        return el;
      }));
    }
    (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, this.n);
    this.lines.visible = this.n > 0;
  }

  dispose(): void {
    this.r.scene.remove(this.lines);
    this.geo.dispose();
    (this.lines.material as THREE.Material).dispose();
    this.labelRoot.remove(); this.hudRoot.remove(); this.notes.remove();
  }
}
