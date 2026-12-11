import { OPAQUE, LIGHT_FILTER, blockId, emitOf } from '../core/blocks';
import { WORLD_HEIGHT } from '../core/constants';

export const BAND_LIMIT = 3;

export function lightNeutral(old: number, v: number): boolean {
  const a = blockId(old), b = blockId(v);
  return OPAQUE[a] === OPAQUE[b] && LIGHT_FILTER[a] === LIGHT_FILTER[b] && emitOf(old) === emitOf(v);
}

export function remeshBand(meshed: boolean, whole: boolean, rowA: number | undefined, rowB: number | undefined): [number, number] | undefined {
  if (!meshed || whole || rowA === undefined || rowB === undefined) return undefined;
  const s0 = Math.max(0, (rowA - 2) >> 4), s1 = Math.min(Math.ceil(WORLD_HEIGHT / 16) - 1, (rowB + 2) >> 4);
  return s1 - s0 < BAND_LIMIT ? [s0, s1] : undefined;
}
