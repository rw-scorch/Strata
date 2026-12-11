import type { MobType } from '../core/sim/mobs';
import { llamaParts, camelParts } from './wildParts';
import { COLOR_RGB, COLORS } from '../core/blocks';
import { BIT_TAME, BIT_CHEST, BIT_SADDLE, BIT_BARE, BIT_GEAR, COLLAR_SHIFT, HORSE_COATS } from '../core/sim/pasture';

export interface PPart { n: string; s: [number, number, number]; p: [number, number, number]; o?: [number, number, number]; c: number; e?: boolean; parent?: string; r?: [number, number, number]; }

const dk = (c: number, f = 0.75) => ((((c >> 16) & 255) * f) << 16) | ((((c >> 8) & 255) * f) << 8) | ((c & 255) * f);
const lt = (c: number, f = 0.35) => ((((c >> 16) & 255) + (255 - ((c >> 16) & 255)) * f) << 16) | ((((c >> 8) & 255) + (255 - ((c >> 8) & 255)) * f) << 8) | ((c & 255) + (255 - (c & 255)) * f);
const eyes = (parent: string, x: number, y: number, z: number, c = 0x111111, w = 0.06, e = false): PPart[] => [
  { n: 'eyeL', s: [w, w, 0.02], p: [0, 0, 0], o: [-x, y, z], c, e, parent },
  { n: 'eyeR', s: [w, w, 0.02], p: [0, 0, 0], o: [x, y, z], c, e, parent },
];
const quad = (s: [number, number, number], x: number, y: number, zf: number, zh: number, c: number, hoof?: number): PPart[] => {
  const out: PPart[] = [];
  ([[-x, zf], [x, zf], [-x, zh], [x, zh]] as const).forEach(([px, pz], i) => {
    out.push({ n: `leg${i}`, s, p: [px, y, pz], o: [0, -s[1] / 2, 0], c });
    if (hoof !== undefined) out.push({ n: `hoof${i}`, s: [s[0] + 0.01, 0.1, s[2] + 0.01], p: [0, 0, 0], o: [0, -s[1] + 0.05, 0], c: hoof, parent: `leg${i}` });
  });
  return out;
};

const COW_COLORS = [[0x3e2c22, 0xf0ece4], [0x8a4626, 0xd8a06a], [0x2e2622, 0xd8ccb4]] as const;
const MOOSH = [[0xa8201c, 0xe8e0dc, 0xc82820], [0x8a6440, 0xd8c8a8, 0x9a6a3a]] as const;
const RABBIT = [0x8a6a48, 0xeeeeea, 0x2c2622, 0xd8b868, 0x8a7c6e, 0xeeeeea];
const HORSE = [0xe8e4da, 0xd8b880, 0x9a5a2a, 0x6a4228, 0x262222, 0x7a7672, 0x3e2a1c];
const WOLF = [0xd8d4cc, 0x8a7458, 0xb0aaa4, 0x2e2c2c, 0x8a5434, 0xa86438, 0xd8c8a0, 0xa89070, 0xf2f2f2];
const CAT = [0x8a7258, 0x2a2a30, 0xd0844a, 0xe8dcc8, 0x8a8e96, 0xf0eee8, 0xe8c8a0, 0xf0ece4, 0xf4f4f4, 0x6a6a6a, 0x18181c];

