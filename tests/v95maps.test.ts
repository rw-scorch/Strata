import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra } from '../src/core/sim/WorldSim';
import { B, GLASS_PANE, makeBlock, BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { findRecipe } from '../src/core/crafting';
import { craftResult, cartoResult, applyInvOp } from '../src/core/inventory';
import { mapCenter, mapColorOf, mapRGB, MAP_PALETTE, newMap, markFor } from '../src/core/maps';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';

const G = 64;
function world() {
  const gen = new WorldGenerator(95, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (x: number, y: number, z: number) => (y === 0 ? B.BEDROCK : y < G - 1 ? B.STONE : y === G - 1 ? (x > 20 ? B.SAND : z > 20 ? B.WATER : B.GRASS) : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y, z), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 95, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 0.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 0.5;
  const hold = (id: number, count = 1, mp?: number) => { p.inv.slots[p.inv.selected] = mp === undefined ? { id, count } : { id, count, mp }; };
  const step = (n = 1) => { for (let i = 0; i < n; i++) sim.tick(); };
  const draw = () => { hold(I.EMPTY_MAP, 2); sim.shootBow(p, 1, 0, 0); return p.inv.slots.find((s) => s?.id === I.FILLED_MAP)!; };
  return { sim, p, hold, step, draw };
}

describe('map items', () => {
  it('are crafted from eight paper around a compass', () => {
    const P = { id: I.PAPER, count: 1 }, C = { id: I.COMPASS, count: 1 };
    expect(findRecipe([P, P, P, P, C, P, P, P, P], 3)?.result).toBe(I.EMPTY_MAP);
    expect(getItem(I.EMPTY_MAP)?.name).toBe('Empty Map');
    expect(defaultItemTexture('map')).toBeTruthy();
    expect(defaultItemTexture('filled_map')).toBeTruthy();
  });

  it('use the Java palette: 62 base colours in four shades, with no colour for glass and torches', () => {
    expect(MAP_PALETTE.length).toBe(62);
    expect(mapRGB(1 * 4 + 2)).toBe(0x7fb238);
    expect(mapRGB(1 * 4 + 1)).toBe(((0x7f * 220 / 255) << 16) | ((0xb2 * 220 / 255) << 8) | ((0x38 * 220 / 255) | 0));
    expect(mapColorOf(B.GRASS)).toBe(1);
    expect(mapColorOf(B.SAND)).toBe(2);
    expect(mapColorOf(B.WATER)).toBe(12);
    expect(mapColorOf(B.STONE)).toBe(11);
    expect(mapColorOf(B.OAK_PLANKS)).toBe(13);
    expect(mapColorOf(B.GLASS)).toBe(0);
    expect(mapColorOf(B.TORCH)).toBe(0);
    const unmapped = BLOCKS.filter((b) => b && b.id && b.solid && b.opaque && mapColorOf(makeBlock(b.id)) === 0).map((b) => b!.key);
    expect(unmapped).toEqual([]);
  });

  it('are centred on Java grid squares for every scale', () => {
    expect(mapCenter(0, 0)).toBe(0);
    expect(mapCenter(63, 0)).toBe(0);
    expect(mapCenter(64, 0)).toBe(128);
    expect(mapCenter(-65, 0)).toBe(-128);
    expect(mapCenter(0, 3)).toBe(448);
    expect(mapCenter(0, 4)).toBe(960);
  });
});

describe('drawing a map', () => {
  it('turns one empty map into a filled map of the land around you', () => {
    const w = world();
    const f = w.draw();
    expect(f.mp).toBe(0);
    expect(w.p.inv.slots.some((s) => s?.id === I.EMPTY_MAP && s.count === 1)).toBe(true);
    const m = w.sim.maps.get(0)!;
    expect([m.cx, m.cz, m.scale]).toEqual([0, 0, 0]);
  });

  it('fills in within 64 blocks while held, with grass, sand and water', () => {
    const w = world();
    const f = w.draw();
    w.hold(I.FILLED_MAP, 1, f.mp);
    w.step(40);
    const m = w.sim.maps.get(f.mp!)!;
    const px = (x: number, z: number) => m.c[(z + 64) * 128 + (x + 64)];
    expect(px(0, 0) >> 2).toBe(1);
    expect(px(30, 0) >> 2).toBe(2);
    expect(px(0, 30) >> 2).toBe(12);
    expect(px(63, 63)).toBe(0);
  });

  it('stops drawing once you put it away, and locked maps never change', () => {
    const w = world();
    const f = w.draw();
    w.hold(B.DIRT, 1);
    w.step(40);
    expect(w.sim.maps.get(f.mp!)!.c.some(Boolean)).toBe(false);
    w.sim.maps.get(f.mp!)!.locked = true;
    w.hold(I.FILLED_MAP, 1, f.mp);
    w.step(40);
    expect(w.sim.maps.get(f.mp!)!.c.some(Boolean)).toBe(false);
  });

  it('marks you with a pointer facing the way you look, and framed copies in green', () => {
    const m = newMap(0, 0, 0, 0, 'o');
    expect(markFor(m, 0, 0, 0, 'player')).toEqual({ t: 'player', x: 0, z: 0, r: 0 });
    expect(markFor(m, 10, -20, Math.PI / 2, 'player')).toEqual({ t: 'player', x: 20, z: -40, r: 12 });
    expect(markFor(m, 200, 0, 0, 'player')?.t).toBe('player_off_map');
    expect(markFor(m, 400, 0, 0, 'player')).toBeNull();
    expect(markFor(m, 5, 5, 0, 'frame')?.t).toBe('frame');
  });

  it('shows the holder on the map and keeps the map id on a framed copy', () => {
    const w = world();
    const f = w.draw();
    w.hold(I.FILLED_MAP, 1, f.mp);
    expect(w.sim.mapMarks(f.mp!).map((k) => k.t)).toEqual(['player']);
    const fr = w.sim.spawnFrame(2, G, 2, 2, false, { id: I.FILLED_MAP, count: 1, mp: f.mp }, 0, false)!;
    expect(entExtra(fr)).toBe(I.FILLED_MAP + (f.mp! + 1) * 4096);
  });

  it('saves and loads with the world', () => {
    const w = world();
    const f = w.draw();
    w.hold(I.FILLED_MAP, 1, f.mp);
    w.step(30);
    const saved = JSON.parse(JSON.stringify(w.sim.mapsSave()));
    const w2 = world();
    w2.sim.mapsLoad(saved, w.sim.nextMapId);
    expect(w2.sim.maps.get(f.mp!)!.c).toEqual(w.sim.maps.get(f.mp!)!.c);
    expect(w2.sim.nextMapId).toBe(1);
  });
});

describe('copying, zooming and locking', () => {
  it('copies in the crafting grid with empty maps', () => {
    const w = world();
    w.p.inv.craftSize = 3;
    w.p.inv.craft = [{ id: I.FILLED_MAP, count: 1, mp: 7 }, { id: I.EMPTY_MAP, count: 1 }, { id: I.EMPTY_MAP, count: 1 }, null, null, null, null, null, null];
    expect(craftResult(w.p.inv)?.stack).toEqual({ id: I.FILLED_MAP, count: 3, mp: 7 });
  });

  it('zooms out with eight paper into a new blank map one scale up', () => {
    const w = world();
    const f = w.draw();
    w.hold(I.FILLED_MAP, 1, f.mp);
    w.step(20);
    w.p.inv.slots[w.p.inv.selected] = null;
    w.p.inv.craftSize = 3;
    const P = { id: I.PAPER, count: 1 };
    w.p.inv.craft = [P, P, P, P, { id: I.FILLED_MAP, count: 1, mp: f.mp }, P, P, P, P].map((s) => ({ ...s }));
    w.sim.invOp(w.p, { t: 'click', s: { c: 'out', i: 0 }, b: 0 });
    const out = w.p.inv.cursor!;
    expect(out.id).toBe(I.FILLED_MAP);
    expect(out.mp).not.toBe(f.mp);
    const z = w.sim.maps.get(out.mp!)!;
    expect(z.scale).toBe(1);
    expect(z.c.some(Boolean)).toBe(false);
    void applyInvOp;
  });

  it('cartography table: paper zooms, an empty map copies, a glass pane locks', () => {
    const map = { id: I.FILLED_MAP, count: 1, mp: 3 };
    expect(cartoResult(map, { id: I.PAPER, count: 1 })).toEqual({ id: I.FILLED_MAP, count: 1, mp: 3 });
    expect(cartoResult(map, { id: I.EMPTY_MAP, count: 1 })?.count).toBe(2);
    expect(cartoResult(map, { id: GLASS_PANE, count: 1 })).toBeTruthy();
    expect(cartoResult(map, { id: B.GLASS, count: 1 })).toBeNull();
    const w = world();
    const f = w.draw();
    w.hold(I.FILLED_MAP, 1, f.mp);
    w.step(20);
    w.sim.setBlock(1, G, 1, B.CARTOGRAPHY_TABLE);
    w.p.screen = { type: 'carto', x: 1, y: G, z: 1 };
    const ws = w.sim.workSlots(w.p);
    ws[0] = { id: I.FILLED_MAP, count: 1, mp: f.mp }; ws[1] = { id: GLASS_PANE, count: 1 };
    expect(w.sim.cartography(w.p)).toBe(true);
    const locked = w.sim.maps.get(w.p.inv.cursor!.mp!)!;
    expect(locked.locked).toBe(true);
    expect(locked.c).toEqual(w.sim.maps.get(f.mp!)!.c);
    w.p.inv.cursor = null;
    ws[0] = { id: I.FILLED_MAP, count: 1, mp: locked.id }; ws[1] = { id: I.PAPER, count: 1 };
    expect(w.sim.cartography(w.p)).toBe(false);
  });
});

describe('v95 release', () => {
  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.95.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(81);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(81);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(47);
  });
});
