import { I } from '../items';
import { B, CB } from '../blocks';

export type MobType = 'hollowkin' | 'woolhorn' | 'mudsnout' | 'fernhen' | 'hollowed' | 'rattlebone' | 'duskweaver' | 'rival' | 'quartermaster' | 'villager' | 'cinderhusk' | 'wailer' | 'emberslime' | 'lavastrider' | 'flarewisp' | 'witherbone' | 'piglin' | 'piglin_brute' | 'hoglin' | 'voidstalker' | 'voidwyrm' | 'riftcore' | 'shellward' | 'zoglin' | 'voidmite' | 'sulfur_cube' | 'breeze' | 'loamhide' | 'sporehide' | 'thistlekit' | 'windmane' | 'longear' | 'packtrot' | 'greyfang' | 'hearthpaw' | 'junglepaw' | 'ironward' | 'frostward' | 'fusecreep' | 'bogslime' | 'mirehag' | 'dunehusk' | 'frostbone' | 'tidewretch' | 'mossbone' | 'venomweaver' | 'stonemite' | 'nightwing'
  | 'silverfin' | 'redrunner' | 'reefdart' | 'spinepuff' | 'inkjet' | 'glimmerjet' | 'wavedancer' | 'shellback' | 'mudgill' | 'bogleaper' | 'wriggler' | 'spinewarden' | 'elderwarden' | 'coilshell' | 'rotshell'
  | 'rustbrush' | 'hivewing' | 'inkbear' | 'mimicwing' | 'cragleaper' | 'frostmaw' | 'spitwool' | 'wayfarer' | 'shellroller' | 'dunestrider' | 'mossnout' | 'chimewisp'
  | 'bolthand' | 'cleaver' | 'fangcaller' | 'hexling' | 'gorehorn'
  | 'echomaw' | 'cogling'
  | 'gnarlwatch' | 'driftling' | 'cloudhulk' | 'blightking' | 'rimewalker';

export interface MobDrop { item: number; min: number; max: number; chance?: number; }

export interface MobDef {
  type: MobType;
  code: number;
  name: string;
  hostile: boolean;
  health: number;
  speed: number;
  hw: number;
  h: number;
  damage: number;
  drops: MobDrop[];
  xp: number;
  lure?: number[];
  burnsInDay?: boolean;
  follow?: number;
  ranged?: boolean;
  climbs?: boolean;
  npc?: boolean;
  trader?: boolean;
  spawn?: { weight: number; min: number; max: number };
  neutral?: boolean;
  fireImmune?: boolean;
  flying?: boolean;
  lavaWalker?: boolean;
  nether?: Partial<Record<string, { weight: number; min: number; max: number }>>;
  fortress?: { weight: number; min: number; max: number };
  desc: string;
}

