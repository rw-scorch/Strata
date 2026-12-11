import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, entExtra, SimEvent, Entity, MF } from '../src/core/sim/WorldSim';
import { MobType } from '../src/core/sim/mobs';
import { B, VB, EB, makeBlock, stainedGlassId, STAINED_PANE_BASE } from '../src/core/blocks';
import { I } from '../src/core/items';
import { HG_RIDDEN, HG_RIDE_SPEED, canPick, beamSections, DYE_RGB, mixRGB } from '../src/core/sim/veil';
import { attackStats } from '../src/core/sim/combat';
import { SLOT_SPRITES, GUI_SPRITES } from '../src/resources/ResourcePackImporter';

type P = ReturnType<typeof newPlayer>;
const GROUND = 64;

function world(difficulty: 'peaceful' | 'easy' | 'normal' | 'hard' = 'normal') {
  const gen = new WorldGenerator(81, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < GROUND - 3 ? B.STONE : y < GROUND ? B.DIRT : y === GROUND ? B.GRASS : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 81, store, gen, difficulty, emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: GROUND + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x: number, z: number, mode: 'survival' | 'creative' = 'survival', y = GROUND + 1): P => { const p = newPlayer(id, id, mode, { x, y, z }); sim.addPlayer(p); p.x = x; p.y = y; p.z = z; return p; };
  const hold = (p: P, id: number, count = 1) => { p.inv.slots[p.inv.selected] = { id, count }; };
  const ticks = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); each?.(); } };
  const mob = (t: MobType, x: number, z: number, y = GROUND + 1): Entity => { const e = sim.spawnMob(t, x, y, z); e.persistent = true; return e; };
  const of = (t: MobType) => [...sim.entities.values()].filter((e) => e.type === t && e.health > 0);
  const items = (id: number) => [...sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === id).reduce((n, e) => n + e.item!.count, 0);
  const run = (p: P, line: string) => (sim as unknown as { command(p: P, s: string): string }).command(p, line);
  const priv = sim as unknown as Record<string, (...a: unknown[]) => unknown>;
  return { sim, add, hold, ticks, mob, of, items, run, events, priv, get: store.getBlock, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}

const pyramid = (w: ReturnType<typeof world>, lv: number, id = 45) => {
  for (let l = 1; l <= lv; l++) for (let dx = -l; dx <= l; dx++) for (let dz = -l; dz <= l; dz++) w.set(dx, GROUND + 1 + lv - l, dz, makeBlock(id));
  w.set(0, GROUND + 1 + lv, 0, makeBlock(VB.BEACON));
  return GROUND + 1 + lv;
};

describe('Beacon matches Java', () => {
  it('lets a full pyramid run two different primary powers at level I', () => {
    expect(canPick(4, 'speed', 'haste')).toBe(true);
    expect(canPick(4, 'strength', 'jump_boost')).toBe(true);
    expect(canPick(3, 'speed', 'haste')).toBe(false);
    const w = world();
    const by = pyramid(w, 4);
    const p = w.add('ann', 3.5, 3.5, 'survival', GROUND + 6);
    w.ticks(90);
    expect(w.sim.use(p, 0, by, 0, 0, 1, 0)).toBe(true);
    w.sim.invCtx(p).container![0] = { id: I.EMERALD, count: 1 };
    expect(w.sim.anvil(p, 'beacon:speed:haste')).toBe(true);
    expect(p.speedLv).toBe(1);
    expect(p.hasteLv).toBe(1);
    expect(p.hasteT).toBeGreaterThan(200);
  });

  it('colours the beam from stained glass the way Java blends it', () => {
    const blocks = new Map<number, number>();
    const get = (_x: number, y: number) => blocks.get(y) ?? 0;
    expect(beamSections(get, 0, 10, 0, 40)).toEqual([{ y: 10, h: 30, rgb: DYE_RGB[0] }]);
    blocks.set(12, makeBlock(stainedGlassId('red')));
    blocks.set(13, makeBlock(stainedGlassId('red')));
    blocks.set(15, makeBlock(STAINED_PANE_BASE + 11));
    const s = beamSections(get, 0, 10, 0, 40);
    expect(s.map((x) => [x.y, x.h])).toEqual([[10, 2], [12, 3], [15, 25]]);
    expect(s[1].rgb).toBe(DYE_RGB[14]);
    expect(s[2].rgb).toBe(mixRGB(DYE_RGB[14], DYE_RGB[11]));
    blocks.set(20, makeBlock(B.BEDROCK));
    expect(beamSections(get, 0, 10, 0, 40).length).toBe(3);
    blocks.set(22, makeBlock(EB.TINTED_GLASS));
    expect(beamSections(get, 0, 10, 0, 40)).toEqual([]);
    blocks.set(22, makeBlock(B.STONE));
    expect(beamSections(get, 0, 10, 0, 40)).toEqual([]);
  });
});

