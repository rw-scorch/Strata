import type { MobType } from '../core/sim/mobs';
import type { PPart } from './pastureParts';
import { WB_VARIANT, WB_A, WB_C, PARROT_COATS, LLAMA_COATS, pandaLook, GOAT_LEFT, GOAT_RIGHT } from '../core/sim/wild';
import { BIT_SADDLE, BIT_CHEST } from '../core/sim/pasture';

type V3 = [number, number, number];
const dk = (c: number, f = 0.75) => ((((c >> 16) & 255) * f) << 16) | ((((c >> 8) & 255) * f) << 8) | ((c & 255) * f);
const eyes = (parent: string, x: number, y: number, z: number, c = 0x111111, w = 0.05, e = false): PPart[] => [
  { n: 'eyeL', s: [w, w, 0.02], p: [0, 0, 0], o: [-x, y, z], c, e, parent },
  { n: 'eyeR', s: [w, w, 0.02], p: [0, 0, 0], o: [x, y, z], c, e, parent },
];
const legs = (s: V3, x: number, y: number, zf: number, zh: number, c: number, foot?: number): PPart[] => {
  const out: PPart[] = [];
  ([[-x, zf], [x, zf], [-x, zh], [x, zh]] as const).forEach(([px, pz], i) => {
    out.push({ n: `leg${i}`, s, p: [px, y, pz], o: [0, -s[1] / 2, 0], c });
    if (foot !== undefined) out.push({ n: `foot${i}`, s: [s[0] + 0.01, Math.min(0.1, s[1] * 0.3), s[2] + 0.01], p: [0, 0, 0], o: [0, -s[1] + Math.min(0.05, s[1] * 0.15), 0], c: foot, parent: `leg${i}` });
  });
  return out;
};

function fox(bits: number): PPart[] {
  const snow = (bits & WB_VARIANT) === 1, coat = snow ? 0xeeece6 : 0xe0782c, pale = snow ? 0xffffff : 0xf2ece2, dark = snow ? 0x8a8e94 : 0x2c2420;
  const asleep = (bits & WB_A) !== 0;
  const out: PPart[] = [
    { n: 'body', s: [0.36, 0.34, 0.7], p: [0, 0.5, 0.06], c: coat },
    { n: 'chest', s: [0.3, 0.2, 0.2], p: [0, 0, 0], o: [0, -0.08, -0.26], c: pale, parent: 'body' },
    { n: 'head', s: [0.5, 0.36, 0.36], p: [0, 0.58, -0.42], o: [0, 0, -0.08], c: coat },
    { n: 'cheekL', s: [0.06, 0.16, 0.2], p: [0, 0, 0], o: [-0.25, -0.08, -0.12], c: pale, parent: 'head' },
    { n: 'cheekR', s: [0.06, 0.16, 0.2], p: [0, 0, 0], o: [0.25, -0.08, -0.12], c: pale, parent: 'head' },
    { n: 'snout', s: [0.24, 0.13, 0.18], p: [0, 0, 0], o: [0, -0.1, -0.33], c: pale, parent: 'head' },
    { n: 'nose', s: [0.08, 0.06, 0.03], p: [0, 0, 0], o: [0, -0.06, -0.42], c: 0x1a1414, parent: 'head' },
    ...(asleep ? [] : eyes('head', 0.12, 0.04, -0.265)),
    { n: 'earL', s: [0.13, 0.13, 0.06], p: [0, 0, 0], o: [-0.17, 0.24, 0], c: dark, parent: 'head' },
    { n: 'earR', s: [0.13, 0.13, 0.06], p: [0, 0, 0], o: [0.17, 0.24, 0], c: dark, parent: 'head' },
    { n: 'tail', s: [0.24, 0.24, 0.56], p: [0, 0.6, 0.38], o: [0, 0, 0.28], r: [-0.35, 0, 0], c: coat },
    { n: 'tip', s: [0.25, 0.25, 0.14], p: [0, 0, 0], o: [0, 0, 0.5], c: pale, parent: 'tail' },
    ...legs([0.12, 0.36, 0.12], 0.11, 0.36, -0.2, 0.3, dark),
  ];
  return out;
}

