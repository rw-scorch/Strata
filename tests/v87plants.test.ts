import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, BLOCKS, OB, XV, makeBlock, blockMeta, bid, isSolid } from '../src/core/blocks';
import { I, getItem, ITEM_BY_KEY, dyeId } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { hasDefaultTexture, defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world(top = B.GRASS) {
  const gen = new WorldGenerator(87, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 1 ? B.STONE : y === G - 1 ? top : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 87, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5;
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const hold = (id: number | null, count = 1) => { p.inv.slots[p.inv.selected] = id === null ? null : { id, count }; };
  const tick = (x: number, y: number, z: number, n = 1) => { for (let i = 0; i < n; i++) { const v = store.getBlock(x, y, z); priv.randomTick(x, y, z, v, bid(v)); } };
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  return { sim, p, at: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), priv, hold, tick, items };
}
const craft = (grid: (number | null)[]) => { const inv = emptyInv(); inv.craftSize = 3; grid.forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; }); return craftResult(inv)?.stack ?? null; };
const one = (id: number) => craft([id, null, null, null, null, null, null, null, null]);

describe('v87 plant blocks', () => {
  it('defines each plant with its Java key, name and textures', () => {
    const want: [number, string, string][] = [
      [OB.MELON_STEM, 'melon_stem', 'Melon Stem'], [OB.PUMPKIN_STEM, 'pumpkin_stem', 'Pumpkin Stem'],
      [OB.ATTACHED_MELON_STEM, 'attached_melon_stem', 'Attached Melon Stem'], [OB.ATTACHED_PUMPKIN_STEM, 'attached_pumpkin_stem', 'Attached Pumpkin Stem'],
      [OB.COCOA, 'cocoa', 'Cocoa'], [OB.PINK_PETALS, 'pink_petals', 'Pink Petals'], [OB.WILDFLOWERS, 'wildflowers', 'Wildflowers'],
      [OB.WITHER_ROSE, 'wither_rose', 'Wither Rose'], [OB.BUSH, 'bush', 'Bush'], [OB.FIREFLY_BUSH, 'firefly_bush', 'Firefly Bush'],
      [OB.SHORT_DRY_GRASS, 'short_dry_grass', 'Short Dry Grass'], [OB.TALL_DRY_GRASS, 'tall_dry_grass', 'Tall Dry Grass'], [OB.CACTUS_FLOWER, 'cactus_flower', 'Cactus Flower'],
    ];
    for (const [id, key, name] of want) {
      expect(BLOCKS[id].key).toBe(key);
      expect(BLOCKS[id].name).toBe(name);
      for (const t of new Set(Object.values(BLOCKS[id].faces))) expect(hasDefaultTexture(t as string)).toBe(true);
    }
    for (const t of ['cocoa_stage0', 'cocoa_stage1', 'cocoa_stage2']) expect(hasDefaultTexture(t)).toBe(true);
    for (const id of [OB.MELON_STEM, OB.ATTACHED_PUMPKIN_STEM, OB.COCOA]) expect(BLOCKS[id].category).toBe('hidden');
    expect(getItem(I.MELON_SEEDS)?.key).toBe('melon_seeds');
    expect(getItem(I.PUMPKIN_SEEDS)?.name).toBe('Pumpkin Seeds');
    expect(defaultItemTexture('melon_seeds')).not.toBeNull();
    expect(defaultItemTexture('pumpkin_seeds')).not.toBeNull();
    expect(ITEM_BY_KEY.get('cocoa_beans')?.id).toBe(I.COCOA_BEANS);
    expect(BLOCKS[OB.FIREFLY_BUSH].lightEmit).toBe(2);
    expect(BLOCKS[OB.BUSH].tint).toBe('grass');
  });

  it('crafts seeds and dyes like Java', () => {
    expect(one(I.MELON_SLICE)).toEqual({ id: I.MELON_SEEDS, count: 1 });
    expect(one(B.PUMPKIN)).toEqual({ id: I.PUMPKIN_SEEDS, count: 4 });
    expect(one(OB.PINK_PETALS)).toEqual({ id: dyeId('pink'), count: 1 });
    expect(one(OB.CACTUS_FLOWER)).toEqual({ id: dyeId('pink'), count: 1 });
    expect(one(OB.WILDFLOWERS)).toEqual({ id: dyeId('yellow'), count: 1 });
    expect(one(OB.WITHER_ROSE)).toEqual({ id: dyeId('black'), count: 1 });
  });
});

