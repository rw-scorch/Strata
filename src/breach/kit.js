/// api_version=2
const script = registerScript({ name: 'Breach Kit', version: '1.0.0', authors: ['Strata'] });

const kinds = (e, list) => (e.isPlayer() ? list.includes('Players') : e.isHostile() ? list.includes('Hostile') : list.includes('Passive'));
const pace = () => { let acc = 0; return (cps) => { acc = Math.min(acc + cps / 20, 2); if (acc < 1) return false; acc -= 1; return true; }; };

script.registerModule({
  name: 'KillAura',
  category: 'Combat',
  description: 'Hits the best target in range, with silent rotations.',
  settings: {
    range: Setting.float({ name: 'Range', default: 4.2, range: [1, 6], suffix: ' blocks' }),
    cps: Setting.intRange({ name: 'CPS', default: [9, 13], range: [1, 20] }),
    targets: Setting.multiChoose({ name: 'Targets', default: ['Players', 'Hostile'], choices: ['Players', 'Hostile', 'Passive'] }),
    priority: Setting.choose({ name: 'Priority', default: 'Distance', choices: ['Distance', 'Health', 'Angle'] }),
    walls: Setting.boolean({ name: 'Through walls', default: false }),
    rotate: Setting.boolean({ name: 'Rotate', default: true }),
    cooldown: Setting.boolean({ name: 'Wait for full swing', default: true }),
  },
}, (mod) => {
  const ready = pace();
  mod.on('disable', () => { mod.tag = null; });
  mod.on('playerTick', () => {
    const p = mc.player;
    if (!p || !p.isAlive()) return;
    const range = mod.settings.range.get(), want = mod.settings.targets.get();
    const list = mc.level.getEntities().filter((e) => e !== p && e.isLiving() && e.isAlive() && kinds(e, want) && p.distanceTo(e) <= range + 1);
    const prio = mod.settings.priority.get();
    const angle = (e) => Math.abs(RotationUtil.angleDifference(RotationUtil.newRotationEntity(e).yaw, p.getYaw()));
    list.sort((a, b) => (prio === 'Health' ? a.getHealth() - b.getHealth() : prio === 'Angle' ? angle(a) - angle(b) : p.distanceTo(a) - p.distanceTo(b)));
    for (const t of list) {
      const rot = RotationUtil.newRaytracedRotationEntity(t, range, mod.settings.walls.get() ? range : 0);
      if (!rot) continue;
      mod.tag = t.getName().getString();
      if (mod.settings.rotate.get()) RotationUtil.aimAtRotation(rot, true);
      const [lo, hi] = mod.settings.cps.get();
      const go = mod.settings.cooldown.get() ? p.getAttackCooldownProgress() >= 0.95 : ready(lo + Math.random() * (hi - lo));
      if (go) { mc.interactionManager.attackEntity(p, t); p.swingHand(Hand.MAIN_HAND); }
      return;
    }
    mod.tag = null;
  });
});

script.registerModule({
  name: 'TriggerBot',
  category: 'Combat',
  description: 'Attacks whatever your crosshair is on.',
  settings: {
    cps: Setting.intRange({ name: 'CPS', default: [8, 12], range: [1, 20] }),
    hold: Setting.boolean({ name: 'Only while holding attack', default: false }),
  },
}, (mod) => {
  const ready = pace();
  mod.on('playerTick', () => {
    const t = mc.targetedEntity, p = mc.player;
    if (!p || !t || !t.isLiving()) return;
    if (mod.settings.hold.get() && !mc.options.attackKey.isPressed()) return;
    const [lo, hi] = mod.settings.cps.get();
    if (ready(lo + Math.random() * (hi - lo))) { mc.interactionManager.attackEntity(p, t); p.swingHand(Hand.MAIN_HAND); }
  });
});

script.registerModule({
  name: 'Velocity',
  category: 'Combat',
  description: 'Shrinks the knockback you take.',
  settings: {
    horizontal: Setting.int({ name: 'Horizontal', default: 0, range: [0, 100], suffix: '%' }),
    vertical: Setting.int({ name: 'Vertical', default: 0, range: [0, 100], suffix: '%' }),
  },
}, (mod) => {
  mod.on('playerTick', () => { mod.tag = `${mod.settings.horizontal.get()}% ${mod.settings.vertical.get()}%`; });
  mod.on('knockback', (e) => {
    const h = mod.settings.horizontal.get() / 100, v = mod.settings.vertical.get() / 100;
    e.x *= h; e.z *= h; e.y *= v;
  });
});

