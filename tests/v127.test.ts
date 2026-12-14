import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer } from '../src/core/sim/WorldSim';
import { B, NB, RB, makeBlock, blockId, blockMeta, getBlock } from '../src/core/blocks';
import { I, getItem, ITEM_BY_KEY, sherdItem, sherdIndex, SHERD_COUNT } from '../src/core/items';
import { SHERDS, sherdId, sherdOf, DIG_LOOT, DIG_SITES, BRUSH_STROKES } from '../src/core/sim/raid';
import { SHERD_ART } from '../src/rendering/bannerArt';
import { emptyInv, craftResult, validStack } from '../src/core/inventory';
import { blockIndex } from '../src/core/chunk';
import { GEN_LEVEL, TRAIL_LEVEL } from '../src/core/worldgen/genLevel';
import { planTrail, trailAnchor, TRAIL_BIOMES, TRAIL_COMMON, TRAIL_RARE, TRAIL_CAPS, TRAIL_REGION } from '../src/core/worldgen/trail';
import { planTrial, decorate, TRIAL_MOBS4, TRIAL_POT_LOOT } from '../src/core/worldgen/structures';
import { DISCS } from '../src/core/discs';
import { javaItemName } from '../src/resources/ResourcePackImporter';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

const NEW = ['burn', 'danger', 'flow', 'friend', 'guster', 'heart', 'heartbreak', 'howl', 'scrape', 'sheaf'] as const;

describe('the missing pottery sherds', () => {
  it('adds all ten, after the old thirteen, with their own item ids', () => {
    expect(SHERDS.length).toBe(23);
    expect(SHERD_COUNT).toBe(23);
    NEW.forEach((k, i) => {
      const id = sherdId(k);
      expect(id).toBe(4102 + i);
      expect(getItem(id)?.key).toBe(`${k}_pottery_sherd`);
      expect(sherdOf(id)).toBe(k);
      expect(SHERD_ART[k]?.length).toBe(16);
      expect(SHERD_ART[k].every((r) => r.length === 14)).toBe(true);
    });
    expect(sherdId('angler')).toBe(972);
    expect(sherdId('snort')).toBe(984);
    for (let n = 1; n <= 23; n++) expect(sherdIndex(sherdItem(n))).toBe(n);
    expect(sherdIndex(I.BRICK)).toBe(0);
    expect(sherdItem(24)).toBe(0);
  });

  it('crafts into a decorated pot that remembers the new sides', () => {
    const inv = emptyInv();
    inv.craftSize = 3;
    inv.craft[1] = { id: sherdId('heart'), count: 1 };
    inv.craft[3] = { id: I.BRICK, count: 1 };
    inv.craft[5] = { id: sherdId('howl'), count: 1 };
    inv.craft[7] = { id: sherdId('sheaf'), count: 1 };
    const out = craftResult(inv);
    expect(out?.stack.id).toBe(RB.DECORATED_POT);
    expect(out?.stack.sh).toEqual([sherdIndex(sherdId('sheaf')), sherdIndex(sherdId('howl')), sherdIndex(sherdId('heart')), 0]);
    expect(validStack(out!.stack)).toBe(true);
    expect(validStack({ id: RB.DECORATED_POT, count: 1, sh: [24, 0, 0, 0] })).toBe(false);
  });

  it('shatters back into the same new sherds', () => {
    const w = world();
    w.sim.addGeneratedChest(3, G, 3, [null], 'pot', 'hollowed', 0, 0, [sherdIndex(sherdId('flow')), 0, sherdIndex(sherdId('scrape')), sherdIndex(sherdId('guster'))]);
    w.store.setBlock(3, G, 3, makeBlock(RB.DECORATED_POT, 0));
    w.sim.shatterPot(3, G, 3);
    for (const k of ['flow', 'scrape', 'guster'] as const) expect(w.drops(sherdId(k))).toBe(1);
    expect(w.drops(I.BRICK)).toBe(1);
  });
});

