import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { TRIM_PATTERNS, TRIM_MATERIALS, TRIM_ITEMS, TEMPLATE_IDS, templateId, trimCode, decodeTrim, trimOf, trimResult, trimDarker, trimLines, addTemplates, TEMPLATE_COPY, TRIM_SOURCES } from '../src/core/trims';
import { smithResult } from '../src/core/smithing';
import { I, armorId, toolId, getItem } from '../src/core/items';
import { validStack, cloneStack, sameKind, equipmentOf, equipTrim, emptyInv } from '../src/core/inventory';
import { findRecipe, BASE_BOOK } from '../src/core/crafting';
import { fortressLoot } from '../src/core/worldgen/fortress';
import { bastionLoot } from '../src/core/worldgen/bastion';
import { cityLoot } from '../src/core/worldgen/end';
import { vaultLoot } from '../src/core/worldgen/structures';
import { Rng } from '../src/core/rng';
import { wornTrimMask } from '../src/resources/trimArt';
import { defaultItemTexture } from '../src/resources/DefaultTextures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const coast = TRIM_PATTERNS.indexOf('coast'), redstone = TRIM_MATERIALS.indexOf('redstone');

describe('v70 armor trims: data', () => {
  it('has the 18 patterns and 11 materials with a template item and texture each', () => {
    expect(TRIM_PATTERNS.length).toBe(18);
    expect(TRIM_MATERIALS.length).toBe(11);
    for (const id of TEMPLATE_IDS) {
      const it = getItem(id)!;
      expect(it.key).toMatch(/_armor_trim_smithing_template$/);
      expect(defaultItemTexture(it.texture)).toBeTruthy();
    }
    expect(new Set(TEMPLATE_IDS.map((id) => JSON.stringify(defaultItemTexture(getItem(id)!.texture)))).size).toBe(18);
    expect(TEMPLATE_IDS.every((id) => id < 1024)).toBe(true);
    expect(TRIM_ITEMS.filter((x) => x !== null).length).toBe(9);
  });

  it('round-trips trim codes and only allows them on armor', () => {
    for (let p = 0; p < 18; p++) for (let m = 0; m < 11; m++) expect(decodeTrim(trimCode(p, m))).toEqual({ p, m });
    expect(decodeTrim(0)).toBeNull();
    expect(decodeTrim(trimCode(18, 0))).toBeNull();
    const st = { id: armorId(1, 1), count: 1, tr: trimCode(coast, redstone) };
    expect(validStack(st)).toBe(true);
    expect(validStack({ id: toolId(2, 0), count: 1, tr: trimCode(coast, redstone) })).toBe(false);
    expect(validStack({ id: armorId(1, 1), count: 1, tr: 999 })).toBe(false);
    expect(cloneStack(st)!.tr).toBe(st.tr);
    expect(sameKind(st, { id: armorId(1, 1), count: 1 })).toBe(false);
    expect(sameKind(st, { ...st })).toBe(true);
  });

  it('uses the darker palette only when armor and trim share a material', () => {
    expect(trimDarker(armorId(1, 0), TRIM_MATERIALS.indexOf('iron'))).toBe(true);
    expect(trimDarker(armorId(3, 0), TRIM_MATERIALS.indexOf('diamond'))).toBe(true);
    expect(trimDarker(armorId(4, 0), TRIM_MATERIALS.indexOf('netherite'))).toBe(true);
    expect(trimDarker(armorId(2, 0), TRIM_MATERIALS.indexOf('gold'))).toBe(true);
    expect(trimDarker(armorId(0, 0), TRIM_MATERIALS.indexOf('iron'))).toBe(false);
    expect(trimDarker(armorId(1, 0), TRIM_MATERIALS.indexOf('gold'))).toBe(false);
  });
});

