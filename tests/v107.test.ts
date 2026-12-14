import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadPackImages, wantedImage } from '../src/resources/packLoad';
import { buildMips } from '../src/resources/mips';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const src = (p: string) => readFileSync(p, 'utf8');

describe('loading a stored resource pack at start', () => {
  const keys = ['p1|__icon', 'p1|__name', 'p1|__zip', 'p1|font/ascii.png', 'p1|sounds/dig/stone1.ogg', 'p1|textures/block/dirt.png', 'p1|textures/block/stone.png', 'p1|textures/item/apple.png'];

  it('wants every stored file except the icon, the name, the zip and the sounds', () => {
    expect(keys.map((k) => k.slice(3)).filter(wantedImage)).toEqual(['font/ascii.png', 'textures/block/dirt.png', 'textures/block/stone.png', 'textures/item/apple.png']);
    expect(wantedImage('__other.png')).toBe(true);
    expect(wantedImage('soundsx.png')).toBe(true);
  });

  it('reads the files in a few large requests instead of one request per file, and never reads the zip', async () => {
    const asked: string[][] = [];
    const getMany = async (ks: string[]) => { asked.push(ks); return ks.map((k) => new TextEncoder().encode(k)); };
    const many = Array.from({ length: 10 }, (_, i) => `p1|textures/block/t${i}.png`);
    const out = await loadPackImages('p1', [...keys, ...many], getMany, async (b) => new TextDecoder().decode(b), 4);
    expect(asked.length).toBe(4);
    expect(asked.every((a) => a.length <= 4)).toBe(true);
    expect(asked.flat().some((k) => /__zip|__icon|__name|sounds\//.test(k))).toBe(false);
    expect(out.length).toBe(14);
  });

  it('keeps the files in stored order even when they finish decoding out of order', async () => {
    const getMany = async (ks: string[]) => ks.map((k) => new TextEncoder().encode(k));
    const decode = (b: Uint8Array) => new Promise<string>((res) => { const s = new TextDecoder().decode(b); setTimeout(() => res(s), s.includes('dirt') ? 12 : s.includes('stone') ? 6 : 1); });
    const out = await loadPackImages('p1', keys, getMany, decode, 64);
    expect(out.map(([p]) => p)).toEqual(['font/ascii.png', 'textures/block/dirt.png', 'textures/block/stone.png', 'textures/item/apple.png']);
    expect(out[1][1]).toBe('p1|textures/block/dirt.png');
  });

  it('decodes a batch at once, never more than one batch at a time', async () => {
    let live = 0, peak = 0;
    const getMany = async (ks: string[]) => ks.map((k) => new TextEncoder().encode(k));
    const decode = async (b: Uint8Array) => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 2)); live--; return b.length; };
    const many = Array.from({ length: 20 }, (_, i) => `p1|textures/block/t${String(i).padStart(2, '0')}.png`);
    await loadPackImages('p1', many, getMany, decode, 8);
    expect(peak).toBe(8);
  });

  it('skips a file that is missing or cannot be decoded, and keeps the rest', async () => {
    const getMany = async (ks: string[]) => ks.map((k) => (k.includes('stone') ? undefined : new TextEncoder().encode(k)));
    const decode = async (b: Uint8Array) => { const s = new TextDecoder().decode(b); if (s.includes('dirt')) throw new Error('bad png'); return s; };
    const out = await loadPackImages('p1', keys, getMany, decode, 64);
    expect(out.map(([p]) => p)).toEqual(['font/ascii.png', 'textures/item/apple.png']);
  });

  it('is what the pack manager uses', () => {
    const m = src('src/resources/ResourcePackManager.ts');
    expect(m).toMatch(/loadPackImages\(id, keys, /);
    expect(m).not.toMatch(/out\.files\.set\(path, await decodeImage\(bytes\)\)/);
  });
});

class FakeImageData { width: number; height: number; data: Uint8ClampedArray; constructor(w: number, h: number) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } }
(globalThis as unknown as { ImageData: unknown }).ImageData ??= FakeImageData;

