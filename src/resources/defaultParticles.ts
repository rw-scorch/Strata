const canvas = (n: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')!];
};

const px = (g: CanvasRenderingContext2D, pts: [number, number][], col: string) => { g.fillStyle = col; for (const [x, y] of pts) g.fillRect(x, y, 1, 1); };

function spark(diag: boolean): HTMLCanvasElement {
  const [c, g] = canvas(8);
  const arm: [number, number][] = diag ? [[1, 1], [2, 2], [5, 5], [6, 6], [6, 1], [5, 2], [2, 5], [1, 6]] : [[3, 0], [3, 1], [3, 2], [3, 4], [3, 5], [3, 6], [0, 3], [1, 3], [2, 3], [4, 3], [5, 3], [6, 3]];
  px(g, arm, '#d8d8d8');
  px(g, [[3, 3], [2, 3], [4, 3], [3, 2], [3, 4]], '#ffffff');
  return c;
}

function shard(): HTMLCanvasElement {
  const [c, g] = canvas(8);
  px(g, [[3, 1], [4, 1], [2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [3, 3], [4, 3], [5, 3], [3, 4], [4, 4], [3, 5], [4, 5], [3, 6]], '#6e1414');
  px(g, [[3, 2], [3, 3], [4, 3]], '#b02a2a');
  px(g, [[3, 2]], '#e06060');
  return c;
}

function arc(frame: number): HTMLCanvasElement {
  const [c, g] = canvas(32);
  const thick = 5 - frame * 0.55, start = Math.PI * (1.05 + frame * 0.04), end = Math.PI * (1.95 - frame * 0.02);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = x + 0.5 - 16, dy = y + 0.5 - 24, r = Math.hypot(dx, dy);
    let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI * 2;
    if (a < start || a > end) continue;
    const t = (a - start) / (end - start), w = thick * Math.sin(Math.PI * t);
    if (Math.abs(r - 13) > w) continue;
    if (frame > 3 && ((x * 7 + y * 13 + frame * 5) % 9) < frame - 3) continue;
    const edge = Math.abs(r - 13) > w - 1.2;
    g.fillStyle = edge ? '#bcbcbc' : '#f4f4f4';
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

export function defaultParticleSprites(name: string): HTMLCanvasElement[] {
  switch (name) {
    case 'crit': return [spark(false)];
    case 'enchanted_hit': return [spark(true)];
    case 'damage_indicator': return [shard()];
    case 'sweep_attack': return Array.from({ length: 8 }, (_, i) => arc(i));
    default: return [];
  }
}

export const DEFAULT_PARTICLES = ['crit', 'enchanted_hit', 'damage_indicator', 'sweep_attack'];
