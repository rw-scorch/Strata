import { B, CB, SB, WB, VB, PB, OB, FLOWER_POT } from './blocks';

export { FLOWER_POT };

export type PotModel = 'cross' | 'tinted' | 'emissive' | 'cactus' | 'bamboo' | 'azalea' | 'flowering_azalea' | 'propagule';

export const POT_PLANTS: { id: number; key: string; model: PotModel; tex?: string }[] = [
  { id: B.DANDELION, key: 'dandelion', model: 'cross' },
  { id: B.POPPY, key: 'poppy', model: 'cross' },
  { id: B.BLUE_ORCHID, key: 'blue_orchid', model: 'cross' },
  { id: B.ALLIUM, key: 'allium', model: 'cross' },
  { id: B.AZURE_BLUET, key: 'azure_bluet', model: 'cross' },
  { id: B.RED_TULIP, key: 'red_tulip', model: 'cross' },
  { id: B.ORANGE_TULIP, key: 'orange_tulip', model: 'cross' },
  { id: B.WHITE_TULIP, key: 'white_tulip', model: 'cross' },
  { id: B.PINK_TULIP, key: 'pink_tulip', model: 'cross' },
  { id: B.OXEYE_DAISY, key: 'oxeye_daisy', model: 'cross' },
  { id: B.CORNFLOWER, key: 'cornflower', model: 'cross' },
  { id: B.LILY_OF_THE_VALLEY, key: 'lily_of_the_valley', model: 'cross' },
  { id: OB.WITHER_ROSE, key: 'wither_rose', model: 'cross' },
  { id: WB.TORCHFLOWER, key: 'torchflower', model: 'cross' },
  { id: VB.OPEN_EYEBLOSSOM, key: 'open_eyeblossom', model: 'emissive' },
  { id: VB.CLOSED_EYEBLOSSOM, key: 'closed_eyeblossom', model: 'cross' },
  { id: B.OAK_SAPLING, key: 'oak_sapling', model: 'cross' },
  { id: B.SPRUCE_SAPLING, key: 'spruce_sapling', model: 'cross' },
  { id: B.BIRCH_SAPLING, key: 'birch_sapling', model: 'cross' },
  { id: B.JUNGLE_SAPLING, key: 'jungle_sapling', model: 'cross' },
  { id: SB.ACACIA_SAPLING, key: 'acacia_sapling', model: 'cross' },
  { id: SB.DARK_OAK_SAPLING, key: 'dark_oak_sapling', model: 'cross' },
  { id: SB.CHERRY_SAPLING, key: 'cherry_sapling', model: 'cross' },
  { id: VB.PALE_OAK_SAPLING, key: 'pale_oak_sapling', model: 'cross' },
  { id: PB.POPLAR_SAPLING, key: 'poplar_sapling', model: 'cross' },
  { id: SB.MANGROVE_PROPAGULE, key: 'mangrove_propagule', model: 'propagule' },
  { id: B.RED_MUSHROOM, key: 'red_mushroom', model: 'cross' },
  { id: B.BROWN_MUSHROOM, key: 'brown_mushroom', model: 'cross' },
  { id: B.CRIMSON_FUNGUS, key: 'crimson_fungus', model: 'cross' },
  { id: B.WARPED_FUNGUS, key: 'warped_fungus', model: 'cross' },
  { id: B.CRIMSON_ROOTS, key: 'crimson_roots', model: 'cross', tex: 'crimson_roots_pot' },
  { id: B.WARPED_ROOTS, key: 'warped_roots', model: 'cross', tex: 'warped_roots_pot' },
  { id: B.FERN, key: 'fern', model: 'tinted' },
  { id: B.DEAD_BUSH, key: 'dead_bush', model: 'cross' },
  { id: B.CACTUS, key: 'cactus', model: 'cactus' },
  { id: WB.BAMBOO, key: 'bamboo', model: 'bamboo' },
  { id: CB.AZALEA, key: 'azalea', model: 'azalea' },
  { id: CB.FLOWERING_AZALEA, key: 'flowering_azalea', model: 'flowering_azalea' },
];

const BY_ITEM = new Map(POT_PLANTS.map((p, i) => [p.id, i + 1]));

export function potIndexFor(itemId: number): number { return BY_ITEM.get(itemId) ?? 0; }
export function pottedPlant(meta: number): (typeof POT_PLANTS)[number] | null { return meta > 0 ? POT_PLANTS[meta - 1] ?? null : null; }
export const POT_WARPED = potIndexFor(B.WARPED_FUNGUS), POT_OPEN_EYE = potIndexFor(VB.OPEN_EYEBLOSSOM), POT_CLOSED_EYE = potIndexFor(VB.CLOSED_EYEBLOSSOM);
