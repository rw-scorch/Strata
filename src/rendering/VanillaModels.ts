import * as THREE from 'three';
import { triangleWave } from './mobAnim';
import type { MobType } from '../core/sim/mobs';

export type EntityTexKey = 'endermite' | 'zombie_villager' | 'pig' | 'sheep' | 'sheep_wool' | 'chicken' | 'zombie' | 'skeleton' | 'spider' | 'spider_eyes' | 'villager' | 'zombified_piglin' | 'ghast' | 'magmacube' | 'strider' | 'blaze' | 'wither_skeleton' | 'piglin' | 'piglin_brute' | 'hoglin' | 'zoglin' | 'shulker' | 'enderman' | 'enderman_eyes' | `player${number}` | 'cow_temperate' | 'horse_brown' | 'donkey' | 'mule' | 'wolf' | 'cat_tabby' | 'ocelot' | 'iron_golem' | 'snow_golem' | 'creeper' | 'slime' | 'witch' | 'husk' | 'stray' | 'stray_overlay' | 'drowned' | 'drowned_outer_layer' | 'bogged' | 'bogged_overlay' | 'cave_spider' | 'silverfish' | 'phantom' | 'phantom_eyes' | 'cod' | 'salmon' | 'tropical_a' | 'tropical_b' | 'pufferfish' | 'squid' | 'glow_squid' | 'dolphin' | 'turtle' | 'axolotl_lucy' | 'axolotl_wild' | 'axolotl_gold' | 'axolotl_cyan' | 'axolotl_blue' | 'frog_temperate' | 'frog_warm' | 'frog_cold' | 'tadpole' | 'guardian' | 'guardian_elder' | 'nautilus' | 'zombie_nautilus' | 'fox' | 'bee' | 'panda' | 'parrot_red_blue' | 'goat' | 'polarbear' | 'llama_creamy' | 'wandering_trader' | 'armadillo' | 'camel' | 'sniffer' | 'allay' | 'pillager' | 'vindicator' | 'evoker' | 'vex' | 'vex_charging' | 'ravager' | 'warden' | 'warden_glow' | 'copper_golem' | 'copper_golem_eyes' | 'creaking' | 'creaking_eyes' | 'happy_ghast' | 'happy_ghast_baby' | 'wither' | 'wither_armor' | 'wither_invulnerable' | 'frostbite' | 'frostbite_outer_layer' | `harness_${string}`;
export type Rig = 'humanoid' | 'quadruped' | 'chicken' | 'spider' | 'villager' | 'ghast' | 'magma' | 'strider' | 'blaze' | 'shulker' | 'equine' | 'wolf' | 'cat' | 'golem' | 'snowman' | 'silverfish' | 'phantom' | 'tide' | 'wild' | 'illager' | 'echo' | 'veil';
type V3 = [number, number, number];

export interface VCube { o: V3; s: V3; uv: [number, number]; inf?: number; mirror?: boolean; layer?: 'overlay' | 'emissive'; }
export interface VPart { n: string; pivot: V3; rot?: V3; cubes: VCube[]; parent?: string; }
export interface VanillaSpec { key: string; main: EntityTexKey; overlay?: EntityTexKey; texW?: number; texH: number; height: number; modelH: number; rig: Rig; parts: VPart[]; }

const HALF_PI = Math.PI / 2;

export const WIND_CHARGE_SPEC: VanillaSpec = { key: 'wind_charge', main: 'magmacube', texW: 64, texH: 32, height: 1, modelH: 16, rig: 'magma', parts: [
  { n: 'wind', pivot: [0, 0, 0], rot: [0, -Math.PI / 4, 0], cubes: [{ o: [-4, -1, -4], s: [8, 2, 8], uv: [15, 20] }, { o: [-3, -2, -3], s: [6, 4, 6], uv: [0, 9] }] },
  { n: 'core', pivot: [0, 0, 0], cubes: [{ o: [-2, -2, -2], s: [4, 4, 4], uv: [0, 0] }] },
] };

export const THROWN_ITEM = { size: 0.5, lift: 0.125 };

function slimPlayer(): VPart[] {
  const parts = humanoid('player');
  const ra = parts.find((p) => p.n === 'right_arm')!, la = parts.find((p) => p.n === 'left_arm')!;
  ra.pivot = [-5, 2.5, 0];
  la.pivot = [5, 2.5, 0];
  ra.cubes = [{ o: [-2, -2, -2], s: [3, 12, 4], uv: [40, 16] }, { o: [-2, -2, -2], s: [3, 12, 4], uv: [40, 32], inf: 0.25 }];
  la.cubes = [{ o: [-1, -2, -2], s: [3, 12, 4], uv: [32, 48] }, { o: [-1, -2, -2], s: [3, 12, 4], uv: [48, 48], inf: 0.25 }];
  return parts;
}

export const MAGMA_OLD: VanillaSpec = {
  key: 'emberslime_old', main: 'magmacube', texH: 32, height: 0.52, modelH: 8, rig: 'magma',
  parts: [
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ n: `cube${i}`, pivot: [0, 0, 0] as V3, cubes: [{ o: [-4, 16 + i, -4] as V3, s: [8, 1, 8] as V3, uv: (i === 2 ? [24, 10] : i === 3 ? [24, 19] : [0, i]) as [number, number] }] })),
    { n: 'inside', pivot: [0, 0, 0], cubes: [{ o: [-2, 18, -2], s: [4, 4, 4], uv: [0, 16] }] },
  ],
};

export function playerSpec(slim: boolean): VanillaSpec {
  return { key: slim ? 'player_slim' : 'player', main: 'player0', texH: 64, height: 1.8, modelH: 32, rig: 'humanoid', parts: slim ? slimPlayer() : humanoid('player') };
}

export const PLAYER_ARM_CUBES_SLIM: VCube[] = [{ o: [-2, -2, -2], s: [3, 12, 4], uv: [40, 16] }, { o: [-2, -2, -2], s: [3, 12, 4], uv: [40, 32], inf: 0.25 }];

function humanoid(kind: 'player' | 'zombie' | 'skeleton'): VPart[] {
  const thin = kind === 'skeleton';
  const split = kind === 'player';
  const armBox: VCube = thin ? { o: [-1, -2, -1], s: [2, 12, 2], uv: [40, 16] } : { o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16] };
  const armBoxL: VCube = thin ? { o: [-1, -2, -1], s: [2, 12, 2], uv: [40, 16], mirror: true } : split ? { o: [-1, -2, -2], s: [4, 12, 4], uv: [32, 48] } : { o: [-1, -2, -2], s: [4, 12, 4], uv: [40, 16], mirror: true };
  const leg: VCube = thin ? { o: [-1, 0, -1], s: [2, 12, 2], uv: [0, 16] } : { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] };
  const legL: VCube = split ? { ...leg, uv: [16, 48] } : { ...leg, mirror: true };
  const parts: VPart[] = [
    { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }, ...(thin ? [] : [{ o: [-4, -8, -4] as V3, s: [8, 8, 8] as V3, uv: [32, 0] as [number, number], inf: 0.5 }])] },
    { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }] },
    { n: 'right_arm', pivot: [-5, 2, 0], cubes: [armBox] },
    { n: 'left_arm', pivot: [5, 2, 0], cubes: [armBoxL] },
    { n: 'right_leg', pivot: [thin ? -2 : -1.9, 12, 0], cubes: [leg] },
    { n: 'left_leg', pivot: [thin ? 2 : 1.9, 12, 0], cubes: [legL] },
  ];
  if (split) {
    const add = (n: string, c: VCube) => parts.find((p) => p.n === n)!.cubes.push({ ...c, inf: 0.25 });
    add('body', { o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 32] });
    add('right_arm', { o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 32] });
    add('left_arm', { o: [-1, -2, -2], s: [4, 12, 4], uv: [48, 48] });
    add('right_leg', { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 32] });
    add('left_leg', { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 48] });
  }
  return parts;
}

function piglinParts(): VPart[] {
  const parts = humanoid('player');
  const head = parts.find((p) => p.n === 'head')!;
  head.cubes = [
    { o: [-5, -8, -4], s: [10, 8, 8], uv: [0, 0] },
    { o: [-2, -4, -5], s: [4, 4, 1], uv: [31, 1] },
    { o: [2, -2, -5], s: [1, 2, 1], uv: [2, 4] },
    { o: [-3, -2, -5], s: [1, 2, 1], uv: [2, 0] },
  ];
  parts.push({ n: 'left_ear', parent: 'head', pivot: [4.5, -6, 0], rot: [0, 0, -0.5235988], cubes: [{ o: [0, 0, -2], s: [1, 5, 4], uv: [51, 6] }] });
  parts.push({ n: 'right_ear', parent: 'head', pivot: [-4.5, -6, 0], rot: [0, 0, 0.5235988], cubes: [{ o: [-1, 0, -2], s: [1, 5, 4], uv: [39, 6] }] });
  return parts;
}

function legs(h: number, cube: VCube, front: number, hind: number, extra: VCube[] = []): VPart[] {
  const y = 24 - h;
  return ([['right_hind_leg', -3, hind], ['left_hind_leg', 3, hind], ['right_front_leg', -3, front], ['left_front_leg', 3, front]] as const)
    .map(([n, x, z]) => ({ n, pivot: [x, y, z] as V3, cubes: [cube, ...extra] }));
}

function legs4(y: number, cube: VCube, x: number, front: number, hind: number, mirrorLeft = true): VPart[] {
  return ([['right_hind_leg', -x, hind, false], ['left_hind_leg', x, hind, true], ['right_front_leg', -x, front, false], ['left_front_leg', x, front, true]] as const)
    .map(([n, px, z, l]) => ({ n, pivot: [px, y, z] as V3, cubes: [{ ...cube, ...(l && mirrorLeft ? { mirror: true } : {}) }] }));
}

function cowParts(warm: boolean): VPart[] {
  const horns: VCube[] = warm
    ? [{ o: [-8, -3, -4], s: [4, 2, 2], uv: [27, 0] }, { o: [-8, -5, -4], s: [2, 2, 2], uv: [39, 0] }, { o: [4, -3, -4], s: [4, 2, 2], uv: [27, 0], mirror: true }, { o: [6, -5, -4], s: [2, 2, 2], uv: [39, 0], mirror: true }]
    : [{ o: [-5, -5, -4], s: [1, 3, 1], uv: [22, 0] }, { o: [4, -5, -4], s: [1, 3, 1], uv: [22, 0] }];
  return [
    { n: 'head', pivot: [0, 4, -8], cubes: [{ o: [-4, -4, -6], s: [8, 8, 6], uv: [0, 0] }, { o: [-3, 1, -7], s: [6, 3, 1], uv: [1, 33] }, ...horns] },
    { n: 'body', pivot: [0, 5, 2], rot: [HALF_PI, 0, 0], cubes: [{ o: [-6, -10, -7], s: [12, 18, 10], uv: [18, 4] }, { o: [-2, 2, -8], s: [4, 6, 1], uv: [52, 0] }] },
    ...legs4(12, { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }, 4, -6, 7),
  ];
}

function horseParts(donkey: boolean): VPart[] {
  const ears: VPart[] = donkey
    ? [{ n: 'left_ear', parent: 'head', pivot: [1.25, -10, 4], rot: [0.2617994, 0, 0.2617994], cubes: [{ o: [-1, -7, 0], s: [2, 7, 1], uv: [0, 12] }] },
       { n: 'right_ear', parent: 'head', pivot: [-1.25, -10, 4], rot: [0.2617994, 0, -0.2617994], cubes: [{ o: [-1, -7, 0], s: [2, 7, 1], uv: [0, 12] }] }]
    : [{ n: 'left_ear', parent: 'head', pivot: [0, 0, 0], cubes: [{ o: [0.55, -13, 4], s: [2, 3, 1], uv: [19, 16] }] },
       { n: 'right_ear', parent: 'head', pivot: [0, 0, 0], cubes: [{ o: [-2.55, -13, 4], s: [2, 3, 1], uv: [19, 16] }] }];
  return [
    { n: 'body', pivot: [0, 11, 5], cubes: [{ o: [-5, -8, -17], s: [10, 10, 22], uv: [0, 32], inf: 0.05 }] },
    { n: 'head', pivot: [0, 4, -12], rot: [0.5235988, 0, 0], cubes: [{ o: [-2.05, -6, -2], s: [4, 12, 7], uv: [0, 35] }] },
    { n: 'skull', parent: 'head', pivot: [0, 0, 0], cubes: [{ o: [-3, -11, -2], s: [6, 5, 7], uv: [0, 13] }, { o: [-2, -11, -7], s: [4, 5, 5], uv: [0, 25] }] },
    { n: 'mane', parent: 'head', pivot: [0, 0, 0], cubes: [{ o: [-1, -11, 5.01], s: [2, 16, 2], uv: [56, 36] }] },
    ...ears,
    { n: 'tail', pivot: [0, 4, 11], rot: [0.5235988, 0, 0], cubes: [{ o: [-1.5, 0, 0], s: [3, 14, 4], uv: [42, 36] }] },
    { n: 'right_hind_leg', pivot: [-4, 14, 7], cubes: [{ o: [-1, -1.01, -1], s: [4, 11, 4], uv: [48, 21], mirror: true }] },
    { n: 'left_hind_leg', pivot: [4, 14, 7], cubes: [{ o: [-3, -1.01, -1], s: [4, 11, 4], uv: [48, 21] }] },
    { n: 'right_front_leg', pivot: [-4, 14, -10], cubes: [{ o: [-1, -1.01, -1.9], s: [4, 11, 4], uv: [48, 21], mirror: true }] },
    { n: 'left_front_leg', pivot: [4, 14, -10], cubes: [{ o: [-3, -1.01, -1.9], s: [4, 11, 4], uv: [48, 21] }] },
  ];
}

function wolfParts(): VPart[] {
  const leg: VCube = { o: [0, 0, -1], s: [2, 8, 2], uv: [0, 18] };
  return [
    { n: 'head', pivot: [-1, 13.5, -7], cubes: [{ o: [-2, -3, -2], s: [6, 6, 4], uv: [0, 0] }, { o: [-2, -5, 0], s: [2, 2, 1], uv: [16, 14] }, { o: [2, -5, 0], s: [2, 2, 1], uv: [16, 14] }, { o: [-0.5, -0.001, -5], s: [3, 3, 4], uv: [0, 10] }] },
    { n: 'body', pivot: [0, 14, 2], rot: [HALF_PI, 0, 0], cubes: [{ o: [-3, -2, -3], s: [6, 9, 6], uv: [18, 14] }] },
    { n: 'upper_body', pivot: [-1, 14, -3], rot: [HALF_PI, 0, 0], cubes: [{ o: [-3, -3, -3], s: [8, 6, 7], uv: [21, 0] }] },
    { n: 'right_hind_leg', pivot: [-2.5, 16, 7], cubes: [leg] },
    { n: 'left_hind_leg', pivot: [0.5, 16, 7], cubes: [leg] },
    { n: 'right_front_leg', pivot: [-2.5, 16, -4], cubes: [leg] },
    { n: 'left_front_leg', pivot: [0.5, 16, -4], cubes: [leg] },
    { n: 'tail', pivot: [-1, 12, 8], rot: [0.62831855, 0, 0], cubes: [{ o: [0, 0, -1], s: [2, 8, 2], uv: [9, 18] }] },
  ];
}

function catParts(): VPart[] {
  return [
    { n: 'head', pivot: [0, 15, -9], cubes: [{ o: [-2.5, -2, -3], s: [5, 4, 5], uv: [0, 0] }, { o: [-1.5, -0.02, -4], s: [3, 2, 2], uv: [0, 24] }, { o: [-2, -3, 0], s: [1, 1, 2], uv: [0, 10] }, { o: [1, -3, 0], s: [1, 1, 2], uv: [6, 10] }] },
    { n: 'body', pivot: [0, 12, -10], rot: [HALF_PI, 0, 0], cubes: [{ o: [-2, 3, -8], s: [4, 16, 6], uv: [20, 0] }] },
    { n: 'tail', pivot: [0, 15, 8], rot: [0.9, 0, 0], cubes: [{ o: [-0.5, 0, 0], s: [1, 8, 1], uv: [0, 15] }] },
    { n: 'tail2', pivot: [0, 20, 14], rot: [1.7278761, 0, 0], cubes: [{ o: [-0.5, 0, 0], s: [1, 8, 1], uv: [4, 15] }] },
    { n: 'right_hind_leg', pivot: [-1.1, 18, 5], cubes: [{ o: [-1, 0, 1], s: [2, 6, 2], uv: [8, 13] }] },
    { n: 'left_hind_leg', pivot: [1.1, 18, 5], cubes: [{ o: [-1, 0, 1], s: [2, 6, 2], uv: [8, 13] }] },
    { n: 'right_front_leg', pivot: [-1.2, 14.1, -5], cubes: [{ o: [-1, 0, 0], s: [2, 10, 2], uv: [40, 0] }] },
    { n: 'left_front_leg', pivot: [1.2, 14.1, -5], cubes: [{ o: [-1, 0, 0], s: [2, 10, 2], uv: [40, 0] }] },
  ];
}

const SPIDER_LEGS: [string, number, number, number][] = [
  ['hind', 2, Math.PI / 4, Math.PI / 4], ['middle_hind', 1, 0.58119464, 0.3926991],
  ['middle_front', 0, 0.58119464, -0.3926991], ['front', -1, Math.PI / 4, -Math.PI / 4],
];