function oldBuildMips(base: ImageData, tileSize: number, levels: number): ImageData[] {
  const out = [base];
  const tilesX = base.width / tileSize, tilesY = base.height / tileSize;
  const binary = new Uint8Array(tilesX * tilesY);
  for (let ty = 0; ty < tilesY; ty++) for (let tx = 0; tx < tilesX; tx++) {
    let holes = false, partial = false;
    for (let y = 0; y < tileSize && !partial; y++) for (let x = 0; x < tileSize; x++) {
      const a = base.data[((ty * tileSize + y) * base.width + tx * tileSize + x) * 4 + 3];
      if (a === 0) holes = true; else if (a < 250) { partial = true; break; }
    }
    binary[ty * tilesX + tx] = holes && !partial ? 1 : 0;
  }
  let prev = base, ts = tileSize;
  for (let l = 1; l < levels; l++) {
    const w = Math.max(1, prev.width >> 1), h = Math.max(1, prev.height >> 1);
    const next = new ImageData(w, h);
    const s = prev.data, d = next.data, pw = prev.width;
    ts >>= 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let k = 0; k < 4; k++) {
        const i = (((y * 2 + (k >> 1)) * pw) + x * 2 + (k & 1)) * 4;
        const al = s[i + 3];
        if (al) { r += s[i] * al; g += s[i + 1] * al; b += s[i + 2] * al; n += al; }
        a += al;
      }
      const o = (y * w + x) * 4;
      if (n) { d[o] = r / n; d[o + 1] = g / n; d[o + 2] = b / n; }
      const cut = binary[Math.floor(y / Math.max(1, ts)) * tilesX + Math.floor(x / Math.max(1, ts))];
      d[o + 3] = cut ? (a / 4 >= 96 ? 255 : 0) : a / 4;
    }
    out.push(next);
    prev = next;
  }
  return out;
}

describe('mip levels of the texture atlas', () => {
  function image(w: number, h: number, tile: number, seed: number): ImageData {
    const im = new ImageData(w, h); let s = seed >>> 0;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    for (let ty = 0; ty < h / tile; ty++) for (let tx = 0; tx < w / tile; tx++) {
      const kind = Math.floor(rnd() * 5);
      for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) {
        const o = ((ty * tile + y) * w + tx * tile + x) * 4;
        im.data[o] = rnd() * 256; im.data[o + 1] = rnd() * 256; im.data[o + 2] = rnd() * 256;
        im.data[o + 3] = kind === 0 ? 255 : kind === 1 ? (rnd() < 0.4 ? 0 : 255) : kind === 2 ? rnd() * 256 : kind === 3 ? (rnd() < 0.5 ? 0 : 250 + rnd() * 6) : 0;
      }
    }
    return im;
  }
  const same = (a: ImageData[], b: ImageData[]) => {
    expect(a.length).toBe(b.length);
    for (let l = 0; l < a.length; l++) {
      expect([a[l].width, a[l].height]).toEqual([b[l].width, b[l].height]);
      let diff = -1;
      for (let i = 0; i < a[l].data.length; i++) if (a[l].data[i] !== b[l].data[i]) { diff = i; break; }
      expect(diff, `level ${l}`).toBe(-1);
    }
  };

  it('are exactly what they were before, byte for byte, on atlases of every tile size', () => {
    for (const [w, h, tile, levels] of [[64, 48, 16, 5], [128, 96, 32, 6], [256, 64, 64, 7], [32, 32, 8, 4], [16, 16, 16, 5], [64, 64, 64, 7], [96, 32, 32, 6], [48, 80, 16, 5]] as const) {
      for (let seed = 1; seed <= 6; seed++) same(buildMips(image(w, h, tile, seed * 7919 + w), tile, levels), oldBuildMips(image(w, h, tile, seed * 7919 + w), tile, levels));
    }
  });

  it('are the same for odd shapes too: more levels than the size allows, one tile, a strip', () => {
    for (const [w, h, tile, levels] of [[16, 16, 16, 8], [4, 4, 4, 6], [2, 2, 2, 3], [16, 64, 16, 5], [64, 16, 16, 5], [8, 8, 2, 4]] as const) {
      same(buildMips(image(w, h, tile, 99 + w + h), tile, levels), oldBuildMips(image(w, h, tile, 99 + w + h), tile, levels));
    }
  });

  it('still come from the atlas file under the old name', () => {
    expect(src('src/resources/TextureAtlas.ts')).toMatch(/export \{ buildMips \} from '\.\/mips'/);
  });
});

describe('v107 release', () => {
  it('is version 1.7.0 or later with nothing that makes players update together or packs rebuild', () => {
    expect(GAME_VERSION.localeCompare('1.7.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(53);
  });
});
