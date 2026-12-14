import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 120000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, posKey } from '../src/core/sim/WorldSim';
import { B, makeBlock, trialState, TRIAL_ACTIVE, TRIAL_OMINOUS, VAULT_OMINOUS, HEAVY_CORE, blockBoxes, getBlock } from '../src/core/blocks';
import { I } from '../src/core/items';
import { RECIPES } from '../src/core/crafting';
import { Rng } from '../src/core/rng';
import { ominousVaultLoot, trialReward } from '../src/core/worldgen/structures';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';

const G = 64;
type BE = { type: string; st?: string; om?: boolean; det?: string[]; mobs?: number[]; made?: number; cd?: number };

function world(seed = 1240) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 18000;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival') => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; p.health = 20; return p; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const cage = (mob = 'hollowed') => { store.setBlock(0, G + 1, 0, B.TRIAL_SPAWNER); sim.addGeneratedChest(0, G + 1, 0, [], 'trial', mob); return sim.blockEntities.get(posKey(0, G + 1, 0)) as unknown as BE; };
  const slay = (be: BE, by: string) => { for (const id of be.mobs ?? []) { const m = sim.entities.get(id); if (m && m.health > 0) sim.hurtMob(m, 999, by, 0, 0); } };
  const drops = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const REWARDS = new Set<number>([I.TRIAL_KEY, I.COOKED_PORK, I.BREAD, I.BAKED_POTATO, I.POTION]);
  const anyDrops = () => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item && REWARDS.has(e.item.id)).length;
  return { sim, store, add, ticks, events, cage, slay, drops, anyDrops };
}

describe('trial spawners, from Java', () => {
  it('one survival player in sight wakes it; it spawns 3 at a time, 6 in all, then ejects one reward and cools down for 30 minutes', () => {
    const w = world();
    const p = w.add('a', 6.5, 0.5);
    const be = w.cage();
    let most = 0, made = 0;
    w.ticks(400, () => { const alive = (be.mobs ?? []).filter((id) => (w.sim.entities.get(id)?.health ?? 0) > 0).length; most = Math.max(most, alive); made = Math.max(made, be.made ?? 0); if (alive >= 3 || (be.made ?? 0) >= 6) w.slay(be, p.id); });
    expect(most).toBe(3);
    expect(made).toBe(6);
    w.ticks(200);
    expect(w.anyDrops()).toBe(1);
    expect(be.st).toBe('cool');
    const cd = be.cd!;
    expect(cd - w.sim.tickCount).toBeGreaterThan(35000);
    w.ticks(200);
    expect(be.st).toBe('cool');
  });

  it('a second player raises the total to 8 and earns a second reward', () => {
    const w = world();
    const a = w.add('a', 6.5, 0.5);
    w.add('b', -6.5, 0.5);
    const be = w.cage();
    let made = 0;
    w.ticks(800, () => { made = Math.max(made, be.made ?? 0); w.slay(be, a.id); });
    expect(made).toBe(8);
    w.ticks(200);
    expect(w.anyDrops()).toBe(2);
  });

  it('creative players and players behind a wall do not wake it', () => {
    const w = world();
    w.add('c', 6.5, 0.5, 'creative');
    const be = w.cage();
    w.ticks(100);
    expect(be.st ?? 'wait').toBe('wait');
    const w2 = world();
    w2.add('d', 6.5, 0.5);
    for (let z = -3; z <= 3; z++) for (let y = G + 1; y <= G + 4; y++) w2.store.setBlock(3, y, z, B.STONE);
    const be2 = w2.cage();
    w2.ticks(100);
    expect(be2.st ?? 'wait').toBe('wait');
  });

  it('Bad Omen turns into Trial Omen and makes the spawner ominous, with more mobs and ominous rewards', () => {
    const w = world();
    const p = w.add('a', 6.5, 0.5);
    p.omenT = 1000; p.omenLvl = 2;
    const be = w.cage('duskweaver');
    w.ticks(30);
    expect(be.om).toBe(true);
    expect(p.omenT ?? 0).toBe(0);
    expect(p.trialOmenT).toBeGreaterThan(35000);
    expect(trialState(w.sim.get(0, G + 1, 0))).toBeGreaterThanOrEqual(TRIAL_OMINOUS);
    let made = 0;
    w.ticks(1200, () => { made = Math.max(made, be.made ?? 0); w.slay(be, p.id); });
    expect(made).toBe(12);
    w.ticks(200);
    expect(w.drops(I.TRIAL_KEY)).toBe(0);
  });

  it('shows the active state on the block while a trial runs', () => {
    const w = world();
    w.add('a', 6.5, 0.5);
    w.cage();
    w.ticks(60);
    expect(trialState(w.sim.get(0, G + 1, 0))).toBe(TRIAL_ACTIVE);
  });
});