export const VANILLA: Partial<Record<MobType | 'player', VanillaSpec>> = {
  mudsnout: {
    key: 'mudsnout', main: 'pig', texH: 64, height: 0.9, modelH: 16, rig: 'quadruped',
    parts: [
      { n: 'head', pivot: [0, 12, -6], cubes: [{ o: [-4, -4, -8], s: [8, 8, 8], uv: [0, 0] }, { o: [-2, 0, -9], s: [4, 3, 1], uv: [16, 16] }] },
      { n: 'body', pivot: [0, 11, 2], rot: [HALF_PI, 0, 0], cubes: [{ o: [-5, -10, -7], s: [10, 16, 8], uv: [28, 8] }] },
      ...legs(6, { o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }, -5, 7),
    ],
  },
  woolhorn: {
    key: 'woolhorn', main: 'sheep', overlay: 'sheep_wool', texH: 32, height: 1.3, modelH: 22, rig: 'quadruped',
    parts: [
      { n: 'head', pivot: [0, 6, -8], cubes: [{ o: [-3, -4, -6], s: [6, 6, 8], uv: [0, 0] }, { o: [-3, -4, -4], s: [6, 6, 6], uv: [0, 0], inf: 0.6, layer: 'overlay' }] },
      { n: 'body', pivot: [0, 5, 2], rot: [HALF_PI, 0, 0], cubes: [{ o: [-4, -10, -7], s: [8, 16, 6], uv: [28, 8] }, { o: [-4, -10, -7], s: [8, 16, 6], uv: [28, 8], inf: 1.75, layer: 'overlay' }] },
      ...legs(12, { o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 16] }, -5, 7, [{ o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16], inf: 0.5, layer: 'overlay' }]),
    ],
  },
  fernhen: {
    key: 'fernhen', main: 'chicken', texH: 32, height: 0.7, modelH: 15, rig: 'chicken',
    parts: [
      { n: 'head', pivot: [0, 15, -4], cubes: [{ o: [-2, -6, -2], s: [4, 6, 3], uv: [0, 0] }, { o: [-2, -4, -4], s: [4, 2, 2], uv: [14, 0] }, { o: [-1, -2, -3], s: [2, 2, 2], uv: [14, 4] }] },
      { n: 'body', pivot: [0, 16, 0], rot: [HALF_PI, 0, 0], cubes: [{ o: [-3, -4, -3], s: [6, 8, 6], uv: [0, 9] }] },
      { n: 'right_leg', pivot: [-2, 19, 1], cubes: [{ o: [-1, 0, -3], s: [3, 5, 3], uv: [26, 0] }] },
      { n: 'left_leg', pivot: [1, 19, 1], cubes: [{ o: [-1, 0, -3], s: [3, 5, 3], uv: [26, 0] }] },
      { n: 'right_wing', pivot: [-4, 13, 0], cubes: [{ o: [0, 0, -3], s: [1, 4, 6], uv: [24, 13] }] },
      { n: 'left_wing', pivot: [4, 13, 0], cubes: [{ o: [-1, 0, -3], s: [1, 4, 6], uv: [24, 13] }] },
    ],
  },
  voidstalker: {
    key: 'voidstalker', main: 'enderman', overlay: 'enderman_eyes', texH: 32, height: 2.9, modelH: 46, rig: 'humanoid',
    parts: [
      { n: 'head', pivot: [0, -14, 0], cubes: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }, { o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0], inf: 0.02, layer: 'emissive' }] },
      { n: 'jaw', pivot: [0, -14, 0], cubes: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 16], inf: -0.5 }] },
      { n: 'body', pivot: [0, -15, 0], cubes: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [32, 16] }] },
      { n: 'right_arm', pivot: [-5, -13, 0], cubes: [{ o: [-1, -2, -1], s: [2, 30, 2], uv: [56, 0] }] },
      { n: 'left_arm', pivot: [5, -13, 0], cubes: [{ o: [-1, -2, -1], s: [2, 30, 2], uv: [56, 0], mirror: true }] },
      { n: 'right_leg', pivot: [-2, -6, 0], cubes: [{ o: [-1, 0, -1], s: [2, 30, 2], uv: [56, 0] }] },
      { n: 'left_leg', pivot: [2, -6, 0], cubes: [{ o: [-1, 0, -1], s: [2, 30, 2], uv: [56, 0], mirror: true }] },
    ],
  },
  hollowed: { key: 'hollowed', main: 'zombie', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: humanoid('zombie') },
  rattlebone: { key: 'rattlebone', main: 'skeleton', texH: 32, height: 1.95, modelH: 32, rig: 'humanoid', parts: humanoid('skeleton') },
  duskweaver: {
    key: 'duskweaver', main: 'spider', overlay: 'spider_eyes', texH: 32, height: 0.9, modelH: 13, rig: 'spider',
    parts: [
      { n: 'head', pivot: [0, 15, -3], cubes: [{ o: [-4, -4, -8], s: [8, 8, 8], uv: [32, 4] }, { o: [-4, -4, -8], s: [8, 8, 8], uv: [32, 4], inf: 0.02, layer: 'emissive' }] },
      { n: 'neck', pivot: [0, 15, 0], cubes: [{ o: [-3, -3, -3], s: [6, 6, 6], uv: [0, 0] }] },
      { n: 'abdomen', pivot: [0, 15, 9], cubes: [{ o: [-5, -4, -6], s: [10, 8, 12], uv: [0, 12] }] },
      ...SPIDER_LEGS.flatMap(([n, z, zr, yr]) => [
        { n: `right_${n}_leg`, pivot: [-4, 15, z] as V3, rot: [0, yr, -zr] as V3, cubes: [{ o: [-15, -1, -1] as V3, s: [16, 2, 2] as V3, uv: [18, 0] as [number, number] }] },
        { n: `left_${n}_leg`, pivot: [4, 15, z] as V3, rot: [0, -yr, zr] as V3, cubes: [{ o: [-1, -1, -1] as V3, s: [16, 2, 2] as V3, uv: [18, 0] as [number, number] }] },
      ]),
    ],
  },
  hollowkin: {
    key: 'hollowkin', main: 'zombie_villager', texH: 64, height: 1.95, modelH: 34, rig: 'humanoid',
    parts: [
      { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [0, 0] }, { o: [-4, -10, -4], s: [8, 10, 8], uv: [32, 0], inf: 0.51 }] },
      { n: 'nose', pivot: [0, -2, 0], parent: 'head', cubes: [{ o: [-1, -1, -6], s: [2, 4, 2], uv: [24, 0] }] },
      { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-4, 0, -3], s: [8, 12, 6], uv: [16, 20] }, { o: [-4, 0, -3], s: [8, 20, 6], uv: [0, 38], inf: 0.05 }] },
      { n: 'right_arm', pivot: [-5, 2, 0], cubes: [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [44, 22] }] },
      { n: 'left_arm', pivot: [5, 2, 0], cubes: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [44, 22], mirror: true }] },
      { n: 'right_leg', pivot: [-2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22] }] },
      { n: 'left_leg', pivot: [2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22], mirror: true }] },
    ],
  },
  villager: {
    key: 'villager', main: 'villager', texH: 64, height: 1.95, modelH: 34, rig: 'villager',
    parts: [
      { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [0, 0] }, { o: [-4, -10, -4], s: [8, 10, 8], uv: [32, 0], inf: 0.51 }] },
      { n: 'hat_rim', pivot: [0, 0, 0], rot: [-HALF_PI, 0, 0], parent: 'head', cubes: [{ o: [-8, -8, -6], s: [16, 16, 1], uv: [30, 47] }] },
      { n: 'nose', pivot: [0, -2, 0], parent: 'head', cubes: [{ o: [-1, -1, -6], s: [2, 4, 2], uv: [24, 0] }] },
      { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-4, 0, -3], s: [8, 12, 6], uv: [16, 20] }, { o: [-4, 0, -3], s: [8, 20, 6], uv: [0, 38], inf: 0.05 }] },
      { n: 'arms', pivot: [0, 3, -1], rot: [-0.75, 0, 0], cubes: [{ o: [-8, -2, -2], s: [4, 8, 4], uv: [44, 22] }, { o: [4, -2, -2], s: [4, 8, 4], uv: [44, 22], mirror: true }, { o: [-4, 2, -2], s: [8, 4, 4], uv: [40, 38] }] },
      { n: 'right_leg', pivot: [-2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22] }] },
      { n: 'left_leg', pivot: [2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22], mirror: true }] },
    ],
  },
  player: { key: 'player', main: 'player0', texH: 64, height: 1.8, modelH: 32, rig: 'humanoid', parts: humanoid('player') },
  cinderhusk: { key: 'cinderhusk', main: 'zombified_piglin', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: piglinParts() },
  wailer: {
    key: 'wailer', main: 'ghast', texH: 32, height: 4, modelH: 16, rig: 'ghast',
    parts: [
      { n: 'body', pivot: [0, 16, 0], cubes: [{ o: [-8, -8, -8], s: [16, 16, 16], uv: [0, 0] }] },
      ...[9, 13, 11, 10, 14, 8, 12, 9, 11].map((len, i) => ({ n: `tentacle${i}`, pivot: [((i % 3) - (Math.floor(i / 3) % 2) * 0.5 + 0.25 - 1) * 5, 23, (Math.floor(i / 3) - 1) * 5] as V3, cubes: [{ o: [-1, 0, -1] as V3, s: [2, len, 2] as V3, uv: [0, 0] as [number, number] }] })),
    ],
  },
  emberslime: {
    key: 'emberslime', main: 'magmacube', texH: 64, height: 0.52, modelH: 8, rig: 'magma',
    parts: [
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ n: `cube${i}`, pivot: [0, 0, 0] as V3, cubes: [{ o: [-4, 16 + i, -4] as V3, s: [8, 1, 8] as V3, uv: (i < 4 ? [0, i * 9] : [32, (i - 4) * 9]) as [number, number] }] })),
      { n: 'inside', pivot: [0, 0, 0], cubes: [{ o: [-2, 18, -2], s: [4, 4, 4], uv: [24, 40] }] },
    ],
  },
  piglin: { key: 'piglin', main: 'piglin', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: piglinParts() },
  piglin_brute: { key: 'piglin_brute', main: 'piglin_brute', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: piglinParts() },
  hoglin: {
    key: 'hoglin', main: 'hoglin', texW: 128, texH: 64, height: 1.4, modelH: 22.4, rig: 'quadruped',
    parts: [
      { n: 'body', pivot: [0, 7, 0], cubes: [{ o: [-8, -7, -13], s: [16, 14, 26], uv: [1, 1] }] },
      { n: 'mane', parent: 'body', pivot: [0, -14, -5], cubes: [{ o: [0, 0, -9], s: [0, 10, 19], uv: [90, 33], inf: 0.001 }] },
      { n: 'head', pivot: [0, 2, -12], rot: [0.87266463, 0, 0], cubes: [{ o: [-7, -3, -19], s: [14, 6, 19], uv: [61, 1] }] },
      { n: 'right_ear', parent: 'head', pivot: [-6, -2, -3], rot: [0, 0, -0.6981317], cubes: [{ o: [-6, -1, -2], s: [6, 1, 4], uv: [1, 1] }] },
      { n: 'left_ear', parent: 'head', pivot: [6, -2, -3], rot: [0, 0, 0.6981317], cubes: [{ o: [0, -1, -2], s: [6, 1, 4], uv: [1, 6] }] },
      { n: 'right_horn', parent: 'head', pivot: [-7, 2, -12], cubes: [{ o: [-1, -11, -1], s: [2, 11, 2], uv: [10, 13] }] },
      { n: 'left_horn', parent: 'head', pivot: [7, 2, -12], cubes: [{ o: [-1, -11, -1], s: [2, 11, 2], uv: [1, 13] }] },
      { n: 'right_front_leg', pivot: [-4, 10, -8.5], cubes: [{ o: [-3, 0, -3], s: [6, 14, 6], uv: [66, 42] }] },
      { n: 'left_front_leg', pivot: [4, 10, -8.5], cubes: [{ o: [-3, 0, -3], s: [6, 14, 6], uv: [41, 42] }] },
      { n: 'right_hind_leg', pivot: [-5, 13, 10], cubes: [{ o: [-2.5, 0, -2.5], s: [5, 11, 5], uv: [21, 45] }] },
      { n: 'left_hind_leg', pivot: [5, 13, 10], cubes: [{ o: [-2.5, 0, -2.5], s: [5, 11, 5], uv: [0, 45] }] },
    ],
  },
  zoglin: undefined,
  shellward: {
    key: 'shellward', main: 'shulker', texH: 64, height: 1, modelH: 16, rig: 'shulker',
    parts: [
      { n: 'base', pivot: [0, 24, 0], cubes: [{ o: [-8, -8, -8], s: [16, 8, 16], uv: [0, 28] }] },
      { n: 'lid', pivot: [0, 24, 0], cubes: [{ o: [-8, -16, -8], s: [16, 12, 16], uv: [0, 0] }] },
      { n: 'head', pivot: [0, 12, 0], cubes: [{ o: [-3, 0, -3], s: [6, 6, 6], uv: [0, 52] }] },
    ],
  },
  witherbone: { key: 'witherbone', main: 'wither_skeleton', texH: 32, height: 2.4, modelH: 32, rig: 'humanoid', parts: humanoid('skeleton') },
  flarewisp: {
    key: 'flarewisp', main: 'blaze', texH: 32, height: 1.8, modelH: 28.8, rig: 'blaze',
    parts: [
      { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }] },
      ...Array.from({ length: 12 }, (_, i) => ({ n: `rod${i}`, pivot: [0, 0, 0] as V3, cubes: [{ o: [0, 0, 0] as V3, s: [2, 8, 2] as V3, uv: [0, 16] as [number, number] }] })),
    ],
  },
  lavastrider: {
    key: 'lavastrider', main: 'strider', texH: 128, height: 1.7, modelH: 29, rig: 'strider',
    parts: [
      { n: 'right_leg', pivot: [-4, 8, 0], cubes: [{ o: [-2, 0, -2], s: [4, 16, 4], uv: [0, 32] }] },
      { n: 'left_leg', pivot: [4, 8, 0], cubes: [{ o: [-2, 0, -2], s: [4, 16, 4], uv: [0, 55] }] },
      { n: 'body', pivot: [0, 1, 0], cubes: [{ o: [-8, -6, -8], s: [16, 14, 16], uv: [0, 0] }] },
      { n: 'right_bottom_bristle', parent: 'body', pivot: [-8, 4, -8], rot: [0, 0, -1.2217305], cubes: [{ o: [-12, 0, 0], s: [12, 0, 16], uv: [16, 65] }] },
      { n: 'right_middle_bristle', parent: 'body', pivot: [-8, -1, -8], rot: [0, 0, -1.134464], cubes: [{ o: [-12, 0, 0], s: [12, 0, 16], uv: [16, 49] }] },
      { n: 'right_top_bristle', parent: 'body', pivot: [-8, -5, -8], rot: [0, 0, -0.87266463], cubes: [{ o: [-12, 0, 0], s: [12, 0, 16], uv: [16, 33] }] },
      { n: 'left_top_bristle', parent: 'body', pivot: [8, -6, -8], rot: [0, 0, 0.87266463], cubes: [{ o: [0, 0, 0], s: [12, 0, 16], uv: [16, 33], mirror: true }] },
      { n: 'left_middle_bristle', parent: 'body', pivot: [8, -2, -8], rot: [0, 0, 1.134464], cubes: [{ o: [0, 0, 0], s: [12, 0, 16], uv: [16, 49], mirror: true }] },
      { n: 'left_bottom_bristle', parent: 'body', pivot: [8, 3, -8], rot: [0, 0, 1.2217305], cubes: [{ o: [0, 0, 0], s: [12, 0, 16], uv: [16, 65], mirror: true }] },
    ],
  },
};

Object.assign(VANILLA, {
  loamhide: { key: 'loamhide', main: 'cow_temperate', texH: 64, height: 1.5, modelH: 24, rig: 'quadruped', parts: cowParts(false) },
  loamhide_warm: { key: 'loamhide_warm', main: 'cow_temperate', texH: 64, height: 1.5, modelH: 24, rig: 'quadruped', parts: cowParts(true) },
  sporehide: { key: 'sporehide', main: 'cow_temperate', texH: 64, height: 1.5, modelH: 24, rig: 'quadruped', parts: cowParts(false) },
  windmane: { key: 'windmane', main: 'horse_brown', texH: 64, height: 2.15, modelH: 31.3, rig: 'equine', parts: horseParts(false) },
  longear: { key: 'longear', main: 'donkey', texH: 64, height: 1.7, modelH: 31.3, rig: 'equine', parts: horseParts(true) },
  packtrot: { key: 'packtrot', main: 'mule', texH: 64, height: 1.8, modelH: 31.3, rig: 'equine', parts: horseParts(true) },
  greyfang: { key: 'greyfang', main: 'wolf', texH: 32, height: 0.97, modelH: 15.5, rig: 'wolf', parts: wolfParts() },
  hearthpaw: { key: 'hearthpaw', main: 'cat_tabby', texH: 32, height: 0.6, modelH: 12, rig: 'cat', parts: catParts() },
  junglepaw: { key: 'junglepaw', main: 'ocelot', texH: 32, height: 0.72, modelH: 12, rig: 'cat', parts: catParts() },
  ironward: {
    key: 'ironward', main: 'iron_golem', texW: 128, texH: 128, height: 2.69, modelH: 43, rig: 'golem',
    parts: [
      { n: 'head', pivot: [0, -7, -2], cubes: [{ o: [-4, -12, -5.5], s: [8, 10, 8], uv: [0, 0] }, { o: [-1, -5, -7.5], s: [2, 4, 2], uv: [24, 0] }] },
      { n: 'body', pivot: [0, -7, 0], cubes: [{ o: [-9, -2, -6], s: [18, 12, 11], uv: [0, 40] }, { o: [-4.5, 10, -3], s: [9, 5, 6], uv: [0, 70], inf: 0.5 }] },
      { n: 'right_arm', pivot: [0, -7, 0], cubes: [{ o: [-13, -2.5, -3], s: [4, 30, 6], uv: [60, 21] }] },
      { n: 'left_arm', pivot: [0, -7, 0], cubes: [{ o: [9, -2.5, -3], s: [4, 30, 6], uv: [60, 58] }] },
      { n: 'right_leg', pivot: [-4, 11, 0], cubes: [{ o: [-3.5, -3, -3], s: [6, 16, 5], uv: [37, 0] }] },
      { n: 'left_leg', pivot: [5, 11, 0], cubes: [{ o: [-3.5, -3, -3], s: [6, 16, 5], uv: [60, 0], mirror: true }] },
    ],
  },
  frostward: {
    key: 'frostward', main: 'snow_golem', texH: 64, height: 1.75, modelH: 28, rig: 'snowman',
    parts: [
      { n: 'head', pivot: [0, 4, 0], cubes: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0], inf: -0.5 }] },
      { n: 'left_arm', pivot: [5, 6, 1], rot: [0, 0, -1], cubes: [{ o: [-1, 0, -1], s: [12, 2, 2], uv: [32, 0], inf: -0.5 }] },
      { n: 'right_arm', pivot: [-5, 6, -1], rot: [0, Math.PI, 1], cubes: [{ o: [-1, 0, -1], s: [12, 2, 2], uv: [32, 0], inf: -0.5 }] },
      { n: 'upper_body', pivot: [0, 13, 0], cubes: [{ o: [-5, -10, -5], s: [10, 10, 10], uv: [0, 16], inf: -0.5 }] },
      { n: 'lower_body', pivot: [0, 24, 0], cubes: [{ o: [-6, -12, -6], s: [12, 12, 12], uv: [0, 36], inf: -0.5 }] },
    ],
  },
} as Record<string, VanillaSpec>);

