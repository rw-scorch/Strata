import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { WorldSim, type WorldStore } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { B, CB, SU, X, XV, XB, blockId, blockMeta, makeBlock, DRIP_DOWN, getBlock } from '../src/core/blocks';
import { WORLD_HEIGHT, GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { GEN_LEVEL, SPRING2_LEVEL } from '../src/core/worldgen/genLevel';
import { geyserAt, geyserTiming, eruptionLeft, geyserLift, geyserHeight, inSulfurGas } from '../src/core/geyser';
import { bubbleColumn } from '../src/core/physics';
import { tickFluid, type FluidWorld } from '../src/core/sim/fluids';
import { biome } from '../src/core/worldgen/biomes';
import { findRecipe, BASE_BOOK } from '../src/core/crafting';
import { PACK_PARTICLES } from '../src/resources/ResourcePackImporter';
import { defaultBlockTexture } from '../src/resources/DefaultTextures';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function world() {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * WORLD_HEIGHT)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -20; x <= 20; x++) for (let z = -20; z <= 20; z++) store.setBlock(x, 9, z, B.STONE);
  const sim = new WorldSim({ seed: 71, store, gen: new WorldGenerator(71), difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  return { store, sim };
}

function geyser(store: WorldStore, x: number, z: number, n: number, heat: number) {
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let y = 8; y <= 10 + n; y++) store.setBlock(x + dx, y, z + dz, B.STONE);
  store.setBlock(x, 9, z, heat);
  store.setBlock(x, 10, z, makeBlock(SU.POTENT_SULFUR));
  for (let k = 0; k < n; k++) store.setBlock(x, 11 + k, z, B.WATER);
  store.setBlock(x, 11 + n, z, 0);
}

describe('v71 geysers', () => {
  it('times each water depth like Minecraft', () => {
    const ranges = [[300, 600, 20, 40], [500, 800, 40, 60], [700, 1000, 60, 80], [900, 1200, 80, 100]];
    for (let n = 1; n <= 4; n++) for (let i = 0; i < 300; i++) {
      const t = geyserTiming(i * 7, 40 + (i % 9), -i * 3, n), [d0, d1, e0, e1] = ranges[n - 1];
      expect(t.dormant).toBeGreaterThanOrEqual(d0); expect(t.dormant).toBeLessThanOrEqual(d1);
      expect(t.erupt).toBeGreaterThanOrEqual(e0); expect(t.erupt).toBeLessThanOrEqual(e1);
    }
  });

  it('needs magma or lava below, 1 to 4 water sources above and air on top', () => {
    const { store } = world();
    geyser(store, 0, 0, 3, B.MAGMA_BLOCK);
    expect(geyserAt(store, 0, 10, 0)).toMatchObject({ n: 3, heat: 1, open: true, top: 14 });
    expect(geyserHeight(geyserAt(store, 0, 10, 0)!)).toBe(15);
    geyser(store, 6, 0, 2, B.LAVA);
    expect(geyserAt(store, 6, 10, 0)?.heat).toBe(2);
    expect(eruptionLeft(geyserAt(store, 6, 10, 0)!, 12345)).toBe(Infinity);
    geyser(store, -6, 0, 5, B.MAGMA_BLOCK);
    expect(geyserAt(store, -6, 10, 0)).toBeNull();
    geyser(store, 0, 6, 2, B.MAGMA_BLOCK);
    store.setBlock(0, 12, 6, makeBlock(B.WATER, 2));
    expect(geyserAt(store, 0, 10, 6)).toBeNull();
    geyser(store, 0, -6, 2, B.STONE);
    expect(geyserAt(store, 0, 10, -6)?.heat).toBe(0);
  });

  it('erupts for the right share of each cycle and only launches while erupting', () => {
    const { store } = world();
    geyser(store, 0, 0, 2, B.MAGMA_BLOCK);
    const g = geyserAt(store, 0, 10, 0)!, t = geyserTiming(0, 10, 0, 2);
    let on = 0, lifts = 0;
    for (let tick = 0; tick < t.dormant + t.erupt; tick++) {
      if (eruptionLeft(g, tick) > 0) on++;
      if (geyserLift(store, 0.5, 14.2, 0.5, tick)) lifts++;
    }
    expect(on).toBe(t.erupt);
    expect(lifts).toBe(t.erupt);
    const erupting = Array.from({ length: 2000 }, (_, k) => k).find((k) => eruptionLeft(g, k) > 0)!;
    expect(geyserLift(store, 0.5, 13 + geyserHeight(g) - 3, 0.5, erupting)).toBeGreaterThan(0);
    expect(geyserLift(store, 0.5, 13 + geyserHeight(g) + 1, 0.5, erupting)).toBe(0);
    store.setBlock(0, 13, 0, B.STONE);
    expect(geyserLift(store, 0.5, 11.2, 0.5, erupting)).toBe(0);
  });

  it('throws a body about 5 blocks per water block', () => {
    for (const n of [1, 2, 3, 4]) {
      const { store } = world();
      geyser(store, 0, 0, n, B.LAVA);
      let y = 11 + n, vy = 0, top = y;
      for (let i = 0; i < 200; i++) {
        const l = geyserLift(store, 0.5, y + 0.1, 0.5, i);
        if (l) vy = Math.min(l, Math.max(vy, 0) + 0.2); else vy = (vy - 0.08) * 0.98;
        y += vy; top = Math.max(top, y);
        if (y < 11 + n) break;
      }
      expect(Math.abs(top - (11 + n + 5 * n))).toBeLessThan(1.6);
    }
  });
});

