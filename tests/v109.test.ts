import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { ITEMS } from '../src/core/items';
import { PISTON_EXT, OBS_ON, DISP_TRIG, isConductor, D } from '../src/core/sim/redstone';
import { daylightSignal } from '../src/core/sim/night';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

function world(floorY = 9) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -16; x <= 31; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, floorY, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: floorY + 1, z: 0 } });
  const set = (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v);
  const at = (x: number, y: number, z: number) => store.getBlock(x, y, z);
  const name = (x: number, y: number, z: number) => getBlock(at(x, y, z)).key;
  const meta = (x: number, y: number, z: number) => blockMeta(at(x, y, z));
  const power = (x: number, y: number, z: number) => blockMeta(at(x, y, z)) & 15;
  const run = (n: number) => { for (let i = 0; i < n; i++) sim.tick(); };
  const flip = (x: number, y: number, z: number) => sim.rs.use(x, y, z, at(x, y, z));
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item).map((e) => e.item!);
  return { sim, store, set, at, name, meta, power, run, flip, items };
}

function block(key: string, meta = 0): number {
  const d = BLOCKS.find((b) => b && b.key === key);
  if (!d) throw new Error('no block ' + key);
  const e = d as unknown as { ext?: number; species?: { base: number; s: number } };
  if (e.ext !== undefined) return X(e.ext);
  if (e.species) return sp(e.species.base, e.species.s, meta);
  return makeBlock(d.id, meta);
}
const item = (key: string) => ITEMS.find((i) => i && i.key === key)!.id;

function shove(key: string, sticky = false) {
  const w = world();
  w.set(1, 10, 0, makeBlock(sticky ? B.STICKY_PISTON : B.PISTON, 1));
  w.set(2, 10, 0, block(key));
  w.set(1, 10, 1, makeBlock(B.LEVER, 0));
  w.run(2);
  w.flip(1, 10, 1);
  w.run(6);
  return w;
}

describe('redstone above the old height limit', () => {
  it('carries power along dust and lights a lamp at y 300', () => {
    const w = world(299);
    w.set(0, 300, 0, B.REDSTONE_BLOCK);
    for (let x = 1; x <= 3; x++) w.set(x, 300, 0, B.REDSTONE_WIRE);
    w.set(4, 300, 0, B.REDSTONE_LAMP);
    w.run(4);
    expect(w.power(1, 300, 0)).toBe(15);
    expect(w.power(3, 300, 0)).toBe(13);
    expect(w.name(4, 300, 0)).toBe('redstone_lamp_lit');
  });

  it('pushes a block with a piston at y 255, y 400 and on the top layer', () => {
    for (const y of [255, 400, 527]) {
      const w = world(y - 1);
      w.set(1, y, 0, makeBlock(B.PISTON, 1));
      w.set(2, y, 0, B.STONE);
      w.set(1, y, 1, makeBlock(B.LEVER, 0));
      w.run(2); w.flip(1, y, 1); w.run(5);
      expect(w.name(3, y, 0), `y ${y}`).toBe('stone');
      expect(w.name(2, y, 0), `y ${y}`).toBe('piston_head');
    }
  });

  it('never pushes a block or a piston head out of the top of the world', () => {
    const w = world(524);
    w.set(0, 526, 0, makeBlock(B.PISTON, 3));
    w.set(0, 527, 0, B.STONE);
    w.set(0, 526, 1, B.REDSTONE_BLOCK);
    w.set(5, 527, 0, makeBlock(B.PISTON, 3));
    w.set(5, 527, 1, B.REDSTONE_BLOCK);
    w.run(6);
    expect(w.meta(0, 526, 0) & PISTON_EXT).toBe(0);
    expect(w.name(0, 527, 0)).toBe('stone');
    expect(w.meta(5, 527, 0) & PISTON_EXT).toBe(0);
  });
});

