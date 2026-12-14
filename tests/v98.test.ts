import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MobType } from '../src/core/sim/mobs';
import { B, IB, XV, X, makeBlock, blockId, GLASS_PANE } from '../src/core/blocks';

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(seed = 98) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = G + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = G + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, hold, ticks, mob, events, priv, get: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v), raw: (x: number, y: number, z: number, v: number) => store.setBlock(x, y, z, v) };
}

describe('brittle ice', () => {
  it('turns a water source beside blue ice into brittle ice once water updates', () => {
    const w = world();
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) w.raw(x, G + 1, z, makeBlock(B.STONE));
    w.raw(0, G + 1, 0, B.WATER);
    w.raw(1, G + 1, 0, 0);
    w.set(1, G + 1, 0, X(XV.BLUE_ICE));
    w.ticks(20);
    expect(blockId(w.get(0, G + 1, 0))).toBe(IB.BRITTLE_ICE);
  });

  it('leaves water beside blue ice alone when nothing updates it', () => {
    const w = world();
    w.raw(0, G + 1, 0, B.WATER);
    w.raw(1, G + 1, 0, X(XV.BLUE_ICE));
    w.ticks(20);
    expect(w.get(0, G + 1, 0)).toBe(B.WATER);
  });

  it('does not freeze water that only touches blue ice from above or below', () => {
    const w = world();
    for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) { w.raw(x, G + 1, z, makeBlock(B.STONE)); w.raw(x, G + 2, z, makeBlock(B.STONE)); }
    w.raw(0, G + 1, 0, B.WATER);
    w.raw(0, G + 2, 0, 0);
    w.set(0, G + 2, 0, X(XV.BLUE_ICE));
    w.ticks(20);
    expect(w.get(0, G + 1, 0)).toBe(B.WATER);
  });
});

import { newMap, updateMap, MapReader, mapColorOf } from '../src/core/maps';

describe('map staircasing', () => {
  const fullUpdate = (m: ReturnType<typeof newMap>, r: MapReader) => { for (let px = m.cx - 64; px < m.cx + 64; px += 16) for (let pz = m.cz - 64; pz < m.cz + 64; pz += 16) for (let s = 0; s < 16; s++) updateMap(m, r, px, pz, s); };
  const reader = (h: (x: number, z: number) => number): MapReader => ({ minY: -64, loaded: () => true, top: (x, z) => h(x, z), get: (x, y, z) => (y <= h(x, z) ? makeBlock(B.STONE) : 0) });
  const shade = (m: ReturnType<typeof newMap>, x: number, z: number) => m.c[(z - (m.cz - 64)) * 128 + (x - (m.cx - 64))] & 3;

  it('shades a pixel by its height against the pixel north of it, like Java', () => {
    const m = newMap(1, 0, 0, 0, 'o');
    const x0 = m.cx - 64, z0 = m.cz - 64;
    const h = (x: number, z: number) => { const dz = z - z0; if (dz >= 10 && dz < 20) return 70 + (dz - 10); if (dz >= 30 && dz < 40) return 70 - (dz - 30); return 70; };
    fullUpdate(m, reader(h));
    for (let dz = 11; dz < 20; dz++) expect(shade(m, x0 + 40, z0 + dz)).toBe(2);
    for (let dz = 31; dz < 40; dz++) expect(shade(m, x0 + 40, z0 + dz)).toBe(0);
    for (let dz = 50; dz < 60; dz++) expect(shade(m, x0 + 40, z0 + dz)).toBe(1);
  });

  it('shades the top row against the block just north of the map', () => {
    const m = newMap(2, 0, 0, 0, 'o');
    const z0 = m.cz - 64, x0 = m.cx - 64;
    fullUpdate(m, reader((x, z) => (z < z0 ? 60 : 70)));
    expect(shade(m, x0 + 64, z0)).toBe(2);
    const m2 = newMap(3, 0, 0, 0, 'o');
    fullUpdate(m2, reader((x, z) => (z < z0 ? 80 : 70)));
    expect(shade(m2, x0 + 64, z0)).toBe(0);
  });

  it('uses the checkerboard dither only on flat ground at the threshold, never on one-block steps', () => {
    const m = newMap(4, 0, 0, 0, 'o');
    const x0 = m.cx - 64, z0 = m.cz - 64;
    fullUpdate(m, reader((x, z) => 70 + Math.max(0, z - z0 - 20)));
    for (let dx = 30; dx < 40; dx++) expect(shade(m, x0 + dx, z0 + 30)).toBe(2);
    for (let dx = 30; dx < 40; dx++) expect(shade(m, x0 + dx, z0 + 10)).toBe(1);
    expect(mapColorOf(makeBlock(B.STONE))).toBeGreaterThan(0);
  });
});

