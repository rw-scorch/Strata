import { describe, it, expect } from 'vitest';
import { I, getItem, toolInfo, armorInfo, COPPER_TOOL_BASE, COPPER_ARMOR_BASE, CHAIN_ARMOR_BASE, toolId, armorId, ITEM_BY_KEY, ARMOR_LAYER_MATS } from '../src/core/items';
import { attackStats } from '../src/core/sim/combat';
import { catOf, enchantability, repairMaterial } from '../src/core/enchants';
import { armorMaterialIndex, trimDarker } from '../src/core/trims';
import { emptyInv, craftResult } from '../src/core/inventory';
import { villagerOffers, TRADE_POOLS } from '../src/core/trades';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { IMPORTER_VERSION } from '../src/resources/ResourcePackImporter';
import { defaultItemTexture } from '../src/resources/DefaultTextures';


const TYPES = ['pickaxe', 'axe', 'shovel', 'sword', 'hoe'];
const SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'];
const craft = (grid: (number | null)[]) => { const inv = emptyInv(); inv.craftSize = 3; grid.forEach((id, i) => { inv.craft[i] = id === null ? null : { id, count: 1 }; }); return craftResult(inv)?.stack ?? null; };

describe('copper tools', () => {
  it('match Java stats and names', () => {
    TYPES.forEach((t, i) => {
      const it = getItem(COPPER_TOOL_BASE + i)!;
      expect(it.key).toBe(`copper_${t}`);
      expect(it.name).toBe(`Copper ${t[0].toUpperCase()}${t.slice(1)}`);
      expect(it.tool).toMatchObject({ type: t, tier: 2, speed: 5, durability: 190 });
      expect(toolInfo(COPPER_TOOL_BASE + i)).toEqual({ m: 6, t: i });
      expect(defaultItemTexture(`copper_${t}`)).not.toBeNull();
    });
    expect(attackStats({ id: COPPER_TOOL_BASE + 3, count: 1 })).toMatchObject({ damage: 5, speed: 1.6, sword: true });
    expect(attackStats({ id: COPPER_TOOL_BASE + 1, count: 1 })).toMatchObject({ damage: 9, speed: 0.8, axe: true });
    expect(attackStats({ id: COPPER_TOOL_BASE + 0, count: 1 }).damage).toBe(3);
    expect(attackStats({ id: COPPER_TOOL_BASE + 4, count: 1 }).speed).toBe(2);
    expect(toolInfo(toolId(2, 3))).toEqual({ m: 2, t: 3 });
    expect(toolInfo(I.STICK)).toBeNull();
  });

  it('enchant, repair and craft like copper gear', () => {
    expect(catOf(COPPER_TOOL_BASE + 3)).toBe('sword');
    expect(enchantability(COPPER_TOOL_BASE)).toBe(13);
    expect(enchantability(toolId(5, 0))).toBe(15);
    expect(repairMaterial(COPPER_TOOL_BASE + 2)).toBe(I.COPPER_INGOT);
    const C = I.COPPER_INGOT, S = I.STICK;
    expect(craft([C, C, C, null, S, null, null, S, null])).toEqual({ id: COPPER_TOOL_BASE, count: 1 });
    expect(craft([null, C, null, null, C, null, null, S, null])).toEqual({ id: COPPER_TOOL_BASE + 3, count: 1 });
  });
});

describe('copper and chainmail armor', () => {
  it('match Java points, durability and names', () => {
    const pts = { copper: [2, 4, 3, 1], chainmail: [2, 5, 4, 1] };
    const dur = { copper: [121, 176, 165, 143], chainmail: [165, 240, 225, 195] };
    SLOTS.forEach((s, i) => {
      const cu = getItem(COPPER_ARMOR_BASE + i)!, ch = getItem(CHAIN_ARMOR_BASE + i)!;
      expect(cu.key).toBe(`copper_${s}`);
      expect(ch.key).toBe(`chainmail_${s}`);
      expect(cu.armor).toMatchObject({ slot: i, points: pts.copper[i], durability: dur.copper[i] });
      expect(ch.armor).toMatchObject({ slot: i, points: pts.chainmail[i], durability: dur.chainmail[i] });
      expect(armorInfo(COPPER_ARMOR_BASE + i)).toEqual({ m: 5, s: i });
      expect(armorInfo(CHAIN_ARMOR_BASE + i)).toEqual({ m: 6, s: i });
      expect(defaultItemTexture(`copper_${s}`)).not.toBeNull();
      expect(defaultItemTexture(`chainmail_${s}`)).not.toBeNull();
    });
    expect(getItem(CHAIN_ARMOR_BASE + 1)!.name).toBe('Chainmail Chestplate');
    expect(armorInfo(armorId(3, 2))).toEqual({ m: 3, s: 2 });
    expect(ARMOR_LAYER_MATS[5]).toBe('copper');
    expect(ARMOR_LAYER_MATS[6]).toBe('chainmail');
  });

  it('enchant, repair, trim and trade like Java', () => {
    expect(catOf(CHAIN_ARMOR_BASE)).toBe(catOf(armorId(1, 0)));
    expect(enchantability(COPPER_ARMOR_BASE)).toBe(8);
    expect(enchantability(CHAIN_ARMOR_BASE)).toBe(12);
    expect(enchantability(armorId(4, 0))).toBe(15);
    expect(repairMaterial(COPPER_ARMOR_BASE)).toBe(I.COPPER_INGOT);
    expect(repairMaterial(CHAIN_ARMOR_BASE)).toBe(I.IRON_INGOT);
    expect(armorMaterialIndex(COPPER_ARMOR_BASE + 1)).toBe(5);
    expect(trimDarker(COPPER_ARMOR_BASE, 4)).toBe(true);
    const C = I.COPPER_INGOT;
    expect(craft([C, C, C, C, null, C, null, null, null])).toEqual({ id: COPPER_ARMOR_BASE, count: 1 });
    expect([...ITEM_BY_KEY.values()].some((d) => d.key === 'chainmail_boots')).toBe(true);
    const gives = new Set<number>();
    for (let seed = 0; seed < 40; seed++) for (const o of villagerOffers('armorer', seed)) gives.add(o.give.id);
    for (let i = 0; i < 4; i++) expect(gives.has(CHAIN_ARMOR_BASE + i)).toBe(true);
  });

  it('sells chainmail at apprentice and journeyman like Java', () => {
    const tier = (id: number) => TRADE_POOLS.armorer.find((d) => d.give.id === id)?.tier;
    expect([tier(CHAIN_ARMOR_BASE + 2), tier(CHAIN_ARMOR_BASE + 3), tier(CHAIN_ARMOR_BASE), tier(CHAIN_ARMOR_BASE + 1)]).toEqual([1, 1, 2, 2]);
    expect(villagerOffers('armorer', 99).filter((o) => o.tier === 1).length).toBe(2);
  });
});

describe('give by Java item name', () => {
  it('gives the nether wart and oak door items, not their blocks', () => {
    expect(ITEM_BY_KEY.get('nether_wart')?.id).toBe(I.NETHER_WART);
    expect(ITEM_BY_KEY.get('oak_door')?.id).toBe(I.DOOR);
    expect(ITEM_BY_KEY.get('nether_wart_item')?.id).toBe(I.NETHER_WART);
  });
});

describe('v85 release', () => {
  it('bumps the version, protocol and importer', () => {
    expect(GAME_VERSION.localeCompare('0.85.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(71);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(71);
    expect(IMPORTER_VERSION).toBeGreaterThanOrEqual(37);
  });
});
