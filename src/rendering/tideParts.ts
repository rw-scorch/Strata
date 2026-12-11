import type { MobType } from '../core/sim/mobs';
import { COLOR_RGB, COLORS } from '../core/blocks';
import { TB_BABY, TB_SADDLE, TB_STATE, TB_PUFF_SHIFT, TB_VARIANT, SALMON_SCALE, tropicalOf } from '../core/sim/tide';
import type { PPart } from './pastureParts';

type V3 = [number, number, number];
const dk = (c: number, f = 0.72) => ((((c >> 16) & 255) * f) << 16) | ((((c >> 8) & 255) * f) << 8) | ((c & 255) * f);
const lt = (c: number, f = 0.35) => ((((c >> 16) & 255) + (255 - ((c >> 16) & 255)) * f) << 16) | ((((c >> 8) & 255) + (255 - ((c >> 8) & 255)) * f) << 8) | ((c & 255) + (255 - (c & 255)) * f);
const eyes = (parent: string, x: number, y: number, z: number, c = 0x101014, w = 0.04, e = false): PPart[] => [
  { n: 'eyeL', s: [0.02, w, w], p: [0, 0, 0], o: [-x, y, z], c, e, parent },
  { n: 'eyeR', s: [0.02, w, w], p: [0, 0, 0], o: [x, y, z], c, e, parent },
];
const scaled = (parts: PPart[], k: number): PPart[] => parts.map((q) => ({ ...q, s: q.s.map((v) => v * k) as V3, p: q.p.map((v) => v * k) as V3, o: q.o ? (q.o.map((v) => v * k) as V3) : undefined }));

function cod(): PPart[] {
  const c = 0xb09a72;
  return [
    { n: 'body', s: [0.12, 0.2, 0.42], p: [0, 0.16, 0], c },
    { n: 'belly', s: [0.1, 0.06, 0.38], p: [0, 0, 0], o: [0, -0.09, 0], c: 0xe0d6bc, parent: 'body' },
    { n: 'head', s: [0.12, 0.18, 0.14], p: [0, 0, 0], o: [0, -0.01, -0.27], c: dk(c, 0.9), parent: 'body' },
    { n: 'nose', s: [0.1, 0.12, 0.06], p: [0, 0, 0], o: [0, -0.03, -0.36], c: dk(c, 0.82), parent: 'body' },
    ...eyes('body', 0.062, 0.02, -0.27),
    { n: 'dorsal', s: [0.02, 0.07, 0.24], p: [0, 0, 0], o: [0, 0.13, 0.02], c: dk(c), parent: 'body' },
    { n: 'finL', s: [0.02, 0.06, 0.1], p: [-0.06, -0.04, -0.12], o: [-0.03, 0, 0.04], r: [0, 0, 0.6], c: dk(c), parent: 'body' },
    { n: 'finR', s: [0.02, 0.06, 0.1], p: [0.06, -0.04, -0.12], o: [0.03, 0, 0.04], r: [0, 0, -0.6], c: dk(c), parent: 'body' },
    { n: 'tail', s: [0.02, 0.2, 0.18], p: [0, 0, 0.21], o: [0, 0, 0.09], c: dk(c, 0.8), parent: 'body' },
  ];
}

function salmon(size: number): PPart[] {
  const c = 0xa8463a, g = 0x5a7248;
  return scaled([
    { n: 'body', s: [0.18, 0.26, 0.4], p: [0, 0.2, -0.1], c },
    { n: 'belly', s: [0.16, 0.06, 0.36], p: [0, 0, 0], o: [0, -0.12, 0], c: 0xd8c8c0, parent: 'body' },
    { n: 'head', s: [0.16, 0.22, 0.18], p: [0, 0, 0], o: [0, -0.01, -0.28], c: g, parent: 'body' },
    ...eyes('body', 0.082, 0.03, -0.3),
    { n: 'dorsal', s: [0.02, 0.08, 0.2], p: [0, 0, 0], o: [0, 0.16, 0.06], c: dk(c), parent: 'body' },
    { n: 'finL', s: [0.02, 0.08, 0.12], p: [-0.09, -0.08, -0.1], o: [-0.03, 0, 0.05], r: [0, 0, 0.7], c: g, parent: 'body' },
    { n: 'finR', s: [0.02, 0.08, 0.12], p: [0.09, -0.08, -0.1], o: [0.03, 0, 0.05], r: [0, 0, -0.7], c: g, parent: 'body' },
    { n: 'body2', s: [0.16, 0.24, 0.38], p: [0, 0, 0.2], o: [0, 0, 0.19], c: dk(c, 0.92), parent: 'body' },
    { n: 'tail', s: [0.02, 0.28, 0.2], p: [0, 0, 0.38], o: [0, 0, 0.1], c: g, parent: 'body2' },
  ], SALMON_SCALE[Math.min(2, size)] ?? 1);
}

