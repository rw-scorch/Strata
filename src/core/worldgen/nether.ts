import { CHUNK_SIZE, CHUNK_VOLUME } from '../constants';
import { Simplex } from '../noise';
import { Rng, hash2 } from '../rng';
import { B, X, XV, makeBlock } from '../blocks';
import { NETHER_HEIGHT, NETHER_LAVA } from '../dimension';
import { planNetherPortal, stampRuinedPortal, PORTAL_GRID } from './ruinedPortal';
import type { GenBlockEntity } from './WorldGenerator';
import { fortressesNear, bastionsNear, stampFortress } from './fortress';
import { stampBastion } from './bastion';
import { hugeFungus } from './fungus';
import { NETHER_DEPTH_LEVEL, FORTRESS2_LEVEL, BASTION2_LEVEL } from './genLevel';
import { javaBastionsNear, stampJavaBastion } from './bastionJava';
import { javaFortressesNear, stampJavaFortress } from './fortressJava';
import { FALLING } from '../sim/fluids';

const S = CHUNK_SIZE;
const RACK = X(XV.NETHERRACK), QUARTZ = X(XV.NETHER_QUARTZ_ORE), GOLD = X(XV.NETHER_GOLD_ORE), SOUL = X(XV.SOUL_SAND), SOIL = X(XV.SOUL_SOIL);
const BASALT = X(XV.BASALT), BLACK = X(XV.BLACKSTONE), BONE = X(XV.BONE_BLOCK);
const CNYL = X(XV.CRIMSON_NYLIUM), WNYL = X(XV.WARPED_NYLIUM), CSTEM = X(XV.CRIMSON_STEM), WSTEM = X(XV.WARPED_STEM);
const CWART = X(XV.NETHER_WART_BLOCK), WWART = X(XV.WARPED_WART_BLOCK);

export type NetherBiome = 'nether_wastes' | 'crimson_forest' | 'warped_forest' | 'soul_sand_valley' | 'basalt_deltas';
export const NETHER_BIOMES: NetherBiome[] = ['nether_wastes', 'crimson_forest', 'warped_forest', 'soul_sand_valley', 'basalt_deltas'];
const POINTS: [NetherBiome, number, number, number][] = [
  ['nether_wastes', 0, 0, 0], ['soul_sand_valley', 0, -0.5, 0], ['crimson_forest', 0.4, 0, 0], ['warped_forest', 0, 0.5, 0.375], ['basalt_deltas', -0.5, 0, 0.175],
];
export const NETHER_FOG: Record<NetherBiome, [number, number, number]> = {
  nether_wastes: [0.2, 0.031, 0.031], crimson_forest: [0.2, 0.012, 0.012], warped_forest: [0.102, 0.02, 0.102],
  soul_sand_valley: [0.106, 0.278, 0.271], basalt_deltas: [0.408, 0.373, 0.439],
};

export class NetherGen {
  private n3: Simplex;
  private n2: Simplex;
  private tN: Simplex;
  private hN: Simplex;
  constructor(private seed: number) {
    this.n3 = new Simplex(seed ^ 0x6e657468);
    this.n2 = new Simplex(seed ^ 0x736f756c);
    this.tN = new Simplex(seed ^ 0x74656d70);
    this.hN = new Simplex(seed ^ 0x68756d64);
  }

  biome(x: number, z: number): NetherBiome {
    const t = this.tN.fbm2(x * 0.0022, z * 0.0022, 2) * 1.4, h = this.hN.fbm2(x * 0.0022, z * 0.0022, 2) * 1.4;
    let best: NetherBiome = 'nether_wastes', bd = Infinity;
    for (const [b, pt, ph, off] of POINTS) { const d = (t - pt) ** 2 + (h - ph) ** 2 + off * off; if (d < bd) { bd = d; best = b; } }
    return best;
  }

  private density(x: number, y: number, z: number): number {
    const n = this.n3.fbm3(x * 0.011, y * 0.021, z * 0.011, 3);
    const bias = y < 34 ? ((34 - y) / 34) * 0.85 : y > 92 ? ((y - 92) / 32) * 1.3 : 0;
    const open = this.n2.fbm2(x * 0.004, z * 0.004, 2) * 0.12;
    return n + bias - 0.02 + open;
  }

