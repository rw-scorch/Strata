import { h, clear } from './dom';
import { mcButton, mcInput, menuScale } from './mc/Widgets';
import { guiURL } from './mc/Gui';
import type { TextureAtlas } from '../resources/TextureAtlas';
import type { WorldMeta } from '../storage/WorldStorage';
import { worldLines, filterWorlds } from './worldList';
import { GAME_VERSION } from '../core/constants';

export interface WorldListHost {
  atlas: TextureAtlas | null;
  show(el: HTMLElement): void;
  back(): void;
  list(): Promise<WorldMeta[]>;
  play(w: WorldMeta): void;
  create(from?: WorldMeta): void;
  edit(w: WorldMeta): void;
  remove(w: WorldMeta): Promise<boolean>;
  importWorld(): void;
  prewarm?(w: WorldMeta | null): void;
}

export function worldListScreen(host: WorldListHost): void {
  menuScale();
  const rows = h('div', { class: 'srv-list' });
  let all: WorldMeta[] = [], query = '', selected: string | null = null, lastTap = 0;
  const pick = () => all.find((w) => w.id === selected) ?? null;
  const playBtn = mcButton('Play Selected World', () => { const w = pick(); if (w) host.play(w); }, 150, { disabled: true });
  const editBtn = mcButton('Edit', () => { const w = pick(); if (w) host.edit(w); }, 74, { disabled: true });
  const delBtn = mcButton('Delete', async () => { const w = pick(); if (w && await host.remove(w)) { selected = null; void load(); } }, 74, { disabled: true });
  const againBtn = mcButton('Re-Create', () => { const w = pick(); if (w) host.create(w); }, 74, { disabled: true });
  const search = mcInput('', 'Search worlds', (v) => { query = v; draw(); }, 200, 60);

  function draw(): void {
    clear(rows);
    const shown = filterWorlds(all, query);
    if (!shown.some((w) => w.id === selected)) selected = null;
    if (!all.length) rows.appendChild(h('div', { class: 'mct center', style: 'color:#a0a0a0;padding:calc(var(--ms) * 12) 0' }, 'No worlds yet. Create one to begin.'));
    for (const w of shown) {
      const [name, where, what] = worldLines(w, GAME_VERSION);
      const icon = h('div', { class: 'srv-icon', style: `background-image:${host.atlas ? `url(${guiURL(host.atlas, 'gx:misc/unknown_server')})` : 'none'}` });
      const el = h('div', { class: `srv-entry${w.id === selected ? ' selected' : ''}`, style: 'height:auto;min-height:calc(var(--ms) * 36);padding-bottom:calc(var(--ms) * 3)' }, icon,
        h('div', { class: 'srv-text' }, h('div', { class: 'mct srv-name' }, name), h('div', { class: 'mct srv-motd', style: 'color:#808080' }, where), h('div', { class: 'mct srv-motd', style: 'color:#808080' }, what)));
      el.addEventListener('click', () => {
        const now = performance.now(), again = selected === w.id && now - lastTap < 450;
        lastTap = now;
        if (again) { host.play(w); return; }
        selected = w.id; host.prewarm?.(w); draw();
      });
      rows.appendChild(el);
    }
    const has = !!pick();
    playBtn.disabled = !has; editBtn.disabled = !has; delBtn.disabled = !has; againBtn.disabled = !has;
  }

  async function load(): Promise<void> {
    try { all = await host.list(); } catch (e) { clear(rows); rows.appendChild(h('div', { class: 'mct center', style: 'color:#ff5555' }, `Storage unavailable: ${(e as Error).message}`)); return; }
    draw();
  }

  const el = h('div', { class: 'screen mc-menu srv-screen', style: 'z-index:35' },
    h('div', { class: 'mc-head', style: 'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:calc(var(--ms) * 3);height:auto;padding:calc(var(--ms) * 5) 0' }, h('div', { class: 'mct center title' }, 'Select World'), search),
    h('div', { class: 'mc-list' }, h('div', { class: 'mc-list-inner' }, rows)),
    h('div', { class: 'mc-foot srv-foot' },
      h('div', { class: 'mc-row2' }, playBtn, mcButton('Create New World', () => host.create(), 150)),
      h('div', { class: 'mc-row2' }, editBtn, delBtn, againBtn, mcButton('Cancel', () => host.back(), 74)),
      h('div', { class: 'mc-row2 srv-extra' }, mcButton('Import World', () => host.importWorld(), 150, { tip: 'Load a world file that was exported from Strata.' }))));
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); host.back(); } else if (e.key === 'Enter') { const w = pick(); if (w) host.play(w); } });
  host.show(el);
  void load();
}
