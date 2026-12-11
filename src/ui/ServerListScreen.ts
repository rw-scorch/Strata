import { h, clear } from './dom';
import { mcButton, mcInput, mcText, mcCycle, menuScale, showTip } from './mc/Widgets';
import { guiURL, tooltip } from './mc/Gui';
import type { TextureAtlas } from '../resources/TextureAtlas';
import type { RoomInfo } from '../core/protocol';
import { PROTOCOL_VERSION, DEFAULT_MAX_PLAYERS } from '../core/constants';
import { parseServerAddress, pingBars, loadServers, saveServers, seedServers, statusLine, ADDRESS_ERRORS, ServerEntry, PackPref, MAX_SERVERS } from './serverList';
import { getRooms } from '../storage/Settings';
import { apiURL } from '../multiplayer/RemoteSession';

export interface ServerListHost {
  atlas: TextureAtlas | null;
  show(el: HTMLElement): void;
  back(): void;
  join(code: string, info: RoomInfo): void;
  details(code: string): void;
  create(): void;
  admin(): void;
  mine(): void;
  featured(): Promise<{ code: string; name: string; blurb?: string; online: number }[]>;
}

type Status = { state: 'pinging' } | { state: 'bad'; why: string } | { state: 'ok'; info: RoomInfo; ms: number };

const sprite = (atlas: TextureAtlas | null, key: string) => (atlas ? `url(${guiURL(atlas, key)})` : 'none');