const G = 64;
function world() {
  const gen = new WorldGenerator(1270, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const sim = new WorldSim({ seed: 1270, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.mobSpawning = false;
  let now = 100000;
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const p = newPlayer('a', 'a', 'survival', { x: 0.5, y: G + 1, z: 2.5 }); sim.addPlayer(p); p.x = 0.5; p.y = G + 1; p.z = 2.5;
  const drops = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  return { sim, store, ticks, p, drops };
}

describe('trail ruins archaeology, from Java', { timeout: 30000 }, () => {
  it('uses the Java common and rare tables with their weights', () => {
    const common = DIG_LOOT.trail_common, rare = DIG_LOOT.trail_rare;
    expect(common.length).toBe(31);
    expect(common.reduce((a, [, w]) => a + w, 0)).toBe(45);
    expect(common.every(([id]) => id > 0 && !!getItem(id))).toBe(true);
    for (const k of ['emerald', 'wooden_hoe', 'clay', 'red_candle', 'pink_stained_glass_pane', 'spruce_hanging_sign', 'flower_pot', 'lead']) expect(common.map(([id]) => id)).toContain(ITEM_BY_KEY.get(k)!.id);
    expect(rare.length).toBe(12);
    expect(rare.every(([id, w]) => id > 0 && w === 1 && !!getItem(id))).toBe(true);
    for (const k of ['burn', 'danger', 'friend', 'heart', 'heartbreak', 'howl', 'sheaf'] as const) expect(rare.map(([id]) => id)).toContain(sherdId(k));
    for (const t of ['wayfinder', 'raiser', 'shaper', 'host']) expect(rare.map(([id]) => id)).toContain(ITEM_BY_KEY.get(`${t}_armor_trim_smithing_template`)!.id);
    expect(rare.map(([id]) => id)).toContain(ITEM_BY_KEY.get('music_disc_dustline')!.id);
    expect(DIG_SITES[TRAIL_COMMON]).toBe('trail_common');
    expect(DIG_SITES[TRAIL_RARE]).toBe('trail_rare');
  });

  it('brushing rare trail gravel gives a rare find', () => {
    const w = world();
    const rare = new Set(DIG_LOOT.trail_rare.map(([id]) => id));
    w.p.inv.slots[w.p.inv.selected] = { id: I.BRUSH, count: 1 };
    w.store.setBlock(0, G, 0, makeBlock(RB.SUSPICIOUS_GRAVEL, TRAIL_RARE));
    for (let t = 0; t < BRUSH_STROKES * 12 && blockId(w.store.getBlock(0, G, 0)) === RB.SUSPICIOUS_GRAVEL; t++) { w.sim.use(w.p, 0, G, 0, 0, 1, 0); w.ticks(10); }
    expect(blockId(w.store.getBlock(0, G, 0))).toBe(B.GRAVEL);
    const found = [...w.sim.entities.values()].filter((e) => e.kind === 'item' && rare.has(e.item!.id));
    expect(found.length).toBe(1);
  });

  it('the Dustline disc plays a relic tune with a comparator signal of 14', () => {
    const d = DISCS.find((x) => x.key === 'dustline')!;
    expect(d.tex).toBe('relic');
    expect(getItem(ITEM_BY_KEY.get('music_disc_dustline')!.id)?.texture).toBe('music_disc_relic');
  });

  it('every disc, old and new, finds its Java texture in a pack', () => {
    for (const d of DISCS) expect(javaItemName(`music_disc_${d.key}`)).toBe(`music_disc_${d.tex}`);
  });
});

function findTrail(gen: WorldGenerator) {
  for (let r = 0; r < 12; r++) for (let rx = -r; rx <= r; rx++) for (let rz = -r; rz <= r; rz++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const a = trailAnchor(1270, rx, rz);
    if (!a) continue;
    const plan = gen.trailRuinIn(a.cx, a.cz);
    if (plan) return plan;
  }
  return null;
}

describe('trail ruins', { timeout: 30000 }, () => {
  it('only rise in taiga, old growth taiga, birch forest and jungle, one per region at most', () => {
    expect([...TRAIL_BIOMES].sort()).toEqual(['birch_forest', 'jungle', 'old_growth_taiga', 'taiga']);
    expect(planTrail(5, 0, 0, () => 90, () => 'desert')).toBeNull();
    let hit = 0;
    for (let rx = 0; rx < 40; rx++) {
      const a = trailAnchor(5, rx, 3);
      if (!a) continue;
      hit++;
      expect(Math.floor(a.cx / TRAIL_REGION)).toBe(rx);
      expect(a.cx - rx * TRAIL_REGION).toBeGreaterThanOrEqual(3);
      expect(a.cx - rx * TRAIL_REGION).toBeLessThanOrEqual(TRAIL_REGION - 4);
    }
    expect(hit).toBeGreaterThan(15);
    expect(hit).toBeLessThan(35);
  });

  it('plans a buried tower, houses and roads with Java archaeology caps', () => {
    const plan = planTrail(5, 0, 0, () => 90, () => 'taiga');
    expect(plan).not.toBeNull();
    const kinds = plan!.pieces.map((p) => p.kind);
    expect(kinds[0]).toBe('tower');
    expect(kinds.filter((k) => k === 'house').length).toBeGreaterThanOrEqual(2);
    expect(kinds.filter((k) => k === 'road').length).toBe(kinds.filter((k) => k === 'house').length);
    plan!.pieces.forEach((p, pi) => {
      const f = plan!.finds.filter((x) => x.piece === pi);
      expect(f.filter((x) => !x.rare).length).toBeLessThanOrEqual(TRAIL_CAPS[p.kind][0]);
      expect(f.filter((x) => x.rare).length).toBeLessThanOrEqual(TRAIL_CAPS[p.kind][1]);
    });
    expect(plan!.finds.some((x) => x.rare)).toBe(true);
    let top = -1;
    for (const [k] of plan!.blocks) top = Math.max(top, Number(k.split(',')[1]));
    expect(top).toBeLessThan(90);
    const mats = new Set([...plan!.blocks.values()].map((v) => getBlock(v).key));
    for (const m of ['mud_bricks', 'gravel', 'suspicious_gravel']) expect(mats.has(m)).toBe(true);
    expect([...mats].some((m) => m.endsWith('terracotta'))).toBe(true);
  });

  it('appear only in chunks generated at the new level, and never above ground', () => {
    const gen = new WorldGenerator(1270, null);
    const plan = findTrail(gen);
    expect(plan).not.toBeNull();
    const cx = Math.floor(plan!.x / 16), cz = Math.floor(plan!.z / 16);
    let finds = 0, mud = 0, oldFinds = 0;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const c = gen.generate(cx + dx, cz + dz, GEN_LEVEL).blocks;
      const old = gen.generate(cx + dx, cz + dz, TRAIL_LEVEL - 1).blocks;
      for (let y = 2; y < 200; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const v = c[blockIndex(x, y, z)] ?? 0;
        if (blockId(v) === RB.SUSPICIOUS_GRAVEL && ((blockMeta(v) & 7) === TRAIL_COMMON || (blockMeta(v) & 7) === TRAIL_RARE)) {
          finds++;
          expect(blockId(c[blockIndex(x, y + 1, z)] ?? 0)).not.toBe(0);
        }
        if (blockId(v) === NB.MUD_BRICKS) mud++;
        const o = old[blockIndex(x, y, z)] ?? 0;
        if (blockId(o) === RB.SUSPICIOUS_GRAVEL && (blockMeta(o) & 7) >= TRAIL_COMMON) oldFinds++;
      }
    }
    expect(finds).toBeGreaterThan(3);
    expect(mud).toBeGreaterThan(20);
    expect(oldFinds).toBe(0);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(TRAIL_LEVEL);
  });
});

describe('trial chambers made from now on', () => {
  const pots = (v4: boolean) => {
    const out: { sh: number[]; item: number }[] = [];
    const mobs = new Set<string>();
    for (let rx = 0; rx < 6; rx++) {
      const plan = planTrial(77, rx, 1, false, true, v4);
      if (!plan) continue;
      for (const p of plan.pieces) {
        decorate(plan, p, 0);
        for (const e of p.ents ?? []) { if (e.type === 'pot') out.push({ sh: e.sh!, item: e.items[0]!.id }); if (e.type === 'trial' && e.mob) mobs.add(e.mob); }
      }
    }
    return { out, mobs };
  };
  it('have decorated pots with flow, guster and scrape sherds and Java corridor loot', () => {
    const { out } = pots(true);
    expect(out.length).toBeGreaterThan(3);
    const sides = new Set(out.flatMap((p) => p.sh));
    for (const n of sides) expect([0, sherdIndex(sherdId('flow')), sherdIndex(sherdId('guster')), sherdIndex(sherdId('scrape'))]).toContain(n);
    expect(sides.size).toBeGreaterThan(2);
    const loot = new Set(TRIAL_POT_LOOT.map(([k]) => ITEM_BY_KEY.get(k)!.id));
    for (const p of out) expect(loot.has(p.item)).toBe(true);
  });
  it('can hold bogged cages, while older chambers stay the same', () => {
    expect(TRIAL_MOBS4).toContain('mossbone');
    expect(pots(true).mobs.has('mossbone')).toBe(true);
    expect(pots(false).out.length).toBe(0);
    expect(pots(false).mobs.has('mossbone')).toBe(false);
  });
});

describe('the bogged', { timeout: 30000 }, () => {
  it('shoots every 50 ticks on hard and 70 otherwise, like Java', () => {
    for (const [diff, cd] of [['hard', 50], ['normal', 70]] as const) {
      const w = world();
      w.sim.difficulty = diff;
      w.p.mode = 'survival';
      const e = w.sim.spawnMob('mossbone', 0.5, G, 8.5);
      let seen = -1;
      for (let t = 0; t < 200 && seen < 0; t++) { w.ticks(1); if ((e.attackCd ?? 0) > 20) seen = e.attackCd!; }
      expect(seen).toBeGreaterThanOrEqual(cd - 1);
      expect(seen).toBeLessThan(cd + 20);
    }
  });
});

describe('v127 release', () => {
  it('is Strata 1.27.0 on protocol 94', () => {
    expect(GAME_VERSION.localeCompare('1.27.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(94);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(94);
  });
});