script.registerModule({
  name: 'Fly',
  category: 'Movement',
  description: 'Lets you fly. Vanilla uses creative-style flight, Motion pushes you around directly.',
  settings: {
    mode: Setting.choose({ name: 'Mode', default: 'Motion', choices: ['Motion', 'Vanilla'] }),
    speed: Setting.float({ name: 'Speed', default: 0.8, range: [0.1, 1.4], suffix: ' b/t' }),
    nofall: Setting.boolean({ name: 'No fall damage', default: true }),
  },
}, (mod) => {
  mod.on('disable', () => { const p = mc.player; if (p) { p.getAbilities().flying = false; p.setVelocity(0, 0, 0); } });
  mod.on('playerTick', () => {
    const p = mc.player;
    if (!p) return;
    const mode = mod.settings.mode.get(), s = mod.settings.speed.get();
    mod.tag = mode;
    if (mode === 'Vanilla') { if (!p.getAbilities().flying) p.getAbilities().flying = true; return; }
    if (p.getAbilities().flying) p.getAbilities().flying = false;
    const up = mc.options.jumpKey.isPressed(), down = mc.options.sneakKey.isPressed();
    p.setVelocity(0, up ? s * 0.6 : down ? -s * 0.6 : 0, 0);
    MovementUtil.strafe(s);
    if (mod.settings.nofall.get()) p.setOnGround(true);
  });
});

script.registerModule({
  name: 'Speed',
  category: 'Movement',
  description: 'Moves faster. Bhop hops every time you land.',
  settings: {
    mode: Setting.choose({ name: 'Mode', default: 'Bhop', choices: ['Bhop', 'Strafe'] }),
    speed: Setting.float({ name: 'Speed', default: 0.48, range: [0.2, 1.4], suffix: ' b/t' }),
  },
}, (mod) => {
  mod.on('playerTick', () => {
    const p = mc.player;
    mod.tag = mod.settings.mode.get();
    if (!p || !MovementUtil.isMoving() || p.isInWater() || p.isInLava() || p.getAbilities().flying) return;
    if (mod.settings.mode.get() === 'Bhop' && p.isOnGround()) p.jump();
    MovementUtil.strafe(mod.settings.speed.get());
  });
});

script.registerModule({
  name: 'Sprint',
  category: 'Movement',
  description: 'Sprints for you whenever you walk forwards.',
}, (mod) => {
  mod.on('playerTick', () => {
    const p = mc.player;
    if (p && mc.options.forwardKey.isPressed() && !p.isSneaking() && p.getHungerManager().getFoodLevel() > 6) p.setSprinting(true);
  });
});

script.registerModule({
  name: 'NoFall',
  category: 'Movement',
  description: 'Tells the server you landed softly, so falls never hurt.',
  settings: { distance: Setting.float({ name: 'Trigger at', default: 2.5, range: [0.5, 3], suffix: ' blocks' }) },
}, (mod) => {
  mod.on('playerTick', () => {
    const p = mc.player;
    if (p && !p.isOnGround() && p.fallDistance > mod.settings.distance.get()) p.setOnGround(true);
  });
});

script.registerModule({
  name: 'Step',
  category: 'Movement',
  description: 'Walks straight up taller ledges.',
  settings: { height: Setting.float({ name: 'Height', default: 1.0, range: [0.6, 2.5], suffix: ' blocks' }) },
}, (mod) => {
  mod.on('playerStep', (e) => { e.height = mod.settings.height.get(); mod.tag = String(e.height); });
});

script.registerModule({
  name: 'Spider',
  category: 'Movement',
  description: 'Climbs walls like a ladder.',
  settings: { speed: Setting.float({ name: 'Climb speed', default: 0.25, range: [0.1, 0.6] }) },
}, (mod) => {
  mod.on('playerTick', () => {
    const p = mc.player;
    if (p && p.horizontalCollision) { const v = p.getVelocity(); p.setVelocity(v.x, mod.settings.speed.get(), v.z); }
  });
});

script.registerModule({
  name: 'HighJump',
  category: 'Movement',
  description: 'Jumps much higher.',
  settings: { power: Setting.float({ name: 'Power', default: 2, range: [1, 3], suffix: 'x' }) },
}, (mod) => {
  mod.on('playerJump', (e) => { e.motion *= mod.settings.power.get(); });
});

script.registerModule({
  name: 'SafeWalk',
  category: 'Movement',
  description: 'Stops you walking off edges without crouching.',
}, (mod) => {
  mod.on('playerSafeWalk', (e) => { e.isSafeWalk = true; });
});

