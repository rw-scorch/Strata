import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GEN_LEVEL, DUSK_LEVEL, FLORA_LEVEL } from '../src/core/worldgen/genLevel';
import { hutChunk, denChunk } from '../src/core/worldgen/dusk';
import { WorldSim, WorldStore, newPlayer, entExtra, nightBits, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MOBS, MOB_BY_CODE, NIGHT_TYPES, HOSTILE_TYPES, MobType } from '../src/core/sim/mobs';
import { slimeChunk, nightVariant, instrumentFor, daylightSignal, SWELL_MAX, NB_CHARGED, NB_BARE, pickBrew } from '../src/core/sim/night';
import { bedId, B, CB, DB, NB, BLOCKS, blockId, blockMeta, makeBlock, INFESTED, isInfested, NOTE_POWERED, JUKEBOX_DISC } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { DISCS, DISC_COUNT, arrange } from '../src/core/discs';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { NIGHT_ENTITY_FILES } from '../src/resources/ResourcePackImporter';
import { nightParts } from '../src/rendering/nightParts';
import { VANILLA } from '../src/rendering/VanillaModels';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { RECIPES } from '../src/core/crafting';

type P = ReturnType<typeof newPlayer>;
const OPTS: Record<string, object> = { classic: {}, truescale: { realistic: true }, continuum: { continuum: true } };
const fnv = (a: ArrayLike<number>, h: number) => {
  for (let i = 0; i < a.length; i++) { h ^= a[i] & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 8) & 0xff; h = Math.imul(h, 16777619); h ^= (a[i] >>> 16) & 0xff; h = Math.imul(h, 16777619); }
  return h >>> 0;
};

function night(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(75, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y < 63 && y > 0 ? B.STONE : y === 63 ? B.GRASS : y === 0 ? B.BEDROCK : 0),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: () => true,
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 75, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: 64, z: 0.5 } });
  sim.settings.tpDelay = 0;
  sim.settings.mobSpawning = false;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, op = false): P => { const p = newPlayer(id, id, 'survival', { x, y: 64, z }); p.op = op; sim.addPlayer(p); p.x = x; p.y = 64; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  return { sim, store, add, hold, ticks, run, priv, items, events, get: (x: number, y: number, z: number) => store.getBlock(x, y, z), set: (x: number, y: number, z: number, v: number) => store.setBlock(x, y, z, v) };
}

