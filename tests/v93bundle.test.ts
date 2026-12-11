import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, COLORS } from '../src/core/blocks';
import { I, getItem, dyeId } from '../src/core/items';
import { emptyInv, craftResult, applyInvOp as applyOp, validStack, cloneStack, invHash, ItemStack, PlayerInv } from '../src/core/inventory';
import { BUNDLE_MAX, bundleWeight, isBundle, bundleId, bundleInsert, bundleTake } from '../src/core/bundle';
import { defaultItemTexture } from '../src/resources/DefaultTextures';

const G = 64;
const ctx = (inv: PlayerInv) => ({ inv, container: null, containerKind: null, creative: false, drop: () => {} } as never);

describe('bundle items', () => {
  it('come plain and in sixteen colours, from string and leather, dyed like Java', () => {
    expect(getItem(I.BUNDLE)?.name).toBe('Bundle');
    expect(getItem(I.BUNDLE)?.maxStack).toBe(1);
    for (const c of COLORS) { expect(isBundle(bundleId(c))).toBe(true); expect(defaultItemTexture(getItem(bundleId(c))!.texture)).toBeTruthy(); }
    expect(defaultItemTexture('bundle')).toBeTruthy();
    const inv = emptyInv(); inv.craftSize = 3;
    inv.craft[1] = { id: I.STRING, count: 1 }; inv.craft[4] = { id: I.LEATHER, count: 1 };
    expect(craftResult(inv)?.stack).toEqual({ id: I.BUNDLE, count: 1 });
    const inv2 = emptyInv(); inv2.craftSize = 3;
    inv2.craft[0] = { id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 3 }] }; inv2.craft[1] = { id: dyeId('red'), count: 1 };
    const out = craftResult(inv2)?.stack;
    expect(out?.id).toBe(bundleId('red'));
  });
});

describe('weight like Java', () => {
  it('holds 64 of a 64-stack item, 16 of a 16-stack item, one tool, and counts nested bundles as 4 plus contents', () => {
    const b: ItemStack = { id: I.BUNDLE, count: 1 };
    expect(bundleInsert(b, { id: I.STICK, count: 64 })).toBe(64);
    expect(bundleWeight(b)).toBe(BUNDLE_MAX);
    expect(bundleInsert(b, { id: I.STICK, count: 1 })).toBe(0);
    const c: ItemStack = { id: I.BUNDLE, count: 1 };
    expect(bundleInsert(c, { id: I.ENDER_PEARL, count: 16 })).toBe(16);
    expect(bundleWeight(c)).toBe(64);
    const d: ItemStack = { id: I.BUNDLE, count: 1 };
    expect(bundleInsert(d, { id: I.BOW, count: 1 })).toBe(1);
    expect(bundleInsert(d, { id: I.STICK, count: 1 })).toBe(0);
    const outer: ItemStack = { id: I.BUNDLE, count: 1 }, inner: ItemStack = { id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 10 }] };
    expect(bundleInsert(outer, inner)).toBe(1);
    expect(bundleWeight(outer)).toBe(14);
  });

  it('refuses shulker boxes and puts the newest stack first, merging same items', () => {
    const b: ItemStack = { id: I.BUNDLE, count: 1 };
    const s: ItemStack = { id: I.BUNDLE, count: 1 };
    const shulker = [...Array(3000).keys()].find((i) => /shulker_box$/.test(getItem(i)?.key ?? ''))!;
    expect(bundleInsert(s, { id: shulker, count: 1 })).toBe(0);
    bundleInsert(s, { id: I.STICK, count: 2 });
    bundleInsert(s, { id: I.FLINT, count: 1 });
    bundleInsert(s, { id: I.STICK, count: 3 });
    expect(s.bd).toEqual([{ id: I.STICK, count: 5 }, { id: I.FLINT, count: 1 }]);
    expect(bundleTake(s)).toEqual({ id: I.STICK, count: 5 });
    expect(s.bd).toEqual([{ id: I.FLINT, count: 1 }]);
  });
});

describe('inventory clicks like Java', () => {
  it('right-clicking an item with a bundle on the cursor scoops it in', () => {
    const inv = emptyInv();
    inv.cursor = { id: I.BUNDLE, count: 1 };
    inv.slots[0] = { id: I.STICK, count: 20 };
    applyOp(ctx(inv), { t: 'click', s: { c: 'inv', i: 0 }, b: 1 });
    expect(inv.slots[0]).toBeNull();
    expect(inv.cursor?.bd).toEqual([{ id: I.STICK, count: 20 }]);
  });

  it('right-clicking a bundle with items on the cursor puts them in, and with an empty cursor takes the newest out', () => {
    const inv = emptyInv();
    inv.slots[0] = { id: I.BUNDLE, count: 1 };
    inv.cursor = { id: I.FLINT, count: 5 };
    applyOp(ctx(inv), { t: 'click', s: { c: 'inv', i: 0 }, b: 1 });
    expect(inv.cursor).toBeNull();
    expect(inv.slots[0]?.bd).toEqual([{ id: I.FLINT, count: 5 }]);
    applyOp(ctx(inv), { t: 'click', s: { c: 'inv', i: 0 }, b: 1 });
    expect(inv.cursor).toEqual({ id: I.FLINT, count: 5 });
    expect(inv.slots[0]?.bd).toBeUndefined();
  });

  it('right-clicking an empty slot with a bundle on the cursor drops one stack into it', () => {
    const inv = emptyInv();
    inv.cursor = { id: I.BUNDLE, count: 1, bd: [{ id: I.FLINT, count: 2 }, { id: I.STICK, count: 1 }] };
    applyOp(ctx(inv), { t: 'click', s: { c: 'inv', i: 5 }, b: 1 });
    expect(inv.slots[5]).toEqual({ id: I.FLINT, count: 2 });
    expect(inv.cursor?.bd).toEqual([{ id: I.STICK, count: 1 }]);
  });

  it('keeps contents through cloning, validation and the inventory hash', () => {
    const s: ItemStack = { id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 4 }] };
    expect(validStack(s)).toBe(true);
    expect(cloneStack(s)).toEqual(s);
    expect(validStack({ id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 64 }, { id: I.STICK, count: 64 }] })).toBe(false);
    const a = emptyInv(), b = emptyInv();
    a.slots[0] = { id: I.BUNDLE, count: 1 }; b.slots[0] = { id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 1 }] };
    expect(invHash(a)).not.toBe(invHash(b));
  });
});

describe('using a bundle', () => {
  it('empties it in front of you', () => {
    const gen = new WorldGenerator(95, null);
    const blocks = new Map<string, number>();
    const store: WorldStore = { getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) ?? (y < G ? B.STONE : 0), setBlock: (x, y, z, v) => { blocks.set(`${x},${y},${z}`, v); }, isLoaded: () => true };
    const sim = new WorldSim({ seed: 95, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
    const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 0.5 });
    sim.addPlayer(p);
    p.inv.slots[p.inv.selected] = { id: I.BUNDLE, count: 1, bd: [{ id: I.STICK, count: 3 }, { id: I.FLINT, count: 1 }] };
    sim.setNow(1e6);
    expect(sim.shootBow(p, 1, 0, 0)).toBe(true);
    expect(p.inv.slots[p.inv.selected]?.bd).toBeUndefined();
    const dropped = [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!);
    expect(dropped).toEqual(expect.arrayContaining([{ id: I.STICK, count: 3 }, { id: I.FLINT, count: 1 }]));
  });
});
