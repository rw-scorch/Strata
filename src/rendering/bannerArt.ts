import { COLOR_RGB, COLORS, type DyeColor } from '../core/blocks';
const COLORS_INDEX = (c: DyeColor): number => COLORS.indexOf(c);
import { BANNER_PATTERNS, layerColor, layerPattern, SHERDS } from '../core/sim/raid';

const FW = 20, FH = 40;
const masks = new Map<string, Float32Array>();

function shape(key: string, u: number, v: number): number {
  const x = (u + 0.5) / FW, y = (v + 0.5) / FH, cx = u - 9.5, cy = v - 19.5;
  switch (key) {
    case 'base': return 1;
    case 'stripe_bottom': return v >= 27 ? 1 : 0;
    case 'stripe_top': return v < 13 ? 1 : 0;
    case 'stripe_left': return u < 7 ? 1 : 0;
    case 'stripe_right': return u >= 13 ? 1 : 0;
    case 'stripe_center': return u >= 7 && u < 13 ? 1 : 0;
    case 'stripe_middle': return v >= 16 && v < 24 ? 1 : 0;
    case 'stripe_downright': return Math.abs(x - y) < 0.16 ? 1 : 0;
    case 'stripe_downleft': return Math.abs(1 - x - y) < 0.16 ? 1 : 0;
    case 'small_stripes': return v < 38 && Math.floor(u / 2) % 2 === 1 ? 1 : 0;
    case 'cross': return Math.abs(x - y) < 0.12 || Math.abs(1 - x - y) < 0.12 ? 1 : 0;
    case 'straight_cross': return (u >= 8 && u < 12) || (v >= 18 && v < 22) ? 1 : 0;
    case 'triangle_bottom': return v >= 26 + Math.abs(cx) * 1.3 ? 1 : 0;
    case 'triangle_top': return v < 13 - Math.abs(cx) * 1.3 ? 1 : 0;
    case 'triangles_bottom': return v >= 34 + Math.abs((u % 5) - 2) * 1.5 ? 1 : 0;
    case 'triangles_top': return v < 6 - Math.abs((u % 5) - 2) * 1.5 ? 1 : 0;
    case 'diagonal_left': return y < 1 - x ? 1 : 0;
    case 'diagonal_right': return y < x ? 1 : 0;
    case 'diagonal_up_left': return y >= x ? 1 : 0;
    case 'diagonal_up_right': return y >= 1 - x ? 1 : 0;
    case 'half_vertical': return u < 10 ? 1 : 0;
    case 'half_vertical_right': return u >= 10 ? 1 : 0;
    case 'half_horizontal': return v < 20 ? 1 : 0;
    case 'half_horizontal_bottom': return v >= 20 ? 1 : 0;
    case 'square_bottom_left': return u < 7 && v >= 27 ? 1 : 0;
    case 'square_bottom_right': return u >= 13 && v >= 27 ? 1 : 0;
    case 'square_top_left': return u < 7 && v < 13 ? 1 : 0;
    case 'square_top_right': return u >= 13 && v < 13 ? 1 : 0;
    case 'circle': return cx * cx + cy * cy < 22 ? 1 : 0;
    case 'rhombus': return Math.abs(cx) / 7 + Math.abs(cy) / 13 < 1 ? 1 : 0;
    case 'border': return u < 1 || u >= 19 || v < 1 || v >= 39 ? 1 : 0;
    case 'gradient': return Math.max(0, 1 - y * 1.1);
    case 'gradient_up': return Math.max(0, y * 1.1 - 0.1);
    case 'flower': {
      const r = Math.hypot(cx, cy), a = Math.atan2(cy, cx);
      return r < 2 ? 0 : r < 4.2 + 2.2 * Math.abs(Math.cos(a * 4)) ? 1 : 0;
    }
    case 'skull': {
      const head = cx * cx / 30 + (cy + 3) * (cy + 3) / 26 < 1 && cy < 2;
      const eye = (Math.abs(cx + 2.5) < 1.4 || Math.abs(cx - 2.5) < 1.4) && Math.abs(cy + 3) < 1.4;
      const jaw = Math.abs(cx) < 3.5 && cy >= 2 && cy < 5 && u % 2 === 0;
      const bones = Math.abs(Math.abs(cx) - (cy - 6) * 0.8) < 1.1 && cy >= 6 && cy < 13;
      return (head && !eye) || jaw || bones ? 1 : 0;
    }
    case 'globe': {
      const r = Math.hypot(cx, cy);
      if (r > 7.5) return 0;
      const land = Math.sin(u * 0.9) + Math.cos(v * 0.7) > 0.6 || (Math.abs(cy) < 0.6);
      return r > 6.5 || land ? 1 : 0;
    }
  }
  return 0;
}