function tropical(v: number): PPart[] {
  const t = tropicalOf(v), base = COLOR_RGB[COLORS[t.base]], mark = COLOR_RGB[COLORS[t.mark]];
  const tall = t.shape === 1, h = tall ? 0.32 : 0.18, w = tall ? 0.08 : 0.12, d = 0.3;
  const out: PPart[] = [
    { n: 'body', s: [w, h, d], p: [0, tall ? 0.2 : 0.14, 0], c: base },
    ...eyes('body', w / 2 + 0.002, h * 0.16, -0.09),
    { n: 'tail', s: [0.02, h * 0.9, 0.14], p: [0, 0, d / 2], o: [0, 0, 0.07], c: t.pattern % 2 ? mark : base, parent: 'body' },
    { n: 'finL', s: [0.02, 0.05, 0.08], p: [-w / 2, -0.03, -0.04], o: [-0.02, 0, 0.03], r: [0, 0, 0.7], c: mark, parent: 'body' },
    { n: 'finR', s: [0.02, 0.05, 0.08], p: [w / 2, -0.03, -0.04], o: [0.02, 0, 0.03], r: [0, 0, -0.7], c: mark, parent: 'body' },
    { n: 'dorsal', s: [0.02, tall ? 0.1 : 0.07, 0.16], p: [0, 0, 0], o: [0, h / 2 + (tall ? 0.05 : 0.035), 0.01], c: mark, parent: 'body' },
  ];
  if (tall) out.push({ n: 'keel', s: [0.02, 0.1, 0.16], p: [0, 0, 0], o: [0, -h / 2 - 0.05, 0.01], c: mark, parent: 'body' });
  const band = (z: number, zw: number, yh = h + 0.004, y = 0): PPart => ({ n: `mark${out.length}`, s: [w + 0.004, yh, zw], p: [0, 0, 0], o: [0, y, z], c: mark, parent: 'body' });
  switch (t.pattern) {
    case 0: out.push(band(-0.02, 0.07)); break;
    case 1: out.push(band(0, d * 0.7, h * 0.3, h * 0.2)); break;
    case 2: out.push(band(-0.11, 0.08), band(0.1, 0.05)); break;
    case 3: out.push(band(0.04, d * 0.6, h * 0.34, -h * 0.33)); break;
    case 4: out.push(band(-0.07, 0.04), band(0.02, 0.04), band(0.1, 0.04)); break;
    default: out.push(band(-0.05, 0.05, h * 0.3, h * 0.2), band(0.06, 0.05, h * 0.3, -h * 0.2), band(0.11, 0.04, h * 0.25, h * 0.15));
  }
  return out;
}

