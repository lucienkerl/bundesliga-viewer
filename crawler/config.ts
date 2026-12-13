import type { Discipline, LeagueRef } from '../shared/types.js';

const BASE = 'https://bundesliga.dsb.de';

const SLUGS: Record<Discipline, string[]> = {
  luftpistole: ['1-bl-nord', '1-bl-sued', '2-bl-nord', '2-bl-ost', '2-bl-west', '2-bl-suedwest', '2-bl-sued'],
  luftgewehr: ['1-bl-nord', '1-bl-sued', '2-bl-nord', '2-bl-ost', '2-bl-west', '2-bl-suedwest', '2-bl-sued'],
};

const REGION: Record<string, string> = { nord: 'Nord', sued: 'Süd', ost: 'Ost', west: 'West', suedwest: 'Südwest' };

export function leagueName(slug: string): string {
  const [tier, , region = ''] = slug.split('-');
  return `${tier}. BL ${REGION[region] ?? region}`;
}

const DSB_LEAGUES: LeagueRef[] = (Object.keys(SLUGS) as Discipline[]).flatMap((discipline) =>
  SLUGS[discipline].map((slug) => ({
    id: `${discipline}/${slug}`,
    discipline,
    slug,
    name: leagueName(slug),
    url: `${BASE}/${discipline}/${slug}`,
  })),
);

/** Leagues of the Württembergischer Schützenverband, published as PDF files on wsvligen.de. */
const WSV_LEAGUES: LeagueRef[] = [
  {
    id: 'luftpistole/landesliga-nord',
    discipline: 'luftpistole',
    slug: 'landesliga-nord',
    name: 'Landesliga Nord',
    url: 'https://www.wsvligen.de/WSV-Ligen/Winterrunde-20262027/Landesliga-Nord-Luftpistole/',
    source: 'wsv',
  },
];

export const LEAGUES: LeagueRef[] = [...DSB_LEAGUES, ...WSV_LEAGUES];

export const DATA_DIR = 'public/data';
export const USER_AGENT = 'bundesliga-viewer/0.1 (open-source results viewer; polite crawler)';
export const REQUEST_DELAY_MS = 400;
/** Hosts that ask for a longer pause between requests (wsvligen.de robots.txt: Crawl-delay 10). */
export const HOST_DELAY_MS: Record<string, number> = { 'www.wsvligen.de': 10_000 };
