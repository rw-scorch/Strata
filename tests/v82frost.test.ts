import { describe, it, expect } from 'vitest';
import { WorldGenerator, ICE_CAVE_NAME } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity, MF, entTypeCode } from '../src/core/sim/WorldSim';
import { MOBS, MobType } from '../src/core/sim/mobs';
import { B, BLOCKS, IB, EB, WB, XV, X, makeBlock, blockId, blockMeta, SHAPE_MATS, slabItem, stairsItem, wallId, WALL_MATS, isWall, isSlabId, isStairsId, shapeMatIndex, DRIP_DOWN, CAVE_TEX, SPRITE_BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { DISCS } from '../src/core/discs';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, FROST_LEVEL } from '../src/core/worldgen/genLevel';
import { SNOW_CONVERT, BRITTLE_BREAK, iceBallDamage, freezeSlow } from '../src/core/sim/frost';
import { FREEZE_START } from '../src/core/sim/wild';
import { archetypeOf } from '../src/core/sim/sulfurCube';
import { nightVariant } from '../src/core/sim/night';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(81, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 81, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, hold, ticks, mob, of, items, run, events, priv, get: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

const recipeFor = (id: number) => RECIPES.find((r) => r.result === id);

describe('Deep Freeze blocks and items', () => {
  it('adds every 26.4 block with its Minecraft name', () => {
    const want: Record<number, string> = { [IB.ICE_CRYSTAL]: 'ice_crystal', [IB.ICICLE]: 'icicle', [IB.BRITTLE_ICE]: 'brittle_ice', [IB.PACKED_ICE_BRICKS]: 'packed_ice_bricks', [IB.CHISELED_PACKED_ICE]: 'chiseled_packed_ice', [IB.SNOW_BRICKS]: 'snow_bricks', [IB.CALCITE_PILLAR]: 'calcite_pillar', [IB.POLISHED_CALCITE]: 'polished_calcite', [IB.POLISHED_CALCITE_BRICKS]: 'polished_calcite_bricks', [IB.CHISELED_SOULSHALE]: 'chiseled_soulshale', [IB.FROSTED_ICE]: 'frosted_ice' };
    for (const [id, key] of Object.entries(want)) expect(BLOCKS[Number(id)]?.key).toBe(key);
    for (const m of ['packed_ice_brick', 'snow_brick', 'calcite', 'polished_calcite', 'polished_calcite_brick']) {
      const i = SHAPE_MATS.findIndex((s) => s.key === m);
      expect(i, m).toBeGreaterThanOrEqual(61);
      expect(getItem(slabItem(i))?.key).toBe(`${m}_slab`);
      expect(getItem(stairsItem(i))?.key).toBe(`${m}_stairs`);
      const w = WALL_MATS.findIndex(([k]) => k === m);
      expect(BLOCKS[wallId(w)]?.key).toBe(`${m}_wall`);
      expect(isWall(wallId(w))).toBe(true);
    }
    expect(getItem(I.ICE_BALL)?.key).toBe('ice_ball');
    expect(DISCS.some((d) => d.tex === 'flurry')).toBe(true);
    expect(MOBS.rimewalker.name).toBe('Frostbite');
    for (const t of ['icicle_tip', 'icicle_base', 'icicle_side', 'icicle_top', 'brittle_ice_3', 'frosted_ice_3']) expect(CAVE_TEX).toContain(t);
    expect(SPRITE_BLOCKS).toContain('icicle');
  });

  it('crafts the brick, pillar and polished sets', () => {
    expect(recipeFor(IB.PACKED_ICE_BRICKS)?.count).toBe(4);
    expect(recipeFor(IB.SNOW_BRICKS)?.count).toBe(4);
    expect(recipeFor(IB.CALCITE_PILLAR)?.count).toBe(2);
    expect(recipeFor(IB.POLISHED_CALCITE)?.count).toBe(4);
    expect(recipeFor(IB.POLISHED_CALCITE_BRICKS)?.count).toBe(4);
    expect(recipeFor(IB.CHISELED_PACKED_ICE)).toBeTruthy();
  });

  it('places, merges and drops slabs and stairs from the third shape table', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5, 'survival');
    const i = SHAPE_MATS.findIndex((s) => s.key === 'polished_calcite');
    w.hold(p, slabItem(i), 2);
    expect(w.sim.use(p, 2, GROUND, 0, 0, 1, 0)).toBe(true);
    const v = w.get(2, GROUND + 1, 0);
    expect(isSlabId(blockId(v))).toBe(true);
    expect(shapeMatIndex(v)).toBe(i);
    expect(w.sim.use(p, 2, GROUND + 1, 0, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(2, GROUND + 1, 0))).toBe(IB.POLISHED_CALCITE);
    const s = SHAPE_MATS.findIndex((m) => m.key === 'snow_brick');
    w.hold(p, stairsItem(s), 1);
    expect(w.sim.use(p, 4, GROUND, 0, 0, 1, 0)).toBe(true);
    const sv = w.get(4, GROUND + 1, 0);
    expect(isStairsId(blockId(sv))).toBe(true);
    expect(shapeMatIndex(sv)).toBe(s);
  });
});

