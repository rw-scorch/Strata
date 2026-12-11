import { runAll } from '../core/slices';

function holes(bd: Uint8ClampedArray, bw: number, tileSize: number, ty: number, tilesX: number, binary: Uint8Array): void {
  for (let tx = 0; tx < tilesX; tx++) {
    let open = false, partial = false;
    for (let y = 0; y < tileSize && !partial; y++) {
      let i = ((ty * tileSize + y) * bw + tx * tileSize) * 4 + 3;
      for (let x = 0; x < tileSize; x++, i += 4) {
        const a = bd[i];
        if (a === 0) open = true; else if (a < 250) { partial = true; break; }
      }
    }
    binary[ty * tilesX + tx] = open && !partial ? 1 : 0;
  }
}

function halve(s: Uint8ClampedArray, d: Uint8ClampedArray, pw: number, w: number, y0: number, y1: number, step: number, tilesX: number, binary: Uint8Array): void {
  for (let y = y0; y < y1; y++) {
    const rowCut = Math.floor(y / step) * tilesX;
    let o = y * w * 4, i0 = y * 2 * pw * 4, i1 = (y * 2 + 1) * pw * 4;
    for (let x = 0; x < w; x++, o += 4, i0 += 8, i1 += 8) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      let al = s[i0 + 3];
      if (al) { r += s[i0] * al; g += s[i0 + 1] * al; b += s[i0 + 2] * al; n += al; }
      a += al;
      al = s[i0 + 7];
      if (al) { r += s[i0 + 4] * al; g += s[i0 + 5] * al; b += s[i0 + 6] * al; n += al; }
      a += al;
      al = s[i1 + 3];
      if (al) { r += s[i1] * al; g += s[i1 + 1] * al; b += s[i1 + 2] * al; n += al; }
      a += al;
      al = s[i1 + 7];
      if (al) { r += s[i1 + 4] * al; g += s[i1 + 5] * al; b += s[i1 + 6] * al; n += al; }
      a += al;
      if (n) { d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n; }
      const cut = binary[rowCut + Math.floor(x / step)];
      d[o + 3] = cut ? (a / 4 >= 96 ? 255 : 0) : a / 4;
    }
  }
}

export function* mipSteps(base: ImageData, tileSize: number, levels: number, rows = 64): Generator<void, ImageData[], void> {
  const out = [base];
  const tilesX = base.width / tileSize, tilesY = base.height / tileSize;
  const binary = new Uint8Array(tilesX * tilesY);
  for (let ty = 0; ty < tilesY; ty++) { holes(base.data, base.width, tileSize, ty, tilesX, binary); yield; }
  let prev = base, ts = tileSize;
  for (let l = 1; l < levels; l++) {
    const w = Math.max(1, prev.width >> 1), h = Math.max(1, prev.height >> 1);
    const next = new ImageData(w, h);
    ts >>= 1;
    const step = Math.max(1, ts);
    for (let y = 0; y < h; y += rows) { halve(prev.data, next.data, prev.width, w, y, Math.min(h, y + rows), step, tilesX, binary); yield; }
    out.push(next);
    prev = next;
  }
  return out;
}

export function buildMips(base: ImageData, tileSize: number, levels: number): ImageData[] {
  return runAll(mipSteps(base, tileSize, levels));
}
