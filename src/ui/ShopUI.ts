import { h, clear, toast, modal, confirmDialog } from './dom';
import { allowLeave } from '../controls/browserGuard';
import { shopRequest, type ShopState } from '../storage/Settings';
import { COSMETICS, COS_BY_ID, CRATES, KEY_CAP, RARITY_COLOR, priceOf, type Cosmetic, type CosKind, type CapeLook, type TitleLook, type TrailLook, type CrateDef } from '../core/shop';
import { capePreview } from '../rendering/CapeArt';

type Tab = 'caches' | CosKind | 'shards';
const TABS: [Tab, string][] = [['caches', 'Caches'], ['cape', 'Capes'], ['trail', 'Trails'], ['title', 'Titles'], ['shards', 'Get Shards']];
const fmt = (n: number) => n.toLocaleString('en-US');

function until(t: number): string {
  const s = Math.max(0, Math.floor((t - Date.now()) / 1000)), hr = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return hr ? `${hr}h ${m}m` : m ? `${m}m` : `${s % 60}s`;
}

function preview(c: Cosmetic): HTMLElement {
  if (c.kind === 'title') { const l = c.look as TitleLook; return h('div', { class: 'sx-prev title', style: `color:${l.color}` }, `[${l.text}]`); }
  if (c.kind === 'trail') {
    const l = c.look as TrailLook;
    return h('div', { class: 'sx-prev trail' }, ...l.colors.slice(0, 6).map((col, i) => h('span', { style: `background:${col};color:${col};transform:translateY(${Math.round(Math.sin(i * 1.3) * 6 - l.rise * 3)}px)` })));
  }
  const cv = capePreview(c.look as CapeLook, 4);
  cv.className = 'sx-prev cape';
  return cv;
}

function tile(c: Cosmetic, foot: Node | null, onClick?: () => void): HTMLElement {
  return h('div', { class: `sx-tile${onClick ? ' pick' : ''}`, style: `--rar:${RARITY_COLOR[c.rarity]}`, onclick: onClick ?? null, title: c.desc },
    preview(c),
    h('div', { class: 'sx-name' }, c.name),
    h('div', { class: 'sx-rar' }, `${c.rarity[0].toUpperCase()}${c.rarity.slice(1)} ${c.kind}`),
    h('div', { class: 'sx-desc' }, c.desc),
    foot);
}