function puffer(level: number): PPart[] {
  const y = 0xd8b43a, w = 0xf0ecd8, f = 0x4a8ac8, k = level === 2 ? 0.5 : level === 1 ? 0.32 : 0.2;
  const out: PPart[] = [
    { n: 'body', s: [k, k, k], p: [0, k / 2 + 0.02, 0], c: y },
    { n: 'belly', s: [k * 0.94, k * 0.42, k * 0.94], p: [0, 0, 0], o: [0, -k * 0.3, 0], c: w, parent: 'body' },
    ...eyes('body', k / 2 + 0.002, k * 0.2, -k * 0.22, 0x101014, 0.05),
    { n: 'mouth', s: [k * 0.3, k * 0.1, 0.02], p: [0, 0, 0], o: [0, -k * 0.02, -k / 2 - 0.005], c: 0xc87a2a, parent: 'body' },
    { n: 'finL', s: [0.02, k * 0.3, k * 0.3], p: [-k / 2, 0, 0], o: [-0.03, 0, 0], r: [0, 0, 0.5], c: f, parent: 'body' },
    { n: 'finR', s: [0.02, k * 0.3, k * 0.3], p: [k / 2, 0, 0], o: [0.03, 0, 0], r: [0, 0, -0.5], c: f, parent: 'body' },
    { n: 'tail', s: [0.02, k * 0.4, k * 0.3], p: [0, 0, k / 2], o: [0, 0, k * 0.15], c: f, parent: 'body' },
  ];
  if (level > 0) {
    const n = level === 2 ? 3 : 2, len = level === 2 ? 0.1 : 0.06;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
      const u = (a + 0.5) / n - 0.5, v = (b + 0.5) / n - 0.5, i = a * n + b;
      out.push({ n: `spikeT${i}`, s: [0.03, len, 0.03], p: [0, 0, 0], o: [u * k, k / 2 + len / 2, v * k], c: dk(y), parent: 'body' });
      out.push({ n: `spikeL${i}`, s: [len, 0.03, 0.03], p: [0, 0, 0], o: [-k / 2 - len / 2, u * k, v * k], c: dk(y), parent: 'body' });
      out.push({ n: `spikeR${i}`, s: [len, 0.03, 0.03], p: [0, 0, 0], o: [k / 2 + len / 2, u * k, v * k], c: dk(y), parent: 'body' });
      out.push({ n: `spikeB${i}`, s: [0.03, len, 0.03], p: [0, 0, 0], o: [u * k, -k / 2 - len / 2, v * k], c: 0xd8d2b8, parent: 'body' });
    }
  }
  return out;
}

function squid(glow: boolean, dim: boolean): PPart[] {
  const c = glow ? (dim ? 0x1e5a5a : 0x38c8b8) : 0x35465e, e = glow && !dim;
  const out: PPart[] = [
    { n: 'body', s: [0.5, 0.62, 0.5], p: [0, 0.66, 0], c, e },
    { n: 'cap', s: [0.4, 0.1, 0.4], p: [0, 0, 0], o: [0, 0.36, 0], c: dk(c, 0.85), e, parent: 'body' },
    { n: 'eyeL', s: [0.02, 0.12, 0.12], p: [0, 0, 0], o: [-0.255, -0.16, -0.08], c: 0xe8e8e0, parent: 'body' },
    { n: 'eyeR', s: [0.02, 0.12, 0.12], p: [0, 0, 0], o: [0.255, -0.16, -0.08], c: 0xe8e8e0, parent: 'body' },
    { n: 'pupL', s: [0.02, 0.06, 0.06], p: [0, 0, 0], o: [-0.262, -0.16, -0.08], c: 0x0c0c10, parent: 'body' },
    { n: 'pupR', s: [0.02, 0.06, 0.06], p: [0, 0, 0], o: [0.262, -0.16, -0.08], c: 0x0c0c10, parent: 'body' },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.push({ n: `tent${i}`, s: [0.09, 0.56, 0.09], p: [Math.cos(a) * 0.17, -0.31, Math.sin(a) * 0.17], o: [0, -0.28, 0], c: i % 2 ? dk(c, 0.86) : c, e, parent: 'body' });
  }
  return out;
}