export function serverListScreen(host: ServerListHost): void {
  menuScale();
  const atlas = host.atlas;
  let list = loadServers(localStorage);
  if (!list) { list = seedServers(getRooms('hosted'), getRooms('recent')); saveServers(localStorage, list); }
  const servers = list;
  const status = new Map<string, Status>();
  let selected = -1, featuredSel: string | null = null;
  const timers: number[] = [];
  const rows = h('div', { class: 'srv-list' });
  const featuredBox = h('div', { class: 'srv-list' });
  const featHead = h('div', { class: 'mct center srv-sep', style: 'display:none' }, 'Featured worlds');

  const ping = (address: string, force = false) => {
    if (!force && status.has(address)) return;
    const parsed = parseServerAddress(address, location.origin);
    if ('error' in parsed) { status.set(address, { state: 'bad', why: ADDRESS_ERRORS[parsed.error] }); return; }
    status.set(address, { state: 'pinging' });
    const t0 = performance.now();
    const ctl = new AbortController();
    const kill = window.setTimeout(() => ctl.abort(), 12000);
    fetch(apiURL(`/api/rooms/${parsed.code}`), { signal: ctl.signal })
      .then(async (r) => { const info = await r.json() as RoomInfo; status.set(address, info.exists ? { state: 'ok', info, ms: performance.now() - t0 } : { state: 'bad', why: 'No world uses that code. It may have been typed wrong, or the owner deleted it.' }); })
      .catch(() => status.set(address, { state: 'bad', why: 'The server did not answer. Check your connection and press Refresh.' }))
      .finally(() => { clearTimeout(kill); if (rows.isConnected) draw(); });
  };

  const entry = (name: string, address: string, idx: number, on: boolean, select: () => void, join: () => void, extra?: string) => {
    const st = status.get(address) ?? { state: 'pinging' as const };
    const icon = h('div', { class: 'srv-icon', style: `background-image:${sprite(atlas, 'gx:misc/unknown_server')}` });
    const hover = h('div', { class: 'srv-hover' });
    icon.appendChild(hover);
    const count = h('span', { class: 'mct srv-count' });
    const bars = h('span', { class: 'srv-ping' });
    let motd = extra ?? '', color = '#a8a8a8';
    if (st.state === 'pinging') { motd = 'Pinging...'; count.textContent = ''; }
    else if (st.state === 'bad') { motd = "Can't connect to server"; color = '#ff5555'; bars.style.backgroundImage = sprite(atlas, 'gs:server_list/unreachable'); }
    else {
      const i = st.info, newer = (i.min ?? 0) > PROTOCOL_VERSION, older = (i.version ?? PROTOCOL_VERSION) < PROTOCOL_VERSION;
      motd = extra ?? statusLine(i);
      count.textContent = `${i.players?.length ?? 0}/${i.maxPlayers ?? DEFAULT_MAX_PLAYERS}`;
      if (newer || older) { motd = newer ? 'Client out of date! Updating...' : 'Server is updating...'; color = '#ff5555'; bars.style.backgroundImage = sprite(atlas, 'gs:server_list/incompatible'); }
      else bars.style.backgroundImage = sprite(atlas, `gs:server_list/ping_${pingBars(st.ms)}`);
      if (i.players?.length) count.addEventListener('pointerenter', (e) => showTip(i.players!.map((p) => p.name).join(' '), e.clientX, e.clientY));
      count.addEventListener('pointerleave', () => tooltip().hide());
    }
    const why = st.state === 'bad' ? st.why : st.state === 'ok' ? `${Math.round(st.ms)} ms` : '';
    bars.addEventListener('pointerenter', (e) => { if (why) showTip(why, e.clientX, e.clientY); });
    bars.addEventListener('pointerleave', () => tooltip().hide());
    const el = h('div', { class: `srv-entry${on ? ' selected' : ''}` },
      icon,
      h('div', { class: 'srv-text' }, h('div', { class: 'mct srv-name' }, name), h('div', { class: 'mct srv-motd', style: `color:${color}` }, motd)),
      h('div', { class: 'srv-status' }, count, bars));
    icon.addEventListener('pointermove', (e) => {
      const r = icon.getBoundingClientRect(), right = e.clientX - r.left > r.width / 2, top = e.clientY - r.top < r.height / 2;
      const k = right && idx >= 0 ? (top && idx > 0 ? 'move_up' : !top && idx < servers.length - 1 ? 'move_down' : 'join') : 'join';
      hover.style.backgroundImage = sprite(atlas, `gs:server_list/${k}_highlighted`);
      hover.dataset.k = k;
    });
    icon.addEventListener('pointerleave', () => { hover.style.backgroundImage = ''; });
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      const k = hover.dataset.k ?? 'join';
      if (k === 'move_up' || k === 'move_down') { const j = idx + (k === 'move_up' ? -1 : 1); [servers[idx], servers[j]] = [servers[j], servers[idx]]; selected = j; saveServers(localStorage, servers); draw(); return; }
      select(); join();
    });
    el.addEventListener('click', () => { select(); draw(); });
    el.addEventListener('dblclick', () => { select(); join(); });
    return el;
  };

  const joinBtn = mcButton('Join Server', () => joinSelected(), 100);
  const editBtn = mcButton('Edit', () => { if (selected >= 0) editScreen(selected); }, 74);
  const delBtn = mcButton('Delete', () => { if (selected >= 0) deleteScreen(selected); }, 74);

  const tryJoin = (address: string) => {
    const parsed = parseServerAddress(address, location.origin);
    if ('error' in parsed) { status.set(address, { state: 'bad', why: ADDRESS_ERRORS[parsed.error] }); draw(); return; }
    const st = status.get(address);
    if (st?.state === 'ok') {
      const i = st.info, full = (i.players?.length ?? 0) >= (i.maxPlayers ?? DEFAULT_MAX_PLAYERS);
      const ok = i.version === PROTOCOL_VERSION && !full && i.host?.phase !== 'locked' && !getRooms('hosted').some((r) => r.code === parsed.code);
      if (ok) { stop(); host.join(parsed.code, i); return; }
    }
    stop(); host.details(parsed.code);
  };
  const joinSelected = () => {
    if (featuredSel) { tryJoin(featuredSel); return; }
    if (selected >= 0 && servers[selected]) tryJoin(servers[selected].address);
  };

  function draw(): void {
    clear(rows);
    servers.forEach((s, i) => { ping(s.address); rows.appendChild(entry(s.name, s.address, i, i === selected && !featuredSel, () => { selected = i; featuredSel = null; }, () => tryJoin(s.address))); });
    if (!servers.length) rows.appendChild(mcText('Add a world with Add Server, or join one by its code with Direct Connection.', { center: true, small: true, color: '#a8a8a8' }));
    const has = selected >= 0 && selected < servers.length && !featuredSel;
    joinBtn.disabled = !has && !featuredSel; editBtn.disabled = !has; delBtn.disabled = !has;
    clear(featuredBox);
    for (const w of featured) featuredBox.appendChild(entry(w.name, w.code, -1, featuredSel === w.code, () => { featuredSel = w.code; selected = -1; }, () => tryJoin(w.code), w.blurb || undefined));
  }

  let featured: { code: string; name: string; blurb?: string }[] = [];
  void host.featured().then((ws) => {
    if (!ws.length || !rows.isConnected) return;
    featured = ws;
    featHead.style.display = '';
    for (const w of ws) ping(w.code, true);
    draw();
  });

  let frame = 0;
  timers.push(window.setInterval(() => {
    frame = (frame + 1) % 8;
    const n = 1 + (frame < 5 ? frame : 8 - frame);
    for (const el of [...rows.querySelectorAll<HTMLElement>('.srv-entry'), ...featuredBox.querySelectorAll<HTMLElement>('.srv-entry')]) {
      const bars = el.querySelector<HTMLElement>('.srv-ping');
      if (bars && !bars.style.backgroundImage) bars.dataset.p = '1';
      if (bars?.dataset.p) bars.style.backgroundImage = sprite(atlas, `gs:server_list/pinging_${n}`);
    }
  }, 100));
  const stop = () => { for (const t of timers) clearInterval(t); timers.length = 0; tooltip().hide(); };

  const screen = (title: string, body: HTMLElement[], foot: HTMLElement[]) => {
    const el = h('div', { class: 'screen mc-menu srv-screen', style: 'z-index:35' },
      h('div', { class: 'mc-head' }, h('div', { class: 'mct center title' }, title)),
      h('div', { class: 'mc-list' }, h('div', { class: 'mc-list-inner' }, ...body)),
      h('div', { class: 'mc-foot srv-foot' }, ...foot));
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); main(); } });
    return el;
  };

  function main(): void {
    draw();
    const el = screen('Play Multiplayer', [rows, featHead, featuredBox], [
      h('div', { class: 'mc-row2' }, joinBtn, mcButton('Direct Connection', () => directScreen(), 100), mcButton('Add Server', () => editScreen(-1), 100, { disabled: servers.length >= MAX_SERVERS })),
      h('div', { class: 'mc-row2' }, editBtn, delBtn, mcButton('Refresh', () => { status.clear(); draw(); }, 74), mcButton('Back', () => { stop(); host.back(); }, 74)),
      h('div', { class: 'mc-row2 srv-extra' }, mcButton('Create World', () => { stop(); host.create(); }, 100), mcButton('My Worlds', () => { stop(); host.mine(); }, 100, { tip: 'Worlds you host or joined before: copy codes, forget them, or delete a world you own.' }), mcButton('Admin Console', () => { stop(); host.admin(); }, 100)),
    ]);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinSelected(); });
    host.show(el);
  }

  function editScreen(i: number): void {
    const cur: ServerEntry = i >= 0 ? { ...servers[i] } : { name: 'Strata World', address: '' };
    let pack: PackPref = cur.pack ?? 'enabled';
    const done = mcButton('Done', () => {
      const next: ServerEntry = { name: nameIn.value.trim() || 'Strata World', address: addrIn.value.trim(), ...(pack === 'disabled' ? { pack } : {}) };
      if (i >= 0) { servers[i] = next; status.delete(cur.address); } else { servers.push(next); selected = servers.length - 1; }
      saveServers(localStorage, servers);
      main();
    }, 150, { disabled: !cur.address });
    const nameIn = mcInput(cur.name, 'Strata World', () => {}, 200, 32);
    const addrIn = mcInput(cur.address, 'Room code or join link', (v) => { done.disabled = !v.trim(); }, 200, 200);
    addrIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !done.disabled) done.click(); });
    host.show(screen('Edit Server Info', [
      mcText('Server Name', { color: '#a0a0a0' }), nameIn,
      mcText('Server Address', { color: '#a0a0a0' }), addrIn,
      mcCycle('Server Resource Packs', [['enabled', 'Enabled'], ['disabled', 'Disabled']], pack, (v) => { pack = v; }, { w: 200, tip: 'Enabled uses the resource pack a world shares when you have it installed. Disabled keeps your own packs.' }),
    ], [h('div', { class: 'mc-row2' }, done, mcButton('Cancel', () => main(), 150))]));
    setTimeout(() => (i >= 0 ? nameIn : addrIn).focus(), 0);
  }

  function directScreen(): void {
    let last = '';
    try { last = localStorage.getItem('strata.lastDirect') ?? ''; } catch { /* blocked */ }
    const err = mcText('', { color: '#ff5555', small: true, center: true });
    const go = mcButton('Join Server', () => {
      const a = addrIn.value.trim();
      const p = parseServerAddress(a, location.origin);
      if ('error' in p) { err.textContent = ADDRESS_ERRORS[p.error]; return; }
      try { localStorage.setItem('strata.lastDirect', a); } catch { /* blocked */ }
      stop(); host.details(p.code);
    }, 150, { disabled: !last });
    const addrIn = mcInput(last, 'Room code or join link', (v) => { go.disabled = !v.trim(); err.textContent = ''; }, 200, 200);
    addrIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !go.disabled) go.click(); });
    host.show(screen('Direct Connection', [mcText('Server Address', { color: '#a0a0a0' }), addrIn, err], [h('div', { class: 'mc-row2' }, go, mcButton('Cancel', () => main(), 150))]));
    setTimeout(() => addrIn.focus(), 0);
  }

  function deleteScreen(i: number): void {
    const s = servers[i];
    host.show(screen('Are you sure you want to remove this server?', [mcText(`'${s.name}' will be lost forever! (A long time!)`, { center: true })], [
      h('div', { class: 'mc-row2' }, mcButton('Delete', () => { servers.splice(i, 1); selected = -1; saveServers(localStorage, servers); main(); }, 150), mcButton('Cancel', () => main(), 150)),
    ]));
  }

  main();
}