function cow(bits: number, moosh: boolean): PPart[] {
  const v = bits & 63, warm = !moosh && v === 1;
  const [base, patch] = moosh ? MOOSH[v] ?? MOOSH[0] : COW_COLORS[v] ?? COW_COLORS[0];
  const out: PPart[] = [
    { n: 'body', s: [0.76, 0.62, 1.12], p: [0, 0.95, 0.06], c: base },
    { n: 'patchA', s: [0.78, 0.34, 0.32], p: [0, 1.02, 0.28], c: patch },
    { n: 'patchB', s: [0.5, 0.2, 0.3], p: [0.14, 1.17, -0.3], c: patch },
    { n: 'udder', s: [0.26, 0.12, 0.3], p: [0, 0.6, 0.3], c: 0xe0a0a0 },
    { n: 'tail', s: [0.07, 0.5, 0.07], p: [0, 1.24, 0.62], o: [0, -0.25, 0], r: [-0.15, 0, 0], c: dk(base) },
    { n: 'tuft', s: [0.11, 0.12, 0.11], p: [0, 0, 0], o: [0, -0.52, 0], c: patch, parent: 'tail' },
    { n: 'head', s: [0.5, 0.48, 0.38], p: [0, 1.18, -0.6], o: [0, 0, -0.12], c: base },
    { n: 'blaze', s: [0.18, 0.3, 0.02], p: [0, 0, 0], o: [0, 0.06, -0.31], c: patch, parent: 'head' },
    { n: 'muzzle', s: [0.38, 0.2, 0.1], p: [0, 0, 0], o: [0, -0.13, -0.34], c: 0xd8a090, parent: 'head' },
    { n: 'nostrils', s: [0.26, 0.05, 0.02], p: [0, 0, 0], o: [0, -0.1, -0.395], c: 0x6a3a30, parent: 'head' },
    ...eyes('head', 0.15, 0.06, -0.32),
    { n: 'earL', s: [0.14, 0.08, 0.06], p: [0, 0, 0], o: [-0.3, 0.12, -0.04], c: dk(base, 0.85), parent: 'head' },
    { n: 'earR', s: [0.14, 0.08, 0.06], p: [0, 0, 0], o: [0.3, 0.12, -0.04], c: dk(base, 0.85), parent: 'head' },
    ...quad([0.22, 0.66, 0.22], 0.24, 0.66, -0.36, 0.42, dk(base, 0.85), 0x2a2420),
  ];
  if (warm) out.push(
    { n: 'hornL', s: [0.24, 0.1, 0.1], p: [0, 0, 0], o: [-0.36, 0.22, -0.04], c: 0xe0d4b4, parent: 'head' },
    { n: 'hornR', s: [0.24, 0.1, 0.1], p: [0, 0, 0], o: [0.36, 0.22, -0.04], c: 0xe0d4b4, parent: 'head' },
    { n: 'tipL', s: [0.08, 0.16, 0.08], p: [0, 0, 0], o: [-0.46, 0.33, -0.04], c: 0x5a4a3a, parent: 'head' },
    { n: 'tipR', s: [0.08, 0.16, 0.08], p: [0, 0, 0], o: [0.46, 0.33, -0.04], c: 0x5a4a3a, parent: 'head' },
  );
  else out.push(
    { n: 'hornL', s: [0.07, 0.17, 0.07], p: [0, 0, 0], o: [-0.27, 0.32, -0.04], c: 0xd8d0b8, parent: 'head' },
    { n: 'hornR', s: [0.07, 0.17, 0.07], p: [0, 0, 0], o: [0.27, 0.32, -0.04], c: 0xd8d0b8, parent: 'head' },
  );
  if (!moosh && v === 2) out.push({ n: 'fur', s: [0.82, 0.22, 1.0], p: [0, 1.2, 0.06], c: patch }, { n: 'bangs', s: [0.4, 0.14, 0.06], p: [0, 0, 0], o: [0, 0.2, -0.33], c: patch, parent: 'head' });
  if (moosh) {
    const cap = (MOOSH[v] ?? MOOSH[0])[2];
    const shroom = (n: string, x: number, y: number, z: number, parent?: string): PPart[] => [
      { n: `${n}s`, s: [0.06, 0.12, 0.06], p: parent ? [0, 0, 0] : [x, y, z], o: parent ? [x, y + 0.06, z] : [0, 0.06, 0], c: 0xe8dcc8, parent },
      { n: `${n}c`, s: [0.2, 0.08, 0.2], p: parent ? [0, 0, 0] : [x, y, z], o: parent ? [x, y + 0.15, z] : [0, 0.15, 0], c: cap, parent },
      { n: `${n}d`, s: [0.06, 0.02, 0.06], p: parent ? [0, 0, 0] : [x, y, z], o: parent ? [x + 0.04, y + 0.2, z - 0.03] : [0.04, 0.2, -0.03], c: v === 0 ? 0xf0f0f0 : dk(cap, 0.7), parent },
    ];
    out.push(...shroom('m1', -0.18, 1.26, -0.05), ...shroom('m2', 0.16, 1.26, 0.32), ...shroom('m3', 0, 0.24, -0.02, 'head'));
  }
  return out;
}

