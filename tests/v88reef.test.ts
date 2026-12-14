import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, BLOCKS, RF, CORALS, SB, XV, XB, sp, makeBlock, blockMeta, bid, isWaterPlant, isSolid, FACING_DIRS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { hasDefaultTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
function world(water = false) {
  const gen = new WorldGenerator(88, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 1 ? B.STONE : y === G - 1 ? B.SAND : water && y < G + 4 ? B.WATER : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  let now = 1000;
  const sim = new WorldSim({ seed: 88, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5;
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const hold = (id: number | null, count = 1) => { p.inv.slots[p.inv.selected] = id === null ? null : { id, count }; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  return { sim, p, at: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), priv, hold, ticks };
}
const coralBlock = (i: number) => makeBlock(B.EXT, XV.TUBE_CORAL_BLOCK + i);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

describe('v88 reef blocks', () => {
  it('defines dead coral blocks, dead corals and living and dead coral fans', () => {
    CORALS.forEach((c, i) => {
      const want: [number, string, string][] = [
        [RF.DEAD_CORAL_BLOCK + i, `dead_${c}_coral_block`, `Dead ${cap(c)} Coral Block`],
        [RF.DEAD_CORAL + i, `dead_${c}_coral`, `Dead ${cap(c)} Coral`],
        [RF.CORAL_FAN + i, `${c}_coral_fan`, `${cap(c)} Coral Fan`],
        [RF.DEAD_CORAL_FAN + i, `dead_${c}_coral_fan`, `Dead ${cap(c)} Coral Fan`],
      ];
      for (const [id, key, name] of want) {
        expect(BLOCKS[id].key).toBe(key);
        expect(BLOCKS[id].name).toBe(name);
        expect(getItem(id)).toBeTruthy();
        expect(hasDefaultTexture(BLOCKS[id].faces.pz as string)).toBe(true);
      }
      expect(isWaterPlant(RF.CORAL_FAN + i)).toBe(true);
      expect(isWaterPlant(RF.DEAD_CORAL_FAN + i)).toBe(false);
      expect(isSolid(makeBlock(RF.DEAD_CORAL_BLOCK + i))).toBe(true);
    });
    expect(BLOCKS[RF.MANGROVE_ROOTS].key).toBe('mangrove_roots');
    expect(BLOCKS[RF.MUDDY_MANGROVE_ROOTS].name).toBe('Muddy Mangrove Roots');
    for (const t of ['mangrove_roots_side', 'mangrove_roots_top', 'muddy_mangrove_roots_side', 'muddy_mangrove_roots_top']) expect(hasDefaultTexture(t)).toBe(true);
  });

  it('crafts muddy mangrove roots from mud and mangrove roots', () => {
    const inv = emptyInv(); inv.craftSize = 3;
    inv.craft[0] = { id: B.MUD, count: 1 }; inv.craft[1] = { id: RF.MANGROVE_ROOTS, count: 1 };
    expect(craftResult(inv)?.stack).toEqual({ id: RF.MUDDY_MANGROVE_ROOTS, count: 1 });
  });
});

describe('coral dies out of water', () => {
  it('a coral block with no water beside it turns dead a few seconds later', () => {
    const w = world();
    w.set(0, G, 0, coralBlock(2));
    w.ticks(40);
    expect(w.at(0, G, 0)).toBe(coralBlock(2));
    w.ticks(80);
    expect(bid(w.at(0, G, 0))).toBe(RF.DEAD_CORAL_BLOCK + 2);
  });

  it('a coral block touching water stays alive, and dies once the water is gone', () => {
    const w = world();
    w.set(0, G, 0, coralBlock(1));
    w.set(1, G, 0, B.WATER);
    w.ticks(120);
    expect(w.at(0, G, 0)).toBe(coralBlock(1));
    w.set(1, G, 0, 0);
    w.ticks(120);
    expect(bid(w.at(0, G, 0))).toBe(RF.DEAD_CORAL_BLOCK + 1);
  });

  it('coral and coral fans placed out of water come out dead; seagrass refuses', () => {
    const w = world();
    w.hold(SB.TUBE_CORAL + 3, 1);
    expect(w.sim.use(w.p, 0, G - 1, 0, 0, 1, 0)).toBe(true);
    expect(bid(w.at(0, G, 0))).toBe(RF.DEAD_CORAL + 3);
    w.hold(RF.CORAL_FAN + 4, 1);
    expect(w.sim.use(w.p, 2, G - 1, 0, 0, 1, 0)).toBe(true);
    expect(bid(w.at(2, G, 0))).toBe(RF.DEAD_CORAL_FAN + 4);
    w.hold(B.SEAGRASS, 1);
    expect(w.sim.use(w.p, 4, G - 1, 0, 0, 1, 0)).toBe(false);
  });

  it('living coral fans stay alive under water and hang on walls', () => {
    const w = world(true);
    w.set(0, G, 0, B.STONE);
    w.hold(RF.CORAL_FAN, 2);
    expect(w.sim.use(w.p, 0, G, 0, 0, 0, 1)).toBe(true);
    const v = w.at(0, G, 1);
    expect(bid(v)).toBe(RF.CORAL_FAN);
    const f = (blockMeta(v) & 7) - 1;
    expect(FACING_DIRS[f]).toEqual([0, -1]);
    w.sim.breakBlock(0, G, 0, w.p);
    expect(bid(w.at(0, G, 1))).toBe(B.WATER);
  });
});

describe('Java drops', () => {
  it('coral blocks drop dead coral without silk touch; corals and fans need silk touch', () => {
    const w = world();
    const pick = { id: 300, count: 1 }, silk = { id: 300, count: 1, en: { silk_touch: 1 } };
    expect(w.priv.blockDrops(coralBlock(0), pick, false)).toEqual([{ id: RF.DEAD_CORAL_BLOCK, count: 1 }]);
    expect(w.priv.blockDrops(coralBlock(0), silk, false)).toEqual([{ id: XB + XV.TUBE_CORAL_BLOCK, count: 1 }]);
    for (const [v, id] of [[sp(181, 1), SB.TUBE_CORAL], [makeBlock(RF.CORAL_FAN), RF.CORAL_FAN], [makeBlock(RF.DEAD_CORAL), RF.DEAD_CORAL], [makeBlock(RF.DEAD_CORAL_FAN, 2), RF.DEAD_CORAL_FAN]]) {
      expect(w.priv.blockDrops(v, null, false)).toEqual([]);
      expect(w.priv.blockDrops(v, silk, false)).toEqual([{ id, count: 1 }]);
    }
    expect(w.priv.blockDrops(makeBlock(RF.MANGROVE_ROOTS), null, false)).toEqual([{ id: RF.MANGROVE_ROOTS, count: 1 }]);
  });
});

describe('mangrove roots', () => {
  it('grow from propagules grown into trees', () => {
    const w = world();
    let roots = 0;
    for (let t = 0; t < 20 && !roots; t++) {
      w.set(0, G, 0, sp(55, 4)); w.set(0, G - 1, 0, B.DIRT);
      w.sim.applyBoneMeal(0, G, 0);
      for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = 0; dy < 4; dy++) if (bid(w.at(dx, G + dy, dz)) === RF.MANGROVE_ROOTS) roots++;
    }
    expect(roots).toBeGreaterThan(0);
  });
});

describe('v88 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.88.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(74);
  });
});
