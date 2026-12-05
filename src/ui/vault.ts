import { h } from './dom';

const ROLL = 'W1siaCIsICJTVFJBVEEiXSwgWyJzIiwgImEgd29ybGQgYnVpbHQgb25lIGJsb2NrIGF0IGEgdGltZSJdLCBbIiIsICIiXSwgWyJrIiwgIkRFU0lHTiwgRElSRUNUSU9OIEFORCBQTEFZVEVTVElORyJdLCBbInYiLCAiUnlhbiJdLCBbIiIsICIiXSwgWyJrIiwgIkVOR0lORUVSSU5HIl0sIFsidiIsICJDbGF1ZGUsIGJ5IEFudGhyb3BpYyJdLCBbIiIsICIiXSwgWyJrIiwgIlRFWFRVUkVTLCBDUkVBVFVSRVMsIFNPVU5EIEFORCBNVVNJQyJdLCBbInYiLCAiZHJhd24gYnkgdGhlIGdhbWUgaXRzZWxmLCBvbmUgcGl4ZWwgYXQgYSB0aW1lIl0sIFsiIiwgIiJdLCBbImsiLCAiU1BFQ0lBTCBUSEFOS1MiXSwgWyJ2IiwgImV2ZXJ5b25lIHdobyBkdWcgYSBob2xlIGFuZCBrZXB0IGdvaW5nIl0sIFsiIiwgIiJdLCBbInMiLCAiWW91IGZvdW5kIHRoZSBGb3VuZGVycycgVmF1bHQuIl0sIFsicyIsICJUZWxsIG5vIG9uZS4gT3IgZXZlcnlvbmUuIl1d';
const RARE = 'VGhhbmtzLCBDbGF1ZGUh';
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
const TAPS = ['splash', 'splash', 'splash', 'sub', 'sub', 'foot', 'logo'];
const FOUND = 'strata.vault.found';

const unpack = (s: string): string => { try { return decodeURIComponent(escape(atob(s))); } catch { return ''; } };

export function rareSplash(): string | null { return Math.random() < 1 / 1000 ? unpack(RARE) : null; }

export function vaultFound(): boolean { try { return localStorage.getItem(FOUND) === '1'; } catch { return false; } }

export function showVault(): void {
  if (document.querySelector('.vault')) return;
  try { localStorage.setItem(FOUND, '1'); } catch { /* storage blocked */ }
  let rows: [string, string][] = [];
  try { rows = JSON.parse(unpack(ROLL)) as [string, string][]; } catch { return; }
  const roll = h('div', { class: 'vault-roll' }, ...rows.map(([k, t]) => h('div', { class: `vault-${k || 'gap'}` }, t || '\u00a0')));
  const el = h('div', { class: 'vault', role: 'dialog', 'aria-label': 'Hidden credits' }, h('div', { class: 'vault-stars' }), roll, h('div', { class: 'vault-hint' }, 'press any key or tap to close'));
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 500); window.removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); close(); };
  setTimeout(() => { el.addEventListener('pointerdown', close); window.addEventListener('keydown', key, true); }, 900);
  document.body.appendChild(el);
}

export function armVault(root: HTMLElement, parts: Record<'splash' | 'sub' | 'foot' | 'logo', HTMLElement>): void {
  let ki = 0, ti = 0, last = 0;
  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) { window.removeEventListener('keydown', onKey); return; }
    const want = KONAMI[ki];
    ki = e.code === want ? ki + 1 : e.code === KONAMI[0] ? 1 : 0;
    if (ki === KONAMI.length) { ki = 0; showVault(); }
  };
  window.addEventListener('keydown', onKey);
  for (const [name, node] of Object.entries(parts)) {
    node.addEventListener('pointerdown', (e) => {
      const now = performance.now();
      if (now - last > 2500) ti = 0;
      last = now;
      ti = TAPS[ti] === name ? ti + 1 : TAPS[0] === name ? 1 : 0;
      if (ti === TAPS.length) { ti = 0; e.stopPropagation(); showVault(); }
    });
  }
}
