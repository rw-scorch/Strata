import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const src = 'src/rendering/wasm/light.c';
const out = join(mkdtempSync(join(tmpdir(), 'strata-wasm-')), 'light.wasm');
const exports = ['region_ptr', 'sky_ptr', 'blk_ptr', 'queue_ptr', 'opaque_ptr', 'filter_ptr', 'emit_ptr', 'emitter_ptr', 'stage_ptr', 'cfg_ptr', 'region_begin', 'region_chunk', 'region_end', 'region_dirty', 'compute_light', 'dims', 'faces_ptr', 'flags_ptr', 'face_masks', 'list_ptr', 'face_list', 'special_list'];
execFileSync('clang', ['--target=wasm32', '-O3', '-mbulk-memory', '-nostdlib', '-Wl,--no-entry', '-Wl,-z,stack-size=65536', ...exports.map((e) => `-Wl,--export=${e}`), '-o', out, src], { stdio: 'inherit' });
const b64 = readFileSync(out).toString('base64');
writeFileSync('src/rendering/wasm/lightWasm.ts', `export const LIGHT_WASM = '${b64}';\n`);
console.log('light.wasm', readFileSync(out).length, 'bytes');