function bee(bits: number): PPart[] {
  const angry = (bits & WB_A) !== 0, stung = (bits & WB_C) !== 0;
  const out: PPart[] = [
    { n: 'body', s: [0.44, 0.44, 0.62], p: [0, 0.34, 0], c: 0xe8c040 },
    { n: 'stripe0', s: [0.45, 0.45, 0.08], p: [0, 0, 0], o: [0, 0, 0.02], c: 0x3a2a1a, parent: 'body' },
    { n: 'stripe1', s: [0.45, 0.45, 0.08], p: [0, 0, 0], o: [0, 0, 0.2], c: 0x3a2a1a, parent: 'body' },
    { n: 'face', s: [0.45, 0.45, 0.04], p: [0, 0, 0], o: [0, 0, -0.3], c: 0x5a3a20, parent: 'body' },
    ...eyes('body', 0.13, 0.06, -0.32, angry ? 0xc02020 : 0x111111, 0.1),
    { n: 'antL', s: [0.04, 0.14, 0.04], p: [0, 0, 0], o: [-0.1, 0.27, -0.28], r: [0.4, 0, 0], c: 0x2a1e14, parent: 'body' },
    { n: 'antR', s: [0.04, 0.14, 0.04], p: [0, 0, 0], o: [0.1, 0.27, -0.28], r: [0.4, 0, 0], c: 0x2a1e14, parent: 'body' },
    { n: 'wingL', s: [0.5, 0.02, 0.36], p: [-0.1, 0.57, -0.05], o: [-0.25, 0, 0.1], c: 0xd8f0ff, parent: '' },
    { n: 'wingR', s: [0.5, 0.02, 0.36], p: [0.1, 0.57, -0.05], o: [0.25, 0, 0.1], c: 0xd8f0ff, parent: '' },
    { n: 'legs', s: [0.4, 0.1, 0.3], p: [0, 0.07, 0], c: 0x2a1e14 },
  ];
  if (!stung) out.push({ n: 'stinger', s: [0.03, 0.06, 0.14], p: [0, 0, 0], o: [0, -0.04, 0.37], c: 0x2a1e14, parent: 'body' });
  return out.map((q) => (q.parent === '' ? { ...q, parent: undefined } : q));
}

function panda(bits: number): PPart[] {
  const look = pandaLook(bits & WB_VARIANT), black = look === 6 ? 0x6a4a30 : 0x242424, white = 0xf2f2ee;
  return [
    { n: 'body', s: [1.18, 0.82, 1.6], p: [0, 1.0, 0.1], c: white },
    { n: 'band', s: [1.2, 0.84, 0.5], p: [0, 0, 0], o: [0, 0, -0.4], c: black, parent: 'body' },
    { n: 'head', s: [0.8, 0.62, 0.56], p: [0, 0.9, -0.9], o: [0, 0, -0.18], c: white },
    { n: 'muzzle', s: [0.44, 0.3, 0.14], p: [0, 0, 0], o: [0, -0.14, -0.52], c: white, parent: 'head' },
    { n: 'nose', s: [0.16, 0.08, 0.04], p: [0, 0, 0], o: [0, -0.06, -0.6], c: 0x141414, parent: 'head' },
    { n: 'patchL', s: [0.18, 0.18, 0.02], p: [0, 0, 0], o: [-0.2, 0.04, -0.465], r: [0, 0, look === 2 ? 0.4 : 0], c: black, parent: 'head' },
    { n: 'patchR', s: [0.18, 0.18, 0.02], p: [0, 0, 0], o: [0.2, 0.04, -0.465], r: [0, 0, look === 2 ? -0.4 : 0], c: black, parent: 'head' },
    ...eyes('head', 0.2, 0.05, -0.475, 0xf0f0f0, 0.05),
    { n: 'earL', s: [0.3, 0.24, 0.08], p: [0, 0, 0], o: [-0.4, 0.36, 0], c: black, parent: 'head' },
    { n: 'earR', s: [0.3, 0.24, 0.08], p: [0, 0, 0], o: [0.4, 0.36, 0], c: black, parent: 'head' },
    ...legs([0.38, 0.56, 0.38], 0.34, 0.56, -0.56, 0.56, black),
  ];
}

