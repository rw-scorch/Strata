import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { B, BLOCKS, DOOR_KINDS, DOOR_BASE, doorId, isDoorBlock, isDoorId, makeBlock, blockMeta, bid, doorMeta, DOOR_UPPER, DOOR_OPEN, blockBox, SB, XB, XV, PB, VB, SPRITE_BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { blockFromState } from '../src/core/litematic';
import { defaultItemTexture, hasDefaultTexture } from '../src/resources/DefaultTextures';

const GROUND = 64;
function world() {
  const gen = new WorldGenerator(85, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 85, store, gen, difficulty: 'peaceful', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: GROUND, z: 3.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = GROUND; p.z = 3.5;
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  return { sim, p, at: store.getBlock, items };
}
const craft = (grid: ({ id: number; count: number } | null)[]) => { const inv = emptyInv(); inv.craftSize = 3; grid.forEach((s, i) => { inv.craft[i] = s; }); return craftResult(inv)?.stack ?? null; };
const column = (id: number) => [{ id, count: 1 }, { id, count: 1 }, null, { id, count: 1 }, { id, count: 1 }, null, { id, count: 1 }, { id, count: 1 }, null];

const PLANKS: Record<string, number> = {
  spruce: B.SPRUCE_PLANKS, birch: B.BIRCH_PLANKS, jungle: B.JUNGLE_PLANKS, acacia: SB.ACACIA_PLANKS, dark_oak: SB.DARK_OAK_PLANKS,
  cherry: SB.CHERRY_PLANKS, mangrove: SB.MANGROVE_PLANKS, crimson: XB + XV.CRIMSON_PLANKS, warped: XB + XV.WARPED_PLANKS,
  pale_oak: VB.PALE_OAK_PLANKS, bamboo: 1351, poplar: PB.POPLAR_PLANKS, iron: I.IRON_INGOT,
};

describe('doors for every wood', () => {
  it('defines each door with its Minecraft name, item and textures', () => {
    expect(DOOR_KINDS.length).toBe(13);
    DOOR_KINDS.forEach((w, i) => {
      const id = doorId(w);
      expect(id).toBe(DOOR_BASE + i);
      const d = BLOCKS[id];
      expect(d.key).toBe(`${w}_door`);
      expect(d.render).toBe('door');
      expect(d.faces.pz).toBe(`${w}_door_bottom`);
      expect(d.faces.py).toBe(`${w}_door_top`);
      expect(isDoorId(id)).toBe(true);
      expect(getItem(id)?.name).toMatch(/ Door$/);
      expect(SPRITE_BLOCKS).toContain(`${w}_door`);
      expect(defaultItemTexture(`${w}_door`)).not.toBeNull();
      expect(hasDefaultTexture(`${w}_door_top`)).toBe(true);
      expect(hasDefaultTexture(`${w}_door_bottom`)).toBe(true);
    });
    expect(getItem(doorId('dark_oak'))?.name).toBe('Dark Oak Door');
    expect(BLOCKS[doorId('iron')].interactive).toBe(false);
    expect(BLOCKS[doorId('iron')].tool).toBe('pickaxe');
  });

  it('crafts three doors from six matching planks, and oak doors only from oak', () => {
    for (const w of DOOR_KINDS) expect(craft(column(PLANKS[w]))).toEqual({ id: doorId(w), count: 3 });
    expect(craft(column(B.OAK_PLANKS))).toEqual({ id: I.DOOR, count: 3 });
  });

  it('places both halves, opens with a tap and keeps its wood', () => {
    const w = world();
    const id = doorId('cherry');
    w.p.inv.slots[w.p.inv.selected] = { id, count: 2 };
    expect(w.sim.use(w.p, 0, GROUND - 1, 0, 0, 1, 0)).toBe(true);
    const lo = w.at(0, GROUND, 0), hi = w.at(0, GROUND + 1, 0);
    expect(bid(lo)).toBe(id);
    expect(bid(hi)).toBe(id);
    expect(isDoorBlock(lo) && isDoorBlock(hi)).toBe(true);
    expect(blockMeta(hi) & DOOR_UPPER).toBe(DOOR_UPPER);
    w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.use(w.p, 0, GROUND + 1, 0, 0, 0, 1);
    expect(bid(w.at(0, GROUND, 0))).toBe(id);
    expect(blockMeta(w.at(0, GROUND, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
    expect(blockMeta(w.at(0, GROUND + 1, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
  });

  it('drops one door when broken and takes the other half with it', () => {
    const w = world();
    const id = doorId('warped');
    w.sim.setBlock(0, GROUND, 0, makeBlock(id, doorMeta(0, false, false)));
    w.sim.setBlock(0, GROUND + 1, 0, makeBlock(id, doorMeta(0, true, false)));
    w.sim.breakBlock(0, GROUND + 1, 0, w.p);
    expect(w.at(0, GROUND, 0)).toBe(0);
    expect(w.items(id)).toBe(1);
  });

  it('iron doors ignore taps but swing for redstone', () => {
    const w = world();
    const id = doorId('iron');
    w.sim.setBlock(0, GROUND, 0, makeBlock(id, doorMeta(0, false, false)));
    w.sim.setBlock(0, GROUND + 1, 0, makeBlock(id, doorMeta(0, true, false)));
    w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.use(w.p, 0, GROUND, 0, 0, 0, 1);
    expect(blockMeta(w.at(0, GROUND, 0)) & DOOR_OPEN).toBe(0);
    w.sim.setBlock(1, GROUND, 0, makeBlock(B.LEVER, 0));
    w.sim.rs.use(1, GROUND, 0, w.at(1, GROUND, 0));
    expect(bid(w.at(0, GROUND, 0))).toBe(id);
    expect(blockMeta(w.at(0, GROUND, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
    expect(blockMeta(w.at(0, GROUND + 1, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
  });

  it('has a thin door box, open or closed', () => {
    const closed = blockBox(makeBlock(doorId('birch'), doorMeta(0, false, false)))!;
    const open = blockBox(makeBlock(doorId('birch'), doorMeta(0, false, true)))!;
    expect(Math.min(closed[3] - closed[0], closed[5] - closed[2])).toBeCloseTo(3 / 16);
    expect(open).not.toEqual(closed);
  });

  it('imports Java doors from schematics', () => {
    const v = blockFromState('minecraft:jungle_door', { half: 'upper', facing: 'north', open: 'true' })!;
    expect(bid(v)).toBe(doorId('jungle'));
    expect(blockMeta(v) & (DOOR_UPPER | DOOR_OPEN)).toBe(DOOR_UPPER | DOOR_OPEN);
  });
});
