export const JAVA_MOB: Record<string, string> = {
  hollowkin: 'zombie_villager', woolhorn: 'sheep', mudsnout: 'pig', fernhen: 'chicken', hollowed: 'zombie', rattlebone: 'skeleton', duskweaver: 'spider',
  cinderhusk: 'zombified_piglin', wailer: 'ghast', emberslime: 'magma_cube', sulfur_cube: 'sulfur_cube', breeze: 'breeze', lavastrider: 'strider', flarewisp: 'blaze',
  witherbone: 'wither_skeleton', piglin: 'piglin', piglin_brute: 'piglin_brute', hoglin: 'hoglin', zoglin: 'zoglin', voidstalker: 'enderman', loamhide: 'cow',
  sporehide: 'mooshroom', thistlekit: 'rabbit', windmane: 'horse', longear: 'donkey', packtrot: 'mule', greyfang: 'wolf', hearthpaw: 'cat', junglepaw: 'ocelot',
  ironward: 'iron_golem', frostward: 'snow_golem', fusecreep: 'creeper', bogslime: 'slime', mirehag: 'witch', dunehusk: 'husk', frostbone: 'stray', tidewretch: 'drowned',
  mossbone: 'bogged', venomweaver: 'cave_spider', stonemite: 'silverfish', nightwing: 'phantom', silverfin: 'cod', redrunner: 'salmon', reefdart: 'tropical_fish',
  spinepuff: 'puffer_fish', inkjet: 'squid', glimmerjet: 'glow_squid', wavedancer: 'dolphin', shellback: 'turtle', mudgill: 'axolotl', bogleaper: 'frog', wriggler: 'tadpole',
  spinewarden: 'guardian', elderwarden: 'elder_guardian', coilshell: 'nautilus', rotshell: 'zombie_nautilus', rustbrush: 'fox', hivewing: 'bee', inkbear: 'panda',
  mimicwing: 'parrot', cragleaper: 'goat', frostmaw: 'polar_bear', spitwool: 'llama', wayfarer: 'wandering_trader', shellroller: 'armadillo', dunestrider: 'camel',
  mossnout: 'sniffer', chimewisp: 'allay', bolthand: 'pillager', cleaver: 'vindicator', fangcaller: 'evoker', hexling: 'vex', gorehorn: 'ravager', echomaw: 'warden',
  cogling: 'copper_golem', gnarlwatch: 'creaking', driftling: 'ghastling', cloudhulk: 'happy_ghast', blightking: 'wither', villager: 'villager', voidwyrm: 'ender_dragon',
  shellward: 'shulker', voidmite: 'endermite',
};

const GENERIC = ['ambient', 'hurt', 'death', 'step', 'attack', 'angry', 'eat', 'jump'];

const SPECIAL: Record<string, Record<string, string[]>> = {
  echomaw: {
    attack: ['attack_impact'], dig: [], emerge: [], heartbeat: [], listening: [], listening_angry: [], roar: [], sniff: [], sonic_boom: [], sonic_charge: [], tendril_clicks: [],
    nearby_close: [], nearby_closer: [], nearby_closest: [],
  },
  cogling: {
    give: ['item_drop'], give_none: ['item_no_drop'], take: ['no_item_get'], take_none: ['no_item_no_get'], spawn: [],
    scrape: ['@item.axe.scrape'], wax: ['@item.honeycomb.wax_on'], statue: ['@entity.copper_golem_become_statue'],
  },
  gnarlwatch: { freeze: [], unfreeze: [], spawn: [], sway: [], twitch: [], attack: [] },
  breeze: { deflect: [], idle: ['idle_ground', 'idle_air'], inhale: [], shoot: [] },
  bogleaper: { croak: ['ambient'], hop: ['long_jump'], lay: ['lay_spawn'] },
  blightking: { armor: ['hurt'], break: ['break_block'], shoot: [], spawn: [] },
  chimewisp: { collect: ['ambient_with_item'], give: ['item_thrown'], take: ['item_given'], ambient: ['ambient_without_item'], hurt: [], death: [] },
  cloudhulk: { harness: ['harness_goggles_down'], unharness: ['harness_goggles_up'], ride: ['riding'], grow: ['@entity.ghastling.spawn'] },
  coilshell: { dash: [], tame: ['@entity.nautilus.eat'] },
  cragleaper: { horn_break: [], ram: ['ram_impact', 'prepare_ram'] },
  driftling: { hatch: ['spawn'] },
  dunestrider: { dash: [] },
  elderwarden: { curse: [] },
  fangcaller: { cast: ['cast_spell'], fangs: ['@entity.evoker_fangs.attack'], summon: ['prepare_summon'] },
  flarewisp: { shoot: [], warn: ['burn'] },
  fusecreep: { fuse: ['primed'] },
  gorehorn: { roar: [] },
  greyfang: { armor_break: ['@item.wolf_armor.break'], armor_hit: ['@item.wolf_armor.damage'] },
  hivewing: { sting: [], ambient: ['loop'] },
  hollowkin: { cure: ['cure'], cured: ['converted', '@entity.zombie_villager.converted'] },
  inkbear: { sneeze: [] },
  inkjet: { squirt: [] },
  mirehag: { drink: [], throw: [] },
  mossnout: { dig: ['digging'], lay: ['drop_seed'], sniff: ['sniffing', 'scenting'], ambient: ['idle'] },
  nightwing: { bite: [], swoop: [] },
  shellback: { lay: ['lay_egg'], shed: ['@entity.turtle.shamble'] },
  shellroller: { roll: [], scute: ['scute_drop'] },
  silverfin: { flop: [] },
  spinepuff: { puff: ['blow_up'], deflate: ['blow_out'], sting: [] },
  spinewarden: { charge: ['@entity.guardian.attack'], zap: ['attack'] },
  spitwool: { spit: [] },
  sulfur_cube: { absorb: [], bounce: [], eject: [], grow: ['squish'], hit: ['regular.hit'] },
  voidwyrm: { breath: ['growl'], crush: ['@entity.generic.explode'], shoot: [] },
  wailer: { shoot: [], warn: [] },
};

export function mobSoundEvents(): Record<string, { java: string[]; bedrock: string[] }> {
  const out: Record<string, { java: string[]; bedrock: string[] }> = {};
  for (const [type, java] of Object.entries(JAVA_MOB)) {
    const kinds = new Set([...GENERIC, ...Object.keys(SPECIAL[type] ?? {})]);
    for (const kind of kinds) {
      const alt = SPECIAL[type]?.[kind] ?? [];
      const names = [...alt, kind].map((n) => (n.startsWith('@') ? n.slice(1) : `entity.${java}.${n}`));
      const bedrock = [...alt.filter((n) => !n.startsWith('@')), kind === 'ambient' ? 'say' : kind].map((n) => `mob.${java}.${n}`);
      out[`mob.${type}.${kind}`] = { java: [...new Set(names)], bedrock: [...new Set(bedrock)] };
    }
  }
  out['enderman.scream'] = { java: ['entity.enderman.scream'], bedrock: ['mob.endermen.scream'] };
  out['enderman.teleport'] = { java: ['entity.enderman.teleport'], bedrock: ['mob.endermen.portal'] };
  out['shulker.shoot'] = { java: ['entity.shulker.shoot'], bedrock: ['mob.shulker.shoot'] };
  out['shulker.teleport'] = { java: ['entity.shulker.teleport'], bedrock: ['mob.shulker.teleport'] };
  out['shulker.bounce'] = { java: ['entity.shulker_bullet.hit'], bedrock: ['mob.shulker.bullet.hit'] };
  return out;
}
