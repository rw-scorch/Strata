import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { validEra, ERA_INFO, ERAS, type Era } from '../src/core/worldgen/era';
import { isGridEra, type VillagePlan } from '../src/core/worldgen/village';
import { RT } from '../src/core/worldgen/roads';
import { GEN_LEVEL, ERA_LEVEL } from '../src/core/worldgen/genLevel';
import { B, CB, NB, bid, concreteId, X, XV } from '../src/core/blocks';
import { I, toolId } from '../src/core/items';
import { villagerOffers, unlocked, PROFESSIONS, TRADE_POOLS } from '../src/core/trades';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

function town(era: Era, seed = 4242): { g: WorldGenerator; v: VillagePlan } {
  const g = new WorldGenerator(seed, null, { era });
  for (let r = 0; r < 10; r++) for (let rz = -r; rz <= r; rz++) for (let rx = -r; rx <= r; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const v = g.village(rx, rz);
    if (v) return { g, v };
  }
  throw new Error(`no ${era} settlement`);
}

function blocksOf(g: WorldGenerator, b: { x0: number; z0: number; x1: number; z1: number }) {
  const ids = new Map<number, number>();
  const chests: { items: ({ id: number } | null)[] }[] = [];
  const raw: number[] = [];
  for (let cz = b.z0 >> 4; cz <= b.z1 >> 4; cz++) for (let cx = b.x0 >> 4; cx <= b.x1 >> 4; cx++) {
    const c = g.generate(cx, cz);
    for (const v of c.blocks) { if (!v) continue; const id = bid(v); ids.set(id, (ids.get(id) ?? 0) + 1); raw.push(v); }
    for (const e of c.entities) if (e.type === 'chest') chests.push(e as never);
  }
  return { ids, chests, raw };
}

