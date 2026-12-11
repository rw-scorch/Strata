import { isValidRoomCode, normalizeRoomCode, MODE_TITLES } from '../core/constants';
import type { RoomInfo } from '../core/protocol';

export type PackPref = 'enabled' | 'disabled';
export interface ServerEntry { name: string; address: string; pack?: PackPref }
export type ParsedAddress = { code: string } | { error: 'bad' | 'minecraft' | 'elsewhere' };
interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }

const KEY = 'strata.servers';
export const MAX_SERVERS = 64;

export function parseServerAddress(raw: string, origin: string): ParsedAddress {
  const a = raw.trim();
  if (!a) return { error: 'bad' };
  const host = (() => { try { return new URL(origin).host.toLowerCase(); } catch { return ''; } })();
  const link = a.match(/^(?:https?:\/\/)?([^/\s]+)\/join\/([A-Za-z0-9]+)\/?$/i);
  if (link) {
    if (link[1].toLowerCase() !== host) return { error: 'elsewhere' };
    const c = normalizeRoomCode(link[2]);
    return isValidRoomCode(c) ? { code: c } : { error: 'bad' };
  }
  if (/[.:]/.test(a)) return { error: 'minecraft' };
  const c = normalizeRoomCode(a);
  return c.length === a.replace(/[-\s]/g, '').length && isValidRoomCode(c) ? { code: c } : { error: 'bad' };
}

export const ADDRESS_ERRORS: Record<'bad' | 'minecraft' | 'elsewhere', string> = {
  bad: 'Enter an 8 character room code or a join link for this server.',
  minecraft: 'Strata runs in your browser, which cannot open a connection to a Minecraft server address. Enter a Strata room code instead.',
  elsewhere: 'That join link is for a different website. Only worlds on this server can be joined here.',
};

export function pingBars(ms: number): number {
  return ms < 150 ? 5 : ms < 300 ? 4 : ms < 600 ? 3 : ms < 1000 ? 2 : 1;
}

const clean = (e: unknown): ServerEntry | null => {
  if (!e || typeof e !== 'object') return null;
  const o = e as Record<string, unknown>;
  if (typeof o.address !== 'string') return null;
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.slice(0, 32) : 'Strata World';
  return { name, address: o.address.slice(0, 200), ...(o.pack === 'disabled' ? { pack: 'disabled' as const } : {}) };
};

export function loadServers(ls: Store): ServerEntry[] | null {
  try {
    const raw = ls.getItem(KEY);
    if (raw === null) return null;
    const j = JSON.parse(raw) as unknown;
    return Array.isArray(j) ? j.map(clean).filter((x): x is ServerEntry => !!x).slice(0, MAX_SERVERS) : [];
  } catch { return []; }
}

export function saveServers(ls: Store, list: ServerEntry[]): void {
  try { ls.setItem(KEY, JSON.stringify(list.map(clean).filter(Boolean).slice(0, MAX_SERVERS))); } catch { /* storage blocked */ }
}

export function seedServers(hosted: { code: string; name: string }[], recent: { code: string; name: string }[]): ServerEntry[] {
  const out: ServerEntry[] = [];
  for (const r of [...hosted, ...recent]) if (!out.some((s) => s.address === r.code)) out.push({ name: r.name.slice(0, 32) || r.code, address: r.code });
  return out.slice(0, MAX_SERVERS);
}

export function serverPackPref(ls: Store, code: string): PackPref {
  const s = loadServers(ls)?.find((x) => normalizeRoomCode(x.address.replace(/.*\/join\//i, '')) === code);
  return s?.pack ?? 'enabled';
}

export function statusLine(info: RoomInfo): string {
  if (!info.exists) return "Can't connect to server";
  const mode = MODE_TITLES[info.mode ?? 'survival']?.sub ?? 'Survival';
  return `${mode}, ${info.difficulty ?? 'normal'}${info.ownerName ? `, by ${info.ownerName}` : ''}`;
}