describe('what a piston can move', () => {
  const fixed = ['barrel', 'smoker', 'blast_furnace', 'oak_sign', 'oak_wall_sign', 'oak_hanging_sign', 'banner', 'campfire', 'soul_campfire', 'beacon', 'lectern', 'bee_nest', 'beehive', 'bee_nest_full', 'anvil', 'enchanting_table', 'sculk_sensor', 'sculk_shrieker', 'sculk_catalyst', 'daylight_detector', 'daylight_detector_inverted', 'respawn_anchor', 'lodestone', 'grindstone', 'ender_chest', 'conduit', 'crying_obsidian', 'creaking_heart'];
  it.each(fixed)('cannot move %s, so it does not extend', (key) => {
    const w = shove(key);
    expect(w.name(2, 10, 0)).toBe(key);
    expect(w.name(3, 10, 0)).toBe('air');
    expect(w.meta(1, 10, 0) & PISTON_EXT).toBe(0);
  });

  it('leaves a barrel and everything in it where it stands', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 1));
    w.set(2, 10, 0, block('barrel'));
    w.sim.ensureBlockEntity(2, 10, 0)!.items[0] = { id: item('cobblestone'), count: 7 };
    w.set(1, 10, 1, makeBlock(B.LEVER, 0));
    w.run(2); w.flip(1, 10, 1); w.run(6);
    expect(w.name(2, 10, 0)).toBe('barrel');
    expect(w.sim.getBlockEntity(2, 10, 0)?.items[0]).toEqual({ id: item('cobblestone'), count: 7 });
  });

  const broken = ['melon', 'pumpkin', 'carved_pumpkin', 'jack_o_lantern', 'oak_leaves', 'cherry_leaves', 'bell', 'lantern', 'soul_lantern', 'dragon_egg', 'scaffolding', 'moss_block', 'pale_moss_block', 'budding_amethyst', 'sea_pickle', 'candle', 'red_candle', 'pointed_dripstone', 'turtle_egg', 'cake', 'candle_cake', 'decorated_pot', 'white_bed', 'dragon_head', 'wither_skeleton_skull_block', 'copper_golem_statue', 'leaf_litter', 'tube_coral_fan', 'fire', 'moss_carpet', 'suspicious_sand', 'white_shulker_box', 'shulker_box'];
  it.each(broken)('breaks %s instead of moving it', (key) => {
    const w = shove(key);
    expect(w.name(2, 10, 0)).toBe('piston_head');
    expect(w.name(3, 10, 0)).toBe('air');
  });

  it('drops melon slices when a piston breaks a melon', () => {
    const w = shove('melon');
    expect(w.items().some((s) => s.id === item('melon_slice'))).toBe(true);
  });

  it('breaks a shulker box into one box item that still holds what was inside', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 1));
    w.set(2, 10, 0, block('white_shulker_box'));
    w.sim.ensureBlockEntity(2, 10, 0)!.items[0] = { id: item('cobblestone'), count: 5 };
    w.set(1, 10, 1, makeBlock(B.LEVER, 0));
    w.run(2); w.flip(1, 10, 1); w.run(6);
    const boxes = w.items().filter((s) => s.id === blockId(block('white_shulker_box')));
    expect(boxes.length).toBe(1);
    expect(boxes[0].box?.[0]).toEqual({ id: item('cobblestone'), count: 5 });
    expect(w.items().filter((s) => s.id === item('cobblestone')).length).toBe(0);
    expect(w.name(3, 10, 0)).toBe('air');
  });

  it('breaks a decorated pot into the pot with its sherds, spills what it held and leaves no saved data behind', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 1));
    w.set(2, 10, 0, block('decorated_pot'));
    (w.sim as unknown as { blockEntities: Map<string, unknown> }).blockEntities.set('2,10,0', { type: 'pot', items: [{ id: item('cobblestone'), count: 9 }], sh: [1, 2, 3, 4] });
    w.set(1, 10, 1, makeBlock(B.LEVER, 0));
    w.run(2); w.flip(1, 10, 1); w.run(6);
    const pots = w.items().filter((s) => s.id === blockId(block('decorated_pot')));
    expect(pots.length).toBe(1);
    expect(pots[0].sh).toEqual([1, 2, 3, 4]);
    expect(w.items().find((s) => s.id === item('cobblestone'))?.count).toBe(9);
    expect(w.sim.getBlockEntity(2, 10, 0)).toBeUndefined();
  });

  it.each(['oak_trapdoor', 'spruce_trapdoor', 'iron_trapdoor', 'crimson_trapdoor', 'copper_trapdoor'])('moves %s like any other block', (key) => {
    const w = shove(key);
    expect(w.name(3, 10, 0)).toBe(key);
    expect(w.name(2, 10, 0)).toBe('piston_head');
  });

  it('pushes glazed terracotta but a sticky piston cannot pull it back', () => {
    const w = shove('white_glazed_terracotta', true);
    expect(w.name(3, 10, 0)).toBe('white_glazed_terracotta');
    w.flip(1, 10, 1);
    w.run(6);
    expect(w.meta(1, 10, 0) & PISTON_EXT).toBe(0);
    expect(w.name(3, 10, 0)).toBe('white_glazed_terracotta');
    expect(w.name(2, 10, 0)).toBe('air');
  });

  it('does not drag glazed terracotta along beside a slime block', () => {
    const w = world();
    w.set(1, 12, 0, makeBlock(B.STICKY_PISTON, 1));
    w.set(2, 12, 0, B.SLIME_BLOCK);
    w.set(2, 12, 1, block('lime_glazed_terracotta'));
    w.set(2, 13, 0, B.STONE);
    w.set(1, 12, -1, B.REDSTONE_BLOCK);
    w.run(6);
    expect(w.name(3, 12, 0)).toBe('slime_block');
    expect(w.name(3, 13, 0)).toBe('stone');
    expect(w.name(2, 12, 1)).toBe('lime_glazed_terracotta');
    expect(w.name(3, 12, 1)).toBe('air');
  });

  it('does not drag glazed terracotta along behind a slime block that is pulled', () => {
    const w = world();
    w.set(1, 12, 0, makeBlock(B.STICKY_PISTON, 1));
    w.set(1, 12, -1, B.REDSTONE_BLOCK);
    w.run(6);
    w.set(3, 12, 0, B.SLIME_BLOCK);
    w.set(4, 12, 0, block('lime_glazed_terracotta'));
    w.set(3, 13, 0, B.STONE);
    w.set(1, 12, -1, 0);
    w.run(6);
    expect(w.name(2, 12, 0)).toBe('slime_block');
    expect(w.name(2, 13, 0)).toBe('stone');
    expect(w.name(4, 12, 0)).toBe('lime_glazed_terracotta');
  });

  it('still pushes glazed terracotta that sits in front of a moving slime block', () => {
    const w = world();
    w.set(1, 12, 0, makeBlock(B.PISTON, 1));
    w.set(2, 12, 0, B.SLIME_BLOCK);
    w.set(3, 12, 0, block('lime_glazed_terracotta'));
    w.set(1, 12, -1, B.REDSTONE_BLOCK);
    w.run(6);
    expect(w.name(3, 12, 0)).toBe('slime_block');
    expect(w.name(4, 12, 0)).toBe('lime_glazed_terracotta');
  });

  it.each(['chest', 'hopper', 'furnace', 'jukebox', 'obsidian', 'composter', 'cauldron', 'note_block', 'target', 'crafting_table', 'stonecutter', 'end_rod', 'sea_lantern', 'redstone_lamp', 'tnt', 'observer', 'white_carpet', 'rail', 'oak_fence_gate', 'slab', 'copper_lamp', 'waxed_copper_bulb', 'sponge'])('keeps its old answer for %s', (key) => {
    const still = ['chest', 'hopper', 'furnace', 'jukebox', 'obsidian'].includes(key);
    const w = shove(key);
    expect(w.name(still ? 2 : 3, 10, 0)).toBe(key);
  });
});

