const D = Math.PI / 180;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export const LIMB_RATE = 4;
export const limbPhase = (walk: number, baby: boolean): number => (baby ? walk * 3 : walk);

export function triangleWave(x: number, period: number): number {
  return (Math.abs((x % period) - period * 0.5) - period * 0.25) / (period * 0.25);
}

export const DEATH_SECONDS = 1;
export function deathTilt(sec: number): number {
  const f = ((sec * 20 - 1) / 20) * 1.6;
  return Math.sqrt(clamp(f, 0, 1)) * (Math.PI / 2);
}

export interface Squish { squish: number; target: number; air: boolean }
export const newSquish = (): Squish => ({ squish: 0, target: 0, air: false });
export function stepSquish(q: Squish, air: boolean, dt: number): void {
  if (air && !q.air) q.target = 1;
  else if (!air && q.air) q.target = -0.5;
  q.air = air;
  q.squish += (q.target - q.squish) * (1 - Math.pow(0.5, dt));
  q.target *= Math.pow(0.6, dt);
}
export function squishScale(squish: number, size: number): [number, number] {
  const f = 1 / (squish / (size * 0.5 + 1) + 1);
  return [f, 1 / f];
}

export interface Flap { flap: number; speed: number; flapping: number }
export const newFlap = (): Flap => ({ flap: 0, speed: 0, flapping: 1 });
export function stepFlap(f: Flap, air: boolean, dt: number): void {
  f.speed = clamp(f.speed + (air ? 4 : -1) * 0.3 * dt, 0, 1);
  if (air && f.flapping < 1) f.flapping = 1;
  f.flapping *= Math.pow(0.9, dt);
  f.flap += f.flapping * 2 * dt;
}
export const wingAngle = (f: Flap): number => (Math.sin(f.flap) + 1) * f.speed;

export const MAX_HEAD_YAW = 75 * D, MAX_HEAD_PITCH = 40 * D, HEAD_SPEED = 10 * D, LOOK_RANGE = 6, HOSTILE_LOOK_RANGE = 16;
export interface HeadLook { yaw: number; pitch: number; ty: number; tp: number; left: number; mode: 0 | 1 | 2 }
export interface LookCtx { moving: boolean; aggressive: boolean; player: { yaw: number; pitch: number; dist: number } | null }
export const newHeadLook = (): HeadLook => ({ yaw: 0, pitch: 0, ty: 0, tp: 0, left: 0, mode: 0 });

export function stepHeadLook(h: HeadLook, dt: number, rnd: () => number, c: LookCtx): void {
  const p = c.player;
  const hunting = c.aggressive && !!p && p.dist <= HOSTILE_LOOK_RANGE;
  if (hunting) h.mode = 1;
  else if (c.moving) { h.mode = 0; h.left = 0; }
  else if (h.mode === 0 && rnd() < 1 - Math.pow(0.98, dt)) {
    if (p && p.dist <= LOOK_RANGE) { h.mode = 1; h.left = 40 + Math.floor(rnd() * 40); }
    else { h.mode = 2; h.ty = (rnd() * 2 - 1) * 60 * D; h.tp = 0; h.left = 20 + Math.floor(rnd() * 20); }
  }
  if (h.mode === 1) {
    if (!p || (!hunting && p.dist > LOOK_RANGE * 1.5)) { h.mode = 0; h.left = 0; }
    else { h.ty = clamp(p.yaw, -MAX_HEAD_YAW, MAX_HEAD_YAW); h.tp = clamp(p.pitch, -MAX_HEAD_PITCH, MAX_HEAD_PITCH); }
  }
  if (h.mode === 0) { h.ty = 0; h.tp = 0; }
  const step = HEAD_SPEED * dt;
  h.yaw += clamp(h.ty - h.yaw, -step, step);
  h.pitch += clamp(h.tp - h.pitch, -step, step);
  if (h.mode !== 0 && !hunting) { h.left -= dt; if (h.left <= 0) { h.mode = 0; h.left = 0; } }
}

export const wrapAngle = (a: number): number => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