import { villagerOffers, unlocked } from '../src/core/trades';
import { VILLAGER_TYPES, villagerTypeFor } from '../src/core/sim/villagerType';
import { I, explorerId, bannerItem } from '../src/core/items';
import { MF } from '../src/core/sim/WorldSim';

const VT = (k: string) => VILLAGER_TYPES.indexOf(k as never);
const mapKeys = ['desert_village_map', 'plains_village_map', 'snowy_village_map', 'taiga_village_map', 'jungle_pyramid_map', 'swamp_hut_map'];
const MAP_TYPES: Record<string, string[]> = {
  taiga_village_map: ['swamp', 'snow', 'plains'], swamp_hut_map: ['taiga', 'snow', 'jungle'], snowy_village_map: ['taiga', 'swamp'],
  plains_village_map: ['taiga', 'snow', 'savanna', 'desert'], jungle_pyramid_map: ['swamp', 'savanna', 'desert'], desert_village_map: ['savanna', 'jungle'],
};
const BANNER_TYPES: Record<string, string[]> = {
  white: ['snow', 'plains'], orange: ['savanna', 'desert'], magenta: ['savanna'], blue: ['snow', 'taiga'], light_blue: ['snow', 'swamp'], yellow: ['plains', 'jungle'],
  lime: ['desert', 'taiga'], pink: ['taiga', 'plains'], gray: ['desert'], cyan: ['desert', 'snow'], purple: ['taiga', 'swamp'], brown: ['plains', 'jungle'],
  green: ['desert', 'savanna', 'jungle'], red: ['snow', 'savanna'], black: ['swamp'],
};

describe('villager types', () => {
  it('come from the biome like Java', () => {
    expect(VILLAGER_TYPES).toEqual(['plains', 'desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga']);
    const want: Record<string, string> = { desert: 'desert', badlands: 'desert', jungle: 'jungle', savanna: 'savanna', snowy_tundra: 'snow', snowy_mountains: 'snow', ice_spikes: 'snow', swamp: 'swamp', mangrove_swamp: 'swamp', taiga: 'taiga', old_growth_taiga: 'taiga', mountains: 'taiga', plains: 'plains', forest: 'plains', cherry_grove: 'plains', ocean: 'plains' };
    for (const [b, t] of Object.entries(want)) expect(VILLAGER_TYPES[villagerTypeFor(b)]).toBe(t);
    expect(villagerTypeFor(null)).toBe(0);
  });

  it('pick a type for a villager from where it stands and send it with its flags and trades', () => {
    const w = world();
    let dx = 0, dz = 0;
    for (let r = 0; r < 4000 && !dx; r += 64) for (let a = 0; a < 16 && !dx; a++) { const x = Math.round(Math.cos(a) * r), z = Math.round(Math.sin(a) * r); if (w.sim.biomeIdAt(x, z) === 'desert') { dx = x; dz = z; } }
    expect(dx || dz).toBeTruthy();
    w.add('ann', dx + 3.5, dz + 0.5);
    const v = w.mob('villager', dx + 0.5, dz + 0.5);
    w.ticks(2);
    expect(v.vt).toBe(VT('desert'));
    expect((v.flags >> 16) & 7).toBe(VT('desert') + 1);
    expect(MF).toBeTruthy();
  });
});

