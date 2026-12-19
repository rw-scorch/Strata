import { adBanner } from './Ads';
import { ARENA_KINDS, ARENA_INFO, ArenaKind } from '../core/labs/minigames/arena';
import { h, clear, toast, modal, confirmDialog, promptDialog, toggle, segmented, slider, select, copyText, fmtDate, fmtTime, download } from './dom';
import { WorldStorage, WorldMeta } from '../storage/WorldStorage';
import { getSettings, updateSettings, getIdentity, getRooms, rememberRoom, forgetRoom, RoomRecord, getAccount, setAccount, accountRequest, markLoginSeen, supporterRequest, shopEnabled } from '../storage/Settings';
import { buildShop } from './ShopUI';
import { GAME_VERSION, MODE_TITLES, GameMode, Difficulty, DIFFICULTIES, DEFAULT_MAX_PLAYERS, MAX_PLAYERS_LIMIT, isValidRoomCode, normalizeRoomCode, PROTOCOL_VERSION, ROOM_CODE_LENGTH } from '../core/constants';
import { seedFromInput } from '../core/rng';
import { drawAvatar } from './avatar';
import { SkinPreview } from './SkinEditor';
import { loadCustomSkin, canvas64, skinImage, skinFromAppearance, opaqueBaseLayer } from '../resources/skins';
import { apiURL } from '../multiplayer/RemoteSession';
import { describeChunkStats, type ChunkPlayerStats } from '../core/chunkStats';
import { RESTORE_MAX_BYTES } from '../core/chunkReset';
import { REGIONS } from './SettingsUI';
import type { RoomInfo, RoomMeta } from '../core/protocol';
import { ResourcePackManager } from '../resources/ResourcePackManager';
import type { TextureAtlas } from '../resources/TextureAtlas';
import { Panorama } from './mc/Panorama';
import { mcButton, menuScale, menuSpread, NARROW } from './mc/Widgets';
import { serverListScreen } from './ServerListScreen';
import { worldListScreen } from './WorldListScreen';
import { drawLogo } from './mc/Logo';
import { tooltip } from './mc/Gui';
import { SHOP } from '../core/economy';
import { ITEM_LIST, getItem } from '../core/items';
import { hostLine, HostView } from '../core/hosting';
import { ERAS, ERA_INFO, type Era } from '../core/worldgen/era';
import { CHARTERS, CHARTER_INFO, type Charter } from '../core/charter';
import { armVault, rareSplash } from './vault';
import { BORDER_MAX } from '../core/dimension';

const SPLASHES = ['Dig deep!', 'Build together!', 'Now with villagers!', 'Made in a browser!', 'Blocks all the way down!', 'iPad approved!', 'Try a double chest!', 'Emeralds wanted!', 'Thirty-minute days!', 'Watch your step!', 'Hand-placed pixels!', 'Fresh from the forge!', 'One more block!', 'Strata strata strata!', 'Sunsets included!', 'Villagers say hmm!'];

export interface MenuApp {
  screens: HTMLElement;
  playLocal(meta: WorldMeta): void;
  prewarmWorld?(meta: WorldMeta | null): void;
  playRemote(code: string): void;
  openSettings(page?: string): void;
  openPacks(autoImport?: boolean): void;
  activePackRef(): { name: string; hash: string } | null;
  canInstall(): boolean;
  install(): void;
  atlas(): TextureAtlas | null;
}

function card(title: string, onBack: (() => void) | null, ...body: (Node | null)[]): HTMLElement {
  return h('div', { class: 'screen dim' },
    h('div', { class: 'card panel' },
      h('div', { class: 'card-head' }, onBack ? h('button', { class: 'icon-btn back-btn', 'aria-label': 'Back', onclick: onBack, html: '&larr;' }) : null, h('h2', {}, title)),
      h('div', { class: 'card-body' }, ...body),
    ),
  );
}

export class Menus {
  private app: MenuApp;
  private current: HTMLElement | null = null;

  constructor(app: MenuApp) { this.app = app; }

  private show(el: HTMLElement): void {
    tooltip().hide();
    this.current?.remove();
    this.current = el;
    if (!this.pano?.ok && !document.body.classList.contains('in-game') && !el.querySelector(':scope > .strata-bg') && el.classList.contains('dim')) {
      el.classList.add('backdropped');
      el.prepend(h('div', { class: 'strata-bg menu-backdrop' }, h('div', { class: 'sky' }), h('div', { class: 'sun' }), h('div', { class: 'ridge r1' }), h('div', { class: 'ridge r2' }), h('div', { class: 'ridge r3' }), h('div', { class: 'menu-dim' })));
    }
    this.app.screens.appendChild(el);
  }

  hide(): void { this.current?.remove(); this.current = null; this.pano?.dispose(); this.pano = null; }

  private pano: Panorama | null = null;

  private ensurePanorama(): void {
    if (this.pano?.ok) return;
    const faces = Panorama.stored();
    if (!faces) return;
    this.pano = new Panorama(faces);
    if (!this.pano.ok) { this.pano = null; return; }
    this.app.screens.prepend(this.pano.canvas);
  }

  title(): void {
    const s = getSettings();
    this.ensurePanorama();
    const atlas = this.app.atlas();
    const ms = menuScale();
    const bg = this.pano ? h('div', { class: 'mc-title-dim' }) : h('div', { class: 'strata-bg' }, h('div', { class: 'sky' }), h('div', { class: 'sun' }), h('div', { class: 'ridge r1' }), h('div', { class: 'ridge r2' }), h('div', { class: 'ridge r3' }));
    const splash = rareSplash() ?? SPLASHES[Math.floor(Math.random() * SPLASHES.length)];
    const logoImg = (() => { const c = drawLogo('STRATA', atlas?.blockTileCanvas(1) ?? null, Math.max(4, Math.round(ms * 6))); c.className = 'mc-logo-img'; return c; })();
    const subEl = h('div', { class: 'mc-logo-sub' }, 'SANDBOX EDITION');
    const splashEl = h('div', { class: 'mc-splash' }, splash);
    const logo = h('div', { class: 'mc-logo' }, logoImg, subEl, splashEl);
    const head = drawAvatar(s.appearance, 2);
    const mySkin = loadCustomSkin();
    if (mySkin) void skinImage(mySkin.png).then((img) => {
      const f = document.createElement('canvas');
      f.width = head.width; f.height = head.height;
      const g = f.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      const sz = Math.min(f.width, f.height), ox = (f.width - sz) / 2, oy = (f.height - sz) / 2;
      g.fillStyle = '#000'; g.fillRect(ox, oy, sz, sz);
      g.drawImage(img, 8, 8, 8, 8, ox, oy, sz, sz);
      g.drawImage(img, 40, 8, 8, 8, ox, oy, sz, sz);
      head.getContext('2d')!.clearRect(0, 0, head.width, head.height);
      head.getContext('2d')!.drawImage(f, 0, 0);
    }).catch(() => { /* keep simple head */ });
    const acct = getAccount();
    const profileBtn = mcButton(head, () => (acct ? this.profile() : this.login()), 20, { cls: 'square', tip: acct ? `Signed in as ${acct.name}` : 'Profile and sign in' });
    const creditsBtn = mcButton('i', () => this.credits(), 20, { cls: 'square', tip: 'Credits and attribution' });
    const packBtn = h('div', { class: 'mc-title-row' });
    const featBtn = h('div', { class: 'mc-title-row' });
    const shopBtn = h('div', { class: 'mc-title-row' });
    const officialRow = h('div', { class: 'mc-title-row' });
    void fetch(apiURL('/api/official')).then((r) => r.json() as Promise<Record<string, { code: string; name: string; online: number } | null>>).then((o) => {
      if (!officialRow.isConnected) return;
      const b: HTMLElement[] = [];
      if (o.smp) b.push(mcButton(`${o.smp.name}${o.smp.online ? ` (${o.smp.online})` : ''}`, () => void this.joinPreview(o.smp!.code), o.pvp ? 98 : 200, { tip: 'The official Strata SMP' }));
      if (o.pvp) b.push(mcButton(`PvP Duels${o.pvp.online ? ` (${o.pvp.online})` : ''}`, () => void this.joinPreview(o.pvp!.code), o.smp ? 98 : 200, { tip: 'The official Proving Grounds: kits, duels and sparring bots' }));
      officialRow.append(...b);
    }).catch(() => { /* offline */ });
    void shopEnabled().then((on) => { if (on && shopBtn.isConnected) shopBtn.appendChild(mcButton('Shard Shop', () => (getAccount() ? this.shop() : this.login(() => this.shop())), 200, { tip: 'Capes, trails and titles' })); });
    void fetchFeatured().then((ws) => { const w = ws[0]; if (w && featBtn.isConnected) featBtn.appendChild(mcButton(`Featured: ${w.name}${w.online ? ` (${w.online} online)` : ''}`, () => void this.joinPreview(w.code), 200, { tip: w.blurb || 'A world picked by the server admins' })); });
    void ResourcePackManager.list().then((packs) => {
      if (!packs.length) packBtn.appendChild(mcButton('Use Your Minecraft Textures', () => this.app.openPacks(true), 200, { tip: 'Import your own Minecraft resource pack. It stays on this device.' }));
    }).catch(() => { /* storage unavailable */ });
    const footVer = h('span', { class: 'mct' }, `Strata ${GAME_VERSION}${acct ? `  (${acct.name})` : ''}`);
    const el = h('div', { class: 'screen title-screen mc-title', style: `--mw:${menuSpread(250)}` }, bg,
      logo,
      h('div', { class: 'mc-title-buttons' },
        mcButton('Singleplayer', () => this.worlds(), 200),
        mcButton('Multiplayer', () => this.multiplayer(), 200),
        officialRow,
        featBtn,
        shopBtn,
        getSettings().labs ? mcButton('Arena Games (Labs)', () => this.createWorld(false, 'spires'), 200) : packBtn,
        h('div', { class: 'mc-title-row last' }, profileBtn, mcButton('Options...', () => this.app.openSettings(), 98), mcButton(this.app.canInstall() ? 'Install App' : window.innerWidth < NARROW || (window.innerHeight < 520 && window.innerWidth > window.innerHeight) ? 'Packs...' : 'Resource Packs...', () => (this.app.canInstall() ? this.app.install() : this.app.openPacks()), 98), creditsBtn),
      ),
      adBanner('title'),
      h('div', { class: 'mc-title-foot' },
        footVer,
        h('span', { class: 'mct' }, 'Fan-made. Not affiliated with Mojang or Microsoft.')),
    );
    this.show(el);
    armVault(el, { splash: splashEl, sub: subEl, foot: footVer, logo: logoImg });
  }

