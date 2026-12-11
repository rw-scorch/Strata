import { describe, it, expect } from 'vitest';
import { WorldGenerator } from '../src/core/worldgen/WorldGenerator';
import { WorldSim, WorldStore, newPlayer, ruleSnapshot, MF, RULE_KEYS } from '../src/core/sim/WorldSim';
import { B, blockId } from '../src/core/blocks';
import { validCharter, CHARTERS, CHARTER_INFO, CLAIM_LIMIT_DEFAULT } from '../src/core/charter';
import { ClaimBook, isPublicUse } from '../src/core/sim/claims';
import { Sandbox, failed, type Reply } from '../src/breach/Sandbox';
import { cleanStore, extractCode, scriptName, freshStore, codeOf, KIT_ID, KIT_SOURCE, TEMPLATES } from '../src/breach/store';
import { keyCodeOf, keyLabel, toMcYaw, toStrataYaw } from '../src/breach/BreachClient';
import { AI_BRIEF } from '../src/breach/brief';
import { GAME_VERSION, PROTOCOL_VERSION } from '../src/core/constants';

type P = ReturnType<typeof newPlayer>;

function flat(validate = true) {
  const gen = new WorldGenerator(5, null);
  const blocks = new Map<string, number>();
  const k = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const store: WorldStore = {
    getBlock: (x, y, z) => blocks.get(k(x, y, z)) ?? (y < 64 && y > 0 ? B.STONE : y === 0 ? B.BEDROCK : 0),
    setBlock: (x, y, z, v) => { blocks.set(k(x, y, z), v); },
    isLoaded: () => true,
  };
  const sim = new WorldSim({ seed: 5, store, gen, difficulty: 'normal', emit: () => {}, validateMoves: validate, authoritative: true, spawn: { x: 0.5, y: 64, z: 0.5 } });
  sim.settings.tpDelay = 0;
  const add = (id: string, x: number, z: number, op = false): P => { const p = newPlayer(id, id, 'survival', { x, y: 64, z }); p.op = op; sim.addPlayer(p); return p; };
  const run = (p: P, line: string) => sim.command(p, line);
  return { sim, store, add, run };
}

describe('v65 charters', () => {
  it('validates charter names and keeps Frontier as the default', () => {
    expect(validCharter('haven')).toBe('haven');
    expect(validCharter('breach')).toBe('breach');
    expect(validCharter('anarchy')).toBe('frontier');
    expect(validCharter(undefined)).toBe('frontier');
    expect(CHARTERS).toEqual(['frontier', 'haven', 'breach']);
    for (const c of CHARTERS) expect(CHARTER_INFO[c].name.length).toBeGreaterThan(3);
    expect(RULE_KEYS).toContain('charter');
    expect(RULE_KEYS).toContain('claimLimit');
  });

  it('only operators can change the charter, and it travels with the rules', () => {
    const { sim, add, run } = flat();
    const op = add('op', 0.5, 0.5, true), guest = add('guest', 3.5, 0.5);
    expect(run(guest, '/charter breach')).toMatch(/Only operators/);
    expect(sim.charter).toBe('frontier');
    expect(run(guest, '/charter')).toMatch(/Frontier/);
    expect(run(op, '/charter haven')).toMatch(/Haven/);
    expect(sim.charter).toBe('haven');
    expect(ruleSnapshot(sim.settings).charter).toBe('haven');
    expect(run(op, '/charter nonsense')).toMatch(/Usage/);
    expect(run(op, '/gamerule claimLimit 5')).toMatch(/now set to: 5/);
    expect(run(guest, '/gamerule claimLimit 500')).toMatch(/permission/);
  });

  it('forces PvP off in Haven and on in Breach', () => {
    for (const [charter, pvp, expected] of [['frontier', false, false], ['frontier', true, true], ['haven', true, false], ['breach', false, true]] as const) {
      const { sim, add } = flat(false);
      sim.settings.charter = charter;
      sim.settings.pvp = pvp;
      const a = add('a', 0.5, 0.5), b = add('b', 2.5, 0.5);
      a.yaw = -Math.PI / 2;
      sim.setNow(5000);
      const hp = b.health;
      sim.attackPlayer(a, 'b');
      expect(b.health < hp, `${charter} pvp=${pvp}`).toBe(expected);
    }
  });
});

