import { describe, it, expect } from 'vitest';
import { borderWidth, borderBox, insideBorder, clampToBorder, DEFAULT_BORDER, NETHER_X, END_X, BORDER_MIN } from '../src/core/dimension';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, ruleSnapshot } from '../src/core/sim/WorldSim';
import { ChunkData } from '../src/core/chunk';
import { planVillage, VILLAGE_REGION } from '../src/core/worldgen/village';
import { MODERN_TEMPLATES } from '../src/core/worldgen/templates';
import { gradeGrid, segY, segTile, nodeTile, RT, BLOCK_P } from '../src/core/worldgen/roads';
import { validEra, ERA_INFO, ERAS } from '../src/core/worldgen/era';
import { LocalPlayer } from '../src/game/Player';
import { InputState } from '../src/controls/InputState';
import { B, bid, concreteId, BLOCKS } from '../src/core/blocks';
import { SEA_LEVEL } from '../src/core/constants';

function world(seed = 7, opts?: ConstructorParameters<typeof WorldGenerator>[2]) {
  const gen = new WorldGenerator(seed, null, opts);
  const chunks = new Map<string, ChunkData>();
  const get = (cx: number, cz: number) => { const k = `${cx},${cz}`; let c = chunks.get(k); if (!c) { c = new ChunkData(cx, cz, gen.generate(cx, cz).blocks); chunks.set(k, c); } return c; };
  const store: WorldStore = { getBlock: (x, y, z) => get(x >> 4, z >> 4).get(x & 15, y, z & 15), setBlock: (x, y, z, v) => get(x >> 4, z >> 4).set(x & 15, y, z & 15, v), isLoaded: () => true, raw: (cx, cz) => get(cx, cz).blocks };
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: true, authoritative: true, spawn: { x: 0, y: 120, z: 0 } });
  sim.settings.tpDelay = 0;
  const run = (p: ReturnType<typeof newPlayer>, line: string) => (sim as unknown as { command(p: ReturnType<typeof newPlayer>, s: string): string }).command(p, line);
  return { gen, sim, run };
}

function findVillage(gen: WorldGenerator) {
  for (let r = 0; r < 10; r++) for (let rz = -r; rz <= r; rz++) for (let rx = -r; rx <= r; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const v = gen.village(rx, rz);
    if (v) return { v, rx, rz };
  }
  throw new Error('no village');
}

