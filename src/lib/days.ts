import type { LeagueData, Match, MatchDay } from '../../shared/types';

export const matchesOf = (day: MatchDay): Match[] => day.venues.flatMap((v) => v.matches);

/**
 * Day to show first: today's or the next upcoming day. If the season is over, the last day.
 * `today` is an ISO date ("2026-10-12").
 */
export function defaultDay(days: MatchDay[], today: string): MatchDay | undefined {
  return days.find((d) => d.date >= today) ?? days[days.length - 1];
}

export const isPlayed = (day: MatchDay): boolean => matchesOf(day).some((m) => m.played);

/** Match days on which the team still has an unplayed match. */
export function remainingMatchDays(data: LeagueData, team: string): number {
  return data.matchDays.filter((d) => matchesOf(d).some((m) => !m.played && (m.home === team || m.away === team))).length;
}

/**
 * Indexes of the team's matches (0 = its first match of the season, the same index as in
 * `SetlistEntry.results`) that are being shot right now: started, but one of the team's shooters
 * still lacks a series. Only matches from `today` on count, so an odd zero series in an old
 * result cannot exclude that match forever.
 */
export function runningMatchIndexes(data: LeagueData, team: string, today: string): Set<number> {
  const running = new Set<number>();
  let index = 0;
  for (const day of data.matchDays) {
    for (const m of matchesOf(day)) {
      if (m.home !== team && m.away !== team) continue;
      const side = m.home === team ? 'home' : 'away';
      const unfinished = m.pairs.some((p) => p[side].name !== null && p[side].series.some((s) => s <= 0));
      if (m.played && day.date >= today && unfinished) running.add(index);
      index++;
    }
  }
  return running;
}

/** Shooters used by the team in its most recent played match, in lineup order. */
export function lastLineup(data: LeagueData, team: string): string[] {
  const played = data.matchDays.flatMap((d) => matchesOf(d)).filter((m) => m.played && (m.home === team || m.away === team));
  const last = played[played.length - 1];
  if (!last) return [];
  const side = last.home === team ? 'home' : 'away';
  return last.pairs.map((p) => p[side].name).filter((n): n is string => n !== null);
}