describe('v70 armor trims: smithing', () => {
  const tpl = { id: templateId('coast'), count: 1 };
  it('trims any armor piece with any available material, keeping damage and enchantments', () => {
    for (let m = 0; m < 5; m++) for (let s = 0; s < 4; s++) {
      const out = smithResult(tpl, { id: armorId(m, s), count: 1, dmg: 7, en: { protection: 2 } }, { id: I.REDSTONE, count: 4 });
      expect(trimOf(out)).toEqual({ p: coast, m: redstone });
      expect(out!.dmg).toBe(7);
      expect(out!.en).toEqual({ protection: 2 });
    }
    expect(trimLines(smithResult(tpl, { id: armorId(1, 0), count: 1 }, { id: I.REDSTONE, count: 1 })!).map((l) => l.text)).toEqual(['Upgrade:', ' Coast Armor Trim', ' Redstone Material']);
  });

  it('refuses tools, wrong additions and re-applying the same trim, and allows changing it', () => {
    expect(smithResult(tpl, { id: toolId(2, 0), count: 1 }, { id: I.REDSTONE, count: 1 })).toBeNull();
    expect(smithResult(tpl, { id: armorId(1, 0), count: 1 }, { id: I.STICK, count: 1 })).toBeNull();
    const done = { id: armorId(1, 0), count: 1, tr: trimCode(coast, redstone) };
    expect(trimResult(tpl, done, { id: I.REDSTONE, count: 1 })).toBeNull();
    expect(trimOf(trimResult(tpl, done, { id: I.EMERALD, count: 1 }))).toEqual({ p: coast, m: TRIM_MATERIALS.indexOf('emerald') });
  });

  it('keeps the trim through a Netherite upgrade', () => {
    const out = smithResult({ id: I.UPGRADE_TEMPLATE, count: 1 }, { id: armorId(3, 1), count: 1, tr: trimCode(coast, redstone) }, { id: I.CINDERITE_INGOT, count: 1 });
    expect(out!.id).toBe(armorId(4, 1));
    expect(trimOf(out)).toEqual({ p: coast, m: redstone });
  });

  it('copies templates with 7 diamonds, the template and its material block', () => {
    TRIM_PATTERNS.forEach((_, i) => {
      const D = I.AETHERITE, T = templateId(i), M = TEMPLATE_COPY[i];
      const r = findRecipe([D, T, D, D, M, D, D, D, D].map((id) => ({ id, count: 1 })), 3, BASE_BOOK);
      expect(r?.result).toBe(T);
      expect(r?.count).toBe(2);
    });
  });
});

describe('v70 armor trims: loot', () => {
  const rate = (f: (r: Rng) => (({ id: number } | null)[]), id: number) => {
    let hit = 0;
    for (let s = 1; s <= 3000; s++) if (f(new Rng(s * 7919)).some((x) => x?.id === id)) hit++;
    return hit / 3000;
  };
  it('puts templates in structure chests at about the planned rates', () => {
    expect(rate(fortressLoot, templateId('rib'))).toBeGreaterThan(0.04);
    expect(rate(fortressLoot, templateId('rib'))).toBeLessThan(0.1);
    expect(rate((r) => bastionLoot(r, false), templateId('snout'))).toBeGreaterThan(0.05);
    expect(rate((r) => bastionLoot(r, false), templateId('snout'))).toBeLessThan(0.12);
    expect(rate(cityLoot, templateId('spire'))).toBeGreaterThan(0.04);
    expect(rate(vaultLoot, templateId('bolt'))).toBeGreaterThan(0.03);
    expect(rate(vaultLoot, templateId('flow'))).toBeGreaterThan(0.005);
    expect(Object.keys(TRIM_SOURCES).length).toBe(18);
  });

  it('only adds a template to an empty slot and never changes the other loot', () => {
    for (let s = 0; s < 200; s++) {
      const r = new Rng(s);
      const items = new Array(27).fill(null).map(() => (r.next() < 0.3 ? { id: I.BONE, count: 1 + r.int(5) } : null));
      const before = JSON.stringify(items);
      const after = addTemplates(items.map((x) => (x ? { ...x } : null)), [['sentry', 1]]);
      after.forEach((x, i) => { if (items[i]) expect(x).toEqual(items[i]); });
      expect(JSON.stringify(items)).toBe(before);
      if (items.some((x) => !x)) expect(after.filter((x) => x?.id === templateId('sentry')).length).toBe(1);
    }
  });

  it('wires every planned source into world generation', () => {
    const lm = src('src/core/worldgen/landmarks.ts');
    for (const p of ['sentry', 'vex', 'dune', 'wild', 'coast', 'tide', 'wayfinder', 'shaper', 'raiser', 'host', 'ward', 'silence']) expect(lm).toContain(`'${p}'`);
    expect(src('src/core/worldgen/structures.ts')).toContain("[['eye', 0.1]]");
  });
});