describe('Happy Ghast matches Java', () => {
  const harnessed = (w: ReturnType<typeof world>) => {
    const g = w.mob('cloudhulk', 0, 0, GROUND + 8);
    const a = w.add('a', 1, 1);
    w.hold(a, I.HARNESS_BASE);
    w.sim.useEntity(a, g.id);
    w.hold(a, I.STICK);
    return { g, a };
  };

  it('flies at about 3.6 blocks a second where the pilot looks', () => {
    const w = world();
    const { g, a } = harnessed(w);
    expect(w.sim.useEntity(a, g.id)).toBe(true);
    a.pitch = 0; a.yaw = 0; a.flags = MF.FORWARD;
    w.ticks(60);
    const z0 = g.z;
    w.ticks(20);
    expect(Math.abs(g.z - z0)).toBeGreaterThan(HG_RIDE_SPEED * 0.85);
    expect(Math.abs(g.z - z0)).toBeLessThan(HG_RIDE_SPEED * 1.05);
  });

  it('stops, squares up and lowers its goggles while a player stands on it', () => {
    const w = world();
    const { g } = harnessed(w);
    g.yaw = 0.6; g.vx = 2; g.vz = 1;
    const b = w.add('b', g.x + 1, g.z, 'survival', g.y + g.h);
    b.z = g.z + 0.5;
    expect(w.sim.skyGhastUnder(b.x, b.y, b.z)).toBe(g);
    w.ticks(5);
    const x0 = g.x, z0 = g.z;
    w.ticks(40);
    expect(Math.hypot(g.x - x0, g.z - z0)).toBeLessThan(0.01);
    expect(Math.abs(g.yaw % (Math.PI / 2))).toBeLessThan(1e-6);
    expect((entExtra(g) >> 9) & HG_RIDDEN).toBe(HG_RIDDEN);
    b.y = GROUND + 1; b.x = 20;
    w.ticks(2);
    expect((entExtra(g) >> 9) & HG_RIDDEN).toBe(0);
  });

  it('drops a dismounting rider on top of the ghast', () => {
    const w = world();
    const { g, a } = harnessed(w);
    w.sim.useEntity(a, g.id);
    w.ticks(2);
    w.sim.dismount(a);
    expect(Math.abs(a.y - (g.y + g.h))).toBeLessThan(0.01);
    expect(Math.abs(a.x - g.x)).toBeLessThan(g.hw);
  });

  it('only follows a harness when it has none', () => {
    const w = world();
    const { g } = harnessed(w);
    const c = w.add('c', 10, 10);
    w.hold(c, I.HARNESS_BASE + 2);
    w.ticks(40);
    expect(g.flags & 16).toBe(0);
  });
});

describe('Netherite spear and smithing icons', () => {
  it('keeps Java netherite spear numbers', () => {
    const s = attackStats({ id: I.CINDERITE_SPEAR, count: 1 });
    expect(s.damage).toBe(5);
    expect(s.speed).toBeCloseTo(0.87, 2);
    expect(s.spear).toBe(true);
  });

  it('loads every slot outline the smithing table cycles through', () => {
    for (const n of ['smithing_template_armor_trim', 'smithing_template_netherite_upgrade', 'helmet', 'sword', 'spear', 'ingot', 'amethyst_shard', 'redstone_dust']) {
      expect(SLOT_SPRITES).toContain(n);
      expect(GUI_SPRITES).toContain(`container/slot/${n}`);
    }
    expect(GUI_SPRITES).toContain('container/smithing/error');
  });
});
