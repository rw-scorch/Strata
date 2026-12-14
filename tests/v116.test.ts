import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { ChunkData } from '../src/core/chunk';
import { B, BLOCKS, X, sp, blockId, blockMeta, makeBlock, getBlock } from '../src/core/blocks';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL } from '../src/core/worldgen/genLevel';
import { I, getItem, maxStack } from '../src/core/items';
import { validStack, sameKind, craftResult, applyInvOp, type ItemStack } from '../src/core/inventory';
import { LECTERN_BOOK, LECTERN_POWERED } from '../src/core/blocks';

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

function block(key: string, meta = 0): number {
  const d = BLOCKS.find((b) => b && b.key === key);
  if (!d) throw new Error('no block ' + key);
  const e = d as unknown as { ext?: number; species?: { base: number; s: number } };
  if (e.ext !== undefined) return X(e.ext);
  if (e.species) return sp(e.species.base, e.species.s, meta);
  return makeBlock(d.id, meta);
}



const quill = (pages: string[] = []): ItemStack => ({ id: I.WRITABLE_BOOK, count: 1, ...(pages.length ? { bk: { p: pages } } : {}) });
const written = (title: string, pages: string[], g = 0, count = 1): ItemStack => ({ id: I.WRITTEN_BOOK, count, bk: { p: pages, t: title, a: 'Ryan', g } });

describe('written books', () => {
  it('is its own item that stacks to 16, while a Book and Quill stays single', () => {
    expect(getItem(I.WRITTEN_BOOK)?.key).toBe('written_book');
    expect(maxStack(I.WRITTEN_BOOK)).toBe(16);
    expect(maxStack(I.WRITABLE_BOOK)).toBe(1);
  });

  it('accepts book contents only within Java limits', () => {
    expect(validStack(quill(['hello']))).toBe(true);
    expect(validStack(written('Notes', ['a', 'b']))).toBe(true);
    expect(validStack({ id: I.WRITABLE_BOOK, count: 1, bk: { p: Array(101).fill('x') } })).toBe(false);
    expect(validStack({ id: I.WRITABLE_BOOK, count: 1, bk: { p: ['x'.repeat(1025)] } })).toBe(false);
    expect(validStack({ id: I.WRITTEN_BOOK, count: 1, bk: { p: ['a'] } })).toBe(false);
    expect(validStack({ id: I.WRITTEN_BOOK, count: 1, bk: { p: ['a'], t: 'x'.repeat(33), a: 'Ryan', g: 0 } })).toBe(false);
    expect(validStack({ id: I.WRITTEN_BOOK, count: 1, bk: { p: ['a'], t: 'Notes', a: 'Ryan', g: 4 } })).toBe(false);
    expect(validStack({ id: I.STONE ?? 1, count: 1, bk: { p: ['a'] } })).toBe(false);
  });

  it('stacks copies with the same contents and generation only', () => {
    expect(sameKind(written('A', ['x'], 1), written('A', ['x'], 1))).toBe(true);
    expect(sameKind(written('A', ['x'], 1), written('A', ['x'], 2))).toBe(false);
    expect(sameKind(written('A', ['x'], 1), written('A', ['y'], 1))).toBe(false);
  });

  it('saves what you write, keeping 100 pages of 1024 characters and dropping empty pages at the end', () => {
    const w = world();
    w.p.inv.slots[0] = quill(); w.p.inv.selected = 0;
    expect(w.sim.editBook(w.p, 0, ['one', 'two\nlines', '', ''])).toBe(true);
    expect(w.p.inv.slots[0]?.bk?.p).toEqual(['one', 'two\nlines']);
    expect(w.sim.editBook(w.p, 0, Array(150).fill('y'.repeat(2000)))).toBe(true);
    expect(w.p.inv.slots[0]?.bk?.p.length).toBe(100);
    expect(w.p.inv.slots[0]?.bk?.p[0].length).toBe(1024);
    expect(w.sim.editBook(w.p, 5, ['nope'])).toBe(false);
  });

  it('signing turns it into a written book by the player, an Original, with a title of up to 15 characters', () => {
    const w = world();
    w.p.inv.slots[2] = quill(['first page']);
    expect(w.sim.editBook(w.p, 2, ['first page', 'second'], '   ')).toBe(false);
    expect(w.sim.editBook(w.p, 2, ['first page', 'second'], 'My Very Long Title Here')).toBe(true);
    const b = w.p.inv.slots[2]!;
    expect(b.id).toBe(I.WRITTEN_BOOK);
    expect(b.bk).toEqual({ p: ['first page', 'second'], t: 'My Very Long Ti', a: w.p.name, g: 0 });
    expect(w.sim.editBook(w.p, 2, ['changed'])).toBe(false);
  });
});