function rabbit(bits: number): PPart[] {
  const v = bits & 63, base = RABBIT[v] ?? RABBIT[0], belly = v === 2 ? 0x4a4440 : lt(base, 0.5);
  const out: PPart[] = [
    { n: 'body', s: [0.3, 0.26, 0.4], p: [0, 0.22, 0.02], c: base },
    { n: 'haunch', s: [0.34, 0.2, 0.22], p: [0, 0.16, 0.12], c: dk(base, 0.92) },
    { n: 'tail', s: [0.12, 0.12, 0.08], p: [0, 0.28, 0.26], c: 0xf4f4f0 },
    { n: 'head', s: [0.24, 0.22, 0.24], p: [0, 0.37, -0.16], o: [0, 0, -0.06], c: base },
    { n: 'nose', s: [0.06, 0.04, 0.02], p: [0, 0, 0], o: [0, -0.02, -0.19], c: 0xe8a0a8, parent: 'head' },
    { n: 'chin', s: [0.14, 0.06, 0.04], p: [0, 0, 0], o: [0, -0.08, -0.17], c: belly, parent: 'head' },
    ...eyes('head', 0.09, 0.03, -0.18, 0x111111, 0.05),
    { n: 'earL', s: [0.07, 0.26, 0.04], p: [0, 0, 0], o: [-0.06, 0.24, 0.04], r: [0.25, 0, -0.1], c: base, parent: 'head' },
    { n: 'earR', s: [0.07, 0.26, 0.04], p: [0, 0, 0], o: [0.06, 0.24, 0.04], r: [0.25, 0, 0.1], c: base, parent: 'head' },
    { n: 'leg0', s: [0.06, 0.14, 0.06], p: [-0.08, 0.14, -0.12], o: [0, -0.07, 0], c: belly },
    { n: 'leg1', s: [0.06, 0.14, 0.06], p: [0.08, 0.14, -0.12], o: [0, -0.07, 0], c: belly },
    { n: 'footL', s: [0.08, 0.05, 0.2], p: [-0.12, 0.025, 0.1], c: belly },
    { n: 'footR', s: [0.08, 0.05, 0.2], p: [0.12, 0.025, 0.1], c: belly },
  ];
  if (v === 5) out.push({ n: 'spotA', s: [0.31, 0.12, 0.14], p: [0, 0.26, -0.02], c: 0x2c2622 }, { n: 'spotB', s: [0.1, 0.1, 0.02], p: [0, 0, 0], o: [0.06, 0.05, -0.185], c: 0x2c2622, parent: 'head' });
  if (v === 4) out.push({ n: 'speck', s: [0.31, 0.06, 0.3], p: [0, 0.34, 0.04], c: 0x5a5048 });
  return out;
}