export function buildShop(onBack: () => void): HTMLElement {
  const body = h('div', { class: 'sx-body' }, h('div', { class: 'sx-note' }, 'Loading the shop...'));
  const wallet = h('div', { class: 'sx-wallet' });
  const tabsEl = h('div', { class: 'sx-tabs', role: 'tablist' });
  let timer = 0;
  const root = h('div', { class: 'sx-screen' },
    h('div', { class: 'sx-top' },
      h('button', { class: 'sx-back', 'aria-label': 'Back', onclick: () => { clearInterval(timer); onBack(); } }, '←'),
      h('div', { class: 'sx-title' }, 'Shard Shop'),
      wallet),
    tabsEl,
    body);
  let st: ShopState | null = null;
  let tab: Tab = 'caches';
  let busy = false;
  const free = () => !!st?.exempt;

  const act = async (op: Parameters<typeof shopRequest>[0], extra: Record<string, unknown>, okMsg?: (d: ShopState) => string) => {
    if (busy) return;
    busy = true;
    const r = await shopRequest(op, extra);
    busy = false;
    if (!r.ok) { toast(r.error, 'error'); return; }
    if (op === 'checkout') { allowLeave(); location.href = r.data.url!; return; }
    st = r.data;
    if (okMsg) toast(okMsg(r.data), 'info');
    draw();
  };

  const btn = (label: string, on: (e: Event) => void, kind = '') => h('button', { class: `sx-btn ${kind}`, onclick: (e: Event) => { e.stopPropagation(); on(e); } }, label);

  const crateBox = (c: CrateDef) => {
    const offer = st!.offers[c.id] ?? [];
    const cost = free() ? 'Free for the owner' : `${fmt(c.shards)} shards${c.keys ? ` or ${c.keys} keys` : ''}`;
    const choose = (id: string) => {
      const it = COS_BY_ID.get(id)!;
      const buttons: { label: string; kind?: 'primary' | 'ghost' | 'danger'; onClick: () => void }[] = [{ label: 'Cancel', kind: 'ghost', onClick: () => {} }];
      if (free()) buttons.push({ label: 'Take it', kind: 'primary', onClick: () => void act('crate', { crate: c.id, item: id, pay: 'shards' }, () => `${it.name} is yours.`) });
      else {
        if (c.keys) buttons.push({ label: `Use ${c.keys} keys`, kind: 'primary', onClick: () => void act('crate', { crate: c.id, item: id, pay: 'keys' }, () => `${it.name} is yours.`) });
        buttons.push({ label: `Pay ${fmt(c.shards)} shards`, kind: 'primary', onClick: () => void act('crate', { crate: c.id, item: id, pay: 'shards' }, () => `${it.name} is yours.`) });
      }
      modal(`Take ${it.name}?`, h('div', { class: 'stack' }, tile(it, null), h('p', { class: 'small' }, `Open ${c.name} and keep ${it.name}. The other two go back, and a new set appears.`)), buttons);
    };
    return h('section', { class: 'sx-crate' },
      h('div', { class: 'sx-crate-head' }, h('div', {}, h('div', { class: 'sx-h2' }, c.name), h('div', { class: 'sx-note' }, c.desc)), h('div', { class: 'sx-cost' }, cost)),
      offer.length
        ? h('div', { class: 'sx-grid three' }, ...offer.map((id) => tile(COS_BY_ID.get(id)!, h('div', { class: 'sx-foot' }, 'Choose'), () => choose(id))))
        : h('div', { class: 'sx-note' }, 'You own everything this cache can hold.'));
  };

  const caches = () => h('div', { class: 'sx-stack' },
    h('div', { class: 'sx-banner' },
      h('div', {}, h('b', {}, "Today's picks"), h('span', { class: 'sx-note' }, ' Every cache shows three random cosmetics. They change every day, and a fresh set appears after you open one.')),
      h('div', { class: 'sx-refresh' }, 'New picks in ', h('b', { class: 'sx-count' }, st!.refreshAt ? until(st!.refreshAt) : '--'))),
    ...CRATES.map(crateBox));

  const wardrobe = (kind: CosKind) => {
    const owned = new Set(st!.owned);
    return h('div', { class: 'sx-grid' }, ...COSMETICS.filter((c) => c.kind === kind).map((c) => {
      const worn = st!.equipped[c.kind] === c.id;
      const foot = owned.has(c.id)
        ? btn(worn ? 'Take off' : 'Equip', () => void act('equip', { kind: c.kind, item: worn ? '' : c.id }, () => (worn ? `${c.name} taken off.` : `${c.name} equipped. It shows the next time you join a world.`)), worn ? '' : 'go')
        : btn(free() ? 'Claim free' : `${fmt(priceOf(c))} shards`, async () => {
          if (!free() && st!.shards < priceOf(c)) { toast(`You need ${fmt(priceOf(c) - st!.shards)} more shards.`, 'error'); return; }
          if (free() || await confirmDialog(`Buy ${c.name}?`, `${c.name} costs ${fmt(priceOf(c))} shards. You have ${fmt(st!.shards)}.`, 'Buy')) void act('buy', { item: c.id }, () => `${c.name} is yours.`);
        }, 'buy');
      return tile(c, foot);
    }));
  };

  const shards = () => h('div', { class: 'sx-stack' },
    free() ? h('div', { class: 'sx-banner' }, h('b', {}, 'Owner account: everything is free for you.')) : null,
    h('div', { class: 'sx-packs' }, ...(st!.packs ?? []).map((p) => h('button', { class: 'sx-pack', disabled: free() ? 'true' : null, onclick: () => void act('checkout', { pack: p.i }) }, h('span', { class: 'shard-ico big' }), h('b', {}, `${fmt(p.shards)} shards`), h('span', {}, p.label)))),
    h('div', { class: 'sx-note' }, 'Shards buy cosmetics here: titles, trails and capes. On the official SMP you also earn a shard every 10 minutes you play, and can spend them on Special items with /special. Payments go through Stripe, and shards arrive as soon as the payment is confirmed.'),
    h('div', { class: 'sx-daily' },
      h('div', {}, h('span', { class: 'key-ico' }), h('b', {}, `${st!.keys} / ${KEY_CAP}`), ' cache keys. Claim one free key a day.'),
      btn(st!.canClaim ? 'Claim daily key' : 'Next key tomorrow', () => { if (st!.canClaim) void act('daily', {}, () => 'Daily key claimed.'); }, st!.canClaim ? 'go' : 'off')));

  const draw = () => {
    if (!st) return;
    clear(wallet);
    wallet.append(
      h('div', { class: 'sx-chip' }, h('span', { class: 'shard-ico' }), h('b', {}, free() ? 'Unlimited' : fmt(st.shards)), h('span', { class: 'sx-dim' }, 'shards')),
      h('div', { class: 'sx-chip' }, h('span', { class: 'key-ico' }), h('b', {}, `${st.keys} / ${KEY_CAP}`), h('span', { class: 'sx-dim' }, 'keys')));
    clear(tabsEl);
    for (const [k, label] of TABS) tabsEl.appendChild(h('button', { class: `sx-tab${k === tab ? ' on' : ''}`, role: 'tab', onclick: () => { tab = k; draw(); body.scrollTop = 0; } }, label));
    clear(body);
    body.appendChild(tab === 'caches' ? caches() : tab === 'shards' ? shards() : wardrobe(tab));
  };

  timer = window.setInterval(() => {
    if (!root.isConnected) { clearInterval(timer); return; }
    const el = body.querySelector('.sx-count');
    if (st?.refreshAt && el) {
      if (Date.now() >= st.refreshAt) void shopRequest('state').then((r) => { if (r.ok) { st = r.data; draw(); } });
      else el.textContent = until(st.refreshAt);
    }
  }, 1000);

  void (async () => {
    const r = await shopRequest('state');
    if (!r.ok) { clear(body); body.appendChild(h('div', { class: 'form-error' }, r.error)); return; }
    st = r.data;
    draw();
  })();
  return root;
}
