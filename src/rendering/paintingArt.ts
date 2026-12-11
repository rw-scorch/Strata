function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

function hash(key: string): number { let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); return h >>> 0; }

const PALETTES = [
  ['#2a3a5a', '#4a6a9a', '#8ab0d8', '#e8c878', '#3a5a2a', '#6a8a3a'],
  ['#3a1a2a', '#7a2a3a', '#c85a3a', '#f0b050', '#2a2a3a', '#5a4a6a'],
  ['#1a2a2a', '#2a5a5a', '#5a9a8a', '#d8e0b0', '#4a3a2a', '#8a6a4a'],
  ['#2a2a1a', '#5a5a2a', '#9a9a4a', '#e8e0a0', '#6a3a1a', '#a05a2a'],
  ['#1a1a2a', '#3a3a6a', '#6a5aa0', '#c0a0e0', '#2a4a3a', '#4a7a5a'],
];

export function paintingCanvas(key: string, w: number, h: number): HTMLCanvasElement {
  const W = w * 16, H = h * 16, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, r = rng(hash(key)), pal = PALETTES[hash(key) % PALETTES.length];
  const px = (x: number, y: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const horizon = Math.floor(H * (0.45 + r() * 0.25));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sky = y < horizon, t = sky ? y / horizon : (y - horizon) / (H - horizon);
    const band = Math.floor(t * 3 + (r() < 0.08 ? 1 : 0));
    px(x, y, sky ? pal[Math.min(2, band)] : pal[4 + (band % 2)]);
  }
  const hills = 1 + Math.floor(r() * 3);
  for (let k = 0; k < hills; k++) {
    const cx = r() * W, amp = 2 + r() * H * 0.2, wid = 6 + r() * W * 0.5, col = pal[4 + (k % 2)];
    for (let x = 0; x < W; x++) { const top = horizon - Math.max(0, amp * (1 - ((x - cx) / wid) ** 2)); for (let y = Math.floor(top); y < horizon; y++) px(x, y, col); }
  }
  const sx = 3 + r() * (W - 6), sy = 2 + r() * (horizon * 0.5), sr = 1.5 + r() * Math.min(W, H) * 0.08;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x - sx) ** 2 + (y - sy) ** 2 <= sr * sr) px(x, y, pal[3]);
  for (let i = 0; i < W * H * 0.03; i++) { const x = Math.floor(r() * W), y = horizon + Math.floor(r() * (H - horizon)); px(x, y, pal[3]); }
  g.strokeStyle = '#3a2a18'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, W - 1, H - 1);
  return cv;
}

export function paintingBackCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 16; cv.height = 16;
  const g = cv.getContext('2d')!;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = y % 4 === 3 ? '#6a4a24' : (x * 7 + y * 3) % 5 === 0 ? '#9a7442' : '#a88250'; g.fillRect(x, y, 1, 1); }
  return cv;
}