describe('cartographer trades (26.3 table)', () => {
  const all = (vt: number, seed: number) => villagerOffers('cartographer', seed, undefined, vt);
  it('always offers both novice trades', () => {
    for (let s = 0; s < 20; s++) {
      const t0 = all(0, s).filter((o) => o.tier === 0);
      expect(t0.map((o) => [o.cost.map((c) => `${c.count}x${c.id}`).join('+'), o.give.id, o.xp])).toEqual([[`24x${I.PAPER}`, I.EMERALD, 2], [`7x${I.EMERALD}`, I.EMPTY_MAP, 1]]);
    }
  });

  it('only sells explorer maps for other village types', () => {
    for (const t of VILLAGER_TYPES) for (let s = 0; s < 40; s++) {
      const t1 = all(VT(t), s).filter((o) => o.tier === 1);
      expect(t1.length).toBe(2);
      for (const o of t1) {
        if (o.give.id === I.EMERALD) { expect(o.cost[0]).toEqual({ id: GLASS_PANE, count: 11 }); expect(o.xp).toBe(10); continue; }
        const k = mapKeys.find((m) => explorerId(m) === o.give.id)!;
        expect(k).toBeTruthy();
        expect(MAP_TYPES[k]).toContain(t);
        expect(o.cost).toEqual([{ id: I.EMERALD, count: 8 }, { id: I.COMPASS, count: 1 }]);
        expect(o.xp).toBe(5);
      }
    }
  });

  it('sells banners that fit the village and an item frame at Expert, the globe pattern at Master', () => {
    for (const t of VILLAGER_TYPES) for (let s = 0; s < 40; s++) {
      const list = all(VT(t), s);
      const t3 = list.filter((o) => o.tier === 3);
      expect(t3.length).toBe(2);
      for (const o of t3) {
        if (o.give.id === I.ITEM_FRAME) { expect(o.cost).toEqual([{ id: I.EMERALD, count: 7 }]); expect(o.xp).toBe(15); continue; }
        const c = Object.keys(BANNER_TYPES).find((k) => bannerItem(k as never) === o.give.id)!;
        expect(c).toBeTruthy();
        expect(BANNER_TYPES[c]).toContain(t);
        expect(o.cost).toEqual([{ id: I.EMERALD, count: 2 }]);
        expect(o.xp).toBe(15);
      }
      const t4 = list.filter((o) => o.tier === 4);
      expect(t4.map((o) => [o.give.id, o.cost[0].count, o.xp])).toEqual([[I.PATTERN_BASE + 2, 8, 30]]);
    }
  });

  it('keeps the journeyman trades', () => {
    const t2 = new Set<number>();
    for (let s = 0; s < 40; s++) for (const o of all(0, s).filter((x) => x.tier === 2)) t2.add(o.give.id);
    expect([...t2].sort()).toEqual([I.EMERALD, explorerId('ocean_monument_map'), explorerId('buried_trial_chambers_map')].sort());
  });

  it('unlocks with the same type so the client and server agree', () => {
    expect(unlocked('cartographer', 999, 7, undefined, VT('snow')).length).toBe(all(VT('snow'), 7).length);
  });
});

import { critSparks, damageSparks, unBox, hitBox } from '../src/core/sim/hitFx';
import { MF as MFLAGS } from '../src/core/sim/WorldSim';
import { toolId } from '../src/core/items';
import { PACK_PARTICLES } from '../src/resources/ResourcePackImporter';

