export type ChunkSource = 'cache' | 'stored' | 'generated' | 'seed';

export interface ChunkStatsView {
  requested: number;
  dropped: number;
  sent: number;
  cache: number;
  stored: number;
  generated: number;
  seed: number;
  kb: number;
  perMin: number;
  peakPerMin: number;
  since: number;
}

const WINDOW = 60_000;
const KEEP = 4096;

export class ChunkStats {
  requested = 0;
  dropped = 0;
  private count = 0;
  private by: Record<ChunkSource, number> = { cache: 0, stored: 0, generated: 0, seed: 0 };
  private bytes = 0;
  private times: number[] = [];
  private peak = 0;

  constructor(readonly since: number) {}

  request(asked: number, dropped: number): void {
    this.requested += asked;
    this.dropped += dropped;
  }

  sent(src: ChunkSource, bytes: number, now: number): void {
    this.count++;
    this.by[src]++;
    this.bytes += bytes;
    this.times.push(now);
    if (this.times.length > KEEP) this.times.splice(0, this.times.length - KEEP);
    this.peak = Math.max(this.peak, this.rate(now));
  }

  private rate(now: number): number {
    let i = this.times.length;
    while (i > 0 && now - this.times[i - 1] < WINDOW) i--;
    return this.times.length - i;
  }

  view(now: number): ChunkStatsView {
    return {
      requested: this.requested, dropped: this.dropped, sent: this.count, ...this.by,
      kb: Math.round(this.bytes / 1024), perMin: this.rate(now), peakPerMin: this.peak, since: this.since,
    };
  }
}

export type ChunkPlayerStats = ChunkStatsView & { name: string; cx: number; cz: number; queued: number; dim: string };

export function describeChunkStats(v: ChunkPlayerStats, now: number): string {
  const { name, cx, cz, queued } = v;
  const where = v.dim === 'overworld' ? '' : ` in the ${v.dim === 'nether' ? 'Nether' : 'End'}`;
  const mins = Math.max(1, Math.round((now - v.since) / 60000));
  const mb = v.kb >= 1024 ? `${(v.kb / 1024).toFixed(1)} MB` : `${v.kb} KB`;
  return `${name} at chunk ${cx}, ${cz}${where}: ${v.sent} sent in ${mins} min (${v.generated} generated, ${v.stored} from storage, ${v.cache} from memory, ${v.seed} built by the player's game), ${v.perMin}/min now, peak ${v.peakPerMin}/min, ${mb}, ${queued} queued, ${v.dropped} of ${v.requested} requests refused`;
}
