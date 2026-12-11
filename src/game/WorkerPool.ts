import type { AtlasData } from '../resources/TextureAtlas';

const idle: Worker[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

export function chunkWorkerCount(): number {
  const hc = navigator.hardwareConcurrency ?? 4;
  return Math.max(2, hc > 8 ? Math.min(8, hc - 2) : Math.min(6, hc - 1));
}

function spawn(): Worker {
  return new Worker(new URL('../workers/ChunkWorker.ts', import.meta.url), { type: 'module' });
}

export function warmChunkWorkers(atlas: AtlasData | null, delay = 1500): void {
  if (typeof Worker === 'undefined') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    while (idle.length < chunkWorkerCount()) {
      const w = spawn();
      w.onerror = () => { const i = idle.indexOf(w); if (i >= 0) idle.splice(i, 1); };
      w.postMessage({ t: 'warm', atlas });
      idle.push(w);
    }
  }, delay);
}

export function takeChunkWorker(): Worker {
  if (timer) { clearTimeout(timer); timer = null; }
  const w = idle.pop() ?? spawn();
  w.onerror = null;
  return w;
}
