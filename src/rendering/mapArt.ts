import * as THREE from 'three';
import { mapRGB, type MapMark } from '../core/maps';
import type { ClientMap } from '../game/Session';

const RES = 4;

function sprite(draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  draw(c.getContext('2d')!);
  return c;
}

function arrow(fill: string, edge: string): HTMLCanvasElement {
  const rows = ['...##...', '...##...', '..#ff#..', '..#ff#..', '.#ffff#.', '.#ffff#.', '#ff##ff#', '##....##'];
  return sprite((g) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.') return; g.fillStyle = ch === '#' ? edge : fill; g.fillRect(x, y, 1, 1); })));
}

function pix(rows: string[], pal: Record<string, string>): HTMLCanvasElement {
  return sprite((g) => rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = pal[ch]; if (!c) return; g.fillStyle = c; g.fillRect(x, y, 1, 1); })));
}
const HOUSE = ['...aa...', '..abba..', '.abbbba.', 'aaaaaaaa', '.cccccc.', '.cddcdc.', '.cddccc.', '.cccccc.'];
const PYRAMID = ['........', '...aa...', '..abba..', '..abba..', '.abbbba.', '.abccba.', 'abbccbba', 'aaaaaaaa'];
const BANNER = ['.aaaaaa.', '.abbbba.', '.abbbba.', '.abbbba.', '.abbbba.', '.abbbba.', '.ab..ba.', '.a....a.'];
const DYES: Record<string, string> = { white: '#f9fffe', orange: '#f9801d', magenta: '#c74ebd', light_blue: '#3ab3da', yellow: '#fed83d', lime: '#80c71f', pink: '#f38baa', gray: '#474f52', light_gray: '#9d9d97', cyan: '#169c9c', purple: '#8932b8', blue: '#3c44aa', brown: '#835432', green: '#5e7c16', red: '#b02e26', black: '#1d1d21' };
const house = (roof: string, wall: string) => () => pix(HOUSE, { a: '#2a2018', b: roof, c: wall, d: '#3a2a1a' });
const DECO_DEFAULTS: Record<string, () => HTMLCanvasElement> = {
  plains_village: house('#9a6a3a', '#c8b48a'), desert_village: house('#d8c48a', '#e8d8a8'), savanna_village: house('#b8642a', '#c8a070'),
  snowy_village: house('#f0f4f8', '#8a6a44'), taiga_village: house('#5a3e22', '#7a5a3a'),
  desert_pyramid: () => pix(PYRAMID, { a: '#6a5434', b: '#e0cc90', c: '#b88a4a' }),
  jungle_temple: () => pix(PYRAMID, { a: '#2a3a22', b: '#7a8a6a', c: '#4a7a3a' }),
  ocean_monument: () => pix(['........', '...aa...', '..abba..', '.abccba.', 'abbccbba', 'abbbbbba', 'abbbbbba', 'aaaaaaaa'], { a: '#1c3c3a', b: '#5aa898', c: '#c8f0e8' }),
  trial_chambers: () => pix(['aaaaaaaa', 'abbbbbba', 'ab.cc.ba', 'abccccba', 'abccccba', 'ab.cc.ba', 'abbbbbba', 'aaaaaaaa'], { a: '#4a2a18', b: '#c06a3a', c: '#6ac8b8' }),
  swamp_hut: () => pix(['...aa...', '..abba..', '.abbbba.', 'aaaaaaaa', '.cccccc.', '.cdccdc.', '.a....a.', '.a....a.'], { a: '#2a2018', b: '#4a5a2a', c: '#5a4430', d: '#1a1410' }),
  woodland_mansion: () => pix(['.a....a.', 'abaaaaba', 'abbbbbba', 'cccccccc', 'cdcddcdc', 'cccccccc', 'cdcddcdc', 'cccccccc'], { a: '#1e140c', b: '#3a2818', c: '#5a3e24', d: '#d8c890' }),
  ancient_city: () => pix(['........', '.a....a.', '.ab..ba.', 'abbbbbba', 'ab.cc.ba', 'ab.cc.ba', 'abbbbbba', 'aaaaaaaa'], { a: '#101820', b: '#3a4650', c: '#3ae0e0' }),
  mineshaft: () => pix(['aaaaaaaa', 'abbbbbba', 'ab....ba', 'ab....ba', 'ab.cc.ba', 'ab.cc.ba', 'ab....ba', 'ab....ba'], { a: '#3a2a18', b: '#7a5a34', c: '#9a9a9a' }),
  abandoned_camp: () => pix(['........', '...a....', '..aba...', '..abba..', '.abbbba.', '.abccbba', 'abbccbba', 'aaaaaaaa'], { a: '#5a4a3a', b: '#e8e4dc', c: '#3a2a1a' }),
  warm_ocean_ruins: () => pix(['........', '.aaaaaa.', '.abbbba.', '.ab..ba.', '.ab..ba.', '.ab..ba.', 'aab..baa', '........'], { a: '#8a6a3a', b: '#e0c890' }),
  red_x: () => pix(['aa....aa', 'aaa..aaa', '.aaaaaa.', '..aaaa..', '..aaaa..', '.aaaaaa.', 'aaa..aaa', 'aa....aa'], { a: '#c02020' }),
  target_x: () => pix(['a......a', '.a....a.', '..a..a..', '...aa...', '...aa...', '..a..a..', '.a....a.', 'a......a'], { a: '#ffffff' }),
  target_point: () => pix(['........', '...aa...', '..abba..', '.abbbba.', '.abbbba.', '..abba..', '...aa...', '........'], { a: '#3a1010', b: '#e04040' }),
  red_marker: () => arrow('#e04040', '#3a1010'),
  blue_marker: () => arrow('#4060e0', '#10183a'),
  ...Object.fromEntries(Object.entries(DYES).map(([c, hex]) => [`${c}_banner`, () => pix(BANNER, { a: '#2a2018', b: hex })])),
};

