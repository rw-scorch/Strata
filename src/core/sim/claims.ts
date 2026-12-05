export interface ClaimPerson { id: string; name: string }
export interface ClaimOwner extends ClaimPerson { trust: ClaimPerson[] }

export type ClaimResult = 'ok' | 'mine' | 'taken';

export const ckey = (cx: number, cz: number): string => `${cx},${cz}`;

const PUBLIC_USE = /(^|_)(door|trapdoor|fence_gate|button|crafting_table|workbench|enchanting_table|smithing_table|stonecutter|loom|cartography_table|grindstone|ender_chest|bell)$/;

export function isPublicUse(key: string): boolean { return PUBLIC_USE.test(key); }

const SAFE_ID = /^[A-Za-z0-9:_-]{1,80}$/;

export class ClaimBook {
  private chunks = new Map<string, string>();
  private owners = new Map<string, ClaimOwner>();
  private counts = new Map<string, number>();
  dirty = false;

  get size(): number { return this.chunks.size; }

  ownerAt(x: number, z: number): ClaimOwner | null { return this.ownerOfChunk(Math.floor(x / 16), Math.floor(z / 16)); }

  ownerOfChunk(cx: number, cz: number): ClaimOwner | null {
    const id = this.chunks.get(ckey(cx, cz));
    return id ? this.owners.get(id) ?? null : null;
  }

  allows(pid: string, x: number, z: number): boolean {
    const o = this.ownerAt(x, z);
    return !o || o.id === pid || o.trust.some((t) => t.id === pid);
  }

  sameOwner(ax: number, az: number, bx: number, bz: number): boolean {
    const b = this.ownerAt(bx, bz);
    return !b || b === this.ownerAt(ax, az);
  }

  countOf(pid: string): number { return this.counts.get(pid) ?? 0; }

  claim(p: ClaimPerson, cx: number, cz: number): ClaimResult {
    const k = ckey(cx, cz), cur = this.chunks.get(k);
    if (cur === p.id) return 'mine';
    if (cur) return 'taken';
    const o = this.owners.get(p.id) ?? { id: p.id, name: p.name, trust: [] };
    o.name = p.name;
    this.owners.set(p.id, o);
    this.chunks.set(k, p.id);
    this.counts.set(p.id, this.countOf(p.id) + 1);
    this.dirty = true;
    return 'ok';
  }

  unclaim(cx: number, cz: number): string | null {
    const k = ckey(cx, cz), id = this.chunks.get(k);
    if (!id) return null;
    this.chunks.delete(k);
    const n = this.countOf(id) - 1;
    if (n > 0) this.counts.set(id, n); else this.counts.delete(id);
    this.dirty = true;
    return id;
  }

  unclaimAll(pid: string): number {
    let n = 0;
    for (const [k, id] of [...this.chunks]) if (id === pid) { this.chunks.delete(k); n++; }
    this.counts.delete(pid);
    if (n) this.dirty = true;
    return n;
  }

  chunksOf(pid: string): [number, number][] {
    const out: [number, number][] = [];
    for (const [k, id] of this.chunks) if (id === pid) { const [a, b] = k.split(',').map(Number); out.push([a, b]); }
    return out;
  }

  owner(pid: string): ClaimOwner | undefined { return this.owners.get(pid); }

  trust(owner: ClaimPerson, who: ClaimPerson): boolean {
    const o = this.owners.get(owner.id) ?? { id: owner.id, name: owner.name, trust: [] };
    this.owners.set(owner.id, o);
    if (o.trust.some((t) => t.id === who.id) || who.id === owner.id) return false;
    if (o.trust.length >= 64) return false;
    o.trust.push({ id: who.id, name: who.name });
    this.dirty = true;
    return true;
  }

  untrust(ownerId: string, name: string): ClaimPerson | null {
    const o = this.owners.get(ownerId);
    if (!o) return null;
    const i = o.trust.findIndex((t) => t.name.toLowerCase() === name.toLowerCase() || t.id === name);
    if (i < 0) return null;
    const [gone] = o.trust.splice(i, 1);
    this.dirty = true;
    return gone;
  }

  save(): { v: 1; o: [string, string, [string, string][]][]; c: [number, number, number][] } {
    const used = new Set(this.chunks.values());
    const ids = [...this.owners.keys()].filter((id) => used.has(id) || (this.owners.get(id)!.trust.length > 0));
    const idx = new Map(ids.map((id, i) => [id, i]));
    const o = ids.map((id) => { const w = this.owners.get(id)!; return [w.id, w.name, w.trust.map((t) => [t.id, t.name] as [string, string])] as [string, string, [string, string][]]; });
    const c: [number, number, number][] = [];
    for (const [k, id] of this.chunks) { const [a, b] = k.split(',').map(Number); c.push([a, b, idx.get(id)!]); }
    return { v: 1, o, c };
  }

  load(raw: unknown): void {
    this.chunks.clear(); this.owners.clear(); this.counts.clear();
    const r = raw as { o?: unknown; c?: unknown } | null;
    if (!r || !Array.isArray(r.o) || !Array.isArray(r.c)) return;
    const ids: string[] = [];
    for (const e of r.o.slice(0, 20000)) {
      if (!Array.isArray(e) || typeof e[0] !== 'string' || !SAFE_ID.test(e[0])) { ids.push(''); continue; }
      const trust = Array.isArray(e[2]) ? (e[2] as unknown[]).filter((t): t is [string, string] => Array.isArray(t) && typeof t[0] === 'string' && SAFE_ID.test(t[0])).slice(0, 64).map(([id, name]) => ({ id, name: String(name ?? '').slice(0, 32) })) : [];
      this.owners.set(e[0], { id: e[0], name: String(e[1] ?? '').slice(0, 32), trust });
      ids.push(e[0]);
    }
    for (const e of r.c.slice(0, 200000)) {
      if (!Array.isArray(e) || !Number.isInteger(e[0]) || !Number.isInteger(e[1]) || !Number.isInteger(e[2])) continue;
      const id = ids[e[2]];
      if (!id) continue;
      this.chunks.set(ckey(e[0], e[1]), id);
      this.counts.set(id, this.countOf(id) + 1);
    }
    this.dirty = false;
  }
}
