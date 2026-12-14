import { describe, it, expect } from 'vitest';
import { SUPPORTER_CENTS, SUPPORTER_SHARD_MULT, SUPPORTER_WELCOME_SHARDS, HOST_SLOT_STALE, shardsEarned, welcomeSession, claimHostSlot } from '../src/core/supporter';
import { freshHost, hostView, hostLine, coverBySupporter, DAY, HOST_GRACE } from '../src/core/hosting';
import { priceLabel } from '../workers/stripe';

describe('supporter perks', () => {
  it('costs five dollars a month by default', () => {
    expect(SUPPORTER_CENTS).toBe(500);
    expect(priceLabel({})).toBe('$5 USD a month');
    expect(priceLabel({ SUPPORTER_AMOUNT: '350', SUPPORTER_CURRENCY: 'nzd' })).toBe('$3.50 NZD a month');
  });

  it('earns ten times the shards from play', () => {
    expect(SUPPORTER_SHARD_MULT).toBe(10);
    expect(shardsEarned(1, false)).toBe(1);
    expect(shardsEarned(1, true)).toBe(10);
    expect(shardsEarned(3, true)).toBe(30);
    expect(shardsEarned(0, true)).toBe(0);
    expect(shardsEarned(-4, true)).toBe(0);
    expect(shardsEarned(2.9, false)).toBe(2);
  });

  it('has a one-time welcome package of 1150 shards with one key per player', () => {
    expect(SUPPORTER_WELCOME_SHARDS).toBe(1150);
    expect(welcomeSession('p1')).toBe(welcomeSession('p1'));
    expect(welcomeSession('p1')).not.toBe(welcomeSession('p2'));
    expect(welcomeSession('p1').startsWith('welcome:')).toBe(true);
  });

  it('gives each supporter one free hosted world at a time', () => {
    const now = 1e12;
    const first = claimHostSlot(null, 'AAAA', now);
    expect(first).toEqual({ ok: true, slot: { room: 'AAAA', at: now } });
    const again = claimHostSlot(first.slot, 'AAAA', now + DAY);
    expect(again).toEqual({ ok: true, slot: { room: 'AAAA', at: now + DAY } });
    const other = claimHostSlot(again.slot, 'BBBB', now + 2 * DAY);
    expect(other.ok).toBe(false);
    expect(other.slot.room).toBe('AAAA');
    const later = claimHostSlot(again.slot, 'BBBB', now + DAY + HOST_SLOT_STALE + 1);
    expect(later).toEqual({ ok: true, slot: { room: 'BBBB', at: now + DAY + HOST_SLOT_STALE + 1 } });
  });
});

describe('supporter hosting', () => {
  const now = 1e12;

  it('keeps a world running for as long as its owner is a supporter', () => {
    const h = freshHost(now, 3);
    expect(coverBySupporter(h, now + 30 * DAY)).toBe(true);
    const v = hostView(h, now + 10 * DAY);
    expect(v.phase).toBe('active');
    expect(v.until).toBe(now + 30 * DAY);
    expect(v.sup).toBe(true);
    expect(hostLine(v, now + 10 * DAY)).toMatch(/Supporter/);
  });

  it('does not report a change when nothing moved, and never shortens cover', () => {
    const h = freshHost(now, 3);
    coverBySupporter(h, now + 30 * DAY);
    expect(coverBySupporter(h, now + 30 * DAY)).toBe(false);
    expect(coverBySupporter(h, now + 5 * DAY)).toBe(false);
    expect(h.sup).toBe(now + 30 * DAY);
  });

  it('freezes the world, without deleting it, once the membership has lapsed', () => {
    const h = freshHost(now, 3);
    coverBySupporter(h, now + 30 * DAY);
    const v = hostView(h, now + 30 * DAY + HOST_GRACE + 1);
    expect(v.phase).toBe('locked');
    expect(v.sup).toBe(false);
  });

  it('leaves paid and trial hosting lines alone', () => {
    const h = freshHost(now, 3);
    const v = hostView(h, now + DAY);
    expect(v.sup).toBe(false);
    expect(hostLine(v, now + DAY)).toMatch(/Free hosting ends/);
    h.paid = now + 40 * DAY; h.sub = 'sub_1'; h.status = 'active';
    coverBySupporter(h, now + 20 * DAY);
    const w = hostView(h, now + DAY);
    expect(w.sup).toBe(false);
    expect(hostLine(w, now + DAY)).toMatch(/renews/);
  });
});