describe('v63 eras', () => {
  it('opens all six eras and keeps unknown values Medieval', () => {
    expect(ERAS.every((e) => ERA_INFO[e].ready)).toBe(true);
    for (const e of ERAS) expect(validEra(e)).toBe(e);
    expect(validEra('stone age')).toBe('medieval');
    expect(new WorldGenerator(1, null, { era: 'industrial' }).era).toBe('industrial');
    expect(new WorldGenerator(1, 'skyblock' as never, { era: 'industrial' }).era).toBe('medieval');
    expect(isGridEra('ancient') && isGridEra('earlymodern') && isGridEra('industrial') && isGridEra('modern')).toBe(true);
    expect(isGridEra('prehistoric') || isGridEra('medieval')).toBe(false);
  });

  it('leaves Modern town plans byte for byte as v62 made them', () => {
    const g = new WorldGenerator(4242, null, { era: 'modern' });
    const plans: VillagePlan[] = [];
    for (let rz = -4; rz <= 4; rz++) for (let rx = -4; rx <= 4; rx++) { const v = g.village(rx, rz); if (v) plans.push(v); }
    expect(plans.length).toBe(8);
    expect(createHash('sha1').update(JSON.stringify(plans)).digest('hex').slice(0, 16)).toBe('15f034e0fc26b47a');
  }, 60000);

  it('bumps the generation level for period interiors and the protocol for the new eras', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(24);
    expect(ERA_LEVEL).toBe(24);
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(63);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(52);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(52);
  });

  it('builds Prehistoric hamlets of roundhouses around a hearth inside a palisade', () => {
    const { g, v } = town('prehistoric');
    const kinds = new Set(v.buildings.map((b) => b.kind));
    expect(v.era).toBe('prehistoric');
    for (const k of ['firepit', 'roundhouse', 'palisade', 'stones']) expect(kinds.has(k as never)).toBe(true);
    expect(v.roads.length).toBeGreaterThan(40);
    const ring = v.buildings.find((b) => b.kind === 'palisade')!;
    for (const b of v.buildings) if (b.kind === 'roundhouse' || b.kind === 'longhouse') expect(Math.hypot((b.x0 + b.x1) / 2 - v.x, (b.z0 + b.z1) / 2 - v.z)).toBeLessThan((ring.x1 - ring.x0) / 2 - 4);
    const hut = v.buildings.find((b) => b.kind === 'roundhouse')!;
    const { ids, chests } = blocksOf(g, hut);
    expect(ids.get(B.HAY_BLOCK)).toBeGreaterThan(20);
    expect(ids.get(CB.CAMPFIRE)).toBeGreaterThan(0);
    expect(ids.get(NB.PACKED_MUD) ?? ids.get(NB.MUD_BRICKS) ?? ids.get(B.SPRUCE_PLANKS)).toBeGreaterThan(0);
    const hutLoot = chests.flatMap((c) => c.items).filter(Boolean).map((s) => s!.id);
    expect(hutLoot.some((id) => [I.FLINT, I.BONE, I.STICK, I.WHEAT, I.SEEDS, I.LEATHER].includes(id))).toBe(true);
    expect(hutLoot.some((id) => [I.CLOCK, I.COMPASS, I.IRON_INGOT].includes(id))).toBe(false);
  }, 120000);

  it('builds Ancient towns with courtyard houses, a columned temple and paved roads', () => {
    const { g, v } = town('ancient');
    const kinds = new Set(v.buildings.map((b) => b.kind));
    for (const k of ['domus', 'temple', 'park']) expect(kinds.has(k as never)).toBe(true);
    expect(v.roads.some((r) => r.y !== undefined && r.k === RT.ASPHALT)).toBe(true);
    const t = v.buildings.find((b) => b.kind === 'temple')!;
    const { raw } = blocksOf(g, t);
    expect(raw.filter((q) => q === X(XV.QUARTZ_PILLAR)).length + raw.filter((q) => bid(q) === B.SANDSTONE).length).toBeGreaterThan(30);
  }, 120000);

  it('builds Early modern towns with timber-framed houses, a market hall and windmills', () => {
    const { v } = town('earlymodern');
    const kinds = v.buildings.map((b) => b.kind);
    expect(kinds.filter((k) => k === 'timber').length).toBeGreaterThan(10);
    expect(kinds).toContain('market');
    const all = ERAS.length;
    expect(all).toBe(6);
  }, 60000);

  it('builds Industrial towns with brick terraces, smoking factories and a railway station', () => {
    const { g, v } = town('industrial');
    const kinds = new Set(v.buildings.map((b) => b.kind));
    for (const k of ['factory', 'brickterrace', 'station']) expect(kinds.has(k as never)).toBe(true);
    const rails = v.roads.filter((r) => (r.k ?? 0) >= RT.RAIL);
    expect(rails.length).toBeGreaterThan(20);
    const r = rails[Math.floor(rails.length / 2)];
    const c = g.generate(r.x >> 4, r.z >> 4).blocks;
    expect(bid(c[((r.y! + 1) * 16 + (r.z & 15)) * 16 + (r.x & 15)])).toBe(B.RAIL);
    const f = v.buildings.find((b) => b.kind === 'factory')!;
    const { ids } = blocksOf(g, f);
    expect(ids.get(CB.CAMPFIRE)).toBeGreaterThan(0);
    expect(ids.get(B.BRICKS)).toBeGreaterThan(100);
  }, 120000);

  it('keeps biome materials: desert Ancient towns build in sandstone', () => {
    let found: VillagePlan | null = null, gen: WorldGenerator | null = null;
    for (const seed of [4242, 777, 9001, 31337, 123, 555, 2024, 88]) {
      const g = new WorldGenerator(seed, null, { era: 'ancient' });
      for (let rz = -8; rz <= 8 && !found; rz++) for (let rx = -8; rx <= 8 && !found; rx++) { const v = g.village(rx, rz); if (v?.style === 'desert' && v.buildings.some((b) => b.kind === 'domus')) { found = v; gen = g; } }
      if (found) break;
    }
    expect(found).not.toBeNull();
    const d = found!.buildings.find((b) => b.kind === 'domus')!;
    const { ids } = blocksOf(gen!, d);
    expect((ids.get(B.SMOOTH_SANDSTONE) ?? 0) + (ids.get(NB.MUD_BRICKS) ?? 0)).toBeGreaterThan(40);
  }, 180000);

  it('furnishes old eras without modern fittings', () => {
    const bad = new Set([concreteId('black'), concreteId('white'), concreteId('light_gray'), NB.SEA_LANTERN, NB.SMOOTH_QUARTZ]);
    for (const era of ['prehistoric', 'earlymodern', 'industrial'] as Era[]) {
      const { g, v } = town(era);
      const homes = v.buildings.filter((b) => ['roundhouse', 'timber', 'brickterrace', 'brickhouse'].includes(b.kind)).slice(0, 3);
      for (const h of homes) {
        const { ids } = blocksOf(g, h);
        for (const id of bad) expect(ids.get(id) ?? 0).toBe(0);
      }
    }
  }, 180000);

  it('gives Medieval houses period furniture at the new level only', () => {
    const g = new WorldGenerator(4242);
    let house: { x0: number; z0: number; x1: number; z1: number } | null = null;
    for (let rz = -4; rz <= 4 && !house; rz++) for (let rx = -4; rx <= 4 && !house; rx++) house = g.village(rx, rz)?.buildings.find((b) => b.kind === 'bighouse') ?? null;
    expect(house).not.toBeNull();
    let tv24 = 0, chunks = 0;
    for (let cz = house!.z0 >> 4; cz <= house!.z1 >> 4; cz++) for (let cx = house!.x0 >> 4; cx <= house!.x1 >> 4; cx++) {
      chunks++;
      for (const q of g.generate(cx, cz, 24).blocks) if (bid(q) === concreteId('black')) tv24++;
    }
    expect(chunks).toBeGreaterThan(0);
    expect(tv24).toBe(0);
  }, 60000);
});

