import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, canHarvest, breakTime } from '../src/core/sim/WorldSim';
import { B, BLOCKS, COPPER_IDS, COPPER_FAMILIES, COPPER_SHAPE0, copperTexKey, TRAPDOOR_WOODS2, TRAPDOOR2_BASE, isTrapdoor, isTrapdoorId, isDoorBlock, makeBlock, blockMeta, bid, doorMeta, trapdoorMeta, DOOR_UPPER, DOOR_OPEN, TD_OPEN, blockBox, slabItem, stairsItem, SHAPE_MATS, shapeBlock, SPRITE_BLOCKS, XB, XV, VB, PB, EB } from '../src/core/blocks';
import { I, getItem, ITEM_BY_KEY } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { copperState, withCopper, ageOdds } from '../src/core/copper';
import { blockFromState } from '../src/core/litematic';
import { hasDefaultTexture, defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world() {
  const gen = new WorldGenerator(86, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 86, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 3.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 3.5;
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const hold = (id: number | null, count = 1) => { p.inv.slots[p.inv.selected] = id === null ? null : { id, count }; };
  return { sim, p, at: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), priv, hold };
}
const craft = (grid: (number | null)[]) => { const inv = emptyInv(); inv.craftSize = 3; grid.forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; }); return craftResult(inv)?.stack ?? null; };
const cap = (s: string) => s.split('_').map((p) => p[0].toUpperCase() + p.slice(1)).join(' ');

describe('copper families', () => {
  it('defines every stage, waxed or not, with Java keys, names and textures', () => {
    expect(BLOCKS[COPPER_IDS.block[0][0]].key).toBe('copper_block');
    expect(BLOCKS[COPPER_IDS.cut[0][0]].key).toBe('cut_copper');
    const want: Record<string, string[]> = {
      block: ['copper_block', 'exposed_copper', 'weathered_copper', 'oxidized_copper'],
      cut: ['cut_copper', 'exposed_cut_copper', 'weathered_cut_copper', 'oxidized_cut_copper'],
      chiseled: ['chiseled_copper', 'exposed_chiseled_copper', 'weathered_chiseled_copper', 'oxidized_chiseled_copper'],
      grate: ['copper_grate', 'exposed_copper_grate', 'weathered_copper_grate', 'oxidized_copper_grate'],
      door: ['copper_door', 'exposed_copper_door', 'weathered_copper_door', 'oxidized_copper_door'],
      trapdoor: ['copper_trapdoor', 'exposed_copper_trapdoor', 'weathered_copper_trapdoor', 'oxidized_copper_trapdoor'],
    };
    for (const f of COPPER_FAMILIES.filter((f) => f !== 'bulb' && f !== 'chest')) for (let s = 0; s < 4; s++) {
      const id = COPPER_IDS[f][0][s], wid = COPPER_IDS[f][1][s];
      expect(BLOCKS[id].key).toBe(want[f][s]);
      expect(BLOCKS[wid].key).toBe(`waxed_${want[f][s]}`);
      expect(getItem(wid)?.name.startsWith('Waxed ')).toBe(true);
      expect(BLOCKS[wid].faces.pz).toBe(BLOCKS[id].faces.pz);
      const tex = f === 'door' ? [`${copperTexKey(f, s)}_top`, `${copperTexKey(f, s)}_bottom`] : [copperTexKey(f, s)];
      for (const t of tex) expect(hasDefaultTexture(t)).toBe(true);
    }
    expect(getItem(COPPER_IDS.block[1][0])?.name).toBe('Waxed Block of Copper');
    expect(getItem(COPPER_IDS.grate[0][2])?.name).toBe('Weathered Copper Grate');
    expect(getItem(COPPER_IDS.chiseled[1][3])?.name).toBe('Waxed Oxidized Chiseled Copper');
    expect(isDoorBlock(makeBlock(COPPER_IDS.door[1][2], 0))).toBe(true);
    expect(isTrapdoorId(COPPER_IDS.trapdoor[0][1])).toBe(true);
    for (let w = 0; w < 2; w++) for (let s = 0; s < 4; s++) { const k = BLOCKS[COPPER_IDS.door[w][s]].key; expect(SPRITE_BLOCKS).toContain(k); expect(defaultItemTexture(k)).not.toBeNull(); }
  });

  it('adds cut copper slabs and stairs for every stage', () => {
    expect(getItem(slabItem(COPPER_SHAPE0))?.key).toBe('exposed_cut_copper_slab');
    expect(getItem(stairsItem(COPPER_SHAPE0 + 6))?.key).toBe('waxed_oxidized_cut_copper_stairs');
    expect(getItem(slabItem(COPPER_SHAPE0 + 6))?.name).toBe('Waxed Oxidized Cut Copper Slab');
    for (let i = 0; i < SHAPE_MATS.length; i++) for (let j = i + 1; j < SHAPE_MATS.length; j++) expect(slabItem(i)).not.toBe(slabItem(j));
    expect(ITEM_BY_KEY.get('weathered_cut_copper_stairs')).toBeTruthy();
  });

  it('crafts like Java', () => {
    const [b0, b1] = [COPPER_IDS.block[0], COPPER_IDS.block[1]];
    expect(craft([b0[2], b0[2], null, b0[2], b0[2], null, null, null, null])).toEqual({ id: COPPER_IDS.cut[0][2], count: 4 });
    expect(craft([null, b0[1], null, b0[1], null, b0[1], null, b0[1], null])).toEqual({ id: COPPER_IDS.grate[0][1], count: 4 });
    expect(craft([null, b1[3], null, b1[3], null, b1[3], null, b1[3], null])).toEqual({ id: COPPER_IDS.grate[1][3], count: 4 });
    const slab = slabItem(COPPER_SHAPE0 + 1);
    expect(craft([slab, null, null, slab, null, null, null, null, null])).toEqual({ id: COPPER_IDS.chiseled[0][2], count: 1 });
    const C = I.COPPER_INGOT;
    expect(craft([C, C, null, C, C, null, C, C, null])).toEqual({ id: COPPER_IDS.door[0][0], count: 3 });
    expect(craft([C, C, null, C, C, null, null, null, null])).toEqual({ id: COPPER_IDS.trapdoor[0][0], count: 1 });
    expect(craft([I.HONEYCOMB, b0[1], null, null, null, null, null, null, null])).toEqual({ id: b1[1], count: 1 });
    expect(craft([COPPER_IDS.door[0][3], I.HONEYCOMB, null, null, null, null, null, null, null])).toEqual({ id: COPPER_IDS.door[1][3], count: 1 });
    expect(craft([b1[0], null, null, null, null, null, null, null, null])).toEqual({ id: C, count: 9 });
    const ex = COPPER_IDS.cut[0][1];
    expect(craft([ex, ex, ex, null, null, null, null, null, null])).toEqual({ id: slabItem(COPPER_SHAPE0), count: 6 });
  });
});