function dolphin(): PPart[] {
  const c = 0x7890a6, b = 0xdde3e8;
  return [
    { n: 'body', s: [0.4, 0.36, 0.8], p: [0, 0.3, 0], c },
    { n: 'belly', s: [0.36, 0.1, 0.76], p: [0, 0, 0], o: [0, -0.15, 0], c: b, parent: 'body' },
    { n: 'head', s: [0.38, 0.34, 0.3], p: [0, 0, -0.4], o: [0, -0.01, -0.14], c, parent: 'body' },
    { n: 'nose', s: [0.12, 0.1, 0.22], p: [0, 0, 0], o: [0, -0.08, -0.4], c: lt(c, 0.2), parent: 'head' },
    ...eyes('head', 0.192, 0, -0.2, 0x101014, 0.05),
    { n: 'dorsal', s: [0.04, 0.18, 0.24], p: [0, 0, 0], o: [0, 0.26, 0.06], r: [-0.4, 0, 0], c: dk(c), parent: 'body' },
    { n: 'finL', s: [0.3, 0.04, 0.16], p: [-0.2, -0.12, -0.2], o: [-0.14, 0, 0.04], r: [0, 0.3, 0.5], c: dk(c), parent: 'body' },
    { n: 'finR', s: [0.3, 0.04, 0.16], p: [0.2, -0.12, -0.2], o: [0.14, 0, 0.04], r: [0, -0.3, -0.5], c: dk(c), parent: 'body' },
    { n: 'tail', s: [0.24, 0.24, 0.5], p: [0, 0, 0.4], o: [0, 0, 0.24], c: dk(c, 0.94), parent: 'body' },
    { n: 'fluke', s: [0.56, 0.04, 0.22], p: [0, 0, 0.48], o: [0, 0, 0.1], c: dk(c), parent: 'tail' },
  ];
}

function turtle(bits: number): PPart[] {
  const s = 0x4f7a3a, skin = 0x86a85e, baby = !!(bits & TB_BABY);
  const out: PPart[] = [
    { n: 'body', s: [0.86, 0.26, 0.96], p: [0, 0.22, 0.04], c: s },
    { n: 'rim', s: [0.94, 0.08, 1.04], p: [0, 0, 0], o: [0, -0.08, 0], c: dk(s, 0.8), parent: 'body' },
    { n: 'dome', s: [0.6, 0.08, 0.68], p: [0, 0, 0], o: [0, 0.17, 0], c: lt(s, 0.12), parent: 'body' },
    { n: 'belly', s: [0.7, 0.06, 0.8], p: [0, 0, 0], o: [0, -0.16, 0], c: 0xd8cf9a, parent: 'body' },
    { n: 'head', s: [0.26, 0.22, 0.28], p: [0, 0.2, -0.46], o: [0, 0.02, -0.14], c: skin },
    ...eyes('head', 0.132, 0.05, -0.2, 0x101014, 0.05),
    { n: 'legFL', s: [0.52, 0.06, 0.2], p: [-0.4, 0.14, -0.3], o: [-0.24, 0, 0], r: [0, 0.5, 0], c: skin },
    { n: 'legFR', s: [0.52, 0.06, 0.2], p: [0.4, 0.14, -0.3], o: [0.24, 0, 0], r: [0, -0.5, 0], c: skin },
    { n: 'legBL', s: [0.26, 0.06, 0.34], p: [-0.3, 0.14, 0.46], o: [-0.06, 0, 0.14], c: skin },
    { n: 'legBR', s: [0.26, 0.06, 0.34], p: [0.3, 0.14, 0.46], o: [0.06, 0, 0.14], c: skin },
  ];
  if (bits & TB_STATE) out.push({ n: 'eggs', s: [0.3, 0.1, 0.3], p: [0, 0, 0], o: [0, -0.2, 0.3], c: 0xf0ead8, parent: 'body' });
  return baby ? scaled(out, 0.3) : out;
}