describe('quasi-connectivity', () => {
  it('does not reach a crafter: power beside the block above leaves it alone', () => {
    const w = world();
    w.set(1, 11, 0, B.REDSTONE_BLOCK);
    w.set(0, 10, 0, block('crafter', 1));
    w.run(3);
    expect(w.meta(0, 10, 0) & DISP_TRIG).toBe(0);
  });

  it('still triggers a crafter from power right next to it', () => {
    const w = world();
    w.set(1, 10, 0, B.REDSTONE_BLOCK);
    w.set(0, 10, 0, block('crafter', 1));
    w.run(3);
    expect(w.meta(0, 10, 0) & DISP_TRIG).toBe(DISP_TRIG);
  });

  it.each(['dropper', 'dispenser'])('still reaches a %s', (key) => {
    const w = world();
    w.set(1, 11, 0, B.REDSTONE_BLOCK);
    w.set(0, 10, 0, block(key, 1));
    w.run(3);
    expect(w.meta(0, 10, 0) & DISP_TRIG).toBe(DISP_TRIG);
  });
});

describe('observers moved by pistons', () => {
  function rig() {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.STICKY_PISTON, 1));
    w.set(2, 10, 0, makeBlock(B.OBSERVER, 3));
    w.set(0, 10, 0, makeBlock(B.LEVER, 2));
    w.run(5);
    return w;
  }

  it('turns off an observer that was on when it set off, and gives no new pulse', () => {
    const w = rig();
    w.set(2, 11, 0, B.STONE);
    w.run(2);
    expect(w.meta(2, 10, 0) & OBS_ON).toBe(OBS_ON);
    w.flip(0, 10, 0);
    const seen: number[] = [];
    for (let t = 1; t <= 14; t++) { w.run(1); if (w.name(3, 10, 0) === 'observer' && w.meta(3, 10, 0) & OBS_ON) seen.push(t); }
    expect(w.name(3, 10, 0)).toBe('observer');
    expect(seen).toEqual([]);
  });

  it('pulses once after arriving when it was off', () => {
    const w = rig();
    w.flip(0, 10, 0);
    const seen: number[] = [];
    for (let t = 1; t <= 14; t++) { w.run(1); if (w.name(3, 10, 0) === 'observer' && w.meta(3, 10, 0) & OBS_ON) seen.push(t); }
    expect(seen).toEqual([5, 6]);
  });
});

