import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, BLOCKS, COPPER_IDS, BULB_UNLIT, BULB_POWERED, makeBlock, blockMeta, bid, emitOf, CAVE_TEX } from '../src/core/blocks';
import { I, getItem, ITEM_BY_KEY } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { copperState } from '../src/core/copper';
import { hasDefaultTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world() {
  const gen = new WorldGenerator(89, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 89, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5;
  return { sim, p, at: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}
const pre = ['', 'exposed_', 'weathered_', 'oxidized_'];

describe('copper bulbs', () => {
  it('come in every stage, waxed or not, with Java names and all four looks', () => {
    expect(COPPER_IDS.bulb[0][0]).toBe(B.COPPER_LAMP);
    expect(getItem(B.COPPER_LAMP)?.name).toBe('Copper Bulb');
    expect(ITEM_BY_KEY.get('copper_bulb')?.id).toBe(B.COPPER_LAMP);
    for (let s = 0; s < 4; s++) {
      expect(getItem(COPPER_IDS.bulb[0][s])?.name).toBe(`${s ? ['', 'Exposed ', 'Weathered ', 'Oxidized '][s] : ''}Copper Bulb`);
      expect(getItem(COPPER_IDS.bulb[1][s])?.name.startsWith('Waxed ')).toBe(true);
      if (s) expect(BLOCKS[COPPER_IDS.bulb[0][s]].key).toBe(`${pre[s]}copper_bulb`);
      for (const st of ['', '_lit', '_powered', '_lit_powered']) { const t = `${pre[s]}copper_bulb${st}`; expect(CAVE_TEX).toContain(t); expect(hasDefaultTexture(t)).toBe(true); }
    }
  });

  it('give Java light by stage, and none when off', () => {
    expect([0, 1, 2, 3].map((s) => emitOf(makeBlock(COPPER_IDS.bulb[0][s], 0)))).toEqual([15, 12, 8, 4]);
    expect(emitOf(makeBlock(COPPER_IDS.bulb[1][2], 0))).toBe(8);
    expect(emitOf(makeBlock(COPPER_IDS.bulb[0][0], BULB_UNLIT))).toBe(0);
  });

  it('keep bulbs already in worlds lit, and place new ones off', () => {
    const w = world();
    w.p.inv.slots[w.p.inv.selected] = { id: COPPER_IDS.bulb[0][1], count: 1 };
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(true);
    expect(blockMeta(w.at(0, G, 0)) & BULB_UNLIT).toBe(BULB_UNLIT);
  });

  it('toggle on each rising redstone edge and hold while the signal stays', () => {
    const w = world();
    const id = COPPER_IDS.bulb[0][0];
    w.set(0, G, 0, makeBlock(id, BULB_UNLIT));
    w.set(1, G, 0, makeBlock(B.LEVER, 0));
    const lit = () => !(blockMeta(w.at(0, G, 0)) & BULB_UNLIT);
    w.sim.rs.use(1, G, 0, w.at(1, G, 0));
    expect(lit()).toBe(true);
    expect(blockMeta(w.at(0, G, 0)) & BULB_POWERED).toBe(BULB_POWERED);
    w.sim.rs.use(1, G, 0, w.at(1, G, 0));
    expect(lit()).toBe(true);
    w.sim.rs.use(1, G, 0, w.at(1, G, 0));
    expect(lit()).toBe(false);
    expect(bid(w.at(0, G, 0))).toBe(id);
  });

  it('feed comparators 15 when lit', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(COPPER_IDS.bulb[0][2], 0));
    expect((w.sim.rs as unknown as { analogAt: (x: number, y: number, z: number) => number }).analogAt(0, G, 0)).toBe(15);
    w.set(0, G, 0, makeBlock(COPPER_IDS.bulb[0][2], BULB_UNLIT));
    expect((w.sim.rs as unknown as { analogAt: (x: number, y: number, z: number) => number }).analogAt(0, G, 0)).toBe(0);
  });

  it('weather, wax and scrape like other copper, keeping their state', () => {
    expect(copperState(makeBlock(COPPER_IDS.bulb[0][1], BULB_UNLIT))).toEqual({ s: 1, w: false });
    const w = world();
    w.set(0, G, 0, makeBlock(COPPER_IDS.bulb[0][2], BULB_UNLIT));
    w.p.inv.slots[w.p.inv.selected] = { id: I.HONEYCOMB, count: 1 };
    w.sim.use(w.p, 0, G, 0, 0, 1, 0);
    expect(w.at(0, G, 0)).toBe(makeBlock(COPPER_IDS.bulb[1][2], BULB_UNLIT));
  });

  it('craft like Java from copper, a blaze rod and redstone', () => {
    for (let wx = 0; wx < 2; wx++) for (let s = 0; s < 4; s++) {
      const C = COPPER_IDS.block[wx][s];
      const inv = emptyInv(); inv.craftSize = 3;
      [null, C, null, C, I.BLAZE_ROD, C, null, I.REDSTONE, null].forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; });
      expect(craftResult(inv)?.stack).toEqual({ id: COPPER_IDS.bulb[wx][s], count: 4 });
    }
  });
});

describe('v89 release', () => {
  it('bumps the version', () => {
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(89);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(75);
  });
});