describe('hit particles like Java', () => {
  const fx = (w: ReturnType<typeof world>, k: string) => w.events.filter((e) => e.e === 'particles' && (e as { k: string }).k === k) as unknown as { x: number; y: number; z: number; d?: number }[];
  const ready = (w: ReturnType<typeof world>, p: P) => { w.ticks(40); w.sim.setNow((w.sim as unknown as { now: number }).now); };

  it('sends a crit burst with the target box and damage hearts when a falling hit lands', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const z = w.mob('hollowed', 2.5, 0.5);
    z.noAI = true; z.health = 200;
    w.hold(p, toolId(4, 3));
    ready(w, p);
    z.health = 200; z.fire = 0;
    w.events.length = 0;
    Object.assign(p, { peakY: G + 2.5, y: G + 1.2, flags: 0, yaw: -Math.PI / 2 });
    expect(w.sim.attack(p, z.id)).toBe(true);
    const c = fx(w, 'crit');
    expect(c.length).toBe(1);
    expect(unBox(c[0].d)).toEqual([z.hw, z.h]);
    const d = fx(w, 'dmg');
    expect(d.length).toBe(1);
    expect(d[0].d).toBe(Math.floor((200 - z.health) * 0.5));
    expect(d[0].y).toBeCloseTo(z.y + z.h * 0.5, 5);
    expect(fx(w, 'magic').length).toBe(0);
  });

  it('adds the blue magic crit only when an enchantment adds damage', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const z = w.mob('hollowed', 2.5, 0.5);
    z.noAI = true; z.health = 200;
    p.inv.slots[p.inv.selected] = { id: toolId(4, 3), count: 1, en: { sharpness: 3 } };
    ready(w, p);
    z.health = 200; z.fire = 0;
    w.events.length = 0;
    Object.assign(p, { flags: MFLAGS.GROUND, yaw: -Math.PI / 2 });
    w.sim.attack(p, z.id);
    expect(fx(w, 'magic').length).toBe(1);
    expect(fx(w, 'crit').length).toBe(0);
  });

  it('shows no damage hearts for two damage or less', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const z = w.mob('hollowed', 2.5, 0.5);
    z.noAI = true; z.health = 200;
    p.inv.slots[p.inv.selected] = null;
    ready(w, p);
    z.health = 200; z.fire = 0;
    w.events.length = 0;
    Object.assign(p, { flags: MFLAGS.GROUND, yaw: -Math.PI / 2 });
    w.sim.attack(p, z.id);
    expect(200 - z.health).toBeLessThanOrEqual(2);
    expect(fx(w, 'dmg').length).toBe(0);
  });

  it('puts the sweep one block in front of the player at mid height', () => {
    const w = world(), p = w.add('a', 0.5, 0.5);
    const z = w.mob('hollowed', 2.5, 0.5);
    z.noAI = true; z.health = 200;
    w.hold(p, toolId(4, 3));
    ready(w, p);
    z.health = 200; z.fire = 0;
    w.events.length = 0;
    Object.assign(p, { flags: MFLAGS.GROUND, yaw: -Math.PI / 2 });
    w.sim.attack(p, z.id);
    const s = fx(w, 'sweep');
    expect(s.length).toBe(1);
    expect(s[0].x).toBeCloseTo(p.x + 1, 5);
    expect(s[0].z).toBeCloseTo(p.z, 5);
    expect(s[0].y).toBeCloseTo(p.y + 0.9, 5);
    expect(s[0].d).toBe(50);
  });

  it('spreads crit sparks inside the target like a tracking emitter', () => {
    let seed = 1;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const s = critSparks(10, 64, 10, 0.3, 1.95, rnd);
    expect(s.length).toBeGreaterThan(16);
    expect(s.length).toBeLessThanOrEqual(48);
    for (const q of s) {
      expect(Math.abs(q.x - 10)).toBeLessThanOrEqual(0.15 + 1e-9);
      expect(q.y).toBeGreaterThanOrEqual(64 + 1.95 * 0.25 - 1e-9);
      expect(q.y).toBeLessThanOrEqual(64 + 1.95 * 0.75 + 1e-9);
      expect(q.life).toBeGreaterThan(0);
      expect(q.life).toBeLessThanOrEqual(0.7);
    }
    expect(damageSparks(0, 0, 0, 5, rnd).length).toBe(5);
    expect(unBox(hitBox(0.6, 2.9))).toEqual([0.6, 2.9]);
  });

  it('reads the crit, magic crit, damage and sweep sprites from the pack', () => {
    for (const k of ['crit', 'enchanted_hit', 'damage_indicator', 'sweep_attack']) expect(PACK_PARTICLES as readonly string[]).toContain(k);
  });
});

import { statueId, isStatue, statuePose, STATUE_POSE_SHIFT, EB, FB, COPPER_IDS, copperChestStage, isCopperChest, blockMeta } from '../src/core/blocks';
import { OXID_MIN, OXID_MAX, STATUE_CHANCE } from '../src/core/sim/echo';
import { MOBS } from '../src/core/sim/mobs';
import { getItem } from '../src/core/items';