function layered(parts: VPart[], inf: number): VPart[] {
  return parts.map((p) => ({ ...p, cubes: [...p.cubes, ...p.cubes.filter((c) => !c.layer).map((c) => ({ ...c, inf: (c.inf ?? 0) + inf, layer: 'overlay' as const }))] }));
}

function endermiteParts(): VPart[] {
  const sz: V3[] = [[4, 3, 2], [6, 4, 5], [3, 3, 1], [1, 2, 1]];
  const uv: [number, number][] = [[0, 0], [0, 5], [0, 14], [0, 18]];
  let f = -3.5;
  return sz.map((s, i) => {
    const part = { n: `segment${i}`, pivot: [0, 24 - s[1], f] as V3, cubes: [{ o: [-s[0] / 2, 0, -s[2] / 2] as V3, s, uv: uv[i] }] };
    if (i < 3) f += (s[2] + sz[i + 1][2]) * 0.5;
    return part;
  });
}

function silverfishParts(): VPart[] {
  const sz: V3[] = [[3, 2, 2], [4, 3, 2], [6, 4, 3], [3, 3, 3], [2, 2, 3], [2, 1, 2], [1, 1, 2]];
  const uv: [number, number][] = [[0, 0], [0, 4], [0, 9], [0, 16], [0, 22], [11, 0], [13, 4]];
  const zs: number[] = [];
  let f = -3.5;
  const parts: VPart[] = sz.map((s, i) => {
    zs.push(f);
    const part = { n: `segment${i}`, pivot: [0, 24 - s[1], f] as V3, cubes: [{ o: [-s[0] / 2, 0, -s[2] / 2] as V3, s, uv: uv[i] }] };
    if (i < 6) f += (s[2] + sz[i + 1][2]) * 0.5;
    return part;
  });
  parts.push({ n: 'layer0', pivot: [0, 16, zs[2]], cubes: [{ o: [-5, 0, -1.5], s: [10, 8, 3], uv: [20, 0] }] });
  parts.push({ n: 'layer1', pivot: [0, 20, zs[4]], cubes: [{ o: [-3, 0, -1.5], s: [6, 4, 3], uv: [20, 11] }] });
  parts.push({ n: 'layer2', pivot: [0, 19, zs[1]], cubes: [{ o: [-3, 0, -1.5], s: [6, 5, 2], uv: [20, 18] }] });
  return parts;
}

function witchParts(): VPart[] {
  const v = VANILLA.villager!.parts.filter((p) => p.n !== 'hat_rim').map((p) => p.n === 'body' ? { ...p, cubes: [p.cubes[0], { ...p.cubes[1], inf: 0.5 }] } : p.n === 'head' ? { ...p, cubes: [p.cubes[0]] } : p);
  const nose = v.find((p) => p.n === 'nose')!;
  nose.cubes = [...nose.cubes, { o: [0, 3, -6.75], s: [1, 1, 1], uv: [0, 0], inf: -0.25 }];
  return [
    ...v,
    { n: 'hat', parent: 'head', pivot: [-5, -10.03, -5], cubes: [{ o: [0, 0, 0], s: [10, 2, 10], uv: [0, 64] }] },
    { n: 'hat2', parent: 'hat', pivot: [1.75, -4, 2], rot: [-0.05235988, 0, 0.02617994], cubes: [{ o: [0, 0, 0], s: [7, 4, 7], uv: [0, 76] }] },
    { n: 'hat3', parent: 'hat2', pivot: [1.75, -4, 2], rot: [-0.10471976, 0, 0.05235988], cubes: [{ o: [0, 0, 0], s: [4, 4, 4], uv: [0, 87] }] },
    { n: 'hat4', parent: 'hat3', pivot: [1.75, -2, 2], rot: [-0.20943952, 0, 0.10471976], cubes: [{ o: [0, 0, 0], s: [1, 2, 1], uv: [0, 95], inf: 0.25 }] },
  ];
}

Object.assign(VANILLA, {
  fusecreep: {
    key: 'fusecreep', main: 'creeper', texH: 32, height: 1.625, modelH: 26, rig: 'quadruped',
    parts: [
      { n: 'head', pivot: [0, 6, 0], cubes: [{ o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }] },
      { n: 'body', pivot: [0, 6, 0], cubes: [{ o: [-4, 0, -2], s: [8, 12, 4], uv: [16, 16] }] },
      ...legs4(18, { o: [-2, 0, -2], s: [4, 6, 4], uv: [0, 16] }, 2, -4, 4, false),
    ],
  },
  bogslime: {
    key: 'bogslime', main: 'slime', overlay: 'slime', texH: 32, height: 0.52, modelH: 8, rig: 'magma',
    parts: [
      { n: 'inside', pivot: [0, 0, 0], cubes: [{ o: [-3, 17, -3], s: [6, 6, 6], uv: [0, 16] }] },
      { n: 'right_eye', pivot: [0, 0, 0], cubes: [{ o: [-3.25, 18, -3.5], s: [2, 2, 2], uv: [32, 0] }] },
      { n: 'left_eye', pivot: [0, 0, 0], cubes: [{ o: [1.25, 18, -3.5], s: [2, 2, 2], uv: [32, 4] }] },
      { n: 'mouth', pivot: [0, 0, 0], cubes: [{ o: [0, 21, -3.5], s: [1, 1, 1], uv: [32, 8] }] },
      { n: 'outer', pivot: [0, 0, 0], cubes: [{ o: [-4, 16, -4], s: [8, 8, 8], uv: [0, 0], layer: 'overlay' }] },
    ],
  },
  mirehag: { key: 'mirehag', main: 'witch', texH: 128, height: 1.95, modelH: 34, rig: 'villager', parts: witchParts() },
  dunehusk: { key: 'dunehusk', main: 'husk', texH: 64, height: 2.07, modelH: 32, rig: 'humanoid', parts: humanoid('zombie') },
  frostbone: { key: 'frostbone', main: 'stray', overlay: 'stray_overlay', texH: 32, height: 1.99, modelH: 32, rig: 'humanoid', parts: layered(humanoid('skeleton'), 0.25) },
  mossbone: { key: 'mossbone', main: 'bogged', overlay: 'bogged_overlay', texH: 32, height: 1.99, modelH: 32, rig: 'humanoid', parts: layered(humanoid('skeleton'), 0.25) },
  tidewretch: { key: 'tidewretch', main: 'drowned', overlay: 'drowned_outer_layer', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: layered(humanoid('player').map((p) => ({ ...p, cubes: p.cubes.filter((c) => !c.inf) })), 0.25) },
  rimewalker: { key: 'rimewalker', main: 'frostbite', overlay: 'frostbite_outer_layer', texH: 64, height: 1.95, modelH: 32, rig: 'humanoid', parts: layered(humanoid('player').map((p) => ({ ...p, cubes: p.cubes.filter((c) => !c.inf) })), 0.25) },
  venomweaver: { ...VANILLA.duskweaver!, key: 'venomweaver', main: 'cave_spider', height: 0.63 },
  stonemite: { key: 'stonemite', main: 'silverfish', texH: 32, height: 0.3, modelH: 8, rig: 'silverfish', parts: silverfishParts() },
  voidmite: { key: 'voidmite', main: 'endermite', texH: 32, height: 0.3, modelH: 8, rig: 'silverfish', parts: endermiteParts() },
  nightwing: {
    key: 'nightwing', main: 'phantom', overlay: 'phantom_eyes', texH: 64, height: 0.42, modelH: 7, rig: 'phantom',
    parts: [
      { n: 'body', pivot: [0, 21, 0], rot: [-0.1, 0, 0], cubes: [{ o: [-3, -2, -8], s: [5, 3, 9], uv: [0, 8] }] },
      { n: 'tail_base', parent: 'body', pivot: [0, -2, 1], cubes: [{ o: [-2, 0, 0], s: [3, 2, 6], uv: [3, 20] }] },
      { n: 'tail_tip', parent: 'tail_base', pivot: [0, 0.5, 6], cubes: [{ o: [-1, 0, 0], s: [1, 1, 6], uv: [4, 29] }] },
      { n: 'left_wing_base', parent: 'body', pivot: [2, -2, -8], rot: [0, 0, 0.1], cubes: [{ o: [0, 0, 0], s: [6, 2, 9], uv: [23, 12] }] },
      { n: 'left_wing_tip', parent: 'left_wing_base', pivot: [6, 0, 0], rot: [0, 0, 0.1], cubes: [{ o: [0, 0, 0], s: [13, 1, 9], uv: [16, 24] }] },
      { n: 'right_wing_base', parent: 'body', pivot: [-3, -2, -8], rot: [0, 0, -0.1], cubes: [{ o: [-6, 0, 0], s: [6, 2, 9], uv: [23, 12], mirror: true }] },
      { n: 'right_wing_tip', parent: 'right_wing_base', pivot: [-6, 0, 0], rot: [0, 0, -0.1], cubes: [{ o: [-13, 0, 0], s: [13, 1, 9], uv: [16, 24], mirror: true }] },
      { n: 'head', parent: 'body', pivot: [0, 1, -7], rot: [0.2, 0, 0], cubes: [{ o: [-4, -2, -5], s: [7, 3, 5], uv: [0, 0] }, { o: [-4, -2, -5], s: [7, 3, 5], uv: [0, 0], inf: 0.01, layer: 'emissive' }] },
    ],
  },
} as Record<string, VanillaSpec>);

export function trimSpec(spec: VanillaSpec, texH: number): VanillaSpec {
  if (texH === spec.texH) return spec;
  return { ...spec, key: `${spec.key}@${texH}`, texH, parts: spec.parts.map((p) => ({ ...p, cubes: p.cubes.filter((c) => c.uv[1] < texH) })) };
}

