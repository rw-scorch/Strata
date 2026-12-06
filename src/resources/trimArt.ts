import sheetUrl from './trims/visual_armor_trims.png';
import { TRIM_PATTERNS } from '../core/trimData';

const NP = TRIM_PATTERNS.length;
const NONE = 255;
let cells: Uint8Array[] | null = null;
let pending: Promise<void> | null = null;

export function trimArtReady(): boolean { return !!cells; }

export function loadTrimArt(): Promise<void> {
  if (cells) return Promise.resolve();
  if (pending) return pending;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve();
  pending = new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const out: Uint8Array[] = [];
      for (let row = 0; row < c.height / 16; row++) for (let p = 0; p < NP; p++) {
        const a = new Uint8Array(256).fill(NONE);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const i = ((row * 16 + y) * c.width + p * 16 + x) * 4;
          if (d[i + 3] > 127) a[y * 16 + x] = d[i];
        }
        out.push(a);
      }
      cells = out;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = sheetUrl;
  });
  return pending;
}

export function itemTrimCell(slot: number, p: number, netheriteShape = false): Uint8Array | null {
  if (!cells) return null;
  const row = netheriteShape && slot === 0 ? 4 : netheriteShape && slot === 3 ? 5 : slot;
  return cells[row * NP + p] ?? null;
}

type Face = [number, number, number, number];
const HEAD: Face[] = [[8, 8, 8, 8], [0, 8, 8, 8], [16, 8, 8, 8], [24, 8, 8, 8]];
const BODY: Face[] = [[20, 20, 8, 12], [32, 20, 8, 12], [16, 20, 4, 12], [28, 20, 4, 12]];
const ARM: Face[] = [[44, 20, 4, 12], [40, 20, 4, 12], [48, 20, 4, 12], [52, 20, 4, 12]];
const LEG: Face[] = [[4, 20, 4, 12], [0, 20, 4, 12], [8, 20, 4, 12], [12, 20, 4, 12]];

function motif(p: number, u: number, v: number, w: number, h: number, fi: number): number {
  const style = p % 6, variant = Math.floor(p / 6), front = fi === 0;
  const mid = Math.floor((w - 1) / 2);
  if (front && variant === 2 && w >= 8) {
    const cy = Math.floor(h / 2) - 1, d = Math.abs(u - 3.5) + Math.abs(v - cy);
    if (d <= 1.5) return 224;
    if (d <= 2.5) return 96;
  }
  switch (style) {
    case 0: {
      const edge = u === 0 || u === w - 1 || v === 0 || v === h - 1;
      if (!edge) return NONE;
      return (u === 0 || u === w - 1) && (v === 0 || v === h - 1) ? 224 : variant === 1 && (u + v) % 2 ? 96 : 160;
    }
    case 1: {
      const k = [1, Math.floor(h / 2) - 1, h - 3][variant];
      return v === k ? 224 : v === k + 1 ? 128 : variant === 0 && v === h - 2 ? 160 : NONE;
    }
    case 2: {
      const off = variant === 1 ? 2 : 0;
      const a = Math.abs(u - (w - 1) / 2);
      return Math.abs(a - (v - off)) < 0.6 && v >= off ? 192 : Math.abs(a - (v - off - 1)) < 0.6 && v > off ? 96 : NONE;
    }
    case 3: {
      if (fi >= 2) return NONE;
      const step = variant === 1 ? 5 : 4;
      if (u % step === 1 && v % step === 1) return 224;
      if (u % step === 1 && v % step === 2) return 96;
      return NONE;
    }
    case 4: {
      const k = [2, h - 4, Math.floor(h / 3)][variant];
      if (u === mid || (w % 2 === 0 && u === mid + 1)) return v === k ? 224 : 192;
      return v === k ? 160 : NONE;
    }
    default: {
      if (fi >= 2) return v === 0 || v === h - 1 ? 128 : NONE;
      if ((u + v) % 8 === 0) return 192;
      if (variant !== 1 && (w - 1 - u + v) % 8 === 0) return 128;
      return NONE;
    }
  }
}

const wornCache = new Map<number, Uint8Array>();
export function wornTrimMask(p: number, layer: 1 | 2): Uint8Array {
  const key = p * 2 + layer;
  const hit = wornCache.get(key);
  if (hit) return hit;
  const out = new Uint8Array(64 * 32).fill(NONE);
  const paint = (faces: Face[], keep: (v: number) => boolean) => {
    faces.forEach(([x0, y0, w, h], fi) => {
      for (let v = 0; v < h; v++) {
        if (!keep(v)) continue;
        for (let u = 0; u < w; u++) {
          const g = motif(p, u, v, w, h, fi);
          if (g !== NONE) out[(y0 + v) * 64 + x0 + u] = g;
        }
      }
    });
  };
  if (layer === 1) {
    paint(HEAD, () => true);
    paint(BODY, () => true);
    paint(ARM, (v) => v < 8);
    paint(LEG, (v) => v >= 6);
  } else {
    paint(BODY, (v) => v >= 7);
    paint(LEG, (v) => v < 9);
  }
  wornCache.set(key, out);
  return out;
}
