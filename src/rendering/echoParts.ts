import type { MobType } from '../core/sim/mobs';
import type { PPart } from './pastureParts';
import { CG_STATUE } from '../core/sim/echo';

const COPPER = [0xd8805a, 0xa8806a, 0x6aa07a, 0x4ea08a];

function warden(): PPart[] {
  const skin = 0x0f2a33, dark = 0x0a1a20, glow = 0x2ad8d0, bone = 0xd8d0b0;
  return [
    { n: 'legL', s: [0.38, 0.82, 0.38], p: [-0.37, 0.82, 0], o: [0, -0.41, 0], c: dark },
    { n: 'legR', s: [0.38, 0.82, 0.38], p: [0.37, 0.82, 0], o: [0, -0.41, 0], c: dark },
    { n: 'body', s: [1.12, 1.31, 0.69], p: [0, 1.5, 0.06], c: skin },
    { n: 'ribs', s: [0.9, 1.1, 0.02], p: [0, 0, 0], o: [0, 0.05, -0.36], c: bone, parent: 'body' },
    { n: 'heart', s: [0.3, 0.3, 0.03], p: [0, 0, 0], o: [0, 0.25, -0.38], c: glow, e: true, parent: 'body' },
    { n: 'head', s: [1.0, 1.0, 0.62], p: [0, 2.32, 0.06], o: [0, 0.5, 0], c: skin },
    { n: 'jaw', s: [0.7, 0.12, 0.02], p: [0, 0, 0], o: [0, 0.22, -0.32], c: bone, parent: 'head' },
    { n: 'tendrilL', s: [0.8, 0.8, 0.02], p: [0, 0, 0], o: [-0.9, 0.65, 0], c: glow, e: true, parent: 'head' },
    { n: 'tendrilR', s: [0.8, 0.8, 0.02], p: [0, 0, 0], o: [0.9, 0.65, 0], c: glow, e: true, parent: 'head' },
    { n: 'armL', s: [0.5, 1.75, 0.5], p: [-0.81, 2.06, 0.06], o: [0, -0.87, 0], c: skin },
    { n: 'armR', s: [0.5, 1.75, 0.5], p: [0.81, 2.06, 0.06], o: [0, -0.87, 0], c: skin },
    { n: 'spotL', s: [0.2, 0.2, 0.02], p: [0, 0, 0], o: [-0.3, -0.3, -0.36], c: glow, e: true, parent: 'body' },
    { n: 'spotR', s: [0.16, 0.16, 0.02], p: [0, 0, 0], o: [0.32, -0.45, -0.36], c: glow, e: true, parent: 'body' },
  ];
}

function golem(bits: number): PPart[] {
  const ox = bits & 3, c = COPPER[ox], d = ((c >> 17) & 0x7f) << 16 | ((c >> 9) & 0x7f) << 8 | ((c >> 1) & 0x7f);
  const statue = (bits & CG_STATUE) !== 0;
  return [
    { n: 'legL', s: [0.24, 0.31, 0.24], p: [-0.13, 0.31, 0], o: [0, -0.155, 0], c: d },
    { n: 'legR', s: [0.24, 0.31, 0.24], p: [0.13, 0.31, 0], o: [0, -0.155, 0], c: d },
    { n: 'body', s: [0.5, 0.38, 0.38], p: [0, 0.5, 0], c },
    { n: 'head', s: [0.5, 0.31, 0.62], p: [0, 0.69, 0], o: [0, 0.155, 0], c },
    { n: 'nose', s: [0.12, 0.25, 0.12], p: [0, 0, 0], o: [0, 0.06, -0.37], c: d, parent: 'head' },
    { n: 'eyeL', s: [0.08, 0.08, 0.02], p: [0, 0, 0], o: [-0.12, 0.17, -0.315], c: statue ? 0x3a4a44 : 0xfff0b0, e: !statue, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.08, 0.02], p: [0, 0, 0], o: [0.12, 0.17, -0.315], c: statue ? 0x3a4a44 : 0xfff0b0, e: !statue, parent: 'head' },
    { n: 'rod', s: [0.1, 0.2, 0.1], p: [0, 0, 0], o: [0, 0.41, 0], c: d, parent: 'head' },
    { n: 'knob', s: [0.25, 0.25, 0.25], p: [0, 0, 0], o: [0, 0.62, 0], c, parent: 'head' },
    { n: 'armL', s: [0.19, 0.62, 0.25], p: [-0.34, 0.69, 0], o: [0, -0.31, 0], c },
    { n: 'armR', s: [0.19, 0.62, 0.25], p: [0.34, 0.69, 0], o: [0, -0.31, 0], c },
  ];
}

export function echoParts(type: MobType, bits: number): PPart[] {
  return type === 'echomaw' ? warden() : golem(bits);
}