describe('copying written books', () => {
  const grid = (cells: (ItemStack | null)[]) => {
    const w = world();
    w.p.inv.craftSize = 3;
    cells.forEach((s, i) => { w.p.inv.craft[i] = s; });
    return w;
  };

  it('a written book and Book and Quills make copies one generation on, and the original stays', () => {
    const w = grid([written('Tale', ['a', 'b']), quill(), quill(['scribbles'])]);
    const r = craftResult(w.p.inv);
    expect(r?.stack.id).toBe(I.WRITTEN_BOOK);
    expect(r?.stack.count).toBe(2);
    expect(r?.stack.bk).toEqual({ p: ['a', 'b'], t: 'Tale', a: 'Ryan', g: 1 });
    applyInvOp(w.sim.invCtx(w.p), { t: 'click', s: { c: 'out', i: 0 }, b: 0 });
    expect(w.p.inv.cursor?.count).toBe(2);
    expect(w.p.inv.craft[0]?.bk?.g).toBe(0);
    expect(w.p.inv.craft[0]?.count).toBe(1);
    expect(w.p.inv.craft[1]).toBeNull();
    expect(w.p.inv.craft[2]).toBeNull();
  });

  it('copies of copies cannot be copied, and a copy of an original makes copies of copies', () => {
    expect(craftResult(grid([written('T', ['a'], 2), quill()]).p.inv)).toBeNull();
    expect(craftResult(grid([written('T', ['a'], 1), quill()]).p.inv)?.stack.bk?.g).toBe(2);
    expect(craftResult(grid([written('T', ['a'], 0), written('U', ['b'], 0), quill()]).p.inv)).toBeNull();
  });
});

describe('lecterns', () => {
  const Y = 40;
  function lectern(book: ItemStack) {
    const w = world();
    w.set(0, Y - 1, 0, B.STONE);
    w.set(0, Y, 0, B.LECTERN);
    w.p.x = 0.5; w.p.y = Y; w.p.z = 2.5;
    w.p.inv.slots[0] = book; w.p.inv.selected = 0; w.p.mode = 'survival';
    w.run(2);
    return w;
  }

  it('takes a Book and Quill or a written book, not other items', () => {
    const w = lectern({ id: I.BOOK, count: 1 });
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(w.meta(0, Y, 0) & LECTERN_BOOK).toBe(0);
    w.p.inv.slots[0] = written('Guide', ['p1', 'p2', 'p3']);
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(w.meta(0, Y, 0) & LECTERN_BOOK).toBe(LECTERN_BOOK);
    expect(w.p.inv.slots[0]).toBeNull();
    const be = w.sim.blockEntities.get(`0,${Y},0`) as { type: string; items: ItemStack[]; page: number };
    expect(be.type).toBe('lectern');
    expect(be.items[0]?.bk?.t).toBe('Guide');
    expect(be.page).toBe(0);
  });

  it('opens the lectern screen when used with a book on it', () => {
    const w = lectern(written('Guide', ['p1']));
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(w.p.screen.type).toBe('lectern');
  });

  it('turning pages sets the comparator reading by Java formula and pulses 2 ticks, strongly powering the block below', () => {
    const w = lectern(written('Guide', ['p1', 'p2', 'p3']));
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    const analog = () => (w.sim.rs as unknown as { analogAt: (x: number, y: number, z: number) => number }).analogAt(0, Y, 0);
    expect(analog()).toBe(1);
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    w.set(1, Y - 1, 0, B.REDSTONE_LAMP);
    w.run(6);
    expect(w.sim.lecternPage(w.p, 0, Y, 0, 1)).toBe(true);
    expect(analog()).toBe(8);
    expect(w.meta(0, Y, 0) & LECTERN_POWERED).toBe(LECTERN_POWERED);
    expect(w.name(1, Y - 1, 0)).toBe('redstone_lamp_lit');
    w.run(1);
    expect(w.meta(0, Y, 0) & LECTERN_POWERED).toBe(LECTERN_POWERED);
    w.run(1);
    expect(w.meta(0, Y, 0) & LECTERN_POWERED).toBe(0);
    expect(w.sim.lecternPage(w.p, 0, Y, 0, 99)).toBe(true);
    expect(analog()).toBe(15);
    expect(w.sim.lecternPage(w.p, 0, Y, 0, 2)).toBe(false);
  });

  it('Take Book gives the book back and empties the lectern; breaking it drops the book', () => {
    const w = lectern(written('Guide', ['p1']));
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(w.p.inv.slots.some((s) => s?.id === I.WRITTEN_BOOK)).toBe(false);
    expect(w.sim.lecternTake(w.p, 0, Y, 0)).toBe(true);
    expect(w.p.inv.slots.some((s) => s?.id === I.WRITTEN_BOOK)).toBe(true);
    expect(w.meta(0, Y, 0) & LECTERN_BOOK).toBe(0);
    const w2 = lectern(quill(['draft']));
    w2.sim.use(w2.p, 0, Y, 0, 0, 1, 0);
    w2.sim.breakBlock(0, Y, 0, w2.p);
    expect([...w2.sim.entities.values()].some((e) => e.kind === 'item' && (e as unknown as { item: ItemStack }).item?.id === I.WRITABLE_BOOK)).toBe(true);
  });

  it('keeps the book in hand in creative, like Java', () => {
    const w = lectern(written('Guide', ['p1']));
    w.p.mode = 'creative';
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(w.meta(0, Y, 0) & LECTERN_BOOK).toBe(LECTERN_BOOK);
    expect(w.p.inv.slots[0]?.id).toBe(I.WRITTEN_BOOK);
  });

  it('faces the player who placed it', () => {
    const w = world();
    w.set(0, Y - 1, 0, B.STONE);
    w.p.x = 0.5; w.p.y = Y; w.p.z = 3.5; w.p.yaw = 0;
    w.p.inv.slots[0] = { id: B.LECTERN, count: 1 }; w.p.inv.selected = 0;
    w.sim.use(w.p, 0, Y - 1, 0, 0, 1, 0);
    expect(w.name(0, Y, 0)).toBe('lectern');
    expect(w.meta(0, Y, 0) & 3).toBe(2);
  });
});