function cubeData(c: VCube, texW: number, texH: number): { pos: number[]; uv: number[]; nrm: number[]; idx: number[] } {
  const inf = c.inf ?? 0;
  let x0 = c.o[0] - inf, x1 = c.o[0] + c.s[0] + inf;
  const y0 = c.o[1] - inf, y1 = c.o[1] + c.s[1] + inf, z0 = c.o[2] - inf, z1 = c.o[2] + c.s[2] + inf;
  if (c.mirror) [x0, x1] = [x1, x0];
  const [w, h, d] = c.s;
  const [u, v] = c.uv;
  const p7: V3 = [x0, y0, z0], p0: V3 = [x1, y0, z0], p1: V3 = [x1, y1, z0], p2: V3 = [x0, y1, z0];
  const p3: V3 = [x0, y0, z1], p4: V3 = [x1, y0, z1], p5: V3 = [x1, y1, z1], p6: V3 = [x0, y1, z1];
  const u1 = u + d, u2 = u + d + w, u3 = u + d + w + w, u4 = u + d + w + d, u5 = u + d + w + d + w;
  const v1 = v + d, v2 = v + d + h;
  const faces: [V3[], number, number, number, number][] = [
    [[p4, p3, p7, p0], u1, v, u2, v1],
    [[p1, p2, p6, p5], u2, v1, u3, v],
    [[p7, p3, p6, p2], u, v1, u1, v2],
    [[p0, p7, p2, p1], u1, v1, u2, v2],
    [[p4, p0, p1, p5], u2, v1, u4, v2],
    [[p3, p4, p5, p6], u4, v1, u5, v2],
  ];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
  const flat: V3[] = [[0, -1, 0], [0, 1, 0], [c.mirror ? 1 : -1, 0, 0], [0, 0, -1], [c.mirror ? -1 : 1, 0, 0], [0, 0, 1]];
  for (const [fi, [vs, a, b, cc, dd]] of faces.entries()) {
    const base = pos.length / 3;
    const uvs = [[cc, b], [a, b], [a, dd], [cc, dd]];
    for (let i = 0; i < 4; i++) { pos.push(...vs[i]); uv.push(uvs[i][0] / texW, uvs[i][1] / texH); }
    const fx = (vs[0][0] + vs[2][0]) / 2 - cx, fy = (vs[0][1] + vs[2][1]) / 2 - cy, fz = (vs[0][2] + vs[2][2]) / 2 - cz;
    const ax = Math.abs(fx) / (Math.abs(x1 - x0) || 1), ay = Math.abs(fy) / (y1 - y0 || 1), az = Math.abs(fz) / (z1 - z0 || 1);
    const n0: V3 = ax >= ay && ax >= az ? [Math.sign(fx), 0, 0] : ay >= az ? [0, Math.sign(fy), 0] : [0, 0, Math.sign(fz)];
    const n: V3 = n0[0] || n0[1] || n0[2] ? n0 : flat[fi];
    for (let i = 0; i < 4; i++) nrm.push(...n);
    const e1 = [vs[1][0] - vs[0][0], vs[1][1] - vs[0][1], vs[1][2] - vs[0][2]];
    const e2 = [vs[2][0] - vs[0][0], vs[2][1] - vs[0][1], vs[2][2] - vs[0][2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const out = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0;
    if (out) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  return { pos, uv, nrm, idx };
}

export function cubesGeometry(cubes: VCube[], texW: number, texH: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], nrm: number[] = [], idx: number[] = [];
  for (const c of cubes) {
    const d = cubeData(c, texW, texH);
    const off = pos.length / 3;
    pos.push(...d.pos); uv.push(...d.uv); nrm.push(...d.nrm); idx.push(...d.idx.map((i) => i + off));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  g.setIndex(idx);
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();

function partGeometry(spec: VanillaSpec, p: VPart, layer: VCube['layer'] | 'main'): THREE.BufferGeometry | null {
  const key = `${spec.key}|${p.n}|${layer}`;
  if (geoCache.has(key)) return geoCache.get(key)!;
  const cubes = p.cubes.filter((c) => (c.layer ?? 'main') === layer);
  const g = cubes.length ? cubesGeometry(cubes, spec.texW ?? 64, spec.texH) : null;
  if (g) geoCache.set(key, g);
  return g;
}

export interface RigPart { obj: THREE.Object3D; pos: THREE.Vector3; rot: THREE.Euler; }

const Q = Math.PI / 4;
const fishFins = (x: number, y: number, uvR: [number, number], uvL: [number, number]): VPart[] => [
  { n: 'finR', pivot: [-x, y, 0], rot: [0, 0, -Q], cubes: [{ o: [-2, 0, -1], s: [2, 0, 2], uv: uvR }] },
  { n: 'finL', pivot: [x, y, 0], rot: [0, 0, Q], cubes: [{ o: [0, 0, -1], s: [2, 0, 2], uv: uvL }] },
];
function guardianParts(): VPart[] {
  const parts: VPart[] = [
    { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-6, 10, -8], s: [12, 12, 16], uv: [0, 0] }, { o: [-8, 10, -6], s: [2, 12, 12], uv: [0, 28] }, { o: [6, 10, -6], s: [2, 12, 12], uv: [0, 28], mirror: true }, { o: [-6, 8, -6], s: [12, 2, 12], uv: [16, 40] }, { o: [-6, 22, -6], s: [12, 2, 12], uv: [16, 40] }] },
    { n: 'eye', parent: 'body', pivot: [0, 16, -8.25], cubes: [{ o: [-1, -1, 0], s: [2, 2, 1], uv: [8, 0] }] },
    { n: 'tail0', parent: 'body', pivot: [0, 16, 7], cubes: [{ o: [-2, -2, 0], s: [4, 4, 8], uv: [40, 0] }] },
    { n: 'tail1', parent: 'tail0', pivot: [0, 0, 7], cubes: [{ o: [-1.5, -1.5, 0], s: [3, 3, 7], uv: [0, 54] }] },
    { n: 'tail2', parent: 'tail1', pivot: [0, 0, 6], cubes: [{ o: [-1, -1, 0], s: [2, 2, 6], uv: [41, 32] }, { o: [0, -4.5, 3], s: [1, 9, 9], uv: [25, 19] }] },
  ];
  const dirs: V3[] = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1]];
  dirs.forEach((d, i) => {
    const rot: V3 = d[2] === 0 ? [0, 0, Math.atan2(-d[0], d[1])] : d[0] === 0 ? [Math.atan2(d[2], d[1]), 0, 0] : [Math.PI / 2, Math.atan2(d[0], d[2]), 0];
    parts.push({ n: `spike${i}`, parent: 'body', pivot: [d[0] * 5.6, 16 + d[1] * 5.6, d[2] * 5.6], rot, cubes: [{ o: [-1, 0, -1], s: [2, 9, 2], uv: [0, 0] }] });
  });
  return parts;
}
function squidParts(): VPart[] {
  const parts: VPart[] = [{ n: 'body', pivot: [0, -1, 0], cubes: [{ o: [-6, -8, -6], s: [12, 16, 12], uv: [0, 0] }] }];
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI * 2) / 8; parts.push({ n: `tent${i}`, pivot: [Math.cos(a) * 5, 6, Math.sin(a) * 5], cubes: [{ o: [-1, 0, -1], s: [2, 18, 2], uv: [48, 0] }] }); }
  return parts;
}
const axolotl = (main: EntityTexKey): VanillaSpec => ({
  key: 'mudgill', main, texH: 64, height: 0.5, modelH: 8, rig: 'tide',
  parts: [
    { n: 'body', pivot: [0, 20, 5], cubes: [{ o: [-4, -2, -9], s: [8, 4, 10], uv: [0, 11] }, { o: [0, -3, -8], s: [0, 5, 9], uv: [2, 17] }] },
    { n: 'head', parent: 'body', pivot: [0, 0, -9], cubes: [{ o: [-4, -3, -5], s: [8, 5, 5], uv: [0, 1] }] },
    { n: 'gillT', parent: 'head', pivot: [0, -3, -1], cubes: [{ o: [-4, -3, 0], s: [8, 3, 0], uv: [3, 37] }] },
    { n: 'gillL', parent: 'head', pivot: [-4, 0, -1], cubes: [{ o: [-3, -5, 0], s: [3, 7, 0], uv: [0, 40] }] },
    { n: 'gillR', parent: 'head', pivot: [4, 0, -1], cubes: [{ o: [0, -5, 0], s: [3, 7, 0], uv: [11, 40] }] },
    { n: 'leg0', parent: 'body', pivot: [-3.5, 1, -8], rot: [0, 0, Q * 2], cubes: [{ o: [-2, 0, 0], s: [3, 5, 0], uv: [2, 13] }] },
    { n: 'leg1', parent: 'body', pivot: [3.5, 1, -8], rot: [0, 0, -Q * 2], cubes: [{ o: [-1, 0, 0], s: [3, 5, 0], uv: [2, 13] }] },
    { n: 'leg2', parent: 'body', pivot: [-3.5, 1, -1], rot: [0, 0, Q * 2], cubes: [{ o: [-2, 0, 0], s: [3, 5, 0], uv: [2, 13] }] },
    { n: 'leg3', parent: 'body', pivot: [3.5, 1, -1], rot: [0, 0, -Q * 2], cubes: [{ o: [-1, 0, 0], s: [3, 5, 0], uv: [2, 13] }] },
    { n: 'tail', parent: 'body', pivot: [0, 0, 1], cubes: [{ o: [0, -3, 0], s: [0, 5, 12], uv: [2, 19] }] },
  ],
});
const frog = (main: EntityTexKey): VanillaSpec => ({
  key: 'bogleaper', main, texW: 48, texH: 48, height: 0.5, modelH: 8, rig: 'tide',
  parts: [
    { n: 'body', pivot: [0, 22, 4], cubes: [{ o: [-3.5, -2, -8], s: [7, 3, 9], uv: [3, 1] }, { o: [-3.5, -1, -8], s: [7, 0, 9], uv: [23, 22] }] },
    { n: 'head', parent: 'body', pivot: [0, -2, -1], cubes: [{ o: [-3.5, -1, -7], s: [7, 0, 9], uv: [23, 13] }, { o: [-3.5, -2, -7], s: [7, 3, 9], uv: [0, 13] }] },
    { n: 'eyeR', parent: 'head', pivot: [-2, -3, -4.5], cubes: [{ o: [-1.5, -1, -1.5], s: [3, 2, 3], uv: [0, 0] }] },
    { n: 'eyeL', parent: 'head', pivot: [2, -3, -4.5], cubes: [{ o: [-1.5, -1, -1.5], s: [3, 2, 3], uv: [0, 5] }] },
    { n: 'sac', parent: 'body', pivot: [0, -1, -5], cubes: [{ o: [-3.5, -0.1, -2.9], s: [7, 2, 3], uv: [26, 5] }] },
    { n: 'tongue', parent: 'body', pivot: [0, -1.01, -7], cubes: [{ o: [-2, 0, -7], s: [4, 0, 7], uv: [17, 13] }] },
    { n: 'armL', parent: 'body', pivot: [4, -1, -6.5], cubes: [{ o: [-1, 0, -1], s: [2, 3, 3], uv: [0, 32] }, { o: [-4, 3.01, -5], s: [8, 0, 8], uv: [18, 40] }] },
    { n: 'armR', parent: 'body', pivot: [-4, -1, -6.5], cubes: [{ o: [-1, 0, -1], s: [2, 3, 3], uv: [0, 38] }, { o: [-4, 3.01, -5], s: [8, 0, 8], uv: [2, 40] }] },
    { n: 'legL', pivot: [3.5, 21, 8], cubes: [{ o: [-1, 0, -2], s: [3, 3, 4], uv: [14, 25] }, { o: [-2, 3.01, -4], s: [8, 0, 8], uv: [2, 32] }] },
    { n: 'legR', pivot: [-3.5, 21, 8], cubes: [{ o: [-2, 0, -2], s: [3, 3, 4], uv: [0, 25] }, { o: [-6, 3.01, -4], s: [8, 0, 8], uv: [18, 32] }] },
  ],
});
const puffer = (key: string, body: VCube, y: number, fin: number): VanillaSpec => ({
  key, main: 'pufferfish', texW: 32, texH: 32, height: 0.5, modelH: 8, rig: 'tide',
  parts: [
    { n: 'body', pivot: [0, y, 0], cubes: [body] },
    { n: 'finR', pivot: [-body.s[0] / 2, y - body.s[1] / 2, 0], cubes: [{ o: [-2, 0, -1], s: [2, fin, 2], uv: [24, 0] }] },
    { n: 'finL', pivot: [body.s[0] / 2, y - body.s[1] / 2, 0], cubes: [{ o: [0, 0, -1], s: [2, fin, 2], uv: [24, 3] }] },
  ],
});
export const PUFFER_SPECS: VanillaSpec[] = [
  puffer('spinepuff', { o: [-1.5, -2, -1.5], s: [3, 2, 3], uv: [0, 27] }, 23, 0),
  puffer('spinepuff_mid', { o: [-2.5, -5, -2.5], s: [5, 5, 5], uv: [12, 22] }, 22, 0),
  puffer('spinepuff_big', { o: [-4, -8, -4], s: [8, 8, 8], uv: [0, 0] }, 22, 1),
];
const guardian = (key: string, main: EntityTexKey, scale: number): VanillaSpec => ({ key, main, texH: 64, height: 1.5 * scale, modelH: 24, rig: 'tide', parts: guardianParts() });
export const AXOLOTL_SPECS: VanillaSpec[] = (['axolotl_lucy', 'axolotl_wild', 'axolotl_gold', 'axolotl_cyan', 'axolotl_blue'] as const).map(axolotl);
export const FROG_SPECS: VanillaSpec[] = (['frog_temperate', 'frog_warm', 'frog_cold'] as const).map(frog);
export const TIDE_SPECS: Partial<Record<MobType, VanillaSpec>> = {
  silverfin: {
    key: 'silverfin', main: 'cod', texW: 32, texH: 32, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'body', pivot: [0, 22, 0], cubes: [{ o: [-1, -2, 0], s: [2, 4, 7], uv: [0, 0] }] },
      { n: 'head', pivot: [0, 22, 0], cubes: [{ o: [-1, -2, -3], s: [2, 4, 3], uv: [11, 0] }] },
      { n: 'nose', pivot: [0, 22, -3], cubes: [{ o: [-1, -2, -1], s: [2, 3, 1], uv: [0, 0] }] },
      ...fishFins(1, 23, [22, 1], [22, 4]),
      { n: 'tail', pivot: [0, 22, 7], cubes: [{ o: [0, -2, 0], s: [0, 4, 4], uv: [22, 3] }] },
      { n: 'dorsal', pivot: [0, 20, 0], cubes: [{ o: [0, -1, -1], s: [0, 1, 6], uv: [20, -6] }] },
    ],
  },
  redrunner: {
    key: 'redrunner', main: 'salmon', texW: 32, texH: 32, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'body', pivot: [0, 20, -4], cubes: [{ o: [-1.5, -2.5, 0], s: [3, 5, 8], uv: [0, 0] }] },
      { n: 'head', pivot: [0, 20, -4], cubes: [{ o: [-1, -2, -3], s: [2, 4, 3], uv: [22, 0] }] },
      { n: 'dorsal', parent: 'body', pivot: [0, -4.5, 5], cubes: [{ o: [0, 0, 0], s: [0, 2, 3], uv: [2, 1] }] },
      { n: 'body2', parent: 'body', pivot: [0, 0, 8], cubes: [{ o: [-1.5, -2.5, 0], s: [3, 5, 8], uv: [0, 13] }] },
      { n: 'dorsal2', parent: 'body2', pivot: [0, -4.5, -1], cubes: [{ o: [0, 0, 0], s: [0, 2, 4], uv: [0, 2] }] },
      { n: 'tail', parent: 'body2', pivot: [0, 0, 8], cubes: [{ o: [0, -2.5, 0], s: [0, 5, 6], uv: [20, 10] }] },
      { n: 'finR', pivot: [-1.5, 21.5, -4], rot: [0, 0, -Q], cubes: [{ o: [-2, 0, 0], s: [2, 0, 2], uv: [28, 0] }] },
      { n: 'finL', pivot: [1.5, 21.5, -4], rot: [0, 0, Q], cubes: [{ o: [0, 0, 0], s: [2, 0, 2], uv: [0, 0] }] },
    ],
  },
  reefdart: {
    key: 'reefdart', main: 'tropical_a', texW: 32, texH: 32, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'body', pivot: [0, 22, 0], cubes: [{ o: [-1, -1.5, -3], s: [2, 3, 6], uv: [0, 0] }] },
      { n: 'tail', pivot: [0, 22, 3], cubes: [{ o: [0, -1.5, 0], s: [0, 3, 6], uv: [22, -6] }] },
      { n: 'finR', pivot: [-1, 22.5, 0], rot: [0, Q, 0], cubes: [{ o: [-2, -1, 0], s: [2, 2, 0], uv: [2, 16] }] },
      { n: 'finL', pivot: [1, 22.5, 0], rot: [0, -Q, 0], cubes: [{ o: [0, -1, 0], s: [2, 2, 0], uv: [2, 12] }] },
      { n: 'dorsal', pivot: [0, 20.5, -3], cubes: [{ o: [0, -3, 0], s: [0, 3, 6], uv: [10, -5] }] },
    ],
  },
  inkjet: { key: 'inkjet', main: 'squid', texH: 32, height: 1.3125, modelH: 35, rig: 'tide', parts: squidParts() },
  glimmerjet: { key: 'glimmerjet', main: 'glow_squid', texH: 32, height: 1.3125, modelH: 35, rig: 'tide', parts: squidParts() },
  wavedancer: {
    key: 'wavedancer', main: 'dolphin', texH: 64, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'body', pivot: [0, 22, -5], cubes: [{ o: [-4, -7, 0], s: [8, 7, 13], uv: [22, 0] }] },
      { n: 'head', parent: 'body', pivot: [0, -4, -3], cubes: [{ o: [-4, -3, -3], s: [8, 7, 6], uv: [0, 0] }] },
      { n: 'nose', parent: 'head', pivot: [0, 0, 0], cubes: [{ o: [-1, 2, -7], s: [2, 2, 4], uv: [0, 13] }] },
      { n: 'tail', parent: 'body', pivot: [0, -2.5, 11], rot: [-0.10472, 0, 0], cubes: [{ o: [-2, -2.5, 0], s: [4, 5, 11], uv: [0, 19] }] },
      { n: 'fluke', parent: 'tail', pivot: [0, 0, 9], cubes: [{ o: [-5, -0.5, 0], s: [10, 1, 6], uv: [19, 20] }] },
      { n: 'dorsal', parent: 'body', pivot: [0, 0, 0], rot: [1.0472, 0, 0], cubes: [{ o: [-0.5, 0, 8], s: [1, 4, 5], uv: [51, 0] }] },
      { n: 'finL', parent: 'body', pivot: [2, -2, 4], rot: [1.0472, 0, 2.0944], cubes: [{ o: [-0.5, -4, 0], s: [1, 4, 7], uv: [48, 20], mirror: true }] },
      { n: 'finR', parent: 'body', pivot: [-2, -2, 4], rot: [1.0472, 0, -2.0944], cubes: [{ o: [-0.5, -4, 0], s: [1, 4, 7], uv: [48, 20] }] },
    ],
  },
  shellback: {
    key: 'shellback', main: 'turtle', texW: 128, texH: 64, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'head', pivot: [0, 19, -10], cubes: [{ o: [-3, -1, -3], s: [6, 5, 6], uv: [3, 0] }] },
      { n: 'body', pivot: [0, 11, -10], rot: [Math.PI / 2, 0, 0], cubes: [{ o: [-9.5, 3, -10], s: [19, 20, 6], uv: [7, 37] }, { o: [-5.5, 3, -13], s: [11, 18, 3], uv: [31, 1] }] },
      { n: 'legBR', pivot: [-3.5, 22, 11], cubes: [{ o: [-2, 0, 0], s: [4, 1, 10], uv: [1, 23] }] },
      { n: 'legBL', pivot: [3.5, 22, 11], cubes: [{ o: [-2, 0, 0], s: [4, 1, 10], uv: [1, 12] }] },
      { n: 'legFR', pivot: [-5, 21, -4], cubes: [{ o: [-13, 0, -2], s: [13, 1, 5], uv: [27, 30] }] },
      { n: 'legFL', pivot: [5, 21, -4], cubes: [{ o: [0, 0, -2], s: [13, 1, 5], uv: [27, 24] }] },
    ],
  },
  mudgill: AXOLOTL_SPECS[0],
  bogleaper: FROG_SPECS[0],
  wriggler: {
    key: 'wriggler', main: 'tadpole', texW: 16, texH: 16, height: 0.5, modelH: 8, rig: 'tide',
    parts: [
      { n: 'body', pivot: [0, 22, -3], cubes: [{ o: [-1.5, -1, 0], s: [3, 2, 3], uv: [0, 0] }] },
      { n: 'tail', pivot: [0, 22, 0], cubes: [{ o: [0, -1, 0], s: [0, 2, 7], uv: [0, 0] }] },
    ],
  },
  spinepuff: PUFFER_SPECS[0],
  spinewarden: guardian('spinewarden', 'guardian', 1),
  elderwarden: guardian('elderwarden', 'guardian_elder', 2.35),
};
export const TROPICAL_B: VanillaSpec = {
  key: 'reefdart_b', main: 'tropical_b', texW: 32, texH: 32, height: 0.5, modelH: 8, rig: 'tide',
  parts: [
    { n: 'body', pivot: [0, 19, 0], cubes: [{ o: [-1, -3, -3], s: [2, 6, 6], uv: [0, 20] }] },
    { n: 'tail', pivot: [0, 19, 3], cubes: [{ o: [0, -3, 0], s: [0, 6, 5], uv: [21, 16] }] },
    { n: 'finR', pivot: [-1, 20, 0], rot: [0, Q, 0], cubes: [{ o: [-2, 0, 0], s: [2, 2, 0], uv: [2, 16] }] },
    { n: 'finL', pivot: [1, 20, 0], rot: [0, -Q, 0], cubes: [{ o: [0, 0, 0], s: [2, 2, 0], uv: [2, 12] }] },
    { n: 'dorsal', pivot: [0, 16, -3], cubes: [{ o: [0, -4, 0], s: [0, 4, 6], uv: [20, 11] }] },
    { n: 'keel', pivot: [0, 22, -3], cubes: [{ o: [0, 0, 0], s: [0, 4, 6], uv: [20, 21] }] },
  ],
};
Object.assign(VANILLA, TIDE_SPECS, { reefdart_b: TROPICAL_B, spinepuff_mid: PUFFER_SPECS[1], spinepuff_big: PUFFER_SPECS[2] });