describe('which blocks carry power', () => {
  it('lists target, mangrove roots and muddy roots as carrying power, and TNT, farmland and sea lanterns as not', () => {
    expect(isConductor(block('target'))).toBe(true);
    expect(isConductor(block('mangrove_roots'))).toBe(true);
    expect(isConductor(block('muddy_mangrove_roots'))).toBe(true);
    expect(isConductor(block('tnt'))).toBe(false);
    expect(isConductor(block('farmland'))).toBe(false);
    expect(isConductor(block('sea_lantern'))).toBe(false);
    expect(isConductor(B.GLOWSTONE)).toBe(false);
    expect(isConductor(B.REDSTONE_BLOCK)).toBe(false);
    expect(isConductor(B.STONE)).toBe(true);
  });

  it('passes a lever through a target block to a lamp and to dust on top', () => {
    const w = world();
    w.set(1, 10, 0, block('target'));
    w.set(0, 10, 0, makeBlock(B.LEVER, 2));
    w.set(2, 10, 0, B.REDSTONE_LAMP);
    w.set(1, 11, 0, B.REDSTONE_WIRE);
    w.run(2);
    w.flip(0, 10, 0);
    w.run(3);
    expect(w.name(2, 10, 0)).toBe('redstone_lamp_lit');
    expect(w.power(1, 11, 0)).toBe(15);
  });

  it('lets dust pointing into a target switch on a piston behind it', () => {
    const w = world();
    w.set(0, 10, 0, B.REDSTONE_BLOCK);
    w.set(1, 10, 0, B.REDSTONE_WIRE);
    w.set(2, 10, 0, block('target'));
    w.set(3, 10, 0, makeBlock(B.PISTON, 3));
    w.run(5);
    expect(w.meta(3, 10, 0) & PISTON_EXT).toBe(PISTON_EXT);
  });

  it('still powers its neighbours when an arrow hits a target', () => {
    const w = world();
    w.set(1, 10, 0, block('target'));
    w.set(2, 10, 0, B.REDSTONE_LAMP);
    w.run(2);
    w.sim.rs.hitTarget(1, 10, 0, 9, 8);
    w.run(1);
    expect(w.name(2, 10, 0)).toBe('redstone_lamp_lit');
  });

  it('does not pass a repeater through farmland or a sea lantern', () => {
    for (const key of ['farmland', 'sea_lantern']) {
      const w = world();
      w.set(0, 10, 0, B.REDSTONE_BLOCK);
      w.set(1, 10, 0, makeBlock(B.REPEATER, 1));
      w.set(2, 10, 0, block(key));
      w.set(3, 10, 0, B.REDSTONE_LAMP);
      w.run(6);
      expect(w.name(3, 10, 0), key).toBe('redstone_lamp');
    }
  });
});