describe('The Frostbite and Freezing', () => {
  it('throws ice balls from range, then freezes on contact', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    const f = w.mob('rimewalker', 0.5, 9.5);
    const balls = f.balls!;
    expect(balls).toBeGreaterThanOrEqual(2);
    w.ticks(80);
    expect(f.balls!).toBeLessThan(balls);
    expect(w.events.some((e) => e.e === 'spawn' && e.ent.kind === 'arrow' && e.ent.iceball)).toBe(true);
    const fb = [...w.sim.entities.values()].find((e) => e.kind === 'arrow' && e.iceball);
    if (fb) expect(entTypeCode(fb)).toBe(I.ICE_BALL);
    f.balls = 0; f.x = 1.2; f.z = 0.5;
    p.health = 20;
    w.ticks(40);
    expect(p.frostT ?? 0).toBeGreaterThan(0);
    expect(w.events.some((e) => e.e === 'effect' && e.k === 'freezing')).toBe(true);
  });

  it('freezes a player under the Freezing effect unless they wear leather or burn', () => {
    const w = world();
    const p = w.add('ann', 0.5, 0.5);
    p.frostT = 400;
    let low = 20;
    w.ticks(FREEZE_START + 45, () => { low = Math.min(low, p.health); });
    expect(p.freezeT).toBeGreaterThanOrEqual(FREEZE_START);
    expect(low).toBeLessThan(20);
    const q = w.add('bo', 5.5, 5.5);
    q.inv.armor[3] = { id: 333, count: 1 };
    q.frostT = 400;
    w.ticks(FREEZE_START + 10);
    expect(q.freezeT ?? 0).toBe(0);
    expect(freezeSlow(FREEZE_START, FREEZE_START)).toBeCloseTo(0.5);
    expect(iceBallDamage(24)).toBe(3);
  });

  it('turns zombies in powder snow into Frostbites and drowned Frostbites back into zombies', () => {
    const w = world();
    w.add('ann', 40.5, 40.5);
    for (let dy = 1; dy <= 2; dy++) w.set(0, GROUND + dy, 0, makeBlock(WB.POWDER_SNOW));
    const z = w.mob('hollowed', 0.5, 0.5);
    z.noAI = true;
    w.ticks(SNOW_CONVERT + 5, () => { z.x = 0.5; z.z = 0.5; z.y = GROUND + 1; });
    expect(w.of('hollowed').length).toBe(0);
    expect(w.of('rimewalker').length).toBe(1);
    const f = w.of('rimewalker')[0];
    for (let dy = 1; dy <= 3; dy++) for (let dx = 4; dx <= 6; dx++) w.set(dx, GROUND + dy, 0, B.WATER);
    w.ticks(620, () => { f.x = 5.5; f.z = 0.5; f.y = GROUND + 1; });
    expect(w.of('rimewalker').length).toBe(0);
  });

  it('turns hostile spawns in ice caves into Frostbites and Strays', () => {
    expect(nightVariant('hollowed', 'plains', 0.1, 'ice')).toBe('rimewalker');
    expect(nightVariant('rattlebone', 'plains', 0.1, 'ice')).toBe('frostbone');
    expect(nightVariant('hollowed', 'snowy_tundra', 0.1, 'other')).toBe('hollowed');
    expect(nightVariant('hollowed', 'snowy_tundra', 0.1)).toBe('rimewalker');
  });
});