describe('v71 noxious gas and bubble columns', () => {
  it('fills the surface around unheated potent sulfur within 3 blocks', () => {
    const { store } = world();
    for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) { store.setBlock(x, 10, z, B.STONE); store.setBlock(x, 11, z, B.WATER); store.setBlock(x, 12, z, B.WATER); }
    store.setBlock(0, 10, 0, makeBlock(SU.POTENT_SULFUR));
    expect(inSulfurGas(store, 0.5, 12, 0.5, 1.8)).toBe(true);
    expect(inSulfurGas(store, 3.5, 12, 0.5, 1.8)).toBe(true);
    expect(inSulfurGas(store, 3.5, 12, 3.5, 1.8)).toBe(false);
    expect(inSulfurGas(store, 4.5, 12, 0.5, 1.8)).toBe(false);
    store.setBlock(0, 9, 0, B.MAGMA_BLOCK);
    expect(inSulfurGas(store, 0.5, 12, 0.5, 1.8)).toBe(false);
    store.setBlock(0, 9, 0, B.STONE);
    store.setBlock(1, 13, 0, B.STONE);
    expect(inSulfurGas(store, 1.5, 12, 0.5, 1.8)).toBe(false);
    expect(inSulfurGas(store, 2.5, 12, 0.5, 1.8)).toBe(true);
    store.setBlock(0, 13, 0, B.STONE);
    expect(inSulfurGas(store, 2.5, 12, 0.5, 1.8)).toBe(false);
  });

  it('only forms bubble columns in source water', () => {
    const { store } = world();
    store.setBlock(0, 10, 0, X(XV.SOUL_SAND));
    for (let y = 11; y <= 14; y++) store.setBlock(0, y, 0, B.WATER);
    expect(bubbleColumn(store, 0.5, 13.5, 0.5)).toBe(1);
    store.setBlock(0, 12, 0, makeBlock(B.WATER, 3));
    expect(bubbleColumn(store, 0.5, 13.5, 0.5)).toBe(0);
    store.setBlock(0, 10, 0, B.MAGMA_BLOCK); store.setBlock(0, 12, 0, B.WATER);
    expect(bubbleColumn(store, 0.5, 13.5, 0.5)).toBe(-1);
    store.setBlock(0, 10, 0, makeBlock(SU.POTENT_SULFUR));
    expect(bubbleColumn(store, 0.5, 13.5, 0.5)).toBe(0);
  });

  it('wires the clock, gas and launch into play', () => {
    expect(src('src/core/sim/WorldSim.ts')).toMatch(/inSulfurGas\(this\.store/);
    expect(src('src/core/sim/WorldSim.ts')).toMatch(/private geyserPush\(e: Entity\)/);
    expect(src('src/game/Game.ts')).toMatch(/this\.player\.geyser = /);
    expect(src('workers/rooms/WorldRoom.ts')).toMatch(/gt: this\.sim!\.tickCount/);
    expect(src('src/multiplayer/RemoteSession.ts')).toMatch(/gameTick\(\): number/);
  });
});