const PARROT_RGB: Record<string, [number, number]> = {
  red_blue: [0xd82a1c, 0x2a5ae0], blue: [0x2a5ae0, 0xd8d8e0], green: [0x5ac82a, 0x2a8a20], yellow_blue: [0x2ac0e0, 0xf0d040], grey: [0xa8b0b8, 0xe0e0e0],
};
function parrot(bits: number): PPart[] {
  const [c, w] = PARROT_RGB[PARROT_COATS[(bits & WB_VARIANT) % PARROT_COATS.length]] ?? PARROT_RGB.red_blue;
  return [
    { n: 'body', s: [0.2, 0.36, 0.2], p: [0, 0.5, 0.02], r: [0.45, 0, 0], c },
    { n: 'head', s: [0.14, 0.18, 0.14], p: [0, 0.76, -0.1], c },
    { n: 'crest', s: [0.02, 0.18, 0.16], p: [0, 0, 0], o: [0, 0.14, 0.04], r: [-0.3, 0, 0], c, parent: 'head' },
    { n: 'beak', s: [0.07, 0.12, 0.08], p: [0, 0, 0], o: [0, -0.01, -0.1], c: 0x2a2a2a, parent: 'head' },
    ...eyes('head', 0.07, 0.03, -0.03, 0x101010, 0.035).map((q) => ({ ...q, s: [0.02, 0.035, 0.035] as V3, o: [q.o![0] < 0 ? -0.072 : 0.072, 0.03, -0.03] as V3 })),
    { n: 'wingL', s: [0.04, 0.3, 0.18], p: [-0.11, 0.66, -0.06], o: [0, -0.14, 0.02], r: [0.4, 0, 0], c: w },
    { n: 'wingR', s: [0.04, 0.3, 0.18], p: [0.11, 0.66, -0.06], o: [0, -0.14, 0.02], r: [0.4, 0, 0], c: w },
    { n: 'tail', s: [0.18, 0.26, 0.04], p: [0, 0.34, 0.14], o: [0, -0.1, 0.04], r: [0.9, 0, 0], c: w },
    { n: 'leg0', s: [0.05, 0.14, 0.05], p: [-0.06, 0.14, 0], o: [0, -0.07, 0], c: 0x6a6a6a },
    { n: 'leg1', s: [0.05, 0.14, 0.05], p: [0.06, 0.14, 0], o: [0, -0.07, 0], c: 0x6a6a6a },
  ];
}

function goat(bits: number): PPart[] {
  const v = bits & WB_VARIANT, coat = 0xe8e4dc, horn = 0xb8aa90;
  const out: PPart[] = [
    { n: 'body', s: [0.6, 0.72, 0.98], p: [0, 0.96, 0.04], c: coat },
    { n: 'shag', s: [0.68, 0.84, 0.66], p: [0, 0, 0], o: [0, -0.06, -0.2], c: dk(coat, 0.92), parent: 'body' },
    { n: 'head', s: [0.34, 0.42, 0.62], p: [0, 1.1, -0.6], o: [0, 0, -0.2], r: [0.8, 0, 0], c: coat },
    { n: 'beard', s: [0.02, 0.36, 0.26], p: [0, 0, 0], o: [0, -0.32, -0.3], c: dk(coat, 0.85), parent: 'head' },
    ...eyes('head', 0.172, 0.08, -0.32),
    { n: 'earL', s: [0.2, 0.1, 0.06], p: [0, 0, 0], o: [-0.25, 0.16, 0.12], c: coat, parent: 'head' },
    { n: 'earR', s: [0.2, 0.1, 0.06], p: [0, 0, 0], o: [0.25, 0.16, 0.12], c: coat, parent: 'head' },
    ...legs([0.18, 0.6, 0.18], 0.16, 0.6, -0.34, 0.34, coat, dk(coat, 0.6)),
  ];
  if (v & GOAT_LEFT) out.push({ n: 'hornL', s: [0.1, 0.4, 0.1], p: [0, 0, 0], o: [-0.1, 0.36, 0.14], r: [-0.4, 0, 0], c: horn, parent: 'head' });
  if (v & GOAT_RIGHT) out.push({ n: 'hornR', s: [0.1, 0.4, 0.1], p: [0, 0, 0], o: [0.1, 0.36, 0.14], r: [-0.4, 0, 0], c: horn, parent: 'head' });
  return out;
}

