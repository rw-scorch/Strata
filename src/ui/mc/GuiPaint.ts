import { defaultItemTexture } from '../../resources/DefaultTextures';
import { getItem } from '../../core/items';
import { TEMPLATE_BASE } from '../../core/trimData';

const C = { face: '#c6c6c6', light: '#ffffff', dark: '#555555', edge: '#000000', slot: '#8b8b8b', slotDark: '#373737', slotLight: '#ffffff' };

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  g.fillStyle = C.edge;
  g.fillRect(x + 2, y, w - 4, 1); g.fillRect(x + 2, y + h - 1, w - 4, 1); g.fillRect(x, y + 2, 1, h - 4); g.fillRect(x + w - 1, y + 2, 1, h - 4);
  g.fillRect(x + 1, y + 1, 1, 1); g.fillRect(x + w - 2, y + 1, 1, 1); g.fillRect(x + 1, y + h - 2, 1, 1); g.fillRect(x + w - 2, y + h - 2, 1, 1);
  g.fillStyle = C.face; g.fillRect(x + 1, y + 2, w - 2, h - 4); g.fillRect(x + 2, y + 1, w - 4, h - 2);
  g.fillStyle = C.light; g.fillRect(x + 2, y + 1, w - 5, 2); g.fillRect(x + 1, y + 2, 2, h - 5);
  g.fillStyle = C.dark; g.fillRect(x + 3, y + h - 3, w - 5, 2); g.fillRect(x + w - 3, y + 3, 2, h - 5);
}

function slot(g: CanvasRenderingContext2D, x: number, y: number, s = 18): void {
  g.fillStyle = C.slotDark; g.fillRect(x, y, s - 1, 1); g.fillRect(x, y, 1, s - 1);
  g.fillStyle = C.slotLight; g.fillRect(x + 1, y + s - 1, s - 1, 1); g.fillRect(x + s - 1, y + 1, 1, s - 1);
  g.fillStyle = C.slot; g.fillRect(x + 1, y + 1, s - 2, s - 2);
  g.fillRect(x + s - 1, y, 1, 1); g.fillRect(x, y + s - 1, 1, 1);
}

function grid(g: CanvasRenderingContext2D, x: number, y: number, cols: number, rows: number): void {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slot(g, x + c * 18, y + r * 18);
}

function arrow(g: CanvasRenderingContext2D, x: number, y: number, color = C.slot): void {
  g.fillStyle = color;
  g.fillRect(x, y + 6, 16, 4);
  for (let i = 0; i < 8; i++) g.fillRect(x + 15 + i, y + i, 1, 16 - i * 2);
}

function inventoryPart(g: CanvasRenderingContext2D, x: number, y: number): void {
  grid(g, x, y, 9, 3);
  grid(g, x, y + 58, 9, 1);
}

const cache = new Map<string, HTMLCanvasElement>();

export function guiFallback(key: string): HTMLCanvasElement | null {
  if (cache.has(key)) return cache.get(key)!;
  const c = paint(key);
  if (c) cache.set(key, c);
  return c;
}

const SLOT_SRC: Record<string, string> = {
  potion: 'potion', brewing_fuel: 'blaze_powder',
  helmet: 'aetherite_helmet', chestplate: 'aetherite_chestplate', leggings: 'aetherite_leggings', boots: 'aetherite_boots',
  sword: 'aetherite_sword', pickaxe: 'aetherite_pickaxe', axe: 'aetherite_axe', hoe: 'aetherite_hoe', shovel: 'aetherite_shovel', spear: 'aetherite_spear',
  ingot: 'iron_ingot', redstone_dust: 'redstone', lapis_lazuli: 'lapis_lazuli', quartz: 'quartz', diamond: 'aetherite', emerald: 'emerald', amethyst_shard: 'amethyst_shard',
  smithing_template_netherite_upgrade: 'cinderite_upgrade_smithing_template',
};

function slotGhost(name: string): HTMLCanvasElement | null {
  const key = name === 'smithing_template_armor_trim' ? getItem(TEMPLATE_BASE)?.key : SLOT_SRC[name];
  const px = key ? defaultItemTexture(key) : null;
  if (!px) return null;
  const [c, g] = canvas(16, 16);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < px.w && y < px.h && px.d[(y * px.w + x) * 4 + 3] > 40;
  const sx = px.w / 16, sy = px.h / 16;
  const at = (x: number, y: number) => on(Math.floor((x + 0.5) * sx), Math.floor((y + 0.5) * sy));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!at(x, y)) continue;
    const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
    g.fillStyle = edge ? '#5b5b5b' : '#7c7c7c';
    g.fillRect(x, y, 1, 1);
  }
  return c;
}

