import { MapTextures } from './mapArt';
import { LIMB_RATE, limbPhase, deathTilt, DEATH_SECONDS, newSquish, stepSquish, squishScale, newHeadLook, stepHeadLook, newFlap, stepFlap, wingAngle, wrapAngle, HOSTILE_LOOK_RANGE, type HeadLook, type Flap, type Squish } from './mobAnim';

const NO_HEAD_LOOK = new Set(['wailer', 'driftling', 'cloudhulk', 'bogslime', 'emberslime', 'sulfur_cube', 'nightwing', 'stonemite', 'voidmite', 'voidwyrm', 'riftcore', 'shellward', 'silverfin', 'redrunner', 'reefdart', 'spinepuff', 'inkjet', 'glimmerjet', 'wavedancer', 'wriggler', 'spinewarden', 'elderwarden', 'coilshell', 'rotshell', 'hivewing', 'hexling', 'chimewisp', 'breeze', 'blightking', 'lavastrider', 'echomaw', 'gnarlwatch', 'shellroller', 'mossnout', 'gorehorn', 'bogleaper', 'mudgill', 'shellback']);
import { dragonParts, rayPart } from '../core/sim/dragon';
import { raidParts } from './raidParts';
import { echoParts } from './echoParts';
import { veilParts } from './veilParts';
import { VEIL_TYPES } from '../core/sim/mobs';
import { ASLEEP_FLAG } from '../core/sim/village';
import { WT_CHARGING, WT_ARMORED, CK_FROZEN, CK_TWITCH } from '../core/sim/veil';
import { creakJerk } from './VanillaModels';
import { golemTexture, CG_HELD_SHIFT, CG_HELD_MASK, CG_REACH, WD_EMERGE, WD_DIG, CG_STATUE, CG_POPPY } from '../core/sim/echo';
import { IB_CAPTAIN, IB_CHARGED, IB_RIDDEN, IB_SPELL, IB_CELEBRATE, illagerTexture, OMINOUS_LAYERS } from '../core/sim/raid';
import { bannerCanvas } from './bannerArt';
import * as THREE from 'three';
import { BOBBER_CODE, ROPE_CODE, BITE_BIT, ownerHash } from '../core/sim/angling';
import { STAND_SPEC, standCanvas } from './standArt';
import { paintingCanvas, paintingBackCanvas } from './paintingArt';
import { TRIDENT_CUBES, TRIDENT_MID_Y, RIPTIDE_CUBE, tridentCanvas, riptideCanvas } from './tridentArt';
import { TRIDENT_CODE, NB_TRIDENT } from '../core/sim/trident';
import { PAINTINGS, paintingBox, PAINT_DEPTH } from '../core/sim/painting';
import { standEquip } from '../core/sim/stand';
import { ribbonGeometry, shapeRibbon, hookCanvas, knotCanvas } from './tethers';
import { MOB_BY_CODE, MobType, MOBS, PASTURE_TYPES, NIGHT_TYPES, TIDE_TYPES, WILD_TYPES, ILLAGERS, WILD_FLYERS, FISH, SQUIDS, WARDENS, SKELETONS, ZOMBIES } from '../core/sim/mobs';
import { tideParts } from './tideParts';
import { wildParts } from './wildParts';
import { wildTexture, WB_A, WB_B, WB_C, WB_VARIANT, WB_HELD_SHIFT, GOAT_LEFT, GOAT_RIGHT } from '../core/sim/wild';
import { COLOR_RGB, COLORS } from '../core/blocks';
import { tideTexture, tropicalOf, TB_VARIANT, TB_PUFF_SHIFT, TB_STATE, TB_BABY, SALMON_SCALE } from '../core/sim/tide';
import { nightParts } from './nightParts';
import { NB_BARE, NB_CHARGED } from '../core/sim/night';
import { pastureTexture, horseMarking, BIT_TAME, BIT_CHEST, BIT_BARE } from '../core/sim/pasture';
import { pastureParts, packAccessories, packCollar, gearParts } from './pastureParts';
import { PROFESSIONS } from '../core/trades';
import { VILLAGER_TYPES } from '../core/sim/villagerType';
import { I, getItem, toolId, armorId, spearIndex, armorInfo, ARMOR_LAYER_MATS, isMapItem } from '../core/items';
import { hasPotion } from '../core/brewing';
import { cushionCanvas, CUSHION_CUBE } from './cushionArt';
import { decodeTrim, trimRGB, trimDarker } from '../core/trims';
import { equipTrim } from '../core/inventory';
import { BLOCKS, B, SB, FB, customBoxes, CUSTOM_BOX, makeBlock } from '../core/blocks';
import type { Appearance } from '../core/sim/WorldSim';
import { COS_BY_ID, cleanEquipped, type CapeLook, type Equipped, type TitleLook, type TrailLook } from '../core/shop';
import { capeCanvas } from './CapeArt';
import type { Particles } from './Particles';
import type { TextureAtlas } from '../resources/TextureAtlas';
import { opaqueBaseLayer } from '../resources/skins';
import { FACE_SLOTS } from '../resources/TextureAtlas';
import type { WorldUniforms } from './ChunkMaterial';
import { WIND_CHARGE_SPEC, THROWN_ITEM, VANILLA, buildVanilla, animateVanilla, cubesGeometry, PLAYER_ARM_CUBES, PLAYER_ARM_CUBES_SLIM, playerSpec, VanillaSpec, RigPart, MAGMA_OLD, SHIELD_CUBES, trimSpec, type HeldKind, type VCube, harnessSpec, armorSpec } from './VanillaModels';

const armorGeoCache = new Map<string, THREE.BufferGeometry>();
function armorGeo(key: string, cubes: VCube[]): THREE.BufferGeometry {
  let g = armorGeoCache.get(key);
  if (!g) { g = cubesGeometry(cubes, 64, 32); armorGeoCache.set(key, g); }
  return g;
}

export const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0x5c3a21, 0xd4a373, 0xa0522d];
export const HAIR = [0x2b1d0e, 0x5a3825, 0xb5651d, 0xe6c35c, 0x111111, 0xa83232, 0xdddddd, 0x3a5fcd];
export const CLOTH = [0x3366cc, 0xcc3333, 0x33aa55, 0xe0b030, 0x7a3fb5, 0x222831, 0xe8e8e8, 0xd2691e, 0x1aa3a3, 0xff69b4, 0x556b2f, 0x8b4513];

interface PartSpec { n: string; s: [number, number, number]; p: [number, number, number]; o?: [number, number, number]; c: number; e?: boolean; parent?: string; r?: [number, number, number]; }

const ROBE = [0x5a8a3a, 0xe8e0d0, 0x3a3a3a, 0x6a6a74, 0xd8d0c0, 0x7a5a2a, 0x7a3a8a, 0x8a6a4a, 0x3a6a8a, 0xc8b070, 0x8a4a2a, 0xf0f0f0, 0x2a2a2a];
const HOLLOWKIN_ROBES = [0x6b5a2e, 0x7a2f2f, 0x4a4a52, 0x3d3d44, 0x8a6a5a, 0x4f6a3a, 0x6a3f7a, 0x55606a, 0x3f6a7a, 0x8a8468, 0x6a4a2e, 0x8a7a5a, 0x3a3a3a];

function hollowkinParts(prof: number): PartSpec[] {
  const base = MOB_PARTS.hollowkin!;
  if (prof < 0) return base;
  const robe = HOLLOWKIN_ROBES[prof % HOLLOWKIN_ROBES.length];
  return base.map((p) => (p.n === 'robe' || p.n === 'armL' || p.n === 'armR' ? { ...p, c: robe } : p));
}

function villagerParts(prof: number): PartSpec[] {
  const robe = ROBE[prof] ?? 0x6a5040;
  return [
    { n: 'body', s: [0.5, 0.75, 0.38], p: [0, 1.1, 0], c: 0x6a5040 },
    { n: 'robe', s: [0.54, 1.1, 0.42], p: [0, 0.9, 0], c: robe },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.48, 0], o: [0, 0.31, 0], c: 0xc8a080 },
    { n: 'nose', s: [0.12, 0.25, 0.12], p: [0, 0, 0], o: [0, 0.18, -0.3], c: 0xb08868, parent: 'head' },
    { n: 'brow', s: [0.42, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.4, -0.26], c: 0x3a2a1a, parent: 'head' },
    { n: 'eyeL', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [-0.12, 0.34, -0.26], c: 0x2a6a2a, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [0.12, 0.34, -0.26], c: 0x2a6a2a, parent: 'head' },
    { n: 'arms', s: [0.7, 0.24, 0.24], p: [0, 1.22, -0.2], r: [-0.75, 0, 0], c: robe },
    { n: 'legL', s: [0.2, 0.7, 0.2], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x4a3a2a },
    { n: 'legR', s: [0.2, 0.7, 0.2], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x4a3a2a },
  ];
}

const MOB_PARTS: Partial<Record<MobType, PartSpec[]>> = {
  hollowkin: [
    { n: 'body', s: [0.5, 0.75, 0.38], p: [0, 1.1, 0], c: 0x4a4436 },
    { n: 'robe', s: [0.54, 0.95, 0.42], p: [0, 0.98, 0], c: 0x5c4a38 },
    { n: 'tatter', s: [0.5, 0.16, 0.4], p: [0, 0.5, 0], c: 0x3e3226 },
    { n: 'head', s: [0.5, 0.62, 0.5], p: [0, 1.48, 0], o: [0, 0.31, 0], c: 0x6f8f5a },
    { n: 'nose', s: [0.12, 0.25, 0.12], p: [0, 0, 0], o: [0, 0.18, -0.3], c: 0x5d7a4a, parent: 'head' },
    { n: 'brow', s: [0.42, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.4, -0.26], c: 0x26301c, parent: 'head' },
    { n: 'eyeL', s: [0.09, 0.07, 0.02], p: [0, 0, 0], o: [-0.12, 0.33, -0.26], c: 0xc8402e, e: true, parent: 'head' },
    { n: 'eyeR', s: [0.09, 0.07, 0.02], p: [0, 0, 0], o: [0.12, 0.33, -0.26], c: 0xc8402e, e: true, parent: 'head' },
    { n: 'armL', s: [0.22, 0.7, 0.22], p: [-0.37, 1.36, 0], o: [0, -0.3, 0], c: 0x5c4a38 },
    { n: 'armR', s: [0.22, 0.7, 0.22], p: [0.37, 1.36, 0], o: [0, -0.3, 0], c: 0x5c4a38 },
    { n: 'legL', s: [0.2, 0.7, 0.2], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x3a3026 },
    { n: 'legR', s: [0.2, 0.7, 0.2], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x3a3026 },
  ],
  voidmite: [
    { n: 'seg0', s: [0.25, 0.19, 0.12], p: [0, 0.1, -0.2], c: 0x2a1238 },
    { n: 'seg1', s: [0.38, 0.25, 0.31], p: [0, 0.13, -0.02], c: 0x3a1a4e },
    { n: 'seg2', s: [0.19, 0.19, 0.06], p: [0, 0.1, 0.17], c: 0x2a1238 },
    { n: 'seg3', s: [0.06, 0.12, 0.06], p: [0, 0.06, 0.23], c: 0x24102f },
    { n: 'eyeL', s: [0.04, 0.04, 0.02], p: [0, 0, 0], o: [-0.06, 0.03, -0.07], c: 0xc070ff, e: true, parent: 'seg0' },
    { n: 'eyeR', s: [0.04, 0.04, 0.02], p: [0, 0, 0], o: [0.06, 0.03, -0.07], c: 0xc070ff, e: true, parent: 'seg0' },
  ],
  woolhorn: [
    { n: 'body', s: [0.78, 0.66, 1.05], p: [0, 0.86, 0], c: 0xf0ead6 },
    { n: 'head', s: [0.42, 0.42, 0.48], p: [0, 1.05, -0.55], o: [0, 0.02, -0.18], c: 0xe8e0c8 },
    { n: 'face', s: [0.32, 0.3, 0.06], p: [0, 0, 0], o: [0, -0.02, -0.42], c: 0x5a4636, parent: 'head' },
    { n: 'eyeL', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [-0.09, 0.04, -0.46], c: 0x111111, parent: 'head' },
    { n: 'eyeR', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [0.09, 0.04, -0.46], c: 0x111111, parent: 'head' },
    { n: 'hornL', s: [0.12, 0.22, 0.22], p: [0, 0, 0], o: [-0.27, 0.1, -0.12], c: 0x8a6a4a, parent: 'head' },
    { n: 'hornR', s: [0.12, 0.22, 0.22], p: [0, 0, 0], o: [0.27, 0.1, -0.12], c: 0x8a6a4a, parent: 'head' },
    { n: 'hornLt', s: [0.1, 0.1, 0.14], p: [0, 0, 0], o: [-0.27, -0.04, -0.28], c: 0x6e5236, parent: 'head' },
    { n: 'hornRt', s: [0.1, 0.1, 0.14], p: [0, 0, 0], o: [0.27, -0.04, -0.28], c: 0x6e5236, parent: 'head' },
    { n: 'leg0', s: [0.18, 0.56, 0.18], p: [-0.22, 0.56, -0.34], o: [0, -0.28, 0], c: 0x4a3a2c },
    { n: 'leg1', s: [0.18, 0.56, 0.18], p: [0.22, 0.56, -0.34], o: [0, -0.28, 0], c: 0x4a3a2c },
    { n: 'leg2', s: [0.18, 0.56, 0.18], p: [-0.22, 0.56, 0.34], o: [0, -0.28, 0], c: 0x4a3a2c },
    { n: 'leg3', s: [0.18, 0.56, 0.18], p: [0.22, 0.56, 0.34], o: [0, -0.28, 0], c: 0x4a3a2c },
  ],
  mudsnout: [
    { n: 'body', s: [0.8, 0.58, 1.1], p: [0, 0.62, 0], c: 0xc98a6a },
    { n: 'mud', s: [0.5, 0.06, 0.5], p: [0.1, 0.94, 0.15], c: 0x6e4a2e },
    { n: 'head', s: [0.5, 0.48, 0.46], p: [0, 0.72, -0.58], o: [0, 0.04, -0.18], c: 0xd49478 },
    { n: 'snout', s: [0.26, 0.2, 0.12], p: [0, 0, 0], o: [0, -0.04, -0.46], c: 0xe8a090, parent: 'head' },
    { n: 'nose', s: [0.16, 0.06, 0.02], p: [0, 0, 0], o: [0, -0.04, -0.53], c: 0x8a4a3a, parent: 'head' },
    { n: 'eyeL', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [-0.14, 0.08, -0.42], c: 0x111111, parent: 'head' },
    { n: 'eyeR', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [0.14, 0.08, -0.42], c: 0x111111, parent: 'head' },
    { n: 'earL', s: [0.14, 0.14, 0.06], p: [0, 0, 0], o: [-0.2, 0.28, -0.12], c: 0xb87a5a, parent: 'head' },
    { n: 'earR', s: [0.14, 0.14, 0.06], p: [0, 0, 0], o: [0.2, 0.28, -0.12], c: 0xb87a5a, parent: 'head' },
    { n: 'leg0', s: [0.22, 0.34, 0.22], p: [-0.24, 0.34, -0.36], o: [0, -0.17, 0], c: 0xa86a4c },
    { n: 'leg1', s: [0.22, 0.34, 0.22], p: [0.24, 0.34, -0.36], o: [0, -0.17, 0], c: 0xa86a4c },
    { n: 'leg2', s: [0.22, 0.34, 0.22], p: [-0.24, 0.34, 0.36], o: [0, -0.17, 0], c: 0xa86a4c },
    { n: 'leg3', s: [0.22, 0.34, 0.22], p: [0.24, 0.34, 0.36], o: [0, -0.17, 0], c: 0xa86a4c },
  ],
  fernhen: [
    { n: 'body', s: [0.38, 0.36, 0.5], p: [0, 0.42, 0], c: 0x5f9a4a },
    { n: 'wingL', s: [0.06, 0.24, 0.36], p: [-0.22, 0.48, 0], c: 0x4a8038 },
    { n: 'wingR', s: [0.06, 0.24, 0.36], p: [0.22, 0.48, 0], c: 0x4a8038 },
    { n: 'tail', s: [0.3, 0.3, 0.06], p: [0, 0.58, 0.28], r: [-0.4, 0, 0], c: 0x3f7a2c },
    { n: 'head', s: [0.24, 0.3, 0.24], p: [0, 0.62, -0.24], o: [0, 0.12, -0.04], c: 0x74b45a },
    { n: 'beak', s: [0.12, 0.08, 0.12], p: [0, 0, 0], o: [0, 0.12, -0.22], c: 0xf0a020, parent: 'head' },
    { n: 'crest', s: [0.05, 0.14, 0.2], p: [0, 0, 0], o: [0, 0.32, 0], c: 0x2f8a2a, parent: 'head' },
    { n: 'eyeL', s: [0.02, 0.05, 0.05], p: [0, 0, 0], o: [-0.13, 0.18, -0.06], c: 0x111111, parent: 'head' },
    { n: 'eyeR', s: [0.02, 0.05, 0.05], p: [0, 0, 0], o: [0.13, 0.18, -0.06], c: 0x111111, parent: 'head' },
    { n: 'leg0', s: [0.06, 0.28, 0.06], p: [-0.08, 0.28, 0.02], o: [0, -0.14, 0], c: 0xe0b030 },
    { n: 'leg1', s: [0.06, 0.28, 0.06], p: [0.08, 0.28, 0.02], o: [0, -0.14, 0], c: 0xe0b030 },
  ],
  cinderhusk: [
    { n: 'body', s: [0.5, 0.7, 0.28], p: [0, 1.04, 0], c: 0x6a5a4a },
    { n: 'head', s: [0.58, 0.48, 0.48], p: [0, 1.4, 0], o: [0, 0.24, 0], c: 0xd89a8a },
    { n: 'snout', s: [0.24, 0.22, 0.06], p: [0, 0, 0], o: [0, 0.12, -0.27], c: 0xe8a8a0, parent: 'head' },
    { n: 'eyeL', s: [0.08, 0.08, 0.02], p: [0, 0, 0], o: [-0.14, 0.3, -0.25], c: 0xe0d060, e: true, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.08, 0.02], p: [0, 0, 0], o: [0.14, 0.3, -0.25], c: 0xe0d060, e: true, parent: 'head' },
    { n: 'armL', s: [0.22, 0.7, 0.22], p: [-0.37, 1.36, 0], o: [0, -0.3, 0], c: 0x7aa070 },
    { n: 'armR', s: [0.22, 0.7, 0.22], p: [0.37, 1.36, 0], o: [0, -0.3, 0], c: 0xd89a8a },
    { n: 'legL', s: [0.23, 0.7, 0.23], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x5a4a3a },
    { n: 'legR', s: [0.23, 0.7, 0.23], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x5a4a3a },
  ],
  flarewisp: [
    { n: 'head', s: [0.5, 0.5, 0.5], p: [0, 1.5, 0], c: 0xf0c030, e: true },
    { n: 'eyeL', s: [0.1, 0.06, 0.02], p: [-0.12, 1.52, -0.26], c: 0x3a1a00 },
    { n: 'eyeR', s: [0.1, 0.06, 0.02], p: [0.12, 1.52, -0.26], c: 0x3a1a00 },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ n: `r${i}`, s: [0.12, 0.5, 0.12] as [number, number, number], p: [Math.cos(i * Math.PI / 4) * (i % 2 ? 0.45 : 0.32), i % 2 ? 1.05 : 0.55, Math.sin(i * Math.PI / 4) * (i % 2 ? 0.45 : 0.32)] as [number, number, number], c: 0xe8a020, e: true })),
  ],
  piglin: [
    { n: 'body', s: [0.5, 0.75, 0.25], p: [0, 1.12, 0], c: 0x7a4a2a },
    { n: 'head', s: [0.62, 0.5, 0.5], p: [0, 1.5, 0], o: [0, 0.25, 0], c: 0xe8a090 },
    { n: 'snout', s: [0.25, 0.25, 0.06], p: [0, 0, 0], o: [0, 0.18, -0.28], c: 0xf0b0a0, parent: 'head' },
    { n: 'armL', s: [0.25, 0.75, 0.25], p: [-0.37, 1.45, 0], o: [0, -0.3, 0], c: 0xe8a090 },
    { n: 'armR', s: [0.25, 0.75, 0.25], p: [0.37, 1.45, 0], o: [0, -0.3, 0], c: 0xe8a090 },
    { n: 'legL', s: [0.25, 0.75, 0.25], p: [-0.125, 0.75, 0], o: [0, -0.375, 0], c: 0x5a3a20 },
    { n: 'legR', s: [0.25, 0.75, 0.25], p: [0.125, 0.75, 0], o: [0, -0.375, 0], c: 0x5a3a20 },
  ],
  piglin_brute: [
    { n: 'body', s: [0.5, 0.75, 0.25], p: [0, 1.12, 0], c: 0x3a2a20 },
    { n: 'head', s: [0.62, 0.5, 0.5], p: [0, 1.5, 0], o: [0, 0.25, 0], c: 0xd08878 },
    { n: 'snout', s: [0.25, 0.25, 0.06], p: [0, 0, 0], o: [0, 0.18, -0.28], c: 0xe0a090, parent: 'head' },
    { n: 'armL', s: [0.25, 0.75, 0.25], p: [-0.37, 1.45, 0], o: [0, -0.3, 0], c: 0xd08878 },
    { n: 'armR', s: [0.25, 0.75, 0.25], p: [0.37, 1.45, 0], o: [0, -0.3, 0], c: 0xd08878 },
    { n: 'legL', s: [0.25, 0.75, 0.25], p: [-0.125, 0.75, 0], o: [0, -0.375, 0], c: 0x2a2018 },
    { n: 'legR', s: [0.25, 0.75, 0.25], p: [0.125, 0.75, 0], o: [0, -0.375, 0], c: 0x2a2018 },
  ],
  hoglin: [
    { n: 'body', s: [1.0, 0.9, 1.6], p: [0, 0.95, 0], c: 0xb87a60 },
    { n: 'mane', s: [0.04, 0.6, 1.1], p: [0, 1.65, -0.1], c: 0xe8d0a0 },
    { n: 'head', s: [0.85, 0.4, 1.0], p: [0, 1.0, -0.95], c: 0xc88a6a },
    { n: 'tuskL', s: [0.12, 0.6, 0.12], p: [-0.45, 1.2, -1.3], c: 0xf0e8d8 },
    { n: 'tuskR', s: [0.12, 0.6, 0.12], p: [0.45, 1.2, -1.3], c: 0xf0e8d8 },
    { n: 'legFL', s: [0.36, 0.85, 0.36], p: [-0.25, 0.85, -0.53], o: [0, -0.42, 0], c: 0x9a6248 },
    { n: 'legFR', s: [0.36, 0.85, 0.36], p: [0.25, 0.85, -0.53], o: [0, -0.42, 0], c: 0x9a6248 },
    { n: 'legBL', s: [0.3, 0.7, 0.3], p: [-0.3, 0.7, 0.62], o: [0, -0.35, 0], c: 0x9a6248 },
    { n: 'legBR', s: [0.3, 0.7, 0.3], p: [0.3, 0.7, 0.62], o: [0, -0.35, 0], c: 0x9a6248 },
  ],
  zoglin: [
    { n: 'body', s: [1.0, 0.9, 1.6], p: [0, 0.95, 0], c: 0xc07888 },
    { n: 'mane', s: [0.04, 0.6, 1.1], p: [0, 1.65, -0.1], c: 0xd8e0c0 },
    { n: 'head', s: [0.85, 0.4, 1.0], p: [0, 1.0, -0.95], c: 0xd08a96 },
    { n: 'tuskL', s: [0.12, 0.6, 0.12], p: [-0.45, 1.2, -1.3], c: 0xe8e8d8 },
    { n: 'tuskR', s: [0.12, 0.6, 0.12], p: [0.45, 1.2, -1.3], c: 0xe8e8d8 },
    { n: 'legFL', s: [0.36, 0.85, 0.36], p: [-0.25, 0.85, -0.53], o: [0, -0.42, 0], c: 0x9a5a68 },
    { n: 'legFR', s: [0.36, 0.85, 0.36], p: [0.25, 0.85, -0.53], o: [0, -0.42, 0], c: 0x9a5a68 },
    { n: 'legBL', s: [0.3, 0.7, 0.3], p: [-0.3, 0.7, 0.62], o: [0, -0.35, 0], c: 0x9a5a68 },
    { n: 'legBR', s: [0.3, 0.7, 0.3], p: [0.3, 0.7, 0.62], o: [0, -0.35, 0], c: 0x9a5a68 },
  ],
  witherbone: [
    { n: 'body', s: [0.55, 0.85, 0.24], p: [0, 1.3, 0], c: 0x2a2a2a },
    { n: 'head', s: [0.58, 0.58, 0.58], p: [0, 1.73, 0], o: [0, 0.29, 0], c: 0x343434 },
    { n: 'eyeL', s: [0.14, 0.12, 0.02], p: [0, 0, 0], o: [-0.13, 0.32, -0.3], c: 0x0a0a0a, parent: 'head' },
    { n: 'eyeR', s: [0.14, 0.12, 0.02], p: [0, 0, 0], o: [0.13, 0.32, -0.3], c: 0x0a0a0a, parent: 'head' },
    { n: 'armL', s: [0.14, 0.85, 0.14], p: [-0.38, 1.66, 0], o: [0, -0.36, 0], c: 0x2e2e2e },
    { n: 'armR', s: [0.14, 0.85, 0.14], p: [0.38, 1.66, 0], o: [0, -0.36, 0], c: 0x2e2e2e },
    { n: 'legL', s: [0.14, 0.85, 0.14], p: [-0.14, 0.85, 0], o: [0, -0.42, 0], c: 0x262626 },
    { n: 'legR', s: [0.14, 0.85, 0.14], p: [0.14, 0.85, 0], o: [0, -0.42, 0], c: 0x262626 },
  ],
  wailer: [
    { n: 'body', s: [4, 4, 4], p: [0, 2, 0], c: 0xeeeeee },
    { n: 'eyeL', s: [0.5, 0.25, 0.05], p: [0, 0, 0], o: [-0.9, 0.4, -2.02], c: 0x222222, parent: 'body' },
    { n: 'eyeR', s: [0.5, 0.25, 0.05], p: [0, 0, 0], o: [0.9, 0.4, -2.02], c: 0x222222, parent: 'body' },
    { n: 'mouth', s: [0.5, 0.25, 0.05], p: [0, 0, 0], o: [0, -0.6, -2.02], c: 0x444444, parent: 'body' },
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ n: `t${i}`, s: [0.5, 2.5, 0.5] as [number, number, number], p: [((i % 3) - 1) * 1.25, 0.1, (Math.floor(i / 3) - 1) * 1.25] as [number, number, number], o: [0, -1.25, 0] as [number, number, number], c: 0xdddddd })),
  ],
  emberslime: [
    { n: 'body', s: [0.52, 0.52, 0.52], p: [0, 0.26, 0], c: 0x4a1a0a },
    { n: 'core', s: [0.26, 0.26, 0.26], p: [0, 0.26, 0], c: 0xf0a020, e: true },
    { n: 'eyeL', s: [0.1, 0.06, 0.02], p: [-0.12, 0.34, -0.27], c: 0xf8d040, e: true },
    { n: 'eyeR', s: [0.1, 0.06, 0.02], p: [0.12, 0.34, -0.27], c: 0xf8d040, e: true },
  ],
  lavastrider: [
    { n: 'body', s: [1, 0.88, 1], p: [0, 1.25, 0], c: 0x9a2a2a },
    { n: 'eyeL', s: [0.14, 0.08, 0.02], p: [-0.2, 1.45, -0.51], c: 0x111111 },
    { n: 'eyeR', s: [0.14, 0.08, 0.02], p: [0.2, 1.45, -0.51], c: 0x111111 },
    { n: 'leg0', s: [0.25, 1, 0.25], p: [-0.25, 1, 0], o: [0, -0.5, 0], c: 0x5a1a2a },
    { n: 'leg1', s: [0.25, 1, 0.25], p: [0.25, 1, 0], o: [0, -0.5, 0], c: 0x5a1a2a },
  ],
  voidwyrm: [
    { n: 'body', s: [3, 2.2, 6], p: [0, 2.2, 0], c: 0x16141a },
    { n: 'belly', s: [2.4, 0.4, 5], p: [0, 1.05, 0], c: 0x2a2630 },
    ...[0, 1, 2, 3].map((i) => ({ n: `spine${i}`, s: [0.3, 0.6, 0.6] as [number, number, number], p: [0, 3.55, -2 + i * 1.4] as [number, number, number], c: 0x3a3442 })),
    ...[0, 1, 2].map((i) => ({ n: `neck${i}`, s: [1.1, 1, 1.3] as [number, number, number], p: [0, 2.5 + i * 0.15, -3.6 - i * 1.25] as [number, number, number], c: 0x1c1a22 })),
    { n: 'head', s: [1.7, 1.3, 2.4], p: [0, 3.0, -8.2], c: 0x121016 },
    { n: 'snout', s: [1.2, 0.6, 1.4], p: [0, 2.75, -9.9], c: 0x18161c },
    { n: 'jaw', s: [1.2, 0.35, 1.8], p: [0, 2.2, -9.2], c: 0x1e1a24 },
    { n: 'eyeL', s: [0.35, 0.18, 0.06], p: [-0.55, 3.25, -9.42], c: 0xd27bff, e: true },
    { n: 'eyeR', s: [0.35, 0.18, 0.06], p: [0.55, 3.25, -9.42], c: 0xd27bff, e: true },
    { n: 'hornL', s: [0.2, 0.5, 0.6], p: [-0.55, 3.85, -7.6], c: 0xd8d0c8 },
    { n: 'hornR', s: [0.2, 0.5, 0.6], p: [0.55, 3.85, -7.6], c: 0xd8d0c8 },
    { n: 'wingL', s: [0.1, 0.1, 0.1], p: [-1.5, 3.0, -1.2], c: 0x16141a },
    { n: 'wingBoneL', s: [7, 0.35, 0.35], p: [0, 0, 0], o: [-3.5, 0, 0], c: 0x26222c, parent: 'wingL' },
    { n: 'wingSkinL', s: [7, 0.08, 4.2], p: [0, 0, 0], o: [-3.5, 0, 2.1], c: 0x3c2e48, parent: 'wingL' },
    { n: 'wingR', s: [0.1, 0.1, 0.1], p: [1.5, 3.0, -1.2], c: 0x16141a },
    { n: 'wingBoneR', s: [7, 0.35, 0.35], p: [0, 0, 0], o: [3.5, 0, 0], c: 0x26222c, parent: 'wingR' },
    { n: 'wingSkinR', s: [7, 0.08, 4.2], p: [0, 0, 0], o: [3.5, 0, 2.1], c: 0x3c2e48, parent: 'wingR' },
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ n: `tail${i}`, s: [1 - i * 0.12, 0.9 - i * 0.1, 1.4] as [number, number, number], p: [0, 2.3 - i * 0.12, 3.7 + i * 1.35] as [number, number, number], c: 0x1c1a22 })),
    ...[0, 1].flatMap((side) => [0, 1].map((f) => ({ n: `leg${side}${f}`, s: [0.6, 1.4, 0.6] as [number, number, number], p: [side ? 1.2 : -1.2, 1.4, f ? 1.8 : -1.8] as [number, number, number], o: [0, -0.7, 0] as [number, number, number], c: 0x1a1820 }))),
  ],
  riftcore: [
    { n: 'base', s: [1.2, 0.25, 1.2], p: [0, 0.12, 0], c: 0x2c2a30 },
    { n: 'frame', s: [0.05, 0.05, 0.05], p: [0, 1.3, 0], c: 0xd8e8f0 },
    ...[[0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1], [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1], [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0]].map(([a, b, c], i) => ({ n: `bar${i}`, s: (a === 0 ? [0.95, 0.07, 0.07] : b === 0 ? [0.07, 0.95, 0.07] : [0.07, 0.07, 0.95]) as [number, number, number], p: [0, 0, 0] as [number, number, number], o: [a * 0.45, b * 0.45, c * 0.45] as [number, number, number], c: 0xd8ecf8, e: true, parent: 'frame' })),
    { n: 'core', s: [0.5, 0.5, 0.5], p: [0, 1.3, 0], c: 0xf06ab0, e: true },
  ],
  shellward: [
    { n: 'base', s: [1, 0.5, 1], p: [0, -0.25, 0], c: 0x7e4e8a },
    { n: 'head', s: [0.55, 0.55, 0.55], p: [0, -0.05, 0], c: 0xe8d8a0 },
    { n: 'eyeL', s: [0.1, 0.08, 0.02], p: [-0.12, 0.05, -0.28], c: 0x3a2a20 },
    { n: 'eyeR', s: [0.1, 0.08, 0.02], p: [0.12, 0.05, -0.28], c: 0x3a2a20 },
    { n: 'lid', s: [1.02, 0.55, 1.02], p: [0, 0, 0], o: [0, 0.27, 0], c: 0x9a6aa8 },
  ],
  voidstalker: [
    { n: 'body', s: [0.5, 0.75, 0.25], p: [0, 2.1, 0], c: 0x111116 },
    { n: 'head', s: [0.5, 0.5, 0.5], p: [0, 2.45, 0], o: [0, 0.25, 0], c: 0x16161c },
    { n: 'eyeL', s: [0.16, 0.05, 0.02], p: [0, 0, 0], o: [-0.12, 0.22, -0.26], c: 0xd27bff, e: true, parent: 'head' },
    { n: 'eyeR', s: [0.16, 0.05, 0.02], p: [0, 0, 0], o: [0.12, 0.22, -0.26], c: 0xd27bff, e: true, parent: 'head' },
    { n: 'armL', s: [0.12, 1.85, 0.12], p: [-0.32, 2.4, 0], o: [0, -0.9, 0], c: 0x111116 },
    { n: 'armR', s: [0.12, 1.85, 0.12], p: [0.32, 2.4, 0], o: [0, -0.9, 0], c: 0x111116 },
    { n: 'legL', s: [0.12, 1.75, 0.12], p: [-0.12, 1.75, 0], o: [0, -0.875, 0], c: 0x111116 },
    { n: 'legR', s: [0.12, 1.75, 0.12], p: [0.12, 1.75, 0], o: [0, -0.875, 0], c: 0x111116 },
  ],
  hollowed: [
    { n: 'body', s: [0.5, 0.7, 0.28], p: [0, 1.04, 0], c: 0x3a3a4a },
    { n: 'rags', s: [0.52, 0.18, 0.3], p: [0, 0.74, 0], c: 0x2a2a34 },
    { n: 'head', s: [0.48, 0.48, 0.48], p: [0, 1.4, 0], o: [0, 0.24, 0], c: 0x7a8a6a },
    { n: 'eyeL', s: [0.1, 0.08, 0.02], p: [0, 0, 0], o: [-0.11, 0.26, -0.25], c: 0xd8f0c0, e: true, parent: 'head' },
    { n: 'eyeR', s: [0.1, 0.08, 0.02], p: [0, 0, 0], o: [0.11, 0.26, -0.25], c: 0xd8f0c0, e: true, parent: 'head' },
    { n: 'mouth', s: [0.2, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.1, -0.25], c: 0x2a3020, parent: 'head' },
    { n: 'armL', s: [0.22, 0.7, 0.22], p: [-0.37, 1.36, 0], o: [0, -0.3, 0], c: 0x7a8a6a },
    { n: 'armR', s: [0.22, 0.7, 0.22], p: [0.37, 1.36, 0], o: [0, -0.3, 0], c: 0x7a8a6a },
    { n: 'legL', s: [0.23, 0.7, 0.23], p: [-0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x2e3a4e },
    { n: 'legR', s: [0.23, 0.7, 0.23], p: [0.12, 0.7, 0], o: [0, -0.35, 0], c: 0x2e3a4e },
  ],
  rattlebone: [
    { n: 'body', s: [0.44, 0.7, 0.2], p: [0, 1.06, 0], c: 0xd8d4c4 },
    { n: 'ribs', s: [0.34, 0.06, 0.22], p: [0, 1.1, 0], c: 0x8a8678 },
    { n: 'head', s: [0.48, 0.48, 0.48], p: [0, 1.42, 0], o: [0, 0.24, 0], c: 0xe4e0d0 },
    { n: 'eyeL', s: [0.12, 0.1, 0.02], p: [0, 0, 0], o: [-0.11, 0.26, -0.25], c: 0x1a1a1a, parent: 'head' },
    { n: 'eyeR', s: [0.12, 0.1, 0.02], p: [0, 0, 0], o: [0.11, 0.26, -0.25], c: 0x1a1a1a, parent: 'head' },
    { n: 'jaw', s: [0.3, 0.06, 0.02], p: [0, 0, 0], o: [0, 0.08, -0.25], c: 0x3a3a3a, parent: 'head' },
    { n: 'armL', s: [0.12, 0.72, 0.12], p: [-0.32, 1.38, 0], o: [0, -0.32, 0], c: 0xd8d4c4 },
    { n: 'armR', s: [0.12, 0.72, 0.12], p: [0.32, 1.38, 0], o: [0, -0.32, 0], c: 0xd8d4c4 },
    { n: 'bow', s: [0.05, 0.7, 0.05], p: [0, 0, 0], o: [0, -0.62, -0.12], c: 0x6b4a2a, parent: 'armR' },
    { n: 'string', s: [0.01, 0.62, 0.01], p: [0, 0, 0], o: [0, -0.62, -0.02], c: 0xeeeeee, parent: 'armR' },
    { n: 'legL', s: [0.12, 0.72, 0.12], p: [-0.12, 0.72, 0], o: [0, -0.36, 0], c: 0xd8d4c4 },
    { n: 'legR', s: [0.12, 0.72, 0.12], p: [0.12, 0.72, 0], o: [0, -0.36, 0], c: 0xd8d4c4 },
  ],
  duskweaver: [
    { n: 'body', s: [0.86, 0.55, 0.9], p: [0, 0.58, 0.38], c: 0x2a1e34 },
    { n: 'mark', s: [0.4, 0.04, 0.4], p: [0, 0.86, 0.42], c: 0x6a2a6a },
    { n: 'head', s: [0.6, 0.46, 0.56], p: [0, 0.52, -0.32], o: [0, 0, -0.1], c: 0x3a2a44 },
    { n: 'eye0', s: [0.1, 0.08, 0.02], p: [0, 0, 0], o: [-0.15, 0.08, -0.39], c: 0xff4060, e: true, parent: 'head' },
    { n: 'eye1', s: [0.1, 0.08, 0.02], p: [0, 0, 0], o: [0.15, 0.08, -0.39], c: 0xff4060, e: true, parent: 'head' },
    { n: 'eye2', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [-0.06, 0.16, -0.39], c: 0xff8090, e: true, parent: 'head' },
    { n: 'eye3', s: [0.06, 0.06, 0.02], p: [0, 0, 0], o: [0.06, 0.16, -0.39], c: 0xff8090, e: true, parent: 'head' },
    ...[0, 1, 2, 3].flatMap((i) => [
      { n: `legL${i}`, s: [0.9, 0.07, 0.07] as [number, number, number], p: [-0.25, 0.55, -0.4 + i * 0.22] as [number, number, number], o: [-0.42, 0, 0] as [number, number, number], r: [0, (i - 1.5) * 0.35, 0.55] as [number, number, number], c: 0x1e1626 },
      { n: `legR${i}`, s: [0.9, 0.07, 0.07] as [number, number, number], p: [0.25, 0.55, -0.4 + i * 0.22] as [number, number, number], o: [0.42, 0, 0] as [number, number, number], r: [0, -(i - 1.5) * 0.35, -0.55] as [number, number, number], c: 0x1e1626 },
    ]),
  ],
};

