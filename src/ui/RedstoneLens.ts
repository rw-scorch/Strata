import * as THREE from 'three';

const COLORS = ['#ff4a3d', '#ffffff', '#ff9a2e', '#ffe14d', '#6fc3ff'];
const PREFIX = ['', '', 'S', 'W', 'in '];
const STEP = ['T', 'U', 'S'];
const STEP_COLOR = ['#7dff8a', '#9fd8ff', '#d6b0ff'];
const RANGE = 26;

export class RedstoneLens {
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d')!;
  private legend = document.createElement('div');
  private power: number[] = [];
  private order = new Map<string, { x: number; y: number; z: number; tags: string[]; k: number }>();
  private tick = 0;
  private steps = 0;
  private v = new THREE.Vector3();
  private q = new THREE.Quaternion();

  constructor() {
    this.canvas.className = 'rs-lens';
    this.legend.className = 'rs-lens-legend';
    document.body.appendChild(this.canvas);
    document.getElementById('hud-root')?.appendChild(this.legend);
    this.drawLegend();
  }

  update(tick: number, order: number[], power: number[] | null): void {
    if (power) this.power = power;
    if (order.length) {
      this.order.clear();
      this.tick = tick;
      this.steps = order.length / 4;
      for (let i = 0; i < order.length; i += 4) {
        const x = order[i], y = order[i + 1], z = order[i + 2], k = order[i + 3];
        const key = `${x},${y},${z}`;
        let e = this.order.get(key);
        if (!e) this.order.set(key, (e = { x, y, z, tags: [], k }));
        if (e.tags.length < 3) e.tags.push(`${i / 4 + 1}${STEP[k] ?? '?'}`);
        else if (e.tags.length === 3) e.tags.push('+');
      }
      this.drawLegend();
    }
  }

  private drawLegend(): void {
    this.legend.textContent = '';
    const line = (t: string, c?: string) => { const d = document.createElement('div'); d.textContent = t; if (c) d.style.color = c; this.legend.appendChild(d); };
    line('Redstone lens');
    line('Dust power', COLORS[0]);
    line('Component output', COLORS[1]);
    line('S strongly powered block', COLORS[2]);
    line('W weakly powered block', COLORS[3]);
    line('in: signal reaching a device', COLORS[4]);
    line(this.steps ? `Order on tick ${this.tick}: ${this.steps} step${this.steps === 1 ? '' : 's'}` : 'Order: waiting for an update', STEP_COLOR[0]);
    line('T tick  U update  S scheduled', '#cccccc');
  }

  draw(cam: THREE.PerspectiveCamera): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    if (this.canvas.width !== Math.round(W * dpr) || this.canvas.height !== Math.round(H * dpr)) { this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr); }
    const ctx = this.ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const c = cam.position;
    this.q.copy(cam.quaternion).invert();
    const screen = (x: number, y: number, z: number): [number, number, number] | null => {
      const d = Math.hypot(x - c.x, y - c.y, z - c.z);
      if (d > RANGE) return null;
      this.v.set(x - c.x, y - c.y, z - c.z).applyQuaternion(this.q);
      if (this.v.z > -0.2) return null;
      this.v.applyMatrix4(cam.projectionMatrix);
      if (Math.abs(this.v.x) > 1.1 || Math.abs(this.v.y) > 1.1) return null;
      return [(this.v.x + 1) * W / 2, (1 - this.v.y) * H / 2, d];
    };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = (sx: number, sy: number, d: number, text: string, fg: string, bg: string) => {
      const size = Math.max(9, Math.min(18, 70 / Math.max(1, d)));
      ctx.font = `bold ${size}px monospace`;
      const w = ctx.measureText(text).width + 6;
      ctx.fillStyle = bg;
      ctx.fillRect(sx - w / 2, sy - size * 0.65, w, size * 1.3);
      ctx.fillStyle = fg;
      ctx.fillText(text, sx, sy);
    };
    const p = this.power;
    for (let i = 0; i < p.length; i += 5) {
      const s = screen(p[i] + 0.5, p[i + 1] + 0.4, p[i + 2] + 0.5);
      if (!s) continue;
      const k = p[i + 4];
      label(s[0], s[1], s[2], `${PREFIX[k] ?? ''}${p[i + 3]}`, COLORS[k] ?? '#fff', 'rgba(0,0,0,0.6)');
    }
    for (const e of this.order.values()) {
      const s = screen(e.x + 0.5, e.y + 1.15, e.z + 0.5);
      if (!s) continue;
      label(s[0], s[1], s[2], e.tags.join(' '), '#08130a', STEP_COLOR[e.k] ?? '#7dff8a');
    }
  }

  dispose(): void { this.canvas.remove(); this.legend.remove(); }
}
