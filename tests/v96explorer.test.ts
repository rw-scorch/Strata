import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra } from '../src/core/sim/WorldSim';
import { B, GLASS_PANE, RB, makeBlock } from '../src/core/blocks';
import { I, getItem, EXPLORER_MAPS, explorerId, isMapItem, CREATIVE_HIDDEN } from '../src/core/items';
import { craftResult, cartoResult } from '../src/core/inventory';
import { mapCenter, markFor, explorerPreview, newMap, MAP_DECO_FILES } from '../src/core/maps';
import { villagerOffers, PROFESSIONS, TRADE_POOLS } from '../src/core/trades';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64;
function world(seed = 95) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 0.5;
  const hold = (id: number, count = 1, mp?: number) => { p.inv.slots[p.inv.selected] = mp === undefined ? { id, count } : { id, count, mp }; };
  return { sim, p, hold, step: (n = 1) => { for (let i = 0; i < n; i++) sim.tick(); } };
}
const PLAINS = explorerId('plains_village_map'), TRIAL = explorerId('buried_trial_chambers_map');

describe('explorer map items', () => {
  it('are separate 26.3 items with their own names and textures, kept out of creative', () => {
    expect(EXPLORER_MAPS.map((d) => d.name)).toEqual(expect.arrayContaining(['Ocean Monument Map', 'Buried Trial Chambers Map', 'Jungle Pyramid Map', 'Swamp Hut Map', 'Desert Village Map', 'Plains Village Map', 'Snowy Village Map', 'Taiga Village Map']));
    for (const d of EXPLORER_MAPS) {
      expect(getItem(d.id)?.texture).toBe(d.key);
      expect(defaultItemTexture(d.key)).toBeTruthy();
      expect(CREATIVE_HIDDEN.has(d.id)).toBe(true);
      expect(isMapItem(d.id)).toBe(true);
      expect(MAP_DECO_FILES).toContain(d.deco);
    }
    expect(isMapItem(I.FILLED_MAP)).toBe(true);
    expect(isMapItem(I.EMPTY_MAP)).toBe(false);
  });

  it('are sold by cartographers: village, jungle and swamp maps at Apprentice, monument and trial chambers at Journeyman', () => {
    const pool = TRADE_POOLS.cartographer;
    const sold = (key: string) => pool.find((o) => o.give.id === explorerId(key));
    for (const k of ['desert_village_map', 'plains_village_map', 'snowy_village_map', 'taiga_village_map', 'jungle_pyramid_map', 'swamp_hut_map']) {
      expect(sold(k)?.tier).toBe(1);
      expect(sold(k)?.cost).toEqual([{ id: I.EMERALD, count: 8 }, { id: I.COMPASS, count: 1 }]);
    }
    expect(sold('ocean_monument_map')?.tier).toBe(2);
    expect(sold('ocean_monument_map')?.cost[0].count).toBe(13);
    expect(sold('buried_trial_chambers_map')?.tier).toBe(2);
    expect(sold('buried_trial_chambers_map')?.cost[0].count).toBe(12);
    const tier1 = villagerOffers('cartographer', 5).filter((o) => o.tier === 1);
    expect(tier1.length).toBe(2);
  });
});

