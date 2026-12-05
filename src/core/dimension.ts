export const NETHER_X = 440000;
export const NETHER_EDGE = 300000;
export const OVERWORLD_LIMIT = 240000;
export const NETHER_HEIGHT = 128;
export const NETHER_LAVA = 31;

export const END_X = -440000;
export const END_EDGE = -300000;
export const END_SPAWN = { x: 100, y: 49, z: 0 };

export function isNether(x: number): boolean { return x >= NETHER_EDGE; }
export function isEnd(x: number): boolean { return x <= END_EDGE; }
export type Dim = 'overworld' | 'nether' | 'end';
export function dimOf(x: number): Dim { return x >= NETHER_EDGE ? 'nether' : x <= END_EDGE ? 'end' : 'overworld'; }
export function dimName(x: number): string { return x >= NETHER_EDGE ? 'the Nether' : x <= END_EDGE ? 'the End' : 'the Overworld'; }
export function toNether(x: number, z: number): [number, number] { return [NETHER_X + Math.floor(x / 8), Math.floor(z / 8)]; }
export function toOverworld(x: number, z: number): [number, number] { return [Math.floor((x - NETHER_X) * 8), Math.floor(z * 8)]; }
export function localX(x: number): number { return isNether(x) ? x - NETHER_X : isEnd(x) ? x - END_X : x; }

export function cmdXYZ(p: { x: number; y: number; z: number }, args: string[], dim?: string): [number, number, number] | null {
  if (args.length < 3) return null;
  const d = (dim ?? '').replace(/^minecraft:/, '');
  const want: Dim | null = dim === undefined ? dimOf(p.x) : d === 'nether' || d === 'the_nether' ? 'nether' : d === 'end' || d === 'the_end' ? 'end' : d === 'overworld' ? 'overworld' : null;
  if (want === null) return null;
  const here = dimOf(p.x) === want;
  const base = [here ? localX(p.x) : 0, here ? p.y : 64, here ? p.z : 0];
  const out = args.map((a, i) => {
    if (a.startsWith('~')) return base[i] + (a.length > 1 ? Number(a.slice(1)) : 0);
    return Number(a);
  });
  if (!out.every(Number.isFinite)) return null;
  const lim = want === 'nether' ? NETHER_X - NETHER_EDGE - 16 : want === 'end' ? END_EDGE - END_X - 16 : NETHER_EDGE - 16;
  if (Math.abs(out[0]) > lim || Math.abs(out[2]) > 3e7 || out[1] < -64 || out[1] > 512) return null;
  if (want === 'overworld' && out[0] < END_EDGE + 16) return null;
  return [out[0] + (want === 'nether' ? NETHER_X : want === 'end' ? END_X : 0), out[1], out[2]];
}

export const DEFAULT_BORDER = 25000;
export const BORDER_MIN = 256, BORDER_MAX = 2 * (NETHER_EDGE - 1024);
export interface BorderBox { x0: number; x1: number; z0: number; z1: number }

export function borderWidth(rule: number | undefined): number {
  if (rule === undefined) return DEFAULT_BORDER;
  if (!Number.isFinite(rule) || rule <= 0) return 0;
  return Math.max(BORDER_MIN, Math.min(BORDER_MAX, Math.round(rule)));
}

export function borderBox(x: number, width: number): BorderBox | null {
  if (width <= 0) return null;
  const d = dimOf(x);
  const h = d === 'nether' ? width / 16 : width / 2;
  const cx = d === 'nether' ? NETHER_X : d === 'end' ? END_X : 0;
  const hx = d === 'overworld' ? Math.min(h, NETHER_EDGE - 64) : h;
  return { x0: cx - hx, x1: cx + hx, z0: -h, z1: h };
}

export function insideBorder(x: number, z: number, width: number, pad = 0): boolean {
  const b = borderBox(x, width);
  return !b || (x >= b.x0 + pad && x <= b.x1 - pad && z >= b.z0 + pad && z <= b.z1 - pad);
}

export function clampToBorder(x: number, z: number, width: number, pad = 0): [number, number] {
  const b = borderBox(x, width);
  if (!b) return [x, z];
  return [Math.min(b.x1 - pad, Math.max(b.x0 + pad, x)), Math.min(b.z1 - pad, Math.max(b.z0 + pad, z))];
}

export function borderDistance(x: number, z: number, width: number): number {
  const b = borderBox(x, width);
  if (!b) return Infinity;
  return Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z);
}

export function fitBorder(chunks: Iterable<[number, number]>, points: Iterable<{ x: number; z: number }> = []): number | undefined {
  let ext = 0;
  for (const [cx, cz] of chunks) {
    const x = cx * 16 + 8;
    if (dimOf(x) !== 'overworld' || !Number.isFinite(cz)) continue;
    ext = Math.max(ext, Math.abs(x) + 8, Math.abs(cz * 16 + 8) + 8);
  }
  for (const p of points) if (dimOf(p.x) === 'overworld' && Number.isFinite(p.z)) ext = Math.max(ext, Math.abs(p.x), Math.abs(p.z));
  const want = Math.ceil((ext * 2 + 1024) / 1000) * 1000;
  return want > DEFAULT_BORDER ? Math.min(BORDER_MAX, want) : undefined;
}
