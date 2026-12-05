import KIT from './kit.js?raw';

export interface ScriptRec { id: string; name: string; code: string; on: boolean; kit?: boolean }
export interface ModCfg { on?: boolean; bind?: string; set?: Record<string, unknown> }
export interface PanelCfg { x: number; y: number; open: boolean }
export interface BreachStore {
  v: 1;
  scripts: ScriptRec[];
  mods: Record<string, ModCfg>;
  gui: { key: string; list: boolean; panels: Record<string, PanelCfg> };
}

export const STORE_KEY = 'strata.breach.v1';
export const KIT_ID = 'kit';
export const KIT_SOURCE = KIT;
export const MAX_SCRIPTS = 40;
export const MAX_CODE = 200_000;

export const TEMPLATES: { name: string; desc: string; code: string }[] = [
  {
    name: 'Empty module',
    desc: 'A blank LiquidBounce-style module to start from.',
    code: `/// api_version=2
const script = registerScript({ name: 'My Script', version: '1.0.0', authors: ['me'] });

script.registerModule({
  name: 'MyModule',
  category: 'Misc',
  description: 'Describe what it does.',
  settings: {
    enabledNote: Setting.boolean({ name: 'Say hello', default: true }),
  },
}, (mod) => {
  mod.on('enable', () => {
    if (mod.settings.enabledNote.get()) Client.displayChatMessage('Hello from MyModule');
  });
  mod.on('playerTick', () => {
    // runs 20 times a second while the module is on
  });
});
`,
  },
  {
    name: 'Jetpack',
    desc: 'Hold jump to fly upwards.',
    code: `/// api_version=2
const script = registerScript({ name: 'Jetpack', version: '1.0.0', authors: ['me'] });

script.registerModule({
  name: 'Jetpack',
  category: 'Movement',
  description: 'Hold jump to rocket upwards.',
  settings: { power: Setting.float({ name: 'Power', default: 0.5, range: [0.1, 1.2] }) },
}, (mod) => {
  mod.on('playerTick', () => {
    const p = mc.player;
    if (p && mc.options.jumpKey.isPressed()) {
      const v = p.getVelocity();
      p.setVelocity(v.x, mod.settings.power.get(), v.z);
      p.setOnGround(true);
    }
  });
});
`,
  },
  {
    name: 'Target HUD',
    desc: 'Shows the closest player on screen.',
    code: `/// api_version=2
const script = registerScript({ name: 'Target HUD', version: '1.0.0', authors: ['me'] });

script.registerModule({ name: 'TargetHUD', category: 'Render', description: 'Shows the nearest player.' }, (mod) => {
  mod.on('overlayRender', () => {
    const p = mc.player;
    if (!p) return;
    const others = mc.level.getPlayers().filter((e) => e !== p).sort((a, b) => p.distanceTo(a) - p.distanceTo(b));
    if (!others.length) return;
    const t = others[0];
    Render.hud(12, 120, t.getName().getString() + '  ' + Math.ceil(t.getHealth()) + ' HP  ' + p.distanceTo(t).toFixed(1) + 'm', '#55ffff');
  });
});
`,
  },
  {
    name: 'Chat command',
    desc: 'Adds a .coords command.',
    code: `/// api_version=2
const script = registerScript({ name: 'Coords', version: '1.0.0', authors: ['me'] });

script.registerCommand({
  name: 'coords',
  aliases: ['xyz'],
  onExecute() {
    const p = mc.player;
    if (p) Client.displayChatMessage('You are at ' + p.getBlockPos().toString());
  },
});
`,
  },
];

export function freshStore(): BreachStore {
  return { v: 1, scripts: [{ id: KIT_ID, name: 'Breach Kit', code: '', on: true, kit: true }], mods: {}, gui: { key: 'ShiftRight', list: true, panels: {} } };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function cleanStore(raw: unknown): BreachStore {
  const out = freshStore();
  if (!isObj(raw)) return out;
  if (Array.isArray(raw.scripts)) {
    const seen = new Set<string>();
    const list: ScriptRec[] = [];
    for (const s of raw.scripts.slice(0, MAX_SCRIPTS)) {
      if (!isObj(s) || typeof s.id !== 'string' || !/^[\w-]{1,40}$/.test(s.id) || seen.has(s.id)) continue;
      seen.add(s.id);
      list.push({ id: s.id, name: String(s.name ?? 'Script').slice(0, 48), code: typeof s.code === 'string' ? s.code.slice(0, MAX_CODE) : '', on: s.on !== false, ...(s.id === KIT_ID ? { kit: true } : {}) });
    }
    if (!list.some((s) => s.id === KIT_ID)) list.unshift(out.scripts[0]);
    out.scripts = list;
  }
  if (isObj(raw.mods)) for (const [k, v] of Object.entries(raw.mods).slice(0, 400)) {
    if (!isObj(v) || !/^[\w .+-]{1,32}$/.test(k)) continue;
    out.mods[k] = { ...(typeof v.on === 'boolean' ? { on: v.on } : {}), ...(typeof v.bind === 'string' && v.bind.length <= 24 ? { bind: v.bind } : {}), ...(isObj(v.set) ? { set: Object.fromEntries(Object.entries(v.set).slice(0, 40)) } : {}) };
  }
  if (isObj(raw.gui)) {
    if (typeof raw.gui.key === 'string' && raw.gui.key.length <= 24) out.gui.key = raw.gui.key;
    out.gui.list = raw.gui.list !== false;
    if (isObj(raw.gui.panels)) for (const [k, v] of Object.entries(raw.gui.panels).slice(0, 12)) if (isObj(v)) out.gui.panels[k] = { x: Number(v.x) || 0, y: Number(v.y) || 0, open: v.open !== false };
  }
  return out;
}

export function codeOf(s: ScriptRec): string { return s.kit && !s.code ? KIT_SOURCE : s.code; }

export function loadStore(storage: Pick<Storage, 'getItem'> | null): BreachStore {
  try { return cleanStore(JSON.parse(storage?.getItem(STORE_KEY) ?? 'null')); } catch { return freshStore(); }
}

export function saveStore(storage: Pick<Storage, 'setItem'> | null, s: BreachStore): void {
  try { storage?.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
}

export function extractCode(text: string): string {
  const fences = [...text.matchAll(/```(?:js|javascript|ts|typescript)?\s*\n([\s\S]*?)```/gi)].map((m) => m[1]);
  if (fences.length) return fences.sort((a, b) => b.length - a.length)[0].trim() + '\n';
  return text.trim() + '\n';
}

export function scriptName(code: string, fallback: string): string {
  const m = /registerScript\s*\(\s*\{[^}]*?name\s*:\s*['"`]([^'"`]{1,48})['"`]/.exec(code);
  return m ? m[1] : fallback;
}

export function newId(): string { return `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`; }
