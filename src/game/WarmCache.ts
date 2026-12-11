import { encodeRLE, decodeRLE, type BlockArray } from '../core/chunk';
import { warmOrder } from '../core/sim/rtpPool';
import type { GenBlockEntity } from '../core/worldgen/WorldGenerator';

interface Entry { spec: string; rle: Uint16Array; len: number; entities: GenBlockEntity[] }
const nk = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);

export class WarmCache {
  private held = new Map<number, Entry>();
  private asked = new Set<number>();
  private cx = 0;
  private cz = 0;
  private r = -1;
  private old: [number, number, number] | null = null;

  get size(): number { return this.held.size; }
  get active(): boolean { return this.r >= 0; }

  private inside(cx: number, cz: number): boolean {
    if (this.r >= 0 && Math.abs(cx - this.cx) <= this.r && Math.abs(cz - this.cz) <= this.r) return true;
    const o = this.old;
    return !!o && Math.abs(cx - o[0]) <= o[2] && Math.abs(cz - o[1]) <= o[2];
  }

  target(cx: number, cz: number, r: number): void {
    if (cx === this.cx && cz === this.cz && r === this.r) return;
    this.old = this.r >= 0 ? [this.cx, this.cz, this.r] : null;
    this.cx = cx; this.cz = cz; this.r = r;
    for (const k of [...this.held.keys()]) { const x = Math.floor(k / 65536) - 32768, z = (k % 65536) - 32768; if (!this.inside(x, z)) this.held.delete(k); }
    this.asked.clear();
  }

  drop(cx: number, cz: number): void { this.held.delete(nk(cx, cz)); this.asked.delete(nk(cx, cz)); }

  clear(): void { this.held.clear(); this.asked.clear(); this.r = -1; this.old = null; }

  next(): [number, number] | null {
    if (this.r < 0) return null;
    for (const [dx, dz] of warmOrder(this.r)) {
      const cx = this.cx + dx, cz = this.cz + dz, k = nk(cx, cz);
      if (this.held.has(k) || this.asked.has(k)) continue;
      this.asked.add(k);
      return [cx, cz];
    }
    return null;
  }

  failed(cx: number, cz: number): void { this.asked.delete(nk(cx, cz)); }

  put(cx: number, cz: number, spec: string, blocks: BlockArray, entities: GenBlockEntity[]): void {
    if (!this.inside(cx, cz)) return;
    this.held.set(nk(cx, cz), { spec, rle: encodeRLE(blocks), len: blocks.length, entities });
  }

  take(cx: number, cz: number, spec: string): { blocks: BlockArray; entities: GenBlockEntity[] } | null {
    const k = nk(cx, cz), e = this.held.get(k);
    if (!e || e.spec !== spec) return null;
    this.held.delete(k);
    return { blocks: decodeRLE(e.rle, e.len), entities: e.entities };
  }
}
