export type Dir = 'down' | 'up' | 'north' | 'south' | 'west' | 'east';
export interface ModelFace { tex: string; uv?: [number, number, number, number]; rot?: number; cull?: boolean }
export interface ModelElement { from: [number, number, number]; to: [number, number, number]; faces: Partial<Record<Dir, ModelFace>>; turnY?: number; turnX?: number; shadeUp?: boolean }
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
      if (e.turnX) {
        const c = Math.cos(e.turnX * Math.PI / 180), s = Math.sin(e.turnX * Math.PI / 180);
        for (let i = 0; i < pts.length; i++) { const m = toModel(pts[i]), py = m[1] - 8, pz = m[2] - 8; pts[i] = toWorld([m[0], 8 + py * c - pz * s, 8 + py * s + pz * c]); }
      }
      if (e.turnY) {
        const c = Math.cos(e.turnY * Math.PI / 180), s = Math.sin(e.turnY * Math.PI / 180);
        for (let i = 0; i < pts.length; i++) { const px = pts[i][0] - 0.5, pz = pts[i][2] - 0.5; pts[i] = [0.5 + px * c + pz * s, pts[i][1], 0.5 - px * s + pz * c]; }
      }
      out.push({ dir: e.shadeUp ? 'up' : wd, tex: f.tex, cull: !!f.cull && !e.turnY && !e.turnX, pts, uvs });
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

const lantern = (hang: boolean): ModelElement[] => {
  const o = hang ? 1 : 0;
  const side = (uv: [number, number, number, number]) => ({ tex: 'lantern', uv });
  return [
    { from: [5, o, 5], to: [11, 7 + o, 11], faces: { down: { ...side([0, 9, 6, 15]), cull: !hang }, up: side([0, 9, 6, 15]), north: side([0, 2, 6, 9]), south: side([0, 2, 6, 9]), west: side([0, 2, 6, 9]), east: side([0, 2, 6, 9]) } },
    { from: [6, 7 + o, 6], to: [10, 9 + o, 10], faces: { ...(hang ? { down: side([1, 10, 5, 14]) } : {}), up: side([1, 10, 5, 14]), north: side([1, 0, 5, 2]), south: side([1, 0, 5, 2]), west: side([1, 0, 5, 2]), east: side([1, 0, 5, 2]) } },
    { from: [6.5, hang ? 11 : 9, 8], to: [9.5, hang ? 15 : 11, 8], turnY: 45, shadeUp: true, faces: { north: side(hang ? [14, 1, 11, 5] : [14, 1, 11, 3]), south: side(hang ? [11, 1, 14, 5] : [11, 1, 14, 3]) } },
    { from: [8, hang ? 10 : 9, 6.5], to: [8, hang ? 16 : 11, 9.5], turnY: 45, shadeUp: true, faces: { west: side(hang ? [14, 6, 11, 12] : [14, 10, 11, 12]), east: side(hang ? [11, 6, 14, 12] : [11, 10, 14, 12]) } },
  ];
};

const PICKLES: [number, number, number][][] = [[[6, 6, 6]], [[3, 3, 6], [9, 8, 4]], [[6, 9, 6], [2, 3, 4], [9, 3, 7]], [[2, 2, 6], [9, 2, 4], [2, 9, 5], [9, 9, 7]]];
const EGGS: [number, number, number, number][] = [[5, 4, 4, 7], [1, 9, 3, 5], [11, 8, 3, 4], [7, 11, 3, 3]];
const seaPickle = (n: number): ModelElement[] => PICKLES[Math.max(0, Math.min(3, n - 1))].flatMap(([x, z, h]): ModelElement[] => {
  const side = { tex: 't', uv: [4, 5, 8, 5 + h] as [number, number, number, number] };
  return [
    { from: [x, 0, z], to: [x + 4, h, z + 4], faces: { up: { tex: 't', uv: [8, 1, 12, 5] }, north: side, south: side, west: side, east: side } },
    { from: [x + 1, h, z + 2], to: [x + 3, h + 3, z + 2], shadeUp: true, faces: { north: { tex: 't', uv: [1, 0, 3, 3] }, south: { tex: 't', uv: [1, 0, 3, 3] } } },
  ];
});
const turtleEgg = (n: number): ModelElement[] => EGGS.slice(0, Math.max(1, Math.min(4, n))).map(([x, z, w, h]) => {
  const side = { tex: 't', uv: [1, 4, 1 + w, 4 + h] as [number, number, number, number] };
  return { from: [x, 0, z], to: [x + w, h, z + w], faces: { up: { tex: 't', uv: [0, 0, w, w] }, north: side, south: side, west: side, east: side } };
});
const conduitFace = { tex: 't', uv: [5, 5, 11, 11] as [number, number, number, number] };