import { parseSelector, isSelector, splitCommand, pickTargets, SelTarget } from '../src/core/sim/selectors';

describe('target selectors', () => {
  const t = (id: string, x: number, z: number, more: Partial<SelTarget> = {}): SelTarget => ({ id, name: id, type: 'player', player: true, x, y: 64, z, mode: 'survival', level: 0, ...more });
  const me = t('me', 0, 0);
  const pool = [me, t('ann', 3, 0), t('bob', 10, 0, { mode: 'creative', level: 12 }), t('z1', 4, 0, { name: 'Zombie', type: 'zombie', player: false }), t('z2', 30, 0, { name: 'Zombie', type: 'zombie', player: false }), t('c1', 6, 0, { name: 'Cow', type: 'cow', player: false })];
  const ids = (s: string, rand = () => 0) => { const sel = parseSelector(s); if ('error' in sel) throw new Error(sel.error); return pickTargets(sel, me, pool, rand).map((o) => o.id); };

  it('knows a selector from a player name', () => {
    expect(isSelector('@a')).toBe(true);
    expect(isSelector('@e[type=zombie]')).toBe(true);
    expect(isSelector('@a{distance=..5}')).toBe(true);
    expect(isSelector('ann')).toBe(false);
    expect(isSelector('@ann')).toBe(false);
  });

  it('picks everyone, self, the nearest and a random player', () => {
    expect(ids('@a')).toEqual(['me', 'ann', 'bob']);
    expect(ids('@s')).toEqual(['me']);
    expect(ids('@p')).toEqual(['me']);
    expect(ids('@r', () => 0.99)).toEqual(['bob']);
    expect(ids('@e').length).toBe(6);
  });

  it('filters by type, name, distance and game mode, in square or curly brackets', () => {
    expect(ids('@e[type=zombie]')).toEqual(['z1', 'z2']);
    expect(ids('@e[type=!zombie,type=!player]')).toEqual(['c1']);
    expect(ids('@e{type=zombie,distance=..10}')).toEqual(['z1']);
    expect(ids('@a[distance=1..]')).toEqual(['ann', 'bob']);
    expect(ids('@a[distance=3]')).toEqual(['ann']);
    expect(ids('@a[name=!me]')).toEqual(['ann', 'bob']);
    expect(ids('@a[name=BOB]')).toEqual(['bob']);
    expect(ids('@a[gamemode=creative]')).toEqual(['bob']);
    expect(ids('@a[gamemode=!creative]')).toEqual(['me', 'ann']);
    expect(ids('@a[level=10..]')).toEqual(['bob']);
    expect(ids('@e[type=minecraft:cow]')).toEqual(['c1']);
  });

  it('sorts and limits', () => {
    expect(ids('@e[sort=nearest,limit=2]')).toEqual(['me', 'ann']);
    expect(ids('@e[sort=furthest,limit=1]')).toEqual(['z2']);
    expect(ids('@a[limit=1]')).toEqual(['me']);
    expect(ids('@e[type=zombie,sort=random,limit=1]', () => 0.99)).toEqual(['z2']);
    expect(ids('@p[name=!me]')).toEqual(['ann']);
    expect(ids('@a[c=2]')).toEqual(['me', 'ann']);
    expect(ids('@e[r=5,type=!player]')).toEqual(['z1']);
  });

  it('measures from x, y and z when they are given, and supports a box', () => {
    expect(ids('@e[x=30,y=64,z=0,distance=..2]')).toEqual(['z2']);
    expect(ids('@e[x=2,y=60,z=-1,dx=5,dy=10,dz=2]')).toEqual(['ann', 'z1', 'c1']);
  });

  it('explains what is wrong with a bad selector', () => {
    const bad = (s: string) => { const r = parseSelector(s); return 'error' in r ? r.error : ''; };
    expect(bad('@x')).toMatch(/Unknown selector/);
    expect(bad('@a[type=zombie')).toMatch(/closing/);
    expect(bad('@a[colour=red]')).toMatch(/colour/);
    expect(bad('@a[limit=0]')).toMatch(/limit/);
    expect(bad('@a[distance=abc]')).toMatch(/distance/);
    expect(bad('@a[sort=sideways]')).toMatch(/sort/);
  });

  it('keeps a selector with spaces in one piece when a command is split', () => {
    expect(splitCommand('/tpahere @a[distance=..10, name=!bob] now')).toEqual(['tpahere', '@a[distance=..10,name=!bob]', 'now']);
    expect(splitCommand('give ann  diamond 3')).toEqual(['give', 'ann', 'diamond', '3']);
    expect(splitCommand('/kill @e{type=zombie, limit=2}')).toEqual(['kill', '@e{type=zombie,limit=2}']);
    expect(splitCommand('/say hello [not a selector] there')).toEqual(['say', 'hello', '[not', 'a', 'selector]', 'there']);
  });
});