const AXO: [number, number, number][] = [[0xf4b6cf, 0xd24a80, 0xfbe0ea], [0x705a3a, 0x3e3a82, 0x9a8258], [0xf2c63a, 0xd88a1e, 0xfbe89a], [0xd6eef2, 0xe07aa8, 0xffffff], [0x4658d0, 0xe8862a, 0x8a98f0]];
function axolotl(bits: number): PPart[] {
  const [c, g, l] = AXO[Math.min(4, bits & TB_VARIANT)] ?? AXO[0], baby = !!(bits & TB_BABY);
  const out: PPart[] = [
    { n: 'body', s: [0.28, 0.16, 0.5], p: [0, 0.14, 0.04], c },
    { n: 'back', s: [0.03, 0.06, 0.46], p: [0, 0, 0], o: [0, 0.1, 0], c: l, parent: 'body' },
    { n: 'head', s: [0.32, 0.18, 0.2], p: [0, 0.15, -0.21], o: [0, 0, -0.1], c },
    ...eyes('head', 0.162, 0.03, -0.14, 0x1a1420, 0.04),
    { n: 'gillT', s: [0.3, 0.1, 0.02], p: [0, 0.09, -0.02], o: [0, 0.05, 0], c: g, parent: 'head' },
    { n: 'gillL', s: [0.1, 0.22, 0.02], p: [-0.16, 0, -0.02], o: [-0.05, 0, 0], c: g, parent: 'head' },
    { n: 'gillR', s: [0.1, 0.22, 0.02], p: [0.16, 0, -0.02], o: [0.05, 0, 0], c: g, parent: 'head' },
    { n: 'tail', s: [0.04, 0.2, 0.46], p: [0, 0.15, 0.29], o: [0, 0, 0.23], c: dk(c, 0.92) },
    ...([[-0.16, -0.12], [0.16, -0.12], [-0.16, 0.2], [0.16, 0.2]] as const).map(([x, z], i) => ({ n: `leg${i}`, s: [0.16, 0.04, 0.07] as V3, p: [x, 0.07, z] as V3, o: [x < 0 ? -0.07 : 0.07, 0, 0] as V3, c: dk(c, 0.9) })),
  ];
  return baby ? scaled(out, 0.5) : out;
}

const FROG = [[0xd9813a, 0xf0d8a8, 0x8a4a1e], [0xd6d0be, 0xf4f0e4, 0x8a8470], [0x5c9a3a, 0xd8e0a0, 0x2e5a22]];
function frog(bits: number): PPart[] {
  const [c, b, d] = FROG[Math.min(2, bits & TB_VARIANT)] ?? FROG[0];
  return [
    { n: 'body', s: [0.36, 0.18, 0.44], p: [0, 0.16, 0], c },
    { n: 'belly', s: [0.32, 0.04, 0.4], p: [0, 0, 0], o: [0, -0.1, 0], c: b, parent: 'body' },
    { n: 'head', s: [0.36, 0.14, 0.16], p: [0, 0.02, -0.2], o: [0, 0, -0.08], c, parent: 'body' },
    { n: 'eyeL', s: [0.12, 0.1, 0.12], p: [0, 0, 0], o: [-0.13, 0.11, -0.04], c: d, parent: 'head' },
    { n: 'eyeR', s: [0.12, 0.1, 0.12], p: [0, 0, 0], o: [0.13, 0.11, -0.04], c: d, parent: 'head' },
    { n: 'pupL', s: [0.02, 0.05, 0.07], p: [0, 0, 0], o: [-0.192, 0.11, -0.04], c: 0x101010, parent: 'head' },
    { n: 'pupR', s: [0.02, 0.05, 0.07], p: [0, 0, 0], o: [0.192, 0.11, -0.04], c: 0x101010, parent: 'head' },
    { n: 'sac', s: [0.22, 0.1, 0.12], p: [0, -0.08, -0.06], o: [0, -0.02, 0], c: b, parent: 'head' },
    { n: 'tongue', s: [0.06, 0.02, 0.02], p: [0, -0.02, -0.16], o: [0, 0, -0.01], c: 0xe07a8a, parent: 'head' },
    { n: 'armL', s: [0.08, 0.14, 0.08], p: [-0.2, 0.12, -0.16], o: [0, -0.07, 0], c: d },
    { n: 'armR', s: [0.08, 0.14, 0.08], p: [0.2, 0.12, -0.16], o: [0, -0.07, 0], c: d },
    { n: 'legL', s: [0.12, 0.1, 0.24], p: [-0.22, 0.12, 0.14], o: [0, -0.05, 0.04], c: d },
    { n: 'legR', s: [0.12, 0.1, 0.24], p: [0.22, 0.12, 0.14], o: [0, -0.05, 0.04], c: d },
    { n: 'footL', s: [0.16, 0.02, 0.18], p: [0, 0, 0], o: [-0.02, -0.11, -0.02], c: d, parent: 'legL' },
    { n: 'footR', s: [0.16, 0.02, 0.18], p: [0, 0, 0], o: [0.02, -0.11, -0.02], c: d, parent: 'legR' },
  ];
}

