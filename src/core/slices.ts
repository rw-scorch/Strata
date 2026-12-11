export interface SliceClock { now(): number; pause(): Promise<void> }

let channel: MessageChannel | null = null;
const waiting: (() => void)[] = [];

export function pause(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (typeof MessageChannel === 'undefined') { setTimeout(resolve, 0); return; }
    if (!channel) {
      channel = new MessageChannel();
      channel.port1.onmessage = () => { waiting.shift()?.(); };
    }
    waiting.push(resolve);
    channel.port2.postMessage(0);
  });
}

const realClock: SliceClock = { now: () => performance.now(), pause };

export async function sliced<T>(steps: Generator<void, T, void>, budgetMs: number, clock: SliceClock = realClock, maxBudgetMs = budgetMs): Promise<T> {
  let start = clock.now(), budget = budgetMs;
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
    const t = clock.now();
    if (t - start >= budget) {
      await clock.pause();
      start = clock.now();
      budget = Math.min(maxBudgetMs, Math.max(budgetMs, start - t));
    }
  }
}

export function runAll<T>(steps: Generator<void, T, void>): T {
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}

export function latestOnly<A, T>(run: (arg: A) => Promise<T>): (arg: A) => Promise<T> {
  let busy = false;
  let next: { arg: A; promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } | null = null;
  const start = (arg: A): Promise<T> => {
    busy = true;
    let p: Promise<T>;
    try { p = run(arg); } catch (e) { p = Promise.reject(e); }
    const done = () => {
      const n = next;
      next = null;
      if (n) start(n.arg).then(n.resolve, n.reject);
      else busy = false;
    };
    p.then(done, done);
    return p;
  };
  return (arg: A): Promise<T> => {
    if (!busy) return start(arg);
    if (next) { next.arg = arg; return next.promise; }
    let resolve!: (v: T) => void, reject!: (e: unknown) => void;
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
    next = { arg, promise, resolve, reject };
    return promise;
  };
}