import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, SimEvent } from '../src/core/sim/WorldSim';
import { B } from '../src/core/blocks';
import { I, getItem } from '../src/core/items';
import { countItem } from '../src/core/inventory';
import { SELECTOR_COOLDOWN_TICKS } from '../src/core/supporter';

type P = ReturnType<typeof newPlayer>;
const G = 64;

function world(seed = 100) {
  const gen = new WorldGenerator(seed, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const base = (_x: number, y: number) => (y === 0 ? B.BEDROCK : y < G - 3 ? B.STONE : y < G ? B.DIRT : y === G ? B.GRASS : 0);
  const resets: string[] = [], touched: string[] = [];
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? base(x, y), setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); }, isLoaded: () => true,
    reset: (cx, cz) => { resets.push(`${cx},${cz}`); for (const key of [...blocks.keys()]) { const [x, , z] = key.split(',').map(Number); if (x >> 4 === cx && z >> 4 === cz) blocks.delete(key); } return true; },
    built: (cx, cz) => { touched.push(`${cx},${cz}`); },
  };
  const events: SimEvent[] = [];
  const sim = new WorldSim({ seed, store, gen, difficulty: 'normal', emit: (e) => events.push(e), validateMoves: false, authoritative: true, spawn: { x: 0.5, y: G + 1, z: 0.5 } });
  sim.settings.tpDelay = 0; sim.settings.mobSpawning = false; sim.settings.randomTickSpeed = 0;
  let now = 100000;
  sim.setNow(now);
  const add = (id: string, x = 0.5, z = 0.5): P => { const p = newPlayer(id, id, 'survival', { x, y: G + 1, z }); sim.addPlayer(p); p.x = x; p.y = G + 1; p.z = z; return p; };
  const ticks = (n: number) => { for (let i = 0; i < n; i++) { now += 50; sim.setNow(now); sim.tick(); } };
  const msgs = (to: string) => events.filter((e) => e.e === 'msg' && (e as { to?: string }).to === to).map((e) => (e as { text: string }).text);
  return { sim, gen, add, ticks, events, msgs, store, blocks, resets, touched };
}

