import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entTypeCode, entExtra, Entity } from '../src/core/sim/WorldSim';
import { B, FENCE_BASE, makeBlock } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { LEASHABLE } from '../src/core/sim/angling';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64;
function world() {
  const gen = new WorldGenerator(91, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 91, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 0.5;
  p.inv.slots[p.inv.selected] = { id: I.LEAD, count: 3 };
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const ropes = () => [...sim.entities.values()].filter((e) => e.kind === 'arrow' && e.type === 'rope');
  const leads = () => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === I.LEAD).reduce((s, e) => s + e.item!.count, 0);
  return { sim, p, step, ropes, leads };
}

describe('leads', () => {
  it('craft two from string and a slime ball', () => {
    expect(getItem(I.LEAD)?.name).toBe('Lead');
    const inv = emptyInv(); inv.craftSize = 3;
    [I.STRING, I.STRING, null, I.STRING, I.SLIME_BALL, null, null, null, I.STRING].forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; });
    expect(craftResult(inv)?.stack).toEqual({ id: I.LEAD, count: 2 });
  });

  it('leash animals but not villagers or monsters', () => {
    for (const t of ['woolhorn', 'mudsnout', 'loamhide', 'windmane', 'greyfang', 'cloudhulk']) expect(LEASHABLE.has(t as never)).toBe(true);
    for (const t of ['villager', 'hollowed', 'silverfin', 'wayfarer']) expect(LEASHABLE.has(t as never)).toBe(false);
  });

  it('ties to the player, shows a rope to clients, and drags the animal along', () => {
    const w = world();
    const m = w.sim.spawnMob('mudsnout', 3.5, G, 0.5);
    expect(w.sim.useEntity(w.p, m.id)).toBe(true);
    expect(m.leash?.p).toBe('a');
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(2);
    const r = w.ropes();
    expect(r.length).toBe(1);
    expect(entTypeCode(r[0])).toBe(60003);
    expect(entExtra(r[0])).toBe(m.id * 2);
    w.p.x = 9.5; w.step(60);
    expect(m.x).toBeGreaterThan(4.5);
    expect(m.leash).toBeTruthy();
    expect(Math.abs(r[0].x - w.p.x)).toBeLessThan(0.01);
  });

  it('snaps past ten blocks and drops the lead', () => {
    const w = world();
    const m = w.sim.spawnMob('mudsnout', 1.5, G, 0.5);
    w.sim.useEntity(w.p, m.id);
    w.p.x = 30; w.step(2);
    expect(m.leash).toBeUndefined();
    expect(w.ropes().length).toBe(0);
    expect(w.leads()).toBe(1);
  });

  it('unties when the holder uses the animal again', () => {
    const w = world();
    const m = w.sim.spawnMob('mudsnout', 1.5, G, 0.5);
    w.sim.useEntity(w.p, m.id);
    w.p.inv.slots[w.p.inv.selected] = null;
    w.sim.useEntity(w.p, m.id);
    expect(m.leash).toBeUndefined();
    w.step(1);
    expect(w.ropes().length).toBe(0);
    expect(w.leads()).toBe(1);
  });

  it('ties to a fence with a knot, hands back on a second click, and breaks with the fence', () => {
    const w = world();
    w.sim.setBlock(2, G, 2, makeBlock(FENCE_BASE));
    const m = w.sim.spawnMob('mudsnout', 1.5, G, 0.5);
    w.sim.useEntity(w.p, m.id);
    w.p.inv.slots[w.p.inv.selected] = null;
    expect(w.sim.use(w.p, 2, G, 2, 0, 1, 0)).toBe(true);
    expect(m.leash?.knot).toEqual([2, G, 2]);
    w.step(1);
    const r = w.ropes()[0];
    expect(entExtra(r) & 1).toBe(1);
    expect(r.x).toBeCloseTo(2.5); expect(r.z).toBeCloseTo(2.5);
    w.p.x = 20; w.step(40);
    expect(m.leash?.knot).toBeTruthy();
    expect(Math.hypot(m.x - 2.5, m.z - 2.5)).toBeLessThan(7);
    expect(w.sim.pastureTag(m).kn).toEqual([2, G, 2]);
    w.p.x = 0.5;
    w.sim.use(w.p, 2, G, 2, 0, 1, 0);
    expect(m.leash?.p).toBe('a');
    w.sim.use(w.p, 2, G, 2, 0, 1, 0);
    w.sim.setBlock(2, G, 2, 0);
    w.step(2);
    expect(m.leash).toBeUndefined();
    expect(w.leads()).toBe(1);
  });

  it('restores a fence knot from a saved tag', () => {
    const w = world();
    w.sim.setBlock(2, G, 2, makeBlock(FENCE_BASE));
    const m = w.sim.spawnMob('loamhide', 1.5, G, 0.5);
    w.sim.applyPastureTag(m, { kn: [2, G, 2] });
    expect(m.leash?.knot).toEqual([2, G, 2]);
    w.step(1);
    expect(w.ropes().length).toBe(1);
    expect((w.ropes()[0] as Entity).hooked).toBe(m.id);
  });
});

describe('v90 release', () => {
  it('bumps the version', () => {
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(90);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(76);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(43);
  });
});
