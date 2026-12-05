import { EarthProj, EarthSpec } from './projection';
import { TileStore, TileFetch } from './tiles';
import { ClimateMap } from './climate';
import { WaterIndex } from './water';

export interface EarthLoaders { tile: TileFetch; asset: (name: 'climate.bin' | 'water.bin') => Promise<Uint8Array> }

const BATHY_ZOOM = 10;
const shared = new Map<string, Promise<{ climate: ClimateMap; water: WaterIndex }>>();

export class EarthData {
  readonly proj: EarthProj;
  readonly zoom: number;
  readonly tiles: TileStore;

  private constructor(readonly spec: EarthSpec, readonly climate: ClimateMap, readonly water: WaterIndex, tile: TileFetch, maxTiles: number) {
    this.proj = new EarthProj(spec);
    this.zoom = this.proj.zoomFor(4);
    this.tiles = new TileStore(tile, maxTiles);
  }

  static async load(spec: EarthSpec, loaders: EarthLoaders, maxTiles = 48): Promise<EarthData> {
    let base = shared.get('base');
    if (!base) {
      base = (async () => {
        const [c, w] = await Promise.all([loaders.asset('climate.bin'), loaders.asset('water.bin')]);
        return { climate: new ClimateMap(c), water: new WaterIndex(w) };
      })();
      shared.set('base', base);
      base.catch(() => shared.delete('base'));
    }
    const { climate, water } = await base;
    const d = new EarthData(spec, climate, water, loaders.tile, maxTiles);
    await d.tiles.load(0, 0, 0);
    return d;
  }

  get bathyZoom(): number { return Math.min(this.zoom, BATHY_ZOOM); }

  elevation(x: number, z: number): number {
    const [mx, my] = this.proj.merc(x, z);
    const v = this.tiles.sample(mx, my, this.zoom);
    if (this.zoom <= BATHY_ZOOM || this.tiles.nearest(mx, my, this.zoom) !== 0) return v;
    return Math.min(-1, this.tiles.sample(mx, my, BATHY_ZOOM, false));
  }

  roughElevation(x: number, z: number): number {
    const [mx, my] = this.proj.merc(x, z);
    return this.tiles.sample(mx, my, Math.max(0, this.zoom - 3), false);
  }

  async ensureBlocks(x0: number, z0: number, x1: number, z1: number, zoom = this.zoom): Promise<void> {
    const [ax, ay] = this.proj.merc(x0, z0), [bx, by] = this.proj.merc(x1, z1);
    const wrap = Math.abs(bx - ax) > Math.PI * 6378137;
    if (zoom > BATHY_ZOOM && zoom === this.zoom) await this.ensureBlocks(x0, z0, x1, z1, BATHY_ZOOM);
    for (let tries = 0; tries < 4; tries++) {
      if (wrap) { await this.tiles.ensureMerc(ax, ay, Math.PI * 6378137 - 1, by, zoom); await this.tiles.ensureMerc(-Math.PI * 6378137, ay, bx, by, zoom); }
      else await this.tiles.ensureMerc(ax, ay, bx, by, zoom);
      if (this.tiles.ready(ax, ay, zoom) && this.tiles.ready(bx, by, zoom) && this.tiles.ready(ax, by, zoom) && this.tiles.ready(bx, ay, zoom)) return;
    }
  }

  chunkReady(cx: number, cz: number): boolean {
    const pts: [number, number][] = [[cx * 16 - 48, cz * 16 - 48], [cx * 16 + 64, cz * 16 + 64], [cx * 16 - 48, cz * 16 + 64], [cx * 16 + 64, cz * 16 - 48]];
    for (const [x, z] of pts) {
      const [mx, my] = this.proj.merc(x, z);
      if (!this.tiles.ready(mx, my, this.zoom) || !this.tiles.ready(mx, my, this.bathyZoom)) return false;
    }
    return true;
  }

  ensureChunks(cx0: number, cz0: number, cx1: number, cz1: number): Promise<void> {
    return this.ensureBlocks(cx0 * 16 - 48, cz0 * 16 - 48, cx1 * 16 + 64, cz1 * 16 + 64);
  }
}