const brewPad = (x: number, z: number): ModelElement => ({ from: [x, 0, z], to: [x + 6, 2, z + 6], faces: { down: { tex: 'base', cull: true }, up: { tex: 'base' }, north: { tex: 'base' }, south: { tex: 'base' }, west: { tex: 'base' }, east: { tex: 'base' } } });
const brewArm = (has: boolean, turnY: number): ModelElement => ({ from: [8, 0, 8], to: [16, 16, 8], turnY, shadeUp: true, faces: { north: { tex: 'stand', uv: has ? [0, 0, 8, 16] : [16, 0, 8, 16] }, south: { tex: 'stand', uv: has ? [8, 0, 0, 16] : [8, 0, 16, 16] } } });
const brewingStand = (m: number): ModelElement[] => {
  const rod = { tex: 'stand', uv: [7, 2, 9, 16] as [number, number, number, number] };
  return [brewPad(9, 5), brewPad(2, 1), brewPad(2, 9), { from: [7, 0, 7], to: [9, 14, 9], faces: { up: { tex: 'stand', uv: [7, 0, 9, 2] }, north: rod, south: rod, west: rod, east: rod } }, brewArm(!!(m & 1), 0), brewArm(!!(m & 2), 135), brewArm(!!(m & 4), 225)];
};

type Uv = [number, number, number, number];
const bf = (tex: string, uv: Uv, cull = false): ModelFace => ({ tex, uv, cull });
function bedPart(head: boolean): ModelElement[] {
  const end = head ? 'north' : 'south', mat: Uv = [0, 7, 16, 13];
  const z0 = head ? 0 : 13;
  const L = (o: number): Uv => [o, 13, o + 3, 16];
  const legs: [number, Partial<Record<Dir, [string, number, boolean?]>>][] = head
    ? [[0, { down: ['west', 6, true], north: ['north', 13, true], south: ['west', 3], west: ['west', 0, true], east: ['north', 10] }],
      [13, { down: ['east', 7, true], north: ['north', 0, true], south: ['east', 10], west: ['north', 3], east: ['east', 13, true] }]]
    : [[0, { down: ['west', 7, true], north: ['west', 10], south: ['south', 0, true], west: ['west', 13, true], east: ['south', 3] }],
      [13, { down: ['east', 6, true], north: ['east', 3], south: ['south', 13, true], west: ['south', 10], east: ['east', 0, true] }]];
  return [
    { from: [0, 3, 0], to: [16, 9, 16], faces: { down: bf('down', [0, 0, 16, 16]), up: bf('up', [0, 0, 16, 16]), [end]: bf(end, mat, true), west: bf('west', mat, true), east: bf('east', mat, true) } },
    ...legs.map(([x0, fs]): ModelElement => ({
      from: [x0, 0, z0], to: [x0 + 3, 3, z0 + 3],
      faces: Object.fromEntries(Object.entries(fs).map(([d, [t, o, c]]) => [d, bf(t, L(o), !!c)])),
    })),
  ];
}


