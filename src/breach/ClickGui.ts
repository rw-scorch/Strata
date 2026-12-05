import { h } from '../ui/dom';
import { keyLabel, type BreachClient } from './BreachClient';
import type { ModInfo, SettingInfo } from './Sandbox';

const ORDER = ['Combat', 'Movement', 'Render', 'Player', 'World', 'Misc', 'Exploit', 'Fun'];

export class ClickGui {
  open = false;
  private root: HTMLElement;
  private board: HTMLElement;
  private search: HTMLInputElement;
  private expanded = new Set<string>();
  private sig = '';
  private rows = new Map<string, HTMLElement>();
  private capture: { name: string; el: HTMLElement } | null = null;
  private off: () => void;

  constructor(private c: BreachClient, private onClose: () => void) {
    this.search = h('input', { class: 'bg-search', placeholder: 'Search modules', spellcheck: 'false', oninput: () => { this.sig = ''; this.refresh(); } }) as HTMLInputElement;
    const listBox = h('input', { type: 'checkbox', ...(c.store.gui.list ? { checked: true } : {}), onchange: (e: Event) => c.setArrayList((e.target as HTMLInputElement).checked) }) as HTMLInputElement;
    this.board = h('div', { class: 'bg-board' });
    this.root = h('div', { class: 'breach-gui', tabindex: '-1' },
      h('div', { class: 'bg-top' },
        h('b', { class: 'bg-brand' }, 'Strata ', h('span', {}, 'Breach')),
        this.search,
        h('label', { class: 'bg-chk' }, listBox, 'Module list'),
        h('button', { class: 'bg-btn', onclick: () => void c.openConsole() }, 'Scripts'),
        h('button', { class: 'bg-btn warn', onclick: () => c.panic() }, 'Panic'),
        h('button', { class: 'bg-btn', onclick: () => this.hide() }, 'Done'),
      ),
      this.board,
      h('div', { class: 'bg-foot' }, 'Click a module to switch it on. The arrow opens its settings and keybind. ', h('b', {}, keyLabel(c.store.gui.key)), ' or Esc closes.'),
    );
    this.root.addEventListener('keydown', (e) => this.key(e));
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.off = c.onChange(() => { if (this.open) this.refresh(); });
  }

  show(): void {
    if (!this.root.isConnected) document.body.appendChild(this.root);
    this.open = true;
    this.root.style.display = '';
    this.sig = '';
    this.refresh();
    setTimeout(() => this.root.focus(), 0);
  }

  hide(silent = false): void {
    if (!this.open) return;
    this.open = false;
    this.capture = null;
    this.root.style.display = 'none';
    if (!silent) this.onClose();
  }

  private key(e: KeyboardEvent): void {
    if (this.capture) {
      e.preventDefault(); e.stopPropagation();
      const { name } = this.capture;
      this.capture = null;
      this.c.bind(name, e.code === 'Escape' || e.code === 'Backspace' || e.code === 'Delete' ? null : e.code);
      this.sig = ''; this.refresh();
      return;
    }
    const t = e.target as HTMLElement;
    if (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'checkbox' && (t as HTMLInputElement).type !== 'range' && e.code !== 'Escape') return;
    if (e.code === 'Escape' || e.code === this.c.store.gui.key) { e.preventDefault(); e.stopPropagation(); this.hide(); }
  }