const EFFECT_ART: Record<string, [string[], Record<string, string>]> = {
  speed: [['..................', '..................', '..........aaaa....', '.........abbbba...', '........abbbbba...', '.......abbbbba....', '..cccc.abbbba.....', '......abbbba......', '.cccc.abbbba......', '.....abbbbbaaa....', '.cccabbbbbbbbba...', '....abbbbbbbbba...', '....aaaaaaaaaa....', '..................', '..................', '..................', '..................', '..................'], { a: '#2a5a86', b: '#7cafc6', c: '#bfe3f2' }],
  haste: [['..................', '..................', '....aaaaaaaa......', '...abbbbbbbba.....', '..abba....abba....', '..aa...ad..aa.....', '......adda........', '.....adda.........', '....adda..........', '...adda...........', '..adda............', '.adda.............', '.ada..............', '..a...............', '..................', '..................', '..................', '..................'], { a: '#5a4a10', b: '#d9c043', d: '#8a6a3e' }],
  resistance: [['..................', '..................', '...aaaaaaaaaaaa...', '...abbbbbbbbbba...', '...abbbcccbbbba...', '...abbcbbbcbbba...', '...abbbbbbbbbba...', '...abbbbbbbbbba...', '....abbbbbbbba....', '....abbbbbbbba....', '.....abbbbbba.....', '......abbbba......', '.......aaaa.......', '..................', '..................', '..................', '..................', '..................'], { a: '#3e2f5a', b: '#99453a', c: '#e0c080' }],
  jump_boost: [['..................', '........aa........', '.......abba.......', '......abbbba......', '.....abbbbbba.....', '........bb........', '........aa........', '.......abba.......', '......abbbba......', '.....abbbbbba.....', '........bb........', '........bb........', '........bb........', '..................', '..................', '..................', '..................', '..................'], { a: '#2f6a1e', b: '#7fdc3f' }],
  strength: [['..................', '..............aa..', '.............abba.', '............abba..', '...........abba...', '..........abba....', '.........abba.....', '..aa....abba......', '...aa..abba.......', '....aaabba........', '.....aaba.........', '....acaaa.........', '...acc..aa........', '..acc....a........', '..cc..............', '..................', '..................', '..................'], { a: '#5a1414', b: '#d6d6d6', c: '#8a6a3e' }],
  regeneration: [['..................', '..................', '...aaa....aaa.....', '..abbba..abbba....', '.abbcbbaabbbbba...', '.abcbbbbbbbbbba...', '.abbbbbbbbbbbba...', '..abbbbbbbbbba....', '...abbbbbbbba.....', '....abbbbbba......', '.....abbbba.......', '......abba........', '.......aa.........', '..................', '..................', '..................', '..................', '..................'], { a: '#6a1a3e', b: '#cd5cab', c: '#f6c0e0' }],
};

function pixels(rows: string[], pal: Record<string, string>, w: number, h: number): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = pal[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  return c;
}

function bevel(g: CanvasRenderingContext2D, w: number, h: number, face: string, hi: string, lo: string): void {
  g.fillStyle = '#000000'; g.fillRect(0, 0, w, h);
  g.fillStyle = face; g.fillRect(1, 1, w - 2, h - 2);
  g.fillStyle = hi; g.fillRect(1, 1, w - 2, 1); g.fillRect(1, 1, 1, h - 2);
  g.fillStyle = lo; g.fillRect(1, h - 2, w - 2, 1); g.fillRect(w - 2, 1, 1, h - 2);
}

function beaconBg(): HTMLCanvasElement {
  const [c, g] = canvas(256, 256);
  panel(g, 0, 0, 230, 219);
  const steps = (x: number, y: number, n: number) => { for (let i = 0; i < n; i++) { g.fillStyle = i === n - 1 ? '#5fd4c8' : '#8a8a8a'; g.fillRect(x + (n - 1 - i) * 2, y + i * 3, (i + 1) * 4, 3); } };
  for (let i = 0; i < 3; i++) steps(12, 25 + i * 25, i + 2);
  steps(112, 50, 5);
  g.fillStyle = '#8b8b8b'; g.fillRect(14, 104, 116, 26);
  g.fillStyle = '#373737'; g.fillRect(14, 104, 116, 1); g.fillRect(14, 104, 1, 26);
  g.fillStyle = '#ffffff'; g.fillRect(14, 129, 116, 1); g.fillRect(129, 104, 1, 26);
  slot(g, 135, 109);
  inventoryPart(g, 35, 136);
  return c;
}

