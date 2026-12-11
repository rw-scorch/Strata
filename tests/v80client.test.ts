import { describe, it, expect } from 'vitest';
import { VANILLA, ECHO_SPECS } from '../src/rendering/VanillaModels';
import { echoParts } from '../src/rendering/echoParts';
import { ECHO_ENTITY_FILES, GUI_TEXTURES } from '../src/resources/ResourcePackImporter';
import { DEFAULT_TEXTURE_KEYS, defaultItemTexture } from '../src/resources/DefaultTextures';
import { ECHO_TYPES } from '../src/core/sim/mobs';
import { golemTexture, CG_STATUE } from '../src/core/sim/echo';
import { EB, BLOCKS, CAVE_TEX, SPRITE_BLOCKS } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';

const solid = (px: { d: Uint8ClampedArray | number[] } | null): number => { let n = 0; if (px) for (let i = 3; i < px.d.length; i += 4) if (px.d[i] > 0) n++; return n; };

describe('Hollow Echo on the client', () => {
  it('has a model for the warden and copper golem that fits its texture', () => {
    const files = new Set(ECHO_ENTITY_FILES.map(([k]) => k));
    for (const t of ECHO_TYPES) {
      const spec = VANILLA[t] ?? ECHO_SPECS[t];
      expect(spec, t).toBeDefined();
      expect(spec!.rig).toBe('echo');
      for (const part of spec!.parts) {
        if (part.parent) expect(spec!.parts.some((o) => o.n === part.parent), `${t} ${part.n}`).toBe(true);
        for (const c of part.cubes) {
          const [w, h, d] = c.s, [u, v] = c.uv, W = spec!.texW ?? 64, H = spec!.texH;
          expect(u + 2 * (d + w), `${t} ${part.n}`).toBeLessThanOrEqual(W);
          expect(v + d + h, `${t} ${part.n}`).toBeLessThanOrEqual(H);
        }
      }
      const own = echoParts(t, 0);
      expect(own.length, t).toBeGreaterThan(4);
      expect(new Set(own.map((q) => q.n)).size, t).toBe(own.length);
      for (const q of own) if (q.parent) expect(own.some((o) => o.n === q.parent), `${t} ${q.n}`).toBe(true);
    }
    expect(echoParts('cogling', CG_STATUE).length).toBeGreaterThan(4);
    for (const k of ['warden', 'warden_heart', 'warden_bioluminescent_layer']) expect(files.has(k), k).toBe(true);
    for (let o = 0; o < 4; o++) expect(files.has(golemTexture(o)), String(o)).toBe(true);
    for (const k of ['chest_copper', 'chest_copper_left', 'chest_copper_right']) expect(files.has(k), k).toBe(true);
    expect(GUI_TEXTURES).toContain('container/crafter');
  });

  it('draws a default texture for every new block face and item', () => {
    const keys = new Set(DEFAULT_TEXTURE_KEYS);
    for (let id = EB.AMETHYST_BLOCK; id <= EB.REINFORCED_DEEPSLATE; id++) {
      expect(BLOCKS[id], String(id)).toBeDefined();
      for (const f of Object.values(BLOCKS[id].faces)) expect(keys.has(f as string), `${BLOCKS[id].key} ${f}`).toBe(true);
    }
    for (const k of ['lightning_rod_on', 'crafter_north_crafting', 'crafter_top_triggered']) { expect(keys.has(k), k).toBe(true); expect(CAVE_TEX).toContain(k); }
    for (const k of ['small_amethyst_bud', 'medium_amethyst_bud', 'large_amethyst_bud', 'amethyst_cluster', 'lightning_rod']) {
      expect(SPRITE_BLOCKS).toContain(k);
      expect(solid(defaultItemTexture(k)), k).toBeGreaterThan(8);
    }
    for (const id of [I.AMETHYST_SHARD, I.SPYGLASS, I.ECHO_SHARD, I.RECOVERY_COMPASS]) {
      const it = getItem(id)!;
      expect(it, String(id)).toBeDefined();
      expect(solid(defaultItemTexture(it.texture)), it.key).toBeGreaterThan(20);
    }
  });
});