describe('Ice that cracks, grows and melts', () => {
  it('cracks brittle ice under a player and lets a Frostbite pass', () => {
    const w = world();
    w.set(0, GROUND, 0, makeBlock(IB.BRITTLE_ICE));
    w.set(6, GROUND, 6, makeBlock(IB.BRITTLE_ICE));
    const p = w.add('ann', 0.5, 0.5, 'survival', GROUND + 1);
    const f = w.mob('rimewalker', 6.5, 6.5);
    f.noAI = true; f.onGround = true;
    w.ticks(30, () => { p.x = 0.5; p.z = 0.5; p.y = GROUND + 1; f.x = 6.5; f.z = 6.5; f.y = GROUND + 1; f.onGround = true; });
    expect(blockMeta(w.get(0, GROUND, 0)) & 3).toBeGreaterThan(0);
    w.ticks(BRITTLE_BREAK, () => { f.x = 6.5; f.z = 6.5; f.y = GROUND + 1; f.onGround = true; });
    expect(w.get(0, GROUND, 0)).toBe(0);
    expect(blockId(w.get(6, GROUND, 6))).toBe(IB.BRITTLE_ICE);
  });

  it('makes brittle ice where flowing water meets blue ice', () => {
    const w = world();
    w.set(1, GROUND + 1, 0, X(XV.BLUE_ICE));
    w.set(-1, GROUND + 1, 0, B.WATER);
    w.ticks(60);
    let found = false;
    for (let x = -1; x <= 3; x++) for (let z = -2; z <= 2; z++) if (blockId(w.get(x, GROUND + 1, z)) === IB.BRITTLE_ICE) found = true;
    expect(found).toBe(true);
  });

  it('grows icicles from ice in the dark and melts them by light', () => {
    const w = world();
    const y = GROUND + 20;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(dx, y + 1, dz, makeBlock(77));
    w.set(0, y, 0, makeBlock(IB.ICICLE, DRIP_DOWN | 1));
    const pr = w.priv;
    const info = (w.sim as unknown as { info: { blockLight: () => number } }).info;
    info.blockLight = () => 0;
    for (let i = 0; i < 600; i++) (pr.tickIcicle as (x: number, y: number, z: number, v: number) => void).call(w.sim, 0, y - (blockId(w.get(0, y - 1, 0)) === IB.ICICLE ? 1 : 0), 0, 0);
    expect(blockId(w.get(0, y - 1, 0))).toBe(IB.ICICLE);
    w.set(1, y - 1, 0, makeBlock(B.GLOWSTONE));
    info.blockLight = () => 14;
    (pr.tickIcicle as (x: number, y: number, z: number, v: number) => void).call(w.sim, 0, y, 0, 0);
    expect(w.get(0, y, 0)).toBe(0);
  });

  it('gives blue ice to sulfur cubes as the Cold archetype that freezes water', () => {
    expect(archetypeOf(600 + XV.BLUE_ICE)?.k).toBe('cold');
    expect(archetypeOf(IB.PACKED_ICE_BRICKS)?.k).toBe('fast_sliding');
    expect(archetypeOf(IB.POLISHED_CALCITE)?.k).toBe('slow_bouncy');
    const w = world();
    for (let dx = 2; dx <= 8; dx++) for (let dz = -2; dz <= 2; dz++) w.set(dx, GROUND, dz, B.WATER);
    (w.priv.frostWalk as (x: number, y: number, z: number) => void).call(w.sim, 4.5, GROUND + 1, 0.5);
    expect(blockId(w.get(4, GROUND, 0))).toBe(IB.FROSTED_ICE);
  });
});

describe('Ice caves', () => {
  it('generate packed ice, calcite, icicles, ice crystals and brittle ice under cold biomes in new chunks', () => {
    const g = new WorldGenerator(4242, null);
    let at: [number, number] | null = null;
    for (let r = 0; r < 120 && !at; r++) for (let a = 0; a < 16 && !at; a++) {
      const cx = Math.round(Math.cos((a / 16) * Math.PI * 2) * r * 4), cz = Math.round(Math.sin((a / 16) * Math.PI * 2) * r * 4);
      if (g.column(cx * 16 + 8, cz * 16 + 8).biome.cold && g.frostAt(cx * 16 + 8, cz * 16 + 8)) at = [cx, cz];
    }
    expect(at).not.toBeNull();
    const seen = new Set<number>();
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const v of g.generate(at![0] + dx, at![1] + dz, FROST_LEVEL).blocks as Uint32Array) seen.add(blockId(v));
    for (const id of [IB.ICICLE, IB.ICE_CRYSTAL, IB.BRITTLE_ICE, EB.CALCITE, 77]) expect(seen.has(id), String(id)).toBe(true);
    expect(g.caveBiomeName(at![0] * 16 + 8, 30, at![1] * 16 + 8)).toBe(ICE_CAVE_NAME);
    const old = new Set<number>();
    for (const v of g.generate(at![0], at![1], 36).blocks as Uint32Array) old.add(blockId(v));
    expect(old.has(IB.ICICLE) || old.has(IB.BRITTLE_ICE)).toBe(false);
  });

  it('keeps chunks explored at level 36 exactly as v81 made them', () => {
    const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
    const want: Record<string, number> = { classic: 3460852370, truescale: 2378032495, continuum: 1549357338 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130], [-117, 6], [300, 300], [-400, 250]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 36); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('bumps the game, protocol and generation level for Deep Freeze', () => {
    expect(GAME_VERSION.localeCompare('0.82.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(68);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(68);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(37);
  });
});

const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};
