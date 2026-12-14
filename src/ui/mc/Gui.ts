import { isBundle, bundleWeight } from '../../core/bundle';
import { trimLines } from '../../core/trims';
import { layerPattern, layerColor, sherdItem } from '../../core/sim/raid';
import { COLOR_NAMES } from '../../core/blocks';
import { localX, dimOf, dimName } from '../../core/dimension';
import { enchantLabel, ENCH } from '../../core/enchants';
import { h } from '../dom';
import type { TextureAtlas } from '../../resources/TextureAtlas';
import { guiFallback } from './GuiPaint';
import { getSettings } from '../../storage/Settings';
import { I, getItem, maxDurability, fuelSeconds, BUCKET_CAP, isExplorerMap, type ItemDef } from '../../core/items';
import { hasPotion, potionName, potionLines } from '../../core/brewing';
import { findSmelt, RecipeBook, BASE_BOOK } from '../../core/crafting';

let tipBook: RecipeBook = BASE_BOOK;
export function setTooltipBook(b: RecipeBook): void { tipBook = b; }
import { BOOK_GENERATIONS, type ItemStack } from '../../core/inventory';

const urls = new Map<string, string>();
let urlAtlas: TextureAtlas | null = null;

export function guiURL(atlas: TextureAtlas, key: string): string {
  if (urlAtlas !== atlas) { urls.clear(); urlAtlas = atlas; }
  const hit = urls.get(key);
  if (hit) return hit;
  const u = atlas.guiURL(key) ?? guiFallback(key)?.toDataURL('image/png') ?? '';
  urls.set(key, u);
  return u;
}

export function hasPackGui(atlas: TextureAtlas): boolean { return !!atlas.guiCanvas('gt:container/inventory'); }

export function guiScale(w: number, h: number): number {
  const pref = getSettings().guiScale ?? 0;
  const vw = window.innerWidth - 12, vh = window.innerHeight - 12;
  const raw = Math.min(vw / w, vh / h);
  const fit = Math.max(1, Math.floor(raw));
  const s = pref > 0 ? Math.min(pref, fit) : Math.min(Math.max(1, Math.floor(raw * 2) / 2), 7);
  return Math.max(1, s);
}

export function crop(atlas: TextureAtlas, key: string, texW: number, texH: number, sx: number, sy: number, sw: number, sh: number, s: number, dx = 0, dy = 0, cls = 'mc-bg'): HTMLElement {
  return h('div', { class: cls, style: `left:${dx * s}px;top:${dy * s}px;width:${sw * s}px;height:${sh * s}px;background-image:url(${guiURL(atlas, key)});background-size:${texW * s}px ${texH * s}px;background-position:${-sx * s}px ${-sy * s}px` });
}

export function sprite(atlas: TextureAtlas, key: string, w: number, h2: number, s: number, x: number, y: number, cls = 'mc-sprite'): HTMLElement {
  return h('div', { class: cls, style: `left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${h2 * s}px;background-image:url(${guiURL(atlas, key)});background-size:100% 100%` });
}

export function nineSlice(atlas: TextureAtlas, key: string, border: number, s: number): string {
  return `border-style:solid;border-width:${border * s}px;border-image:url(${guiURL(atlas, key)}) ${border} fill / ${border * s}px stretch`;
}

export function label(text: string, x: number, y: number, s: number, opts: { color?: string; shadow?: boolean; center?: boolean; right?: boolean } = {}): HTMLElement {
  const col = opts.color ?? '#404040';
  const style = [`top:${y * s}px`, `font-size:${8 * s}px`, `line-height:${9 * s}px`, `color:${col}`];
  if (opts.center) style.push(`left:${x * s}px`, 'transform:translateX(-50%)');
  else if (opts.right) style.push(`right:${x * s}px`);
  else style.push(`left:${x * s}px`);
  if (opts.shadow) style.push(`text-shadow:${s}px ${s}px 0 ${shadowOf(col)}`);
  return h('div', { class: 'mc-label', style: style.join(';') }, text);
}

