import type { MobType } from '../core/sim/mobs';
import { NB_BARE, NB_CHARGED } from '../core/sim/night';
import type { PPart } from './pastureParts';

type V3 = [number, number, number];
const eyes = (parent: string, x: number, y: number, z: number, c: number, w = 0.08, h = 0.06, e = false): PPart[] => [
  { n: 'eyeL', s: [w, h, 0.02], p: [0, 0, 0], o: [-x, y, z], c, e, parent },
  { n: 'eyeR', s: [w, h, 0.02], p: [0, 0, 0], o: [x, y, z], c, e, parent },
];

function humanoid(o: { skin: number; shirt: number; pants: number; head?: number; thin?: boolean; scale?: number; eye: number; eyeGlow?: boolean }): PPart[] {
  const k = o.scale ?? 1, t = o.thin ? 0.12 : 0.22, head = o.head ?? o.skin;
  const v = (a: number, b: number, c: number): V3 => [a * k, b * k, c * k];
  return [
    { n: 'body', s: v(o.thin ? 0.42 : 0.5, 0.7, o.thin ? 0.2 : 0.28), p: v(0, 1.04, 0), c: o.shirt },
    { n: 'head', s: v(0.48, 0.48, 0.48), p: v(0, 1.4, 0), o: v(0, 0.24, 0), c: head },
    ...eyes('head', 0.11 * k, 0.26 * k, -0.25 * k, o.eye, 0.1 * k, 0.08 * k, o.eyeGlow),
    { n: 'armL', s: v(t, 0.7, t), p: v(-(o.thin ? 0.31 : 0.37), 1.36, 0), o: v(0, -0.3, 0), c: o.skin },
    { n: 'armR', s: v(t, 0.7, t), p: v(o.thin ? 0.31 : 0.37, 1.36, 0), o: v(0, -0.3, 0), c: o.skin },
    { n: 'legL', s: v(t + 0.01, 0.7, t + 0.01), p: v(-0.12, 0.7, 0), o: v(0, -0.35, 0), c: o.pants },
    { n: 'legR', s: v(t + 0.01, 0.7, t + 0.01), p: v(0.12, 0.7, 0), o: v(0, -0.35, 0), c: o.pants },
  ];
}

function creeper(bits: number): PPart[] {
  const g = 0x4f9a3a, d = 0x2f6a26;
  const out: PPart[] = [
    { n: 'body', s: [0.5, 0.75, 0.25], p: [0, 0.75, 0], o: [0, 0, 0], c: g },
    { n: 'spot0', s: [0.14, 0.14, 0.02], p: [0, 0, 0], o: [-0.12, 0.18, -0.13], c: d, parent: 'body' },
    { n: 'spot1', s: [0.12, 0.12, 0.02], p: [0, 0, 0], o: [0.13, -0.12, -0.13], c: d, parent: 'body' },
    { n: 'spot2', s: [0.14, 0.12, 0.02], p: [0, 0, 0], o: [0.05, 0.12, 0.13], c: d, parent: 'body' },
    { n: 'head', s: [0.5, 0.5, 0.5], p: [0, 1.12, 0], o: [0, 0.25, 0], c: 0x5aa844 },
    { n: 'cheek', s: [0.14, 0.12, 0.02], p: [0, 0, 0], o: [0.15, 0.08, -0.26], c: d, parent: 'head' },
    { n: 'eyeL', s: [0.12, 0.12, 0.02], p: [0, 0, 0], o: [-0.12, 0.3, -0.26], c: 0x101410, parent: 'head' },
    { n: 'eyeR', s: [0.12, 0.12, 0.02], p: [0, 0, 0], o: [0.12, 0.3, -0.26], c: 0x101410, parent: 'head' },
    { n: 'mouth', s: [0.12, 0.18, 0.02], p: [0, 0, 0], o: [0, 0.13, -0.26], c: 0x101410, parent: 'head' },
    { n: 'mouthL', s: [0.06, 0.12, 0.02], p: [0, 0, 0], o: [-0.09, 0.07, -0.26], c: 0x101410, parent: 'head' },
    { n: 'mouthR', s: [0.06, 0.12, 0.02], p: [0, 0, 0], o: [0.09, 0.07, -0.26], c: 0x101410, parent: 'head' },
    ...([[-0.13, -0.2], [0.13, -0.2], [-0.13, 0.2], [0.13, 0.2]] as const).map(([x, z], i) => ({ n: `leg${i}`, s: [0.24, 0.38, 0.24] as V3, p: [x, 0.38, z] as V3, o: [0, -0.19, 0] as V3, c: d })),
  ];
  if (bits & NB_CHARGED) {
    const arc = 0x7fc8ff;
    ([[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]] as const).forEach(([x, z], i) => out.push({ n: `arc${i}`, s: [0.04, 1.66, 0.04], p: [x, 0, z], o: [0, 0.83, 0], c: arc, e: true }));
    for (const [i, y] of [[4, 0.42], [5, 1.12], [6, 1.64]] as const) {
      out.push({ n: `ringA${i}`, s: [0.64, 0.04, 0.04], p: [0, y, -0.3], c: arc, e: true }, { n: `ringB${i}`, s: [0.64, 0.04, 0.04], p: [0, y, 0.3], c: arc, e: true });
      out.push({ n: `ringC${i}`, s: [0.04, 0.04, 0.64], p: [-0.3, y, 0], c: arc, e: true }, { n: `ringD${i}`, s: [0.04, 0.04, 0.64], p: [0.3, y, 0], c: arc, e: true });
    }
  }
  return out;
}