describe('selectors in commands', () => {
  it('lets a supporter call everyone with /tpahere @a, and nobody else', () => {
    const w = world();
    const a = w.add('ann'), b = w.add('bob', 20), c = w.add('cat', 40);
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/Supporter/);
    expect(w.msgs('bob').length).toBe(0);
    a.supporter = '#ffd700';
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/2 players/);
    expect(w.msgs('bob').some((t) => /ann wants you to teleport to them/.test(t))).toBe(true);
    expect(w.msgs('cat').some((t) => /ann wants you to teleport to them/.test(t))).toBe(true);
    expect(w.msgs('ann').some((t) => /wants you to teleport/.test(t))).toBe(false);
    w.sim.command(b, '/tpaccept');
    w.ticks(5);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(2);
    expect(Math.hypot(c.x - a.x, c.z - a.z)).toBeGreaterThan(30);
  });

  it('makes supporters wait between mass requests, but not operators', () => {
    const w = world();
    const a = w.add('ann'); w.add('bob', 20);
    a.supporter = '#ffd700';
    expect(w.sim.command(a, '/tpahere @a[distance=..50]')).toMatch(/Request sent/);
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/wait/i);
    w.ticks(SELECTOR_COOLDOWN_TICKS + 1);
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/Request sent/);
    a.supporter = undefined; a.op = true;
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/Request sent/);
    expect(w.sim.command(a, '/tpahere @a')).toMatch(/Request sent/);
  });

  it('keeps single-player requests open to everyone and reports empty matches', () => {
    const w = world();
    const a = w.add('ann'); w.add('bob', 20); w.add('cat', 40);
    expect(w.sim.command(a, '/tpahere bob')).toMatch(/Request sent to bob/);
    a.supporter = '#ffd700';
    expect(w.sim.command(a, '/tpahere @a[distance=..5]')).toMatch(/No other players/);
    expect(w.sim.command(a, '/tpahere @a[colour=red]')).toMatch(/colour/);
    expect(w.sim.command(a, '/tpa @a')).toMatch(/one player/);
    expect(w.sim.command(a, '/tpa @p')).toMatch(/Request sent to bob/);
  });

  it('gives, heals and sets game modes for a selector, operators only', () => {
    const w = world();
    const a = w.add('ann'), b = w.add('bob', 20);
    a.mode = 'creative'; w.sim.settings.cheats = true;
    expect(w.sim.command(a, '/give @a aetherite 2')).toMatch(/operators/i);
    expect(countItem(b.inv, I.AETHERITE)).toBe(0);
    a.op = true;
    expect(w.sim.command(a, '/give @a aetherite 2')).toMatch(/2 players/);
    expect(countItem(a.inv, I.AETHERITE)).toBe(2);
    expect(countItem(b.inv, I.AETHERITE)).toBe(2);
    expect(w.sim.command(a, '/give @s aetherite 1')).toMatch(/Gave 1/);
    b.health = 3;
    expect(w.sim.command(a, '/heal @a[name=bob]')).toMatch(/bob/);
    expect(b.health).toBe(20);
    expect(w.sim.command(a, '/gamemode creative @a[name=bob]')).toMatch(/bob/);
    expect(b.mode).toBe('creative');
  });

  it('kills and moves creatures picked with @e', () => {
    const w = world();
    const a = w.add('ann'), b = w.add('bob', 20);
    a.op = true;
    const z1 = w.sim.spawnMob('hollowed', 3.5, G + 1, 0.5), z2 = w.sim.spawnMob('hollowed', 40.5, G + 1, 0.5), cow = w.sim.spawnMob('woolhorn', 5.5, G + 1, 0.5);
    expect(w.sim.command(a, '/kill @e[type=zombie,distance=..10]')).toMatch(/1/);
    w.ticks(40);
    expect(w.sim.entities.has(z1.id)).toBe(false);
    expect(w.sim.entities.has(z2.id)).toBe(true);
    expect(w.sim.command(a, '/tp @e[type=sheep] 30 65 30')).toMatch(/1/);
    expect([Math.floor(cow.x), Math.floor(cow.z)]).toEqual([30, 30]);
    expect(w.sim.command(a, '/tp @a[name=bob] @s')).toMatch(/bob/);
    w.ticks(5);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(2);
    expect(a.dead).toBeFalsy();
    b.op = false;
    expect(w.sim.command(b, '/kill @e')).toMatch(/permission|operators/i);
    expect(w.sim.entities.has(z2.id)).toBe(true);
  });

  it('leaves item frames, paintings and armour stands alone unless they are named', () => {
    const w = world();
    const a = w.add('ann'); a.op = true;
    w.sim.spawnMob('hollowed', 3.5, G + 1, 0.5);
    const stand = [...w.sim.entities.values()].length;
    expect(stand).toBe(1);
    const e = w.sim.spawnMob('hollowed', 4.5, G + 1, 0.5);
    (e as { kind: string }).kind = 'stand';
    expect(w.sim.command(a, '/kill @e[type=!player]')).toMatch(/1/);
    expect(w.sim.entities.has(e.id)).toBe(true);
    expect(w.sim.command(a, '/kill @e[type=armor_stand]')).toMatch(/1/);
    expect(w.sim.entities.has(e.id)).toBe(false);
  });
});

import { SPECIAL_DUR } from '../src/core/items';

describe('amethyst tools', () => {
  it('last three times as long as before', () => {
    expect(SPECIAL_DUR).toBe(9000);
    for (const id of [I.AMETHYST_PICKAXE, I.AMETHYST_AXE, I.AMETHYST_SHOVEL, I.AMETHYST_HOE, I.AMETHYST_SWORD]) expect(getItem(id)!.tool!.durability).toBe(9000);
  });

  it('leaves ordinary netherite and diamond tools as they were', () => {
    expect(getItem(getItemKey('cinderite_pickaxe'))!.tool!.durability).toBe(2032);
    expect(getItem(getItemKey('aetherite_pickaxe'))!.tool!.durability).toBe(1562);
  });
});

