import { getSettings } from '../storage/Settings';

const KEYS = [
  ...'WTNQRDFSPHJLOEGUKB'.split('').map((c) => `Key${c}`),
  ...'123456789'.split('').map((d) => `Digit${d}`),
  'Tab', 'F5',
];

type KeyboardLock = { lock?: (codes?: string[]) => Promise<void>; unlock?: () => void };
const keyboard = (): KeyboardLock | undefined => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;

let ours = false;
let leaving = false;
let inWorld = false;

export function keysLockable(): boolean { return typeof keyboard()?.lock === 'function'; }

export function guardKeys(): void {
  if (typeof document === 'undefined' || getSettings().pcFullscreen === false) return;
  const lock = () => { void keyboard()?.lock?.(KEYS).catch(() => { /* not allowed here */ }); };
  if (document.fullscreenElement) { lock(); return; }
  try {
    const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    void p?.then(() => { ours = true; lock(); }, () => { /* no gesture or not supported */ });
  } catch { /* not supported */ }
}

export function releaseKeys(): void {
  keyboard()?.unlock?.();
  if (ours && document.fullscreenElement) void document.exitFullscreen().catch(() => { /* already out */ });
  ours = false;
}

export function setInWorld(v: boolean): void { inWorld = v; if (v) leaving = false; }

export function allowLeave(): void { leaving = true; }

export function installLeaveGuard(): void {
  window.addEventListener('beforeunload', (e) => {
    if (!inWorld || leaving || getSettings().confirmClose === false) return;
    e.preventDefault();
    e.returnValue = '';
  });
}
