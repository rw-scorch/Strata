import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { importPack } from '../src/resources/ResourcePackImporter';
import { BLOCKS, DOOR_KIND } from '../src/core/blocks';

const PACK = '/mnt/user-data/uploads/c298fbad-Minecraft-26.4-rc-1-textures.zip';

describe.skipIf(!existsSync(PACK))('door textures from a Java pack', () => {
  it('loads both halves of every new door instead of using the bottom texture or the default top', async () => {
    const res = await importPack('26.4.zip', new Uint8Array(readFileSync(PACK)));
    const files = Object.keys(res.files);
    for (const b of BLOCKS) if (b && b.id >= 1024 && DOOR_KIND[b.id] === 1) {
      expect(res.manifest.blockFaces[b.key]).toBeUndefined();
      for (const t of [b.faces.py, b.faces.pz]) expect(files).toContain(`block/${t}`);
    }
  }, 120000);
});