const POT_BODY: ModelElement[] = [
  { from: [5, 0, 5], to: [6, 6, 11], faces: { down: bf('pot', [5, 5, 6, 11], true), up: bf('pot', [5, 5, 6, 11]), north: bf('pot', [10, 10, 11, 16]), south: bf('pot', [5, 10, 6, 16]), west: bf('pot', [5, 10, 11, 16]), east: bf('pot', [5, 10, 11, 16]) } },
  { from: [10, 0, 5], to: [11, 6, 11], faces: { down: bf('pot', [10, 5, 11, 11], true), up: bf('pot', [10, 5, 11, 11]), north: bf('pot', [5, 10, 6, 16]), south: bf('pot', [10, 10, 11, 16]), west: bf('pot', [5, 10, 11, 16]), east: bf('pot', [5, 10, 11, 16]) } },
  { from: [6, 0, 5], to: [10, 6, 6], faces: { down: bf('pot', [6, 10, 10, 11], true), up: bf('pot', [6, 5, 10, 6]), north: bf('pot', [6, 10, 10, 16]), south: bf('pot', [6, 10, 10, 16]) } },
  { from: [6, 0, 10], to: [10, 6, 11], faces: { down: bf('pot', [6, 5, 10, 6], true), up: bf('pot', [6, 10, 10, 11]), north: bf('pot', [6, 10, 10, 16]), south: bf('pot', [6, 10, 10, 16]) } },
];
const POT_DIRT: ModelElement = { from: [6, 0, 6], to: [10, 4, 10], faces: { down: bf('pot', [6, 12, 10, 16], true), up: bf('dirt', [6, 6, 10, 10]) } };
const R2 = Math.SQRT2;
function xPlanes(tex: string, half: number, y0: number, y1: number, uv: Uv): ModelElement[] {
  const w = half * R2;
  return [
    { from: [8 - w, y0, 8], to: [8 + w, y1, 8], turnY: 45, shadeUp: true, faces: { north: bf(tex, uv), south: bf(tex, uv) } },
    { from: [8, y0, 8 - w], to: [8, y1, 8 + w], turnY: 45, shadeUp: true, faces: { west: bf(tex, uv), east: bf(tex, uv) } },
  ];
}
function pottedPlant(kind: string): ModelElement[] {
  const pot = [...POT_BODY, POT_DIRT];
  switch (kind) {
    case 'empty': return pot;
    case 'emissive': return [...pot, ...xPlanes('plant', 5.4, 4, 16, [0, 0, 16, 16]), ...xPlanes('emit', 5.4, 4, 16, [0, 0, 16, 16])];
    case 'cactus': {
      const side = bf('cactus', [6, 0, 10, 11]);
      return [
        { from: [5, 0, 5], to: [11, 6, 11], faces: { down: bf('pot', [5, 5, 6, 11], true), up: bf('pot', [5, 5, 11, 11]), north: bf('pot', [5, 10, 11, 16]), south: bf('pot', [5, 10, 11, 16]), west: bf('pot', [5, 10, 11, 16]), east: bf('pot', [5, 10, 11, 16]) } },
        { from: [6, 5, 6], to: [10, 16, 10], faces: { up: { tex: 'top', uv: [6, 6, 10, 10] }, north: side, south: side, west: side, east: side } },
      ];
    }
    case 'bamboo': {
      const st = bf('stalk', [6, 0, 8, 16]);
      return [...pot,
        { from: [7, 0, 7], to: [9, 16, 9], faces: { up: bf('stalk', [13, 0, 15, 2]), north: st, south: st, west: st, east: st } },
        { from: [0, 2, 8], to: [16, 18, 8], shadeUp: true, faces: { north: bf('leaf', [0, 0, 16, 16]), south: bf('leaf', [16, 0, 0, 16]) } },
      ];
    }
    case 'azalea': {
      return [...pot,
        { from: [4, 15.9, 4], to: [12, 16, 12], faces: { down: bf('top', [4, 12, 12, 4]), up: bf('top', [4, 4, 12, 12]) } },
        { from: [4, 8, 4], to: [12, 16, 4], faces: { north: bf('side', [4, 5, 12, 13]), south: bf('side', [12, 5, 4, 13]) } },
        { from: [4, 8, 12], to: [12, 16, 12], faces: { north: bf('side', [12, 5, 4, 13]), south: bf('side', [4, 5, 12, 13]) } },
        { from: [4, 8, 4], to: [4, 16, 12], faces: { west: bf('side', [4, 5, 12, 13]), east: bf('side', [12, 5, 4, 13]) } },
        { from: [12, 8, 4], to: [12, 16, 12], faces: { west: bf('side', [12, 5, 4, 13]), east: bf('side', [4, 5, 12, 13]) } },
        ...xPlanes('plant', 5.4, 4, 16, [0, 4, 16, 16]),
      ];
    }
    case 'propagule': return [...pot, ...xPlanes('plant', 3.5, 9, 15, [4, 1, 11, 7]), ...xPlanes('plant', 1, 0, 9, [7, 7, 9, 16])];
    default: return [...pot, ...xPlanes('plant', 5.4, 4, 16, [0, 0, 16, 16])];
  }
}

const azaleaBush: ModelElement[] = [
  { from: [0, 15.9, 0], to: [16, 16, 16], faces: { down: bf('top', [0, 16, 16, 0]), up: bf('top', [0, 0, 16, 16]) } },
  { from: [0, 0, 0.1], to: [16, 16, 0.1], faces: { north: bf('side', [0, 0, 16, 16]), south: bf('side', [16, 0, 0, 16]) } },
  { from: [0, 0, 15.9], to: [16, 16, 15.9], faces: { north: bf('side', [16, 0, 0, 16]), south: bf('side', [0, 0, 16, 16]) } },
  { from: [0.1, 0, 0], to: [0.1, 16, 16], faces: { west: bf('side', [0, 0, 16, 16]), east: bf('side', [16, 0, 0, 16]) } },
  { from: [15.9, 0, 0], to: [15.9, 16, 16], faces: { west: bf('side', [16, 0, 0, 16]), east: bf('side', [0, 0, 16, 16]) } },
  ...xPlanes('plant', 7.2, 0, 15.9, [0, 0, 16, 16]),
];

