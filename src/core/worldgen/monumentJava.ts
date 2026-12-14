import type { Rng } from '../rng';

export interface MonumentApi {
  set(x: number, y: number, z: number, v: number): void;
  get(x: number, y: number, z: number): number | undefined;
  found(x: number, y: number, z: number, v: number): void;
  mob(x: number, y: number, z: number, type: string): void;
}

export interface MonumentBlocks { gray: number; light: number; black: number; lamp: number; gold: number; sponge: number; air: number }

const DOWN = 0, UP = 1, NORTH = 2, SOUTH = 3, WEST = 4, EAST = 5;
const STEP: [number, number, number][] = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const OPP = [UP, DOWN, SOUTH, NORTH, EAST, WEST];
export const ROOF = 1003, LEFT_WING = 1001, RIGHT_WING = 1002;

export class Room {
  links: (Room | null)[] = [null, null, null, null, null, null];
  open = [false, false, false, false, false, false];
  claimed = false;
  source = false;
  scan = 0;
  constructor(readonly index: number) {}
  link(d: number, o: Room): void { this.links[d] = o; o.links[OPP[d]] = this; }
  refresh(): void { for (let i = 0; i < 6; i++) this.open[i] = this.links[i] !== null; }
  reaches(scan: number): boolean {
    if (this.source) return true;
    this.scan = scan;
    for (let i = 0; i < 6; i++) { const o = this.links[i]; if (o && this.open[i] && o.scan !== scan && o.reaches(scan)) return true; }
    return false;
  }
  get special(): boolean { return this.index >= 75; }
  get openings(): number { return this.open.filter(Boolean).length; }
}

export const roomIndex = (x: number, y: number, z: number) => y * 25 + z * 5 + x;

export interface MonumentPlan { rooms: Room[]; source: Room; core: Room; placed: { kind: string; room: Room; design?: number }[]; wings: [number, number] }

export function planMonument(r: Rng): MonumentPlan {
  const grid: (Room | null)[] = new Array(75).fill(null);
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) { grid[roomIndex(x, 0, z)] = new Room(roomIndex(x, 0, z)); grid[roomIndex(x, 1, z)] = new Room(roomIndex(x, 1, z)); }
  for (let x = 1; x < 4; x++) for (let z = 0; z < 2; z++) grid[roomIndex(x, 2, z)] = new Room(roomIndex(x, 2, z));
  const source = grid[roomIndex(2, 0, 0)]!;
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) for (let y = 0; y < 3; y++) {
    const here = grid[roomIndex(x, y, z)];
    if (!here) continue;
    for (let d = 0; d < 6; d++) {
      const [dx, dy, dz] = STEP[d], nx = x + dx, ny = y + dy, nz = z + dz;
      if (nx < 0 || nx >= 5 || nz < 0 || nz >= 5 || ny < 0 || ny >= 3) continue;
      const there = grid[roomIndex(nx, ny, nz)];
      if (there) here.link(nz === z ? d : OPP[d], there);
    }
  }
  const roof = new Room(ROOF), left = new Room(LEFT_WING), right = new Room(RIGHT_WING);
  grid[roomIndex(2, 2, 0)]!.link(UP, roof);
  grid[roomIndex(0, 1, 0)]!.link(SOUTH, left);
  grid[roomIndex(4, 1, 0)]!.link(SOUTH, right);
  roof.claimed = left.claimed = right.claimed = true;
  source.source = true;
  const core = grid[roomIndex(r.int(4), 0, 2)]!;
  const e = core.links[EAST]!, n = core.links[NORTH]!;
  for (const q of [core, e, n, e.links[NORTH]!, core.links[UP]!, e.links[UP]!, n.links[UP]!, e.links[NORTH]!.links[UP]!]) q.claimed = true;
  const rooms: Room[] = [];
  for (const q of grid) if (q) { q.refresh(); rooms.push(q); }
  roof.refresh();
  for (let i = rooms.length - 1; i > 0; i--) { const j = r.int(i + 1); [rooms[i], rooms[j]] = [rooms[j], rooms[i]]; }
  let scan = 1;
  for (const q of rooms) {
    let closed = 0, tries = 0;
    while (closed < 2 && tries < 5) {
      tries++;
      const f = r.int(6);
      if (!q.open[f]) continue;
      const o = q.links[f]!, of = OPP[f];
      q.open[f] = false; o.open[of] = false;
      if (q.reaches(scan++) && o.reaches(scan++)) closed++;
      else { q.open[f] = true; o.open[of] = true; }
    }
  }
  rooms.push(roof, left, right);
  source.claimed = true;
  const placed: MonumentPlan['placed'] = [{ kind: 'entry', room: source }, { kind: 'core', room: core }];
  const free = (q: Room, d: number) => q.open[d] && !q.links[d]!.claimed;
  for (const q of rooms) {
    if (q.claimed || q.special) continue;
    if (free(q, EAST) && free(q, UP) && free(q.links[EAST]!, UP)) {
      q.claimed = true; q.links[EAST]!.claimed = true; q.links[UP]!.claimed = true; q.links[EAST]!.links[UP]!.claimed = true;
      placed.push({ kind: 'xy', room: q });
    } else if (free(q, NORTH) && free(q, UP) && free(q.links[NORTH]!, UP)) {
      q.claimed = true; q.links[NORTH]!.claimed = true; q.links[UP]!.claimed = true; q.links[NORTH]!.links[UP]!.claimed = true;
      placed.push({ kind: 'yz', room: q });
    } else if (free(q, NORTH)) {
      q.claimed = true; q.links[NORTH]!.claimed = true;
      placed.push({ kind: 'z', room: q });
    } else if (free(q, EAST)) {
      q.claimed = true; q.links[EAST]!.claimed = true;
      placed.push({ kind: 'x', room: q });
    } else if (free(q, UP)) {
      q.claimed = true; q.links[UP]!.claimed = true;
      placed.push({ kind: 'y', room: q });
    } else if (!q.open[WEST] && !q.open[EAST] && !q.open[NORTH] && !q.open[SOUTH] && !q.open[UP]) {
      q.claimed = true;
      placed.push({ kind: 'top', room: q });
    } else {
      q.claimed = true;
      placed.push({ kind: 'simple', room: q, design: r.int(3) });
    }
  }
  const wing = r.nextU32();
  return { rooms, source, core, placed, wings: [wing & 1, (wing + 1) & 1] };
}