function getItemKey(key: string): number {
  for (let i = 1; i < 8192; i++) if (getItem(i)?.key === key) return i;
  throw new Error(`no item ${key}`);
}

import { defaultSellPrices, unpricedItems, SHOP, sellValue } from '../src/core/economy';
import { ITEMS } from '../src/core/items';

describe('shop prices', () => {
  const p = defaultSellPrices();
  const at = (key: string) => p.get(getItemKey(key)) ?? 0;

  it('prices netherite far above diamond', () => {
    expect(at('ancient_debris')).toBeGreaterThanOrEqual(at('aetherite') * 2);
    expect(at('cinderite_ingot')).toBeGreaterThanOrEqual(at('aetherite') * 8);
    expect(at('cinderite_block')).toBeGreaterThanOrEqual(at('cinderite_ingot') * 8);
    expect(at('cinderite_block')).toBeGreaterThan(at('aetherite_block') * 8);
    for (const part of ['pickaxe', 'axe', 'shovel', 'sword', 'hoe', 'helmet', 'chestplate', 'leggings', 'boots']) expect(at(`cinderite_${part}`)).toBeGreaterThan(at(`aetherite_${part}`) + at('cinderite_ingot') / 2);
    for (const part of ['pickaxe', 'axe', 'shovel', 'sword', 'hoe']) expect(at(`amethyst_${part}`)).toBeGreaterThanOrEqual(at(`cinderite_${part}`));
  });

  it('gives rare drops a price that matches how hard they are to get', () => {
    const floor: Record<string, number> = { nether_star: 5000, elytra: 5000, dragon_egg: 10000, dragon_head: 2000, heart_of_the_sea: 1000, wither_skeleton_skull: 1000, trident: 500, totem_of_undying: 300, shulker_shell: 200, echo_shard: 150, sniffer_egg: 200, enchanted_book: 100, music_disc_starling: 100, nautilus_shell: 50, sculk_catalyst: 100, turtle_egg: 30, turtle_scute: 20, ghast_tear: 60, breeze_rod: 30, phantom_membrane: 15 };
    for (const [k, v] of Object.entries(floor)) expect(at(k), k).toBeGreaterThanOrEqual(v);
    expect(at('nether_star')).toBeGreaterThan(at('cinderite_ingot'));
  });

  it('values an ore block at least as much as what it drops', () => {
    expect(at('aetherite_ore')).toBeGreaterThanOrEqual(at('aetherite'));
    expect(at('deepslate_aetherite_ore')).toBe(at('aetherite_ore'));
    expect(at('emerald_ore')).toBeGreaterThanOrEqual(at('emerald'));
    expect(at('coal_ore')).toBeGreaterThanOrEqual(at('coal'));
    expect(at('deepslate_iron_ore')).toBe(at('iron_ore'));
  });

  it('keeps weathered copper worth the same as fresh copper', () => {
    for (const stage of ['exposed', 'weathered', 'oxidized']) {
      expect(at(`${stage}_copper`)).toBe(at('copper_block'));
      expect(at(`${stage}_copper_door`)).toBe(at('copper_door'));
      expect(at(`${stage}_copper_golem_statue`)).toBe(at('copper_golem_statue'));
    }
  });

  it('has a deliberate price for every item, so new items cannot slip in unpriced', () => {
    expect(unpricedItems()).toEqual([]);
    for (const it of ITEMS) if (it && !/pulling|_pull|loaded|crossbow_arrow/.test(it.key)) expect(p.get(it.id) ?? 0, it.key).toBeGreaterThan(0);
  });

  it('still never lets you buy from the shop and sell back for profit', () => {
    for (const c of SHOP) for (const e of c.items) expect(sellValue({ id: e.id, count: e.count }, p), e.key).toBeLessThan(e.price);
  });
});

import { GenRegistry, GEN_LEVEL } from '../src/core/worldgen/genLevel';

