import { describe, it, expect } from 'vitest';
import { WorldSim, WorldStore, newPlayer, SimEvent, MF, SimPlayer } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { B, blockMeta, makeBlock, isDoorBlock, DOOR_UPPER, DOOR_OPEN } from '../src/core/blocks';
import { LEVER_ON } from '../src/core/sim/redstone';
import { I } from '../src/core/items';
import { craftResult, emptyInv } from '../src/core/inventory';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WORLD_HEIGHT, LEGACY_HEIGHT, CHUNK_VOLUME } from '../src/core/constants';
import { decodeRLE, encodeRLE } from '../src/core/chunk';
import { GEN_LEVEL, TALL_LEVEL } from '../src/core/worldgen/genLevel';
import { LocalPlayer as Player } from '../src/game/Player';
import { InputState } from '../src/controls/InputState';
import type { ItemStack } from '../src/core/inventory';

function world(validate = false, difficulty: 'normal' | 'peaceful' = 'normal') {
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, new Uint32Array(16 * 16 * WORLD_HEIGHT)); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  for (let x = -40; x <= 40; x++) for (let z = -40; z <= 40; z++) store.setBlock(x, 9, z, B.STONE);
  const events: SimEvent[] = [];
  let now = 1000;
  const sim = new WorldSim({ seed: 58, store, gen: new WorldGenerator(58), difficulty, emit: (e) => events.push(e), validateMoves: validate, authoritative: true, spawn: { x: 0, y: 10, z: 0 } });
  const p = newPlayer('a', 'A', 'survival', { x: 0.5, y: 10, z: 0.5 });
  sim.addPlayer(p);
  p.x = 0.5; p.y = 10; p.z = 0.5; p.op = true;
  const run = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const hold = (st: ItemStack | null) => { p.inv.slots[0] = st; p.inv.selected = 0; };
  return { sim, store, events, p, run, hold, now: () => now };
}

const vl = (p: SimPlayer) => Object.values(p.ward?.vl ?? {}).reduce((a, b) => a + (b ?? 0), 0);

