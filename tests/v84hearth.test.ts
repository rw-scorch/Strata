import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity, breakTime } from '../src/core/sim/WorldSim';
import { B, BLOCKS, SHAPE_MATS, WOOL_SHAPE0, slabItem, stairsItem, shapeBlock, woolId, STRAW_BED, BED_HEAD, isBed, makeBlock, blockId, customBoxes, COLORS } from '../src/core/blocks';
import { I, getItem, isCushion } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { emptyInv, craftResult } from '../src/core/inventory';
import { MODELS } from '../src/rendering/blockModel';
import { bake } from '../src/rendering/blockModel';
import { NETHER_X } from '../src/core/dimension';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

type Pl = ReturnType<typeof newPlayer>;
const GROUND = 64;
function world() {
  const gen = new WorldGenerator(84, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 84, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): Pl => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const cushions = () => [...sim.entities.values()].filter((e) => e.kind === 'cushion');
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, ticks, cushions, items, events, priv, get: store.getBlock, raw: store.setBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}
const craft = (grid: ({ id: number; count: number } | null)[], size = 3) => { const inv = emptyInv(); inv.craftSize = size; grid.forEach((s, i) => { inv.craft[i] = s; }); return craftResult(inv)?.stack ?? null; };

describe('wool slabs and stairs', () => {
  it('adds all 16 with their Minecraft names and recipes', () => {
    COLORS.forEach((c, i) => {
      const m = SHAPE_MATS[WOOL_SHAPE0 + i];
      expect(m.id).toBe(woolId(c));
      expect(getItem(slabItem(WOOL_SHAPE0 + i))?.key).toBe(`${c}_wool_slab`);
      expect(getItem(stairsItem(WOOL_SHAPE0 + i))?.key).toBe(`${c}_wool_stairs`);
    });
    expect(craft([{ id: woolId('red'), count: 1 }, { id: woolId('red'), count: 1 }, { id: woolId('red'), count: 1 }])).toEqual({ id: slabItem(WOOL_SHAPE0 + 14), count: 6 });
  });

  it('break and sound like wool, not stone', () => {
    const wool = shapeBlock(WOOL_SHAPE0, false), stone = shapeBlock(SHAPE_MATS.findIndex((m) => m.id === B.STONE), false);
    expect(breakTime(wool, null, false)).toBeLessThan(breakTime(stone, null, false));
    expect(breakTime(wool, null, false)).toBeCloseTo(BLOCKS[woolId('white')].hardness * 1.5, 5);
  });
});

describe('brewing stand model', () => {
  it('shows a bottle on each arm that holds one', () => {
    const empty = MODELS.brewingStand(0), full = MODELS.brewingStand(7);
    expect(empty.length).toBe(7);
    expect(full.length).toBe(7);
    const arm = (m: typeof full, i: number) => m[4 + i].faces.south?.uv;
    expect(arm(full, 0)).toEqual([8, 0, 0, 16]);
    expect(arm(empty, 0)).toEqual([8, 0, 16, 16]);
    expect(arm(MODELS.brewingStand(2), 1)).toEqual([8, 0, 0, 16]);
    expect(bake({ model: full }).length).toBeGreaterThan(20);
  });
});