export function shadowOf(col: string): string {
  const m = /^#([0-9a-f]{6})$/i.exec(col);
  if (!m) return '#3f3f3f';
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${r >> 2},${g >> 2},${b >> 2})`;
}

export function itemTooltipLines(st: ItemStack, advanced = false): { text: string; color: string }[] {
  const it = getItem(st.id) as ItemDef | undefined;
  if (!it) return [];
  const enchanted = !!st.en && Object.keys(st.en).length > 0;
  const out: { text: string; color: string }[] = [{ text: st.nm ? `"${st.nm}"` : st.lt ? 'Lodestone Compass' : it.name, color: st.nm ? '#55ffff' : enchanted || st.lt ? '#ffff55' : '#ffffff' }];
  if (hasPotion(st.id)) { if (!st.nm) out[0].text = potionName(st.id, st.pt); out.push(...potionLines(st.id, st.pt)); }
  if (st.id === I.WRITTEN_BOOK && st.bk) { if (!st.nm && st.bk.t) out[0].text = st.bk.t; out.push({ text: `by ${st.bk.a ?? '?'}`, color: '#aaaaaa' }, { text: BOOK_GENERATIONS[st.bk.g ?? 0] ?? BOOK_GENERATIONS[0], color: '#aaaaaa' }); }
  out.push(...trimLines(st));
  if (st.bp?.length) for (const n of st.bp) { const pt = layerPattern(n); if (pt) out.push({ text: `${COLOR_NAMES[layerColor(n)]} ${pt.name}`, color: '#aaaaaa' }); }
  if (st.id === I.OMINOUS_BANNER) out.push({ text: 'Ominous Banner', color: '#ffaa00' });
  if (st.sh?.some((n) => n > 0)) for (const n of st.sh) out.push({ text: n > 0 ? (getItem(sherdItem(n))?.name ?? 'Brick') : 'Brick', color: '#aaaaaa' });
  if (st.id === I.OMINOUS_BOTTLE && st.tv) out.push({ text: `Bad Omen ${['I', 'II', 'III', 'IV', 'V'][Math.max(0, Math.min(4, st.tv - 1))]}`, color: '#ff5555' });
  if (st.id === I.FIREWORK_ROCKET) out.push({ text: `Flight Duration: ${st.fl ?? 1}`, color: '#aaaaaa' });
  if (st.id === I.FILLED_MAP) { if (!st.nm) out[0].text = st.mp !== undefined ? `Map #${st.mp}` : 'Map'; if (st.mp === undefined) out.push({ text: 'Unknown Map', color: '#aaaaaa' }); }
  else if (isExplorerMap(st.id) && st.mp === undefined) out.push({ text: 'Unknown Map', color: '#aaaaaa' });
  if (st.lt) out.push({ text: `Points to ${localX(st.lt[0])}, ${st.lt[1]}, ${st.lt[2]}${dimOf(st.lt[0]) !== 'overworld' ? ` (${dimName(st.lt[0])})` : ''}`, color: '#aaaaaa' });
  if (st.en) for (const [k, l] of Object.entries(st.en)) out.push({ text: enchantLabel(k, l), color: ENCH.get(k)?.curse ? '#ff5555' : '#aaaaaa' });
  if (isBundle(st.id)) {
    for (const x of (st.bd ?? []).slice(0, 8)) out.push({ text: `${x.nm ?? getItem(x.id)?.name ?? '?'} x${x.count}`, color: '#ffffff' });
    if ((st.bd?.length ?? 0) > 8) out.push({ text: `and ${st.bd!.length - 8} more...`, color: '#aaaaaa' });
    out.push({ text: st.bd?.length ? `${Math.round(bundleWeight(st))}/64` : 'Empty', color: '#aaaaaa' });
  } else if (st.box) {
    const held = st.box.filter((x): x is ItemStack => !!x);
    for (const x of held.slice(0, 5)) out.push({ text: `${x.nm ?? getItem(x.id)?.name ?? '?'} x${x.count}`, color: '#ffffff' });
    if (held.length > 5) out.push({ text: `and ${held.length - 5} more...`, color: '#aaaaaa' });
  } else if (it.desc && !enchanted && !hasPotion(st.id) && !(st.id === I.WRITTEN_BOOK && st.bk)) out.push({ text: it.desc, color: '#aaaaaa' });
  if (st.id === I.AMETHYST_BUCKET) out.push({ text: `Water: ${st.wt ?? 0} / ${BUCKET_CAP} buckets`, color: '#55ffff' });
  if (it.special) out.push({ text: it.special, color: '#55ffff' }, { text: 'Special item: cannot be repaired', color: '#aaaaaa' });
  if (it.food && !hasPotion(st.id)) out.push({ text: `Hunger +${it.food.hunger / 2}  Saturation +${Math.round(it.food.saturation * 10) / 10}`, color: '#ffaa00' });
  if (it.tool) {
    out.push({ text: '', color: '#aaaaaa' }, { text: 'When in Main Hand:', color: '#aaaaaa' });
    out.push({ text: ` ${it.tool.damage} Attack Damage`, color: '#00aa00' });
    if (it.tool.speed) out.push({ text: ` ${it.tool.speed} Mining Speed`, color: '#00aa00' });
  }
  if (it.armor) {
    out.push({ text: '', color: '#aaaaaa' }, { text: 'When on Body:', color: '#aaaaaa' });
    out.push({ text: `+${it.armor.points} Armor`, color: '#5555ff' });
  }
  const max = maxDurability(st.id);
  if (max && (st.dmg || advanced)) out.push({ text: `Durability: ${max - (st.dmg ?? 0)} / ${max}`, color: '#ffffff' });
  if (fuelSeconds(st.id)) out.push({ text: `Burns for ${fuelSeconds(st.id)}s`, color: '#aaaaaa' });
  const sm = findSmelt(st.id, tipBook);
  if (sm) out.push({ text: `Smelts into ${getItem(sm.result)?.name ?? '?'}`, color: '#aaaaaa' });
  if (advanced) out.push({ text: `strata:${it.key}`, color: '#555555' });
  return out;
}