describe('v58 wind charges', () => {
  it('breeze rods break into four wind charges', () => {
    const inv = emptyInv();
    inv.craft[0] = { id: I.BREEZE_ROD, count: 1 };
    inv.craftSize = 2;
    expect(craftResult(inv)?.stack).toMatchObject({ id: I.WIND_CHARGE, count: 4 });
  });

  it('a charge thrown at your feet launches you and is used up, with a short cooldown', () => {
    const w = world();
    w.run(5);
    w.hold({ id: I.WIND_CHARGE, count: 3 });
    w.events.length = 0;
    expect(w.sim.shootBow(w.p, 1, 0, -Math.PI / 2)).toBe(true);
    expect(w.sim.shootBow(w.p, 1, 0, -Math.PI / 2)).toBe(false);
    expect(w.p.inv.slots[0]!.count).toBe(2);
    w.run(2);
    const k = w.events.find((e) => e.e === 'knock') as { y: number } | undefined;
    expect(k).toBeTruthy();
    expect(k!.y).toBeGreaterThan(0.9);
    expect(k!.y).toBeLessThan(1.4);
    expect(w.p.windY).toBe(10);
    expect(w.events.some((e) => e.e === 'particles' && e.k === 'gust')).toBe(true);
    expect([...w.sim.entities.values()].some((e) => e.type === 'wind')).toBe(false);
  });

  it('opens doors, trapdoors and gates and flips levers in the blast', () => {
    const w = world();
    w.store.setBlock(3, 10, 0, makeBlock(B.OAK_DOOR, 0));
    w.store.setBlock(3, 11, 0, makeBlock(B.OAK_DOOR, DOOR_UPPER));
    w.store.setBlock(4, 10, 1, makeBlock(B.LEVER, 0));
    w.sim.windBurst(3.5, 10.2, 0.5, null);
    expect(isDoorBlock(w.store.getBlock(3, 10, 0))).toBe(true);
    expect(blockMeta(w.store.getBlock(3, 10, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
    expect(blockMeta(w.store.getBlock(3, 11, 0)) & DOOR_OPEN).toBe(DOOR_OPEN);
    expect(blockMeta(w.store.getBlock(4, 10, 1)) & LEVER_ON).toBe(LEVER_ON);
  });

  it('pushes mobs and items away from the blast', () => {
    const w = world();
    const m = w.sim.spawnMob('woolhorn', 6.5, 10, 0.5);
    w.sim.windBurst(5, 10.2, 0.5, null);
    expect(m.vx).toBeGreaterThan(3);
    expect(m.vy).toBeGreaterThan(0);
  });
});

describe('v58 wind burst and launch landings', () => {
  it('a Wind Burst smash sets the launch height, so landing back down is free', () => {
    const w = world();
    w.run(5);
    w.hold({ id: I.MACE, count: 1, en: { wind_burst: 3 } });
    const m = w.sim.spawnMob('woolhorn', 2.5, 10, 0.5);
    Object.assign(m, { health: 1000 });
    Object.assign(w.p, { peakY: 14, y: 10.5, flags: 0 });
    w.run(1);
    Object.assign(m, { x: 2.5, y: 10, z: 0.5 });
    Object.assign(w.p, { peakY: 14, y: 10.5, flags: 0 });
    w.sim.setNow(w.now() + 1000);
    w.events.length = 0;
    w.sim.attack(w.p, m.id);
    expect(w.events.some((e) => e.e === 'knock' && e.y === 2.2 && e.set)).toBe(true);
    expect(w.p.windY).toBe(10.5);
    for (let y = 11; y <= 40; y += 3) w.sim.move(w.p, 0.5, y, 0.5, 0, 0, 0);
    for (let y = 40; y > 10; y -= 3) w.sim.move(w.p, 0.5, y, 0.5, 0, 0, 0);
    w.sim.move(w.p, 0.5, 10, 0.5, 0, 0, MF.GROUND);
    expect(w.p.health).toBe(20);
    expect(w.p.windY).toBeUndefined();
    for (let y = 11; y <= 30; y += 3) w.sim.move(w.p, 0.5, y, 0.5, 0, 0, 0);
    w.sim.move(w.p, 0.5, 10, 0.5, 0, 0, MF.GROUND);
    expect(w.p.health).toBeLessThan(20);
  });

  it('landing below the launch point still hurts by the extra drop', () => {
    const w = world();
    for (let x = 4; x <= 12; x++) for (let z = -2; z <= 2; z++) w.store.setBlock(x, 9, z, 0);
    for (let x = 4; x <= 12; x++) for (let z = -2; z <= 2; z++) w.store.setBlock(x, 0, z, B.STONE);
    w.p.windY = 10; w.p.peakY = 10;
    for (let y = 11; y <= 20; y++) w.sim.move(w.p, 0.5, y, 0.5, 0, 0, 0);
    for (let y = 20; y > 1; y--) w.sim.move(w.p, 6.5, y, 0.5, 0, 0, 0);
    w.sim.move(w.p, 6.5, 1, 0.5, 0, 0, MF.GROUND);
    expect(20 - w.p.health).toBe(6);
  });

  it('the anti-cheat lets a Wind Burst III launch play out without pulling you back', () => {
    const w = world(true, 'peaceful');
    w.run(80);
    w.sim.move(w.p, w.p.x, w.p.y, w.p.z, 0, 0, MF.GROUND);
    w.sim.wardReset(w.p, 0);
    w.p.ward!.grace = 0;
    w.hold({ id: I.MACE, count: 1, en: { wind_burst: 3 } });
    const pl = new Player();
    pl.setPos(w.p.x, w.p.y, w.p.z);
    const reader = { getBlock: (x: number, y: number, z: number) => w.store.getBlock(x, y, z), isLoaded: () => true };
    const i = new InputState();
    (w.sim as unknown as { afterStrike(p: SimPlayer, st: unknown): void }).afterStrike(w.p, { smash: true, stats: {} });
    const k = w.events.find((e) => e.e === 'knock') as { y: number };
    pl.body.vy = k.y;
    let rejected = 0, top = 0;
    for (let t = 0; t < 200; t++) {
      pl.update(0.05, i, reader, 'survival', false);
      w.run(1);
      top = Math.max(top, pl.body.y);
      if (t % 2 === 1 && !w.sim.move(w.p, pl.body.x, pl.body.y, pl.body.z, pl.yaw, pl.pitch, pl.flags())) { rejected++; pl.setPos(w.p.x, w.p.y, w.p.z); }
    }
    expect(top).toBeGreaterThan(30);
    expect(rejected).toBe(0);
    expect(vl(w.p)).toBe(0);
    expect(w.p.health).toBe(20);
  });
});

describe('v58 breeze', () => {
  it('spots a player, fires wind charges and drops breeze rods', () => {
    const w = world();
    const b = w.sim.spawnMob('breeze', 8.5, 10, 0.5);
    let shots = 0;
    for (let t = 0; t < 200 && !shots; t++) { w.run(1); Object.assign(w.p, { x: 0.5, y: 10, z: 0.5 }); shots = [...w.sim.entities.values()].filter((e) => e.type === 'wind').length + w.events.filter((e) => e.e === 'knock').length; }
    expect(shots).toBeGreaterThan(0);
    w.sim.hurtMob(b, 100, w.p.id, 0, 0);
    w.run(2);
    const rods = [...w.sim.entities.values()].filter((e) => e.kind === 'item' && e.item?.id === I.BREEZE_ROD);
    expect(rods.length).toBeGreaterThan(0);
  });

  it('turns arrows aside', () => {
    const w = world();
    const b = w.sim.spawnMob('breeze', 0.5, 10, 6.5);
    w.hold({ id: I.BOW, count: 1 });
    w.p.inv.slots[5] = { id: I.ARROW, count: 4 };
    w.run(1);
    w.sim.setNow(w.now() + 1000);
    w.sim.shootBow(w.p, 1, Math.PI, 0);
    for (let i = 0; i < 12; i++) { Object.assign(b, { x: 0.5, y: 10, z: 6.5, vx: 0, vy: 0, vz: 0 }); w.run(1); }
    expect(b.health).toBe(30);
  });
});

describe('v58 taller world', () => {
  it('builds up to 320 and loads old 160-tall chunks with air on top', () => {
    expect(WORLD_HEIGHT).toBeGreaterThanOrEqual(320);
    expect(LEGACY_HEIGHT).toBe(160);
    const old = new Uint32Array(16 * 16 * LEGACY_HEIGHT);
    old.fill(B.STONE, 0, 16 * 16 * 60);
    const c = new ChunkData(0, 0, old);
    expect(c.blocks.length).toBe(16 * 16 * 64);
    expect(c.get(3, 10, 3)).toBe(B.STONE);
    expect(c.get(3, 200, 3)).toBe(0);
    c.set(3, 300, 3, B.STONE);
    expect(c.get(3, 300, 3)).toBe(B.STONE);
    const back = decodeRLE(encodeRLE(old));
    expect(back.length).toBe(CHUNK_VOLUME);
    expect(back[16 * 16 * 59]).toBe(B.STONE);
    expect(back[16 * 16 * 200]).toBe(0);
  });
  it('raises new mountains far past the old ceiling but leaves old levels capped', () => {
    expect(GEN_LEVEL).toBeGreaterThanOrEqual(TALL_LEVEL);
    const g = new WorldGenerator(777);
    const top = (lv: number) => { const b = g.generate(264 >> 4, -104 >> 4, lv).blocks; let m = 0; for (let i = 0; i < b.length; i++) if (b[i]) m = Math.max(m, Math.floor(i / 256)); return m; };
    expect(top(20)).toBeGreaterThan(220);
    expect(top(19)).toBeLessThan(160);
  });
});

describe('v58 structures', () => {
  const g = new WorldGenerator(777) as unknown as { lv: number; locate(t: 'trial' | 'stronghold', x: number, z: number): { pieces: { kind: string; room: boolean; box: { y0: number }; fy?: [number, number] }[]; bounds: { x0: number; z0: number; x1: number; z1: number } } ; generate(cx: number, cz: number, lv: number): { blocks: Uint32Array; entities: { type: string; mob?: string }[] } };
  it('spreads new trial chambers over several floors with stairways and breeze spawners', () => {
    g.lv = 20;
    const p = g.locate('trial', 0, 0);
    const floors = new Set(p.pieces.filter((q) => q.room).map((q) => q.box.y0));
    expect(floors.size).toBeGreaterThanOrEqual(3);
    expect(p.pieces.some((q) => q.fy && q.fy[0] !== q.fy[1])).toBe(true);
    const mobs: string[] = [];
    const b = p.bounds;
    for (let cx = Math.floor(b.x0 / 16); cx <= Math.floor(b.x1 / 16); cx++) for (let cz = Math.floor(b.z0 / 16); cz <= Math.floor(b.z1 / 16); cz++) for (const e of g.generate(cx, cz, 20).entities) if (e.type === 'trial') mobs.push(e.mob!);
    expect(mobs).toContain('breeze');
  });
  it('builds new strongholds on several levels and keeps the portal room', () => {
    g.lv = 20;
    const p = g.locate('stronghold', 0, 0);
    expect(new Set(p.pieces.filter((q) => q.room).map((q) => q.box.y0)).size).toBeGreaterThanOrEqual(4);
    expect(p.pieces.some((q) => q.kind === 'portal')).toBe(true);
  });
  it('grows each End city differently and always hides an elytra', async () => {
    const { planCity } = await import('../src/core/worldgen/endCity');
    const { cityLoot } = await import('../src/core/worldgen/end');
    const sizes = new Set<number>();
    for (const seed of [11, 222, 3333, 44444, 555555]) {
      const c = planCity(seed, true, 4, cityLoot);
      sizes.add(c.cells.size);
      expect(c.ents.filter((e) => e.type === 'frame' && e.items?.[0]?.id === I.ELYTRA).length).toBe(1);
      expect(c.ents.filter((e) => e.type === 'chest').length).toBeGreaterThanOrEqual(2);
      expect(c.reach).toBeLessThanOrEqual(60);
    }
    expect(sizes.size).toBe(5);
  });
});
