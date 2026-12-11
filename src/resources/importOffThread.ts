import type { ImportedPack } from './ResourcePackImporter';

export type Importer = (name: string, data: Uint8Array) => Promise<ImportedPack>;
export type SmartImporter = Importer & { last(): 'worker' | 'direct' | null };

export function offThread(make: () => Worker, direct: Importer): SmartImporter {
  let last: 'worker' | 'direct' | null = null;
  const run = (name: string, data: Uint8Array): Promise<ImportedPack> => new Promise<ImportedPack>((resolve, reject) => {
    const fallback = () => { last = 'direct'; direct(name, data).then(resolve, reject); };
    let w: Worker;
    try { w = make(); } catch { fallback(); return; }
    let done = false;
    const end = () => { done = true; try { w.terminate(); } catch { /* gone already */ } };
    w.onmessage = (e: MessageEvent) => {
      if (done) return;
      const m = e.data as { ok: boolean; res?: ImportedPack; error?: string };
      end();
      last = 'worker';
      if (m.ok && m.res) resolve(m.res); else reject(new Error(m.error || 'The pack could not be imported.'));
    };
    w.onerror = () => { if (done) return; end(); fallback(); };
    try { w.postMessage({ name, data }); } catch { if (!done) { end(); fallback(); } }
  });
  return Object.assign(run, { last: () => last });
}