const SHELF_PANEL: Record<string, Uv> = { unpowered: [0, 2, 8, 6], unconnected: [8, 12, 16, 16], left: [0, 8, 8, 12], center: [0, 12, 8, 16], right: [8, 8, 16, 12] };
function shelf(panel: string): ModelElement[] {
  const t = (uv: Uv, cull = false) => bf('t', uv, cull);
  return [
    { from: [0, 0, 13], to: [16, 16, 16], faces: { east: t([8, 0, 9.5, 8], true), south: t([8, 0, 16, 8], true), west: t([14.5, 0, 16, 8], true), up: t([16, 5, 8, 3.5], true), down: t([16, 6, 8, 4.5], true) } },
    { from: [0, 0, 11], to: [16, 4, 13], faces: { north: t([0, 6, 8, 8]), east: t([1.5, 6, 2.5, 8], true), west: t([5.5, 6, 6.5, 8], true), up: t([8, 3.5, 16, 4.5]), down: t([16, 4.5, 8, 3.5], true) } },
    { from: [0, 12, 11], to: [16, 16, 13], faces: { north: t([0, 0, 8, 2]), east: t([1.5, 0, 2.5, 2], true), west: t([5.5, 0, 6.5, 2], true), up: t([16, 6, 8, 5], true), down: t([8, 5, 16, 6]) } },
    { from: [0, 4, 13], to: [16, 12, 13], faces: { north: t(SHELF_PANEL[panel] ?? SHELF_PANEL.unpowered) } },
  ];
}

const lectern: ModelElement[] = [
  { from: [0, 0, 0], to: [16, 2, 16], faces: { north: bf('base', [0, 14, 16, 16], true), east: bf('base', [0, 6, 16, 8], true), south: bf('base', [0, 6, 16, 8], true), west: bf('base', [0, 6, 16, 8], true), up: { tex: 'base', uv: [0, 0, 16, 16], rot: 180 }, down: bf('bottom', [0, 0, 16, 16], true) } },
  { from: [4, 2, 4], to: [12, 15, 12], faces: { north: bf('front', [0, 0, 8, 13]), east: { tex: 'sides', uv: [2, 16, 15, 8], rot: 90 }, south: bf('front', [8, 3, 16, 16]), west: { tex: 'sides', uv: [2, 8, 15, 16], rot: 90 } } },
  { from: [0.0125, 12, 3], to: [15.9875, 16, 16], turnX: -22.5, faces: { north: bf('sides', [0, 0, 16, 4]), east: bf('sides', [0, 4, 13, 8]), south: bf('sides', [0, 4, 16, 8]), west: bf('sides', [0, 4, 13, 8]), up: { tex: 'top', uv: [0, 1, 16, 14], rot: 180 }, down: bf('bottom', [0, 0, 16, 13]) } },
];

export const MODELS = {
  lectern,
  bedHead: bedPart(true),
  bedFoot: bedPart(false),
  brewingStand,
  seaPickle,
  turtleEgg,
  conduit: [{ from: [5, 5, 5], to: [11, 11, 11], faces: { down: conduitFace, up: conduitFace, north: conduitFace, south: conduitFace, west: conduitFace, east: conduitFace } }] as ModelElement[],
  lantern: lantern(false),
  lanternHanging: lantern(true),
  observer: (back: string) => cube(all({ down: 'top', up: 'top', north: 'front', south: back, west: 'side', east: 'side' }, { up: { uv: [0, 16, 16, 0] } })),
  orientable: cube(all({ down: 'top', up: 'top', north: 'front', south: 'side', west: 'side', east: 'side' })),
  orientableVertical: cube(all({ down: 'side', up: 'front', north: 'side', south: 'side', west: 'side', east: 'side' })),
  piston: cube(all({ down: 'side', up: 'side', north: 'platform', south: 'bottom', west: 'side', east: 'side' }, { down: { rot: 180 }, west: { rot: 270 }, east: { rot: 90 } })),
  pottedPlant,
  azaleaBush,
  potGlow: xPlanes('emit', 5.4, 4, 16, [0, 0, 16, 16]),
  shelf,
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
