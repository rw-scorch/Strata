export type Dir = 'down' | 'up' | 'north' | 'south' | 'west' | 'east';
export interface ModelFace { tex: string; uv?: [number, number, number, number]; rot?: number; cull?: boolean }
export interface ModelElement { from: [number, number, number]; to: [number, number, number]; faces: Partial<Record<Dir, ModelFace>> }
export interface Variant { model: ModelElement[]; x?: number; y?: number }

export const DIR_VEC: Record<Dir, [number, number, number]> = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const DIRS = Object.keys(DIR_VEC) as Dir[];

type V3 = [number, number, number];
const rx90 = (p: V3): V3 => [p[0], p[2], -p[1]];
const rx90i = (p: V3): V3 => [p[0], -p[2], p[1]];
const ry90 = (p: V3): V3 => [-p[2], p[1], p[0]];
const ry90i = (p: V3): V3 => [p[2], p[1], -p[0]];
const times = (f: (p: V3) => V3, n: number, p: V3): V3 => { for (let i = 0; i < ((n % 4) + 4) % 4; i++) p = f(p); return p; };

export function rotateOut(p: V3, x = 0, y = 0): V3 { return times(ry90, y / 90, times(rx90, x / 90, p)); }
export function rotateIn(p: V3, x = 0, y = 0): V3 { return times(rx90i, x / 90, times(ry90i, y / 90, p)); }

function defaultUv(d: Dir, p: V3): [number, number] {
  switch (d) {
    case 'down': return [p[0], 16 - p[2]];
    case 'up': return [p[0], p[2]];
    case 'north': return [16 - p[0], 16 - p[1]];
    case 'south': return [p[0], 16 - p[1]];
    case 'west': return [p[2], 16 - p[1]];
    default: return [16 - p[2], 16 - p[1]];
  }
}

function defaultRect(d: Dir, e: ModelElement): [number, number, number, number] {
  const a = defaultUv(d, e.from), b = defaultUv(d, e.to);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}

export interface BakedFace { dir: Dir; tex: string; cull: boolean; pts: V3[]; uvs: [number, number][] }

const FACE_CORNERS: Record<Dir, (a: V3, b: V3) => V3[]> = {
  east: (a, b) => [[b[0], a[1], b[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], b[2]]],
  west: (a, b) => [[a[0], a[1], a[2]], [a[0], a[1], b[2]], [a[0], b[1], b[2]], [a[0], b[1], a[2]]],
  up: (a, b) => [[a[0], b[1], b[2]], [b[0], b[1], b[2]], [b[0], b[1], a[2]], [a[0], b[1], a[2]]],
  down: (a, b) => [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]],
  south: (a, b) => [[a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]],
  north: (a, b) => [[b[0], a[1], a[2]], [a[0], a[1], a[2]], [a[0], b[1], a[2]], [b[0], b[1], a[2]]],
};

const dirOf = (v: V3): Dir => DIRS.find((d) => DIR_VEC[d][0] === Math.round(v[0]) && DIR_VEC[d][1] === Math.round(v[1]) && DIR_VEC[d][2] === Math.round(v[2]))!;

export function bake(v: Variant): BakedFace[] {
  const out: BakedFace[] = [];
  const x = v.x ?? 0, y = v.y ?? 0;
  const toWorld = (p: V3): V3 => { const r = rotateOut([p[0] / 16 - 0.5, p[1] / 16 - 0.5, p[2] / 16 - 0.5], x, y); return [r[0] + 0.5, r[1] + 0.5, r[2] + 0.5]; };
  const toModel = (p: V3): V3 => { const r = rotateIn([p[0] - 0.5, p[1] - 0.5, p[2] - 0.5], x, y); return [(r[0] + 0.5) * 16, (r[1] + 0.5) * 16, (r[2] + 0.5) * 16]; };
  for (const e of v.model) {
    const wa = toWorld(e.from), wb = toWorld(e.to);
    const a: V3 = [Math.min(wa[0], wb[0]), Math.min(wa[1], wb[1]), Math.min(wa[2], wb[2])];
    const b: V3 = [Math.max(wa[0], wb[0]), Math.max(wa[1], wb[1]), Math.max(wa[2], wb[2])];
    for (const md of DIRS) {
      const f = e.faces[md];
      if (!f) continue;
      const wd = dirOf(rotateOut(DIR_VEC[md], x, y));
      const pts = FACE_CORNERS[wd](a, b);
      const [du0, dv0, du1, dv1] = defaultRect(md, e);
      const [u0, v0, u1, v1] = f.uv ?? [du0, dv0, du1, dv1];
      const uvs = pts.map((p): [number, number] => {
        const [pu, pv] = defaultUv(md, toModel(p));
        let s = du1 > du0 ? (pu - du0) / (du1 - du0) : 0, t = dv1 > dv0 ? (pv - dv0) / (dv1 - dv0) : 0;
        for (let r = ((f.rot ?? 0) / 90) % 4; r > 0; r--) { const ns = t, nt = 1 - s; s = ns; t = nt; }
        return [(u0 + (u1 - u0) * s) / 16, (v0 + (v1 - v0) * t) / 16];
      });
      out.push({ dir: wd, tex: f.tex, cull: !!f.cull, pts, uvs });
    }
  }
  return out;
}

const cube = (faces: Partial<Record<Dir, ModelFace>>): ModelElement[] => [{ from: [0, 0, 0], to: [16, 16, 16], faces }];
const all = (m: Partial<Record<Dir, string>>, extra: Partial<Record<Dir, Partial<ModelFace>>> = {}): Partial<Record<Dir, ModelFace>> => {
  const o: Partial<Record<Dir, ModelFace>> = {};
  for (const d of DIRS) if (m[d]) o[d] = { tex: m[d]!, cull: true, ...extra[d] };
  return o;
};

export const MODELS = {
  observer: (back: string) => cube(all({ down: 'top', up: 'top', north: 'front', south: back, west: 'side', east: 'side' }, { up: { uv: [0, 16, 16, 0] } })),
  orientable: cube(all({ down: 'top', up: 'top', north: 'front', south: 'side', west: 'side', east: 'side' })),
  orientableVertical: cube(all({ down: 'side', up: 'front', north: 'side', south: 'side', west: 'side', east: 'side' })),
  piston: cube(all({ down: 'side', up: 'side', north: 'platform', south: 'bottom', west: 'side', east: 'side' }, { down: { rot: 180 }, west: { rot: 270 }, east: { rot: 90 } })),
  pistonBase: [{ from: [0, 0, 4], to: [16, 16, 16], faces: { down: { tex: 'side', uv: [0, 4, 16, 16], rot: 180, cull: true }, up: { tex: 'side', uv: [0, 4, 16, 16], cull: true }, north: { tex: 'inside' }, south: { tex: 'bottom', cull: true }, west: { tex: 'side', uv: [0, 4, 16, 16], rot: 270, cull: true }, east: { tex: 'side', uv: [0, 4, 16, 16], rot: 90, cull: true } } }] as ModelElement[],
};

export function facingRot(f: number, vertModel: boolean): { x: number; y: number } {
  switch (f) {
    case 4: return { x: 0, y: 0 };
    case 1: return { x: 0, y: 90 };
    case 5: return { x: 0, y: 180 };
    case 0: return { x: 0, y: 270 };
    case 3: return vertModel ? { x: 0, y: 0 } : { x: 270, y: 0 };
    default: return vertModel ? { x: 180, y: 0 } : { x: 90, y: 0 };
  }
}
