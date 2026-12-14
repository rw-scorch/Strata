import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, Entity, entTypeCode, entExtra } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { I, getItem, armorItemId, ITEM_BY_KEY } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { ENT_KIND } from '../src/core/protocol';
import { STAND_HP, standEquip } from '../src/core/sim/stand';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64;
const IRON_CHEST = armorItemId(1, 1), DIA_CHEST = armorItemId(3, 1), IRON_BOOTS = armorItemId(1, 3), IRON_HELM = armorItemId(1, 0);
function world() {
  const gen = new WorldGenerator(93, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 93, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 4.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 4.5; p.yaw = 0; p.pitch = 0;
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const stands = () => [...sim.entities.values()].filter((e) => e.kind === 'stand');
  const place = () => { hold(I.ARMOR_STAND, 2); sim.use(p, 0, G - 1, 1, 0, 1, 0); return stands()[0]; };
  const hit = () => { now += 60; sim.setNow(now); return sim.attack(p, stands()[0].id); };
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id).sort();
  return { sim, p, step, hold, stands, place, hit, items, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), tick: () => step() };
}

describe('armor stand item', () => {
  it('exists like Java, with a texture and the stick and smooth stone slab recipe', () => {
    const it0 = getItem(I.ARMOR_STAND)!;
    expect(it0.name).toBe('Armor Stand');
    expect(it0.maxStack).toBe(16);
    expect(defaultItemTexture('armor_stand')).toBeTruthy();
    const inv = emptyInv(); inv.craftSize = 3;
    const S = I.STICK, L = ITEM_BY_KEY.get('smooth_stone_slab')!.id;
    [S, S, S, null, S, null, S, L, S].forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; });
    expect(craftResult(inv)?.stack).toEqual({ id: I.ARMOR_STAND, count: 1 });
    expect(ENT_KIND.stand).toBe(9);
  });
});

describe('placing', () => {
  it('stands on the block above, faces the player in 45 degree steps, and has 20 health', () => {
    const w = world();
    w.p.yaw = 0.3;
    const s = w.place();
    expect(s).toBeTruthy();
    expect([s.x, s.y, s.z]).toEqual([0.5, G, 1.5]);
    expect(s.yaw).toBeCloseTo(Math.PI);
    expect(s.health).toBe(STAND_HP);
    expect(STAND_HP).toBe(20);
    expect(s.hw).toBe(0.25); expect(s.h).toBe(1.975);
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(1);
    expect(entTypeCode(s)).toBe(0);
  });

  it('needs two blocks of room and cannot go on the underside of a block', () => {
    const w = world();
    w.set(0, G + 1, 1, B.STONE);
    expect(w.place()).toBeUndefined();
    const w2 = world();
    w2.hold(I.ARMOR_STAND);
    w2.sim.use(w2.p, 0, G - 1, 1, 0, -1, 0);
    expect(w2.stands().length).toBe(0);
  });
});

describe('breaking', () => {
  it('wobbles on the first punch and breaks on a second within five ticks, dropping itself and its armor', () => {
    const w = world();
    const s = w.place();
    s.gear = [null, { id: IRON_CHEST, count: 1 }, null, null];
    w.hold(I.STICK);
    expect(w.hit()).toBe(true);
    expect(w.stands().length).toBe(1);
    w.step(1);
    expect(s.flags % 2).toBe(1);
    w.hit();
    expect(w.stands().length).toBe(0);
    expect(w.items()).toEqual([I.ARMOR_STAND, IRON_CHEST].sort());
  });

  it('only wobbles again when the punches are slow', () => {
    const w = world();
    w.place();
    w.hit(); w.step(8); w.hit(); w.step(8); w.hit();
    expect(w.stands().length).toBe(1);
  });

  it('breaks in one hit with no drops in creative', () => {
    const w = world();
    const s = w.place();
    s.gear = [{ id: IRON_HELM, count: 1 }, null, null, null];
    w.p.mode = 'creative';
    w.hit();
    expect(w.stands().length).toBe(0);
    expect(w.items()).toEqual([]);
  });

  it('is broken by arrows, dropping itself', () => {
    const w = world();
    w.place();
    w.hold(I.BOW);
    w.p.inv.slots[(w.p.inv.selected + 1) % 9] = { id: I.ARROW, count: 4 };
    w.sim.setNow(5e6);
    expect(w.sim.shootBow(w.p, 1, 0, 0)).toBe(true);
    w.step(10);
    expect(w.stands().length).toBe(0);
    expect(w.items()).toContain(I.ARMOR_STAND);
  });

  it('is blown apart by explosions, dropping only its armor', () => {
    const w = world();
    const s = w.place();
    s.gear = [null, null, null, { id: IRON_BOOTS, count: 1 }];
    w.sim.explode(1.5, G + 0.5, 1.5, 3);
    expect(w.stands().length).toBe(0);
    expect(w.items()).not.toContain(I.ARMOR_STAND);
    expect(w.items()).toContain(IRON_BOOTS);
  });

  it('burns: fire wears it down and it falls apart, dropping only its armor', () => {
    const w = world();
    const s = w.place();
    s.gear = [{ id: IRON_HELM, count: 1 }, null, null, null];
    w.set(0, G, 1, B.FIRE);
    w.step(2);
    expect(s.fire).toBeGreaterThan(0);
    expect(s.health).toBeLessThan(STAND_HP);
    expect(w.stands().length).toBe(1);
    w.step(200);
    expect(w.stands().length).toBe(0);
    expect(w.items()).toEqual([IRON_HELM]);
  });

  it('burning out of the fire takes 4 health a second', () => {
    const w = world();
    const s = w.place();
    s.fire = 100;
    w.step(21);
    expect(s.health).toBe(STAND_HP - 4);
  });
});