describe('what a comparator can read', () => {
  function read(build: (w: ReturnType<typeof world>) => void): number {
    const w = world();
    build(w);
    w.set(2, 10, 0, makeBlock(B.COMPARATOR, 1));
    w.set(3, 10, 0, B.REDSTONE_WIRE);
    w.run(6);
    return w.power(3, 10, 0);
  }
  const cobble = () => ({ id: item('cobblestone'), count: 64 });

  it.each(['barrel', 'white_shulker_box', 'shulker_box'])('reads how full a %s is', (key) => {
    expect(read((w) => { w.set(1, 10, 0, block(key)); })).toBe(0);
    expect(read((w) => { w.set(1, 10, 0, block(key)); w.sim.ensureBlockEntity(1, 10, 0)!.items[0] = { id: item('cobblestone'), count: 1 }; })).toBe(1);
    expect(read((w) => { w.set(1, 10, 0, block(key)); const be = w.sim.ensureBlockEntity(1, 10, 0)!; for (let i = 0; i < be.items.length; i++) be.items[i] = cobble(); })).toBe(15);
  });

  it.each(['blast_furnace', 'smoker'])('reads how full a %s is', (key) => {
    expect(read((w) => { w.set(1, 10, 0, block(key)); })).toBe(0);
    expect(read((w) => { w.set(1, 10, 0, block(key)); const be = w.sim.ensureBlockEntity(1, 10, 0)!; for (let i = 0; i < be.items.length; i++) be.items[i] = cobble(); })).toBe(15);
  });

  it('reads the stack inside a decorated pot', () => {
    const pot = (n: number) => (w: ReturnType<typeof world>) => { w.set(1, 10, 0, block('decorated_pot')); (w.sim as unknown as { blockEntities: Map<string, unknown> }).blockEntities.set('1,10,0', { type: 'pot', items: [n ? { id: item('cobblestone'), count: n } : null], sh: [0, 0, 0, 0] }); };
    expect(read(pot(0))).toBe(0);
    expect(read(pot(1))).toBe(1);
    expect(read(pot(32))).toBe(8);
    expect(read(pot(64))).toBe(15);
  });

  it('reads two for every slice of cake that is left', () => {
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.CAKE, 0)))).toBe(14);
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.CAKE, 3)))).toBe(8);
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.CAKE, 6)))).toBe(2);
  });

  it('reads the level of a composter, and 8 when the bone meal is ready', () => {
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.COMPOSTER, 0)))).toBe(0);
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.COMPOSTER, 4)))).toBe(4);
    expect(read((w) => w.set(1, 10, 0, makeBlock(B.COMPOSTER, 8)))).toBe(8);
  });

  it('counts the slots of a crafter that are filled or switched off, whatever the stack sizes', () => {
    const crafter = (fill: number[], dis = 0, count = 64) => (w: ReturnType<typeof world>) => { w.set(1, 10, 0, block('crafter', 1)); const be = w.sim.ensureBlockEntity(1, 10, 0)! as { items: unknown[]; dis?: number }; for (const i of fill) be.items[i] = { id: item('cobblestone'), count }; be.dis = dis; };
    expect(read(crafter([]))).toBe(0);
    expect(read(crafter([0, 1]))).toBe(2);
    expect(read(crafter([0, 1, 2, 3, 4, 5, 6, 7, 8], 0, 1))).toBe(9);
    expect(read(crafter([0], 0b110))).toBe(3);
  });

  it('reads 15 from an end portal frame only when it holds an eye', () => {
    expect(read((w) => w.set(1, 10, 0, block('end_portal_frame')))).toBe(0);
    expect(read((w) => w.set(1, 10, 0, block('end_portal_frame', 4)))).toBe(15);
  });

  it('reads the charges of a respawn anchor as 0, 3, 7, 11 and 15', () => {
    expect([0, 1, 2, 3, 4].map((c) => read((w) => w.set(1, 10, 0, block('respawn_anchor', c))))).toEqual([0, 3, 7, 11, 15]);
  });

  it('reads the honey level of a bee nest and a beehive', () => {
    expect(read((w) => w.set(1, 10, 0, block('bee_nest')))).toBe(0);
    expect(read((w) => w.set(1, 10, 0, block('beehive', 3 << 2)))).toBe(3);
    expect(read((w) => w.set(1, 10, 0, block('bee_nest_full')))).toBe(5);
    expect(read((w) => w.set(1, 10, 0, block('beehive_full')))).toBe(5);
  });

  it('updates when a bite is taken out of the cake', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.CAKE, 0));
    w.set(2, 10, 0, makeBlock(B.COMPARATOR, 1));
    w.set(3, 10, 0, B.REDSTONE_WIRE);
    w.run(6);
    expect(w.power(3, 10, 0)).toBe(14);
    w.set(1, 10, 0, makeBlock(B.CAKE, 1));
    w.run(4);
    expect(w.power(3, 10, 0)).toBe(12);
    w.set(1, 10, 0, 0);
    w.run(4);
    expect(w.power(3, 10, 0)).toBe(0);
  });
});