describe('copper golem like Java', () => {
  const T = (w: ReturnType<typeof world>) => w.sim as unknown as { time: number };

  it('has 12 health and drops one to three copper ingots', () => {
    expect(MOBS.cogling.health).toBe(12);
    expect(MOBS.cogling.drops).toEqual([{ item: I.COPPER_INGOT, min: 1, max: 3 }]);
  });

  it('takes 420 to 460 minutes of game time per stage, and catches up after being away', () => {
    expect([OXID_MIN, OXID_MAX]).toEqual([504000, 552000]);
    const w = world();
    w.add('ann', 3.5, 3.5);
    const g = w.mob('cogling', 0.5, 0.5);
    w.ticks(1);
    expect(g.oxAt! - T(w).time).toBeGreaterThanOrEqual(OXID_MIN - 2);
    expect(g.oxAt! - T(w).time).toBeLessThanOrEqual(OXID_MAX);
    T(w).time += OXID_MAX * 2 + 10;
    w.ticks(1);
    expect(g.oxid).toBe(2);
    expect(g.statue).toBeFalsy();
  });

  it('does not weather while waxed', () => {
    const w = world();
    w.add('ann', 3.5, 3.5);
    const g = w.mob('cogling', 0.5, 0.5);
    g.waxed = true;
    w.ticks(1);
    T(w).time += OXID_MAX * 3;
    w.ticks(2);
    expect(g.oxid ?? 0).toBe(0);
  });

  it('turns into a statue block once fully oxidised, dropping what it holds', () => {
    expect(STATUE_CHANCE).toBeCloseTo(0.0058, 6);
    const w = world();
    w.add('ann', 4.5, 4.5);
    const g = w.mob('cogling', 0.5, 0.5);
    g.oxid = 3; g.held = { id: I.STICK, count: 5 }; g.yaw = 0;
    let at: [number, number] = [0, 0];
    w.ticks(3000, () => { if (w.sim.entities.has(g.id)) at = [Math.floor(g.x), Math.floor(g.z)]; });
    expect(w.sim.entities.has(g.id)).toBe(false);
    const v = w.get(at[0], G + 1, at[1]);
    expect(blockId(v)).toBe(statueId(3));
    const sticks = [...w.sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === I.STICK).reduce((n, e) => n + e.item!.count, 0);
    expect(sticks).toBe(5);
  });

  it('lets you pose the statue, which a comparator reads as one to four', () => {
    const w = world(), p = w.add('ann', 2.5, 0.5);
    w.set(0, G + 1, 0, makeBlock(statueId(3)));
    p.inv.slots[p.inv.selected] = null;
    const poses: number[] = [];
    for (let i = 0; i < 4; i++) { w.sim.use(p, 0, G + 1, 0, 0, 1, 0); poses.push(statuePose(w.get(0, G + 1, 0))); }
    expect(poses).toEqual([1, 2, 3, 0]);
    const an = (w.sim as unknown as { rs: { analogAt(x: number, y: number, z: number): number } }).rs;
    expect(an.analogAt(0, G + 1, 0)).toBe(1);
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(an.analogAt(0, G + 1, 0)).toBe(2);
  });

  it('scrapes one stage per axe use and wakes the golem from a bright statue', () => {
    const w = world(), p = w.add('ann', 2.5, 0.5);
    w.set(0, G + 1, 0, makeBlock(statueId(2), 2 << STATUE_POSE_SHIFT));
    w.hold(p, toolId(2, 1));
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, G + 1, 0))).toBe(statueId(1));
    expect(statuePose(w.get(0, G + 1, 0))).toBe(2);
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, G + 1, 0))).toBe(statueId(0));
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(w.get(0, G + 1, 0)).toBe(0);
    const gs = [...w.sim.entities.values()].filter((e) => e.type === 'cogling');
    expect(gs.length).toBe(1);
    expect(gs[0].oxid ?? 0).toBe(0);
  });

  it('waxes and unwaxes statues', () => {
    const w = world(), p = w.add('ann', 2.5, 0.5);
    w.set(0, G + 1, 0, makeBlock(statueId(1)));
    w.hold(p, I.HONEYCOMB, 2);
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, G + 1, 0))).toBe(statueId(1, true));
    w.hold(p, toolId(2, 1));
    w.sim.use(p, 0, G + 1, 0, 0, 1, 0);
    expect(blockId(w.get(0, G + 1, 0))).toBe(statueId(1));
    expect(isStatue(statueId(3, true))).toBe(true);
    expect(getItem(statueId(3, true))?.name).toBe('Waxed Oxidized Copper Golem Statue');
  });

  it('loses one stage to lightning unless waxed', () => {
    const w = world();
    w.add('ann', 6.5, 6.5);
    const a = w.mob('cogling', 0.5, 0.5), b = w.mob('cogling', 1.5, 0.5);
    a.oxid = 3; b.oxid = 3; b.waxed = true;
    w.sim.strikeLightning(0, G + 1, 0, true);
    expect([a.oxid, b.oxid]).toEqual([2, 3]);
  });

  it('is built from any copper block, matches its stage and leaves a copper chest where the pumpkin was', () => {
    const w = world(), p = w.add('ann', 3.5, 3.5);
    w.set(0, G + 1, 0, makeBlock(COPPER_IDS.block[0][1])); w.set(0, G + 2, 0, makeBlock(FB.CARVED_PUMPKIN, 2));
    expect(w.priv.golemAt(0, G + 2, 0, makeBlock(FB.CARVED_PUMPKIN, 2), p)).toBe(true);
    const g = [...w.sim.entities.values()].find((e) => e.type === 'cogling')!;
    expect(g.oxid).toBe(1);
    const c = w.get(0, G + 2, 0);
    expect(isCopperChest(blockId(c))).toBe(true);
    expect(copperChestStage(blockId(c))).toBe(1);
    expect(blockMeta(c) & 3).toBe(2);
    expect(w.get(0, G + 1, 0)).toBe(0);
  });

  it('hands its item to a player with an empty hand', () => {
    const w = world(), p = w.add('ann', 1.5, 0.5);
    const g = w.mob('cogling', 0.5, 0.5);
    g.held = { id: I.COAL, count: 7 };
    p.inv.slots[p.inv.selected] = null;
    expect(w.sim.useEntity(p, g.id)).toBe(true);
    expect(g.held).toBeUndefined();
    expect(p.inv.slots.some((s) => s?.id === I.COAL && s.count === 7)).toBe(true);
  });
});

