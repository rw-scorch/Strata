export interface EarthSpec { scale: number; lat: number; lon: number }

export const EARTH_R = 6378137;
export const MERC_MAX = Math.PI * EARTH_R;
export const LAT_MAX = 85.05;
const D2R = Math.PI / 180;

export function validSpec(s: unknown): EarthSpec | null {
  const o = s as Partial<EarthSpec> | null;
  if (!o || typeof o !== 'object') return null;
  const scale = Number(o.scale), lat = Number(o.lat), lon = Number(o.lon);
  if (!Number.isFinite(scale) || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { scale: Math.max(1, Math.min(2000, Math.round(scale * 100) / 100)), lat: Math.max(-LAT_MAX + 1, Math.min(LAT_MAX - 1, lat)), lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

export class EarthProj {
  readonly k: number;
  readonly mx0: number;
  readonly my0: number;

  constructor(readonly spec: EarthSpec) {
    const lat0 = spec.lat * D2R;
    this.k = spec.scale / Math.cos(lat0);
    this.mx0 = EARTH_R * spec.lon * D2R;
    this.my0 = EARTH_R * Math.log(Math.tan(Math.PI / 4 + lat0 / 2));
  }

  merc(x: number, z: number): [number, number] {
    let mx = this.mx0 + x * this.k;
    mx = ((((mx + MERC_MAX) % (2 * MERC_MAX)) + 2 * MERC_MAX) % (2 * MERC_MAX)) - MERC_MAX;
    return [mx, this.my0 - z * this.k];
  }

  latLon(x: number, z: number): [number, number] {
    const [mx, my] = this.merc(x, z);
    return [(2 * Math.atan(Math.exp(my / EARTH_R)) - Math.PI / 2) / D2R, mx / EARTH_R / D2R];
  }

  xz(lat: number, lon: number): [number, number] {
    const la = Math.max(-LAT_MAX, Math.min(LAT_MAX, lat)) * D2R;
    let dmx = EARTH_R * lon * D2R - this.mx0;
    dmx = ((((dmx + MERC_MAX) % (2 * MERC_MAX)) + 2 * MERC_MAX) % (2 * MERC_MAX)) - MERC_MAX;
    const my = EARTH_R * Math.log(Math.tan(Math.PI / 4 + la / 2));
    return [dmx / this.k, (this.my0 - my) / this.k];
  }

  groundScale(z: number): number {
    const [lat] = this.latLon(0, z);
    return this.k * Math.cos(lat * D2R);
  }

  zoomFor(blocksPerSample = 4): number {
    const px = this.spec.scale * blocksPerSample;
    const z = Math.round(Math.log2((2 * MERC_MAX / 256) * Math.cos(this.spec.lat * D2R) / px));
    return Math.max(0, Math.min(14, z));
  }
}

export function vertScale(scale: number): number { return Math.min(scale, 20); }