describe('v62 world border', () => {
  it('defaults to 25,000 blocks and scales the Nether by eight', () => {
    expect(DEFAULT_BORDER).toBe(25000);
    expect(borderWidth(undefined)).toBe(25000);
    expect(borderWidth(0)).toBe(0);
    expect(borderWidth(10)).toBe(BORDER_MIN);
    expect(borderBox(0, 25000)).toEqual({ x0: -12500, x1: 12500, z0: -12500, z1: 12500 });
    const n = borderBox(NETHER_X + 5, 25000)!;
    expect(n.x1 - n.x0).toBeCloseTo(25000 / 8);
    expect((n.x0 + n.x1) / 2).toBe(NETHER_X);
    const e = borderBox(END_X, 25000)!;
    expect(e.x1 - e.x0).toBe(25000);
    expect(borderBox(0, 0)).toBeNull();
    expect(insideBorder(12499, -12499, 25000)).toBe(true);
    expect(insideBorder(12501, 0, 25000)).toBe(false);
    expect(insideBorder(9e5 * 0 + 12501, 0, 0)).toBe(true);
    expect(clampToBorder(20000, -20000, 25000, 2)).toEqual([12498, -12498]);
  });

  it('stops the local player at the edge', () => {
    const p = new LocalPlayer();
    p.border = 1000;
    p.flying = true;
    p.body.x = 497; p.body.z = 0; p.body.y = 200;
    const air = { getBlock: () => 0, isLoaded: () => true };
    const inp = new InputState();
    for (let i = 0; i < 40; i++) { p.body.vx = 1; (p as unknown as { move(w: unknown, dx: number, dy: number, dz: number): void }).move(air, 1, 0, 0); }
    expect(p.body.x).toBeLessThanOrEqual(500);
    expect(p.body.x).toBeGreaterThan(499);
    expect(p.borderHit).toBe(true);
    void inp;
  });

  it('rejects moves and teleports past the border, and rescues players outside it', () => {
    const { sim, run } = world();
    const op = newPlayer('o', 'Op', 'creative', { x: 12499.4, y: 150, z: 0.5 });
    op.op = true;
    sim.addPlayer(op);
    expect(sim.borderW).toBe(25000);
    expect(sim.move(op, 12501.2, 150, 0.5, 0, 0, 0)).toBe(false);
    expect(sim.move(op, 12499.6, 150, 0.5, 0, 0, 0)).toBe(true);
    expect(run(op, '/tp 20000 100 0')).toMatch(/outside the world border/);
    expect(op.x).toBeLessThan(12500);
    op.x = 14000;
    for (let i = 0; i < 30; i++) sim.tick();
    expect(op.x).toBeLessThanOrEqual(12500);
  }, 60000);

  it('only lets operators change it and saves it as a rule', () => {
    const { sim, run } = world();
    const guest = newPlayer('g', 'Guest', 'creative', { x: 0.5, y: 120, z: 0.5 });
    const op = newPlayer('o', 'Op', 'survival', { x: 0.5, y: 120, z: 0.5 });
    op.op = true;
    sim.settings.cheats = true;
    sim.addPlayer(guest); sim.addPlayer(op);
    expect(run(guest, '/worldborder')).toMatch(/25,000 by 25,000/);
    expect(run(guest, '/worldborder set 1000')).toMatch(/Only operators/);
    expect(sim.borderW).toBe(25000);
    expect(run(op, '/worldborder set 50k')).toMatch(/50,000 by 50,000/);
    expect(ruleSnapshot(sim.settings).border).toBe(50000);
    expect(run(op, '/worldborder set 5')).toMatch(/Use a width/);
    expect(run(op, '/worldborder off')).toMatch(/removed/);
    expect(sim.borderW).toBe(0);
    expect(run(op, '/help')).toMatch(/worldborder/);
  }, 60000);

  it('keeps random teleports inside a small border', () => {
    const { sim, run } = world(11);
    const op = newPlayer('o', 'Op', 'survival', { x: 0.5, y: 120, z: 0.5 });
    op.op = true;
    sim.addPlayer(op);
    run(op, '/worldborder set 600');
    for (let i = 0; i < 6; i++) { run(op, '/rtp'); expect(Math.abs(op.x)).toBeLessThanOrEqual(300); expect(Math.abs(op.z)).toBeLessThanOrEqual(300); }
  }, 60000);
});