const P2 = Math.PI / 2;
export const WILD_SPECS: Partial<Record<MobType, VanillaSpec>> = {
  rustbrush: {
    key: 'rustbrush', main: 'fox', texW: 48, texH: 32, height: 0.72, modelH: 11.5, rig: 'wild',
    parts: [
      { n: 'head', pivot: [-1, 16.5, -3], cubes: [{ o: [-3, -2, -5], s: [8, 6, 6], uv: [1, 5] }, { o: [-3, -4, -4], s: [2, 2, 1], uv: [8, 1] }, { o: [3, -4, -4], s: [2, 2, 1], uv: [15, 1] }, { o: [-1, 2.01, -8], s: [4, 2, 3], uv: [6, 18] }] },
      { n: 'body', pivot: [0, 16, -6], rot: [P2, 0, 0], cubes: [{ o: [-3, 3.999, -3.5], s: [6, 11, 6], uv: [24, 15] }] },
      { n: 'tail', pivot: [-4, 15, -1], rot: [-0.05235988, 0, 0], parent: 'body', cubes: [{ o: [2, 0, -1], s: [4, 9, 5], uv: [30, 0] }] },
      { n: 'right_hind_leg', pivot: [-5, 17.5, 7], cubes: [{ o: [2, 0.5, -1], s: [2, 6, 2], uv: [13, 24], inf: 0.001 }] },
      { n: 'left_hind_leg', pivot: [-1, 17.5, 7], cubes: [{ o: [2, 0.5, -1], s: [2, 6, 2], uv: [4, 24], inf: 0.001 }] },
      { n: 'right_front_leg', pivot: [-5, 17.5, 0], cubes: [{ o: [2, 0.5, -1], s: [2, 6, 2], uv: [13, 24], inf: 0.001 }] },
      { n: 'left_front_leg', pivot: [-1, 17.5, 0], cubes: [{ o: [2, 0.5, -1], s: [2, 6, 2], uv: [4, 24], inf: 0.001 }] },
    ],
  },
  hivewing: {
    key: 'hivewing', main: 'bee', texW: 64, texH: 64, height: 0.5625, modelH: 9, rig: 'wild',
    parts: [
      { n: 'bone', pivot: [0, 19, 0], cubes: [] },
      { n: 'body', pivot: [0, 0, 0], parent: 'bone', cubes: [{ o: [-3.5, -4, -5], s: [7, 7, 10], uv: [0, 0] }] },
      { n: 'stinger', pivot: [0, 0, 0], parent: 'body', cubes: [{ o: [0, -1, 5], s: [0, 1, 2], uv: [26, 7] }] },
      { n: 'left_antenna', pivot: [0, -2, -5], parent: 'body', cubes: [{ o: [1.5, -2, -3], s: [1, 2, 3], uv: [2, 0] }] },
      { n: 'right_antenna', pivot: [0, -2, -5], parent: 'body', cubes: [{ o: [-2.5, -2, -3], s: [1, 2, 3], uv: [2, 3] }] },
      { n: 'right_wing', pivot: [-1.5, -4, -3], rot: [0, -0.2618, 0], parent: 'bone', cubes: [{ o: [-9, 0, 0], s: [9, 0, 6], uv: [0, 18], inf: 0.001 }] },
      { n: 'left_wing', pivot: [1.5, -4, -3], rot: [0, 0.2618, 0], parent: 'bone', cubes: [{ o: [0, 0, 0], s: [9, 0, 6], uv: [0, 18], inf: 0.001, mirror: true }] },
      { n: 'front_legs', pivot: [1.5, 3, -2], parent: 'bone', cubes: [{ o: [-5, 0, 0], s: [7, 2, 0], uv: [24, 1] }] },
      { n: 'middle_legs', pivot: [1.5, 3, 0], parent: 'bone', cubes: [{ o: [-5, 0, 0], s: [7, 2, 0], uv: [24, 3] }] },
      { n: 'back_legs', pivot: [1.5, 3, 2], parent: 'bone', cubes: [{ o: [-5, 0, 0], s: [7, 2, 0], uv: [24, 5] }] },
    ],
  },
  inkbear: {
    key: 'inkbear', main: 'panda', texW: 64, texH: 64, height: 1.28, modelH: 20.5, rig: 'wild',
    parts: [
      { n: 'head', pivot: [0, 11.5, -17], cubes: [{ o: [-6.5, -5, -4], s: [13, 10, 9], uv: [0, 6] }, { o: [-3.5, 0, -6], s: [7, 5, 2], uv: [45, 16] }, { o: [3.5, -8, -1], s: [5, 4, 1], uv: [52, 25] }, { o: [-8.5, -8, -1], s: [5, 4, 1], uv: [52, 25] }] },
      { n: 'body', pivot: [0, 10, 0], rot: [P2, 0, 0], cubes: [{ o: [-9.5, -13, -6.5], s: [19, 26, 13], uv: [0, 25] }] },
      { n: 'right_hind_leg', pivot: [-5.5, 15, 9], cubes: [{ o: [-3, 0, -3], s: [6, 9, 6], uv: [40, 0] }] },
      { n: 'left_hind_leg', pivot: [5.5, 15, 9], cubes: [{ o: [-3, 0, -3], s: [6, 9, 6], uv: [40, 0] }] },
      { n: 'right_front_leg', pivot: [-5.5, 15, -9], cubes: [{ o: [-3, 0, -3], s: [6, 9, 6], uv: [40, 0] }] },
      { n: 'left_front_leg', pivot: [5.5, 15, -9], cubes: [{ o: [-3, 0, -3], s: [6, 9, 6], uv: [40, 0] }] },
    ],
  },
  mimicwing: {
    key: 'mimicwing', main: 'parrot_red_blue', texW: 32, texH: 32, height: 1.03, modelH: 16.5, rig: 'wild',
    parts: [
      { n: 'body', pivot: [0, 16.5, -3], rot: [0.4937, 0, 0], cubes: [{ o: [-1.5, 0, -1.5], s: [3, 6, 3], uv: [2, 8] }] },
      { n: 'tail', pivot: [0, 21.07, 1.16], rot: [1.015, 0, 0], cubes: [{ o: [-1.5, -1, -1], s: [3, 4, 1], uv: [22, 1] }] },
      { n: 'left_wing', pivot: [1.5, 16.94, -2.76], rot: [-0.6981, -Math.PI, 0], cubes: [{ o: [-0.5, 0, -1.5], s: [1, 5, 3], uv: [19, 8] }] },
      { n: 'right_wing', pivot: [-1.5, 16.94, -2.76], rot: [-0.6981, -Math.PI, 0], cubes: [{ o: [-0.5, 0, -1.5], s: [1, 5, 3], uv: [19, 8] }] },
      { n: 'head', pivot: [0, 15.69, -2.76], cubes: [{ o: [-1, -1.5, -1], s: [2, 3, 2], uv: [2, 2] }] },
      { n: 'head2', pivot: [0, -2, -1], parent: 'head', cubes: [{ o: [-1, -0.5, -2], s: [2, 1, 4], uv: [10, 0] }] },
      { n: 'beak1', pivot: [0, -0.5, -1.5], parent: 'head', cubes: [{ o: [-0.5, -1, -0.5], s: [1, 2, 1], uv: [11, 7] }] },
      { n: 'beak2', pivot: [0, -1.75, -2.45], parent: 'head', cubes: [{ o: [-0.5, 0, -0.5], s: [1, 2, 1], uv: [16, 7] }] },
      { n: 'feather', pivot: [0, -2.15, 0.15], rot: [-0.2214, 0, 0], parent: 'head', cubes: [{ o: [0, -4, -2], s: [0, 5, 4], uv: [2, 18] }] },
      { n: 'left_leg', pivot: [1, 22, -1.05], rot: [-0.0299, 0, 0], cubes: [{ o: [-0.5, 0, -0.5], s: [1, 2, 1], uv: [14, 18] }] },
      { n: 'right_leg', pivot: [-1, 22, -1.05], rot: [-0.0299, 0, 0], cubes: [{ o: [-0.5, 0, -0.5], s: [1, 2, 1], uv: [14, 18] }] },
    ],
  },
  cragleaper: {
    key: 'cragleaper', main: 'goat', texW: 64, texH: 64, height: 1.625, modelH: 26, rig: 'wild',
    parts: [
      { n: 'head', pivot: [1, 14, 0], cubes: [{ o: [-6, -11, -10], s: [3, 2, 1], uv: [2, 61] }, { o: [2, -11, -10], s: [3, 2, 1], uv: [2, 61], mirror: true }, { o: [-0.5, -3, -14], s: [0, 7, 5], uv: [23, 52] }] },
      { n: 'left_horn', pivot: [0, 0, 0], parent: 'head', cubes: [{ o: [-0.01, -16, -10], s: [2, 7, 2], uv: [12, 55] }] },
      { n: 'right_horn', pivot: [0, 0, 0], parent: 'head', cubes: [{ o: [-2.99, -16, -10], s: [2, 7, 2], uv: [12, 55] }] },
      { n: 'nose', pivot: [0, -8, -8], rot: [0.9599, 0, 0], parent: 'head', cubes: [{ o: [-3, -4, -8], s: [5, 7, 10], uv: [34, 46] }] },
      { n: 'body', pivot: [0, 24, 0], cubes: [{ o: [-4, -17, -7], s: [9, 11, 16], uv: [1, 1] }, { o: [-5, -18, -8], s: [11, 14, 11], uv: [0, 28] }] },
      { n: 'left_hind_leg', pivot: [1, 14, 4], cubes: [{ o: [0, 4, 0], s: [3, 6, 3], uv: [36, 29] }] },
      { n: 'right_hind_leg', pivot: [-3, 14, 4], cubes: [{ o: [0, 4, 0], s: [3, 6, 3], uv: [49, 29] }] },
      { n: 'left_front_leg', pivot: [1, 14, -6], cubes: [{ o: [0, 0, 0], s: [3, 10, 3], uv: [49, 2] }] },
      { n: 'right_front_leg', pivot: [-3, 14, -6], cubes: [{ o: [0, 0, 0], s: [3, 10, 3], uv: [35, 2] }] },
    ],
  },
  frostmaw: {
    key: 'frostmaw', main: 'polarbear', texW: 128, texH: 64, height: 1.425, modelH: 19, rig: 'wild',
    parts: [
      { n: 'head', pivot: [0, 10, -16], cubes: [{ o: [-3.5, -3, -3], s: [7, 7, 7], uv: [0, 0] }, { o: [-2.5, 1, -6], s: [5, 3, 3], uv: [0, 44] }, { o: [-4.5, -4, -1], s: [2, 2, 1], uv: [26, 0] }, { o: [2.5, -4, -1], s: [2, 2, 1], uv: [26, 0], mirror: true }] },
      { n: 'body', pivot: [-2, 9, 12], rot: [P2, 0, 0], cubes: [{ o: [-5, -13, -7], s: [14, 14, 11], uv: [0, 19] }, { o: [-4, -25, -7], s: [12, 12, 10], uv: [39, 0] }] },
      { n: 'right_hind_leg', pivot: [-4.5, 14, 6], cubes: [{ o: [-2, 0, -2], s: [4, 10, 8], uv: [50, 22] }] },
      { n: 'left_hind_leg', pivot: [4.5, 14, 6], cubes: [{ o: [-2, 0, -2], s: [4, 10, 8], uv: [50, 22] }] },
      { n: 'right_front_leg', pivot: [-3.5, 14, -8], cubes: [{ o: [-2, 0, -2], s: [4, 10, 6], uv: [50, 40] }] },
      { n: 'left_front_leg', pivot: [3.5, 14, -8], cubes: [{ o: [-2, 0, -2], s: [4, 10, 6], uv: [50, 40] }] },
    ],
  },
  shellroller: {
    key: 'shellroller', main: 'armadillo', texW: 64, texH: 64, height: 0.66, modelH: 10.5, rig: 'wild',
    parts: [
      { n: 'body', pivot: [0, 21, 4], cubes: [{ o: [-4, -7, -10], s: [8, 8, 12], uv: [0, 20], inf: 0.3 }, { o: [-4, -7, -10], s: [8, 8, 12], uv: [0, 40] }] },
      { n: 'tail', pivot: [0, -3, 1], rot: [0.5061, 0, 0], parent: 'body', cubes: [{ o: [-0.5, -0.0865, 0.0933], s: [1, 6, 1], uv: [44, 53] }] },
      { n: 'head', pivot: [0, -2, -11], parent: 'body', cubes: [] },
      { n: 'head_cube', pivot: [0, 0, 0], rot: [-0.3927, 0, 0], parent: 'head', cubes: [{ o: [-1.5, -1, -1], s: [3, 5, 2], uv: [43, 15] }] },
      { n: 'right_ear', pivot: [-1, -1, 0], parent: 'head', cubes: [] },
      { n: 'right_ear_cube', pivot: [-0.5, 0, -0.6], rot: [0.1886, -0.3864, -0.0718], parent: 'right_ear', cubes: [{ o: [-2, -3, 0], s: [2, 5, 0], uv: [43, 10] }] },
      { n: 'left_ear', pivot: [1, -2, 0], parent: 'head', cubes: [] },
      { n: 'left_ear_cube', pivot: [0.5, 1, -0.6], rot: [0.1886, 0.3864, 0.0718], parent: 'left_ear', cubes: [{ o: [0, -3, 0], s: [2, 5, 0], uv: [47, 10] }] },
      { n: 'right_hind_leg', pivot: [-2, 21, 4], cubes: [{ o: [-1, 0, -1], s: [2, 3, 2], uv: [51, 31] }] },
      { n: 'left_hind_leg', pivot: [2, 21, 4], cubes: [{ o: [-1, 0, -1], s: [2, 3, 2], uv: [42, 31] }] },
      { n: 'right_front_leg', pivot: [-2, 21, -4], cubes: [{ o: [-1, 0, -1], s: [2, 3, 2], uv: [51, 43] }] },
      { n: 'left_front_leg', pivot: [2, 21, -4], cubes: [{ o: [-1, 0, -1], s: [2, 3, 2], uv: [42, 43] }] },
      { n: 'ball', pivot: [0, 24, 0], cubes: [{ o: [-5, -10, -6], s: [10, 10, 10], uv: [0, 0] }] },
    ],
  },
  mossnout: {
    key: 'mossnout', main: 'sniffer', texW: 192, texH: 192, height: 2.09, modelH: 33.5, rig: 'wild',
    parts: [
      { n: 'bone', pivot: [0, 5, 0], cubes: [] },
      { n: 'body', pivot: [0, 0, 0], parent: 'bone', cubes: [{ o: [-12.5, -14, -20], s: [25, 29, 40], uv: [62, 68] }, { o: [-12.5, -14, -20], s: [25, 24, 40], uv: [62, 0], inf: 0.5 }, { o: [-12.5, 12, -20], s: [25, 0, 40], uv: [87, 68] }] },
      { n: 'right_front_leg', pivot: [-7.5, 10, -15], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [32, 87] }] },
      { n: 'right_mid_leg', pivot: [-7.5, 10, 0], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [32, 105] }] },
      { n: 'right_hind_leg', pivot: [-7.5, 10, 15], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [32, 123] }] },
      { n: 'left_front_leg', pivot: [7.5, 10, -15], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [0, 87] }] },
      { n: 'left_mid_leg', pivot: [7.5, 10, 0], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [0, 105] }] },
      { n: 'left_hind_leg', pivot: [7.5, 10, 15], parent: 'bone', cubes: [{ o: [-3.5, -1, -4], s: [7, 10, 8], uv: [0, 123] }] },
      { n: 'head', pivot: [0, 6.5, -19.48], parent: 'body', cubes: [{ o: [-6.5, -7.5, -11.5], s: [13, 18, 11], uv: [8, 15] }, { o: [-6.5, 7.5, -11.5], s: [13, 0, 11], uv: [8, 4] }] },
      { n: 'left_ear', pivot: [6.51, -7.5, -4.51], parent: 'head', cubes: [{ o: [0, 0, -3], s: [1, 19, 7], uv: [2, 0] }] },
      { n: 'right_ear', pivot: [-6.51, -7.5, -4.51], parent: 'head', cubes: [{ o: [-1, 0, -3], s: [1, 19, 7], uv: [48, 0] }] },
      { n: 'nose', pivot: [0, -4.5, -11.5], parent: 'head', cubes: [{ o: [-6.5, -2, -9], s: [13, 2, 9], uv: [10, 45] }] },
      { n: 'lower_beak', pivot: [0, 2.5, -12.5], parent: 'head', cubes: [{ o: [-6.5, -7, -8], s: [13, 12, 9], uv: [10, 57] }] },
    ],
  },
  chimewisp: {
    key: 'chimewisp', main: 'allay', texW: 32, texH: 32, height: 0.6, modelH: 9.5, rig: 'wild',
    parts: [
      { n: 'root', pivot: [0, 23.5, 0], cubes: [] },
      { n: 'head', pivot: [0, -3.99, 0], parent: 'root', cubes: [{ o: [-2.5, -5, -2.5], s: [5, 5, 5], uv: [0, 0] }] },
      { n: 'body', pivot: [0, -4, 0], parent: 'root', cubes: [{ o: [-1.5, 0, -1], s: [3, 4, 2], uv: [0, 10] }, { o: [-1.5, 0, -1], s: [3, 5, 2], uv: [0, 16], inf: -0.2 }] },
      { n: 'right_arm', pivot: [-1.75, 0.5, 0], parent: 'body', cubes: [{ o: [-0.75, -0.5, -1], s: [1, 4, 2], uv: [23, 0], inf: -0.01 }] },
      { n: 'left_arm', pivot: [1.75, 0.5, 0], parent: 'body', cubes: [{ o: [-0.25, -0.5, -1], s: [1, 4, 2], uv: [23, 6], inf: -0.01 }] },
      { n: 'right_wing', pivot: [-0.5, 0, 0.6], parent: 'body', cubes: [{ o: [0, 1, 0], s: [0, 5, 8], uv: [16, 14] }] },
      { n: 'left_wing', pivot: [0.5, 0, 0.6], parent: 'body', cubes: [{ o: [0, 1, 0], s: [0, 5, 8], uv: [16, 14] }] },
    ],
  },
  spitwool: {
    key: 'spitwool', main: 'llama_creamy', texW: 128, texH: 64, height: 2.25, modelH: 36, rig: 'equine',
    parts: [
      { n: 'head', pivot: [0, 7, -6], cubes: [{ o: [-2, -14, -10], s: [4, 4, 9], uv: [0, 0] }, { o: [-4, -16, -6], s: [8, 18, 6], uv: [0, 14] }, { o: [-4, -19, -4], s: [3, 3, 2], uv: [17, 0] }, { o: [1, -19, -4], s: [3, 3, 2], uv: [17, 0] }] },
      { n: 'body', pivot: [0, 5, 2], rot: [P2, 0, 0], cubes: [{ o: [-6, -10, -7], s: [12, 18, 10], uv: [29, 0] }] },
      { n: 'right_chest', pivot: [-8.5, 3, 3], rot: [0, P2, 0], cubes: [{ o: [-3, 0, 0], s: [8, 8, 3], uv: [45, 28] }] },
      { n: 'left_chest', pivot: [5.5, 3, 3], rot: [0, P2, 0], cubes: [{ o: [-3, 0, 0], s: [8, 8, 3], uv: [45, 41] }] },
      { n: 'right_hind_leg', pivot: [-3.5, 10, 6], cubes: [{ o: [-2, 0, -2], s: [4, 14, 4], uv: [29, 29] }] },
      { n: 'left_hind_leg', pivot: [3.5, 10, 6], cubes: [{ o: [-2, 0, -2], s: [4, 14, 4], uv: [29, 29] }] },
      { n: 'right_front_leg', pivot: [-3.5, 10, -5], cubes: [{ o: [-2, 0, -2], s: [4, 14, 4], uv: [29, 29] }] },
      { n: 'left_front_leg', pivot: [3.5, 10, -5], cubes: [{ o: [-2, 0, -2], s: [4, 14, 4], uv: [29, 29] }] },
    ],
  },
  dunestrider: {
    key: 'dunestrider', main: 'camel', texW: 128, texH: 128, height: 2.75, modelH: 44, rig: 'equine',
    parts: [
      { n: 'body', pivot: [0, 4, 9.5], cubes: [{ o: [-7.5, -12, -23.5], s: [15, 12, 27], uv: [0, 25] }] },
      { n: 'hump', pivot: [0, -12, -10], parent: 'body', cubes: [{ o: [-4.5, -5, -5.5], s: [9, 5, 11], uv: [74, 0] }] },
      { n: 'tail', pivot: [0, -9, 3.5], parent: 'body', cubes: [{ o: [-1.5, 0, 0], s: [3, 14, 0], uv: [122, 0] }] },
      { n: 'head', pivot: [0, -3, -19.5], parent: 'body', cubes: [{ o: [-3.5, -7, -15], s: [7, 8, 19], uv: [60, 24] }, { o: [-3.5, -21, -15], s: [7, 14, 7], uv: [21, 0] }, { o: [-2.5, -21, -21], s: [5, 5, 6], uv: [50, 0] }] },
      { n: 'left_ear', pivot: [3, -21, -9.5], parent: 'head', cubes: [{ o: [-0.5, 0.5, -1], s: [3, 1, 2], uv: [45, 0] }] },
      { n: 'right_ear', pivot: [-3, -21, -9.5], parent: 'head', cubes: [{ o: [-2.5, 0.5, -1], s: [3, 1, 2], uv: [67, 0] }] },
      { n: 'left_hind_leg', pivot: [4.9, 1, 9.5], cubes: [{ o: [-2.5, 2, -2.5], s: [5, 21, 5], uv: [58, 16] }] },
      { n: 'right_hind_leg', pivot: [-4.9, 1, 9.5], cubes: [{ o: [-2.5, 2, -2.5], s: [5, 21, 5], uv: [94, 16] }] },
      { n: 'left_front_leg', pivot: [4.9, 1, -10.5], cubes: [{ o: [-2.5, 2, -2.5], s: [5, 21, 5], uv: [0, 0] }] },
      { n: 'right_front_leg', pivot: [-4.9, 1, -10.5], cubes: [{ o: [-2.5, 2, -2.5], s: [5, 21, 5], uv: [0, 26] }] },
    ],
  },
};
WILD_SPECS.wayfarer = { ...(VANILLA.villager as VanillaSpec), key: 'wayfarer', main: 'wandering_trader' };
Object.assign(VANILLA, WILD_SPECS);

