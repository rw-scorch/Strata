import { describe, it, expect } from 'vitest';
import { planStronghold, stampStructure, portalRoomCenter, toLocal, libraryLoot, jbrick, StructurePlan, Piece } from '../src/core/worldgen/structures';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, STRONGHOLD4_LEVEL } from '../src/core/worldgen/genLevel';
import { B, CB, DB, blockId, blockMeta, makeBlock, FRAME_EYE, FACING_DIRS } from '../src/core/blocks';
import { I } from '../src/core/items';
import { templateId } from '../src/core/trims';
import { Rng } from '../src/core/rng';
import type { GenBlockEntity } from '../src/core/worldgen/WorldGenerator';
import { GAME_VERSION } from '../src/core/constants';

const SEC = 12345;
const plans = (java: boolean) => { const out: StructurePlan[] = []; for (let rx = -3; rx <= 3; rx++) for (let rz = -3; rz <= 3; rz++) { const p = planStronghold(SEC, rx, rz, () => 70, false, true, java); if (p) out.push(p); } return out; };

function stamp(plan: StructurePlan) {
  const b = plan.bounds, size = Math.max(b.x1 - b.x0, b.z1 - b.z0) + 1;
  const m = new Map<string, number>(), ents: GenBlockEntity[] = [];
  stampStructure(plan, SEC, b.x0, b.z0, size, (x, y, z, v) => m.set(`${x + b.x0},${y},${z + b.z0}`, v), ents, GEN_LEVEL);
  for (const e of ents) { e.x += b.x0; e.z += b.z0; }
  return { at: (x: number, y: number, z: number) => m.get(`${x},${y},${z}`) ?? -1, ents };
}

const world = (p: Piece, lx: number, ly: number, lz: number): [number, number, number] => { const [ox, oz, dx, dz] = p.jo!; return [ox + lz * dx - lx * dz, p.box.y0 + ly, oz + lz * dz + lx * dx]; };