describe('v62 era', () => {
  it('only accepts eras that are ready', () => {
    expect(validEra('modern')).toBe('modern');
    expect(validEra('industrial')).toBe('medieval');
    expect(validEra(42)).toBe('medieval');
    expect(ERAS.filter((e) => ERA_INFO[e].ready)).toEqual(['medieval', 'modern']);
  });

  it('leaves Medieval villages exactly as before', () => {
    const a = new WorldGenerator(4242);
    const b = new WorldGenerator(4242, null, { era: 'medieval' });
    const { v, rx, rz } = findVillage(a);
    expect(JSON.stringify(b.village(rx, rz))).toBe(JSON.stringify(v));
    expect(v.era).toBeUndefined();
    expect(v.roads.every((r) => r.y === undefined)).toBe(true);
    const cx = v.x >> 4, cz = v.z >> 4;
    expect(Buffer.from(a.generate(cx, cz).blocks.buffer).equals(Buffer.from(b.generate(cx, cz).blocks.buffer))).toBe(true);
  }, 60000);

  it('builds Modern towns as a big street grid on graded asphalt with pavements and crossings', () => {
    const g = new WorldGenerator(4242, null, { era: 'modern' });
    const { v } = findVillage(g);
    expect(v.era).toBe('modern');
    expect(v.bounds.x1 - v.bounds.x0).toBeGreaterThan(120);
    expect(v.buildings.filter((b) => b.kind !== 'lamp').length).toBeGreaterThan(40);
    for (const k of ['house', 'park', 'field']) expect(v.buildings.some((b) => b.kind === k), k).toBe(true);
    expect(v.buildings.some((b) => b.kind === 'midrise' || b.kind === 'terrace' || b.kind === 'tower')).toBe(true);
    const kinds = new Set(v.roads.map((r) => r.k));
    for (const k of [RT.ASPHALT, RT.MARK, RT.PAVE, RT.CROSS, RT.ISLAND]) expect(kinds.has(k)).toBe(true);
    const byXZ = new Map(v.roads.map((r) => [`${r.x},${r.z}`, r.y!]));
    for (const r of v.roads) for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const n = byXZ.get(`${r.x + dx},${r.z + dz}`);
      if (n !== undefined) expect(Math.abs(n - r.y!)).toBeLessThanOrEqual(1);
    }
    const cx = v.x >> 4, cz = v.z >> 4;
    const raw = g.generate(cx, cz).blocks;
    const c = new ChunkData(cx, cz, raw.slice());
    const r = v.roads.find((q) => q.k === RT.ASPHALT && q.x >> 4 === cx && q.z >> 4 === cz)!;
    expect(bid(c.get(r.x & 15, r.y!, r.z & 15))).toBe(concreteId('black'));
    expect(c.get(r.x & 15, r.y! + 1, r.z & 15)).toBe(0);
    const again = new WorldGenerator(4242, null, { era: 'modern' }).generate(cx, cz).blocks;
    expect(Buffer.from(again.buffer).equals(Buffer.from(raw.buffer))).toBe(true);
  }, 60000);

  it('puts every Modern building on its road with a door, and lights the streets', () => {
    const g = new WorldGenerator(4242, null, { era: 'modern' });
    const { v } = findVillage(g);
    const lamps = v.buildings.filter((b) => b.kind === 'lamp');
    expect(lamps.length).toBeGreaterThan(2);
    const DOORED = new Set(['house', 'midrise', 'tower', 'terrace', 'farmhouse', 'library', 'smithy', 'farm']);
    const houses = v.buildings.filter((b) => DOORED.has(b.kind));
    expect(houses.length).toBeGreaterThan(3);
    const cache = new Map<string, ChunkData>();
    const at = (x: number, y: number, z: number) => { const k = `${x >> 4},${z >> 4}`; let c = cache.get(k); if (!c) { c = new ChunkData(x >> 4, z >> 4, g.generate(x >> 4, z >> 4).blocks.slice()); cache.set(k, c); } return c.get(x & 15, y, z & 15); };
    for (const b of houses.slice(0, 14)) {
      let found = false;
      for (let u = -Math.floor(b.w / 2); u < b.w - Math.floor(b.w / 2) && !found; u++) found = bid(at(b.ox + b.ux * u, b.y + 1, b.oz + b.uz * u)) === B.OAK_DOOR;
      expect(found, `${b.kind} at ${b.ox},${b.oz}`).toBe(true);
    }
  }, 120000);

  it('has well-formed templates', () => {
    for (const t of Object.values(MODERN_TEMPLATES)) {
      for (const layer of t.layers) {
        expect(layer.length, t.id).toBe(t.d);
        for (const row of layer) {
          expect(row.length, `${t.id} ${row}`).toBe(t.w);
          for (const ch of row) expect(t.key[ch], `${t.id} '${ch}'`).not.toBeUndefined();
        }
      }
      expect(t.layers[1][0][Math.floor(t.w / 2)], t.id).toBe('D');
      for (const cell of Object.values(t.key)) if (cell && 'b' in cell) expect(cell.b === 0 || !!BLOCKS[cell.b], `${t.id} ${cell.b}`).toBe(true);
    }
  });

  it('grades the street grid and tiles it correctly', () => {
    const raw = [[60, 70, 100], [64, 66, 70], [66, 66, 66]];
    const g = gradeGrid(raw, 1, 1, 12);
    expect(g[1][1]).toBe(66);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i < 2) expect(Math.abs(g[i + 1][j] - g[i][j])).toBeLessThanOrEqual(12);
      if (j < 2) expect(Math.abs(g[i][j + 1] - g[i][j])).toBeLessThanOrEqual(12);
    }
    const skip = raw.map((r) => r.map((v) => v === 100));
    expect(gradeGrid(raw, 1, 1, 12, skip)[0][1]).toBe(70);
    for (let t = 4; t < BLOCK_P - 3; t++) expect(Math.abs(segY(60, 72, t) - segY(60, 72, t - 1))).toBeLessThanOrEqual(1);
    expect(segY(60, 72, 3)).toBe(60);
    expect(segY(60, 72, BLOCK_P - 3)).toBe(72);
    expect(segTile(10, 3)).toBe(RT.PAVE);
    expect(segTile(4, 0)).toBe(RT.CROSS);
    expect(segTile(8, 0)).toBe(RT.MARK);
    expect(segTile(10, 0)).toBe(RT.ASPHALT);
    const all = { e: true, w: true, s: true, n: true };
    expect(nodeTile(0, 0, all, true)).toBe(RT.ISLAND);
    expect(nodeTile(3, 3, all, false)).toBe(RT.PAVE);
    expect(nodeTile(3, 0, all, false)).toBe(RT.ASPHALT);
    expect(nodeTile(3, 0, { ...all, e: false }, false)).toBe(RT.PAVE);
  });

  it('grades from towers in the centre to farms on the edge, with furnished, varied interiors', () => {
    let v = null as ReturnType<WorldGenerator['village']>, g = null as unknown as WorldGenerator;
    for (const seed of [4242, 77, 9001, 31337]) {
      g = new WorldGenerator(seed, null, { era: 'modern' });
      for (let r = 0; r < 10 && !v?.buildings.some((b) => b.kind === 'tower'); r++) for (let rz = -r; rz <= r; rz++) for (let rx = -r; rx <= r; rx++) { const q = g.village(rx, rz); if (q?.buildings.some((b) => b.kind === 'tower')) v = q; }
      if (v) break;
    }
    expect(v).not.toBeNull();
    const d = (b: { ox: number; oz: number }) => Math.hypot(b.ox - v!.x, b.oz - v!.z);
    const mean = (k: string) => { const l = v!.buildings.filter((b) => b.kind === k); return l.reduce((a, b) => a + d(b), 0) / Math.max(1, l.length); };
    expect(mean('tower')).toBeLessThan(mean('house'));
    expect(mean('house')).toBeLessThan(mean('field'));
    const towers = v!.buildings.filter((b) => b.kind === 'tower');
    expect(Math.max(...towers.map((b) => b.h ?? 0))).toBeGreaterThanOrEqual(10);
    const houses = v!.buildings.filter((b) => b.kind === 'house').slice(0, 2);
    const interior = (b: (typeof houses)[0]) => {
      const out: number[] = [];
      for (let vv = 1; vv < b.d - 1; vv++) for (let u = -2; u <= 2; u++) for (let k = 1; k <= 2; k++) {
        const x = b.ox + b.ux * u + b.vx * vv, z = b.oz + b.uz * u + b.vz * vv;
        out.push(new ChunkData(x >> 4, z >> 4, g.generate(x >> 4, z >> 4).blocks.slice()).get(x & 15, b.y + k, z & 15));
      }
      return out;
    };
    const [a, b] = houses.map(interior);
    expect(a.filter((q) => q !== 0).length).toBeGreaterThan(3);
    expect(a.join()).not.toBe(b.join());
  }, 120000);

  it('keeps village regions the same size', () => {
    expect(VILLAGE_REGION).toBe(384);
    expect(planVillage(1, 0, 0, () => ({ height: 70, biome: { id: 'ocean' } }) as never, 'modern')).toBeNull();
    expect(planVillage(1, 1, 0, () => ({ height: 70, biome: { id: 'plains' } }) as never, 'modern')).toBeNull();
  });
});