  refresh(): void {
    const q = this.search.value.trim().toLowerCase();
    const mods = this.c.mods.filter((m) => !q || m.name.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q));
    const sig = mods.map((m) => `${m.name}:${m.set.map((s) => s.key).join(',')}:${this.expanded.has(m.name) ? 1 : 0}:${this.c.bindOf(m.name) ?? ''}`).join(';') + `|${this.c.status}|${q}`;
    if (sig !== this.sig) { this.sig = sig; this.build(mods); return; }
    for (const m of mods) this.patch(m);
  }

  private build(mods: ModInfo[]): void {
    this.board.replaceChildren();
    this.rows.clear();
    if (this.c.status !== 'ready') {
      this.board.appendChild(h('div', { class: 'bg-empty' }, this.c.status === 'failed' ? 'The script engine could not start on this device.' : 'Starting the script engine...'));
      return;
    }
    const cats = [...new Set(mods.map((m) => m.cat))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    if (!cats.length) this.board.appendChild(h('div', { class: 'bg-empty' }, 'No modules loaded. Open Scripts to switch the Breach Kit on or write your own.'));
    const narrow = window.innerWidth < 900 || window.innerHeight < 520;
    cats.forEach((cat, i) => {
      const cfg = this.c.store.gui.panels[cat] ?? { x: narrow ? 8 : 16 + i * 206, y: narrow ? 8 : 12, open: true };
      const list = h('div', { class: 'bg-mods' });
      const panel = h('div', { class: `bg-panel${cfg.open ? '' : ' shut'}`, style: narrow ? '' : `left:${cfg.x}px;top:${cfg.y}px` });
      const head = h('div', { class: 'bg-head' }, h('span', {}, cat), h('small', {}, String(mods.filter((m) => m.cat === cat).length)));
      this.drag(head, panel, cat, narrow);
      panel.append(head, list);
      for (const m of mods.filter((x) => x.cat === cat)) list.appendChild(this.row(m));
      this.board.appendChild(panel);
    });
    this.board.classList.toggle('bg-flow', narrow);
  }

  private drag(head: HTMLElement, panel: HTMLElement, cat: string, narrow: boolean): void {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false;
    head.addEventListener('pointerdown', (e) => {
      down = true; moved = false; sx = e.clientX; sy = e.clientY; ox = panel.offsetLeft; oy = panel.offsetTop;
      head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', (e) => {
      if (!down || narrow) return;
      if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) > 4) moved = true;
      if (!moved) return;
      const x = Math.max(0, Math.min(window.innerWidth - 120, ox + e.clientX - sx)), y = Math.max(0, Math.min(window.innerHeight - 60, oy + e.clientY - sy));
      panel.style.left = `${x}px`; panel.style.top = `${y}px`;
    });
    head.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      const p = (this.c.store.gui.panels[cat] ??= { x: panel.offsetLeft, y: panel.offsetTop, open: true });
      if (moved) { p.x = panel.offsetLeft; p.y = panel.offsetTop; } else { p.open = !p.open; panel.classList.toggle('shut', !p.open); }
      this.c.queueSave();
    });
  }

  private row(m: ModInfo): HTMLElement {
    const open = this.expanded.has(m.name);
    const tag = h('span', { class: 'bg-tag' }, m.tag ?? '');
    const bind = this.c.bindOf(m.name);
    const main = h('div', { class: 'bg-main', title: m.desc, onclick: () => this.c.toggle(m.name), oncontextmenu: (e: Event) => { e.preventDefault(); this.flip(m.name); } },
      h('span', { class: 'bg-name' }, m.name), tag, bind ? h('span', { class: 'bg-bind' }, keyLabel(bind)) : null,
      h('button', { class: `bg-more${open ? ' open' : ''}`, 'aria-label': 'Settings', onclick: (e: Event) => { e.stopPropagation(); this.flip(m.name); } }, open ? '▴' : '▾'));
    const box = h('div', { class: `bg-mod${m.on ? ' on' : ''}` }, main);
    if (open) {
      const sets = h('div', { class: 'bg-sets' });
      if (m.desc) sets.appendChild(h('div', { class: 'bg-desc' }, m.desc));
      for (const s of m.set) sets.appendChild(this.setting(m, s));
      const bb = h('button', { class: 'bg-bindbtn', onclick: () => { this.capture = { name: m.name, el: bb }; bb.textContent = 'Press a key (Esc clears)'; this.root.focus(); } }, `Keybind: ${bind ? keyLabel(bind) : 'none'}`);
      sets.appendChild(bb);
      box.appendChild(sets);
    }
    this.rows.set(m.name, box);
    return box;
  }

  private flip(name: string): void { if (this.expanded.has(name)) this.expanded.delete(name); else this.expanded.add(name); this.sig = ''; this.refresh(); }

  private patch(m: ModInfo): void {
    const box = this.rows.get(m.name);
    if (!box) return;
    box.classList.toggle('on', m.on);
    const tag = box.querySelector('.bg-tag');
    if (tag && tag.textContent !== (m.tag ?? '')) tag.textContent = m.tag ?? '';
    for (const s of m.set) {
      const el = box.querySelector(`[data-key="${CSS.escape(s.key)}"]`) as HTMLElement | null;
      if (!el || el.contains(document.activeElement)) continue;
      (el as HTMLElement & { sync?: (v: unknown) => void }).sync?.(s.value);
    }
  }

  private setting(m: ModInfo, s: SettingInfo): HTMLElement {
    const set = (v: unknown) => this.c.setSetting(m.name, s.key, v);
    const wrap = h('div', { class: `bg-set bg-${s.type}`, 'data-key': s.key }) as HTMLElement & { sync?: (v: unknown) => void };
    const fmt = (v: number) => (s.type === 'int' || s.type === 'irange' ? String(Math.round(v)) : (Math.round(v * 100) / 100).toString());
    if (s.type === 'bool') {
      const cb = h('input', { type: 'checkbox', ...(s.value ? { checked: true } : {}), onchange: () => set(cb.checked) }) as HTMLInputElement;
      wrap.append(h('label', {}, cb, s.name));
      wrap.sync = (v) => { cb.checked = !!v; };
    } else if (s.type === 'int' || s.type === 'float') {
      const step = s.type === 'int' ? 1 : Math.max(0.01, ((s.max ?? 1) - (s.min ?? 0)) / 100);
      const val = h('span', { class: 'bg-val' }, `${fmt(Number(s.value))}${s.suffix}`);
      const r = h('input', { type: 'range', min: String(s.min), max: String(s.max), step: String(step), value: String(s.value), oninput: () => { val.textContent = `${fmt(Number(r.value))}${s.suffix}`; set(Number(r.value)); } }) as HTMLInputElement;
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name), val), r);
      wrap.sync = (v) => { r.value = String(v); val.textContent = `${fmt(Number(v))}${s.suffix}`; };
    } else if (s.type === 'irange' || s.type === 'frange') {
      const step = s.type === 'irange' ? 1 : Math.max(0.01, ((s.max ?? 1) - (s.min ?? 0)) / 100);
      const [lo0, hi0] = s.value as number[];
      const val = h('span', { class: 'bg-val' }, `${fmt(lo0)} to ${fmt(hi0)}${s.suffix}`);
      const a = h('input', { type: 'range', min: String(s.min), max: String(s.max), step: String(step), value: String(lo0) }) as HTMLInputElement;
      const b = h('input', { type: 'range', min: String(s.min), max: String(s.max), step: String(step), value: String(hi0) }) as HTMLInputElement;
      const go = () => { const lo = Math.min(Number(a.value), Number(b.value)), hi = Math.max(Number(a.value), Number(b.value)); val.textContent = `${fmt(lo)} to ${fmt(hi)}${s.suffix}`; set([lo, hi]); };
      a.addEventListener('input', go); b.addEventListener('input', go);
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name), val), a, b);
      wrap.sync = (v) => { const [lo, hi] = v as number[]; a.value = String(lo); b.value = String(hi); val.textContent = `${fmt(lo)} to ${fmt(hi)}${s.suffix}`; };
    } else if (s.type === 'choose') {
      const btns = (s.choices ?? []).map((c) => h('button', { class: `bg-chip${c === s.value ? ' on' : ''}`, onclick: () => { set(c); for (const x of btns) x.classList.toggle('on', x.textContent === c); } }, c));
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name)), h('div', { class: 'bg-chips' }, btns));
      wrap.sync = (v) => { for (const x of btns) x.classList.toggle('on', x.textContent === v); };
    } else if (s.type === 'multi') {
      let cur = new Set(s.value as string[]);
      const btns = (s.choices ?? []).map((c) => h('button', { class: `bg-chip${cur.has(c) ? ' on' : ''}`, onclick: () => { if (cur.has(c)) cur.delete(c); else cur.add(c); set([...cur]); for (const x of btns) x.classList.toggle('on', cur.has(x.textContent ?? '')); } }, c));
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name)), h('div', { class: 'bg-chips' }, btns));
      wrap.sync = (v) => { cur = new Set(v as string[]); for (const x of btns) x.classList.toggle('on', cur.has(x.textContent ?? '')); };
    } else if (s.type === 'text') {
      const t = h('input', { class: 'bg-text', value: String(s.value ?? ''), maxlength: '200', onchange: () => set(t.value) }) as HTMLInputElement;
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name)), t);
      wrap.sync = (v) => { t.value = String(v ?? ''); };
    } else {
      const k = h('button', { class: 'bg-chip', onclick: () => { k.textContent = 'Press a key'; const once = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); window.removeEventListener('keydown', once, true); set(e.code === 'Escape' ? '' : e.code); k.textContent = e.code === 'Escape' ? 'none' : keyLabel(e.code); }; window.addEventListener('keydown', once, true); } }, s.value ? keyLabel(String(s.value)) : 'none');
      wrap.append(h('div', { class: 'bg-lbl' }, h('span', {}, s.name)), k);
      wrap.sync = (v) => { k.textContent = v ? keyLabel(String(v)) : 'none'; };
    }
    return wrap;
  }

  dispose(): void { this.off(); this.root.remove(); }
}
