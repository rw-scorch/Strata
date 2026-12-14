import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, WATERSHED_LEVEL, BRIDGE2_LEVEL } from '../src/core/worldgen/genLevel';
import { I, getItem, spearIndex, spearId, SPEAR_MATS, armorId, toolId } from '../src/core/items';
import { attackStats, SPEAR_STATS, lanceStage, spearSlot } from '../src/core/sim/combat';
import { smithResult } from '../src/core/smithing';
import { RECIPES } from '../src/core/crafting';
import { trailHidden } from '../src/rendering/EntityRenderer';
import { MF } from '../src/core/sim/WorldSim';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import type { BridgePlan } from '../src/core/worldgen/bridges';

describe('v68 trails', () => {
  it('hides a trail while crouching or crawling and shows it otherwise', () => {
    expect(trailHidden(0)).toBe(false);
    expect(trailHidden(MF.SPRINT | MF.GROUND)).toBe(false);
    expect(trailHidden(MF.CROUCH)).toBe(true);
    expect(trailHidden(MF.PRONE)).toBe(true);
  });

  it('draws your own cape and trail too', () => {
    const game = readFileSync('src/game/Game.ts', 'utf8');
    expect(game).toContain('cos: this.players.get(me.id)?.cos');
    expect(game).toContain('firstPersonTrail(');
  });
});

describe('v68 Netherite spear', () => {
  it('adds a Netherite spear with the vanilla stats', () => {
    const id = I.CINDERITE_SPEAR;
    expect(spearIndex(id)).toBe(6);
    expect(spearId(6)).toBe(id);
    expect(spearSlot(id)).toBe(6);
    expect(getItem(id)?.name).toBe('Netherite Spear');
    expect(getItem(id)?.durability).toBe(2031);
    const st = attackStats({ id, count: 1 });
    expect(st.spear).toBe(true);
    expect(st.damage).toBe(5);
    expect(SPEAR_STATS[6]).toEqual({ dmg: 5, cd: 23, mult: 1.2, delay: 0.4, s1: 2.5, s2: 3, s3: 3.25, dismount: 9 });
    for (let i = 0; i < 6; i++) expect(spearIndex(I.SPEAR + i)).toBe(i);
    expect(spearIndex(I.SPEAR + 6)).toBe(-1);
    expect(SPEAR_MATS.length).toBe(7);
  });

  it('is made at a smithing table from a diamond spear, never crafted', () => {
    const out = smithResult({ id: I.UPGRADE_TEMPLATE, count: 1 }, { id: I.SPEAR + 4, count: 1, dmg: 40, en: { sharpness: 2 } }, { id: I.CINDERITE_INGOT, count: 1 });
    expect(out?.id).toBe(I.CINDERITE_SPEAR);
    expect(out?.dmg).toBe(40);
    expect(out?.en).toEqual({ sharpness: 2 });
    expect(smithResult({ id: I.UPGRADE_TEMPLATE, count: 1 }, { id: I.SPEAR + 2, count: 1 }, { id: I.CINDERITE_INGOT, count: 1 })).toBeNull();
    expect(RECIPES.some((r) => r.result === I.CINDERITE_SPEAR)).toBe(false);
  });

  it('lowers for a charge, holds, wobbles when tired and lifts when it runs out', () => {
    const t = SPEAR_STATS[6];
    expect(lanceStage(6, 0).stage).toBe(0);
    expect(lanceStage(6, t.delay + 0.1)).toEqual({ stage: 1, lower: 1, shake: 0 });
    expect(lanceStage(6, t.delay + t.s1 + 1).stage).toBe(2);
    expect(lanceStage(6, t.delay + t.s1 + t.s2 + 0.5).stage).toBe(3);
    expect(lanceStage(6, t.delay + t.s1 + t.s2 + t.s3 + 0.1)).toEqual({ stage: 4, lower: 0, shake: 0 });
    expect(readFileSync('src/rendering/Renderer.ts', 'utf8')).toContain('LANCE_POSE');
  });
});