describe('v75 version', () => {
  it('bumps the game, protocol and generation level for the night', () => {
    expect(GAME_VERSION.localeCompare('0.75.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(62);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(62);
    expect(DUSK_LEVEL).toBe(31);
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(DUSK_LEVEL);
    expect(FLORA_LEVEL).toBe(30);
  });
});

describe('v75 worldgen', { timeout: 120000 }, () => {
  it('keeps chunks explored at level 30 exactly as v74 made them', () => {
    const want: Record<string, number> = { classic: 2807880626, truescale: 3402050397, continuum: 1784722388 };
    const pts: [number, number][] = [[52, 16], [-13, 50], [155, -110], [163, 172], [0, 0], [40, 40], [22, -74], [70, 2], [-14, 2], [18, -18], [34, -30], [-60, 90], [120, 30], [-200, -40], [7, 130]];
    for (const kind of Object.keys(OPTS)) {
      const g = new WorldGenerator(4242, null, OPTS[kind]);
      let h = 2166136261;
      for (const [cx, cz] of pts) { const c = g.generate(cx, cz, 30); h = fnv(c.blocks as ArrayLike<number>, h); h = fnv(Array.from(JSON.stringify(c.entities ?? [])).map((ch) => ch.charCodeAt(0)), h); }
      expect(h, kind).toBe(want[kind]);
    }
  });

  it('builds witch huts with a witch and a respawn marker in fresh swamp chunks', () => {
    const g = new WorldGenerator(4242, null);
    const c = g.generate(-15, -33, GEN_LEVEL);
    expect(c.entities.filter((e) => e.type === 'hut').length).toBe(1);
    expect(c.entities.filter((e) => e.type === 'mob' && e.mob === 'mirehag').length).toBe(1);
    const bl = c.blocks as ArrayLike<number>;
    let planks = 0, cauldron = 0, bench = 0;
    for (let i = 0; i < bl.length; i++) { const id = blockId(bl[i]); if (id === B.SPRUCE_PLANKS) planks++; if (id === B.CAULDRON) cauldron++; if (id === B.WORKBENCH) bench++; }
    expect(planks).toBeGreaterThan(80);
    expect(cauldron).toBe(1);
    expect(bench).toBe(1);
    const old = g.generate(-15, -33, 30);
    expect(old.entities.some((e) => e.type === 'hut')).toBe(false);
  });

  it('digs webbed cave spider dens with a spawner and loot, and seeds infested stone in the mountains', () => {
    const g = new WorldGenerator(4242, null);
    const c = g.generate(-60, -45, GEN_LEVEL);
    expect(c.entities.some((e) => e.type === 'spawner' && e.mob === 'venomweaver')).toBe(true);
    const chest = c.entities.find((e) => e.type === 'chest');
    expect(chest?.items.some((s) => s?.id === I.STRING)).toBe(true);
    const bl = c.blocks as ArrayLike<number>;
    let webs = 0;
    for (let i = 0; i < bl.length; i++) if (blockId(bl[i]) === NB.COBWEB) webs++;
    expect(webs).toBeGreaterThan(10);
    let inf = 0, mount = 0;
    for (let cx = -40; cx < 40 && mount < 20; cx += 3) for (let cz = -40; cz < 40 && mount < 20; cz += 3) {
      const b = g.biomeAt(cx * 16 + 8, cz * 16 + 8).id;
      if (b !== 'mountains' && b !== 'snowy_mountains') continue;
      mount++;
      const a = g.generate(cx, cz, GEN_LEVEL).blocks as ArrayLike<number>;
      for (let i = 0; i < a.length; i++) if (blockId(a[i]) === DB.INFESTED_STONE) inf++;
      const o = g.generate(cx, cz, 30).blocks as ArrayLike<number>;
      for (let i = 0; i < o.length; i++) expect(isInfested(blockId(o[i]))).toBe(false);
    }
    expect(inf).toBeGreaterThan(100);
  });

  it('spreads huts, dens and slime chunks thinly and deterministically', () => {
    let huts = 0, dens = 0, slimes = 0;
    for (let cx = -50; cx < 50; cx++) for (let cz = -50; cz < 50; cz++) { if (hutChunk(1, cx, cz)) huts++; if (denChunk(1, cx, cz)) dens++; if (slimeChunk(1, cx, cz)) slimes++; }
    expect(huts).toBeGreaterThan(100); expect(huts).toBeLessThan(400);
    expect(dens).toBeGreaterThan(80); expect(dens).toBeLessThan(260);
    expect(slimes / 10000).toBeGreaterThan(0.08); expect(slimes / 10000).toBeLessThan(0.12);
    expect(slimeChunk(9, 3, -4)).toBe(slimeChunk(9, 3, -4));
  });
});

describe('v75 mob roster', { timeout: 60000 }, () => {
  it('adds ten night mobs with unique codes and Minecraft display names', () => {
    const names: Record<string, string> = { fusecreep: 'Creeper', bogslime: 'Slime', mirehag: 'Witch', dunehusk: 'Husk', frostbone: 'Stray', tidewretch: 'Drowned', mossbone: 'Bogged', venomweaver: 'Cave Spider', stonemite: 'Silverfish', nightwing: 'Phantom' };
    for (const [t, n] of Object.entries(names)) { expect(MOBS[t as MobType].name).toBe(n); expect(NIGHT_TYPES.has(t as MobType)).toBe(true); expect(MOBS[t as MobType].hostile).toBe(true); }
    const codes = Object.values(MOBS).map((d) => d.code);
    expect(new Set(codes).size).toBe(codes.length);
    MOB_BY_CODE.forEach((d, i) => expect(d.code).toBe(i));
    expect(HOSTILE_TYPES).toContain('fusecreep');
    expect(HOSTILE_TYPES).toContain('mirehag');
  });

  it('keeps summoning operator-only and knows the Minecraft names', () => {
    const { add, run, sim } = night();
    const guest = add('guest', 0.5, 0.5), op = add('op', 2.5, 0.5, true);
    sim.settings.cheats = false;
    expect(run(guest, '/summon creeper')).not.toMatch(/Summoned/);
    for (const n of ['creeper', 'slime', 'witch', 'husk', 'stray', 'drowned', 'bogged', 'cave_spider', 'silverfish', 'phantom']) expect(run(op, `/summon ${n}`), n).toMatch(/Summoned/);
  });

  it('swaps zombies and skeletons for their biome cousins', () => {
    expect(nightVariant('hollowed', 'desert', 0.1)).toBe('dunehusk');
    expect(nightVariant('hollowed', 'desert', 0.9)).toBe('hollowed');
    expect(nightVariant('rattlebone', 'snowy_tundra', 0.1)).toBe('frostbone');
    expect(nightVariant('rattlebone', 'swamp', 0.1)).toBe('mossbone');
    expect(nightVariant('rattlebone', 'plains', 0.1)).toBe('rattlebone');
  });
});

describe('v75 creepers', { timeout: 60000 }, () => {
  it('creeps up, swells, explodes, hurts the player and blows a hole', () => {
    const { sim, add, ticks, get, events } = night();
    const p = add('a', 0.5, 0.5);
    const c = sim.spawnMob('fusecreep', 2.5, 64, 0.5);
    let swollen = 0;
    for (let i = 0; i < 80 && sim.entities.has(c.id); i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; swollen = Math.max(swollen, c.swell ?? 0); }
    expect(swollen).toBeGreaterThan(SWELL_MAX / 2);
    expect(sim.entities.has(c.id)).toBe(false);
    expect(p.health).toBeLessThan(20);
    expect(events.some((e) => e.e === 'boom')).toBe(true);
    let holes = 0;
    for (let x = -2; x <= 4; x++) for (let z = -3; z <= 3; z++) if (get(x, 63, z) === 0) holes++;
    expect(holes).toBeGreaterThan(3);
  });

  it('backs off from cats and lets the fuse cool', () => {
    const { sim, add, ticks } = night();
    const p = add('a', 0.5, 0.5);
    const c = sim.spawnMob('fusecreep', 2.5, 64, 0.5);
    const cat = sim.spawnMob('hearthpaw', 3.5, 64, 0.5);
    let scared = false;
    for (let i = 0; i < 60; i++) { cat.x = c.x + 1; cat.z = c.z; ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; scared ||= !!c.scared; }
    expect(sim.entities.has(c.id)).toBe(true);
    expect(scared).toBe(true);
  });

  it('lights with flint and steel, charges in lightning and drops a disc to a skeleton arrow', () => {
    const { sim, add, hold, ticks, priv, items } = night();
    const p = add('a', 20.5, 20.5);
    p.mode = 'creative';
    const c = sim.spawnMob('fusecreep', 0.5, 64, 0.5);
    hold(p, I.FLINT_AND_STEEL);
    p.x = 1.5; p.z = 0.5;
    expect(sim.useEntity(p, c.id)).toBe(true);
    expect(c.lit).toBe(true);
    ticks(SWELL_MAX + 5);
    expect(sim.entities.has(c.id)).toBe(false);
    const d = sim.spawnMob('fusecreep', 0.5, 64, 6.5);
    priv.chargeCreepers(0.5, 64, 7);
    expect(d.charged).toBe(true);
    expect(nightBits(d) & NB_CHARGED).toBeTruthy();
    const sk = sim.spawnMob('rattlebone', 0.5, 64, 14.5);
    d.health = 1;
    const arrow = { id: 9999, kind: 'arrow', type: 'arrow', x: 0.5, y: 65, z: 8, vx: 0, vy: 0, vz: -30, hw: 0.1, h: 0.1, onGround: false, hitH: false, hitCeil: false, yaw: 0, health: 1, maxHealth: 1, hurt: 0, age: 0, fire: 0, flags: 0, shooter: sk.id, dmg: 4 } as unknown as Entity;
    sim.entities.set(arrow.id, arrow);
    sk.health = 0; sim.entities.delete(sk.id); sim.entities.set(sk.id, { ...sk, health: 20 });
    ticks(3);
    expect(sim.entities.has(d.id)).toBe(false);
    let discs = 0;
    for (let i = 0; i < DISC_COUNT; i++) discs += items(I.DISC_BASE + i);
    expect(discs).toBe(1);
  });
});

describe('v75 slimes', { timeout: 60000 }, () => {
  it('splits big slimes into smaller ones and only the smallest drop slimeballs', () => {
    const { sim, add, items } = night();
    const p = add('a', 10.5, 10.5);
    const s = sim.spawnMob('bogslime', 0.5, 64, 0.5, 4);
    expect(s.health).toBe(16);
    sim.hurtMob(s, 40, p.id, 0, 0);
    const kids = [...sim.entities.values()].filter((e) => e.type === 'bogslime');
    expect(kids.length).toBeGreaterThanOrEqual(2);
    expect(kids.every((e) => e.size === 2)).toBe(true);
    expect(items(I.SLIME_BALL)).toBe(0);
    let balls = 0;
    for (let i = 0; i < 20; i++) { const t = sim.spawnMob('bogslime', 0.5, 64, 0.5, 1); sim.hurtMob(t, 10, p.id, 0, 0); }
    balls = items(I.SLIME_BALL);
    expect(balls).toBeGreaterThan(3);
  });

  it('only bites once it is bigger than the smallest size', () => {
    const { sim, add, ticks } = night();
    const p = add('a', 0.5, 0.5);
    sim.spawnMob('bogslime', 0.5, 64, 0.5, 1);
    for (let i = 0; i < 60; i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
    expect(p.health).toBe(20);
  });
});

describe('v75 witches and potions', { timeout: 60000 }, () => {
  it('chooses slowness at range, poison on a healthy target and harm otherwise', () => {
    expect(pickBrew(9, false, false, 20, 0.5)).toBe('slow');
    expect(pickBrew(5, true, false, 20, 0.5)).toBe('poison');
    expect(pickBrew(5, true, true, 20, 0.5)).toBe('harm');
    expect(pickBrew(2, true, true, 6, 0.1)).toBe('weak');
  });

  it('throws splash potions that poison the player, and milk clears them', () => {
    const { sim, add, hold, ticks } = night();
    const p = add('a', 0.5, 0.5);
    const w = sim.spawnMob('mirehag', 0.5, 64, 6.5);
    for (let i = 0; i < 200 && !(p.poisonT ?? 0) && !(p.slowT ?? 0) && p.health >= 20; i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
    expect((p.poisonT ?? 0) > 0 || (p.slowT ?? 0) > 0 || p.health < 20).toBe(true);
    expect(sim.entities.has(w.id)).toBe(true);
    p.poisonT = 200; p.slowT = 200; p.weakT = 200; p.hungerT = 200; p.food = 20;
    hold(p, I.MILK_BUCKET);
    sim.setNow(sim.nowMs() + 5000);
    expect(sim.eat(p)).toBe(true);
    expect(p.poisonT).toBe(0); expect(p.slowT).toBe(0); expect(p.weakT).toBe(0); expect(p.hungerT).toBe(0);
  });

  it('sips a potion to heal when hurt', () => {
    const { sim, ticks, add } = night();
    add('far', 30.5, 30.5).mode = 'creative';
    const w = sim.spawnMob('mirehag', 0.5, 64, 0.5);
    w.health = 10;
    for (let i = 0; i < 400 && w.health <= 10; i++) ticks(1);
    expect(w.health).toBeGreaterThan(10);
  });

  it('never lets poison kill', () => {
    const { add, ticks } = night();
    const p = add('a', 0.5, 0.5);
    p.health = 3; p.poisonT = 600;
    ticks(400);
    expect(p.health).toBe(1);
    expect(p.dead).toBe(false);
  });
});

describe('v75 zombie and skeleton cousins', { timeout: 60000 }, () => {
  it('husks leave you hungry and do not burn in daylight', () => {
    const { sim, add, ticks } = night();
    sim.setTime(6000);
    const p = add('a', 0.5, 0.5);
    const h = sim.spawnMob('dunehusk', 1.6, 64, 0.5);
    for (let i = 0; i < 60 && !(p.hungerT ?? 0); i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
    expect(p.hungerT ?? 0).toBeGreaterThan(0);
    expect(h.fire).toBe(0);
    const z = sim.spawnMob('hollowed', 8.5, 64, 8.5);
    ticks(40);
    expect(z.fire > 0 || !sim.entities.has(z.id)).toBe(true);
  });

  it('cave spiders poison on normal but not on easy', () => {
    for (const [d, want] of [['normal', true], ['easy', false]] as const) {
      const { sim, add, ticks } = night(d);
      const p = add('a', 0.5, 0.5);
      sim.spawnMob('venomweaver', 1.2, 64, 0.5);
      for (let i = 0; i < 80 && !(p.poisonT ?? 0); i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
      expect((p.poisonT ?? 0) > 0, d).toBe(want);
    }
  });

  it('tips stray arrows with slowness and bogged arrows with poison', () => {
    for (const [t, key] of [['frostbone', 'slowT'], ['mossbone', 'poisonT']] as const) {
      const { sim, add, ticks } = night();
      const p = add('a', 0.5, 0.5);
      sim.spawnMob(t, 0.5, 64, 9.5);
      for (let i = 0; i < 300 && !(p[key] ?? 0); i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
      expect(p[key] ?? 0, t).toBeGreaterThan(0);
    }
  });

  it('shears the mushrooms off a bogged once', () => {
    const { sim, add, hold, items } = night();
    const p = add('a', 0.5, 0.5);
    const b = sim.spawnMob('mossbone', 1.5, 64, 0.5);
    hold(p, I.SHEARS);
    expect(sim.useEntity(p, b.id)).toBe(true);
    expect(b.bare).toBe(true);
    expect(nightBits(b) & NB_BARE).toBeTruthy();
    expect(items(B.RED_MUSHROOM) + items(B.BROWN_MUSHROOM)).toBe(2);
    expect(sim.useEntity(p, b.id)).toBe(false);
  });

  it('turns a zombie that stays underwater into a drowned', () => {
    const { sim, set, ticks, add } = night();
    add('far', 20.5, 20.5).mode = 'creative';
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 60; y <= 66; y++) set(x, y, z, y === 60 ? B.STONE : B.WATER);
    const z = sim.spawnMob('hollowed', 0.5, 61, 0.5);
    for (let i = 0; i < 700 && sim.entities.has(z.id); i++) { z.y = 61; z.vy = 0; ticks(1); }
    expect(sim.entities.has(z.id)).toBe(false);
    expect([...sim.entities.values()].some((e) => e.type === 'tidewretch')).toBe(true);
  });
});

describe('v75 silverfish', { timeout: 60000 }, () => {
  it('pops out of infested stone and calls its kin from the walls', () => {
    const { sim, add, set, get, ticks } = night();
    const p = add('a', 0.5, 0.5);
    for (let x = 3; x <= 5; x++) for (let z = 3; z <= 5; z++) set(x, 62, z, makeBlock(DB.INFESTED_STONE));
    sim.breakBlock(4, 62, 4, p);
    const fish = [...sim.entities.values()].filter((e) => e.type === 'stonemite');
    expect(fish.length).toBe(1);
    sim.hurtMob(fish[0], 1, p.id, 0, 0);
    ticks(1);
    expect([...sim.entities.values()].filter((e) => e.type === 'stonemite').length).toBeGreaterThan(1);
    let left = 0;
    for (let x = 3; x <= 5; x++) for (let z = 3; z <= 5; z++) if (isInfested(blockId(get(x, 62, z)))) left++;
    expect(left).toBeLessThan(8);
  });
});

describe('v75 phantoms', { timeout: 60000 }, () => {
  it('come for a player who has not slept in three days, and a night in bed resets the count', () => {
    const { sim, add, ticks } = night();
    sim.setTime(18000);
    const p = add('a', 0.5, 0.5);
    p.awake = 300000;
    sim.settings.mobSpawning = true;
    for (let i = 0; i < 6 && ![...sim.entities.values()].some((e) => e.type === 'nightwing'); i++) (sim as unknown as { spawnPhantoms(): void }).spawnPhantoms();
    const ph = [...sim.entities.values()].filter((e) => e.type === 'nightwing');
    expect(ph.length).toBeGreaterThan(0);
    expect(ph[0].y).toBeGreaterThan(p.y + 15);
    const q = add('b', 30.5, 30.5);
    q.awake = 1000;
    sim.settings.mobSpawning = false;
    ticks(20);
    sim.settings.mobSpawning = true;
    expect(q.awake).toBeGreaterThan(1000);
    const before = [...sim.entities.values()].filter((e) => e.type === 'nightwing').length;
    (sim as unknown as { spawnPhantoms(): void }).spawnPhantoms();
    expect([...sim.entities.values()].filter((e) => e.type === 'nightwing' && Math.hypot(e.x - q.x, e.z - q.z) < 15).length).toBe(0);
    expect(before).toBeGreaterThan(0);
    for (const e of [...sim.entities.values()]) if (e.kind === 'mob') sim.entities.delete(e.id);
    const r = add('c', -30.5, 3.5);
    r.yaw = 0; r.awake = 100000;
    r.inv.slots[r.inv.selected] = { id: bedId('red'), count: 1 };
    sim.place(r, -31, 63, 0, 0, 1, 0);
    sim.use(r, -31, 64, 0, 0, 1, 0);
    expect(r.sleep).toBeTruthy();
    expect(r.awake).toBe(0);
  });

  it('swoops down and bites', () => {
    const { sim, add, ticks } = night();
    sim.setTime(18000);
    const p = add('a', 0.5, 0.5);
    const ph = sim.spawnMob('nightwing', 0.5, 76, 0.5);
    ph.target = p.id;
    for (let i = 0; i < 600 && p.health >= 20; i++) { ticks(1); p.x = 0.5; p.y = 64; p.z = 0.5; }
    expect(p.health).toBeLessThan(20);
  });
});

describe('v75 note blocks and jukeboxes', { timeout: 60000 }, () => {
  it('tunes a note block, plays the instrument of the block below and rings once per pulse', () => {
    const { sim, add, set, get, events } = night();
    const p = add('a', 0.5, 0.5);
    set(2, 64, 2, makeBlock(DB.NOTE_BLOCK));
    set(2, 63, 2, makeBlock(B.GOLD_BLOCK));
    sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(blockMeta(get(2, 64, 2)) & 31).toBe(1);
    const n = events.filter((e) => e.e === 'sound' && e.s.startsWith('note.')).pop() as Extract<SimEvent, { e: 'sound' }>;
    expect(n.s).toBe('note.bell');
    expect(n.pitch).toBeCloseTo(Math.pow(2, -11 / 12), 5);
    for (let i = 0; i < 24; i++) sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(blockMeta(get(2, 64, 2)) & 31).toBe(0);
    const count = () => events.filter((e) => e.e === 'sound' && e.s.startsWith('note.')).length;
    const c0 = count();
    set(3, 64, 2, makeBlock(B.REDSTONE_BLOCK));
    sim.rs.blockChanged(3, 64, 2, 0, makeBlock(B.REDSTONE_BLOCK));
    expect(count()).toBe(c0 + 1);
    expect(blockMeta(get(2, 64, 2)) & NOTE_POWERED).toBeTruthy();
    sim.rs.neighborChanged(2, 64, 2);
    expect(count()).toBe(c0 + 1);
    expect(instrumentFor(makeBlock(B.SAND), (id) => BLOCKS[id]?.key ?? '')).toBe('snare');
    expect(instrumentFor(makeBlock(B.OAK_PLANKS), (id) => BLOCKS[id]?.key ?? '')).toBe('bass');
    expect(instrumentFor(makeBlock(B.DIRT), (id) => BLOCKS[id]?.key ?? '')).toBe('harp');
  });

  it('plays a disc in a jukebox, gives it back, and drops it when broken', () => {
    const { sim, add, hold, set, get, events, items } = night();
    const p = add('a', 0.5, 0.5);
    set(2, 64, 2, makeBlock(DB.JUKEBOX));
    hold(p, I.DISC_BASE + 3);
    expect(sim.use(p, 2, 64, 2, 0, 1, 0)).toBe(true);
    expect(p.inv.slots[p.inv.selected]).toBeNull();
    expect(blockMeta(get(2, 64, 2)) & JUKEBOX_DISC).toBeTruthy();
    expect(events.some((e) => e.e === 'sound' && e.s === 'disc.3')).toBe(true);
    expect((sim.rs as unknown as { analogAt(x: number, y: number, z: number): number }).analogAt(2, 64, 2)).toBe(4);
    sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(items(I.DISC_BASE + 3)).toBe(1);
    expect(events.some((e) => e.e === 'sound' && e.s === 'disc.stop')).toBe(true);
    for (const e of [...sim.entities.values()]) if (e.kind === 'item') sim.entities.delete(e.id);
    hold(p, I.DISC_BASE + 5);
    sim.use(p, 2, 64, 2, 0, 1, 0);
    sim.breakBlock(2, 64, 2, p);
    expect(items(I.DISC_BASE + 5)).toBe(1);
    expect(items(DB.JUKEBOX)).toBe(1);
  });

  it('writes eight original discs that each last about a minute or more', () => {
    expect(DISCS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(DISCS.map((d) => d.title)).size).toBe(DISCS.length);
    for (const d of DISCS) { const a = arrange(d); expect(a.length, d.title).toBeGreaterThan(50); expect(a.notes.length).toBeGreaterThan(100); }
  });
});

describe('v75 redstone blocks', { timeout: 60000 }, () => {
  it('powers a target from an arrow, stronger near the bullseye, then lets go', () => {
    const { sim, ticks, set } = night();
    set(0, 64, 0, makeBlock(DB.TARGET));
    sim.hitTargetBlock(0, 64, 0, 0.5, 64.5, 1, true);
    const centre = blockMeta(sim.get(0, 64, 0)) & 15;
    expect(centre).toBe(15);
    expect(sim.rs.blockSignal(0, 64, 0, 0)).toBe(15);
    ticks(25);
    expect(blockMeta(sim.get(0, 64, 0)) & 15).toBe(0);
    sim.hitTargetBlock(0, 64, 0, 0.95, 64.95, 1, false);
    expect(blockMeta(sim.get(0, 64, 0)) & 15).toBeLessThan(5);
  });

  it('signals from a trapped chest while it is open', () => {
    const { sim, add, set } = night();
    const p = add('a', 0.5, 0.5);
    set(2, 64, 2, makeBlock(DB.TRAPPED_CHEST));
    expect(sim.rs.blockSignal(2, 64, 2, 0)).toBe(0);
    sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(p.screen.type).toBe('chest');
    expect(sim.rs.blockSignal(2, 64, 2, 0)).toBe(1);
    sim.closeScreen(p);
    expect(sim.rs.blockSignal(2, 64, 2, 0)).toBe(0);
  });

  it('reads daylight and flips to a night sensor', () => {
    expect(daylightSignal(6000, 15, false)).toBe(15);
    expect(daylightSignal(18000, 15, false)).toBe(0);
    expect(daylightSignal(18000, 15, true)).toBe(11);
    expect(daylightSignal(6000, 0, false)).toBe(0);
    const { sim, add, set, get } = night();
    const p = add('a', 0.5, 0.5);
    set(2, 64, 2, makeBlock(DB.DAYLIGHT_DETECTOR));
    sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(blockId(get(2, 64, 2))).toBe(DB.DAYLIGHT_INVERTED);
    sim.use(p, 2, 64, 2, 0, 1, 0);
    expect(blockId(get(2, 64, 2))).toBe(DB.DAYLIGHT_DETECTOR);
  });
});

describe('v75 blocks, items and textures', { timeout: 60000 }, () => {
  it('defines the new blocks with crafting recipes', () => {
    for (const [id] of INFESTED) expect(BLOCKS[id]?.key.startsWith('infested_')).toBe(true);
    for (const id of [DB.NOTE_BLOCK, DB.JUKEBOX, DB.TARGET, DB.TRAPPED_CHEST, DB.DAYLIGHT_DETECTOR]) {
      expect(BLOCKS[id], String(id)).toBeTruthy();
      expect(RECIPES.some((r) => r.result === id), BLOCKS[id]!.key).toBe(true);
    }
    expect(RECIPES.some((r) => r.result === B.SLIME_BLOCK && JSON.stringify(r).includes(String(I.SLIME_BALL)))).toBe(true);
  });

  it('gives every night mob an original model and a pack texture mapping', () => {
    const pack = new Set(NIGHT_ENTITY_FILES.map(([k]) => k));
    for (const t of NIGHT_TYPES) {
      expect(nightParts(t, 0).length, t).toBeGreaterThan(4);
      const v = VANILLA[t];
      expect(v, t).toBeTruthy();
      expect(pack.has(v!.main), `${t}:${v!.main}`).toBe(true);
      if (v!.overlay && v!.overlay !== 'spider_eyes') expect(pack.has(v!.overlay), v!.overlay).toBe(true);
    }
    expect(nightParts('fusecreep', NB_CHARGED).length).toBeGreaterThan(nightParts('fusecreep', 0).length);
    expect(nightParts('mossbone', NB_BARE).length).toBeLessThan(nightParts('mossbone', 0).length);
  });

  it('draws every new block face and item with a built-in texture', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (const id of [DB.NOTE_BLOCK, DB.JUKEBOX, DB.TARGET, DB.TRAPPED_CHEST, DB.DAYLIGHT_DETECTOR, DB.DAYLIGHT_INVERTED, ...INFESTED.map((r) => r[0])]) {
      const b = BLOCKS[id]!;
      for (const f of Object.values(b.faces)) expect(keys.has(f), `${b.key}:${f}`).toBe(true);
      if (b.front) expect(keys.has(b.front), b.front).toBe(true);
    }
    for (const id of [I.SLIME_BALL, I.SPIDER_EYE, I.GLOWSTONE_DUST, I.PHANTOM_MEMBRANE, ...DISCS.map((_, i) => I.DISC_BASE + i)]) {
      const it = getItem(id)!;
      expect(it, String(id)).toBeTruthy();
      expect(keys.has(it.texture) || !!defaultItemTexture(it.texture), it.key).toBe(true);
    }
    expect(entExtra({ kind: 'mob', type: 'fusecreep', health: 20, swell: SWELL_MAX } as unknown as Entity) >> 8 & 31).toBe(31);
    expect(CB.DEEPSLATE).toBeGreaterThan(0);
  });
});
