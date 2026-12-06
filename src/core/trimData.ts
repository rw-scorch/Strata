export const TRIM_PATTERNS = ['sentry', 'dune', 'coast', 'wild', 'ward', 'eye', 'vex', 'tide', 'snout', 'rib', 'spire', 'wayfinder', 'shaper', 'silence', 'raiser', 'host', 'flow', 'bolt'] as const;
export type TrimPattern = (typeof TRIM_PATTERNS)[number];
export const TRIM_MATERIALS = ['quartz', 'iron', 'netherite', 'redstone', 'copper', 'gold', 'emerald', 'diamond', 'lapis', 'amethyst', 'resin'] as const;
export type TrimMaterial = (typeof TRIM_MATERIALS)[number];
export const TEMPLATE_BASE = 1001;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const PATTERN_NAMES: string[] = TRIM_PATTERNS.map(cap);
export const MATERIAL_NAMES: string[] = TRIM_MATERIALS.map(cap);

export const TRIM_RAMPS: [number, number][] = [
  [0xf6f1e8, 0x8c8172], [0xeef0f0, 0x4d5557], [0x6a5d60, 0x1d181a], [0xff5a48, 0x5c0907],
  [0xf0a682, 0x66301f], [0xfff48e, 0x9a650a], [0x86f4a8, 0x0a5728], [0xc2fff7, 0x107770],
  [0x86a8ff, 0x182878], [0xdfb2ff, 0x46277a], [0xffb752, 0x76380a],
];

export const TRIM_TEXT: string[] = ['#e3d4c4', '#c9d2d2', '#625859', '#bd2008', '#b4684d', '#deb12d', '#11a036', '#6eecd2', '#416e97', '#9a5cc6', '#fc7812'];
