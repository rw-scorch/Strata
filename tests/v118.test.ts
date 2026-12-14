import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, CB, VB, DB, BLOCKS, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { I } from '../src/core/items';
import { noteInstrument } from '../src/core/sim/night';
import { soundRefs } from '../src/resources/ResourcePackImporter';
import { GAME_EVENTS, soundGameEvent } from '../src/core/sim/vibrations';
import { EB } from '../src/core/blocks';

function world(floorY = 9, events: { e: string; s?: string }[] = []) {
  const gen = new WorldGenerator(5);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -32; x <= 63; x++) for (let z = -16; z <= 16; z++) store.setBlock(x, floorY, z, B.STONE);
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'peaceful', emit: (ev) => { events.push(ev as { e: string; s?: string }); }, validateMoves: false, authoritative: true, spawn: { x: 0, y: floorY + 1, z: 0 } });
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



const key = (k: string, meta = 0) => { const d = BLOCKS.find((b) => b && b.key === k); if (!d) throw new Error(k); return makeBlock(d.id, meta); };
const Y = 20;

describe('note block instruments, from Java\'s block list', () => {
  it('uses Java\'s instrument for the block underneath', () => {
    const cases: [string, string][] = [
      ['stone', 'basedrum'], ['cobblestone', 'basedrum'], ['oak_planks', 'bass'], ['sand', 'snare'], ['gravel', 'snare'], ['glass', 'hat'],
      ['gold_block', 'bell'], ['clay', 'flute'], ['packed_ice', 'chime'], ['ice', 'harp'], ['white_wool', 'guitar'], ['bone_block', 'xylophone'],
      ['iron_block', 'iron_xylophone'], ['soul_sand', 'cow_bell'], ['pumpkin', 'didgeridoo'], ['emerald_block', 'bit'], ['hay_block', 'banjo'],
      ['glowstone', 'pling'], ['dirt', 'harp'], ['copper_block', 'trumpet'], ['exposed_copper', 'trumpet_exposed'], ['weathered_copper', 'trumpet_weathered'],
      ['oxidized_copper', 'trumpet_oxidized'], ['waxed_copper_block', 'trumpet'], ['note_block', 'bass'], ['honeycomb_block', 'harp'],
    ];
    let seen = 0;
    for (const [k, want] of cases) {
      const d = BLOCKS.find((b) => b && b.key === k);
      if (!d) continue;
      seen++;
      const v = (d as unknown as { ext?: number }).ext !== undefined ? 218 | ((d as unknown as { ext: number }).ext << 8) : makeBlock(d.id);
      expect(noteInstrument(v, 0), k).toBe(want);
    }
    expect(seen).toBe(cases.length);
  });

  it('a mob head on top picks the mob instrument; a head underneath gives harp', () => {
    expect(noteInstrument(makeBlock(B.STONE), makeBlock(CB.DRAGON_HEAD))).toBe('dragon');
    expect(noteInstrument(makeBlock(B.STONE), makeBlock(VB.WITHER_SKELETON_SKULL))).toBe('wither_skeleton');
    expect(noteInstrument(makeBlock(CB.DRAGON_HEAD), 0)).toBe('harp');
  });
});