describe('sculk sensors', () => {
  function rig() {
    const w = world();
    w.set(0, 10, 0, block('sculk_sensor'));
    w.set(0, 10, 1, B.REDSTONE_WIRE);
    w.run(12);
    return w;
  }
  function listen(w: ReturnType<typeof world>, ticks = 14) {
    let best = 0, first = -1, last = -1;
    for (let t = 1; t <= ticks; t++) { w.run(1); const p = w.power(0, 10, 1); if (p) { if (first < 0) first = t; last = t; } best = Math.max(best, p); }
    return { best, first, last };
  }

  it('gives a weaker signal the further away the vibration starts', () => {
    const got: number[] = [];
    for (let d = 1; d <= 8; d++) { const w = rig(); w.sim.vibrate(d, 10, 0, null); got.push(listen(w).best); }
    expect(got).toEqual([14, 12, 10, 8, 6, 4, 2, 1]);
  });

  it('measures the distance in a straight line, so a diagonal counts for more', () => {
    const w = rig();
    w.sim.vibrate(3, 10, 4, null);
    expect(listen(w).best).toBe(6);
  });

  it('hears nothing from more than 8 blocks away', () => {
    const w = rig();
    w.sim.vibrate(9, 10, 0, null);
    expect(listen(w).best).toBe(0);
  });

  it('takes one tick per block for the vibration to reach the sensor', () => {
    const at: number[] = [];
    for (const d of [1, 2, 5, 8]) { const w = rig(); w.sim.vibrate(d, 10, 0, null); at.push(listen(w).first); }
    expect(at).toEqual([1, 2, 5, 8]);
  });

  it('stays on for 30 ticks and then rests for 10 before it can hear again', () => {
    const w = rig();
    w.sim.vibrate(1, 10, 0, null);
    const heard = listen(w, 40);
    expect(heard.last - heard.first + 1).toBe(30);
    w.sim.vibrate(1, 10, 0, null);
    expect(listen(w, 8).best).toBe(0);
    w.run(4);
    w.sim.vibrate(1, 10, 0, null);
    expect(listen(w, 4).best).toBe(14);
  });

  it('ignores a second vibration while the first is still on its way', () => {
    const w = rig();
    w.sim.vibrate(6, 10, 0, null);
    w.run(2);
    w.sim.vibrate(1, 10, 0, null);
    const heard = listen(w);
    expect(heard.best).toBe(4);
    expect(heard.first).toBe(4);
  });

  it('picks the nearer of two vibrations that start in the same tick', () => {
    const w = rig();
    w.sim.vibrate(6, 10, 0, null);
    w.sim.vibrate(2, 10, 0, null);
    const heard = listen(w);
    expect(heard.best).toBe(12);
    expect(heard.first).toBe(2);
  });

  it('hears again when a vibration that was on its way never arrived', () => {
    const w = rig();
    w.sim.vibrate(6, 10, 0, null);
    (w.sim.rs as unknown as { sched: Map<string, unknown> }).sched.delete('0,10,0');
    w.run(10);
    expect(w.power(0, 10, 1)).toBe(0);
    w.sim.vibrate(2, 10, 0, null);
    expect(listen(w).best).toBe(12);
  });

  it('lets a comparator read what kind of vibration it was, only while the sensor is on', () => {
    const kinds: number[] = [];
    for (const f of [1, 12, 13]) {
      const w = world();
      w.set(0, 10, 0, block('sculk_sensor'));
      w.set(1, 10, 0, makeBlock(B.COMPARATOR, 1));
      w.set(2, 10, 0, B.REDSTONE_WIRE);
      w.run(12);
      expect(w.power(2, 10, 0)).toBe(0);
      w.sim.vibrate(0, 10, 3, null, f);
      w.run(8);
      kinds.push(w.power(2, 10, 0));
      w.run(40);
      expect(w.power(2, 10, 0)).toBe(0);
    }
    expect(kinds).toEqual([1, 12, 13]);
  });
});

describe('daylight detectors', () => {
  const table: [number, number, number][] = [
    [15, 4295, 7705], [14, 3176, 4294], [14, 7706, 8825], [13, 2445, 3175], [13, 8826, 9556], [12, 1866, 2444], [12, 9557, 10135],
    [11, 1372, 1865], [11, 10136, 10628], [10, 934, 1371], [10, 10629, 11066], [9, 536, 933], [9, 11067, 11464], [8, 167, 535], [8, 11465, 11834],
    [7, 23961, 23999], [7, 0, 166], [7, 11835, 12040], [6, 23768, 23960], [6, 12041, 12232], [5, 23530, 23767], [5, 12233, 12470],
    [4, 23297, 23529], [4, 12471, 12704], [3, 23070, 23296], [3, 12705, 12930], [2, 22782, 23069], [2, 12931, 13218],
    [1, 22331, 22781], [1, 13219, 13669], [0, 13670, 22330],
  ];

  it('gives the same strength as the Java table at both ends of every time band under an open clear sky', () => {
    const wrong: string[] = [];
    for (const [power, from, to] of table) for (const t of [from, to, Math.floor((from + to) / 2)]) {
      const got = daylightSignal(t, 15, false);
      if (got !== power) wrong.push(`time ${t}: ${got} instead of ${power}`);
    }
    expect(wrong).toEqual([]);
  });

  it('reads 0 at noon and 11 at midnight when inverted', () => {
    expect(daylightSignal(6000, 15, true)).toBe(0);
    expect(daylightSignal(18000, 15, true)).toBe(11);
    expect(daylightSignal(13000, 15, true)).toBe(6);
  });

  it('reads less in rain and less again in a thunderstorm', () => {
    expect(daylightSignal(6000, 15, false, 'rain')).toBe(12);
    expect(daylightSignal(6000, 15, false, 'thunder')).toBe(10);
    expect(daylightSignal(6000, 15, true, 'rain')).toBe(3);
    expect(daylightSignal(6000, 15, true, 'thunder')).toBe(5);
  });

  it('reads nothing with no sky above it, and 15 when inverted there', () => {
    expect(daylightSignal(6000, 0, false)).toBe(0);
    expect(daylightSignal(6000, 0, true)).toBe(15);
    expect(daylightSignal(6000, 8, false)).toBe(8);
  });

  it('sets the block in the world from the time of day', () => {
    const w = world();
    const sim = w.sim as unknown as { time: number; settings: { dayCycle: boolean } };
    sim.settings.dayCycle = false;
    const at = (t: number) => { sim.time = t; w.run(21); return [w.power(0, 10, 0), w.power(2, 10, 0)]; };
    w.set(0, 10, 0, block('daylight_detector'));
    w.set(2, 10, 0, block('daylight_detector_inverted'));
    expect(at(6000)).toEqual([15, 0]);
    expect(at(1000)).toEqual([10, 0]);
    expect(at(13000)).toEqual([2, 6]);
    expect(at(18000)).toEqual([0, 11]);
  });
});