export function buildMonument(api: MonumentApi, k: MonumentBlocks, r: Rng, plan: MonumentPlan = planMonument(r)): MonumentPlan {
  const { gray: G, light: L, black: K, lamp: LMP } = k;
  let ox = 0, oy = 0, oz = 0;
  const at = (x0: number, y0: number, z0: number) => { ox = x0; oy = y0; oz = z0; };
  const put = (v: number, x: number, y: number, z: number) => api.set(ox + x, oy + y, oz + z, v);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number) => {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) put(v, x, y, z);
  };
  const water = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => box(x0, y0, z0, x1, y1, z1, k.air);
  const onWater = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, v: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (api.get(ox + x, oy + y, oz + z) === k.air) put(v, x, y, z);
  };
  const floor = (xo: number, zo: number, down: boolean) => {
    if (!down) { box(xo, 0, zo, xo + 7, 0, zo + 7, G); return; }
    box(xo, 0, zo, xo + 2, 0, zo + 7, G); box(xo + 5, 0, zo, xo + 7, 0, zo + 7, G);
    box(xo + 3, 0, zo, xo + 4, 0, zo + 2, G); box(xo + 3, 0, zo + 5, xo + 4, 0, zo + 7, G);
    box(xo + 3, 0, zo + 2, xo + 4, 0, zo + 2, L); box(xo + 3, 0, zo + 5, xo + 4, 0, zo + 5, L);
    box(xo + 2, 0, zo + 3, xo + 2, 0, zo + 4, L); box(xo + 5, 0, zo + 3, xo + 5, 0, zo + 4, L);
  };
  const ring = (x0: number, x1: number, z0: number, z1: number, y: number, v: number) => {
    box(x0, y, z0, x0, y, z1, v); box(x1, y, z0, x1, y, z1, v); box(x0 + 1, y, z0, x1, y, z0, v); box(x0 + 1, y, z1, x1 - 1, y, z1, v);
  };

  at(0, 0, 0);
  water(0, 0, 0, 58, 25, 58);
  for (const [flip, xo] of [[false, 0], [true, 33]] as const) {
    box(xo, 0, 0, xo + 24, 0, 20, G);
    water(xo, 1, 0, xo + 24, 10, 20);
    for (let i = 0; i < 4; i++) {
      box(xo + i, i + 1, i, xo + i, i + 1, 20, L);
      box(xo + i + 7, i + 5, i + 7, xo + i + 7, i + 5, 20, L);
      box(xo + 17 - i, i + 5, i + 7, xo + 17 - i, i + 5, 20, L);
      box(xo + 24 - i, i + 1, i, xo + 24 - i, i + 1, 20, L);
      box(xo + i + 1, i + 1, i, xo + 23 - i, i + 1, i, L);
      box(xo + i + 8, i + 5, i + 7, xo + 16 - i, i + 5, i + 7, L);
    }
    box(xo + 4, 4, 4, xo + 6, 4, 20, G); box(xo + 7, 4, 4, xo + 17, 4, 6, G); box(xo + 18, 4, 4, xo + 20, 4, 20, G); box(xo + 11, 8, 11, xo + 13, 8, 20, G);
    for (const z of [12, 15, 18]) put(L, xo + 12, 9, z);
    const lp = xo + (flip ? 19 : 5), rp = xo + (flip ? 5 : 19);
    for (let z = 20; z >= 5; z -= 3) put(L, lp, 5, z);
    for (let z = 19; z >= 7; z -= 3) put(L, rp, 5, z);
    for (let i = 0; i < 4; i++) put(L, flip ? xo + 24 - (17 - i * 3) : xo + 17 - i * 3, 5, 5);
    put(L, rp, 5, 5);
    box(xo + 11, 1, 12, xo + 13, 7, 12, G); box(xo + 12, 1, 11, xo + 12, 7, 13, G);
  }
  water(25, 0, 0, 32, 8, 20);
  for (let i = 0; i < 4; i++) {
    const z = 5 + i * 4;
    box(24, 2, z, 24, 4, z, L); box(22, 4, z, 23, 4, z, L); put(L, 25, 5, z); put(L, 26, 6, z); put(LMP, 26, 5, z);
    box(33, 2, z, 33, 4, z, L); box(34, 4, z, 35, 4, z, L); put(L, 32, 5, z); put(L, 31, 6, z); put(LMP, 31, 5, z);
    box(27, 6, z, 30, 6, z, G);
  }
  box(15, 0, 21, 42, 0, 21, G); water(26, 1, 21, 31, 3, 21);
  for (const [a, b, y] of [[21, 36, 12], [17, 40, 11], [16, 41, 10], [15, 42, 7], [16, 41, 6], [17, 40, 5], [21, 36, 4], [22, 26, 3], [31, 35, 3], [23, 25, 2], [32, 34, 2]]) box(a, y, 21, b, y === 7 ? 9 : y, 21, G);
  box(28, 4, 20, 29, 4, 21, L);
  for (const [x, y] of [[27, 3], [30, 3], [26, 2], [31, 2], [25, 1], [32, 1]]) put(L, x, y, 21);
  for (let i = 0; i < 7; i++) { put(K, 28 - i, 6 + i, 21); put(K, 29 + i, 6 + i, 21); }
  for (let i = 0; i < 4; i++) { put(K, 28 - i, 9 + i, 21); put(K, 29 + i, 9 + i, 21); }
  put(K, 28, 12, 21); put(K, 29, 12, 21);
  for (let i = 0; i < 3; i++) for (const y of [8, 9]) { put(K, 22 - i * 2, y, 21); put(K, 35 + i * 2, y, 21); }
  water(15, 13, 21, 42, 15, 21);
  for (const [a, b, y] of [[15, 15, 6], [16, 16, 5], [17, 20, 4], [21, 21, 3], [22, 22, 2], [23, 24, 1], [42, 42, 6], [41, 41, 5], [37, 40, 4], [36, 36, 3], [33, 34, 1], [35, 35, 2]]) water(a, 1, 21, b, y, 21);
  box(21, 0, 22, 36, 0, 36, G); water(21, 1, 22, 36, 23, 36);
  for (let i = 0; i < 4; i++) {
    box(21 + i, 13 + i, 21 + i, 36 - i, 13 + i, 21 + i, L); box(21 + i, 13 + i, 36 - i, 36 - i, 13 + i, 36 - i, L);
    box(21 + i, 13 + i, 22 + i, 21 + i, 13 + i, 35 - i, L); box(36 - i, 13 + i, 22 + i, 36 - i, 13 + i, 35 - i, L);
  }
  box(25, 16, 25, 32, 16, 32, G);
  for (const [x, z] of [[25, 25], [32, 25], [25, 32], [32, 32]]) box(x, 17, z, x, 19, z, L);
  for (const [a, b, c, d] of [[26, 26, 27, 27], [26, 31, 27, 30], [31, 31, 30, 30], [31, 26, 30, 27]]) { put(L, a, 20, b); put(L, c, 21, d); put(LMP, c, 20, d); }
  box(28, 21, 27, 29, 21, 27, G); box(27, 21, 28, 27, 21, 29, G); box(28, 21, 30, 29, 21, 30, G); box(30, 21, 28, 30, 21, 29, G);
  box(0, 0, 21, 6, 0, 57, G); water(0, 1, 21, 6, 7, 57); box(4, 4, 21, 6, 4, 53, G);
  for (let i = 0; i < 4; i++) box(i, i + 1, 21, i, i + 1, 57 - i, L);
  for (let z = 23; z < 53; z += 3) put(L, 5, 5, z);
  put(L, 5, 5, 52); box(4, 1, 52, 6, 3, 52, G); box(5, 1, 51, 5, 3, 53, G);
  box(51, 0, 21, 57, 0, 57, G); water(51, 1, 21, 57, 7, 57); box(51, 4, 21, 53, 4, 53, G);
  for (let i = 0; i < 4; i++) box(57 - i, i + 1, 21, 57 - i, i + 1, 57 - i, L);
  for (let z = 23; z < 53; z += 3) put(L, 52, 5, z);
  put(L, 52, 5, 52); box(51, 1, 52, 53, 3, 52, G); box(52, 1, 51, 52, 3, 53, G);
  box(7, 0, 51, 50, 0, 57, G); water(7, 1, 51, 50, 10, 57);
  for (let i = 0; i < 4; i++) box(i + 1, i + 1, 57 - i, 56 - i, i + 1, 57 - i, L);
  box(7, 0, 21, 13, 0, 50, G); water(7, 1, 21, 13, 10, 50); box(11, 8, 21, 13, 8, 53, G);
  for (let i = 0; i < 4; i++) box(i + 7, i + 5, 21, i + 7, i + 5, 54, L);
  for (let z = 21; z <= 45; z += 3) put(L, 12, 9, z);
  box(44, 0, 21, 50, 0, 50, G); water(44, 1, 21, 50, 10, 50); box(44, 8, 21, 46, 8, 53, G);
  for (let i = 0; i < 4; i++) box(50 - i, i + 5, 21, 50 - i, i + 5, 54, L);
  for (let z = 21; z <= 45; z += 3) put(L, 45, 9, z);
  box(14, 0, 44, 43, 0, 50, G); water(14, 1, 44, 43, 10, 50);
  for (let x = 12; x <= 45; x += 3) {
    put(L, x, 9, 45); put(L, x, 9, 52);
    if ([12, 18, 24, 33, 39, 45].includes(x)) for (const [y, z] of [[9, 47], [9, 50], [10, 45], [10, 46], [10, 51], [10, 52], [11, 47], [11, 50], [12, 48], [12, 49]]) put(L, x, y, z);
  }
  for (let i = 0; i < 3; i++) box(8 + i, 5 + i, 54, 49 - i, 5 + i, 54, G);
  box(11, 8, 54, 46, 8, 54, L); box(14, 8, 44, 43, 8, 53, G);
  box(14, 0, 21, 20, 0, 43, G); water(14, 1, 22, 20, 14, 43); box(18, 12, 22, 20, 12, 39, G); box(18, 12, 21, 20, 12, 21, L);
  for (let i = 0; i < 4; i++) box(i + 14, i + 9, 21, i + 14, i + 9, 43 - i, L);
  for (let z = 23; z <= 39; z += 3) put(L, 19, 13, z);
  box(37, 0, 21, 43, 0, 43, G); water(37, 1, 22, 43, 14, 43); box(37, 12, 22, 39, 12, 39, G); box(37, 12, 21, 39, 12, 21, L);
  for (let i = 0; i < 4; i++) box(43 - i, i + 9, 21, 43 - i, i + 9, 43 - i, L);
  for (let z = 23; z <= 39; z += 3) put(L, 38, 13, z);
  box(21, 0, 37, 36, 0, 43, G); water(21, 1, 37, 36, 14, 43); box(21, 12, 37, 36, 12, 39, G);
  for (let i = 0; i < 4; i++) box(15 + i, i + 9, 43 - i, 42 - i, i + 9, 43 - i, L);
  for (let x = 21; x <= 36; x += 3) put(L, x, 13, 38);
  for (let px = 0; px < 7; px++) {
    let pz = 0;
    while (pz < 7) {
      if (pz === 0 && px === 3) pz = 6;
      for (let w = 0; w < 4; w++) for (let d = 0; d < 4; d++) { put(L, px * 9 + w, 0, pz * 9 + d); api.found(px * 9 + w, -1, pz * 9 + d, L); }
      pz += px !== 0 && px !== 6 ? 6 : 1;
    }
  }
  for (let i = 0; i < 5; i++) {
    water(-1 - i, i * 2, -1 - i, -1 - i, 23, 58 + i); water(58 + i, i * 2, -1 - i, 58 + i, 23, 58 + i);
    water(-i, i * 2, -1 - i, 57 + i, 23, -1 - i); water(-i, i * 2, 58 + i, 57 + i, 23, 58 + i);
  }

  const room = (q: Room) => { const x = q.index % 5, z = Math.floor(q.index / 5) % 5, y = Math.floor(q.index / 25); at(9 + x * 8, y * 4, 22 + z * 8); };
  const holes = (q: Room, xo: number, zo: number, yo: number, w: number) => {
    if (q.open[SOUTH]) water(xo + 3, yo + 1, zo, xo + 4, yo + 2, zo);
    if (q.open[NORTH]) water(xo + 3, yo + 1, zo + 7, xo + 4, yo + 2, zo + 7);
    if (q.open[WEST]) water(xo, yo + 1, zo + 3, xo, yo + 2, zo + 4);
    if (q.open[EAST]) water(xo + w, yo + 1, zo + 3, xo + w, yo + 2, zo + 4);
  };
  for (const pr of plan.placed) {
    const q = pr.room;
    room(q);
    const upper = Math.floor(q.index / 25) > 0;
    if (pr.kind === 'entry') {
      box(0, 3, 0, 2, 3, 7, L); box(5, 3, 0, 7, 3, 7, L); box(0, 2, 0, 1, 2, 7, L); box(6, 2, 0, 7, 2, 7, L);
      box(0, 1, 0, 0, 1, 7, L); box(7, 1, 0, 7, 1, 7, L); box(0, 1, 7, 7, 3, 7, L); box(1, 1, 0, 2, 3, 0, L); box(5, 1, 0, 6, 3, 0, L);
      if (q.open[NORTH]) water(3, 1, 7, 4, 2, 7);
      if (q.open[WEST]) water(0, 1, 3, 1, 2, 4);
      if (q.open[EAST]) water(6, 1, 3, 7, 2, 4);
    } else if (pr.kind === 'core') {
      onWater(1, 8, 0, 14, 8, 14, G);
      ring(0, 15, 0, 15, 7, L);
      for (let y = 1; y <= 6; y++) {
        const v = y === 2 || y === 6 ? G : L;
        for (const x of [0, 15]) { box(x, y, 0, x, y, 1, v); box(x, y, 6, x, y, 9, v); box(x, y, 14, x, y, 15, v); }
        box(1, y, 0, 1, y, 0, v); box(6, y, 0, 9, y, 0, v); box(14, y, 0, 14, y, 0, v); box(1, y, 15, 14, y, 15, v);
      }
      box(6, 3, 6, 9, 6, 9, K); box(7, 4, 7, 8, 5, 8, k.gold);
      for (const y of [3, 6]) for (const x of [6, 9]) { put(LMP, x, y, 6); put(LMP, x, y, 9); }
      for (const [x, z] of [[5, 6], [5, 9], [10, 6], [10, 9], [6, 5], [9, 5], [6, 10], [9, 10]]) box(x, 1, z, x, 2, z, L);
      for (const [x, z] of [[5, 5], [5, 10], [10, 5], [10, 10]]) box(x, 2, z, x, 6, z, L);
      box(5, 7, 1, 5, 7, 6, L); box(10, 7, 1, 10, 7, 6, L); box(5, 7, 9, 5, 7, 14, L); box(10, 7, 9, 10, 7, 14, L);
      box(1, 7, 5, 6, 7, 5, L); box(1, 7, 10, 6, 7, 10, L); box(9, 7, 5, 14, 7, 5, L); box(9, 7, 10, 14, 7, 10, L);
      for (const [x0, z0, x1, z1] of [[2, 2, 2, 3], [3, 2, 3, 2], [13, 2, 13, 3], [12, 2, 12, 2], [2, 12, 2, 13], [3, 13, 3, 13], [13, 12, 13, 13], [12, 13, 12, 13]]) box(x0, 1, z0, x1, 1, z1, L);
    } else if (pr.kind === 'x' || pr.kind === 'xy') {
      const west = q, east = q.links[EAST]!, xy = pr.kind === 'xy';
      if (upper) { floor(8, 0, east.open[DOWN]); floor(0, 0, west.open[DOWN]); }
      const wTop = xy ? west.links[UP]! : west, eTop = xy ? east.links[UP]! : east, cap = xy ? 8 : 4;
      if (!wTop.links[UP]) onWater(1, cap, 1, 7, cap, 6, G);
      if (!eTop.links[UP]) onWater(8, cap, 1, 14, cap, 6, G);
      if (!xy) {
        ring(0, 15, 0, 7, 3, L); ring(0, 15, 0, 7, 2, G); ring(0, 15, 0, 7, 1, L);
        box(5, 1, 0, 10, 1, 4, L); box(6, 2, 0, 9, 2, 3, G); box(5, 3, 0, 10, 3, 4, L); put(LMP, 6, 2, 3); put(LMP, 9, 2, 3);
      } else {
        for (let y = 1; y <= 7; y++) ring(0, 15, 0, 7, y, y === 2 || y === 6 ? G : L);
        box(2, 1, 3, 2, 7, 4, L); box(3, 1, 2, 4, 7, 2, L); box(3, 1, 5, 4, 7, 5, L); box(13, 1, 3, 13, 7, 4, L); box(11, 1, 2, 12, 7, 2, L); box(11, 1, 5, 12, 7, 5, L);
        box(5, 1, 3, 5, 3, 4, L); box(10, 1, 3, 10, 3, 4, L); box(5, 7, 2, 10, 7, 5, L);
        for (const [x, z] of [[5, 2], [10, 2], [5, 5], [10, 5]]) box(x, 5, z, x, 7, z, L);
        for (const [x, z] of [[6, 2], [9, 2], [6, 5], [9, 5]]) put(L, x, 6, z);
        box(5, 4, 3, 6, 4, 4, L); box(9, 4, 3, 10, 4, 4, L);
        for (const [x, z] of [[5, 2], [5, 5], [10, 2], [10, 5]]) put(LMP, x, 4, z);
      }
      for (const [rq, yo] of xy ? [[west, 0], [wTop, 4]] as const : [[west, 0]] as const) {
        if (rq.open[SOUTH]) water(3, yo + 1, 0, 4, yo + 2, 0);
        if (rq.open[NORTH]) water(3, yo + 1, 7, 4, yo + 2, 7);
        if (rq.open[WEST]) water(0, yo + 1, 3, 0, yo + 2, 4);
      }
      for (const [rq, yo] of xy ? [[east, 0], [eTop, 4]] as const : [[east, 0]] as const) {
        if (rq.open[SOUTH]) water(11, yo + 1, 0, 12, yo + 2, 0);
        if (rq.open[NORTH]) water(11, yo + 1, 7, 12, yo + 2, 7);
        if (rq.open[EAST]) water(15, yo + 1, 3, 15, yo + 2, 4);
      }
    } else if (pr.kind === 'y') {
      if (upper) floor(0, 0, q.open[DOWN]);
      const above = q.links[UP]!;
      if (!above.links[UP]) onWater(1, 8, 1, 6, 8, 6, G);
      ring(0, 7, 0, 7, 4, L);
      for (const [x0, z0, x1, z1] of [[2, 1, 2, 2], [1, 2, 1, 2], [5, 1, 5, 2], [6, 2, 6, 2], [2, 5, 2, 6], [1, 5, 1, 5], [5, 5, 5, 6], [6, 5, 6, 5]]) box(x0, 4, z0, x1, 4, z1, L);
      let d = q;
      for (let y = 1; y <= 5; y += 4) {
        for (const [side, z] of [[SOUTH, 0], [NORTH, 7]] as const) {
          if (d.open[side]) { box(2, y, z, 2, y + 2, z, L); box(5, y, z, 5, y + 2, z, L); box(3, y + 2, z, 4, y + 2, z, L); }
          else { box(0, y, z, 7, y + 2, z, L); box(0, y + 1, z, 7, y + 1, z, G); }
        }
        for (const [side, x] of [[WEST, 0], [EAST, 7]] as const) {
          if (d.open[side]) { box(x, y, 2, x, y + 2, 2, L); box(x, y, 5, x, y + 2, 5, L); box(x, y + 2, 3, x, y + 2, 4, L); }
          else { box(x, y, 0, x, y + 2, 7, L); box(x, y + 1, 0, x, y + 1, 7, G); }
        }
        d = above;
      }
    } else if (pr.kind === 'z' || pr.kind === 'yz') {
      const south = q, north = q.links[NORTH]!, yz = pr.kind === 'yz';
      if (upper) { floor(0, 8, north.open[DOWN]); floor(0, 0, south.open[DOWN]); }
      if (!yz) {
        if (!south.links[UP]) onWater(1, 4, 1, 6, 4, 7, G);
        if (!north.links[UP]) onWater(1, 4, 8, 6, 4, 14, G);
        for (const [y, v] of [[3, L], [2, G], [1, L]] as const) { box(0, y, 0, 0, y, 15, v); box(7, y, 0, 7, y, 15, v); box(1, y, 0, 7, y, 0, v); box(1, y, 15, 6, y, 15, v); }
        for (const [x0, y0, z0, x1, y1, z1] of [[1, 1, 1, 1, 1, 2], [6, 1, 1, 6, 1, 2], [1, 3, 1, 1, 3, 2], [6, 3, 1, 6, 3, 2], [1, 1, 13, 1, 1, 14], [6, 1, 13, 6, 1, 14], [1, 3, 13, 1, 3, 14], [6, 3, 13, 6, 3, 14],
          [2, 1, 6, 2, 3, 6], [5, 1, 6, 5, 3, 6], [2, 1, 9, 2, 3, 9], [5, 1, 9, 5, 3, 9], [3, 2, 6, 4, 2, 6], [3, 2, 9, 4, 2, 9], [2, 2, 7, 2, 2, 8], [5, 2, 7, 5, 2, 8]]) box(x0, y0, z0, x1, y1, z1, L);
        for (const [x, z] of [[2, 5], [5, 5], [2, 10], [5, 10]]) { put(LMP, x, 2, z); put(L, x, 3, z); }
      } else {
        const southUp = south.links[UP]!, northUp = north.links[UP]!;
        if (!southUp.links[UP]) onWater(1, 8, 1, 6, 8, 7, G);
        if (!northUp.links[UP]) onWater(1, 8, 8, 6, 8, 14, G);
        for (let y = 1; y <= 7; y++) { const v = y === 2 || y === 6 ? G : L; box(0, y, 0, 0, y, 15, v); box(7, y, 0, 7, y, 15, v); box(1, y, 0, 6, y, 0, v); box(1, y, 15, 6, y, 15, v); }
        for (let y = 1; y <= 7; y++) box(3, y, 7, 4, y, 8, y === 2 || y === 6 ? LMP : K);
        if (southUp.open[EAST]) { water(7, 5, 3, 7, 6, 4); box(5, 4, 2, 6, 4, 5, L); box(6, 1, 2, 6, 3, 2, L); box(6, 1, 5, 6, 3, 5, L); }
        if (southUp.open[WEST]) { water(0, 5, 3, 0, 6, 4); box(1, 4, 2, 2, 4, 5, L); box(1, 1, 2, 1, 3, 2, L); box(1, 1, 5, 1, 3, 5, L); }
        if (southUp.open[SOUTH]) water(3, 5, 0, 4, 6, 0);
        if (northUp.open[NORTH]) water(3, 5, 15, 4, 6, 15);
        if (northUp.open[WEST]) { water(0, 5, 11, 0, 6, 12); box(1, 4, 10, 2, 4, 13, L); box(1, 1, 10, 1, 3, 10, L); box(1, 1, 13, 1, 3, 13, L); }
        if (northUp.open[EAST]) { water(7, 5, 11, 7, 6, 12); box(5, 4, 10, 6, 4, 13, L); box(6, 1, 10, 6, 3, 10, L); box(6, 1, 13, 6, 3, 13, L); }
      }
      if (south.open[SOUTH]) water(3, 1, 0, 4, 2, 0);
      if (south.open[EAST]) water(7, 1, 3, 7, 2, 4);
      if (south.open[WEST]) water(0, 1, 3, 0, 2, 4);
      if (north.open[NORTH]) water(3, 1, 15, 4, 2, 15);
      if (north.open[WEST]) water(0, 1, 11, 0, 2, 12);
      if (north.open[EAST]) water(7, 1, 11, 7, 2, 12);
    } else if (pr.kind === 'top') {
      if (upper) floor(0, 0, q.open[DOWN]);
      if (!q.links[UP]) onWater(1, 4, 1, 6, 4, 6, G);
      for (let x = 1; x <= 6; x++) for (let z = 1; z <= 6; z++) if (r.int(3) !== 0) box(x, r.int(4) === 0 ? 2 : 3, z, x, 3, z, k.sponge);
      darkRing();
      if (q.open[SOUTH]) water(3, 1, 0, 4, 2, 0);
    } else {
      if (upper) floor(0, 0, q.open[DOWN]);
      if (!q.links[UP]) onWater(1, 4, 1, 6, 4, 6, G);
      const design = pr.design ?? 0;
      const pillar = design !== 0 && r.chance(0.5) && !q.open[DOWN] && !q.open[UP] && q.openings > 1;
      if (design === 0) {
        for (const [x0, z0, cx, cz, gx0, gz0, gx1, gz1] of [[0, 0, 1, 1, 0, 0, 0, 2], [5, 0, 6, 1, 7, 0, 7, 2], [0, 5, 1, 6, 0, 5, 0, 7], [5, 5, 6, 6, 7, 5, 7, 7]]) {
          box(x0, 1, z0, x0 + 2, 1, z0 + 2, L); box(x0, 3, z0, x0 + 2, 3, z0 + 2, L); box(gx0, 2, gz0, gx1, 2, gz1, G);
          box(x0 === 0 ? 1 : 5, 2, z0 === 0 ? 0 : 7, x0 === 0 ? 2 : 6, 2, z0 === 0 ? 0 : 7, G);
          put(LMP, cx, 2, cz);
        }
        if (q.open[SOUTH]) box(3, 3, 0, 4, 3, 0, L); else { box(3, 3, 0, 4, 3, 1, L); box(3, 2, 0, 4, 2, 0, G); box(3, 1, 0, 4, 1, 1, L); }
        if (q.open[NORTH]) box(3, 3, 7, 4, 3, 7, L); else { box(3, 3, 6, 4, 3, 7, L); box(3, 2, 7, 4, 2, 7, G); box(3, 1, 6, 4, 1, 7, L); }
        if (q.open[WEST]) box(0, 3, 3, 0, 3, 4, L); else { box(0, 3, 3, 1, 3, 4, L); box(0, 2, 3, 0, 2, 4, G); box(0, 1, 3, 1, 1, 4, L); }
        if (q.open[EAST]) box(7, 3, 3, 7, 3, 4, L); else { box(6, 3, 3, 7, 3, 4, L); box(7, 2, 3, 7, 2, 4, G); box(6, 1, 3, 7, 1, 4, L); }
      } else if (design === 1) {
        for (const [x, z] of [[2, 2], [2, 5], [5, 5], [5, 2]]) { box(x, 1, z, x, 3, z, L); put(LMP, x, 2, z); }
        for (const [x0, z0, x1, z1] of [[0, 0, 1, 0], [0, 1, 0, 1], [0, 7, 1, 7], [0, 6, 0, 6], [6, 7, 7, 7], [7, 6, 7, 6], [6, 0, 7, 0], [7, 1, 7, 1]]) box(x0, 1, z0, x1, 3, z1, L);
        for (const [x, z] of [[1, 0], [0, 1], [1, 7], [0, 6], [6, 7], [7, 6], [6, 0], [7, 1]]) put(G, x, 2, z);
        if (!q.open[SOUTH]) { box(1, 3, 0, 6, 3, 0, L); box(1, 2, 0, 6, 2, 0, G); box(1, 1, 0, 6, 1, 0, L); }
        if (!q.open[NORTH]) { box(1, 3, 7, 6, 3, 7, L); box(1, 2, 7, 6, 2, 7, G); box(1, 1, 7, 6, 1, 7, L); }
        if (!q.open[WEST]) { box(0, 3, 1, 0, 3, 6, L); box(0, 2, 1, 0, 2, 6, G); box(0, 1, 1, 0, 1, 6, L); }
        if (!q.open[EAST]) { box(7, 3, 1, 7, 3, 6, L); box(7, 2, 1, 7, 2, 6, G); box(7, 1, 1, 7, 1, 6, L); }
      } else {
        darkRing();
        holes(q, 0, 0, 0, 7);
      }
      if (pillar) { box(3, 1, 3, 4, 1, 4, L); box(3, 2, 3, 4, 2, 4, G); box(3, 3, 3, 4, 3, 4, L); }
    }
  }

  function darkRing(): void {
    ring(0, 7, 0, 7, 1, L); ring(0, 7, 0, 7, 2, K); ring(0, 7, 0, 7, 3, L);
    box(0, 1, 3, 0, 2, 4, K); box(7, 1, 3, 7, 2, 4, K); box(3, 1, 0, 4, 2, 0, K); box(3, 1, 7, 4, 2, 7, K);
  }

  for (const [i, x0] of [[0, 1], [1, 34]] as const) {
    at(x0, 1, 1);
    if (plan.wings[i] === 0) {
      for (let j = 0; j < 4; j++) box(10 - j, 3 - j, 20 - j, 12 + j, 3 - j, 20, L);
      box(7, 0, 6, 15, 0, 16, L); box(6, 0, 6, 6, 3, 20, L); box(16, 0, 6, 16, 3, 20, L); box(7, 1, 7, 7, 1, 20, L); box(15, 1, 7, 15, 1, 20, L);
      box(7, 1, 6, 9, 3, 6, L); box(13, 1, 6, 15, 3, 6, L); box(8, 1, 7, 9, 1, 7, L); box(13, 1, 7, 14, 1, 7, L); box(9, 0, 5, 13, 0, 5, L);
      box(10, 0, 7, 12, 0, 7, K); box(8, 0, 10, 8, 0, 12, K); box(14, 0, 10, 14, 0, 12, K);
      for (let z = 18; z >= 7; z -= 3) { put(LMP, 6, 3, z); put(LMP, 16, 3, z); }
      for (const [x, z] of [[10, 10], [12, 10], [10, 12], [12, 12]]) put(LMP, x, 0, z);
      put(LMP, 8, 3, 6); put(LMP, 14, 3, 6);
      for (const [x, z] of [[4, 4], [18, 4], [4, 18], [18, 18]]) { put(L, x, 2, z); put(LMP, x, 1, z); put(L, x, 0, z); }
      put(L, 9, 7, 20); put(L, 13, 7, 20);
      box(6, 0, 21, 7, 4, 21, L); box(15, 0, 21, 16, 4, 21, L);
      api.mob(x0 + 11, 1 + 2, 1 + 16, 'elderwarden');
    } else {
      box(9, 3, 18, 13, 3, 20, L); box(9, 0, 18, 9, 2, 18, L); box(13, 0, 18, 13, 2, 18, L);
      for (const x of [9, 13]) { put(L, x, 6, 20); put(LMP, x, 5, 20); put(L, x, 4, 20); }
      box(7, 3, 7, 15, 3, 14, L);
      for (const x of [10, 12]) {
        box(x, 0, 10, x, 6, 10, L); box(x, 0, 12, x, 6, 12, L);
        put(LMP, x, 0, 10); put(LMP, x, 0, 12); put(LMP, x, 4, 10); put(LMP, x, 4, 12);
      }
      for (const x of [8, 14]) { box(x, 0, 7, x, 2, 7, L); box(x, 0, 14, x, 2, 14, L); }
      box(8, 3, 8, 8, 3, 13, K); box(14, 3, 8, 14, 3, 13, K);
      api.mob(x0 + 11, 1 + 5, 1 + 13, 'elderwarden');
    }
  }

  at(22, 13, 22);
  box(2, -1, 2, 11, -1, 11, L); box(0, -1, 0, 1, -1, 11, G); box(12, -1, 0, 13, -1, 11, G); box(2, -1, 0, 11, -1, 1, G); box(2, -1, 12, 11, -1, 13, G);
  box(0, 0, 0, 0, 0, 13, L); box(13, 0, 0, 13, 0, 13, L); box(1, 0, 0, 12, 0, 0, L); box(1, 0, 13, 12, 0, 13, L);
  for (let i = 2; i <= 11; i += 3) { put(LMP, 0, 0, i); put(LMP, 13, 0, i); put(LMP, i, 0, 0); }
  box(2, 0, 3, 4, 0, 9, L); box(9, 0, 3, 11, 0, 9, L); box(4, 0, 9, 9, 0, 11, L);
  for (const [x, z] of [[5, 8], [8, 8], [10, 10], [3, 10]]) put(L, x, 0, z);
  box(3, 0, 3, 3, 0, 7, K); box(10, 0, 3, 10, 0, 7, K); box(6, 0, 10, 7, 0, 10, K);
  for (const x of [3, 10]) for (let z = 2; z <= 8; z += 3) box(x, 0, z, x, 2, z, L);
  box(5, 0, 10, 5, 2, 10, L); box(8, 0, 10, 8, 2, 10, L);
  box(6, -1, 7, 7, -1, 8, K);
  water(6, -1, 3, 7, -1, 4);
  api.mob(22 + 6, 13 + 1, 22 + 6, 'elderwarden');
  return plan;
}
