import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { ITEMS, I } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { hasDefaultTexture } from '../src/resources/DefaultTextures';
import { PISTON_EXT, LEVER_ON, HOOK_ATTACHED, TW_ATTACHED, TW_POWERED, wallMeta, calibratedMeta, SENSOR_POWER_SHIFT, pushReaction } from '../src/core/sim/redstone';
import { SENSOR_ACTIVE, SENSOR_COOL } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';

function world(floorY = 9) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -32; x <= 63; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, floorY, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: floorY + 1, z: 0 } });
  const p = newPlayer('a', 'A', 'creative', { x: 0.5, y: floorY + 1, z: -14.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = floorY + 1; p.z = -14.5;
  const set = (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v);
  const at = (x: number, y: number, z: number) => store.getBlock(x, y, z);
  const name = (x: number, y: number, z: number) => getBlock(at(x, y, z)).key;
  const meta = (x: number, y: number, z: number) => blockMeta(at(x, y, z));
  const power = (x: number, y: number, z: number) => blockMeta(at(x, y, z)) & 15;
  const run = (n: number) => { for (let i = 0; i < n; i++) sim.tick(); };
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item);
  return { sim, store, p, set, at, name, meta, power, run, items };
}

function block(key: string, meta = 0): number {
  const d = BLOCKS.find((b) => b && b.key === key);
  if (!d) throw new Error('no block ' + key);
  const e = d as unknown as { ext?: number; species?: { base: number; s: number } };
  if (e.ext !== undefined) return X(e.ext);
  if (e.species) return sp(e.species.base, e.species.s, meta);
  return makeBlock(d.id, meta);
}
const itemId = (key: string) => ITEMS.find((i) => i && i.key === key)!.id;
const distinctItems = ITEMS.filter((i) => i && i.kind === 'material').slice(0, 200).map((i) => i.id);

