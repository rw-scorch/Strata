import type { MobType } from '../core/sim/mobs';
import type { PPart } from './pastureParts';
import { IB_CAPTAIN, IB_CHARGED } from '../core/sim/raid';

const SKIN = 0x9aa4a2;

function illager(type: MobType, bits: number): PPart[] {
  const [coat, trim, leg] = type === 'bolthand' ? [0x3e3a3c, 0x6a2a24, 0x2a2a30] : type === 'cleaver' ? [0x2c3036, 0x4a5058, 0x262628] : [0x1c1c22, 0xd8b048, 0x1c1c22];
  const out: PPart[] = [
    { n: 'body', s: [0.5, 0.75, 0.38], p: [0, 1.1, 0], c: coat },
    { n: 'robe', s: [0.54, type === 'bolthand' ? 0.8 : 1.1, 0.42], p: [0, type === 'bolthand' ? 1.08 : 0.9, 0], c: coat },
    { n: 'trim', s: [0.12, 0.7, 0.02], p: [0, 1.0, -0.22], c: trim },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.48, 0], o: [0, 0.31, 0], c: SKIN },
    { n: 'nose', s: [0.12, 0.25, 0.12], p: [0, 0, 0], o: [0, 0.18, -0.3], c: 0x8a9492, parent: 'head' },
    { n: 'brow', s: [0.42, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.4, -0.26], c: 0x1a1a1a, parent: 'head' },
    { n: 'eyeL', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [-0.12, 0.34, -0.26], c: 0x1a5a4a, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [0.12, 0.34, -0.26], c: 0x1a5a4a, parent: 'head' },
    { n: 'arms', s: [0.7, 0.24, 0.24], p: [0, 1.22, -0.2], r: [-0.75, 0, 0], c: coat },
    { n: 'armL', s: [0.22, 0.7, 0.22], p: [-0.36, 1.42, 0], o: [0, -0.3, 0], c: coat },
    { n: 'armR', s: [0.22, 0.7, 0.22], p: [0.36, 1.42, 0], o: [0, -0.3, 0], c: coat },
    { n: 'handL', s: [0.2, 0.12, 0.2], p: [0, 0, 0], o: [0, -0.62, 0], c: SKIN, parent: 'armL' },
    { n: 'handR', s: [0.2, 0.12, 0.2], p: [0, 0, 0], o: [0, -0.62, 0], c: SKIN, parent: 'armR' },
    { n: 'legL', s: [0.2, 0.7, 0.2], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: leg },
    { n: 'legR', s: [0.2, 0.7, 0.2], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: leg },
  ];
  if (bits & IB_CAPTAIN) out.push(
    { n: 'flagPole', s: [0.04, 0.5, 0.04], p: [0, 0, 0], o: [0, 0.8, 0.22], c: 0x7a5a34, parent: 'head' },
    { n: 'flag', s: [0.4, 0.62, 0.03], p: [0, 0, 0], o: [0, 0.62, 0.26], c: 0xd8d8d0, parent: 'head' },
    { n: 'flagMark', s: [0.16, 0.2, 0.01], p: [0, 0, 0], o: [0, 0.74, 0.24], c: 0x158991, parent: 'head' },
    { n: 'flagBand', s: [0.4, 0.06, 0.01], p: [0, 0, 0], o: [0, 0.55, 0.24], c: 0x141519, parent: 'head' },
  );
  if (type === 'bolthand') out.push({ n: 'xbow', s: [0.5, 0.06, 0.1], p: [0, 0, 0], o: [0, -0.66, -0.12], c: 0x6a4a2a, parent: 'armR' }, { n: 'xbowStock', s: [0.06, 0.06, 0.4], p: [0, 0, 0], o: [0, -0.66, -0.08], c: 0x4a3420, parent: 'armR' });
  if (type === 'cleaver') out.push({ n: 'axe', s: [0.05, 0.55, 0.05], p: [0, 0, 0], o: [0, -0.7, -0.2], r: [1.2, 0, 0], c: 0x6a4a2a, parent: 'armR' }, { n: 'axeHead', s: [0.04, 0.22, 0.2], p: [0, 0, 0], o: [0, -0.62, -0.42], c: 0xc8c8cc, parent: 'armR' });
  return out;
}

