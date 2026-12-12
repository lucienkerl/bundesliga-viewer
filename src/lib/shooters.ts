import type { LeagueData } from '../../shared/types';
import { matchesOf } from './days';

/** One decided duel of a shooter, seen from that shooter's side. */
export interface Duel {
  day: number;
  /** ISO date of the match day. */
  date: string;
  /** Lineup position of the pair. */
  position: number;
  opponent: string | null;
  opponentTeam: string;
  rings: number;
  series: number[];
  opponentRings: number;
  won: boolean;
  /** Shoot-off results (own, opponent) when the pair went into a shoot-off. */
  shootOff: [number, number] | null;
}

export interface ShooterStats {
  name: string;
  team: string;
  /** Decided pairs the shooter stood in. */
  starts: number;
  /** Single points won (pairs won, shoot-offs included). */
  points: number;
  /** Pairs won in a shoot-off. */
  shootOffWins: number;
  /** Mean ring total over starts with all four series shot, or null when there is none. */
  average: number | null;
  /** Decided duels in match order. */
  duels: Duel[];
}

export type ShooterSort = 'points' | 'rate' | 'average';

/**
 * Single points per shooter across the season of one league. A pair counts once it is decided
 * (exactly one side has the point), so a match that is still running adds nothing yet.
 * Shooters are keyed by name and team, since names are not unique across the league.
 */
export function shooterStats(data: LeagueData): ShooterStats[] {
  const byKey = new Map<string, ShooterStats & { ringSum: number; ringStarts: number }>();
  for (const day of data.matchDays) {
    for (const m of matchesOf(day)) {
      for (const p of m.pairs) {
        if (p.homePoint + p.awayPoint !== 1) continue;
        for (const side of ['home', 'away'] as const) {
          const s = p[side];
          if (!s.name) continue;
          const team = m[side];
          const key = `${team}|${s.name}`;
          const row = byKey.get(key) ?? { name: s.name, team, starts: 0, points: 0, shootOffWins: 0, average: null, duels: [], ringSum: 0, ringStarts: 0 };
          const won = (side === 'home' ? p.homePoint : p.awayPoint) === 1;
          const other = side === 'home' ? 'away' : 'home';
          const o = p[other];
          row.duels.push({
            day: day.number, date: day.date, position: p.position,
            opponent: o.name, opponentTeam: m[other], rings: s.total, series: s.series, opponentRings: o.total, won,
            shootOff: s.shootOff !== null || o.shootOff !== null ? [s.shootOff ?? 0, o.shootOff ?? 0] : null,
          });
          row.starts++;
          if (won) row.points++;
          if (won && s.shootOff !== null) row.shootOffWins++;
          if (s.series.length === 4 && s.series.every((x) => x > 0)) {
            row.ringSum += s.total;
            row.ringStarts++;
          }
          byKey.set(key, row);
        }
      }
    }
  }
  return [...byKey.values()].map(({ ringSum, ringStarts, ...r }) => ({ ...r, average: ringStarts ? ringSum / ringStarts : null }));
}

export const winRate = (s: ShooterStats): number => (s.starts ? s.points / s.starts : 0);

export function sortShooters(rows: ShooterStats[], by: ShooterSort): ShooterStats[] {
  const keys: Record<ShooterSort, (s: ShooterStats) => number[]> = {
    points: (s) => [s.points, winRate(s), s.average ?? 0],
    rate: (s) => [winRate(s), s.points, s.average ?? 0],
    average: (s) => [s.average ?? -1, s.points, winRate(s)],
  };
  const key = keys[by];
  return rows.slice().sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
    return a.name.localeCompare(b.name, 'de');
  });
}
