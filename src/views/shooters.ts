import { de } from '../i18n/de';
import { avg, dayMonth, esc } from '../lib/format';
import { logoImg, teamLogo } from '../lib/logo';
import { buildHash } from '../lib/route';
import { shooterStats, sortShooters, winRate, type Duel, type ShooterSort, type ShooterStats } from '../lib/shooters';
import type { ViewContext } from './state';

const primary: Record<ShooterSort, (s: ShooterStats) => number> = {
  points: (s) => s.points,
  rate: winRate,
  average: (s) => s.average ?? -1,
};

/** Key of a shooter's expanded duel list in `UiState.open`, also the row's `data-key`. */
export const shooterKey = (s: Pick<ShooterStats, 'team' | 'name'>): string => `sh|${s.team}|${s.name}`;

function renderDuels(s: ShooterStats): string {
  const line = (d: Duel) => {
    const so = d.shootOff ? `<span class="so">${de.shootOff} ${d.shootOff[0]} : ${d.shootOff[1]}</span>` : '';
    return `<li class="${d.won ? 'won' : 'lost'}">
      <span class="when">${de.cols.day(d.day)} · ${dayMonth(d.date)}<br><span class="dim">${de.lineup.position(d.position)}</span></span>
      <span class="vs">${d.opponent ? esc(d.opponent) : `<span class="dim">${de.shooters.notSet}</span>`}<br><span class="dim">${esc(d.opponentTeam)}</span></span>
      <span class="res"><span class="tot ${d.won ? 'win' : ''}">${d.rings} : ${d.opponentRings}</span>${so}<br><span class="dim series">${d.series.join(' · ')}</span></span>
      <span class="mark" title="${d.won ? de.shooters.won : de.shooters.lost}">${d.won ? '1' : '0'}</span>
    </li>`;
  };
  return `<ul class="duels">${s.duels.map(line).join('')}</ul>`;
}

const percent = (r: number): string => `${Math.round(r * 100)} %`;

export function renderShooters(ctx: ViewContext): string {
  const { data, route, ui } = ctx;
  const team = data.teams.some((t) => t.name === route.param) ? route.param : null;
  const all = shooterStats(data);
  const rows = sortShooters(team ? all.filter((s) => s.team === team) : all, ui.shooterSort);

  const options = [`<option value="">${de.shooters.allTeams}</option>`]
    .concat(data.teams.map((t) => `<option value="${esc(t.name)}" ${t.name === team ? 'selected' : ''}>${esc(t.name)}</option>`))
    .join('');
  const picker = `<label class="picker"><span class="sr-only">${de.chooseTeam}</span><select data-action="shooter-team">${options}</select></label>`;
  const seg = (['points', 'rate', 'average'] as const)
    .map((v) => `<button class="seg ${ui.shooterSort === v ? 'on' : ''}" data-action="ss" data-value="${v}">${de.shooters.sort[v]}</button>`)
    .join('');
  if (!rows.length) return `${picker}<p class="muted">${de.shooters.none}</p>`;

  let rank = 0;
  let prev: number | null = null;
  const body = rows
    .map((s, i) => {
      const key = primary[ui.shooterSort](s);
      if (key !== prev) rank = i + 1;
      prev = key;
      const teamCell = team
        ? ''
        : `<a class="with-logo team-sub" href="${buildHash({ ...route, view: 'teams', param: s.team })}">${logoImg(teamLogo(data, s.team))}<span>${esc(s.team)}</span></a>`;
      const so = s.shootOffWins ? ` <span class="dim so-short" title="${esc(de.shooters.shootOffTitle)}">(${de.shooters.shootOffShort(s.shootOffWins)})</span>` : '';
      const key2 = shooterKey(s);
      const open = ui.open.has(key2);
      const detail = open ? `<tr class="duel-row"><td colspan="6">${renderDuels(s)}</td></tr>` : '';
      const focus = route.shooter === s.name && route.param === s.team;
      return `<tr class="shooter ${open ? 'open' : ''} ${focus ? 'focus' : ''}" data-shooter="${esc(key2)}"><td class="num dim">${rank}</td><td><button class="who" data-action="toggle" data-key="${esc(key2)}" aria-expanded="${open}"><span class="caret">${open ? '▾' : '▸'}</span><span class="strong">${esc(s.name)}</span></button>${teamCell}</td>
        <td class="num">${s.starts}</td><td class="num strong">${s.points}${so}</td><td class="num">${percent(winRate(s))}</td>
        <td class="num">${s.average === null ? '–' : avg(s.average)}</td></tr>${detail}`;
    })
    .join('');
  return `${picker}<div class="segs">${seg}</div>
    <div class="card table-wrap"><table class="shooters">
      <thead><tr><th class="num">#</th><th>${de.cols.shooter}</th><th class="num">${de.cols.starts}</th><th class="num">${de.shooters.points}</th><th class="num">${de.shooters.rate}</th><th class="num">${de.shooters.average}</th></tr></thead>
      <tbody>${body}</tbody></table></div>
    <p class="muted">${de.shooters.hint} ${de.shooters.note}</p>`;
}
