import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { B, CB, blockId, blockMeta, makeBlock, BLOCKS, COLORS, shulkerId, isShulker } from '../src/core/blocks';
import { I, getItem, dyeId, toolId, isSpecial, CREATIVE_HIDDEN, BUCKET_CAP } from '../src/core/items';
import { emptyInv, craftResult, validStack, type ItemStack } from '../src/core/inventory';
import { anvilResult } from '../src/core/enchants';
import { maxDurability } from '../src/core/items';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { SHOP, validShop, cloneShop } from '../src/core/economy';
import { NB } from '../src/core/blocks';
import { SPECIAL_OFFERS, specialCategory, specialStack, SPECIAL_BY_KEY } from '../src/core/special';
import { CRATES, crateOffer } from '../src/core/shop';
import { opaqueBaseLayer } from '../src/resources/skins';

function world() {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * 160)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) { store.setBlock(x, 63, z, B.STONE); store.setBlock(x, 64, z, B.GRASS); }
  const events: SimEvent[] = [];
  let now = 1000;
  const sim = new WorldSim({ seed: 55, store, gen: new WorldGenerator(55), difficulty: 'peaceful', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0, y: 65, z: 0 } });
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 65, z: 0.5 });
  sim.addPlayer(p);
  p.x = 0.5; p.y = 65; p.z = 0.5; p.op = true;
  const run = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (st: ItemStack | null) => { p.inv.slots[0] = st; p.inv.selected = 0; };
  const dig = (x: number, y: number, z: number) => { sim.digStart(p, x, y, z); now += 30000; sim.setNow(now); return sim.digFinish(p, x, y, z); };
  return { sim, store, events, p, run, hold, dig };
}

describe('v55 water and fire', () => {
  it('flowing water washes fire away', () => {
    const w = world();
    w.store.setBlock(3, 65, 0, B.FIRE);
    w.sim.setBlock(0, 65, 0, B.WATER);
    w.sim.scheduleFluid(0, 65, 0, 1);
    w.run(200);
    expect(blockId(w.store.getBlock(3, 65, 0))).toBe(B.WATER);
  });
});

describe('v55 ender chest survives death', () => {
  it('keeps the ender chest contents after dying', () => {
    const w = world();
    w.p.inv.ender = new Array(27).fill(null);
    w.p.inv.ender[4] = { id: I.AETHERITE, count: 12 };
    w.p.inv.slots[3] = { id: I.STICK, count: 5 };
    (w.sim as unknown as { kill(p: unknown, c: string): void }).kill(w.p, 'kill');
    expect(w.p.inv.slots[3]).toBeNull();
    expect(w.p.inv.ender?.[4]).toEqual({ id: I.AETHERITE, count: 12 });
  });
});

describe('v55 dyed shulker boxes', () => {
  it('adds sixteen colours', () => {
    for (const c of COLORS) {
      const d = BLOCKS[shulkerId(c)];
      expect(d.key).toBe(`${c}_shulker_box`);
      expect(isShulker(d.id)).toBe(true);
      expect(getItem(d.id)?.maxStack).toBe(1);
    }
    expect(isShulker(CB.SHULKER_BOX)).toBe(true);
    expect(isShulker(B.CHEST)).toBe(false);
  });

  it('dyeing keeps the contents and name', () => {
    const inv = emptyInv();
    const box = [{ id: I.DIAMOND ?? I.AETHERITE, count: 3 }, null, { id: B.TORCH, count: 16 }];
    inv.craft[0] = { id: CB.SHULKER_BOX, count: 1, box, nm: 'Loot' };
    inv.craft[1] = { id: dyeId('red'), count: 1 };
    const r = craftResult(inv)!;
    expect(r.stack.id).toBe(shulkerId('red'));
    expect(r.stack.box?.[2]).toEqual({ id: B.TORCH, count: 16 });
    expect(r.stack.nm).toBe('Loot');
    inv.craft[0] = { id: shulkerId('red'), count: 1 };
    inv.craft[1] = { id: dyeId('blue'), count: 1 };
    expect(craftResult(inv)!.stack.id).toBe(shulkerId('blue'));
  });

  it('breaking a dyed box drops the same colour with its items', () => {
    const w = world();
    w.sim.setBlock(2, 65, 0, makeBlock(shulkerId('lime')));
    const be = w.sim.ensureBlockEntity(2, 65, 0)!;
    be.items[0] = { id: B.TORCH, count: 7 };
    w.hold({ id: toolId(2, 0), count: 1 });
    w.dig(2, 65, 0);
    const drop = [...w.sim.entities.values()].find((e) => e.kind === 'item' && isShulker(e.item!.id));
    expect(drop?.item?.id).toBe(shulkerId('lime'));
    expect(drop?.item?.box?.[0]).toEqual({ id: B.TORCH, count: 7 });
  });
});