describe('playing note blocks like Java', () => {
  function setup() {
    const events: { e: string; s?: string; pitch?: number; k?: string }[] = [];
    const w = world(9, events);
    w.store.setBlock(0, Y - 1, 0, B.STONE);
    w.store.setBlock(0, Y, 0, makeBlock(DB.NOTE_BLOCK, 12));
    return { w, events };
  }

  it('plays only with air or a mob head above, and a head plays at pitch 1 with no note particle', () => {
    const { w, events } = setup();
    w.sim.playNote(0, Y, 0);
    expect(events.filter((e) => e.e === 'sound').map((e) => [e.s, e.pitch])).toEqual([['note.basedrum', 1]]);
    events.length = 0;
    w.store.setBlock(0, Y + 1, 0, B.STONE);
    w.sim.playNote(0, Y, 0);
    expect(events.filter((e) => e.e === 'sound')).toEqual([]);
    w.store.setBlock(0, Y + 1, 0, makeBlock(CB.DRAGON_HEAD));
    w.store.setBlock(0, Y, 0, makeBlock(DB.NOTE_BLOCK, 3));
    w.sim.playNote(0, Y, 0);
    expect(events.filter((e) => e.e === 'sound').map((e) => [e.s, e.pitch])).toEqual([['note.dragon', 1]]);
    expect(events.some((e) => e.e === 'particles' && e.k === 'note')).toBe(false);
  });

  it('playing sends a vibration that a sculk sensor hears', () => {
    const { w } = setup();
    w.set(3, Y, 0, makeBlock(CB.SCULK_SENSOR));
    w.run(2);
    w.sim.playNote(0, Y, 0);
    w.run(6);
    expect(blockMeta(w.at(3, Y, 0)) & 15).toBeGreaterThan(0);
  });

  it('an observer does not see a note being played, but does see it tuned', () => {
    const { w } = setup();
    w.store.setBlock(1, Y, 0, makeBlock(B.OBSERVER, 0));
    w.sim.playNote(0, Y, 0);
    w.run(3);
    expect(blockMeta(w.at(1, Y, 0)) & 8).toBe(0);
    w.run(6);
    w.p.x = 0.5; w.p.y = Y + 1; w.p.z = 2.5; w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.use(w.p, 0, Y, 0, 0, 0, 1);
    expect(blockMeta(w.at(0, Y, 0)) & 31).toBe(13);
    w.run(3);
    expect(blockMeta(w.at(1, Y, 0)) & 8).toBe(8);
  });

  it('an observer sees the note block change when the block under it changes its instrument, not when it stays the same', () => {
    const { w } = setup();
    w.store.setBlock(1, Y, 0, makeBlock(B.OBSERVER, 0));
    w.sim.setBlock(0, Y - 1, 0, B.COBBLESTONE);
    w.run(3);
    expect(blockMeta(w.at(1, Y, 0)) & 8).toBe(0);
    w.run(6);
    w.sim.setBlock(0, Y - 1, 0, B.OAK_PLANKS);
    w.run(3);
    expect(blockMeta(w.at(1, Y, 0)) & 8).toBe(8);
  });

  it('a mob head used on the top face is placed, not used to tune', () => {
    const { w } = setup();
    w.p.x = 0.5; w.p.y = Y + 1; w.p.z = 2.5;
    w.p.inv.slots[w.p.inv.selected] = { id: CB.DRAGON_HEAD, count: 1 };
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(blockMeta(w.at(0, Y, 0)) & 31).toBe(12);
    expect(getBlock(w.at(0, Y + 1, 0)).key).toBe('dragon_head');
  });
});

describe('pack note sounds', () => {
  it('follows event references, so mob-head sounds resolve to the mob\'s own sound files', () => {
    const sj = {
      'block.note_block.imitate.zombie': { sounds: [{ name: 'entity.zombie.ambient', type: 'event' }] },
      'entity.zombie.ambient': { sounds: ['mob/zombie/say1', { name: 'mob/zombie/say2' }] },
      'block.note_block.harp': { sounds: ['note/harp'] },
    };
    expect(soundRefs(sj, 'block.note_block.imitate.zombie')).toEqual(['mob/zombie/say1', 'mob/zombie/say2']);
    expect(soundRefs(sj, 'block.note_block.harp')).toEqual(['note/harp']);
  });
});

