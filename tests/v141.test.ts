import { describe, it, expect } from 'vitest';
import { javaBastionFor, javaBastionsNear, javaBastionLoot, rollMob, processBlock, MOB_POOLS, rotXZ, BASTION_Y, type JavaBastion } from '../src/core/worldgen/bastionJava';
import { planRegion } from '../src/core/worldgen/fortress';
import { NetherGen } from '../src/core/worldgen/nether';
import { BASTION2_LEVEL, GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { B, CB, X, XV, blockId } from '../src/core/blocks';
import { I } from '../src/core/items';
import { Rng } from '../src/core/rng';
import { GAME_VERSION } from '../src/core/constants';
import { WorldSim, WorldStore } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import type { BastionKind } from '../src/core/worldgen/bastion';

const SEED = 777;
const nether = new NetherGen(SEED);
const bio = (x: number, z: number) => nether.biome(x, z);
const PBB = X(XV.POLISHED_BLACKSTONE_BRICKS), CPBB = X(XV.CRACKED_POLISHED_BLACKSTONE_BRICKS);

function find(kind: BastionKind): JavaBastion {
  for (let rx = 0; rx < 30; rx++) for (let rz = 0; rz < 30; rz++) {
    const p = planRegion(SEED, rx, rz, bio).bastion;
    if (p && p.kind === kind) return javaBastionFor(SEED, p);
  }
  throw new Error('no ' + kind);
}

interface Built { at: (x: number, y: number, z: number) => number; ents: { x: number; y: number; z: number; type: string; mob?: string; face?: number; items: unknown[] }[] }
function build(b: JavaBastion, level = BASTION2_LEVEL): Built {
  const cells = new Map<number, Uint32Array>();
  const ents: Built['ents'] = [];
  for (let cx = Math.floor(b.x0 / 16); cx <= Math.floor(b.x1 / 16); cx++) for (let cz = Math.floor(b.z0 / 16); cz <= Math.floor(b.z1 / 16); cz++) {
    const g = nether.generate(cx, cz, level);
    cells.set(cx * 100000 + cz, g.blocks);
    for (const e of g.entities) ents.push({ ...e, x: e.x + cx * 16, z: e.z + cz * 16 } as Built['ents'][number]);
  }
  const at = (x: number, y: number, z: number) => { const c = cells.get(Math.floor(x / 16) * 100000 + Math.floor(z / 16)); return c ? c[(y * 16 + (z & 15)) * 16 + (x & 15)] : 0; };
  return { at, ents: ents.filter((e) => e.x >= b.x0 && e.x <= b.x1 && e.z >= b.z0 && e.z <= b.z1) };
}

const KINDS: BastionKind[] = ['housing', 'stables', 'treasure', 'bridge'];
const built = new Map<BastionKind, [JavaBastion, Built]>();
const get = (k: BastionKind) => { let v = built.get(k); if (!v) { const b = find(k); v = [b, build(b)]; built.set(k, v); } return v; };

describe('v141 Java bastion remnants', () => {
  it('only builds the new layouts in newly explored Nether', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(BASTION2_LEVEL);
    const [b] = get('housing');
    const near = javaBastionsNear(SEED, b.cx, b.cz, b.cx, b.cz, bio);
    expect(near.map((n) => n.kind)).toContain('housing');
    const old = build(b, BASTION2_LEVEL - 1);
    const fresh = get('housing')[1];
    let diff = 0;
    for (let x = b.x0; x <= b.x1; x += 3) for (let z = b.z0; z <= b.z1; z += 3) if (old.at(x, BASTION_Y, z) !== fresh.at(x, BASTION_Y, z)) diff++;
    expect(diff).toBeGreaterThan(20);
  });

  it('starts at the corner of a chunk with a Java rotation, and is the same every time', () => {
    for (const k of KINDS) {
      const [b] = get(k);
      expect(b.ox % 16).toBe(0);
      expect(b.oz % 16).toBe(0);
      expect([0, 1, 2, 3]).toContain(b.rot);
      expect(b.x1 - b.x0 + 1).toBe(b.rot & 1 ? b.d : b.w);
      const plan = { kind: k, cx: b.ox + 8, cz: b.oz + 8 } as never;
      expect(javaBastionFor(SEED, plan)).toEqual(javaBastionFor(SEED, plan));
    }
    expect(rotXZ(1, 3, 1)).toEqual([-1, 3]);
    expect(rotXZ(2, 3, 1)).toEqual([-3, -1]);
    expect(rotXZ(3, 3, 1)).toEqual([1, -3]);
  });

  it('builds each of the four layouts from blackstone at height 33', () => {
    for (const k of KINDS) {
      const [b, w] = get(k);
      let stone = 0, cracked = 0;
      for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) for (let y = BASTION_Y; y < BASTION_Y + 40; y++) {
        const v = w.at(x, y, z);
        if (v === PBB) stone++;
        if (v === CPBB) cracked++;
      }
      expect(stone).toBeGreaterThan(1500);
      expect(cracked).toBeGreaterThan(100);
    }
  });

  it('fills chests and places piglins, brutes and hoglins from the Java pools, standing in open space', () => {
    for (const k of KINDS) {
      const [, w] = get(k);
      const chests = w.ents.filter((e) => e.type === 'chest');
      const mobs = w.ents.filter((e) => e.type === 'mob');
      expect(chests.length).toBeGreaterThan(0);
      expect(mobs.length).toBeGreaterThan(8);
      for (const m of mobs) {
        expect(['piglin', 'piglin_brute', 'hoglin']).toContain(m.mob);
        expect(w.at(m.x, m.y, m.z)).toBe(0);
        expect(w.at(m.x, m.y + 1, m.z)).toBe(0);
        expect(w.at(m.x, m.y - 1, m.z)).not.toBe(0);
        if (m.mob === 'piglin') expect([1, 2]).toContain(m.face);
      }
      for (const c of chests) expect(blockId(w.at(c.x, c.y, c.z))).toBe(B.CHEST);
    }
    expect(get('stables')[1].ents.some((e) => e.mob === 'hoglin')).toBe(true);
    expect(get('housing')[1].ents.some((e) => e.mob === 'piglin_brute')).toBe(true);
  });

  it('keeps the treasure under the magma cube spawner and gold', () => {
    const [b, w] = get('treasure');
    const sp = w.ents.filter((e) => e.type === 'spawner');
    expect(sp.length).toBe(1);
    expect(sp[0].mob).toBe('emberslime');
    let gold = 0;
    for (let x = b.x0; x <= b.x1; x++) for (let z = b.z0; z <= b.z1; z++) for (let y = BASTION_Y; y < BASTION_Y + 25; y++) if (w.at(x, y, z) === B.GOLD_BLOCK) gold++;
    expect(gold).toBeGreaterThan(5);
    const treasure = w.ents.filter((e) => e.type === 'chest' && (e.items as ({ id: number } | null)[]).some((s) => s?.id === I.UPGRADE_TEMPLATE));
    expect(treasure.length).toBeGreaterThan(0);
  });

  it('rolls the Java bastion chest tables', () => {
    for (let s = 1; s <= 200; s++) {
      const t = javaBastionLoot(new Rng(s), 'treasure').filter(Boolean);
      expect(t.some((i) => i!.id === I.UPGRADE_TEMPLATE)).toBe(true);
      expect(t.length).toBeGreaterThanOrEqual(7);
      const o = javaBastionLoot(new Rng(s), 'other').filter(Boolean);
      expect(o.length).toBeGreaterThanOrEqual(6);
      const br = javaBastionLoot(new Rng(s), 'bridge').filter(Boolean);
      expect(br.some((i) => i!.id === CB.LODESTONE)).toBe(true);
      const h = javaBastionLoot(new Rng(s), 'hoglin_stable').filter(Boolean);
      expect(h.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('picks mobs with the Java pool weights', () => {
    const n = { brute: 0, sword: 0, bow: 0, none: 0 };
    for (let h = 0; h < 1000; h++) { const m = rollMob('piglin', h * 7919); if (!m) n.none++; else if (m[0] === 'piglin_brute') n.brute++; else if (m[1] === 2) n.sword++; else n.bow++; }
    expect(n.brute).toBe(100); expect(n.sword).toBe(400); expect(n.bow).toBe(400); expect(n.none).toBe(100);
    expect(MOB_POOLS.melee.reduce((s, e) => s + (e[0] === 'piglin_brute' ? e[2] : 0), 0)).toBe(6);
    expect(MOB_POOLS.hoglin.map((e) => e[2])).toEqual([2, 1]);
  });

  it('weathers blocks with the Java degradation rules', () => {
    let cracked = 0, gold = 0;
    for (let i = 0; i < 4000; i++) {
      if (processBlock('housing', PBB, i, 40, i * 3, 9) === CPBB) cracked++;
      if (processBlock('generic', B.GOLD_BLOCK, i, 40, i * 3, 9) === CPBB) gold++;
    }
    expect(cracked / 4000).toBeGreaterThan(0.25); expect(cracked / 4000).toBeLessThan(0.35);
    expect(gold / 4000).toBeGreaterThan(0.25); expect(gold / 4000).toBeLessThan(0.35);
    expect(processBlock('housing', B.GOLD_BLOCK, 1, 2, 3, 9)).toBe(B.GOLD_BLOCK);
  });

  it('gives bastion piglins the weapon their pool picked', () => {
    const store: WorldStore = { getBlock: (x, y) => (y < 10 ? B.STONE : 0), setBlock: () => {}, isLoaded: () => true };
    const sim = new WorldSim({ seed: 1, store, gen: new WorldGenerator(1), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
    sim.addGeneratedChest(1, 10, 1, [], 'mob', 'piglin', 1);
    sim.addGeneratedChest(3, 10, 1, [], 'mob', 'piglin', 2);
    const ps = [...sim.entities.values()].filter((e) => e.type === 'piglin').sort((a, b) => a.x - b.x);
    expect(ps.map((e) => e.wield)).toEqual([1, 0]);
    expect(ps.every((e) => e.persistent)).toBe(true);
  });

  it('is Strata 1.41.0 or later', () => { expect(GAME_VERSION.localeCompare('1.41.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