describe('v55 anvil and shop', () => {
  it('renames any item and keeps everything about it', () => {
    const box = { id: shulkerId('cyan'), count: 1, box: [{ id: B.TORCH, count: 4 }] } as ItemStack;
    const r = anvilResult(box, null, 'Torches', maxDurability, false);
    expect(r.stack?.nm).toBe('Torches');
    expect(r.stack?.box?.[0]).toEqual({ id: B.TORCH, count: 4 });
    expect(anvilResult({ id: B.DIRT, count: 64 }, null, 'Mud', maxDurability, false).stack).toMatchObject({ id: B.DIRT, count: 64, nm: 'Mud' });
    expect(anvilResult({ id: I.FIREWORK_ROCKET, count: 3, fl: 3 }, null, 'Boost', maxDurability, false).stack?.fl).toBe(3);
  });

  it('sells ender chests in the shop', () => {
    expect(SHOP.flatMap((c) => c.items).some((e) => e.id === NB.ENDER_CHEST)).toBe(true);
  });

  it('crate picks change from day to day', () => {
    let differ = 0;
    for (let i = 0; i < 20; i++) {
      const a = crateOffer(CRATES[0], `p${i}`, 0, 20000, new Set()), b = crateOffer(CRATES[0], `p${i}`, 0, 20001, new Set());
      if (a.join() !== b.join()) differ++;
    }
    expect(differ).toBeGreaterThan(15);
  });
});

