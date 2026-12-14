import { describe, it, expect, vi } from 'vitest';
vi.setConfig({ testTimeout: 60000 });
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent, Entity } from '../src/core/sim/WorldSim';
import { MobType } from '../src/core/sim/mobs';
import { ROAR_TICKS, BOOM_WINDUP, CALM_DIG, DIG_TICKS, SNIFF_TICKS, topSuspect } from '../src/core/sim/echo';
import { B, CB, blockMeta, makeBlock, SHRIEK_ON, SHRIEK_SUMMON } from '../src/core/blocks';
import { GAME_VERSION } from '../src/core/constants';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

function world() {
  const gen = new WorldGenerator(80, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 80, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const sounds = (s: string) => events.filter((e) => e.e === 'sound' && e.s === s);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, ticks, mob, of, sounds, events, priv, get: store.getBlock, set: store.setBlock };
}

const pit = (w: ReturnType<typeof world>, meta = SHRIEK_SUMMON) => { w.set(0, GROUND + 1, 0, makeBlock(CB.SCULK_SHRIEKER, meta)); return [0, GROUND + 1, 0] as const; };
const calm = (wd: Entity) => { wd.emergeT = 0; wd.sniffCd = 1e12; wd.calm = 0; };

describe('v133 sculk shriekers', () => {
  it('warns every player nearby together, at the highest level plus one', () => {
    const w = world();
    const a = w.add('ann', 3.5, 3.5), b = w.add('bo', -6.5, 2.5), far = w.add('cy', 30.5, 0.5);
    b.warn = 2;
    const [x, y, z] = pit(w);
    w.priv.shriek(x, y, z, a);
    expect([a.warn, b.warn, far.warn ?? 0]).toEqual([3, 3, 0]);
    expect(blockMeta(w.get(x, y, z)) & SHRIEK_ON).toBeTruthy();
  });

  it('stays quiet while anyone nearby is on cooldown, or a warden is close', () => {
    const w = world();
    const a = w.add('ann', 3.5, 3.5), b = w.add('bo', -3.5, 2.5);
    const [x, y, z] = pit(w);
    b.shriekCd = w.sim.tickCount + 100;
    w.priv.shriek(x, y, z, a);
    expect(blockMeta(w.get(x, y, z)) & SHRIEK_ON).toBeFalsy();
    expect(a.warn ?? 0).toBe(0);
    b.shriekCd = 0;
    const wd = w.mob('echomaw', 20.5, 0.5); calm(wd);
    w.priv.shriek(x, y, z, a);
    expect(blockMeta(w.get(x, y, z)) & SHRIEK_ON).toBeFalsy();
    w.sim.entities.delete(wd.id);
    w.priv.shriek(x, y, z, a);
    expect(a.warn).toBe(1);
  });

  it('answers with a warden sound and Darkness, and summons at level four without resetting it', () => {
    const w = world();
    const a = w.add('ann', 3.5, 3.5), c = w.add('cre', -3.5, 2.5, 'creative');
    const [x, y, z] = pit(w);
    w.priv.shriek(x, y, z, a);
    expect(c.warn).toBe(1);
    w.ticks(95);
    expect(w.sounds('mob.echomaw.nearby_close').length).toBe(1);
    expect(w.events.some((e) => e.e === 'dark' && e.p === a)).toBe(true);
    expect(w.events.some((e) => e.e === 'dark' && e.p === c)).toBe(false);
    for (const p of [a, c]) { p.warn = 3; p.shriekCd = 0; }
    w.priv.shriek(x, y, z, a);
    w.ticks(95);
    expect(w.of('echomaw').length).toBe(1);
    expect(a.warn).toBe(4);
  });

  it('player-placed shriekers shriek without warning anyone', () => {
    const w = world();
    const a = w.add('ann', 3.5, 3.5);
    const [x, y, z] = pit(w, 0);
    w.priv.shriek(x, y, z, a);
    expect(blockMeta(w.get(x, y, z)) & SHRIEK_ON).toBeTruthy();
    expect(a.warn ?? 0).toBe(0);
    w.ticks(95);
    expect(w.events.some((e) => e.e === 'dark')).toBe(false);
  });

  it('triggers for a player riding a mob over it', () => {
    const w = world();
    const a = w.add('ann', 0.5, 0.5, 'survival', GROUND + 3);
    const [x, y, z] = pit(w);
    const horse = w.mob('loamhide', 0.5, 0.5, GROUND + 2);
    horse.rider = a.id; a.riding = horse.id;
    w.ticks(3);
    expect(blockMeta(w.get(x, y, z)) & SHRIEK_ON).toBeTruthy();
    expect(a.warn).toBe(1);
  });
});

