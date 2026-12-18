import { chunkKey } from './chunk';

/** Largest radius the admin console may reset: 5 x 5 chunks. */
export const RESET_MAX_RADIUS = 2;

export interface ResetArea { cx: number; cz: number; r: number }

export function resetArea(x: number, z: number, r: number): ResetArea | null {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isInteger(r) || r < 0 || r > RESET_MAX_RADIUS) return null;
  return { cx: Math.floor(x) >> 4, cz: Math.floor(z) >> 4, r };
}

export function areaKeys(a: ResetArea): string[] {
  const out: string[] = [];
  for (let cz = a.cz - a.r; cz <= a.cz + a.r; cz++) for (let cx = a.cx - a.r; cx <= a.cx + a.r; cx++) out.push(chunkKey(cx, cz));
  return out;
}

export function inResetArea(a: ResetArea, x: number, z: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  return Math.abs((Math.floor(x) >> 4) - a.cx) <= a.r && Math.abs((Math.floor(z) >> 4) - a.cz) <= a.r;
}

/** Drops a saved position and respawn point that sit inside the area, so the player rejoins at a spawn outside it. */
export function clearSavedSpot(d: Record<string, unknown>, a: ResetArea): boolean {
  let changed = false;
  if (typeof d.x === 'number' && typeof d.z === 'number' && inResetArea(a, d.x, d.z)) { delete d.x; delete d.y; delete d.z; changed = true; }
  const sp = d.spawn as { x?: unknown; z?: unknown } | undefined;
  if (sp && typeof sp.x === 'number' && typeof sp.z === 'number' && inResetArea(a, sp.x, sp.z)) { delete d.spawn; changed = true; }
  return changed;
}

export function bytesToBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
