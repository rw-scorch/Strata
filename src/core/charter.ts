export type Charter = 'frontier' | 'haven' | 'breach';

export const CHARTERS: Charter[] = ['frontier', 'haven', 'breach'];

export interface CharterInfo { name: string; badge: string; desc: string }

export const CHARTER_INFO: Record<Charter, CharterInfo> = {
  frontier: {
    name: 'Frontier', badge: 'Standard',
    desc: 'The usual rules. PvP follows the world setting and the Warden anticheat keeps play fair.',
  },
  haven: {
    name: 'Haven', badge: 'Protected',
    desc: 'No griefing, killing or stealing. Players cannot hurt each other, land claims stop others building, breaking or opening containers, and explosions and fire leave claims alone.',
  },
  breach: {
    name: 'Breach', badge: 'Anarchy',
    desc: 'Full anarchy. Every player gets a hacked client: a ClickGUI with modules and a script console that runs LiquidBounce-style JavaScript. Build your own hacks and fight.',
  },
};

export function validCharter(v: unknown): Charter {
  return v === 'haven' || v === 'breach' ? v : 'frontier';
}

export const CLAIM_LIMIT_DEFAULT = 64;
export const BREACH_HIT_BONUS = 3;
export const BREACH_BLOCK_BONUS = 1.5;
export const BREACH_SPEED_CAP = 30;
export const BREACH_RISE_CAP = 24;
export const BREACH_CPS_CAP = 20;
export const BREACH_PLACE_CAP = 20;