function serverSprite(k: string): HTMLCanvasElement | null {
  const bars = (n: number, on: string, off: string, hi = -1) => {
    const [c, g] = canvas(10, 8);
    for (let i = 0; i < 5; i++) {
      const hgt = 2 + i * 1.5 | 0;
      g.fillStyle = '#000000'; g.fillRect(i * 2, 8 - hgt - 1, 2, hgt + 1);
      g.fillStyle = i === hi ? '#ffffff' : i < n ? on : off; g.fillRect(i * 2, 8 - hgt, 1, hgt);
    }
    return c;
  };
  let m = k.match(/^ping_(\d)$/);
  if (m) return bars(Number(m[1]), '#3cdc3c', '#3a3a3a');
  m = k.match(/^pinging_(\d)$/);
  if (m) return bars(0, '#3cdc3c', '#4e4e4e', Number(m[1]) - 1);
  if (k === 'incompatible') return bars(5, '#d83030', '#3a3a3a');
  if (k === 'unreachable') {
    const [c, g] = canvas(10, 8);
    g.fillStyle = '#d83030';
    for (let i = 0; i < 7; i++) { g.fillRect(1 + i, i, 2, 1); g.fillRect(7 - i, i, 2, 1); }
    return c;
  }
  const [c, g] = canvas(32, 32);
  const hi = k.endsWith('_highlighted');
  if (k.startsWith('join')) {
    g.fillStyle = hi ? 'rgba(160,160,160,0.55)' : 'rgba(40,40,40,0.55)'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#ffffff';
    for (let y = 0; y < 15; y++) { const w = Math.min(y, 14 - y) + 1; g.fillRect(11, 9 + y, w, 1); }
    return c;
  }
  if (k.startsWith('move_up') || k.startsWith('move_down')) {
    const up = k.startsWith('move_up');
    g.fillStyle = hi ? '#ffffff' : '#c8c8c8';
    for (let i = 0; i < 6; i++) { const y = up ? 4 + i : 27 - i; g.fillRect(24 - i, y, i * 2 + 1, 1); }
    return c;
  }
  return null;
}

function unknownServer(): HTMLCanvasElement {
  const [c, g] = canvas(64, 64);
  for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 4) { const n = ((x * 7 + y * 13) >> 2) % 5; g.fillStyle = ['#6f6f6f', '#777777', '#6a6a6a', '#7d7d7d', '#727272'][n]; g.fillRect(x, y, 4, 4); }
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(62, 0, 2, 64);
  const q = ['.aaaaaa.', 'aa....aa', '......aa', '....aaa.', '...aa...', '...aa...', '........', '...aa...'];
  q.forEach((r, y) => { for (let x = 0; x < 8; x++) if (r[x] === 'a') { g.fillStyle = '#2c2c2c'; g.fillRect(16 + x * 4 + 2, 14 + y * 4 + 2, 4, 4); g.fillStyle = '#e8e8e8'; g.fillRect(16 + x * 4, 14 + y * 4, 4, 4); } });
  return c;
}

function bookBg(): HTMLCanvasElement {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#3b2414'; g.fillRect(20, 1, 152, 182);
  g.fillStyle = '#6b3f22'; g.fillRect(21, 2, 150, 180);
  g.fillStyle = '#56321b'; g.fillRect(21, 2, 6, 180);
  g.fillStyle = '#8a5a34'; g.fillRect(27, 2, 144, 2);
  g.fillStyle = '#d9cba5'; g.fillRect(28, 6, 140, 172);
  g.fillStyle = '#f3ead2'; g.fillRect(29, 7, 137, 169);
  g.fillStyle = '#e6dbbd'; g.fillRect(29, 7, 3, 169); g.fillRect(29, 173, 137, 3);
  g.fillStyle = '#efe4c8'; for (let y = 38; y < 158; y += 9) g.fillRect(36, y, 114, 1);
  return c;
}

function pageArrow(forward: boolean, hi: boolean): HTMLCanvasElement {
  const [c, g] = canvas(23, 13);
  const body = hi ? '#c9a04a' : '#7a5230', edge = hi ? '#6b4a12' : '#3b2414';
  for (let i = 0; i < 7; i++) {
    const w = 8 - Math.abs(i - 3) * 2;
    const x = forward ? 13 : 10 - w, y = 3 + i;
    g.fillStyle = edge; g.fillRect(forward ? x : x - 1, y, w + 1, 1);
    g.fillStyle = body; g.fillRect(forward ? x : x, y, Math.max(0, w), 1);
  }
  g.fillStyle = edge; g.fillRect(forward ? 2 : 10, 4, 11, 5);
  g.fillStyle = body; g.fillRect(forward ? 3 : 10, 5, 10, 3);
  return c;
}