  generate(cx: number, cz: number, level = 6): { blocks: Uint32Array; entities: GenBlockEntity[] } {
    const blocks = new Uint32Array(CHUNK_VOLUME);
    const entities: GenBlockEntity[] = [];
    const bx = cx * S, bz = cz * S;
    const NX = 5, NY = 17, SXZ = 4, SY = 8;
    const lat = new Float32Array(NX * NY * NX);
    for (let j = 0; j < NY; j++) for (let k = 0; k < NX; k++) for (let i = 0; i < NX; i++) lat[(j * NX + k) * NX + i] = this.density(bx + i * SXZ, j * SY, bz + k * SXZ);
    const idx = (x: number, y: number, z: number) => (y * S + z) * S + x;
    for (let y = 0; y < NETHER_HEIGHT; y++) {
      const j = Math.min(NY - 2, Math.floor(y / SY)), fy = (y - j * SY) / SY;
      for (let z = 0; z < S; z++) {
        const k = z >> 2, fz = (z & 3) / 4;
        for (let x = 0; x < S; x++) {
          const i = x >> 2, fx = (x & 3) / 4;
          const at = (a: number, b: number, c: number) => lat[((j + b) * NX + k + c) * NX + i + a];
          const l = (a: number, b: number, t: number) => a + (b - a) * t;
          const d = l(l(l(at(0, 0, 0), at(1, 0, 0), fx), l(at(0, 0, 1), at(1, 0, 1), fx), fz), l(l(at(0, 1, 0), at(1, 1, 0), fx), l(at(0, 1, 1), at(1, 1, 1), fx), fz), fy);
          let v = 0;
          if (y === 0 || y === NETHER_HEIGHT - 1) v = B.BEDROCK;
          else if ((y <= 3 && (hash2((bx + x) * 7 + y, bz + z, this.seed) & 3) < 4 - y) || (y >= NETHER_HEIGHT - 4 && (hash2((bx + x) * 5 + y, bz + z, this.seed) & 3) < y - (NETHER_HEIGHT - 5))) v = B.BEDROCK;
          else if (d > 0) v = RACK;
          else if (y <= NETHER_LAVA) v = B.LAVA;
          blocks[idx(x, y, z)] = v;
        }
      }
    }
    const get = (x: number, y: number, z: number) => (x < 0 || x >= S || z < 0 || z >= S || y < 0 || y >= NETHER_HEIGHT ? -1 : blocks[idx(x, y, z)]);
    const set = (x: number, y: number, z: number, v: number) => { if (x >= 0 && x < S && z >= 0 && z < S && y > 0 && y < NETHER_HEIGHT - 1) blocks[idx(x, y, z)] = v; };
    const biomes: NetherBiome[] = [];
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) biomes.push(this.biome(bx + x, bz + z));
    const bAt = (x: number, z: number) => biomes[Math.max(0, Math.min(15, z)) * S + Math.max(0, Math.min(15, x))];

    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const wx = bx + x, wz = bz + z, bio = bAt(x, z);
      const soul = this.n2.fbm2(wx * 0.013 + 40, wz * 0.013 - 17, 2);
      const grav = this.n2.fbm2(wx * 0.05 - 90, wz * 0.05 + 33, 2);
      const patch = this.n2.fbm2(wx * 0.08 + 300, wz * 0.08 - 120, 2);
      for (let y = NETHER_HEIGHT - 6; y > 4; y--) {
        if (blocks[idx(x, y, z)] !== RACK) continue;
        const up = blocks[idx(x, y + 1, z)], down = blocks[idx(x, y - 1, z)];
        if (bio === 'soul_sand_valley') {
          if (up === 0 || down === 0) set(x, y, z, patch > 0.1 ? SOIL : SOUL);
          else if (blocks[idx(x, y + 2, z)] === 0 || blocks[idx(x, y + 3, z)] === 0) set(x, y, z, SOUL);
          continue;
        }
        if (bio === 'basalt_deltas') {
          if (up === 0 || down === 0) set(x, y, z, patch > 0.15 ? BLACK : BASALT);
          else if (blocks[idx(x, y + 2, z)] === 0) set(x, y, z, BASALT);
          continue;
        }
        if (up === 0) {
          if (bio === 'crimson_forest') set(x, y, z, CNYL);
          else if (bio === 'warped_forest') set(x, y, z, WNYL);
          else if (soul > 0.42) { set(x, y, z, soul > 0.62 ? SOIL : SOUL); if (get(x, y - 1, z) === RACK) set(x, y - 1, z, SOUL); if (get(x, y - 2, z) === RACK) set(x, y - 2, z, SOUL); }
          else if (grav > 0.55 && y < 70) set(x, y, z, B.GRAVEL);
        } else if (up === B.LAVA && y >= NETHER_LAVA - 4 && (hash2(wx, wz + y * 131, this.seed) & 7) < 3) set(x, y, z, B.MAGMA_BLOCK);
        if (y >= NETHER_LAVA - 1 && y <= NETHER_LAVA + 1 && up === 0 && (hash2(wx * 3, wz * 5 + y, this.seed) & 7) < 2) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(x + dx, y, z + dz) === B.LAVA) { set(x, y, z, B.MAGMA_BLOCK); break; }
        }
      }
    }

    const rng = new Rng(hash2(cx, cz, this.seed ^ 0x51a7));
    const vein = (ore: number, count: number, size: number) => {
      for (let n = 0; n < count; n++) {
        let x = rng.int(S), y = 10 + rng.int(108), z = rng.int(S);
        for (let i = 0; i < size; i++) {
          if (get(x, y, z) === RACK) set(x, y, z, ore);
          x += rng.int(3) - 1; y += rng.int(3) - 1; z += rng.int(3) - 1;
        }
      }
    };
    const deep = level >= NETHER_DEPTH_LEVEL;
    const center0 = deep ? bAt(8, 8) : 'nether_wastes';
    if (deep) {
      const dbl = center0 === 'basalt_deltas' ? 2 : 1;
      vein(QUARTZ, 16 * dbl, 14);
      vein(GOLD, (center0 === 'nether_wastes' ? 14 : 10) * dbl, 10);
      for (let n = 0; n < 4; n++) {
        let x = rng.int(S), y = NETHER_LAVA - 4 + rng.int(10), z = rng.int(S);
        for (let i = 0; i < 26; i++) { if (get(x, y, z) === RACK) set(x, y, z, B.MAGMA_BLOCK); x += rng.int(3) - 1; y += rng.int(3) - 1; z += rng.int(3) - 1; }
      }
    } else {
      vein(QUARTZ, 12, 12);
      vein(GOLD, 8, 9);
    }
    if (level >= 7) {
      const dr = new Rng(hash2(cx, cz, this.seed ^ 0xdeb715));
      const DEBRIS = X(XV.ANCIENT_DEBRIS);
      const buried = (x: number, y: number, z: number) => { for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const v = get(x + a, y + b, z + c); if (v === 0 || v === B.LAVA) return false; } return true; };
      const place = (y0: number, size: number, hidden: boolean) => {
        let x = dr.int(S), y = y0, z = dr.int(S);
        for (let i = 0; i < size; i++) {
          if (get(x, y, z) === RACK && (!hidden || buried(x, y, z))) set(x, y, z, DEBRIS);
          x += dr.int(3) - 1; y += dr.int(3) - 1; z += dr.int(3) - 1;
        }
      };
      place(8 + dr.int(16), 1 + dr.int(3), true);
      if (dr.chance(0.5)) place(8 + dr.int(112), 1 + dr.int(2), false);
    }
    const center = bAt(8, 8);
    const floors = (x: number, z: number, lo = NETHER_LAVA + 1, hi = 118): number[] => {
      const out: number[] = [];
      for (let y = lo; y < hi; y++) { const g = get(x, y - 1, z); if (get(x, y, z) === 0 && g !== 0 && g !== B.LAVA && g !== -1) out.push(y); }
      return out;
    };
    const ceilings = (x: number, z: number): number[] => {
      const out: number[] = [];
      for (let y = NETHER_LAVA + 2; y < 120; y++) if (get(x, y, z) === 0 && get(x, y + 1, z) !== 0 && get(x, y + 1, z) !== B.LAVA) out.push(y);
      return out;
    };
    const glow = center === 'basalt_deltas' ? 1 : center === 'soul_sand_valley' ? 1 : deep && center === 'nether_wastes' ? 7 : 3;
    for (let n = 0; n < glow; n++) {
      const x = 2 + rng.int(12), z = 2 + rng.int(12);
      let y = 40 + rng.int(70);
      while (y < NETHER_HEIGHT - 4 && get(x, y, z) === 0) y++;
      if (get(x, y, z) === 0 || get(x, y - 1, z) !== 0) continue;
      set(x, y - 1, z, B.GLOWSTONE);
      for (let i = 0; i < 60; i++) {
        const gx = x + rng.int(5) - 2 + rng.int(3) - 1, gz = z + rng.int(5) - 2 + rng.int(3) - 1, gy = y - 1 - rng.int(5) - rng.int(3);
        if (get(gx, gy, gz) !== 0) continue;
        let touch = 0;
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (get(gx + dx, gy + dy, gz + dz) === B.GLOWSTONE) touch++;
        if (touch === 1) set(gx, gy, gz, B.GLOWSTONE);
      }
    }

    if (center === 'nether_wastes') {
      if (rng.chance(0.35)) {
        const x = 3 + rng.int(10), z = 3 + rng.int(10);
        for (const y of floors(x, z).reverse()) { if (get(x, y - 1, z) !== RACK) continue; for (let i = 0; i < 6; i++) { const fx = x + rng.int(5) - 2, fz = z + rng.int(5) - 2; if (get(fx, y, fz) === 0 && get(fx, y - 1, fz) === RACK) set(fx, y, fz, B.FIRE); } break; }
      }
      for (let i = 0; i < 4; i++) { const x = rng.int(S), z = rng.int(S); const fl = floors(x, z); if (fl.length && rng.chance(0.5)) { const y = fl[rng.int(fl.length)]; set(x, y, z, rng.chance(0.5) ? B.RED_MUSHROOM : B.BROWN_MUSHROOM); } }
    }

    if (deep) this.springs(rng, get, set, center);
    if (center === 'crimson_forest' || center === 'warped_forest') {
      const crimson = center === 'crimson_forest';
      const NYL = crimson ? CNYL : WNYL, STEM = crimson ? CSTEM : WSTEM, WART = crimson ? CWART : WWART;
      for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
        for (const y of floors(x, z)) {
          if (get(x, y - 1, z) !== NYL) continue;
          const r = rng.next();
          if (crimson) { if (r < 0.22) set(x, y, z, B.CRIMSON_ROOTS); else if (r < 0.26) set(x, y, z, B.CRIMSON_FUNGUS); else if (r < 0.27) set(x, y, z, B.WARPED_FUNGUS); }
          else { if (r < 0.16) set(x, y, z, B.WARPED_ROOTS); else if (r < 0.26) set(x, y, z, B.NETHER_SPROUTS); else if (r < 0.29) set(x, y, z, B.WARPED_FUNGUS); else if (r < 0.295) set(x, y, z, B.CRIMSON_FUNGUS);
            else if (r < 0.32) { const hgt = 1 + rng.int(8); for (let k = 0; k < hgt && get(x, y + k, z) === 0; k++) set(x, y + k, z, B.TWISTING_VINES); } }
        }
      }
      if (deep) {
        for (let t = 0; t < 8; t++) {
          const x = 4 + rng.int(8), z = 4 + rng.int(8);
          const fl = floors(x, z).filter((y) => get(x, y - 1, z) === NYL);
          if (fl.length) hugeFungus(get, set, rng, x, fl[rng.int(fl.length)], z, crimson, false, NETHER_HEIGHT - 2);
        }
      }
      const trees = deep ? 0 : 3 + rng.int(4);
      for (let t = 0; t < trees; t++) {
        const x = 3 + rng.int(10), z = 3 + rng.int(10);
        const fl = floors(x, z).filter((y) => get(x, y - 1, z) === NYL);
        if (!fl.length) continue;
        const y0 = fl[rng.int(fl.length)];
        let hgt = 4 + rng.int(10);
        if (rng.int(12) === 0) hgt *= 2;
        let room = 0;
        while (room < hgt + 3 && get(x, y0 + room, z) !== -1 && (get(x, y0 + room, z) === 0 || room === 0)) room++;
        if (room < 7) continue;
        hgt = Math.min(hgt, room - 3);
        for (let k = 0; k < hgt; k++) set(x, y0 + k, z, STEM);
        const capH = Math.max(3, Math.min(6, Math.round(hgt / 3) + 1));
        const rad = hgt > 9 ? 3 : 2;
        const top = y0 + hgt;
        for (let k = 0; k < capH; k++) {
          const yy = top - k;
          const rr = k === 0 ? rad - 1 : rad;
          for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) {
            const edge = Math.abs(dx) === rr || Math.abs(dz) === rr;
            if (Math.abs(dx) === rr && Math.abs(dz) === rr && rng.chance(0.6)) continue;
            if (k > 0 && !edge && k < capH - 1 && rng.chance(0.7)) continue;
            if (get(x + dx, yy, z + dz) !== 0 && !(dx === 0 && dz === 0)) continue;
            if (dx === 0 && dz === 0 && k > 0) continue;
            set(x + dx, yy, z + dz, rng.chance(0.06) ? B.SHROOMLIGHT : WART);
            if (crimson && edge && k === capH - 1 && rng.chance(0.25)) {
              const len = 1 + rng.int(4);
              for (let v = 1; v <= len && get(x + dx, yy - v, z + dz) === 0; v++) set(x + dx, yy - v, z + dz, B.WEEPING_VINES);
            }
          }
        }
      }
      if (crimson) {
        for (let n = 0; n < 10; n++) {
          const x = rng.int(S), z = rng.int(S);
          const cs = ceilings(x, z);
          if (!cs.length) continue;
          const y = cs[rng.int(cs.length)];
          const len = 1 + rng.int(8);
          for (let v = 0; v < len && get(x, y - v, z) === 0; v++) set(x, y - v, z, B.WEEPING_VINES);
        }
      }
    }

    if (center === 'soul_sand_valley' && deep) this.soulValley(rng, get, set, floors, ceilings);
    else if (center === 'soul_sand_valley') {
      for (let n = 0; n < 5; n++) {
        const x = rng.int(S), z = rng.int(S);
        const fl = floors(x, z);
        if (fl.length && get(x, fl[0] - 1, z) === SOIL && rng.chance(0.6)) set(x, fl[0], z, B.SOUL_FIRE);
      }
      if (rng.chance(0.25)) {
        const x = 2 + rng.int(12), z = 2 + rng.int(12);
        const fl = floors(x, z);
        if (fl.length) {
          const y = fl[0];
          let h = 0;
          while (h < 40 && get(x, y + h, z) === 0) h++;
          if (get(x, y + h, z) !== 0 && get(x, y + h, z) !== -1) for (let k = 0; k < h; k++) { set(x, y + k, z, BASALT); if (k < 2 || k > h - 3) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rng.chance(0.5) && get(x + dx, y + k, z + dz) === 0) set(x + dx, y + k, z + dz, BASALT); }
        }
      }
      if (rng.chance(0.12)) this.fossil(rng, get, set, floors);
    }

    if (center === 'basalt_deltas' && deep) this.deltas(rng, get, set, floors);
    else if (center === 'basalt_deltas') {
      for (let n = 0; n < 6; n++) {
        const x = 1 + rng.int(14), z = 1 + rng.int(14);
        const fl = floors(x, z);
        if (!fl.length) continue;
        const y = fl[rng.int(fl.length)];
        const r = 1 + rng.int(3);
        for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r * r + 1) continue;
          const px = x + dx, pz = z + dz, py = y - 1;
          const g = get(px, py, pz);
          if (g !== BASALT && g !== BLACK) continue;
          let walled = true;
          for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = get(px + ax, py, pz + az); if (w === 0 || w === -1) walled = false; }
          if (walled && get(px, py - 1, pz) !== 0) { set(px, py, pz, B.LAVA); for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = get(px + ax, py, pz + az); if (w !== B.LAVA && rng.chance(0.4)) set(px + ax, py, pz + az, B.MAGMA_BLOCK); } }
        }
      }
      for (let n = 0; n < 8; n++) {
        const x = rng.int(S), z = rng.int(S);
        const fl = floors(x, z);
        if (!fl.length) continue;
        const y = fl[rng.int(fl.length)];
        const h = 1 + rng.int(rng.chance(0.25) ? 9 : 4);
        for (let k = 0; k < h && get(x, y + k, z) === 0; k++) set(x, y + k, z, BASALT);
      }
    }

    const bio = (x: number, z: number) => this.biome(x, z);
    const java = level >= FORTRESS2_LEVEL;
    const forts = level >= 6 && !java ? fortressesNear(this.seed, bx - 8, bz - 8, bx + S + 8, bz + S + 8, level >= 7 ? bio : undefined).filter((f) => level >= f.minLevel) : [];
    const jforts = java ? javaFortressesNear(this.seed, bx - 8, bz - 8, bx + S + 8, bz + S + 8, bio) : [];
    const basts = level >= 7 && level < BASTION2_LEVEL ? bastionsNear(this.seed, bx - 8, bz - 8, bx + S + 8, bz + S + 8, bio) : [];
    const jbasts = level >= BASTION2_LEVEL ? javaBastionsNear(this.seed, bx - 8, bz - 8, bx + S + 8, bz + S + 8, bio) : [];
    if (center !== 'basalt_deltas' && !forts.length && !jforts.length && !basts.length && !jbasts.length) this.ruinedPortal(cx, cz, get, set, entities);
    for (const f of forts) stampFortress(f, bx, bz, S, set, get, entities);
    for (const f of jforts) stampJavaFortress(f, bx, bz, S, set, get, entities);
    for (const b of basts) stampBastion(b, bx, bz, S, set, get, entities);
    for (const b of jbasts) stampJavaBastion(b, bx, bz, S, set, get, entities);
    return { blocks, entities };
  }

  private springs(rng: Rng, get: Get, set: Put, center: NetherBiome): void {
    const wall = (v: number) => v === RACK || v === SOUL || v === SOIL || v === BLACK || v === BASALT || v === B.GRAVEL || v === B.MAGMA_BLOCK;
    const open = center === 'nether_wastes' ? 20 : center === 'basalt_deltas' ? 6 : 8;
    for (let n = 0; n < open + 8; n++) {
      const x = 1 + rng.int(14), y0 = 10 + rng.int(110), z = 1 + rng.int(14);
      for (let y = y0; y < Math.min(122, y0 + 24); y++) {
        if (!wall(get(x, y, z)) || !wall(get(x, y - 1, z)) || !wall(get(x, y + 1, z))) continue;
        const holes = DIR4.filter(([dx, dz]) => get(x + dx, y, z + dz) === 0);
        const solid = DIR4.filter(([dx, dz]) => wall(get(x + dx, y, z + dz))).length;
        if (n >= open) { if (holes.length === 0 && solid === 4) { set(x, y, z, B.LAVA); break; } continue; }
        if (holes.length !== 1 || solid !== 3) continue;
        set(x, y, z, B.LAVA);
        this.pour(get, set, x + holes[0][0], y, z + holes[0][1], holes[0]);
        break;
      }
    }
  }

  private pour(get: Get, set: Put, x: number, y: number, z: number, dir: [number, number]): void {
    if (get(x, y, z) !== 0) return;
    set(x, y, z, makeBlock(B.LAVA, 1));
    let fy = y - 1;
    if (get(x, fy, z) !== 0) {
      const nx = x + dir[0], nz = z + dir[1];
      if (get(nx, y, nz) === 0) set(nx, y, nz, makeBlock(B.LAVA, 2));
      return;
    }
    while (fy > NETHER_LAVA && get(x, fy, z) === 0) { set(x, fy, z, makeBlock(B.LAVA, FALLING | 1)); fy--; }
    const floor = fy + 1;
    if (get(x, fy, z) === B.LAVA || fy <= NETHER_LAVA) return;
    for (let r = 1; r <= 3; r++) for (const [dx, dz] of DIR4) {
      const px = x + dx * r, pz = z + dz * r;
      if (get(px, floor, pz) !== 0 || get(px, floor - 1, pz) === 0) break;
      set(px, floor, pz, makeBlock(B.LAVA, r));
    }
  }

  private soulValley(rng: Rng, get: Get, set: Put, floors: (x: number, z: number) => number[], ceilings: (x: number, z: number) => number[]): void {
    for (let n = 0; n < 8; n++) {
      const x = rng.int(S), z = rng.int(S);
      const fl = floors(x, z);
      if (fl.length && get(x, fl[0] - 1, z) === SOIL && rng.chance(0.7)) set(x, fl[0], z, B.SOUL_FIRE);
    }
    for (let n = 0; n < 10; n++) {
      const x = 2 + rng.int(12), z = 2 + rng.int(12);
      const cs = ceilings(x, z);
      if (!cs.length || !rng.chance(0.35)) continue;
      let y = cs[rng.int(cs.length)];
      const top = y;
      while (y > NETHER_LAVA && get(x, y, z) === 0) {
        set(x, y, z, BASALT);
        for (const [dx, dz] of DIR4) if (get(x + dx, y, z + dz) === 0 && (top - y < 2 || get(x, y - 1, z) !== 0 || get(x, y - 2, z) !== 0) && rng.chance(0.6)) set(x + dx, y, z + dz, BASALT);
        y--;
      }
    }
    if (rng.chance(0.18)) this.arch(rng, get, set, floors);
    if (rng.chance(0.3)) this.fossil15(rng, get, set, floors);
  }

  private arch(rng: Rng, get: Get, set: Put, floors: (x: number, z: number) => number[]): void {
    const alongX = rng.chance(0.5), span = 6 + rng.int(5);
    const a = 1 + rng.int(14 - span), c = 3 + rng.int(10);
    const [x0, z0, x1, z1] = alongX ? [a, c, a + span, c] : [c, a, c, a + span];
    const f0 = floors(x0, z0)[0], f1 = floors(x1, z1)[0];
    if (f0 === undefined || f1 === undefined || Math.abs(f0 - f1) > 3) return;
    const base = Math.min(f0, f1), rise = Math.round(span * 0.8) + rng.int(3);
    for (let i = 0; i <= span; i++) {
      const t = i / span, y = base + Math.round(Math.sin(t * Math.PI) * rise);
      const px = alongX ? x0 + i : x0, pz = alongX ? z0 : z0 + i;
      for (let k = 0; k < 2; k++) for (let w = 0; w < 2; w++) {
        const wx = alongX ? px : px + w, wz = alongX ? pz + w : pz;
        if (get(wx, y + k, wz) === 0) set(wx, y + k, wz, BASALT);
      }
      if (i === 0 || i === span) for (let yy = Math.min(y, i === 0 ? f0 : f1); yy < y; yy++) for (let w = 0; w < 2; w++) { const wx = alongX ? px : px + w, wz = alongX ? pz + w : pz; if (get(wx, yy, wz) === 0) set(wx, yy, wz, BASALT); }
    }
  }

  private fossil15(rng: Rng, get: Get, set: Put, floors: (x: number, z: number) => number[]): void {
    const kind = rng.int(3);
    if (kind === 0) { this.fossil(rng, get, set, floors); return; }
    const x = 4 + rng.int(8), z = 4 + rng.int(8);
    const fl = floors(x, z);
    if (!fl.length) return;
    const y = fl[0] - 1 - rng.int(2);
    const put = (dx: number, dy: number, dz: number) => { const v = get(x + dx, y + dy, z + dz); if (v !== -1 && v !== B.LAVA && v !== B.BEDROCK) set(x + dx, y + dy, z + dz, BONE); };
    if (kind === 1) {
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy < 4; dy++) {
        const shell = Math.abs(dx) === 2 || Math.abs(dz) === 2 || dy === 0 || dy === 3;
        if (!shell) continue;
        if ((dz === -2 && dy === 2 && Math.abs(dx) === 1) || (dz === -2 && dy === 1 && dx === 0)) continue;
        put(dx, dy, dz);
      }
      for (let dx = -1; dx <= 1; dx++) put(dx, 0, -3);
    } else {
      const len = 7 + rng.int(5), alongX = rng.chance(0.5);
      for (let i = 0; i < len; i++) {
        const h = Math.round(Math.sin((i / (len - 1)) * Math.PI) * 4) + 1;
        const u = i - (len >> 1);
        for (let k = 0; k <= h; k++) for (const side of [-1, 1]) if (i % 2 === 0) put(alongX ? u : side * Math.min(3, k), k, alongX ? side * Math.min(3, k) : u);
        put(alongX ? u : 0, h + 1, alongX ? 0 : u);
      }
    }
  }

  private deltas(rng: Rng, get: Get, set: Put, floors: (x: number, z: number) => number[]): void {
    const isBase = (v: number) => v === BASALT || v === BLACK || v === RACK || v === B.MAGMA_BLOCK;
    for (let n = 0; n < 12; n++) {
      const x = 2 + rng.int(12), z = 2 + rng.int(12);
      const fl = floors(x, z);
      if (!fl.length) continue;
      const y = fl[rng.int(fl.length)] - 1, r = 3 + rng.int(5), rim = rng.int(3);
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const d = dx * dx + dz * dz;
        if (d > r * r) continue;
        const px = x + dx, pz = z + dz;
        if (!isBase(get(px, y, pz)) || get(px, y + 1, pz) !== 0 || !isBase(get(px, y - 1, pz))) continue;
        let walled = true;
        for (const [ax, az] of DIR4) { const w = get(px + ax, y, pz + az); if (w !== B.LAVA && !isBase(w)) walled = false; }
        if (!walled) continue;
        set(px, y, pz, B.LAVA);
        if (rim) for (const [ax, az] of DIR4) { const w = get(px + ax, y, pz + az); if (isBase(w) && w !== B.MAGMA_BLOCK && rng.chance(0.55)) set(px + ax, y, pz + az, B.MAGMA_BLOCK); }
      }
    }
    const columns = (count: number, reach: () => number, height: () => number) => {
      for (let n = 0; n < count; n++) {
        const x = 3 + rng.int(10), z = 3 + rng.int(10);
        const fl = floors(x, z);
        if (!fl.length) continue;
        const y0 = fl[rng.int(fl.length)], R = reach(), H = height();
        for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
          const dist = Math.hypot(dx, dz);
          if (dist > R + 0.5) continue;
          let fy = -1;
          for (let yy = y0 + 2; yy >= y0 - 4; yy--) if (get(x + dx, yy, z + dz) === 0 && isBase(get(x + dx, yy - 1, z + dz))) { fy = yy; break; }
          if (fy < 0) continue;
          const h = Math.max(1, H - rng.int(3) - Math.round(dist));
          for (let k = 0; k < h && get(x + dx, fy + k, z + dz) === 0; k++) set(x + dx, fy + k, z + dz, BASALT);
        }
      }
    };
    columns(4, () => 1, () => 1 + rng.int(4));
    columns(2, () => 2 + rng.int(2), () => 5 + rng.int(6));
  }

  private fossil(rng: Rng, get: (x: number, y: number, z: number) => number, set: (x: number, y: number, z: number, v: number) => void, floors: (x: number, z: number) => number[]): void {
    const x = 4 + rng.int(8), z = 4 + rng.int(8);
    const fl = floors(x, z);
    if (!fl.length) return;
    const y = fl[0];
    const len = 5 + rng.int(6), ribs = 2 + rng.int(4);
    const alongX = rng.chance(0.5);
    for (let i = -Math.floor(len / 2); i <= Math.floor(len / 2); i++) {
      const sx = alongX ? x + i : x, sz = alongX ? z : z + i;
      set(sx, y + 2, sz, BONE);
    }
    for (let r = 0; r < ribs; r++) {
      const off = -Math.floor(len / 2) + 1 + Math.floor((r * (len - 2)) / Math.max(1, ribs - 1));
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const w = side * (1 + (k > 0 ? 1 : 0)), yy = y + 2 - k;
          const px = alongX ? x + off : x + w, pz = alongX ? z + w : z + off;
          if (get(px, yy, pz) === 0) set(px, yy, pz, BONE);
        }
      }
    }
  }

  private ruinedPortal(cx: number, cz: number, get: (x: number, y: number, z: number) => number, set: (x: number, y: number, z: number, v: number) => void, entities: GenBlockEntity[]): void {
    const bx = cx * S, bz = cz * S;
    for (const [ox, oz] of [[-24, -24], [40, -24], [-24, 40], [40, 40]]) {
      const rx = Math.floor((bx + ox) / PORTAL_GRID), rz = Math.floor((bz + oz) / PORTAL_GRID);
      const p = planNetherPortal(this.seed, rx, rz);
      if (!p || seen.has(p.seed)) continue;
      seen.add(p.seed);
      stampRuinedPortal(p, bx, bz, S, set, (x, y, z) => Math.max(0, get(x, y, z)), entities);
    }
    seen.clear();
  }
}

const seen = new Set<number>();
const DIR4: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
type Get = (x: number, y: number, z: number) => number;
type Put = (x: number, y: number, z: number, v: number) => void;