describe('book looks and sharing', () => {
  it('written books shine like enchanted items, on shelves, stands and held items', async () => {
    const { shines, equipmentOf, emptyInv } = await import('../src/core/inventory');
    const { shelfCode } = await import('../src/core/sim/WorldSim');
    expect(shines(written('T', ['x']))).toBe(true);
    expect(shines(quill(['x']))).toBe(false);
    expect(shelfCode(written('T', ['x'])) >> 16).toBe(1);
    const inv = emptyInv();
    inv.slots[0] = written('T', ['x']); inv.selected = 0;
    expect(equipmentOf(inv).at(-1)! & 1).toBe(1);
  });

  it('the lectern model tilts its reading top up toward the far edge and turns with facing', async () => {
    const { bake, MODELS } = await import('../src/rendering/blockModel');
    const top = (y: number) => bake({ model: MODELS.lectern, x: 0, y }).filter((f) => f.tex === 'top')[0];
    const f0 = top(0);
    const near = f0.pts.filter((p) => p[2] < 0.5), far = f0.pts.filter((p) => p[2] > 0.5);
    expect(Math.min(...far.map((p) => p[1]))).toBeGreaterThan(Math.max(...near.map((p) => p[1])));
    expect(Math.max(...f0.pts.map((p) => p[1]))).toBeLessThan(1.2);
    const f1 = top(90);
    const west = f1.pts.filter((p) => p[0] < 0.5), east = f1.pts.filter((p) => p[0] > 0.5);
    expect(Math.max(...east.map((p) => p[1]))).toBeLessThan(Math.min(...west.map((p) => p[1])));
  });

  it('reads the book GUI, page arrows, book texture and book sounds from packs', async () => {
    const imp = await import('../src/resources/ResourcePackImporter');
    expect(imp.IMPORTER_VERSION).toBeGreaterThanOrEqual(55);
    expect(imp.GUI_TEXTURES).toContain('book');
    for (const k of ['page_forward', 'page_forward_highlighted', 'page_backward', 'page_backward_highlighted']) expect(imp.GUI_SPRITES).toContain(`widget/${k}`);
    expect(imp.SOUND_EVENTS['item.book_page'].java).toContain('item.book.page_turn');
    expect(imp.SOUND_EVENTS['item.book_put'].java).toContain('item.book.put');
  });

  it('putting a book on a lectern and turning pages make book sounds; viewers get the page', () => {
    const events: { e: string; s?: string; book?: ItemStack | null; page?: number; to?: string }[] = [];
    const w = world(9, events);
    const Y = 40;
    w.set(0, Y - 1, 0, B.STONE); w.set(0, Y, 0, B.LECTERN);
    w.p.x = 0.5; w.p.y = Y; w.p.z = 2.5; w.p.mode = 'survival';
    w.p.inv.slots[0] = written('Guide', ['a', 'b']); w.p.inv.selected = 0;
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    expect(events.some((e) => e.e === 'sound' && e.s === 'item.book_put')).toBe(true);
    w.sim.use(w.p, 0, Y, 0, 0, 1, 0);
    const first = events.filter((e) => e.e === 'lectern').at(-1)!;
    expect(first.to).toBe(w.p.id);
    expect(first.book?.bk?.t).toBe('Guide');
    w.sim.lecternPage(w.p, 0, Y, 0, 1);
    expect(events.some((e) => e.e === 'sound' && e.s === 'item.book_page')).toBe(true);
    expect(events.filter((e) => e.e === 'lectern').at(-1)!.page).toBe(1);
  });
});

describe('v116 release', () => {
  it('is version 1.16.0 on protocol 93, with worlds generated as before', () => {
    expect(GAME_VERSION.localeCompare('1.16.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(GAME_VERSION.localeCompare('1.15.0', undefined, { numeric: true })).toBe(1);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(42);
  });
});