describe('making an explorer map', () => {
  it('centres a scale 2 map on the nearest matching structure and marks it', () => {
    const w = world();
    const at = w.sim.locateExplorer('village_plains', 0, 0, 1600)!;
    expect(at).toBeTruthy();
    const st = w.sim.explorerMap(PLAINS, 0, 0)!;
    expect(st.id).toBe(PLAINS);
    const m = w.sim.maps.get(st.mp!)!;
    expect([m.scale, m.cx, m.cz, m.u]).toEqual([2, mapCenter(at.x, 2), mapCenter(at.z, 2), true]);
    expect(m.dec).toEqual([{ t: 'plains_village', x: at.x, z: at.z }]);
    expect(w.sim.mapMarks(m.id).some((k) => k.t === 'plains_village')).toBe(true);
  });

  it('only finds villages of its own type', () => {
    const w = world();
    const g = (w.sim as unknown as { gen: WorldGenerator }).gen;
    const q = w.sim.locateExplorer('village_taiga', 0, 0, 1600)!;
    const v = g.villagesNear(0, 0, 1600).find((p) => p.x === q.x && p.z === q.z)!;
    expect(v.style).toBe('taiga');
    expect(w.sim.locateExplorer('village_snowy', 0, 0, 1600)).toBeNull();
    expect(w.sim.explorerMap(explorerId('snowy_village_map'), 0, 0)).toBeNull();
  });

  it('draws the Java biome preview: orange water with brown shores', () => {
    const m = newMap(0, 0, 0, 2, 'o');
    explorerPreview(m, (x) => x < 0);
    const px = (x: number, z: number) => m.c[z * 128 + x];
    expect(m.cx).toBe(192);
    expect(px(16, 64)).toBe(26 * 4 + 3);
    expect(px(17, 64)).toBe(0);
    expect(px(15, 64)).toBe(15 * 4 + 0);
    expect(px(5, 65)).toBe(0);
    expect(px(5, 64) >> 2).toBe(15);
    expect(px(100, 50)).toBe(0);
    expect(px(0, 50)).toBe(0);
  });

  it('keeps tracking you as a small dot however far you go', () => {
    const m = newMap(0, 0, 0, 2, 'o');
    expect(markFor(m, 192 + 319 * 4, 0, 0, 'player')?.t).toBe('player_off_map');
    expect(markFor(m, 192 + 321 * 4, 0, 0, 'player')).toBeNull();
    m.u = true;
    expect(markFor(m, 5000, 0, 0, 'player')?.t).toBe('player_off_limits');
    expect(markFor(m, -300, 0, 0, 'player')?.t).toBe('player_off_map');
  });
});

describe('buying an explorer map', () => {
  it('hands out the same map every time the trade is used, and keeps it after saving', () => {
    const w = world();
    let seed = -1, idx = -1;
    for (let s = 0; s < 400 && idx < 0; s++) { idx = villagerOffers('cartographer', s, undefined, 6).findIndex((o) => o.give.id === PLAINS); seed = s; }
    expect(idx).toBeGreaterThanOrEqual(0);
    const v = w.sim.spawnMob('villager', 2.5, G, 0.5);
    v.vt = 6; v.prof = PROFESSIONS.indexOf('cartographer'); v.vxp = 260; v.tseed = seed; v.job = [0, 0, 0] as never;
    w.p.inv.slots[0] = { id: I.EMERALD, count: 64 }; w.p.inv.slots[1] = { id: I.COMPASS, count: 4 }; w.p.inv.selected = 0;
    expect(w.sim.useEntity(w.p, v.id)).toBe(true);
    expect(w.sim.trade(w.p, v.id, idx)).toBe(true);
    expect(w.sim.trade(w.p, v.id, idx)).toBe(true);
    const got = w.p.inv.slots.filter((s) => s?.id === PLAINS);
    expect(got.reduce((a, s) => a + s!.count, 0)).toBe(2);
    expect(new Set(got.map((s) => s!.mp)).size).toBe(1);
    const saved = w.sim.mapsSave();
    const w2 = world();
    w2.sim.mapsLoad(saved);
    const m = w2.sim.maps.get(got[0]!.mp!)!;
    expect(m.u).toBe(true);
    expect(m.dec?.[0].t).toBe('plains_village');
  });

  it('refuses the trade when no structure of that kind is nearby', () => {
    const w = world();
    const SNOWY = explorerId('snowy_village_map');
    let seed = -1, idx = -1;
    for (let s = 0; s < 400 && idx < 0; s++) { idx = villagerOffers('cartographer', s, undefined, 6).findIndex((o) => o.give.id === SNOWY); seed = s; }
    const v = w.sim.spawnMob('villager', 2.5, G, 0.5);
    v.vt = 6; v.prof = PROFESSIONS.indexOf('cartographer'); v.vxp = 260; v.tseed = seed; v.job = [0, 0, 0] as never;
    w.p.inv.slots[0] = { id: I.EMERALD, count: 64 }; w.p.inv.slots[1] = { id: I.COMPASS, count: 4 };
    w.sim.useEntity(w.p, v.id);
    expect(w.sim.trade(w.p, v.id, idx)).toBe(false);
    expect(w.p.inv.slots[0]?.count).toBe(64);
  });
});

