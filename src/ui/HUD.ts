import { isBundle, bundleWeight } from '../core/bundle';
import { enchantLabel } from '../core/enchants';
import { h, clear } from './dom';
import type { TextureAtlas } from '../resources/TextureAtlas';
import type { PlayerInv, ItemStack } from '../core/inventory';
import { armorPoints } from '../core/inventory';
import { getItem, maxDurability } from '../core/items';
import { hasPotion, potionName, fxName, type FxKey } from '../core/brewing';
import { xpLevel } from '../core/sim/WorldSim';
import type { Vitals } from '../game/Session';
import type { CrucibleView } from '../core/sim/crucible';
import { getSettings, isTouchDevice } from '../storage/Settings';
import { guiFallback } from './mc/GuiPaint';
import { guiURL } from './mc/Gui';

export function slotContent(atlas: TextureAtlas, s: ItemStack | null, size: number): Node[] {
  if (!s) return [];
  const st = atlas.iconStyle(s.id, size);
  const out: Node[] = [h('div', { class: 'ico', style: st })];
  if (s.tr) { const tst = atlas.trimIconStyle(s.id, s.tr); if (tst) out.push(h('div', { class: 'ico', style: tst })); }
  if (hasPotion(s.id)) { const pst = atlas.potionIconStyle(s.id, s.pt ?? 0); if (pst) out.push(h('div', { class: 'ico', style: pst })); }
  if (s.en && Object.keys(s.en).length) out.push(h('div', { class: 'ico glint', style: st.replace(/background-/g, '-webkit-mask-') + ';' + st.replace(/background-/g, 'mask-') }));
  if (s.count > 1) out.push(h('span', { class: 'cnt' }, String(s.count)));
  if (isBundle(s.id) && s.bd?.length) {
    const f = Math.min(1, bundleWeight(s) / 64);
    out.push(h('div', { class: 'dur' }, h('i', { style: `width:${Math.round(f * 100)}%;background:${f >= 1 ? '#ff5555' : '#7086ff'}` })));
  }
  const max = maxDurability(s.id);
  if (max && s.dmg) {
    const f = Math.max(0, 1 - s.dmg / max);
    const col = `hsl(${Math.round(f * 120)}, 85%, 50%)`;
    out.push(h('div', { class: 'dur' }, h('i', { style: `width:${Math.round(f * 100)}%;background:${col}` })));
  }
  return out;
}

function icon(src: string, x: number, y = 0): HTMLElement {
  return h('img', { src, alt: '', class: 'mc-icon', style: `left:calc(var(--hs) * ${x});top:calc(var(--hs) * ${y})` });
}

export function slotPx(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--slot')) || 46;
}

export class HUD {
  readonly root: HTMLElement;
  private hotbar: HTMLElement;
  private sidebar: HTMLElement;
  private offEl!: HTMLElement;
  private slots: HTMLElement[] = [];
  private hearts: HTMLElement;
  private food: HTMLElement;
  private armor: HTMLElement;
  private air: HTMLElement;
  private xpFill: HTMLElement;
  private xpLevel: HTMLElement;
  readonly crosshair: HTMLElement;
  private itemName: HTMLElement;
  private nameTimer = 0;
  private instrument: string | null = null;

  setInstrument(text: string | null): void {
    if (text === this.instrument) return;
    this.instrument = text;
    if (text) { this.itemName.textContent = text; this.itemName.classList.add('show'); this.nameTimer = 0; }
    else this.itemName.classList.remove('show');
  }
  readonly debug: HTMLElement;
  readonly fps: HTMLElement;
  private status: HTMLElement;
  private roomChip: HTMLElement;
  readonly chatBox: HTMLElement;
  private atlas: TextureAtlas;
  private lastSel = -1;
  private lastInvKey = '';
  private lastVit = '';
  private survival = true;
  onSlotTap: ((i: number) => void) | null = null;
  onSlotHold: ((i: number) => void) | null = null;
  onInventory: (() => void) | null = null;
  onRoomChip: (() => void) | null = null;
  private bossMsg: HTMLElement;