function vex(bits: number): PPart[] {
  const glow = (bits & IB_CHARGED) !== 0, c = glow ? 0xe8f4ff : 0xa8c0d8;
  return [
    { n: 'body', s: [0.2, 0.3, 0.14], p: [0, 0.36, 0], c, e: glow },
    { n: 'tail', s: [0.14, 0.2, 0.1], p: [0, 0, 0], o: [0, -0.2, 0.02], c: 0x8aa0b8, parent: 'body', e: glow },
    { n: 'head', s: [0.32, 0.32, 0.32], p: [0, 0.52, 0], o: [0, 0.16, 0], c, e: glow },
    { n: 'eyeL', s: [0.06, 0.04, 0.02], p: [0, 0, 0], o: [-0.07, 0.18, -0.165], c: glow ? 0xff3030 : 0x1a1a3a, e: glow, parent: 'head' },
    { n: 'eyeR', s: [0.06, 0.04, 0.02], p: [0, 0, 0], o: [0.07, 0.18, -0.165], c: glow ? 0xff3030 : 0x1a1a3a, e: glow, parent: 'head' },
    { n: 'armL', s: [0.1, 0.24, 0.1], p: [-0.15, 0.48, 0], o: [0, -0.1, 0], c },
    { n: 'armR', s: [0.1, 0.24, 0.1], p: [0.15, 0.48, 0], o: [0, -0.1, 0], c },
    { n: 'blade', s: [0.03, 0.04, 0.34], p: [0, 0, 0], o: [0, -0.22, -0.16], c: 0xd8d8e0, parent: 'armR' },
    { n: 'wingL', s: [0.5, 0.3, 0.01], p: [-0.04, 0.46, 0.08], o: [-0.25, -0.1, 0], c: 0xdce8f4 },
    { n: 'wingR', s: [0.5, 0.3, 0.01], p: [0.04, 0.46, 0.08], o: [0.25, -0.1, 0], c: 0xdce8f4 },
  ];
}

function ravager(): PPart[] {
  const hide = 0x6a6258, dark = 0x4a443c, horn = 0xd8d0bc;
  return [
    { n: 'body', s: [0.9, 1.0, 1.7], p: [0, 1.45, 0.3], c: hide },
    { n: 'saddle', s: [0.92, 0.12, 0.6], p: [0, 0, 0], o: [0, 0.5, 0.0], c: 0xa04a20, parent: 'body' },
    { n: 'neck', s: [0.6, 0.6, 0.6], p: [0, 1.6, -0.6], o: [0, 0, -0.2], c: dark },
    { n: 'head', s: [1.0, 1.2, 1.0], p: [0, 0, 0], o: [0, 0.05, -0.75], c: hide, parent: 'neck' },
    { n: 'snout', s: [0.26, 0.5, 0.26], p: [0, 0, 0], o: [0, -0.15, -1.3], c: dark, parent: 'neck' },
    { n: 'mouth', s: [0.96, 0.18, 0.96], p: [0, -0.58, -0.72], o: [0, 0, 0], c: 0x3a302a, parent: 'neck' },
    { n: 'eyeL', s: [0.1, 0.06, 0.02], p: [0, 0, 0], o: [-0.32, 0.2, -1.26], c: 0x8ad8c8, e: true, parent: 'neck' },
    { n: 'eyeR', s: [0.1, 0.06, 0.02], p: [0, 0, 0], o: [0.32, 0.2, -1.26], c: 0x8ad8c8, e: true, parent: 'neck' },
    { n: 'hornL', s: [0.12, 0.7, 0.24], p: [0, 0, 0], o: [-0.6, 0.6, -0.5], r: [-0.6, 0, -0.2], c: horn, parent: 'neck' },
    { n: 'hornR', s: [0.12, 0.7, 0.24], p: [0, 0, 0], o: [0.6, 0.6, -0.5], r: [-0.6, 0, 0.2], c: horn, parent: 'neck' },
    { n: 'leg0', s: [0.48, 1.2, 0.48], p: [-0.5, 1.2, -0.32], o: [0, -0.6, 0], c: dark },
    { n: 'leg1', s: [0.48, 1.2, 0.48], p: [0.5, 1.2, -0.32], o: [0, -0.6, 0], c: dark },
    { n: 'leg2', s: [0.48, 1.2, 0.48], p: [-0.5, 1.2, 1.1], o: [0, -0.6, 0], c: dark },
    { n: 'leg3', s: [0.48, 1.2, 0.48], p: [0.5, 1.2, 1.1], o: [0, -0.6, 0], c: dark },
  ];
}

export function raidParts(type: MobType, bits: number): PPart[] {
  if (type === 'hexling') return vex(bits);
  if (type === 'gorehorn') return ravager();
  return illager(type, bits);
}