function tadpole(): PPart[] {
  const c = 0x4e3c2a;
  return [
    { n: 'body', s: [0.14, 0.1, 0.16], p: [0, 0.08, 0], c },
    ...eyes('body', 0.072, 0.01, -0.04, 0x0c0c0c, 0.03),
    { n: 'tail', s: [0.02, 0.08, 0.3], p: [0, 0, 0.08], o: [0, 0, 0.15], c: dk(c, 0.85), parent: 'body' },
  ];
}

function guardian(elder: boolean): PPart[] {
  const c = elder ? 0xc4c2aa : 0x5a8c7e, p = elder ? 0x8a8872 : 0x3e6a5e, sp = elder ? 0x9a8ab0 : 0xe0843a, k = elder ? 2.35 : 1;
  const out: PPart[] = [
    { n: 'body', s: [0.75, 0.75, 0.75], p: [0, 0.42, 0], c },
    { n: 'plateT', s: [0.6, 0.06, 0.6], p: [0, 0, 0], o: [0, 0.38, 0], c: p, parent: 'body' },
    { n: 'plateB', s: [0.6, 0.06, 0.6], p: [0, 0, 0], o: [0, -0.38, 0], c: p, parent: 'body' },
    { n: 'plateL', s: [0.06, 0.6, 0.6], p: [0, 0, 0], o: [-0.38, 0, 0], c: p, parent: 'body' },
    { n: 'plateR', s: [0.06, 0.6, 0.6], p: [0, 0, 0], o: [0.38, 0, 0], c: p, parent: 'body' },
    { n: 'socket', s: [0.36, 0.3, 0.02], p: [0, 0, 0], o: [0, 0.02, -0.38], c: 0x1c1a22, parent: 'body' },
    { n: 'eye', s: [0.2, 0.2, 0.03], p: [0, 0.02, -0.39], o: [0, 0, 0], c: elder ? 0xb8a4d8 : 0xe84a3a, e: true, parent: 'body' },
    { n: 'pupil', s: [0.08, 0.14, 0.02], p: [0, 0, -0.02], o: [0, 0, 0], c: 0x16080a, parent: 'eye' },
    { n: 'tail0', s: [0.26, 0.26, 0.4], p: [0, 0, 0.36], o: [0, 0, 0.2], c: p, parent: 'body' },
    { n: 'tail1', s: [0.2, 0.2, 0.36], p: [0, 0, 0.4], o: [0, 0, 0.18], c, parent: 'tail0' },
    { n: 'tail2', s: [0.12, 0.12, 0.3], p: [0, 0, 0.36], o: [0, 0, 0.15], c: p, parent: 'tail1' },
    { n: 'fin', s: [0.03, 0.42, 0.3], p: [0, 0, 0.2], o: [0, 0, 0.12], c: sp, parent: 'tail2' },
  ];
  const dirs: V3[] = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]];
  dirs.forEach((d, i) => {
    const r: V3 = d[2] === 0 ? [0, 0, Math.atan2(-d[0], d[1])] : d[0] === 0 ? [Math.atan2(d[2], d[1]), 0, 0] : [0, Math.atan2(d[2], -d[0]), Math.PI / 2];
    out.push({ n: `spike${i}`, s: [0.07, 0.42, 0.07], p: [d[0] * 0.34, d[1] * 0.34, d[2] * 0.34], o: [0, 0.21, 0], r, c: sp, parent: 'body' });
  });
  return k === 1 ? out : scaled(out, k);
}