function paint(key: string): HTMLCanvasElement | null {
  if (key === 'gt:book') return bookBg();
  if (key.startsWith('gs:widget/page_')) return pageArrow(key.includes('forward'), key.endsWith('_highlighted'));
  if (key.startsWith('gs:server_list/')) return serverSprite(key.slice(15));
  if (key === 'gx:misc/unknown_server') return unknownServer();
  if (key.startsWith('gs:container/slot/')) return slotGhost(key.slice(18));
  if (key.startsWith('gs:mob_effect/')) { const a = EFFECT_ART[key.slice(14)]; return a ? pixels(a[0], a[1], 18, 18) : null; }
  if (key === 'gt:container/beacon') return beaconBg();
  if (key.startsWith('gs:container/beacon/button')) {
    const [c, g] = canvas(22, 22), v = key.slice(26);
    if (v === '_disabled') bevel(g, 22, 22, '#2e2e2e', '#444444', '#1c1c1c');
    else if (v === '_selected') bevel(g, 22, 22, '#3f6a3f', '#2a4a2a', '#5f9a5f');
    else if (v === '_highlighted') bevel(g, 22, 22, '#9aa0d0', '#d0d4ff', '#5a5f90');
    else bevel(g, 22, 22, '#8b8b8b', '#c6c6c6', '#4a4a4a');
    return c;
  }
  if (key === 'gs:container/beacon/confirm') return pixels(['..................', '..................', '..................', '..............aa..', '.............abba.', '............abba..', '...aa......abba...', '..abba....abba....', '...abba..abba.....', '....abbaabba......', '.....abbbba.......', '......abba........', '.......aa.........'], { a: '#1a4a1a', b: '#5fd45f' }, 18, 18);
  if (key === 'gs:container/beacon/cancel') return pixels(['..................', '..................', '..................', '...aa........aa...', '..abba......abba..', '...abba....abba...', '....abba..abba....', '.....abbaabba.....', '......abbbba......', '.....abbaabba.....', '....abba..abba....', '...abba....abba...', '..abba......abba..', '...aa........aa...'], { a: '#4a1010', b: '#e04040' }, 18, 18);
  switch (key) {
    case 'gt:container/inventory': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      for (let i = 0; i < 4; i++) slot(g, 7, 7 + i * 18);
      g.fillStyle = '#000'; g.fillRect(25, 7, 51, 72);
      slot(g, 76, 61);
      grid(g, 97, 17, 2, 2);
      arrow(g, 134, 28);
      slot(g, 153, 27);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/crafting_table': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      grid(g, 29, 16, 3, 3);
      arrow(g, 89, 34);
      slot(g, 119, 30, 26);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/furnace': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      slot(g, 55, 16); slot(g, 55, 52);
      g.fillStyle = C.slot; for (let i = 0; i < 3; i++) g.fillRect(58 + i * 4, 38, 2, 10);
      arrow(g, 79, 34);
      slot(g, 111, 30, 26);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/brewing_stand': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      slot(g, 55, 50); slot(g, 78, 57); slot(g, 101, 50); slot(g, 78, 16); slot(g, 16, 16);
      g.fillStyle = C.slotDark; g.fillRect(59, 43, 20, 6); g.fillStyle = C.slot; g.fillRect(60, 44, 18, 4);
      g.fillStyle = C.slot; g.fillRect(100, 16, 3, 22); for (let i = 0; i < 5; i++) g.fillRect(97 + i, 38 + i, 9 - i * 2, 1);
      g.fillRect(65, 45, 3, 6); g.fillRect(88, 45, 3, 13); g.fillRect(65, 50, 13, 1); g.fillRect(91, 45, 10, 1);
      g.fillStyle = C.slotDark; g.fillRect(34, 24, 30, 2); g.fillRect(62, 24, 2, 19);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gs:container/brewing_stand/brew_progress': {
      const [c, g] = canvas(9, 28);
      g.fillStyle = '#ffffff'; g.fillRect(3, 0, 3, 22); for (let i = 0; i < 5; i++) g.fillRect(i, 22 + i, 9 - i * 2, 1);
      return c;
    }
    case 'gs:container/brewing_stand/bubbles': {
      const [c, g] = canvas(12, 29);
      g.fillStyle = '#e8f4ff'; for (const [x, y, r] of [[2, 24, 2], [8, 20, 2], [4, 14, 1.5], [9, 9, 1.5], [3, 4, 1], [7, 1, 1]] as const) for (let yy = -2; yy <= 2; yy++) for (let xx = -2; xx <= 2; xx++) if (Math.hypot(xx, yy) <= r) g.fillRect(x + xx, y + yy, 1, 1);
      return c;
    }
    case 'gs:container/brewing_stand/fuel_length': {
      const [c, g] = canvas(18, 4);
      g.fillStyle = '#ff9a1a'; g.fillRect(0, 0, 18, 4); g.fillStyle = '#ffd86a'; g.fillRect(0, 0, 18, 1);
      return c;
    }
    case 'gt:container/hopper': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 133);
      grid(g, 43, 19, 5, 1);
      grid(g, 7, 50, 9, 3);
      grid(g, 7, 108, 9, 1);
      return c;
    }
    case 'gt:container/dispenser': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      grid(g, 61, 16, 3, 3);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/generic_54': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 222);
      grid(g, 7, 17, 9, 6);
      inventoryPart(g, 7, 139);
      return c;
    }
    case 'gt:container/villager': {
      const [c, g] = canvas(512, 256);
      panel(g, 0, 0, 276, 166);
      g.fillStyle = C.slot; g.fillRect(4, 17, 88, 140);
      g.fillStyle = C.slotDark; g.fillRect(93, 17, 6, 140);
      slot(g, 135, 36); slot(g, 161, 36);
      arrow(g, 186, 35);
      slot(g, 214, 31, 26);
      inventoryPart(g, 107, 83);
      return c;
    }
    case 'gt:container/creative_inventory/tab_items': case 'gt:container/creative_inventory/tab_inventory': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 195, 136);
      if (key.endsWith('tab_items')) {
        grid(g, 8, 17, 9, 5);
        g.fillStyle = C.slotDark; g.fillRect(174, 17, 14, 112);
        grid(g, 8, 111, 9, 1);
      } else {
        slot(g, 53, 5); slot(g, 53, 32); slot(g, 107, 5); slot(g, 107, 32);
        g.fillStyle = '#000'; g.fillRect(73, 5, 32, 43);
        grid(g, 8, 53, 9, 3); grid(g, 8, 111, 9, 1); slot(g, 172, 111);
      }
      return c;
    }
    case 'gt:container/creative_inventory/tab_item_search': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 195, 136);
      g.fillStyle = '#000'; g.fillRect(80, 4, 90, 12);
      grid(g, 8, 17, 9, 5);
      g.fillStyle = C.slotDark; g.fillRect(174, 17, 14, 112);
      grid(g, 8, 111, 9, 1);
      return c;
    }
    case 'gt:recipe_book': {
      const [c, g] = canvas(256, 256);
      panel(g, 1, 1, 147, 166);
      g.fillStyle = '#000'; g.fillRect(25, 13, 81, 14);
      return c;
    }
    case 'gs:container/furnace/lit_progress': {
      const [c, g] = canvas(14, 14);
      g.fillStyle = '#ff8a00'; g.fillRect(3, 5, 8, 9); g.fillStyle = '#ffd200'; g.fillRect(5, 2, 4, 11); g.fillStyle = '#fff3a0'; g.fillRect(6, 8, 2, 5);
      return c;
    }
    case 'gt:container/enchanting_table': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      slot(g, 14, 46); slot(g, 34, 46);
      g.fillStyle = C.slotDark; g.fillRect(59, 13, 110, 1); g.fillRect(59, 13, 1, 59);
      g.fillStyle = C.slotLight; g.fillRect(60, 71, 109, 1); g.fillRect(168, 14, 1, 58);
      g.fillStyle = '#6b5d52'; g.fillRect(60, 14, 108, 57);
      g.fillStyle = '#4a2a14'; g.fillRect(16, 16, 30, 22);
      g.fillStyle = '#e8dcc0'; g.fillRect(18, 18, 12, 18); g.fillRect(31, 18, 12, 18);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gs:container/enchanting_table/enchantment_slot': case 'gs:container/enchanting_table/enchantment_slot_disabled': case 'gs:container/enchanting_table/enchantment_slot_highlighted': {
      const [c, g] = canvas(108, 19);
      const fill = key.endsWith('disabled') ? '#8f7f73' : key.endsWith('highlighted') ? '#d9b8f5' : '#c9a6e6';
      g.fillStyle = '#2c1f3b'; g.fillRect(0, 0, 108, 19);
      g.fillStyle = fill; g.fillRect(1, 1, 106, 17);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(1, 1, 106, 1);
      return c;
    }
    case 'gs:container/enchanting_table/level_1': case 'gs:container/enchanting_table/level_2': case 'gs:container/enchanting_table/level_3':
    case 'gs:container/enchanting_table/level_1_disabled': case 'gs:container/enchanting_table/level_2_disabled': case 'gs:container/enchanting_table/level_3_disabled': {
      const [c, g] = canvas(16, 16);
      const n = Number(key.match(/level_(\d)/)![1]);
      const off = key.endsWith('disabled');
      for (let i = 0; i < n; i++) {
        const x = 2 + i * 4, y = 10 - i * 4;
        g.fillStyle = off ? '#3a5a20' : '#2a5a10'; g.fillRect(x, y, 5, 5);
        g.fillStyle = off ? '#6a8a50' : '#9eff5a'; g.fillRect(x + 1, y + 1, 3, 3);
      }
      return c;
    }
    case 'gt:container/anvil': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      g.fillStyle = '#4a4a4a'; g.fillRect(8, 8, 26, 6); g.fillRect(16, 14, 10, 6); g.fillRect(11, 20, 20, 4);
      slot(g, 26, 46); slot(g, 75, 46); slot(g, 133, 46);
      g.fillStyle = C.slot; g.fillRect(54, 52, 13, 3); g.fillRect(59, 47, 3, 13);
      arrow(g, 100, 45);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/crafter': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      for (let i = 0; i < 9; i++) slot(g, 25 + (i % 3) * 18, 16 + Math.floor(i / 3) * 18);
      slot(g, 133, 34);
      arrow(g, 96, 34);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gs:container/crafter/disabled_slot': {
      const [c, g] = canvas(18, 18);
      g.fillStyle = 'rgba(60,60,60,0.85)'; g.fillRect(1, 1, 16, 16);
      g.fillStyle = '#a02020'; for (let i = 0; i < 12; i++) { g.fillRect(3 + i, 3 + i, 2, 2); g.fillRect(14 - i, 3 + i, 2, 2); }
      return c;
    }
    case 'gt:container/loom': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      slot(g, 12, 25); slot(g, 32, 25); slot(g, 22, 44); slot(g, 142, 57);
      g.fillStyle = C.slotDark; g.fillRect(59, 12, 60, 1); g.fillRect(59, 12, 1, 59);
      g.fillStyle = C.slotLight; g.fillRect(60, 70, 59, 1); g.fillRect(118, 13, 1, 58);
      g.fillStyle = '#8b8b8b'; g.fillRect(60, 13, 58, 57);
      g.fillStyle = '#6b5440'; g.fillRect(138, 6, 26, 46);
      arrow(g, 120, 57);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gs:container/loom/pattern': case 'gs:container/loom/pattern_selected': case 'gs:container/loom/pattern_highlighted': {
      const [c, g] = canvas(14, 14);
      g.fillStyle = key.endsWith('selected') ? '#ffffff' : '#373737'; g.fillRect(0, 0, 14, 14);
      g.fillStyle = key.endsWith('highlighted') ? '#a8b8f0' : '#c6c6c6'; g.fillRect(1, 1, 12, 12);
      return c;
    }
    case 'gt:container/cartography_table': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      slot(g, 14, 14); slot(g, 14, 51); slot(g, 144, 38);
      g.fillStyle = C.slotDark; g.fillRect(66, 12, 68, 1); g.fillRect(66, 12, 1, 68);
      g.fillStyle = C.slotLight; g.fillRect(67, 79, 67, 1); g.fillRect(133, 13, 1, 67);
      g.fillStyle = '#8b8b8b'; g.fillRect(67, 13, 66, 66);
      arrow(g, 112, 38);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gt:container/smithing': {
      const [c, g] = canvas(256, 256);
      panel(g, 0, 0, 176, 166);
      g.fillStyle = '#4a4a4a'; g.fillRect(8, 8, 26, 6); g.fillRect(16, 14, 10, 6); g.fillRect(11, 20, 20, 4);
      slot(g, 7, 47); slot(g, 25, 47); slot(g, 43, 47); slot(g, 97, 47);
      arrow(g, 68, 45);
      inventoryPart(g, 7, 83);
      return c;
    }
    case 'gs:container/anvil/text_field': case 'gs:container/anvil/text_field_disabled': {
      const [c, g] = canvas(110, 16);
      g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, 110, 16);
      g.fillStyle = key.endsWith('disabled') ? '#3a3a3a' : '#000000'; g.fillRect(1, 1, 108, 14);
      return c;
    }
    case 'gs:container/anvil/error': {
      const [c, g] = canvas(28, 21);
      g.fillStyle = '#e02020';
      for (let i = 0; i < 15; i++) { g.fillRect(6 + i, 3 + i, 3, 2); g.fillRect(20 - i, 3 + i, 3, 2); }
      return c;
    }
    case 'gs:container/furnace/burn_progress': {
      const [c, g] = canvas(24, 16);
      arrow(g, 0, 0, '#ffffff');
      return c;
    }
    case 'gs:recipe_book/button': case 'gs:recipe_book/button_highlighted': {
      const [c, g] = canvas(20, 18);
      g.fillStyle = key.endsWith('highlighted') ? '#4fd56a' : '#2f9e48'; g.fillRect(1, 1, 18, 16);
      g.fillStyle = '#e8e8e8'; g.fillRect(4, 4, 12, 10); g.fillStyle = '#7a4a1a'; g.fillRect(9, 4, 2, 10);
      return c;
    }
    case 'gs:recipe_book/slot_craftable': case 'gs:recipe_book/slot_uncraftable': case 'gs:recipe_book/slot_many_craftable': case 'gs:recipe_book/slot_many_uncraftable': {
      const [c, g] = canvas(25, 25);
      g.fillStyle = key.includes('uncraftable') ? '#a33' : '#8b8b8b'; g.fillRect(0, 0, 25, 25);
      g.fillStyle = C.slotDark; g.fillRect(0, 0, 25, 1); g.fillRect(0, 0, 1, 25);
      g.fillStyle = '#ddd'; g.fillRect(0, 24, 25, 1); g.fillRect(24, 0, 1, 25);
      return c;
    }
    case 'gs:recipe_book/page_forward': case 'gs:recipe_book/page_backward': case 'gs:recipe_book/page_forward_highlighted': case 'gs:recipe_book/page_backward_highlighted': {
      const [c, g] = canvas(12, 17);
      g.fillStyle = key.includes('highlighted') ? '#fff' : '#ddd';
      for (let i = 0; i < 8; i++) { const x = key.includes('forward') ? 2 + i : 9 - i; g.fillRect(x, 1 + i, 1, 15 - i * 2); }
      return c;
    }
    case 'gs:container/creative_inventory/scroller': case 'gs:container/creative_inventory/scroller_disabled': case 'gs:container/villager/scroller': case 'gs:container/villager/scroller_disabled': {
      const v = key.includes('villager');
      const [c, g] = canvas(v ? 6 : 12, v ? 27 : 15);
      panel(g, 0, 0, c.width, c.height);
      if (key.endsWith('disabled')) { g.fillStyle = 'rgba(80,80,80,0.5)'; g.fillRect(0, 0, c.width, c.height); }
      return c;
    }
    case 'gs:container/villager/trade_arrow': case 'gs:container/villager/trade_arrow_out_of_stock': {
      const [c, g] = canvas(10, 9);
      g.fillStyle = key.endsWith('stock') ? '#a00' : '#fff';
      g.fillRect(0, 3, 6, 3); for (let i = 0; i < 5; i++) g.fillRect(5 + i, i, 1, 9 - i * 2);
      return c;
    }
    case 'gs:container/villager/out_of_stock': {
      const [c, g] = canvas(28, 21);
      g.strokeStyle = '#d00'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 2); g.lineTo(24, 19); g.moveTo(24, 2); g.lineTo(4, 19); g.stroke();
      return c;
    }
    case 'gs:container/villager/experience_bar_background': case 'gs:container/villager/experience_bar_current': case 'gs:hud/experience_bar_background': case 'gs:hud/experience_bar_progress': {
      const hud = key.includes('hud');
      const [c, g] = canvas(hud ? 182 : 102, 5);
      const fill = key.endsWith('background') ? '#2b2b2b' : '#80ff20';
      g.fillStyle = '#000'; g.fillRect(0, 0, c.width, 5);
      g.fillStyle = fill; g.fillRect(1, 1, c.width - 2, 3);
      if (hud) { g.fillStyle = '#000'; for (let x = 20; x < c.width - 1; x += 20) g.fillRect(x, 1, 1, 3); }
      return c;
    }
    case 'gs:widget/cross_button': case 'gs:widget/cross_button_highlighted': {
      const [c, g] = canvas(14, 14);
      g.fillStyle = key.endsWith('highlighted') ? '#ffffff' : '#c0c0c0';
      for (let i = 3; i < 11; i++) { g.fillRect(i, i, 2, 1); g.fillRect(13 - i - 1, i, 2, 1); }
      return c;
    }
    case 'gs:widget/button': case 'gs:widget/button_highlighted': case 'gs:widget/button_disabled': {
      const [c, g] = canvas(200, 20);
      const hi = key.endsWith('highlighted'), dis = key.endsWith('disabled');
      g.fillStyle = dis ? '#2c2c2c' : hi ? '#fff' : '#000'; g.fillRect(0, 0, 200, 20);
      g.fillStyle = dis ? '#4a4a4a' : hi ? '#7c88d0' : '#6f6f6f'; g.fillRect(1, 1, 198, 18);
      g.fillStyle = dis ? '#555' : hi ? '#a8b4ff' : '#aaaaaa'; g.fillRect(1, 1, 198, 1); g.fillRect(1, 1, 1, 17);
      g.fillStyle = dis ? '#333' : hi ? '#4b5698' : '#4a4a4a'; g.fillRect(1, 17, 198, 2); g.fillRect(198, 2, 1, 16);
      return c;
    }
  }
  if (key === 'gs:widget/slider' || key === 'gs:widget/slider_highlighted' || key === 'gs:widget/text_field' || key === 'gs:widget/text_field_highlighted') {
    const [c, g] = canvas(200, 20);
    const hi = key.endsWith('highlighted');
    g.fillStyle = hi ? '#ffffff' : '#a0a0a0'; g.fillRect(0, 0, 200, 20);
    g.fillStyle = key.includes('slider') ? '#2a2a2a' : '#000000'; g.fillRect(1, 1, 198, 18);
    return c;
  }
  if (key === 'gs:widget/slider_handle' || key === 'gs:widget/slider_handle_highlighted') {
    const [c, g] = canvas(8, 20);
    const hi = key.endsWith('highlighted');
    g.fillStyle = hi ? '#fff' : '#000'; g.fillRect(0, 0, 8, 20);
    g.fillStyle = '#8a8a8a'; g.fillRect(1, 1, 6, 17);
    g.fillStyle = '#c6c6c6'; g.fillRect(1, 1, 6, 1); g.fillRect(1, 1, 1, 16);
    g.fillStyle = '#555'; g.fillRect(1, 17, 6, 2);
    return c;
  }
  if (key === 'gt:menu_background' || key === 'gt:inworld_menu_background') {
    const [c, g] = canvas(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 22 + ((x * 7 + y * 13 + x * y) % 9); g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(x, y, 1, 1); }
    return c;
  }
  if (key === 'gt:header_separator' || key === 'gt:footer_separator') {
    const [c, g] = canvas(32, 2);
    g.fillStyle = key.includes('header') ? '#000' : '#555'; g.fillRect(0, 0, 32, 1);
    g.fillStyle = key.includes('header') ? '#555' : '#000'; g.fillRect(0, 1, 32, 1);
    return c;
  }
  if (key === 'gs:hud/crosshair_attack_indicator_background' || key === 'gs:hud/crosshair_attack_indicator_progress') {
    const [c, g] = canvas(16, 4);
    g.fillStyle = key.endsWith('background') ? 'rgba(60,60,60,0.8)' : '#ffffff';
    g.fillRect(0, key.endsWith('background') ? 0 : 1, 16, key.endsWith('background') ? 4 : 2);
    return c;
  }
  if (key === 'gs:hud/hotbar') {
    const [c, g] = canvas(182, 22);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, 182, 22);
    g.fillStyle = 'rgba(20,20,20,0.9)'; g.fillRect(0, 0, 182, 1); g.fillRect(0, 21, 182, 1); g.fillRect(0, 0, 1, 22); g.fillRect(181, 0, 1, 22);
    g.fillStyle = 'rgba(150,150,150,0.55)';
    for (let i = 0; i < 9; i++) { const x = 1 + i * 20; g.fillRect(x, 1, 20, 1); g.fillRect(x, 20, 20, 1); g.fillRect(x, 1, 1, 20); g.fillRect(x + 19, 1, 1, 20); }
    return c;
  }
  if (key === 'gs:hud/hotbar_offhand_left') {
    const [c, g] = canvas(29, 24);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(1, 1, 22, 22);
    g.fillStyle = 'rgba(20,20,20,0.9)'; g.fillRect(1, 1, 22, 1); g.fillRect(1, 22, 22, 1); g.fillRect(1, 1, 1, 22); g.fillRect(22, 1, 1, 22);
    g.fillStyle = 'rgba(150,150,150,0.55)'; g.fillRect(2, 2, 20, 1); g.fillRect(2, 21, 20, 1); g.fillRect(2, 2, 1, 20); g.fillRect(21, 2, 1, 20);
    return c;
  }
  if (key === 'gs:recipe_book/filter_enabled' || key === 'gs:recipe_book/filter_disabled' || key === 'gs:recipe_book/filter_enabled_highlighted' || key === 'gs:recipe_book/filter_disabled_highlighted') {
    const [c, g] = canvas(26, 16);
    panel(g, 0, 0, 26, 16);
    g.fillStyle = '#8a5a2b'; g.fillRect(8, 3, 10, 10); g.fillStyle = '#c08a4a'; g.fillRect(9, 4, 8, 3);
    if (key.includes('enabled')) { g.fillStyle = '#d02020'; for (let i = 0; i < 8; i++) { g.fillRect(9 + i, 4 + i, 2, 1); g.fillRect(16 - i, 4 + i, 2, 1); } }
    if (key.includes('highlighted')) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(1, 1, 24, 14); }
    return c;
  }
  if (key === 'gs:recipe_book/tab' || key === 'gs:recipe_book/tab_selected') {
    const [c, g] = canvas(35, 27);
    panel(g, 0, 0, 39, 27);
    if (key === 'gs:recipe_book/tab') { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 0, 35, 27); }
    return c;
  }
  if (key === 'gs:hud/hotbar_selection') {
    const [c, g] = canvas(24, 23);
    g.fillStyle = '#000'; g.fillRect(0, 0, 24, 23);
    g.clearRect(3, 3, 18, 18);
    g.fillStyle = '#e8e8e8'; g.fillRect(1, 1, 22, 2); g.fillRect(1, 20, 22, 2); g.fillRect(1, 1, 2, 21); g.fillRect(21, 1, 2, 21);
    g.clearRect(3, 3, 18, 17);
    return c;
  }
  if (key.startsWith('gs:container/creative_inventory/tab_')) {
    const top = key.includes('_top_'), sel = key.includes('_selected_');
    const [c, g] = canvas(26, 32);
    panel(g, 0, top ? 0 : -4, 26, 36);
    if (!sel) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, 26, 32); }
    if (sel) { g.fillStyle = C.face; if (top) g.fillRect(1, 28, 24, 4); else g.fillRect(1, 0, 24, 4); }
    return c;
  }
  return null;
}
