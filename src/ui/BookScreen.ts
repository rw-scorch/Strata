import { h } from './dom';
import { mcButton } from './mc/Widgets';
import { crop, guiScale, guiURL } from './mc/Gui';
import type { TextureAtlas } from '../resources/TextureAtlas';
import { BOOK_PAGES, PAGE_CHARS, SIGN_TITLE_CHARS } from '../core/inventory';
import { audio } from '../audio/AudioEngine';

export type BookMode = 'edit' | 'read' | 'lectern';

export interface BookOpts {
  atlas: TextureAtlas;
  mode: BookMode;
  pages: string[];
  page?: number;
  author: string;
  canTake?: boolean;
  onSave?: (pages: string[]) => void;
  onSign?: (title: string, pages: string[]) => void;
  onPage?: (page: number) => void;
  onTake?: () => void;
  onClose: () => void;
}

export interface BookHandle { close: () => void; setBook: (pages: string[], page: number) => void; }

const LINES = 14;

export function openBook(o: BookOpts): BookHandle {
  const s = guiScale(200, 218);
  const px = (n: number) => `${n * s}px`;
  const pages = o.pages.length ? o.pages.slice(0, BOOK_PAGES) : [''];
  let page = Math.max(0, Math.min(pages.length - 1, o.page ?? 0));
  let signing = false, closed = false;

  const win = h('div', { class: 'mc-win book-win', style: `width:${px(192)};height:${px(218)};--ms:${s}px;--mw:1` });
  win.appendChild(crop(o.atlas, 'gt:book', 256, 256, 0, 0, 192, 192, s));
  const indicator = h('div', { class: 'book-ink book-indicator', style: `right:${px(192 - 148)};top:${px(16)};font-size:${px(8)};line-height:${px(9)}` });
  const view = h('div', { class: 'book-ink book-text', style: `left:${px(36)};top:${px(30)};width:${px(114)};height:${px(LINES * 9)};font-size:${px(8)};line-height:${px(9)}` });
  const edit = h('textarea', { class: 'book-ink book-text book-edit', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', maxlength: String(PAGE_CHARS), style: `left:${px(36)};top:${px(30)};width:${px(114)};height:${px(LINES * 9)};font-size:${px(8)};line-height:${px(9)}` }) as HTMLTextAreaElement;
  const arrow = (fwd: boolean, x: number, go: () => void) => {
    const k = fwd ? 'forward' : 'backward';
    const b = h('button', { class: 'book-arrow', type: 'button', 'aria-label': fwd ? 'Next page' : 'Previous page', style: `left:${px(x)};top:${px(157)};width:${px(23)};height:${px(13)};--n:url(${guiURL(o.atlas, `gs:widget/page_${k}`)});--h:url(${guiURL(o.atlas, `gs:widget/page_${k}_highlighted`)})` });
    b.addEventListener('click', () => { audio.play('item.book_page'); go(); });
    return b;
  };
  const back = arrow(false, 43, () => turn(page - 1));
  const fwd = arrow(true, 116, () => {
    if (o.mode === 'edit' && page === pages.length - 1 && pages.length < BOOK_PAGES) pages.push('');
    turn(page + 1);
  });

  const signLayer = h('div', { class: 'book-sign' });
  const titleBox = h('input', { class: 'book-ink book-title', maxlength: String(SIGN_TITLE_CHARS), spellcheck: 'false', autocomplete: 'off', style: `left:${px(36)};top:${px(50)};width:${px(114)};height:${px(12)};font-size:${px(8)}` }) as HTMLInputElement;
  signLayer.append(
    h('div', { class: 'book-ink book-center', style: `left:${px(36)};top:${px(34)};width:${px(114)};font-size:${px(8)};line-height:${px(9)}` }, 'Enter Book Title:'),
    titleBox,
    h('div', { class: 'book-ink book-center book-by', style: `left:${px(36)};top:${px(60)};width:${px(114)};font-size:${px(8)};line-height:${px(9)}` }, `by ${o.author}`),
    h('div', { class: 'book-ink book-wrap', style: `left:${px(36)};top:${px(82)};width:${px(114)};font-size:${px(8)};line-height:${px(9)}` }, 'Note! When you sign the book, it will no longer be editable.'),
  );

  const buttons = h('div', { class: 'book-buttons', style: `top:${px(194)}` });
  win.append(indicator, o.mode === 'edit' ? edit : view, back, fwd, signLayer, buttons);
  const root = h('div', { class: 'book-screen' }, win);

  const fits = (t: string) => {
    if (t.length > PAGE_CHARS) return false;
    const prev = edit.value;
    edit.value = t;
    const ok = edit.scrollHeight <= edit.clientHeight + 1;
    edit.value = prev;
    return ok;
  };
  let last = '';
  edit.addEventListener('input', () => {
    if (!fits(edit.value)) { const pos = Math.max(0, edit.selectionStart - (edit.value.length - last.length)); edit.value = last; edit.setSelectionRange(pos, pos); return; }
    last = edit.value;
    pages[page] = edit.value;
  });
  for (const el of [edit, titleBox] as HTMLElement[]) {
    el.addEventListener('keydown', (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); if (signing) setSigning(false); else close(); }
      else if (el === edit && e.key === 'PageUp') { e.preventDefault(); back.click(); }
      else if (el === edit && e.key === 'PageDown') { e.preventDefault(); if (page < BOOK_PAGES - 1) fwd.click(); }
      else if (el === titleBox && e.key === 'Enter' && titleBox.value.trim()) { e.preventDefault(); sign(); }
    });
    el.addEventListener('keyup', (e) => e.stopPropagation());
  }
  titleBox.addEventListener('input', () => { if (signBtn) signBtn.disabled = !titleBox.value.trim(); });
  const onKey = (e: KeyboardEvent) => {
    if (closed || e.target === edit || e.target === titleBox) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'PageUp' && !back.hidden) { e.preventDefault(); back.click(); }
    else if (e.key === 'PageDown' && !fwd.hidden) { e.preventDefault(); fwd.click(); }
  };
  window.addEventListener('keydown', onKey, true);

  let signBtn: HTMLButtonElement | null = null;
  const setButtons = () => {
    buttons.textContent = '';
    if (o.mode === 'edit' && signing) {
      signBtn = mcButton('Sign and Close', () => sign(), 98, { disabled: !titleBox.value.trim() });
      buttons.append(signBtn, mcButton('Cancel', () => setSigning(false), 98));
    } else if (o.mode === 'edit') {
      buttons.append(mcButton('Sign', () => setSigning(true), 98), mcButton('Done', () => { save(); close(); }, 98));
    } else if (o.mode === 'lectern' && o.canTake) {
      buttons.append(mcButton('Done', () => close(), 98), mcButton('Take Book', () => { o.onTake?.(); close(); }, 98));
    } else buttons.append(mcButton('Done', () => close(), 200));
  };
  const render = () => {
    indicator.textContent = `Page ${page + 1} of ${Math.max(1, pages.length)}`;
    if (o.mode === 'edit') { edit.value = pages[page] ?? ''; last = edit.value; } else view.textContent = pages[page] ?? '';
    back.hidden = signing || page <= 0;
    fwd.hidden = signing || (o.mode === 'edit' ? page >= BOOK_PAGES - 1 : page >= pages.length - 1);
    indicator.hidden = signing;
    (o.mode === 'edit' ? edit : view).hidden = signing;
    signLayer.hidden = !signing;
  };
  const turn = (n: number) => {
    const np = Math.max(0, Math.min(pages.length - 1, n));
    if (np === page) return;
    page = np;
    render();
    if (o.mode === 'edit') edit.focus();
    if (o.mode === 'lectern') o.onPage?.(page);
  };
  const setSigning = (on: boolean) => {
    signing = on;
    setButtons();
    render();
    (on ? titleBox : edit).focus();
  };
  const trimmed = () => { const p = pages.slice(); while (p.length && !p[p.length - 1]) p.pop(); return p; };
  const save = () => o.onSave?.(trimmed());
  const sign = () => {
    const t = titleBox.value.trim();
    if (!t) return;
    o.onSign?.(t, trimmed());
    close();
  };
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    o.onClose();
  };

  setButtons();
  render();
  document.body.appendChild(root);
  if (o.mode === 'edit') { edit.focus(); setTimeout(() => { if (!closed && document.activeElement !== edit && !signing) edit.focus(); }, 30); }
  return {
    close,
    setBook: (p, n) => {
      if (closed || o.mode === 'edit') return;
      pages.splice(0, pages.length, ...(p.length ? p.slice(0, BOOK_PAGES) : ['']));
      page = Math.max(0, Math.min(pages.length - 1, n));
      render();
    },
  };
}
