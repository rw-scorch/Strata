export type Voice = 'bell' | 'pluck' | 'reed' | 'glass' | 'pad' | 'square';

export interface Disc {
  key: string;
  tex: string;
  title: string;
  blurb: string;
  bpm: number;
  root: number;
  minor: boolean;
  lead: Voice;
  chords: number[];
  motif: (number | null)[];
  answer: (number | null)[];
  bridge: (number | null)[];
}

export const DISCS: Disc[] = [
  { key: 'lanternfall', tex: '13', title: 'Lanternfall', blurb: 'A slow waltz for the walk home after dark.', bpm: 84, root: 57, minor: true, lead: 'bell',
    chords: [0, 5, 3, 4], motif: [4, null, 2, 1, 2, null, 0, null, 4, 5, 4, 2, 1, null, null, null], answer: [2, null, 3, 4, 5, null, 4, 2, 1, null, 0, -1, 0, null, null, null], bridge: [7, null, 6, 5, 4, null, 5, 6, 7, 6, 5, 4, 2, null, null, null] },
  { key: 'mirelight', tex: 'cat', title: 'Mirelight', blurb: 'Lights bobbing over the swamp, never quite where you left them.', bpm: 100, root: 55, minor: true, lead: 'glass',
    chords: [0, 3, 4, 3], motif: [0, 2, 4, 2, 7, null, 6, 4, 2, null, 4, null, 3, 2, 1, null], answer: [0, 2, 4, 6, 7, 9, 7, 6, 4, null, 2, null, 1, null, 0, null], bridge: [4, 4, null, 5, 6, null, 4, null, 2, 2, null, 3, 4, null, null, null] },
  { key: 'cinder_road', tex: 'blocks', title: 'Cinder Road', blurb: 'A brisk tune for long days on the trail.', bpm: 132, root: 60, minor: false, lead: 'square',
    chords: [0, 4, 5, 3], motif: [0, 0, 4, null, 4, 5, 4, 2, 0, null, 2, 4, 2, null, null, null], answer: [5, 5, 4, null, 2, 4, 2, 0, 1, null, 2, 1, 0, null, null, null], bridge: [7, null, 7, 6, 5, null, 4, 5, 6, null, 4, null, 2, 1, 2, null] },
  { key: 'hollow_tide', tex: 'chirp', title: 'Hollow Tide', blurb: 'The sea heard from inside a cave.', bpm: 72, root: 50, minor: true, lead: 'pad',
    chords: [0, 6, 5, 4], motif: [0, null, null, 2, 3, null, 2, null, 0, null, null, -1, 0, null, null, null], answer: [3, null, null, 4, 5, null, 4, 3, 2, null, null, 1, 0, null, null, null], bridge: [5, null, 4, null, 3, null, 4, null, 5, null, 7, null, 6, null, null, null] },
  { key: 'frostglass', tex: 'far', title: 'Frostglass', blurb: 'Snow falling on a still lake.', bpm: 90, root: 64, minor: false, lead: 'glass',
    chords: [0, 3, 0, 4], motif: [4, 2, 0, 2, 4, null, 4, null, 3, 1, -1, 1, 3, null, null, null], answer: [4, 5, 7, 5, 4, 2, 0, null, 1, 2, 3, 2, 0, null, null, null], bridge: [7, null, 8, 7, 5, null, 4, null, 5, 4, 2, null, 1, null, null, null] },
  { key: 'starling', tex: 'mall', title: 'Starling', blurb: 'A bright little melody that refuses to sit still.', bpm: 120, root: 67, minor: false, lead: 'pluck',
    chords: [0, 5, 3, 4], motif: [0, 2, 4, 7, 4, 2, 4, null, 5, 4, 2, 0, 2, null, null, null], answer: [0, 2, 4, 7, 9, 7, 4, 2, 3, 2, 1, -1, 0, null, null, null], bridge: [4, 4, 5, 4, 2, null, 0, null, 1, 1, 2, 1, -1, null, null, null] },
  { key: 'deepwood_waltz', tex: 'mellohi', title: 'Deepwood Waltz', blurb: 'Old trees swaying in time.', bpm: 96, root: 52, minor: true, lead: 'reed',
    chords: [0, 3, 6, 4], motif: [0, null, 2, 4, null, 2, 3, null, 1, -1, null, 1, 0, null, null, null], answer: [4, null, 5, 6, null, 5, 4, null, 2, 1, null, 2, 0, null, null, null], bridge: [7, null, 6, 4, null, 6, 5, null, 3, 1, null, 3, 2, null, null, null] },
  { key: 'night_shift', tex: 'stal', title: 'Night Shift', blurb: 'Pacing the walls while the monsters wait outside.', bpm: 110, root: 48, minor: true, lead: 'square',
    chords: [0, 0, 5, 6], motif: [0, null, 0, 3, null, 2, 0, null, -2, null, 0, null, null, null, null, null], answer: [3, null, 3, 5, null, 4, 3, null, 2, null, 0, null, null, null, null, null], bridge: [7, 6, 5, 3, 5, null, 7, null, 6, 5, 3, 2, 0, null, null, null] },
  { key: 'flurry', tex: 'flurry', title: 'Snowdrift', blurb: 'Snow skittering across an igloo roof on a bright, cold morning.', bpm: 126, root: 62, minor: false, lead: 'glass',
    chords: [0, 4, 5, 3], motif: [7, 4, 2, 4, 7, null, 9, 7, 4, null, 2, 4, 2, 0, null, null], answer: [4, 5, 7, 9, 7, 5, 4, 2, 0, null, 2, null, 4, null, null, null], bridge: [9, null, 7, null, 5, 7, 9, 11, 9, 7, 5, null, 4, null, null, null] },
  { key: 'dustline', tex: 'relic', title: 'Dustline', blurb: 'An old tune hummed over a dig site, half remembered.', bpm: 88, root: 50, minor: true, lead: 'reed',
    chords: [0, 5, 3, 6], motif: [0, null, 2, 3, 4, null, 3, 2, 0, null, -1, null, 0, null, null, null], answer: [4, null, 5, 4, 2, null, 0, 2, 3, null, 1, null, 0, null, null, null], bridge: [7, null, 6, 4, 5, null, 4, 2, 3, 2, 1, -1, 0, null, null, null] },
];

