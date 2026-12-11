import { describe, it, expect } from 'vitest';
import { VANILLA, VEIL_SPECS, harnessSpec, armorSpec } from '../src/rendering/VanillaModels';
import { veilParts } from '../src/rendering/veilParts';
import { VEIL_ENTITY_FILES, GUI_TEXTURES, GUI_SPRITES } from '../src/resources/ResourcePackImporter';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { VEIL_TYPES } from '../src/core/sim/mobs';
import { WT_CHARGING } from '../src/core/sim/veil';
import { VB, BLOCKS, CAVE_TEX, COLORS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';

const solid = (px: { d: Uint8ClampedArray | number[] } | null): number => { let n = 0; if (px) for (let i = 3; i < px.d.length; i += 4) if (px.d[i] > 0) n++; return n; };

describe('Paleveil on the client', () => {
  it('has pack models for the Creaking, Ghastling, Happy Ghast and Wither that fit their textures', () => {
    const files = new Set(VEIL_ENTITY_FILES.map(([k]) => k));
    for (const t of VEIL_TYPES) {
      const spec = VANILLA[t] ?? VEIL_SPECS[t];
      expect(spec, t).toBeDefined();
      expect(files.has(spec!.main), spec!.main).toBe(true);
      for (const part of spec!.parts) {
        if (part.parent) expect(spec!.parts.some((o) => o.n === part.parent), `${t} ${part.n}`).toBe(true);
        for (const c of part.cubes) {
          const [w, h, d] = c.s, [u, v] = c.uv, W = spec!.texW ?? 64, H = spec!.texH;
          if (w === 0 || h === 0 || d === 0) continue;
          expect(u + 2 * (d + w), `${t} ${part.n}`).toBeLessThanOrEqual(W);
          expect(v + d + h, `${t} ${part.n}`).toBeLessThanOrEqual(H);
        }
      }
      const own = veilParts(t, 0);
      expect(own.length, t).toBeGreaterThan(4);
      expect(new Set(own.map((q) => q.n)).size, t).toBe(own.length);
      for (const q of own) if (q.parent) expect(own.some((o) => o.n === q.parent), `${t} ${q.n}`).toBe(true);
    }
    expect(veilParts('blightking', WT_CHARGING).length).toBeGreaterThan(4);
    for (const c of COLORS) expect(files.has(`harness_${c}`), c).toBe(true);
    for (const k of ['creaking_eyes', 'wither_armor', 'wither_invulnerable', 'beacon_beam']) expect(files.has(k), k).toBe(true);
    const hs = harnessSpec(VEIL_SPECS.cloudhulk!, 'red');
    expect(hs.overlay).toBe('harness_red');
    expect(hs.parts.find((p) => p.n === 'body')!.cubes.some((c) => c.layer === 'overlay')).toBe(true);
    expect(armorSpec(VEIL_SPECS.blightking!).overlay).toBe('wither_armor');
    expect(GUI_TEXTURES).toContain('container/beacon');
    expect(GUI_SPRITES).toContain('container/beacon/button_selected');
  });

  it('draws a default texture for every new block face and item', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (let id = VB.PALE_OAK_LOG; id <= VB.WITHER_SKELETON_SKULL; id++) {
      expect(BLOCKS[id], String(id)).toBeDefined();
      for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key} ${f}`).toBe(true);
    }
    for (const k of ['pale_hanging_moss_tip', 'creaking_heart_awake', 'creaking_heart_top_dormant', 'dried_ghast_hydration_3_north', 'dried_ghast_hydration_0_tentacles']) { expect(keys.has(k), k).toBe(true); expect(CAVE_TEX).toContain(k); }
    for (const id of [I.NETHER_STAR, I.RESIN_BRICK, I.PALE_OAK_BOAT, I.PALE_OAK_CHEST_BOAT, I.WITHER_SKULL, ...COLORS.map((_, i) => I.HARNESS_BASE + i)]) {
      const it = getItem(id)!;
      expect(it, String(id)).toBeDefined();
      expect(solid(defaultItemTexture(it.texture)), it.key).toBeGreaterThan(20);
    }
  });
});