describe('v65 Haven claims', () => {
  it('claim book bookkeeping, trust and save round trip', () => {
    const c = new ClaimBook();
    const ann = { id: 'ann', name: 'Ann' }, bo = { id: 'bo', name: 'Bo' };
    expect(c.claim(ann, 0, 0)).toBe('ok');
    expect(c.claim(ann, 0, 0)).toBe('mine');
    expect(c.claim(bo, 0, 0)).toBe('taken');
    expect(c.claim(ann, 1, 0)).toBe('ok');
    expect(c.countOf('ann')).toBe(2);
    expect(c.allows('bo', 5, 5)).toBe(false);
    expect(c.allows('bo', 40, 5)).toBe(true);
    expect(c.trust(ann, bo)).toBe(true);
    expect(c.allows('bo', 5, 5)).toBe(true);
    expect(c.sameOwner(1, 1, 20, 1)).toBe(true);
    expect(c.sameOwner(40, 1, 1, 1)).toBe(false);
    expect(c.sameOwner(1, 1, 40, 1)).toBe(true);
    const copy = new ClaimBook();
    copy.load(JSON.parse(JSON.stringify(c.save())));
    expect(copy.countOf('ann')).toBe(2);
    expect(copy.allows('bo', 5, 5)).toBe(true);
    expect(copy.untrust('ann', 'BO')?.id).toBe('bo');
    expect(copy.allows('bo', 5, 5)).toBe(false);
    expect(copy.unclaimAll('ann')).toBe(2);
    copy.load({ o: [['../evil', 'x', []]], c: [[0, 0, 0]] });
    expect(copy.size).toBe(0);
    expect(isPublicUse('oak_door')).toBe(true);
    expect(isPublicUse('crafting_table')).toBe(true);
    expect(isPublicUse('chest')).toBe(false);
    expect(isPublicUse('barrel')).toBe(false);
  });

  it('claims stop strangers breaking, building and opening chests, until trusted', () => {
    const { sim, store, add, run } = flat();
    sim.settings.charter = 'haven';
    const ann = add('ann', 8.5, 8.5), bo = add('bo', 9.5, 10.5), op = add('op', 7.5, 9.5, true);
    expect(run(ann, '/claim')).toMatch(/Claimed 1 chunk/);
    expect(run(bo, '/claim')).toMatch(/belongs to someone else/);
    expect(sim.digStart(bo, 9, 63, 9)).toBe(false);
    expect(sim.digFinish(bo, 9, 63, 9)).toBe(false);
    expect(store.getBlock(9, 63, 9)).toBe(B.STONE);
    bo.inv.slots[0] = { id: B.COBBLESTONE, count: 8 }; bo.inv.selected = 0;
    expect(sim.use(bo, 9, 63, 9, 0, 1, 0)).toBe(true);
    expect(store.getBlock(9, 64, 9)).toBe(0);
    store.setBlock(10, 64, 10, B.CHEST);
    sim.ensureBlockEntity(10, 64, 10);
    bo.inv.slots[0] = null;
    sim.use(bo, 10, 64, 10, 0, 1, 0);
    expect(bo.screen.type).toBeNull();
    sim.use(op, 10, 64, 10, 0, 1, 0);
    expect(op.screen.type).toBe('chest');
    sim.closeScreen(op);
    expect(run(ann, '/trust bo')).toMatch(/can now build/);
    sim.use(bo, 10, 64, 10, 0, 1, 0);
    expect(bo.screen.type).toBe('chest');
    expect(run(bo, '/unclaim')).toMatch(/Only they or an operator/);
    expect(run(op, '/unclaim')).toMatch(/Released ann's chunk/);
  });

  it('respects the claim limit and refuses claims outside Haven', () => {
    const { sim, add, run } = flat();
    const ann = add('ann', 8.5, 8.5);
    expect(run(ann, '/claim')).toMatch(/Haven feature/);
    sim.settings.charter = 'haven';
    sim.settings.claimLimit = 3;
    expect(run(ann, '/claim 1')).toMatch(/Claimed 3 chunks .*before reaching your limit/);
    expect(run(ann, '/claims')).toMatch(/3 of 3/);
    expect(CLAIM_LIMIT_DEFAULT).toBe(64);
  });

  it('auto-claims the chunk when a container is placed in the wild', () => {
    const { sim, store, add } = flat();
    sim.settings.charter = 'haven';
    const ann = add('ann', 40.5, 40.5);
    ann.inv.slots[0] = { id: B.CHEST, count: 1 }; ann.inv.selected = 0;
    sim.use(ann, 41, 63, 42, 0, 1, 0);
    expect(blockId(store.getBlock(41, 64, 42))).toBe(B.CHEST);
    expect(sim.claims.ownerAt(41, 42)?.id).toBe('ann');
  });

  it('keeps explosions and fire from breaking claimed blocks', () => {
    const { sim, store, add, run } = flat(false);
    sim.settings.charter = 'haven';
    const ann = add('ann', 8.5, 8.5);
    run(ann, '/claim');
    ann.x = 300; ann.z = 300;
    sim.explode(8.5, 63.5, 8.5, 4, { tame: true });
    expect(store.getBlock(8, 63, 8)).toBe(B.STONE);
    sim.explode(40.5, 63.5, 40.5, 4, { tame: true });
    expect(store.getBlock(40, 63, 40)).toBe(0);
    expect(sim.havenSafe(8, 8)).toBe(true);
  });
});

describe('v65 Breach envelope', () => {
  it('strips the fly flag from survival players unless the world is Breach', () => {
    for (const charter of ['frontier', 'breach'] as const) {
      const { sim, add } = flat(true);
      sim.settings.charter = charter;
      const p = add('p', 0.5, 0.5);
      sim.setNow(5000);
      sim.move(p, 0.6, 64, 0.5, 0, 0, MF.FLY);
      expect(!!(p.flags & MF.FLY), charter).toBe(charter === 'breach');
    }
  });

  it('allows longer reach in Breach only', () => {
    for (const charter of ['frontier', 'breach'] as const) {
      const { sim, add } = flat(true);
      sim.settings.charter = charter;
      sim.settings.pvp = true;
      const a = add('a', 0.5, 0.5), b = add('b', 5.5, 0.5);
      a.yaw = -Math.PI / 2;
      sim.setNow(5000);
      const hp = b.health;
      sim.attackPlayer(a, 'b');
      expect(b.health < hp, charter).toBe(charter === 'breach');
    }
  });

  it('accepts fast moves inside the Breach speed cap but not in Frontier', () => {
    const go = (charter: 'frontier' | 'breach', step: number) => {
      const { sim, add } = flat(true);
      sim.settings.charter = charter;
      const p = add('p', 0.5, 0.5);
      (sim as unknown as { tickCount: number }).tickCount = 200;
      let x = 0.5, ok = 0, t = 5000;
      for (let i = 0; i < 120; i++) { t += 50; sim.setNow(t); x += step; if (sim.move(p, x, 64, 0.5, 0, 0, MF.GROUND | MF.SPRINT)) ok++; else x = p.x; }
      return ok;
    };
    expect(go('breach', 2.5)).toBeGreaterThan(115);
    expect(go('frontier', 2)).toBeLessThan(100);
    expect(go('breach', 3.5)).toBeLessThan(100);
  });
});

async function sandbox(extra?: (sb: Sandbox) => void) {
  const sb = await Sandbox.create({ block: (_x, y) => (y < 64 ? 'stone|1' : 'air|4'), ray: () => true });
  extra?.(sb);
  return sb;
}

const me = (o: Record<string, unknown> = {}) => ({ i: 'me', k: 'player', n: 'Me', x: 0.5, y: 64, z: 0.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, ground: true, hp: 20, food: 20, sel: 0, inv: [{ k: 'stone', n: 'Stone', c: 32, b: 1 }], h: 1.8, w: 0.3, eye: 1.62, ...o });
const said = (r: Reply | ReturnType<Sandbox['load']>) => JSON.stringify('out' in r ? r.out : r.reply?.out ?? []);

describe('v65 Breach sandbox', () => {
  it('has no way out to the page, network or host', async () => {
    const sb = await sandbox();
    const r = sb.load('probe', 'probe', `console.log([typeof fetch, typeof XMLHttpRequest, typeof process, typeof window, typeof document, typeof __host, typeof globalThis.std, typeof globalThis.os, typeof WebAssembly, typeof importScripts].join(','));
      try { require('fs'); } catch (e) { console.log('require:' + e.message); }
      try { Java.type('java.lang.Runtime'); } catch (e) { console.log('java:' + e.message); }
      try { __d = null; } catch (e) { console.log('frozen'); }
      console.log('ctor:' + typeof (function(){}).constructor('return this')().fetch);`);
    expect(r.ok).toBe(true);
    const out = said(r);
    expect(out).toContain('undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined');
    expect(out).toContain('not supported');
    expect(out).toContain('Java classes are not available');
    expect(out).toContain('ctor:undefined');
    const t = sb.call('list', {});
    expect(failed(t)).toBe(false);
    sb.dispose();
  });

  it('interrupts runaway scripts and names the module', { timeout: 20000 }, async () => {
    const sb = await sandbox();
    const t0 = performance.now();
    const bad = sb.load('loop', 'loop', 'while (true) {}');
    expect(bad.ok).toBe(false);
    expect(bad.error).toMatch(/interrupted/);
    expect(performance.now() - t0).toBeLessThan(2000);
    const r = sb.load('spin', 'spin', `const s = registerScript({ name: 'spin' }); s.registerModule({ name: 'Spinner', category: 'Fun' }, (m) => { m.on('playerTick', () => { for (;;) {} }); });`);
    expect(r.ok).toBe(true);
    sb.call('toggle', { name: 'Spinner', on: true });
    const tick = sb.call('tick', { st: { me: me(), ents: [], input: {} } }, 5);
    expect(failed(tick) && tick.interrupted).toBe(true);
    expect(sb.culprit()).toBe('Spinner');
    const mem = sb.load('mem', 'mem', 'const a = []; for (;;) a.push(new Array(100000).fill(7));', 3000);
    expect(mem.ok).toBe(false);
    expect(failed(sb.call('list', {}))).toBe(false);
    sb.dispose();
  });

  it('runs the Breach Kit and its modules behave', async () => {
    const sb = await sandbox();
    const r = sb.load(KIT_ID, 'Breach Kit', KIT_SOURCE);
    expect(r.ok).toBe(true);
    expect(r.names).toEqual(expect.arrayContaining(['KillAura', 'TriggerBot', 'Velocity', 'Fly', 'Speed', 'Sprint', 'NoFall', 'Step', 'Spider', 'HighJump', 'SafeWalk', 'Scaffold', 'Reach', 'ESP', 'Tracers', 'Nametags', 'Fullbright']));
    for (const n of ['KillAura', 'ESP', 'Velocity', 'Step']) sb.call('toggle', { name: n, on: true });
    const st = { me: me(), ents: [{ i: 'p:bob', k: 'player', t: 'player', n: 'Bob', x: 2.5, y: 64, z: 1.5, h: 1.8, w: 0.3, hp: 18 }, { i: '77', k: 'mob', t: 'cow', n: 'Cow', x: 1.5, y: 64, z: 0.5, h: 1.3, w: 0.45, hostile: 0 }], input: {} };
    let atk = '';
    let draws = '';
    let step: unknown = null;
    for (let i = 0; i < 6; i++) { const t = sb.call('tick', { st: JSON.parse(JSON.stringify(st)) }) as Reply; atk += JSON.stringify(t.out); draws = JSON.stringify(t.draws); step = t.step; }
    expect(atk).toContain('["atk","p:bob"]');
    expect(atk).not.toContain('"77"');
    expect(atk).toMatch(/\["rot",-\d/);
    expect(draws).toContain('"box","p:bob"');
    expect(step).toBe(1);
    const k = sb.call('knock', { x: 0.4, y: 0.3, z: 0 }) as Reply;
    expect(k.x).toBe(0); expect(k.y).toBe(0);
    sb.call('set', { name: 'Velocity', key: 'horizontal', value: 50 });
    expect((sb.call('knock', { x: 0.4, y: 0.3, z: 0 }) as Reply).x).toBeCloseTo(0.2);
    sb.call('toggle', { name: 'KillAura', on: false });
    sb.call('toggle', { name: 'Scaffold', on: true });
    const air = { block: (_x: number, y: number) => (y < 60 ? 'stone|1' : 'air|4'), ray: () => true };
    sb.dispose();
    const sb2 = await Sandbox.create(air);
    sb2.load(KIT_ID, 'Breach Kit', KIT_SOURCE);
    sb2.call('toggle', { name: 'Scaffold', on: true });
    const placed = sb2.call('tick', { st: { me: me(), ents: [], input: {} } }) as Reply;
    expect(JSON.stringify(placed.out)).toContain('["place",0,63,0]');
    sb2.call('toggle', { name: 'Fly', on: true });
    const fly = sb2.call('tick', { st: { me: me({ ground: false }), ents: [], input: { jump: true, f: true } } }) as Reply;
    expect(JSON.stringify(fly.out)).toMatch(/\["vel",[^\]]*0\.48/);
    expect(JSON.stringify(fly.out)).toContain('["ground",1]');
    sb2.dispose();
  });

  it('supports LiquidBounce-style settings, commands, events and errors', async () => {
    const sb = await sandbox();
    const code = `/// api_version=2
      const script = registerScript.apply({ name: 'LB Style', version: '1.0', authors: ['x'] });
      script.registerModule({ name: 'Echo', category: 'misc', description: 'test', settings: { n: Setting.int({ name: 'N', default: 3, range: [1, 5] }), m: Setting.choose({ name: 'Mode', default: 'B', choices: ['A', 'B'] }) } }, (mod) => {
        mod.on('enable', () => Client.displayChatMessage('n=' + mod.settings.n.get() + ' mode=' + mod.settings.m.value));
        mod.on('chatSend', (e) => { if (e.message === 'secret') e.cancelEvent(); });
        mod.on('playerJump', (e) => { e.motion = 0.9; });
        mod.on('playerMove', (e) => { e.movement = new Vec3d(e.movement.x * 2, e.movement.y, e.movement.z); });
        mod.on('playerTick', () => { throw new Error('boom'); });
      });
      script.registerCommand({ name: 'ping', aliases: ['p'], onExecute(a) { Client.displayChatMessage('pong ' + a); } });`;
    const r = sb.load('lb', 'lb.js', code);
    expect(r.ok).toBe(true);
    const list = sb.call('list', {}) as Reply;
    const echo = list.mods!.find((m) => m.name === 'Echo')!;
    expect(echo.cat).toBe('Misc');
    sb.call('set', { name: 'Echo', key: 'n', value: 99 });
    sb.call('set', { name: 'Echo', key: 'm', value: 'Z' });
    const on = sb.call('toggle', { name: 'Echo', on: true }) as Reply;
    expect(said(on)).toContain('n=5 mode=B');
    expect((sb.call('event', { name: 'chatSend', data: { message: 'secret' } }) as Reply).cancel).toBe(true);
    expect((sb.call('event', { name: 'chatSend', data: { message: 'hi' } }) as Reply).cancel).toBe(false);
    expect((sb.call('jump', { motion: 0.42 }) as Reply).motion).toBe(0.9);
    expect((sb.call('move', { x: 0.1, y: 0, z: 0.2 }) as Reply).x).toBeCloseTo(0.2);
    expect(said(sb.call('command', { line: '.p 7' }) as Reply)).toContain('pong 7');
    let out = '';
    for (let i = 0; i < 8; i++) out += said(sb.call('tick', { st: { me: me(), ents: [], input: {} } }) as Reply);
    expect(out).toContain('boom');
    expect(out).toContain('switched off after repeated errors');
    sb.dispose();
  });
});

describe('v65 Breach client helpers', () => {
  it('cleans stored config and keeps the kit', () => {
    const s = cleanStore({ scripts: [{ id: 'bad id!', name: 'x', code: 'y' }, { id: 'ok1', name: 'Mine', code: 'z', on: false }], mods: { KillAura: { on: true, bind: 'KeyR', set: { range: 5 } }, '<img>': { on: true } }, gui: { key: 'KeyG', list: false } });
    expect(s.scripts.map((x) => x.id)).toEqual([KIT_ID, 'ok1']);
    expect(s.scripts[1].on).toBe(false);
    expect(s.mods.KillAura).toEqual({ on: true, bind: 'KeyR', set: { range: 5 } });
    expect(s.mods['<img>']).toBeUndefined();
    expect(s.gui.key).toBe('KeyG');
    expect(cleanStore('garbage')).toEqual(freshStore());
    expect(codeOf(freshStore().scripts[0])).toBe(KIT_SOURCE);
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(3);
  });

  it('pulls code out of an AI reply and reads the script name', () => {
    const reply = 'Sure! Here it is:\n```js\nconst script = registerScript({ name: "Aimbot Pro" });\n```\nEnjoy.';
    const code = extractCode(reply);
    expect(code).toContain('registerScript');
    expect(code).not.toContain('Enjoy');
    expect(scriptName(code, 'x')).toBe('Aimbot Pro');
    expect(extractCode('plain code();')).toBe('plain code();\n');
  });

  it('maps key names and angles between Minecraft and Strata', () => {
    expect(keyCodeOf('f')).toBe('KeyF');
    expect(keyCodeOf('rshift')).toBe('ShiftRight');
    expect(keyCodeOf('5')).toBe('Digit5');
    expect(keyCodeOf('F7')).toBe('F7');
    expect(keyCodeOf('nonsense')).toBeNull();
    expect(keyLabel('KeyR')).toBe('R');
    expect(keyLabel('ShiftRight')).toBe('RSHIFT');
    for (const deg of [-170, -90, 0, 45, 135]) expect(toMcYaw(toStrataYaw(deg))).toBeCloseTo(deg);
    const yaw = toStrataYaw(-90);
    expect(-Math.sin(yaw)).toBeCloseTo(1);
    expect(-Math.cos(yaw)).toBeCloseTo(0);
  });

  it('ships an AI brief that documents the API and limits', () => {
    for (const w of ['registerScript', 'registerModule', 'playerTick', 'Setting.float', 'RotationUtil', 'Render.box', 'Server limits', 'Java.type']) expect(AI_BRIEF).toContain(w);
  });

  it('bumps the version', () => {
    expect(Number(GAME_VERSION.split('.')[0]) * 1000 + Number(GAME_VERSION.split('.')[1])).toBeGreaterThanOrEqual(65);
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(52);
  });
});
