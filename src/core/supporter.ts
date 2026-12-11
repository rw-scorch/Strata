import { DAY } from './hosting';

export const SUPPORTER_CENTS = 500;
export const SUPPORTER_SHARD_MULT = 10;
export const SUPPORTER_WELCOME_SHARDS = 1150;
export const HOST_SLOT_STALE = 30 * DAY;
export const SELECTOR_COOLDOWN_TICKS = 20 * 60;

export function shardsEarned(base: number, supporter: boolean): number {
  const n = Math.max(0, Math.floor(base));
  return supporter ? n * SUPPORTER_SHARD_MULT : n;
}

export function welcomeSession(pid: string): string {
  return `welcome:${pid}`;
}

export interface HostSlot { room: string; at: number }

export function claimHostSlot(cur: HostSlot | null, room: string, now: number): { ok: boolean; slot: HostSlot } {
  if (!cur || cur.room === room || now - cur.at > HOST_SLOT_STALE) return { ok: true, slot: { room, at: now } };
  return { ok: false, slot: cur };
}
