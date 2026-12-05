export const RT = { ASPHALT: 0, MARK: 1, PAVE: 2, CROSS: 3, ISLAND: 4, TRAIL: 5, VERGE: 6, RAIL: 7 } as const;
export const BLOCK_P = 34, ROAD_HALF = 3;

export function gradeGrid(raw: number[][], ci: number, cj: number, lim = 12, skip?: boolean[][]): number[][] {
  const h = raw.map((r) => r.slice());
  const ni = h.length, nj = h[0].length;
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) for (const [a, b] of [[i + 1, j], [i, j + 1]]) {
      if (a >= ni || b >= nj || skip?.[i][j] || skip?.[a][b]) continue;
      const d = h[a][b] - h[i][j];
      if (Math.abs(d) <= lim) continue;
      moved = true;
      const fixA = i === ci && j === cj, fixB = a === ci && b === cj;
      const ex = Math.abs(d) - lim, s = Math.sign(d);
      if (fixA) h[a][b] -= s * ex;
      else if (fixB) h[i][j] += s * ex;
      else { h[i][j] += (s * ex) / 2; h[a][b] -= (s * ex) / 2; }
    }
    if (!moved) break;
  }
  return h.map((r) => r.map((v) => Math.round(v)));
}

export function segY(a: number, b: number, t: number, P = BLOCK_P): number {
  const f = Math.max(0, Math.min(1, (t - ROAD_HALF) / (P - 2 * ROAD_HALF)));
  return Math.round(a + (b - a) * f);
}

export function segTile(t: number, w: number, P = BLOCK_P): number {
  if (Math.abs(w) >= ROAD_HALF) return RT.PAVE;
  if (t === 4 || t === 5 || t === P - 4 || t === P - 5) return (w & 1) === 0 ? RT.CROSS : RT.ASPHALT;
  if (w === 0 && t >= 8 && t <= P - 8 && t % 4 < 2) return RT.MARK;
  return RT.ASPHALT;
}

export function nodeTile(dx: number, dz: number, open: { e: boolean; w: boolean; s: boolean; n: boolean }, centre: boolean): number {
  const H = ROAD_HALF;
  if (centre && Math.abs(dx) <= 1 && Math.abs(dz) <= 1) return RT.ISLAND;
  if (Math.abs(dx) === H && Math.abs(dz) === H) return RT.PAVE;
  if ((dx === H && !open.e) || (dx === -H && !open.w) || (dz === H && !open.s) || (dz === -H && !open.n)) return RT.PAVE;
  return RT.ASPHALT;
}

export function gradeProfile(sx: number, sz: number, dx: number, dz: number, len: number, half: number, y0: number, column: (x: number, z: number) => { height: number }, floor = -1e9): number[] {
  const n = len + 8, raw: number[] = [];
  for (let t = 0; t <= n; t++) {
    const hs = [-half, 0, half].map((w) => Math.max(floor, column(sx + dx * t - dz * w, sz + dz * t + dx * w).height)).sort((a, b) => a - b);
    raw.push(t <= ROAD_HALF ? y0 : hs[1]);
  }
  const out: number[] = new Array(n + 1).fill(y0);
  let last = ROAD_HALF;
  for (let t = ROAD_HALF + 1; t <= n; t++) {
    let s = 0, k = 0;
    for (let j = Math.max(0, t - 3); j <= Math.min(n, t + 3); j++) { s += raw[j]; k++; }
    const want = Math.round(s / k), prev = out[t - 1];
    out[t] = want !== prev && t - last >= 2 ? prev + Math.sign(want - prev) : prev;
    if (out[t] !== prev) last = t;
  }
  return out;
}