describe('copying explorer maps', () => {
  it('clones in a crafting grid and keeps its type, but never zooms out', () => {
    const w = world();
    w.p.inv.craftSize = 3;
    w.p.inv.craft = [{ id: TRIAL, count: 1, mp: 4 }, { id: I.EMPTY_MAP, count: 1 }, null, null, null, null, null, null, null];
    expect(craftResult(w.p.inv)?.stack).toEqual({ id: TRIAL, count: 2, mp: 4 });
    const P = { id: I.PAPER, count: 1 };
    w.p.inv.craft = [P, P, P, P, { id: TRIAL, count: 1, mp: 4 }, P, P, P, P].map((s) => ({ ...s }));
    expect(craftResult(w.p.inv)).toBeNull();
  });

  it('cartography table copies and locks it but paper does nothing', () => {
    const map = { id: TRIAL, count: 1, mp: 4 };
    expect(cartoResult(map, { id: I.PAPER, count: 1 })).toBeNull();
    expect(cartoResult(map, { id: I.EMPTY_MAP, count: 1 })).toEqual({ id: TRIAL, count: 2, mp: 4 });
    expect(cartoResult(map, { id: GLASS_PANE, count: 1 })).toEqual({ id: TRIAL, count: 1, mp: 4 });
    const w = world();
    const st = w.sim.explorerMap(TRIAL, 0, 0)!;
    w.sim.setBlock(1, G, 1, B.CARTOGRAPHY_TABLE);
    w.p.screen = { type: 'carto', x: 1, y: G, z: 1 };
    const ws = w.sim.workSlots(w.p);
    ws[0] = { ...st }; ws[1] = { id: GLASS_PANE, count: 1 };
    expect(w.sim.cartography(w.p)).toBe(true);
    const locked = w.sim.maps.get(w.p.inv.cursor!.mp!)!;
    expect(w.p.inv.cursor!.id).toBe(TRIAL);
    expect([locked.locked, locked.u, locked.dec?.[0].t]).toEqual([true, true, 'trial_chambers']);
  });

  it('hangs in an item frame as a map', () => {
    const w = world();
    const fr = w.sim.spawnFrame(2, G, 2, 2, false, { id: TRIAL, count: 1, mp: 9 }, 0, false)!;
    expect(entExtra(fr)).toBe(TRIAL + 10 * 4096);
  });
});

describe('banner markers', () => {
  function bannerWorld() {
    const w = world();
    w.p.inv.slots[0] = { id: I.EMPTY_MAP, count: 1 }; w.p.inv.selected = 0;
    w.sim.shootBow(w.p, 1, 0, 0);
    const map = w.p.inv.slots[0]!;
    w.sim.setBlock(2, G, 2, makeBlock(RB.BANNER, 14 << 4));
    w.sim.setDecorData(2, G, 2, { bp: [], bn: 'Home' });
    return { ...w, map };
  }

  it('using a map on a banner adds a marker in its colour with its name, and again removes it', () => {
    const w = bannerWorld();
    expect(w.sim.use(w.p, 2, G, 2, 0, 1, 0)).toBe(true);
    const m = w.sim.maps.get(w.map.mp!)!;
    expect(m.dec).toEqual([{ t: 'red_banner', x: 2.5, z: 2.5, y: G, n: 'Home' }]);
    const k = w.sim.mapMarks(m.id).find((q) => q.t === 'red_banner')!;
    expect([k.x, k.z, k.n]).toEqual([5, 5, 'Home']);
    w.sim.use(w.p, 2, G, 2, 0, 1, 0);
    expect(m.dec).toEqual([]);
  });

  it('ignores banners outside the map', () => {
    const w = bannerWorld();
    w.sim.setBlock(300, G, 2, makeBlock(RB.BANNER, 3 << 4));
    w.p.x = 298;
    w.sim.use(w.p, 300, G, 2, 0, 1, 0);
    expect(w.sim.maps.get(w.map.mp!)!.dec ?? []).toEqual([]);
  });

  it('drops the marker once the banner is gone and the map is held nearby', () => {
    const w = bannerWorld();
    w.sim.use(w.p, 2, G, 2, 0, 1, 0);
    w.sim.setBlock(2, G, 2, 0);
    w.step(41);
    expect(w.sim.maps.get(w.map.mp!)!.dec).toEqual([]);
  });

  it('keeps a renamed banner name when broken and placed again', () => {
    const w = bannerWorld();
    w.p.mode = 'survival';
    w.p.inv.slots[0] = null;
    w.sim.digStart(w.p, 2, G, 2);
    w.step(40);
    w.sim.digFinish(w.p, 2, G, 2);
    const drop = [...w.sim.entities.values()].find((e) => e.kind === 'item' && e.item?.id === I.BANNER_BASE + 14);
    expect(drop?.item?.nm).toBe('Home');
  });
});

describe('v96 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.96.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(82);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(82);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(48);
  });
});
