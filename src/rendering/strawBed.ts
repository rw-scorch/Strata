import * as THREE from 'three';
import { bake, DIR_VEC, type ModelElement, type Dir } from './blockModel';

const DIRS: Dir[] = ['down', 'up', 'north', 'south', 'west', 'east'];
type JFace = { uv?: number[]; texture?: string; rotation?: number; cullface?: string };
type JElement = { from?: number[]; to?: number[]; faces?: Partial<Record<Dir, JFace>> };

export function fromJson(list: unknown[]): ModelElement[] {
  const out: ModelElement[] = [];
  for (const raw of list.slice(0, 64)) {
    const e = raw as JElement;
    if (!Array.isArray(e.from) || !Array.isArray(e.to) || e.from.length !== 3 || e.to.length !== 3) continue;
    const faces: ModelElement['faces'] = {};
    for (const d of DIRS) {
      const f = e.faces?.[d];
      if (!f) continue;
      const uv = Array.isArray(f.uv) && f.uv.length === 4 && f.uv.every((n) => typeof n === 'number') ? (f.uv as [number, number, number, number]) : undefined;
      faces[d] = { tex: 'all', uv, rot: typeof f.rotation === 'number' ? f.rotation : undefined };
    }
    out.push({ from: e.from.map(Number) as [number, number, number], to: e.to.map(Number) as [number, number, number], faces });
  }
  return out;
}

const side = (uv: [number, number, number, number]) => ({ tex: 'all', uv });
export function defaultStrawBed(head: boolean): ModelElement[] {
  const base: ModelElement = { from: [0, 0, 0], to: [16, 4, 16], faces: { down: side([0, 0, 16, 16]), up: side([0, 0, 16, 16]), north: side([0, 0, 16, 4]), south: side([0, 0, 16, 4]), west: side([0, 4, 16, 8]), east: side([0, 4, 16, 8]) } };
  if (!head) return [base];
  const pillow = side([0, 12, 12, 16]);
  return [base, { from: [2, 4, 9], to: [14, 6, 15], faces: { up: side([0, 8, 12, 14]), north: pillow, south: pillow, west: pillow, east: pillow } }];
}

export function strawBedCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  let seed = 991;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const pillow = y >= 32 && y < 64 && x < 48;
    const stripe = (x + Math.floor(y / 3)) % 7 === 0;
    const k = (pillow ? 1.12 : 1) * (0.85 + rnd() * 0.25) * (stripe ? 0.8 : 1);
    const r = Math.min(255, 206 * k), gg = Math.min(255, 168 * k), b = Math.min(255, 72 * k);
    g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
    g.fillRect(x, y, 1, 1);
  }
  g.fillStyle = 'rgba(120,80,30,0.55)';
  for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 1, 32);
  return c;
}

export function bedGeometry(model: ModelElement[], yRot: number): THREE.BufferGeometry {
  const faces = bake({ model, y: yRot });
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [];
  for (const f of faces) {
    const n = DIR_VEC[f.dir], base = pos.length / 3;
    for (let i = 0; i < 4; i++) { pos.push(f.pts[i][0] - 0.5, f.pts[i][1], f.pts[i][2] - 0.5); uv.push(f.uvs[i][0], f.uvs[i][1]); nrm.push(n[0], n[1], n[2]); col.push(1, 1, 1); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
