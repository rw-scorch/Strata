import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, Entity, entExtra } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { emptyInv, craftResult } from '../src/core/inventory';
import { ENT_KIND } from '../src/core/protocol';
import { PAINTINGS, paintingCells } from '../src/core/sim/painting';
import { defaultItemTexture } from '../src/resources/DefaultTextures';

const G = 64;
function world(wall = true) {
  const gen = new WorldGenerator(94, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  if (wall) for (let x = -6; x <= 6; x++) for (let y = G; y < G + 6; y++) blocks.set(k(x, y, -1), B.STONE);
  const sim = new WorldSim({ seed: 94, store, gen, difficulty: 'peaceful', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: G, z: 3.5 });
  sim.addPlayer(p); p.x = 0.5; p.y = G; p.z = 3.5;
  let now = 1000;
  const step = (n = 1) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const paintings = () => [...sim.entities.values()].filter((e) => e.kind === 'painting');
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id);
  const hang = (x = 0, y = G + 1) => { p.inv.slots[p.inv.selected] = { id: I.PAINTING, count: 4 }; return sim.use(p, x, y, -1, 0, 0, 1); };
  return { sim, p, step, paintings, items, hang, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

describe('painting item', () => {
  it('exists like Java, crafted from eight sticks around wool', () => {
    expect(getItem(I.PAINTING)?.name).toBe('Painting');
    expect(defaultItemTexture('painting')).toBeTruthy();
    const inv = emptyInv(); inv.craftSize = 3;
    [I.STICK, I.STICK, I.STICK, I.STICK, B.WHITE_WOOL, I.STICK, I.STICK, I.STICK, I.STICK].forEach((id, i) => { inv.craft[i] = { id, count: 1 }; });
    expect(craftResult(inv)?.stack).toEqual({ id: I.PAINTING, count: 1 });
    expect(ENT_KIND.painting).toBe(10);
  });

  it('knows every Java variant and its size, with the four elements left out of survival', () => {
    const by = Object.fromEntries(PAINTINGS.map((p) => [p.key, p]));
    expect(PAINTINGS.length).toBe(51);
    expect([by.kebab.w, by.kebab.h]).toEqual([1, 1]);
    expect([by.wanderer.w, by.wanderer.h]).toEqual([1, 2]);
    expect([by.pool.w, by.pool.h]).toEqual([2, 1]);
    expect([by.skeleton.w, by.skeleton.h]).toEqual([4, 3]);
    expect([by.backyard.w, by.backyard.h]).toEqual([3, 4]);
    expect([by.pointer.w, by.pointer.h]).toEqual([4, 4]);
    for (const k of ['earth', 'wind', 'water', 'fire']) expect(by[k].placeable).toBe(false);
    expect(by.wither.placeable).toBe(true);
  });
});

describe('hanging paintings', () => {
  it('picks the biggest variant that fits the wall', () => {
    const w = world();
    expect(w.hang(0, G + 1)).toBe(true);
    const p = w.paintings()[0];
    const v = PAINTINGS[entExtra(p)];
    expect(v.w * v.h).toBe(16);
    expect(w.p.inv.slots[w.p.inv.selected]?.count).toBe(3);
  });

  it('fits a smaller one into a small gap', () => {
    const w = world();
    for (let x = -6; x <= 6; x++) for (let y = G; y < G + 6; y++) if (!(x === 0 && y === G + 2)) w.set(x, y, 0, B.STONE);
    expect(w.hang(0, G + 2)).toBe(true);
    const v = PAINTINGS[entExtra(w.paintings()[0])];
    expect([v.w, v.h]).toEqual([1, 1]);
  });

  it('cannot go on floors, ceilings, open air or over another painting', () => {
    const w = world(false);
    w.p.inv.slots[w.p.inv.selected] = { id: I.PAINTING, count: 4 };
    expect(w.sim.use(w.p, 0, G - 1, 1, 0, 1, 0)).toBe(false);
    expect(w.paintings().length).toBe(0);
    const w2 = world();
    w2.hang(0, G + 1);
    const cells = paintingCells(w2.paintings()[0]);
    w2.p.inv.slots[w2.p.inv.selected] = { id: I.PAINTING, count: 4 };
    w2.sim.use(w2.p, cells[0][0], cells[0][1], -1, 0, 0, 1);
    expect(w2.paintings().length).toBe(1);
  });

  it('drops when punched, or vanishes in creative', () => {
    const w = world();
    w.hang();
    w.sim.setNow(5000);
    expect(w.sim.attack(w.p, w.paintings()[0].id)).toBe(true);
    expect(w.paintings().length).toBe(0);
    expect(w.items()).toEqual([I.PAINTING]);
    const w2 = world();
    w2.hang(); w2.p.mode = 'creative';
    w2.sim.setNow(5000);
    w2.sim.attack(w2.p, w2.paintings()[0].id);
    expect(w2.items()).toEqual([]);
  });

  it('falls off when its wall goes and breaks in explosions', () => {
    const w = world();
    w.hang();
    const [c] = paintingCells(w.paintings()[0]);
    w.set(c[0], c[1], -1, 0);
    w.step(12);
    expect(w.paintings().length).toBe(0);
    expect(w.items()).toEqual([I.PAINTING]);
    const w2 = world();
    w2.hang();
    w2.sim.explode(0.5, G + 2, 1, 3);
    expect(w2.paintings().length).toBe(0);
  });

  it('is saved and loaded with its variant and facing', () => {
    const w = world();
    w.hang();
    const before = w.paintings()[0] as Entity;
    const w2 = world();
    w2.sim.loadFixtures(JSON.parse(JSON.stringify(w.sim.fixtures())));
    const after = w2.paintings()[0];
    expect(entExtra(after)).toBe(entExtra(before));
    expect([after.x, after.y, after.z, after.flags]).toEqual([before.x, before.y, before.z, before.flags]);
  });
});
