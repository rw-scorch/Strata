export const BOARDWALK_MAX = 24;
export const BOARDWALK_DEEP = 12;

export function boardwalkPlan(depths: ArrayLike<number>): Uint8Array {
  const n = depths.length, out = new Uint8Array(n);
  for (let i = 0; i < n;) {
    if (!(depths[i] > 0)) { i++; continue; }
    let j = i, deep = false;
    while (j < n && depths[j] > 0) { if (depths[j] > BOARDWALK_DEEP) deep = true; j++; }
    out.fill(j - i > BOARDWALK_MAX || deep ? 2 : 1, i, j);
    i = j;
  }
  return out;
}