function equine(type: MobType, bits: number): PPart[] {
  const donkey = type !== 'windmane';
  const v = bits & 63, coat = type === 'longear' ? 0x7a6a5a : type === 'packtrot' ? 0x5a3a24 : HORSE[v % HORSE_COATS.length] ?? HORSE[3];
  const mark = type === 'windmane' ? Math.floor(v / HORSE_COATS.length) : 0;
  const mane = type === 'windmane' ? (v % 7 === 0 || v % 7 === 1 ? lt(coat, 0.2) : dk(coat, 0.55)) : 0x3a2e24;
  const muzzle = donkey ? 0xc8b8a4 : dk(coat, 0.8);
  const scale = type === 'longear' ? 0.86 : type === 'packtrot' ? 0.93 : 1;
  const S = (a: [number, number, number]): [number, number, number] => [a[0] * scale, a[1] * scale, a[2] * scale];
  const out: PPart[] = [
    { n: 'body', s: S([0.62, 0.62, 1.38]), p: S([0, 1.08, 0.05]), c: coat },
    { n: 'neck', s: S([0.26, 0.78, 0.42]), p: S([0, 1.26, -0.52]), o: S([0, 0.32, 0]), r: [-0.52, 0, 0], c: coat },
    { n: 'mane', s: S([0.1, 0.84, 0.12]), p: [0, 0, 0], o: S([0, 0.34, 0.22]), c: mane, parent: 'neck' },
    { n: 'head', s: S([0.38, 0.34, 0.46]), p: S([0, 0.7, 0]), o: S([0, 0.02, -0.1]), r: [0.42, 0, 0], c: coat, parent: 'neck' },
    { n: 'muzzle', s: S([0.3, 0.28, 0.32]), p: [0, 0, 0], o: S([0, -0.05, -0.42]), c: muzzle, parent: 'head' },
    { n: 'nostrils', s: S([0.22, 0.06, 0.02]), p: [0, 0, 0], o: S([0, -0.03, -0.585]), c: 0x2a2220, parent: 'head' },
    ...eyes('head', 0.2 * scale, 0.06 * scale, -0.18 * scale, 0x111111, 0.06),
    ...(donkey
      ? [{ n: 'earL', s: S([0.08, 0.36, 0.06]), p: [0, 0, 0] as [number, number, number], o: S([-0.1, 0.32, 0.08]), r: [0.2, 0, -0.25] as [number, number, number], c: coat, parent: 'head' },
         { n: 'earR', s: S([0.08, 0.36, 0.06]), p: [0, 0, 0] as [number, number, number], o: S([0.1, 0.32, 0.08]), r: [0.2, 0, 0.25] as [number, number, number], c: coat, parent: 'head' }]
      : [{ n: 'earL', s: S([0.08, 0.14, 0.05]), p: [0, 0, 0] as [number, number, number], o: S([-0.11, 0.24, 0.1]), c: coat, parent: 'head' },
         { n: 'earR', s: S([0.08, 0.14, 0.05]), p: [0, 0, 0] as [number, number, number], o: S([0.11, 0.24, 0.1]), c: coat, parent: 'head' }]),
    { n: 'tail', s: S([0.16, 0.82, 0.16]), p: S([0, 1.3, 0.74]), o: S([0, -0.41, 0]), r: [-0.45, 0, 0], c: mane },
    ...quad(S([0.2, 0.84, 0.2]), 0.2 * scale, 0.84 * scale, -0.5 * scale, 0.56 * scale, coat, 0x2a2420),
  ];
  if (mark === 1 || mark === 2) {
    for (let i = 0; i < 4; i++) out.push({ n: `sock${i}`, s: S([0.21, 0.22, 0.21]), p: [0, 0, 0], o: S([0, -0.68, 0]), c: 0xf0ece4, parent: `leg${i}` });
    out.push({ n: 'blaze', s: S([0.12, 0.3, 0.02]), p: [0, 0, 0], o: S([0, 0.02, -0.34]), c: 0xf0ece4, parent: 'head' });
    if (mark === 2) out.push({ n: 'field', s: S([0.64, 0.4, 0.5]), p: S([0, 1.04, 0.4]), c: 0xf0ece4 });
  }
  if (mark === 3 || mark === 4) {
    const dot = mark === 3 ? 0xf0ece4 : 0x1e1a18;
    [[-0.32, 1.2, 0.3], [0.32, 1.0, -0.2], [-0.32, 0.96, -0.4], [0.32, 1.22, 0.45], [0.1, 1.4, 0.1], [-0.12, 1.4, -0.35]].forEach(([x, y, z], i) => out.push({ n: `dot${i}`, s: S([0.02, 0.1, 0.1]), p: S([x < 0 ? x - 0.001 : x + 0.001, y, z]), c: dot }));
  }
  if (bits & BIT_SADDLE) out.push(
    { n: 'saddle', s: S([0.66, 0.1, 0.56]), p: S([0, 1.42, -0.08]), c: 0x5a3a20 },
    { n: 'cantle', s: S([0.5, 0.12, 0.08]), p: S([0, 1.52, 0.18]), c: 0x4a2e18 },
    { n: 'pommel', s: S([0.2, 0.12, 0.08]), p: S([0, 1.52, -0.32]), c: 0x4a2e18 },
    { n: 'stirL', s: S([0.04, 0.4, 0.06]), p: S([-0.34, 1.2, -0.06]), c: 0x3a2a1a },
    { n: 'stirR', s: S([0.04, 0.4, 0.06]), p: S([0.34, 1.2, -0.06]), c: 0x3a2a1a },
    { n: 'bridle', s: S([0.4, 0.06, 0.48]), p: [0, 0, 0], o: S([0, -0.02, -0.22]), c: 0x3a2a1a, parent: 'head' },
  );
  if (bits & BIT_CHEST) out.push(
    { n: 'chestL', s: S([0.14, 0.4, 0.5]), p: S([-0.38, 1.12, 0.3]), c: 0x8a5a2a },
    { n: 'chestR', s: S([0.14, 0.4, 0.5]), p: S([0.38, 1.12, 0.3]), c: 0x8a5a2a },
    { n: 'latchL', s: S([0.02, 0.1, 0.08]), p: S([-0.455, 1.16, 0.3]), c: 0xb8b8b8 },
    { n: 'latchR', s: S([0.02, 0.1, 0.08]), p: S([0.455, 1.16, 0.3]), c: 0xb8b8b8 },
  );
  return out;
}