describe('sculk vibrations, from Java\'s vibration system', () => {
  const S = 30;
  function field() {
    const w = world(S - 1);
    for (let x = -20; x <= 30; x++) for (let z = -8; z <= 8; z++) w.store.setBlock(x, S - 1, z, B.STONE);
    return w;
  }
  const power = (w: ReturnType<typeof world>, x: number, z: number) => (blockMeta(w.at(x, S, z)) >> 4) & 15;
  const active = (w: ReturnType<typeof world>, x: number, z: number) => (blockMeta(w.at(x, S, z)) & 1) === 1;
  const freq = (w: ReturnType<typeof world>, x: number, z: number) => (w.sim.rs as unknown as { analogAt: (x: number, y: number, z: number) => number }).analogAt(x, S, z);

  it('has Java\'s frequency table', () => {
    expect([GAME_EVENTS.step, GAME_EVENTS.projectile_land, GAME_EVENTS.projectile_shoot, GAME_EVENTS.equip, GAME_EVENTS.shear, GAME_EVENTS.entity_damage, GAME_EVENTS.eat, GAME_EVENTS.container_close, GAME_EVENTS.note_block_play, GAME_EVENTS.block_change, GAME_EVENTS.block_destroy, GAME_EVENTS.block_place, GAME_EVENTS.teleport, GAME_EVENTS.explode])
      .toEqual([1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    expect(soundGameEvent('lever.on')).toBe('block_activate');
    expect(soundGameEvent('door.close')).toBe('block_close');
    expect(soundGameEvent('mob.woolhorn.hurt')).toBe('entity_damage');
    expect(soundGameEvent('tnt.primed')).toBe('prime_fuse');
  });

  it('a sensor outputs the frequency of what it heard on a comparator', () => {
    const w = field();
    w.set(4, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.run(2);
    w.sim.gameEvent('eat', 0.5, S + 0.5, 0.5);
    w.run(6);
    expect(active(w, 4, 0)).toBe(true);
    expect(freq(w, 4, 0)).toBe(8);
    expect(power(w, 4, 0)).toBe(15 - Math.floor(15 / 8 * 4));
  });

  it('a wool block in the line of sight blocks the vibration; one beside the line does not', () => {
    const w = field();
    w.set(4, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.store.setBlock(2, S, 0, B.WHITE_WOOL);
    w.run(2);
    w.sim.gameEvent('eat', 0.5, S + 0.5, 0.5);
    w.run(6);
    expect(active(w, 4, 0)).toBe(false);
    w.store.setBlock(2, S, 0, 0);
    w.store.setBlock(2, S, 1, B.WHITE_WOOL);
    w.sim.gameEvent('eat', 0.5, S + 0.5, 0.5);
    w.run(6);
    expect(active(w, 4, 0)).toBe(true);
  });

  it('steps on carpet and wool are dampened, and a sneaking player\'s steps are ignored', () => {
    const w = field();
    w.set(4, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.run(2);
    const carpet = BLOCKS.find((b) => b && b.key === 'white_carpet')!;
    w.sim.gameEvent('step', 0.5, S, 0.5, w.p, makeBlock(carpet.id));
    w.sim.gameEvent('step', 0.5, S, 0.5, w.p, makeBlock(B.WHITE_WOOL));
    w.p.crouching = true;
    w.sim.gameEvent('step', 0.5, S, 0.5, w.p, makeBlock(B.STONE));
    w.run(6);
    expect(active(w, 4, 0)).toBe(false);
    w.sim.gameEvent('block_place', 0.5, S, 0.5, w.p, makeBlock(B.STONE));
    w.run(6);
    expect(active(w, 4, 0)).toBe(true);
  });

  it('amethyst next to an activated sensor resonates, carrying the frequency to sensors beyond the first one\'s reach', () => {
    const events: { e: string; s?: string }[] = [];
    const w = world(S - 1, events);
    for (let x = -20; x <= 30; x++) for (let z = -8; z <= 8; z++) w.store.setBlock(x, S - 1, z, B.STONE);
    w.set(6, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.store.setBlock(7, S, 0, makeBlock(EB.AMETHYST_BLOCK));
    w.set(14, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.run(2);
    w.sim.gameEvent('explode', 0.5, S + 0.5, 0.5);
    w.run(8);
    expect(active(w, 6, 0)).toBe(true);
    expect(events.some((e) => e.e === 'sound' && e.s === 'amethyst.resonate')).toBe(true);
    w.run(10);
    expect(active(w, 14, 0)).toBe(true);
    expect(freq(w, 14, 0)).toBe(15);
  });

  it('a lever flipped by redstone or a player is heard as block activate (10)', () => {
    const w = field();
    w.set(4, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.store.setBlock(0, S, 0, makeBlock(B.LEVER, 5));
    w.run(2);
    w.p.x = 0.5; w.p.y = S; w.p.z = 2.5; w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.use(w.p, 0, S, 0, 0, 1, 0);
    w.run(6);
    expect(active(w, 4, 0)).toBe(true);
    expect(freq(w, 4, 0)).toBe(10);
  });

  it('mobs walking set off sensors too, not just players', () => {
    const w = field();
    w.set(4, S, 0, makeBlock(CB.SCULK_SENSOR));
    w.run(2);
    const m = w.sim.spawnMob('woolhorn', -2.5, S, 0.5);
    for (let i = 0; i < 40 && !active(w, 4, 0); i++) { m.vx = 3; m.vz = 0; w.run(1); }
    expect(active(w, 4, 0)).toBe(true);
    expect(freq(w, 4, 0)).toBe(1);
  });
});

describe('item-order wireless', () => {
  it('ticks entities in creation order, keeping the order of items made in the same tick', () => {
    const w = world();
    const a = w.sim.spawnItem(0.5, 40, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    w.run(1);
    const b = w.sim.spawnItem(5.5, 40, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    const c = w.sim.spawnItem(-5.5, 40, 0.5, { id: I.STICK, count: 1 }, 0, 0, 0)!;
    const order: number[] = [];
    const sim = w.sim as unknown as { tickEntity: (e: { id: number }) => void };
    const tick = sim.tickEntity.bind(sim);
    sim.tickEntity = (e) => { if ([a.id, b.id, c.id].includes(e.id)) order.push(e.id); tick(e); };
    w.run(2);
    expect(order).toEqual([a.id, b.id, c.id, a.id, b.id, c.id]);
  });
});

describe('v118 release', () => {
  it('is version 1.18.0 on protocol 93, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.18.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(GAME_VERSION.localeCompare('1.17.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
