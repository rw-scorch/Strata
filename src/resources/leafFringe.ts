const mix = (a: number) => {
  a = Math.imul(a ^ (a >>> 16), 0x85ebca6b);
  a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
};

function lobes(u: number, v: number, seed: number): number {
  const a = Math.atan2(v, u);
  let r = 0.9;
  for (let k = 0; k < 3; k++) r += Math.sin(a * (3 + k * 2) + mix(seed + k) * 6.283) * (0.09 / (k + 1));
  return r;
}

export function fringePixels(tex: Uint8ClampedArray | Uint8Array, n: number, seed: number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(n * n * 16);
  for (let py = 0; py < n * 2; py++) for (let px = 0; px < n * 2; px++) {
    const u = (px + 0.5) / n - 1, v = (py + 0.5) / n - 1;
    const sx = (px + (n >> 1)) % n, sy = (py + (n >> 1)) % n;
    const si = (sy * n + sx) * 4, oi = (py * n * 2 + px) * 4;
    if (tex[si + 3] < 8) continue;
    const inner = Math.abs(u) <= 0.5 && Math.abs(v) <= 0.5;
    if (!inner) {
      const r = Math.hypot(u, v), edge = lobes(u, v, seed);
      if (r > edge) continue;
      const g = Math.floor(px * 4 / n), h = Math.floor(py * 4 / n);
      const fade = (r - 0.5) / Math.max(0.05, edge - 0.5);
      if (mix(seed * 131 + g * 977 + h * 31 + px * 7 + py * 13) < fade * 0.5) continue;
    }
    d[oi] = tex[si]; d[oi + 1] = tex[si + 1]; d[oi + 2] = tex[si + 2]; d[oi + 3] = 255;
  }
  return d;
}

export function leafFringe(src: HTMLCanvasElement, seed: number): HTMLCanvasElement[] {
  const n = src.width;
  const tex = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, n, n).data;
  const out = document.createElement('canvas');
  out.width = out.height = n * 2;
  const og = out.getContext('2d')!;
  const img = og.createImageData(n * 2, n * 2);
  img.data.set(fringePixels(tex, n, seed));
  og.putImageData(img, 0, 0);
  const parts: HTMLCanvasElement[] = [];
  for (let q = 0; q < 4; q++) {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(out, (q & 1) * n, (q >> 1) * n, n, n, 0, 0, n, n);
    parts.push(c);
  }
  return parts;
}
