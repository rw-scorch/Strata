import { LEGACY_HEIGHT, TALL_HEIGHT, WORLD_HEIGHT } from '../constants';

export const GEN_LEVEL = 48;
export const FORTRESS2_LEVEL = 47;
export const BASTION2_LEVEL = 48;
export const STRONGHOLD4_LEVEL = 45;
export const MONUMENT2_LEVEL = 46;
export const RUIN_LEVEL = 42;
export const TRAIL_LEVEL = 43;
export const MANSION_LEVEL = 44;
export const KARST2_LEVEL = 41;
export const BOARDWALK_LEVEL = 40;
export const SEABED_LEVEL = 40;
export const CAMP_LEVEL = 38;
export const STATUE_LEVEL = 39;
export const FROST_LEVEL = 37;
export const PALE_LEVEL = 36;
export const ECHO_LEVEL = 35;
export const RAID_LEVEL = 34;
export const WILD_LEVEL = 33;
export const TIDE_LEVEL = 32;
export const DUSK_LEVEL = 31;
export const FLORA_LEVEL = 30;
export const KARST_LEVEL = 29;
export const RELIEF_LEVEL = 28;
export const PLAN_LEVEL = RELIEF_LEVEL - 1;
export const SPRING2_LEVEL = 27;
export const WATERSHED_LEVEL = 25;
export const BRIDGE2_LEVEL = 26;
export const DETAIL_LEVEL = 22;
export const CLIMATE_LEVEL = 23;
export const ERA_LEVEL = 24;
export const TALL_LEVEL = 20;
export const STRUCT3_LEVEL = 20;
export const ORDER_LEVEL = 21;
export const ORE_LEVEL = 21;
export const SKY_LEVEL = 21;
export const GH = { top: LEGACY_HEIGHT };
export function topFor(level: number): number { return level >= SKY_LEVEL ? WORLD_HEIGHT : level >= TALL_LEVEL ? TALL_HEIGHT : LEGACY_HEIGHT; }
export const SULFUR_LEVEL = 19;
export const DAPPLED_LEVEL = 18;
export const DEEP_LEVEL = 17;
export const DEEPSLATE_TOP = 24;
export const DEEPSLATE_SOLID = 16;
export const STRUCT_LEVEL = 16;
export const NETHER_DEPTH_LEVEL = 15;
export const LANDFORM_LEVEL = 9;
export const RIVER_LEVEL = 10;
export const BIOME_LEVEL = 11;
export const BIOME2_LEVEL = 12;
export const CAVE_LEVEL = 13;
export const LEGACY_LEVEL = 2;
export const LEGACY_RADIUS = 10;
const CELL = 8;

export class GenRegistry {
  private recorded = new Map<string, number>();
  private peeked = new Map<string, number>();
  private cells = new Map<string, [number, number][]>();
  readonly points: [number, number][] = [];

  constructor(
    readonly base: number,
    points: [number, number][] = [],
    saved?: Record<string, string>,
    private lookup?: (k: string) => number | undefined,
    private onRecord?: (k: string, level: number) => void,
  ) {
    const seen = new Set<string>();
    for (const [cx, cz] of points) {
      const qx = Math.floor(cx / 2), qz = Math.floor(cz / 2), qk = `${qx},${qz}`;
      if (seen.has(qk)) continue;
      seen.add(qk);
      this.points.push([cx, cz]);
      const ck = `${Math.floor(cx / CELL)},${Math.floor(cz / CELL)}`;
      let a = this.cells.get(ck);
      if (!a) this.cells.set(ck, (a = []));
      a.push([cx, cz]);
    }
    if (saved) for (const [lv, list] of Object.entries(saved)) {
      const n = Number(lv);
      if (!Number.isInteger(n) || n < 1 || n > GEN_LEVEL) continue;
      for (const k of list.split(';')) if (k) this.recorded.set(k, n);
    }
  }

  defaultLevel(cx: number, cz: number): number {
    if (!this.points.length) return GEN_LEVEL;
    const r = Math.ceil(LEGACY_RADIUS / CELL);
    const qx = Math.floor(cx / CELL), qz = Math.floor(cz / CELL);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const a = this.cells.get(`${qx + dx},${qz + dz}`);
      if (!a) continue;
      for (const [px, pz] of a) if (Math.max(Math.abs(px - cx), Math.abs(pz - cz)) <= LEGACY_RADIUS) return LEGACY_LEVEL;
    }
    return GEN_LEVEL;
  }

  level(cx: number, cz: number, record = true): number {
    const k = `${cx},${cz}`;
    let v = this.recorded.get(k);
    if (v !== undefined) return v;
    if (!record) {
      v = this.peeked.get(k);
      if (v !== undefined) return v;
    }
    v = this.lookup?.(k);
    if (v === undefined) {
      v = this.defaultLevel(cx, cz);
      if (!record) {
        if (this.peeked.size > 20000) this.peeked.clear();
        this.peeked.set(k, v);
        return v;
      }
      this.onRecord?.(k, v);
    }
    this.peeked.delete(k);
    this.recorded.set(k, v);
    return v;
  }

  oldMask(cx: number, cz: number): Uint8Array | null {
    let m: Uint8Array | null = null;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      if (!dx && !dz) continue;
      const lv = this.level(cx + dx, cz + dz, false);
      if (lv < GEN_LEVEL) (m ??= new Uint8Array(49))[(dz + 3) * 7 + dx + 3] = Math.max(1, lv);
    }
    return m;
  }

  set(cx: number, cz: number, level: number): void {
    const k = `${cx},${cz}`;
    this.peeked.delete(k);
    this.recorded.set(k, level);
    this.onRecord?.(k, level);
  }

  quiet(cx: number, cz: number, level: number | null): void {
    const k = `${cx},${cz}`;
    this.peeked.delete(k);
    if (level === null) this.recorded.delete(k);
    else this.recorded.set(k, level);
  }

  keys(): IterableIterator<string> { return this.recorded.keys(); }

  encode(): Record<string, string> {
    const out: Record<string, string[]> = {};
    for (const [k, v] of this.recorded) (out[v] ??= []).push(k);
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join(';')]));
  }
}
