import { B } from '../blocks';
import { MOBS, MobType } from './mobs';

export const SAFE_FALL = 3;

const IMMUNE = new Set<string>(['fernhen', 'hearthpaw', 'junglepaw', 'ironward', 'emberslime', 'breeze', 'shellward', 'riftcore', 'voidwyrm', 'blightking', 'wailer', 'flarewisp', 'nightwing', 'hivewing', 'mimicwing', 'chimewisp', 'hexling', 'cloudhulk']);
const HALVED = new Set<string>(['windmane', 'longear', 'packtrot', 'spitwool']);
const EXTRA_SAFE: Record<string, number> = { cragleaper: 10, bogleaper: 5, rustbrush: 2 };

export function fallImmune(type: string): boolean {
  const def = MOBS[type as MobType];
  return !def || !!def.flying || IMMUNE.has(type);
}

export function fallDamage(type: string, dist: number, ground: number): number {
  if (fallImmune(type) || ground === B.SLIME_BLOCK) return 0;
  const d = HALVED.has(type) ? dist * 0.5 : dist;
  let dmg = d - SAFE_FALL - (EXTRA_SAFE[type] ?? 0);
  if (ground === B.HAY_BLOCK || ground === B.HONEY_BLOCK) dmg *= 0.2;
  return Math.max(0, Math.ceil(dmg - 1e-6));
}