describe('copper golem sorting like Java', () => {
  type Be = { items: ({ id: number; count: number } | null)[] };
  const setup = () => {
    const w = world();
    w.add('ann', 20.5, 20.5);
    w.set(0, G + 1, 0, makeBlock(EB.COPPER_CHEST));
    const src = w.priv.ensureBlockEntity(0, G + 1, 0) as Be;
    return { w, src };
  };
  const n = (a: Be['items'], id: number) => a.reduce((s, x) => s + (x && x.id === id ? x.count : 0), 0);

  it('takes up to 16 of the first item after looking for about three seconds', () => {
    const { w, src } = setup();
    src.items[0] = { id: I.STICK, count: 40 };
    w.set(14, G + 1, 0, makeBlock(B.CHEST));
    w.priv.ensureBlockEntity(14, G + 1, 0);
    const g = w.mob('cogling', 1.5, 0.5);
    g.sortCd = 0;
    w.ticks(40);
    expect(g.held).toBeUndefined();
    w.ticks(60);
    expect(g.held).toEqual({ id: I.STICK, count: 16 });
    expect(n(src.items, I.STICK)).toBe(24);
  });

  it('puts items into the nearest chest that is empty or holds the same item, not a fuller one further away', () => {
    const { w, src } = setup();
    w.set(4, G + 1, 0, makeBlock(B.CHEST));
    w.set(12, G + 1, 0, makeBlock(B.CHEST));
    w.set(3, G + 1, 3, makeBlock(B.CHEST));
    const empty = w.priv.ensureBlockEntity(4, G + 1, 0) as Be, same = w.priv.ensureBlockEntity(12, G + 1, 0) as Be, other = w.priv.ensureBlockEntity(3, G + 1, 3) as Be;
    same.items[0] = { id: I.STICK, count: 1 };
    other.items[0] = { id: I.COAL, count: 1 };
    src.items[0] = { id: I.STICK, count: 10 };
    w.mob('cogling', 1.5, 0.5);
    w.ticks(1200);
    expect(n(empty.items, I.STICK)).toBe(10);
    expect(n(same.items, I.STICK)).toBe(1);
    expect(n(other.items, I.STICK)).toBe(0);
  });

  it('ignores chests more than one block above or two below it', () => {
    const { w, src } = setup();
    w.set(4, G + 4, 0, makeBlock(B.CHEST));
    w.set(4, G + 2, 0, makeBlock(B.CHEST));
    const high = w.priv.ensureBlockEntity(4, G + 4, 0) as Be, ok = w.priv.ensureBlockEntity(4, G + 2, 0) as Be;
    src.items[0] = { id: I.STICK, count: 3 };
    w.mob('cogling', 1.5, 0.5);
    w.ticks(1200);
    expect(n(high.items, I.STICK)).toBe(0);
    expect(n(ok.items, I.STICK)).toBe(3);
  });
});

