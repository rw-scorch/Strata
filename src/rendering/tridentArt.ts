import type { VCube } from './VanillaModels';

export const TRIDENT_CUBES: VCube[] = [
  { o: [-0.5, 2, -0.5], s: [1, 25, 1], uv: [0, 6] },
  { o: [-1.5, 0, -0.5], s: [3, 2, 1], uv: [4, 0] },
  { o: [-2.5, -3, -0.5], s: [1, 4, 1], uv: [4, 3] },
  { o: [-0.5, -4, -0.5], s: [1, 4, 1], uv: [0, 0] },
  { o: [1.5, -3, -0.5], s: [1, 4, 1], uv: [4, 3], mirror: true },
];
export const TRIDENT_MID_Y = 11.5;

export const RIPTIDE_CUBE: VCube = { o: [-8, -16, -8], s: [16, 32, 16], uv: [0, 0] };

export function tridentCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32;
  const g = cv.getContext('2d')!;
  const fill = (x: number, y: number, w: number, h: number, a: string, b: string) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { g.fillStyle = (i + j) % 3 ? a : b; g.fillRect(x + i, y + j, 1, 1); } };
  fill(0, 0, 4, 5, '#d8f0e8', '#a8d8c8');
  fill(4, 0, 8, 3, '#5ab0a0', '#3a8a7a');
  fill(4, 3, 4, 5, '#c8e8e0', '#88c8b8');
  fill(0, 6, 4, 26, '#4a9a8c', '#3a7c70');
  return cv;
}

export function riptideCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d')!;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) {
    const w = Math.sin((x + y * 0.6) * 0.45) + Math.sin((x * 0.3 - y) * 0.7);
    if (w > 0.9) { g.fillStyle = w > 1.4 ? 'rgba(230,250,255,0.9)' : 'rgba(140,210,240,0.6)'; g.fillRect(x, y, 1, 1); }
  }
  return cv;
}
