import { describe, it, expect } from 'vitest';
import { planJavaFortress, javaFortressFor, javaFortressesNear, javaFortressLoot, footBox, worldPos, worldDir, fortressPieceAt, NORTH, EAST, SOUTH, WEST, L_SOUTH, L_NORTH, FORT_LOW, FORT_HIGH, type JKind, type JavaFortress, type JPiece } from '../src/core/worldgen/fortressJava';
import { planRegion } from '../src/core/worldgen/fortress';
import { NetherGen } from '../src/core/worldgen/nether';
import { FORTRESS2_LEVEL, GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, type WorldStore } from '../src/core/sim/WorldSim';
import { MOBS } from '../src/core/sim/mobs';
import { B, X, XV, blockId, blockMeta, FACING_DIRS } from '../src/core/blocks';
import { I, toolId, armorId } from '../src/core/items';
import { GAME_VERSION } from '../src/core/constants';
import { Rng } from '../src/core/rng';

const SEED = 777;
const nether = new NetherGen(SEED);
const bio = (x: number, z: number) => nether.biome(x, z);

function findFort(): JavaFortress {
  for (let rx = 0; rx < 12; rx++) for (let rz = 0; rz < 12; rz++) {
    const f = planRegion(SEED, rx, rz, bio).fort;
    if (!f) continue;
    const j = javaFortressFor(SEED, f);
    if (j.pieces.some((p) => p.k === 'throne') && j.pieces.some((p) => p.k === 'stalk') && j.pieces.some((p) => p.k === 'entrance')) return j;
  }
  throw new Error('no fortress');
}

function chunkAt(x: number, z: number, level: number) {
  const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
  const g = nether.generate(cx, cz, level);
  return { g, at: (wx: number, y: number, wz: number) => g.blocks[(y * 16 + (wz - cz * 16)) * 16 + (wx - cx * 16)] };
}

const MAX: Partial<Record<JKind, number>> = { cross: 5, room: 4, stairs: 3, throne: 2, entrance: 1, ccross: 5, left: 10, right: 10, cstairs: 3, balcony: 2, stalk: 2 };