import { campStatue, planCamp } from '../src/core/worldgen/camp';
import { GEN_LEVEL, CAMP_LEVEL, STATUE_LEVEL } from '../src/core/worldgen/genLevel';
import { BLOCKS } from '../src/core/blocks';

describe('oxidised statues at abandoned camps', () => {
  it('only appear in camps generated at the new level', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(39);
    expect(STATUE_LEVEL).toBe(39);
    expect(CAMP_LEVEL).toBe(38);
  });

  it('stand on the camp pad, oxidised, in about half of camps', () => {
    let seen = 0, total = 0;
    for (let i = 0; i < 400 && total < 80; i++) {
      const p = planCamp(98, i % 20 - 10, Math.floor(i / 20) - 10, () => ({ height: 70, biome: 'meadow', cold: false, wet: false }));
      if (!p) continue;
      total++;
      const st = campStatue(p);
      if (!st) continue;
      seen++;
      expect(blockId(st.v)).toBe(statueId(3));
      expect(st.y).toBe(p.y);
    }
    expect(total).toBeGreaterThan(5);
    expect(seen / total).toBeGreaterThan(0.2);
    expect(seen / total).toBeLessThan(0.8);
    expect(BLOCKS[statueId(3)].render).toBe('sign');
  });
});

import { parseServerAddress, pingBars, loadServers, saveServers, seedServers, serverPackPref, ServerEntry, statusLine } from '../src/ui/serverList';

describe('Java-style server list', () => {
  const origin = 'https://strata.example.com';
  it('accepts room codes and join links for this server, and explains Minecraft addresses', () => {
    expect(parseServerAddress('abcd2345', origin)).toEqual({ code: 'ABCD2345' });
    expect(parseServerAddress(' https://strata.example.com/join/ABCD2345 ', origin)).toEqual({ code: 'ABCD2345' });
    expect(parseServerAddress('strata.example.com/join/abcd2345', origin)).toEqual({ code: 'ABCD2345' });
    expect(parseServerAddress('https://other.example.com/join/ABCD2345', origin)).toEqual({ error: 'elsewhere' });
    expect(parseServerAddress('play.hypixel.net', origin)).toEqual({ error: 'minecraft' });
    expect(parseServerAddress('192.168.1.20:25565', origin)).toEqual({ error: 'minecraft' });
    expect(parseServerAddress('ABCD', origin)).toEqual({ error: 'bad' });
    expect(parseServerAddress('', origin)).toEqual({ error: 'bad' });
  });

  it('turns ping times into Java signal bars', () => {
    expect([pingBars(20), pingBars(149), pingBars(150), pingBars(299), pingBars(599), pingBars(999), pingBars(1000)]).toEqual([5, 5, 4, 4, 3, 2, 1]);
  });

  it('keeps the list in local storage and seeds it once from hosted and recent worlds', () => {
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
    expect(loadServers(ls)).toEqual(null);
    const seeded = seedServers([{ code: 'AAAA2222', name: 'Mine', at: 2, owner: true }], [{ code: 'AAAA2222', name: 'Mine', at: 3, owner: true }, { code: 'BBBB3333', name: 'Theirs', at: 1, owner: false }]);
    expect(seeded).toEqual([{ name: 'Mine', address: 'AAAA2222' }, { name: 'Theirs', address: 'BBBB3333' }]);
    const list: ServerEntry[] = [...seeded, { name: 'x'.repeat(80), address: 'CCCC4444', pack: 'disabled' }];
    saveServers(ls, list);
    const back = loadServers(ls)!;
    expect(back.length).toBe(3);
    expect(back[2].name.length).toBe(32);
    expect(serverPackPref(ls, 'CCCC4444')).toBe('disabled');
    expect(serverPackPref(ls, 'AAAA2222')).toBe('enabled');
  });

  it('describes each world on its second line like a server message', () => {
    expect(statusLine({ exists: true, code: 'AAAA2222', mode: 'survival', difficulty: 'hard', ownerName: 'Ryan' })).toBe('Survival, hard, by Ryan');
    expect(statusLine({ exists: false, code: 'AAAA2222' })).toBe("Can't connect to server");
  });
});

import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

describe('v98 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.98.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(84);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(84);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(50);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(39);
  });
});