class TooltipEl {
  private el: HTMLElement;
  private atlas: TextureAtlas | null = null;
  private key = '';
  private hideT = 0;

  constructor(private kind: 'tip' | 'dock' = 'tip') {
    this.el = h('div', { class: 'mc-tooltip', style: 'display:none' });
    document.body.appendChild(this.el);
  }

  pin(atlas: TextureAtlas, lines: { text: string; color: string }[]): void {
    this.show(atlas, lines, 0, 0);
    const r = this.el.getBoundingClientRect();
    this.el.style.left = `${Math.max(4, (window.innerWidth - r.width) / 2)}px`;
    this.el.style.top = 'calc(env(safe-area-inset-top, 0px) + 8px)';
  }

  show(atlas: TextureAtlas, lines: { text: string; color: string }[], x: number, y: number, ms = 0): void {
    if (!lines.length) { this.hide(); return; }
    const s = Math.max(1, Math.min(4, Number(getComputedStyle(document.documentElement).getPropertyValue('--gs')) || 2));
    const key = `${lines.map((l) => l.text).join('|')}:${s}`;
    if (key !== this.key || atlas !== this.atlas) {
      this.key = key;
      this.atlas = atlas;
      const pack = !!atlas.guiCanvas('gs:tooltip/background') && !!atlas.guiCanvas('gs:tooltip/frame');
      this.el.className = `mc-tooltip${pack ? ' pack' : ''}${this.kind === 'dock' ? ' dock' : ''}`;
      this.el.style.setProperty('--ts', String(s));
      if (pack) {
        this.el.style.setProperty('--tt-bg', `url(${guiURL(atlas, 'gs:tooltip/background')})`);
        this.el.style.setProperty('--tt-frame', `url(${guiURL(atlas, 'gs:tooltip/frame')})`);
      }
      this.el.replaceChildren(...lines.map((l, i) => h('div', { class: `tt-line${i === 0 ? ' first' : ''}`, style: `color:${l.color};text-shadow:${s}px ${s}px 0 ${shadowOf(l.color)}` }, l.text || ' ')));
    }
    this.el.style.display = 'block';
    const r = this.el.getBoundingClientRect();
    let left = x + 12 * s, top = y - 12 * s;
    if (left + r.width > window.innerWidth - 4) left = Math.max(4, x - 16 - r.width);
    if (top + r.height > window.innerHeight - 4) top = window.innerHeight - 4 - r.height;
    if (top < 4) top = 4;
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
    clearTimeout(this.hideT);
    if (ms > 0) this.hideT = window.setTimeout(() => this.hide(), ms);
  }

  hide(): void { this.el.style.display = 'none'; this.key = ''; clearTimeout(this.hideT); }
}

let tip: TooltipEl | null = null;
export function tooltip(): TooltipEl { return (tip ??= new TooltipEl()); }
let dock: TooltipEl | null = null;
export function itemDock(): TooltipEl { return (dock ??= new TooltipEl('dock')); }

export function applyGuiVars(): void {
  const s = guiScale(176, 166);
  document.documentElement.style.setProperty('--gs', String(Math.min(4, s)));
}