describe('breaking like Java', () => {
  it('copper doors drop with anything; other copper needs a stone pickaxe', () => {
    for (let w = 0; w < 2; w++) for (let st = 0; st < 4; st++) {
      const door = makeBlock(COPPER_IDS.door[w][st]);
      expect(canHarvest(door, null)).toBe(true);
      expect(breakTime(door, null, false)).toBeCloseTo(4.5);
      expect(breakTime(door, { id: 300, count: 1 }, false)).toBeLessThan(4.5);
      for (const f of ['block', 'cut', 'chiseled', 'grate', 'trapdoor'] as const) {
        const v = makeBlock(COPPER_IDS[f][w][st]);
        expect(canHarvest(v, { id: 300, count: 1 })).toBe(false);
        expect(canHarvest(v, { id: 305, count: 1 })).toBe(true);
      }
    }
  });
});

describe('weathering', () => {
  it('follows Java odds', () => {
    const m = new Map<string, number>();
    const get = (x: number, y: number, z: number) => m.get(`${x},${y},${z}`) ?? 0;
    m.set('0,0,0', makeBlock(COPPER_IDS.block[0][0]));
    expect(ageOdds(get, 0, 0, 0)).toBeCloseTo(0.75);
    m.set('0,0,0', makeBlock(COPPER_IDS.block[0][1]));
    expect(ageOdds(get, 0, 0, 0)).toBeCloseTo(1);
    m.set('1,0,0', makeBlock(COPPER_IDS.cut[0][1]));
    expect(ageOdds(get, 0, 0, 0)).toBeCloseTo(0.25);
    m.set('0,2,0', makeBlock(COPPER_IDS.grate[0][2]));
    expect(ageOdds(get, 0, 0, 0)).toBeCloseTo((2 / 3) ** 2);
    m.set('0,0,3', makeBlock(COPPER_IDS.block[0][0]));
    expect(ageOdds(get, 0, 0, 0)).toBe(0);
    m.set('0,0,3', makeBlock(COPPER_IDS.block[1][0]));
    expect(ageOdds(get, 0, 0, 0)).toBeCloseTo((2 / 3) ** 2);
    m.set('0,0,0', makeBlock(COPPER_IDS.block[1][1]));
    expect(ageOdds(get, 0, 0, 0)).toBe(0);
    m.set('0,0,0', makeBlock(COPPER_IDS.block[0][3]));
    expect(ageOdds(get, 0, 0, 0)).toBe(0);
  });

  it('ages blocks, slabs and both halves of a door on random ticks, but never waxed ones', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(COPPER_IDS.block[0][1]));
    w.set(5, G, 0, shapeBlock(COPPER_SHAPE0 + 1, false));
    w.set(10, G, 0, makeBlock(COPPER_IDS.door[0][0], doorMeta(2, false, true)));
    w.set(10, G + 1, 0, makeBlock(COPPER_IDS.door[0][0], doorMeta(2, true, true)));
    w.set(15, G, 0, makeBlock(COPPER_IDS.block[1][0]));
    for (let i = 0; i < 2000; i++) for (const [x, y] of [[0, G], [5, G], [10, G], [15, G]]) w.priv.randomTick(x, y, 0, w.at(x, y, 0), bid(w.at(x, y, 0)));
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.block[0][3]);
    expect(copperState(w.at(5, G, 0))).toEqual({ s: 3, w: false });
    expect(bid(w.at(10, G, 0))).toBe(COPPER_IDS.door[0][3]);
    expect(bid(w.at(10, G + 1, 0))).toBe(COPPER_IDS.door[0][3]);
    expect(blockMeta(w.at(10, G + 1, 0)) & (DOOR_UPPER | DOOR_OPEN)).toBe(DOOR_UPPER | DOOR_OPEN);
    expect(bid(w.at(15, G, 0))).toBe(COPPER_IDS.block[1][0]);
  });

  it('keeps slab halves and stair shapes when the stage changes', () => {
    const top = shapeBlock(COPPER_SHAPE0, false, 32);
    expect(blockMeta(withCopper(top, 2, false)) & 32).toBe(32);
    expect(copperState(withCopper(top, 2, true))).toEqual({ s: 2, w: true });
  });
});

