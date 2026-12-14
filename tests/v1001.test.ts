import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, MF } from '../src/core/sim/WorldSim';
import { B, SB, TB, makeBlock, blockId } from '../src/core/blocks';
import { I } from '../src/core/items';
import { MOBS } from '../src/core/sim/mobs';
import { END_X } from '../src/core/dimension';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';
import { fallDamage } from '../src/core/sim/fall';

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(seed = 101) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0; sim.settings.dayCycle = false; sim.time = 18000;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5, mode: 'survival' | 'creative' = 'creative'): P => { const p = newPlayer(id, id, mode, { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const items = () => [...sim.entities.values()].filter((e) => e.kind === 'item').map((e) => e.item!.id);
  return { sim, add, ticks, events, store, blocks, items };
}

describe('fall damage numbers', () => {
  it('takes one point per block past the third', () => {
    expect(fallDamage('hollowed', 3, 0)).toBe(0);
    expect(fallDamage('hollowed', 4, 0)).toBe(1);
    expect(fallDamage('hollowed', 23, 0)).toBe(20);
    expect(fallDamage('voidstalker', 43, 0)).toBe(40);
  });

  it('spares chickens, cats, iron golems, magma cubes and anything that flies', () => {
    for (const t of ['fernhen', 'hearthpaw', 'ironward', 'emberslime', 'wailer', 'flarewisp', 'nightwing'] as const) expect(fallDamage(t, 60, 0), t).toBe(0);
  });

  it('halves the fall for horses and softens it on hay and honey', () => {
    expect(fallDamage('windmane', 10, 0)).toBe(2);
    expect(fallDamage('hollowed', 23, B.HAY_BLOCK)).toBe(4);
    expect(fallDamage('hollowed', 23, B.HONEY_BLOCK)).toBe(4);
    expect(fallDamage('hollowed', 23, B.SLIME_BLOCK)).toBe(0);
  });
});

describe('mobs falling', () => {
  it('kills a zombie that drops 24 blocks and leaves one that drops 3 unharmed', () => {
    const w = world(); w.add('ann', 6.5, 6.5);
    const far = w.sim.spawnMob('hollowed', 0.5, G + 1 + 24, 0.5), near = w.sim.spawnMob('hollowed', 10.5, G + 1 + 3, 0.5);
    w.ticks(80);
    expect(w.sim.entities.has(far.id)).toBe(false);
    expect(w.sim.entities.has(near.id)).toBe(true);
    expect(near.health).toBe(MOBS.hollowed.health);
  });

  it('hurts an enderman by the height it fell and kills it from 43 blocks', () => {
    const w = world(); w.add('ann', 6.5, 6.5);
    const a = w.sim.spawnMob('voidstalker', 0.5, G + 1 + 20, 0.5), b = w.sim.spawnMob('voidstalker', 12.5, G + 1 + 44, 0.5);
    w.ticks(100);
    expect(a.health).toBe(40 - 17);
    expect(w.sim.entities.has(b.id)).toBe(false);
  });

  it('does not hurt a chicken, or a mob that lands in water', () => {
    const w = world(); w.add('ann', 6.5, 6.5);
    for (let y = G + 1; y <= G + 3; y++) w.sim.setBlock(10, y, 0, B.WATER);
    const hen = w.sim.spawnMob('fernhen', 0.5, G + 1 + 30, 0.5), wet = w.sim.spawnMob('hollowed', 10.5, G + 1 + 30, 0.5);
    w.ticks(160);
    expect(hen.health).toBe(MOBS.fernhen.health);
    expect(w.sim.entities.has(wet.id)).toBe(true);
    expect(wet.health).toBe(MOBS.hollowed.health);
  });

  it('still drops its ordinary loot when the fall kills it, but no experience and no rare drops', () => {
    const w = world(); w.add('ann', 6.5, 6.5);
    for (let i = 0; i < 6; i++) w.sim.spawnMob('mudsnout', 0.5 + i * 2, G + 1 + 30, 0.5);
    w.ticks(120);
    expect(w.items().filter((id) => id === I.RAW_PORK).length).toBeGreaterThanOrEqual(6);
    expect(w.events.some((e) => e.e === 'particles' && (e as { k: string }).k === 'xp')).toBe(false);
    for (let i = 0; i < 60; i++) w.sim.spawnMob('hollowed', -40 + i, G + 1 + 30, 8.5);
    w.ticks(120);
    expect(w.items().includes(I.IRON_INGOT)).toBe(false);
    expect(w.items().includes(I.ROTTEN_FLESH)).toBe(true);
  });
});

describe('endermen and endermites', () => {
  it('sends an enderman after an endermite it can see within 64 blocks, and kills it', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    const man = w.sim.spawnMob('voidstalker', 0.5, G + 1, 0.5), mite = w.sim.spawnMob('voidmite', 30.5, G + 1, 0.5);
    mite.persistent = true;
    let nearest = 99;
    for (let i = 0; i < 60 && w.sim.entities.has(mite.id); i++) { w.ticks(10); nearest = Math.min(nearest, Math.hypot(man.x - mite.x, man.z - mite.z)); }
    expect(nearest).toBeLessThan(2.5);
    expect(w.sim.entities.has(mite.id)).toBe(false);
  });

  it('ignores an endermite behind a wall or more than 64 blocks away', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    for (let y = G + 1; y <= G + 6; y++) for (let z = -6; z <= 6; z++) w.sim.setBlock(10, y, z, B.STONE);
    for (const [x, z] of [[19, 0], [21, 0], [20, -1], [20, 1]]) { w.sim.setBlock(x, G + 1, z, B.STONE); w.sim.setBlock(x, G + 2, z, B.STONE); }
    w.sim.setBlock(20, G + 2, 0, B.STONE);
    const man = w.sim.spawnMob('voidstalker', 0.5, G + 1, 0.5), hidden = w.sim.spawnMob('voidmite', 20.5, G + 1, 0.5), far = w.sim.spawnMob('voidmite', -85.5, G + 1, 0.5);
    hidden.persistent = true; far.persistent = true;
    w.ticks(60);
    expect(man.foe).toBeUndefined();
  });

  it('spawns the endermite where the pearl was thrown from, not where it lands', () => {
    const w = world(); const a = w.add('ann', 0.5, 0.5, 'survival');
    w.sim.settings.mobSpawning = true;
    (w.sim as unknown as { rng: { chance: (p: number) => boolean } }).rng.chance = () => true;
    w.sim.spawnEndermite(a, 0.5, G + 1, 0.5);
    const mite = [...w.sim.entities.values()].find((e) => e.type === 'voidmite')!;
    expect([Math.floor(mite.x), Math.floor(mite.z)]).toEqual([0, 0]);
  });

  it('keeps a name-tagged endermite past two minutes', () => {
    const w = world(); w.add('ann', 6.5, 6.5);
    const plain = w.sim.spawnMob('voidmite', 0.5, G + 1, 0.5), named = w.sim.spawnMob('voidmite', 3.5, G + 1, 0.5);
    named.persistent = true; named.cname = 'Bait';
    w.ticks(2500);
    expect(w.sim.entities.has(plain.id)).toBe(false);
    expect(w.sim.entities.has(named.id)).toBe(true);
  });

  it('spawns endermen in the End on any solid floor, including a lower deck', () => {
    const w = world(); w.add('ann', END_X + 60.5, 0.5);
    w.sim.difficulty = 'normal';
    const cx = Math.floor(END_X / 16), ys = new Set<number>();
    for (let x = cx * 16; x < cx * 16 + 16; x++) for (let z = 0; z < 16; z++) w.sim.setBlock(x, G + 20, z, B.COBBLESTONE);
    w.ticks(3);
    (w.sim as unknown as { info: { blockLight: () => number } }).info.blockLight = () => 0;
    const spawn = (w.sim as unknown as { spawnEnd(h: boolean, cx: number, cz: number): number }).spawnEnd.bind(w.sim);
    let n = 0;
    for (let i = 0; i < 400; i++) n += spawn(true, cx, 0);
    for (const e of w.sim.entities.values()) if (e.type === 'voidstalker') ys.add(Math.floor(e.y));
    expect(n).toBeGreaterThan(0);
    expect(ys.has(G + 21)).toBe(true);
    expect(ys.has(G + 1)).toBe(true);
  });

  it('works as a farm: endermen walk off a platform toward a held endermite and die from the drop', () => {
    const w = world(); w.add('ann', 6.5, 40.5);
    const H = G + 46;
    for (let x = -10; x <= 10; x++) for (let z = -10; z <= 10; z++) if (Math.max(Math.abs(x), Math.abs(z)) === 0 || Math.max(Math.abs(x), Math.abs(z)) > 2) w.sim.setBlock(x, H, z, B.COBBLESTONE);
    const mite = w.sim.spawnMob('voidmite', 0.5, H + 1, 0.5);
    mite.persistent = true;
    const men = [[8.5, 0.5], [-7.5, 3.5], [2.5, -8.5], [-6.5, -6.5]].map(([x, z]) => w.sim.spawnMob('voidstalker', x, H + 1, z));
    for (let i = 0; i < 900 && men.some((m) => w.sim.entities.has(m.id)); i++) {
      mite.x = 0.5; mite.y = H + 1; mite.z = 0.5; mite.vx = 0; mite.vy = 0; mite.vz = 0; mite.health = 8; mite.fall = 0;
      w.ticks(1);
    }
    expect(men.filter((m) => w.sim.entities.has(m.id)).length).toBe(0);
    expect(w.sim.entities.has(mite.id)).toBe(true);
    expect(w.items().every((id) => id === I.ENDER_PEARL)).toBe(true);
  });

  it('does not teleport away when another creature bites it, only when the world hurts it', () => {
    const w = world(); w.add('ann', 6.5, 40.5);
    const man = w.sim.spawnMob('voidstalker', 0.5, G + 1, 0.5), mite = w.sim.spawnMob('voidmite', 1.6, G + 1, 0.5);
    mite.persistent = true;
    for (let i = 0; i < 200; i++) { mite.health = 8; w.ticks(1); }
    expect(man.health).toBeLessThan(40);
    expect(w.events.filter((e) => e.e === 'sound' && (e as { s: string }).s === 'enderman.teleport').length).toBe(0);
  });

  it('lets endermen spawn in warped forests', () => {
    expect(MOBS.voidstalker.nether?.warped_forest).toEqual({ weight: 1, min: 4, max: 4 });
  });
});