function slime(): PPart[] {
  return [
    { n: 'body', s: [0.52, 0.52, 0.52], p: [0, 0.26, 0], c: 0x6cc35a },
    { n: 'core', s: [0.36, 0.36, 0.36], p: [0, 0.24, 0], c: 0x4c9e42 },
    { n: 'eyeL', s: [0.1, 0.1, 0.02], p: [-0.12, 0.34, -0.27], c: 0x1e3a18 },
    { n: 'eyeR', s: [0.1, 0.1, 0.02], p: [0.12, 0.34, -0.27], c: 0x1e3a18 },
    { n: 'mouth', s: [0.06, 0.06, 0.02], p: [0.04, 0.18, -0.27], c: 0x1e3a18 },
  ];
}

function witch(bits: number): PPart[] {
  const robe = 0x3e2a4e, skin = 0xa0b080;
  return [
    { n: 'body', s: [0.5, 0.75, 0.38], p: [0, 1.1, 0], c: robe },
    { n: 'robe', s: [0.54, 1.1, 0.42], p: [0, 0.9, 0], c: 0x30203c },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.48, 0], o: [0, 0.31, 0], c: skin },
    { n: 'nose', s: [0.12, 0.28, 0.14], p: [0, 0, 0], o: [0, 0.16, -0.31], c: 0x8a9a6c, parent: 'head' },
    { n: 'wart', s: [0.05, 0.05, 0.04], p: [0, 0, 0], o: [0.05, 0.08, -0.39], c: 0x5a6a3c, parent: 'head' },
    ...eyes('head', 0.12, 0.36, -0.26, 0x5a2a7a),
    { n: 'brim', s: [0.66, 0.06, 0.66], p: [0, 0, 0], o: [0, 0.64, 0], c: 0x1e1a22, parent: 'head' },
    { n: 'hat1', s: [0.44, 0.24, 0.44], p: [0, 0, 0], o: [0, 0.78, 0.02], c: 0x26202c, parent: 'head' },
    { n: 'band', s: [0.45, 0.05, 0.45], p: [0, 0, 0], o: [0, 0.7, 0.02], c: 0x4a8a3a, parent: 'head' },
    { n: 'hat2', s: [0.28, 0.22, 0.28], p: [0, 0, 0], o: [0.03, 0.98, 0.06], r: [-0.15, 0, 0.1], c: 0x26202c, parent: 'head' },
    { n: 'hat3', s: [0.12, 0.16, 0.12], p: [0, 0, 0], o: [0.07, 1.14, 0.12], r: [-0.3, 0, 0.2], c: 0x26202c, parent: 'head' },
    { n: 'arms', s: [0.7, 0.24, 0.24], p: [0, 1.22, -0.2], r: [-0.75, 0, 0], c: robe },
    ...(bits & 128 ? [{ n: 'bottle', s: [0.12, 0.2, 0.12] as V3, p: [0, 0, 0] as V3, o: [0, 0.1, -0.2] as V3, c: 0x9a50c8, e: true, parent: 'arms' }] : []),
    { n: 'legL', s: [0.2, 0.7, 0.2], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x2a2030 },
    { n: 'legR', s: [0.2, 0.7, 0.2], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x2a2030 },
  ];
}