const illagerParts = (): VPart[] => [
  { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -10, -4], s: [8, 10, 8], uv: [0, 0] }] },
  { n: 'nose', pivot: [0, -2, 0], parent: 'head', cubes: [{ o: [-1, -1, -6], s: [2, 4, 2], uv: [24, 0] }] },
  { n: 'body', pivot: [0, 0, 0], cubes: [{ o: [-4, 0, -3], s: [8, 12, 6], uv: [16, 20] }, { o: [-4, 0, -3], s: [8, 20, 6], uv: [0, 38], inf: 0.5 }] },
  { n: 'arms', pivot: [0, 3, -1], rot: [-0.75, 0, 0], cubes: [{ o: [-8, -2, -2], s: [4, 8, 4], uv: [44, 22] }, { o: [4, -2, -2], s: [4, 8, 4], uv: [44, 22], mirror: true }, { o: [-4, 2, -2], s: [8, 4, 4], uv: [40, 38] }] },
  { n: 'right_leg', pivot: [-2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22] }] },
  { n: 'left_leg', pivot: [2, 12, 0], cubes: [{ o: [-2, 0, -2], s: [4, 12, 4], uv: [0, 22], mirror: true }] },
  { n: 'right_arm', pivot: [-5, 2, 0], cubes: [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 46] }] },
  { n: 'left_arm', pivot: [5, 2, 0], cubes: [{ o: [-1, -2, -2], s: [4, 12, 4], uv: [40, 46], mirror: true }] },
];
const illager = (key: string, main: EntityTexKey): VanillaSpec => ({ key, main, texH: 64, height: 1.95, modelH: 34, rig: 'illager', parts: illagerParts() });
const HORN = 1.0995574;
export const RAID_SPECS: Partial<Record<MobType, VanillaSpec>> = {
  bolthand: illager('bolthand', 'pillager'),
  cleaver: illager('cleaver', 'vindicator'),
  fangcaller: illager('fangcaller', 'evoker'),
  hexling: {
    key: 'hexling', main: 'vex', texW: 32, texH: 32, height: 0.5625, modelH: 9, rig: 'illager',
    parts: [
      { n: 'body', pivot: [0, 20, 0], rot: [0.15707964, 0, 0], cubes: [{ o: [-1.5, 0, -1], s: [3, 4, 2], uv: [0, 10] }, { o: [-1.5, 1, -1], s: [3, 5, 2], uv: [0, 16], inf: -0.2 }] },
      { n: 'head', pivot: [0, 20, 0], cubes: [{ o: [-2.5, -5, -2.5], s: [5, 5, 5], uv: [0, 0] }] },
      { n: 'right_arm', parent: 'body', pivot: [-1.75, 0.25, 0], cubes: [{ o: [-1.25, -0.5, -1], s: [2, 4, 2], uv: [23, 0], inf: -0.1 }] },
      { n: 'left_arm', parent: 'body', pivot: [1.75, 0.25, 0], cubes: [{ o: [-0.75, -0.5, -1], s: [2, 4, 2], uv: [23, 6], inf: -0.1 }] },
      { n: 'left_wing', parent: 'body', pivot: [0.5, 1, 1], cubes: [{ o: [0, 0, 0], s: [8, 5, 0], uv: [16, 22], mirror: true }] },
      { n: 'right_wing', parent: 'body', pivot: [-0.5, 1, 1], cubes: [{ o: [-8, 0, 0], s: [8, 5, 0], uv: [16, 22] }] },
    ],
  },
  gorehorn: {
    key: 'gorehorn', main: 'ravager', texW: 128, texH: 128, height: 2.2, modelH: 35, rig: 'illager',
    parts: [
      { n: 'neck', pivot: [0, -7, 5.5], cubes: [{ o: [-5, -1, -18], s: [10, 10, 18], uv: [68, 73] }] },
      { n: 'head', parent: 'neck', pivot: [0, 16, -17], cubes: [{ o: [-8, -20, -14], s: [16, 20, 16], uv: [0, 0] }, { o: [-2, -6, -18], s: [4, 8, 4], uv: [0, 0] }] },
      { n: 'right_horn', parent: 'head', pivot: [-10, -14, -8], rot: [HORN, 0, 0], cubes: [{ o: [0, -14, -2], s: [2, 14, 4], uv: [74, 55] }] },
      { n: 'left_horn', parent: 'head', pivot: [8, -14, -8], rot: [HORN, 0, 0], cubes: [{ o: [0, -14, -2], s: [2, 14, 4], uv: [74, 55], mirror: true }] },
      { n: 'mouth', parent: 'head', pivot: [0, -2, 2], cubes: [{ o: [-8, 0, -16], s: [16, 3, 16], uv: [0, 36] }] },
      { n: 'body', pivot: [0, 1, 2], rot: [HALF_PI, 0, 0], cubes: [{ o: [-7, -10, -7], s: [14, 16, 20], uv: [0, 55] }, { o: [-6, 6, -7], s: [12, 13, 18], uv: [0, 91] }] },
      { n: 'right_hind_leg', pivot: [-8, -13, 18], cubes: [{ o: [-4, 0, -4], s: [8, 37, 8], uv: [96, 0] }] },
      { n: 'left_hind_leg', pivot: [8, -13, 18], cubes: [{ o: [-4, 0, -4], s: [8, 37, 8], uv: [96, 0], mirror: true }] },
      { n: 'right_front_leg', pivot: [-8, -13, -5], cubes: [{ o: [-4, 0, -4], s: [8, 37, 8], uv: [64, 0] }] },
      { n: 'left_front_leg', pivot: [8, -13, -5], cubes: [{ o: [-4, 0, -4], s: [8, 37, 8], uv: [64, 0], mirror: true }] },
    ],
  },
};
Object.assign(VANILLA, RAID_SPECS);

const glowCopy = (parts: VPart[]): VPart[] => parts.map((p) => ({ ...p, cubes: [...p.cubes, ...p.cubes.map((c) => ({ ...c, layer: 'emissive' as const }))] }));
export const ECHO_SPECS: Partial<Record<MobType, VanillaSpec>> = {
  echomaw: {
    key: 'echomaw', main: 'warden', overlay: 'warden_glow', texW: 128, texH: 128, height: 2.9, modelH: 46.4, rig: 'echo',
    parts: glowCopy([
      { n: 'body', pivot: [0, 3, 0], cubes: [{ o: [-9, -13, -4], s: [18, 21, 11], uv: [0, 0] }] },
      { n: 'right_ribcage', parent: 'body', pivot: [-7, -2, -4], cubes: [{ o: [-2, -11, -0.1], s: [9, 21, 0], uv: [90, 11] }] },
      { n: 'left_ribcage', parent: 'body', pivot: [7, -2, -4], cubes: [{ o: [-7, -11, -0.1], s: [9, 21, 0], uv: [90, 11], mirror: true }] },
      { n: 'head', parent: 'body', pivot: [0, -13, 0], cubes: [{ o: [-8, -16, -5], s: [16, 16, 10], uv: [0, 32] }] },
      { n: 'right_tendril', parent: 'head', pivot: [-8, -12, 0], cubes: [{ o: [-16, -13, 0], s: [16, 16, 0], uv: [52, 32] }] },
      { n: 'left_tendril', parent: 'head', pivot: [8, -12, 0], cubes: [{ o: [0, -13, 0], s: [16, 16, 0], uv: [58, 0] }] },
      { n: 'right_arm', parent: 'body', pivot: [-13, -13, 1], cubes: [{ o: [-4, 0, -4], s: [8, 28, 8], uv: [44, 50] }] },
      { n: 'left_arm', parent: 'body', pivot: [13, -13, 1], cubes: [{ o: [-4, 0, -4], s: [8, 28, 8], uv: [0, 58] }] },
      { n: 'right_leg', pivot: [-5.9, 11, 0], cubes: [{ o: [-3.1, 0, -3], s: [6, 13, 6], uv: [76, 48] }] },
      { n: 'left_leg', pivot: [5.9, 11, 0], cubes: [{ o: [-2.9, 0, -3], s: [6, 13, 6], uv: [76, 76] }] },
    ]),
  },
  cogling: {
    key: 'cogling', main: 'copper_golem', overlay: 'copper_golem_eyes', texH: 64, height: 1.4375, modelH: 23, rig: 'echo',
    parts: glowCopy([
      { n: 'body', pivot: [0, 13, 0], cubes: [{ o: [-4, 0, -3], s: [8, 6, 6], uv: [0, 15] }] },
      { n: 'head', pivot: [0, 13, 0], cubes: [{ o: [-4, -5, -5], s: [8, 5, 10], uv: [0, 0] }, { o: [-1, -2, -7], s: [2, 4, 2], uv: [37, 8] }, { o: [-1, -8, -1], s: [2, 3, 2], uv: [56, 0] }, { o: [-2, -12, -2], s: [4, 4, 4], uv: [37, 0] }] },
      { n: 'right_arm', pivot: [-5.5, 13, 0], cubes: [{ o: [-1.5, 0, -2], s: [3, 10, 4], uv: [36, 16] }] },
      { n: 'left_arm', pivot: [5.5, 13, 0], cubes: [{ o: [-1.5, 0, -2], s: [3, 10, 4], uv: [50, 16] }] },
      { n: 'right_leg', pivot: [-2, 19, 0], cubes: [{ o: [-2, 0, -2], s: [4, 5, 4], uv: [0, 27] }] },
      { n: 'left_leg', pivot: [2, 19, 0], cubes: [{ o: [-2, 0, -2], s: [4, 5, 4], uv: [16, 27] }] },
    ]),
  },
};
Object.assign(VANILLA, ECHO_SPECS);

const ghastTentacles = (): VPart[] => [9, 13, 11, 10, 14, 8, 12, 9, 11].map((len, i) => ({ n: `tentacle${i}`, pivot: [((i % 3) - (Math.floor(i / 3) % 2) * 0.5 + 0.25 - 1) * 5, 23, (Math.floor(i / 3) - 1) * 5] as V3, cubes: [{ o: [-1, 0, -1] as V3, s: [2, len, 2] as V3, uv: [0, 0] as [number, number] }] }));
const RIB = Math.cos(0.2) * 10, RIBZ = Math.sin(0.2) * 10;
export const VEIL_SPECS: Partial<Record<MobType, VanillaSpec>> = {
  gnarlwatch: {
    key: 'gnarlwatch', main: 'creaking', overlay: 'creaking_eyes', texH: 64, height: 2.7, modelH: 44, rig: 'veil',
    parts: glowCopy([
      { n: 'upper_body', pivot: [-1, 5, 0], cubes: [] },
      { n: 'head', parent: 'upper_body', pivot: [-3, -11, 0], cubes: [{ o: [-3, -10, -3], s: [6, 10, 6], uv: [0, 0] }, { o: [-3, -13, -3], s: [6, 3, 6], uv: [28, 31] }, { o: [3, -13, 0], s: [9, 14, 0], uv: [12, 40] }, { o: [-12, -14, 0], s: [9, 14, 0], uv: [34, 12] }] },
      { n: 'body', parent: 'upper_body', pivot: [0, -7, 1], cubes: [{ o: [0, -3, -3], s: [6, 13, 5], uv: [0, 16] }, { o: [-6, -4, -3], s: [6, 7, 5], uv: [24, 0] }] },
      { n: 'right_arm', parent: 'upper_body', pivot: [-7, -9.5, 1.5], cubes: [{ o: [-1.5, -1.5, -1.5], s: [3, 21, 3], uv: [22, 13] }, { o: [-1.5, 19.5, -1.5], s: [3, 4, 3], uv: [46, 0] }] },
      { n: 'left_arm', parent: 'upper_body', pivot: [6, -9, 0.5], cubes: [{ o: [0, -1, -1.5], s: [3, 16, 3], uv: [30, 40] }, { o: [0, -5, -1.5], s: [3, 4, 3], uv: [52, 12] }, { o: [0, 15, -1.5], s: [3, 4, 3], uv: [52, 19] }] },
      { n: 'left_leg', pivot: [1.5, 8, 0.5], cubes: [{ o: [-1.5, 0, -1.5], s: [3, 16, 3], uv: [42, 40] }, { o: [-1.5, 15.7, -4.5], s: [5, 0, 9], uv: [45, 55] }] },
      { n: 'right_leg', pivot: [-1, 6.5, 0.5], cubes: [{ o: [-3, -1.5, -1.5], s: [3, 19, 3], uv: [0, 34] }, { o: [-5, 17.2, -4.5], s: [5, 0, 9], uv: [45, 46] }, { o: [-3, -4.5, -1.5], s: [3, 3, 3], uv: [12, 34] }] },
    ]),
  },
  driftling: {
    key: 'driftling', main: 'happy_ghast_baby', texW: 64, texH: 64, height: 1, modelH: 16, rig: 'ghast',
    parts: [{ n: 'body', pivot: [0, 16, 0], cubes: [{ o: [-8, -8, -8], s: [16, 16, 16], uv: [0, 0] }] }, ...ghastTentacles()],
  },
  cloudhulk: {
    key: 'cloudhulk', main: 'happy_ghast', texW: 64, texH: 64, height: 4, modelH: 16, rig: 'ghast',
    parts: [{ n: 'body', pivot: [0, 16, 0], cubes: [{ o: [-8, -8, -8], s: [16, 16, 16], uv: [0, 0] }] }, ...ghastTentacles()],
  },
  blightking: {
    key: 'blightking', main: 'wither', texH: 64, height: 3.5, modelH: 28, rig: 'veil',
    parts: [
      { n: 'shoulders', pivot: [0, 0, 0], cubes: [{ o: [-10, 3.9, -0.5], s: [20, 3, 3], uv: [0, 16] }] },
      { n: 'ribcage', pivot: [-2, 6.9, -0.5], rot: [0.2, 0, 0], cubes: [{ o: [0, 0, 0], s: [3, 10, 3], uv: [0, 22] }, { o: [-4, 1.5, 0.5], s: [11, 2, 2], uv: [24, 22] }, { o: [-4, 4, 0.5], s: [11, 2, 2], uv: [24, 22] }, { o: [-4, 6.5, 0.5], s: [11, 2, 2], uv: [24, 22] }] },
      { n: 'tail', pivot: [-2, 6.9 + RIB, -0.5 + RIBZ], rot: [0.83, 0, 0], cubes: [{ o: [0, 0, 0], s: [3, 6, 3], uv: [12, 22] }] },
      { n: 'head', pivot: [0, 0, 0], cubes: [{ o: [-4, -4, -4], s: [8, 8, 8], uv: [0, 0] }] },
      { n: 'right_head', pivot: [-8, 4, 0], cubes: [{ o: [-4, -4, -4], s: [6, 6, 6], uv: [32, 0] }] },
      { n: 'left_head', pivot: [10, 4, 0], cubes: [{ o: [-4, -4, -4], s: [6, 6, 6], uv: [32, 0] }] },
    ],
  },
};
Object.assign(VANILLA, VEIL_SPECS);

export function harnessSpec(base: VanillaSpec, color: string): VanillaSpec {
  return { ...base, overlay: `harness_${color}`, parts: base.parts.map((p) => (p.n === 'body' ? { ...p, cubes: [...p.cubes, { o: [-8, -8, -8], s: [16, 16, 16], uv: [0, 0], inf: 0.5, layer: 'overlay' }] } : p)) };
}