describe('ominous vaults, keys and the heavy core', () => {
  it('about a third of newly generated vaults are ominous and need an Ominous Trial Key', () => {
    const w = world();
    let om = 0;
    for (let i = 0; i < 90; i++) { w.store.setBlock(i * 3, G + 1, 20, makeBlock(B.VAULT, 0)); w.sim.addGeneratedChest(i * 3, G + 1, 20, [], 'vault'); if ((w.sim.blockEntities.get(posKey(i * 3, G + 1, 20)) as unknown as BE).om) om++; }
    expect(om).toBeGreaterThan(18);
    expect(om).toBeLessThan(45);
    let x = 0;
    while (!(w.sim.blockEntities.get(posKey(x, G + 1, 20)) as unknown as BE).om) x += 3;
    const p = w.add('a', x + 0.5, 22.5);
    w.ticks(12);
    expect(trialState(w.sim.get(x, G + 1, 20)) & VAULT_OMINOUS).toBe(VAULT_OMINOUS);
    p.inv.slots[p.inv.selected] = { id: I.TRIAL_KEY, count: 1 };
    w.sim.openVault(p, x, G + 1, 20);
    expect(p.inv.slots[p.inv.selected]?.id).toBe(I.TRIAL_KEY);
    p.inv.slots[p.inv.selected] = { id: I.OMINOUS_TRIAL_KEY, count: 1 };
    w.sim.openVault(p, x, G + 1, 20);
    expect(p.inv.slots[p.inv.selected]).toBeNull();
  });

  it('ominous vault loot always has a unique prize, which is sometimes a heavy core', () => {
    const r = new Rng(5);
    let cores = 0;
    for (let i = 0; i < 1000; i++) { const l = ominousVaultLoot(r); expect(l.length).toBeGreaterThanOrEqual(3); if (l.some((s) => s.id === HEAVY_CORE)) cores++; }
    expect(cores).toBeGreaterThan(50);
    expect(cores).toBeLessThan(160);
    expect(trialReward(r, 'key', true).id).toBe(I.OMINOUS_TRIAL_KEY);
    expect(trialReward(r, 'key', false).id).toBe(I.TRIAL_KEY);
  });

  it('a heavy core is a small block and makes a mace with a breeze rod', () => {
    expect(blockBoxes(makeBlock(HEAVY_CORE, 0))).toEqual([[0.25, 0, 0.25, 0.75, 0.5, 0.75]]);
    expect(getBlock(makeBlock(HEAVY_CORE, 0)).key).toBe('heavy_core');
    expect(RECIPES.some((r) => r.result === I.MACE && JSON.stringify(r).includes(String(HEAVY_CORE)) && JSON.stringify(r).includes(String(I.BREEZE_ROD)))).toBe(true);
    expect(RECIPES.some((r) => r.result === I.MACE && JSON.stringify(r).includes(String(B.IRON_BLOCK)))).toBe(true);
  });
});

describe('v124 release', () => {
  it('is Gauntlet, version 1.24.0', () => {
    expect(GAME_VERSION.localeCompare('1.24.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(93);
  });
});