describe('v62 nature, trails and worn paths', () => {
  it('adds roots, moss, rocks and ground cover at level 22 only', async () => {
    const { CB } = await import('../src/core/blocks');
    const g = new WorldGenerator(4242, null, { realistic: true });
    const count = (lv: number) => {
      const seen = new Set<number>();
      for (let cz = -6; cz < 6; cz++) for (let cx = -6; cx < 6; cx++) for (const v of g.generate(cx, cz, lv).blocks) seen.add(bid(v));
      return seen;
    };
    const a = count(22), b = count(21);
    expect(a.has(CB.ROOTED_DIRT)).toBe(true);
    expect([CB.MOSS_CARPET, CB.MOSS_BLOCK].some((q) => a.has(q))).toBe(true);
    expect(b.has(CB.ROOTED_DIRT)).toBe(false);
  }, 120000);

  it('links neighbouring villages with dirt trails', async () => {
    const { DIRT_PATH } = await import('../src/core/blocks');
    const g = new WorldGenerator(4242);
    let pts: [number, number][] | null = null;
    for (let rz = -3; rz <= 3 && !pts?.length; rz++) for (let rx = -3; rx <= 3 && !pts?.length; rx++) for (const dir of [0, 1] as const) { const p = (g as unknown as { trailPoints(a: number, b: number, d: 0 | 1): [number, number][] | null }).trailPoints(rx, rz, dir); if (p && p.length > 40) { pts = p; break; } }
    expect(pts).not.toBeNull();
    let paths = 0;
    for (const [x, z] of pts!.slice(10, 60)) {
      const c = new ChunkData(x >> 4, z >> 4, g.generate(x >> 4, z >> 4).blocks.slice());
      for (let y = 40; y < 200; y++) { const q = bid(c.get(x & 15, y, z & 15)); if (q === DIRT_PATH || q === B.SPRUCE_PLANKS || q === B.GRAVEL || q === B.SANDSTONE) { paths++; break; } }
    }
    expect(paths).toBeGreaterThan(30);
  }, 120000);

  it('wears grass into coarse dirt and then a path where players walk, unless turned off', async () => {
    const { DIRT_PATH, sp } = await import('../src/core/blocks');
    const { sim, run } = world(5);
    sim.settings.border = 0;
    const p = newPlayer('w', 'Walker', 'survival', { x: 0.5, y: 0, z: 0.5 });
    sim.addPlayer(p);
    const X = 3000;
    let y = 200; while (y > 0 && sim.store.getBlock(X, y, 0) === 0) y--;
    for (let x = X - 3; x <= X + 3; x++) sim.store.setBlock(x, y, 0, B.GRASS);
    p.x = X - 3 + 0.5; p.y = y + 1; p.z = 0.5;
    for (let n = 0; n < 400; n++) { const nx = X - 3 + 0.5 + (n % 7); sim.move(p, nx, y + 1, 0.5, 0, 0, 1); }
    const tops = [-3, -2, -1, 0, 1, 2, 3].map((d) => sim.store.getBlock(X + d, y, 0));
    expect(tops.some((t) => t === sp(B.DIRT, 1) || bid(t) === DIRT_PATH)).toBe(true);
    expect(run(p, '/gamerule wornTrails false')).toMatch(/permission/);
  }, 60000);

  it('fits the default border around worlds that are already bigger', async () => {
    const { fitBorder } = await import('../src/core/dimension');
    expect(fitBorder([[0, 0], [100, -50]])).toBeUndefined();
    expect(fitBorder([[1000, 0]])).toBe(34000);
    expect(fitBorder([], [{ x: -20000, z: 5 }])).toBe(42000);
    expect(fitBorder([[30000, 0]])).toBeUndefined();
  });
});