function playerParts(a: Appearance): PartSpec[] {
  const skin = SKIN[a.skin % SKIN.length], hair = HAIR[a.hair % HAIR.length], shirt = CLOTH[a.shirt % CLOTH.length], pants = CLOTH[a.pants % CLOTH.length];
  const dark = (c: number) => (((c >> 16) & 255) * 0.6) << 16 | (((c >> 8) & 255) * 0.6) << 8 | ((c & 255) * 0.6);
  return [
    { n: 'body', s: [0.46, 0.68, 0.24], p: [0, 1.02, 0], c: shirt },
    { n: 'belt', s: [0.47, 0.06, 0.25], p: [0, 0.71, 0], c: dark(pants) },
    { n: 'head', s: [0.46, 0.46, 0.46], p: [0, 1.36, 0], o: [0, 0.23, 0], c: skin },
    { n: 'hair', s: [0.5, 0.14, 0.5], p: [0, 0, 0], o: [0, 0.43, 0.01], c: hair, parent: 'head' },
    { n: 'hairB', s: [0.5, 0.34, 0.08], p: [0, 0, 0], o: [0, 0.3, 0.23], c: hair, parent: 'head' },
    { n: 'eyeL', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [-0.1, 0.24, -0.235], c: 0xffffff, parent: 'head' },
    { n: 'eyeR', s: [0.08, 0.06, 0.02], p: [0, 0, 0], o: [0.1, 0.24, -0.235], c: 0xffffff, parent: 'head' },
    { n: 'pupL', s: [0.04, 0.06, 0.02], p: [0, 0, 0], o: [-0.08, 0.24, -0.24], c: 0x2a3a6a, parent: 'head' },
    { n: 'pupR', s: [0.04, 0.06, 0.02], p: [0, 0, 0], o: [0.12, 0.24, -0.24], c: 0x2a3a6a, parent: 'head' },
    { n: 'armL', s: [0.2, 0.68, 0.2], p: [-0.34, 1.32, 0], o: [0, -0.28, 0], c: shirt },
    { n: 'handL', s: [0.2, 0.2, 0.2], p: [0, 0, 0], o: [0, -0.56, 0], c: skin, parent: 'armL' },
    { n: 'armR', s: [0.2, 0.68, 0.2], p: [0.34, 1.32, 0], o: [0, -0.28, 0], c: shirt },
    { n: 'handR', s: [0.2, 0.2, 0.2], p: [0, 0, 0], o: [0, -0.56, 0], c: skin, parent: 'armR' },
    { n: 'legL', s: [0.22, 0.68, 0.22], p: [-0.115, 0.68, 0], o: [0, -0.34, 0], c: pants },
    { n: 'legR', s: [0.22, 0.68, 0.22], p: [0.115, 0.68, 0], o: [0, -0.34, 0], c: pants },
    { n: 'shoeL', s: [0.23, 0.1, 0.24], p: [0, 0, 0], o: [0, -0.63, -0.01], c: 0x2a2018, parent: 'legL' },
    { n: 'shoeR', s: [0.23, 0.1, 0.24], p: [0, 0, 0], o: [0, -0.63, -0.01], c: 0x2a2018, parent: 'legR' },
  ];
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function boxGeo(s: [number, number, number], c: number): THREE.BufferGeometry {
  const key = `${s.join(',')}|${c}`;
  let g = geoCache.get(key);
  if (g) return g;
  g = new THREE.BoxGeometry(s[0], s[1], s[2]);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  const r = ((c >> 16) & 255) / 255, gg = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / 4);
    const v = 0.94 + ((f * 37 + i * 13) % 7) / 60;
    col[i * 3] = r * v; col[i * 3 + 1] = gg * v; col[i * 3 + 2] = b * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geoCache.set(key, g);
  return g;
}

interface Snap { t: number; x: number; y: number; z: number; yaw: number; pitch: number; }

export interface EntityView {
  cos?: Equipped;
  cape?: THREE.Object3D | null;
  capeT?: number;
  trailT?: number;
  squish?: number;
  wings?: [THREE.Object3D, THREE.Object3D] | null;
  peekS?: number;
  cage?: boolean;
  id: string;
  kind: 'mob' | 'item' | 'arrow' | 'tnt' | 'cart' | 'fireball' | 'frame' | 'boat' | 'cushion' | 'stand' | 'painting' | 'player';
  type: number;
  obj: THREE.Group;
  parts: Map<string, THREE.Object3D>;
  mats: THREE.ShaderMaterial[];
  snaps: Snap[];
  x: number; y: number; z: number; yaw: number; pitch: number;
  flags: number;
  extra: number;
  walk: number;
  lastX: number; lastZ: number;
  prevY?: number; vy?: number;
  look?: HeadLook; flap?: Flap; sq?: Squish;
  dying: number;
  hurtT: number;
  swimT?: number;
  glideT?: number;
  glideRoll?: number;
  lightT: number;
  light: number;
  name?: string;
  tag?: THREE.Sprite;
  hw: number; h: number;
  lastY?: number;
  tilt?: number;
  roll?: number;
  swing: number;
  bob: number;
  age: number;
  spd: number;
  spec?: VanillaSpec;
  box?: number[];
  rig?: Map<string, RigPart>;
  limbs?: [THREE.Object3D, number][];
}

type Built = { obj: THREE.Group; parts: Map<string, THREE.Object3D>; mats: THREE.ShaderMaterial[]; spec?: VanillaSpec; rig?: Map<string, RigPart> };
const armGeoCache: { g?: THREE.BufferGeometry; s?: THREE.BufferGeometry } = {};

export type LightProbe = (x: number, y: number, z: number) => number;

const GLIDE_Q = new THREE.Quaternion(), GLIDE_Q2 = new THREE.Quaternion(), AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0);

export function trailHidden(flags: number): boolean { return (flags & 2) !== 0 || (flags & (1 << 14)) !== 0; }

const baseUpdateWorld = THREE.Object3D.prototype.updateMatrixWorld;
function updateShown(this: THREE.Object3D, force?: boolean): void { if (this.visible) baseUpdateWorld.call(this, force); }

export class EntityRenderer {
  readonly group = new THREE.Group();
  readonly views = new Map<string, EntityView>();
  private u: WorldUniforms;
  private atlas: TextureAtlas;
  private probe: LightProbe;
  interpDelay = 110;

  cam: THREE.Camera | null = null;
  myHash = -1;
  firstPerson = true;
  private tetherTex = new Map<string, THREE.Texture>();

  readonly maps = new MapTextures();

  constructor(u: WorldUniforms, atlas: TextureAtlas, probe: LightProbe) {
    this.u = u; this.atlas = atlas; this.probe = probe;
    this.maps.setSprites((k) => atlas.entityCanvases.get(k));
  }