export const MOBS: Record<MobType, MobDef> = {
  woolhorn: {
    type: 'woolhorn', code: 0, name: 'Sheep', hostile: false, health: 8, speed: 1.6, hw: 0.45, h: 1.3, damage: 0,
    drops: [{ item: B.WHITE_WOOL, min: 1, max: 2 }, { item: I.RAW_MUTTON, min: 1, max: 2 }], xp: 2, lure: [I.WHEAT],
    spawn: { weight: 12, min: 4, max: 4 },
    desc: 'A curly-horned grazer with a coat of thick fleece.',
  },
  mudsnout: {
    type: 'mudsnout', code: 1, name: 'Pig', hostile: false, health: 10, speed: 1.5, hw: 0.45, h: 0.9, damage: 0,
    drops: [{ item: I.RAW_PORK, min: 1, max: 3 }, { item: I.LEATHER, min: 0, max: 2 }], xp: 2, lure: [I.WHEAT, I.APPLE],
    spawn: { weight: 10, min: 4, max: 4 },
    desc: 'A stout, snuffling forager that loves apples.',
  },
  fernhen: {
    type: 'fernhen', code: 2, name: 'Chicken', hostile: false, health: 4, speed: 1.4, hw: 0.25, h: 0.7, damage: 0,
    drops: [{ item: I.FEATHER, min: 0, max: 2 }, { item: I.RAW_POULTRY, min: 1, max: 1 }], xp: 1, lure: [I.SEEDS],
    spawn: { weight: 10, min: 4, max: 4 },
    desc: 'A skittish ground bird with leaf-green plumage.',
  },
  hollowed: {
    type: 'hollowed', code: 3, name: 'Zombie', hostile: true, health: 20, speed: 2.4, hw: 0.3, h: 1.9, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.IRON_INGOT, min: 1, max: 1, chance: 0.025 }], xp: 5, burnsInDay: true,
    spawn: { weight: 95, min: 4, max: 4 },
    desc: 'A shambling husk that hungers in the dark. Sunlight sets it smouldering.',
  },
  hollowkin: {
    type: 'hollowkin', code: 86, name: 'Zombie Villager', hostile: true, health: 20, speed: 2.4, hw: 0.3, h: 1.95, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.IRON_INGOT, min: 1, max: 1, chance: 0.025 }], xp: 5, burnsInDay: true,
    spawn: { weight: 5, min: 1, max: 1 },
    desc: 'A villager a zombie got to. Weaken it with a splash potion, feed it a golden apple, and in a few minutes it is itself again and grateful.',
  },
  rattlebone: {
    type: 'rattlebone', code: 4, name: 'Skeleton', hostile: true, health: 20, speed: 2.5, hw: 0.3, h: 1.95, damage: 2,
    drops: [{ item: I.BONE, min: 0, max: 2 }, { item: I.ARROW, min: 0, max: 2 }], xp: 5, burnsInDay: true, ranged: true,
    spawn: { weight: 100, min: 4, max: 4 },
    nether: { soul_sand_valley: { weight: 20, min: 5, max: 5 } },
    fortress: { weight: 2, min: 5, max: 5 },
    desc: 'A clattering skeleton archer that keeps its distance.',
  },
  duskweaver: {
    type: 'duskweaver', code: 5, name: 'Spider', hostile: true, health: 16, speed: 3.2, hw: 0.65, h: 0.9, damage: 2,
    drops: [{ item: I.STRING, min: 0, max: 2 }, { item: I.INK_SAC, min: 1, max: 1, chance: 0.33 }], xp: 5, climbs: true,
    spawn: { weight: 100, min: 4, max: 4 },
    desc: 'A many-eyed spider that pounces from the gloom. Calm in daylight unless provoked.',
  },
  rival: {
    type: 'rival', code: 6, name: 'Rival', hostile: false, health: 20, speed: 3.9, hw: 0.3, h: 1.8, damage: 1, drops: [], xp: 0, npc: true,
    desc: 'An arena challenger who bridges, brawls and hunts hearths.',
  },
  quartermaster: {
    type: 'quartermaster', code: 7, name: 'Quartermaster', hostile: false, health: 1000, speed: 0, hw: 0.3, h: 1.9, damage: 0, drops: [], xp: 0, npc: true,
    desc: 'Trades ingots for gear. Hit or use to open the shop.',
  },
  villager: {
    type: 'villager', code: 8, name: 'Villager', hostile: false, health: 20, speed: 1.6, hw: 0.3, h: 1.95, damage: 0, drops: [], xp: 0, trader: true,
    desc: 'A village local. Use on them to trade emeralds for goods.',
  },
  cinderhusk: {
    type: 'cinderhusk', code: 9, name: 'Zombified Piglin', hostile: false, neutral: true, fireImmune: true, health: 20, speed: 2.3, hw: 0.3, h: 1.95, damage: 8,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 1 }, { item: I.GOLD_NUGGET, min: 0, max: 1 }, { item: I.GOLD_INGOT, min: 1, max: 1, chance: 0.025 }], xp: 5,
    nether: { nether_wastes: { weight: 100, min: 4, max: 4 }, crimson_forest: { weight: 1, min: 2, max: 4 } },
    fortress: { weight: 5, min: 4, max: 4 },
    desc: 'A rotting piglin that wanders the Nether. Leaves you alone until you strike one, then the whole pack comes for you.',
  },
  wailer: {
    type: 'wailer', code: 10, name: 'Ghast', hostile: true, fireImmune: true, flying: true, health: 10, speed: 1.2, hw: 2, h: 4, damage: 6,
    drops: [{ item: I.GUNPOWDER, min: 0, max: 2 }, { item: I.GHAST_TEAR, min: 0, max: 1 }], xp: 5,
    nether: { nether_wastes: { weight: 50, min: 4, max: 4 }, soul_sand_valley: { weight: 50, min: 4, max: 4 }, basalt_deltas: { weight: 40, min: 1, max: 1 } },
    desc: 'A huge floating jellyfish of the Nether that wails and spits fireballs. Hit a fireball back to return it.',
  },
  emberslime: {
    type: 'emberslime', code: 11, name: 'Magma Cube', hostile: true, fireImmune: true, health: 16, speed: 2.6, hw: 1.02, h: 2.04, damage: 6,
    drops: [{ item: I.MAGMA_CREAM, min: 0, max: 1, chance: 0.25 }], xp: 4,
    nether: { nether_wastes: { weight: 2, min: 4, max: 4 }, basalt_deltas: { weight: 100, min: 2, max: 5 } },
    fortress: { weight: 3, min: 4, max: 4 },
    desc: 'A bouncing cube of molten slime. Splits into smaller cubes when beaten.',
  },
  lavastrider: {
    type: 'lavastrider', code: 12, name: 'Strider', hostile: false, fireImmune: true, lavaWalker: true, health: 20, speed: 1.6, hw: 0.45, h: 1.7, damage: 0,
    drops: [{ item: I.STRING, min: 2, max: 5 }], xp: 2,
    nether: { nether_wastes: { weight: 60, min: 1, max: 2 }, crimson_forest: { weight: 60, min: 1, max: 2 }, warped_forest: { weight: 60, min: 1, max: 2 }, soul_sand_valley: { weight: 60, min: 1, max: 2 }, basalt_deltas: { weight: 60, min: 1, max: 2 } },
    desc: 'A long-legged walker that strolls across lava seas. Shivers and turns purple when out of the heat.',
  },
  flarewisp: {
    type: 'flarewisp', code: 13, name: 'Blaze', hostile: true, fireImmune: true, flying: true, health: 20, speed: 2.3, hw: 0.3, h: 1.8, damage: 6,
    drops: [{ item: I.BLAZE_ROD, min: 0, max: 1 }], xp: 10,
    fortress: { weight: 10, min: 2, max: 3 },
    desc: 'A floating spirit of flame wrapped in spinning rods. Hurls bursts of three fireballs. Water stings it.',
  },
  witherbone: {
    type: 'witherbone', code: 14, name: 'Wither Skeleton', hostile: true, fireImmune: true, health: 20, speed: 2.5, hw: 0.35, h: 2.4, damage: 8,
    drops: [{ item: I.COAL, min: 0, max: 1, chance: 0.33 }, { item: I.BONE, min: 0, max: 2 }, { item: I.WITHER_SKULL, min: 1, max: 1, chance: 0.025 }], xp: 5,
    fortress: { weight: 8, min: 5, max: 5 },
    desc: 'A tall, soot-black skeleton with a stone sword. Its blows wither you for a while.',
  },
  piglin: {
    type: 'piglin', code: 15, name: 'Piglin', hostile: false, neutral: true, health: 16, speed: 2.5, hw: 0.3, h: 1.95, damage: 8,
    drops: [], xp: 5,
    nether: { nether_wastes: { weight: 15, min: 4, max: 4 }, crimson_forest: { weight: 5, min: 3, max: 4 } },
    desc: 'A gold-loving Nether native with a sword or crossbow. Wear something golden and it leaves you be. Toss it a gold ingot to barter.',
  },
  piglin_brute: {
    type: 'piglin_brute', code: 16, name: 'Piglin Brute', hostile: true, health: 50, speed: 2.5, hw: 0.3, h: 1.95, damage: 13,
    drops: [], xp: 20,
    desc: 'A hulking Bastion guard with a golden axe. Gold does not calm it.',
  },
  hoglin: {
    type: 'hoglin', code: 17, name: 'Hoglin', hostile: true, health: 40, speed: 2.1, hw: 0.7, h: 1.4, damage: 6,
    drops: [{ item: I.RAW_PORK, min: 2, max: 4 }, { item: I.LEATHER, min: 0, max: 1 }], xp: 5,
    nether: { crimson_forest: { weight: 9, min: 3, max: 4 } },
    desc: 'A tusked beast of the Crimson Forest that tosses you into the air. It flees from Warped Fungus.',
  },
  voidstalker: {
    type: 'voidstalker', code: 18, name: 'Enderman', hostile: false, neutral: true, health: 40, speed: 3.0, hw: 0.3, h: 2.9, damage: 7,
    drops: [{ item: I.ENDER_PEARL, min: 0, max: 1 }], xp: 5,
    spawn: { weight: 10, min: 1, max: 4 },
    nether: { nether_wastes: { weight: 1, min: 4, max: 4 }, soul_sand_valley: { weight: 1, min: 4, max: 4 }, warped_forest: { weight: 1, min: 4, max: 4 } },
    desc: 'A tall wanderer from somewhere else. Leaves you alone unless you meet its eyes. Hates water and slips away from arrows.',
  },
  voidwyrm: {
    type: 'voidwyrm', code: 19, name: 'Ender Dragon', hostile: true, health: 200, speed: 0, hw: 3.5, h: 3.5, damage: 10,
    drops: [], xp: 0, flying: true, fireImmune: true,
    desc: 'The great black dragon that rules the End. The crystals on the pillars heal it; break them first.',
  },
  riftcore: {
    type: 'riftcore', code: 20, name: 'End Crystal', hostile: false, health: 1, speed: 0, hw: 1, h: 2, damage: 0,
    drops: [], xp: 0, fireImmune: true,
    desc: 'A spinning crystal that heals the Ender Dragon. Any blow sets it off.',
  },
  shellward: {
    type: 'shellward', code: 21, name: 'Shulker', hostile: true, health: 30, speed: 0, hw: 0.5, h: 1, damage: 4,
    drops: [{ item: I.SHULKER_SHELL, min: 1, max: 1, chance: 0.5 }], xp: 5, fireImmune: true,
    desc: 'A purpur box that hides on End city walls and lobs homing bullets that make you float.',
  },
  zoglin: {
    type: 'zoglin', code: 22, name: 'Zoglin', hostile: true, health: 40, speed: 2.1, hw: 0.7, h: 1.4, damage: 6,
    drops: [{ item: I.ROTTEN_FLESH, min: 1, max: 3 }], xp: 5,
    desc: 'A hoglin that rotted away outside the Nether. It fears nothing, not even Warped Fungus, and tosses anything it can reach.',
  },
  voidmite: {
    type: 'voidmite', code: 23, name: 'Endermite', hostile: true, health: 8, speed: 2.4, hw: 0.2, h: 0.3, damage: 2,
    drops: [], xp: 3,
    desc: 'A tiny purple pest that sometimes appears where you threw an ender pearl from. It crumbles away after two minutes unless you name it. Endermen hunt it on sight.',
  },
  sulfur_cube: {
    type: 'sulfur_cube', code: 24, name: 'Sulfur Cube', hostile: false, health: 12, speed: 1.6, hw: 0.56, h: 1.12, damage: 0,
    drops: [], xp: 2,
    desc: 'A wobbly cube from the sulfur caves. Hand it a block and it swallows it, taking on that block\'s bounce, slide or weight. Shears take the block back out.',
  },
  breeze: {
    type: 'breeze', code: 25, name: 'Breeze', hostile: true, health: 30, speed: 2.4, hw: 0.3, h: 1.77, damage: 1,
    drops: [{ item: I.BREEZE_ROD, min: 1, max: 2 }], xp: 10, ranged: true,
    desc: 'A restless whirl of air that guards the trial chambers. It bounds about, hurls wind charges and turns arrows aside. It never takes a fall.',
  },
  loamhide: {
    type: 'loamhide', code: 26, name: 'Cow', hostile: false, health: 10, speed: 1.5, hw: 0.45, h: 1.4, damage: 0,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }, { item: I.RAW_BEEF, min: 1, max: 3 }], xp: 2, lure: [I.WHEAT],
    spawn: { weight: 8, min: 4, max: 4 },
    desc: 'A placid grazer with a coat that suits its climate. Use a bucket on it for milk.',
  },
  sporehide: {
    type: 'sporehide', code: 27, name: 'Mooshroom', hostile: false, health: 10, speed: 1.5, hw: 0.45, h: 1.4, damage: 0,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }, { item: I.RAW_BEEF, min: 1, max: 3 }], xp: 2, lure: [I.WHEAT],
    desc: 'A cow grown over with mushrooms. A bowl gets you stew; shears take the mushrooms and leave an ordinary cow.',
  },
  thistlekit: {
    type: 'thistlekit', code: 28, name: 'Rabbit', hostile: false, health: 3, speed: 2.4, hw: 0.2, h: 0.5, damage: 0,
    drops: [{ item: I.RABBIT_HIDE, min: 0, max: 1 }, { item: I.RAW_RABBIT, min: 0, max: 1 }, { item: I.RABBIT_FOOT, min: 1, max: 1, chance: 0.1 }], xp: 1, lure: [I.CARROT, I.GOLDEN_CARROT, B.DANDELION],
    desc: 'A twitchy hopper of meadows, deserts and snowfields. Hold a carrot and it stops running.',
  },
  windmane: {
    type: 'windmane', code: 29, name: 'Horse', hostile: false, health: 22, speed: 2.2, hw: 0.7, h: 1.6, damage: 0,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }], xp: 3, lure: [I.GOLDEN_CARROT, I.GOLDEN_APPLE],
    spawn: { weight: 5, min: 2, max: 6 },
    desc: 'A fast mount of the open plains. Climb on with an empty hand until it calms, then saddle it. Each one runs and jumps a little differently.',
  },
  longear: {
    type: 'longear', code: 30, name: 'Donkey', hostile: false, health: 22, speed: 1.9, hw: 0.7, h: 1.5, damage: 0,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }], xp: 3, lure: [I.GOLDEN_CARROT, I.GOLDEN_APPLE],
    spawn: { weight: 1, min: 1, max: 3 },
    desc: 'A sturdy, long-eared pack animal. Tame it, then use a chest on it to strap on fifteen slots of cargo.',
  },
  packtrot: {
    type: 'packtrot', code: 31, name: 'Mule', hostile: false, health: 22, speed: 1.9, hw: 0.7, h: 1.6, damage: 0,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }], xp: 3,
    desc: 'Foaled from a Horse and a Donkey. Carries a chest like a Donkey, and cannot breed.',
  },
  greyfang: {
    type: 'greyfang', code: 32, name: 'Wolf', hostile: false, health: 8, speed: 3, hw: 0.3, h: 0.85, damage: 4,
    drops: [], xp: 1,
    spawn: { weight: 6, min: 4, max: 4 },
    desc: 'A pack hunter of forest and taiga. Strike one and the pack turns on you. Feed it bones to tame it; a tame wolf follows you and fights for you.',
  },
  hearthpaw: {
    type: 'hearthpaw', code: 33, name: 'Cat', hostile: false, health: 10, speed: 2.4, hw: 0.3, h: 0.7, damage: 3,
    drops: [{ item: I.STRING, min: 0, max: 2 }], xp: 1, lure: [I.RAW_COD],
    desc: 'A village mouser. Win it over with raw cod and it follows you home.',
  },
  junglepaw: {
    type: 'junglepaw', code: 34, name: 'Ocelot', hostile: false, health: 10, speed: 3.2, hw: 0.3, h: 0.7, damage: 0,
    drops: [], xp: 1, lure: [I.RAW_COD],
    desc: 'A shy jungle cat that bolts from anyone in a hurry. Stand still with raw cod and it learns to trust you.',
  },
  ironward: {
    type: 'ironward', code: 35, name: 'Iron Golem', hostile: false, health: 100, speed: 1.7, hw: 0.7, h: 2.7, damage: 14,
    drops: [{ item: I.IRON_INGOT, min: 3, max: 5 }, { item: B.POPPY, min: 0, max: 2 }], xp: 0,
    desc: 'A hulking iron guardian that walks village streets and hurls monsters skyward. Hurt a villager and it comes for you. Build your own from four iron blocks and a carved pumpkin.',
  },
  frostward: {
    type: 'frostward', code: 36, name: 'Snow Golem', hostile: false, health: 4, speed: 1.6, hw: 0.35, h: 1.9, damage: 0,
    drops: [{ item: I.SNOWBALL, min: 0, max: 15 }], xp: 0,
    desc: 'Two snow blocks and a carved pumpkin. It pelts monsters with snowballs and melts in hot places or rain.',
  },
  fusecreep: {
    type: 'fusecreep', code: 37, name: 'Creeper', hostile: true, health: 20, speed: 2.5, hw: 0.3, h: 1.7, damage: 0,
    drops: [{ item: I.GUNPOWDER, min: 0, max: 2 }], xp: 5,
    spawn: { weight: 100, min: 4, max: 4 },
    desc: 'A silent green walker that creeps up close, hisses and bursts. Cats make it nervous. Lightning charges it.',
  },
  bogslime: {
    type: 'bogslime', code: 38, name: 'Slime', hostile: true, health: 16, speed: 2.4, hw: 1.02, h: 2.04, damage: 4,
    drops: [{ item: I.SLIME_BALL, min: 0, max: 2 }], xp: 4,
    desc: 'A bouncing cube of green jelly from swamps and deep slime chunks. It splits when beaten; only the smallest leave slimeballs.',
  },
  mirehag: {
    type: 'mirehag', code: 39, name: 'Witch', hostile: true, health: 26, speed: 2.2, hw: 0.3, h: 1.95, damage: 0,
    drops: [{ item: I.GLASS_BOTTLE, min: 0, max: 2, chance: 0.5 }, { item: I.GLOWSTONE_DUST, min: 0, max: 2, chance: 0.5 }, { item: I.GUNPOWDER, min: 0, max: 2, chance: 0.5 }, { item: I.REDSTONE, min: 0, max: 2, chance: 0.5 }, { item: I.SPIDER_EYE, min: 0, max: 2, chance: 0.5 }, { item: I.SUGAR, min: 0, max: 2, chance: 0.5 }, { item: I.STICK, min: 0, max: 2, chance: 0.5 }], xp: 5, ranged: true,
    spawn: { weight: 5, min: 1, max: 1 },
    desc: 'A swamp hermit who hurls splash potions of poison, slowness, weakness and harm, and sips her own brews to heal.',
  },
  dunehusk: {
    type: 'dunehusk', code: 40, name: 'Husk', hostile: true, health: 20, speed: 2.4, hw: 0.3, h: 1.95, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.IRON_INGOT, min: 1, max: 1, chance: 0.025 }], xp: 5,
    desc: 'A sun-dried zombie of the desert. Daylight does not burn it, and its touch leaves you starving.',
  },
  frostbone: {
    type: 'frostbone', code: 41, name: 'Stray', hostile: true, health: 20, speed: 2.5, hw: 0.3, h: 1.99, damage: 2,
    drops: [{ item: I.BONE, min: 0, max: 2 }, { item: I.ARROW, min: 0, max: 2 }], xp: 5, burnsInDay: true, ranged: true,
    desc: 'A skeleton in frost-bitten rags from the snowfields. Its arrows chill you to a crawl.',
  },
  tidewretch: {
    type: 'tidewretch', code: 42, name: 'Drowned', hostile: true, health: 20, speed: 2.4, hw: 0.3, h: 1.95, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.COPPER_INGOT, min: 1, max: 1, chance: 0.11 }], xp: 5, burnsInDay: true,
    desc: 'A zombie that sank and kept walking. It swims after you through rivers and seas. A zombie left underwater long enough becomes one.',
  },
  mossbone: {
    type: 'mossbone', code: 43, name: 'Bogged', hostile: true, health: 16, speed: 2.5, hw: 0.3, h: 1.99, damage: 2,
    drops: [{ item: I.BONE, min: 0, max: 2 }, { item: I.ARROW, min: 0, max: 2 }], xp: 5, burnsInDay: true, ranged: true,
    desc: 'A moss-grown skeleton of the swamps. It shoots slowly, but every arrow is poisoned. Shears take its mushrooms.',
  },
  venomweaver: {
    type: 'venomweaver', code: 44, name: 'Cave Spider', hostile: true, health: 12, speed: 3.4, hw: 0.35, h: 0.5, damage: 2,
    drops: [{ item: I.STRING, min: 0, max: 2 }, { item: I.SPIDER_EYE, min: 0, max: 1, chance: 0.33 }], xp: 5, climbs: true,
    desc: 'A small blue spider that guards webbed dens deep underground. Its bite is poisonous.',
  },
  stonemite: {
    type: 'stonemite', code: 45, name: 'Silverfish', hostile: true, health: 8, speed: 2.6, hw: 0.2, h: 0.3, damage: 1,
    drops: [], xp: 5,
    desc: 'A grey pest that hides inside stone. Hurt one and its kin pour out of the walls nearby.',
  },
  nightwing: {
    type: 'nightwing', code: 46, name: 'Phantom', hostile: true, health: 20, speed: 4.5, hw: 0.45, h: 0.5, damage: 2, flying: true,
    drops: [{ item: I.PHANTOM_MEMBRANE, min: 0, max: 1 }], xp: 5, burnsInDay: true,
    desc: 'A bony sky ray that hunts anyone who has gone three nights without sleep. It circles, then swoops. Daylight burns it.',
  },
  silverfin: {
    type: 'silverfin', code: 47, name: 'Cod', hostile: false, health: 3, speed: 1.5, hw: 0.25, h: 0.3, damage: 0,
    drops: [{ item: I.RAW_COD, min: 1, max: 1 }, { item: I.BONE_MEAL, min: 1, max: 1, chance: 0.05 }], xp: 2,
    desc: 'A plain brown fish that shoals in cool seas. Scoop one up with a water bucket.',
  },
  redrunner: {
    type: 'redrunner', code: 48, name: 'Salmon', hostile: false, health: 3, speed: 1.8, hw: 0.3, h: 0.4, damage: 0,
    drops: [{ item: I.RAW_SALMON, min: 1, max: 1 }, { item: I.BONE_MEAL, min: 1, max: 1, chance: 0.05 }], xp: 2,
    desc: 'A red river fish in three sizes. Strong enough to swim against a current.',
  },
  reefdart: {
    type: 'reefdart', code: 49, name: 'Tropical Fish', hostile: false, health: 3, speed: 1.5, hw: 0.22, h: 0.36, damage: 0,
    drops: [{ item: I.TROPICAL_FISH, min: 1, max: 1 }], xp: 2,
    desc: 'A small reef fish. Two shapes, six patterns and any pair of colours, so no two shoals look alike.',
  },
  spinepuff: {
    type: 'spinepuff', code: 50, name: 'Pufferfish', hostile: false, health: 3, speed: 0.9, hw: 0.175, h: 0.35, damage: 2,
    drops: [{ item: I.PUFFERFISH, min: 1, max: 1 }, { item: I.BONE_MEAL, min: 1, max: 1, chance: 0.05 }], xp: 2,
    desc: 'A yellow fish that swells into a ball of spines when you come close. Touching it stings and poisons.',
  },
  inkjet: {
    type: 'inkjet', code: 51, name: 'Squid', hostile: false, health: 10, speed: 1.1, hw: 0.4, h: 0.8, damage: 0,
    drops: [{ item: I.INK_SAC, min: 1, max: 3 }], xp: 2,
    desc: 'Drifts through rivers and seas. When hurt it squirts a cloud of ink and darts away.',
  },
  glimmerjet: {
    type: 'glimmerjet', code: 52, name: 'Glow Squid', hostile: false, health: 10, speed: 1.1, hw: 0.4, h: 0.8, damage: 0,
    drops: [{ item: I.GLOW_INK_SAC, min: 1, max: 3 }], xp: 2,
    desc: 'A squid that shines in sunless water deep underground. It goes dark for a moment when hurt.',
  },
  wavedancer: {
    type: 'wavedancer', code: 53, name: 'Dolphin', hostile: false, neutral: true, health: 10, speed: 4.6, hw: 0.45, h: 0.6, damage: 3,
    drops: [{ item: I.RAW_COD, min: 0, max: 1 }], xp: 2,
    desc: 'Leaps and plays in pods. Swim beside one and you move far faster. Feed it fish and it leads you to a sunken temple. Hit one and the whole pod turns on you.',
  },
  shellback: {
    type: 'shellback', code: 54, name: 'Turtle', hostile: false, health: 30, speed: 0.9, hw: 0.6, h: 0.4, damage: 0,
    drops: [{ item: B.SEAGRASS, min: 0, max: 2 }], xp: 2, lure: [B.SEAGRASS],
    desc: 'Lives between the beach and the sea. Feed two seagrass and one swims home to lay eggs in the sand where it hatched. A young one sheds a scute as it grows up.',
  },
  mudgill: {
    type: 'mudgill', code: 55, name: 'Axolotl', hostile: false, health: 14, speed: 1.7, hw: 0.37, h: 0.42, damage: 2,
    drops: [], xp: 2, lure: [I.TROPICAL_FISH_BUCKET],
    desc: 'A frilled cave swimmer in five colours. Hunts fish, squid, drowned and guardians, plays dead to heal, and heals you when you finish its fight.',
  },
  bogleaper: {
    type: 'bogleaper', code: 56, name: 'Frog', hostile: false, health: 10, speed: 1.4, hw: 0.25, h: 0.5, damage: 0,
    drops: [], xp: 2, lure: [I.SLIME_BALL],
    desc: 'Hops and croaks around swamps. Eats tiny slimes for slimeballs and tiny magma cubes for froglights. Its colour comes from the climate it grew up in.',
  },
  wriggler: {
    type: 'wriggler', code: 57, name: 'Tadpole', hostile: false, health: 6, speed: 1.1, hw: 0.2, h: 0.3, damage: 0,
    drops: [], xp: 0, lure: [I.SLIME_BALL],
    desc: 'Hatches from frogspawn and grows into a frog. Slimeballs hurry it along.',
  },
  spinewarden: {
    type: 'spinewarden', code: 58, name: 'Guardian', hostile: true, health: 30, speed: 1.6, hw: 0.42, h: 0.85, damage: 6,
    drops: [{ item: I.PRISMARINE_SHARD, min: 0, max: 2 }, { item: I.RAW_COD, min: 1, max: 1, chance: 0.4 }, { item: I.PRISMARINE_CRYSTALS, min: 1, max: 1, chance: 0.4 }], xp: 10, follow: 16,
    desc: 'A one-eyed fish that guards sunken temples. It locks a beam on you and, two seconds later, it burns. Its spines hurt anyone who strikes it while it hangs still.',
  },
  elderwarden: {
    type: 'elderwarden', code: 59, name: 'Elder Guardian', hostile: true, health: 80, speed: 1.2, hw: 1, h: 2, damage: 8,
    drops: [{ item: I.PRISMARINE_SHARD, min: 0, max: 2 }, { item: 1337, min: 1, max: 1 }, { item: I.PRISMARINE_CRYSTALS, min: 1, max: 1, chance: 0.4 }, { item: I.RAW_COD, min: 1, max: 1, chance: 0.5 }], xp: 10, follow: 20,
    desc: 'The pale giant at the heart of a sunken temple. Its curse tires your arms so that digging takes three times as long.',
  },
  coilshell: {
    type: 'coilshell', code: 60, name: 'Nautilus', hostile: false, health: 20, speed: 1.8, hw: 0.45, h: 0.9, damage: 0,
    drops: [{ item: I.NAUTILUS_SHELL, min: 1, max: 1, chance: 0.5 }], xp: 2, lure: [I.PUFFERFISH, I.PUFFERFISH_BUCKET],
    desc: 'A striped spiral shell that jets through open sea. Tame it with pufferfish, saddle it, and ride it underwater without running out of breath.',
  },
  rotshell: {
    type: 'rotshell', code: 61, name: 'Zombie Nautilus', hostile: true, health: 20, speed: 2.1, hw: 0.45, h: 0.9, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.NAUTILUS_SHELL, min: 1, max: 1, chance: 0.15 }], xp: 5,
    desc: 'A dead nautilus that still swims, usually with a drowned close behind. It rams anything alive.',
  },  rustbrush: {
    type: 'rustbrush', code: 62, name: 'Fox', hostile: false, health: 10, speed: 3.2, hw: 0.3, h: 0.7, damage: 2,
    drops: [], xp: 2, lure: [I.SWEET_BERRIES],
    desc: 'A sly hunter of the taiga, red or snow-white. Sleeps by day, stalks chickens and rabbits by night, and carries off whatever it finds in its mouth.',
  },
  hivewing: {
    type: 'hivewing', code: 63, name: 'Bee', hostile: false, neutral: true, health: 10, speed: 2.6, hw: 0.35, h: 0.6, damage: 2, flying: true,
    drops: [], xp: 2, lure: [B.DANDELION, B.POPPY],
    desc: 'Gathers pollen from flowers, fills its nest with honey and helps crops along on the way home. Disturb its home and the whole hive stings.',
  },
  inkbear: {
    type: 'inkbear', code: 64, name: 'Panda', hostile: false, neutral: true, health: 20, speed: 1.8, hw: 0.65, h: 1.25, damage: 6,
    drops: [{ item: 1347, min: 0, max: 2 }], xp: 2,
    desc: 'A big, gentle bamboo eater. Every panda carries two genes that decide whether it is lazy, worried, playful, aggressive, weak or brown.',
  },
  mimicwing: {
    type: 'mimicwing', code: 65, name: 'Parrot', hostile: false, health: 6, speed: 2.2, hw: 0.25, h: 0.9, damage: 0, flying: true,
    drops: [{ item: I.FEATHER, min: 1, max: 2 }], xp: 2,
    desc: 'A bright jungle bird that mimics the monsters nearby. Tame it with seeds and it rides on your shoulder. It dances to music.',
  },
  cragleaper: {
    type: 'cragleaper', code: 66, name: 'Goat', hostile: false, health: 10, speed: 2.4, hw: 0.45, h: 1.3, damage: 2,
    drops: [], xp: 2, lure: [I.WHEAT],
    desc: 'A sure-footed climber of the snowy peaks. Leaps high, and now and then lowers its head and rams whatever stands in front of it.',
  },
  frostmaw: {
    type: 'frostmaw', code: 67, name: 'Polar Bear', hostile: false, neutral: true, health: 30, speed: 2.5, hw: 0.7, h: 1.4, damage: 6,
    drops: [{ item: I.RAW_COD, min: 0, max: 2 }, { item: 870, min: 0, max: 2, chance: 0.25 }], xp: 2,
    desc: 'A great white bear of the ice fields. Leaves you be, unless you come near its cub.',
  },
  spitwool: {
    type: 'spitwool', code: 68, name: 'Llama', hostile: false, health: 22, speed: 2.4, hw: 0.45, h: 1.87, damage: 1,
    drops: [{ item: I.LEATHER, min: 0, max: 2 }], xp: 2, lure: [B.HAY_BLOCK],
    desc: 'A woolly pack animal of mountains and savannas. Tame it by riding, give it a chest and a carpet, and keep clear of its spit.',
  },
  wayfarer: {
    type: 'wayfarer', code: 69, name: 'Wandering Trader', hostile: false, health: 20, speed: 2.2, hw: 0.3, h: 1.95, damage: 0, trader: true,
    drops: [], xp: 0,
    desc: 'Turns up now and then with two llamas and a pack of goods from far away. Stays for a while, then wanders on.',
  },
  shellroller: {
    type: 'shellroller', code: 70, name: 'Armadillo', hostile: false, health: 12, speed: 1.6, hw: 0.35, h: 0.65, damage: 0,
    drops: [], xp: 2, lure: [I.SPIDER_EYE],
    desc: 'A shy, armoured digger of savannas and badlands. Rolls into a ball when someone rushes at it, and sheds scutes now and then.',
  },
  dunestrider: {
    type: 'dunestrider', code: 71, name: 'Camel', hostile: false, health: 32, speed: 2.2, hw: 0.85, h: 2.375, damage: 0,
    drops: [], xp: 2, lure: [B.CACTUS],
    desc: 'A tall desert walker with room for two riders. Saddle it to ride, and jump to dash forward. Hostile things on the ground cannot reach you up there.',
  },
  mossnout: {
    type: 'mossnout', code: 72, name: 'Sniffer', hostile: false, health: 14, speed: 1.3, hw: 0.95, h: 1.75, damage: 0,
    drops: [], xp: 2, lure: [949],
    desc: 'A gentle giant hatched from an ancient egg. It sniffs the ground and digs up seeds of plants nobody has seen for ages.',
  },
  chimewisp: {
    type: 'chimewisp', code: 73, name: 'Allay', hostile: false, health: 20, speed: 2.8, hw: 0.2, h: 0.6, damage: 0, flying: true,
    drops: [], xp: 0,
    desc: 'A little blue spirit that loves to help. Hand it an item and it gathers more of the same for you, or brings them to a note block it has heard.',
  },
  bolthand: {
    type: 'bolthand', code: 74, name: 'Pillager', hostile: true, health: 24, speed: 3.6, hw: 0.3, h: 1.95, damage: 4, ranged: true,
    drops: [{ item: I.ARROW, min: 0, max: 2 }, { item: I.CROSSBOW, min: 1, max: 1, chance: 0.085 }], xp: 5,
    desc: 'A grey-faced raider with a crossbow. Pillagers hold the outposts, march in patrols behind a captain and lead the raids on villages.',
  },
  cleaver: {
    type: 'cleaver', code: 75, name: 'Vindicator', hostile: true, health: 24, speed: 3.6, hw: 0.3, h: 1.95, damage: 13,
    drops: [{ item: I.EMERALD, min: 0, max: 1 }], xp: 5,
    desc: 'An illager with an iron axe and no patience. It charges straight in, and its axe knocks a raised shield aside.',
  },
  fangcaller: {
    type: 'fangcaller', code: 76, name: 'Evoker', hostile: true, health: 24, speed: 3.4, hw: 0.3, h: 1.95, damage: 0,
    drops: [{ item: I.TOTEM, min: 1, max: 1 }, { item: I.EMERALD, min: 0, max: 1 }], xp: 10,
    desc: 'A robed spellcaster who keeps its distance. It calls rows of snapping fangs out of the ground and summons vexes. Drops a Totem of Undying.',
  },
  hexling: {
    type: 'hexling', code: 77, name: 'Vex', hostile: true, health: 14, speed: 4.6, hw: 0.2, h: 0.8, damage: 9, flying: true,
    drops: [], xp: 3,
    desc: 'A small winged spirit an evoker calls up. It flies through walls with a sword and fades away after a minute or so.',
  },
  gorehorn: {
    type: 'gorehorn', code: 78, name: 'Ravager', hostile: true, health: 100, speed: 3.1, hw: 0.98, h: 2.2, damage: 12,
    drops: [{ item: I.SADDLE, min: 1, max: 1 }], xp: 20,
    desc: 'A huge horned beast that comes with raids. It tramples crops, tears through leaves, throws its riders at you and roars when a shield stops it.',
  },
  echomaw: {
    type: 'echomaw', code: 79, name: 'Warden', hostile: true, health: 500, speed: 2.6, hw: 0.45, h: 2.9, damage: 30, fireImmune: true,
    drops: [{ item: CB.SCULK_CATALYST, min: 1, max: 1 }], xp: 5,
    desc: 'A blind guardian of the deep dark that rises when sculk shriekers have called it three times. It finds you by sound and smell, hits harder than anything else, and blasts targets it cannot reach. Leave it alone and it digs back down.',
  },
  cogling: {
    type: 'cogling', code: 80, name: 'Copper Golem', hostile: false, health: 12, speed: 2.6, hw: 0.25, h: 1.0, damage: 0,
    drops: [{ item: I.COPPER_INGOT, min: 1, max: 3 }], xp: 0,
    desc: 'A little helper built from a copper block and a carved pumpkin. It carries items from copper chests into nearby chests that are empty or already hold the same thing. It turns green over time and, once fully green, may stop as a statue; scrape it with an axe, or wax it with honeycomb to keep it bright.',
  },
  gnarlwatch: {
    type: 'gnarlwatch', code: 81, name: 'Creaking', hostile: true, health: 1, speed: 3.4, hw: 0.45, h: 2.7, damage: 3,
    drops: [], xp: 0,
    desc: 'A twisted wooden thing that a creaking heart calls up at night in the Pale Garden. It cannot move while anyone looks at it and cannot be hurt; break its heart and it crumbles. It is gone again by dawn.',
  },
  driftling: {
    type: 'driftling', code: 82, name: 'Ghastling', hostile: false, flying: true, health: 20, speed: 1.6, hw: 0.5, h: 1.0, damage: 0,
    drops: [], xp: 0, lure: [I.SNOWBALL],
    desc: 'A baby ghast hatched from a soaked Dried Ghast. It drifts after anyone holding a snowball and grows into a Happy Ghast after twenty minutes; every snowball it eats speeds that up.',
  },
  cloudhulk: {
    type: 'cloudhulk', code: 83, name: 'Happy Ghast', hostile: false, flying: true, health: 20, speed: 2.4, hw: 2, h: 4, damage: 0,
    drops: [], xp: 0, lure: [I.SNOWBALL],
    desc: 'A gentle, grown-up ghast. Put a harness on it and up to four players can ride it through the sky. It heals on snowballs, and shears take the harness off.',
  },
  blightking: {
    type: 'blightking', code: 84, name: 'Wither', hostile: true, fireImmune: true, flying: true, health: 300, speed: 3.2, hw: 0.45, h: 3.5, damage: 8,
    drops: [{ item: I.NETHER_STAR, min: 1, max: 1 }], xp: 50,
    desc: 'A three-headed horror summoned from soul sand and three wither skeleton skulls. It blasts out when it wakes, shoots exploding skulls that wither you, smashes through blocks and regrows its health. Below half health it grows armour that stops arrows.',
  },
  rimewalker: {
    type: 'rimewalker', code: 85, name: 'Frostbite', hostile: true, health: 20, speed: 2.4, hw: 0.3, h: 1.95, damage: 3,
    drops: [{ item: I.ROTTEN_FLESH, min: 0, max: 2 }, { item: I.ICE_BALL, min: 0, max: 2 }], xp: 5, burnsInDay: true,
    desc: 'A zombie frozen solid in the snowfields and ice caves. It hurls ice balls from range and its touch freezes you. Leather armour keeps the cold out. It walks on brittle ice without breaking it.',
  },
};