function polarBear(): PPart[] {
  const c = 0xf2f0ea;
  return [
    { n: 'body', s: [1.02, 0.9, 1.62], p: [0, 1.06, 0.18], c },
    { n: 'hump', s: [0.94, 0.86, 0.8], p: [0, 0, 0], o: [0, 0.02, -0.7], c: dk(c, 0.96), parent: 'body' },
    { n: 'head', s: [0.6, 0.6, 0.54], p: [0, 1.2, -1.0], o: [0, 0, -0.2], c },
    { n: 'snout', s: [0.36, 0.26, 0.26], p: [0, 0, 0], o: [0, -0.12, -0.56], c, parent: 'head' },
    { n: 'nose', s: [0.16, 0.08, 0.04], p: [0, 0, 0], o: [0, -0.06, -0.7], c: 0x2a2a2a, parent: 'head' },
    ...eyes('head', 0.15, 0.06, -0.475),
    { n: 'earL', s: [0.14, 0.14, 0.06], p: [0, 0, 0], o: [-0.24, 0.34, -0.1], c, parent: 'head' },
    { n: 'earR', s: [0.14, 0.14, 0.06], p: [0, 0, 0], o: [0.24, 0.34, -0.1], c, parent: 'head' },
    ...legs([0.36, 0.76, 0.42], 0.34, 0.76, -0.6, 0.66, c),
  ];
}

const LLAMA_RGB = [0xe8dcb8, 0xf2f0ea, 0x8a6440, 0x9a9690];
export function llamaParts(bits: number): PPart[] {
  const c = LLAMA_RGB[(bits & 63) % LLAMA_COATS.length] ?? LLAMA_RGB[0];
  const out: PPart[] = [
    { n: 'body', s: [0.76, 0.64, 1.14], p: [0, 1.22, 0.1], c },
    { n: 'neck', s: [0.5, 1.12, 0.38], p: [0, 1.36, -0.44], o: [0, 0.38, 0], c },
    { n: 'head', s: [0.26, 0.26, 0.56], p: [0, 1.04, 0], o: [0, 0.02, -0.28], c, parent: 'neck' },
    ...eyes('neck', 0.255, 0.92, -0.2),
    { n: 'earL', s: [0.18, 0.18, 0.12], p: [0, 0, 0], o: [-0.17, 1.24, 0.06], c, parent: 'neck' },
    { n: 'earR', s: [0.18, 0.18, 0.12], p: [0, 0, 0], o: [0.17, 1.24, 0.06], c, parent: 'neck' },
    { n: 'tail', s: [0.2, 0.3, 0.1], p: [0, 1.4, 0.68], o: [0, -0.12, 0], c },
    ...legs([0.24, 0.9, 0.24], 0.22, 0.9, -0.3, 0.38, c),
  ];
  if (bits & BIT_CHEST) out.push({ n: 'chestL', s: [0.18, 0.5, 0.5], p: [-0.46, 1.26, 0.24], c: 0x8a5a2a }, { n: 'chestR', s: [0.18, 0.5, 0.5], p: [0.46, 1.26, 0.24], c: 0x8a5a2a });
  return out;
}

export function camelParts(bits: number): PPart[] {
  const c = 0xd8a860;
  const out: PPart[] = [
    { n: 'body', s: [0.94, 0.76, 1.7], p: [0, 1.74, 0.16], c },
    { n: 'hump', s: [0.56, 0.32, 0.7], p: [0, 0, 0], o: [0, 0.54, 0], c: dk(c, 0.9), parent: 'body' },
    { n: 'neck', s: [0.44, 0.5, 1.2], p: [0, 1.62, -0.64], o: [0, 0, -0.4], c },
    { n: 'head', s: [0.44, 0.88, 0.44], p: [0, 0, 0], o: [0, 0.5, -0.9], c, parent: 'neck' },
    { n: 'snout', s: [0.32, 0.32, 0.38], p: [0, 0, 0], o: [0, 0.78, -1.3], c: dk(c, 0.92), parent: 'neck' },
    ...eyes('neck', 0.225, 0.8, -1.0),
    { n: 'tail', s: [0.18, 0.84, 0.02], p: [0, 1.92, 1.02], o: [0, -0.42, 0], c: dk(c, 0.8) },
    ...legs([0.3, 1.36, 0.3], 0.3, 1.36, -0.5, 0.74, c),
  ];
  if (bits & BIT_SADDLE) out.push({ n: 'saddle', s: [0.98, 0.14, 0.72], p: [0, 2.2, 0.16], c: 0x6a3a22 }, { n: 'seatB', s: [0.6, 0.12, 0.3], p: [0, 2.32, 0.44], c: 0x4a2a18 });
  return out;
}