describe('v55 special items', () => {
  it('defines six fully enchanted special items kept out of creative and custom shops', () => {
    expect(SPECIAL_OFFERS.length).toBe(6);
    for (const o of SPECIAL_OFFERS) {
      expect(isSpecial(o.id)).toBe(true);
      expect(CREATIVE_HIDDEN.has(o.id)).toBe(true);
      expect(validStack(specialStack(o))).toBe(true);
    }
    expect(specialStack(SPECIAL_BY_KEY.get('amethyst_pickaxe')!).en).toMatchObject({ efficiency: 5, unbreaking: 3, fortune: 3 });
    const cat = specialCategory();
    expect(cat.shards).toBe(true);
    const shop = cloneShop();
    expect(validShop([...shop, cat])?.some((c) => c.shards)).toBe(false);
    expect(validShop([{ id: 'x', name: 'X', icon: B.DIRT, items: [{ key: 'p', id: I.AMETHYST_PICKAXE, count: 1, price: 5 }] }])).toBeNull();
  });

  it('cannot be repaired but can be renamed', () => {
    const worn = { ...specialStack(SPECIAL_OFFERS[0]), dmg: 900 };
    expect(anvilResult(worn, { id: I.AETHERITE, count: 4 }, null, maxDurability, false).stack).toBeNull();
    expect(anvilResult(worn, { ...specialStack(SPECIAL_OFFERS[0]) }, null, maxDurability, false).stack).toBeNull();
    expect(anvilResult(worn, { id: I.ENCHANTED_BOOK, count: 1, en: { mending: 1 } }, null, maxDurability, false).stack).toBeNull();
    const named = anvilResult(worn, null, 'Old Faithful', maxDurability, false).stack!;
    expect(named.nm).toBe('Old Faithful');
    expect(named.dmg).toBe(900);
  });

  it('the pickaxe mines a 3 by 3 face', () => {
    const w = world();
    for (let x = -2; x <= 2; x++) for (let y = 65; y <= 68; y++) w.store.setBlock(x, y, -3, B.STONE);
    w.p.yaw = 0; w.p.pitch = 0;
    w.hold(specialStack(SPECIAL_BY_KEY.get('amethyst_pickaxe')!));
    w.dig(0, 66, -3);
    let gone = 0;
    for (let x = -1; x <= 1; x++) for (let y = 65; y <= 67; y++) if (!blockId(w.store.getBlock(x, y, -3))) gone++;
    expect(gone).toBe(9);
    expect(blockId(w.store.getBlock(2, 66, -3))).toBe(B.STONE);
    expect(blockId(w.store.getBlock(0, 68, -3))).toBe(B.STONE);
    expect(w.p.inv.slots[0]?.dmg ?? 0).toBeLessThanOrEqual(9);
  });

  it('crouching mines a single block', () => {
    const w = world();
    for (let x = -1; x <= 1; x++) for (let y = 65; y <= 67; y++) w.store.setBlock(x, y, -3, B.STONE);
    w.p.yaw = 0; w.p.pitch = 0; w.p.flags |= 2;
    w.hold(specialStack(SPECIAL_BY_KEY.get('amethyst_pickaxe')!));
    w.dig(0, 66, -3);
    let gone = 0;
    for (let x = -1; x <= 1; x++) for (let y = 65; y <= 67; y++) if (!blockId(w.store.getBlock(x, y, -3))) gone++;
    expect(gone).toBe(1);
  });

  it('the axe fells the whole tree', () => {
    const w = world();
    for (let y = 65; y <= 71; y++) w.store.setBlock(4, y, 4, B.OAK_LOG);
    w.store.setBlock(5, 70, 4, B.OAK_LOG); w.store.setBlock(6, 71, 5, B.OAK_LOG);
    w.store.setBlock(4, 72, 4, B.OAK_LEAVES ?? B.OAK_LOG);
    w.p.x = 3.5; w.p.z = 3.5;
    w.hold(specialStack(SPECIAL_BY_KEY.get('amethyst_axe')!));
    w.dig(4, 65, 4);
    for (let y = 65; y <= 71; y++) expect(blockId(w.store.getBlock(4, y, 4))).toBe(0);
    expect(blockId(w.store.getBlock(6, 71, 5))).toBe(0);
  });

  it('the hoe replants with a seed from the harvest', () => {
    const w = world();
    w.store.setBlock(2, 64, 0, B.FARMLAND);
    w.sim.setBlock(2, 65, 0, makeBlock(B.WHEAT, 7));
    w.hold(specialStack(SPECIAL_BY_KEY.get('amethyst_hoe')!));
    w.dig(2, 65, 0);
    const v = w.store.getBlock(2, 65, 0);
    expect(blockId(v)).toBe(B.WHEAT);
    expect(blockMeta(v) & 7).toBe(0);
    expect([...w.sim.entities.values()].some((e) => e.kind === 'item' && e.item!.id === I.WHEAT)).toBe(true);
  });

  it('the bucket scoops and pours up to 27 buckets', () => {
    const w = world();
    w.hold({ id: I.AMETHYST_BUCKET, count: 1 });
    for (let i = 0; i < 3; i++) {
      w.store.setBlock(2, 65, 0, B.WATER);
      expect(w.sim.use(w.p, 2, 65, 0, 0, 1, 0)).toBe(true);
    }
    expect(w.p.inv.slots[0]?.wt).toBe(3);
    expect(blockId(w.store.getBlock(2, 65, 0))).toBe(0);
    expect(w.sim.use(w.p, 2, 64, 1, 0, 1, 0)).toBe(true);
    expect(blockId(w.store.getBlock(2, 65, 1))).toBe(B.WATER);
    expect(w.p.inv.slots[0]?.wt).toBe(2);
    w.p.inv.slots[0]!.wt = BUCKET_CAP;
    w.store.setBlock(3, 65, 0, B.WATER);
    w.sim.use(w.p, 3, 65, 0, 0, 1, 0);
    expect(w.p.inv.slots[0]?.wt).toBeLessThanOrEqual(BUCKET_CAP);
    expect(blockId(w.store.getBlock(3, 65, 0))).toBe(B.WATER);
    expect(validStack({ id: I.AMETHYST_BUCKET, count: 1, wt: 28 })).toBe(false);
  });
});

describe('v55 skins', () => {
  it('fills the base layer so skins cannot be invisible', () => {
    const data = new Uint8ClampedArray(64 * 64 * 4);
    const ctx = {
      getImageData: (x: number, y: number, w: number, h: number) => {
        const out = new Uint8ClampedArray(w * h * 4);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let k = 0; k < 4; k++) out[(j * w + i) * 4 + k] = data[((y + j) * 64 + x + i) * 4 + k];
        return { data: out, width: w, height: h };
      },
      putImageData: (img: { data: Uint8ClampedArray; width: number; height: number }, x: number, y: number) => {
        for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) for (let k = 0; k < 4; k++) data[((y + j) * 64 + x + i) * 4 + k] = img.data[(j * img.width + i) * 4 + k];
      },
    };
    const c = { width: 64, height: 64, getContext: () => ctx } as unknown as HTMLCanvasElement;
    opaqueBaseLayer(c);
    const a = (x: number, y: number) => data[(y * 64 + x) * 4 + 3];
    expect(a(10, 10)).toBe(255);
    expect(a(20, 20)).toBe(255);
    expect(a(20, 52)).toBe(255);
    expect(a(40, 10)).toBe(0);
    expect(a(4, 36)).toBe(0);
  });
});