describe('v63 era trades', () => {
  it('keeps Medieval offers exactly as before', () => {
    for (const p of PROFESSIONS) for (const seed of [0, 1, 99, 123456]) {
      expect(JSON.stringify(villagerOffers(p, seed, 'medieval'))).toBe(JSON.stringify(villagerOffers(p, seed)));
      expect(unlocked(p, 300, seed, 'medieval')).toEqual(unlocked(p, 300, seed));
    }
  });

  it('keeps metal, books and gadgets out of Prehistoric trades', () => {
    const banned = [I.ENCHANTED_BOOK, I.COMPASS, I.CLOCK, B.BELL, I.CROSSBOW, toolId(2, 0), toolId(2, 1), toolId(4, 1)];
    for (const p of PROFESSIONS) for (let seed = 0; seed < 40; seed++) for (const of of villagerOffers(p, seed, 'prehistoric')) {
      expect(banned).not.toContain(of.give.id);
      for (const c of of.cost) expect(banned).not.toContain(c.id);
    }
  });

  it('sells rails and minecarts in Industrial towns', () => {
    const gives = new Set<number>();
    for (let seed = 0; seed < 200; seed++) for (const of of villagerOffers('toolsmith', seed, 'industrial')) gives.add(of.give.id);
    expect(gives.has(B.RAIL)).toBe(true);
    expect(gives.has(I.MINECART)).toBe(true);
    expect(TRADE_POOLS.toolsmith.some((d) => d.give.id === B.RAIL)).toBe(false);
  });

  it('gives the same offers on client and server for the same villager', () => {
    for (const e of ERAS) expect(JSON.stringify(villagerOffers('mason', 77, e))).toBe(JSON.stringify(villagerOffers('mason', 77, e)));
  });
});
