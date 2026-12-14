import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { importPack, SOUND_EVENTS } from '../src/resources/ResourcePackImporter';
import { JAVA_MOB, mobSoundEvents } from '../src/resources/mobSounds';
import { MOBS } from '../src/core/sim/mobs';
import { MOB_ALIAS } from '../src/core/sim/WorldSim';
import { GAME_VERSION } from '../src/core/constants';

describe('v137 pack sounds for mobs', () => {
  it('names a Java mob for every Strata mob that has one, matching the summon aliases', () => {
    for (const t of Object.keys(JAVA_MOB)) expect(MOBS[t as keyof typeof MOBS], t).toBeTruthy();
    const first = new Map<string, string>();
    for (const [java, t] of Object.entries(MOB_ALIAS)) if (!first.has(t)) first.set(t, java);
    for (const [t, java] of first) expect(JAVA_MOB[t], t).toBe(t === 'spinepuff' ? 'puffer_fish' : java);
    expect(Object.keys(JAVA_MOB).length).toBeGreaterThanOrEqual(83);
  });

  it('maps the copper golem, creaking and warden sounds to their Java events', () => {
    const m = mobSoundEvents();
    expect(m['mob.cogling.give'].java[0]).toBe('entity.copper_golem.item_drop');
    expect(m['mob.cogling.take_none'].java[0]).toBe('entity.copper_golem.no_item_no_get');
    expect(m['mob.cogling.statue'].java[0]).toBe('entity.copper_golem_become_statue');
    expect(m['mob.gnarlwatch.twitch'].java).toContain('entity.creaking.twitch');
    expect(m['mob.gnarlwatch.freeze'].java).toContain('entity.creaking.freeze');
    expect(m['mob.echomaw.attack'].java[0]).toBe('entity.warden.attack_impact');
    expect(m['mob.echomaw.nearby_closer'].java).toContain('entity.warden.nearby_closer');
    expect(m['mob.hollowed.hurt'].java).toContain('entity.zombie.hurt');
    expect(m['mob.hollowed.ambient'].bedrock).toContain('mob.zombie.say');
    expect(SOUND_EVENTS['mob.cogling.give']).toBeTruthy();
    expect(SOUND_EVENTS['enderman.scream'].java).toEqual(['entity.enderman.scream']);
  });

  it('imports mob sounds from a Java pack, the special event first, two variants at most', async () => {
    const ogg = new Uint8Array([79, 103, 103, 83]);
    const zip = zipSync({
      'pack.mcmeta': strToU8(JSON.stringify({ pack: { pack_format: 70, description: 'test' } })),
      'assets/minecraft/sounds.json': strToU8(JSON.stringify({
        'entity.copper_golem.item_drop': { sounds: ['mob/copper_golem/drop1', 'mob/copper_golem/drop2', 'mob/copper_golem/drop3'] },
        'entity.creaking.twitch': { sounds: [{ name: 'mob/creaking/twitch1' }] },
        'entity.warden.attack_impact': { sounds: ['mob/warden/hit'] },
        'entity.warden.attack': { sounds: ['mob/warden/wrong'] },
      })),
      'assets/minecraft/sounds/mob/copper_golem/drop1.ogg': ogg,
      'assets/minecraft/sounds/mob/copper_golem/drop2.ogg': ogg,
      'assets/minecraft/sounds/mob/copper_golem/drop3.ogg': ogg,
      'assets/minecraft/sounds/mob/creaking/twitch1.ogg': ogg,
      'assets/minecraft/sounds/mob/warden/hit.ogg': ogg,
      'assets/minecraft/sounds/mob/warden/wrong.ogg': ogg,
    });
    const res = await importPack('t.zip', zip);
    const s = res.manifest.sounds;
    expect(s['mob.cogling.give']).toEqual(['sounds/mob/copper_golem/drop1.ogg', 'sounds/mob/copper_golem/drop2.ogg']);
    expect(s['mob.gnarlwatch.twitch']).toEqual(['sounds/mob/creaking/twitch1.ogg']);
    expect(s['mob.echomaw.attack']).toEqual(['sounds/mob/warden/hit.ogg']);
  });

  it('is Strata 1.37.0 or later', () => { expect(GAME_VERSION.localeCompare('1.37.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0); });
});
