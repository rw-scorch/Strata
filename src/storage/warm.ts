export const WARM_MAX_MS = 120000;

export interface WarmSource<R> {
  load(id: string): Promise<R>;
  chunkKeys(id: string): Promise<Set<string>>;
  genKeys(id: string): Promise<Map<string, number>>;
}

export interface Warm<R> { id: string; at: number; rec: Promise<R>; keys: Promise<Set<string>>; gen: Promise<Map<string, number>> }

export function warmer<R>(src: WarmSource<R>, clock: () => number = () => Date.now()) {
  let cur: Warm<R> | null = null;
  return {
    start(id: string | null): void {
      if (!id) { cur = null; return; }
      if (cur?.id === id && clock() - cur.at <= WARM_MAX_MS) return;
      const rec = src.load(id), keys = src.chunkKeys(id), gen = src.genKeys(id);
      rec.catch(() => {}); keys.catch(() => {}); gen.catch(() => {});
      cur = { id, at: clock(), rec, keys, gen };
    },
    take(id: string): Warm<R> | null {
      const w = cur;
      cur = null;
      return w && w.id === id && clock() - w.at <= WARM_MAX_MS ? w : null;
    },
  };
}