describe('melon and pumpkin stems', () => {
  it('plant only on farmland, grow, bear fruit and attach to it', () => {
    const w = world();
    w.hold(I.MELON_SEEDS, 2);
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(false);
    w.set(0, G - 1, 0, makeBlock(B.FARMLAND, 7));
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(true);
    expect(bid(w.at(0, G, 0))).toBe(OB.MELON_STEM);
    expect(blockMeta(w.at(0, G, 0)) & 7).toBe(0);
    w.tick(0, G, 0, 600);
    const fruits = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => bid(w.at(dx, G, dz)) === 251);
    expect(fruits.length).toBe(1);
    expect(bid(w.at(0, G, 0))).toBe(OB.ATTACHED_MELON_STEM);
    const [fx, fz] = fruits[0];
    w.sim.breakBlock(fx, G, fz, w.p);
    expect(bid(w.at(0, G, 0))).toBe(OB.MELON_STEM);
    expect(blockMeta(w.at(0, G, 0)) & 7).toBe(7);
  });

  it('take bone meal until fully grown and drop up to three seeds', () => {
    const w = world();
    w.set(0, G - 1, 0, makeBlock(B.FARMLAND, 7));
    w.set(0, G, 0, makeBlock(OB.PUMPKIN_STEM, 0));
    expect(w.sim.applyBoneMeal(0, G, 0)).toBe(true);
    const a = blockMeta(w.at(0, G, 0)) & 7;
    expect(a).toBeGreaterThanOrEqual(2);
    expect(a).toBeLessThanOrEqual(5);
    w.set(0, G, 0, makeBlock(OB.PUMPKIN_STEM, 7));
    expect(w.sim.applyBoneMeal(0, G, 0)).toBe(false);
    let total = 0;
    for (let i = 0; i < 40; i++) { const d = (w.sim as unknown as { blockDrops: (v: number, s: null, n: boolean) => { id: number; count: number }[] }).blockDrops(makeBlock(OB.PUMPKIN_STEM, 7), null, false); for (const s of d) { expect(s.id).toBe(I.PUMPKIN_SEEDS); expect(s.count).toBeLessThanOrEqual(3); total += s.count; } }
    expect(total).toBeGreaterThan(40);
  });

  it('pop off when their farmland is broken', () => {
    const w = world();
    w.set(0, G - 1, 0, makeBlock(B.FARMLAND, 7));
    w.set(0, G, 0, makeBlock(OB.ATTACHED_PUMPKIN_STEM, 1));
    w.set(1, G, 0, makeBlock(B.PUMPKIN));
    w.sim.breakBlock(0, G - 1, 0, w.p);
    expect(bid(w.at(0, G, 0))).toBe(0);
  });
});

describe('carving pumpkins', () => {
  it('drops four pumpkin seeds like Java', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(B.PUMPKIN));
    w.hold(I.SHEARS);
    w.sim.use(w.p, 0, G, 0, 0, 0, 1);
    expect(w.items(I.PUMPKIN_SEEDS)).toBe(4);
    expect(w.items(I.SEEDS)).toBe(0);
  });
});

describe('cocoa', () => {
  it('plants on the side of jungle logs only and grows to three pods', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(B.JUNGLE_LOG));
    w.set(3, G, 0, makeBlock(B.OAK_LOG));
    w.hold(I.COCOA_BEANS, 4);
    expect(w.sim.use(w.p, 0, G, 0, 0, 0, 1)).toBe(true);
    expect(bid(w.at(0, G, 1))).toBe(OB.COCOA);
    expect(w.sim.use(w.p, 0, G, 0, 0, 1, 0)).toBe(false);
    expect(w.sim.use(w.p, 3, G, 0, 0, 0, 1)).toBe(false);
    w.tick(0, G, 1, 200);
    expect((blockMeta(w.at(0, G, 1)) >> 2) & 3).toBe(2);
    w.sim.breakBlock(0, G, 1, w.p);
    expect(w.items(I.COCOA_BEANS)).toBe(3);
  });

  it('pops off when its log is removed and grows one stage with bone meal', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(B.JUNGLE_LOG));
    w.hold(I.COCOA_BEANS, 1);
    w.sim.use(w.p, 0, G, 0, 0, 0, 1);
    expect(w.sim.applyBoneMeal(0, G, 1)).toBe(true);
    expect((blockMeta(w.at(0, G, 1)) >> 2) & 3).toBe(1);
    w.sim.breakBlock(0, G, 0, w.p);
    expect(bid(w.at(0, G, 1))).toBe(0);
    expect(w.items(I.COCOA_BEANS)).toBe(1);
  });
});

describe('flower beds', () => {
  it('stack pink petals up to four, bone meal adds one and then drops copies', () => {
    const w = world();
    w.hold(OB.PINK_PETALS, 8);
    w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0);
    w.sim.use(w.p, 0, G, 0, 0, 1, 0);
    expect(bid(w.at(0, G, 0))).toBe(OB.PINK_PETALS);
    expect((blockMeta(w.at(0, G, 0)) & 3) + 1).toBe(2);
    w.sim.applyBoneMeal(0, G, 0); w.sim.applyBoneMeal(0, G, 0);
    expect((blockMeta(w.at(0, G, 0)) & 3) + 1).toBe(4);
    w.sim.applyBoneMeal(0, G, 0);
    expect(w.items(OB.PINK_PETALS)).toBe(1);
    w.sim.breakBlock(0, G, 0, w.p);
    expect(w.items(OB.PINK_PETALS)).toBe(5);
  });

  it('grow on bone-mealed grass in matching biomes', () => {
    const w = world();
    (w.sim as unknown as { biomeIdAt: () => string }).biomeIdAt = () => 'cherry_grove';
    for (let i = 0; i < 6; i++) w.sim.applyBoneMeal(0, G - 1, 0);
    let petals = 0;
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if (bid(w.at(x, G, z)) === OB.PINK_PETALS) petals++;
    expect(petals).toBeGreaterThan(0);
  });
});