describe('turtle eggs, checked against the wiki', () => {
  const egg = (w: ReturnType<typeof world>, x: number, z: number, n = 0) => { w.sim.setBlock(x, G, z, B.SAND); w.sim.setBlock(x, G + 1, z, makeBlock(TB.TURTLE_EGG, n)); };
  const isEgg = (w: ReturnType<typeof world>, x: number, z: number) => blockId(w.store.getBlock(x, G + 1, z)) === TB.TURTLE_EGG;

  it('is only sought from 23 blocks away or less', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    egg(w, 23, 0); egg(w, -24, 40);
    const a = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5), b = w.sim.spawnMob('hollowed', 0.5, G + 1, 40.5);
    w.ticks(45);
    expect(a.egg).toEqual([23, G + 1, 0]);
    expect(b.egg).toBeUndefined();
  });

  it('is ignored when it does not have two blocks of air above it', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    egg(w, 8, 0);
    w.sim.setBlock(8, G + 3, 0, B.STONE);
    const z = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5);
    w.ticks(90);
    expect(z.egg).toBeUndefined();
    w.sim.setBlock(8, G + 3, 0, 0);
    let seen = false;
    for (let i = 0; i < 12 && !seen; i++) { w.ticks(10); seen = !!z.egg && z.egg[0] === 8 && z.egg[2] === 0; }
    expect(seen).toBe(true);
  });

  it('is not sought by piglins, skeletons or endermen', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    egg(w, 8, 0);
    const mobs = (['piglin', 'rattlebone', 'voidstalker'] as const).map((t, i) => w.sim.spawnMob(t, 0.5, G + 1, 2.5 + i * 2));
    w.ticks(120);
    for (const m of mobs) expect(m.egg, m.type as string).toBeUndefined();
  });

  it('can be trampled by accident by any creature standing on it, but never by a turtle', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    egg(w, 3, 0); egg(w, 9, 0);
    for (const cx of [3, 9]) for (const [x, z] of [[cx - 1, 0], [cx + 1, 0], [cx, -1], [cx, 1]]) { w.sim.setBlock(x, G + 1, z, B.GLASS); w.sim.setBlock(x, G + 2, z, B.GLASS); }
    const pig = w.sim.spawnMob('mudsnout', 3.5, G + 1, 0.5), turtle = w.sim.spawnMob('shellback', 9.5, G + 1, 0.5);
    pig.persistent = true; turtle.persistent = true;
    w.ticks(1500);
    expect(isEgg(w, 3, 0)).toBe(false);
    expect(isEgg(w, 9, 0)).toBe(true);
  });

  it('is safe under a sneaking player and at risk under one who walks or jumps on it', () => {
    const w = world(); const a = w.add('ann', 3.5, 0.5, 'survival');
    egg(w, 3, 0);
    for (let i = 0; i < 1500; i++) { w.sim.move(a, 3.5, G + 1, 0.5, 0, 0, MF.GROUND | MF.CROUCH); w.ticks(1); }
    expect(isEgg(w, 3, 0)).toBe(true);
    for (let i = 0; i < 1500 && isEgg(w, 3, 0); i++) { w.sim.move(a, 3.5, G + 1, 0.5, 0, 0, MF.GROUND); w.ticks(1); }
    expect(isEgg(w, 3, 0)).toBe(false);
    egg(w, 3, 0, 3);
    let left = 4;
    for (let i = 0; i < 40 && isEgg(w, 3, 0); i++) { w.sim.move(a, 3.5, G + 2.2, 0.5, 0, 0, 0); w.ticks(1); w.sim.move(a, 3.5, G + 1, 0.5, 0, 0, MF.GROUND | MF.CROUCH); w.ticks(1); }
    left = isEgg(w, 3, 0) ? (w.store.getBlock(3, G + 1, 0) >> 8 & 3) + 1 : 0;
    expect(left).toBeLessThan(4);
  });

  it('hatches on red sand as well as sand', () => {
    const w = world(); w.add('ann', 6.5, 30.5);
    expect(w.sim.eggGround(B.SAND)).toBe(true);
    expect(w.sim.eggGround(SB.RED_SAND)).toBe(true);
    expect(w.sim.eggGround(B.DIRT)).toBe(false);
  });
});

describe('v100.1 release', () => {
  it('is version 1.0.1 on the same protocol', () => {
    expect(GAME_VERSION.localeCompare('1.0.1', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(86);
  });

  it('charges new Supporters through the five dollar Stripe price', () => {
    const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    expect(cfg).toContain('"STRIPE_PRICE_ID": "price_1UlEKtAARygIHEjF8aevLxkq"');
    expect(cfg).not.toContain('price_1Ug8PCAARygIHEjFEpARKYs8');
    expect(/sk_(live|test)_|whsec_/.test(cfg)).toBe(false);
  });
});