function skeletonish(cloth: number, bone: number, extra: PPart[]): PPart[] {
  return [
    ...humanoid({ skin: bone, shirt: bone, pants: bone, thin: true, eye: 0x1a1a1a }),
    { n: 'ribs', s: [0.34, 0.06, 0.22], p: [0, 1.1, 0], c: 0x6a6a5e },
    { n: 'rag', s: [0.46, 0.4, 0.24], p: [0, 1.2, 0], c: cloth },
    { n: 'skirt', s: [0.46, 0.22, 0.24], p: [0, 0.76, 0], c: cloth },
    { n: 'bow', s: [0.05, 0.7, 0.05], p: [0, 0, 0], o: [0, -0.62, -0.12], c: 0x6b4a2a, parent: 'armR' },
    { n: 'string', s: [0.01, 0.62, 0.01], p: [0, 0, 0], o: [0, -0.62, -0.02], c: 0xeeeeee, parent: 'armR' },
    ...extra,
  ];
}

function spider(scale: number, body: number, mark: number, eye: number): PPart[] {
  const k = scale;
  return [
    { n: 'body', s: [0.86 * k, 0.55 * k, 0.9 * k], p: [0, 0.58 * k, 0.38 * k], c: body },
    { n: 'mark', s: [0.4 * k, 0.04 * k, 0.4 * k], p: [0, 0.86 * k, 0.42 * k], c: mark },
    { n: 'head', s: [0.6 * k, 0.46 * k, 0.56 * k], p: [0, 0.52 * k, -0.32 * k], o: [0, 0, -0.1 * k], c: body },
    { n: 'eye0', s: [0.1 * k, 0.08 * k, 0.02], p: [0, 0, 0], o: [-0.15 * k, 0.08 * k, -0.39 * k], c: eye, e: true, parent: 'head' },
    { n: 'eye1', s: [0.1 * k, 0.08 * k, 0.02], p: [0, 0, 0], o: [0.15 * k, 0.08 * k, -0.39 * k], c: eye, e: true, parent: 'head' },
    { n: 'eye2', s: [0.06 * k, 0.06 * k, 0.02], p: [0, 0, 0], o: [-0.06 * k, 0.16 * k, -0.39 * k], c: eye, e: true, parent: 'head' },
    { n: 'eye3', s: [0.06 * k, 0.06 * k, 0.02], p: [0, 0, 0], o: [0.06 * k, 0.16 * k, -0.39 * k], c: eye, e: true, parent: 'head' },
    ...[0, 1, 2, 3].flatMap((i) => [
      { n: `legL${i}`, s: [0.9 * k, 0.07 * k, 0.07 * k] as V3, p: [-0.25 * k, 0.55 * k, (-0.4 + i * 0.22) * k] as V3, o: [-0.42 * k, 0, 0] as V3, r: [0, (i - 1.5) * 0.35, 0.55] as V3, c: body },
      { n: `legR${i}`, s: [0.9 * k, 0.07 * k, 0.07 * k] as V3, p: [0.25 * k, 0.55 * k, (-0.4 + i * 0.22) * k] as V3, o: [0.42 * k, 0, 0] as V3, r: [0, -(i - 1.5) * 0.35, -0.55] as V3, c: body },
    ]),
  ];
}

function silverfish(): PPart[] {
  const segs: [number, number, number][] = [[0.18, 0.12, 0.12], [0.24, 0.18, 0.12], [0.36, 0.24, 0.18], [0.18, 0.18, 0.18], [0.12, 0.12, 0.18], [0.12, 0.06, 0.12], [0.06, 0.06, 0.12]];
  let z = -0.22;
  const out: PPart[] = [];
  segs.forEach((s, i) => {
    out.push({ n: `seg${i}`, s, p: [0, s[1] / 2, z], c: i === 2 ? 0x8a8a90 : i % 2 ? 0x9c9ca2 : 0x7a7a82 });
    if (i < segs.length - 1) z += (s[2] + segs[i + 1][2]) / 2;
  });
  out.push({ n: 'scale0', s: [0.6, 0.2, 0.18], p: [0, 0.3, -0.04], c: 0x6a6a72 });
  out.push({ n: 'scale1', s: [0.36, 0.12, 0.18], p: [0, 0.2, 0.22], c: 0x6a6a72 });
  out.push(...eyes('seg0', 0.05, 0.02, -0.07, 0x101014, 0.03, 0.03));
  return out;
}

