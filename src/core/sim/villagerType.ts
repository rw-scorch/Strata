export const VILLAGER_TYPES = ['plains', 'desert', 'jungle', 'savanna', 'snow', 'swamp', 'taiga'] as const;
export type VillagerType = (typeof VILLAGER_TYPES)[number];

const BY_BIOME: Record<string, VillagerType> = {
  desert: 'desert', badlands: 'desert',
  jungle: 'jungle',
  savanna: 'savanna',
  snowy_tundra: 'snow', snowy_mountains: 'snow', ice_spikes: 'snow',
  swamp: 'swamp', mangrove_swamp: 'swamp',
  taiga: 'taiga', old_growth_taiga: 'taiga', mountains: 'taiga',
};

export function villagerTypeFor(biome: string | null | undefined): number {
  const t = biome ? BY_BIOME[biome] : undefined;
  return t ? VILLAGER_TYPES.indexOf(t) : 0;
}

export const vtIndex = (t: VillagerType): number => VILLAGER_TYPES.indexOf(t);
