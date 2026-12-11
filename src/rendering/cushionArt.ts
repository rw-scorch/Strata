import { DYE_RGB } from '../core/sim/veil';

export const CUSHION_CUBE = { o: [-8, -4, -8] as [number, number, number], s: [16, 4, 16] as [number, number, number], uv: [0, 0] as [number, number] };

const cache = new Map<number, HTMLCanvasElement>();

export function cushionCanvas(color: number): HTMLCanvasElement {
  let c = cache.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const rgb = DYE_RGB[color] ?? DYE_RGB[0];
  const shade = (k: number, n: number) => {
    const f = Math.max(0, Math.min(1.25, k + n));
    return `rgb(${Math.min(255, Math.round((rgb >> 16) * f))},${Math.min(255, Math.round(((rgb >> 8) & 255) * f))},${Math.min(255, Math.round((rgb & 255) * f))})`;
  };
  let seed = 7 + color * 31;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const face = (x0: number, y0: number, w: number, h: number, base: number, tuft: boolean) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      const seam = tuft && (x === w >> 1 || y === h >> 1);
      const button = tuft && ((x === 4 || x === 11) && (y === 4 || y === 11));
      g.fillStyle = shade(base, (button ? -0.32 : seam ? -0.12 : edge ? -0.08 : 0) + (rnd() - 0.5) * 0.08);
      g.fillRect(x0 + x, y0 + y, 1, 1);
    }
  };
  face(16, 0, 16, 16, 1.0, true);
  face(32, 0, 16, 16, 0.8, false);
  face(0, 16, 64, 4, 0.88, false);
  cache.set(color, c);
  return c;
}