describe('cushions', () => {
  it('crafts from three wool slabs of one colour', () => {
    const s = { id: slabItem(WOOL_SHAPE0 + 11), count: 1 };
    expect(craft([s, s, s])).toEqual({ id: I.CUSHION_BASE + 11, count: 1 });
    expect(getItem(I.CUSHION_BASE + 11)?.key).toBe('blue_cushion');
    expect(isCushion(I.CUSHION_BASE + 15)).toBe(true);
  });

  it('sits on top of the block you click and only one fits per spot', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    p.inv.slots[0] = { id: I.CUSHION_BASE + 14, count: 2 }; p.inv.selected = 0;
    expect(w.sim.use(p, 2, GROUND, 0, 0, 1, 0)).toBe(true);
    const c = w.cushions();
    expect(c.length).toBe(1);
    expect(c[0].y).toBe(GROUND + 1);
    expect(c[0].x).toBe(2.5);
    expect(c[0].cc).toBe(14);
    expect(w.sim.use(p, 2, GROUND, 0, 0, 1, 0)).toBe(false);
    expect(p.inv.slots[0]?.count).toBe(1);
  });

  it('rests on a bottom slab half a block up', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.set(3, GROUND + 1, 0, shapeBlock(5, false));
    p.inv.slots[0] = { id: I.CUSHION_BASE, count: 1 }; p.inv.selected = 0;
    expect(w.sim.use(p, 3, GROUND + 1, 0, 0, 1, 0)).toBe(true);
    expect(w.cushions()[0].y).toBe(GROUND + 1.5);
  });

  it('lets you sit and get up', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const c = w.sim.spawnCushion(1, GROUND + 1, 0, 3);
    expect(w.sim.useEntity(p, c.id)).toBe(true);
    expect(p.riding).toBe(c.id);
    const q = w.add('b', 1.5, 1.5);
    expect(w.sim.useEntity(q, c.id)).toBe(false);
    expect(w.sim.useEntity(p, c.id)).toBe(true);
    expect(p.riding).toBeUndefined();
  });

  it('breaks and drops when the block under it goes or when hit', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.sim.spawnCushion(2, GROUND + 1, 0, 5);
    w.set(2, GROUND, 0, 0);
    w.ticks(12);
    expect(w.cushions().length).toBe(0);
    expect(w.items(I.CUSHION_BASE + 5)).toBe(1);
    const c = w.sim.spawnCushion(-2, GROUND + 1, 0, 6);
    expect(w.sim.attack(p, c.id)).toBe(true);
    expect(w.cushions().length).toBe(0);
    expect(w.items(I.CUSHION_BASE + 6)).toBe(1);
  });

  it('are saved and loaded with the world', () => {
    const w = world();
    w.sim.spawnCushion(4, GROUND + 1, 4, 9, Math.PI / 2);
    const saved = w.sim.fixtures().filter((f) => f.k === 'cushion');
    expect(saved.length).toBe(1);
    const w2 = world();
    w2.sim.loadFixtures(saved);
    const c = w2.cushions()[0] as Entity;
    expect([c.x, c.y, c.z, c.cc]).toEqual([4.5, GROUND + 1, 4.5, 9]);
  });
});

describe('straw bed', () => {
  it('crafts four from three hay bales and stacks to 16', () => {
    const h = { id: B.HAY_BLOCK, count: 1 };
    expect(craft([h, h, h])).toEqual({ id: STRAW_BED, count: 4 });
    expect(getItem(STRAW_BED)?.maxStack).toBe(16);
    expect(isBed(STRAW_BED)).toBe(true);
    expect(customBoxes(makeBlock(STRAW_BED, 0))[0][4]).toBeLessThan(0.5);
  });

  const placeBed = (w: ReturnType<typeof world>, x: number, z: number) => {
    w.raw(x, GROUND + 1, z + 1, makeBlock(STRAW_BED, 2));
    w.raw(x, GROUND + 1, z, makeBlock(STRAW_BED, 2 | BED_HEAD));
  };

  it('lets you sleep without moving your spawn and falls apart when you get up', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    placeBed(w, 1, 0);
    w.sim.setTime(18000);
    expect(w.sim.use(p, 1, GROUND + 1, 1, 0, 1, 0)).toBe(true);
    expect(p.sleep).toBeTruthy();
    expect(p.bedAt).toBeUndefined();
    w.sim.wake(p, false);
    expect(blockId(w.get(1, GROUND + 1, 0))).toBe(0);
    expect(blockId(w.get(1, GROUND + 1, 1))).toBe(0);
    expect(w.items(STRAW_BED)).toBe(0);
  });

  it('falls apart without exploding outside the Overworld', () => {
    const w = world(), X = NETHER_X + 8, p = w.add('a', X + 0.5, 0.5);
    w.raw(X, GROUND + 1, 1, makeBlock(STRAW_BED, 2));
    w.raw(X, GROUND + 1, 0, makeBlock(STRAW_BED, 2 | BED_HEAD));
    w.events.length = 0;
    expect(w.sim.use(p, X, GROUND + 1, 1, 0, 1, 0)).toBe(true);
    expect(blockId(w.get(X, GROUND + 1, 0))).toBe(0);
    expect(blockId(w.get(X, GROUND + 1, 1))).toBe(0);
    expect(w.events.some((e) => e.e === 'boom')).toBe(false);
    expect(p.health).toBe(20);
  });

  it('keeps a normal bed setting your spawn', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    w.raw(1, GROUND + 1, 1, makeBlock(1293, 2));
    w.raw(1, GROUND + 1, 0, makeBlock(1293, 2 | BED_HEAD));
    w.sim.setTime(18000);
    w.sim.use(p, 1, GROUND + 1, 1, 0, 1, 0);
    expect(p.bedAt).toEqual([1, GROUND + 1, 0]);
  });
});

describe('v84 release', () => {
  it('bumps the version and protocol', () => {
    expect(GAME_VERSION.localeCompare('0.84.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(70);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(70);
    expect(RECIPES.some((r) => r.result === STRAW_BED)).toBe(true);
  });
});