describe('dressing', () => {
  it('takes armor into the right slot and swaps out what was there', () => {
    const w = world();
    const s = w.place();
    w.hold(IRON_CHEST);
    expect(w.sim.useEntity(w.p, s.id)).toBe(true);
    expect(s.gear?.[1]?.id).toBe(IRON_CHEST);
    expect(w.p.inv.slots[w.p.inv.selected]).toBeNull();
    w.hold(DIA_CHEST);
    w.sim.useEntity(w.p, s.id);
    expect(s.gear?.[1]?.id).toBe(DIA_CHEST);
    expect(w.p.inv.slots[w.p.inv.selected]?.id).toBe(IRON_CHEST);
    w.hold(IRON_BOOTS);
    w.sim.useEntity(w.p, s.id);
    expect(s.gear?.[3]?.id).toBe(IRON_BOOTS);
  });

  it('hands back the piece you point at with an empty hand', () => {
    const w = world();
    const s = w.place();
    s.gear = [{ id: IRON_HELM, count: 1 }, { id: IRON_CHEST, count: 1 }, null, { id: IRON_BOOTS, count: 1 }];
    w.p.inv.slots[w.p.inv.selected] = null;
    w.p.pitch = Math.atan2(1.2 - 1.62, 2.75);
    w.sim.useEntity(w.p, s.id);
    expect(w.p.inv.slots[w.p.inv.selected]?.id).toBe(IRON_CHEST);
    expect(s.gear?.[1]).toBeNull();
    w.p.inv.slots[w.p.inv.selected] = null;
    w.p.pitch = Math.atan2(0.3 - 1.62, 2.75);
    w.sim.useEntity(w.p, s.id);
    expect(w.p.inv.slots[w.p.inv.selected]?.id).toBe(IRON_BOOTS);
  });

  it('sends its armor to clients in the entity data', () => {
    const w = world();
    const s = w.place();
    s.gear = [{ id: IRON_HELM, count: 1, en: { protection: 1 } }, null, { id: armorItemId(1, 2), count: 1 }, null];
    w.step(1);
    const eq = standEquip(entExtra(s), s.flags);
    expect(eq.slice(0, 6)).toEqual([0, 0, IRON_HELM, 0, armorItemId(1, 2), 0]);
    expect(eq[6] & (1 << 2)).toBeTruthy();
  });
});

describe('an entity like any other', () => {
  it('falls, bounces on slime like a mob, and gets pulled by fishing rods', () => {
    const w = world();
    const s = w.place();
    for (let x = -2; x <= 2; x++) for (let z = -1; z <= 3; z++) w.set(x, G - 1, z, B.SLIME_BLOCK);
    s.y = G + 5;
    let top = -1e9, landed = false;
    for (let i = 0; i < 60; i++) { w.step(); if (s.y < G + 0.2) landed = true; if (landed) top = Math.max(top, s.y); }
    expect(top - G).toBeGreaterThan(2);
  });

  it('can be hooked and reeled in', () => {
    const w = world();
    const s = w.place();
    s.x = 0.5; s.z = 2.2;
    w.step(20);
    w.hold(I.FISHING_ROD);
    w.sim.shootBow(w.p, 1, 0, -0.1);
    w.step(20);
    const bob = [...w.sim.entities.values()].find((e) => e.type === 'bobber') as Entity;
    expect(bob?.hooked).toBe(s.id);
    w.sim.setNow(1e7);
    w.sim.shootBow(w.p, 1, 0, -0.1);
    expect(s.vz).toBeGreaterThan(0.5);
  });

  it('rides in boats it bumps into', () => {
    const w = world();
    const s = w.place();
    w.sim.placeBoat(w.p, 0, G, 2, 0);
    const b = [...w.sim.entities.values()].find((e) => e.kind === 'boat')!;
    w.step(6);
    expect(b.crew).toContain(s.id);
    expect(s.inBoat).toBe(b.id);
  });

  it('is saved and loaded with its armor, name, facing and health', () => {
    const w = world();
    const s = w.place();
    s.gear = [{ id: IRON_HELM, count: 1 }, null, null, null]; s.cname = 'Sir Stand'; s.health = 12.5;
    const fx = w.sim.fixtures();
    const w2 = world();
    w2.sim.loadFixtures(JSON.parse(JSON.stringify(fx)));
    const t = w2.stands()[0];
    expect(t.gear?.[0]?.id).toBe(IRON_HELM);
    expect(t.cname).toBe('Sir Stand');
    expect(t.yaw).toBeCloseTo(Math.PI);
    expect(t.health).toBe(12.5);
  });
});

describe('v92 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.92.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(78);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(44);
  });
});
