import type { WorldMeta } from '../storage/WorldStorage';

const MODE: Record<string, string> = { survival: 'Survival Mode', creative: 'Creative Mode' };

function stamp(ms: number): string {
  const d = new Date(ms), h = d.getHours(), two = (n: number) => String(n).padStart(2, '0');
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}, ${h % 12 || 12}:${two(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`;
}

export function worldLines(w: WorldMeta, version: string): [string, string, string] {
  const shape = w.earth ? `Terra 1:${w.earth.scale}, ` : w.realistic ? 'Truescale, ' : w.continuum ? 'Continuum, ' : w.arena ? 'Game world, ' : '';
  return [w.name, `${w.id} (${stamp(w.lastPlayed)})`, `${MODE[w.mode] ?? 'Survival Mode'}, ${shape}Version: ${version}`];
}

export function filterWorlds(list: WorldMeta[], query: string): WorldMeta[] {
  const q = query.trim().toLowerCase();
  return list.filter((w) => !q || w.name.toLowerCase().includes(q)).sort((a, b) => b.lastPlayed - a.lastPlayed);
}