describe('v133 the Warden', () => {
  it('ranks suspects angry first, then players, then by anger', () => {
    expect(topSuspect({ '#5': 140, ann: 90 }, () => true)![0]).toBe('ann');
    expect(topSuspect({ '#5': 90, ann: 60 }, () => true)![0]).toBe('#5');
    expect(topSuspect({ '#5': 60, '#6': 70 }, () => true)![0]).toBe('#6');
  });

  it('hunts mobs that make noise, not just players', () => {
    const w = world();
    w.add('far', 60.5, 0.5, 'creative');
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    const cow = w.mob('loamhide', 5.5, 0.5);
    for (let i = 0; i < 3; i++) { w.sim.gameEvent('step', cow.x, cow.y, cow.z, cow); w.ticks(41); }
    expect(wd.anger![`#${cow.id}`]).toBeGreaterThanOrEqual(80);
    expect(w.sounds('mob.echomaw.roar').length).toBe(1);
    w.ticks(ROAR_TICKS + 200);
    expect(cow.health <= 0 || !w.sim.entities.has(cow.id)).toBe(true);
  });

  it('ignores vibrations from creative players', () => {
    const w = world();
    const c = w.add('cre', 5.5, 0.5, 'creative');
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    w.sim.vibrate(5, GROUND + 1, 0, c.id);
    expect(wd.anger?.cre ?? 0).toBe(0);
    expect(wd.listen).toBeUndefined();
  });

  it('attacks at once, without roaring, when struck up close', () => {
    const w = world();
    const p = w.add('ann', 2.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    w.sim.hurtMob(wd, 1, p.id, 0, 0);
    expect(wd.anger!.ann).toBe(100);
    expect(wd.target).toBe('ann');
    expect(wd.boomCd).toBe(200);
    w.ticks(5);
    expect(w.sounds('mob.echomaw.roar').length).toBe(0);
  });

  it('gets angry when bumped, once a second at most', () => {
    const w = world();
    const p = w.add('ann', 0.9, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    w.ticks(1, () => { p.x = wd.x + 0.4; p.z = wd.z; p.y = wd.y; });
    expect(wd.anger!.ann).toBe(35);
    w.ticks(10, () => { p.x = wd.x + 0.4; p.z = wd.z; p.y = wd.y; });
    expect(wd.anger!.ann).toBe(35);
  });

  it('only half-blames the first arrow, then fully blames the next', () => {
    const w = world();
    const p = w.add('ann', 12.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    w.sim.gameEvent('projectile_land', 2, GROUND + 1, 0, p, undefined, true);
    expect(wd.anger!.ann).toBe(10);
    w.ticks(41);
    const was = wd.anger!.ann;
    w.sim.gameEvent('projectile_land', 2, GROUND + 1, 1, p, undefined, true);
    expect(wd.anger!.ann).toBe(was + 35);
    expect(Math.floor(wd.listen![0])).toBe(12);
  });

  it('drops a mob to go after a player who angers it', () => {
    const w = world();
    const p = w.add('ann', 8.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    const cow = w.mob('loamhide', 3.5, 0.5);
    wd.anger = { [`#${cow.id}`]: 120 }; wd.target = `#${cow.id}`;
    w.priv.wardenAnger(wd, p, 85);
    expect(wd.target).toBe(null);
    w.ticks(2);
    expect(wd.roarAt).toBe('ann');
  });

  it('melee resets the sonic boom, which fires mid-charge once ready', () => {
    const w = world();
    const p = w.add('ann', 1.6, 0.5);
    p.inv.armor = [null, null, null, null];
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    wd.anger = { ann: 120 }; wd.target = 'ann'; wd.boomCd = 200; p.health = 1000;
    w.ticks(3, () => { p.x = wd.x + 1.2; p.z = wd.z; p.health = 1000; });
    expect(wd.boomCd).toBeGreaterThanOrEqual(38);
    expect(wd.boomCd).toBeLessThanOrEqual(40);
    wd.boomCd = 0; wd.attackCd = 1000;
    const before = w.events.length;
    w.ticks(BOOM_WINDUP + 2, () => { p.x = wd.x + 6; p.z = wd.z; });
    expect(w.events.slice(before).some((e) => e.e === 'sound' && e.s === 'mob.echomaw.sonic_boom')).toBe(true);
  });

  it('blasts mobs with the sonic boom too', () => {
    const w = world();
    w.add('far', 60.5, 0.5, 'creative');
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    const cow = w.mob('loamhide', 8.5, 0.5);
    const hp = cow.health;
    wd.anger = { [`#${cow.id}`]: 120 }; wd.target = `#${cow.id}`; wd.boomCd = 0;
    w.ticks(BOOM_WINDUP + 2, () => { cow.x = 8.5; cow.z = 0.5; });
    expect(cow.health).toBeLessThan(hp);
  });

  it('sniffs out someone close by and gets angry at them', () => {
    const w = world();
    const p = w.add('ann', 4.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    wd.sniffCd = 0;
    w.ticks(SNIFF_TICKS + 2, () => { p.x = wd.x + 4; p.z = wd.z; });
    expect(w.sounds('mob.echomaw.sniff').length).toBe(1);
    expect(wd.anger!.ann).toBe(35);
  });

  it('digs back down after a minute without new anger, even if some anger is left', () => {
    const w = world();
    const p = w.add('ann', 30.5, 0.5);
    const wd = w.mob('echomaw', 0.5, 0.5); calm(wd);
    wd.anger = { ann: 40 }; wd.calm = CALM_DIG;
    w.ticks(DIG_TICKS + 5, () => { p.x = 30.5; });
    expect(w.of('echomaw').length).toBe(0);
  });

  it('is Strata 1.33.0 or later', () => { expect(GAME_VERSION.localeCompare('1.33.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