function collar(bits: number, s: [number, number, number], p: [number, number, number]): PPart[] {
  if (!(bits & BIT_TAME)) return [];
  const c = COLOR_RGB[COLORS[(bits >> COLLAR_SHIFT) & 15]];
  return [{ n: 'collar', s, p, c }];
}

function wolf(bits: number): PPart[] {
  const v = bits & 63, base = WOLF[v] ?? WOLF[0], back = dk(base, 0.78), belly = v === 3 ? 0x4a4644 : lt(base, 0.3);
  const out: PPart[] = [
    { n: 'body', s: [0.36, 0.34, 0.62], p: [0, 0.5, 0.12], c: base },
    { n: 'saddleFur', s: [0.37, 0.1, 0.5], p: [0, 0.64, 0.12], c: back },
    { n: 'mane', s: [0.46, 0.44, 0.38], p: [0, 0.54, -0.2], c: base },
    { n: 'head', s: [0.36, 0.34, 0.26], p: [0, 0.7, -0.42], o: [0, 0, -0.06], c: base },
    { n: 'snout', s: [0.18, 0.15, 0.22], p: [0, 0, 0], o: [0, -0.08, -0.28], c: belly, parent: 'head' },
    { n: 'nose', s: [0.08, 0.06, 0.04], p: [0, 0, 0], o: [0, -0.03, -0.39], c: 0x1a1a1a, parent: 'head' },
    ...eyes('head', 0.1, 0.05, -0.2, 0x111111, 0.05),
    { n: 'earL', s: [0.1, 0.12, 0.06], p: [0, 0, 0], o: [-0.12, 0.22, 0.02], c: back, parent: 'head' },
    { n: 'earR', s: [0.1, 0.12, 0.06], p: [0, 0, 0], o: [0.12, 0.22, 0.02], c: back, parent: 'head' },
    { n: 'tail', s: [0.12, 0.46, 0.12], p: [0, 0.64, 0.44], o: [0, -0.23, 0], r: [-0.9, 0, 0], c: back },
    ...quad([0.12, 0.5, 0.12], 0.1, 0.5, -0.24, 0.34, base),
    ...collar(bits, [0.4, 0.1, 0.12], [0, 0.56, -0.42]),
  ];
  if (v === 6) out.push({ n: 'spotA', s: [0.37, 0.12, 0.16], p: [0, 0.56, 0.0], c: 0x5a4632 }, { n: 'spotB', s: [0.37, 0.1, 0.12], p: [0, 0.48, 0.3], c: 0x5a4632 });
  if (v === 7) for (let i = 0; i < 3; i++) out.push({ n: `stripe${i}`, s: [0.37, 0.35, 0.04], p: [0, 0.5, -0.02 + i * 0.16], c: 0x5a4632 });
  return out;
}

