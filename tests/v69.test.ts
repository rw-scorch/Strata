import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { createHash } from 'crypto';
import { heritageEra } from '../src/core/worldgen/village';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION, CONTINUUM_PROTOCOL, HERITAGE_PROTOCOL } from '../src/core/constants';

const src = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

function firstTown(g: WorldGenerator) {
  for (let r = 0; r <= 8; r++) for (let rz = -r; rz <= r; rz++) for (let rx = -r; rx <= r; rx++) {
    if (Math.max(Math.abs(rx), Math.abs(rz)) !== r) continue;
    const v = g.village(rx, rz);
    if (v && v.buildings.length > 12) return v;
  }
  return null;
}

describe('v69 Heritage', () => {
  it('maps distance from the centre to an era ring', () => {
    expect(heritageEra('modern', 0, true)).toBe('earlymodern');
    expect(heritageEra('modern', 1, true)).toBe('industrial');
    expect(heritageEra('modern', 3, true)).toBe('modern');
    expect(heritageEra('industrial', 0, true)).toBe('earlymodern');
    expect(heritageEra('industrial', 3, true)).toBe('industrial');
    expect(heritageEra('medieval', 0, true)).toBe('medieval');
    expect(heritageEra('earlymodern', 0, true)).toBe('earlymodern');
    expect(heritageEra('modern', 0, false)).toBe('modern');
  });

  it('only turns on for modern and industrial worlds', () => {
    expect(new WorldGenerator(1, null, { era: 'modern', heritage: true }).heritage).toBe(true);
    expect(new WorldGenerator(1, null, { era: 'industrial', heritage: true }).heritage).toBe(true);
    expect(new WorldGenerator(1, null, { era: 'earlymodern', heritage: true }).heritage).toBe(false);
    expect(new WorldGenerator(1, null, { heritage: true }).heritage).toBe(false);
    expect(new WorldGenerator(1, null, { era: 'modern' }).heritage).toBe(false);
  });

  it('a heritage modern town has an old core, an industrial ring and a modern edge', () => {
    const v = firstTown(new WorldGenerator(4242, null, { era: 'modern', heritage: true }));
    expect(v).toBeTruthy();
    const eras = new Set(v!.buildings.map((b) => b.era ?? 'modern'));
    expect(eras.has('earlymodern')).toBe(true);
    expect(eras.has('industrial')).toBe(true);
    expect(eras.has('modern')).toBe(true);
  }, 120000);

  it('worlds without heritage carry no era tags', () => {
    const v = firstTown(new WorldGenerator(4242, null, { era: 'modern' }));
    expect(v).toBeTruthy();
    expect(v!.buildings.every((b) => !b.era || b.era === 'modern')).toBe(true);
  }, 120000);

  it('heritage changes the blocks only inside towns', () => {
    const plain = new WorldGenerator(4242, null, { era: 'modern' });
    const old = new WorldGenerator(4242, null, { era: 'modern', heritage: true });
    const hash = (g: WorldGenerator, cx: number, cz: number) => { const b = g.generate(cx, cz).blocks; return createHash('sha1').update(Buffer.from(b.buffer, b.byteOffset, b.byteLength)).digest('hex'); };
    const v = firstTown(old)!;
    const cx = Math.floor(v.x / 16), cz = Math.floor(v.z / 16);
    expect(hash(plain, cx, cz)).not.toBe(hash(old, cx, cz));
    expect(hash(plain, cx + 40, cz + 40)).toBe(hash(old, cx + 40, cz + 40));
  }, 120000);

  it('rooms gate older clients and carry the flag through', () => {
    expect(GAME_VERSION.localeCompare('0.69.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(HERITAGE_PROTOCOL);
    expect(HERITAGE_PROTOCOL).toBeGreaterThan(CONTINUUM_PROTOCOL);
    const room = src('workers/rooms/WorldRoom.ts');
    expect(room).toMatch(/Math\.max\(MIN_PROTOCOL_VERSION, m\.heritage/);
    expect(room).toMatch(/m\.heritage \? HERITAGE_PROTOCOL/);
    expect(room).toMatch(/body\.heritage === true && \(era === 'modern' \|\| era === 'industrial'\)/);
    expect(room).toMatch(/\.\.\.\(m\.heritage \? \{ heritage: true \} : \{\}\)/);
    expect(src('src/storage/WorldStorage.ts')).toMatch(/extra\.heritage && !arena && !studio/);
    expect(src('src/game/Game.ts')).toMatch(/!!rec\.meta\.heritage/);
    expect(src('src/game/Game.ts')).toMatch(/!!room\.heritage/);
  });
});