export function armorSpec(base: VanillaSpec): VanillaSpec {
  return { ...base, overlay: 'wither_armor', parts: base.parts.map((p) => ({ ...p, cubes: [...p.cubes, ...p.cubes.map((c) => ({ ...c, inf: 0.5, layer: 'overlay' as const }))] })) };
}

export function creakJerk(t: number): { head: [number, number]; body: [number, number]; arms: [number, number] } {
  const step = Math.floor(t / 3), grow = Math.min(1, 0.35 + t / 45);
  const r = (n: number) => { const x = Math.sin(step * 12.9898 + n * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const on = r(9) > -0.2 ? 1 : 0.25;
  return { head: [r(1) * 0.55 * grow * on, r(2) * 0.3 * grow * on], body: [r(3) * 0.22 * grow * on, r(4) * 0.15 * grow * on], arms: [Math.abs(r(5)) * 0.5 * grow * on, Math.abs(r(6)) * 0.5 * grow * on] };
}

function veilPose(spec: VanillaSpec, g: (n: string) => THREE.Object3D | undefined, s: AnimState): void {
  const c = Math.cos, sn = Math.sin, PI = Math.PI, eb = s.eb ?? 0;
  if (spec.key === 'gnarlwatch') {
    if (eb & 1) return;
    const a = c(s.ls * 0.6662) * 1.2 * s.amt, b = c(s.ls * 0.6662 + PI) * 1.2 * s.amt;
    const set = (n: string, v: number) => { const o = g(n); if (o) o.rotation.x += v; };
    set('right_leg', a); set('left_leg', b); set('right_arm', b * 0.8); set('left_arm', a * 0.8);
    if (s.attack > 0) { set('right_arm', -1.4 * s.attack); set('left_arm', -1.4 * s.attack); }
    const head = g('head');
    if (eb & 8 && s.twitch) {
      const j = creakJerk(s.twitch), ub = g('upper_body'), ra = g('right_arm'), la = g('left_arm');
      if (head) { head.rotation.z += j.head[0]; head.rotation.x += j.head[1]; }
      if (ub) { ub.rotation.z += j.body[0]; ub.rotation.x += j.body[1]; }
      if (ra) ra.rotation.z += j.arms[0]; if (la) la.rotation.z -= j.arms[1];
      return;
    }
    if (head && eb & 2) head.rotation.z += sn(s.age * 1.7) * 0.25;
    return;
  }
  if (spec.key === 'blightking') {
    const r = g('right_head'), l = g('left_head'), t = g('tail'), rib = g('ribcage');
    if (r) { r.rotation.y += sn(s.age * 0.05) * 0.4; r.rotation.x += sn(s.age * 0.07) * 0.2; }
    if (l) { l.rotation.y += sn(s.age * 0.06 + 1) * 0.4; l.rotation.x += sn(s.age * 0.05 + 2) * 0.2; }
    if (rib) rib.rotation.x = (0.065 + 0.05 * c(s.age * 0.1)) * PI;
    if (t) t.rotation.x = (0.265 + 0.1 * c(s.age * 0.1)) * PI;
  }
}

export function buildVanilla(spec: VanillaSpec, mainMat: THREE.ShaderMaterial, overlayMat: THREE.ShaderMaterial | null, emissiveMat: THREE.ShaderMaterial | null): { obj: THREE.Group; parts: Map<string, THREE.Object3D>; rig: Map<string, RigPart> } {
  const obj = new THREE.Group();
  const root = new THREE.Group();
  const k = (spec.height * 16) / spec.modelH;
  root.scale.set(-k / 16, -k / 16, k / 16);
  root.position.y = (24 * k) / 16;
  obj.add(root);
  const parts = new Map<string, THREE.Object3D>();
  const rig = new Map<string, RigPart>();
  for (const p of spec.parts) {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'ZYX';
    pivot.position.set(...p.pivot);
    if (p.rot) pivot.rotation.set(...p.rot);
    for (const [layer, mat] of [['main', mainMat], ['overlay', overlayMat], ['emissive', emissiveMat]] as const) {
      if (!mat) continue;
      const g = partGeometry(spec, p, layer === 'main' ? 'main' : layer);
      if (g) pivot.add(new THREE.Mesh(g, mat));
    }
    (p.parent ? parts.get(p.parent) ?? root : root).add(pivot);
    parts.set(p.n, pivot);
    rig.set(p.n, { obj: pivot, pos: pivot.position.clone(), rot: pivot.rotation.clone() });
  }
  return { obj, parts, rig };
}

export interface AnimState { reach?: number; twitch?: number; sit?: boolean; ls: number; amt: number; age: number; pitch: number; aggressive: boolean; attack: number; crouch: boolean; type: string; swim?: number; crawl?: boolean; riding?: boolean; squish?: number; cold?: boolean; headYaw?: number; headPitch?: number; wing?: number; holdR?: boolean; holdL?: boolean; xbow?: boolean; lance?: boolean; peek?: number; ib?: number; eb?: number; }

function reset(rig: Map<string, RigPart>): void {
  for (const r of rig.values()) { r.obj.position.copy(r.pos); r.obj.rotation.copy(r.rot); }
}

export function animateVanilla(spec: VanillaSpec, rig: Map<string, RigPart>, s: AnimState): void {
  reset(rig);
  const g = (n: string) => rig.get(n)?.obj;
  const c = Math.cos, sn = Math.sin, PI = Math.PI;
  const head = g('head');
  if (head) { head.rotation.x += -s.pitch - (s.headPitch ?? 0); head.rotation.y -= s.headYaw ?? 0; }
  if (spec.rig === 'humanoid') {
    const ra = g('right_arm')!, la = g('left_arm')!, rl = g('right_leg')!, ll = g('left_leg')!, body = g('body')!;
    ra.rotation.x = c(s.ls * 0.6662 + PI) * s.amt;
    la.rotation.x = c(s.ls * 0.6662) * s.amt;
    rl.rotation.x = c(s.ls * 0.6662) * 1.4 * s.amt;
    ll.rotation.x = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
    if (s.holdR) ra.rotation.x = ra.rotation.x * 0.5 - PI / 10;
    if (s.holdL) la.rotation.x = la.rotation.x * 0.5 - PI / 10;
    if (s.type === 'hollowed' || s.type === 'dunehusk' || s.type === 'tidewretch' || s.type === 'rimewalker' || s.type === 'cinderhusk' || s.type === 'hollowkin') {
      const f = sn(s.attack * PI), f1 = sn((1 - (1 - s.attack) ** 2) * PI);
      const up = -PI / (s.aggressive ? 1.5 : 2.25);
      ra.rotation.set(up + f * 1.2 - f1 * 0.4, -(0.1 - f * 0.6), 0);
      la.rotation.set(up + f * 1.2 - f1 * 0.4, 0.1 - f * 0.6, 0);
    } else if ((s.type === 'rattlebone' || s.type === 'frostbone' || s.type === 'mossbone') && s.aggressive) {
      ra.rotation.set(-HALF_PI - s.pitch, -0.1, 0);
      la.rotation.set(-HALF_PI - s.pitch, 0.5, 0);
    } else if (s.attack > 0) {
      const by = sn(Math.sqrt(s.attack) * PI * 2) * 0.2;
      body.rotation.y = by;
      ra.rotation.y += by; la.rotation.y += by; la.rotation.x += by;
      let f = 1 - s.attack; f *= f; f *= f; f = 1 - f;
      const hx = head ? head.rotation.x : 0;
      ra.rotation.x -= sn(f * PI) * 1.2 + sn(s.attack * PI) * -(hx - 0.7) * 0.75;
      ra.rotation.y += by * 2;
      ra.rotation.z += sn(s.attack * PI) * -0.4;
    }
    if (s.xbow) { ra.rotation.set(-HALF_PI - s.pitch + 0.1, -0.3, 0); la.rotation.set(-1.5 - s.pitch, 0.6, 0); }
    else if (s.lance) ra.rotation.set(-1.15 - s.pitch * 0.8, -0.15, 0);
    const bob = c(s.age * 0.09) * 0.05 + 0.05, bx = sn(s.age * 0.067) * 0.05;
    ra.rotation.z += bob; la.rotation.z -= bob; ra.rotation.x += bx; la.rotation.x -= bx;
    if (s.riding) { rl.rotation.x = -1.4; ll.rotation.x = -1.4; rl.rotation.z = 0.15; ll.rotation.z = -0.15; ra.rotation.x = -0.4; la.rotation.x = -0.4; }
    const sw = s.swim ?? 0;
    if (sw > 0) {
      const t = s.crawl ? s.ls * 0.5 : s.age * 0.16;
      const stroke = (1 - c(t)) / 2;
      const mixTo = (o: { rotation: { x: number; y: number; z: number } }, x: number, z: number) => { o.rotation.x += (x - o.rotation.x) * sw; o.rotation.z += (z - o.rotation.z) * sw; };
      mixTo(ra, -PI + PI * stroke, sn(t) * 0.9 + 0.2);
      mixTo(la, -PI + PI * stroke, -(sn(t) * 0.9 + 0.2));
      const kick = s.crawl ? s.ls * 0.5 : s.age * 0.5;
      mixTo(rl, sn(kick) * 0.35, 0);
      mixTo(ll, -sn(kick) * 0.35, 0);
      if (head) head.rotation.x += (-0.9 - head.rotation.x) * sw * 0.8;
    }
    if (s.type === 'voidstalker') {
      for (const o of [ra, la, rl, ll]) o.rotation.x = Math.max(-0.4, Math.min(0.4, o.rotation.x * 0.5));
      if (s.aggressive && head) head.position.y -= 5;
    }
    if (s.type === 'piglin' || s.type === 'piglin_brute' || s.type === 'cinderhusk') {
      const le = g('left_ear'), re = g('right_ear'), f1 = s.age * 0.1 + s.ls * 0.5, f2 = 0.08 + s.amt * 0.4;
      if (le) le.rotation.z = -PI / 6 - c(f1 * 1.2) * f2;
      if (re) re.rotation.z = PI / 6 + c(f1) * f2;
    }
    if (s.crouch) {
      body.rotation.x = 0.5; ra.rotation.x += 0.4; la.rotation.x += 0.4;
      rl.position.z = 4; ll.position.z = 4; rl.position.y = 12.2; ll.position.y = 12.2;
      if (head) head.position.y = 4.2;
      body.position.y = 3.2; ra.position.y = 5.2; la.position.y = 5.2;
    }
  } else if (spec.rig === 'blaze') {
    const t = s.age;
    let a = t * PI * -0.1;
    for (let i = 0; i < 4; i++) { const r = g(`rod${i}`); if (r) r.position.set(c(a) * 9 - 1, -2 + c((i * 2 + t) * 0.25), sn(a) * 9 - 1); a += PI / 2; }
    a = PI / 4 + t * PI * 0.03;
    for (let i = 4; i < 8; i++) { const r = g(`rod${i}`); if (r) r.position.set(c(a) * 7 - 1, 2 + c((i * 2 + t) * 0.25), sn(a) * 7 - 1); a += PI / 2; }
    a = 0.47123894 + t * PI * -0.05;
    for (let i = 8; i < 12; i++) { const r = g(`rod${i}`); if (r) r.position.set(c(a) * 5 - 1, 11 + c((i * 1.5 + t) * 0.5), sn(a) * 5 - 1); a += PI / 2; }
  } else if (spec.rig === 'shulker') {
    const peek = s.peek ?? 0, lid = g('lid');
    const f1 = (0.5 + peek) * PI, f2 = -1 + sn(f1);
    const f3 = f1 > PI ? sn(s.age * 0.1) * 0.7 : 0;
    if (lid) { lid.position.y = 16 + sn(f1) * 8 + f3; lid.rotation.y = peek > 0.3 ? f2 * f2 * f2 * f2 * PI * 0.125 : 0; }
  } else if (spec.rig === 'ghast') {
    for (let i = 0; i < 9; i++) { const t = g(`tentacle${i}`); if (t) t.rotation.x = 0.2 * sn(s.age * 0.3 + i) + 0.4; }
  } else if (spec.rig === 'magma') {
    const sq = s.squish ?? 0;
    for (let i = 0; i < 8; i++) { const p = g(`cube${i}`); if (p) p.position.y += -(4 - i) * Math.max(0, sq) * 1.7; }
  } else if (spec.rig === 'strider') {
    const L = s.ls * 0.6662, a = Math.min(s.amt, 0.25) * 4;
    const rl = g('right_leg')!, ll = g('left_leg')!, body = g('body')!;
    rl.rotation.x = sn(L * 1.5) * 2 * a * 0.5; ll.rotation.x = sn(L * 1.5 + PI) * 2 * a * 0.5;
    rl.rotation.z = 0.17453292 * c(L * 1.5) * a; ll.rotation.z = 0.17453292 * c(L * 1.5 + PI) * a;
    body.position.y -= 2 * c(L * 1.5) * 2 * a * 0.5;
    const sh = s.cold ? sn(s.age * 1.7) * 0.05 : 0;
    body.rotation.z = sh;
    const wave = (n: string, o: number) => { const p = g(n); if (p) p.rotation.x = 0.1 * sn(s.age * 0.4 + o) + (s.cold ? 0.3 : 0); };
    ['right_bottom_bristle', 'right_middle_bristle', 'right_top_bristle', 'left_top_bristle', 'left_middle_bristle', 'left_bottom_bristle'].forEach((n, i) => wave(n, i));
  } else if (spec.rig === 'villager') {
    g('right_leg')!.rotation.x = c(s.ls * 0.6662) * 1.4 * s.amt * 0.5;
    g('left_leg')!.rotation.x = c(s.ls * 0.6662 + PI) * 1.4 * s.amt * 0.5;
    if (head && s.attack > 0 && (s.type === 'villager' || s.type === 'wayfarer')) { head.rotation.z = 0.3 * sn(0.45 * s.age); head.rotation.x = 0.4; }
  } else if (spec.rig === 'echo') {
    echoPose(spec, g, s);
  } else if (spec.rig === 'veil') {
    veilPose(spec, g, s);
  } else if (spec.rig === 'illager') {
    illagerPose(spec, g, s);
  } else if (spec.rig === 'quadruped' && (s.type === 'hoglin' || s.type === 'zoglin')) {
    const a = c(s.ls) * 1.2 * s.amt, b = c(s.ls + PI) * 1.2 * s.amt;
    g('right_front_leg')!.rotation.x = a; g('left_front_leg')!.rotation.x = b;
    g('right_hind_leg')!.rotation.x = b; g('left_hind_leg')!.rotation.x = a;
    const re = g('right_ear'), le = g('left_ear');
    if (re) re.rotation.z = -0.6981317 - s.amt * sn(s.ls);
    if (le) le.rotation.z = 0.6981317 + s.amt * sn(s.ls);
    if (head && s.attack > 0) { const t = 1 - Math.abs(1 - 2 * s.attack); head.rotation.x = 0.87266463 + (-0.34906584 - 0.87266463) * t; }
  } else if (spec.rig === 'quadruped') {
    const a = c(s.ls * 0.6662) * 1.4 * s.amt, b = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
    g('right_hind_leg')!.rotation.x = a; g('left_hind_leg')!.rotation.x = b;
    g('right_front_leg')!.rotation.x = b; g('left_front_leg')!.rotation.x = a;
  } else if (spec.rig === 'wild') {
    const a = c(s.ls * 0.6662) * 1.4 * s.amt, b = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
    for (const [n, v] of [['right_hind_leg', a], ['left_hind_leg', b], ['right_front_leg', b], ['left_front_leg', a], ['right_mid_leg', a], ['left_mid_leg', b], ['right_leg', a], ['left_leg', b]] as const) { const o = g(n); if (o) o.rotation.x = v; }
  } else if (spec.rig === 'equine') {
    const a = c(s.ls * 0.6662) * 0.8 * s.amt, b = c(s.ls * 0.6662 + PI) * 0.8 * s.amt;
    g('right_hind_leg')!.rotation.x += a; g('left_hind_leg')!.rotation.x += b;
    g('right_front_leg')!.rotation.x += b; g('left_front_leg')!.rotation.x += a;
    const tail = g('tail'); if (tail) tail.rotation.y = sn(s.age * 0.1) * 0.15 * (1 - s.amt);
    if (head) head.rotation.x += s.amt > 0.2 ? 0.15 : 0;
    if (s.attack > 0 && head) head.rotation.x -= sn(s.attack * PI) * 0.6;
  } else if (spec.rig === 'wolf' || spec.rig === 'cat') {
    const a = c(s.ls * 0.6662) * 1.4 * s.amt, b = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
    const rh = g('right_hind_leg')!, lh = g('left_hind_leg')!, rf = g('right_front_leg')!, lf = g('left_front_leg')!;
    if (spec.rig === 'cat') { lh.rotation.x = a / 1.4; rh.rotation.x = b / 1.4; lf.rotation.x = b / 1.4; rf.rotation.x = a / 1.4; }
    else { rh.rotation.x = a; lh.rotation.x = b; rf.rotation.x = b; lf.rotation.x = a; }
    const tail = g('tail');
    if (spec.rig === 'wolf') {
      if (tail) tail.rotation.y = s.aggressive ? 0 : c(s.ls * 0.6662) * 1.4 * s.amt;
      if (s.sit) {
        const ub = g('upper_body')!, body = g('body')!;
        ub.position.set(-1, 16, -3); ub.rotation.x = 1.2566371;
        body.position.set(0, 18, 0); body.rotation.x = PI / 4;
        if (tail) tail.position.set(-1, 21, 6);
        rh.position.set(-2.5, 22.7, 2); rh.rotation.x = 1.5 * PI;
        lh.position.set(0.5, 22.7, 2); lh.rotation.x = 1.5 * PI;
        rf.position.set(-2.49, 17, -4); rf.rotation.x = 5.811947;
        lf.position.set(0.51, 17, -4); lf.rotation.x = 5.811947;
      }
    } else {
      const t2 = g('tail2');
      if (tail) tail.rotation.x = 0.9 + sn(s.age * 0.05) * 0.1;
      if (t2) t2.rotation.x = 1.7278761 + PI / 4 * c(s.ls * 0.6662) * s.amt;
      if (s.sit) {
        const body = g('body')!;
        body.rotation.x = PI / 4; body.position.y -= 4; body.position.z += 5;
        if (head) { head.position.y -= 3.3; head.position.z += 1; }
        if (tail) { tail.position.y += 8; tail.position.z -= 2; tail.rotation.x = 1.7278761; }
        if (t2) { t2.position.y += 2; t2.position.z -= 0.8; t2.rotation.x = 2.670354; }
        rf.rotation.x = -0.15707964; lf.rotation.x = -0.15707964; rf.position.y = 15.8; lf.position.y = 15.8; rf.position.z = -7; lf.position.z = -7;
        rh.rotation.x = -HALF_PI; lh.rotation.x = -HALF_PI; rh.position.y = 21; lh.position.y = 21; rh.position.z = 1; lh.position.z = 1;
      }
    }
  } else if (spec.rig === 'golem') {
    const tri = triangleWave(s.ls, 13);
    g('right_leg')!.rotation.x = -1.5 * tri * s.amt; g('left_leg')!.rotation.x = 1.5 * tri * s.amt;
    const ra = g('right_arm')!, la = g('left_arm')!;
    if (s.attack > 0) { const t = triangleWave(10 * (1 - s.attack), 10); ra.rotation.x = -2 + 1.5 * t; la.rotation.x = -2 + 1.5 * t; }
    else { ra.rotation.x = (-0.2 + 1.5 * tri) * s.amt; la.rotation.x = (-0.2 - 1.5 * tri) * s.amt; }
  } else if (spec.rig === 'snowman') {
    const ub = g('upper_body'); if (ub) ub.rotation.y -= (s.headYaw ?? 0) * 0.25;
    const ra = g('right_arm'), la = g('left_arm');
    if (s.attack > 0) { if (ra) ra.rotation.x = sn(s.attack * PI) * 0.8; if (la) la.rotation.x = -sn(s.attack * PI) * 0.8; }
  } else if (spec.rig === 'silverfish') {
    for (let i = 0; i < 7; i++) { const p = g(`segment${i}`); if (p) { p.rotation.y = c(s.age * 0.9 + i * 0.15 * PI) * PI * 0.05 * (1 + Math.abs(i - 2)); p.position.x = sn(s.age * 0.9 + i * 0.15 * PI) * PI * 0.2 * Math.abs(i - 2); } }
    const l0 = g('layer0'), l1 = g('layer1'), l2 = g('layer2'), s2 = g('segment2'), s4 = g('segment4'), s1 = g('segment1');
    if (l0 && s2) { l0.rotation.y = s2.rotation.y; l0.position.x = s2.position.x; }
    if (l1 && s4) { l1.rotation.y = s4.rotation.y; l1.position.x = s4.position.x; }
    if (l2 && s1) { l2.rotation.y = s1.rotation.y; l2.position.x = s1.position.x; }
  } else if (spec.rig === 'phantom') {
    const f = s.age * 7.448451 * PI / 180, flap = c(f) * 16 * PI / 180;
    const lw = g('left_wing_base'), lt = g('left_wing_tip'), rw = g('right_wing_base'), rt = g('right_wing_tip'), tb = g('tail_base'), tt = g('tail_tip');
    if (lw) lw.rotation.z = flap; if (lt) lt.rotation.z = flap; if (rw) rw.rotation.z = -flap; if (rt) rt.rotation.z = -flap;
    if (tb) tb.rotation.x = -(5 + c(f * 2) * 5) * PI / 180; if (tt) tt.rotation.x = -(5 + c(f * 2) * 5) * PI / 180;
    if (head) head.rotation.x = 0.2;
  } else if (spec.rig === 'chicken') {
    g('right_leg')!.rotation.x = c(s.ls * 0.6662) * 1.4 * s.amt;
    g('left_leg')!.rotation.x = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
    const flap = s.wing ?? 0;
    g('right_wing')!.rotation.z += flap; g('left_wing')!.rotation.z -= flap;
  } else if (spec.rig === 'spider') {
    const L = s.ls * 0.6662;
    const yr = [0, PI, HALF_PI, PI * 1.5].map((o) => -(c(L * 2 + o) * 0.4) * s.amt);
    const zr = [0, PI, HALF_PI, PI * 1.5].map((o) => Math.abs(sn(L + o) * 0.4) * s.amt);
    SPIDER_LEGS.forEach(([n], i) => {
      const r = g(`right_${n}_leg`)!, l = g(`left_${n}_leg`)!;
      r.rotation.y += yr[i]; l.rotation.y -= yr[i];
      r.rotation.z += zr[i]; l.rotation.z -= zr[i];
    });
  }
}

const D = Math.PI / 180;

export function firstPersonArmMatrix(swing: number, out: THREE.Matrix4): THREE.Matrix4 {
  const sq = Math.sqrt(swing);
  const f2 = -0.3 * Math.sin(sq * Math.PI), f3 = 0.4 * Math.sin(sq * Math.PI * 2), f4 = -0.4 * Math.sin(swing * Math.PI);
  const f5 = Math.sin(swing * swing * Math.PI), f6 = Math.sin(sq * Math.PI);
  const m = new THREE.Matrix4(), t = new THREE.Matrix4();
  out.makeTranslation(f2 + 0.64, f3 - 0.6, f4 - 0.72);
  out.multiply(m.makeRotationY(45 * D)).multiply(m.makeRotationY(f6 * 70 * D)).multiply(m.makeRotationZ(-f5 * 20 * D));
  out.multiply(t.makeTranslation(-1, 3.6, 3.5));
  out.multiply(m.makeRotationZ(120 * D)).multiply(m.makeRotationX(200 * D)).multiply(m.makeRotationY(-135 * D));
  out.multiply(t.makeTranslation(5.6, 0, 0)).multiply(t.makeTranslation(-5 / 16, 2 / 16, 0)).multiply(m.makeScale(1 / 16, 1 / 16, 1 / 16));
  return out;
}

export type HeldKind = 'item' | 'handheld' | 'block' | 'shield' | 'shieldBlock' | 'rod' | 'crossbow' | 'spear';
interface HeldDisp { r: V3; t: V3; s: number; sz?: number }
const GEN: HeldDisp = { r: [0, -90, 25], t: [1.13, 3.2, 1.13], s: 0.68 };
const HELD_DISP: Record<HeldKind, { right: HeldDisp; left: HeldDisp }> = {
  item: { right: GEN, left: GEN },
  handheld: { right: GEN, left: { r: [0, 90, -25], t: [1.13, 3.2, 1.13], s: 0.68 } },
  rod: { right: { r: [0, 90, 25], t: [0, 1.6, 0.8], s: 0.68 }, left: { r: [0, -90, -25], t: [0, 1.6, 0.8], s: 0.68 } },
  block: { right: { r: [0, 45, 0], t: [0, 0, 0], s: 0.4 }, left: { r: [0, 225, 0], t: [0, 0, 0], s: 0.4 } },
  shield: { right: { r: [0, 180, 5], t: [-10, 1.75, -10], s: 1.25 }, left: { r: [0, 180, 5], t: [10, 0, -10], s: 1.25 } },
  shieldBlock: { right: { r: [0, 180, -5], t: [-15, 3.25, -11], s: 1.25 }, left: { r: [0, 180, -5], t: [5, 5, -11], s: 1.25 } },
  crossbow: { right: { r: [-90, 0, -55], t: [1.13, 3.2, 1.13], s: 0.68 }, left: { r: [-90, 0, 35], t: [1.13, 3.2, 1.13], s: 0.68 } },
  spear: { right: { r: [-20, 90, -35], t: [3.13, 2.0, 0.13], s: 1.36, sz: 0.68 }, left: { r: [-20, 90, -35], t: [3.13, 2.0, 0.13], s: 1.36, sz: 0.68 } },
};

export const SHIELD_CUBES: VCube[] = [{ o: [-6, -11, -2], s: [12, 22, 1], uv: [0, 0] }, { o: [-1, -3, -1], s: [2, 6, 6], uv: [26, 0] }];

export function heldItemMatrix(kind: HeldKind, left: boolean, swing: number, eat: number, out: THREE.Matrix4): THREE.Matrix4 {
  const i = left ? -1 : 1;
  const m = new THREE.Matrix4();
  out.identity();
  if (eat > 0) {
    const rem = Math.max(0, 1.6 - eat) * 20, f1 = rem / 32;
    if (f1 < 0.8) out.multiply(m.makeTranslation(0, Math.abs(Math.cos((rem / 4) * Math.PI) * 0.1), 0));
    const f3 = 1 - Math.pow(f1, 27);
    out.multiply(m.makeTranslation(f3 * 0.6 * i, f3 * -0.5, 0));
    out.multiply(m.makeRotationY(i * f3 * 90 * D)).multiply(m.makeRotationX(f3 * 10 * D)).multiply(m.makeRotationZ(i * f3 * 30 * D));
  } else if (swing > 0 && kind !== 'shieldBlock') {
    const sq = Math.sqrt(swing);
    out.multiply(m.makeTranslation(i * -0.4 * Math.sin(sq * Math.PI), 0.2 * Math.sin(sq * Math.PI * 2), -0.2 * Math.sin(swing * Math.PI)));
  }
  out.multiply(m.makeTranslation(i * 0.56, -0.52, -0.72));
  if (eat <= 0 && kind !== 'shieldBlock') {
    const f = Math.sin(swing * swing * Math.PI), f1 = Math.sin(Math.sqrt(swing) * Math.PI);
    out.multiply(m.makeRotationY(i * (45 - f * 20) * D)).multiply(m.makeRotationZ(i * f1 * -20 * D)).multiply(m.makeRotationX(f1 * -80 * D)).multiply(m.makeRotationY(i * -45 * D));
  }
  const d = left ? HELD_DISP[kind].left : HELD_DISP[kind].right;
  const ry = left ? -d.r[1] : d.r[1], rz = left ? -d.r[2] : d.r[2];
  out.multiply(m.makeTranslation((i * d.t[0]) / 16, d.t[1] / 16, d.t[2] / 16));
  out.multiply(m.makeRotationFromEuler(new THREE.Euler(d.r[0] * D, ry * D, rz * D, 'XYZ')));
  out.multiply(m.makeScale(d.s, d.s, d.sz ?? d.s));
  return out;
}

export const PLAYER_ARM_CUBES: VCube[] = [{ o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 16] }, { o: [-3, -2, -2], s: [4, 12, 4], uv: [40, 32], inf: 0.25 }];

VANILLA.zoglin = { ...VANILLA.hoglin!, key: 'zoglin', main: 'zoglin' };

function illagerPose(spec: VanillaSpec, g: (n: string) => THREE.Object3D | undefined, s: AnimState): void {
  const c = Math.cos, sn = Math.sin, PI = Math.PI, ib = s.ib ?? 0;
  const a = c(s.ls * 0.6662) * 1.4 * s.amt, b = c(s.ls * 0.6662 + PI) * 1.4 * s.amt;
  if (spec.key === 'gorehorn') {
    const rh = g('right_hind_leg'), lh = g('left_hind_leg'), rf = g('right_front_leg'), lf = g('left_front_leg');
    if (rh) rh.rotation.x = a * 0.4; if (lh) lh.rotation.x = b * 0.4; if (rf) rf.rotation.x = b * 0.4; if (lf) lf.rotation.x = a * 0.4;
    const neck = g('neck'), mouth = g('mouth'), head = g('head');
    if (ib & 64) { if (neck) neck.rotation.y = sn(s.age * 0.9) * 0.35; if (mouth) mouth.rotation.x = 0.2 + sn(s.age * 0.3) * 0.1; }
    else if (ib & 32) { if (mouth) mouth.rotation.x = PI * 0.15; if (head) head.rotation.x -= 0.2; if (neck) neck.position.z += sn(s.age * 1.7) * 0.8; }
    else if (s.attack > 0) { const f = sn(s.attack * PI); if (mouth) mouth.rotation.x = f * PI * 0.12; if (neck) neck.position.z -= f * 4; }
    return;
  }
  if (spec.key === 'hexling') {
    const rw = g('right_wing'), lw = g('left_wing'), w = 0.47123888 + c(s.age * 0.8) * PI * 0.05;
    if (rw) rw.rotation.set(0.47123888, w, 0.47123888);
    if (lw) lw.rotation.set(0.47123888, -w, -0.47123888);
    const ra = g('right_arm'), la = g('left_arm');
    if (ib & 8) { if (ra) ra.rotation.x = -2.6; if (la) la.rotation.x = -2.2; }
    else { if (ra) ra.rotation.x = -0.4 + sn(s.age * 0.1) * 0.1; if (la) la.rotation.x = -0.4 - sn(s.age * 0.1) * 0.1; }
    return;
  }
  const arms = g('arms'), ra = g('right_arm')!, la = g('left_arm')!, rl = g('right_leg')!, ll = g('left_leg')!, head = g('head');
  rl.rotation.x = a * 0.5; ll.rotation.x = b * 0.5;
  let crossed = true;
  const bob = (k: number) => { ra.rotation.z += c(s.age * 0.09) * 0.05 + 0.05; la.rotation.z -= c(s.age * 0.09) * 0.05 + 0.05; ra.rotation.x += sn(s.age * 0.067) * 0.05 * k; la.rotation.x -= sn(s.age * 0.067) * 0.05 * k; };
  if (ib & 4) {
    crossed = false;
    ra.rotation.set(c(s.age * 0.6662) * 0.05, 0, 2.670354);
    la.rotation.set(c(s.age * 0.6662) * 0.05, 0, -2.3561945);
    if (head) head.rotation.x = sn(s.age * 0.5) * 0.15;
  } else if (spec.key === 'fangcaller' && ib & 2) {
    crossed = false;
    ra.rotation.set(c(s.age * 0.6662) * 0.25, 0, 2.3561945);
    la.rotation.set(c(s.age * 0.6662) * 0.25, 0, -2.3561945);
  } else if (spec.key === 'bolthand') {
    crossed = false;
    if (s.aggressive) { ra.rotation.set(-PI / 2 + 0.1, -0.3, 0); la.rotation.set(-1.5, 0.6, 0); }
    else { ra.rotation.set(-0.6 + a * 0.3, 0, 0); la.rotation.set(-0.9, 0.5, 0); }
  } else if (spec.key === 'cleaver' && s.aggressive) {
    crossed = false;
    const f = sn(s.attack * PI), f1 = sn((1 - (1 - s.attack) ** 2) * PI);
    ra.rotation.set(-1.8849558 + c(s.age * 0.09) * 0.15 + f * 2.2 - f1 * 0.4, 0.15707964, 0);
    la.rotation.set(c(s.age * 0.19) * 0.5 + f * 1.2 - f1 * 0.4, -0.15707964, 0);
    bob(1);
  }
  if (arms) arms.visible = crossed;
  ra.visible = !crossed; la.visible = !crossed;
  if (s.riding) {
    rl.rotation.set(-1.4137167, PI / 10, 0.07853982);
    ll.rotation.set(-1.4137167, -PI / 10, -0.07853982);
    if (crossed) { ra.rotation.x = -PI / 5; la.rotation.x = -PI / 5; }
  }
}

function echoPose(spec: VanillaSpec, g: (n: string) => THREE.Object3D | undefined, s: AnimState): void {
  const c = Math.cos, sn = Math.sin, PI = Math.PI, eb = s.eb ?? 0;
  const a = c(s.ls * 0.6662) * s.amt, b = c(s.ls * 0.6662 + PI) * s.amt;
  const rl = g('right_leg'), ll = g('left_leg'), ra = g('right_arm'), la = g('left_arm'), head = g('head'), body = g('body');
  if (spec.key === 'cogling') {
    if (eb & 8) return;
    if (rl) rl.rotation.x = a * 1.2; if (ll) ll.rotation.x = b * 1.2;
    const held = ((eb >> 4) & 0x7ff) !== 0, k = s.reach ?? 0, reach = -1.55 - sn(s.age * 0.35) * 0.12;
    if (ra) ra.rotation.x = (held ? -1.1 : b * 0.9) * (1 - k) + reach * k; if (la) la.rotation.x = (held ? -1.1 : a * 0.9) * (1 - k) + reach * k;
    if (head && k) head.rotation.x += 0.3 * k;
    if (body) body.rotation.y = sn(s.ls * 0.6662) * 0.08 * s.amt * (1 - k);
    return;
  }
  if (rl) rl.rotation.x = a * 0.7; if (ll) ll.rotation.x = b * 0.7;
  if (ra) ra.rotation.x = b * 0.6; if (la) la.rotation.x = a * 0.6;
  if (body) { body.rotation.z = sn(s.ls * 0.6662) * 0.05 * s.amt; body.rotation.x = 0.05 * s.amt; }
  const rt = g('right_tendril'), lt = g('left_tendril'), tw = (eb & 8 ? 0.45 : 0.12) * sn(s.age * 0.5);
  if (rt) rt.rotation.x = tw; if (lt) lt.rotation.x = -tw;
  if (eb & 8 && head) { head.rotation.x -= 0.35 + sn(s.age * 0.4) * 0.15; head.rotation.y = sn(s.age * 0.2) * 0.5; }
  if (eb & 4) { if (head) head.rotation.x -= 0.6; if (body) body.rotation.x = -0.25; if (ra) ra.rotation.set(-2.2, 0, -0.4); if (la) la.rotation.set(-2.2, 0, 0.4); }
  if (eb & 16) { if (body) body.rotation.x = -0.35; if (ra) ra.rotation.set(0.9, 0, 0); if (la) la.rotation.set(0.9, 0, 0); if (head) head.rotation.x -= 0.4; }
  if (s.attack > 0 && ra && la) { const f = sn(s.attack * PI); ra.rotation.x = -f * 2.2; la.rotation.x = -f * 2.2; }
}
