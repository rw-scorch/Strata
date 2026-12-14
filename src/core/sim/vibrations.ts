import { blockId, getBlock, isCarpet, isSlabId, isStairsId, SHAPE_MATS, shapeMatIndex, EB } from '../blocks';

export const GAME_EVENTS = {
  step: 1, swim: 1, flap: 1,
  projectile_land: 2, hit_ground: 2, splash: 2, bounce: 2,
  item_interact_finish: 3, projectile_shoot: 3, instrument_play: 3,
  entity_action: 4, elytra_glide: 4, unequip: 4,
  entity_dismount: 5, equip: 5,
  entity_interact: 6, shear: 6, entity_mount: 6,
  entity_damage: 7,
  drink: 8, eat: 8,
  container_close: 9, block_close: 9, block_deactivate: 9, block_detach: 9,
  container_open: 10, block_open: 10, block_activate: 10, block_attach: 10, prime_fuse: 10, note_block_play: 10,
  block_change: 11,
  block_destroy: 12, fluid_pickup: 12,
  block_place: 13, fluid_place: 13,
  entity_place: 14, lightning_strike: 14, teleport: 14,
  entity_die: 15, explode: 15,
} as const;

export type GameEventName = keyof typeof GAME_EVENTS;

export const SNEAK_QUIET = new Set<GameEventName>(['hit_ground', 'projectile_shoot', 'step', 'swim', 'item_interact_finish']);

const TONES = [0, 0, 2, 4, 6, 7, 9, 10, 12, 14, 15, 18, 19, 21, 22, 24];
export function resonancePitch(freq: number): number { return Math.pow(2, (TONES[Math.max(0, Math.min(15, freq))] - 12) / 12); }

function woolKey(v: number): string {
  const id = blockId(v);
  if (isSlabId(id) || isStairsId(id)) return SHAPE_MATS[shapeMatIndex(v)]?.key ?? '';
  return getBlock(v).key;
}

export function isWool(v: number): boolean { return v !== 0 && woolKey(v).endsWith('_wool') && !isSlabId(blockId(v)) && !isStairsId(blockId(v)); }

export function dampens(v: number): boolean { return v !== 0 && (isCarpet(blockId(v)) || woolKey(v).endsWith('_wool')); }

export function isResonator(v: number): boolean { return blockId(v) === EB.AMETHYST_BLOCK; }

function lineHits(get: (x: number, y: number, z: number) => number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  let x = Math.floor(ax), y = Math.floor(ay), z = Math.floor(az);
  const ex = Math.floor(bx), ey = Math.floor(by), ez = Math.floor(bz);
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
  const tdx = sx ? Math.abs(1 / dx) : Infinity, tdy = sy ? Math.abs(1 / dy) : Infinity, tdz = sz ? Math.abs(1 / dz) : Infinity;
  let tx = sx > 0 ? (x + 1 - ax) * tdx : sx < 0 ? (ax - x) * tdx : Infinity;
  let ty = sy > 0 ? (y + 1 - ay) * tdy : sy < 0 ? (ay - y) * tdy : Infinity;
  let tz = sz > 0 ? (z + 1 - az) * tdz : sz < 0 ? (az - z) * tdz : Infinity;
  for (let n = 0; n < 256; n++) {
    if (isWool(get(x, y, z))) return true;
    if (x === ex && y === ey && z === ez) return false;
    if (tx <= ty && tx <= tz) { if (tx > 1) return false; x += sx; tx += tdx; }
    else if (ty <= tz) { if (ty > 1) return false; y += sy; ty += tdy; }
    else { if (tz > 1) return false; z += sz; tz += tdz; }
  }
  return false;
}

export function occluded(get: (x: number, y: number, z: number) => number, sx: number, sy: number, sz: number, dx: number, dy: number, dz: number): boolean {
  const ax = Math.floor(sx) + 0.5, ay = Math.floor(sy) + 0.5, az = Math.floor(sz) + 0.5;
  const bx = Math.floor(dx) + 0.5, by = Math.floor(dy) + 0.5, bz = Math.floor(dz) + 0.5;
  const e = 1e-5;
  for (const [ox, oy, oz] of [[0, -e, 0], [0, e, 0], [0, 0, -e], [0, 0, e], [-e, 0, 0], [e, 0, 0]]) {
    if (!lineHits(get, ax + ox, ay + oy, az + oz, bx, by, bz)) return false;
  }
  return true;
}

const SOUND_EVENTS: Record<string, GameEventName> = {
  'armor.equip': 'equip', 'player.eat': 'eat', 'omen.drink': 'drink', 'bucket.fill': 'fluid_pickup', 'bucket.empty': 'fluid_place', 'bottle.fill': 'fluid_pickup',
  'arrow.hit': 'projectile_land', 'arrow.shoot': 'projectile_shoot', 'snowball.throw': 'projectile_shoot', 'crossbow.shoot': 'projectile_shoot', 'pearl.throw': 'projectile_shoot',
  'wind.throw': 'projectile_shoot', 'eye.launch': 'projectile_shoot', 'shulker.shoot': 'projectile_shoot', 'firework.launch': 'projectile_shoot',
  'enderman.teleport': 'teleport', 'chorus.teleport': 'teleport', 'shulker.teleport': 'teleport', 'pearl.land': 'teleport',
  'tnt.primed': 'prime_fuse', 'fire.ignite': 'block_place', 'tool.shear': 'shear', 'bell.ring': 'block_change',
  'chest.open': 'container_open', 'composter.empty': 'block_change', 'candle.out': 'block_change', 'frame.place': 'entity_place', 'frame.add': 'block_change',
  'anchor.charge': 'block_change', 'pot.insert': 'block_change', 'item.book_put': 'block_change', 'dripleaf.tilt': 'block_change', 'horn.ponder': 'instrument_play',
  'door.open': 'block_open', 'door.close': 'block_close', 'gate.open': 'block_open', 'gate.close': 'block_close',
  'lever.on': 'block_activate', 'lever.off': 'block_deactivate', 'button.on': 'block_activate', 'button.off': 'block_deactivate',
  'plate.on': 'block_activate', 'plate.off': 'block_deactivate', 'tripwire.click_on': 'block_activate', 'tripwire.click_off': 'block_deactivate',
  'tripwire.attach': 'block_attach', 'tripwire.detach': 'block_detach', 'piston.out': 'block_activate', 'piston.in': 'block_deactivate',
};

export function soundGameEvent(s: string): GameEventName | null {
  if (s.startsWith('horn.')) return 'instrument_play';
  if (s.startsWith('mob.') && s.split('.').length >= 3) {
    if (s.endsWith('.hurt')) return 'entity_damage';
    if (s.endsWith('.death')) return 'entity_die';
    if (s.endsWith('.eat')) return 'eat';
    return null;
  }
  if (s === 'mob.eat') return 'eat';
  return SOUND_EVENTS[s] ?? null;
}
