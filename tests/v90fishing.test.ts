import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entTypeCode, Entity } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { I, getItem, CREATIVE_HIDDEN } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { ENCH, supports, enchantability } from '../src/core/enchants';
import { fishLoot, FISH_JUNK, FISH_TREASURE } from '../src/core/sim/angling';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { Rng } from '../src/core/rng';

const G = 64;
function world() {
  const gen = new WorldGenerator(90, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  for (let x = -6; x <= 6; x++) for (let z = -12; z <= 1; z++) for (let y = G - 4; y < G; y++) blocks.set(k(x, y, z), B.WATER);
  const sim = new WorldSim({ seed: 90, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5;
  p.inv.slots[p.inv.selected] = { id: I.FISHING_ROD, count: 1 };
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const use = (pitch = 0.35) => { now += 300; sim.setNow(now); return sim.shootBow(p, 1, 0, pitch); };
  const bobber = () => [...sim.entities.values()].find((e) => e.kind === 'arrow' && e.type === 'bobber') as Entity | undefined;
  return { sim, p, step, use, bobber };
}

describe('fishing rod items', () => {
  it('exist like Java with textures, durability and recipes', () => {
    const rod = getItem(I.FISHING_ROD)!;
    expect(rod.name).toBe('Fishing Rod');
    expect(rod.maxStack).toBe(1);
    expect(rod.durability ?? rod.tool?.durability).toBe(64);
    expect(getItem(I.FISHING_ROD_CAST)).toBeTruthy();
    expect(CREATIVE_HIDDEN.has(I.FISHING_ROD_CAST)).toBe(true);
    for (const t of ['fishing_rod', 'fishing_rod_cast', 'lead']) expect(defaultItemTexture(t)).toBeTruthy();
    const inv = emptyInv(); inv.craftSize = 3;
    [null, null, I.STICK, null, I.STICK, I.STRING, I.STICK, null, I.STRING].forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; });
    expect(craftResult(inv)?.stack).toEqual({ id: I.FISHING_ROD, count: 1 });
    const inv2 = emptyInv(); inv2.craftSize = 3;
    [I.FISHING_ROD, B.WARPED_FUNGUS].forEach((id, i) => { inv2.craft[i] = { id, count: 1 }; });
    expect(craftResult(inv2)?.stack).toEqual({ id: I.FUNGUS_STICK, count: 1 });
  });

  it('takes Lure, Luck of the Sea, Unbreaking and Mending', () => {
    for (const k of ['lure', 'luck_of_the_sea', 'unbreaking', 'mending']) expect(supports(k, I.FISHING_ROD)).toBe(true);
    expect(supports('sharpness', I.FISHING_ROD)).toBe(false);
    expect(ENCH.get('lure')?.max).toBe(3);
    expect(ENCH.get('luck_of_the_sea')?.max).toBe(3);
    expect(enchantability(I.FISHING_ROD)).toBe(1);
  });
});

describe('fishing loot', () => {
  it('is mostly fish, with more treasure from Luck of the Sea and none from closed water', () => {
    const r = new Rng(5);
    const count = (luck: number, open: boolean) => {
      let fish = 0, junk = 0, treasure = 0;
      for (let i = 0; i < 4000; i++) {
        const s = fishLoot(r, luck, open);
        if ([I.RAW_COD, I.RAW_SALMON, I.TROPICAL_FISH, I.PUFFERFISH].includes(s.id as never)) fish++;
        else if (FISH_TREASURE.some((t) => t === s.id)) treasure++;
        else if (FISH_JUNK.some((t) => t === s.id)) junk++;
      }
      return { fish, junk, treasure };
    };
    const a = count(0, true), b = count(3, true), c = count(0, false);
    expect(a.fish).toBeGreaterThan(3200);
    expect(a.treasure).toBeGreaterThan(100);
    expect(b.treasure).toBeGreaterThan(a.treasure * 1.8);
    expect(b.junk).toBeLessThan(a.junk);
    expect(c.treasure).toBe(0);
  });
});

describe('casting and reeling', () => {
  it('casts a bobber that floats on water and reels it back in for nothing early', () => {
    const w = world();
    expect(w.use()).toBe(true);
    const b = w.bobber()!;
    expect(b).toBeTruthy();
    expect(entTypeCode(b)).toBe(60002);
    w.step(80);
    expect(b.z).toBeLessThan(1);
    expect(b.y).toBeGreaterThan(G - 0.6);
    expect(b.y).toBeLessThan(G + 0.3);
    w.use();
    expect(w.bobber()).toBeUndefined();
    expect(w.p.inv.slots[w.p.inv.selected]?.dmg ?? 0).toBe(0);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item')).toBe(false);
  });

  it('catches something when reeled during a bite, costing one durability and giving XP', () => {
    const w = world();
    w.use(); w.step(80);
    const b = w.bobber()!;
    b.fishT = 1;
    w.step(2);
    expect((b.biteT ?? 0)).toBeGreaterThan(0);
    const xp = w.p.xp;
    w.use();
    expect(w.bobber()).toBeUndefined();
    const items = [...w.sim.entities.values()].filter((e) => e.kind === 'item');
    expect(items.length).toBe(1);
    expect(w.p.inv.slots[w.p.inv.selected]?.dmg).toBe(1);
    expect(w.p.xp).toBeGreaterThan(xp);
    const it0 = items[0];
    expect(Math.hypot(w.p.x - it0.x, w.p.z - it0.z)).toBeGreaterThan(Math.hypot(it0.vx, it0.vz) * 0.05);
    expect(it0.vz).toBeGreaterThan(0);
  });

  it('waits less with Lure', () => {
    const waits = (lure: number) => {
      const w = world();
      w.p.inv.slots[w.p.inv.selected] = { id: I.FISHING_ROD, count: 1, ...(lure ? { en: { lure } } : {}) };
      let total = 0;
      for (let i = 0; i < 12; i++) { w.use(); w.step(40); total += w.bobber()?.fishT ?? 0; w.use(); }
      return total;
    };
    expect(waits(3)).toBeLessThan(waits(0));
  });

  it('snaps the line when the rod is put away', () => {
    const w = world();
    w.use(); w.step(5);
    expect(w.bobber()).toBeTruthy();
    w.p.inv.selected = (w.p.inv.selected + 1) % 9;
    w.step(2);
    expect(w.bobber()).toBeUndefined();
  });

  it('hooks a mob and pulls it toward the player', () => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let z = -8; z <= 1; z++) for (let y = G - 4; y < G; y++) w.sim.setBlock(x, y, z, B.STONE);
    const m = w.sim.spawnMob('mudsnout', 0.5, G, 2);
    w.use(-0.15); w.step(30);
    const b = w.bobber()!;
    expect(b.hooked).toBe(m.id);
    w.use();
    expect(m.vz).toBeGreaterThan(0.5);
    expect(w.p.inv.slots[w.p.inv.selected]?.dmg).toBe(5);
  });
});