describe('v140 Java Nether fortresses', () => {
  it('orients piece boxes like Java for each facing', () => {
    expect(footBox(0, 64, 0, -1, -3, 0, 5, 10, 19, SOUTH)).toEqual({ x0: -1, y0: 61, z0: 0, x1: 3, y1: 70, z1: 18 });
    expect(footBox(0, 64, 0, -1, -3, 0, 5, 10, 19, NORTH)).toEqual({ x0: -1, y0: 61, z0: -18, x1: 3, y1: 70, z1: 0 });
    expect(footBox(0, 64, 0, -1, -3, 0, 5, 10, 19, WEST)).toEqual({ x0: -18, y0: 61, z0: -1, x1: 0, y1: 70, z1: 3 });
    expect(footBox(0, 64, 0, -1, -3, 0, 5, 10, 19, EAST)).toEqual({ x0: 0, y0: 61, z0: -1, x1: 18, y1: 70, z1: 3 });
  });

  it('maps local stairs facings to the world like Java mirroring and rotation', () => {
    expect(worldDir(NORTH, L_SOUTH)).toEqual([0, 1]);
    expect(worldDir(SOUTH, L_SOUTH)).toEqual([0, -1]);
    expect(worldDir(EAST, L_NORTH)).toEqual([1, 0]);
    expect(worldDir(WEST, L_NORTH)).toEqual([-1, 0]);
    const p: JPiece = { k: 'straight', o: WEST, b: { x0: 0, y0: 0, z0: 0, x1: 18, y1: 9, z1: 4 }, depth: 1, seed: 1, chest: false };
    expect(worldPos(p, 0, 0, 0)).toEqual([18, 0, 0]);
    expect(worldPos(p, 4, 2, 18)).toEqual([0, 2, 4]);
  });

  it('grows bridges and castle halls with Java weights and limits, no overlaps, heights 48 to 70', () => {
    let thrones = 0, total = 0;
    for (let s = 1; s <= 60; s++) {
      const f = planJavaFortress(s, s * 30, -s * 11);
      expect(planJavaFortress(s, s * 30, -s * 11)).toEqual(f);
      expect(f.pieces[0].k).toBe('cross');
      const n: Partial<Record<JKind, number>> = {};
      for (const p of f.pieces) n[p.k] = (n[p.k] ?? 0) + 1;
      for (const [k, m] of Object.entries(MAX)) expect(n[k as JKind] ?? 0).toBeLessThanOrEqual(m!);
      thrones += n.throne ?? 0;
      total += f.pieces.length;
      for (let i = 0; i < f.pieces.length; i++) for (let j = i + 1; j < f.pieces.length; j++) {
        const a = f.pieces[i].b, b = f.pieces[j].b;
        expect(a.x1 >= b.x0 && a.x0 <= b.x1 && a.y1 >= b.y0 && a.y0 <= b.y1 && a.z1 >= b.z0 && a.z0 <= b.z1).toBe(false);
      }
      let y0 = Infinity, y1 = -Infinity;
      for (const p of f.pieces) { y0 = Math.min(y0, p.b.y0); y1 = Math.max(y1, p.b.y1); expect(p.depth).toBeLessThanOrEqual(31); }
      expect(y0).toBeGreaterThanOrEqual(FORT_LOW);
      if (y1 - y0 + 1 <= FORT_HIGH - FORT_LOW) expect(y1).toBeLessThanOrEqual(FORT_HIGH);
      for (const p of f.pieces) {
        expect(Math.abs(p.b.x0 - f.start.x0)).toBeLessThanOrEqual(112 + 19);
        expect(Math.abs(p.b.z0 - f.start.z0)).toBeLessThanOrEqual(112 + 19);
      }
    }
    expect(thrones / 60).toBeGreaterThan(1.2);
    expect(total / 60).toBeGreaterThan(40);
  });

  it('starts at block 2,2 of the fortress chunk, like Java', () => {
    const f = planJavaFortress(5, 10, -4);
    expect([f.start.x0, f.start.z0]).toEqual([162, -62]);
    expect(f.start.x1 - f.start.x0).toBe(18);
  });

  it('builds a blaze spawner on each monster throne in new land', () => {
    const f = findFort();
    const throne = f.pieces.find((p) => p.k === 'throne')!;
    const [x, y, z] = worldPos(throne, 3, 5, 5);
    const c = chunkAt(x, z, FORTRESS2_LEVEL);
    expect(c.at(x, y, z)).toBe(B.SPAWNER);
    expect(c.g.entities.some((e) => e.type === 'spawner' && e.mob === 'flarewisp' && e.y === y)).toBe(true);
    const [fx, fy, fz] = worldPos(throne, 3, 4, 5);
    expect(c.at(fx, fy, fz)).toBe(X(XV.NETHER_BRICKS));
    const old = chunkAt(x, z, FORTRESS2_LEVEL - 1);
    expect(old.at(x, y, z)).not.toBe(B.SPAWNER);
  });

  it('grows nether wart on soul sand in the stalk room and keeps the lava well in the entrance', () => {
    const f = findFort();
    const stalk = f.pieces.find((p) => p.k === 'stalk')!;
    const [wx, wy, wz] = worldPos(stalk, 3, 5, 4);
    const c = chunkAt(wx, wz, FORTRESS2_LEVEL);
    expect(blockId(c.at(wx, wy, wz))).toBe(B.NETHER_WART);
    expect(c.at(wx, wy - 1, wz)).toBe(X(XV.SOUL_SAND));
    const [sx, sy, sz] = worldPos(stalk, 6, 5, 4);
    expect(blockId(c.at(sx, sy, sz))).toBe(B.STAIRS);
    const facing = FACING_DIRS[(blockMeta(c.at(sx, sy, sz)) >> 5) & 3];
    expect(facing).toEqual(worldDir(stalk.o, L_NORTH));
    const ent = f.pieces.find((p) => p.k === 'entrance')!;
    const [lx, ly, lz] = worldPos(ent, 6, 5, 6);
    expect(chunkAt(lx, lz, FORTRESS2_LEVEL).at(lx, ly, lz)).toBe(B.LAVA);
  });

  it('fills Java nether bridge chests: 2 to 4 rolls from the table and sometimes a rib trim', () => {
    const allowed = new Set([I.AETHERITE, I.IRON_INGOT, I.GOLD_INGOT, toolId(3, 3), armorId(2, 1), I.FLINT_AND_STEEL, I.NETHER_WART, I.SADDLE, B.OBSIDIAN]);
    let ribs = 0;
    for (let s = 1; s <= 300; s++) {
      const items = javaFortressLoot(new Rng(s)).filter(Boolean);
      const main = items.filter((i) => allowed.has(i!.id));
      expect(main.length).toBeGreaterThanOrEqual(2);
      expect(main.length).toBeLessThanOrEqual(4);
      if (items.length > main.length) ribs++;
      for (const i of main) {
        if (i!.id === I.NETHER_WART) { expect(i!.count).toBeGreaterThanOrEqual(3); expect(i!.count).toBeLessThanOrEqual(7); }
        if (i!.id === B.OBSIDIAN) { expect(i!.count).toBeGreaterThanOrEqual(2); expect(i!.count).toBeLessThanOrEqual(4); }
      }
    }
    expect(ribs).toBeGreaterThan(5);
    expect(ribs).toBeLessThan(45);
  });

  it('only uses the Java layout in land explored from now on', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(FORTRESS2_LEVEL);
    const f = findFort();
    const near = javaFortressesNear(SEED, f.start.x0, f.start.z0, f.start.x0, f.start.z0, bio);
    expect(near).toContain(f);
    const start = chunkAt(f.start.x0 + 9, f.start.z0 + 9, FORTRESS2_LEVEL);
    expect(start.at(f.start.x0 + 9, f.start.y0 + 3, f.start.z0 + 9)).toBe(X(XV.NETHER_BRICKS));
    expect(start.at(f.start.x0 + 9, f.start.y0 + 6, f.start.z0 + 9)).toBe(0);
  });

  it('spawns fortress mobs anywhere inside a piece, and normal Nether mobs outside', () => {
    const f = findFort();
    const bridge = f.pieces.find((p) => p.k === 'straight')!;
    const [x, deck, z] = worldPos(bridge, 2, 5, 9);
    const blocks = new Map<string, number>();
    const k = (a: number, b: number, c: number) => `${a},${b},${c}`;
    const store: WorldStore = { getBlock: (a, b, c) => blocks.get(k(a, b, c)) ?? (b === deck - 1 ? X(XV.NETHER_BRICKS) : 0), setBlock: (a, b, c, v) => { blocks.set(k(a, b, c), v); }, isLoaded: () => true };
    const sim = new WorldSim({ seed: SEED, store, gen: new WorldGenerator(SEED, null), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 80, z: 0.5 } });
    const priv = sim as unknown as { spawnJavaFortress(x: number, z: number): number };
    let spawned = 0;
    for (let i = 0; i < 400; i++) { const n = priv.spawnJavaFortress(x, z); if (n > 0) spawned += n; }
    expect(spawned).toBeGreaterThan(0);
    const types = new Set(Object.values(MOBS).filter((d) => d.fortress).map((d) => d.type));
    const mobs = [...sim.entities.values()];
    expect(mobs.length).toBe(spawned);
    expect(mobs.every((e) => types.has(e.type) && fortressPieceAt(f, Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)))).toBe(true);
    expect(priv.spawnJavaFortress(f.x1 + 400, f.z1 + 400)).toBe(-1);
  });

  it('is Strata 1.40.0 or later', () => { expect(GAME_VERSION.localeCompare('1.40.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