script.registerModule({
  name: 'Scaffold',
  category: 'World',
  description: 'Places blocks under your feet as you walk.',
  settings: {
    swap: Setting.boolean({ name: 'Pick blocks from hotbar', default: true }),
    tower: Setting.boolean({ name: 'Tower when jumping', default: true }),
    expand: Setting.int({ name: 'Look ahead', default: 1, range: [0, 3], suffix: ' blocks' }),
  },
}, (mod) => {
  let back = -1;
  mod.on('enable', () => { const p = mc.player; back = p ? p.getInventory().selectedSlot : -1; });
  mod.on('disable', () => { const p = mc.player; if (p && back >= 0) p.getInventory().selectedSlot = back; mod.tag = null; });
  mod.on('playerTick', () => {
    const p = mc.player;
    if (!p) return;
    const inv = p.getInventory();
    if (!inv.getMainHandStack().isBlock) {
      if (!mod.settings.swap.get()) { mod.tag = 'Hold blocks'; return; }
      const slot = ItemUtil.findBlockSlot();
      if (slot < 0) { mod.tag = 'No blocks'; return; }
      inv.selectedSlot = slot;
    }
    mod.tag = String(inv.getMainHandStack().getCount());
    const v = p.getVelocity(), y = Math.floor(p.getY() - 0.5);
    const spots = [[p.getX(), p.getZ()]];
    for (let i = 1; i <= mod.settings.expand.get(); i++) spots.push([p.getX() + v.x * 3 * i, p.getZ() + v.z * 3 * i]);
    for (const [x, z] of spots) {
      if (mc.level.getBlockState(Math.floor(x), y, Math.floor(z)).isReplaceable()) {
        RotationUtil.aimAtRotation(new Rotation(p.getYaw() + 180, 82), false);
        InteractionUtil.placeBlock(Math.floor(x), y, Math.floor(z));
        break;
      }
    }
    if (mod.settings.tower.get() && mc.options.jumpKey.isPressed() && !MovementUtil.isMoving()) p.setVelocity(0, 0.42, 0);
  });
});

script.registerModule({
  name: 'Reach',
  category: 'Player',
  description: 'Hits and builds further away.',
  settings: { extra: Setting.float({ name: 'Extra reach', default: 2.5, range: [0.5, 3], suffix: ' blocks' }) },
}, (mod) => {
  mod.on('enable', () => strata.reach(mod.settings.extra.get()));
  mod.on('disable', () => strata.reach(0));
  mod.on('playerTick', () => { strata.reach(mod.settings.extra.get()); mod.tag = `+${mod.settings.extra.get().toFixed(1)}`; });
});

script.registerModule({
  name: 'ESP',
  category: 'Render',
  description: 'Draws boxes around players and creatures, even through walls.',
  settings: {
    targets: Setting.multiChoose({ name: 'Show', default: ['Players', 'Hostile'], choices: ['Players', 'Hostile', 'Passive'] }),
    range: Setting.int({ name: 'Range', default: 64, range: [8, 128], suffix: ' blocks' }),
  },
}, (mod) => {
  mod.on('worldRender', () => {
    const p = mc.player;
    if (!p) return;
    for (const e of mc.level.getEntities()) {
      if (e === p || !e.isLiving() || !kinds(e, mod.settings.targets.get()) || p.distanceTo(e) > mod.settings.range.get()) continue;
      Render.box(e, e.isPlayer() ? '#ff5555' : e.isHostile() ? '#ffaa00' : '#55ff55');
    }
  });
});

script.registerModule({
  name: 'Tracers',
  category: 'Render',
  description: 'Draws a line from your view to every player.',
  settings: { mobs: Setting.boolean({ name: 'Include hostile creatures', default: false }) },
}, (mod) => {
  mod.on('worldRender', () => {
    const p = mc.player;
    if (!p) return;
    for (const e of mc.level.getEntities()) {
      if (e === p || !e.isLiving()) continue;
      if (e.isPlayer()) Render.tracer(e, p.distanceTo(e) < 12 ? '#ff5555' : '#ffff55');
      else if (mod.settings.mobs.get() && e.isHostile()) Render.tracer(e, '#ffaa00');
    }
  });
});

script.registerModule({
  name: 'Nametags',
  category: 'Render',
  description: 'Big labels with health and distance above players.',
}, (mod) => {
  mod.on('worldRender', () => {
    const p = mc.player;
    if (!p) return;
    for (const e of mc.level.getPlayers()) {
      if (e === p) continue;
      Render.text(e, `${e.getName().getString()}  ${Math.ceil(e.getHealth())} HP  ${Math.round(p.distanceTo(e))}m`, e.getHealth() > 10 ? '#55ff55' : '#ff5555', { scale: 1.2 });
    }
  });
});

script.registerModule({
  name: 'Fullbright',
  category: 'Render',
  description: 'Lights up caves and the night.',
}, (mod) => {
  mod.on('enable', () => strata.fullbright(true));
  mod.on('disable', () => strata.fullbright(false));
});