function phantom(): PPart[] {
  const skin = 0x3c4a6a, wing = 0x4a5a7a;
  return [
    { n: 'body', s: [0.32, 0.2, 0.56], p: [0, 0.25, 0], r: [0.06, 0, 0], c: skin },
    { n: 'head', s: [0.44, 0.2, 0.32], p: [0, 0.27, -0.36], c: skin },
    ...eyes('head', 0.12, 0.03, -0.17, 0x7af07a, 0.12, 0.05, true),
    { n: 'tail', s: [0.18, 0.12, 0.38], p: [0, 0.26, 0.34], o: [0, 0, 0.19], c: skin },
    { n: 'tail2', s: [0.06, 0.06, 0.38], p: [0, 0, 0.38], o: [0, 0, 0.19], c: 0x2e3a56, parent: 'tail' },
    { n: 'wingL', s: [0.02, 0.02, 0.02], p: [-0.16, 0.3, -0.06], c: skin },
    { n: 'wingL1', s: [0.38, 0.06, 0.54], p: [0, 0, 0], o: [-0.19, 0, 0], c: wing, parent: 'wingL' },
    { n: 'wingL2', s: [0.8, 0.04, 0.54], p: [-0.38, 0, 0], o: [-0.4, 0, 0.02], c: 0x5a6a8a, parent: 'wingL' },
    { n: 'wingR', s: [0.02, 0.02, 0.02], p: [0.16, 0.3, -0.06], c: skin },
    { n: 'wingR1', s: [0.38, 0.06, 0.54], p: [0, 0, 0], o: [0.19, 0, 0], c: wing, parent: 'wingR' },
    { n: 'wingR2', s: [0.8, 0.04, 0.54], p: [0.38, 0, 0], o: [0.4, 0, 0.02], c: 0x5a6a8a, parent: 'wingR' },
  ];
}

export function nightParts(type: MobType, bits: number): PPart[] {
  switch (type) {
    case 'fusecreep': return creeper(bits);
    case 'bogslime': return slime();
    case 'mirehag': return witch(bits);
    case 'dunehusk': return [...humanoid({ skin: 0xb0a06a, shirt: 0x6a5a3a, pants: 0x4a3e2a, eye: 0x2a2010, scale: 1.04 }), { n: 'wrap', s: [0.52, 0.12, 0.3], p: [0, 0.76, 0], c: 0x8a7a52 }];
    case 'tidewretch': return [...humanoid({ skin: 0x4a8a8a, shirt: 0x3e6a5a, pants: 0x34504a, eye: 0x9af0f0, eyeGlow: true }), { n: 'weed', s: [0.5, 0.2, 0.06], p: [0, 0, 0], o: [0, 0.38, 0.24], c: 0x3a7a3a, parent: 'head' }];
    case 'rimewalker': return [...humanoid({ skin: 0x7aa6b0, shirt: 0x2e5a7a, pants: 0x5a4632, eye: 0xd8f4ff, eyeGlow: true }), { n: 'frost', s: [0.54, 0.1, 0.54], p: [0, 0, 0], o: [0, 0.5, 0], c: 0xd8ecf6, parent: 'head' }, { n: 'drips', s: [0.54, 0.08, 0.32], p: [0, 0.7, 0], c: 0xc8e4f4 }];
    case 'frostbone': return skeletonish(0x6a7a8a, 0xc8d4da, [{ n: 'hood', s: [0.52, 0.18, 0.52], p: [0, 0, 0], o: [0, 0.48, 0.02], c: 0x5a6a7a, parent: 'head' }]);
    case 'mossbone': return skeletonish(0x4a6a32, 0xb0b48a, bits & NB_BARE ? [] : [
      { n: 'shroom0', s: [0.16, 0.1, 0.16], p: [0, 0, 0], o: [-0.12, 0.54, 0.02], c: 0xb83026, parent: 'head' },
      { n: 'shroom1', s: [0.14, 0.12, 0.14], p: [0, 0, 0], o: [0.14, 0.54, -0.06], c: 0x9a7048, parent: 'head' },
      { n: 'moss', s: [0.5, 0.06, 0.5], p: [0, 0, 0], o: [0, 0.48, 0], c: 0x4e7a2e, parent: 'head' },
    ]);
    case 'venomweaver': return spider(0.7, 0x1e3a48, 0x2a6a7a, 0xd03040);
    case 'stonemite': return silverfish();
    case 'nightwing': return phantom();
    default: return [];
  }
}