export function defaultMapBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  let seed = 4242;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const edge = x < 3 || y < 3 || x > 60 || y > 60, k = (edge ? 0.78 : 1) * (0.92 + rnd() * 0.1);
    g.fillStyle = `rgb(${(222 * k) | 0},${(206 * k) | 0},${(160 * k) | 0})`;
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

export class MapTextures {
  source: (id: number) => ClientMap | null = () => null;
  private cache = new Map<number, { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; ver: number; sig: string }>();
  private marks = new Map<string, HTMLCanvasElement>();
  private bg: THREE.CanvasTexture | null = null;
  private bgCanvas: HTMLCanvasElement = defaultMapBackground();

  setSprites(get: (key: string) => HTMLCanvasElement | undefined): void {
    this.marks.clear();
    const def: Record<string, () => HTMLCanvasElement> = {
      player: () => arrow('#ffffff', '#3a3a3a'),
      frame: () => arrow('#40d040', '#1a4a1a'),
      player_off_map: () => sprite((g) => { g.fillStyle = '#3a3a3a'; g.fillRect(2, 2, 4, 4); g.fillStyle = '#ffffff'; g.fillRect(3, 3, 2, 2); }),
      player_off_limits: () => sprite((g) => { g.fillStyle = '#ffffff'; g.fillRect(3, 3, 2, 2); }),
    };
    for (const k of Object.keys(def)) this.marks.set(k, get(`map_${k}`) ?? def[k]());
    for (const [k, f] of Object.entries(DECO_DEFAULTS)) this.marks.set(k, get(`map_${k}`) ?? f());
    this.bgCanvas = get('map_background') ?? defaultMapBackground();
    if (this.bg) { this.bg.image = this.bgCanvas; this.bg.needsUpdate = true; }
    for (const e of this.cache.values()) e.sig = '';
  }

  background(): THREE.Texture {
    if (!this.bg) { this.bg = new THREE.CanvasTexture(this.bgCanvas); this.bg.magFilter = THREE.NearestFilter; this.bg.minFilter = THREE.NearestFilter; this.bg.generateMipmaps = false; this.bg.colorSpace = THREE.NoColorSpace; }
    return this.bg;
  }

  texture(id: number): THREE.Texture {
    let e = this.cache.get(id);
    if (!e) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128 * RES;
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.NoColorSpace;
      e = { canvas, tex, ver: -1, sig: '' };
      this.cache.set(id, e);
      this.refresh(id);
    }
    return e.tex;
  }

  update(): void { for (const id of this.cache.keys()) this.refresh(id); }

  private refresh(id: number): void {
    const e = this.cache.get(id);
    const m = this.source(id);
    if (!e || !m) return;
    const sig = m.marks.map((k) => `${k.t}${k.x},${k.z},${k.r}`).join(';');
    if (m.ver === e.ver && sig === e.sig) return;
    e.ver = m.ver; e.sig = sig;
    this.draw(e.canvas, m.data.c, m.marks);
    e.tex.needsUpdate = true;
  }

  private draw(c: HTMLCanvasElement, colors: Uint8Array, marks: MapMark[]): void {
    const g = c.getContext('2d')!;
    const img = g.createImageData(128, 128);
    for (let i = 0; i < 16384; i++) {
      const rgb = mapRGB(colors[i]), k = i * 4;
      if (rgb === null) continue;
      img.data[k] = rgb >> 16; img.data[k + 1] = (rgb >> 8) & 255; img.data[k + 2] = rgb & 255; img.data[k + 3] = 255;
    }
    const small = document.createElement('canvas');
    small.width = small.height = 128;
    small.getContext('2d')!.putImageData(img, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(small, 0, 0, c.width, c.height);
    for (const k of marks) {
      const s = this.marks.get(k.t);
      if (!s) continue;
      g.save();
      g.translate((64 + k.x / 2) * RES, (64 + k.z / 2) * RES);
      g.rotate(k.r * Math.PI / 8);
      g.drawImage(s, -4 * RES, -4 * RES, 8 * RES, 8 * RES);
      g.restore();
      if (k.n) {
        g.save();
        g.font = `${3 * RES}px monospace`;
        const w = Math.min(g.measureText(k.n).width, 60 * RES), cx = (64 + k.x / 2) * RES, cy = (64 + k.z / 2 + 4) * RES;
        const x0 = Math.max(0, Math.min(c.width - w - 2 * RES, cx - w / 2 - RES));
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(x0, cy, w + 2 * RES, 4 * RES);
        g.fillStyle = '#ffffff';
        g.textBaseline = 'top';
        g.fillText(k.n, x0 + RES, cy + RES / 2, w);
        g.restore();
      }
    }
  }
}