  mapModel(mapId: number, background = true): { obj: THREE.Group; mats: THREE.ShaderMaterial[] } {
    const obj = new THREE.Group(), mats: THREE.ShaderMaterial[] = [];
    const plane = (tex: THREE.Texture, size: number, z: number) => {
      const g = new THREE.PlaneGeometry(size, size);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3));
      const m = this.material(tex);
      m.transparent = true; m.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(g, m);
      mesh.position.z = z;
      obj.add(mesh); mats.push(m);
    };
    if (background) plane(this.maps.background(), 1, 0);
    if (mapId >= 0) plane(this.maps.texture(mapId), background ? 128 / 142 : 1, 0.002);
    return { obj, mats };
  }

  setAtlas(a: TextureAtlas): void {
    this.atlas = a;
    this.maps.setSprites((k) => a.entityCanvases.get(k));
    if (this.tntMesh) { this.group.remove(this.tntMesh); this.tntMesh.dispose(); this.tntMesh = null; this.tntCap = 0; }
    const now = performance.now();
    for (const v of [...this.views.values()]) {
      const app = (v as EntityView & { app?: Appearance }).app;
      const skin = (v as EntityView & { skin?: { png: string; slim: boolean } | null }).skin;
      const snap = { id: v.id, kind: v.kind, type: v.type, x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, flags: v.flags, extra: v.extra, name: v.name };
      this.removeNow(v.id);
      this.upsert(snap.id, snap.kind, snap.type, snap.x, snap.y, snap.z, snap.yaw, snap.pitch, snap.flags, snap.extra, now, snap.name ? { name: snap.name, appearance: app, skin } : undefined);
    }
  }

  private skinTex = new Map<string, THREE.Texture>();

  customSkinTexture(png: string): THREE.Texture {
    let t = this.skinTex.get(png);
    if (t) return t;
    const img = new Image();
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    const tex = t;
    img.onload = () => { const g = cv.getContext('2d')!; g.clearRect(0, 0, 64, 64); g.drawImage(img, 0, 0); opaqueBaseLayer(cv); tex.needsUpdate = true; };
    img.src = png;
    if (this.skinTex.size > 80) { const first = this.skinTex.keys().next().value!; this.skinTex.get(first)?.dispose(); this.skinTex.delete(first); }
    this.skinTex.set(png, t);
    return t;
  }

  private vanilla(key: MobType | 'player', skin = 0, texKey?: string, custom?: { png: string; slim: boolean }, override?: VanillaSpec): Built | null {
    let spec = override ?? (key === 'player' && custom ? playerSpec(custom.slim) : VANILLA[key]);
    if (!spec) return null;
    if (key === 'emberslime' && (this.atlas.entityCanvases.get('magmacube')?.height ?? 64) === 32) spec = MAGMA_OLD;
    else if (key !== 'player') { const cv = this.atlas.entityCanvases.get((texKey && this.atlas.entityTextures.has(texKey) ? texKey : spec.main) as string); if (cv && cv.width === (spec.texW ?? 64) && cv.height !== spec.texH) spec = trimSpec(spec, cv.height); }
    const count = this.atlas.playerSkinCount;
    const mainKey = key === 'player' ? (count ? `player${skin % count}` : '') : spec.main;
    const tex = custom ? this.customSkinTexture(custom.png) : (texKey ? this.atlas.entityTextures.get(texKey) : undefined) ?? this.atlas.entityTextures.get(mainKey);
    if (!tex) return null;
    const mats: THREE.ShaderMaterial[] = [];
    const main = this.material(tex);
    mats.push(main);
    let overlay: THREE.ShaderMaterial | null = null, emissive: THREE.ShaderMaterial | null = null;
    const ovTex = spec.overlay ? this.atlas.entityTextures.get(spec.overlay) : undefined;
    if (ovTex) {
      const glow = spec.overlay === 'spider_eyes' || spec.overlay === 'enderman_eyes' || spec.overlay === 'phantom_eyes' || spec.overlay === 'warden_glow' || spec.overlay === 'copper_golem_eyes' || spec.overlay === 'creaking_eyes';
      const m = this.material(ovTex, glow);
      mats.push(m);
      if (glow) emissive = m; else overlay = m;
    }
    const b = buildVanilla(spec, main, overlay, emissive);
    if (key === 'shellward') b.obj.children[0].position.y -= 0.5;
    return { obj: b.obj, parts: b.parts, mats, spec, rig: b.rig };
  }

  private cubeTex = new Map<string, THREE.Texture>();

  private cubeTexture(key: string): THREE.Texture {
    const pack = this.atlas.entityTextures.get(key);
    if (pack) return pack;
    let t = this.cubeTex.get(key);
    if (t) return t;
    const big = !key.endsWith('_small'), inner = key.includes('inner'), W = big ? 128 : 64;
    const s = inner ? (big ? 16 : 8) : (big ? 18 : 10), v0 = inner ? (big ? 36 : 20) : 0;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = W;
    const g = cv.getContext('2d')!;
    const faces: [number, number, number, number][] = [[s, v0, s, s], [2 * s, v0, s, s], [0, v0 + s, s, s], [s, v0 + s, s, s], [2 * s, v0 + s, s, s], [3 * s, v0 + s, s, s]];
    let seed = s * 31 + (inner ? 7 : 3);
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (const [fx, fy, fw, fh] of faces) for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const edge = x === 0 || y === 0 || x === fw - 1 || y === fh - 1;
      if (inner) { const k = 0.82 + rnd() * 0.3; g.fillStyle = `rgb(${Math.round(222 * k)},${Math.round(196 * k)},${Math.round(70 * k)})`; }
      else { const a = edge ? 0.75 : 0.18 + rnd() * 0.12; g.fillStyle = edge ? `rgba(250,232,150,${a})` : `rgba(255,245,190,${a})`; }
      g.fillRect(fx + x, fy + y, 1, 1);
    }
    if (!inner) {
      const [fx, fy, fw] = faces[3], e = big ? 3 : 2;
      g.fillStyle = 'rgba(40,32,20,1)';
      g.fillRect(fx + Math.round(fw * 0.22), fy + Math.round(fw * 0.32), e, e);
      g.fillRect(fx + fw - Math.round(fw * 0.22) - e, fy + Math.round(fw * 0.32), e, e);
      g.fillRect(fx + Math.round(fw / 2) - 1, fy + Math.round(fw * 0.62), 2, 1);
    }
    t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    this.cubeTex.set(key, t);
    return t;
  }

  private breezeTexture(key: 'breeze' | 'breeze_wind' | 'breeze_eyes'): THREE.Texture | null {
    const pack = this.atlas.entityTextures.get(key);
    if (pack) return pack;
    if (key === 'breeze_eyes') return null;
    let t = this.cubeTex.get(key);
    if (t) return t;
    const W = key === 'breeze' ? 32 : 128;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = W;
    const g = cv.getContext('2d')!;
    let seed = W * 17 + 5;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    if (key === 'breeze') {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
        if (y < 8 && (x < 8 || x >= 24)) continue;
        const k = 0.8 + rnd() * 0.25, top = y < 8;
        g.fillStyle = `rgb(${Math.round((top ? 168 : 150) * k)},${Math.round((top ? 178 : 160) * k)},${Math.round(224 * k)})`;
        g.fillRect(x, y, 1, 1);
      }
      g.fillStyle = 'rgb(84,92,150)';
      g.fillRect(8, 13, 8, 3);
      g.fillStyle = 'rgb(255,226,120)';
      g.fillRect(10, 11, 2, 1); g.fillRect(13, 11, 2, 1);
      for (let y = 17; y < 27; y++) for (let x = 0; x < 8; x++) {
        if (y < 19 && (x < 2 || x >= 6)) continue;
        const k = 0.75 + rnd() * 0.3;
        g.fillStyle = `rgb(${Math.round(196 * k)},${Math.round(206 * k)},${Math.round(250 * k)})`;
        g.fillRect(x, y, 1, 1);
      }
    } else {
      for (const [v0, h] of [[18, 6], [40, 6], [62, 5]] as const) for (let y = v0; y < v0 + h; y++) for (let x = 0; x < W; x++) {
        if (rnd() < 0.35) continue;
        g.fillStyle = `rgba(${215 + Math.round(rnd() * 40)},${225 + Math.round(rnd() * 30)},255,${0.25 + rnd() * 0.35})`;
        g.fillRect(x, y, 1 + Math.floor(rnd() * 3), 1);
      }
    }
    t = new THREE.CanvasTexture(cv);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    this.cubeTex.set(key, t);
    return t;
  }

  private windTex: { src: THREE.Texture | null; t: THREE.Texture } | null = null;

  private windChargeTexture(): THREE.Texture {
    const pack = this.atlas.entityTextures.get('wind_charge') ?? null;
    if (this.windTex && this.windTex.src === pack) return this.windTex.t;
    let t: THREE.Texture;
    if (pack) t = pack.clone();
    else {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 32;
      const g = cv.getContext('2d')!;
      let seed = 4242;
      const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
      const area = (x0: number, y0: number, w: number, hh: number, core: boolean) => {
        for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + w; x++) {
          if (!core && rnd() < 0.4) continue;
          const k = rnd();
          g.fillStyle = core ? `rgba(${200 + Math.round(k * 50)},${215 + Math.round(k * 40)},255,${0.75 + k * 0.25})` : `rgba(${210 + Math.round(k * 45)},${222 + Math.round(k * 33)},255,${0.3 + k * 0.4})`;
          g.fillRect(x, y, 1 + Math.floor(rnd() * 2), 1);
        }
      };
      area(0, 0, 16, 8, true);
      area(0, 9, 24, 10, false);
      area(15, 20, 32, 10, false);
      t = new THREE.CanvasTexture(cv);
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    }
    t.wrapS = THREE.RepeatWrapping;
    t.needsUpdate = true;
    this.windTex = { src: pack, t };
    return t;
  }

  private windCharge(): Built {
    const m = this.material(this.windChargeTexture());
    m.uniforms.uBlend.value = 1; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide;
    const built = buildVanilla(WIND_CHARGE_SPEC, m, null, null);
    const root = built.obj.children[0];
    root.scale.setScalar(1 / 16);
    root.position.set(0, 0, 0);
    built.obj.traverse((o) => { o.renderOrder = 2; });
    return { obj: built.obj, parts: built.parts, mats: [m] };
  }

  private breeze(): Built {
    const obj = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];
    const parts = new Map<string, THREE.Object3D>();
    const base = { main: 'magmacube' as const, height: 1.77, modelH: 28.32, rig: 'magma' as const };
    const rodAt = (i: number) => { const a = (i / 3) * Math.PI * 2; return { n: `rod${i}`, parent: 'rods', pivot: [Math.sin(a) * 5.5, 0, Math.cos(a) * 5.5] as [number, number, number], rot: [0.25, a, 0] as [number, number, number], cubes: [{ o: [-1, -4, -1] as [number, number, number], s: [2, 8, 2] as [number, number, number], uv: [0, 17] as [number, number] }] }; };
    const bodySpec: VanillaSpec = { ...base, key: 'breeze_body', texW: 32, texH: 32, parts: [
      { n: 'bhead', pivot: [0, 0, 0], cubes: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }] },
      { n: 'rods', pivot: [0, 6, 0], cubes: [] }, rodAt(0), rodAt(1), rodAt(2),
    ] };
    const windSpec: VanillaSpec = { ...base, key: 'breeze_wind', texW: 128, texH: 128, parts: [
      { n: 'wind', pivot: [0, 0, 0], cubes: [{ o: [-7, 7, -7], s: [14, 6, 14], uv: [0, 4] }, { o: [-5, 13, -5], s: [10, 6, 10], uv: [0, 30] }, { o: [-3, 19, -3], s: [6, 5, 6], uv: [0, 56] }] },
    ] };
    const bm = this.material(this.breezeTexture('breeze'));
    mats.push(bm);
    const eyesTex = this.breezeTexture('breeze_eyes');
    let em: THREE.ShaderMaterial | null = null;
    if (eyesTex) { em = this.material(eyesTex, true); em.uniforms.uBlend.value = 1; em.transparent = true; em.depthWrite = false; mats.push(em); }
    const body = buildVanilla(bodySpec, bm, null, null);
    obj.add(body.obj);
    if (em) { const eyes = buildVanilla({ ...bodySpec, parts: bodySpec.parts.slice(0, 1).map((p) => ({ ...p, n: 'eyes', cubes: p.cubes.map((c) => ({ ...c, inf: 0.02 })) })) }, em, null, null); eyes.obj.renderOrder = 3; obj.add(eyes.obj); parts.set('eyes', eyes.parts.get('eyes')!); }
    const wm = this.material(this.breezeTexture('breeze_wind'));
    wm.uniforms.uBlend.value = 1; wm.transparent = true; wm.depthWrite = false; wm.side = THREE.DoubleSide;
    mats.push(wm);
    const wind = buildVanilla(windSpec, wm, null, null);
    wind.obj.renderOrder = 2;
    wind.obj.traverse((o) => { o.renderOrder = 2; });
    obj.add(wind.obj);
    for (const [k, o] of body.parts) parts.set(k, o);
    parts.set('wind', wind.parts.get('wind')!);
    return { obj, parts, mats };
  }

  private sulfurCube(big: boolean, held: number): Built {
    const obj = new THREE.Group();
    const mats: THREE.ShaderMaterial[] = [];
    const suffix = big ? '' : '_small', W = big ? 128 : 64;
    const outerSpec: VanillaSpec = { key: `sulfur_outer${suffix}`, main: 'magmacube', texW: W, texH: W, height: 1, modelH: 16, rig: 'magma', parts: [{ n: 'outer', pivot: [0, 0, 0], cubes: [big ? { o: [-9, 6, -9], s: [18, 18, 18], uv: [0, 0] } : { o: [-5, 14, -5], s: [10, 10, 10], uv: [0, 0] }] }] };
    const innerSpec: VanillaSpec = { key: `sulfur_inner${suffix}`, main: 'magmacube', texW: W, texH: W, height: 1, modelH: 16, rig: 'magma', parts: [{ n: 'inner', pivot: [0, 0, 0], cubes: [big ? { o: [-8, 7, -8], s: [16, 16, 16], uv: [0, 36] } : { o: [-4, 15, -4], s: [8, 8, 8], uv: [0, 20] }] }] };
    if (held && getItem(held)) {
      const m = this.itemModel(held);
      m.obj.scale.setScalar(0.86 / 0.26);
      m.obj.position.y = 0.5625;
      obj.add(m.obj);
      mats.push(...m.mats);
    } else {
      const im = this.material(this.cubeTexture(`sulfur_cube_inner${suffix}`));
      mats.push(im);
      obj.add(buildVanilla(innerSpec, im, null, null).obj);
    }
    const om = this.material(this.cubeTexture(`sulfur_cube_outer${suffix}`));
    om.uniforms.uBlend.value = 1;
    om.transparent = true;
    om.depthWrite = false;
    mats.push(om);
    const outer = buildVanilla(outerSpec, om, null, null).obj;
    outer.renderOrder = 2;
    outer.traverse((o) => { o.renderOrder = 2; });
    obj.add(outer);
    return { obj, parts: new Map(), mats };
  }

  private material(map: THREE.Texture | null = null, emissive = false): THREE.ShaderMaterial {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uFogColor: this.u.uFogColor, uFogNear: this.u.uFogNear, uFogFar: this.u.uFogFar, uLight: { value: 1 }, uHurt: { value: 0 }, uWhite: { value: 0 },
        uMap: { value: map }, uUseMap: { value: map ? 1 : 0 }, uEmissive: { value: emissive ? 1 : 0 }, uOpacity: { value: 1 }, uGlint: { value: 0 }, uTime: this.u.uTime, uBlend: { value: 0 }, uUvOff: { value: new THREE.Vector2() },
      },
      vertexShader: `attribute vec3 color; uniform vec2 uUvOff; varying vec3 vColor; varying vec2 vUv; varying float vFog; varying float vShade;
        void main(){ vColor = color; vUv = uv + uUvOff; vec3 n = normalize(mat3(modelMatrix) * normal);
        vShade = 0.6 + 0.4 * max(n.y, 0.0) + 0.15 * abs(n.z) - 0.12 * max(-n.y, 0.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0); vFog = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uLight; uniform float uHurt; uniform float uWhite;
        uniform sampler2D uMap; uniform float uUseMap; uniform float uEmissive; uniform float uOpacity; uniform float uGlint; uniform float uTime; uniform float uBlend;
        varying vec3 vColor; varying vec2 vUv; varying float vFog; varying float vShade;
        void main(){ vec4 base = vec4(vColor, 1.0);
          if (uUseMap > 0.5) { vec4 t = texture2D(uMap, vUv); if (t.a < mix(0.5, 0.02, uBlend)) discard; base.rgb *= t.rgb; base.a = t.a; }
          float l = mix(uLight * vShade, 1.6, uEmissive);
          vec3 c = mix(base.rgb * l, vec3(1.0, 0.12, 0.08), uHurt * 0.55);
          c = mix(c, vec3(1.0), uWhite);
          if (uGlint > 0.5) { float w = fract((vUv.x + vUv.y) * 6.0 - uTime * 0.6); c += vec3(0.42, 0.2, 0.75) * (0.25 + 0.55 * smoothstep(0.0, 0.25, w) * (1.0 - smoothstep(0.25, 0.6, w))); }
          gl_FragColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFog)), uOpacity * mix(1.0, base.a, uBlend)); }`,
      side: map ? THREE.DoubleSide : THREE.FrontSide,
      transparent: false,
    });
    return m;
  }

  private build(specs: PartSpec[]): { obj: THREE.Group; parts: Map<string, THREE.Object3D>; mats: THREE.ShaderMaterial[] } {
    const obj = new THREE.Group();
    const parts = new Map<string, THREE.Object3D>();
    const mat = this.material();
    const emat = this.material(null, true);
    for (const s of specs) {
      const pivot = new THREE.Group();
      pivot.position.set(...s.p);
      if (s.r) pivot.rotation.set(...s.r);
      const mesh = new THREE.Mesh(boxGeo(s.s, s.c), s.e ? emat : mat);
      if (s.o) mesh.position.set(...s.o);
      pivot.add(mesh);
      const parent = s.parent ? parts.get(s.parent) : obj;
      (parent ?? obj).add(pivot);
      parts.set(s.n, pivot);
    }
    return { obj, parts, mats: [mat, emat] };
  }

  armModel(skin: number, custom?: { png: string; slim: boolean } | null): { obj: THREE.Group; mats: THREE.ShaderMaterial[]; vanilla: boolean } {
    const obj = new THREE.Group();
    const count = this.atlas.playerSkinCount;
    const tex = custom ? this.customSkinTexture(custom.png) : count ? this.atlas.entityTextures.get(`player${skin % count}`) : undefined;
    if (tex) {
      const m = this.material(tex);
      armGeoCache.g ??= cubesGeometry(PLAYER_ARM_CUBES, 64, 64);
      armGeoCache.s ??= cubesGeometry(PLAYER_ARM_CUBES_SLIM, 64, 64);
      obj.add(new THREE.Mesh(custom?.slim ? armGeoCache.s : armGeoCache.g, m));
      return { obj, mats: [m], vanilla: true };
    }
    const m = this.material();
    const arm = new THREE.Mesh(boxGeo([0.2, 0.7, 0.2], SKIN[skin % SKIN.length]), m);
    obj.add(arm);
    return { obj, mats: [m], vanilla: false };
  }

  private shieldTex: THREE.Texture | null = null;

  private shieldTexture(): THREE.Texture {
    const t = this.atlas.entityTextures.get('shield');
    if (t) return t;
    if (this.shieldTex) return this.shieldTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d')!;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const wood = (x0: number, y0: number, w: number, h: number, base: [number, number, number]) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const k = (x - x0) % 4 === 3 ? 0.78 : 0.9 + rnd() * 0.18;
        g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
        g.fillRect(x, y, 1, 1);
      }
    };
    wood(0, 0, 64, 64, [118, 84, 50]);
    wood(14, 1, 12, 22, [96, 68, 40]);
    g.fillStyle = '#7d8088';
    for (const [x0, y0] of [[1, 1], [14, 1]]) { g.fillRect(x0, y0, 12, 1); g.fillRect(x0, y0 + 21, 12, 1); g.fillRect(x0, y0, 1, 22); g.fillRect(x0 + 11, y0, 1, 22); }
    g.fillRect(0, 1, 1, 22); g.fillRect(13, 1, 1, 22); g.fillRect(1, 0, 24, 1);
    g.fillStyle = '#9a9ea8'; g.fillRect(6, 10, 2, 4);
    g.fillStyle = '#4a3220'; g.fillRect(26, 0, 16, 12);
    g.fillStyle = '#5c4029'; g.fillRect(32, 6, 2, 6); g.fillRect(40, 6, 2, 6);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.colorSpace = THREE.NoColorSpace;
    this.shieldTex = tex;
    return tex;
  }

  heldKind(itemId: number, blocking: boolean): HeldKind {
    const it = getItem(itemId);
    if (itemId === I.SHIELD) return blocking ? 'shieldBlock' : 'shield';
    if (it?.kind === 'block' && it.blockIcon) return 'block';
    if (itemId === I.FUNGUS_STICK) return 'rod';
    if (itemId === I.CROSSBOW || itemId === I.CROSSBOW_PULL0 || itemId === I.CROSSBOW_PULL1 || itemId === I.CROSSBOW_PULL2 || itemId === I.CROSSBOW_LOADED) return 'crossbow';
    if (it?.kind === 'tool' || itemId === I.BOW || itemId === I.BOW_PULL0 || itemId === I.BOW_PULL1 || itemId === I.BOW_PULL2 || itemId === I.STICK || itemId === I.FISHING_ROD || itemId === I.FISHING_ROD_CAST || itemId === I.BLAZE_ROD || itemId === I.BONE || itemId === I.MACE) return 'handheld';
    if (spearIndex(itemId) >= 0) return 'spear';
    return 'item';
  }

  firstPersonModel(itemId: number, pt = -1): { obj: THREE.Group; mats: THREE.ShaderMaterial[] } {
    if (isMapItem(itemId)) return this.mapModel(pt);
    const obj = new THREE.Group();
    const it = getItem(itemId);
    if (itemId === I.SHIELD) {
      const m = this.material(this.shieldTexture());
      const mesh = new THREE.Mesh(cubesGeometry(SHIELD_CUBES, 64, 64), m);
      mesh.scale.set(1 / 16, -1 / 16, -1 / 16);
      mesh.position.set(-0.5, -0.5, -0.5);
      obj.add(mesh);
      return { obj, mats: [m] };
    }
    if (it?.kind === 'block' && it.blockIcon) {
      const inner = this.itemModel(itemId);
      inner.obj.scale.setScalar(1 / 0.26);
      obj.add(inner.obj);
      return { obj, mats: inner.mats };
    }
    const held = this.heldModel(itemId, true, pt);
    held.obj.scale.setScalar(1 / 0.42);
    if (itemId === I.TRIDENT) held.obj.position.set(-0.35, -0.35, 0);
    obj.add(held.obj);
    return { obj, mats: held.mats };
  }

  private cushionGeo: THREE.BufferGeometry | null = null;
  private cushionTexes = new Map<number, THREE.Texture>();
  private cushionTex(c: number): THREE.Texture {
    let t = this.cushionTexes.get(c);
    if (!t) { t = new THREE.CanvasTexture(cushionCanvas(c)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace; this.cushionTexes.set(c, t); }
    return t;
  }

  private potionTexes = new Map<string, THREE.Texture>();
  private potionTex(id: number, pt: number): THREE.Texture {
    const k = `${id}:${pt}`;
    let t = this.potionTexes.get(k);
    if (!t) { t = new THREE.CanvasTexture(this.atlas.potionCanvas(id, pt)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace; this.potionTexes.set(k, t); }
    return t;
  }

  private composites = new Map<string, THREE.Texture>();

  private composite(base: string, over: string): string {
    const key = `${base}+${over}`;
    if (this.atlas.entityTextures.has(key)) return key;
    const a = this.atlas.entityCanvases.get(base), b = this.atlas.entityCanvases.get(over);
    if (!a || !b) return base;
    const c = document.createElement('canvas');
    c.width = a.width; c.height = a.height;
    const g = c.getContext('2d')!;
    g.drawImage(a, 0, 0);
    g.drawImage(b, 0, 0, a.width, a.height);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
    this.atlas.entityTextures.set(key, t);
    this.atlas.entityCanvases.set(key, c);
    return key;
  }

  private bowOn(vb: Built): void {
    const ra = vb.parts.get('right_arm');
    if (!ra) return;
    const bm = this.itemModel(I.BOW);
    const holder = new THREE.Group();
    holder.position.set(-1, 10.5, 0);
    bm.obj.scale.set(-30, -30, 30);
    bm.obj.rotation.set(Math.PI / 2, Math.PI / 2, Math.PI / 4);
    holder.add(bm.obj);
    ra.add(holder);
    vb.mats.push(...bm.mats);
  }

  private tropicalTex(v: number): string | null {
    const t = tropicalOf(v), shape = t.shape ? 'b' : 'a', key = `tropical_v${v & 0xfff}`;
    if (this.atlas.entityTextures.has(key)) return key;
    const base = this.atlas.entityCanvases.get(`tropical_${shape}`), mark = this.atlas.entityCanvases.get(`tropical_${shape}_pattern_${t.pattern + 1}`);
    if (!base) return null;
    const c = document.createElement('canvas');
    c.width = base.width; c.height = base.height;
    const g = c.getContext('2d')!;
    const layer = (src: CanvasImageSource, rgb: number) => {
      const l = document.createElement('canvas');
      l.width = c.width; l.height = c.height;
      const lg = l.getContext('2d')!;
      lg.drawImage(src, 0, 0, c.width, c.height);
      lg.globalCompositeOperation = 'multiply';
      lg.fillStyle = '#' + rgb.toString(16).padStart(6, '0');
      lg.fillRect(0, 0, c.width, c.height);
      lg.globalCompositeOperation = 'destination-in';
      lg.drawImage(src, 0, 0, c.width, c.height);
      g.drawImage(l, 0, 0);
    };
    layer(base, COLOR_RGB[COLORS[t.base]]);
    if (mark) layer(mark, COLOR_RGB[COLORS[t.mark]]);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestMipmapLinearFilter; tex.generateMipmaps = true; tex.flipY = false; tex.colorSpace = THREE.NoColorSpace;
    this.atlas.entityTextures.set(key, tex);
    this.atlas.entityCanvases.set(key, c);
    return key;
  }

  private tideModel(type: MobType, bits: number): Built {
    let tex = tideTexture(type, bits), key: string = type;
    if (type === 'reefdart') { tex = this.atlas.entityTextures.has(tex ?? '') ? this.tropicalTex(bits & TB_VARIANT) : null; if (bits & 1) key = 'reefdart_b'; }
    if (type === 'spinepuff') key = ['spinepuff', 'spinepuff_mid', 'spinepuff_big'][(bits >> TB_PUFF_SHIFT) & 3] ?? 'spinepuff';
    const vb = tex && this.atlas.entityTextures.has(tex) ? this.vanilla(key as MobType, 0, tex) : null;
    if (!vb) return this.build(tideParts(type, bits) as PartSpec[]);
    if (type === 'glimmerjet' && !(bits & TB_STATE)) for (const m of vb.mats) m.uniforms.uEmissive.value = 0.8;
    if (bits & TB_BABY && (type === 'shellback' || type === 'mudgill')) { const root = vb.obj.children[0], k = type === 'shellback' ? 0.3 : 0.5; root.scale.multiplyScalar(k); root.position.y *= k; }
    if (type === 'redrunner') { const root = vb.obj.children[0], k = SALMON_SCALE[Math.min(2, bits & TB_VARIANT)] ?? 1; root.scale.multiplyScalar(k); root.position.y *= k; }
    return vb;
  }

  private beams = new Map<string, { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; x: number; y: number; z: number; prog: number; until: number; me: boolean }>();

  setBeam(id: number, x: number, y: number, z: number, prog: number, me: boolean): void {
    const k = String(id);
    let b = this.beams.get(k);
    if (prog <= 0) { if (b) { this.group.remove(b.mesh); b.mesh.geometry.dispose(); this.beams.delete(k); } return; }
    if (!b) {
      const mat = this.material(null, true);
      const mesh = new THREE.Mesh(boxGeo([1, 1, 1], 0x9a5ae8), mat);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      b = { mesh, mat, x, y, z, prog, until: 0, me };
      this.beams.set(k, b);
    }
    b.x = x; b.y = y; b.z = z; b.prog = prog; b.me = me; b.until = performance.now() + 700;
  }

  private updateBeams(dt: number): void {
    if (!this.beams.size) return;
    const now = performance.now(), me = this.views.get('me');
    for (const [k, b] of this.beams) {
      const v = this.views.get(k);
      if (!v || now > b.until) { this.group.remove(b.mesh); b.mesh.geometry.dispose(); this.beams.delete(k); continue; }
      b.prog = Math.min(1, b.prog + dt / 2.4);
      const sx = v.x - Math.sin(v.yaw) * v.hw * 0.9, sy = v.y + v.h * 0.52, sz = v.z - Math.cos(v.yaw) * v.hw * 0.9;
      const tx = b.me && me ? me.x : b.x, ty = b.me && me ? me.y + 0.9 : b.y, tz = b.me && me ? me.z : b.z;
      const len = Math.hypot(tx - sx, ty - sy, tz - sz), w = 0.05 + 0.07 * b.prog + Math.sin(now * 0.03) * 0.01;
      b.mesh.position.set((sx + tx) / 2, (sy + ty) / 2, (sz + tz) / 2);
      b.mesh.lookAt(tx, ty, tz);
      b.mesh.scale.set(w, w, Math.max(0.01, len));
      if (b.mat.uniforms.uWhite) b.mat.uniforms.uWhite.value = b.prog * 0.85;
    }
  }

  private animateTide(v: EntityView, t: MobType, speed: number, dt: number): void {
    const p = v.parts, a = v.age, wet = (v.flags & 8) !== 0, sw = Math.min(1, speed / 3);
    const rest = (o: THREE.Object3D, k: 'x' | 'y' | 'z'): number => { const key = 'r' + k; if (o.userData[key] === undefined) o.userData[key] = o.rotation[k]; return o.userData[key] as number; };
    const rot = (n: string, k: 'x' | 'y' | 'z', d: number) => { const o = p.get(n); if (o) o.rotation[k] = rest(o, k) + d; };
    const vy = (v.y - (v.lastY ?? v.y)) / Math.max(dt, 1e-3);
    v.lastY = v.y;
    const squid = SQUIDS.has(t), fish = FISH.has(t);
    let tilt = 0, roll = 0;
    if (wet || t === 'wavedancer') tilt = Math.max(-1.2, Math.min(1.2, Math.atan2(vy, Math.max(0.6, speed))));
    if (squid) tilt = wet ? -1.25 * Math.min(1, speed / 1.2) : 0;
    if (t === 'bogleaper' || t === 'shellback') tilt = wet ? tilt * 0.5 : Math.max(-0.5, Math.min(0.7, vy * 0.1));
    if ((v.flags & 32) !== 0 && (fish || t === 'wavedancer' || t === 'coilshell' || t === 'rotshell')) roll = Math.PI / 2;
    if (t === 'mudgill' && (v.flags & 64) !== 0) roll = Math.PI;
    const k = Math.min(1, dt * 8);
    v.tilt = (v.tilt ?? 0) + (tilt - (v.tilt ?? 0)) * k;
    v.roll = (v.roll ?? 0) + (roll - (v.roll ?? 0)) * k;
    v.obj.rotation.order = 'YXZ';
    v.obj.rotation.x = v.tilt;
    v.obj.rotation.z = v.roll;
    if (v.roll > 0.2 && t === 'mudgill') v.obj.position.y += v.h * 0.8 * Math.min(1, v.roll / Math.PI);
    const salmon = t === 'redrunner';
    const wig = Math.sin(a * 0.6 * (wet || !salmon ? 1 : 1.7)) * (salmon ? 0.25 : 0.45) * (wet ? 1 : salmon ? 1.3 : 1.5);
    if (fish || t === 'mudgill') {
      rot('tail', 'y', wig); rot('body2', 'y', wig * 0.5);
      rot('finL', 'z', Math.sin(a * 0.4) * 0.25); rot('finR', 'z', -Math.sin(a * 0.4) * 0.25);
    }
    if (t === 'mudgill') {
      for (let i = 0; i < 4; i++) rot(`leg${i}`, 'y', Math.sin(a * 0.5 + i * 1.6) * 0.5 * (wet ? 0.6 : sw));
      rot('gillL', 'y', Math.sin(a * 0.2) * 0.2); rot('gillR', 'y', -Math.sin(a * 0.2) * 0.2); rot('gillT', 'x', Math.sin(a * 0.2) * 0.15);
    } else if (squid) {
      const ph = (a * 0.15) % (Math.PI * 2), open = ph < Math.PI ? Math.sin((ph / Math.PI) ** 2 * Math.PI) * Math.PI * 0.25 : 0;
      for (let i = 0; i < 8; i++) { const an = (i / 8) * Math.PI * 2; rot(`tent${i}`, 'x', Math.sin(an) * open); rot(`tent${i}`, 'z', -Math.cos(an) * open); }
    } else if (t === 'wavedancer') {
      const beat = sw > 0.01 ? Math.cos(a * 0.3) : 0;
      rot('tail', 'x', -0.1 * beat); rot('fluke', 'x', -0.2 * beat); rot('head', 'x', 0);
      if (sw > 0.01) v.obj.rotation.x += -0.05 - 0.05 * beat;
    } else if (t === 'shellback') {
      const s = Math.sin(a * (wet ? 0.3 : 0.45)) * (wet ? 0.6 : 0.5 * sw);
      rot('legFL', 'y', s); rot('legFR', 'y', -s); rot('legBL', 'y', -s * 0.5); rot('legBR', 'y', s * 0.5);
      rot('legFL', 'z', wet ? Math.cos(a * 0.3) * 0.3 : 0); rot('legFR', 'z', wet ? -Math.cos(a * 0.3) * 0.3 : 0);
      if ((v.flags & 64) !== 0) { rot('legBL', 'x', Math.sin(a * 0.8) * 0.5); rot('legBR', 'x', -Math.sin(a * 0.8) * 0.5); }
    } else if (t === 'bogleaper') {
      const sac = p.get('sac'), tongue = p.get('tongue'), air = vy > 0.6 || vy < -0.6;
      if (sac) { const c = (v.flags & 64) !== 0 ? 1 + Math.abs(Math.sin(a * 0.35)) * 1.3 : 1; sac.scale.set(c, c, c); }
      if (tongue) tongue.scale.z = v.rig ? ((v.flags & 4) !== 0 ? 2.5 : 0.01) : (v.flags & 4) !== 0 ? 70 : 1;
      rot('legL', 'x', air ? 1 : 0); rot('legR', 'x', air ? 1 : 0); rot('armL', 'x', air ? -0.6 : 0); rot('armR', 'x', air ? -0.6 : 0);
    } else if (WARDENS.has(t)) {
      const out = (v.flags & 64) !== 0 ? 1 : 0.3;
      for (let i = 0; i < 12; i++) { const o = p.get(`spike${i}`); if (o) o.scale.y += (out - o.scale.y) * k; }
      for (let i = 0; i < 3; i++) rot(`tail${i}`, 'y', Math.sin(a * 0.3 - i * 0.7) * (0.12 + 0.3 * sw));
      const eye = p.get('eye');
      if (eye) eye.scale.setScalar((v.flags & 16) !== 0 ? 1.15 + Math.sin(a * 0.6) * 0.1 : 1);
    } else if (t === 'coilshell' || t === 'rotshell') {
      for (let i = 0; i < 6; i++) rot(`tent${i}`, 'x', (v.flags & 64) !== 0 ? 0 : Math.sin(a * 0.22 + i * 0.9) * 0.3);
      v.obj.position.y += Math.sin(a * 0.1) * 0.04;
    }
  }

  private wildModel(type: MobType, bits: number): Built {
    const tex = wildTexture(type, bits);
    const alts = tex ? [tex, tex.replace(/_(sleep|angry|nectar)/g, ''), tex.replace(/^panda_.*/, 'panda'), tex.replace(/^bee_.*/, 'bee')] : [];
    const found = alts.find((t) => this.atlas.entityTextures.has(t));
    const vb = found ? this.vanilla(type, 0, found) : null;
    const hide = (b: Built, ...names: string[]) => { for (const n of names) { const o = b.parts.get(n); if (o) o.visible = false; } };
    const out = vb ?? this.build(wildParts(type, bits) as PartSpec[]);
    if (vb) {
      if (type === 'rustbrush' && bits & WB_A) hide(vb, 'right_hind_leg', 'left_hind_leg', 'right_front_leg', 'left_front_leg');
      if (type === 'hivewing' && bits & WB_C) hide(vb, 'stinger');
      if (type === 'shellroller') { if (bits & WB_A) hide(vb, 'body', 'right_hind_leg', 'left_hind_leg', 'right_front_leg', 'left_front_leg'); else hide(vb, 'ball'); }
      if (type === 'cragleaper') { const v = bits & WB_VARIANT; if (!(v & GOAT_LEFT)) hide(vb, 'left_horn'); if (!(v & GOAT_RIGHT)) hide(vb, 'right_horn'); }
    } else if (type === 'rustbrush' && bits & WB_A) hide(out, 'leg0', 'leg1', 'leg2', 'leg3');
    const held = (bits >> WB_HELD_SHIFT) & 0xfff;
    if (held && (type === 'rustbrush' || type === 'chimewisp')) {
      const host = out.parts.get(type === 'rustbrush' ? 'head' : 'body');
      if (host) {
        const m = this.itemModel(held), holder = new THREE.Group();
        if (vb) {
          const k = (vb.spec!.height * 16) / vb.spec!.modelH;
          holder.scale.set(-16 / k, -16 / k, 16 / k);
          holder.position.set(...(type === 'rustbrush' ? [1, 3.5, -7.5] : [0, 3.5, -2.5]) as [number, number, number]);
        } else holder.position.set(...(type === 'rustbrush' ? [0, -0.12, -0.44] : [0, -0.22, -0.14]) as [number, number, number]);
        m.obj.scale.setScalar(0.62);
        if (type === 'rustbrush') m.obj.rotation.y = Math.PI / 2;
        holder.add(m.obj); host.add(holder); out.mats.push(...m.mats);
      }
    }
    return out;
  }

  private animateWild(v: EntityView, t: MobType, speed: number, dt: number): void {
    const p = v.parts, a = v.age, bits = v.extra >> 8, rig = !!v.rig, k = rig ? 1 : -1, sw = Math.min(1, speed / 3);
    const get = (...n: string[]) => { for (const x of n) { const o = p.get(x); if (o) return o; } return undefined; };
    const rest = (o: THREE.Object3D, ax: 'x' | 'y' | 'z'): number => { const key = 'w' + ax; if (o.userData[key] === undefined) o.userData[key] = o.rotation[ax]; return o.userData[key] as number; };
    const rot = (o: THREE.Object3D | undefined, ax: 'x' | 'y' | 'z', d: number) => { if (o) o.rotation[ax] = rest(o, ax) + d; };
    const vy = (v.y - (v.lastY ?? v.y)) / Math.max(dt, 1e-3);
    v.lastY = v.y;
    v.obj.rotation.order = 'YXZ';
    v.obj.rotation.x = 0; v.obj.rotation.z = 0;
    const A = (bits & WB_A) !== 0, Bf = (bits & WB_B) !== 0, C = (bits & WB_C) !== 0;
    const wingL = get('left_wing', 'wingL'), wingR = get('right_wing', 'wingR'), head = get('head');
    if (WILD_FLYERS.has(t)) {
      const flying = t !== 'mimicwing' || (!A && !C && (Math.abs(vy) > 0.25 || speed > 0.8));
      if (t === 'hivewing') {
        const f = Math.cos(a * 2.1) * Math.PI * 0.15;
        rot(wingL, 'z', f); rot(wingR, 'z', -f);
        v.obj.position.y += Math.sin(a * 0.18) * 0.06;
        for (const [n, o] of [['front_legs', 0], ['middle_legs', 1], ['back_legs', 2]] as const) rot(p.get(n), 'x', Math.sin(a * 0.2 + o) * 0.1);
      } else if (t === 'chimewisp') {
        const f = 0.35 + Math.sin(a * 1.1) * 0.45;
        rot(wingL, 'y', -f * k); rot(wingR, 'y', f * k);
        v.obj.position.y += Math.sin(a * 0.12) * 0.07;
        rot(get('right_arm', 'armR'), 'x', -0.4 * k - Math.sin(a * 0.15) * 0.1); rot(get('left_arm', 'armL'), 'x', -0.4 * k + Math.sin(a * 0.15) * 0.1);
        if (A) { v.obj.rotation.y += a * 0.25; rot(head, 'z', Math.sin(a * 0.5) * 0.25); }
      } else {
        const f = flying ? 0.5 + Math.sin(a * 1.9) * 0.9 : 0;
        rot(wingL, 'z', -f * k); rot(wingR, 'z', f * k);
        if (A) v.obj.position.y -= 0.1;
        if (Bf) { rot(head, 'z', Math.sin(a * 0.5) * 0.35); v.obj.position.y += Math.abs(Math.sin(a * 0.4)) * 0.1; }
      }
      return;
    }
    switch (t) {
      case 'rustbrush':
        if (A) { v.obj.position.y -= v.rig ? 0.3 : 0.32; rot(get('tail'), 'y', 0.9); rot(head, 'y', 0.5); }
        else rot(get('tail'), 'y', Math.sin(a * 0.1) * 0.12 * (1 - sw));
        break;
      case 'inkbear':
        if (C) { v.obj.rotation.x = a * 0.25; v.obj.position.y += 0.55; }
        else if (A) { v.obj.rotation.x = 0.55; v.obj.position.y += 0.15; }
        if (Bf) rot(head, 'x', -Math.abs(Math.sin(a * 0.6)) * 0.4 * k);
        break;
      case 'cragleaper':
        if (A) rot(head, 'x', 0.7 * k);
        break;
      case 'frostmaw':
        if (A) { v.obj.rotation.x = 0.85; v.obj.position.y += 0.45; rot(get('right_front_leg', 'leg0'), 'x', -0.6 * k); rot(get('left_front_leg', 'leg1'), 'x', -0.6 * k); }
        break;
      case 'mossnout':
        if (!rig) for (let i = 0; i < 3; i++) { const s = Math.sin(v.walk + i * 2.1) * 0.5 * Math.min(1, speed / 2); rot(p.get(`legL${i}`), 'x', s); rot(p.get(`legR${i}`), 'x', -s); }
        if (A) { rot(head, 'x', (0.55 + Math.sin(a * 0.5) * 0.12) * k); v.obj.position.y += Math.sin(a * 0.5) * 0.03; }
        else if (Bf) rot(head, 'x', Math.sin(a * 0.8) * 0.18 * k);
        break;
      case 'shellroller':
        if (!A) rot(get('tail'), 'y', Math.sin(a * 0.12) * 0.15);
        break;
    }
  }

  private echoModel(type: MobType, bits: number): Built {
    const tex = type === 'echomaw' ? 'warden' : golemTexture(bits & 3);
    const vb = this.atlas.entityTextures.has(tex) ? this.vanilla(type, 0, tex) : null;
    const out = vb ?? this.build(echoParts(type, bits) as PartSpec[]);
    const held = (bits >> CG_HELD_SHIFT) & 0x7ff;
    if (type === 'cogling' && held && getItem(held)) {
      const host = out.parts.get('body');
      if (host) {
        const m = this.itemModel(held), g = new THREE.Group();
        if (vb) { g.position.set(0, 4, -5.5); g.scale.set(-16 * 0.9, -16 * 0.9, 16 * 0.9); } else g.position.set(0, 0.02, -0.3);
        m.obj.scale.setScalar(0.55);
        g.add(m.obj); host.add(g); out.mats.push(...m.mats);
      }
    }
    if (type === 'cogling' && bits & CG_POPPY) {
      const host = out.parts.get('head');
      if (host) {
        const m = this.itemModel(B.POPPY), g = new THREE.Group();
        if (vb) { g.position.set(2.5, -8.5, 0); g.scale.set(-16 * 0.7, -16 * 0.7, 16 * 0.7); } else g.position.set(0.1, 0.32, 0);
        m.obj.scale.setScalar(0.55);
        g.add(m.obj); host.add(g); out.mats.push(...m.mats);
      }
    }
    if (type === 'cogling' && bits & CG_STATUE) for (const m of out.mats) if (m.uniforms.uEmissive && m.uniforms.uEmissive.value > 0.5) m.uniforms.uEmissive.value = 0;
    return out;
  }

  statueModel(stage: number, pose: number): { obj: THREE.Object3D; mats: THREE.ShaderMaterial[] } {
    const b = this.echoModel('cogling', (stage & 3) | CG_STATUE);
    const vb = b.parts.has('right_arm'), s = vb ? 1 : -1;
    const g = (a: string, c: string) => b.parts.get(a) ?? b.parts.get(c);
    const ra = g('right_arm', 'armR'), la = g('left_arm', 'armL'), rl = g('right_leg', 'legR'), ll = g('left_leg', 'legL'), head = g('head', 'head');
    const holder = new THREE.Group();
    holder.add(b.obj);
    if (pose === 1) {
      if (rl) rl.rotation.set(-s * Math.PI / 2, 0.2, 0); if (ll) ll.rotation.set(-s * Math.PI / 2, -0.2, 0);
      if (ra) ra.rotation.set(-s * 0.4, 0, 0); if (la) la.rotation.set(-s * 0.4, 0, 0);
      b.obj.position.y -= 5 / 16;
    } else if (pose === 2) {
      if (rl) rl.rotation.x = s * 0.7; if (ll) ll.rotation.x = -s * 0.7;
      if (ra) ra.rotation.x = -s * 0.9; if (la) la.rotation.x = s * 0.9;
      if (head) head.rotation.x = s * 0.15;
    } else if (pose === 3) {
      if (ra) ra.rotation.z = Math.PI * 0.72; if (la) la.rotation.z = -Math.PI * 0.72;
      if (rl) rl.rotation.z = 0.3; if (ll) ll.rotation.z = -0.3;
    }
    return { obj: holder, mats: b.mats };
  }

  private veilModel(type: MobType, bits: number): Built {
    const tex = type === 'gnarlwatch' ? 'creaking' : type === 'driftling' ? 'happy_ghast_baby' : type === 'cloudhulk' ? 'happy_ghast' : bits & WT_CHARGING && this.atlas.entityTextures.has('wither_invulnerable') ? 'wither_invulnerable' : 'wither';
    let spec = VANILLA[type];
    if (spec && type === 'cloudhulk' && bits & 31) { const c = COLORS[(bits & 31) - 1]; if (this.atlas.entityTextures.has(`harness_${c}`)) spec = harnessSpec(spec, c); }
    if (spec && type === 'blightking' && bits & WT_ARMORED && this.atlas.entityTextures.has('wither_armor')) spec = armorSpec(spec);
    const vb = this.atlas.entityTextures.has(tex) ? this.vanilla(type, 0, tex, undefined, spec) : null;
    const out = vb ?? this.build(veilParts(type, bits) as PartSpec[]);
    if (!vb && type === 'cloudhulk' && bits & 31) {
      const body = out.parts.get('body');
      if (body) { const m = this.material(null); const strap = new THREE.Mesh(boxGeo([4.1, 1.2, 4.1], [0xf0f0f0, 0xf08020, 0xc040c0, 0x60a0e0, 0xf0d020, 0x70c020, 0xf090b0, 0x505050, 0xa0a0a0, 0x208090, 0x8030b0, 0x3040a0, 0x704020, 0x406020, 0xa02020, 0x202020][((bits & 31) - 1) & 15]), m); strap.position.y = 1.5; body.add(strap); out.mats.push(m); }
    }
    return out;
  }

  private animateEcho(v: EntityView, t: MobType, speed: number): void {
    const bits = v.extra >> 8;
    if (t === 'echomaw') {
      const em = v.mats[1];
      if (em?.uniforms.uEmissive) em.uniforms.uEmissive.value = 0.55 + 0.45 * Math.max(0, Math.sin(v.age * (bits & 32 ? 0.45 : 0.2)));
      if (bits & (WD_EMERGE | WD_DIG)) {
        const k = (v.obj.userData.echoSink as number | undefined) ?? (bits & WD_EMERGE ? 1 : 0);
        const next = bits & WD_EMERGE ? Math.max(0, k - 1 / 134) : Math.min(1, k + 1 / 100);
        v.obj.userData.echoSink = next;
        v.obj.position.y -= next * 2.9;
      } else v.obj.userData.echoSink = 0;
    }
    if (!v.rig && t === 'cogling' && !(bits & CG_STATUE)) {
      const sw = Math.sin(v.walk) * 0.8 * Math.min(1, speed / 3), p = v.parts;
      const l = p.get('legL'), r = p.get('legR'), al = p.get('armL'), ar = p.get('armR');
      if (l) l.rotation.x = sw; if (r) r.rotation.x = -sw;
      const carry = ((bits >> CG_HELD_SHIFT) & CG_HELD_MASK) !== 0, k = this.reachOf(v, bits);
      const reach = 1.55 + Math.sin(v.age * 0.35) * 0.12;
      if (al) al.rotation.x = (carry ? 1.1 : -sw) * (1 - k) + reach * k; if (ar) ar.rotation.x = (carry ? 1.1 : sw) * (1 - k) + reach * k;
    }
  }

  private reachOf(v: EntityView, bits: number): number {
    const ud = v.obj.userData as { reach?: number; reachAt?: number };
    const now = v.age, dt = Math.min(1, Math.max(0, now - (ud.reachAt ?? now)) / 20);
    ud.reachAt = now;
    const want = bits & CG_REACH ? 1 : 0, cur = ud.reach ?? 0;
    ud.reach = cur + (want - cur) * Math.min(1, dt * 8);
    return ud.reach;
  }

  private twitchOf(v: EntityView, bits: number): number {
    const ud = v.obj.userData as { twitch?: number; twitchAt?: number };
    const now = v.age, dt = Math.max(0, now - (ud.twitchAt ?? now));
    ud.twitchAt = now;
    ud.twitch = bits & CK_TWITCH ? (ud.twitch ?? 0) + dt : 0;
    return ud.twitch;
  }

  private animateCreak(v: EntityView): void {
    const bits = v.extra >> 9;
    if (bits & CK_FROZEN) return;
    const t = this.twitchOf(v, bits);
    if (!t) return;
    const p = v.parts, j = creakJerk(t);
    const head = p.get('head'), body = p.get('body'), al = p.get('armL'), ar = p.get('armR');
    if (head) head.rotation.z = j.head[0];
    if (body) body.rotation.z = j.body[0];
    if (al) al.rotation.z = j.arms[0]; if (ar) ar.rotation.z = -j.arms[1];
  }

  private captainTex: THREE.Texture | null = null;

  private raidModel(type: MobType, bits: number): Built {
    const tex = illagerTexture(type, bits), alt = tex === 'vex_charging' && !this.atlas.entityTextures.has(tex) ? 'vex' : tex;
    const vb = alt && this.atlas.entityTextures.has(alt) ? this.vanilla(type, 0, alt) : null;
    if (!vb) return this.build(raidParts(type, bits) as PartSpec[]);
    const deg = Math.PI / 180;
    const hold = (item: number, sc = 1) => {
      const ra = vb.parts.get('right_arm');
      if (!ra) return;
      const m = this.heldModel(item);
      const g1 = new THREE.Group(); g1.rotation.x = -Math.PI / 2;
      const g2 = new THREE.Group(); g2.rotation.y = Math.PI;
      const g3 = new THREE.Group(); g3.position.set(1 * sc, 2 * sc, -10 * sc);
      const g4 = new THREE.Group(); g4.position.set(0, 4 * sc, 0.5 * sc); g4.rotation.set(0, -90 * deg, 55 * deg); g4.scale.setScalar(0.85 * sc);
      m.obj.scale.setScalar(16 / 0.42);
      g4.add(m.obj); g3.add(g4); g2.add(g3); g1.add(g2); ra.add(g1);
      vb.mats.push(...m.mats);
    };
    if (type === 'bolthand') hold(I.CROSSBOW);
    if (type === 'cleaver') hold(toolId(2, 1));
    if (type === 'hexling') hold(toolId(2, 3), 0.35);
    if (bits & IB_CAPTAIN && type !== 'hexling' && type !== 'gorehorn') {
      const head = vb.parts.get('head');
      if (head) {
        if (!this.captainTex) {
          const pack = new Map<string, HTMLCanvasElement>();
          for (const [k, c] of this.atlas.entityCanvases) if (k.startsWith('banner_')) pack.set(k, c);
          const t = new THREE.CanvasTexture(bannerCanvas('white', OMINOUS_LAYERS, pack));
          t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace;
          this.captainTex = t;
        }
        const mat = this.material(this.captainTex);
        const g = new THREE.Group();
        g.position.set(0, -22, 4.2);
        g.scale.setScalar(0.6);
        g.add(new THREE.Mesh(cubesGeometry([{ o: [-10, 0, -2], s: [20, 40, 1], uv: [0, 0] }], 64, 64), mat));
        head.add(g); vb.mats.push(mat);
      }
    }
    return vb;
  }

  private animateRaid(v: EntityView, t: MobType, speed: number): void {
    const p = v.parts, a = v.age, bits = v.extra >> 8, aggressive = (v.flags & 16) !== 0, sw = Math.sin(v.walk) * 0.6 * Math.min(1, speed / 3);
    const set = (n: string, ax: 'x' | 'y' | 'z', val: number) => { const o = p.get(n); if (o) o.rotation[ax] = val; };
    const vis = (n: string, on: boolean) => { const o = p.get(n); if (o) o.visible = on; };
    if (t === 'hexling') {
      const f = 0.4 + Math.sin(a * 0.8) * 0.4;
      set('wingL', 'y', -f); set('wingR', 'y', f);
      v.obj.position.y += Math.sin(a * 0.12) * 0.06;
      set('armR', 'x', bits & IB_CHARGED ? -2.6 : 0.4);
      return;
    }
    if (t === 'gorehorn') {
      for (const [n, k] of [['leg0', 1], ['leg1', -1], ['leg2', -1], ['leg3', 1]] as const) set(n, 'x', sw * 0.6 * k);
      set('mouth', 'x', bits & 32 ? 0.5 : bits & 64 ? 0.2 : 0);
      set('neck', 'y', bits & 64 ? Math.sin(a * 0.9) * 0.35 : 0);
      return;
    }
    let crossed = true;
    if (bits & IB_CELEBRATE) { crossed = false; set('armL', 'z', -2.4); set('armR', 'z', 2.6); set('armL', 'x', 0); set('armR', 'x', 0); }
    else if (t === 'fangcaller' && bits & IB_SPELL) { crossed = false; set('armL', 'z', -2.3); set('armR', 'z', 2.3); set('armL', 'x', Math.cos(a * 0.66) * 0.25); set('armR', 'x', Math.cos(a * 0.66) * 0.25); }
    else if (t === 'bolthand') { crossed = false; set('armL', 'z', 0); set('armR', 'z', 0); set('armR', 'x', aggressive ? 1.5 : 0.6); set('armL', 'x', aggressive ? 1.4 : 0.8); set('armL', 'y', aggressive ? -0.6 : -0.4); }
    else if (t === 'cleaver' && aggressive) { crossed = false; set('armL', 'z', 0); set('armR', 'z', 0); set('armR', 'x', v.swing > 0 ? Math.sin(v.swing * Math.PI) * 1.2 + 1 : 1.9); set('armL', 'x', 0.3); }
    vis('arms', crossed); vis('armL', !crossed); vis('armR', !crossed);
    if (bits & IB_RIDDEN) { set('legL', 'x', 1.4); set('legR', 'x', 1.4); set('legL', 'z', 0.15); set('legR', 'z', -0.15); }
  }

  private nightModel(type: MobType, bits: number): Built {
    const vb = this.vanilla(type);
    if (!vb) return this.build(nightParts(type, bits) as PartSpec[]);
    if (SKELETONS.has(type)) this.bowOn(vb);
    if (type === 'bogslime') for (const m of vb.mats.slice(1)) { m.uniforms.uBlend.value = 1; m.transparent = true; m.depthWrite = false; }
    if (type === 'mossbone' && !(bits & NB_BARE)) {
      for (const [x, z, id] of [[-0.12, -0.06, B.RED_MUSHROOM], [0.14, 0.1, B.BROWN_MUSHROOM], [0.02, -0.16, B.RED_MUSHROOM]] as const) for (const ry of [Math.PI / 4, -Math.PI / 4]) {
        const m = this.itemModel(id);
        m.obj.position.set(x, 2.12, z); m.obj.rotation.y = ry; m.obj.scale.setScalar(0.62);
        for (const mm of m.mats) mm.side = THREE.DoubleSide;
        vb.obj.add(m.obj); vb.mats.push(...m.mats);
      }
    }
    if (type === 'mirehag' && bits & 128) {
      const arms = vb.parts.get('arms');
      if (arms) { const m = this.itemModel(I.SPLASH_HEALING); m.obj.scale.set(-14, -14, 14); m.obj.position.set(0, 4, -4); arms.add(m.obj); vb.mats.push(...m.mats); }
    }
    if (type === 'fusecreep' && bits & NB_CHARGED) for (const m of vb.mats) m.uniforms.uEmissive.value = 0.35;
    return vb;
  }

  private pastureModel(type: MobType, bits: number): Built {
    let tex = pastureTexture(type, bits & 63, !!(bits & BIT_TAME), false, !!(bits & BIT_BARE));
    let vb: Built | null = null;
    if (tex && type !== 'thistlekit' && this.atlas.entityTextures.has(tex)) {
      if (type === 'windmane') { const m = horseMarking(bits & 63); if (m) tex = this.composite(tex, m); }
      vb = this.vanilla((type === 'loamhide' && (bits & 63) === 1 ? 'loamhide_warm' : type) as MobType, 0, tex);
    }
    if (!vb) return this.build([...(pastureParts(type, bits) ?? []), ...gearParts(type, bits)] as PartSpec[]);
    const spec = vb.spec!, k = (spec.height * 16) / spec.modelH;
    const acc = [...packAccessories(type, bits), ...gearParts(type, bits, 0.12)];
    if (type === 'spitwool' && !(bits & BIT_CHEST)) for (const n of ['right_chest', 'left_chest']) { const o = vb.parts.get(n); if (o) o.visible = false; }
    if (acc.length) { const a = this.build(acc as PartSpec[]); vb.obj.add(a.obj); vb.mats.push(...a.mats); }
    const col = packCollar(type, bits), head = vb.parts.get('head');
    if (col && head) {
      const c = this.build([col as PartSpec]);
      const holder = new THREE.Group();
      holder.scale.set(-16 / k, -16 / k, 16 / k);
      holder.position.set(type === 'greyfang' ? 1 : 0, type === 'greyfang' ? 2.6 : 1.6, type === 'greyfang' ? 2 : 2.2);
      holder.add(c.obj);
      head.add(holder);
      vb.mats.push(...c.mats);
    }
    if (type === 'sporehide') {
      const cap = (bits & 63) === 1 ? B.BROWN_MUSHROOM : B.RED_MUSHROOM;
      for (const [x, y, z] of [[-0.16, 1.37, -0.02], [0.15, 1.37, 0.34], [0, 1.56, -0.68]]) for (const ry of [Math.PI / 4, -Math.PI / 4]) {
        const m = this.itemModel(cap);
        m.obj.position.set(x, y + 0.16, z); m.obj.rotation.y = ry; m.obj.scale.setScalar(0.8);
        for (const mm of m.mats) mm.side = THREE.DoubleSide;
        vb.obj.add(m.obj); vb.mats.push(...m.mats);
      }
    }
    if (type === 'frostward' && !(bits & BIT_BARE) && head) {
      const m = this.itemModel(FB.CARVED_PUMPKIN);
      const sc = 10 / 0.26;
      m.obj.scale.set(-sc, -sc, sc); m.obj.rotation.y = Math.PI; m.obj.position.set(0, -4, 0);
      head.add(m.obj); vb.mats.push(...m.mats);
    }
    return vb;
  }

  itemModel(itemId: number, pt = -1): { obj: THREE.Group; mats: THREE.ShaderMaterial[] } {
    const obj = new THREE.Group();
    const it = getItem(itemId);
    if (pt >= 0 && hasPotion(itemId)) {
      const g = new THREE.PlaneGeometry(0.42, 0.42);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? 1 : 0, uv.getY(i) ? 0 : 1);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
      const m = this.material(this.potionTex(itemId, pt));
      obj.add(new THREE.Mesh(g, m));
      return { obj, mats: [m] };
    }
    const b = it?.kind === 'block' && it.blockIcon ? BLOCKS[itemId] : null;
    if (b) {
      const d = this.atlas.data;
      const custom = b.render === 'trapdoor' ? [[0, 0, 0, 1, 3 / 16, 1]] : CUSTOM_BOX[itemId] ? customBoxes(makeBlock(itemId, 0)) : [];
      const boxes = custom.length ? custom : [[0, 0, 0, 1, 1, 1]];
      const m = this.material(this.atlas.texture);
      m.side = THREE.FrontSide;
      for (const [x0, y0, z0, x1, y1, z1] of boxes) {
        const g = new THREE.BoxGeometry((x1 - x0) * 0.26, (y1 - y0) * 0.26, (z1 - z0) * 0.26);
        g.translate(((x0 + x1) / 2 - 0.5) * 0.26, ((y0 + y1) / 2 - 0.5) * 0.26, ((z0 + z1) / 2 - 0.5) * 0.26);
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        const col = new Float32Array(g.getAttribute('position').count * 3).fill(1);
        for (let f = 0; f < 6; f++) {
          let tile = d.blockTiles[itemId * FACE_SLOTS + f];
          if (b.front && f === 4) tile = d.blockTiles[itemId * FACE_SLOTS + 6];
          const tx = tile % d.cols, ty = Math.floor(tile / d.cols);
          const [ua, ub] = f < 2 ? [z0, z1] : [x0, x1];
          const [va, vb] = f === 2 || f === 3 ? [z0, z1] : [y0, y1];
          for (let k = 0; k < 4; k++) {
            const i = f * 4 + k;
            const u0 = ua + (ub - ua) * uv.getX(i), v0 = va + (vb - va) * uv.getY(i);
            uv.setXY(i, (tx + u0) / d.cols, (ty + 1 - v0) / d.rows);
            const tintCode = d.tintTable[itemId * 2];
            const tintTop = d.tintTable[itemId * 2 + 1] === 1;
            if (tintCode && (!tintTop || f === 2)) { col[i * 3] = 0.57; col[i * 3 + 1] = 0.74; col[i * 3 + 2] = 0.35; }
          }
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        obj.add(new THREE.Mesh(g, m));
      }
      return { obj, mats: [m] };
    }
    const g = new THREE.PlaneGeometry(0.42, 0.42);
    const [u0, v0, u1, v1] = this.atlas.iconUV(itemId);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v0 : v1);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
    const m = this.material(this.atlas.iconTexture);
    obj.add(new THREE.Mesh(g, m));
    return { obj, mats: [m] };
  }

  private frameModel(glow: boolean, item: number, face: number, rot: number, mapId = -1): { obj: THREE.Group; mats: THREE.ShaderMaterial[] } {
    const d = this.atlas.data, sp = d.special;
    const m = this.material(this.atlas.texture);
    const wood = d.blockTiles[B.BIRCH_PLANKS * FACE_SLOTS], back = sp[glow ? 'glow_item_frame' : 'item_frame'] ?? wood;
    const inner = new THREE.Group();
    const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile: number) => {
      const g = new THREE.BoxGeometry((x1 - x0) / 16, (y1 - y0) / 16, (z1 - z0) / 16);
      g.translate((x0 + x1) / 32 - 0.5, (y0 + y1) / 32 - 0.5, (z0 + z1) / 32);
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      const tx = tile % d.cols, ty = Math.floor(tile / d.cols);
      for (let f = 0; f < 6; f++) {
        const [ua, ub] = f < 2 ? [z0, z1] : [x0, x1];
        const [va, vb] = f === 2 || f === 3 ? [z0, z1] : [y0, y1];
        for (let k = 0; k < 4; k++) {
          const i = f * 4 + k;
          uv.setXY(i, (tx + (ua + (ub - ua) * uv.getX(i)) / 16) / d.cols, (ty + 1 - (va + (vb - va) * uv.getY(i)) / 16) / d.rows);
        }
      }
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3));
      inner.add(new THREE.Mesh(g, m));
    };
    const mapped = isMapItem(item);
    if (mapped) box(0, 0, 0, 16, 16, 1, back);
    else {
      box(3, 3, 0, 13, 13, 0.5, back);
      box(2, 2, 0, 14, 3, 1, wood); box(2, 13, 0, 14, 14, 1, wood);
      box(2, 3, 0, 3, 13, 1, wood); box(13, 3, 0, 14, 13, 1, wood);
    }
    const mats = [m];
    if (mapped) {
      const mm = this.mapModel(mapId, false);
      mm.obj.position.z = 1 / 16 + 0.003;
      mm.obj.rotation.z = -(rot % 4) * Math.PI / 2;
      inner.add(mm.obj);
      mats.push(...mm.mats);
    } else if (item) {
      const it = this.itemModel(item);
      const block = getItem(item)?.kind === 'block' && getItem(item)?.blockIcon;
      const holder = new THREE.Group();
      holder.rotation.z = -rot * Math.PI / 4;
      if (block) { it.obj.scale.setScalar(0.5 / 0.26); it.obj.position.z = 1 / 16 + 0.25; it.obj.rotation.y = Math.PI / 4; }
      else { it.obj.scale.setScalar(0.5 / 0.42); it.obj.position.z = 1 / 16 + 0.005; }
      holder.add(it.obj);
      inner.add(holder);
      mats.push(...it.mats);
    }
    const orient = new THREE.Group();
    if (face === 0) orient.rotation.y = Math.PI / 2;
    else if (face === 1) orient.rotation.y = -Math.PI / 2;
    else if (face === 2) orient.rotation.x = -Math.PI / 2;
    else if (face === 3) orient.rotation.x = Math.PI / 2;
    else if (face === 5) orient.rotation.y = Math.PI;
    orient.add(inner);
    const obj = new THREE.Group();
    orient.position.y = 0.375;
    obj.add(orient);
    return { obj, mats };
  }

  private equip = new Map<string, number[]>();
  particles: Particles | null = null;
  private capeTex = new Map<string, THREE.Texture>();

  equipOf(id: string): number[] | undefined { return this.equip.get(id); }

  setEquipment(id: string, e: number[] | null): void {
    const prev = this.equip.get(id);
    if ((prev ? prev.join(',') : '') === (e ? e.join(',') : '')) return;
    if (e) this.equip.set(id, e); else this.equip.delete(id);
    const v = this.views.get(id);
    if (v && v.kind === 'player') this.applyEquip(v);
  }

  private holdState(v: EntityView): { holdR?: boolean; holdL?: boolean; xbow?: boolean; lance?: boolean } {
    if (v.kind !== 'player') return {};
    const e = this.equip.get(v.id);
    if (!e) return {};
    return { holdR: !!e[0], holdL: !!e[1], xbow: e[0] === I.CROSSBOW_LOADED || (!e[0] && e[1] === I.CROSSBOW_LOADED), lance: !!(v.flags & 32768) && spearIndex(e[0]) >= 0 };
  }

  private applyEquip(v: EntityView): void {
    const ex = v as EntityView & { eqObjs?: THREE.Object3D[]; eqMats?: THREE.ShaderMaterial[] };
    v.wings = null;
    for (const o of ex.eqObjs ?? []) o.parent?.remove(o);
    if (ex.eqMats?.length) { const drop = new Set(ex.eqMats); v.mats = v.mats.filter((m) => !drop.has(m)); for (const m of ex.eqMats) m.dispose(); }
    ex.eqObjs = []; ex.eqMats = [];
    v.cape = null;
    const e = this.equip.get(v.id);
    const capeLook = v.cos?.cape ? COS_BY_ID.get(v.cos.cape)?.look as CapeLook | undefined : undefined;
    if (capeLook && e?.[3] !== I.ELYTRA) {
      const vanillaRig = !!v.rig;
      const root = vanillaRig ? v.parts.get('body')?.parent ?? undefined : v.parts.get('body');
      if (root) {
        let tex = this.capeTex.get(v.cos!.cape!);
        if (!tex) {
          tex = new THREE.CanvasTexture(capeCanvas(capeLook));
          tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.colorSpace = THREE.NoColorSpace;
          this.capeTex.set(v.cos!.cape!, tex);
        }
        const m = this.material(tex);
        const pivot = new THREE.Group();
        pivot.rotation.order = 'XYZ';
        if (vanillaRig) {
          pivot.position.set(0, 0, 2);
          pivot.rotation.y = Math.PI;
          pivot.add(new THREE.Mesh(armorGeo('cape', [{ o: [-5, 0, -1], s: [10, 16, 1], uv: [0, 0] }]), m));
        } else {
          pivot.position.set(0, 0.36, 0.16);
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.05), m);
          const uv = mesh.geometry.getAttribute('uv') as THREE.BufferAttribute;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, (1 + uv.getX(i) * 10) / 64, (1 + (1 - uv.getY(i)) * 16) / 32);
          mesh.position.set(0, -0.5, 0.03);
          pivot.add(mesh);
        }
        root.add(pivot);
        ex.eqObjs.push(pivot); ex.eqMats.push(m); v.mats.push(m);
        v.cape = pivot;
      }
    }
    if (!e) return;
    const glint = e[6] ?? 0;
    const add = (parent: THREE.Object3D | undefined, obj: THREE.Object3D, mats: THREE.ShaderMaterial[], g: boolean) => {
      if (!parent) { for (const m of mats) m.dispose(); return; }
      parent.add(obj);
      ex.eqObjs!.push(obj);
      for (const m of mats) { if (g) m.uniforms.uGlint.value = 1; ex.eqMats!.push(m); v.mats.push(m); }
    };
    const vanilla = !!v.rig;
    const held = (id: number, slot: number, left: boolean) => {
      if (!id) return;
      const it = getItem(id);
      if (!it) return;
      const block = it.kind === 'block' && it.blockIcon;
      const m = block ? this.itemModel(id) : this.heldModel(id, true);
      const holder = new THREE.Group();
      if (vanilla) {
        const sg = left ? -1 : 1;
        const deg = Math.PI / 180;
        const k = it.key;
        const d = block ? { t: [0, 2.5, 0], r: [75, 45, 0], s: 0.375 }
          : k === 'mace' ? { t: [0, 4, 1], r: [0, -90, 55], s: 1 }
          : k.startsWith('crossbow') ? { t: [2, 0.1, -3], r: [-90, 0, left ? -30 : -60], s: 0.9, raw: true }
          : k.startsWith('bow') ? { t: [-1, -2, 2.5], r: [-80, left ? 280 : 260, -40], s: 0.9, raw: true }
          : k.endsWith('_spear') ? { t: [0, 2, 2], r: [5, 270, -40], s: 1.7, sz: 0.85 }
          : /sword|axe|pickaxe|shovel|hoe|stick|shears|firestriker|trident/.test(k) ? { t: [0, 4, 0.5], r: [0, -90, 55], s: 0.85 }
          : { t: [0, 3, 1], r: [0, 0, 0], s: 0.55 };
        const raw = !!(d as { raw?: boolean }).raw;
        const g1 = new THREE.Group(); g1.rotation.x = -Math.PI / 2;
        const g2 = new THREE.Group(); g2.rotation.y = Math.PI;
        const g3 = new THREE.Group(); g3.position.set(sg, 2, -10);
        const g4 = new THREE.Group(); g4.position.set(d.t[0] * sg, d.t[1], d.t[2]);
        g4.rotation.order = 'XYZ'; g4.rotation.set(d.r[0] * deg, d.r[1] * deg * (block ? sg : 1), d.r[2] * deg);
        void raw;
        g4.scale.set(d.s, d.s, (d as { sz?: number }).sz ?? d.s);
        m.obj.scale.setScalar(16 / (block ? 0.26 : 0.42));
        g4.add(m.obj); g3.add(g4); g2.add(g3); g1.add(g2); holder.add(g1);
        add(v.parts.get(left ? 'left_arm' : 'right_arm'), holder, m.mats, !!(glint & (1 << slot)));
      } else {
        holder.position.set(0, -0.6, -0.12);
        if (block) m.obj.scale.setScalar(0.9); else { m.obj.rotation.set(-0.6, left ? -Math.PI / 4 : Math.PI / 4, 0); m.obj.position.z = -0.12; }
        holder.add(m.obj);
        add(v.parts.get(left ? 'armL' : 'armR'), holder, m.mats, !!(glint & (1 << slot)));
      }
    };
    held(e[0], 0, false);
    held(e[1], 1, true);
    if (e[3] === I.ELYTRA) {
      const g = !!(glint & (1 << 3));
      const tex = vanilla ? this.atlas.entityTextures.get('elytra') ?? this.atlas.elytraFallback() : null;
      const root = vanilla ? v.parts.get('body')?.parent ?? undefined : v.parts.get('body');
      const wing = (left: boolean) => {
        const pivot = new THREE.Group();
        pivot.rotation.order = 'ZYX';
        const m = this.material(tex);
        if (vanilla) {
          pivot.position.set(left ? 5 : -5, 0, 2);
          pivot.add(new THREE.Mesh(armorGeo(left ? 'elytra|l' : 'elytra|r', [left ? { o: [-10, 0, 0], s: [10, 20, 2], uv: [22, 0], inf: 1 } : { o: [0, 0, 0], s: [10, 20, 2], uv: [22, 0], inf: 1, mirror: true }]), m));
        } else {
          pivot.position.set(left ? 0.14 : -0.14, 0.36, 0.17);
          const mesh = new THREE.Mesh(boxGeo([0.62, 1.25, 0.12], 0x8a8a9a), m);
          mesh.position.set(left ? 0.31 : -0.31, -0.62, 0);
          pivot.add(mesh);
        }
        add(root, pivot, [m], g);
        return pivot;
      };
      const l = wing(true), r = wing(false);
      if (root) v.wings = [l, r];
    }
    for (let s = 0; s < 4; s++) {
      const id = e[2 + s];
      const ai = armorInfo(id);
      if (!ai) continue;
      const mat = ARMOR_LAYER_MATS[ai.m];
      const g = !!(glint & (1 << (2 + s)));
      const layer: 1 | 2 = s === 2 ? 2 : 1;
      if (vanilla) {
        const tex = this.atlas.armorTexture(mat, layer, decodeTrim(equipTrim(e, s)) ? equipTrim(e, s) : 0);
        const inf = layer === 2 ? 0.5 : 1;
        const pieces: [string, VCube[]][] = s === 0 ? [['head', [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0], inf }, { o: [-4, -8, -4], s: [8, 8, 8], uv: [32, 0], inf: inf + 0.5 }]]]
          : s === 1 ? [['body', [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16], inf }]], ['right_arm', [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16], inf }]], ['left_arm', [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [40, 16], inf, mirror: true }]]]
          : s === 2 ? [['body', [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16], inf }]], ['right_leg', [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], inf }]], ['left_leg', [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], inf, mirror: true }]]]
          : [['right_leg', [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], inf }]], ['left_leg', [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16], inf, mirror: true }]]];
        for (const [part, cubes] of pieces) {
          const m = this.material(tex);
          add(v.parts.get(part), new THREE.Mesh(armorGeo(`${s}|${part}`, cubes), m), [m], g);
        }
      } else {
        const col = [0x9a5e2e, 0xc6c6c6, 0xe8c228, 0x3fd8cc, 0x4a4248, 0xc06a48, 0x8a8c92][ai.m];
        const box = (part: string, size: [number, number, number], off: [number, number, number]) => {
          const m = this.material();
          const mesh = new THREE.Mesh(boxGeo(size, col), m);
          mesh.position.set(...off);
          add(v.parts.get(part), mesh, [m], g);
        };
        const tr = decodeTrim(equipTrim(e, s));
        if (tr) {
          const [r, gg, b] = trimRGB(tr.m, 176, trimDarker(id, tr.m));
          const tc = (r << 16) | (gg << 8) | b;
          const band = (part: string, size: [number, number, number], off: [number, number, number]) => { const m = this.material(); const mesh = new THREE.Mesh(boxGeo(size, tc), m); mesh.position.set(...off); add(v.parts.get(part), mesh, [m], g); };
          if (s === 0) band('head', [0.54, 0.07, 0.54], [0, 0.06, 0]);
          else if (s === 1) { band('body', [0.54, 0.07, 0.32], [0, -0.3, 0]); band('armL', [0.28, 0.06, 0.28], [0, 0.04, 0]); band('armR', [0.28, 0.06, 0.28], [0, 0.04, 0]); }
          else if (s === 2) { band('legL', [0.29, 0.06, 0.29], [0, -0.04, 0]); band('legR', [0.29, 0.06, 0.29], [0, -0.04, 0]); }
          else { band('legL', [0.3, 0.05, 0.32], [0, -0.52, -0.01]); band('legR', [0.3, 0.05, 0.32], [0, -0.52, -0.01]); }
        }
        if (s === 0) box('head', [0.52, 0.5, 0.52], [0, 0.25, 0]);
        else if (s === 1) { box('body', [0.52, 0.72, 0.3], [0, 0, 0]); box('armL', [0.26, 0.4, 0.26], [0, -0.12, 0]); box('armR', [0.26, 0.4, 0.26], [0, -0.12, 0]); }
        else if (s === 2) { box('legL', [0.27, 0.5, 0.27], [0, -0.25, 0]); box('legR', [0.27, 0.5, 0.27], [0, -0.25, 0]); }
        else { box('legL', [0.28, 0.2, 0.3], [0, -0.6, -0.01]); box('legR', [0.28, 0.2, 0.3], [0, -0.6, -0.01]); }
      }
    }
  }

  private heldGeo = new Map<number, THREE.BufferGeometry>();
  private heldAtlas: TextureAtlas | null = null;

  private handTex = new Map<number, THREE.CanvasTexture>();

  private handCanvas(itemId: number): HTMLCanvasElement | null {
    return spearIndex(itemId) >= 0 ? this.atlas.heldCanvas(getItem(itemId)?.key ?? '') : null;
  }

  heldModel(itemId: number, inHand = false, pt = -1): { obj: THREE.Group; mats: THREE.ShaderMaterial[] } {
    if (this.heldAtlas !== this.atlas) { for (const g of this.heldGeo.values()) g.dispose(); this.heldGeo.clear(); for (const t of this.handTex.values()) t.dispose(); this.handTex.clear(); for (const t of this.potionTexes.values()) t.dispose(); this.potionTexes.clear(); this.heldAtlas = this.atlas; }
    if (pt >= 0 && hasPotion(itemId)) {
      const pc = this.atlas.potionCanvas(itemId, pt), pk = -1e6 - itemId * 64 - pt;
      let pg = this.heldGeo.get(pk);
      if (!pg) { pg = this.extrudeFrom(pc, [0, 0, 1, 1], 16); this.heldGeo.set(pk, pg); }
      const pm = this.material(this.potionTex(itemId, pt));
      pm.side = THREE.DoubleSide;
      const po = new THREE.Group();
      po.add(new THREE.Mesh(pg, pm));
      return { obj: po, mats: [pm] };
    }
    if (inHand && itemId === I.TRIDENT) {
      const t = this.tridentModel();
      const k = 0.81 / 31 * 16;
      t.inner.scale.setScalar(k);
      t.inner.rotation.z = Math.PI * 3 / 4;
      return { obj: t.obj, mats: t.mats };
    }
    const hc = inHand ? this.handCanvas(itemId) : null;
    const gk = hc ? -1 - itemId : itemId;
    let g = this.heldGeo.get(gk);
    if (!g) { g = hc ? this.extrudeFrom(hc, [0, 0, 1, 1], hc.width) : this.extrude(itemId); this.heldGeo.set(gk, g); }
    let tex: THREE.Texture = this.atlas.iconTexture;
    if (hc) {
      let t = this.handTex.get(itemId);
      if (!t) { t = new THREE.CanvasTexture(hc); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace; this.handTex.set(itemId, t); }
      tex = t;
    }
    const m = this.material(tex);
    m.side = THREE.DoubleSide;
    const obj = new THREE.Group();
    obj.add(new THREE.Mesh(g, m));
    return { obj, mats: [m] };
  }

  private extrude(itemId: number): THREE.BufferGeometry {
    return this.extrudeFrom(this.atlas.iconCanvas, this.atlas.iconUV(itemId), 16);
  }

  private extrudeFrom(cv: HTMLCanvasElement, rect: [number, number, number, number], N: number): THREE.BufferGeometry {
    const [u0, v0, u1, v1] = rect;
    const size = 0.42, px = size / N, th = size / 16;
    const sx = Math.round(u0 * cv.width), sy = Math.round(v0 * cv.height), step = Math.round((u1 - u0) * cv.width) / N;
    let alpha: Uint8ClampedArray | null = null;
    try { alpha = cv.getContext('2d', { willReadFrequently: true })!.getImageData(sx, sy, N * step, N * step).data; } catch { alpha = null; }
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && !!alpha && alpha[((Math.floor(y * step + step / 2)) * N * step + Math.floor(x * step + step / 2)) * 4 + 3] > 127;
    const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
    const quad = (pts: number[][], uvs: number[][], n: number[]) => {
      const o = pos.length / 3;
      for (let i = 0; i < 4; i++) { pos.push(...pts[i]); uv.push(...uvs[i]); nrm.push(...n); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const X = (x: number) => -size / 2 + x * px, Y = (y: number) => size / 2 - y * px;
    const U = (x: number) => u0 + ((u1 - u0) * x) / N, V = (y: number) => v0 + ((v1 - v0) * y) / N;
    quad([[X(0), Y(N), th / 2], [X(N), Y(N), th / 2], [X(N), Y(0), th / 2], [X(0), Y(0), th / 2]], [[U(0), V(N)], [U(N), V(N)], [U(N), V(0)], [U(0), V(0)]], [0, 0, 1]);
    quad([[X(N), Y(N), -th / 2], [X(0), Y(N), -th / 2], [X(0), Y(0), -th / 2], [X(N), Y(0), -th / 2]], [[U(N), V(N)], [U(0), V(N)], [U(0), V(0)], [U(N), V(0)]], [0, 0, -1]);
    if (alpha) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!solid(x, y)) continue;
      const c = [U(x + 0.5), V(y + 0.5)], cu = [c, c, c, c];
      const z0 = -th / 2, z1 = th / 2;
      if (!solid(x - 1, y)) quad([[X(x), Y(y + 1), z0], [X(x), Y(y + 1), z1], [X(x), Y(y), z1], [X(x), Y(y), z0]], cu, [-1, 0, 0]);
      if (!solid(x + 1, y)) quad([[X(x + 1), Y(y + 1), z1], [X(x + 1), Y(y + 1), z0], [X(x + 1), Y(y), z0], [X(x + 1), Y(y), z1]], cu, [1, 0, 0]);
      if (!solid(x, y - 1)) quad([[X(x), Y(y), z1], [X(x + 1), Y(y), z1], [X(x + 1), Y(y), z0], [X(x), Y(y), z0]], cu, [0, 1, 0]);
      if (!solid(x, y + 1)) quad([[X(x), Y(y + 1), z0], [X(x + 1), Y(y + 1), z0], [X(x + 1), Y(y + 1), z1], [X(x), Y(y + 1), z1]], cu, [0, -1, 0]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    g.setIndex(idx);
    return g;
  }

  private tags = new Map<string, { name: string; color: string }>();
  private mobNames = new Map<string, string>();

  setMobName(id: string, name: string): void {
    this.mobNames.set(id, name);
    if (this.mobNames.size > 2000) this.mobNames.delete(this.mobNames.keys().next().value!);
    const v = this.views.get(id);
    if (!v || (v.kind !== 'mob' && v.kind !== 'stand')) return;
    if (v.tag) v.obj.remove(v.tag);
    v.name = name; v.tag = this.nameTag(name); v.tag.position.y = Math.max(1.2, v.h + 0.35); v.obj.add(v.tag);
  }

  setTags(map: Map<string, { name: string; color: string }>): void {
    this.tags = map;
    for (const [id, tg] of map) {
      const v = this.views.get(id);
      if (!v || v.kind !== 'mob' || v.name === tg.name) continue;
      if (v.tag) v.obj.remove(v.tag);
      v.name = tg.name; v.tag = this.nameTag(tg.name, tg.color); v.obj.add(v.tag);
    }
  }

  private nameTag(name: string, color = '#fff', badge = false, title?: TitleLook, staff?: string): THREE.Sprite {
    const sl = staff === 'owner' ? ['Owner', '#c0392b'] : staff === 'admin' ? ['Admin', '#d68910'] : staff === 'mod' ? ['Mod', '#2471a3'] : null;
    if (sl) title = { text: sl[0], color: sl[1] === '#c0392b' ? '#ff6b5b' : sl[1] === '#d68910' ? '#ffb347' : '#6fb7ff' };
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = 'bold 28px system-ui, sans-serif';
    const bw = badge ? 30 : 0;
    const tt = title ? `[${title.text}] ` : '';
    const tw = tt ? Math.ceil(g.measureText(tt).width) : 0;
    const w = Math.ceil(g.measureText(name).width) + 20 + bw + tw;
    c.width = w; c.height = 40;
    g.font = 'bold 28px system-ui, sans-serif';
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(0, 0, w, 40);
    if (badge) {
      g.fillStyle = '#ffcc33';
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 5 : 12; g.lineTo(22 + Math.cos(a) * r, 20 + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    g.textBaseline = 'middle';
    if (title) { g.fillStyle = title.color; g.fillText(tt, 10 + bw, 21); }
    g.fillStyle = color;
    g.fillText(name, 10 + bw + tw, 21);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.NoColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
    s.scale.set(w / 80, 0.5, 1);
    s.position.y = 2.15;
    return s;
  }

  private selfTrail = { trailT: 0, age: 0 };

  trailTick(st: { trailT?: number; age: number }, x: number, y: number, z: number, speed: number, flags: number, cos: Equipped | undefined, dt: number): void {
    const trail = cos?.trail ? COS_BY_ID.get(cos.trail)?.look as TrailLook | undefined : undefined;
    if (!trail || !this.particles || trailHidden(flags)) { st.trailT = 0; return; }
    st.trailT = (st.trailT ?? 0) + dt * trail.rate * (speed > 0.6 ? 1 : 0.25);
    while (st.trailT >= 1) {
      st.trailT -= 1;
      const col = trail.cycle ? trail.colors[Math.floor(st.age * 4) % trail.colors.length] : trail.colors[Math.floor(Math.random() * trail.colors.length)];
      const n = parseInt(col.slice(1), 16);
      this.particles.puff(x + (Math.random() - 0.5) * 0.5, y + 0.1 + Math.random() * 0.4, z + (Math.random() - 0.5) * 0.5, ((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1, 0.25, -trail.rise, trail.size, 1.1);
    }
  }

  firstPersonTrail(x: number, y: number, z: number, speed: number, flags: number, cos: Equipped | undefined, dt: number): void {
    this.selfTrail.age += dt * 20;
    this.trailTick(this.selfTrail, x, y, z, speed, flags, cos, dt);
  }

  upsert(id: string, kind: EntityView['kind'], type: number, x: number, y: number, z: number, yaw: number, pitch: number, flags: number, extra: number, now: number, opts?: { name?: string; appearance?: Appearance; skin?: { png: string; slim: boolean } | null; sup?: string; cos?: Equipped; staff?: string }): EntityView {
    let v = this.views.get(id);
    if (v && v.kind === 'player' && opts?.appearance && (JSON.stringify(opts.appearance) !== JSON.stringify((v as EntityView & { app?: Appearance }).app) || (opts.skin?.png ?? '') + (opts.skin?.slim ? 's' : '') !== (v as EntityView & { skinKey?: string }).skinKey || JSON.stringify(cleanEquipped(opts.cos)) !== JSON.stringify(v.cos ?? {}) || (opts.staff ?? '') !== ((v as EntityView & { staff?: string }).staff ?? ''))) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && MOB_BY_CODE[type]?.type === 'sulfur_cube' && ((v.extra >> 8) !== (extra >> 8) || ((v.flags >> 13) & 1) !== ((flags >> 13) & 1))) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'stand' && (v.extra !== extra || Math.floor(v.flags / 4) !== Math.floor(flags / 4))) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'frame' && (v.extra !== extra || v.flags !== flags)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && NIGHT_TYPES.has(MOB_BY_CODE[type]?.type) && ((v.extra >> 8) & ~31) !== ((extra >> 8) & ~31)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && TIDE_TYPES.has(MOB_BY_CODE[type]?.type) && (v.extra >> 8) !== (extra >> 8)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && VEIL_TYPES.has(MOB_BY_CODE[type]?.type) && ((v.extra >> 9) & veilMask(MOB_BY_CODE[type].type)) !== ((extra >> 9) & veilMask(MOB_BY_CODE[type].type))) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && MOB_BY_CODE[type]?.type === 'cogling' && ((v.extra >> 8) & ~CG_REACH) !== ((extra >> 8) & ~CG_REACH)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && ILLAGERS.has(MOB_BY_CODE[type]?.type) && ((v.extra >> 8) & (IB_CAPTAIN | IB_CHARGED)) !== ((extra >> 8) & (IB_CAPTAIN | IB_CHARGED))) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && WILD_TYPES.has(MOB_BY_CODE[type]?.type) && (v.extra >> 8) !== (extra >> 8)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && PASTURE_TYPES.has(MOB_BY_CODE[type]?.type) && (v.extra >> 8) !== (extra >> 8)) {
      this.removeNow(id);
      v = undefined;
    }
    if (v && kind === 'mob' && (v as EntityView & { pb?: number }).pb !== undefined && ((v as EntityView & { pb?: number }).pb !== ((flags >> 9) & (MOB_BY_CODE[type]?.type === 'rival' ? 31 : 15)) || ((v as EntityView & { vtb?: number }).vtb ?? 0) !== ((flags >> 16) & 7))) {
      this.removeNow(id);
      v = undefined;
    }
    if (!v) {
      let built: Built;
      let hw = 0.3, h = 1.8;
      if (kind === 'mob') {
        const def = MOB_BY_CODE[type] ?? MOBS.woolhorn;
        if (def.npc) {
          const n = Number(id.replace(/\D/g, '')) || 0;
          const ap = def.type === 'quartermaster' ? { skin: 3, hair: 5, shirt: 7, pants: 2 } : { skin: n % 6, hair: n % 8, shirt: (n * 3) % 12, pants: (n * 5) % 12 };
          built = this.vanilla('player', def.type === 'quartermaster' ? 7 : n) ?? this.build(playerParts(ap));
        } else if (def.type === 'breeze') {
          built = this.breeze();
        } else if (PASTURE_TYPES.has(def.type)) {
          built = this.pastureModel(def.type, extra >> 8);
        } else if (NIGHT_TYPES.has(def.type)) {
          built = this.nightModel(def.type, extra >> 8);
        } else if (TIDE_TYPES.has(def.type)) {
          built = this.tideModel(def.type, extra >> 8);
        } else if (WILD_TYPES.has(def.type)) {
          built = this.wildModel(def.type, extra >> 8);
        } else if (ILLAGERS.has(def.type)) {
          built = this.raidModel(def.type, extra >> 8);
        } else if (def.type === 'echomaw' || def.type === 'cogling') {
          built = this.echoModel(def.type, extra >> 8);
        } else if (VEIL_TYPES.has(def.type)) {
          built = this.veilModel(def.type, extra >> 9);
        } else if (def.type === 'sulfur_cube') {
          built = this.sulfurCube(((flags >> 13) & 1) === 1, extra >> 8);
        } else if (def.type === 'hollowkin') {
          const pb = (flags >> 9) & 15, pk = pb ? PROFESSIONS[pb - 1] ?? 'farmer' : 'none', vtn = VILLAGER_TYPES[((flags >> 16) & 7) - 1];
          built = (vtn && vtn !== 'plains' && this.atlas.entityTextures.has(`zombie_villager_${vtn}_${pk}`) ? this.vanilla('hollowkin', 0, `zombie_villager_${vtn}_${pk}`) : null) ?? (this.atlas.entityTextures.has(`zombie_villager_${pk}`) ? this.vanilla('hollowkin', 0, `zombie_villager_${pk}`) : null) ?? this.vanilla('hollowkin') ?? this.build(hollowkinParts(pb ? pb - 1 : -1));
        } else if (def.type === 'villager') {
          const pb = (flags >> 9) & 15, prof = Math.max(0, pb - 1);
          const vtn = VILLAGER_TYPES[((flags >> 16) & 7) - 1], pk = pb ? PROFESSIONS[prof] ?? 'farmer' : 'none';
          built = (vtn && vtn !== 'plains' && this.atlas.entityTextures.has(`villager_${vtn}_${pk}`) ? this.vanilla('villager', 0, `villager_${vtn}_${pk}`) : null) ?? this.vanilla('villager', 0, `villager_${pk}`) ?? this.build(villagerParts(pb ? prof : -1));
        } else {
          const vb = this.vanilla(def.type);
          if (vb && def.type === 'rattlebone') {
            const ra = vb.parts.get('right_arm');
            if (ra) {
              const bm = this.itemModel(I.BOW);
              const holder = new THREE.Group();
              holder.position.set(-1, 10.5, 0);
              bm.obj.scale.set(-30, -30, 30);
              bm.obj.rotation.set(Math.PI / 2, Math.PI / 2, Math.PI / 4);
              holder.add(bm.obj);
              ra.add(holder);
              vb.mats.push(...bm.mats);
            }
          }
          const wpn = def.type === 'witherbone' ? toolId(1, 3) : def.type === 'piglin' ? (flags & 32 ? I.CROSSBOW : toolId(3, 3)) : def.type === 'piglin_brute' ? toolId(3, 1) : def.type === 'cinderhusk' ? toolId(3, 3) : 0;
          if (vb && wpn) {
            const ra = vb.parts.get('right_arm');
            if (ra) {
              const m = this.heldModel(wpn), deg = Math.PI / 180;
              const g1 = new THREE.Group(); g1.rotation.x = -Math.PI / 2;
              const g2 = new THREE.Group(); g2.rotation.y = Math.PI;
              const g3 = new THREE.Group(); g3.position.set(1, 2, -10);
              const g4 = new THREE.Group(); g4.position.set(0, 4, 0.5); g4.rotation.set(0, -90 * deg, 55 * deg); g4.scale.setScalar(0.85);
              m.obj.scale.setScalar(16 / 0.42);
              g4.add(m.obj); g3.add(g4); g2.add(g3); g1.add(g2); ra.add(g1);
              vb.mats.push(...m.mats);
            }
          }
          if (vb && def.type === 'flarewisp') for (const m of vb.mats) m.uniforms.uEmissive.value = 0.85;
          built = vb ?? this.build(MOB_PARTS[def.type] ?? MOB_PARTS.woolhorn!);
        }
        hw = def.hw; h = def.h;
        if (def.type === 'sulfur_cube' && !((flags >> 13) & 1)) { hw = 0.31; h = 0.62; }
      } else if (kind === 'player') {
        const ap = opts?.appearance ?? { skin: 0, hair: 0, shirt: 0, pants: 0 };
        built = (opts?.skin ? this.vanilla('player', ap.skin, undefined, opts.skin) : null) ?? this.vanilla('player', ap.skin) ?? this.build(playerParts(ap));
      } else if (kind === 'item') {
        const m = this.itemModel(type, (extra >> 8) - 1);
        built = { obj: m.obj, parts: new Map(), mats: m.mats };
        hw = 0.15; h = 0.3;
      } else if (kind === 'cart') {
        const g = new THREE.Group();
        const mats: THREE.ShaderMaterial[] = [];
        const part = (sx: number, sy: number, sz: number, px: number, py: number, pz: number) => {
          const im = this.itemModel(B.IRON_BLOCK);
          im.obj.scale.set(sx / 0.26, sy / 0.26, sz / 0.26);
          im.obj.position.set(px, py, pz);
          for (const m of im.mats) { m.uniforms.uLight.value = 0.55; mats.push(m); }
          g.add(im.obj);
        };
        const cartTex = this.atlas.entityTextures.get('minecart');
        if (cartTex) {
          const mat = this.material(cartTex);
          mat.side = THREE.DoubleSide;
          mats.push(mat);
          const body = new THREE.Group();
          body.scale.set(1 / 16, -1 / 16, 1 / 16);
          body.position.y = 0.375;
          body.rotation.y = Math.PI / 2;
          const panel = (uv: [number, number], o: [number, number, number], sz: [number, number, number], px: number, pz: number, rx: number, ry: number) => {
            const mesh = new THREE.Mesh(cubesGeometry([{ o, s: sz, uv }], 64, 32), mat);
            mesh.position.set(px, 4, pz); mesh.rotation.set(rx, ry, 0);
            body.add(mesh);
          };
          panel([0, 10], [-10, -8, -1], [20, 16, 2], 0, 0, Math.PI / 2, 0);
          panel([0, 0], [-8, -9, -1], [16, 8, 2], -9, 0, 0, Math.PI * 1.5);
          panel([0, 0], [-8, -9, -1], [16, 8, 2], 9, 0, 0, Math.PI / 2);
          panel([0, 0], [-8, -9, -1], [16, 8, 2], 0, -7, 0, Math.PI);
          panel([0, 0], [-8, -9, -1], [16, 8, 2], 0, 7, 0, 0);
          g.add(body);
        } else {
          part(0.9, 0.1, 1.25, 0, 0.15, 0);
          part(0.08, 0.5, 1.25, -0.45, 0.45, 0);
          part(0.08, 0.5, 1.25, 0.45, 0.45, 0);
          part(0.9, 0.5, 0.08, 0, 0.45, -0.6);
          part(0.9, 0.5, 0.08, 0, 0.45, 0.6);
        }
        if (type === 2 || type === 3) {
          const t = this.itemModel(type === 2 ? B.HOPPER : B.CHEST);
          t.obj.scale.setScalar(0.75 / 0.26);
          t.obj.position.y = type === 2 ? 0.62 : 0.55;
          g.add(t.obj);
          mats.push(...t.mats);
        }
        if (type === 1) {
          const t = this.itemModel(B.TNT);
          t.obj.scale.setScalar(0.75 / 0.26);
          t.obj.position.y = 0.55;
          g.add(t.obj);
          mats.push(...t.mats);
        }
        built = { obj: g, parts: new Map(), mats };
        hw = 0.49; h = 0.7;
      } else if (kind === 'boat' && this.atlas.entityTextures.get(`${boatChest(type) ? 'chest_boat' : 'boat'}_${boatWoodOf(type)}`)) {
        const chest = boatChest(type);
        const tex = this.atlas.entityTextures.get(`${chest ? 'chest_boat' : 'boat'}_${boatWoodOf(type)}`)!;
        const mat = this.material(tex);
        const g = new THREE.Group();
        const body = new THREE.Group();
        body.scale.set(1 / 16, -1 / 16, 1 / 16);
        body.position.y = 0.375;
        body.rotation.y = Math.PI / 2;
        const th = chest ? 128 : 64;
        const parts = new Map<string, THREE.Object3D>();
        const add = (n: string, cubes: VCube[], pv: [number, number, number], rot: [number, number, number] = [0, 0, 0], m: THREE.Material = mat) => {
          const mesh = new THREE.Mesh(cubesGeometry(cubes, 128, th), m);
          mesh.position.set(...pv);
          mesh.rotation.set(rot[0], rot[1], rot[2], 'ZYX');
          body.add(mesh);
          parts.set(n, mesh);
          return mesh;
        };
        const H = Math.PI / 2;
        add('bottom', [{ o: [-14, -9, -3], s: [28, 16, 3], uv: [0, 0] }], [0, 3, 1], [H, 0, 0]);
        add('back', [{ o: [-13, -7, -1], s: [18, 6, 2], uv: [0, 19] }], [-15, 4, 4], [0, H * 3, 0]);
        add('front', [{ o: [-8, -7, -1], s: [16, 6, 2], uv: [0, 27] }], [15, 4, 0], [0, H, 0]);
        add('right', [{ o: [-14, -7, -1], s: [28, 6, 2], uv: [0, 35] }], [0, 4, -9], [0, Math.PI, 0]);
        add('left', [{ o: [-14, -7, -1], s: [28, 6, 2], uv: [0, 43] }], [0, 4, 9]);
        add('left_paddle', [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [62, 0] }, { o: [-1.001, -3, 8], s: [1, 6, 7], uv: [62, 0] }], [3, -5, 9], [0, 0, Math.PI / 16]);
        add('right_paddle', [{ o: [-1, 0, -5], s: [2, 2, 18], uv: [62, 20] }, { o: [0.001, -3, 8], s: [1, 6, 7], uv: [62, 20] }], [3, -5, -9], [0, Math.PI, Math.PI / 16]);
        if (chest) {
          add('chest_bottom', [{ o: [0, 0, 0], s: [12, 8, 12], uv: [0, 76] }], [-2, -5, -6], [0, -H, 0]);
          add('chest_lid', [{ o: [0, 0, 0], s: [12, 4, 12], uv: [0, 59] }], [-2, -9, -6], [0, -H, 0]);
          add('chest_lock', [{ o: [0, 0, 0], s: [2, 4, 1], uv: [0, 59] }], [-1, -6, -1], [0, -H, 0]);
        }
        const patch = new THREE.Mesh(cubesGeometry([{ o: [-14, -9, -3], s: [28, 16, 3], uv: [0, 0] }], 128, th), new THREE.MeshBasicMaterial({ colorWrite: false }));
        patch.position.set(0, -3, 1); patch.rotation.set(H, 0, 0, 'ZYX'); patch.renderOrder = 1;
        body.add(patch);
        g.add(body);
        built = { obj: g, parts, mats: [mat] };
        hw = 0.6875; h = 0.5625;
      } else if (kind === 'boat') {
        const g = new THREE.Group();
        const mats: THREE.ShaderMaterial[] = [];
        const plank = [B.OAK_PLANKS, B.BIRCH_PLANKS, B.SPRUCE_PLANKS, B.JUNGLE_PLANKS, SB.ACACIA_PLANKS, SB.DARK_OAK_PLANKS, SB.CHERRY_PLANKS, SB.MANGROVE_PLANKS, 1425][boatWoodOf(type)] ?? B.OAK_PLANKS;
        const part = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, ry = 0, id = plank) => {
          const im = this.itemModel(id);
          im.obj.scale.set(sx / 0.26, sy / 0.26, sz / 0.26);
          im.obj.position.set(px, py, pz);
          im.obj.rotation.y = ry;
          for (const m of im.mats) { m.uniforms.uLight.value = 0.6; mats.push(m); }
          g.add(im.obj);
        };
        part(1.1, 0.1, 1.5, 0, 0.06, 0);
        part(0.1, 0.36, 1.5, -0.55, 0.26, 0);
        part(0.1, 0.36, 1.5, 0.55, 0.26, 0);
        part(1.0, 0.36, 0.1, 0, 0.26, 0.72);
        part(0.8, 0.3, 0.1, 0, 0.3, -0.8);
        part(0.9, 0.06, 0.32, 0, 0.32, 0.15);
        part(0.05, 0.05, 1.0, -0.7, 0.42, 0.05, 0.25, B.OAK_PLANKS);
        part(0.05, 0.05, 1.0, 0.7, 0.42, 0.05, -0.25, B.OAK_PLANKS);
        if (boatChest(type)) part(0.6, 0.55, 0.6, 0, 0.45, 0.42, 0, B.CHEST);
        built = { obj: g, parts: new Map(), mats };
        hw = 0.68; h = 0.56;
      } else if (kind === 'frame') {
        built = { ...this.frameModel(type === 1, extra % 4096, flags & 7, (flags >> 3) & 7, Math.floor(extra / 4096) - 1), parts: new Map() };
        hw = 0.375; h = 0.75;
      } else if (kind === 'painting') {
        const d = PAINTINGS[extra] ?? PAINTINGS[0];
        const front = this.material(this.atlas.entityTextures.get(`painting_${d.key}`) ?? this.tetherCanvas(`painting_${d.key}`, () => paintingCanvas(d.key, d.w, d.h)));
        const back = this.material(this.atlas.entityTextures.get('painting_back') ?? this.tetherCanvas('painting_back', paintingBackCanvas));
        const geo = new THREE.BoxGeometry(d.w, d.h, PAINT_DEPTH);
        const uv = geo.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 3).fill(1), 3));
        const mesh = new THREE.Mesh(geo, [back, back, back, back, front, back]);
        mesh.position.y = d.h / 2;
        const g = new THREE.Group();
        g.add(mesh);
        built = { obj: g, parts: new Map(), mats: [front, back] };
        hw = Math.max(d.w, d.h) / 2; h = d.h;
      } else if (kind === 'stand') {
        const m = this.material(this.atlas.entityTextures.get('armorstand') ?? this.tetherCanvas('stand', standCanvas));
        const b = buildVanilla(STAND_SPEC, m, null, null);
        built = { obj: b.obj, parts: b.parts, mats: [m], rig: b.rig };
        hw = 0.25; h = 1.975;
      } else if (kind === 'cushion') {
        const tex = this.atlas.entityTextures.get(`cushion_${COLORS[type & 15]}`) ?? this.cushionTex(type & 15);
        const m = this.material(tex);
        const g = new THREE.Group(), model = new THREE.Group();
        model.scale.set(1 / 16, -1 / 16, 1 / 16);
        this.cushionGeo ??= cubesGeometry([CUSHION_CUBE], 64, 64);
        model.add(new THREE.Mesh(this.cushionGeo, m));
        g.add(model);
        built = { obj: g, parts: new Map(), mats: [m] };
        hw = 0.5; h = 0.25;
      } else if (kind === 'fireball' && (type === 2 || type === 3)) {
        const wt = this.atlas.entityTextures.get(type === 3 ? 'wither_invulnerable' : 'wither') ?? this.atlas.entityTextures.get('wither');
        const g = new THREE.Group();
        const mats: THREE.ShaderMaterial[] = [];
        if (wt) {
          const m = this.material(wt); mats.push(m);
          const head = new THREE.Mesh(cubesGeometry([{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }], 64, 64), m);
          head.scale.setScalar(0.04); head.position.y = 0.16; g.add(head);
        } else {
          const m = this.material(null); mats.push(m);
          const head = new THREE.Mesh(boxGeo([0.32, 0.32, 0.32], type === 3 ? 0x4060c0 : 0x202024), m); head.position.y = 0.16; g.add(head);
        }
        built = { obj: g, parts: new Map(), mats };
        hw = 0.16; h = 0.32;
      } else if (kind === 'fireball') {
        const g = new THREE.Group();
        const m = this.material(null, true);
        const core = new THREE.Mesh(boxGeo([0.5, 0.5, 0.5], type === 1 ? 0xe080f0 : 0xf8b030), m);
        core.position.y = 0.25;
        const shell = new THREE.Mesh(boxGeo([0.7, 0.7, 0.7], type === 1 ? 0x5a1a7a : 0x8a2a08), this.material(null, true));
        shell.position.y = 0.25;
        (shell.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.5;
        (shell.material as THREE.ShaderMaterial).transparent = true;
        g.add(core, shell);
        if (flags & 1) { g.scale.setScalar(0.45); g.position.y = -0.1; }
        built = { obj: g, parts: new Map(), mats: [m, shell.material as THREE.ShaderMaterial] };
        hw = flags & 1 ? 0.2 : 0.5; h = flags & 1 ? 0.4 : 1;
      } else if (kind === 'tnt') {
        built = { obj: new THREE.Group(), parts: new Map(), mats: [] };
        hw = 0.49; h = 0.98;
      } else if (kind === 'arrow' && type === BOBBER_CODE) {
        const g = new THREE.Group();
        const m = this.material(this.atlas.entityTextures.get('fishing_hook') ?? this.tetherCanvas('hook', hookCanvas));
        m.side = THREE.DoubleSide;
        const pg = new THREE.PlaneGeometry(0.3, 0.3), uvA = pg.getAttribute('uv');
        for (let i = 0; i < uvA.count; i++) uvA.setY(i, 1 - uvA.getY(i));
        pg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(uvA.count * 3).fill(1), 3));
        const bob = new THREE.Mesh(pg, m);
        bob.position.y = 0.1;
        const lm = this.material(null);
        lm.side = THREE.DoubleSide;
        const line = new THREE.Mesh(ribbonGeometry(0x1c1c1c, 0x2c2c2c), lm);
        line.frustumCulled = false;
        g.add(bob, line);
        built = { obj: g, parts: new Map<string, THREE.Object3D>([['bob', bob], ['tether', line]]), mats: [m, lm] };
        hw = 0.1; h = 0.2;
      } else if (kind === 'arrow' && type === ROPE_CODE) {
        const g = new THREE.Group();
        const km = this.material(this.atlas.entityTextures.get('lead_knot') ?? this.tetherCanvas('knot', knotCanvas));
        const knot = new THREE.Mesh(cubesGeometry([{ o: [-3, -4, -3], s: [6, 8, 6], uv: [0, 0] }], 32, 32), km);
        knot.scale.setScalar(1 / 16);
        const lm = this.material(null);
        lm.side = THREE.DoubleSide;
        const line = new THREE.Mesh(ribbonGeometry(0x5e4022, 0x86603a), lm);
        line.frustumCulled = false;
        g.add(knot, line);
        built = { obj: g, parts: new Map<string, THREE.Object3D>([['knot', knot], ['tether', line]]), mats: [km, lm] };
        hw = 0.2; h = 0.4;
      } else if (kind === 'arrow' && type === TRIDENT_CODE) {
        const t = this.tridentModel(false);
        t.mats[0].uniforms.uGlint.value = extra & 1 ? 1 : 0;
        t.inner.rotation.x = Math.PI / 2;
        const g = new THREE.Group();
        g.add(t.obj);
        built = { obj: g, parts: new Map(), mats: t.mats };
        hw = 0.25; h = 0.25;
      } else if (kind === 'arrow' && type === 60001) {
        const g = new THREE.Group();
        const m = this.material(null, true);
        const core = new THREE.Mesh(boxGeo([0.3, 0.3, 0.3], 0xf8f0c0), m);
        const shell = new THREE.Mesh(boxGeo([0.42, 0.42, 0.42], 0xb87ad8), this.material(null, true));
        (shell.material as THREE.ShaderMaterial).uniforms.uOpacity.value = 0.45;
        (shell.material as THREE.ShaderMaterial).transparent = true;
        g.add(core, shell);
        built = { obj: g, parts: new Map(), mats: [m, shell.material as THREE.ShaderMaterial] };
        hw = 0.15; h = 0.3;
      } else if (kind === 'arrow' && type === I.WIND_CHARGE) {
        built = this.windCharge();
        hw = 0.15625; h = 0.3125;
      } else if (kind === 'arrow' && type > 0) {
        const m = this.itemModel(type, (extra >> 8) - 1);
        m.obj.scale.multiplyScalar(THROWN_ITEM.size / 0.42);
        m.obj.position.y = THROWN_ITEM.lift;
        const face = new THREE.Group();
        face.add(m.obj);
        built = { obj: face, parts: new Map(), mats: m.mats };
        hw = 0.12; h = 0.24;
      } else if (kind === 'arrow' && this.atlas.entityTextures.get('arrow')) {
        const m = this.material(this.atlas.entityTextures.get('arrow')!);
        m.side = THREE.DoubleSide;
        const g = new THREE.Group();
        const geo = new THREE.BufferGeometry();
        const zb = 0.7, zt = -0.2, w = 0.1125, zc = zb - 0.05625, q = 1 / 32;
        const pos = [0, w, zb, 0, w, zt, 0, -w, zt, 0, -w, zb, -w, 0, zb, -w, 0, zt, w, 0, zt, w, 0, zb, -w, w, zc, w, w, zc, w, -w, zc, -w, -w, zc];
        const uv = [0, 0, 16 * q, 0, 16 * q, 5 * q, 0, 5 * q, 0, 0, 16 * q, 0, 16 * q, 5 * q, 0, 5 * q, 0, 5 * q, 5 * q, 5 * q, 5 * q, 10 * q, 0, 10 * q];
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(36).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(36).fill(1), 3));
        geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11]);
        g.add(new THREE.Mesh(geo, m));
        built = { obj: g, parts: new Map(), mats: [m] };
        hw = 0.05; h = 0.05;
      } else {
        const g = new THREE.Group();
        const m = this.material();
        const shaft = new THREE.Mesh(boxGeo([0.04, 0.04, 0.55], 0x8a6a3e), m);
        const tip = new THREE.Mesh(boxGeo([0.07, 0.07, 0.1], 0x6a6a6a), m);
        tip.position.z = -0.3;
        const fl = new THREE.Mesh(boxGeo([0.12, 0.02, 0.12], 0xe8e8e8), m);
        fl.position.z = 0.25;
        g.add(shaft, tip, fl);
        built = { obj: g, parts: new Map(), mats: [m] };
        hw = 0.05; h = 0.05;
      }
      v = {
        id, kind, type, obj: built.obj, parts: built.parts, mats: built.mats, snaps: [], x, y, z, yaw, pitch, flags, extra,
        walk: 0, lastX: x, lastZ: z, dying: 0, hurtT: 0, lightT: 0, light: 1, hw, h, swing: 0, bob: Math.random() * 6,
        age: Math.random() * 100, spd: 0, spec: built.spec, rig: built.rig,
        limbs: [...built.parts].filter(([n]) => /^leg([0-3LR])$/.test(n)).map(([n, o]) => { const c = n.slice(3); return [o, c === 'L' ? 0 : c === 'R' ? 1 : Number(c)] as [THREE.Object3D, number]; }),
      };
      if (kind === 'player' && opts?.name) { v.cos = cleanEquipped(opts.cos); v.name = opts.name; v.tag = this.nameTag(opts.name, opts.sup ?? '#fff', !!opts.sup, v.cos.title ? COS_BY_ID.get(v.cos.title)!.look as TitleLook : undefined, opts.staff); (v as EntityView & { staff?: string }).staff = opts.staff; v.obj.add(v.tag); (v as EntityView & { app?: Appearance }).app = opts.appearance; (v as EntityView & { skinKey?: string }).skinKey = (opts.skin?.png ?? '') + (opts.skin?.slim ? 's' : ''); (v as EntityView & { skin?: { png: string; slim: boolean } | null }).skin = opts.skin ?? null; }
      if (kind === 'stand') { const mn = this.mobNames.get(id); if (mn) { v.name = mn; v.tag = this.nameTag(mn); v.tag.position.y = 2.3; v.obj.add(v.tag); } }
      if (kind === 'mob') {
        const def = MOB_BY_CODE[type];
        const tg = this.tags.get(id) ?? (def?.type === 'quartermaster' ? { name: 'Quartermaster', color: '#f3d27a' } : undefined);
        if (tg) { v.name = tg.name; v.tag = this.nameTag(tg.name, tg.color); v.obj.add(v.tag); }
        else { const mn = this.mobNames.get(id); if (mn) { v.name = mn; v.tag = this.nameTag(mn); v.tag.position.y = Math.max(1.2, v.h + 0.35); v.obj.add(v.tag); } }
      }
      if (kind === 'mob' && (MOB_BY_CODE[type]?.type === 'villager' || MOB_BY_CODE[type]?.type === 'hollowkin')) { (v as EntityView & { pb?: number }).pb = (flags >> 9) & 15; (v as EntityView & { vtb?: number }).vtb = (flags >> 16) & 7; }
      if (kind === 'mob' && MOB_BY_CODE[type]?.type === 'rival') {
        const pb = (flags >> 9) & 31;
        (v as EntityView & { pb?: number }).pb = pb;
        const sw = pb & 7, gr = (pb >> 3) & 3;
        const gm = [0, 2, 1, 3][gr];
        this.equip.set(id, [sw ? toolId([0, 0, 1, 2, 4][sw], 3) : 0, 0, armorId(0, 0), armorId(0, 1), armorId(gm, 2), armorId(gm, 3), 0]);
      }
      v.obj.position.set(x, y, z);
      v.obj.updateMatrixWorld = updateShown;
      this.group.add(v.obj);
      this.views.set(id, v);
      if (kind === 'painting') { const d = PAINTINGS[extra] ?? PAINTINGS[0]; v.box = paintingBox(x, y + d.h / 2, z, flags & 3, d.w, d.h); }
      if (kind === 'stand') this.equip.set(id, standEquip(extra, flags));
      if (kind === 'mob' && MOB_BY_CODE[type]?.type === 'tidewretch') { if ((extra >> 8) & NB_TRIDENT) { this.equip.set(id, [I.TRIDENT, 0, 0, 0, 0, 0, 0]); this.applyEquip(v); } else this.equip.delete(id); }
      if (kind === 'player' || kind === 'stand' || (kind === 'mob' && MOB_BY_CODE[type]?.type === 'rival')) this.applyEquip(v);
    }
    if ((flags & 1) && !(v.flags & 1) && kind === 'mob') v.hurtT = 0.4;
    if (kind === 'player' && (flags & 1024) && !(v.flags & 1024)) v.swing = 1;
    if (kind === 'mob' && (flags & 4) && !(v.flags & 4)) v.swing = 1;
    if (kind === 'player') v.obj.visible = !(flags & (1 << 23));
    v.flags = flags;
    v.extra = extra;
    const lastSnap = v.snaps.length ? v.snaps[v.snaps.length - 1].t : -Infinity;
    v.snaps.push({ t: now > lastSnap ? now : lastSnap + 1, x, y, z, yaw, pitch });
    if (v.snaps.length > 12) v.snaps.shift();
    return v;
  }

  remove(id: string, death: boolean): void {
    const v = this.views.get(id);
    if (!v) return;
    if (death && v.kind === 'mob') { v.dying = 0.0001; return; }
    this.removeNow(id);
  }

  myBobber(): boolean {
    for (const v of this.views.values()) if (v.kind === 'arrow' && v.type === BOBBER_CODE && (v.extra & 0xfffff) === this.myHash) return true;
    return false;
  }

  leashedToMe(mobId: string, x: number, z: number): boolean {
    for (const v of this.views.values()) if (v.kind === 'arrow' && v.type === ROPE_CODE && !(v.extra & 1) && String(Math.floor(v.extra / 2)) === mobId && Math.hypot(v.x - x, v.z - z) < 2) return true;
    return false;
  }

  tridentModel(centered = true): { obj: THREE.Group; inner: THREE.Group; mats: THREE.ShaderMaterial[] } {
    const m = this.material(this.atlas.entityTextures.get('trident') ?? this.tetherCanvas('trident', tridentCanvas));
    this.tridentGeo ??= cubesGeometry(TRIDENT_CUBES, 32, 32);
    const mesh = new THREE.Mesh(this.tridentGeo, m);
    mesh.position.y = centered ? -TRIDENT_MID_Y / 16 : 0;
    mesh.scale.setScalar(1 / 16);
    const inner = new THREE.Group();
    inner.add(mesh);
    const obj = new THREE.Group();
    obj.add(inner);
    return { obj, inner, mats: [m] };
  }

  private tridentGeo: THREE.BufferGeometry | null = null;

  private riptideFx(v: EntityView, on: boolean): void {
    const ex = v as EntityView & { rip?: THREE.Group };
    if (!on) { if (ex.rip) ex.rip.visible = false; return; }
    if (!ex.rip) {
      const m = this.material(this.atlas.entityTextures.get('trident_riptide') ?? this.tetherCanvas('trident_riptide', riptideCanvas));
      m.transparent = true; m.side = THREE.DoubleSide; m.depthWrite = false;
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.Mesh(cubesGeometry([RIPTIDE_CUBE], 64, 64), m);
        const s = (1.5 - i * 0.25) / 16;
        mesh.scale.set(s, s * (1 + i * 0.1), s);
        mesh.position.y = i * 0.25;
        g.add(mesh);
      }
      v.obj.add(g);
      v.mats.push(m);
      ex.rip = g;
    }
    ex.rip.visible = true;
    ex.rip.position.y = v.h * 0.5;
    ex.rip.rotation.y = performance.now() / 50 * -0.4;
  }

  private tetherCanvas(key: string, make: () => HTMLCanvasElement): THREE.Texture {
    let t = this.tetherTex.get(key);
    if (!t) { t = new THREE.CanvasTexture(make()); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.NoColorSpace; this.tetherTex.set(key, t); }
    return t;
  }

  private camBasis(): { p: THREE.Vector3; f: THREE.Vector3; r: THREE.Vector3; u: THREE.Vector3 } | null {
    if (!this.cam) return null;
    const q = this.cam.quaternion;
    return { p: this.cam.position, f: new THREE.Vector3(0, 0, -1).applyQuaternion(q), r: new THREE.Vector3(1, 0, 0).applyQuaternion(q), u: new THREE.Vector3(0, 1, 0).applyQuaternion(q) };
  }

  private bodyPoint(v: EntityView, right: number, up: number, fwd: number): THREE.Vector3 {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    return new THREE.Vector3(v.x + c * right - s * fwd, v.y + up, v.z - s * right - c * fwd);
  }

  private rodTip(hash: number): THREE.Vector3 | null {
    if (hash === this.myHash) {
      const b = this.firstPerson ? this.camBasis() : null;
      if (b) return b.p.clone().addScaledVector(b.f, 0.75).addScaledVector(b.r, 0.42).addScaledVector(b.u, 0.12);
      const me = this.views.get('me');
      return me ? this.bodyPoint(me, 0.4, 1.95, 0.9) : null;
    }
    for (const v of this.views.values()) if (v.kind === 'player' && v.id.startsWith('p:') && ownerHash(v.id.slice(2)) === hash) return this.bodyPoint(v, 0.4, 1.95, 0.9);
    return null;
  }

  private tethers(): void {
    for (const v of this.views.values()) {
      if (v.kind !== 'arrow' || (v.type !== BOBBER_CODE && v.type !== ROPE_CODE)) continue;
      const line = v.parts.get('tether') as THREE.Mesh | undefined;
      if (!line) continue;
      if (v.type === BOBBER_CODE) {
        const bob = v.parts.get('bob')!;
        bob.position.y = v.extra & BITE_BIT ? -0.12 : 0.1;
        if (this.cam) bob.quaternion.copy(this.cam.quaternion);
        const tip = this.rodTip(v.extra & 0xfffff);
        line.visible = !!tip;
        if (!tip) continue;
        const d = Math.hypot(tip.x - v.x, tip.y - v.y, tip.z - v.z);
        shapeRibbon(line.geometry, tip.x - v.x, tip.y - v.y, tip.z - v.z, 0, bob.position.y + 0.12, 0, Math.min(0.8, d * 0.05), 0.014);
        continue;
      }
      const knotted = (v.extra & 1) === 1;
      v.parts.get('knot')!.visible = knotted;
      const mob = this.views.get(String(Math.floor(v.extra / 2)));
      line.visible = !!mob;
      if (!mob) continue;
      let ax = 0, ay = 0, az = 0;
      if (!knotted) {
        const b = this.firstPerson ? this.camBasis() : null;
        if (b && Math.hypot(b.p.x - v.x, b.p.z - v.z) < 1.5) { const h = b.p.clone().addScaledVector(b.f, 0.45).addScaledVector(b.r, 0.3).addScaledVector(b.u, -0.32); ax = h.x - v.x; ay = h.y - v.y; az = h.z - v.z; }
      }
      const bx = mob.x - v.x, by = mob.y + mob.h * 0.6 - v.y, bz = mob.z - v.z, d = Math.hypot(bx - ax, by - ay, bz - az);
      shapeRibbon(line.geometry, ax, ay, az, bx, by, bz, Math.max(0.04, (7 - d) * 0.1), 0.05);
    }
  }

  removeNow(id: string): void {
    const v = this.views.get(id);
    if (!v) return;
    this.group.remove(v.obj);
    for (const m of v.mats) m.dispose();
    if (v.tag) { (v.tag.material as THREE.SpriteMaterial).map?.dispose(); v.tag.material.dispose(); }
    if (v.kind === 'item' || v.kind === 'painting' || (v.kind === 'arrow' && (v.type === BOBBER_CODE || v.type === ROPE_CODE))) v.obj.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
    this.views.delete(id);
  }

  clear(): void { for (const id of [...this.views.keys()]) this.removeNow(id); }

  cull: ((x: number, y: number, z: number) => boolean) | null = null;
  viewer: { x: number; y: number; z: number; on: boolean } = { x: 0, y: 0, z: 0, on: false };
  private lookers: { x: number; y: number; z: number }[] = [];

  update(dt: number, now: number): void {
    this.updateBeams(dt);
    const rt = now - this.interpDelay;
    const lookers = this.lookers; lookers.length = 0;
    if (this.viewer.on) lookers.push(this.viewer);
    for (const o of this.views.values()) if (o.kind === 'player' && !o.dying && !(o.flags & (1 << 14))) lookers.push({ x: o.x, y: o.y + 1.62, z: o.z });
    for (const v of [...this.views.values()]) {
      const s = v.snaps;
      if (s.length) {
        let a = s[0], b = s[s.length - 1];
        for (let i = 0; i < s.length - 1; i++) if (s[i].t <= rt && s[i + 1].t >= rt) { a = s[i]; b = s[i + 1]; break; }
        if (rt >= b.t) a = b;
        const span = b.t - a.t;
        const t = span > 0 ? Math.min(1, Math.max(0, (rt - a.t) / span)) : 1;
        v.x = a.x + (b.x - a.x) * t; v.y = a.y + (b.y - a.y) * t; v.z = a.z + (b.z - a.z) * t;
        let dy = b.yaw - a.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        v.yaw = a.yaw + dy * t;
        v.pitch = a.pitch + (b.pitch - a.pitch) * t;
      }
      if (this.cull && !v.dying && !this.cull(v.x, v.y + Math.min(1, v.h * 0.5), v.z)) { v.obj.visible = false; v.lastX = v.x; v.lastZ = v.z; continue; }
      v.obj.visible = true;
      const moved = Math.hypot(v.x - v.lastX, v.z - v.lastZ);
      v.lastX = v.x; v.lastZ = v.z;
      v.walk += moved * LIMB_RATE;
      const vyNow = dt > 0 ? (v.y - (v.prevY ?? v.y)) / dt : 0;
      v.prevY = v.y;
      v.vy = (v.vy ?? 0) + (vyNow - (v.vy ?? 0)) * Math.min(1, dt * 12);
      v.spd += ((dt > 0 ? moved / dt : 0) - v.spd) * Math.min(1, dt * 12);
      const speed = v.spd;
      const amp = Math.min(1, speed / 3);
      v.obj.position.set(v.x, v.y, v.z);
      if (v.kind === 'item') {
        v.bob += dt * 2;
        v.obj.position.y += 0.18 + Math.sin(v.bob) * 0.06;
        v.obj.rotation.y += dt * 1.6;
      } else if (v.kind === 'frame') {
        v.obj.rotation.set(0, 0, 0);
      } else if (v.kind === 'painting') {
        const [nx, nz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][v.flags & 3];
        v.obj.rotation.set(0, Math.atan2(nx, nz), 0);
      } else if (v.kind === 'stand') {
        v.obj.rotation.set(0, v.yaw + (v.flags % 2 ? Math.sin((now / 50) / 1.5 * Math.PI) * 3 * Math.PI / 180 : 0), 0);
      } else if (v.kind === 'arrow' && (v.type === BOBBER_CODE || v.type === ROPE_CODE)) {
        v.obj.rotation.set(0, 0, 0);
      } else if (v.kind === 'arrow' && v.type === TRIDENT_CODE) {
        v.obj.rotation.order = 'YXZ';
        v.obj.rotation.set((Math.floor(v.extra / 4) % 256) / 255 * Math.PI - Math.PI / 2, v.yaw, 0);
      } else if (v.kind === 'arrow' && v.type === I.WIND_CHARGE) {
        v.obj.rotation.set(0, 0, 0);
        const spin = v.age * 16 * Math.PI / 180, w = v.parts.get('wind'), c = v.parts.get('core');
        if (w) w.rotation.y = spin;
        if (c) c.rotation.y = -spin;
        for (const m of v.mats) if (m.uniforms.uUvOff) m.uniforms.uUvOff.value.x = (v.age * 0.03) % 1;
      } else if (v.kind === 'arrow' && v.type > 0) {
        if (this.cam) v.obj.quaternion.copy(this.cam.quaternion);
      } else if (v.kind === 'arrow') {
        const a = v as EntityView & { py?: number; px?: number; pz?: number; ay?: number; ap?: number };
        if (a.px !== undefined) {
          const dx = v.x - a.px, dy = v.y - a.py!, dz = v.z - a.pz!, hz = Math.hypot(dx, dz);
          if (hz + Math.abs(dy) > 1e-3) { a.ay = Math.atan2(-dx, -dz); a.ap = Math.atan2(dy, hz); }
        }
        a.px = v.x; a.py = v.y; a.pz = v.z;
        v.obj.rotation.order = 'YXZ';
        v.obj.rotation.set(a.ap ?? 0, a.ay ?? v.yaw, 0);
      } else {
        v.obj.rotation.y = v.yaw;
        v.obj.scale.setScalar(v.kind === 'mob' && (v.flags & 128) ? 0.55 : 1);
        if (v.kind === 'mob') {
          const mt = MOB_BY_CODE[v.type]?.type;
          if (mt === 'fusecreep') {
            const sw = ((v.extra >> 8) & 31) / 31, pulse = sw > 0 ? sw * 0.12 + Math.sin(v.age * 0.9) * 0.02 * sw : 0;
            v.obj.scale.set(1 + pulse, 1 + pulse * 0.6, 1 + pulse);
            const white = sw > 0 && Math.floor(v.age / 3) % 2 === 0 ? Math.min(0.6, sw * 0.7) : 0;
            const charged = ((v.extra >> 8) & NB_CHARGED) !== 0;
            for (const m of v.mats) { if (m.uniforms.uWhite) m.uniforms.uWhite.value = white; if (charged && m.uniforms.uEmissive && v.rig) m.uniforms.uEmissive.value = 0.25 + Math.sin(v.age * 0.2) * 0.15; }
          } else if (mt === 'emberslime' || mt === 'bogslime') {
            const n = [1, 2, 4][(v.flags >> 13) & 3] ?? 1;
            v.obj.scale.setScalar(n);
            v.hw = 0.26 * n; v.h = 0.52 * n;
            const q = (v.sq ??= newSquish());
            stepSquish(q, (v.flags & 4096) !== 0, dt * 20);
            v.squish = q.squish;
            const [xz, sy] = squishScale(q.squish, n);
            v.obj.scale.set(n * xz, n * sy, n * xz);
          } else if (mt === 'sulfur_cube') {
            const held = v.extra >> 8;
            const target = !held && (v.flags & 4096) ? 0.8 : 0;
            v.squish = (v.squish ?? 0) + (target - (v.squish ?? 0)) * Math.min(1, dt * 10);
            v.obj.scale.set(1 - (v.squish ?? 0) * 0.12, 1 + (v.squish ?? 0) * 0.28, 1 - (v.squish ?? 0) * 0.12);
            for (const m of v.mats) if (m.uniforms.uWhite) m.uniforms.uWhite.value = v.flags & 64 ? 0.65 : 0;
          } else if (mt === 'breeze') {
            const air = (v.flags & 8) !== 0, charging = (v.flags & 2) !== 0;
            const w = v.parts.get('wind'), r = v.parts.get('rods'), hd = v.parts.get('bhead'), ey = v.parts.get('eyes');
            if (w) { w.rotation.y += dt * (air ? 14 : 9); w.scale.setScalar(1 + Math.sin(v.age * 0.4) * 0.04); }
            if (r) { r.rotation.y -= dt * (charging ? 9 : 3); r.position.y = 6 + Math.sin(v.age * 0.15) * 1.2; }
            const bob = Math.sin(v.age * 0.12) * 0.6 - (charging ? 1.2 : 0);
            if (hd) hd.position.y = bob;
            if (ey) ey.position.y = bob;
            if (!air && Math.random() < dt * 6 && this.particles) this.particles.puff(v.x + (Math.random() - 0.5) * 0.6, v.y + 0.05, v.z + (Math.random() - 0.5) * 0.6, 0.85, 0.9, 1, 1, 0.8, -0.2, 0.12, 0.5);
          } else if (mt === 'greyfang' && v.rig && !((v.extra >> 8) & BIT_TAME)) {
            const tex = this.atlas.entityTextures.get(pastureTexture('greyfang', (v.extra >> 8) & 63, false, (v.flags & 16) !== 0, false) ?? '');
            if (tex && v.mats[0]?.uniforms.uMap && v.mats[0].uniforms.uMap.value !== tex) v.mats[0].uniforms.uMap.value = tex;
          } else if (mt === 'wailer' || mt === 'lavastrider') {
            const alt = mt === 'wailer' ? ((v.flags & 4) ? 'ghast_shooting' : 'ghast') : ((v.flags & 32) ? 'strider_cold' : 'strider') + ((v.flags & 64) && this.atlas.entityTextures.has('strider_saddled') ? '_saddled' : '');
            const tex = this.atlas.entityTextures.get(alt);
            if (tex && v.rig && v.mats[0]?.uniforms.uMap && v.mats[0].uniforms.uMap.value !== tex) v.mats[0].uniforms.uMap.value = tex;
            if (mt === 'wailer') v.obj.position.y += Math.sin(v.age * 0.05) * 0.15;
          }
        }
        v.age += dt * 20;
        if (v.swing > 0) v.swing = Math.max(0, v.swing - dt * 4);
        const aggressive = (v.flags & 16) !== 0;
        const mtype = v.kind === 'mob' ? MOB_BY_CODE[v.type]?.type ?? '' : 'player';
        const gliding = v.kind === 'player' && (v.flags & 131072) !== 0;
        v.glideT = gliding ? (v.glideT ?? 0) + dt * 20 : 0;
        const baby = v.kind === 'mob' && (v.flags & 128) !== 0;
        let look: HeadLook | undefined, wing: number | undefined;
        if (v.kind === 'mob' && !v.dying && !NO_HEAD_LOOK.has(mtype)) {
          look = v.look ??= newHeadLook();
          let best: { yaw: number; pitch: number; dist: number } | null = null;
          const ey = v.y + v.h * 0.85;
          for (const o of lookers) {
            const dx = o.x - v.x, dz = o.z - v.z, dy = o.y - ey, d = Math.hypot(dx, dy, dz);
            if (d > HOSTILE_LOOK_RANGE || (best && d >= best.dist)) continue;
            best = { yaw: wrapAngle(Math.atan2(-dx, -dz) - v.yaw), pitch: Math.atan2(dy, Math.hypot(dx, dz)), dist: d };
          }
          stepHeadLook(look, dt * 20, Math.random, { moving: speed > 0.4, aggressive, player: best });
        }
        if (mtype === 'fernhen') { const f = (v.flap ??= newFlap()); stepFlap(f, (v.vy ?? 0) < -0.6, dt * 20); wing = wingAngle(f); }
        if (v.spec && v.rig) {
          animateVanilla(v.spec, v.rig, { headYaw: look?.yaw, headPitch: look?.pitch, wing, sit: (v.flags & 32) !== 0 && (mtype === 'greyfang' || mtype === 'hearthpaw'), ls: limbPhase(v.walk, baby), amt: gliding ? 0 : Math.min(1, speed / 5), age: v.age, pitch: gliding ? Math.PI / 4 : v.kind === 'player' ? v.pitch : 0, aggressive, attack: v.swing > 0 ? 1 - v.swing : 0, crouch: v.kind === 'player' && (v.flags & 2) !== 0 && !v.swimT, type: mtype, swim: v.swimT ?? 0, crawl: (v.flags & 16384) !== 0 && (v.flags & 16) === 0, squish: v.squish, cold: (v.flags & 32) !== 0 && mtype === 'lavastrider', riding: v.kind === 'player' && !!(v.flags & 8192), ...this.holdState(v), ...(mtype === 'piglin' && (v.flags & 32) && aggressive ? { xbow: true } : {}), ...(mtype === 'shellward' ? { peek: this.shulkerPeek(v, dt) } : {}), ...(ILLAGERS.has(mtype as MobType) ? { ib: v.extra >> 8, riding: ((v.extra >> 8) & IB_RIDDEN) !== 0 } : {}), ...(VEIL_TYPES.has(mtype as MobType) ? { eb: v.extra >> 9 } : {}), ...(mtype === 'echomaw' || mtype === 'cogling' ? { eb: v.extra >> 8 } : {}), ...(mtype === 'cogling' ? { reach: this.reachOf(v, v.extra >> 8) } : {}), ...(mtype === 'gnarlwatch' ? { twitch: this.twitchOf(v, v.extra >> 9) } : {}) });
          if (mtype === 'shellward') this.attachShulker(v);
        } else {
          this.animateSimple(v, Math.min(1, speed / 5), aggressive, mtype, baby, look);
        }
        if (v.kind === 'mob' && TIDE_TYPES.has(mtype as MobType)) this.animateTide(v, mtype as MobType, speed, dt);
        if (v.kind === 'mob' && WILD_TYPES.has(mtype as MobType)) this.animateWild(v, mtype as MobType, speed, dt);
        if (v.kind === 'mob' && !v.rig && ILLAGERS.has(mtype as MobType)) this.animateRaid(v, mtype as MobType, speed);
        if (v.kind === 'mob' && (mtype === 'echomaw' || mtype === 'cogling')) this.animateEcho(v, mtype as MobType, speed);
        if (v.kind === 'mob' && !v.rig && mtype === 'gnarlwatch') this.animateCreak(v);
        if (v.kind === 'player') {
          const swimming = (v.flags & 16384) !== 0 || ((v.flags & 16) !== 0 && (v.flags & 4) !== 0);
          v.swimT = Math.max(0, Math.min(1, (v.swimT ?? 0) + (swimming ? dt : -dt) * 5));
          v.obj.rotation.order = 'YXZ';
          v.obj.rotation.x = -(v.swimT ?? 0) * Math.PI / 2;
          if (v.swimT) { v.obj.position.y += v.swimT * 0.35; v.obj.position.x += Math.sin(v.yaw) * 0.9 * v.swimT; v.obj.position.z += Math.cos(v.yaw) * 0.9 * v.swimT; }
          if (v.glideT) this.glidePose(v, dt);
          if (v.flags & 4194304) { v.obj.rotation.order = 'YXZ'; v.obj.rotation.x = Math.PI / 2; v.obj.position.x += -Math.sin(v.yaw) * 1.3; v.obj.position.z += -Math.cos(v.yaw) * 1.3; v.obj.position.y += 0.05; }
          const crouch = (v.flags & 2) !== 0 && !v.swimT && !v.glideT;
          if (v.wings) this.animateWings(v, crouch);
          if (v.cape) {
            const sway = Math.min(1, speed / 5.5) * 0.9 + (crouch ? 0.4 : 0) + Math.sin(v.age * 2.2) * 0.03;
            v.capeT = (v.capeT ?? 0) + (sway - (v.capeT ?? 0)) * Math.min(1, dt * 6);
            v.cape.rotation.x = (v.rig ? 1 : -1) * (0.1 + v.capeT);
          }
          this.trailTick(v, v.x, v.y, v.z, speed, v.flags, v.cos, dt);
          if (!v.rig) {
            const body = v.parts.get('body'), head = v.parts.get('head');
            if (body) body.rotation.x = crouch ? -0.35 : 0;
            if (head) head.position.z = crouch ? -0.12 : 0;
          }
          v.obj.position.y -= crouch ? 0.12 : 0;
          if (v.tag) v.tag.visible = !crouch;
          v.obj.visible = !(v.flags & (1 << 14));
        }
        if (v.cage) {
          const sc = Math.min(0.45, 0.75 / Math.max(v.h, v.hw * 2, 0.5));
          v.obj.scale.setScalar(sc);
          v.obj.rotation.y = now * 0.0025;
          v.obj.position.y = v.y + 0.5 - Math.min(v.h, 1.6) * sc * 0.5;
          if (v.tag) v.tag.visible = false;
        }
        if (v.hurtT > 0) v.hurtT -= dt;
        if (v.dying > 0) {
          v.dying += dt;
          v.obj.rotation.z = deathTilt(v.dying);
          for (const m of v.mats) m.uniforms.uHurt.value = 1;
          if (v.dying > DEATH_SECONDS) { this.removeNow(v.id); continue; }
        }
      }
      v.lightT -= dt;
      if (v.lightT <= 0) { v.lightT = (v.kind === 'tnt' ? 1 : 0.25) + Math.random() * 0.1; v.light = this.probe(v.x, v.y + Math.min(1.2, v.h * 0.6), v.z); }
      const hurt = v.hurtT > 0 || (v.kind === 'mob' && (v.flags & 1)) ? 1 : 0;
      for (const m of v.mats) { m.uniforms.uLight.value = Math.max(0.2, v.light); if (!v.dying) m.uniforms.uHurt.value = hurt; }
      if (v.kind === 'frame' && v.type === 1) for (const m of v.mats) m.uniforms.uLight.value = 1;
      if (v.kind === 'tnt' || v.kind === 'cart') for (const m of v.mats) if (m.uniforms.uWhite) m.uniforms.uWhite.value = v.flags & 1 ? 0.7 : 0;
      if (v.kind === 'boat') this.animateBoat(v, dt);
      if (v.kind === 'mob') {
        const sl = v as EntityView & { lying?: boolean };
        if (v.flags & ASLEEP_FLAG) { v.obj.rotation.order = 'YXZ'; v.obj.rotation.y = v.yaw; v.obj.rotation.x = -Math.PI / 2; v.obj.position.x += Math.sin(v.yaw) * 1.6; v.obj.position.z += Math.cos(v.yaw) * 1.6; v.obj.position.y += 0.22; sl.lying = true; }
        else if (sl.lying) { sl.lying = false; v.obj.rotation.x = 0; }
      }
      if (v.kind === 'player') {
        const sx = v as EntityView & { spun?: boolean }, spin = (v.flags & 16777216) !== 0;
        this.riptideFx(v, spin);
        const root = v.obj.children[0];
        if (spin) { v.obj.rotation.order = 'YXZ'; v.obj.rotation.set(v.pitch - Math.PI / 2, v.yaw, 0); if (root) root.rotation.y = (now / 50) * -75 * Math.PI / 180; sx.spun = true; }
        else if (sx.spun) { sx.spun = false; v.obj.rotation.x = 0; if (root) root.rotation.y = 0; }
      }
      if (v.flags & 2 && v.kind === 'mob') for (const m of v.mats) m.uniforms.uLight.value = Math.max(v.light, 0.95);
    }
    this.drawTnt();
    this.tethers();
  }

  private animateBoat(v: EntityView, dt: number): void {
    const b = v as EntityView & { rowL?: number; rowR?: number; wobT?: number };
    if (v.flags & 2) b.rowL = (b.rowL ?? 0) + Math.PI / 8 * dt * 20;
    if (v.flags & 4) b.rowR = (b.rowR ?? 0) + Math.PI / 8 * dt * 20;
    const lerp = (a: number, c: number, t: number) => a + (c - a) * Math.max(0, Math.min(1, t));
    for (const [n, side] of [['left_paddle', 0], ['right_paddle', 1]] as const) {
      const pd = v.parts.get(n);
      if (!pd) continue;
      const f = (side ? b.rowR : b.rowL) ?? 0;
      pd.rotation.x = lerp(-Math.PI / 3, -0.2617994, (Math.sin(-f) + 1) / 2);
      let yr = lerp(-Math.PI / 4, Math.PI / 4, (Math.sin(-f + 1) + 1) / 2);
      if (side) yr = Math.PI - yr;
      pd.rotation.y = yr;
    }
    b.wobT = v.flags & 1 ? Math.min(1, (b.wobT ?? 0) + dt * 6) : Math.max(0, (b.wobT ?? 0) - dt * 3);
    const body = v.obj.children[0];
    if (body) body.rotation.x = Math.sin(performance.now() / 60) * 0.12 * (b.wobT ?? 0);
  }

  private tntMesh: THREE.InstancedMesh | null = null;
  private tntCap = 0;

  private tntBatch(cap: number): THREE.InstancedMesh {
    if (this.tntMesh && this.tntCap >= cap) return this.tntMesh;
    if (this.tntMesh) { this.group.remove(this.tntMesh); this.tntMesh.dispose(); }
    const src = this.itemModel(B.TNT).obj.children[0] as THREE.Mesh;
    const g = src.geometry.clone();
    g.scale(0.98 / 0.26, 0.98 / 0.26, 0.98 / 0.26);
    g.translate(0, 0.49, 0);
    const n = Math.max(64, 1 << Math.ceil(Math.log2(cap)));
    g.setAttribute('aFx', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
    const m = new THREE.ShaderMaterial({
      uniforms: { uFogColor: this.u.uFogColor, uFogNear: this.u.uFogNear, uFogFar: this.u.uFogFar, uMap: { value: this.atlas.texture } },
      vertexShader: `attribute vec3 color; attribute vec2 aFx; varying vec3 vColor; varying vec2 vUv; varying float vFog; varying float vShade; varying vec2 vFx;
        void main(){ vColor = color; vUv = uv; vFx = aFx; vec3 n = normalize(normal);
        vShade = 0.6 + 0.4 * max(n.y, 0.0) + 0.15 * abs(n.z) - 0.12 * max(-n.y, 0.0);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vFog = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform sampler2D uMap;
        varying vec3 vColor; varying vec2 vUv; varying float vFog; varying float vShade; varying vec2 vFx;
        void main(){ vec4 t = texture2D(uMap, vUv); if (t.a < 0.5) discard;
          vec3 c = mix(vColor * t.rgb * vFx.x * vShade, vec3(1.0), vFx.y);
          gl_FragColor = vec4(mix(c, uFogColor, smoothstep(uFogNear, uFogFar, vFog)), 1.0); }`,
    });
    const im = new THREE.InstancedMesh(g, m, n);
    im.frustumCulled = false;
    im.count = 0;
    this.tntMesh = im; this.tntCap = n;
    this.group.add(im);
    return im;
  }

  private tntMat = new THREE.Matrix4();

  private drawTnt(): void {
    let n = 0;
    for (const v of this.views.values()) if (v.kind === 'tnt' && v.obj.visible) n++;
    if (!n) { if (this.tntMesh) this.tntMesh.count = 0; return; }
    const im = this.tntBatch(n);
    const fx = im.geometry.getAttribute('aFx') as THREE.InstancedBufferAttribute;
    let i = 0;
    for (const v of this.views.values()) {
      if (v.kind !== 'tnt' || !v.obj.visible) continue;
      const o = v.obj.position;
      this.tntMat.makeTranslation(o.x, o.y, o.z);
      im.setMatrixAt(i, this.tntMat);
      fx.setXY(i, Math.max(0.2, v.light), v.flags & 1 ? 0.7 : 0);
      i++;
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = true;
    fx.needsUpdate = true;
  }

  private animateSimple(v: EntityView, amp: number, aggressive: boolean, mtype: string, baby = false, look?: HeadLook): void {
    const sw = Math.cos(limbPhase(v.walk, baby) * 0.6662) * 1.4 * amp;
    const p = v.parts;
    for (const [o, idx] of v.limbs ?? []) o.rotation.x = idx === 0 || idx === 3 ? sw : -sw;
    if (mtype === 'nightwing') {
      const f = Math.cos(v.age * 0.35) * 0.35, wl = p.get('wingL'), wr = p.get('wingR'), w2l = p.get('wingL2'), w2r = p.get('wingR2'), tl = p.get('tail');
      if (wl) wl.rotation.z = f; if (wr) wr.rotation.z = -f; if (w2l) w2l.rotation.z = f * 0.6; if (w2r) w2r.rotation.z = -f * 0.6;
      if (tl) tl.rotation.x = Math.sin(v.age * 0.7) * 0.12;
    }
    if (mtype === 'stonemite') for (let i = 0; i < 7; i++) { const o = p.get(`seg${i}`); if (o) o.rotation.y = Math.cos(v.age * 0.9 + i * 0.47) * 0.16 * (1 + Math.abs(i - 2)); }
    if (mtype === 'duskweaver' || mtype === 'venomweaver') {
      for (let i = 0; i < 4; i++) {
        const a = Math.sin(v.walk * 1.5 + i * 1.6) * 0.35 * amp;
        const l = p.get(`legL${i}`), r = p.get(`legR${i}`);
        if (l) l.rotation.y = (i - 1.5) * 0.35 + a;
        if (r) r.rotation.y = -(i - 1.5) * 0.35 - a;
      }
    }
    if ((mtype === 'greyfang' || mtype === 'hearthpaw') && p.get('body')) {
      const sit = (v.flags & 32) !== 0, base = (o: THREE.Object3D) => (o.userData.p0 ??= o.position.clone()) as THREE.Vector3;
      for (const n of ['body', 'saddleFur', 'mane', 'spotA', 'spotB', 'stripe0', 'stripe1', 'stripe2', 'tail', 'leg2', 'leg3', 'calA', 'calB', 'spot0', 'spot1', 'spot2', 'spot3', 'spot4']) {
        const o = p.get(n); if (!o) continue;
        const b0 = base(o);
        const back = b0.z > 0.05;
        o.position.copy(b0);
        if (sit && back) o.position.y = b0.y - (mtype === 'greyfang' ? 0.22 : 0.16) * Math.min(1, (b0.z + 0.1) * 2.5);
        if (n === 'leg2' || n === 'leg3') { o.rotation.x = sit ? -1.45 : o.rotation.x; if (sit) { o.position.y = b0.y - (mtype === 'greyfang' ? 0.32 : 0.22); o.position.z = b0.z - 0.12; } }
      }
      const body = p.get('body')!; body.rotation.x = sit ? 0.42 : 0;
    }
    if (mtype === 'ironward') {
      const al = p.get('armL'), ar = p.get('armR');
      if (al && ar && v.swing > 0) { const t = Math.sin((1 - v.swing) * Math.PI); al.rotation.x = -2 * t; ar.rotation.x = -2 * t; return; }
    }
    if (mtype === 'windmane' || mtype === 'longear' || mtype === 'packtrot') {
      const nk = p.get('neck'); if (nk) nk.rotation.x = -0.52 + (amp > 0.1 ? -0.12 : Math.sin(v.age * 0.02) * 0.05);
      const tl = p.get('tail'); if (tl) tl.rotation.z = Math.sin(v.age * 0.1) * 0.12;
    }
    const armL = p.get('armL'), armR = p.get('armR');
    if (armL && armR) {
      if (mtype === 'hollowed' || mtype === 'dunehusk' || mtype === 'tidewretch' || mtype === 'rimewalker' || mtype === 'hollowkin') { const up = aggressive ? 2.09 : 1.4; armL.rotation.x = up + sw * 0.1; armR.rotation.x = up - sw * 0.1; }
      else if ((mtype === 'rattlebone' || mtype === 'frostbone' || mtype === 'mossbone') && aggressive) { armR.rotation.x = 1.5; armL.rotation.x = 1.3; armL.rotation.y = 0.5; }
      else { armL.rotation.x = -sw * 0.9; armR.rotation.x = sw * 0.9; armL.rotation.y = 0; }
      if (v.swing > 0) armR.rotation.x = Math.sin(v.swing * Math.PI) * 1.6;
    }
    const head = p.get('head');
    if (head) { head.rotation.x = v.kind === 'player' ? v.pitch * 0.8 : look?.pitch ?? 0; if (v.kind !== 'player') head.rotation.y = look?.yaw ?? 0; }
    if (mtype === 'voidwyrm') {
      const flap = Math.sin(v.age * 0.12) * 0.55, wl = p.get('wingL'), wr = p.get('wingR');
      const perched = (v.flags & 0x10000) === 0 && v.snaps.length > 1 && Math.hypot(v.snaps[v.snaps.length - 1].x - v.snaps[0].x, v.snaps[v.snaps.length - 1].z - v.snaps[0].z) < 0.05;
      if (wl) wl.rotation.z = perched ? -0.9 : flap;
      if (wr) wr.rotation.z = perched ? 0.9 : -flap;
      for (let i = 0; i < 6; i++) { const t = p.get(`tail${i}`); if (t) t.rotation.y = Math.sin(v.age * 0.06 - i * 0.6) * 0.12 * i; }
      const jaw = p.get('jaw'); if (jaw) jaw.rotation.x = Math.max(0, Math.sin(v.age * 0.05)) * 0.25;
      if (v.flags & 0x10000) { v.obj.rotation.z = Math.sin(v.age * 0.4) * 0.05; }
    } else if (mtype === 'riftcore') {
      const f = p.get('frame'), c = p.get('core');
      if (f) { f.rotation.y = v.age * 0.08; f.rotation.x = v.age * 0.05; f.position.y = 1.3 + Math.sin(v.age * 0.1) * 0.25; }
      if (c) { c.rotation.y = -v.age * 0.12; c.rotation.z = v.age * 0.07; c.position.y = 1.3 + Math.sin(v.age * 0.1) * 0.25; }
    } else if (mtype === 'shellward') {
      const peek = this.shulkerPeek(v, 1 / 60);
      const lid = p.get('lid'); if (lid) lid.position.y = Math.max(0, -Math.sin((0.5 + peek) * Math.PI) + 1) * 0.5;
      const hd = p.get('head'); if (hd) hd.scale.setScalar(0.6 + peek * 0.4);
      this.attachShulker(v);
    }
  }

  private shulkerPeek(v: EntityView, dt: number): number {
    const want = ((v.flags >> 8) & 15) / 15, cur = v.peekS ?? want;
    v.peekS = Math.abs(want - cur) <= dt ? want : cur + Math.sign(want - cur) * dt;
    return v.peekS;
  }

  private attachShulker(v: EntityView): void {
    const att = (v.flags >> 12) & 7;
    const rot: [number, number][] = [[0, Math.PI / 2], [0, -Math.PI / 2], [Math.PI, 0], [0, 0], [-Math.PI / 2, 0], [Math.PI / 2, 0]];
    const [rx, rz] = rot[att] ?? [0, 0];
    v.obj.rotation.order = 'YXZ';
    v.obj.rotation.x = rx; v.obj.rotation.z = rz;
    v.obj.position.y += 0.5;
  }

  private glidePose(v: EntityView, dt: number): void {
    const t = v.glideT ?? 0, f1 = Math.min(1, (t * t) / 100);
    let roll = 0;
    const a = v.snaps[v.snaps.length - 1], b = v.snaps[v.snaps.length - 2];
    if (a && b) {
      const mx = a.x - b.x, mz = a.z - b.z, vx = -Math.sin(v.yaw), vz = -Math.cos(v.yaw), d0 = mx * mx + mz * mz;
      if (d0 > 1e-6) {
        const d2 = Math.max(-1, Math.min(1, (mx * vx + mz * vz) / Math.sqrt(d0)));
        roll = Math.sign(mx * vz - mz * vx) * Math.acos(d2);
        roll = Math.max(-1.2, Math.min(1.2, roll));
      }
    }
    v.glideRoll = (v.glideRoll ?? 0) + (roll - (v.glideRoll ?? 0)) * Math.min(1, dt * 8);
    const tilt = -f1 * (Math.PI / 2 - Math.max(-1.4, Math.min(1.4, v.pitch)));
    const q = GLIDE_Q.setFromAxisAngle(AXIS_Y, v.yaw).multiply(GLIDE_Q2.setFromAxisAngle(AXIS_X, tilt)).multiply(GLIDE_Q2.setFromAxisAngle(AXIS_Y, v.glideRoll * f1));
    v.obj.quaternion.copy(q);
    const fwd = Math.sin(-tilt) * 0.9;
    v.obj.position.x += Math.sin(v.yaw) * fwd; v.obj.position.z += Math.cos(v.yaw) * fwd;
    v.obj.position.y += (1 - Math.cos(tilt)) * 0.3;
  }

  private animateWings(v: EntityView, crouch: boolean): void {
    const [l, r] = v.wings!;
    let xr = 0.2617994, zr = -0.2617994, y = 0, yr = 0;
    if (v.flags & 131072) {
      let f4 = 1;
      const a = v.snaps[v.snaps.length - 1], b = v.snaps[v.snaps.length - 2];
      if (a && b) {
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z, len = Math.hypot(dx, dy, dz);
        if (dy < 0 && len > 1e-4) f4 = 1 - Math.pow(-dy / len, 1.5);
      }
      xr = f4 * 0.34906584 + (1 - f4) * 0.2617994;
      zr = f4 * (-Math.PI / 2) + (1 - f4) * -0.2617994;
    } else if (crouch) { xr = 0.6981317; zr = -Math.PI / 4; y = 3; yr = 0.08726646; }
    const k = v.rig ? 1 : -1;
    const base = v.rig ? 0 : 0.36;
    l.position.y = v.rig ? y : base - y / 16; r.position.y = l.position.y;
    l.rotation.set(xr * k, yr, zr); r.rotation.set(xr * k, -yr, -zr);
  }

  gliders(): { id: string; x: number; y: number; z: number }[] {
    const out: { id: string; x: number; y: number; z: number }[] = [];
    for (const v of this.views.values()) if (v.kind === 'player' && (v.flags & 131072) && !v.dying) out.push({ id: v.id, x: v.x, y: v.y, z: v.z });
    return out;
  }

  pick(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, filter: (v: EntityView) => boolean): { view: EntityView; dist: number } | null {
    let best: { view: EntityView; dist: number } | null = null;
    for (const v of this.views.values()) {
      if (!filter(v) || v.dying || v.cage) continue;
      if (v.kind === 'mob' && v.type === 19) {
        const h = rayPart(dragonParts(v.x, v.y, v.z, v.yaw), ox, oy, oz, dx, dy, dz, maxDist);
        if (h && (!best || h.dist < best.dist)) best = { view: v, dist: h.dist };
        continue;
      }
      const pad = v.kind === 'fireball' ? 0.45 : 0;
      const bb = v.box;
      const x0 = bb ? bb[0] : v.x - v.hw - pad, x1 = bb ? bb[3] : v.x + v.hw + pad, y0 = bb ? bb[1] : v.y - pad, y1 = bb ? bb[4] : v.y + v.h + pad, z0 = bb ? bb[2] : v.z - v.hw - pad, z1 = bb ? bb[5] : v.z + v.hw + pad;
      let tmin = 0, tmax = maxDist;
      const o = [ox, oy, oz], d = [dx, dy, dz], lo = [x0, y0, z0], hi = [x1, y1, z1];
      let ok = true;
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) { ok = false; break; } continue; }
        let t1 = (lo[a] - o[a]) / d[a], t2 = (hi[a] - o[a]) / d[a];
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        if (tmin > tmax) { ok = false; break; }
      }
      if (ok && (!best || tmin < best.dist)) best = { view: v, dist: tmin };
    }
    return best;
  }
}

function veilMask(t: string): number { return t === 'cloudhulk' ? 31 : t === 'blightking' ? WT_CHARGING | WT_ARMORED : 0; }

function boatWoodOf(type: number): number { return type >= 16 ? 8 : type & 7; }
function boatChest(type: number): boolean { return type >= 16 ? type === 17 : type >= 8; }