function wayfarer(): PPart[] {
  const robe = 0x2c4c8c, trim = 0xd8c8a0, skin = 0xb07a5a;
  return [
    { n: 'body', s: [0.5, 0.75, 0.38], p: [0, 0.75, 0], o: [0, 0.375, 0], c: robe },
    { n: 'robe', s: [0.52, 0.5, 0.4], p: [0, 0.75, 0], o: [0, -0.1, 0], c: dk(robe, 0.85) },
    { n: 'trim', s: [0.52, 0.08, 0.4], p: [0, 0.75, 0], o: [0, 0.68, 0], c: trim },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.5, 0], o: [0, 0.31, 0], c: skin },
    { n: 'hood', s: [0.54, 0.34, 0.54], p: [0, 0, 0], o: [0, 0.48, 0.02], c: robe, parent: 'head' },
    { n: 'nose', s: [0.12, 0.24, 0.1], p: [0, 0, 0], o: [0, 0.2, -0.3], c: dk(skin, 0.9), parent: 'head' },
    ...eyes('head', 0.12, 0.32, -0.255, 0x2a6a2a, 0.06),
    { n: 'arms', s: [0.6, 0.24, 0.24], p: [0, 1.25, -0.2], c: dk(robe, 0.9) },
    { n: 'leg0', s: [0.22, 0.75, 0.22], p: [-0.12, 0.75, 0], o: [0, -0.375, 0], c: dk(robe, 0.7) },
    { n: 'leg1', s: [0.22, 0.75, 0.22], p: [0.12, 0.75, 0], o: [0, -0.375, 0], c: dk(robe, 0.7) },
  ];
}

function armadillo(bits: number): PPart[] {
  const shell = 0xa8685a, skin = 0xd89a8a;
  if (bits & WB_A) return [
    { n: 'ball', s: [0.62, 0.62, 0.62], p: [0, 0.31, 0], c: shell },
    { n: 'band', s: [0.64, 0.64, 0.08], p: [0, 0, 0], c: dk(shell, 0.85), parent: 'ball' },
    { n: 'seam', s: [0.08, 0.64, 0.64], p: [0, 0, 0], c: dk(shell, 0.85), parent: 'ball' },
  ];
  return [
    { n: 'body', s: [0.5, 0.5, 0.74], p: [0, 0.44, 0.02], c: shell },
    { n: 'band0', s: [0.52, 0.52, 0.06], p: [0, 0, 0], o: [0, 0, -0.12], c: dk(shell, 0.85), parent: 'body' },
    { n: 'band1', s: [0.52, 0.52, 0.06], p: [0, 0, 0], o: [0, 0, 0.12], c: dk(shell, 0.85), parent: 'body' },
    { n: 'head', s: [0.18, 0.3, 0.14], p: [0, 0.4, -0.42], o: [0, 0.02, -0.04], r: [-0.4, 0, 0], c: skin },
    ...eyes('head', 0.092, 0.04, -0.02, 0x141414, 0.04),
    { n: 'earL', s: [0.02, 0.24, 0.12], p: [0, 0, 0], o: [-0.1, 0.2, 0.04], r: [0, 0, -0.3], c: skin, parent: 'head' },
    { n: 'earR', s: [0.02, 0.24, 0.12], p: [0, 0, 0], o: [0.1, 0.2, 0.04], r: [0, 0, 0.3], c: skin, parent: 'head' },
    { n: 'tail', s: [0.06, 0.32, 0.06], p: [0, 0.4, 0.38], o: [0, -0.14, 0], r: [-0.5, 0, 0], c: shell },
    ...legs([0.12, 0.2, 0.12], 0.14, 0.2, -0.22, 0.24, skin),
  ];
}