  login(after: () => void = () => this.title(), startTab: 'in' | 'new' = 'in'): void {
    let tab = startTab;
    const name = h('input', { class: 'input', maxlength: 16, placeholder: 'Your name', autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false' }) as HTMLInputElement;
    const pw = h('input', { class: 'input', type: 'password', maxlength: 128, placeholder: 'Password', autocomplete: 'current-password' }) as HTMLInputElement;
    const pw2 = h('input', { class: 'input', type: 'password', maxlength: 128, placeholder: 'Repeat password', autocomplete: 'new-password' }) as HTMLInputElement;
    const guestName = h('input', { class: 'input', maxlength: 16, placeholder: 'Wayfarer', value: getSettings().playerName }) as HTMLInputElement;
    const err = h('div', { class: 'form-error', role: 'alert' });
    const go = h('button', { class: 'btn primary block' }) as HTMLButtonElement;
    const tabs = h('div', { class: 'segmented' });
    const repeatRow = h('label', { class: 'field' }, h('span', {}, 'Repeat password'), pw2);
    const draw = () => {
      clear(tabs);
      for (const [k, label] of [['in', 'Sign in'], ['new', 'Create account']] as const) tabs.appendChild(h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, label));
      go.textContent = tab === 'in' ? 'Sign in' : 'Create account';
      repeatRow.style.display = tab === 'new' ? '' : 'none';
      pw.autocomplete = tab === 'in' ? 'current-password' : 'new-password';
      err.textContent = '';
    };
    const submit = async () => {
      const n = name.value.trim();
      err.textContent = '';
      if (!/^[A-Za-z0-9_]{3,16}$/.test(n)) { err.textContent = 'Names are 3 to 16 letters, numbers or underscores.'; return; }
      if (pw.value.length < 6) { err.textContent = 'Passwords need at least 6 characters.'; return; }
      if (tab === 'new' && pw.value !== pw2.value) { err.textContent = 'The two passwords do not match.'; return; }
      go.disabled = true;
      go.textContent = tab === 'in' ? 'Signing in...' : 'Creating...';
      const r = await accountRequest(tab === 'in' ? 'login' : 'register', { name: n, password: pw.value });
      go.disabled = false;
      draw();
      if (!r.ok) { err.textContent = r.error; return; }
      setAccount(r.account!);
      markLoginSeen();
      toast(tab === 'in' ? `Welcome back, ${r.account!.name}.` : `Account created. Welcome, ${r.account!.name}.`, 'info');
      after();
    };
    go.addEventListener('click', () => void submit());
    for (const i of [name, pw, pw2]) i.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') void submit(); });
    draw();
    this.show(card('Your account', () => { markLoginSeen(); after(); },
      h('p', { class: 'small muted' }, 'An account keeps your name and your progress in multiplayer worlds on every device. Your password is never stored in the game.'),
      tabs,
      h('label', { class: 'field' }, h('span', {}, 'Name'), name),
      h('label', { class: 'field' }, h('span', {}, 'Password'), pw),
      repeatRow,
      err,
      go,
      h('div', { class: 'section-title' }, 'Or play as a guest'),
      h('div', { class: 'row' }, guestName, h('button', { class: 'btn', onclick: () => { const g = guestName.value.replace(/[<>~]/g, '').trim().slice(0, 16); if (g) updateSettings({ playerName: g }); markLoginSeen(); after(); } }, 'Play as guest')),
      h('p', { class: 'small muted' }, 'Guests keep progress only on this device. Registered names are protected, so a guest using one appears with a ~ in front.'),
    ));
    setTimeout(() => name.focus({ preventScroll: true }), 50);
  }

  profile(): void {
    const s = getSettings();
    const acc = getAccount();
    const name = h('input', { class: 'input', value: s.playerName, maxlength: 16, placeholder: 'Wayfarer' }) as HTMLInputElement;
    const prev = h('div', { class: 'player-preview', style: 'width:150px;height:170px' });
    let p3d: SkinPreview | null = null;
    const custom = loadCustomSkin();
    const src = canvas64();
    const show = (img: CanvasImageSource) => {
      if (!prev.isConnected && p3d) return;
      const g = src.getContext('2d')!; g.clearRect(0, 0, 64, 64); g.drawImage(img, 0, 0); opaqueBaseLayer(src);
      p3d = new SkinPreview(src, 150); p3d.setSlim(custom?.slim ?? false); prev.replaceChildren(p3d.canvas); p3d.start();
    };
    if (custom) void skinImage(custom.png).then(show).catch(() => show(skinFromAppearance(s.appearance)));
    else show(skinFromAppearance(s.appearance));
    const leave = (to: () => void) => { p3d?.dispose(); p3d = null; to(); };
    this.show(card('Your wayfarer', () => leave(() => this.title()),
      acc
        ? h('div', { class: 'account-box' }, h('div', {}, 'Signed in as ', h('b', {}, acc.name)), h('div', { class: 'row' },
            h('button', { class: 'btn small', onclick: () => leave(() => this.changePassword(acc.name)) }, 'Change password'),
            h('button', { class: 'btn small danger', onclick: () => { setAccount(null); toast('Signed out. You are playing as a guest.', 'info'); leave(() => this.profile()); } }, 'Sign out')))
        : h('div', { class: 'account-box' }, h('div', { class: 'small muted' }, 'Playing as a guest.'), h('button', { class: 'btn small primary', onclick: () => leave(() => this.login(() => this.profile())) }, 'Sign in or create account')),
      acc ? this.supporterBox() : null,
      acc ? h('div', { class: 'small muted' }, 'Your account name is shown to other players.') : h('label', { class: 'field' }, h('span', {}, 'Name shown to other players'), name),
      h('div', { class: 'row', style: 'align-items:center;gap:18px' }, prev,
        h('div', { class: 'stack' },
          h('div', { class: 'small muted' }, custom ? `Your custom skin (${custom.slim ? 'slim' : 'wide'} arms).` : 'The simple look. Import a Java skin or paint your own.'),
          h('button', { class: 'btn', onclick: () => { if (!acc) updateSettings({ playerName: name.value.replace(/[<>~]/g, '').trim().slice(0, 16) }); leave(() => this.app.openSettings('skin')); } }, 'Skin Customization...'))),
      h('button', { class: 'btn primary', onclick: () => { if (!acc) updateSettings({ playerName: name.value.replace(/[<>~]/g, '').trim().slice(0, 16) }); leave(() => this.title()); } }, 'Save'),
    ));
  }

  shop(): void {
    this.show(buildShop(() => this.title()));
  }

  private supporterBox(): HTMLElement {
    const box = h('div', { class: 'sup-box', style: 'display:none' });
    const COLORS = ['#ffcc33', '#ff5555', '#ff77cc', '#bb77ff', '#5599ff', '#55ffff', '#55ff55', '#ffffff'];
    const fill = async () => {
      const r = await supporterRequest('status');
      clear(box);
      if (!r.ok || (!r.data.enabled && !r.data.active)) { box.style.display = 'none'; return; }
      box.style.display = '';
      const st = r.data;
      box.appendChild(h('div', {}, h('span', { class: 'sup-badge' }), h('b', {}, 'Strata Supporter')));
      if (st.active) {
        box.appendChild(h('div', { class: 'small' }, `Thank you for supporting Strata. Your perks are on${st.until ? ` until ${new Date(st.until).toLocaleDateString()}, renewing automatically` : ''}.`));
        const sw = h('div', { class: 'sup-colors' });
        for (const c of COLORS) sw.appendChild(h('button', { class: st.color === c || (!st.color && c === '#ffcc33') ? 'on' : '', style: `background:${c}`, title: 'Name colour', onclick: async () => { const x = await supporterRequest('color', { color: c }); if (!x.ok) { toast(x.error, 'error'); return; } toast('Name colour saved. It shows the next time you join a world.', 'info'); void fill(); } }));
        box.appendChild(h('div', { class: 'small muted' }, 'Name colour'));
        box.appendChild(sw);
        if (st.canManage) box.appendChild(h('button', { class: 'btn small', onclick: async () => { const x = await supporterRequest('portal'); if (!x.ok) { toast(x.error, 'error'); return; } location.href = x.data.url!; } }, 'Manage or cancel subscription'));
        return;
      }
      box.appendChild(h('div', { class: 'small' }, `Help keep the servers running for ${st.price ?? 'a small monthly fee'}. Perks: one online world hosted free, 10 times the Amethyst Shards from play, a welcome package of 1150 shards, /tpahere @a to call everyone to you, 2 extra homes in every world, a bigger minimap that zooms out further, a gold star by your name, and a name colour you choose.`));
      box.appendChild(h('button', { class: 'btn small primary', onclick: async (e: Event) => {
        (e.target as HTMLButtonElement).disabled = true;
        const x = await supporterRequest('checkout');
        if (!x.ok) { toast(x.error, 'error'); (e.target as HTMLButtonElement).disabled = false; return; }
        location.href = x.data.url!;
      } }, 'Become a Supporter'));
      if (st.canManage) box.appendChild(h('button', { class: 'btn small', onclick: async () => { const x = await supporterRequest('portal'); if (x.ok) location.href = x.data.url!; else toast(x.error, 'error'); } }, 'Billing history'));
    };
    void fill();
    return box;
  }

  changePassword(accName: string): void {
    const cur = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' }) as HTMLInputElement;
    const next = h('input', { class: 'input', type: 'password', autocomplete: 'new-password' }) as HTMLInputElement;
    const err = h('div', { class: 'form-error' });
    this.show(card('Change password', () => this.profile(),
      h('label', { class: 'field' }, h('span', {}, 'Current password'), cur),
      h('label', { class: 'field' }, h('span', {}, 'New password'), next),
      err,
      h('button', { class: 'btn primary', onclick: async () => {
        const r = await accountRequest('password', { name: accName, password: cur.value, next: next.value });
        if (!r.ok) { err.textContent = r.error; return; }
        toast('Password changed.', 'info');
        this.profile();
      } }, 'Change password'),
    ));
  }

  async worlds(): Promise<void> {
    const importInput = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' }) as HTMLInputElement;
    importInput.addEventListener('change', async () => {
      const f = importInput.files?.[0];
      importInput.value = '';
      if (!f) return;
      try { const m = await WorldStorage.importWorld(f); toast(`Imported "${m.name}"`, 'success'); void this.worlds(); } catch (e) { toast((e as Error).message, 'error'); }
    });
    this.app.prewarmWorld?.(null);
    worldListScreen({
      atlas: this.app.atlas(),
      show: (el) => { el.appendChild(importInput); this.show(el); },
      back: () => this.title(),
      list: () => WorldStorage.list(),
      play: (w) => this.app.playLocal(w),
      prewarm: (w) => this.app.prewarmWorld?.(w),
      create: (from) => this.createWorld(false, null, from),
      edit: (w) => { this.app.prewarmWorld?.(null); this.worldActions(w); },
      remove: async (w) => {
        if (!(await confirmDialog('Delete world', `'${w.name}' will be lost forever! (A long time!)`, 'Delete', true))) return false;
        await WorldStorage.remove(w.id);
        return true;
      },
      importWorld: () => importInput.click(),
    });
  }

  private worldActions(w: WorldMeta): void {
    const m = modal(w.name, h('div', { class: 'stack' },
      h('div', { class: 'kv small' }, h('dt', {}, 'Seed'), h('dd', {}, String(w.seed)), h('dt', {}, 'Created'), h('dd', {}, fmtDate(w.createdAt)), h('dt', {}, 'Mode'), h('dd', {}, `${MODE_TITLES[w.mode].title} (${MODE_TITLES[w.mode].sub})`), h('dt', {}, 'Shape'), h('dd', {}, w.earth ? `Terra, 1:${w.earth.scale}, starting at ${w.earth.lat.toFixed(3)}, ${w.earth.lon.toFixed(3)}` : w.realistic ? 'Truescale' : w.continuum ? 'Continuum' : 'Classic'), h('dt', {}, 'Era'), h('dd', {}, ERA_INFO[w.era ?? 'medieval'].name), h('dt', {}, 'Charter'), h('dd', {}, CHARTER_INFO[w.charter ?? 'frontier'].name)),
      h('button', { class: 'btn', onclick: async () => { const n = await promptDialog('Rename world', 'World name', w.name); if (n) { await WorldStorage.rename(w.id, n); m.close(); void this.worlds(); } } }, 'Rename'),
      h('button', { class: 'btn', onclick: async () => { const d = await WorldStorage.duplicate(w.id); if (d) toast(`Created "${d.name}"`, 'success'); m.close(); void this.worlds(); } }, 'Duplicate'),
      h('button', { class: 'btn', onclick: async () => { try { download(await WorldStorage.exportWorld(w.id), `${w.name.replace(/[^a-z0-9]+/gi, '_')}.strata.json`); } catch (e) { toast((e as Error).message, 'error'); } } }, 'Export backup'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog('Delete world', `Delete "${w.name}" forever? This cannot be undone.`, 'Delete', true)) { await WorldStorage.remove(w.id); m.close(); void this.worlds(); } } }, 'Delete'),
    ), [{ label: 'Close', kind: 'ghost' }]);
  }

  createWorld(multi: boolean, preset: ArenaKind | null = null, from?: WorldMeta): void {
    const s = getSettings();
    let arena: ArenaKind | null = preset;
    let mode: GameMode = 'survival';
    let difficulty: Difficulty = s.difficulty;
    let maxPlayers = DEFAULT_MAX_PLAYERS;
    let region = s.region;
    const CLIMATES: [number, string][] = [[0.5, 'Patchwork'], [0.75, 'Compact'], [1, 'Natural'], [1.5, 'Broad'], [2.5, 'Vast'], [4, 'Continental']];
    let climateI = 2;
    let realistic = false;
    let terra = false;
    let continuum = false;
    let terraScale = 10, terraPlace = 0, terraLat = -41.2865, terraLon = 174.7762;
    let studio = false;
    let era: Era = 'medieval';
    let heritage = false;
    let charter: Charter = 'frontier';
    let borderI = 2;
    const BORDERS: [number, string][] = [[5000, '5,000 by 5,000'], [10000, '10,000 by 10,000'], [25000, '25,000 by 25,000 (default)'], [50000, '50,000 by 50,000'], [100000, '100,000 by 100,000'], [0, 'No border']];
    let pvp = true, guestsBuild = true, cheats = false, sharePack = !!this.app.activePackRef(), personalPacks = true;
    const name = h('input', { class: 'input', value: multi ? `${s.playerName || 'Wayfarer'}'s World` : 'New World', maxlength: 32 }) as HTMLInputElement;
    const seed = h('input', { class: 'input', placeholder: 'Leave blank for a random seed', maxlength: 40 }) as HTMLInputElement;
    if (from) { name.value = `Copy of ${from.name}`.slice(0, 32); seed.value = String(from.seed); }
    const err = h('div');
    const modes = h('div', { class: 'mode-cards' });
    const renderModes = () => {
      clear(modes);
      for (const m of ['survival', 'creative'] as GameMode[]) {
        const t = MODE_TITLES[m];
        modes.appendChild(h('button', { class: `mode-card${mode === m ? ' on' : ''}`, onclick: () => { mode = m; if (m === 'creative') cheats = true; renderModes(); } },
          h('b', {}, t.title), h('span', { class: 'badge' }, t.sub),
          h('small', {}, m === 'survival' ? 'Gather, craft and survive the night. Health, hunger and hostile creatures.' : 'Unlimited blocks, flight, instant breaking and the World Shaper.')));
      }
    };
    renderModes();
    const types = h('div', { class: `mode-cards${getSettings().labs ? ' three' : ''}` });
    const modeBlock = h('div');
    const renderTypes = () => {
      clear(types);
      const opts: [ArenaKind | null, string, string, string][] = [
        [null, 'Open World', 'Endless', 'The full seeded world. Explore, build and survive.'],
        ...((getSettings().labs || arena ? ARENA_KINDS : multi ? ['duels'] : []) as ArenaKind[]).filter((k) => multi || k !== 'duels').map((k) => [k, ARENA_INFO[k].name, ARENA_INFO[k].alt, ARENA_INFO[k].desc] as [ArenaKind, string, string, string]),
      ];
      for (const [k, title, sub, desc] of opts) {
        types.appendChild(h('button', { class: `mode-card${arena === k && !studio ? ' on' : ''}`, onclick: () => { arena = k; studio = false; if (k) { mode = 'survival'; pvp = true; } renderTypes(); } },
          h('b', {}, title), h('span', { class: 'badge' }, sub), h('small', {}, desc)));
      }
      if (!multi) types.appendChild(h('button', { class: `mode-card${studio ? ' on' : ''}`, onclick: () => { studio = true; arena = null; mode = 'creative'; if (name.value.match(/World$/)) name.value = 'Drafting Studio'; renderTypes(); } },
        h('b', {}, 'Drafting Studio'), h('span', { class: 'badge' }, 'Blueprints'), h('small', {}, 'A flat, peaceful creative plot for designing builds you can save as blueprints and place in other worlds.')));
      modeBlock.style.display = arena || studio ? 'none' : '';
      if (arena && name.value.match(/World$/)) name.value = ARENA_INFO[arena].name;
    };
    renderTypes();
    const create = h('button', { class: 'btn primary block' }, multi ? 'Create online world' : 'Create and play') as HTMLButtonElement;
    create.addEventListener('click', async () => {
      clear(err);
      const sd = seedFromInput(seed.value);
      if (!multi) {
        const meta = await WorldStorage.create(name.value.trim() || 'New World', sd, studio ? 'creative' : mode, studio ? 'peaceful' : difficulty, arena, arena || studio || terra ? undefined : CLIMATES[climateI][0], studio, realistic && !continuum && !arena && !studio && !terra, terra && !arena && !studio ? terraSpec() : null, { era: arena || studio ? 'medieval' : era, border: borderFor(), charter: arena || studio ? 'frontier' : charter, continuum: continuum && !arena && !studio && !terra, heritage: heritage && !arena && !studio && (era === 'modern' || era === 'industrial') });
        this.app.playLocal(meta);
        return;
      }
      create.disabled = true;
      create.textContent = 'Creating...';
      const id = getIdentity();
      try {
        const res = await fetch(apiURL('/api/rooms'), {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: name.value.trim() || 'Untitled World', seed: sd, mode, difficulty, maxPlayers, ownerId: id.id, ownerSecret: id.secret,
            ownerName: s.playerName || 'Wayfarer', region: region === 'auto' ? undefined : region,
            settings: { pvp: pvp || !!arena, guestsBuild, cheats, personalPacks }, pack: sharePack ? this.app.activePackRef() : null, arena, climate: arena || terra ? undefined : CLIMATES[climateI][0], realistic: realistic && !arena && !terra, ...(terra && !arena ? { earth: terraSpec() } : {}), era: arena ? 'medieval' : era, border: borderFor(), charter: arena ? 'frontier' : charter, ...(continuum && !arena && !terra ? { continuum: true } : {}), ...(heritage && !arena && (era === 'modern' || era === 'industrial') ? { heritage: true } : {}),
          }),
        });
        const j = await res.json() as { code?: string; room?: RoomMeta; error?: string };
        if (!res.ok || !j.code) throw new Error(j.error ?? `Server error ${res.status}`);
        rememberRoom('hosted', { code: j.code, name: j.room?.name ?? name.value, at: Date.now(), owner: true, mode });
        this.roomCreated(j.code, j.room!);
      } catch (e) {
        err.appendChild(h('div', { class: 'error-box' }, `Could not create the world: ${(e as Error).message}. Multiplayer needs an internet connection and a deployed Strata server.`));
        create.disabled = false;
        create.textContent = 'Create online world';
      }
    });
    const climateBlock = h('div', {},
      h('div', { class: 'section-title' }, 'Climate Breadth'),
      slider('Biome size', 0, CLIMATES.length - 1, 1, climateI, (v) => `${CLIMATES[v][1]} (${CLIMATES[v][0]}x)`, (v) => { climateI = v; }),
      h('div', { class: 'small muted' }, 'Biomes follow temperature like Java: deserts and jungles sit in warm belts, snow in cold ones, with temperate land between. Larger settings stretch every climate zone so biomes are bigger and change more gradually.'));
    const PLACES: [string, number, number][] = [
      ['Wellington, New Zealand', -41.2865, 174.7762], ['Auckland, New Zealand', -36.8485, 174.7633], ['Queenstown, New Zealand', -45.0312, 168.6626],
      ['Aoraki / Mount Cook, New Zealand', -43.7340, 170.0960], ['Christchurch, New Zealand', -43.5321, 172.6362], ['Sydney, Australia', -33.8568, 151.2153],
      ['Tokyo, Japan', 35.6762, 139.6503], ['London, England', 51.5072, -0.1276], ['New York, USA', 40.7128, -74.0060], ['Grand Canyon, USA', 36.0544, -112.1401],
      ['Jungfrau, Swiss Alps', 46.5370, 7.9620], ['Everest Base Camp, Nepal', 28.0026, 86.8528], ['Kilauea, Hawaii', 19.4069, -155.2834],
      ['Rio de Janeiro, Brazil', -22.9068, -43.1729], ['Cape Town, South Africa', -33.9249, 18.4241], ['Custom latitude and longitude', NaN, NaN],
    ];
    const SCALES: [number, string][] = [[1, '1:1 (true size)'], [10, '1:10'], [100, '1:100 (whole planet fits)'], [1000, '1:1000 (countries in a few minutes)']];
    const terraSpec = () => ({ scale: terraScale, lat: terraLat, lon: terraLon });
    const borderFor = () => (terra && borderI === 2 ? Math.max(25000, Math.min(BORDER_MAX, Math.ceil(40075016 / terraScale / 1000) * 1000)) : BORDERS[borderI][0]);
    const terraBlock = h('div', {});
    const renderTerra = () => {
      clear(terraBlock);
      if (!terra) return;
      const place = h('select', { class: 'input', onchange: (e: Event) => { terraPlace = Number((e.target as HTMLSelectElement).value); const p = PLACES[terraPlace]; if (Number.isFinite(p[1])) { terraLat = p[1]; terraLon = p[2]; } renderTerra(); } },
        ...PLACES.map(([n], i) => h('option', { value: String(i), ...(i === terraPlace ? { selected: true } : {}) }, n)));
      const scale = h('select', { class: 'input', onchange: (e: Event) => { const v = (e.target as HTMLSelectElement).value; terraScale = v === 'c' ? terraScale : Number(v); renderTerra(); } },
        ...SCALES.map(([v, n]) => h('option', { value: String(v), ...(v === terraScale ? { selected: true } : {}) }, n)),
        h('option', { value: 'c', ...(SCALES.every(([v]) => v !== terraScale) ? { selected: true } : {}) }, 'Custom'));
      const num = (label: string, val: number, min: number, max: number, step: number, set: (v: number) => void) => h('label', { class: 'small' }, label, ' ',
        h('input', { class: 'input', type: 'number', min: String(min), max: String(max), step: String(step), value: String(val), style: 'width:9em', onchange: (e: Event) => { const v = Number((e.target as HTMLInputElement).value); if (Number.isFinite(v)) { set(Math.max(min, Math.min(max, v))); renderTerra(); } } }));
      const km = Math.round(480 * terraScale);
      terraBlock.append(
        h('div', { class: 'section-title' }, 'Terra'),
        h('div', { class: 'row' }, h('span', { class: 'small' }, 'Start at '), place),
        ...(!Number.isFinite(PLACES[terraPlace][1]) ? [h('div', { class: 'row' }, num('Latitude', terraLat, -84, 84, 0.0001, (v) => { terraLat = v; }), num('Longitude', terraLon, -180, 180, 0.0001, (v) => { terraLon = v; }))] : []),
        h('div', { class: 'row' }, h('span', { class: 'small' }, 'Scale '), scale, num('metres per block', terraScale, 1, 2000, 1, (v) => { terraScale = v; })),
        h('div', { class: 'small muted' }, `One block is ${terraScale} m on the ground at your start. ${km >= 40000 ? 'The whole planet fits east to west.' : `East to west the world spans about ${km.toLocaleString()} km around your start, with the Nether and End beyond it; north to south it is open.`} Heights above about 400 blocks are gently squeezed so the tallest mountains fit. Map data downloads as you explore and is saved for next time.`),
      );
    };
    const shapes = h('div', { class: 'mode-cards' });
    const renderShapes = () => {
      clear(shapes);
      for (const [v, title, sub, desc] of [
        ['classic', 'Classic', 'Blocky', 'Familiar block-game proportions: small trees, narrow rivers and biomes a few hundred blocks across.'],
        ['terra', 'Terra', 'Real Earth', 'The real planet: coastlines, mountains, sea floors, lakes and major rivers from public map data, biomes from the real climate, and Truescale trees. Pick where to start and how big it should be.'],
        ['truescale', 'Truescale', 'Realistic', 'One block is one metre. Trees 15 to 70 blocks tall, rivers that gather from streams into wide meandering channels, lakes and waterfalls, oceans down to the sea floor, ranges up to 470 and biomes kilometres across.'],
        ['continuum', 'Continuum', 'Seamless', 'Biomes picked from a climate map the way modern Minecraft does, so every neighbour makes sense: deserts never meet snow, jungles never meet deserts. Jagged peaks with overhangs and arches, rivers through valleys and canyons, snow lines that rise with the heat.'],
      ] as [string, string, string, string][]) {
        const on = v === 'terra' ? terra : v === 'truescale' ? realistic && !terra : v === 'continuum' ? continuum : !realistic && !terra && !continuum;
        shapes.appendChild(h('button', { class: `mode-card${on ? ' on' : ''}`, onclick: () => { terra = v === 'terra'; realistic = v === 'truescale'; continuum = v === 'continuum'; climateBlock.style.display = terra ? 'none' : ''; renderShapes(); renderTerra(); } },
          h('b', {}, title), h('span', { class: 'badge' }, sub), h('small', {}, desc)));
      }
    };
    renderShapes();
    const eras = h('div', { class: 'mode-cards' });
    const renderEras = () => {
      clear(eras);
      for (const v of ERAS.filter((e) => ERA_INFO[e].ready)) {
        const t = ERA_INFO[v];
        eras.appendChild(h('button', { class: `mode-card${era === v ? ' on' : ''}`, onclick: () => { era = v; renderEras(); } }, h('b', {}, t.name), h('span', { class: 'badge' }, t.badge), h('small', {}, t.desc)));
      }
      heritageBtn.style.display = era === 'modern' || era === 'industrial' ? '' : 'none';
      heritageBtn.classList.toggle('on', heritage);
      heritageBtn.querySelector('.badge')!.textContent = heritage ? 'On' : 'Off';
    };
    const heritageBtn = h('button', { class: 'mode-card', onclick: () => { heritage = !heritage; renderEras(); } }, h('b', {}, 'Heritage'), h('span', { class: 'badge' }, 'Off'), h('small', {}, 'Towns grow outward over time: an Early modern old town at the centre, then an Industrial ring, with the newest buildings at the edge.'));
    renderEras();
    const eraBlock = h('div', {}, h('div', { class: 'section-title' }, 'Era'), eras, h('div', { class: 'mode-cards' }, heritageBtn),
      h('div', { class: 'small muted' }, 'Sets what villages and towns are built from. Heritage works with Industrial and Modern towns.'));
    const charters = h('div', { class: 'mode-cards three' });
    const renderCharters = () => {
      clear(charters);
      for (const v of CHARTERS) {
        const t = CHARTER_INFO[v];
        charters.appendChild(h('button', { class: `mode-card charter-${v}${charter === v ? ' on' : ''}`, onclick: () => { charter = v; renderCharters(); } }, h('b', {}, t.name), h('span', { class: 'badge' }, t.badge), h('small', {}, t.desc)));
      }
    };
    renderCharters();
    const charterBlock = h('div', {}, h('div', { class: 'section-title' }, 'Charter'), charters,
      h('div', { class: 'small muted' }, multi ? 'Sets the server rules. Operators can switch later with /charter. Haven forces PvP off; Breach forces it on.' : 'Sets the world rules. Breach worlds load the hacked client so you can practise scripts against creatures.'));
    modeBlock.append(h('div', { class: 'section-title' }, 'Game mode'), modes, charterBlock, h('div', { class: 'section-title' }, 'World shape'), shapes, terraBlock, climateBlock, eraBlock);
    const mpOptions = multi ? [
      slider('Maximum players', 1, MAX_PLAYERS_LIMIT, 1, maxPlayers, (v) => `${v}`, (v) => { maxPlayers = v; }),
      select('Server region', REGIONS as [string, string][], region, (v) => { region = v; }),
      toggle('Player combat (PvP)', pvp, (v) => { pvp = v; }),
      toggle('Guests can build', guestsBuild, (v) => { guestsBuild = v; }),
      toggle('Share my active resource pack', sharePack, (v) => { sharePack = v; }, this.app.activePackRef() ? `Players with "${this.app.activePackRef()!.name}" installed will see it.` : 'No pack is active.'),
      toggle('Allow personal resource packs', personalPacks, (v) => { personalPacks = v; }),
    ] : [];
    this.show(card(multi ? 'Create online world' : 'Create world', () => (multi ? this.multiplayer() : this.worlds()),
      h('label', { class: 'field' }, h('span', {}, 'World name'), name),
      h('div', { class: 'section-title' }, 'World type'), types,
      h('label', { class: 'field' }, h('span', {}, 'Seed'), seed),
      modeBlock,
      h('div', { class: 'section-title' }, 'Difficulty'),
      segmented(DIFFICULTIES.map((d) => [d, d[0].toUpperCase() + d.slice(1)] as [Difficulty, string]), difficulty, (d) => { difficulty = d; }),
      toggle('Allow commands', cheats, (v) => { cheats = v; }, '/time, /weather, /give, /tp and the World Shaper.'),
      select('World border', BORDERS.map(([v, n], i) => [String(i), n]) as [string, string][], String(borderI), (v) => { borderI = Number(v); }),
      h('div', { class: 'small muted' }, 'A square edge centred on 0 0 that nobody can cross. The Nether border is one eighth as wide. In Terra the default grows to fit the whole mapped planet at your scale, and older worlds that are already bigger get a border that fits them. Operators can change it later with /worldborder.'),
      ...mpOptions, err, create,
    ));
  }

  roomCreated(code: string, room: RoomMeta): void {
    const link = `${location.origin}/join/${code}`;
    this.show(card('Your world is ready', () => this.multiplayer(),
      h('p', { class: 'muted', style: 'margin:0' }, `Share this code so friends can join "${room.name}". It stays online even when you close your browser.`),
      h('div', { class: 'room-code' }, code),
      h('div', { class: 'menu-row' },
        h('button', { class: 'btn', onclick: async () => toast((await copyText(code)) ? 'Room code copied' : 'Copy failed', 'success') }, 'Copy code'),
        h('button', { class: 'btn', onclick: async () => toast((await copyText(link)) ? 'Invitation link copied' : 'Copy failed', 'success') }, 'Copy link'),
      ),
      'share' in navigator ? h('button', { class: 'btn teal block', onclick: () => { navigator.share({ title: 'Join my Strata world', text: `Join "${room.name}" in Strata with code ${code}`, url: link }).catch(() => { /* cancelled */ }); } }, 'Share invitation') : null,
      h('button', { class: 'btn primary block', onclick: () => this.app.playRemote(code) }, 'Start playing'),
    ));
  }

  multiplayer(prefill = ''): void {
    if (prefill && isValidRoomCode(prefill)) { void this.joinPreview(prefill); return; }
    if (!navigator.onLine) toast('You appear to be offline. Multiplayer needs an internet connection; single-player still works.', 'error');
    serverListScreen({
      atlas: this.app.atlas(),
      show: (el) => this.show(el),
      back: () => this.title(),
      join: (code, info) => { rememberRoom('recent', { code, name: info.name ?? code, at: Date.now(), owner: false, mode: info.mode }); this.app.playRemote(code); },
      details: (code) => void this.joinPreview(code),
      create: () => this.createWorld(true),
      admin: () => void this.adminConsole(),
      mine: () => this.roomLists(),
      featured: () => fetchFeatured(),
    });
  }

  roomLists(): void {
    const recent = h('div', { class: 'list' });
    const hosted = h('div', { class: 'list' });
    const renderRooms = (box: HTMLElement, kind: 'recent' | 'hosted') => {
      clear(box);
      const rooms = getRooms(kind);
      if (!rooms.length) { box.appendChild(h('div', { class: 'small muted' }, kind === 'recent' ? 'Worlds you join appear here.' : 'Worlds you create appear here.')); return; }
      for (const r of rooms) box.appendChild(this.roomRow(r, kind, () => renderRooms(box, kind)));
    };
    renderRooms(recent, 'recent');
    renderRooms(hosted, 'hosted');
    this.show(card('Your worlds', () => this.multiplayer(), h('div', { class: 'section-title' }, 'Hosted worlds'), hosted, h('div', { class: 'section-title' }, 'Recent worlds'), recent));
  }

  async adminConsole(): Promise<void> {
    const keyIn = h('input', { class: 'input', type: 'password', placeholder: 'ADMIN_KEY', autocomplete: 'off', value: sessionStorage.getItem('strata.adminKey') ?? '' }) as HTMLInputElement;
    const list = h('div', { class: 'stack' });
    const status = h('div', { class: 'small muted' });
    const acc = getAccount();
    let staff = false;
    if (acc) {
      try { const r = await (await fetch(apiURL('/api/staff/me'), { method: 'POST', body: JSON.stringify({ id: acc.id, secret: acc.secret }) })).json() as { role: string | null }; staff = r.role === 'owner' || r.role === 'admin'; } catch { /* offline */ }
    }
    const authHeaders = (): Record<string, string> => (staff && acc && !keyIn.value.trim() ? { 'x-staff-id': acc.id, 'x-staff-secret': acc.secret } : { 'x-admin-key': encodeURIComponent(keyIn.value.trim()) });
    const api = async (path: string, body?: unknown) => {
      const res = await fetch(apiURL(path), { method: body ? 'POST' : 'GET', headers: { ...authHeaders(), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
      const j = await res.json().catch(() => ({})) as Record<string, unknown>;
      if (!res.ok) throw new Error(String(j.error ?? res.status));
      return j;
    };
    type Rep = { code: string; name: string; owner: string; mode: string; difficulty: string; maxPlayers: number; live: boolean; updated: number; voice: boolean; arena: string | null; featured?: boolean; players: { id: string; name: string; x: number; y: number; z: number; op: boolean; mode: string; health: number; dead: boolean; vanished?: boolean }[] };
    const spectate = (code: string, at?: string) => {
      sessionStorage.setItem('strata.spectate', JSON.stringify({ code, key: keyIn.value.trim(), at: at ?? '' }));
      this.app.playRemote(code);
    };
    const act = async (code: string, body: Record<string, unknown>, done: string) => {
      try { const r = await api(`/api/admin/rooms/${code}`, body); toast(r.result ? String(r.result) : done, 'success'); void load(); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
    };
    const banFlow = async (code: string, pid: string, name: string) => {
      const dur = await promptDialog(`Ban ${name}`, 'How long? 30m, 2h, 7d, 2w, 3mo, or perm for permanent', '7d', 12);
      if (dur === null || !dur.trim()) return;
      const reason = await promptDialog(`Ban ${name}`, 'Reason shown to the player (optional)', '', 120);
      if (reason === null) return;
      const perm = /^(perm|permanent|forever|p)$/i.test(dur.trim());
      void act(code, { action: 'ban', pid, duration: dur.trim(), perm, reason }, `${name} was ${perm ? 'permanently banned' : `banned for ${dur.trim()}`}.`);
    };
    const bansFor = async (code: string, name: string) => {
      let data: { bans: { id: string; name: string; until: number | null; by: string; reason: string }[] };
      try { data = (await api(`/api/admin/rooms/${code}`, { action: 'bans' })) as typeof data; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
      const list = h('div', { class: 'stack' });
      const add = h('input', { class: 'input', placeholder: 'Player name who has joined before', maxlength: 24 }) as HTMLInputElement;
      const draw = () => {
        clear(list);
        if (!data.bans.length) list.appendChild(h('div', { class: 'muted small' }, 'Nobody is banned from this world.'));
        for (const b of data.bans) list.appendChild(h('div', { class: 'list-item' },
          h('div', { class: 'meta' }, h('div', { class: 'name' }, b.name), h('div', { class: 'sub' }, `${b.until === null ? 'Permanent' : `Until ${new Date(b.until).toLocaleString()}`}${b.by ? ` · by ${b.by}` : ''}${b.reason ? ` · ${b.reason}` : ''}`)),
          h('div', { class: 'actions' }, h('button', { class: 'btn small', onclick: async () => { try { await api(`/api/admin/rooms/${code}`, { action: 'unban', pid: b.id }); data.bans = data.bans.filter((x) => x !== b); draw(); toast(`${b.name} unbanned.`, 'success'); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); } } }, 'Unban'))));
      };
      draw();
      modal(`Bans in ${name}`, h('div', { class: 'stack' }, list, h('div', { class: 'row', style: 'gap:6px' }, add, h('button', { class: 'btn small danger', onclick: async () => { const n = add.value.trim(); if (n) { await banFlow(code, n, n); try { data = (await api(`/api/admin/rooms/${code}`, { action: 'bans' })) as typeof data; draw(); } catch { /* keep */ } } } }, 'Ban by name'))), [{ label: 'Close', kind: 'primary', onClick: () => {} }]);
    };
    const chunks = async (code: string, name: string) => {
      type CR = { awake: boolean; running: boolean; live: boolean; cached: number; players?: ChunkPlayerStats[]; report: { chunks: number; forced: [number, number][]; pearls: { owner: string; cx: number; cz: number }[]; portals: { cx: number; cz: number; ticks: number }[] } | null };
      let data: CR;
      try { data = (await api(`/api/admin/rooms/${code}`, { action: 'chunks' })) as CR; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
      const body = h('div', { class: 'stack' });
      const send = async (patch: Record<string, unknown>, done: string) => { try { data = (await api(`/api/admin/rooms/${code}`, patch)) as CR; draw(); toast(done, 'success'); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); } };
      type RP = { chunks: number; x: number; z: number; from: string; players: string[]; x0: number; z0: number; x1: number; z1: number; reset?: number; moved?: string[] };
      const who = h('input', { class: 'input', placeholder: 'Player name', title: 'Centres the reset on where this player last stood', maxlength: 24, style: 'flex:2;min-width:180px' }) as HTMLInputElement;
      const xIn = h('input', { class: 'input', placeholder: 'or x', inputmode: 'numeric', style: 'flex:1;min-width:70px' }) as HTMLInputElement;
      const zIn = h('input', { class: 'input', placeholder: 'z', inputmode: 'numeric', style: 'flex:1;min-width:70px' }) as HTMLInputElement;
      const rIn = h('select', { class: 'input', style: 'flex:1;min-width:110px' }, h('option', { value: '0' }, '1 chunk'), h('option', { value: '1' }, '3 x 3 chunks'), h('option', { value: '2' }, '5 x 5 chunks')) as HTMLSelectElement;
      const resetFlow = async () => {
        const num = (el: HTMLInputElement) => (el.value.trim() === '' ? undefined : Number(el.value.trim()));
        const ask = { action: 'resetchunk', name: who.value.trim() || undefined, x: num(xIn), z: num(zIn), r: Number(rIn.value) };
        let p: RP;
        try { p = (await api(`/api/admin/rooms/${code}`, ask)) as RP; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
        const where = p.from ? `around where ${p.from} last stood (${p.x}, ${p.z})` : `around ${p.x}, ${p.z}`;
        const msg = `Reset ${p.chunks} chunk${p.chunks === 1 ? '' : 's'} ${where}: x ${p.x0} to ${p.x1}, z ${p.z0} to ${p.z1}, from bedrock to the sky. Everything built there, every chest and every creature goes back to fresh terrain.${p.players.length ? ` Saved there: ${p.players.join(', ')}. They rejoin at their spawn point instead.` : ''} A backup of these chunks is kept until the next reset or restore.`;
        if (!(await confirmDialog('Reset chunks', msg, 'Reset', true))) return;
        try {
          const d = (await api(`/api/admin/rooms/${code}`, { ...ask, confirm: true })) as RP;
          toast(`Reset ${d.reset ?? 0} chunk${d.reset === 1 ? '' : 's'}.${d.moved?.length ? ` ${d.moved.join(', ')} will rejoin at spawn.` : ''}`, 'success');
        } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
      };
      const backupFlow = async () => {
        try {
          const j = await api(`/api/admin/rooms/${code}`, { action: 'resetbackup' });
          download(new Blob([JSON.stringify(j)], { type: 'application/json' }), `strata-${code}-chunk-backup.json`);
        } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
      };
      const restoreFlow = () => {
        const inp = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' }) as HTMLInputElement;
        inp.onchange = async () => {
          const f = inp.files?.[0];
          inp.remove();
          if (!f) return;
          if (f.size > RESTORE_MAX_BYTES) { toast('That backup file is too large.', 'error'); return; }
          let backup: unknown;
          try { backup = JSON.parse(await f.text()); } catch { toast('That file is not a chunk backup.', 'error'); return; }
          type RS = { chunks: number; at: number; built: number; blockEntities: number; players: string[]; x0: number; z0: number; x1: number; z1: number; restored?: number };
          let p: RS;
          try { p = (await api(`/api/admin/rooms/${code}/restore`, { backup })) as RS; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
          const when = p.at ? new Date(p.at).toLocaleString() : 'an unknown time';
          const msg = `Restore ${p.chunks} chunk${p.chunks === 1 ? '' : 's'} at x ${p.x0} to ${p.x1}, z ${p.z0} to ${p.z1} from the backup made ${when}. Everything there now is replaced: ${p.built} chunk${p.built === 1 ? '' : 's'} with builds and ${p.blockEntities} block${p.blockEntities === 1 ? '' : 's'} with contents (chests, furnaces, signs and the like) come back, and untouched chunks come back as their original terrain. Creatures are not kept in backups.${p.players.length ? ` Saved there now: ${p.players.join(', ')}. Anyone inside a block is lifted to the surface.` : ''} The chunks as they are now are backed up first, so Download last backup can undo this.`;
          if (!(await confirmDialog('Restore chunks', msg, 'Restore', true))) return;
          try {
            const d = (await api(`/api/admin/rooms/${code}/restore`, { backup, confirm: true })) as RS;
            toast(`Restored ${d.restored ?? 0} chunk${d.restored === 1 ? '' : 's'}.`, 'success');
          } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
        };
        document.body.appendChild(inp);
        inp.click();
      };
      const draw = () => {
        clear(body);
        const r = data.report;
        const lines = (title: string, items: string[]) => h('div', {}, h('div', { class: 'small' }, `${title} (${items.length})`), items.length ? h('div', { class: 'small muted' }, items.slice(0, 40).join(' · ') + (items.length > 40 ? ` and ${items.length - 40} more` : '')) : h('div', { class: 'small muted' }, 'None.'));
        body.append(...[
          h('div', { class: 'small muted' }, `${data.live ? 'Running now' : 'Asleep'}. ${data.cached} chunks in memory${r ? `, ${r.chunks} held by tickets` : ''}.`),
          r ? lines('Force loaded', r.forced.map(([x, z]) => `${x}, ${z}`)) : h('div', { class: 'small muted' }, 'The world is asleep, so no tickets are active.'),
          r ? lines('Ender pearls', r.pearls.map((q) => `${q.owner} at ${q.cx}, ${q.cz}`)) : null,
          r ? lines('Portal travel', r.portals.map((q) => `${q.cx}, ${q.cz} for ${Math.ceil(q.ticks / 20)} s`)) : null,
          h('div', {}, h('div', { class: 'small' }, `Chunk loading by player (${data.players?.length ?? 0})`), data.players?.length ? h('div', { class: 'stack' }, ...data.players.map((q) => h('div', { class: 'small muted' }, describeChunkStats(q, Date.now())))) : h('div', { class: 'small muted' }, data.live ? 'Nobody is online.' : 'The world is asleep.')),
          h('div', { class: 'info-box small' }, 'Always running keeps this world ticking with nobody online, so chunk loaders keep working. It costs more to run, so leave it off unless the world needs it.'),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
            h('button', { class: `btn small ${data.awake ? 'gold' : ''}`, onclick: () => void send({ action: 'awake', on: !data.awake }, data.awake ? 'The world will sleep when empty.' : 'The world now keeps running.') }, data.awake ? 'Always running: on' : 'Always running: off'),
            r && r.forced.length ? h('button', { class: 'btn small danger', onclick: async () => { if (await confirmDialog('Clear force loads', `Stop force loading all ${r.forced.length} chunks in ${name}?`, 'Clear', true)) void send({ action: 'chunks', clearForce: true }, 'Force loads cleared.'); } }, 'Clear force loads') : null,
            h('button', { class: 'btn small ghost', onclick: () => void send({ action: 'chunks' }, 'Refreshed.') }, 'Refresh')),
          h('div', { class: 'section-title' }, 'Reset chunks'),
          h('div', { class: 'small muted' }, 'Puts chunks back to fresh terrain without anyone joining. Use it when something built there crashes players who go near it. Restore from backup puts a downloaded backup back.'),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, who, xIn, zIn, rIn),
          h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
            h('button', { class: 'btn small danger', onclick: () => void resetFlow() }, 'Reset chunks'),
            h('button', { class: 'btn small ghost', onclick: () => void backupFlow() }, 'Download last backup'),
            h('button', { class: 'btn small ghost', title: 'Puts chunks back from a backup file made by Reset chunks', onclick: () => restoreFlow() }, 'Restore from backup')),
        ].filter((x) => !!x) as HTMLElement[]);
      };
      draw();
      modal(`Chunks in ${name}`, body, [{ label: 'Close', kind: 'ghost' }]);
    };
    const hosting = async (code: string, name: string) => {
      type HV = { on: boolean; host: (HostView & { comp: boolean; sub: string | null; status: string | null; start: number }) | null };
      let data: HV;
      try { data = (await api(`/api/admin/rooms/${code}`, { action: 'hosting' })) as HV; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
      const body = h('div', { class: 'stack' });
      const send = async (patch: Record<string, unknown>, done: string) => { try { data = (await api(`/api/admin/rooms/${code}`, { action: 'hosting', ...patch })) as HV; draw(); toast(done, 'success'); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); } };
      const draw = () => {
        clear(body);
        const hv = data.host;
        body.append(...[
          h('div', { class: data.on ? 'small muted' : 'info-box' }, data.on ? 'Paid hosting is switched on for this server.' : 'Paid hosting is off (STRIPE_SECRET_KEY or HOSTING_PRICE_ID is missing), so every world stays online for free.'),
          hv ? h('div', {}, hostLine(hv, Date.now())) : h('div', { class: 'muted small' }, 'Game mode worlds never need hosting.'),
          hv ? h('div', { class: 'small muted' }, `Tracked since ${fmtDate(hv.start)} · subscription ${hv.sub ? `${hv.status ?? 'unknown'}` : 'none'}`) : null,
          hv ? h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' },
            h('button', { class: `btn small ${hv.comp ? 'gold' : ''}`, onclick: () => void send({ comp: !hv.comp }, hv.comp ? 'Free hosting removed.' : 'This world is now hosted free.') }, hv.comp ? 'Free hosting: on' : 'Free hosting: off'),
            h('button', { class: 'btn small', onclick: () => void send({ addDays: 30 }, 'Added 30 free days.') }, '+30 days'),
            h('button', { class: 'btn small', onclick: () => void send({ addDays: 7 }, 'Added 7 free days.') }, '+7 days'),
          ) : null,
          h('button', { class: 'btn small', onclick: async (e: Event) => {
            const b = e.currentTarget as HTMLButtonElement; b.disabled = true;
            try {
              const res = await fetch(apiURL(`/api/admin/rooms/${code}/export`), { method: 'POST', headers: authHeaders() });
              if (!res.ok) throw new Error((await res.json().catch(() => ({})) as { error?: string }).error ?? String(res.status));
              download(await res.blob(), `${name.replace(/[^a-z0-9]+/gi, '_') || code}.strata.json`);
            } catch (err) { toast(`Export failed: ${(err as Error).message}`, 'error'); }
            b.disabled = false;
          } }, 'Download world backup'),
        ].filter((x) => !!x) as HTMLElement[]);
      };
      draw();
      modal(`Hosting for ${name}`, body, [{ label: 'Close', kind: 'primary', onClick: () => {} }]);
    };
    const prices = async (code: string, name: string) => {
      let data: { sell: Record<string, number>; shop: Record<string, number>; economy: boolean };
      try { data = (await api(`/api/admin/rooms/${code}`, { action: 'prices' })) as typeof data; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
      const q = h('input', { class: 'input', placeholder: 'Search items or shop entries' }) as HTMLInputElement;
      const box = h('div', { class: 'stack price-list' });
      const sellPatch: Record<string, number> = {}, shopPatch: Record<string, number> = {};
      const draw = () => {
        clear(box);
        const t = q.value.trim().toLowerCase();
        box.appendChild(h('div', { class: 'section-title' }, 'Shop prices (what /shop charges)'));
        for (const c of SHOP) for (const e of c.items) {
          if (t && !e.key.includes(t) && !(getItem(e.id)?.name.toLowerCase().includes(t))) continue;
          const inp = h('input', { class: 'input', value: String(shopPatch[e.key] ?? data.shop[e.key] ?? e.price), inputmode: 'numeric', style: 'width:110px' }) as HTMLInputElement;
          inp.addEventListener('change', () => { const n = Math.floor(Number(inp.value)); if (n > 0) shopPatch[e.key] = n; });
          box.appendChild(h('div', { class: 'player-row' }, h('span', { class: 'nm' }, `${c.name}: ${getItem(e.id)?.name ?? e.key} x${e.count}`), inp));
        }
        box.appendChild(h('div', { class: 'section-title' }, 'Sell prices per item (what /sell pays, 0 = cannot sell)'));
        let n = 0;
        for (const it of ITEM_LIST) {
          if (t && !it.name.toLowerCase().includes(t) && !it.key.includes(t)) continue;
          if (++n > 120) break;
          const inp = h('input', { class: 'input', value: String(sellPatch[it.id] ?? data.sell[it.id] ?? 0), inputmode: 'numeric', style: 'width:110px' }) as HTMLInputElement;
          inp.addEventListener('change', () => { const v = Math.floor(Number(inp.value)); if (v >= 0) sellPatch[it.id] = v; });
          box.appendChild(h('div', { class: 'player-row' }, h('span', { class: 'nm' }, it.name), inp));
        }
      };
      q.addEventListener('input', draw);
      draw();
      modal(`Prices: ${name}`, h('div', { class: 'stack' }, h('div', { class: 'small muted' }, `Economy is ${data.economy ? 'on' : 'off'} in this world. Changes apply to everyone right away.`), q, box), [
        { label: data.economy ? 'Turn economy off' : 'Turn economy on', kind: 'ghost', onClick: () => void act(code, { action: 'economy', on: !data.economy }, data.economy ? 'Economy turned off.' : 'Economy turned on.') },
        { label: 'Close', kind: 'ghost' },
        { label: 'Save prices', kind: 'primary', onClick: async () => {
          const chunks: Record<string, number>[] = [];
          const entries = Object.entries(sellPatch);
          for (let i = 0; i < entries.length; i += 150) chunks.push(Object.fromEntries(entries.slice(i, i + 150)));
          try {
            await api(`/api/admin/rooms/${code}`, { action: 'prices', shop: shopPatch, sell: chunks[0] ?? {} });
            for (const c of chunks.slice(1)) await api(`/api/admin/rooms/${code}`, { action: 'prices', sell: c });
            toast('Prices saved.', 'success');
          } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
        } },
      ], { wide: true });
    };
    const warden = async (code: string, name: string) => {
      type WardRes = { cfg: { on: boolean; level: 'low' | 'normal' | 'high'; kick: number; exemptOps: boolean; alerts: boolean }; log: { t: number; name: string; check: string; vl: number; info: string }[] };
      let data: WardRes;
      try { data = (await api(`/api/admin/rooms/${code}`, { action: 'anticheat' })) as WardRes; } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); return; }
      const cfg = { ...data.cfg };
      const list = h('div', { class: 'stack', style: 'max-height:320px;overflow:auto' });
      const drawLog = (log: WardRes['log']) => {
        clear(list);
        if (!log.length) { list.appendChild(h('div', { class: 'small muted' }, 'No flags recorded since the world last started.')); return; }
        for (const f of log) list.appendChild(h('div', { class: 'list-item' }, h('div', { class: 'meta' }, h('div', { class: 'name' }, f.name, h('span', { class: `badge ${f.vl >= 20 ? 'danger' : f.vl >= 8 ? 'gold' : ''}`, style: 'margin-left:6px' }, `${f.check} · VL ${f.vl}`)), h('div', { class: 'sub' }, `${fmtTime(f.t)} · ${f.info}`))));
      };
      drawLog(data.log);
      const send = async (extra: Record<string, unknown> = {}) => { try { const d = (await api(`/api/admin/rooms/${code}`, { action: 'anticheat', cfg, ...extra })) as WardRes; drawLog(d.log); toast('Anticheat updated.', 'success'); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); } };
      const kickIn = h('input', { class: 'input eco-num', value: String(cfg.kick), inputmode: 'numeric', maxlength: 3 }) as HTMLInputElement;
      kickIn.addEventListener('input', () => { cfg.kick = Math.max(0, Math.min(500, Math.floor(Number(kickIn.value)) || 0)); });
      modal(`Warden anticheat - ${name}`, h('div', { class: 'stack' },
        h('p', { class: 'small muted' }, 'The Warden checks movement (speed, fly, no-fall, walking through blocks), combat (reach, aiming away, auto-clicking, hitting many targets at once) and building (fast break, fast place) on the server. Moves that break the rules are pulled back; points fade over time; reaching the limit removes the player, with longer bars for repeat offenders. Creative players and spectators are never checked.'),
        toggle('Enabled', cfg.on, (v) => { cfg.on = v; }),
        h('div', { class: 'small' }, 'Sensitivity'), segmented([['low', 'Low'], ['normal', 'Normal'], ['high', 'High']], cfg.level, (v) => { cfg.level = v; }),
        h('div', { class: 'row' }, h('span', { class: 'small' }, 'Remove players at'), kickIn, h('span', { class: 'small muted' }, 'points (0 = never)')),
        toggle('Operators are exempt', cfg.exemptOps, (v) => { cfg.exemptOps = v; }),
        toggle('Alert operators in chat', cfg.alerts, (v) => { cfg.alerts = v; }),
        h('div', { class: 'section-title' }, 'Recent flags'), list,
      ), [
        { label: 'Clear log', kind: 'ghost', onClick: () => { void send({ clear: true }); return false; } },
        { label: 'Refresh', kind: 'ghost', onClick: () => { void send(); return false; } },
        { label: 'Save', kind: 'primary', onClick: () => { void send(); } },
      ], { wide: true });
    };
    const row = (r: Rep): HTMLElement => {
      const players = h('div', { class: 'stack', style: 'margin-top:6px' });
      for (const p of r.players) {
        players.appendChild(h('div', { class: 'list-item' },
          h('div', { class: 'meta' }, h('div', { class: 'name' }, p.name, p.op ? h('span', { class: 'badge gold', style: 'margin-left:6px' }, 'Admin') : null, p.vanished ? h('span', { class: 'badge', style: 'margin-left:6px' }, 'Spectating') : null),
            h('div', { class: 'sub' }, `${p.x}, ${p.y}, ${p.z} · ${p.mode} · ${p.dead ? 'dead' : `${p.health} hp`}`)),
          h('div', { class: 'actions' },
            h('button', { class: 'btn small teal', onclick: () => spectate(r.code, p.id) }, 'Watch'),
            h('button', { class: 'btn small danger', onclick: async () => { if (await confirmDialog('Kick player', `Remove ${p.name} from "${r.name}"?`, 'Kick', true)) void act(r.code, { action: 'kick', pid: p.id }, `${p.name} was kicked.`); } }, 'Kick'),
            h('button', { class: 'btn small danger', onclick: () => void banFlow(r.code, p.id, p.name) }, 'Ban'),
          )));
      }
      const msg = h('input', { class: 'input', placeholder: 'Message everyone in this world', maxlength: 200, style: 'width:100%' }) as HTMLInputElement;
      return h('div', { class: 'list-item', style: 'flex-direction:column;align-items:stretch' },
        h('div', { class: 'row', style: 'justify-content:space-between;gap:8px;flex-wrap:wrap' },
          h('div', { class: 'meta' }, h('div', { class: 'name' }, r.name, h('span', { class: `badge ${r.live ? 'teal' : ''}`, style: 'margin-left:6px' }, r.live ? `${r.players.length}/${r.maxPlayers} online` : 'idle')),
            h('div', { class: 'sub' }, `${r.code} · owner ${r.owner} · ${r.mode} · ${r.difficulty}${r.arena ? ` · ${r.arena}` : ''} · last seen ${fmtDate(r.updated)}`)),
          h('div', { class: 'actions' },
            h('button', { class: 'btn small teal', onclick: () => spectate(r.code) }, 'Spectate'),
            h('button', { class: 'btn small', onclick: () => void prices(r.code, r.name) }, 'Prices'),
            h('button', { class: 'btn small', onclick: () => void warden(r.code, r.name) }, 'Anticheat'),
            h('button', { class: 'btn small', onclick: () => void bansFor(r.code, r.name) }, 'Bans'),
            h('button', { class: 'btn small', onclick: () => void hosting(r.code, r.name) }, 'Hosting'),
            h('button', { class: 'btn small', onclick: () => void chunks(r.code, r.name) }, 'Chunks'),
            h('button', { class: 'btn small', onclick: async () => { const n = await promptDialog('Rename world', 'New name', r.name, 32); if (n && n.trim()) void act(r.code, { action: 'rename', name: n.trim() }, 'World renamed.'); } }, 'Rename'),
            h('button', { class: 'btn small', onclick: async () => { const c = await promptDialog('Change join code', `New code (${ROOM_CODE_LENGTH} characters). The old code stops working.`, r.code, ROOM_CODE_LENGTH); if (c && c.trim()) void act(r.code, { action: 'recode', to: c.trim().toUpperCase() }, `Code changed to ${c.trim().toUpperCase()}.`); } }, 'Change code'),
            h('button', { class: `btn small ${r.featured ? 'gold' : ''}`, onclick: async () => {
              if (r.featured) { try { await api('/api/admin/featured', { code: r.code, on: false }); toast('Removed from the front page.', 'success'); void load(); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); } return; }
              const blurb = await promptDialog('Feature on the front page', 'Short description shown to players (optional)', '', 140);
              if (blurb === null) return;
              try { await api('/api/admin/featured', { code: r.code, on: true, blurb }); toast('Featured on the front page.', 'success'); void load(); } catch (e) { toast(`Failed: ${(e as Error).message}`, 'error'); }
            } }, r.featured ? 'Featured' : 'Feature'),
            h('button', { class: 'btn small danger', onclick: async () => { if (await confirmDialog('Delete world', `Permanently delete "${r.name}" (${r.code})? This cannot be undone.`, 'Delete', true)) void act(r.code, { action: 'delete' }, 'World deleted.'); } }, 'Delete'),
          )),
        players,
        h('div', { class: 'row', style: 'gap:6px;margin-top:6px' },
          h('div', { class: 'grow', style: 'flex:1;min-width:0' }, msg),
          h('button', { class: 'btn small', onclick: () => { if (msg.value.trim()) void act(r.code, { action: 'say', text: msg.value.trim() }, 'Message sent.'); msg.value = ''; } }, 'Send')),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap;margin-top:6px' },
          h('button', { class: 'btn small ghost', onclick: () => void act(r.code, { action: 'settings', voice: !r.voice }, r.voice ? 'Voice chat turned off.' : 'Voice chat turned on.') }, r.voice ? 'Voice: on' : 'Voice: off'),
          h('button', { class: 'btn small ghost', onclick: () => void act(r.code, { action: 'settings', maxPlayers: r.maxPlayers >= MAX_PLAYERS_LIMIT ? 10 : Math.min(MAX_PLAYERS_LIMIT, r.maxPlayers + 10) }, 'Player cap changed.') }, `Cap: ${r.maxPlayers}`),
          h('button', { class: 'btn small ghost', onclick: () => void act(r.code, { action: 'rule', cmd: 'showMinimap false' }, 'Minimap hidden.') }, 'Hide minimap'),
          h('button', { class: 'btn small ghost', onclick: () => void act(r.code, { action: 'rule', cmd: 'showCoordinates false' }, 'Coordinates hidden.') }, 'Hide coords'),
          h('button', { class: 'btn small ghost', onclick: () => { void act(r.code, { action: 'rule', cmd: 'showMinimap true' }, 'Minimap allowed.'); void act(r.code, { action: 'rule', cmd: 'showCoordinates true' }, 'Coordinates allowed.'); } }, 'Allow both'),
        ));
    };
    const load = async () => {
      clear(list);
      status.textContent = 'Loading...';
      try {
        const j = await api('/api/admin/rooms') as { rooms: Rep[] };
        sessionStorage.setItem('strata.adminKey', keyIn.value.trim());
        const live = j.rooms.filter((r) => r.live);
        status.textContent = `${j.rooms.length} worlds, ${live.length} active, ${live.reduce((a, r) => a + r.players.length, 0)} players online. Worlds appear here after someone joins them on this version.`;
        for (const r of j.rooms) list.appendChild(row(r));
      } catch (e) { status.textContent = `Could not load: ${(e as Error).message}`; }
    };
    this.show(card('Server admin console', () => this.multiplayer(),
      h('div', { class: 'small muted' }, staff ? `Signed in as server staff (${acc!.name}). No key needed; leave the box empty. Spectating still needs the ADMIN_KEY.` : 'Enter the ADMIN_KEY secret set on your Cloudflare Worker. It is only kept for this browser tab.'),
      h('div', { class: 'row' }, h('div', { class: 'grow' }, keyIn), h('button', { class: 'btn primary', onclick: () => void load() }, 'Open')),
      status, list,
    ));
    if (keyIn.value || staff) void load();
  }

  private roomRow(r: RoomRecord, kind: 'recent' | 'hosted', refresh: () => void): HTMLElement {
    const sub = h('div', { class: 'sub' }, `${r.code} · ${fmtDate(r.at)}`);
    void fetch(apiURL(`/api/rooms/${r.code}`)).then(async (x) => ({ ok: x.ok, info: await x.json() as RoomInfo })).then(({ ok, info }) => {
      sub.textContent = ok && info.exists ? `${r.code} · ${info.players?.length ?? 0}/${info.maxPlayers} online · ${MODE_TITLES[info.mode ?? 'survival'].title}${info.host?.phase === 'locked' ? ' · frozen, renew to unlock' : info.host?.phase === 'active' && !info.host.renewing && kind === 'hosted' ? ` · free hosting until ${new Date(info.host.until).toLocaleDateString()}` : ''}` : ok && info.exists === false ? `${r.code} · no longer exists` : `${r.code} · busy, status unavailable`;
    }).catch(() => { sub.textContent = `${r.code} · status unavailable`; });
    return h('div', { class: 'list-item' },
      h('div', { class: 'meta' }, h('div', { class: 'name' }, r.name, kind === 'hosted' ? h('span', { class: 'badge gold', style: 'margin-left:6px' }, 'Owner') : null), sub),
      h('div', { class: 'actions' },
        h('button', { class: 'btn small primary', onclick: () => void this.joinPreview(r.code) }, 'Join'),
        h('button', { class: 'btn small ghost', onclick: async () => toast((await copyText(r.code)) ? 'Code copied' : 'Copy failed', 'success') }, 'Copy'),
        kind === 'hosted' ? h('button', { class: 'btn small danger', onclick: async () => {
          if (!(await confirmDialog('Delete online world', `Permanently delete "${r.name}" from the server? Everyone will lose access.`, 'Delete', true))) return;
          const id = getIdentity();
          try {
            const res = await fetch(apiURL(`/api/rooms/${r.code}/delete`), { method: 'POST', body: JSON.stringify({ ownerId: id.id, ownerSecret: id.secret }) });
            if (!res.ok) throw new Error((await res.json() as { error?: string }).error ?? 'failed');
            forgetRoom('hosted', r.code); toast('World deleted', 'success'); refresh();
          } catch (e) { toast(`Could not delete: ${(e as Error).message}`, 'error'); }
        } }, 'Delete') : h('button', { class: 'btn small ghost', onclick: () => { forgetRoom(kind, r.code); refresh(); } }, 'Forget'),
      ),
    );
  }

  async joinPreview(code: string): Promise<void> {
    const box = h('div', { class: 'stack' }, h('div', { class: 'muted' }, `Looking up ${code}...`));
    this.show(card(`World ${code}`, () => this.multiplayer(), box));
    let info: RoomInfo;
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      const res = await fetch(apiURL(`/api/rooms/${code}`), { signal: ctl.signal }).finally(() => clearTimeout(timer));
      info = await res.json() as RoomInfo;
      if (!res.ok || info.exists === undefined) {
        clear(box);
        box.append(h('div', { class: 'error-box' }, 'The world is busy right now. Trying again in a few seconds...'), h('button', { class: 'btn', onclick: () => void this.joinPreview(code) }, 'Retry now'));
        setTimeout(() => { if (box.isConnected) void this.joinPreview(code); }, 1500);
        return;
      }
    } catch (e) {
      clear(box);
      const slow = (e as Error).name === 'AbortError';
      box.append(h('div', { class: 'error-box' }, slow ? 'The world is taking a long time to wake up. Trying again...' : 'Connection failed. Check your internet connection and try again.'), h('button', { class: 'btn', onclick: () => void this.joinPreview(code) }, 'Retry'));
      if (slow) setTimeout(() => { if (box.isConnected) void this.joinPreview(code); }, 1000);
      return;
    }
    clear(box);
    if (!info.exists) { box.append(h('div', { class: 'error-box' }, 'No world uses that code. It may have been typed incorrectly, or the owner deleted it.')); return; }
    const full = (info.players?.length ?? 0) >= (info.maxPlayers ?? DEFAULT_MAX_PLAYERS);
    const newerWorld = (info.version ?? 0) > PROTOCOL_VERSION && (info.min ?? Infinity) <= PROTOCOL_VERSION;
    const versionOk = info.version === PROTOCOL_VERSION || newerWorld;
    if (newerWorld) void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {});
    const mine = getRooms('hosted').some((r) => r.code === code);
    if (!versionOk) {
      if ((info.version ?? 0) < PROTOCOL_VERSION) setTimeout(() => { if (box.isConnected) void this.joinPreview(code); }, 2000);
      else {
        try {
          if (!sessionStorage.getItem('strata.vreload')) { sessionStorage.setItem('strata.vreload', '1'); void navigator.serviceWorker?.getRegistration().then((r) => r?.update()).finally(() => location.reload()); }
        } catch { /* storage blocked */ }
      }
    }
    box.append(
      h('div', { class: 'kv' },
        h('dt', {}, 'World'), h('dd', {}, info.name ?? ''),
        h('dt', {}, 'Owner'), h('dd', {}, info.ownerName ?? ''),
        h('dt', {}, 'Mode'), h('dd', {}, `${MODE_TITLES[info.mode ?? 'survival'].title} (${MODE_TITLES[info.mode ?? 'survival'].sub}), ${info.difficulty}`),
        h('dt', {}, 'Charter'), h('dd', {}, `${CHARTER_INFO[info.charter ?? 'frontier'].name} (${CHARTER_INFO[info.charter ?? 'frontier'].badge})`),
        h('dt', {}, 'Players'), h('dd', {}, `${info.players?.length ?? 0} of ${info.maxPlayers} (${Math.max(0, (info.maxPlayers ?? 0) - (info.players?.length ?? 0))} slots free)`),
        info.pack ? h('dt', {}, 'Resource pack') : null, info.pack ? h('dd', {}, info.pack.name) : null,
      ),
      ...[
        info.players?.length ? h('div', { class: 'small muted' }, `Online: ${info.players.map((p) => p.name).join(', ')}`) : null,
        !versionOk ? h('div', { class: 'info-box' }, (info.version ?? 0) < PROTOCOL_VERSION ? 'This world\'s server is finishing an update. Trying again in a few seconds...' : 'A newer version of Strata is out. Updating the game...') : null,
        full && !mine ? h('div', { class: 'error-box' }, 'This world is full right now.') : null,
        info.host ? h('div', { class: info.host.phase === 'locked' ? 'error-box' : info.host.phase === 'active' && !info.host.renewing && info.host.until - Date.now() < 7 * 864e5 ? 'info-box' : 'small muted' }, hostLine(info.host, Date.now()), info.host.phase === 'locked' && !mine ? ' Ask the owner to renew it.' : '') : null,
        mine ? this.hostPanel(code, info) : null,
      ].filter((x): x is HTMLDivElement => !!x),
      h('button', { class: 'btn primary block', disabled: !versionOk || (full && !mine) || info.host?.phase === 'locked', onclick: () => {
        rememberRoom('recent', { code, name: info.name ?? code, at: Date.now(), owner: mine, mode: info.mode });
        this.app.playRemote(code);
      } }, 'Join world'),
    );
  }

  private hostPanel(code: string, info: RoomInfo): HTMLDivElement {
    const v = info.host;
    const id = getIdentity();
    const creds = { code, ownerId: id.id, ownerSecret: id.secret };
    const go = async (path: string, btn: HTMLButtonElement) => {
      btn.disabled = true;
      try {
        const res = await fetch(apiURL(path), { method: 'POST', body: JSON.stringify(creds) });
        const j = await res.json() as { url?: string; error?: string };
        if (!res.ok || !j.url) throw new Error(j.error ?? 'failed');
        location.href = j.url;
      } catch (e) { toast((e as Error).message, 'error'); btn.disabled = false; }
    };
    const renew = v && v.phase !== 'comp' && !v.renewing ? h('button', { class: 'btn small primary', onclick: (e: Event) => void go('/api/hosting/checkout', e.currentTarget as HTMLButtonElement) }, v.phase === 'locked' ? 'Renew and unfreeze ($3/month)' : 'Keep online ($3/month)') as HTMLButtonElement : null;
    const manage = v && (v.renewing || v.paid) ? h('button', { class: 'btn small', onclick: (e: Event) => void go('/api/hosting/portal', e.currentTarget as HTMLButtonElement) }, 'Manage billing') as HTMLButtonElement : null;
    const exp = h('button', { class: 'btn small', onclick: (e: Event) => void this.exportRemote(code, info.name ?? code, e.currentTarget as HTMLButtonElement) }, 'Export to singleplayer') as HTMLButtonElement;
    return h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, renew, manage, exp) as HTMLDivElement;
  }

  private async exportRemote(code: string, name: string, btn: HTMLButtonElement): Promise<void> {
    const id = getIdentity();
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Exporting...';
    try {
      const res = await fetch(apiURL(`/api/rooms/${code}/export`), { method: 'POST', body: JSON.stringify({ ownerId: id.id, ownerSecret: id.secret }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})) as { error?: string }).error ?? `failed (${res.status})`);
      const blob = await res.blob();
      const file = new File([blob], `${name.replace(/[^a-z0-9]+/gi, '_') || 'world'}.strata.json`, { type: 'application/json' });
      const meta = await WorldStorage.importWorld(file);
      toast(`Saved "${meta.name}" to your singleplayer worlds (${(blob.size / 1048576).toFixed(1)} MB).`, 'success', 6000);
      if (await confirmDialog('Exported', `"${meta.name}" is now in Singleplayer on this device. Also download the backup file?`, 'Download')) download(blob, file.name);
    } catch (e) { toast(`Export failed: ${(e as Error).message}`, 'error'); }
    finally { btn.disabled = false; btn.textContent = label; }
  }

  credits(): void {
    this.show(card('Credits', () => this.title(),
      h('p', { style: 'margin:0' }, h('b', {}, 'Strata'), ' is an original voxel sandbox for the browser, built with TypeScript, Three.js and Cloudflare Durable Objects.'),
      h('div', { class: 'section-title' }, 'Art and sound'),
      h('p', { class: 'small', style: 'margin:0' }, 'Every built-in texture, creature, icon, sound effect and music phrase is generated procedurally by the game itself, except the armor trim icon overlays credited below. No other third-party art or audio is bundled.'),
      h('div', { class: 'section-title' }, 'Resource packs'),
      h('p', { class: 'small', style: 'margin:0' }, 'Imported resource packs stay on your device and remain the property of their creators. Use them in line with their licences and, for official Minecraft packs, the Minecraft EULA and usage guidelines.'),
      h('div', { class: 'section-title' }, 'Terra map data'),
      h('p', { class: 'small', style: 'margin:0' }, 'Terra worlds are built from public map data. Elevation and sea floors: Terrain Tiles on AWS by Mapzen, made from 3DEP, SRTM and GMTED2010 courtesy of the U.S. Geological Survey; ETOPO1 by NOAA; EU-DEM produced using Copernicus data; New Zealand: LINZ, Crown copyright, CC BY 3.0 NZ; Australia: Commonwealth of Australia (Geoscience Australia), CC BY 4.0; Austria: offene Daten Österreichs, Digitales Geländemodell (DGM), CC BY 3.0 AT; Canada: contains information licensed under the Open Government Licence – Canada; Norway: Kartverket, CC BY 4.0; Mexico: INEGI, Continental relief; UK: Environment Agency copyright and/or database right, Open Government Licence; ArcticDEM: DEMs created from DigitalGlobe, Inc. imagery and funded under National Science Foundation awards. Climate: Köppen-Geiger maps 1991–2020 by Beck et al. (2023), Scientific Data 10, 724, CC BY 4.0. Rivers and lakes: Natural Earth (public domain). Map data is not for navigation.'),
      h('div', { class: 'section-title' }, 'Open-source libraries'),
      h('p', { class: 'small', style: 'margin:0' }, 'three.js (MIT licence) · fflate (MIT licence) · QuickJS and quickjs-emscripten (MIT licence), used for Breach scripts'),
      h('p', { class: 'small', style: 'margin:0' }, 'Bushy Leaves is our own take on the idea behind Motschen\'s Better Leaves (MIT licence); the leaf edges are drawn from the game\'s own textures.'),
      h('p', { class: 'small', style: 'margin:0' }, 'Armor trim item icons: "Visual: Armor Trims" by Thanos (Thanos1716), CC BY-SA 4.0. Arranged into one sheet, pixels unchanged; the sheet is shared under the same licence. modrinth.com/resourcepack/visual-armor-trims'),
      h('div', { class: 'section-title' }, 'Notice'),
      h('p', { class: 'small muted', style: 'margin:0' }, 'Strata is not an official Minecraft product and is not approved by or associated with Mojang or Microsoft. Minecraft is a trademark of Mojang Synergies AB.'),
    ));
  }
}

type FeaturedWorld = { code: string; name: string; blurb: string; mode: string; online: number; maxPlayers: number };
let featCache: { at: number; p: Promise<FeaturedWorld[]> } | null = null;
function fetchFeatured(): Promise<FeaturedWorld[]> {
  if (featCache && Date.now() - featCache.at < 30000) return featCache.p;
  const p = fetch(apiURL('/api/featured')).then((r) => (r.ok ? r.json() : { worlds: [] })).then((j: { worlds?: FeaturedWorld[] }) => (Array.isArray(j.worlds) ? j.worlds : [])).catch(() => [] as FeaturedWorld[]);
  featCache = { at: Date.now(), p };
  return p;
}