describe('v71 sulfur springs', () => {
  it('builds each new spring around a single magma-heated geyser 2 to 4 deep', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(SPRING2_LEVEL);
    const g = new WorldGenerator(4242, null, {}) as unknown as { sulfurAt(x: number, z: number): boolean; sulfurSpring2(cx: number, cz: number, set: (x: number, y: number, z: number, v: number) => void, colAt: (x: number, z: number) => object): void };
    g.sulfurAt = () => true;
    const col = { height: 70, biome: biome('plains'), temp: 0.5, humid: 0.5, mountain: 0, river: 0 };
    let springs = 0;
    for (let cx = 0; cx < 200 && springs < 12; cx++) {
      const m = new Map<string, number>();
      g.sulfurSpring2(cx, 0, (x, y, z, v) => { m.set(`${x},${y},${z}`, v); }, () => col);
      if (!m.size) continue;
      springs++;
      const rd = { getBlock: (x: number, y: number, z: number) => m.get(`${x},${y},${z}`) ?? (y <= 70 ? B.STONE : 0) };
      const ps = [...m].filter(([, v]) => blockId(v) === SU.POTENT_SULFUR).map(([k]) => k.split(',').map(Number));
      expect(ps.length).toBe(1);
      const ge = geyserAt(rd, ps[0][0], ps[0][1], ps[0][2])!;
      expect(ge.heat).toBe(1);
      expect(ge.open).toBe(true);
      expect(ge.n).toBeGreaterThanOrEqual(2);
      expect(ge.n).toBeLessThanOrEqual(4);
      const ids = [...m.values()].map(blockId);
      expect(ids).toContain(SU.SULFUR);
      expect(ids).toContain(SU.CINNABAR);
      expect(ids.filter((id) => id === B.MAGMA_BLOCK).length).toBe(1);
      expect([...m.keys()].every((k) => { const [x, , z] = k.split(',').map(Number); return x >= 0 && x < 16 && z >= 0 && z < 16; })).toBe(true);
    }
    expect(springs).toBeGreaterThan(8);
  });
});

