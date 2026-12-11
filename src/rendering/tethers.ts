import * as THREE from 'three';

export const TETHER_SEGS = 24;

export function ribbonGeometry(c0: number, c1: number): THREE.BufferGeometry {
  const n = TETHER_SEGS + 1, g = new THREE.BufferGeometry();
  const col: number[] = [], idx: number[] = [];
  const rgb = (c: number) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
    const c = rgb(i % 2 ? c1 : c0);
    col.push(...c, ...c);
    if (i < n - 1) { const b = (r * n + i) * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 4 * 3), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 4 * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 4 * 2), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

export function shapeRibbon(g: THREE.BufferGeometry, ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, width: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, n = TETHER_SEGS + 1, w = width / 2;
  const dx = bx - ax, dz = bz - az, hl = Math.hypot(dx, dz) || 1, sx = -dz / hl, sz = dx / hl;
  for (let i = 0; i < n; i++) {
    const t = i / TETHER_SEGS, x = ax + dx * t, y = ay + (by - ay) * t - sag * 4 * t * (1 - t), z = az + dz * t;
    pos.setXYZ(i * 2, x - sx * w, y, z - sz * w); pos.setXYZ(i * 2 + 1, x + sx * w, y, z + sz * w);
    pos.setXYZ((n + i) * 2, x, y - w, z); pos.setXYZ((n + i) * 2 + 1, x, y + w, z);
  }
  pos.needsUpdate = true;
  g.computeBoundingSphere();
}

function canvas(w: number, h: number, draw: (set: (x: number, y: number, c: number) => void) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw((x, y, c) => { ctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`; ctx.fillRect(x, y, 1, 1); });
  return cv;
}

export function hookCanvas(): HTMLCanvasElement {
  const rows = ['........', '...aa...', '..abba..', '..abba..', '...cc...', '...dd...', '..d..d..', '...dd...'];
  const pal: Record<string, number> = { a: 0x8a1a1a, b: 0xd83a30, c: 0xe8e8e8, d: 0x7a7a84 };
  return canvas(8, 8, (set) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) set(x, y, pal[ch]); })));
}

export function knotCanvas(): HTMLCanvasElement {
  return canvas(32, 32, (set) => {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 24; x++) {
      const band = (x + y) % 4 < 2;
      set(x, y, y < 6 && (x < 6 || x >= 12) ? (band ? 0x8a643a : 0x6a4a28) : band ? 0x9a7448 : 0x5a3c20);
    }
  });
}