describe('v62 chunk worker start-up', () => {
  it('keeps the texture atlas from its init message, so new worlds load without a later atlas update', async () => {
    const posted: { t: string; id?: number; message?: string }[] = [];
    const scope = { postMessage: (m: { t: string }) => posted.push(m), onmessage: null as ((e: { data: unknown }) => void) | null };
    (globalThis as unknown as { self: unknown }).self = scope;
    await import('../src/workers/ChunkWorker');
    scope.onmessage!({ data: { t: 'init', seed: 7, atlas: { size: 1 } } });
    scope.onmessage!({ data: { t: 'gen', id: 1, cx: 0, cz: 0, level: 22 } });
    for (let i = 0; i < 200 && !posted.length; i++) await new Promise((r) => setTimeout(r, 25));
    expect(posted[0]?.t, posted[0]?.message).toBe('gen');
  }, 60000);
});

describe('v62.1 climate continuity', () => {
  it('never puts snowy biomes against hot ones in new chunks', () => {
    const HOT = new Set(['desert', 'jungle', 'savanna', 'badlands', 'warm_ocean']);
    const COLD = new Set(['snowy_tundra', 'snowy_mountains', 'ice_spikes']);
    for (const seed of [4242, 777]) {
      const g = new WorldGenerator(seed);
      const N = 160, step = 24, ids: string[] = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ids.push(g.column((i - N / 2) * step, (j - N / 2) * step).biome.id);
      let bad = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [di, dj] of [[1, 0], [0, 1]]) {
        if (i + di >= N || j + dj >= N) continue;
        const a = ids[j * N + i], b = ids[(j + dj) * N + i + di];
        if ((HOT.has(a) && COLD.has(b)) || (HOT.has(b) && COLD.has(a))) bad++;
      }
      expect(bad, `seed ${seed}`).toBe(0);
    }
  }, 120000);
});