const WOODS = ['spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'cherry', 'mangrove', 'crimson', 'warped', 'bamboo', 'pale_oak'];
const NEW_KEYS = [
  ...WOODS.map((w) => `${w}_button`), 'polished_blackstone_button',
  ...WOODS.map((w) => `${w}_pressure_plate`), 'polished_blackstone_pressure_plate',
  'light_weighted_pressure_plate', 'heavy_weighted_pressure_plate', 'tripwire_hook', 'tripwire', 'calibrated_sculk_sensor',
];

describe('the new redstone blocks exist', () => {
  it.each(NEW_KEYS)('%s is a block with default textures for every face', (key) => {
    const d = BLOCKS.find((b) => b && b.key === key);
    expect(d).toBeDefined();
    for (const f of Object.values(d!.faces)) expect(hasDefaultTexture(f), `${key} face ${f}`).toBe(true);
    if (d!.front) expect(hasDefaultTexture(d!.front)).toBe(true);
  });

  it.each(NEW_KEYS.filter((k) => k !== 'tripwire'))('%s can be crafted', (key) => {
    const id = BLOCKS.find((b) => b && b.key === key)!.id;
    expect(RECIPES.some((r) => r.result === id)).toBe(true);
  });

  it('uses each wood\'s own planks texture for its button and plate', () => {
    for (const w of WOODS) {
      expect(BLOCKS.find((b) => b && b.key === `${w}_button`)!.faces.py).toBe(`${w}_planks`);
      expect(BLOCKS.find((b) => b && b.key === `${w}_pressure_plate`)!.faces.py).toBe(`${w}_planks`);
    }
  });

  it('turns string into tripwire when it is placed, and tripwire drops string', () => {
    const w = world();
    w.p.inv.slots[w.p.inv.selected] = { id: I.STRING, count: 4 };
    expect(w.sim.place(w.p, 2, 9, -12, 0, 1, 0)).toBe(true);
    expect(w.name(2, 10, -12)).toBe('tripwire');
    w.p.mode = 'survival';
    w.sim.breakBlock(2, 10, -12, w.p);
    w.run(2);
    expect(w.items().some((e) => e.item!.id === I.STRING)).toBe(true);
  });
});

describe('buttons of every kind', () => {
  const onFor = (key: string) => {
    const w = world();
    w.set(5, 10, 0, B.STONE);
    w.set(4, 10, 0, block(key, wallMeta(-1, 0)));
    w.run(2);
    w.sim.rs.use(4, 10, 0, w.at(4, 10, 0));
    expect(w.meta(4, 10, 0) & LEVER_ON).toBe(LEVER_ON);
    for (let t = 1; t <= 50; t++) { w.run(1); if (!(w.meta(4, 10, 0) & LEVER_ON)) return t; }
    return -1;
  };
  it.each(WOODS)('turns a %s button off 30 ticks after it is pressed', (wood) => { expect(onFor(`${wood}_button`)).toBe(30); });
  it('turns a polished blackstone button off after 20 ticks, like stone', () => { expect(onFor('polished_blackstone_button')).toBe(20); });

  const shoot = (key: string) => {
    const w = world();
    w.set(6, 12, -12, B.STONE);
    w.set(5, 12, -12, block(key, wallMeta(-1, 0)));
    w.p.mode = 'survival'; w.p.x = 0.5; w.p.y = 12.5 - 1.52; w.p.z = -11.5;
    w.p.inv.slots[w.p.inv.selected] = { id: I.BOW, count: 1 };
    w.p.inv.slots[5] = { id: I.ARROW, count: 4 };
    w.sim.shootBow(w.p, 1, Math.atan2(-1, 0), 0);
    w.run(6);
    return !!(w.meta(5, 12, -12) & LEVER_ON);
  };
  it('is pressed by an arrow when it is wooden', () => { expect(shoot('cherry_button')).toBe(true); expect(shoot('crimson_button')).toBe(true); });
  it('is not pressed by an arrow when it is polished blackstone', () => { expect(shoot('polished_blackstone_button')).toBe(false); });
});

describe('pressure plates of every kind', () => {
  const plate = (key: string, entities: (w: ReturnType<typeof world>) => void) => {
    const w = world();
    w.set(5, 10, 0, block(key));
    w.set(6, 10, 0, B.REDSTONE_WIRE);
    w.run(2);
    entities(w);
    w.run(4);
    return { w, out: w.power(6, 10, 0) };
  };
  const drop = (n: number) => (w: ReturnType<typeof world>) => { for (let i = 0; i < n; i++) w.sim.spawnItem(5.5, 10.05, 0.5, { id: distinctItems[i], count: 1 }, 0, 0, 0); };

  it.each(WOODS)('presses a %s plate with a dropped item', (wood) => { expect(plate(`${wood}_pressure_plate`, drop(1)).out).toBe(15); });
  it('does not press a polished blackstone plate with an item, but does with a player', () => {
    expect(plate('polished_blackstone_pressure_plate', drop(1)).out).toBe(0);
    expect(plate('polished_blackstone_pressure_plate', (w) => { w.p.x = 5.5; w.p.y = 10; w.p.z = 0.5; }).out).toBe(15);
  });

  it('gives one level per entity on a light weighted plate, up to 15', () => {
    expect([1, 3, 9, 15, 20].map((n) => plate('light_weighted_pressure_plate', drop(n)).out)).toEqual([1, 3, 9, 15, 15]);
  });

  it('gives one level per ten entities on a heavy weighted plate, rounded up', () => {
    expect([1, 10, 11, 25].map((n) => plate('heavy_weighted_pressure_plate', drop(n)).out)).toEqual([1, 1, 2, 3]);
  });

  it('counts a whole stack as one entity', () => {
    expect(plate('light_weighted_pressure_plate', (w) => { w.sim.spawnItem(5.5, 10.05, 0.5, { id: itemId('cobblestone'), count: 64 }, 0, 0, 0); }).out).toBe(1);
  });

  it('follows the count as entities come and go, and turns off within 10 ticks of the last one leaving', () => {
    const { w } = plate('light_weighted_pressure_plate', drop(6));
    expect(w.power(6, 10, 0)).toBe(6);
    const all = w.items();
    for (const e of all.slice(0, 4)) w.sim.entities.delete(e.id);
    w.run(11);
    expect(w.power(6, 10, 0)).toBe(2);
    for (const e of all.slice(4)) w.sim.entities.delete(e.id);
    w.run(11);
    expect(w.power(6, 10, 0)).toBe(0);
  });

  it('strongly powers the block it stands on with its own level', () => {
    const w = world();
    w.set(5, 10, 0, B.STONE);
    w.set(5, 11, 0, block('light_weighted_pressure_plate'));
    w.set(6, 10, 0, B.REDSTONE_WIRE);
    w.run(2);
    drop(4)(w);
    for (const e of w.items()) { e.y = 11.05; e.x = 5.5; e.z = 0.5; }
    w.run(4);
    expect(w.power(6, 10, 0)).toBe(4);
  });
});

describe('tripwire', () => {
  function line(gap: number) {
    const w = world();
    w.set(0, 10, 0, B.STONE);
    w.set(gap + 3, 10, 0, B.STONE);
    w.set(1, 10, 0, block('tripwire_hook', wallMeta(1, 0)));
    for (let x = 2; x <= gap + 1; x++) w.set(x, 10, 0, block('tripwire'));
    w.set(gap + 2, 10, 0, block('tripwire_hook', wallMeta(-1, 0)));
    w.set(1, 10, 1, B.REDSTONE_WIRE);
    w.set(0, 10, -1, B.REDSTONE_LAMP);
    w.run(2);
    return w;
  }
  const hooks = (w: ReturnType<typeof world>, far: number) => [w.meta(1, 10, 0), w.meta(far, 10, 0)];

  it('attaches two hooks that face each other across the string', () => {
    const w = line(3);
    for (const m of hooks(w, 5)) expect(m & HOOK_ATTACHED).toBe(HOOK_ATTACHED);
    for (let x = 2; x <= 4; x++) expect(w.meta(x, 10, 0) & TW_ATTACHED).toBe(TW_ATTACHED);
    expect(w.power(1, 10, 1)).toBe(0);
  });

  it('attaches across 40 strings but not 41', () => {
    expect(line(40).meta(1, 10, 0) & HOOK_ATTACHED).toBe(HOOK_ATTACHED);
    expect(line(41).meta(1, 10, 0) & HOOK_ATTACHED).toBe(0);
  });

  it('switches both hooks on when something touches the string, and powers the block a hook hangs on', () => {
    const w = line(3);
    w.sim.spawnItem(3.5, 10.05, 0.5, { id: itemId('cobblestone'), count: 1 }, 0, 0, 0);
    w.run(2);
    for (const m of hooks(w, 5)) expect(m & LEVER_ON).toBe(LEVER_ON);
    expect(w.meta(3, 10, 0) & TW_POWERED).toBe(TW_POWERED);
    expect(w.power(1, 10, 1)).toBe(15);
    expect(w.name(0, 10, -1)).toBe('redstone_lamp_lit');
  });

  it('switches off within 10 ticks after the string is clear again', () => {
    const w = line(3);
    w.sim.spawnItem(3.5, 10.05, 0.5, { id: itemId('cobblestone'), count: 1 }, 0, 0, 0);
    w.run(2);
    for (const e of w.items()) w.sim.entities.delete(e.id);
    w.run(11);
    for (const m of hooks(w, 5)) expect(m & LEVER_ON).toBe(0);
    expect(w.power(1, 10, 1)).toBe(0);
  });

  it('gives a short pulse when the string is broken, then lets go', () => {
    const w = line(3);
    w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.breakBlock(3, 10, 0, w.p);
    w.run(1);
    expect(w.meta(1, 10, 0) & LEVER_ON).toBe(LEVER_ON);
    w.run(12);
    expect(w.meta(1, 10, 0) & LEVER_ON).toBe(0);
    expect(w.meta(1, 10, 0) & HOOK_ATTACHED).toBe(0);
  });

  it('gives no pulse when the string is cut with shears', () => {
    const w = line(3);
    w.p.inv.slots[w.p.inv.selected] = { id: itemId('shears'), count: 1 };
    w.sim.breakBlock(3, 10, 0, w.p);
    let lit = 0;
    for (let t = 0; t < 12; t++) { w.run(1); if (w.meta(1, 10, 0) & LEVER_ON) lit++; }
    expect(lit).toBe(0);
    expect(w.meta(1, 10, 0) & HOOK_ATTACHED).toBe(0);
  });

  it('drops a hook when the block it hangs on is removed', () => {
    const w = line(3);
    w.set(0, 10, 0, 0);
    w.run(2);
    expect(w.name(1, 10, 0)).not.toBe('tripwire_hook');
  });

  it('only hangs hooks on the side of a block', () => {
    const w = world();
    w.p.inv.slots[w.p.inv.selected] = { id: blockId(block('tripwire_hook')), count: 4 };
    expect(w.sim.place(w.p, 3, 9, -12, 0, 1, 0)).toBe(false);
    w.set(3, 10, -12, B.STONE);
    expect(w.sim.place(w.p, 3, 10, -12, 1, 0, 0)).toBe(true);
    expect(w.name(4, 10, -12)).toBe('tripwire_hook');
  });

  it('breaks hooks and string when a piston pushes them', () => {
    expect(pushReaction(block('tripwire_hook'))).toBe('destroy');
    expect(pushReaction(block('tripwire'))).toBe('destroy');
  });
});

describe('calibrated sculk sensors', () => {
  function rig(input = 0) {
    const w = world();
    w.set(0, 10, 0, block('calibrated_sculk_sensor', calibratedMeta(-1, 0)));
    w.set(1, 10, 0, B.REDSTONE_WIRE);
    if (input) {
      w.set(-1 - (15 - input) - 1, 10, 0, B.REDSTONE_BLOCK);
      for (let x = -1 - (15 - input); x <= -1; x++) w.set(x, 10, 0, B.REDSTONE_WIRE);
    }
    w.run(12);
    return w;
  }
  const listen = (w: ReturnType<typeof world>, ticks = 20) => {
    let best = 0, first = -1, last = -1;
    for (let t = 1; t <= ticks; t++) { w.run(1); const p = w.power(1, 10, 0); if (p) { if (first < 0) first = t; last = t; } best = Math.max(best, p); }
    return { best, first, last };
  };

  it('hears up to 16 blocks away, with strength 15 - floor(15/16 x distance)', () => {
    const got: number[] = [];
    for (const d of [1, 8, 12, 16]) { const w = rig(); w.sim.vibrate(0, 10, d, null, 12); got.push(listen(w).best); }
    expect(got).toEqual([15, 8, 4, 1]);
    const far = rig();
    far.sim.vibrate(0, 10, 17, null, 12);
    expect(listen(far).best).toBe(0);
  });

  it('stays on for 10 ticks and rests for 10', () => {
    const w = rig();
    w.sim.vibrate(0, 10, 2, null, 12);
    const h = listen(w, 30);
    expect(h.last - h.first + 1).toBe(10);
    expect(w.meta(0, 10, 0) & (SENSOR_ACTIVE | SENSOR_COOL)).toBe(0);
  });

  it('listens only for the frequency matching the signal on its input side', () => {
    const tuned = rig(12);
    tuned.sim.vibrate(0, 10, 3, null, 13);
    expect(listen(tuned).best).toBe(0);
    tuned.sim.vibrate(0, 10, 3, null, 12);
    expect(listen(tuned).best).toBeGreaterThan(0);
    const open = rig();
    open.sim.vibrate(0, 10, 3, null, 13);
    expect(listen(open).best).toBeGreaterThan(0);
  });

  it('does not give power back out of its input side', () => {
    const w = rig();
    w.set(-1, 10, 0, B.REDSTONE_WIRE);
    w.run(2);
    w.sim.vibrate(0, 10, 2, null, 12);
    w.run(3);
    expect(w.meta(0, 10, 0) & SENSOR_ACTIVE).toBe(SENSOR_ACTIVE);
    expect(w.power(1, 10, 0)).toBeGreaterThan(0);
    expect(w.power(-1, 10, 0)).toBe(0);
    expect((w.meta(0, 10, 0) >> SENSOR_POWER_SHIFT) & 15).toBeGreaterThan(0);
  });

  it('lets a comparator read the frequency it heard', () => {
    const w = world();
    w.set(0, 10, 0, block('calibrated_sculk_sensor', calibratedMeta(0, -1)));
    w.set(1, 10, 0, makeBlock(B.COMPARATOR, 1));
    w.set(2, 10, 0, B.REDSTONE_WIRE);
    w.run(12);
    w.sim.vibrate(0, 10, 4, null, 13);
    w.run(6);
    expect(w.power(2, 10, 0)).toBe(13);
  });

  it('cannot be moved by a piston', () => {
    expect(pushReaction(block('calibrated_sculk_sensor'))).toBe('block');
  });
});

describe('pistons and plates', () => {
  it.each(['light_weighted_pressure_plate', 'heavy_weighted_pressure_plate', 'cherry_pressure_plate', 'bamboo_button'])('breaks a %s', (key) => {
    expect(pushReaction(block(key))).toBe('destroy');
  });
  it('still does not extend into nothing it cannot move', () => {
    const w = world();
    w.set(1, 10, 0, makeBlock(B.PISTON, 1));
    w.set(2, 10, 0, block('calibrated_sculk_sensor'));
    w.set(1, 10, 1, B.REDSTONE_BLOCK);
    w.run(5);
    expect(w.meta(1, 10, 0) & PISTON_EXT).toBe(0);
  });
});

describe('v111 release', () => {
  it('is version 1.11.0 or later on protocol 92 or later, because older clients do not know the new blocks, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.11.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(92);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