function sniffer(bits: number): PPart[] {
  const fur = 0x8a3a2a, moss = 0x5a8a3a, beak = 0xe8c070;
  const out: PPart[] = [
    { n: 'body', s: [1.56, 1.6, 2.5], p: [0, 1.4, 0], c: fur },
    { n: 'moss', s: [1.6, 0.4, 2.54], p: [0, 0, 0], o: [0, 0.66, 0], c: moss, parent: 'body' },
    { n: 'head', s: [0.82, 1.12, 0.7], p: [0, 1.55, -1.25], o: [0, -0.1, -0.35], c: fur },
    { n: 'nose', s: [0.82, 0.14, 0.56], p: [0, 0, 0], o: [0, 0.38, -0.96], c: beak, parent: 'head' },
    { n: 'beak', s: [0.82, 0.72, 0.56], p: [0, 0, 0], o: [0, -0.1, -0.96], c: beak, parent: 'head' },
    ...eyes('head', 0.25, 0.3, -0.71, 0x141414, 0.1),
    { n: 'earL', s: [0.06, 1.2, 0.44], p: [0, 0, 0], o: [-0.44, -0.2, -0.3], c: dk(fur, 0.85), parent: 'head' },
    { n: 'earR', s: [0.06, 1.2, 0.44], p: [0, 0, 0], o: [0.44, -0.2, -0.3], c: dk(fur, 0.85), parent: 'head' },
  ];
  ([-0.94, 0, 0.94] as const).forEach((z, i) => {
    out.push({ n: `legL${i}`, s: [0.44, 0.62, 0.5], p: [-0.47, 0.62, z], o: [0, -0.31, 0], c: dk(fur, 0.8) });
    out.push({ n: `legR${i}`, s: [0.44, 0.62, 0.5], p: [0.47, 0.62, z], o: [0, -0.31, 0], c: dk(fur, 0.8) });
  });
  if (bits & WB_A) out.push({ n: 'dust', s: [0.7, 0.1, 0.7], p: [0, 0.05, -1.9], c: 0x6a4a30 });
  return out;
}

function allay(): PPart[] {
  const body = 0x5ad0ff, wing = 0xc8f0ff;
  return [
    { n: 'head', s: [0.32, 0.32, 0.32], p: [0, 0.6, 0], o: [0, 0.16, 0], c: body, e: true },
    ...eyes('head', 0.08, 0.18, -0.165, 0x103050, 0.05),
    { n: 'body', s: [0.2, 0.26, 0.14], p: [0, 0.6, 0], o: [0, -0.13, 0], c: body, e: true },
    { n: 'robe', s: [0.18, 0.08, 0.12], p: [0, 0, 0], o: [0, -0.28, 0], c: dk(body, 0.85), e: true, parent: 'body' },
    { n: 'armL', s: [0.06, 0.24, 0.12], p: [-0.14, 0.56, 0], o: [0, -0.1, 0], c: body, e: true },
    { n: 'armR', s: [0.06, 0.24, 0.12], p: [0.14, 0.56, 0], o: [0, -0.1, 0], c: body, e: true },
    { n: 'wingL', s: [0.02, 0.32, 0.46], p: [-0.04, 0.6, 0.05], o: [0, -0.08, 0.23], r: [0, -0.3, 0], c: wing },
    { n: 'wingR', s: [0.02, 0.32, 0.46], p: [0.04, 0.6, 0.05], o: [0, -0.08, 0.23], r: [0, 0.3, 0], c: wing },
  ];
}

export function wildParts(type: MobType, bits: number): PPart[] {
  switch (type) {
    case 'rustbrush': return fox(bits);
    case 'hivewing': return bee(bits);
    case 'inkbear': return panda(bits);
    case 'mimicwing': return parrot(bits);
    case 'cragleaper': return goat(bits);
    case 'frostmaw': return polarBear();
    case 'wayfarer': return wayfarer();
    case 'shellroller': return armadillo(bits);
    case 'mossnout': return sniffer(bits);
    case 'chimewisp': return allay();
    default: return [{ n: 'body', s: [0.5, 0.5, 0.5], p: [0, 0.25, 0], c: 0x888888 }];
  }
}
