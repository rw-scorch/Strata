export interface SelTarget {
  id: string;
  name: string;
  type: string;
  player: boolean;
  x: number; y: number; z: number;
  mode?: string;
  level?: number;
  alt?: string[];
}

type Range = { min: number; max: number };
type Sort = 'nearest' | 'furthest' | 'random' | 'arbitrary';

export interface Selector {
  base: 'a' | 'e' | 'p' | 'r' | 's';
  type: { v: string; not: boolean }[];
  name: { v: string; not: boolean }[];
  mode: { v: string; not: boolean }[];
  distance?: Range;
  level?: Range;
  limit?: number;
  sort?: Sort;
  x?: number; y?: number; z?: number;
  dx?: number; dy?: number; dz?: number;
}

const BASES = new Set(['a', 'e', 'p', 'r', 's']);
const MODES: Record<string, string> = { s: 'survival', c: 'creative', survival: 'survival', creative: 'creative', '0': 'survival', '1': 'creative' };

export function isSelector(tok: string | undefined): boolean {
  return !!tok && /^@[aeprs]([[{].*)?$/i.test(tok);
}

function range(v: string): Range | null {
  if (v.includes('..')) {
    const [a, b] = v.split('..');
    const min = a === '' ? -Infinity : Number(a), max = b === '' ? Infinity : Number(b);
    return Number.isNaN(min) || Number.isNaN(max) || min > max ? null : { min, max };
  }
  const n = Number(v);
  return v === '' || Number.isNaN(n) ? null : { min: n, max: n };
}

export function parseSelector(tok: string): Selector | { error: string } {
  const m = /^@([a-z])(?:([[{])(.*))?$/i.exec(tok);
  if (!m || !BASES.has(m[1].toLowerCase())) return { error: `Unknown selector ${tok.slice(0, 2)}. Use @a (all players), @e (all entities), @p (nearest player), @r (random player) or @s (yourself).` };
  const sel: Selector = { base: m[1].toLowerCase() as Selector['base'], type: [], name: [], mode: [] };
  if (m[2] === undefined) return sel;
  const close = m[2] === '[' ? ']' : '}';
  let body = m[3];
  if (!body.endsWith(close)) return { error: `The selector is missing its closing ${close}.` };
  body = body.slice(0, -1);
  for (const part of body.split(',')) {
    const p = part.trim();
    if (!p) continue;
    const eq = p.indexOf('=');
    if (eq < 1) return { error: `Selector filters look like key=value. "${p}" does not.` };
    const key = p.slice(0, eq).trim().toLowerCase();
    let v = p.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1');
    const not = v.startsWith('!');
    if (not) v = v.slice(1).trim();
    const num = () => { const n = Number(v); return v === '' || Number.isNaN(n) ? null : n; };
    switch (key) {
      case 'type': sel.type.push({ v: v.toLowerCase().replace(/^minecraft:/, '').replace(/ /g, '_'), not }); break;
      case 'name': sel.name.push({ v: v.toLowerCase(), not }); break;
      case 'gamemode': case 'm': {
        const g = MODES[v.toLowerCase()];
        if (!g) return { error: `Unknown gamemode "${v}". Use survival or creative.` };
        sel.mode.push({ v: g, not });
        break;
      }
      case 'distance': { const r = range(v); if (!r || r.max < 0) return { error: `The distance filter needs a number or a range like ..10, 5.. or 5..10.` }; sel.distance = r; break; }
      case 'r': { const n = num(); if (n === null || n < 0) return { error: 'The r filter needs a number.' }; sel.distance = { min: sel.distance?.min ?? -Infinity, max: n }; break; }
      case 'rm': { const n = num(); if (n === null || n < 0) return { error: 'The rm filter needs a number.' }; sel.distance = { min: n, max: sel.distance?.max ?? Infinity }; break; }
      case 'level': { const r = range(v); if (!r) return { error: 'The level filter needs a number or a range like 10.. or ..30.' }; sel.level = r; break; }
      case 'limit': case 'c': { const n = num(); if (n === null || n < 1 || !Number.isInteger(n)) return { error: 'The limit filter needs a whole number of 1 or more.' }; sel.limit = n; break; }
      case 'sort': { if (v !== 'nearest' && v !== 'furthest' && v !== 'random' && v !== 'arbitrary') return { error: 'The sort filter is nearest, furthest, random or arbitrary.' }; sel.sort = v; break; }
      case 'x': case 'y': case 'z': case 'dx': case 'dy': case 'dz': { const n = num(); if (n === null) return { error: `The ${key} filter needs a number.` }; sel[key] = n; break; }
      default: return { error: `Unknown selector filter "${key}". Filters: type, name, distance, gamemode, level, limit, sort, x, y, z, dx, dy, dz.` };
    }
  }
  return sel;
}

export function pickTargets(sel: Selector, self: SelTarget | null, pool: SelTarget[], rand: () => number = Math.random): SelTarget[] {
  if (sel.base === 's') return self ? [self] : [];
  const ox = sel.x ?? self?.x ?? 0, oy = sel.y ?? self?.y ?? 0, oz = sel.z ?? self?.z ?? 0;
  const dist = (o: SelTarget) => Math.hypot(o.x - ox, o.y - oy, o.z - oz);
  const box = sel.dx !== undefined || sel.dy !== undefined || sel.dz !== undefined;
  const span = (o: number, d: number | undefined, v: number) => { const a = Math.min(o, o + (d ?? 0)), b = Math.max(o, o + (d ?? 0)) + 1; return v >= a && v < b; };
  let out = pool.filter((o) => {
    if (sel.base !== 'e' && !o.player) return false;
    for (const f of sel.type) { const hit = o.type === f.v || !!o.alt?.includes(f.v); if (hit === f.not) return false; }
    for (const f of sel.name) { if ((o.name.toLowerCase() === f.v) === f.not) return false; }
    for (const f of sel.mode) { if (!o.player || (o.mode === f.v) === f.not) return false; }
    if (sel.level && (!o.player || (o.level ?? 0) < sel.level.min || (o.level ?? 0) > sel.level.max)) return false;
    if (sel.distance) { const d = dist(o); if (d < sel.distance.min || d > sel.distance.max) return false; }
    if (box && !(span(ox, sel.dx, o.x) && span(oy, sel.dy, o.y) && span(oz, sel.dz, o.z))) return false;
    return true;
  });
  const sort: Sort = sel.sort ?? (sel.base === 'p' ? 'nearest' : sel.base === 'r' ? 'random' : 'arbitrary');
  if (sort === 'nearest') out = out.map((o) => ({ o, d: dist(o) })).sort((a, b) => a.d - b.d).map((q) => q.o);
  else if (sort === 'furthest') out = out.map((o) => ({ o, d: dist(o) })).sort((a, b) => b.d - a.d).map((q) => q.o);
  else if (sort === 'random') { const src = out; out = []; while (src.length) out.push(src.splice(Math.min(src.length - 1, Math.floor(rand() * src.length)), 1)[0]); }
  const limit = sel.limit ?? (sel.base === 'p' || sel.base === 'r' ? 1 : Infinity);
  return limit < out.length ? out.slice(0, limit) : out;
}

export function splitCommand(raw: string): string[] {
  const words = raw.trim().replace(/^\//, '').split(/\s+/).filter((w) => w !== '');
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    let w = words[i];
    const open = /^@[a-z]([[{])/i.exec(w);
    if (open) {
      const close = open[1] === '[' ? ']' : '}';
      while (!w.endsWith(close) && i + 1 < words.length) w += words[++i];
    }
    out.push(w);
  }
  return out;
}
