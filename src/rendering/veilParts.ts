import type { MobType } from '../core/sim/mobs';
import type { PPart } from './pastureParts';
import { WT_CHARGING } from '../core/sim/veil';

function creaking(): PPart[] {
  const bark = 0x4a4038, dark = 0x2e2824, eye = 0xf08a20;
  return [
    { n: 'legL', s: [0.19, 1.05, 0.19], p: [0.12, 1.05, 0], o: [0, -0.52, 0], c: dark },
    { n: 'legR', s: [0.19, 1.1, 0.19], p: [-0.18, 1.1, 0], o: [0, -0.55, 0], c: dark },
    { n: 'body', s: [0.75, 0.9, 0.31], p: [0, 1.55, 0.05], c: bark },
    { n: 'head', s: [0.38, 0.85, 0.38], p: [-0.18, 2.0, 0], o: [0, 0.42, 0], c: bark },
    { n: 'eyeL', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [0.08, 0.6, -0.2], c: eye, e: true, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [-0.08, 0.6, -0.2], c: eye, e: true, parent: 'head' },
    { n: 'branchL', s: [0.56, 0.86, 0.02], p: [0, 0, 0], o: [0.45, 0.7, 0], c: dark, parent: 'head' },
    { n: 'branchR', s: [0.56, 0.86, 0.02], p: [0, 0, 0], o: [-0.45, 0.7, 0], c: dark, parent: 'head' },
    { n: 'armL', s: [0.19, 1.25, 0.19], p: [0.42, 2.1, 0.03], o: [0, -0.62, 0], c: bark },
    { n: 'armR', s: [0.19, 1.45, 0.19], p: [-0.5, 2.1, 0.09], o: [0, -0.72, 0], c: bark },
  ];
}

function ghast(k: number, blush: boolean): PPart[] {
  const body = 0xf2f0ee, tent = 0xe4ded8, face = 0x3a3a3a;
  const out: PPart[] = [
    { n: 'body', s: [k, k, k], p: [0, k / 2 + 0.06 * k, 0], c: body },
    { n: 'eyeL', s: [k * 0.16, k * 0.04, 0.02], p: [0, 0, 0], o: [k * 0.18, k * 0.08, -k / 2 - 0.01], c: face, parent: 'body' },
    { n: 'eyeR', s: [k * 0.16, k * 0.04, 0.02], p: [0, 0, 0], o: [-k * 0.18, k * 0.08, -k / 2 - 0.01], c: face, parent: 'body' },
    { n: 'mouth', s: [k * 0.12, k * 0.05, 0.02], p: [0, 0, 0], o: [0, -k * 0.12, -k / 2 - 0.01], c: face, parent: 'body' },
  ];
  if (blush) out.push({ n: 'cheekL', s: [k * 0.1, k * 0.06, 0.02], p: [0, 0, 0], o: [k * 0.32, -k * 0.04, -k / 2 - 0.01], c: 0xf06aa8, parent: 'body' }, { n: 'cheekR', s: [k * 0.1, k * 0.06, 0.02], p: [0, 0, 0], o: [-k * 0.32, -k * 0.04, -k / 2 - 0.01], c: 0xf06aa8, parent: 'body' });
  [0.56, 0.81, 0.69, 0.62, 0.88, 0.5, 0.75, 0.56, 0.69].forEach((len, i) => {
    const x = (((i % 3) - (Math.floor(i / 3) % 2) * 0.5 + 0.25 - 1) * 5) / 16 * k, z = ((Math.floor(i / 3) - 1) * 5) / 16 * k;
    out.push({ n: `tentacle${i}`, s: [k / 8, len * k, k / 8], p: [x, 0.06 * k, z], o: [0, -len * k / 2, 0], c: tent });
  });
  return out;
}

function wither(bits: number): PPart[] {
  const c = bits & WT_CHARGING ? 0x2a3a5a : 0x1e1e22, bone = 0x3a3a40, eye = 0xd8d8d8;
  return [
    { n: 'tail', s: [0.37, 0.75, 0.37], p: [0, 0.5, 0.2], c: bone },
    { n: 'spine', s: [0.37, 1.25, 0.37], p: [0, 1.3, 0.05], c: bone },
    { n: 'rib1', s: [1.37, 0.25, 0.25], p: [0, 1.7, 0.1], c: bone },
    { n: 'rib2', s: [1.37, 0.25, 0.25], p: [0, 1.4, 0.15], c: bone },
    { n: 'rib3', s: [1.37, 0.25, 0.25], p: [0, 1.1, 0.2], c: bone },
    { n: 'shoulders', s: [2.5, 0.37, 0.37], p: [0, 2.2, 0], c },
    { n: 'head', s: [1.0, 1.0, 1.0], p: [0, 2.9, 0], c },
    { n: 'eyes', s: [0.6, 0.12, 0.02], p: [0, 0, 0], o: [0, 0.1, -0.51], c: eye, e: true, parent: 'head' },
    { n: 'right_head', s: [0.75, 0.75, 0.75], p: [-1.1, 2.45, 0], c },
    { n: 'left_head', s: [0.75, 0.75, 0.75], p: [1.1, 2.45, 0], c },
  ];
}

export function veilParts(type: MobType, bits: number): PPart[] {
  if (type === 'gnarlwatch') return creaking();
  if (type === 'driftling') return ghast(1, true);
  if (type === 'cloudhulk') return ghast(4, false);
  return wither(bits);
}
