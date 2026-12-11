export interface Lazy<T> { get(): Promise<T>; warm(): void }

export function lazy<T>(load: () => Promise<T>): Lazy<T> {
  let p: Promise<T> | null = null;
  const get = (): Promise<T> => {
    if (!p) { const q = load(); p = q; q.catch(() => { if (p === q) p = null; }); }
    return p;
  };
  return { get, warm: () => { get().catch(() => {}); } };
}
