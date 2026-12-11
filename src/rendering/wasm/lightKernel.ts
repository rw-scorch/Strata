import { LIGHT_WASM } from './lightWasm';
import { OPAQUE, LIGHT_FILTER, LIGHT_EMIT, CB, CAMPFIRE_LIT, ANCHOR_LIGHT } from '../../core/blocks';

export interface LightKernel {
  region: Uint32Array; sky: Uint8Array; blk: Uint8Array; queue: Int32Array;
  stage16: Uint16Array; stage32: Uint32Array; faces: Uint8Array; list: Int32Array;
  sync(emitter: Uint8Array, flags: Uint8Array): void;
  faceMasks(top: number): void;
  faceList(d: number, y0: number, y1: number): number;
  specialList(y0: number, y1: number): number;
  begin(top: number): void;
  chunk(slot: number, top: number, wide: number, clearTo: number): void;
  end(): number;
  dirty(): number;
  light(maxY: number): void;
}

type Raw = Record<string, (...a: number[]) => number> & { memory: WebAssembly.Memory };

export function loadLightKernel(r: number, h: number): LightKernel | null {
  try {
    if (typeof WebAssembly === 'undefined' || typeof document !== 'undefined') return null;
    if ((globalThis as { STRATA_NO_WASM?: boolean }).STRATA_NO_WASM) return null;
    const bin = atob(LIGHT_WASM);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const x = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports as unknown as Raw;
    if (x.dims() !== r * 65536 + h) return null;
    const buf = x.memory.buffer, vol = r * r * h, u8 = new Uint8Array(buf);
    const cfg = new Int32Array(buf, x.cfg_ptr(), 16);
    cfg[0] = CB.RESPAWN_ANCHOR; cfg[1] = CB.CAMPFIRE; cfg[2] = CB.SOUL_CAMPFIRE; cfg[3] = CAMPFIRE_LIT;
    for (let i = 0; i < 5; i++) cfg[4 + i] = ANCHOR_LIGHT[i];
    const pO = x.opaque_ptr(), pF = x.filter_ptr(), pE = x.emit_ptr(), pM = x.emitter_ptr(), pS = x.stage_ptr(), pG = x.flags_ptr();
    return {
      region: new Uint32Array(buf, x.region_ptr(), vol), sky: new Uint8Array(buf, x.sky_ptr(), vol), blk: new Uint8Array(buf, x.blk_ptr(), vol), queue: new Int32Array(buf, x.queue_ptr(), vol),
      stage16: new Uint16Array(buf, pS, 256 * h), stage32: new Uint32Array(buf, pS, 256 * h),
      faces: new Uint8Array(buf, x.faces_ptr(), 256 * h),
      sync: (emitter, flags) => { u8.set(OPAQUE, pO); u8.set(LIGHT_FILTER, pF); u8.set(LIGHT_EMIT, pE); u8.set(emitter, pM); u8.set(flags, pG); },
      faceMasks: x.face_masks, faceList: x.face_list, specialList: x.special_list, list: new Int32Array(buf, x.list_ptr(), 256 * h),
      begin: x.region_begin, chunk: x.region_chunk, end: x.region_end, dirty: x.region_dirty, light: x.compute_light,
    };
  } catch {
    return null;
  }
}