function nautilus(zombie: boolean, bits: number): PPart[] {
  const a = zombie ? 0x5c7a5e : 0xd9884a, b = zombie ? 0x9aa88a : 0xf2e2c6, skin = zombie ? 0x4a6a5a : 0xe8b89a;
  const out: PPart[] = [
    { n: 'body', s: [0.3, 0.7, 0.7], p: [0, 0.5, 0.06], c: b },
    { n: 'band0', s: [0.31, 0.72, 0.1], p: [0, 0, 0], o: [0, 0, 0.26], c: a, parent: 'body' },
    { n: 'band1', s: [0.31, 0.72, 0.1], p: [0, 0, 0], o: [0, 0, 0.04], c: a, parent: 'body' },
    { n: 'band2', s: [0.31, 0.1, 0.44], p: [0, 0, 0], o: [0, 0.3, 0.02], c: a, parent: 'body' },
    { n: 'coil', s: [0.34, 0.3, 0.3], p: [0, 0, 0], o: [0, -0.02, 0.08], c: dk(b, 0.9), parent: 'body' },
    { n: 'core', s: [0.36, 0.12, 0.12], p: [0, 0, 0], o: [0, -0.02, 0.08], c: a, parent: 'body' },
    { n: 'head', s: [0.26, 0.3, 0.26], p: [0, -0.2, -0.36], o: [0, 0, -0.06], c: skin, parent: 'body' },
    { n: 'hood', s: [0.3, 0.1, 0.3], p: [0, 0, 0], o: [0, 0.18, -0.04], c: zombie ? 0x6a5a48 : 0xb8683a, parent: 'head' },
    { n: 'eyeL', s: [0.02, 0.1, 0.1], p: [0, 0, 0], o: [-0.132, 0.02, -0.06], c: zombie ? 0x7af0e0 : 0xf4f4ec, e: zombie, parent: 'head' },
    { n: 'eyeR', s: [0.02, 0.1, 0.1], p: [0, 0, 0], o: [0.132, 0.02, -0.06], c: zombie ? 0x7af0e0 : 0xf4f4ec, e: zombie, parent: 'head' },
    { n: 'pupL', s: [0.02, 0.05, 0.03], p: [0, 0, 0], o: [-0.14, 0.02, -0.06], c: 0x101010, parent: 'head' },
    { n: 'pupR', s: [0.02, 0.05, 0.03], p: [0, 0, 0], o: [0.14, 0.02, -0.06], c: 0x101010, parent: 'head' },
  ];
  for (let i = 0; i < 6; i++) out.push({ n: `tent${i}`, s: [0.05, 0.05, 0.26], p: [-0.09 + (i % 3) * 0.09, i < 3 ? -0.04 : -0.11, -0.18], o: [0, 0, -0.13], c: i % 2 ? dk(skin, 0.88) : skin, parent: 'head' });
  if (zombie) out.push({ n: 'rot0', s: [0.32, 0.2, 0.16], p: [0, 0, 0], o: [0, 0.16, -0.2], c: 0x3e5a48, parent: 'body' }, { n: 'rot1', s: [0.32, 0.14, 0.2], p: [0, 0, 0], o: [0, -0.26, 0.2], c: 0x3e5a48, parent: 'body' });
  if (bits & TB_SADDLE) out.push({ n: 'saddle', s: [0.34, 0.08, 0.36], p: [0, 0, 0], o: [0, 0.38, 0.02], c: 0x8a4a2a, parent: 'body' }, { n: 'girth', s: [0.33, 0.5, 0.06], p: [0, 0, 0], o: [0, 0.12, 0.02], c: 0x5a3018, parent: 'body' });
  return out;
}

export function tideParts(type: MobType, bits: number): PPart[] {
  const v = bits & TB_VARIANT;
  switch (type) {
    case 'silverfin': return cod();
    case 'redrunner': return salmon(v);
    case 'reefdart': return tropical(v);
    case 'spinepuff': return puffer((bits >> TB_PUFF_SHIFT) & 3);
    case 'inkjet': return squid(false, false);
    case 'glimmerjet': return squid(true, !!(bits & TB_STATE));
    case 'wavedancer': return dolphin();
    case 'shellback': return turtle(bits);
    case 'mudgill': return axolotl(bits);
    case 'bogleaper': return frog(bits);
    case 'wriggler': return tadpole();
    case 'spinewarden': return guardian(false);
    case 'elderwarden': return guardian(true);
    case 'coilshell': return nautilus(false, bits);
    case 'rotshell': return nautilus(true, bits);
    default: return [];
  }
}
