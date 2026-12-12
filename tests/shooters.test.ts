import { describe, expect, it } from 'vitest';
import type { LeagueData, Pair } from '../shared/types';
import { shooterStats, sortShooters } from '../src/lib/shooters';

const shooter = (name: string | null, series: number[], shootOff: number | null = null) => ({
  name, series, total: series.reduce((a, b) => a + b, 0), shootOff,
});
const pair = (home: Pair['home'], away: Pair['away'], homePoint: number, awayPoint: number): Pair => ({ position: 1, home, away, homePoint, awayPoint });
const league = (pairs: Pair[][]) =>
  ({
    matchDays: pairs.map((ps, i) => ({
      number: i + 1, date: '2026-10-10',
      venues: [{ host: 'A', hall: '', street: '', city: '', phone: null, referee: null, matches: [{ number: 1, time: '', home: 'A', away: 'B', homeRings: 0, awayRings: 0, homePoints: 0, awayPoints: 0, played: true, pairs: ps }] }],
    })),
  }) as unknown as LeagueData;

describe('shooterStats', () => {
  const data = league([
    [pair(shooter('Meier, Anna', [95, 95, 95, 95]), shooter('Huber, Ben', [90, 90, 90, 90]), 1, 0)],
    [pair(shooter('Meier, Anna', [90, 90, 90, 90], 10), shooter('Huber, Ben', [90, 90, 90, 90], 9), 1, 0)],
    // still running: no point decided yet
    [pair(shooter('Meier, Anna', [95, 0, 0, 0]), shooter('Huber, Ben', [96, 0, 0, 0]), 0, 0)],
    // opponent not set: the point counts, the missing shooter does not appear
    [pair(shooter(null, []), shooter('Huber, Ben', [91, 91, 91, 91]), 0, 1)],
  ]);
  const rows = shooterStats(data);
  const anna = rows.find((r) => r.name === 'Meier, Anna')!;
  const ben = rows.find((r) => r.name === 'Huber, Ben')!;

  it('counts decided pairs, points and shoot-off wins per shooter and team', () => {
    expect(rows).toHaveLength(2);
    expect(anna).toMatchObject({ team: 'A', starts: 2, points: 2, shootOffWins: 1, average: 370 });
    expect(ben).toMatchObject({ team: 'B', starts: 3, points: 1, shootOffWins: 0 });
    expect(ben.average).toBeCloseTo((360 + 360 + 364) / 3);
  });

  it('sorts by points, rate or average', () => {
    expect(sortShooters(rows, 'points').map((r) => r.name)).toEqual(['Meier, Anna', 'Huber, Ben']);
    expect(sortShooters(rows, 'average')[0]!.name).toBe('Meier, Anna');
  });
});

describe('duels', () => {
  it('lists each decided duel from the shooter side, with opponent and shoot-off', () => {
    const data = league([
      [pair(shooter('Meier, Anna', [90, 90, 90, 90], 10), shooter('Huber, Ben', [90, 90, 90, 90], 9), 1, 0)],
      [pair(shooter('Meier, Anna', [95, 0, 0, 0]), shooter('Huber, Ben', [96, 0, 0, 0]), 0, 0)],
    ]);
    const ben = shooterStats(data).find((r) => r.name === 'Huber, Ben')!;
    expect(ben.duels).toEqual([
      { day: 1, date: '2026-10-10', position: 1, opponent: 'Meier, Anna', opponentTeam: 'A', rings: 360, series: [90, 90, 90, 90], opponentRings: 360, won: false, shootOff: [9, 10] },
    ]);
  });
});