describe('v68 smithing table', () => {
  it('cycles outlines through every item the upgrade accepts', () => {
    const ui = readFileSync('src/ui/InventoryUI.ts', 'utf8');
    expect(ui).toContain("hint: () => 'Add Smithing Template'");
    const bases = [armorId(3, 0), toolId(4, 3), armorId(3, 1), toolId(4, 0), armorId(3, 2), toolId(4, 1), armorId(3, 3), toolId(4, 4), I.SPEAR + 4, toolId(4, 2)];
    for (const b of bases) expect(smithResult({ id: I.UPGRADE_TEMPLATE, count: 1 }, { id: b, count: 1 }, { id: I.CINDERITE_INGOT, count: 1 })).not.toBeNull();
  });
});

describe('v68 offhand', () => {
  it('shows the offhand item in the hotbar slot and lights it up', () => {
    expect(readFileSync('src/styles.css', 'utf8')).toMatch(/\.mc-offhand \.slot \{ --s: var\(--hs\);/);
    const game = readFileSync('src/game/Game.ts', 'utf8');
    expect(game).toContain('off ? this.emitOf(off.id) : 0');
  });
});

function allBridges(g: WorldGenerator, n: number, legacy = false): BridgePlan[] {
  const out: BridgePlan[] = [];
  for (let rz = -n; rz < n; rz++) for (let rx = -n; rx < n; rx++) { const p = g.bridge(rx, rz, legacy); if (p) out.push(p); }
  return out;
}

describe('v68 bridges', () => {
  it('keeps every new bridge clear of hillsides', () => {
    for (const o of [{}, { realistic: true }, { continuum: true }]) for (const seed of [4242, 7]) {
      const g = new WorldGenerator(seed, null, o);
      for (const p of allBridges(g, 12)) {
        const col = (u: number, w: number) => (p.ax === 0 ? g.column(u, p.c + w) : g.column(p.c + w, u));
        for (let u = p.s0; u <= p.s1; u++) for (let w = -p.half; w <= p.half; w++) {
          const c = col(u, w);
          if (!(c.water !== undefined ? c.water > c.height : c.height < 56)) expect(c.height).toBeLessThanOrEqual(p.deck);
        }
        for (let k = 1; k <= p.steps[0]; k++) for (let w = -p.half; w <= p.half; w++) expect(col(p.s0 - k, w).height).toBeLessThanOrEqual(p.deck - k);
        for (let k = 1; k <= p.steps[1]; k++) for (let w = -p.half; w <= p.half; w++) expect(col(p.s1 + k, w).height).toBeLessThanOrEqual(p.deck - k);
      }
    }
  }, 600000);

  it('finishes bridges that v67 started and plans new ones only in new chunks', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(BRIDGE2_LEVEL);
    expect(BRIDGE2_LEVEL).toBe(WATERSHED_LEVEL + 1);
    const g = new WorldGenerator(4242);
    const legacy = allBridges(g, 12, true);
    const fresh = allBridges(g, 12);
    expect(legacy.length).toBeGreaterThan(fresh.length);
    const p = legacy.find((q) => !fresh.some((f) => f.c === q.c && f.s0 === q.s0))!;
    const mid = (p.s0 + p.s1) >> 1;
    const [x, z] = p.ax === 0 ? [mid, p.c] : [p.c, mid];
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16), lx = x - cx * 16, lz = z - cz * 16;
    const corners = [[p.bounds.x0, p.bounds.z0], [p.bounds.x1, p.bounds.z1]].map(([a, b]) => [Math.floor(a / 16) - cx, Math.floor(b / 16) - cz]).filter(([a, b]) => a || b);
    const deckAt = (b: Uint32Array) => b[(p.deck * 16 + lz) * 16 + lx];
    const v25 = deckAt(g.generate(cx, cz, WATERSHED_LEVEL).blocks);
    expect(v25).not.toBe(0);
    if (corners.length) {
      const old = new Array(49).fill(0);
      old[(corners[0][1] + 3) * 7 + corners[0][0] + 3] = WATERSHED_LEVEL;
      expect(deckAt(g.generate(cx, cz, GEN_LEVEL, old).blocks)).toBe(v25);
    }
    expect(deckAt(g.generate(cx, cz, GEN_LEVEL).blocks)).not.toBe(v25);
  }, 600000);
});

describe('v68 release', () => {
  it('bumps the version and protocol', () => {
    expect(GAME_VERSION.localeCompare('0.68.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(55);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(55);
  });
});
