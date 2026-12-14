import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, XV, X, SHELF_BASE, SHELF_WOODS, SHELF_POWERED, SHELF_CHAIN_SHIFT, STRIPPED_CRIMSON_STEM, blockId, blockMeta, makeBlock, strippedOf, BLOCKS, customBoxes } from '../src/core/blocks';
import { I, getItem, fuelSeconds } from '../src/core/items';
import { findRecipe } from '../src/core/crafting';
import { pushReaction } from '../src/core/sim/redstone';
import { hasDefaultTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64, OAK = SHELF_BASE;
function world() {
  const gen = new WorldGenerator(94, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 94, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: -1.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = -1.5;
  const hold = (id: number | null, count = 1) => { p.inv.slots[p.inv.selected] = id === null ? null : { id, count }; };
  const shelf = (x = 0, f = 0) => sim.setBlock(x, G, 0, makeBlock(OAK, f));
  const tap = (x: number, hx: number) => sim.use(p, x, G, 0, 0, 0, -1, false, 0.5, hx, 0);
  const items = (x = 0) => (sim.getBlockEntity(x, G, 0)?.items ?? []).map((s) => s?.id ?? 0);
  return { sim, p, hold, shelf, tap, items, step: (n = 1) => { for (let i = 0; i < n; i++) sim.tick(); } };
}

describe('shelves', () => {
  it('come in every Java wood plus poplar, six from six stripped logs', () => {
    expect(SHELF_WOODS.length).toBe(13);
    const log = { id: BLOCKS.find((b) => b?.key === 'stripped_oak_log')!.id, count: 1 };
    const grid = [log, log, log, null, null, null, log, log, log];
    const r = findRecipe(grid, 3);
    expect(r?.result).toBe(OAK);
    expect(r?.count).toBe(6);
    expect(findRecipe([log, log, log, log, log, log, null, null, null], 3)?.result).not.toBe(OAK);
    for (let i = 0; i < SHELF_WOODS.length; i++) {
      expect(getItem(SHELF_BASE + i)?.name).toMatch(/Shelf$/);
      expect(hasDefaultTexture(`${SHELF_WOODS[i]}_shelf`)).toBe(true);
    }
  });

  it('need stripped crimson and warped stems, made with an axe', () => {
    expect(blockId(strippedOf(X(XV.CRIMSON_STEM))!)).toBe(STRIPPED_CRIMSON_STEM);
    const st = { id: STRIPPED_CRIMSON_STEM, count: 1 };
    expect(findRecipe([st, st, st, null, null, null, st, st, st], 3)?.result).toBe(SHELF_BASE + SHELF_WOODS.indexOf('crimson'));
  });

  it('burn as fuel for 15 seconds, cannot be pushed, and have the Java shape', () => {
    expect(fuelSeconds(OAK)).toBe(15);
    expect(fuelSeconds(SHELF_BASE + SHELF_WOODS.indexOf('warped'))).toBe(0);
    expect(pushReaction(makeBlock(OAK))).toBe('block');
    expect(customBoxes(makeBlock(OAK, 0))).toContainEqual([0, 0, 13 / 16, 1, 1, 1]);
    expect(customBoxes(makeBlock(OAK, 2))).toContainEqual([0, 0, 0, 1, 1, 3 / 16]);
  });

  it('swap the held stack with the slot you point at, left to right as you see it', () => {
    const w = world();
    w.shelf();
    w.hold(I.AETHERITE, 5);
    w.tap(0, 0.9);
    expect(w.items()).toEqual([I.AETHERITE, 0, 0]);
    expect(w.p.inv.slots[w.p.inv.selected]).toBeNull();
    w.hold(I.STICK, 2);
    w.tap(0, 0.1);
    expect(w.items()).toEqual([I.AETHERITE, 0, I.STICK]);
    w.hold(I.APPLE, 1);
    w.tap(0, 0.9);
    expect(w.items()).toEqual([I.APPLE, 0, I.STICK]);
    expect(w.p.inv.slots[w.p.inv.selected]).toEqual({ id: I.AETHERITE, count: 5 });
    w.hold(null);
    w.tap(0, 0.5);
    expect(w.p.inv.slots[w.p.inv.selected]).toBeNull();
  });

  it('only react to the front face', () => {
    const w = world();
    w.shelf();
    w.hold(I.AETHERITE, 1);
    w.sim.use(w.p, 0, G, 0, 0, 1, 0, false, 0.5, 0.5, 0.5);
    expect(w.items()).toEqual([]);
  });

  it('keep your item in creative when you fill an empty slot', () => {
    const w = world();
    w.p.mode = 'creative';
    w.shelf();
    w.hold(I.EMERALD, 1);
    w.tap(0, 0.5);
    expect(w.items()).toEqual([0, I.EMERALD, 0]);
    expect(w.p.inv.slots[w.p.inv.selected]?.id).toBe(I.EMERALD);
  });

  it('drop what they hold when broken', () => {
    const w = world();
    w.shelf();
    w.hold(I.AETHERITE, 3);
    w.tap(0, 0.5);
    w.sim.setBlock(0, G, 0, 0);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item' && e.item?.id === I.AETHERITE && e.item.count === 3)).toBe(true);
  });

  it('give comparators 1, 2 and 4 for the left, middle and right slots', () => {
    const w = world();
    w.shelf();
    const sig = () => (w.sim as unknown as { rs: { h: { shelfSignal(x: number, y: number, z: number): number } } }).rs.h.shelfSignal(0, G, 0);
    w.hold(I.STICK, 1); w.tap(0, 0.9);
    expect(sig()).toBe(1);
    w.hold(I.STICK, 1); w.tap(0, 0.1);
    expect(sig()).toBe(5);
    w.hold(I.STICK, 1); w.tap(0, 0.5);
    expect(sig()).toBe(7);
  });

  it('are filled by hoppers left to right', () => {
    const w = world();
    w.shelf();
    w.sim.setBlock(0, G + 1, 0, makeBlock(B.HOPPER, 2));
    const hb = w.sim.ensureBlockEntity(0, G + 1, 0)!;
    hb.items[0] = { id: I.STICK, count: 3 };
    w.step(40);
    expect(w.items()[0]).toBe(I.STICK);
  });
});

describe('powered shelves', () => {
  const power = (w: ReturnType<typeof world>, x: number) => w.sim.setBlock(x, G - 1, 1, B.REDSTONE_BLOCK);

  it('light up when powered and swap all three items with the right end of the hotbar', () => {
    const w = world();
    w.shelf();
    w.sim.setBlock(0, G, 1, B.REDSTONE_BLOCK);
    w.step(2);
    expect(blockMeta(w.sim.get(0, G, 0)) & SHELF_POWERED).toBeTruthy();
    w.p.inv.slots[6] = { id: I.APPLE, count: 1 }; w.p.inv.slots[7] = { id: I.STICK, count: 4 }; w.p.inv.slots[8] = null;
    w.p.inv.slots[0] = { id: I.AETHERITE, count: 1 };
    w.tap(0, 0.5);
    expect(w.items()).toEqual([I.APPLE, I.STICK, 0]);
    expect(w.p.inv.slots[6]).toBeNull();
    expect(w.p.inv.slots[0]?.id).toBe(I.AETHERITE);
    void power;
  });

  it('chain up to three in a row facing the same way, and then swap the whole hotbar', () => {
    const w = world();
    for (const x of [0, 1, 2]) { w.shelf(x); w.sim.setBlock(x, G, 1, B.REDSTONE_BLOCK); }
    w.step(2);
    const chain = (x: number) => (blockMeta(w.sim.get(x, G, 0)) >> SHELF_CHAIN_SHIFT) & 3;
    expect([chain(2), chain(1), chain(0)]).toEqual([1, 2, 3]);
    for (let i = 0; i < 9; i++) w.p.inv.slots[i] = { id: I.STICK, count: i + 1 };
    w.tap(1, 0.5);
    expect(w.items(2).every((id) => id === I.STICK)).toBe(true);
    expect((w.sim.getBlockEntity(2, G, 0)!.items[0])?.count).toBe(1);
    expect((w.sim.getBlockEntity(0, G, 0)!.items[2])?.count).toBe(9);
    expect(w.p.inv.slots.slice(0, 9).every((s) => s === null)).toBe(true);
  });

  it('stop connecting and go dark when the power goes', () => {
    const w = world();
    for (const x of [0, 1]) { w.shelf(x); w.sim.setBlock(x, G, 1, B.REDSTONE_BLOCK); }
    w.step(2);
    expect((blockMeta(w.sim.get(1, G, 0)) >> SHELF_CHAIN_SHIFT) & 3).toBe(1);
    w.sim.setBlock(0, G, 1, 0);
    w.step(2);
    expect(blockMeta(w.sim.get(0, G, 0)) & SHELF_POWERED).toBe(0);
    expect((blockMeta(w.sim.get(1, G, 0)) >> SHELF_CHAIN_SHIFT) & 3).toBe(0);
  });

  it('only join shelves facing exactly the same way', () => {
    const w = world();
    w.shelf(0, 0); w.shelf(1, 2);
    for (const x of [0, 1]) w.sim.setBlock(x, G, 1, B.REDSTONE_BLOCK);
    w.step(2);
    expect((blockMeta(w.sim.get(0, G, 0)) >> SHELF_CHAIN_SHIFT) & 3).toBe(0);
  });
});

describe('v94 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.94.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(80);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(80);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(46);
  });
});
