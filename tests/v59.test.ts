import { describe, it, expect } from 'vitest';
import { WORLD_HEIGHT, CHUNK_VOLUME, SECTION_VOLUME } from '../src/core/constants';
import { ChunkData, decodeRLE, encodeRLE } from '../src/core/chunk';
import { B, BLOCKS, bid, EMERALD_ORE, DEEPSLATE_EMERALD_ORE, makeBlock, deepslateOreOf } from '../src/core/blocks';
import { I } from '../src/core/items';
import { findSmelt } from '../src/core/crafting';
import { hasBit, withBit, allBits } from '../src/core/bits';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, topFor } from '../src/core/worldgen/genLevel';
import { isHiddenOre, cover } from '../src/core/antixray';
import { SECTIONS, Y_BIAS, POS_SCALE } from '../src/rendering/Mesher';

describe('v59 world height', () => {
  it('is 528 tall for new terrain and keeps older levels at their old ceilings', () => {
    expect(WORLD_HEIGHT).toBe(528);
    expect(GEN_LEVEL).toBe(21);
    expect(topFor(21)).toBe(528);
    expect(topFor(20)).toBe(320);
    expect(topFor(19)).toBe(160);
    expect(SECTIONS).toBe(33);
    expect((0 - Y_BIAS) * POS_SCALE).toBeGreaterThanOrEqual(-32768);
    expect((WORLD_HEIGHT - Y_BIAS) * POS_SCALE).toBeLessThanOrEqual(32767);
  });
  it('stores chunks only up to their highest block and grows them on demand', () => {
    const c = new ChunkData(0, 0);
    expect(c.blocks.length).toBe(SECTION_VOLUME);
    c.set(1, 2, 3, B.STONE);
    expect(c.get(1, 2, 3)).toBe(B.STONE);
    expect(c.get(1, 400, 3)).toBe(0);
    c.set(1, 520, 3, B.GLASS);
    expect(c.get(1, 520, 3)).toBe(B.GLASS);
    expect(c.blocks.length).toBe(33 * SECTION_VOLUME);
    const full = new Uint32Array(CHUNK_VOLUME); full[5] = B.DIRT; full[70 * 256] = B.STONE;
    const t = new ChunkData(0, 0, full);
    expect(t.blocks.length).toBe(5 * SECTION_VOLUME);
    const back = decodeRLE(encodeRLE(t.blocks));
    expect(back.length).toBe(CHUNK_VOLUME);
    expect(back[70 * 256]).toBe(B.STONE);
    expect(back[500 * 256]).toBe(0);
  });
  it('keeps section masks working past 32 sections', () => {
    let m = 0;
    for (const s of [0, 5, 31, 32]) m = withBit(m, s);
    expect(hasBit(m, 32)).toBe(true);
    expect(hasBit(m, 31)).toBe(true);
    expect(hasBit(m, 30)).toBe(false);
    expect(hasBit(allBits(33), 32)).toBe(true);
    expect(withBit(m, 5)).toBe(m);
  });
});

describe('v59 generation order', () => {
  it('keeps every river, lake and sea floor sealed for at least four blocks', () => {
    const g = new WorldGenerator(4242);
    let water = 0;
    for (let cx = -6; cx < 6; cx += 2) for (let cz = -6; cz < 6; cz += 2) {
      const b = g.generate(cx, cz, 21).blocks;
      for (let c = 0; c < 256; c++) {
        let y = b.length / 256 - 1;
        while (y > 4 && bid(b[y * 256 + c]) !== B.WATER && b[y * 256 + c] === 0) y--;
        if (bid(b[y * 256 + c]) !== B.WATER) continue;
        while (y > 4 && bid(b[(y - 1) * 256 + c]) === B.WATER) y--;
        water++;
        for (let k = 1; k <= 4; k++) expect(b[(y - k) * 256 + c], `under water at ${cx},${cz} column ${c} y ${y}`).not.toBe(0);
      }
    }
    expect(water).toBeGreaterThan(50);
  });
});

describe('v59 ores', () => {
  const g = new WorldGenerator(777);
  const scan = (cx: number, cz: number, lv: number) => {
    const out: Record<number, number[]> = {};
    const b = g.generate(cx, cz, lv).blocks;
    for (let i = 0; i < b.length; i++) { const id = bid(b[i]); if (BLOCKS[id]?.category === 'ore') (out[id] ??= []).push(i >> 8); }
    return out;
  };
  it('adds emerald ore in mountain biomes only, highest near the peaks', () => {
    const m = scan(2, 3, 21), flat = scan(0, 0, 21);
    expect(m[EMERALD_ORE]?.length ?? 0).toBeGreaterThan(0);
    expect(flat[EMERALD_ORE]?.length ?? 0).toBe(0);
    expect(deepslateOreOf(makeBlock(EMERALD_ORE))).toBe(makeBlock(DEEPSLATE_EMERALD_ORE));
    expect(BLOCKS[EMERALD_ORE].drops?.[0]?.item).toBe(I.EMERALD);
    expect(findSmelt(EMERALD_ORE)?.result).toBe(I.EMERALD);
    expect(isHiddenOre(makeBlock(EMERALD_ORE))).toBe(true);
    expect(cover(makeBlock(EMERALD_ORE))).toBe(B.STONE);
  });
  it('puts extra gold high up in badlands, like Java', () => {
    const bad = scan(-9, 8, 21);
    expect((bad[B.GOLD_ORE] ?? []).filter((y) => y > 40).length).toBeGreaterThan(20);
    const plain = scan(0, 0, 21);
    expect((plain[B.GOLD_ORE] ?? []).filter((y) => y > 40).length).toBe(0);
  });
  it('keeps diamonds deep and coal and iron in the stone above', () => {
    let deep = 0, shallow = 0, coal = 0;
    for (const [cx, cz] of [[0, 0], [5, 5], [-7, 3], [3, -8]]) {
      const o = scan(cx, cz, 21);
      for (const id of [B.AETHERITE_ORE, 1189]) for (const y of o[id] ?? []) { if (y <= 26) deep++; else shallow++; }
      coal += (o[B.COAL_ORE] ?? []).length;
    }
    expect(deep).toBeGreaterThan(5);
    expect(shallow).toBe(0);
    expect(coal).toBeGreaterThan(40);
  });
});