describe('admin chunk reset', () => {
  it('is for operators only', () => {
    const w = world();
    const a = w.add('ann');
    a.mode = 'creative'; w.sim.settings.cheats = true;
    expect(w.sim.command(a, '/resetchunk')).toMatch(/operators/i);
    expect(w.resets).toEqual([]);
  });

  it('asks for confirmation, then puts the chunk back to how the world made it', () => {
    const w = world();
    const a = w.add('ann', 8.5, 8.5); a.op = true;
    w.store.setBlock(3, G + 1, 3, B.OAK_PLANKS);
    w.store.setBlock(20, G + 1, 3, B.OAK_PLANKS);
    expect(w.sim.command(a, '/resetchunk')).toMatch(/confirm/i);
    expect(w.resets).toEqual([]);
    expect(w.sim.command(a, '/resetchunk confirm')).toMatch(/1 chunk/);
    expect(w.resets).toEqual(['0,0']);
    expect(w.store.getBlock(3, G + 1, 3)).toBe(0);
    expect(w.store.getBlock(20, G + 1, 3)).toBe(B.OAK_PLANKS);
    const ev = w.events.filter((e) => e.e === 'chunkReset') as unknown as { cx: number; cz: number }[];
    expect(ev.map((e) => `${e.cx},${e.cz}`)).toEqual(['0,0']);
  });

  it('takes a radius, capped at 16 (33 x 33 chunks) since v114', () => {
    const w = world();
    const a = w.add('ann', 8.5, 8.5); a.op = true;
    expect(w.sim.command(a, '/resetchunk 1 confirm')).toMatch(/9 chunks/);
    expect(w.resets.length).toBe(9);
    expect(w.sim.command(a, '/resetchunk 17 confirm')).toMatch(/0 to 16/);
    expect(w.resets.length).toBe(9);
    expect(w.sim.command(a, '/resetchunk 16 confirm')).toMatch(/1089 chunks/);
    expect(w.resets.length).toBe(9 + 1089);
  });

  it('clears creatures, drops and containers inside the chunk but not next door', () => {
    const w = world();
    const a = w.add('ann', 8.5, 8.5); a.op = true;
    const inside = w.sim.spawnMob('hollowed', 4.5, G + 1, 4.5), outside = w.sim.spawnMob('hollowed', 20.5, G + 1, 4.5);
    w.sim.blockEntities.set('5,65,5', { type: 'chest', items: [] } as never);
    w.sim.blockEntities.set('21,65,5', { type: 'chest', items: [] } as never);
    w.sim.command(a, '/resetchunk confirm');
    expect(w.sim.entities.has(inside.id)).toBe(false);
    expect(w.sim.entities.has(outside.id)).toBe(true);
    expect(w.sim.blockEntities.has('5,65,5')).toBe(false);
    expect(w.sim.blockEntities.has('21,65,5')).toBe(true);
    expect(a.dead).toBeFalsy();
  });

  it('says so when the world cannot reset chunks', () => {
    const w = world();
    const a = w.add('ann'); a.op = true;
    (w.store as { reset?: unknown }).reset = undefined;
    expect(w.sim.command(a, '/resetchunk confirm')).toMatch(/cannot/i);
  });
});

describe('player-built chunk tracking', () => {
  it('marks a chunk the first time a player builds or digs in it, and only once', () => {
    const w = world();
    const a = w.add('ann', 8.5, 8.5); a.mode = 'creative';
    w.sim.breakBlock(3, G, 3, a);
    w.sim.breakBlock(4, G, 3, a);
    expect(w.touched).toEqual(['0,0']);
    w.sim.breakBlock(20, G, 3, a);
    expect(w.touched).toEqual(['0,0', '1,0']);
  });

  it('does not mark chunks changed by the world itself', () => {
    const w = world();
    w.add('ann', 8.5, 8.5);
    w.sim.breakBlock(3, G, 3, null);
    w.ticks(40);
    expect(w.touched).toEqual([]);
  });

  it('lets a generation level be set back to current for one chunk', () => {
    const reg = new GenRegistry(2, [[0, 0]]);
    expect(reg.level(0, 0)).toBe(2);
    const seen: [string, number][] = [];
    const reg2 = new GenRegistry(2, [[0, 0]], undefined, undefined, (k, v) => seen.push([k, v]));
    reg2.level(0, 0);
    reg2.set(0, 0, GEN_LEVEL);
    expect(seen[seen.length - 1]).toEqual(['0,0', GEN_LEVEL]);
    expect(reg2.level(0, 0)).toBe(GEN_LEVEL);
    expect(reg2.level(1, 0)).toBe(2);
    expect(reg2.encode()[String(GEN_LEVEL)]).toContain('0,0');
  });
});

import { TB, makeBlock, blockId } from '../src/core/blocks';

