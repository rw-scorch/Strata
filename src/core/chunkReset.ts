import { chunkKey, decodeRLE } from './chunk';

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

/** Largest backup file the admin console will send for a restore. */
export const RESTORE_MAX_BYTES = 16 * 1024 * 1024;
const RESTORE_MAX_BE = 20000;

export interface RestoreChunk { k: string; cx: number; cz: number; lv: number | null; d: Uint8Array | null }
export interface RestorePlan { area: ResetArea; at: number; code: string; chunks: RestoreChunk[]; be: [string, Record<string, unknown>][] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Checks a backup file from the reset tool and turns it into the chunks and block entities to write back. Returns an error message when it cannot be used. */
export function readResetBackup(raw: unknown, code: string, maxLevel: number): RestorePlan | string {
  if (!isObj(raw) || !Array.isArray(raw.chunkData)) return 'That file is not a chunk backup from the reset tool.';
  const from = typeof raw.code === 'string' ? raw.code.toUpperCase() : '';
  if (from !== code.toUpperCase()) return `This backup is from another world (${from || 'unknown'}), not ${code.toUpperCase()}.`;
  const cx = Number(raw.cx), cz = Number(raw.cz), r = Number(raw.r);
  if (!Number.isInteger(cx) || !Number.isInteger(cz)) return 'The backup does not say which chunks it holds.';
  if (!Number.isInteger(r) || r < 0 || r > RESET_MAX_RADIUS) return `The backup radius must be 0 to ${RESET_MAX_RADIUS}.`;
  const area: ResetArea = { cx, cz, r };
  const want = new Set(areaKeys(area));
  const chunks: RestoreChunk[] = [];
  const seen = new Set<string>();
  for (const c of raw.chunkData) {
    if (!isObj(c) || typeof c.k !== 'string') return 'The backup has a chunk entry without a position.';
    if (!want.has(c.k)) return `Chunk ${c.k} is not part of the backed up area.`;
    if (seen.has(c.k)) return `Chunk ${c.k} appears twice in the backup.`;
    seen.add(c.k);
    const [x, z] = c.k.split(',').map(Number);
    let lv: number | null = null;
    if (c.lv !== null && c.lv !== undefined) {
      if (!Number.isInteger(c.lv) || (c.lv as number) < 1 || (c.lv as number) > maxLevel) return `Chunk ${c.k} has a generator level this version does not know.`;
      lv = c.lv as number;
    }
    let d: Uint8Array | null = null;
    if (c.d !== null && c.d !== undefined) {
      if (typeof c.d !== 'string') return `Chunk ${c.k} is damaged in the backup.`;
      try {
        d = base64ToBytes(c.d);
        if (d.length % 2) throw new Error('odd');
        decodeRLE(new Uint16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)));
      } catch { return `Chunk ${c.k} is damaged in the backup.`; }
    }
    chunks.push({ k: c.k, cx: x, cz: z, lv, d });
  }
  if (seen.size !== want.size) return `The backup is missing ${want.size - seen.size} chunk${want.size - seen.size === 1 ? '' : 's'}.`;
  const be: [string, Record<string, unknown>][] = [];
  const list = raw.be === undefined ? [] : raw.be;
  if (!Array.isArray(list) || list.length > RESTORE_MAX_BE) return 'The backup has an unreadable list of chests and other block entities.';
  for (const row of list) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || !/^-?\d{1,8},-?\d{1,4},-?\d{1,8}$/.test(row[0])) return 'The backup has a block entity without a position.';
    const [bx, , bz] = row[0].split(',').map(Number);
    if (!inResetArea(area, bx, bz)) return `Block entity at ${row[0]} is outside the backed up chunks.`;
    if (!isObj(row[1]) || typeof row[1].type !== 'string') return `Block entity at ${row[0]} has no type.`;
    be.push([row[0], row[1]]);
  }
  const at = Number(raw.at);
  return { area, at: Number.isFinite(at) ? at : 0, code: from, chunks, be };
}