describe('how soon a piston can move again after pulling back', () => {
  const ext = (w: ReturnType<typeof world>, x: number, y: number, z: number) => (w.meta(x, y, z) & PISTON_EXT ? 1 : 0);

  it.each([['plain', B.PISTON], ['sticky', B.STICKY_PISTON]])('makes a bare %s piston wait until three ticks after it started back', (_n, id) => {
    const w = world();
    w.set(1, 10, 0, makeBlock(id, 1));
    w.set(0, 10, 0, makeBlock(B.LEVER, 0));
    w.run(3); w.flip(0, 10, 0); w.run(6);
    expect(ext(w, 1, 10, 0)).toBe(1);
    w.flip(0, 10, 0);
    w.run(1);
    expect(ext(w, 1, 10, 0)).toBe(0);
    w.flip(0, 10, 0);
    const seen: number[] = [];
    for (let t = 1; t <= 4; t++) { w.run(1); seen.push(ext(w, 1, 10, 0)); }
    expect(seen).toEqual([0, 0, 1, 1]);
  });

  it('extends again on its own after the wait when the power never went away for long', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 1));
    w.set(2, 10, 0, B.STONE);
    w.set(0, 10, 0, makeBlock(B.LEVER, 0));
    w.run(3); w.flip(0, 10, 0); w.run(6);
    w.flip(0, 10, 0); w.run(1);
    w.flip(0, 10, 0); w.run(8);
    expect(ext(w, 1, 10, 0)).toBe(1);
    expect(w.name(2, 10, 0)).toBe('piston_head');
    expect(w.name(3, 10, 0)).toBe('stone');
  });

  it('cannot be pushed by another piston while it is pulling back', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 3));
    w.set(1, 10, 1, makeBlock(B.LEVER, 0));
    w.set(0, 10, 0, makeBlock(B.PISTON, 1));
    w.set(0, 10, -1, makeBlock(B.LEVER, 0));
    w.run(3); w.flip(1, 10, 1); w.run(6);
    expect(ext(w, 1, 10, 0)).toBe(1);
    w.flip(0, 10, -1);
    w.run(3);
    expect(ext(w, 0, 10, 0)).toBe(0);
    w.flip(1, 10, 1);
    const seen: number[] = [];
    for (let t = 1; t <= 5; t++) { w.run(1); seen.push(ext(w, 0, 10, 0)); }
    expect(seen).toEqual([0, 0, 0, 1, 1]);
    w.run(3);
    expect(blockId(w.at(2, 10, 0))).toBe(B.PISTON);
  });

  it('still pulls a block back and pushes it out again in step with Java', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.STICKY_PISTON, 1));
    w.set(2, 10, 0, B.STONE);
    w.set(0, 10, 0, makeBlock(B.LEVER, 0));
    w.run(3); w.flip(0, 10, 0); w.run(6);
    w.flip(0, 10, 0); w.run(1);
    w.flip(0, 10, 0);
    const seen: number[] = [];
    for (let t = 1; t <= 4; t++) { w.run(1); seen.push(ext(w, 1, 10, 0)); }
    expect(seen).toEqual([0, 0, 1, 1]);
    w.run(4);
    expect(w.name(3, 10, 0)).toBe('stone');
  });
});

