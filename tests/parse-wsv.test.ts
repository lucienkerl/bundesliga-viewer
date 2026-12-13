import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pdfRows, type Row } from '../crawler/pdf';
import { buildWsvSeason, parseWsvPage, parseWsvResults, parseWsvSchedule, parseWsvSetlists, setlistNumber } from '../crawler/parse-wsv';

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../crawler/fixtures/${name}`, import.meta.url)));

describe('parseWsvPage', () => {
  it('finds result and schedule PDFs on the page host only', () => {
    const html = `
      <a href="/.cm4all/uproc.php/0/LLN/LLN-LP-ERGEBNIS-WK1-2.PDF?cdp=a&amp;_=1">Ergebnisliste 1+2</a>
      <a href="/.cm4all/uproc.php/0/LLN/WR_LLN_LP_Ergebnis%203.%20WK.PDF?cdp=a&amp;_=2">3. WK</a>
      <a href="https://strato-editor.com/.cm4all/uproc.php/0/LLN/LLN-LP-ERGEBNIS-WK1-2.PDF?cdp=a">Mirror</a>
      <a href="/.cm4all/uproc.php/0/LLN/Entwurf-Terminplan-LLN-LP.pdf?cdp=a&amp;_=3">Terminplan</a>
      <a href="/.cm4all/uproc.php/0/LLN/Setzliste%206.%20WK.pdf">Setzliste</a>`;
    const links = parseWsvPage(html, 'https://www.wsvligen.de/WSV-Ligen/LLN/');
    expect(links.results).toEqual([
      'https://www.wsvligen.de/.cm4all/uproc.php/0/LLN/LLN-LP-ERGEBNIS-WK1-2.PDF?cdp=a&_=1',
      'https://www.wsvligen.de/.cm4all/uproc.php/0/LLN/WR_LLN_LP_Ergebnis%203.%20WK.PDF?cdp=a&_=2',
    ]);
    expect(links.schedule).toBe('https://www.wsvligen.de/.cm4all/uproc.php/0/LLN/Entwurf-Terminplan-LLN-LP.pdf?cdp=a&_=3');
    expect(links.setlist).toBe('https://www.wsvligen.de/.cm4all/uproc.php/0/LLN/Setzliste%206.%20WK.pdf');
  });

  it('takes the newest seeding list of the league folder', () => {
    const html = `
      <a href="/x/LLN/Ergebnis%203.%20WK.PDF">Ergebnis</a>
      <a href="/x/LLN/Setzliste%204.%20WK_quer.pdf">4</a>
      <a href="/x/LLN/Setzliste%206.%20WK.pdf">6</a>
      <a href="/x/LLS/LLN-LP-Setzlistequer-WK7.pdf">filed under another league</a>`;
    expect(parseWsvPage(html, 'https://www.wsvligen.de/p/').setlist).toBe('https://www.wsvligen.de/x/LLN/Setzliste%206.%20WK.pdf');
    expect(['Setzliste 6. WK.pdf', 'Setzliste 4. WK_quer.pdf', 'Setzlistequer-WK3.pdf', 'Ergebnis 3. WK'].map(setlistNumber)).toEqual([6, 4, 3, null]);
  });
});

describe('parseWsvSetlists (Setzliste für den 6. Wettkampf)', async () => {
  const s = parseWsvSetlists(await pdfRows(fixture('wsv-lln-lp-setzliste-wk6.pdf')));

  it('reads all teams with the print time', () => {
    expect(s.forMatch).toBe(6);
    expect(s.teams.size).toBe(8);
    expect(s.teams.get('SGi Ludwigsburg II')!.updatedAt).toBe('2026-12-07T11:16');
  });

  it('puts results into their match column and reads the current average', () => {
    const lb = s.teams.get('SGi Ludwigsburg II')!.entries;
    expect(lb[0]).toEqual({ rank: 1, name: 'Hlousek, Julia', foreign: null, status: 'E', startAverage: 377, results: [0, 0, 377, 0, 0, 0, 0] });
    // "***" in match 4 (the opponent did not show up) counts as no result.
    expect(lb[2]).toMatchObject({ name: 'Gardener, Gerald', status: 'S', startAverage: 363, results: [364, 0, 0, 0, 362, 0, 0] });
    expect(lb[8]).toMatchObject({ rank: 9, name: 'Becker, Andreas', startAverage: 0 });
    expect(s.teams.get('SGi Kornwestheim I')!.entries[9]).toMatchObject({ rank: 10, status: 'ES', name: 'Hinderkott, Matthias' });
  });
});

describe('parseWsvResults (Landesliga Nord LP, 06.12.2026)', async () => {
  const r = parseWsvResults(await pdfRows(fixture('wsv-lln-lp-ergebnis-wk4-5.pdf')));
  const matches = r.venues.flatMap((v) => v.matches);

  it('reads hosts, dates and the table', () => {
    expect(r.venues.map((v) => [v.date, v.host, v.matches.length])).toEqual([
      ['2026-12-06', 'SSV Stuttgart-Untertürkheim', 4],
      ['2026-12-06', 'SSV Flochberg', 4],
    ]);
    expect(r.tableAfter).toBe(5);
    expect(r.table[3]).toEqual({ rank: 4, team: 'SGi Ludwigsburg II', singlePoints: '13:12', teamPoints: '6:4' });
    expect(r.table).toHaveLength(8);
  });

  it('reads pairs with series in shooting order, totals and single points', () => {
    const m = matches.find((x) => x.home === 'SSV Flochberg I' && x.away === 'SGi Ludwigsburg II')!;
    expect([m.homePoints, m.awayPoints, m.homeRings, m.awayRings]).toEqual([5, 0, 1819, 1789]);
    expect(m.pairs[0]).toEqual({
      position: 1,
      home: { name: 'Schlosser, Florian', total: 365, series: [94, 89, 89, 93], shootOff: null },
      away: { name: 'Gardener, Gerald', total: 362, series: [90, 91, 87, 94], shootOff: null },
      homePoint: 1,
      awayPoint: 0,
    });
  });

  it('keeps shoot-off results', () => {
    const m = matches.find((x) => x.home === 'SGi Kornwestheim I' && x.away === 'SV Niedernhall I')!;
    expect(m.pairs[0]).toMatchObject({ home: { name: 'Gmoser, Sophie', shootOff: 16 }, away: { name: 'Gottschlich, Marcel', shootOff: 19 }, homePoint: 0, awayPoint: 1 });
  });

  it('turns a no-show into unset shooters but keeps the points', () => {
    const m = matches.find((x) => x.home === 'SGi Ludwigsburg II' && x.away === 'SV Bondorf I')!;
    expect([m.homePoints, m.awayPoints]).toEqual([5, 0]);
    expect(m.pairs.every((p) => p.home.name === null && p.away.name === null)).toBe(true);
  });
});

const row = (y: number, ...cells: [number, string][]): Row => ({ y, cells: cells.map(([x, text]) => ({ x, text })) });

describe('parseWsvSchedule', () => {
  it('reads date, host, pairings and venue but no contact columns', () => {
    const venues = parseWsvSchedule([
      [
        row(463, [46, '17.01.2027'], [94, 'SV Niedernhall I'], [196, '3 : 5'], [219, 'SV Niedernhall I'], [341, ':SV Bondorf I'], [466, 'Max Muster'], [664, 'Wettkampfort SGes Künzelsau']),
        row(454, [196, '4 : 6'], [219, 'SSV Stuttgart-Untertürkheim I'], [341, ':SSV Flochberg I'], [466, 'Musterweg 1']),
        row(444, [664, 'M:someone(at)example.org']),
      ],
    ]);
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({ date: '2027-01-17', host: 'SV Niedernhall I', hall: 'SGes Künzelsau' });
    expect(venues[0]!.matches.map((m) => `${m.home} - ${m.away} ${m.played}`)).toEqual([
      'SV Niedernhall I - SV Bondorf I false',
      'SSV Stuttgart-Untertürkheim I - SSV Flochberg I false',
    ]);
    expect(JSON.stringify(venues)).not.toMatch(/Muster|example/);
  });
});

describe('buildWsvSeason', () => {
  it('fills dates without results from the schedule and completes cut-off names', async () => {
    const results = parseWsvResults(await pdfRows(fixture('wsv-lln-lp-ergebnis-wk4-5.pdf')));
    // Cut a name off as the PDF does at the right column edge.
    results.venues[0]!.matches[1]!.pairs[0]!.home.name = 'Gmoser, Sop';
    const schedule = parseWsvSchedule([
      [
        row(400, [46, '06.12.2026'], [94, 'SSV Flochberg I'], [196, '6 : 2'], [219, 'SSV Flochberg I'], [341, ':SV Brainkofen I']),
        row(380, [46, '17.01.2027'], [94, 'SSV Stuttgart-Untertürkhei'], [196, '4 : 6'], [219, 'SSV Stuttgart-Untertürkheim I'], [341, ':SSV Flochberg I']),
      ],
    ]);
    const season = buildWsvSeason([results], schedule);
    expect(season.matchDays.map((d) => [d.number, d.date, d.venues.map((v) => v.host)])).toEqual([
      [1, '2026-12-06', ['SSV Stuttgart-Untertürkheim', 'SSV Flochberg']],
      [2, '2027-01-17', ['SSV Stuttgart-Untertürkheim']],
    ]);
    expect(season.matchDays[0]!.venues[0]!.matches[1]!.pairs[0]!.home.name).toBe('Gmoser, Sophie');
  });
});