describe('v70 armor trims: art and sync', () => {
  it('sends worn trims with equipment without disturbing the glint bits', () => {
    const inv = emptyInv();
    inv.armor = [{ id: armorId(1, 0), count: 1, tr: trimCode(17, 10), en: { protection: 1 } }, null, { id: armorId(3, 2), count: 1, tr: trimCode(0, 0) }, { id: armorId(4, 3), count: 1, tr: trimCode(coast, redstone) }];
    const e = equipmentOf(inv);
    expect(e.length).toBe(7);
    expect(Number.isSafeInteger(e[6])).toBe(true);
    expect(e[6] & 63).toBe(1 << 2);
    expect(equipTrim(e, 0)).toBe(trimCode(17, 10));
    expect(equipTrim(e, 1)).toBe(0);
    expect(equipTrim(e, 2)).toBe(trimCode(0, 0));
    expect(equipTrim(e, 3)).toBe(trimCode(coast, redstone));
    expect(equipTrim([0, 0, 0, 0, 0, 0, 5], 0)).toBe(0);
  });

  it('draws 18 different worn trims that stay on the armor parts of the texture', () => {
    const allowed = (x: number, y: number) => (y >= 8 && y < 16 && x < 32) || (y >= 20 && x < 56);
    for (const layer of [1, 2] as const) {
      const seen = new Set<string>();
      TRIM_PATTERNS.forEach((_, p) => {
        const m = wornTrimMask(p, layer);
        let n = 0;
        for (let i = 0; i < m.length; i++) if (m[i] !== 255) { n++; expect(allowed(i % 64, Math.floor(i / 64))).toBe(true); expect(m[i] % 32).toBe(0); }
        expect(n).toBeGreaterThan(10);
        seen.add(Array.from(m).join(','));
      });
      expect(seen.size).toBe(18);
    }
  });

  it('ships the Visual: Armor Trims sheet with its licence and credit', () => {
    const png = readFileSync(new URL('../src/resources/trims/visual_armor_trims.png', import.meta.url));
    expect(png.readUInt32BE(16)).toBe(288);
    expect(png.readUInt32BE(20)).toBe(96);
    const lic = src('src/resources/trims/LICENSE.txt');
    expect(lic).toContain('CC BY-SA 4.0');
    expect(lic).toContain('Thanos');
    expect(src('src/ui/Menus.ts')).toContain('Visual: Armor Trims');
    expect(src('README.md')).toContain('Visual: Armor Trims');
  });

  it('gives each armor icon a shape the trim overlays fit on', () => {
    for (let s = 0; s < 4; s++) {
      const px = defaultItemTexture(getItem(armorId(1, s))!.texture)!;
      let n = 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (px.get(x, y)[3]) n++;
      expect(n).toBeGreaterThan(60);
    }
  });
});

describe('v70 release', () => {
  it('bumps the version and keeps world gating at least the minimum', () => {
    expect(GAME_VERSION.localeCompare('0.70.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(57);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(57);
    const room = src('workers/rooms/WorldRoom.ts');
    expect(room.match(/Math\.max\(MIN_PROTOCOL_VERSION, m\.heritage/g)?.length).toBe(2);
  });

  it('switching textures before the world is built does not crash (v69.1)', async () => {
    const { Game } = await import('../src/game/Game');
    const g: Record<string, unknown> = {};
    expect(() => (Game.prototype as unknown as { setAtlas(a: unknown): void }).setAtlas.call(g, { tag: 1 })).not.toThrow();
    expect((g.atlas as { tag: number }).tag).toBe(1);
  });
});