export const DISC_COUNT = DISCS.length;

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];

export function degree(d: Disc, step: number): number {
  const sc = d.minor ? MINOR : MAJOR;
  const o = Math.floor(step / 7), i = ((step % 7) + 7) % 7;
  return d.root + sc[i] + 12 * o;
}

export interface NoteEv { t: number; midi: number; len: number; voice: Voice | 'bass' | 'arp'; vel: number }

export function arrange(d: Disc): { notes: NoteEv[]; length: number } {
  const beat = 60 / d.bpm, part = beat * 16;
  const notes: NoteEv[] = [];
  const form = ['intro', 'A', 'B', 'A', 'C', 'A', 'B', 'outro'] as const;
  let t = 0;
  for (const sec of form) {
    const soft = sec === 'intro' || sec === 'outro';
    for (let k = 0; k < 4; k++) {
      const c = d.chords[k % d.chords.length], t0 = t + k * beat * 4;
      notes.push({ t: t0, midi: degree(d, c) - 24, len: beat * 3.8, voice: 'bass', vel: soft ? 0.6 : 0.85 });
      if (sec !== 'outro') for (let a = 0; a < 8; a++) notes.push({ t: t0 + a * beat / 2, midi: degree(d, c + [0, 2, 4, 7, 4, 2, 4, 2][a]) - 12, len: beat * 0.45, voice: 'arp', vel: soft ? 0.4 : 0.3 });
    }
    const line = sec === 'A' ? d.motif : sec === 'B' ? d.answer : sec === 'C' ? d.bridge : null;
    if (line) line.forEach((s, i) => {
      if (s === null) return;
      let n = 1;
      while (i + n < line.length && line[i + n] === null) n++;
      notes.push({ t: t + i * beat, midi: degree(d, s), len: Math.min(4, n) * beat * 0.92, voice: d.lead, vel: 0.9 });
    });
    t += part;
  }
  return { notes, length: t + 1.5 };
}