function cat(bits: number, ocelot: boolean): PPart[] {
  const v = bits & 63, base = ocelot ? 0xe0c060 : CAT[v] ?? CAT[0];
  const points = v === 3 || v === 7 ? 0x4a3a30 : null, chest = v === 1 || v === 9 ? 0xf0f0f0 : null;
  const eye = ocelot ? 0x8ad040 : v === 3 || v === 7 ? 0x6aa0e0 : 0xb0d040;
  const out: PPart[] = [
    { n: 'body', s: [0.24, 0.24, 0.62], p: [0, 0.42, 0.02], c: base },
    { n: 'head', s: [0.3, 0.24, 0.26], p: [0, 0.56, -0.36], o: [0, 0.02, -0.04], c: base },
    { n: 'nose', s: [0.14, 0.1, 0.06], p: [0, 0, 0], o: [0, -0.05, -0.19], c: points ?? lt(base, 0.3), parent: 'head' },
    ...eyes('head', 0.08, 0.04, -0.175, eye, 0.05),
    { n: 'earL', s: [0.06, 0.08, 0.08], p: [0, 0, 0], o: [-0.09, 0.17, 0.02], c: points ?? base, parent: 'head' },
    { n: 'earR', s: [0.06, 0.08, 0.08], p: [0, 0, 0], o: [0.09, 0.17, 0.02], c: points ?? base, parent: 'head' },
    { n: 'tail', s: [0.06, 0.5, 0.06], p: [0, 0.5, 0.32], o: [0, -0.25, 0], r: [-1.0, 0, 0], c: points ?? base },
    { n: 'leg0', s: [0.1, 0.42, 0.1], p: [-0.07, 0.42, -0.22], o: [0, -0.21, 0], c: points ?? base },
    { n: 'leg1', s: [0.1, 0.42, 0.1], p: [0.07, 0.42, -0.22], o: [0, -0.21, 0], c: points ?? base },
    { n: 'leg2', s: [0.1, 0.34, 0.1], p: [-0.07, 0.34, 0.24], o: [0, -0.17, 0], c: base },
    { n: 'leg3', s: [0.1, 0.34, 0.1], p: [0.07, 0.34, 0.24], o: [0, -0.17, 0], c: base },
    ...collar(bits, [0.32, 0.06, 0.12], [0, 0.47, -0.3]),
  ];
  if (chest) out.push({ n: 'bib', s: [0.18, 0.14, 0.02], p: [0, 0.4, -0.3], c: chest });
  if (ocelot || v === 0) [[0.1, 0.5, -0.1], [-0.1, 0.48, 0.1], [0.1, 0.46, 0.22], [-0.1, 0.52, -0.2], [0, 0.55, 0.05]].forEach(([x, y, z], i) => out.push({ n: `spot${i}`, s: [0.08, 0.04, 0.08], p: [x, y, z], c: ocelot ? 0x6a4a20 : dk(base, 0.6) }));
  if (v === 5) out.push({ n: 'calA', s: [0.25, 0.12, 0.2], p: [0, 0.48, -0.1], c: 0xd0844a }, { n: 'calB', s: [0.25, 0.1, 0.16], p: [0, 0.48, 0.2], c: 0x2a2a30 });
  return out;
}