describe('lightning', () => {
  it('strips the struck copper to bare and scrapes some copper around it, but not waxed copper', () => {
    const w = world();
    const ox = COPPER_IDS.block[0][3];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) w.set(dx, G - 1, dz, makeBlock(ox));
    w.set(2, G - 1, 2, makeBlock(COPPER_IDS.block[1][3]));
    w.set(0, G, 0, makeBlock(EB.LIGHTNING_ROD, 3));
    w.sim.strikeLightning(0, G + 1, 0, true);
    expect(bid(w.at(0, G - 1, 0))).toBe(COPPER_IDS.block[0][0]);
    let scraped = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if ((dx || dz) && bid(w.at(dx, G - 1, dz)) !== ox) scraped++;
    expect(scraped).toBeGreaterThan(0);
    expect(bid(w.at(2, G - 1, 2))).toBe(COPPER_IDS.block[1][3]);
  });

  it('strips a copper door it hits directly, both halves', () => {
    const w = world();
    const id = COPPER_IDS.door[0][3];
    w.set(0, G, 0, makeBlock(id, doorMeta(0, false, false)));
    w.set(0, G + 1, 0, makeBlock(id, doorMeta(0, true, false)));
    w.sim.strikeLightning(0, G + 2, 0, true);
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.door[0][0]);
    expect(bid(w.at(0, G + 1, 0))).toBe(COPPER_IDS.door[0][0]);
  });
});

