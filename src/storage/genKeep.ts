export const GEN_KEEP_MAX = 6000;
export const GEN_KEEP_TRIM = 1000;

export function genKey(id: string, k: string, level: number): string {
  return `${id}~g|${k}|${level}`;
}

export function parseGenKey(id: string, key: string): [string, number] | null {
  const head = `${id}~g|`;
  if (!key.startsWith(head)) return null;
  const rest = key.slice(head.length), i = rest.lastIndexOf('|');
  if (i <= 0) return null;
  const k = rest.slice(0, i), lv = Number(rest.slice(i + 1));
  const [a, b] = k.split(',').map(Number);
  if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(lv)) return null;
  return [k, lv];
}

export function farthest(kept: ReadonlyMap<string, number>, cx: number, cz: number, n: number): string[] {
  const all: [number, string][] = [];
  for (const k of kept.keys()) { const [a, b] = k.split(',').map(Number); all.push([Math.max(Math.abs(a - cx), Math.abs(b - cz)), k]); }
  all.sort((p, q) => q[0] - p[0]);
  return all.slice(0, n).map((e) => e[1]);
}