function ironGolem(): PPart[] {
  const iron = 0xd4ccc2, shade = 0xb8b0a6, vine = 0x4a7a2a;
  return [
    { n: 'legL', s: [0.36, 0.95, 0.3], p: [-0.25, 0.95, 0], o: [0, -0.475, 0], c: shade },
    { n: 'legR', s: [0.36, 0.95, 0.3], p: [0.25, 0.95, 0], o: [0, -0.475, 0], c: shade },
    { n: 'waist', s: [0.56, 0.32, 0.38], p: [0, 1.05, 0], c: iron },
    { n: 'body', s: [1.12, 0.76, 0.7], p: [0, 1.6, -0.02], c: iron },
    { n: 'vineA', s: [0.12, 0.6, 0.02], p: [0.3, 1.55, -0.375], c: vine },
    { n: 'vineB', s: [0.3, 0.1, 0.02], p: [0.22, 1.86, -0.375], c: vine },
    { n: 'vineC', s: [0.1, 0.4, 0.02], p: [-0.35, 1.42, -0.375], c: vine },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.98, -0.14], o: [0, 0.31, -0.06], c: iron },
    { n: 'brow', s: [0.52, 0.08, 0.06], p: [0, 0, 0], o: [0, 0.45, -0.32], c: shade, parent: 'head' },
    { n: 'nose', s: [0.12, 0.26, 0.12], p: [0, 0, 0], o: [0, 0.16, -0.36], c: shade, parent: 'head' },
    ...eyes('head', 0.12, 0.37, -0.315, 0x9a1a1a, 0.08, true),
    { n: 'armL', s: [0.26, 1.86, 0.38], p: [-0.7, 1.96, 0], o: [0, -0.9, 0], c: iron },
    { n: 'armR', s: [0.26, 1.86, 0.38], p: [0.7, 1.96, 0], o: [0, -0.9, 0], c: iron },
    { n: 'vineD', s: [0.02, 0.6, 0.2], p: [0, 0, 0], o: [-0.14, -0.6, 0], c: vine, parent: 'armL' },
  ];
}

function snowGolem(bits: number): PPart[] {
  const snow = 0xf4f8fa, bare = !!(bits & BIT_BARE);
  const out: PPart[] = [
    { n: 'lower', s: [0.7, 0.7, 0.7], p: [0, 0.35, 0], c: snow },
    { n: 'upper', s: [0.56, 0.56, 0.56], p: [0, 0.96, 0], c: 0xeef2f4 },
    { n: 'stickL', s: [0.66, 0.06, 0.06], p: [-0.28, 1.06, 0], o: [-0.3, 0, 0], r: [0, 0, -0.55], c: 0x5a3a20 },
    { n: 'stickR', s: [0.66, 0.06, 0.06], p: [0.28, 1.06, 0], o: [0.3, 0, 0], r: [0, 0, 0.55], c: 0x5a3a20 },
    { n: 'head', s: [0.46, 0.46, 0.46], p: [0, 1.24, 0], o: [0, 0.23, 0], c: bare ? snow : 0xd08a1a },
  ];
  if (bare) out.push(...eyes('head', 0.08, 0.28, -0.235, 0x1a1a1a, 0.06), { n: 'mouth', s: [0.18, 0.04, 0.02], p: [0, 0, 0], o: [0, 0.14, -0.235], c: 0x1a1a1a, parent: 'head' });
  else out.push(
    { n: 'stem', s: [0.08, 0.08, 0.08], p: [0, 0, 0], o: [0, 0.5, 0], c: 0x5a7a2a, parent: 'head' },
    ...eyes('head', 0.1, 0.3, -0.235, 0x3a1a08, 0.1),
    { n: 'mouth', s: [0.28, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.14, -0.235], c: 0x3a1a08, parent: 'head' },
  );
  return out;
}

export function pastureParts(type: MobType, bits: number): PPart[] | null {
  switch (type) {
    case 'loamhide': return cow(bits, false);
    case 'sporehide': return cow(bits, true);
    case 'thistlekit': return rabbit(bits);
    case 'windmane': case 'longear': case 'packtrot': return equine(type, bits);
    case 'greyfang': return wolf(bits);
    case 'hearthpaw': return cat(bits, false);
    case 'junglepaw': return cat(bits, true);
    case 'ironward': return ironGolem();
    case 'frostward': return snowGolem(bits);
    case 'spitwool': return llamaParts(bits);
    case 'dunestrider': return camelParts(bits);
    default: return null;
  }
}