describe('hoppers with furnaces and composters', () => {
  const slots = (w: ReturnType<typeof world>, x: number, y: number, z: number) => w.sim.ensureBlockEntity(x, y, z)!.items.map((s) => (s ? `${ITEMS[s.id].key}x${s.count}` : '-')).join(' ');

  it.each(['smoker', 'blast_furnace', 'furnace'])('feeds the top slot of a %s from above and only fuel from the side', (key) => {
    const w = world();
    w.set(5, 10, 0, block(key));
    w.set(5, 11, 0, makeBlock(B.HOPPER, D));
    w.sim.ensureBlockEntity(5, 11, 0)!.items[0] = { id: item('cobblestone'), count: 2 };
    w.set(6, 10, 0, makeBlock(B.HOPPER, 0));
    w.sim.ensureBlockEntity(6, 10, 0)!.items[0] = { id: item('cobblestone'), count: 2 };
    w.sim.ensureBlockEntity(6, 10, 0)!.items[1] = { id: item('coal'), count: 1 };
    const fuelBefore = (w.sim.ensureBlockEntity(5, 10, 0) as unknown as { burnMax: number }).burnMax;
    w.run(4);
    const be = w.sim.ensureBlockEntity(5, 10, 0)! as unknown as { items: ({ id: number; count: number } | null)[]; burnMax: number };
    expect(be.items[0]?.id).toBe(item('cobblestone'));
    expect(be.items[2]).toBeNull();
    expect(be.items[1]?.id === item('coal') || be.burnMax > fuelBefore).toBe(true);
    w.run(40);
    expect(w.sim.ensureBlockEntity(6, 10, 0)!.items[0]).toEqual({ id: item('cobblestone'), count: 2 });
  });

  it.each(['smoker', 'blast_furnace', 'furnace'])('takes only finished items out of the bottom of a %s', (key) => {
    const w = world();
    w.set(5, 12, 0, block(key));
    const be = w.sim.ensureBlockEntity(5, 12, 0)!;
    be.items[0] = { id: item('cobblestone'), count: 3 };
    be.items[2] = { id: item('iron_ingot'), count: 2 };
    w.set(5, 11, 0, makeBlock(B.HOPPER, 0));
    w.run(40);
    expect(slots(w, 5, 11, 0)).toBe('iron_ingotx2 - - - -');
    expect(w.sim.ensureBlockEntity(5, 12, 0)!.items[0]).toEqual({ id: item('cobblestone'), count: 3 });
  });

  it('fills a composter from a hopper pointing down into it, and reads ready after seven sure additions', () => {
    const w = world();
    w.set(5, 10, 0, makeBlock(B.COMPOSTER, 0));
    w.set(5, 11, 0, makeBlock(B.HOPPER, D));
    w.sim.ensureBlockEntity(5, 11, 0)!.items[0] = { id: item('pumpkin_pie'), count: 9 };
    w.run(20);
    expect(w.meta(5, 10, 0) & 15).toBe(3);
    w.run(60);
    expect(w.meta(5, 10, 0) & 15).toBe(8);
    expect(slots(w, 5, 11, 0)).toBe('pumpkin_piex2 - - - -');
  });

  it('keeps things that cannot be composted in the hopper', () => {
    const w = world();
    w.set(5, 10, 0, makeBlock(B.COMPOSTER, 0));
    w.set(5, 11, 0, makeBlock(B.HOPPER, D));
    w.sim.ensureBlockEntity(5, 11, 0)!.items[0] = { id: item('cobblestone'), count: 4 };
    w.run(40);
    expect(w.meta(5, 10, 0) & 15).toBe(0);
    expect(slots(w, 5, 11, 0)).toBe('cobblestonex4 - - - -');
  });

  it('does not fill a composter from a hopper at its side', () => {
    const w = world();
    w.set(5, 10, 0, makeBlock(B.COMPOSTER, 0));
    w.set(6, 10, 0, makeBlock(B.HOPPER, 0));
    w.sim.ensureBlockEntity(6, 10, 0)!.items[0] = { id: item('pumpkin_pie'), count: 4 };
    w.run(40);
    expect(w.meta(5, 10, 0) & 15).toBe(0);
    expect(slots(w, 6, 10, 0)).toBe('pumpkin_piex4 - - - -');
  });

  it('pulls the bone meal out of a ready composter with a hopper underneath, and nothing before then', () => {
    const w = world();
    w.set(5, 12, 0, makeBlock(B.COMPOSTER, 5));
    w.set(5, 11, 0, makeBlock(B.HOPPER, 0));
    w.run(20);
    expect(slots(w, 5, 11, 0)).toBe('- - - - -');
    w.set(5, 12, 0, makeBlock(B.COMPOSTER, 8));
    w.run(10);
    expect(slots(w, 5, 11, 0)).toBe('bone_mealx1 - - - -');
    expect(w.meta(5, 12, 0) & 15).toBe(0);
  });

  it('lets a dropper facing down feed a composter', () => {
    const w = world();
    w.set(5, 10, 0, makeBlock(B.COMPOSTER, 0));
    w.set(5, 11, 0, block('dropper', D));
    w.sim.ensureBlockEntity(5, 11, 0)!.items[0] = { id: item('pumpkin_pie'), count: 2 };
    w.set(5, 12, 0, makeBlock(B.LEVER, 0));
    w.run(2); w.flip(5, 12, 0); w.run(8);
    expect(w.meta(5, 10, 0) & 15).toBe(1);
    expect(slots(w, 5, 11, 0).startsWith('pumpkin_piex1')).toBe(true);
    expect(w.items().length).toBe(0);
  });
});

describe('v109 release', () => {
  it('is version 1.9.0 or later and changes nothing about joining servers or how worlds are made', () => {
    expect(GAME_VERSION.localeCompare('1.9.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(91);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