describe('v71 farm mechanics', () => {
  it('spreads moss like Minecraft: a cornerless patch of radius 2 to 3, with lush plants', () => {
    const { store, sim } = world();
    store.setBlock(0, 9, 0, makeBlock(CB.MOSS_BLOCK));
    store.setBlock(1, 9, 1, B.COBBLESTONE);
    let total = 0;
    for (let t = 0; t < 30; t++) {
      for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) { store.setBlock(x, 9, z, x || z ? (x === 1 && z === 1 ? B.COBBLESTONE : B.STONE) : makeBlock(CB.MOSS_BLOCK)); store.setBlock(x, 10, z, 0); }
      expect(sim.applyBoneMeal(0, 9, 0)).toBe(true);
      for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) {
        const v = store.getBlock(x, 9, z), up = blockId(store.getBlock(x, 10, z));
        if (blockId(v) === CB.MOSS_BLOCK) { total++; expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(3); expect(Math.abs(x) === 3 && Math.abs(z) === 3).toBe(false); }
        if (up) expect([B.TALL_GRASS, CB.MOSS_CARPET, CB.AZALEA, CB.FLOWERING_AZALEA]).toContain(up);
      }
      expect(store.getBlock(1, 9, 1)).toBe(B.COBBLESTONE);
    }
    expect(total / 30).toBeGreaterThan(15);
    expect(total / 30).toBeLessThan(40);
    store.setBlock(0, 10, 0, B.STONE);
    expect(sim.applyBoneMeal(0, 9, 0)).toBe(false);
  });

  it('grows dripstone under a dripstone block with water above, up to 7, and a stalagmite below', () => {
    const { store, sim } = world();
    store.setBlock(0, 22, 0, B.WATER);
    store.setBlock(0, 21, 0, X(XV.DRIPSTONE_BLOCK));
    store.setBlock(0, 20, 0, makeBlock(CB.POINTED_DRIPSTONE, DRIP_DOWN | 1));
    const grow = (sim as unknown as { growSpikes(x: number, y: number, z: number, v: number): void });
    for (let i = 0; i < 40000; i++) grow.growSpikes(0, 20, 0, store.getBlock(0, 20, 0));
    let len = 0; while (blockId(store.getBlock(0, 20 - len, 0)) === CB.POINTED_DRIPSTONE && blockMeta(store.getBlock(0, 20 - len, 0)) & DRIP_DOWN) len++;
    expect(len).toBe(7);
    expect(blockId(store.getBlock(0, 10, 0))).toBe(CB.POINTED_DRIPSTONE);
    expect(blockMeta(store.getBlock(0, 10, 0)) & DRIP_DOWN).toBe(0);
    store.setBlock(8, 40, 8, B.WATER); store.setBlock(8, 39, 8, X(XV.DRIPSTONE_BLOCK)); store.setBlock(8, 38, 8, makeBlock(CB.POINTED_DRIPSTONE, DRIP_DOWN | 1));
    for (let i = 0; i < 40000; i++) grow.growSpikes(8, 38, 8, store.getBlock(8, 38, 8));
    expect(blockId(store.getBlock(8, 10, 8))).toBe(0);
    store.setBlock(0, 30, 0, 0);
    store.setBlock(5, 29, 5, X(XV.DRIPSTONE_BLOCK));
    store.setBlock(5, 28, 5, makeBlock(CB.POINTED_DRIPSTONE, DRIP_DOWN | 1));
    for (let i = 0; i < 20000; i++) grow.growSpikes(5, 28, 5, store.getBlock(5, 28, 5));
    expect(blockId(store.getBlock(5, 27, 5))).toBe(0);
  });

  it('grows sulfur spikes under a sulfur block, up to 3', () => {
    const { store, sim } = world();
    store.setBlock(0, 16, 0, makeBlock(SU.SULFUR));
    store.setBlock(0, 15, 0, makeBlock(SU.SULFUR_SPIKE, DRIP_DOWN | 1));
    const grow = (sim as unknown as { growSpikes(x: number, y: number, z: number, v: number): void });
    for (let i = 0; i < 40000; i++) grow.growSpikes(0, 15, 0, store.getBlock(0, 15, 0));
    let len = 0; while (blockId(store.getBlock(0, 15 - len, 0)) === SU.SULFUR_SPIKE && blockMeta(store.getBlock(0, 15 - len, 0)) & DRIP_DOWN) len++;
    expect(len).toBe(3);
    expect(blockId(store.getBlock(0, 10, 0))).toBe(SU.SULFUR_SPIKE);
  });

  it('dries mud above a stalactite into clay', () => {
    const { store, sim } = world();
    store.setBlock(0, 20, 0, B.MUD);
    store.setBlock(0, 19, 0, makeBlock(CB.POINTED_DRIPSTONE, DRIP_DOWN | 1));
    const drip = (sim as unknown as { dripInto(x: number, y: number, z: number, v: number): void });
    for (let i = 0; i < 200 && blockId(store.getBlock(0, 20, 0)) === B.MUD; i++) drip.dripInto(0, 19, 0, store.getBlock(0, 19, 0));
    expect(blockId(store.getBlock(0, 20, 0))).toBe(B.CLAY);
  });

  it('makes basalt from lava over soul soil beside blue ice', () => {
    const { store } = world();
    const w: FluidWorld = { get: (x, y, z) => store.getBlock(x, y, z), set: (x, y, z, v) => store.setBlock(x, y, z, v), loaded: () => true, schedule: () => {}, breakDrop: () => {} };
    store.setBlock(0, 9, 0, X(XV.SOUL_SOIL));
    store.setBlock(1, 10, 0, X(XV.BLUE_ICE));
    store.setBlock(0, 10, 0, makeBlock(B.LAVA, 2));
    tickFluid(w, 0, 10, 0);
    expect(store.getBlock(0, 10, 0)).toBe(X(XV.BASALT));
    store.setBlock(4, 9, 0, B.STONE);
    store.setBlock(5, 10, 0, X(XV.BLUE_ICE));
    store.setBlock(4, 10, 0, makeBlock(B.LAVA, 2));
    tickFluid(w, 4, 10, 0);
    expect(store.getBlock(4, 10, 0)).not.toBe(X(XV.BASALT));
  });

  it('adds Blue Ice with a recipe, texture and slipperiness', () => {
    const r = findRecipe(new Array(9).fill(0).map(() => ({ id: B.PACKED_ICE, count: 1 })), 3, BASE_BOOK);
    expect(r?.result).toBe(XB + XV.BLUE_ICE);
    expect(getBlock(X(XV.BLUE_ICE)).key).toBe('blue_ice');
    expect(defaultBlockTexture('blue_ice')).toBeTruthy();
  });

  it('ages sugar cane and cactus 16 random ticks per block', () => {
    const { store, sim } = world();
    for (const x of [-1, 1]) store.setBlock(x, 9, 0, B.WATER);
    store.setBlock(0, 9, 0, B.SAND); store.setBlock(0, 10, 0, B.SUGAR_CANE);
    const tick = (sim as unknown as { randomTick(x: number, y: number, z: number, v: number, id: number): void });
    for (let i = 0; i < 15; i++) tick.randomTick(0, 10, 0, store.getBlock(0, 10, 0), B.SUGAR_CANE);
    expect(blockId(store.getBlock(0, 11, 0))).toBe(0);
    tick.randomTick(0, 10, 0, store.getBlock(0, 10, 0), B.SUGAR_CANE);
    expect(blockId(store.getBlock(0, 11, 0))).toBe(B.SUGAR_CANE);
    expect(blockMeta(store.getBlock(0, 10, 0))).toBe(0);
  });
});

describe('v71 pack particles and release', () => {
  it('reads the geyser, gas, smoke and bubble particles from packs', () => {
    for (const k of ['geyser_plume', 'geyser_poof', 'geyser_base', 'noxious_gas', 'bubble', 'campfire_cosy_smoke', 'smoke', 'splash']) expect(PACK_PARTICLES).toContain(k);
    expect(src('src/resources/TextureAtlas.ts')).toMatch(/particleTiles\[k\.slice\(4\)\]/);
    expect(src('src/rendering/Particles.ts')).toMatch(/this\.sprite\('geyser_plume'/);
  });

  it('bumps the version', () => {
    expect(GAME_VERSION.localeCompare('0.71.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(58);
  });
});
