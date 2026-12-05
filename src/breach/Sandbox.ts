import type { QuickJSContext, QuickJSHandle, QuickJSRuntime, QuickJSWASMModule } from 'quickjs-emscripten-core';
import PRELUDE from './prelude.js?raw';

export interface SandboxHost {
  block(x: number, y: number, z: number): string;
  ray(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): boolean;
}

export type SettingType = 'bool' | 'int' | 'float' | 'irange' | 'frange' | 'text' | 'choose' | 'multi' | 'key';
export interface SettingInfo { key: string; name: string; type: SettingType; value: unknown; min?: number; max?: number; choices?: string[]; suffix: string }
export interface ModInfo { name: string; cat: string; desc: string; on: boolean; tag: string | null; script: string; hidden: boolean; set: SettingInfo[] }
export type Cmd = (string | number | null)[];
export interface Reply { out: Cmd[]; draws: Cmd[]; mods?: ModInfo[]; hooks?: string[]; [k: string]: unknown }
export interface Failure { error: string; interrupted: boolean }

export const failed = (r: Reply | Failure): r is Failure => typeof (r as Failure).interrupted === 'boolean' && typeof (r as Failure).error === 'string';

let modP: Promise<QuickJSWASMModule> | null = null;

export function loadQuickJS(): Promise<QuickJSWASMModule> {
  modP ??= (async () => {
    const [core, variant] = await Promise.all([import('quickjs-emscripten-core'), import('@jitl/quickjs-singlefile-mjs-release-sync')]);
    return core.newQuickJSWASMModuleFromVariant(variant.default);
  })();
  return modP;
}

const MAX_REPLY = 2_000_000;

export class Sandbox {
  private rt: QuickJSRuntime;
  private vm: QuickJSContext;
  private fn: QuickJSHandle;
  private deadline = 0;
  private disposed = false;
  budgetMs = 25;

  static async create(host: SandboxHost, memoryMb = 32): Promise<Sandbox> {
    return new Sandbox(await loadQuickJS(), host, memoryMb);
  }

  constructor(mod: QuickJSWASMModule, private host: SandboxHost, memoryMb = 32) {
    this.rt = mod.newRuntime();
    this.rt.setMemoryLimit(memoryMb * 1024 * 1024);
    this.rt.setMaxStackSize(512 * 1024);
    this.rt.setInterruptHandler(() => performance.now() > this.deadline);
    this.vm = this.rt.newContext();
    const vm = this.vm;
    const h = vm.newFunction('__host', (opH, ...argH) => {
      const op = vm.typeof(opH) === 'string' ? vm.getString(opH) : '';
      const n = argH.slice(0, 6).map((a) => (vm.typeof(a) === 'number' ? vm.getNumber(a) : NaN));
      if (!n.every(Number.isFinite)) return vm.undefined;
      if (op === 'blk') return vm.newString(this.host.block(Math.floor(n[0]), Math.floor(n[1]), Math.floor(n[2])));
      if (op === 'ray') return vm.newNumber(this.host.ray(n[0], n[1], n[2], n[3], n[4], n[5]) ? 1 : 0);
      return vm.undefined;
    });
    vm.setProp(vm.global, '__host', h);
    h.dispose();
    this.deadline = performance.now() + 2000;
    const r = vm.evalCode(PRELUDE, 'breach-prelude.js');
    if (r.error) { const e = vm.dump(r.error); r.error.dispose(); throw new Error(`prelude failed: ${JSON.stringify(e)}`); }
    r.value.dispose();
    this.fn = vm.getProp(vm.global, '__d');
  }

  get alive(): boolean { return !this.disposed; }

  call(name: string, payload: unknown = {}, budgetMs = this.budgetMs): Reply | Failure {
    if (this.disposed) return { error: 'sandbox closed', interrupted: false };
    const vm = this.vm;
    const nameH = vm.newString(name), argH = vm.newString(JSON.stringify(payload));
    this.deadline = performance.now() + budgetMs;
    let out: Reply | Failure;
    try {
      const r = vm.callFunction(this.fn, vm.undefined, nameH, argH);
      if (r.error) {
        const e = vm.dump(r.error) as { name?: string; message?: string } | string;
        r.error.dispose();
        const msg = typeof e === 'string' ? e : `${e?.name ?? 'Error'}: ${e?.message ?? 'unknown'}`;
        out = { error: msg, interrupted: /interrupted|out of memory|stack overflow/i.test(msg) };
      } else {
        const s = vm.typeof(r.value) === 'string' ? vm.getString(r.value) : '';
        r.value.dispose();
        out = s && s.length < MAX_REPLY ? JSON.parse(s) as Reply : { out: [], draws: [] };
      }
      this.pump();
    } catch (e) {
      out = { error: (e as Error).message ?? String(e), interrupted: true };
    } finally {
      nameH.dispose(); argH.dispose();
    }
    return out;
  }

  private pump(): void {
    if (!this.rt.hasPendingJob()) return;
    const r = this.rt.executePendingJobs(64);
    if (r.error) r.error.dispose();
  }

  load(id: string, name: string, code: string, budgetMs = 400): { ok: boolean; error?: string; names?: string[]; reply?: Reply } {
    const begin = this.call('begin', { id });
    if (failed(begin)) return { ok: false, error: begin.error };
    const file = `${name.replace(/[^\w.-]/g, '_').slice(0, 40) || 'script'}${/\.js$/i.test(name) ? '' : '.js'}`;
    this.deadline = performance.now() + budgetMs;
    let error: string | undefined;
    try {
      const r = this.vm.evalCode(`(function(){${code}\n})();`, file);
      if (r.error) {
        const e = this.vm.dump(r.error) as { name?: string; message?: string; stack?: string } | string;
        r.error.dispose();
        if (typeof e === 'string') error = e;
        else { const line = /:(\d+)(?::\d+)?\)?\s*$/m.exec(e?.stack ?? ''); error = `${e?.name ?? 'Error'}: ${e?.message ?? 'unknown'}${line ? ` (line ${line[1]})` : ''}`; }
      } else r.value.dispose();
      this.pump();
    } catch (e) {
      error = (e as Error).message ?? String(e);
    }
    const end = this.call('end', { error: !!error });
    if (failed(end)) return { ok: false, error: error ?? end.error };
    return error ? { ok: false, error, reply: end } : { ok: true, names: (end.names as string[]) ?? [], reply: end };
  }

  culprit(): string {
    const r = this.call('cur', {}, 50);
    return failed(r) ? '' : String(r.cur ?? '');
  }

  memoryBytes(): number {
    try {
      const h = this.rt.computeMemoryUsage();
      const d = this.vm.dump(h) as { memory_used_size?: number };
      h.dispose();
      return d?.memory_used_size ?? 0;
    } catch { return 0; }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try { this.fn.dispose(); this.vm.dispose(); this.rt.dispose(); } catch { /* already gone */ }
  }
}
