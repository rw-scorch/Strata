import { describe, it, expect } from 'vitest';
import { VANILLA, RAID_SPECS } from '../src/rendering/VanillaModels';
import { raidParts } from '../src/rendering/raidParts';
import { patternMask, PATTERN_KEYS, SHERD_ART } from '../src/rendering/bannerArt';
import { RAID_ENTITY_FILES, GUI_TEXTURES, GUI_SPRITES } from '../src/resources/ResourcePackImporter';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { ILLAGERS } from '../src/core/sim/mobs';
import { illagerTexture, IB_CAPTAIN, IB_CHARGED, BANNER_PATTERNS, SHERDS, encodeRaid, decodeRaid, raidTitle, heroCost } from '../src/core/sim/raid';
import { RB, BLOCKS, COLORS, CAVE_TEX, SPRITE_BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { EFFECT_MAX_TICKS } from '../src/core/protocol';

const solid = (px: { d: Uint8ClampedArray | number[] } | null): number => { let n = 0; if (px) for (let i = 3; i < px.d.length; i += 4) if (px.d[i] > 0) n++; return n; };

describe('Banner and Blade on the client', () => {
  it('has a model for every illager and loads its pack texture', () => {
    const files = new Set(RAID_ENTITY_FILES.map(([k]) => k));
    for (const t of ILLAGERS) {
      const spec = VANILLA[t];
      expect(spec, t).toBeDefined();
      expect(spec!.rig).toBe('illager');
      expect(files.has(illagerTexture(t, 0)!), t).toBe(true);
      for (const part of spec!.parts) {
        if (part.parent) expect(spec!.parts.some((o) => o.n === part.parent), `${t} ${part.n}`).toBe(true);
        for (const c of part.cubes) {
          const [w, h, d] = c.s, [u, v] = c.uv, W = spec!.texW ?? 64, H = spec!.texH;
          expect(u + 2 * (d + w), `${t} ${part.n}`).toBeLessThanOrEqual(W);
          expect(v + d + h, `${t} ${part.n}`).toBeLessThanOrEqual(H);
        }
      }
      const own = raidParts(t, IB_CAPTAIN);
      expect(own.length, t).toBeGreaterThan(5);
      expect(new Set(own.map((q) => q.n)).size, t).toBe(own.length);
      for (const q of own) if (q.parent) expect(own.some((o) => o.n === q.parent), `${t} ${q.n}`).toBe(true);
    }
    expect(files.has(illagerTexture('hexling', IB_CHARGED)!)).toBe(true);
    expect(Object.keys(RAID_SPECS).length).toBe(5);
    for (const n of ['arms', 'right_arm', 'left_arm', 'nose']) expect(VANILLA.bolthand!.parts.some((p) => p.n === n), n).toBe(true);
    for (const n of ['left_wing', 'right_wing']) expect(VANILLA.hexling!.parts.some((p) => p.n === n), n).toBe(true);
    for (const n of ['neck', 'mouth', 'left_horn', 'right_front_leg']) expect(VANILLA.gorehorn!.parts.some((p) => p.n === n), n).toBe(true);
  });

  it('reads banner layers and pottery pictures from a pack, and draws its own otherwise', () => {
    const files = new Set(RAID_ENTITY_FILES.map(([k]) => k));
    for (const k of PATTERN_KEYS) {
      expect(files.has(`banner_pat_${k}`), k).toBe(true);
      const m = patternMask(k);
      let on = 0;
      for (const a of m) if (a > 0) on++;
      expect(on, k).toBeGreaterThan(k === 'border' ? 50 : 10);
      if (k !== 'base') expect(on, k).toBeLessThan(800);
    }
    expect(PATTERN_KEYS.length).toBe(BANNER_PATTERNS.length + 1);
    for (const s of SHERDS) { expect(files.has(`potp_${s}`), s).toBe(true); expect(SHERD_ART[s], s).toBeDefined(); }
    for (const k of ['banner_base', 'pot_base', 'pot_side']) expect(files.has(k), k).toBe(true);
    expect(GUI_TEXTURES).toContain('container/loom');
    expect(GUI_SPRITES).toContain('container/loom/pattern');
  });

  it('draws a default texture for every new block face and item', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (const id of [RB.CANDLE, ...COLORS.map((_, i) => RB.CANDLE + 1 + i), RB.CANDLE_CAKE, RB.DECORATED_POT, RB.SUSPICIOUS_SAND, RB.SUSPICIOUS_GRAVEL, 1403, 1404, 1405, 1406, 1407, 1408]) {
      for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key} ${f}`).toBe(true);
    }
    for (const c of [null, ...COLORS]) { const n = `${c ? c + '_' : ''}candle_lit`; expect(keys.has(n), n).toBe(true); expect(CAVE_TEX).toContain(n); }
    const items = [I.OMINOUS_BANNER, I.BRUSH, I.OMINOUS_BOTTLE, 1400, ...COLORS.map((_, i) => I.BANNER_BASE + i), ...SHERDS.map((_, i) => I.SHERD_BASE + i), I.PATTERN_BASE, I.PATTERN_BASE + 1, I.PATTERN_BASE + 2];
    for (const id of items) {
      const it = getItem(id)!;
      expect(it, String(id)).toBeDefined();
      expect(solid(defaultItemTexture(it.texture)), it.key).toBeGreaterThan(20);
    }
    for (const c of [null, ...COLORS]) {
      const key = `${c ? c + '_' : ''}candle`;
      expect(SPRITE_BLOCKS).toContain(key);
      expect(solid(defaultItemTexture(key)), key).toBeGreaterThan(15);
    }
  });

  it('fits the raid bar into one effect message and names each stage', () => {
    for (const [st, w, ws, f] of [[0, 1, 4, 0.5], [1, 5, 8, 1], [2, 15, 15, 0], [0, 0, 3, 0.03]] as const) {
      const n = encodeRaid(st, w, ws, f);
      expect(n).toBeLessThanOrEqual(EFFECT_MAX_TICKS);
      const r = decodeRaid(n)!;
      expect([r.state, r.wave, r.waves]).toEqual([st, w, ws]);
      expect(r.frac).toBeCloseTo(f, 2);
    }
    expect(decodeRaid(0)).toBeNull();
    expect(raidTitle({ state: 0, wave: 2, waves: 5 })).toBe('Raid - Wave 2 of 5');
    expect(raidTitle({ state: 1, wave: 5, waves: 5 })).toBe('Raid - Victory');
    expect(heroCost(22, 1)).toBeLessThan(22);
    expect(heroCost(1, 5)).toBe(1);
  });
});