export function packAccessories(type: MobType, bits: number): PPart[] {
  const out: PPart[] = [];
  if (type === 'dunestrider' && bits & BIT_SADDLE) out.push({ n: 'saddle', s: [0.98, 0.14, 0.72], p: [0, 2.2, 0.16], c: 0x6a3a22 }, { n: 'seatB', s: [0.6, 0.12, 0.3], p: [0, 2.32, 0.44], c: 0x4a2a18 });
  if ((type === 'windmane' || type === 'longear' || type === 'packtrot') && bits & BIT_SADDLE) {
    const k = type === 'windmane' ? 1.1 : type === 'longear' ? 0.87 : 0.92, top = (24 - 3) / 16 * k;
    out.push({ n: 'saddle', s: [0.7 * k, 0.1, 0.62 * k], p: [0, top + 0.03, -0.1 * k], c: 0x5a3a20 }, { n: 'cantle', s: [0.5 * k, 0.12, 0.08], p: [0, top + 0.12, 0.2 * k], c: 0x4a2e18 }, { n: 'stirL', s: [0.04, 0.4, 0.06], p: [-0.36 * k, top - 0.2, -0.06], c: 0x3a2a1a }, { n: 'stirR', s: [0.04, 0.4, 0.06], p: [0.36 * k, top - 0.2, -0.06], c: 0x3a2a1a });
  }
  if ((type === 'longear' || type === 'packtrot') && bits & BIT_CHEST) {
    const k = type === 'longear' ? 0.87 : 0.92;
    out.push({ n: 'chestL', s: [0.16, 0.45, 0.52], p: [-0.4 * k, 0.95 * k, 0.4 * k], c: 0x8a5a2a }, { n: 'chestR', s: [0.16, 0.45, 0.52], p: [0.4 * k, 0.95 * k, 0.4 * k], c: 0x8a5a2a });
  }
  return out;
}

export function gearParts(type: MobType, bits: number, lift = 0): PPart[] {
  if (!(bits & BIT_GEAR)) return [];
  if (type === 'spitwool') {
    const c = COLOR_RGB[COLORS[(bits >> COLLAR_SHIFT) & 15]];
    return [
      { n: 'carpet', s: [0.8, 0.06, 1.18], p: [0, 1.56, 0.1], c },
      { n: 'carpetL', s: [0.04, 0.34, 0.9], p: [-0.41, 1.4, 0.1], c },
      { n: 'carpetR', s: [0.04, 0.34, 0.9], p: [0.41, 1.4, 0.1], c },
      { n: 'tassel', s: [0.52, 0.06, 0.12], p: [0, 1.18, -0.42], c: COLOR_RGB[COLORS[((bits >> COLLAR_SHIFT) + 8) & 15]] },
    ];
  }
  if (type === 'greyfang') {
    const plate = 0x8a7a64, rim = 0x5a4a3a;
    return [
      { n: 'armorBody', s: [0.42, 0.38, 0.66], p: [0, 0.52 + lift, 0.12], c: plate },
      { n: 'armorRim', s: [0.44, 0.06, 0.68], p: [0, 0.4 + lift, 0.12], c: rim },
      { n: 'armorMane', s: [0.5, 0.46, 0.4], p: [0, 0.55 + lift, -0.2], c: plate },
      { n: 'armorRidge', s: [0.08, 0.06, 0.64], p: [0, 0.73 + lift, 0.1], c: rim },
    ];
  }
  return [];
}

export function packCollar(type: MobType, bits: number): PPart | null {
  if (!(bits & BIT_TAME) || (type !== 'greyfang' && type !== 'hearthpaw')) return null;
  const c = COLOR_RGB[COLORS[(bits >> COLLAR_SHIFT) & 15]];
  return type === 'greyfang' ? { n: 'collar', s: [0.42, 0.1, 0.16], p: [0, 0, 0], c } : { n: 'collar', s: [0.3, 0.06, 0.12], p: [0, 0, 0], c };
}