describe('wither rose', () => {
  it('grows on soil and in the Nether, and withers players who walk into it', () => {
    const w = world();
    w.hold(OB.WITHER_ROSE, 3);
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(true);
    w.set(2, G - 1, 0, makeBlock(B.EXT, XV.NETHERRACK));
    expect(w.sim.use(w.p, 2, G - 1, 0, 0, 1, 0)).toBe(true);
    w.set(4, G - 1, 0, B.STONE);
    expect(w.sim.use(w.p, 4, G - 1, 0, 0, 1, 0)).toBe(false);
    w.p.x = 0.5; w.p.y = G; w.p.z = 0.5;
    w.priv.touchPlants(w.p);
    expect(w.p.witherT ?? 0).toBeGreaterThan(0);
    w.p.witherT = 0; w.p.mode = 'creative';
    w.priv.touchPlants(w.p);
    expect(w.p.witherT ?? 0).toBe(0);
  });

  it('springs up where the Wither kills a mob', () => {
    const w = world();
    const m = w.sim.spawnMob('woolhorn' as never, 0.5, G, 2.5)!;
    m.witherHit = true;
    w.sim.hurtMob(m, 100, null, 0, 0);
    expect(bid(w.at(0, G, 2))).toBe(OB.WITHER_ROSE);
  });
});

describe('bushes, dry grass and cactus flowers', () => {
  it('drop like Java: bushes and dry grass need shears, firefly bushes always drop', () => {
    const w = world();
    for (const id of [OB.BUSH, OB.SHORT_DRY_GRASS, OB.TALL_DRY_GRASS]) {
      expect(w.priv.blockDrops(makeBlock(id), null, false)).toEqual([]);
      expect(w.priv.blockDrops(makeBlock(id), { id: I.SHEARS, count: 1 }, false)).toEqual([{ id, count: 1 }]);
    }
    expect(w.priv.blockDrops(makeBlock(OB.FIREFLY_BUSH), null, false)).toEqual([{ id: OB.FIREFLY_BUSH, count: 1 }]);
    expect(w.priv.blockDrops(makeBlock(OB.CACTUS_FLOWER), null, false)).toEqual([{ id: OB.CACTUS_FLOWER, count: 1 }]);
  });

  it('dry grass sits on sand; bone meal turns short into tall and spreads tall', () => {
    const w = world(B.SAND);
    w.hold(OB.SHORT_DRY_GRASS, 1);
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(true);
    expect(w.sim.applyBoneMeal(0, G, 0)).toBe(true);
    expect(bid(w.at(0, G, 0))).toBe(OB.TALL_DRY_GRASS);
    for (let i = 0; i < 6; i++) w.sim.applyBoneMeal(0, G, 0);
    let short = 0;
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if (bid(w.at(x, G, z)) === OB.SHORT_DRY_GRASS) short++;
    expect(short).toBeGreaterThan(0);
  });

  it('bushes and firefly bushes spread with bone meal', () => {
    const w = world();
    for (const id of [OB.BUSH, OB.FIREFLY_BUSH]) {
      w.set(0, G, 0, makeBlock(id));
      for (let i = 0; i < 6; i++) w.sim.applyBoneMeal(0, G, 0);
      let n = 0;
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) if ((x || z) && bid(w.at(x, G, z)) === id) n++;
      expect(n).toBeGreaterThan(0);
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) w.set(x, G, z, 0);
    }
  });

  it('cacti grow flowers after their ninth random tick, and flowers sit on cacti', () => {
    const w = world(B.SAND);
    let flowers = 0;
    for (let t = 0; t < 60; t++) {
      w.set(0, G, 0, makeBlock(B.CACTUS, 8));
      w.set(0, G + 1, 0, 0);
      w.tick(0, G, 0);
      if (bid(w.at(0, G + 1, 0)) === OB.CACTUS_FLOWER) flowers++;
      else expect(blockMeta(w.at(0, G, 0)) & 15).toBe(9);
    }
    expect(flowers).toBeGreaterThan(0);
    expect(flowers).toBeLessThan(25);
    w.set(0, G, 0, makeBlock(B.CACTUS, 8)); w.set(0, G + 1, 0, 0);
    w.set(1, G + 1, 0, B.STONE);
    for (let t = 0; t < 30; t++) { w.set(0, G, 0, makeBlock(B.CACTUS, 8)); w.tick(0, G, 0); expect(bid(w.at(0, G + 1, 0))).toBe(0); }
    expect(isSolid(makeBlock(OB.CACTUS_FLOWER))).toBe(false);
  });
});

describe('v87 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.87.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(73);
  });
});