  constructor(parent: HTMLElement, atlas: TextureAtlas) {
    this.atlas = atlas;
    this.crosshair = h('div', { class: 'crosshair' });
    this.atkBar = h('div', { class: 'atk-ind' }, h('i'));
    this.hearts = h('div', { class: 'mc-row hearts' });
    this.food = h('div', { class: 'mc-row food' });
    this.armor = h('div', { class: 'mc-row armor' });
    this.air = h('div', { class: 'mc-row air' });
    this.xpFill = h('i', { class: 'xp-fill' });
    this.xpLevel = h('span', { class: 'xplevel' });
    this.hotbar = h('div', { class: 'mc-hotbar' });
    this.selEl = h('div', { class: 'mc-hotsel' });
    this.hotbar.appendChild(this.selEl);
    this.offEl = h('div', { class: 'mc-offhand' }, h('div', { class: 'slot mc' }));
    this.hotbar.appendChild(this.offEl);
    for (let i = 0; i < 9; i++) {
      const s = h('div', { class: 'slot mc hb', 'data-i': i, style: `left:calc(var(--hs) * ${20 * i + 2});top:calc(var(--hs) * 2)` });
      let timer = 0;
      let held = false;
      s.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        held = false;
        timer = window.setTimeout(() => { held = true; this.onSlotHold?.(i); }, 450);
      });
      s.addEventListener('pointerup', (e) => { e.stopPropagation(); clearTimeout(timer); if (!held) this.onSlotTap?.(i); });
      s.addEventListener('pointercancel', () => clearTimeout(timer));
      this.slots.push(s);
      this.hotbar.appendChild(s);
    }
    const invBtn = h('button', { class: 'hud-btn', 'aria-label': 'Inventory', html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/></svg>' });
    invBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.onInventory?.(); });
    this.itemName = h('div', { class: 'item-name' });
    this.debug = h('div', { class: 'debug' });
    this.fps = h('div', { class: 'fps' });
    this.status = h('div', { class: 'chip', style: 'display:none' });
    this.roomChip = h('div', { class: 'chip', style: 'display:none;pointer-events:auto;cursor:pointer' });
    this.roomChip.addEventListener('click', () => this.onRoomChip?.());
    this.chatBox = h('div', { class: 'chat' });
    this.bossMsg = h('div', { class: 'boss-msg' });
    this.sidebar = h('div', { class: 'mc-sidebar', style: 'display:none' });
    this.root = h('div', { id: 'hud' },
      this.crosshair, this.atkBar, this.itemName, this.chatBox, this.debug, this.fps, this.bossMsg, this.sidebar,
      h('div', { class: 'hud-top' }, this.status, this.roomChip),
      h('div', { class: 'hud-mc' }, this.armor, this.air, this.hearts, this.food, h('div', { class: 'mc-xp' }, this.xpFill), this.xpLevel, this.hotbar, invBtn),
    );
    parent.appendChild(this.root);
    this.applySprites();
    this.layout();
    window.addEventListener('resize', () => this.layout());
  }

  private selEl: HTMLElement;
  private atkBar: HTMLElement;
  private atkShown = -1;

  setAttackCharge(c: number): void {
    const v = c >= 0.999 ? -1 : Math.round(c * 16);
    if (v === this.atkShown) return;
    this.atkShown = v;
    this.atkBar.style.display = v < 0 ? 'none' : 'block';
    if (v >= 0) (this.atkBar.firstChild as HTMLElement).style.width = `${(v / 16) * 100}%`;
  }
  hs = 2;

  layout(): void {
    const st = getSettings();
    const auto = Math.max(1, Math.min(Math.floor(window.innerWidth / 320), Math.floor(window.innerHeight / 240)));
    let s = st.guiScale > 0 ? st.guiScale : auto;
    if (isTouchDevice()) s = Math.max(2, s);
    s = Math.max(1, Math.min(6, Math.round(s * (st.hudScale || 1))));
    while (s > 1 && 182 * s + 80 > window.innerWidth) s--;
    this.hs = s;
    const r = document.documentElement;
    r.style.setProperty('--hs', `${s}px`);
    r.style.setProperty('--slot', `${20 * s}px`);
  }

  private applySprites(): void {
    const u = this.atlas.hudURLs;
    const root = document.documentElement;
    root.style.setProperty('--hb-img', `url(${u.hotbar ?? guiFallback('gs:hud/hotbar')!.toDataURL()})`);
    root.style.setProperty('--hb-sel', `url(${u.hotbar_selection ?? guiFallback('gs:hud/hotbar_selection')!.toDataURL()})`);
    { const off = this.atlas.guiURL('gs:hud/hotbar_offhand_left') ?? guiFallback('gs:hud/hotbar_offhand_left')?.toDataURL(); if (off) root.style.setProperty('--hb-off', `url(${off})`); }
    root.style.setProperty('--atk-bg', `url(${guiURL(this.atlas, 'gs:hud/crosshair_attack_indicator_background')})`);
    root.style.setProperty('--atk-fg', `url(${guiURL(this.atlas, 'gs:hud/crosshair_attack_indicator_progress')})`);
    root.style.setProperty('--xp-bg', `url(${guiURL(this.atlas, 'gs:hud/experience_bar_background')})`);
    root.style.setProperty('--xp-fg', `url(${guiURL(this.atlas, 'gs:hud/experience_bar_progress')})`);
    this.crosshair.classList.toggle('img', !!u.crosshair);
    root.style.setProperty('--xh-img', u.crosshair ? `url(${u.crosshair})` : 'none');
    document.body.classList.toggle('vanilla-slots', !!u.slot);
    root.style.setProperty('--slot-img', u.slot ? `url(${u.slot})` : 'none');
  }

  private effectsEl: HTMLElement | null = null;
  private effectList: { key: string; lv: number; until: number }[] = [];
  setEffects(list: { key: string; lv: number; until: number }[]): void {
    this.effectList = list;
    if (!this.effectsEl) { this.effectsEl = h('div', { class: 'hud-effects' }); this.root.appendChild(this.effectsEl); }
    this.drawEffects();
  }
  private drawEffects(): void {
    if (!this.effectsEl) return;

    const now = performance.now();
    this.effectList = this.effectList.filter((e) => e.until > now);
    this.effectsEl.replaceChildren(...this.effectList.map((e) => { const s = Math.max(0, Math.round((e.until - now) / 1000)); return h('div', { class: `hud-effect fx-${e.key}` }, `${fxName(e.key as FxKey) ?? e.key}${['', '', ' II', ' III', ' IV', ' V', ' VI'][e.lv] ?? ''} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }));
    if (this.effectList.length) setTimeout(() => this.drawEffects(), 1000);
  }

  private frostEl: HTMLElement | null = null;
  setFrost(a: number): void {
    if (a <= 0.01 && !this.frostEl) return;
    if (!this.frostEl) { this.frostEl = h('div', { class: 'hud-frost' }); this.root.appendChild(this.frostEl); }
    this.frostEl.style.opacity = String(Math.max(0, Math.min(1, a)));
  }

  private scopeEl: HTMLElement | null = null;
  setScope(on: boolean, atlas?: { guiURL?(k: string): string | null }): void {
    if (!on) { if (this.scopeEl) this.scopeEl.style.display = 'none'; this.root.classList.remove('scoping'); return; }
    if (!this.scopeEl) {
      const img = atlas?.guiURL?.('misc:spyglass_scope');
      this.scopeEl = h('div', { class: 'hud-scope', style: img ? `background:center/contain no-repeat url(${img}), #000` : '' });
      this.root.appendChild(this.scopeEl);
    }
    this.scopeEl.style.display = 'block';
    this.root.classList.add('scoping');
  }

  private raidEl: HTMLElement | null = null;
  setRaid(name: string | null, frac = 0, done = false): void {
    if (!name) { if (this.raidEl) { this.raidEl.remove(); this.raidEl = null; } return; }
    if (!this.raidEl) {
      this.raidEl = h('div', { class: 'hud-boss hud-raid' }, h('div', { class: 'hud-boss-name' }), h('div', { class: 'hud-boss-bar' }, h('div', { class: 'hud-boss-fill' })));
      this.root.appendChild(this.raidEl);
    }
    (this.raidEl.firstChild as HTMLElement).textContent = name;
    this.raidEl.classList.toggle('done', done);
    ((this.raidEl.lastChild as HTMLElement).firstChild as HTMLElement).style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  }

  private bossEl: HTMLElement | null = null;
  setBoss(name: string | null, frac = 0): void {
    if (!name) { if (this.bossEl) { this.bossEl.remove(); this.bossEl = null; } return; }
    if (!this.bossEl) {
      this.bossEl = h('div', { class: 'hud-boss' }, h('div', { class: 'hud-boss-name' }), h('div', { class: 'hud-boss-bar' }, h('div', { class: 'hud-boss-fill' })));
      this.root.appendChild(this.bossEl);
    }
    (this.bossEl.firstChild as HTMLElement).textContent = name;
    ((this.bossEl.lastChild as HTMLElement).firstChild as HTMLElement).style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  }

  private cdEl: HTMLElement | null = null;
  private cdTimer = 0;
  setCountdown(ms: number, label: string): void {
    window.clearInterval(this.cdTimer);
    if (ms <= 0) { this.cdEl?.remove(); this.cdEl = null; return; }
    const end = Date.now() + ms;
    if (!this.cdEl) { this.cdEl = h('div', { class: 'hud-countdown' }); this.root.appendChild(this.cdEl); }
    const el = this.cdEl;
    const draw = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = left % 60;
      el.textContent = `${label || 'Countdown'}  ${hh ? `${hh}:${String(mm).padStart(2, '0')}` : mm}:${String(ss).padStart(2, '0')}`;
      el.classList.toggle('urgent', left <= 10);
      if (left <= 0) window.clearInterval(this.cdTimer);
    };
    draw();
    this.cdTimer = window.setInterval(draw, 250);
  }

  private cruEl: HTMLElement | null = null;
  private cruTimer = 0;
  setCrucible(v: CrucibleView | null, me: string, onJoin?: () => void): void {
    window.clearInterval(this.cruTimer);
    if (!v) { this.cruEl?.remove(); this.cruEl = null; return; }
    if (!this.cruEl) { this.cruEl = h('div', { class: 'hud-crucible' }); this.root.appendChild(this.cruEl); }
    const el = this.cruEl, end = Date.now() + v.left * 1000, mine = v.f.includes(me);
    const canJoin = v.ph === 'open' && !mine && v.n < v.max && !!onJoin;
    el.classList.toggle('tap', canJoin);
    el.onclick = canJoin ? () => onJoin!() : null;
    const draw = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const t = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      const line = v.ph === 'open' ? [`${t}`, `${v.n}/${v.max} entered`, mine ? 'You are in' : canJoin ? 'Tap to enter' : 'Full']
        : v.ph === 'ready' ? [`${v.alive} fighters`, 'Gates closing']
        : v.ph === 'fight' ? [`${v.alive} remain`, t, ...(v.r < v.R ? [`Ring ${Math.round(v.r)}`] : [])]
        : [v.w ? `${v.w} is Champion` : 'Finished'];
      el.replaceChildren(h('b', {}, v.ph === 'done' ? 'CHAMPION' : 'THE CRUCIBLE'), ...line.map((x) => h('span', {}, x)));
      el.classList.toggle('urgent', (v.ph === 'open' || v.ph === 'fight') && left <= 10);
      el.classList.toggle('fighting', mine && v.ph !== 'open');
    };
    draw();
    this.cruTimer = window.setInterval(draw, 250);
  }

  setAtlas(a: TextureAtlas): void { this.atlas = a; this.lastInvKey = ''; for (const el of this.slots) el.dataset.k = ''; const os = this.offEl.firstElementChild as HTMLElement | null; if (os) os.dataset.k = ''; this.lastVit = ''; this.applySprites(); }

  show(v: boolean): void { this.root.classList.toggle('show', v); }

  updateInventory(inv: PlayerInv): void {
    const key = JSON.stringify(inv.slots.slice(0, 9)) + inv.selected + JSON.stringify(inv.off ?? null);
    if (key === this.lastInvKey) return;
    this.lastInvKey = key;
    const size = 16 * this.hs;
    const off = inv.off?.[0] ?? null;
    this.offEl.style.display = off ? 'block' : 'none';
    const os = this.offEl.firstElementChild as HTMLElement;
    const ok = JSON.stringify(off) + size;
    if (os.dataset.k !== ok) { os.dataset.k = ok; clear(os); if (off) for (const n of slotContent(this.atlas, off, size)) os.appendChild(n); }
    for (let i = 0; i < 9; i++) {
      const el = this.slots[i];
      const k = JSON.stringify(inv.slots[i] ?? null) + size;
      if (el.dataset.k !== k) { el.dataset.k = k; clear(el); for (const n of slotContent(this.atlas, inv.slots[i], size)) el.appendChild(n); }
      el.classList.toggle('sel', i === inv.selected);
    }
    this.selEl.style.left = `calc(var(--hs) * ${inv.selected * 20 - 1})`;
    if (inv.selected !== this.lastSel) {
      this.lastSel = inv.selected;
      const s = inv.slots[inv.selected];
      const en = s?.en ? Object.entries(s.en).map(([k, l]) => enchantLabel(k, l)) : [];
      this.itemName.replaceChildren(h('div', {}, s ? s.nm ?? (hasPotion(s.id) ? potionName(s.id, s.pt) : getItem(s.id)?.name ?? '') : ''), ...(en.length ? [h('div', { class: 'item-ench' }, en.join(', '))] : []));
      this.itemName.classList.toggle('enchanted', en.length > 0);
      this.itemName.classList.add('show');
      this.nameTimer = en.length ? 3.5 : 2;
    }
    this.renderArmor(armorPoints(inv));
  }

  private armorPts = 0;
  private renderArmor(pts: number): void {
    if (pts === this.armorPts && this.armor.childElementCount) return;
    this.armorPts = pts;
    clear(this.armor);
    if (!pts || !this.survival) return;
    const u = this.atlas.hudURLs;
    for (let i = 0; i < 10; i++) {
      const v = pts - i * 2;
      this.armor.appendChild(icon(v >= 2 ? u.armor : v === 1 ? u.armor_half : u.armor_empty, i * 8));
    }
  }

  foodStats = true;

  setSidebar(title: string | null, rows: [string, string][]): void {
    if (!title) { this.sidebar.style.display = 'none'; return; }
    this.sidebar.style.display = '';
    clear(this.sidebar);
    this.sidebar.appendChild(h('div', { class: 'sb-title' }, title));
    for (const [k, v] of rows) this.sidebar.appendChild(h('div', { class: 'sb-row' }, h('span', {}, k), h('span', { class: 'sb-val' }, v)));
  }

  private satCache = new Map<string, string | null>();

  private satOutline(src: string | null | undefined): string | null {
    if (!src) return null;
    if (this.satCache.has(src)) return this.satCache.get(src)!;
    this.satCache.set(src, null);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, hgt = img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = w; c.height = hgt;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, w, hgt);
      const out = g.createImageData(w, hgt);
      const op = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < hgt && d.data[(y * w + x) * 4 + 3] > 40;
      for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
        if (!op(x, y)) continue;
        if (op(x - 1, y) && op(x + 1, y) && op(x, y - 1) && op(x, y + 1)) continue;
        const k = (y * w + x) * 4;
        out.data[k] = 255; out.data[k + 1] = 214; out.data[k + 2] = 60; out.data[k + 3] = 255;
      }
      g.putImageData(out, 0, 0);
      this.satCache.set(src, c.toDataURL());
      this.lastVit = '';
    };
    img.src = src;
    return null;
  }

  setAilments(poison: boolean, hunger: boolean): void {
    this.hearts.classList.toggle('poisoned', poison);
    this.food.classList.toggle('starving', hunger);
  }

  updateVitals(v: Vitals, hurtShake: boolean, held?: { hunger: number; saturation: number } | null): void {
    const flash = held && this.foodStats ? Math.floor(performance.now() / 400) % 2 : 0;
    const key = `${v.absorb ?? 0}|${v.health}|${v.food}|${v.air >= 300 ? 'full' : Math.ceil(v.air / 30)}|${v.xp}|${v.mode}|${this.foodStats ? Math.round(v.sat * 2) : 0}|${held ? `${held.hunger},${held.saturation},${flash}` : ''}`;
    this.survival = v.mode === 'survival';
    this.hearts.classList.toggle('shake', hurtShake);
    if (key === this.lastVit) return;
    this.lastVit = key;
    const u = this.atlas.hudURLs;
    clear(this.hearts); clear(this.food); clear(this.air);
    const surv = v.mode === 'survival';
    this.armor.classList.toggle('lifted', surv && (v.absorb ?? 0) > 0);
    this.hearts.style.display = this.food.style.display = surv ? '' : 'none';
    (this.xpFill.parentElement as HTMLElement).style.visibility = surv ? 'visible' : 'hidden';
    this.xpLevel.style.visibility = surv ? 'visible' : 'hidden';
    if (surv) {
      const low = v.health <= 4;
      for (let i = 0; i < 10; i++) {
        const hv = v.health - i * 2;
        const jig = low ? Math.floor(Math.random() * 2) : 0;
        this.hearts.appendChild(icon(u.heart_empty, i * 8, jig));
        if (hv >= 1) this.hearts.appendChild(icon(hv >= 2 ? u.heart : u.heart_half, i * 8, jig));
        const av = (v.absorb ?? 0) - i * 2;
        if (av >= 1) {
          const full = this.atlas.guiURL('gs:hud/heart/absorbing_full'), half = this.atlas.guiURL('gs:hud/heart/absorbing_half');
          this.hearts.appendChild(icon(u.heart_empty, i * 8, -10));
          const g = icon(av >= 2 ? full ?? u.heart : half ?? u.heart_half, i * 8, -10);
          if (!full) g.classList.add('absorb-tint');
          this.hearts.appendChild(g);
        }
        const fv = v.food - i * 2;
        const fx = 182 - 9 - i * 8;
        this.food.appendChild(icon(u.food_empty, fx));
        if (fv >= 1) this.food.appendChild(icon(fv >= 2 ? u.food : u.food_half, fx));
        if (this.foodStats) {
          const sv = v.sat - i * 2;
          const ol = this.satOutline(u.food);
          const part = (n: number) => `${(1 - Math.min(1, Math.ceil(Math.min(2, n) * 2) / 4)) * 100}%`;
          if (sv > 0 && ol) this.food.appendChild(icon(ol, fx)).style.clipPath = `inset(0 0 0 ${part(sv)})`;
          if (held && flash) {
            const nf = Math.min(20, v.food + held.hunger) - i * 2;
            if (nf > fv && nf >= 1) this.food.appendChild(icon(nf >= 2 ? u.food : u.food_half, fx)).classList.add('food-preview');
            const ns = Math.min(Math.min(20, v.food + held.hunger), v.sat + held.saturation) - i * 2;
            if (ns > Math.max(0, sv) && ol) { const e = icon(ol, fx); e.style.clipPath = `inset(0 0 0 ${part(ns)})`; e.classList.add('sat-preview'); this.food.appendChild(e); }
          }
        }
      }
      if (v.air < 300) {
        const bubbles = Math.ceil((v.air / 300) * 10);
        const empty = this.atlas.guiURL('gs:hud/air_empty');
        for (let i = 0; i < 10; i++) {
          if (i < bubbles) this.air.appendChild(icon(this.atlas.guiURL('gs:hud/air') ?? u.bubble, 182 - 9 - i * 8));
          else if (empty) this.air.appendChild(icon(empty, 182 - 9 - i * 8));
        }
      }
    }
    const xl = xpLevel(v.xp);
    this.xpFill.style.width = `${Math.round(xl.progress * 100)}%`;
    this.xpLevel.textContent = xl.level > 0 ? String(xl.level) : '';
    this.armorPts = -1;
  }

  tick(dt: number): void {
    if (this.nameTimer > 0) { this.nameTimer -= dt; if (this.nameTimer <= 0) this.itemName.classList.remove('show'); }
  }

  setStatus(text: string | null, kind: 'good' | 'warn' | 'bad' = 'good'): void {
    if (!text) { this.status.style.display = 'none'; return; }
    this.status.style.display = '';
    this.status.className = `chip ${kind === 'good' ? '' : kind}`;
    this.status.innerHTML = '';
    this.status.append(h('span', { class: 'dot' }), text);
  }

  setRoom(text: string | null): void {
    this.roomChip.style.display = text ? '' : 'none';
    this.roomChip.textContent = text ?? '';
  }

  setTarget(on: boolean): void { this.crosshair.classList.toggle('target', on); }

  message(text: string, seconds = 3): void {
    this.bossMsg.textContent = text;
    clearTimeout((this.bossMsg as HTMLElement & { _t?: number })._t);
    (this.bossMsg as HTMLElement & { _t?: number })._t = window.setTimeout(() => { this.bossMsg.textContent = ''; }, seconds * 1000);
  }
}
