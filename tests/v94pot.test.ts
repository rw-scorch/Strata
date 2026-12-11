import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, CB, SB, WB, VB, FLOWER_POT, blockId, blockMeta, makeBlock, customBoxes, BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { findRecipe } from '../src/core/crafting';
import { POT_PLANTS, potIndexFor, pottedPlant, POT_OPEN_EYE, POT_CLOSED_EYE } from '../src/core/pot';
import { pushReaction } from '../src/core/sim/redstone';
import { defaultItemTexture, hasDefaultTexture } from '../src/resources/DefaultTextures';

const G = 64;
function world() {
  const gen = new WorldGenerator(94, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 94, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 2.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 2.5;
  const hold = (id: number | null, count = 1) => { p.inv.slots[p.inv.selected] = id === null ? null : { id, count }; };
  const use = () => sim.use(p, 0, G, 0, 0, 1, 0);
  return { sim, p, hold, use, step: (n = 1) => { for (let i = 0; i < n; i++) sim.tick(); } };
}
const items = (sim: WorldSim) => [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id);

describe('flower pot block', () => {
  it('is crafted from three bricks in a V and drops itself', () => {
    const grid = [I.BRICK, null, I.BRICK, null, I.BRICK, null, null, null, null].map((id) => (id ? { id, count: 1 } : null));
    expect(findRecipe(grid, 3)?.result).toBe(FLOWER_POT);
    expect(getItem(FLOWER_POT)?.blockIcon).toBe(false);
    expect(defaultItemTexture('flower_pot')).toBeTruthy();
    expect(hasDefaultTexture('flower_pot')).toBe(true);
  });

  it('is 6x6x6 pixels, breaks instantly and is destroyed by pistons', () => {
    expect(customBoxes(makeBlock(FLOWER_POT))).toEqual([[5 / 16, 0, 5 / 16, 11 / 16, 6 / 16, 11 / 16]]);
    expect(BLOCKS[FLOWER_POT].hardness).toBe(0);
    expect(pushReaction(makeBlock(FLOWER_POT))).toBe('destroy');
  });

  it('takes every Java potted plant, each with a texture', () => {
    expect(POT_PLANTS.length).toBe(38);
    for (const pl of POT_PLANTS) {
      expect(getItem(pl.id), pl.key).toBeTruthy();
      expect(potIndexFor(pl.id)).toBeGreaterThan(0);
      expect(pottedPlant(potIndexFor(pl.id))?.id).toBe(pl.id);
    }
    for (const t of ['crimson_roots_pot', 'warped_roots_pot', 'bamboo_singleleaf', 'potted_azalea_bush_plant', 'potted_flowering_azalea_bush_top']) expect(hasDefaultTexture(t), t).toBe(true);
    expect(potIndexFor(B.DIRT)).toBe(0);
    expect(potIndexFor(B.SUGAR_CANE)).toBe(0);
  });
});

describe('planting and taking plants, as in Java', () => {
  it('plants a flower in an empty pot and uses it up', () => {
    const w = world();
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT));
    w.hold(B.POPPY, 3);
    expect(w.use()).toBe(true);
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(potIndexFor(B.POPPY));
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(2);
  });

  it('will not swap a plant into a full pot', () => {
    const w = world();
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT, potIndexFor(B.POPPY)));
    w.hold(B.DANDELION, 1);
    w.use();
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(potIndexFor(B.POPPY));
    expect(w.p.inv.slots[w.p.inv.selected]?.id).toBe(B.DANDELION);
  });

  it('gives the plant back to an empty hand or a hand holding anything else', () => {
    const w = world();
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT, potIndexFor(SB.CHERRY_SAPLING)));
    w.hold(null);
    w.use();
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(0);
    expect(w.p.inv.slots.some((s) => s?.id === SB.CHERRY_SAPLING)).toBe(true);
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT, potIndexFor(WB.BAMBOO)));
    w.hold(B.DIRT, 5);
    w.use();
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(0);
    expect(w.p.inv.slots.some((s) => s?.id === WB.BAMBOO)).toBe(true);
    expect(blockId(w.sim.get(0, G + 1, 0))).toBe(0);
  });

  it('keeps blocks from being placed on an empty pot', () => {
    const w = world();
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT));
    w.hold(B.DIRT, 5);
    w.use();
    expect(blockId(w.sim.get(0, G + 1, 0))).toBe(0);
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(5);
  });

  it('keeps the plant item in creative', () => {
    const w = world();
    w.p.mode = 'creative';
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT));
    w.hold(CB.AZALEA, 1);
    w.use();
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(potIndexFor(CB.AZALEA));
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(1);
  });

  it('drops both the pot and the plant when broken or washed away', () => {
    const w = world();
    expect(w.sim.blockDrops(makeBlock(FLOWER_POT, potIndexFor(B.CACTUS)), null, true).map((s) => s.id).sort()).toEqual([B.CACTUS, FLOWER_POT].sort());
    expect(w.sim.blockDrops(makeBlock(FLOWER_POT), null, true).map((s) => s.id)).toEqual([FLOWER_POT]);
  });

  it('potted eyeblossoms open at night and close by day', () => {
    const w = world();
    w.sim.setBlock(0, G, 0, makeBlock(FLOWER_POT, POT_CLOSED_EYE));
    const sim = w.sim as unknown as { isNight(): boolean; randomTick(x: number, y: number, z: number, v: number, id: number): void };
    sim.isNight = () => true;
    for (let i = 0; i < 40 && blockMeta(w.sim.get(0, G, 0)) !== POT_OPEN_EYE; i++) sim.randomTick(0, G, 0, w.sim.get(0, G, 0), FLOWER_POT);
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(POT_OPEN_EYE);
    sim.isNight = () => false;
    for (let i = 0; i < 40 && blockMeta(w.sim.get(0, G, 0)) !== POT_CLOSED_EYE; i++) sim.randomTick(0, G, 0, w.sim.get(0, G, 0), FLOWER_POT);
    expect(blockMeta(w.sim.get(0, G, 0))).toBe(POT_CLOSED_EYE);
    void VB; void items;
  });
});
