import { unzlibSync } from 'fflate';

export interface RawImage { w: number; h: number; ch: number; data: Uint8Array }

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

export function decodePNG(buf: Uint8Array): RawImage {
  for (let i = 0; i < 8; i++) if (buf[i] !== SIG[i]) throw new Error('not a PNG');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  const idat: Uint8Array[] = [];
  let total = 0;
  while (p < buf.length) {
    const len = dv.getUint32(p), name = String.fromCharCode(buf[p + 4], buf[p + 5], buf[p + 6], buf[p + 7]);
    const body = buf.subarray(p + 8, p + 8 + len);
    if (name === 'IHDR') { w = dv.getUint32(p + 8); h = dv.getUint32(p + 12); depth = buf[p + 16]; type = buf[p + 17]; interlace = buf[p + 20]; }
    else if (name === 'IDAT') { idat.push(body); total += len; }
    else if (name === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || interlace) throw new Error('unsupported PNG');
  const ch = type === 6 ? 4 : 3;
  const z = new Uint8Array(total);
  let o = 0;
  for (const c of idat) { z.set(c, o); o += c.length; }
  const raw = unzlibSync(z);
  const stride = w * ch, out = new Uint8Array(h * stride);
  let rp = 0;
  for (let y = 0; y < h; y++) {
    const f = raw[rp++], row = y * stride, prev = row - stride;
    for (let x = 0; x < stride; x++) {
      const v = raw[rp++];
      const a = x >= ch ? out[row + x - ch] : 0, b = y ? out[prev + x] : 0, c = x >= ch && y ? out[prev + x - ch] : 0;
      let r: number;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      out[row + x] = r & 255;
    }
  }
  return { w, h, ch, data: out };
}