export function patternMask(key: string): Float32Array {
  let m = masks.get(key);
  if (!m) {
    m = new Float32Array(FW * FH);
    for (let v = 0; v < FH; v++) for (let u = 0; u < FW; u++) m[v * FW + u] = shape(key, u, v);
    masks.set(key, m);
  }
  return m;
}

const rgbOf = (c: DyeColor): [number, number, number] => { const n = COLOR_RGB[c]; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function poleCanvas(): HTMLCanvasElement {
  const c = canvas(64, 64), g = c.getContext('2d')!;
  g.fillStyle = '#7a5a34'; g.fillRect(44, 0, 8, 44); g.fillRect(0, 42, 44, 4);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 2; y < 44; y += 5) g.fillRect(44, y, 8, 1);
  for (let x = 3; x < 44; x += 7) g.fillRect(x, 42, 1, 4);
  return c;
}

export function bannerCanvas(base: DyeColor, layers: readonly number[], pack: Map<string, HTMLCanvasElement>): HTMLCanvasElement {
  const c = canvas(64, 64), g = c.getContext('2d')!;
  const packBase = pack.get('banner_pat_base');
  const stack: [string, DyeColor][] = [['base', base], ...layers.map((n): [string, DyeColor] => [layerPattern(n)?.key ?? 'base', layerColor(n)])];
  if (packBase) {
    const t = canvas(64, 64), tg = t.getContext('2d')!;
    for (const [key, col] of stack) {
      const m = pack.get(`banner_pat_${key}`);
      if (!m) continue;
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, 64, 64);
      tg.fillStyle = `#${COLOR_RGB[col].toString(16).padStart(6, '0')}`;
      tg.fillRect(0, 0, 64, 64);
      tg.globalCompositeOperation = 'multiply';
      tg.drawImage(m, 0, 0, 64, 64);
      tg.globalCompositeOperation = 'destination-in';
      tg.drawImage(m, 0, 0, 64, 64);
      g.drawImage(t, 0, 0);
    }
    return c;
  }
  const img = g.createImageData(64, 64), d = img.data;
  const put = (x: number, y: number, r: number, gg: number, b: number) => { const i = (y * 64 + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255; };
  const flag = new Float32Array(FW * FH * 3);
  for (const [key, col] of stack) {
    const m = patternMask(key), rgb = rgbOf(col);
    for (let i = 0; i < FW * FH; i++) { const a = m[i]; if (a <= 0) continue; for (let k = 0; k < 3; k++) flag[i * 3 + k] = flag[i * 3 + k] * (1 - a) + rgb[k] * a; }
  }
  for (let v = 0; v < FH; v++) for (let u = 0; u < FW; u++) {
    const i = (v * FW + u) * 3, sh = 0.9 + 0.1 * Math.sin(v * 0.4) - (u === 0 || u === FW - 1 ? 0.08 : 0);
    const r = flag[i] * sh, gg = flag[i + 1] * sh, b = flag[i + 2] * sh;
    put(1 + u, 1 + v, r, gg, b);
    put(22 + (FW - 1 - u), 1 + v, r * 0.92, gg * 0.92, b * 0.92);
    if (u === 0) { put(0, 1 + v, r * 0.8, gg * 0.8, b * 0.8); put(21, 1 + v, r * 0.8, gg * 0.8, b * 0.8); }
    if (v === 0) put(1 + u, 0, r * 0.85, gg * 0.85, b * 0.85);
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function bannerIcon(base: DyeColor, layers: readonly number[]): HTMLCanvasElement {
  const c = canvas(16, 16), g = c.getContext('2d')!, img = g.createImageData(16, 16), d = img.data;
  const stack: [string, DyeColor][] = [['base', base], ...layers.map((n): [string, DyeColor] => [layerPattern(n)?.key ?? 'base', layerColor(n)])];
  for (let y = 0; y < 14; y++) for (let x = 0; x < 7; x++) {
    let rgb = [0, 0, 0];
    for (const [key, col] of stack) { const a = patternMask(key)[Math.min(FH - 1, Math.floor((y + 0.5) * FH / 14)) * FW + Math.min(FW - 1, Math.floor((x + 0.5) * FW / 7))]; const cc = rgbOf(col); rgb = rgb.map((v, k) => v * (1 - a) + cc[k] * a); }
    const i = ((y + 1) * 16 + x + 5) * 4;
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
  }
  for (let y = 0; y < 16; y++) { const i = (y * 16 + 4) * 4; d[i] = 0x7a; d[i + 1] = 0x5a; d[i + 2] = 0x34; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
}

export const PATTERN_KEYS = ['base', ...BANNER_PATTERNS.map((p) => p.key)];

export const SHERD_ART: Record<string, string[]> = {
  angler: ['..............', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '.....#.#......', '......#.......', '..............', '...##.....##..', '..####...####.', '.######.#####.', '..####...####.', '...##.....##..', '..............'],
  archer: ['..............', '.....#........', '....#.#.......', '...#...#......', '..#.....#.....', '..#..########.', '..#.....#.#...', '..#..........#', '...#...#......', '....#.#.......', '.....#........', '..............', '..............', '..............', '..............', '..............'],
  arms_up: ['..............', '..#.......#...', '..#.......#...', '..#..###..#...', '...#.###.#....', '....#####.....', '.....###......', '.....###......', '.....###......', '....#...#.....', '....#...#.....', '....#...#.....', '...##...##....', '..............', '..............', '..............'],
  blade: ['..............', '......#.......', '.....###......', '.....###......', '.....###......', '.....###......', '.....###......', '.....###......', '.....###......', '...#######....', '......#.......', '......#.......', '.....###......', '..............', '..............', '..............'],
  brewer: ['..............', '.....###......', '......#.......', '......#.......', '.....###......', '....#####.....', '...#######....', '...##.#.##....', '...#######....', '...#######....', '....#####.....', '.....###......', '..............', '..............', '..............', '..............'],
  explorer: ['..............', '..##########..', '..#........#..', '..#.##..#..#..', '..#..#.###.#..', '..#..##..#.#..', '..#...#....#..', '..#.###.##.#..', '..#..#..#..#..', '..#........#..', '..##########..', '..............', '..............', '..............', '..............', '..............'],
  miner: ['..............', '...#######....', '..##.....##...', '.##.......##..', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '......#.......', '..............', '..............', '..............', '..............'],
  mourner: ['..............', '....######....', '...########...', '...#.####.#...', '...########...', '...###..###...', '....######....', '..##########..', '.##.######.##.', '.#..######..#.', '....##..##....', '....##..##....', '..............', '..............', '..............', '..............'],
  plenty: ['..............', '..##########..', '..#.#.#.#..#..', '..##########..', '..#........#..', '..#.######.#..', '..#.#....#.#..', '..#.######.#..', '..#........#..', '..##########..', '..............', '..............', '..............', '..............', '..............', '..............'],
  prize: ['..............', '......#.......', '.....###......', '....#####.....', '...###.###....', '..###...###...', '...###.###....', '....#####.....', '.....###......', '......#.......', '..............', '..............', '..............', '..............', '..............', '..............'],
  shelter: ['..............', '......##......', '.....####.....', '....######....', '...########...', '......##......', '......##......', '......##......', '......##......', '....######....', '..............', '..............', '..............', '..............', '..............', '..............'],
  skull: ['..............', '....######....', '...########...', '..##########..', '..##..##..##..', '..##..##..##..', '..##########..', '...###..###...', '....######....', '....#.##.#....', '..............', '..............', '..............', '..............', '..............', '..............'],
  snort: ['..............', '..............', '...#......#...', '...##....##...', '...########...', '..##.####.##..', '..##########..', '..###....###..', '...##.##.##...', '....######....', '.....#..#.....', '..............', '..............', '..............', '..............', '..............'],
  burn: ['..............', '......#.......', '.....##.......', '.....###......', '....####..#...', '...######.##..', '...#######.#..', '..##########..', '..###.##.###..', '..##..##..##..', '..###....###..', '...########...', '....######....', '..............', '..............', '..............'],
  danger: ['..............', '......##......', '.....####.....', '.....#..#.....', '....##..##....', '....#.##.#....', '...##.##.##...', '...#..##..#...', '..##..##..##..', '..#........#..', '.##...##...##.', '.############.', '..............', '..............', '..............', '..............'],
  flow: ['..............', '....######....', '...#......#...', '..#..####..#..', '..#.#....#.#..', '..#.#.##.#.#..', '..#.#..#.#.#..', '..#..##..#.#..', '...#.....#.#..', '....#####..#..', '..........#...', '....######....', '..............', '..............', '..............', '..............'],
  friend: ['..............', '...##....##...', '...##....##...', '..............', '..####..####..', '.#.##.##.##.#.', '.#.##....##.#.', '...##....##...', '...#.#..#.#...', '...#.#..#.#...', '..##.##.##.##.', '..............', '..............', '..............', '..............', '..............'],
  guster: ['..............', '...#####......', '..#.....#.....', '.#..#.#..#....', '.#.......#.##.', '.#..###..#....', '.#.......#.###', '..#.....#.....', '...#####...##.', '..............', '..............', '..............', '..............', '..............', '..............', '..............'],
  heart: ['..............', '..............', '..###....###..', '.#####..#####.', '.############.', '.############.', '..##########..', '...########...', '....######....', '.....####.....', '......##......', '..............', '..............', '..............', '..............', '..............'],
  heartbreak: ['..............', '..............', '..###....###..', '.#####..#####.', '.#####.######.', '.######.#####.', '..####.#####..', '...###.####...', '....###.##....', '.....##.#.....', '......#.......', '..............', '..............', '..............', '..............', '..............'],
  howl: ['..............', '.......#......', '......##......', '.....###.#....', '....######....', '...#######....', '..####.##.....', '.####.........', '..###.........', '...####.......', '....#####.....', '.....######...', '..............', '..............', '..............', '..............'],
  scrape: ['..............', '......###.....', '.....#####....', '....######....', '...#######....', '....####.#....', '.....##..#....', '.........#....', '.........#....', '.........#....', '.........#....', '.........#....', '..............', '..............', '..............', '..............'],
  sheaf: ['..............', '..#..#..#..#..', '..##.##.##.#..', '...#.#..#.#...', '...##.#.#.#...', '....#.#.##....', '....######....', '.....####.....', '....######....', '....#.##.#....', '...#..##..#...', '..#...##...#..', '..............', '..............', '..............', '..............'],
};

export function potCanvas(kind: 'base' | 'side' | string): HTMLCanvasElement {
  const brick: [number, number, number] = [0x9a, 0x5a, 0x3e], dark: [number, number, number] = [0x6a, 0x38, 0x24], line: [number, number, number] = [0x45, 0x25, 0x18];
  const sz = kind === 'base' ? 32 : 16, c = canvas(sz, sz), g = c.getContext('2d')!, img = g.createImageData(sz, sz), d = img.data;
  const put = (x: number, y: number, rgb: [number, number, number], f = 1) => { const i = (y * sz + x) * 4; d[i] = rgb[0] * f; d[i + 1] = rgb[1] * f; d[i + 2] = rgb[2] * f; d[i + 3] = 255; };
  let s = sz * 7 + kind.length * 31;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) put(x, y, brick, 0.9 + rnd() * 0.15);
  if (kind === 'base') {
    for (let x = 0; x < 32; x++) put(x, 11, dark);
    for (let y = 2; y < 6; y++) for (let x = 10; x < 14; x++) put(x, y, line);
    for (let y = 2; y < 6; y++) for (let x = 18; x < 22; x++) put(x, y, line);
  } else {
    for (let x = 1; x < 15; x++) { put(x, 0, dark, 1.1); put(x, 15, dark, 1.1); }
    const art = SHERD_ART[kind];
    if (art) art.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') put(x + 1, y + 1, line); });
  }
  g.putImageData(img, 0, 0);
  return c;
}

export const SHERD_KEYS: readonly string[] = SHERDS;

const previewCache = new Map<string, string>();
export function flagPreview(base: DyeColor, layers: readonly number[], w = 20, h = 40): HTMLCanvasElement {
  const c = canvas(w, h), g = c.getContext('2d')!, img = g.createImageData(w, h), d = img.data;
  const stack: [string, DyeColor][] = [['base', base], ...layers.map((n): [string, DyeColor] => [layerPattern(n)?.key ?? 'base', layerColor(n)])];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let rgb = [0, 0, 0];
    const mi = Math.min(FH - 1, Math.floor((y + 0.5) * FH / h)) * FW + Math.min(FW - 1, Math.floor((x + 0.5) * FW / w));
    for (const [key, col] of stack) { const a = patternMask(key)[mi]; if (a <= 0) continue; const cc = rgbOf(col); rgb = rgb.map((v, k) => v * (1 - a) + cc[k] * a); }
    const i = (y * w + x) * 4;
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
export function patternPreview(key: string, base: DyeColor, dye: DyeColor): string {
  const k = `${key}|${base}|${dye}`;
  let u = previewCache.get(k);
  if (!u) {
    const idx = BANNER_PATTERNS.findIndex((p) => p.key === key) + 1;
    u = flagPreview(base, [(idx << 4) | COLORS_INDEX(dye)], 10, 20).toDataURL();
    previewCache.set(k, u);
  }
  return u;
}