describe('v134 Java strongholds', () => {
  const all = plans(true);

  it('gives every new stronghold a Java portal room, 11 by 8 by 16, entered at the short end', () => {
    expect(all.length).toBeGreaterThan(10);
    for (const plan of all) {
      const ps = plan.pieces.filter((p) => p.kind === 'portal');
      expect(ps.length).toBe(1);
      const p = ps[0];
      expect(p.jo).toBeTruthy();
      expect(p.doors.length).toBe(1);
      const b = p.box, w = b.x1 - b.x0 + 1, d = b.z1 - b.z0 + 1;
      expect([w, d].sort((a, c) => a - c)).toEqual([11, 16]);
      expect(b.y1 - b.y0 + 1).toBe(8);
    }
  });

  it('builds Java libraries, tall or short, at most two a stronghold, as dead ends', () => {
    let tall = 0, short = 0;
    for (const plan of all) {
      const libs = plan.pieces.filter((p) => p.kind === 'library');
      expect(libs.length).toBeLessThanOrEqual(2);
      for (const l of libs) {
        expect(l.jo).toBeTruthy();
        expect(l.doors.length).toBe(1);
        const h = l.box.y1 - l.box.y0 + 1;
        if (h === 11) tall++; else { expect(h).toBe(6); short++; }
        expect([l.box.x1 - l.box.x0 + 1, l.box.z1 - l.box.z0 + 1].sort((a, c) => a - c)).toEqual([14, 15]);
      }
      expect(plan.pieces.some((p) => p.kind === 'small_library')).toBe(false);
    }
    expect(tall).toBeGreaterThan(0);
  });

  it('leaves older strongholds exactly as they were', () => {
    const a = plans(false), b = all;
    expect(a.map((p) => p.id)).toEqual(b.map((p) => p.id));
    const again = plans(false);
    expect(JSON.stringify(a)).toBe(JSON.stringify(again));
    for (const p of a) { expect(p.java).toBeUndefined(); expect(p.pieces.some((q) => q.jo)).toBe(false); }
  });

  it('lays out the portal room like Java: frames over lava, stairs with a silverfish spawner, barred entrance', () => {
    const plan = all[0], p = plan.pieces.find((q) => q.kind === 'portal')!;
    const { at, ents } = stamp(plan);
    const L = (lx: number, ly: number, lz: number) => at(...world(p, lx, ly, lz));
    let frames = 0;
    for (let k = 0; k < 3; k++) for (const [x, z] of [[4 + k, 8], [4 + k, 12], [3, 9 + k], [7, 9 + k]]) if (blockId(L(x, 3, z)) === CB.END_PORTAL_FRAME) frames++;
    expect(frames).toBe(12);
    const inward = blockMeta(L(5, 3, 8)) & 3, [fx, fz] = FACING_DIRS[inward], [, , dx, dz] = p.jo!;
    expect([fx + 0, fz + 0]).toEqual([dx + 0, dz + 0]);
    for (let x = 4; x <= 6; x++) for (let z = 9; z <= 11; z++) expect(L(x, 1, z)).toBe(B.LAVA);
    expect(L(5, 2, 10)).toBe(0);
    const [sx, sy, sz] = world(p, 5, 3, 6);
    expect(at(sx, sy, sz)).toBe(B.SPAWNER);
    expect(ents.find((e) => e.x === sx && e.y === sy && e.z === sz)?.mob).toBe('stonemite');
    expect(blockId(L(4, 1, 0))).toBe(B.IRON_BARS);
    expect(L(5, 1, 0)).toBe(0);
    expect(blockId(L(0, 3, 3))).toBe(B.IRON_BARS);
    const c = portalRoomCenter(plan)!;
    expect([c.x, c.y, c.z]).toEqual(world(p, 5, 3, 10));
  });

  it('fills the portal only when all twelve eyes happen to be in', () => {
    let filled = 0, rooms = 0;
    for (const plan of all) {
      const p = plan.pieces.find((q) => q.kind === 'portal')!;
      const { at } = stamp(plan);
      const L = (lx: number, ly: number, lz: number) => at(...world(p, lx, ly, lz));
      let eyes = 0;
      for (let k = 0; k < 3; k++) for (const [x, z] of [[4 + k, 8], [4 + k, 12], [3, 9 + k], [7, 9 + k]]) if (blockMeta(L(x, 3, z)) & FRAME_EYE) eyes++;
      const portal = blockId(L(5, 3, 10)) === CB.END_PORTAL;
      expect(portal).toBe(eyes === 12);
      rooms++; if (portal) filled++;
    }
    expect(rooms).toBeGreaterThan(0);
  });

  it('lays out the tall library like Java, with a ladder, a balcony, a chandelier and two chests', () => {
    let checked = 0;
    for (const plan of all) for (const p of plan.pieces.filter((q) => q.kind === 'library' && q.box.y1 - q.box.y0 === 10)) {
      const { at, ents } = stamp(plan);
      const L = (lx: number, ly: number, lz: number) => at(...world(p, lx, ly, lz));
      for (let y = 1; y <= 7; y++) expect(blockId(L(10, y, 13))).toBe(B.LADDER);
      expect(blockId(L(1, 2, 2))).toBe(B.BOOKSHELF);
      expect(blockId(L(1, 2, 5))).toBe(B.OAK_PLANKS);
      expect(blockId(L(2, 5, 7))).toBe(B.OAK_PLANKS);
      expect(blockId(L(6, 9, 7))).toBeGreaterThan(0);
      expect(blockId(L(5, 8, 7))).toBe(B.TORCH);
      expect(blockId(L(3, 3, 5))).toBe(B.CHEST);
      expect(blockId(L(12, 8, 1))).toBe(B.CHEST);
      expect(L(12, 9, 1)).toBe(0);
      const [cx, cy, cz] = world(p, 3, 3, 5);
      expect(ents.some((e) => e.type === 'chest' && e.x === cx && e.y === cy && e.z === cz)).toBe(true);
      for (let y = 1; y <= 3; y++) for (let x = 4; x <= 6; x++) expect(L(x, y, 0)).toBe(0);
      checked++;
      if (checked >= 2) return;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('opens each Java room onto its corridor', () => {
    for (const plan of all.slice(0, 4)) {
      const { at } = stamp(plan);
      for (const p of plan.pieces.filter((q) => q.jo)) {
        const [, , dx, dz] = p.jo!;
        const [x, y, z] = world(p, 5, 1, 0);
        expect(at(x, y, z)).toBe(0);
        expect(at(x - dx, y, z - dz)).toBe(0);
        expect(toLocal(p, x, z)).toEqual([5, 0]);
      }
    }
  });

  it('fills library chests from the Java library loot table, always with an eye trim', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const items = libraryLoot(new Rng(i)).filter(Boolean);
      expect(items.some((s) => s!.id === templateId('eye'))).toBe(true);
      const rolls = items.length - 1;
      expect(rolls).toBeGreaterThanOrEqual(2);
      expect(rolls).toBeLessThanOrEqual(10);
      for (const s of items) seen.add(s!.id);
    }
    for (const id of [I.BOOK, I.PAPER, I.EMPTY_MAP, I.COMPASS, I.ENCHANTED_BOOK]) expect(seen.has(id)).toBe(true);
  });

  it('builds walls from the Java brick mix, infested bricks included', () => {
    const n: Record<number, number> = {};
    for (let i = 0; i < 4000; i++) { const v = jbrick(7, i, 20 + (i % 9), i * 3); n[v] = (n[v] ?? 0) + 1; }
    expect(n[B.CRACKED_STONE_BRICKS] / 4000).toBeCloseTo(0.2, 1);
    expect(n[B.MOSSY_STONE_BRICKS] / 4000).toBeCloseTo(0.3, 1);
    const inf = makeBlock(DB.INFESTED_STONE_BRICKS);
    expect(blockId(inf)).toBe(DB.INFESTED_STONE_BRICKS);
    expect(n[inf] / 4000).toBeGreaterThan(0.03);
    expect(n[inf] / 4000).toBeLessThan(0.07);
  });

  it('uses the Java rooms only in newly generated land', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(STRONGHOLD4_LEVEL);
    const g = new WorldGenerator(4242);
    g.generate(0, 0, GEN_LEVEL);
    const now = g.locate('stronghold', 0, 0);
    expect(now?.java).toBe(true);
    g.levelAt = () => STRONGHOLD4_LEVEL;
    expect(g.locate('stronghold', 0, 0)?.java).toBe(true);
    g.levelAt = () => STRONGHOLD4_LEVEL - 1;
    const old = g.locate('stronghold', 0, 0);
    expect(old?.java).toBeUndefined();
    expect([old!.x, old!.z]).toEqual([now!.x, now!.z]);
  });
  it('is Strata 1.34.0 or later', () => { expect(GAME_VERSION.localeCompare('1.34.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
