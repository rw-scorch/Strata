import { h } from '../ui/dom';
import type { BreachClient, LogLine } from './BreachClient';
import { TEMPLATES, KIT_ID, codeOf, extractCode, scriptName, type ScriptRec } from './store';

export class ScriptConsole {
  open = false;
  private root: HTMLElement;
  private list: HTMLElement;
  private name: HTMLInputElement;
  private code: HTMLTextAreaElement;
  private logEl: HTMLElement;
  private status: HTMLElement;
  private editorBox: HTMLElement;
  private pasteBox: HTMLElement;
  private paste: HTMLTextAreaElement;
  private repl: HTMLInputElement;
  private file: HTMLInputElement;
  private sel = KIT_ID;
  private dirty = false;
  private shown = 0;
  private history: string[] = [];
  private hi = -1;
  private off: () => void;

  constructor(private c: BreachClient, private onClose: () => void) {
    this.list = h('div', { class: 'bc-list' });
    this.name = h('input', { class: 'bc-name', maxlength: '48', spellcheck: 'false', oninput: () => this.mark(true) }) as HTMLInputElement;
    this.code = h('textarea', { class: 'bc-code', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', oninput: () => this.mark(true) }) as HTMLTextAreaElement;
    this.code.addEventListener('keydown', (e) => this.codeKey(e));
    this.status = h('span', { class: 'bc-status' });
    this.logEl = h('div', { class: 'bc-log' });
    this.repl = h('input', { class: 'bc-repl', placeholder: 'Run JavaScript here, for example mc.player.getY()', spellcheck: 'false', autocapitalize: 'off' }) as HTMLInputElement;
    this.repl.addEventListener('keydown', (e) => this.replKey(e));
    this.file = h('input', { type: 'file', accept: '.js,.mjs,.txt,text/javascript', style: 'display:none', onchange: () => void this.importFile() }) as HTMLInputElement;
    this.editorBox = h('div', { class: 'bc-editor' },
      h('div', { class: 'bc-bar' }, this.name, this.status,
        h('button', { class: 'bg-btn primary', onclick: () => this.save() }, 'Save and run'),
        h('button', { class: 'bg-btn', onclick: () => this.export() }, 'Export'),
        h('button', { class: 'bg-btn warn', onclick: () => this.remove() }, 'Delete')),
      this.code);
    this.paste = h('textarea', { class: 'bc-code', spellcheck: 'false', placeholder: 'Paste the whole reply from your AI chat here. The code block is picked out for you.' }) as HTMLTextAreaElement;
    this.pasteBox = h('div', { class: 'bc-editor', style: 'display:none' },
      h('div', { class: 'bc-bar' }, h('b', {}, 'Paste from an AI'),
        h('button', { class: 'bg-btn primary', onclick: () => this.addPasted() }, 'Add as script'),
        h('button', { class: 'bg-btn', onclick: () => this.showPaste(false) }, 'Cancel')),
      h('ol', { class: 'bc-steps' },
        h('li', {}, 'Press Copy AI brief and paste it into your AI chat.'),
        h('li', {}, 'Ask for the hack you want, for example "an aimbot that only targets players holding swords".'),
        h('li', {}, 'Paste its reply below and press Add as script. Scripts run sealed off from your account and the page.')),
      this.paste);
    const tpl = h('select', { class: 'bg-select', onchange: () => { const t = TEMPLATES[Number(tpl.value)]; tpl.value = ''; if (t) this.addCode(t.code, t.name); } },
      h('option', { value: '' }, 'New script...'), ...TEMPLATES.map((t, i) => h('option', { value: String(i), title: t.desc }, t.name))) as HTMLSelectElement;
    this.root = h('div', { class: 'breach-console' },
      h('div', { class: 'bc-panel' },
        h('div', { class: 'bc-top' },
          h('b', { class: 'bg-brand' }, 'Script ', h('span', {}, 'console')),
          h('button', { class: 'bg-btn', onclick: () => this.copyBrief() }, 'Copy AI brief'),
          h('button', { class: 'bg-btn', onclick: () => this.showPaste(true) }, 'Paste from AI'),
          h('button', { class: 'bg-btn', onclick: () => this.file.click() }, 'Import .js'),
          tpl, this.file,
          h('button', { class: 'bg-btn', onclick: () => void this.c.openGui() }, 'ClickGUI'),
          h('button', { class: 'bg-btn', onclick: () => this.hide() }, 'Close')),
        h('div', { class: 'bc-body' }, this.list, this.editorBox, this.pasteBox),
        h('div', { class: 'bc-bottom' }, this.logEl, this.repl)));
    this.root.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { e.preventDefault(); this.hide(); }
      else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); this.save(); }
      e.stopPropagation();
    });
    this.off = c.onChange(() => { if (this.open) this.refresh(); });
  }

  show(): void {
    if (!this.root.isConnected) document.body.appendChild(this.root);
    this.open = true;
    this.root.style.display = '';
    if (!this.c.scripts.some((s) => s.id === this.sel)) this.sel = KIT_ID;
    this.select(this.sel, true);
    this.refresh();
  }

  hide(silent = false): void {
    if (!this.open) return;
    this.open = false;
    this.root.style.display = 'none';
    if (!silent) this.onClose();
  }

  private mark(d: boolean): void { this.dirty = d; this.status.textContent = d ? 'unsaved' : ''; }

  private current(): ScriptRec | undefined { return this.c.scripts.find((s) => s.id === this.sel); }

  private select(id: string, force = false): void {
    if (!force && id === this.sel) return;
    if (this.dirty && !force && !confirm('Discard unsaved changes to this script?')) return;
    this.sel = id;
    const s = this.current();
    this.name.value = s?.name ?? '';
    this.code.value = s ? codeOf(s) : '';
    this.name.disabled = !!s?.kit;
    this.mark(false);
    this.showPaste(false);
    this.refresh();
  }

  refresh(): void {
    this.list.replaceChildren(...this.c.scripts.map((s) => {
      const err = this.c.errors.get(s.id);
      const cb = h('input', { type: 'checkbox', title: s.on ? 'Running' : 'Off', ...(s.on ? { checked: true } : {}), onclick: (e: Event) => e.stopPropagation(), onchange: () => this.c.setScriptOn(s.id, cb.checked) }) as HTMLInputElement;
      return h('div', { class: `bc-item${s.id === this.sel ? ' sel' : ''}${err ? ' bad' : ''}`, title: err ?? '', onclick: () => this.select(s.id) },
        cb, h('span', {}, s.name), s.kit ? h('small', {}, 'built in') : null, err ? h('small', { class: 'bc-err' }, 'error') : null);
    }), h('button', { class: 'bg-btn bc-reset', onclick: () => { if (confirm('Restore the Breach Kit to its original code?')) { this.c.resetKit(); this.select(KIT_ID, true); } } }, 'Restore Breach Kit'));
    const logs = this.c.logs;
    if (logs.length !== this.shown) {
      const fresh = logs.slice(Math.max(0, this.shown > logs.length ? 0 : this.shown));
      if (this.shown > logs.length) this.logEl.replaceChildren();
      for (const l of fresh) this.logEl.appendChild(this.line(l));
      while (this.logEl.childElementCount > 300) this.logEl.firstElementChild?.remove();
      this.shown = logs.length;
      this.logEl.scrollTop = this.logEl.scrollHeight;
    }
  }

  private line(l: LogLine): HTMLElement {
    const t = new Date(l.t);
    return h('div', { class: `bc-line ${l.kind}` }, h('time', {}, `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`), l.text);
  }

  private save(): void {
    const s = this.current();
    if (!s) return;
    const ok = this.c.saveScript(s.id, this.name.value.trim() || scriptName(this.code.value, s.name), this.code.value);
    this.mark(false);
    this.status.textContent = ok ? (s.on ? 'saved and reloaded' : 'saved (switched off)') : 'saved with errors';
    this.refresh();
  }

  private remove(): void {
    const s = this.current();
    if (!s) return;
    if (s.kit) { this.c.setScriptOn(s.id, false); return; }
    if (!confirm(`Delete ${s.name}?`)) return;
    this.c.removeScript(s.id);
    this.dirty = false;
    this.select(KIT_ID, true);
  }

  private export(): void {
    const s = this.current();
    if (!s) return;
    const blob = new Blob([this.code.value], { type: 'text/javascript' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `${(this.name.value || s.name).replace(/[^\w.-]+/g, '_')}.js` }) as HTMLAnchorElement;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  private addCode(code: string, name?: string): void {
    const s = this.c.addScript(code, name ?? scriptName(code, 'New script'));
    if (s) { this.dirty = false; this.select(s.id, true); }
  }

  private async importFile(): Promise<void> {
    const f = this.file.files?.[0];
    this.file.value = '';
    if (!f) return;
    if (f.size > 200_000) { this.c.log(`${f.name} is too big (200 KB limit).`, 'error'); return; }
    const text = await f.text();
    this.addCode(text, scriptName(text, f.name.replace(/\.(m?js|txt)$/i, '')));
  }

  private showPaste(on: boolean): void {
    this.pasteBox.style.display = on ? '' : 'none';
    this.editorBox.style.display = on ? 'none' : '';
    if (on) { this.paste.value = ''; setTimeout(() => this.paste.focus(), 0); }
  }

  private addPasted(): void {
    const code = extractCode(this.paste.value);
    if (code.trim().length < 10) { this.c.log('Nothing to add: paste the reply first.', 'error'); return; }
    this.addCode(code);
  }

  private copyBrief(): void {
    const text = this.c.brief();
    const done = () => this.c.log('AI brief copied. Paste it into your AI chat, then describe the hack you want.', 'info');
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => this.briefFallback(text));
    else this.briefFallback(text);
  }

  private briefFallback(text: string): void {
    this.showPaste(true);
    this.paste.value = text;
    this.paste.select();
    this.c.log('Clipboard access was blocked, so the brief is shown in the box above. Select it and copy it yourself.', 'info');
  }

  private codeKey(e: KeyboardEvent): void {
    if (e.key === 'Tab') {
      e.preventDefault();
      const t = this.code, a = t.selectionStart, b = t.selectionEnd;
      t.setRangeText('  ', a, b, 'end');
      this.mark(true);
    }
  }

  private replKey(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      const v = this.repl.value.trim();
      if (!v) return;
      this.history.push(v); this.hi = this.history.length;
      this.repl.value = '';
      this.c.repl(v);
    } else if (e.key === 'ArrowUp' && this.history.length) { this.hi = Math.max(0, this.hi - 1); this.repl.value = this.history[this.hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown' && this.history.length) { this.hi = Math.min(this.history.length, this.hi + 1); this.repl.value = this.history[this.hi] ?? ''; e.preventDefault(); }
  }

  dispose(): void { this.off(); this.root.remove(); }
}