describe('wax and scrape', () => {
  it('honeycomb waxes copper and an axe scrapes wax, then a stage, then nothing', () => {
    const w = world();
    w.set(0, G, 0, makeBlock(COPPER_IDS.block[0][2]));
    w.hold(I.HONEYCOMB, 2);
    expect(w.sim.use(w.p, 0, G, 0, 0, 1, 0)).toBe(true);
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.block[1][2]);
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(1);
    expect(w.sim.use(w.p, 0, G, 0, 0, 1, 0)).toBe(false);
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(1);
    w.hold(301);
    w.sim.use(w.p, 0, G, 0, 0, 1, 0);
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.block[0][2]);
    w.sim.use(w.p, 0, G, 0, 0, 1, 0);
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.block[0][1]);
    expect(w.p.inv.slots[w.p.inv.selected]?.dmg ?? 0).toBeGreaterThan(0);
  });

  it('scrapes both halves of a copper door when sneaking, and opens it by hand otherwise', () => {
    const w = world();
    const id = COPPER_IDS.door[0][2];
    w.set(0, G, 0, makeBlock(id, doorMeta(2, false, false)));
    w.set(0, G + 1, 0, makeBlock(id, doorMeta(2, true, false)));
    w.hold(301);
    w.sim.use(w.p, 0, G + 1, 0, 0, 0, 1);
    expect(blockMeta(w.at(0, G, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
    w.p.flags |= 2;
    w.sim.use(w.p, 0, G + 1, 0, 0, 0, 1);
    expect(bid(w.at(0, G, 0))).toBe(COPPER_IDS.door[0][1]);
    expect(bid(w.at(0, G + 1, 0))).toBe(COPPER_IDS.door[0][1]);
  });
});

describe('trapdoors', () => {
  it('adds the newer wood trapdoors with recipes', () => {
    const planks: Record<string, number> = { crimson: XB + XV.CRIMSON_PLANKS, warped: XB + XV.WARPED_PLANKS, pale_oak: VB.PALE_OAK_PLANKS, bamboo: 1351, poplar: PB.POPLAR_PLANKS };
    TRAPDOOR_WOODS2.forEach((t, i) => {
      const id = TRAPDOOR2_BASE + i;
      expect(BLOCKS[id].key).toBe(`${t}_trapdoor`);
      expect(getItem(id)?.name).toBe(`${cap(t)} Trapdoor`);
      expect(hasDefaultTexture(`${t}_trapdoor`)).toBe(true);
      const P = planks[t];
      expect(craft([P, P, P, P, P, P, null, null, null])).toEqual({ id, count: 2 });
    });
  });

  it('place, open by hand, take redstone and have a thin box', () => {
    const w = world();
    const id = COPPER_IDS.trapdoor[0][1];
    w.set(0, G, 0, B.STONE);
    w.hold(id);
    expect(w.sim.use(w.p, 0, G, 0, 0, 0, 1)).toBe(true);
    const v = w.at(0, G, 1);
    expect(bid(v)).toBe(id);
    expect(isTrapdoor(v)).toBe(true);
    expect(blockBox(v)![4] - blockBox(v)![1]).toBeCloseTo(3 / 16);
    w.hold(null);
    w.sim.use(w.p, 0, G, 1, 0, 1, 0);
    expect(blockMeta(w.at(0, G, 1)) & TD_OPEN).toBe(TD_OPEN);
    expect(bid(w.at(0, G, 1))).toBe(id);
    const bam = TRAPDOOR2_BASE + 3;
    w.set(4, G, 0, makeBlock(bam, trapdoorMeta(0, 0, false, false)));
    w.set(5, G, 0, makeBlock(B.LEVER, 0));
    w.sim.rs.use(5, G, 0, w.at(5, G, 0));
    expect(bid(w.at(4, G, 0))).toBe(bam);
    expect(blockMeta(w.at(4, G, 0)) & TD_OPEN).toBe(TD_OPEN);
  });

  it('import from schematics', () => {
    const v = blockFromState('minecraft:waxed_weathered_copper_trapdoor', { facing: 'east', half: 'top', open: 'true' })!;
    expect(bid(v)).toBe(COPPER_IDS.trapdoor[1][2]);
    expect(blockMeta(v) & TD_OPEN).toBe(TD_OPEN);
    expect(bid(blockFromState('minecraft:crimson_trapdoor', { facing: 'north', half: 'bottom', open: 'false' })!)).toBe(TRAPDOOR2_BASE);
  });
});

describe('v86 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.86.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(72);
  });
});