describe('turtle eggs as bait', () => {
  const egg = (w: ReturnType<typeof world>, x: number, z: number) => { w.sim.setBlock(x, G, z, B.SAND); w.sim.setBlock(x, G + 1, z, makeBlock(TB.TURTLE_EGG, 0)); };
  const setup = () => { const w = world(); const a = w.add('ann', 6.5, 6.5); a.mode = 'creative'; w.sim.time = 18000; w.sim.settings.dayCycle = false; return w; };

  it('draws zombies in from up to 24 blocks away to trample the eggs', () => {
    const w = setup();
    egg(w, 14, 0);
    const z = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5);
    let gone = false, nearest = 99;
    for (let i = 0; i < 80 && !gone; i++) { w.ticks(20); nearest = Math.min(nearest, Math.hypot(z.x - 14.5, z.z - 0.5)); gone = blockId(w.store.getBlock(14, G + 1, 0)) !== TB.TURTLE_EGG; }
    expect(nearest).toBeLessThan(1.5);
    expect(gone).toBe(true);
  });

  it('draws zombified piglins too', () => {
    const w = setup();
    egg(w, 10, 0);
    const z = w.sim.spawnMob('cinderhusk', 0.5, G + 1, 0.5);
    let nearest = 99;
    for (let i = 0; i < 60; i++) { w.ticks(20); nearest = Math.min(nearest, Math.hypot(z.x - 10.5, z.z - 0.5)); }
    expect(nearest).toBeLessThan(1.5);
  });

  it('is ignored by skeletons and by zombies that are too far away', () => {
    const w = setup();
    egg(w, 40, 0);
    const z = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5), s = w.sim.spawnMob('rattlebone', 30.5, G + 1, 0.5);
    w.ticks(200);
    expect(z.egg).toBeUndefined();
    expect(s.egg).toBeUndefined();
    expect(blockId(w.store.getBlock(40, G + 1, 0))).toBe(TB.TURTLE_EGG);
  });

  it('forgets an egg once it is gone', () => {
    const w = setup();
    egg(w, 8, 0);
    const z = w.sim.spawnMob('hollowed', 0.5, G + 1, 0.5);
    w.ticks(60);
    expect(z.egg).toEqual([8, G + 1, 0]);
    w.sim.setBlock(8, G + 1, 0, 0);
    w.ticks(60);
    expect(z.egg).toBeUndefined();
  });
});

import { packStale, upgradeMode, IMPORTER_VERSION, CATALOG } from '../src/resources/ResourcePackImporter';
import { GAME_VERSION, PROTOCOL_VERSION, MIN_PROTOCOL_VERSION } from '../src/core/constants';
import { readFileSync } from 'node:fs';

describe('resource pack refresh after an update', () => {
  const cur = { importer: IMPORTER_VERSION, catalog: CATALOG, game: GAME_VERSION };

  it('does nothing for a pack imported by this version', () => {
    expect(upgradeMode([cur])).toBe('none');
    expect(upgradeMode([])).toBe('none');
  });

  it('refreshes in the background when only the game version moved, so nobody waits', () => {
    const old = { ...cur, game: '0.99.0' };
    expect(packStale(old)).toBe(true);
    expect(upgradeMode([old])).toBe('background');
    expect(upgradeMode([cur, old])).toBe('background');
  });

  it('still refreshes before play when the importer or the block and item list changed', () => {
    expect(upgradeMode([{ ...cur, importer: IMPORTER_VERSION - 1 }])).toBe('blocking');
    expect(upgradeMode([{ ...cur, catalog: 'zzz' }])).toBe('blocking');
    expect(upgradeMode([{ ...cur, game: '0.99.0' }, { ...cur, catalog: 'zzz' }])).toBe('blocking');
    expect(upgradeMode([{}])).toBe('blocking');
  });
});

describe('v100 release', () => {
  it('is version 1.0.0 on protocol 86', () => {
    expect(GAME_VERSION.localeCompare('1.0.0', undefined, { numeric: true }) >= 0).toBe(true);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(86);
    expect(MIN_PROTOCOL_VERSION).toBeGreaterThanOrEqual(86);
  });

  it('does not pin the old two dollar Stripe price in the deploy settings', () => {
    const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
    expect(cfg).not.toContain('price_1Ug8PCAARygIHEjFEpARKYs8');
    expect(/sk_(live|test)_|whsec_/.test(cfg)).toBe(false);
  });
});