export const MOB_BY_CODE: MobDef[] = Object.values(MOBS).sort((a, b) => a.code - b.code);
export const PASSIVE_TYPES: MobType[] = ['woolhorn', 'mudsnout', 'fernhen', 'loamhide', 'windmane', 'longear', 'greyfang'];
export const PASTURE_TYPES = new Set<MobType>(['loamhide', 'sporehide', 'thistlekit', 'windmane', 'longear', 'packtrot', 'greyfang', 'hearthpaw', 'junglepaw', 'ironward', 'frostward', 'spitwool', 'dunestrider']);
export const WILD_TYPES = new Set<MobType>(['rustbrush', 'hivewing', 'inkbear', 'mimicwing', 'cragleaper', 'frostmaw', 'wayfarer', 'shellroller', 'mossnout', 'chimewisp']);
export const WILD_FLYERS = new Set<MobType>(['hivewing', 'mimicwing', 'chimewisp']);
export const ILLAGERS = new Set<MobType>(['bolthand', 'cleaver', 'fangcaller', 'hexling', 'gorehorn']);
export const RAIDERS = new Set<MobType>(['bolthand', 'cleaver', 'fangcaller', 'gorehorn', 'mirehag']);
export const ECHO_TYPES = new Set<MobType>(['echomaw', 'cogling']);
export const VEIL_TYPES = new Set<MobType>(['gnarlwatch', 'driftling', 'cloudhulk', 'blightking']);
export const EQUINE = new Set<MobType>(['windmane', 'longear', 'packtrot', 'spitwool', 'dunestrider']);
export const PETS = new Set<MobType>(['greyfang', 'hearthpaw']);
export const GOLEMS = new Set<MobType>(['ironward', 'frostward']);
export const HOSTILE_TYPES: MobType[] = ['hollowed', 'rattlebone', 'duskweaver', 'voidstalker', 'fusecreep', 'mirehag'];
export const TIDE_TYPES = new Set<MobType>(['silverfin', 'redrunner', 'reefdart', 'spinepuff', 'inkjet', 'glimmerjet', 'wavedancer', 'shellback', 'mudgill', 'bogleaper', 'wriggler', 'spinewarden', 'elderwarden', 'coilshell', 'rotshell']);
export const FISH = new Set<MobType>(['silverfin', 'redrunner', 'reefdart', 'spinepuff', 'wriggler']);
export const SQUIDS = new Set<MobType>(['inkjet', 'glimmerjet']);
export const WARDENS = new Set<MobType>(['spinewarden', 'elderwarden']);
export const AMPHIBIOUS = new Set<MobType>(['shellback', 'mudgill', 'bogleaper']);
export const BUCKETABLE = new Set<MobType>(['silverfin', 'redrunner', 'reefdart', 'spinepuff', 'mudgill', 'wriggler']);
export const NIGHT_TYPES = new Set<MobType>(['fusecreep', 'bogslime', 'mirehag', 'dunehusk', 'frostbone', 'tidewretch', 'mossbone', 'venomweaver', 'stonemite', 'nightwing', 'rimewalker']);
export const ZOMBIES = new Set<MobType>(['hollowed', 'dunehusk', 'tidewretch', 'rimewalker', 'hollowkin']);
export const SKELETONS = new Set<MobType>(['rattlebone', 'frostbone', 'mossbone']);
export const SPIDERS = new Set<MobType>(['duskweaver', 'venomweaver']);
export const SLIMES = new Set<MobType>(['emberslime', 'bogslime']);
