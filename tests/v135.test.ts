import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { B, makeBlock } from '../src/core/blocks';
import { LENS_WIRE, LENS_OUT, LENS_STRONG, LENS_WEAK, LENS_IN, LENS_TICK, LENS_UPDATE, LENS_SCHEDULE } from '../src/core/sim/redstone';
import { GAME_VERSION } from '../src/core/constants';

const G = 64;
function world() {
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y <= G ? B.STONE : 0);
  const store: WorldStore = { getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed: 5, store, gen: new WorldGenerator(5, null), difficulty: 'peaceful', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  const add = (id: string, staff?: 'owner' | 'admin' | 'mod') => { const p = newPlayer(id, id, 'survival', { x: 0.5, y: G + 1, z: 3.5 }); sim.addPlayer(p); p.x = 0.5; p.y = G + 1; p.z = 3.5; if (staff) p.staff = staff; return p; };
  const run = (p: ReturnType<typeof add>, line: string) => (sim as unknown as { command(p: unknown, s: string): string }).command(p, line);
  const at = (x: number, y: number, z: number) => store.getBlock(x, y, z);
  const flip = (x: number, y: number, z: number) => sim.rs.use(x, y, z, at(x, y, z));
  const lens = () => events.filter((e) => e.e === 'rsdebug') as Extract<SimEvent, { e: 'rsdebug' }>[];
  return { sim, add, run, at, flip, lens, events, set: (x: number, y: number, z: number, v: number) => sim.setBlock(x, y, z, v) };
}
const quads = (a: number[]) => { const out: number[][] = []; for (let i = 0; i < a.length; i += 4) out.push(a.slice(i, i + 4)); return out; };
const fives = (a: number[]) => { const out: number[][] = []; for (let i = 0; i < a.length; i += 5) out.push(a.slice(i, i + 5)); return out; };

describe('v135 redstone lens', () => {
  it('is for server staff only', () => {
    const w = world();
    const p = w.add('ann');
    expect(w.run(p, '/redstone debug on')).toMatch(/staff only/);
    expect(p.rsLens).toBeFalsy();
    const op = w.add('op'); op.op = true;
    expect(w.run(op, '/redstone debug on')).toMatch(/staff only/);
    for (const role of ['owner', 'admin', 'mod'] as const) {
      const s = w.add(role, role);
      expect(w.run(s, '/redstone debug on')).toMatch(/lens on/);
      expect(s.rsLens).toBe(true);
    }
  });

  it('shows signal strength: dust levels, outputs, strong and weak blocks, device inputs', () => {
    const w = world();
    const s = w.add('sam', 'admin');
    w.set(0, G + 1, 0, makeBlock(B.LEVER, 0));
    for (let x = 1; x <= 4; x++) w.set(x, G + 1, 0, B.REDSTONE_WIRE);
    w.set(5, G + 1, 0, B.REDSTONE_LAMP);
    w.flip(0, G + 1, 0);
    const pw = fives(w.sim.lensPower(0, G + 1, 3));
    const find = (x: number, y: number, z: number) => pw.find((r) => r[0] === x && r[1] === y && r[2] === z);
    expect([1, 2, 3, 4].map((x) => find(x, G + 1, 0))).toEqual([15, 14, 13, 12].map((l, i) => [i + 1, G + 1, 0, l, LENS_WIRE]));
    expect(find(0, G + 1, 0)?.slice(3)).toEqual([15, LENS_OUT]);
    expect(find(5, G + 1, 0)?.slice(3)).toEqual([12, LENS_IN]);
    expect(find(0, G, 0)?.slice(3)).toEqual([15, LENS_STRONG]);
    expect(find(1, G, 0)?.slice(3)).toEqual([15, LENS_WEAK]);
    expect(find(7, G, 7)).toBeUndefined();
    expect(s.rsLens).toBeFalsy();
  });

  it('records the order components update in, near the staff member, and sends it only to them', () => {
    const w = world();
    const s = w.add('sam', 'owner'), other = w.add('ann');
    w.set(0, G + 1, 0, makeBlock(B.LEVER, 0));
    w.set(1, G + 1, 0, makeBlock(B.REPEATER, 1));
    w.set(2, G + 1, 0, B.REDSTONE_WIRE);
    w.set(3, G + 1, 0, B.REDSTONE_LAMP);
    w.run(s, '/redstone debug on');
    w.sim.tick();
    w.events.length = 0;
    w.flip(0, G + 1, 0);
    for (let i = 0; i < 6; i++) w.sim.tick();
    const ev = w.lens().filter((e) => e.order.length);
    expect(ev.length).toBeGreaterThanOrEqual(2);
    expect(ev.every((e) => e.p === s)).toBe(true);
    expect(w.lens().some((e) => e.p === other)).toBe(false);
    const first = quads(ev[0].order);
    expect(first[0][3]).toBe(LENS_UPDATE);
    const sched = first.find((q) => q[0] === 1 && q[3] === LENS_SCHEDULE);
    expect(sched).toBeTruthy();
    const later = ev.slice(1).flatMap((e) => quads(e.order));
    const tick = later.findIndex((q) => q[0] === 1 && q[3] === LENS_TICK);
    const wire = later.findIndex((q) => q[0] === 2 && q[3] === LENS_UPDATE);
    expect(tick).toBeGreaterThanOrEqual(0);
    expect(wire).toBeGreaterThan(tick);
    expect(w.run(s, '/redstone order')).toMatch(/^Redstone order on tick \d+ .*1\. /);
  });

  it('ignores redstone far away and sends power every few ticks', () => {
    const w = world();
    const s = w.add('sam', 'mod');
    w.set(100, G + 1, 0, makeBlock(B.LEVER, 0));
    w.set(101, G + 1, 0, B.REDSTONE_LAMP);
    w.run(s, '/redstone debug on');
    w.sim.tick();
    w.events.length = 0;
    w.flip(100, G + 1, 0);
    for (let i = 0; i < 8; i++) w.sim.tick();
    expect(w.lens().every((e) => !e.order.length)).toBe(true);
    expect(w.lens().filter((e) => e.power).length).toBe(2);
  });

  it('switches off cleanly', () => {
    const w = world();
    const s = w.add('sam', 'admin');
    w.run(s, '/redstone debug on');
    w.sim.tick(); w.sim.tick();
    expect(w.sim.rs.trace).not.toBe(null);
    expect(w.run(s, '/redstone debug')).toMatch(/off/);
    expect(w.lens().at(-1)?.off).toBe(true);
    w.sim.tick();
    expect(w.sim.rs.trace).toBe(null);
    expect(w.run(s, '/redstone order')).toMatch(/Turn the lens on/);
  });

  it('is Strata 1.35.0 or later', () => { expect(GAME_VERSION.localeCompare('1.35.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
