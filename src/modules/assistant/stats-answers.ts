/** Trả lời về cầu thủ, bảng xếp hạng và trận đấu. Đây là dữ liệu ai vào trang cũng xem được. */

import { computePlayerStats, isGuestPlayer, rankPlayerStats } from '../../shared/shared-utils.ts';
import type { PlayerStatsEntry } from '../../shared/shared-utils.ts';
import type { Match, Player } from '../../shared/types.ts';
import type { Answer, Metric, ToolCall } from './assistant.types.ts';
import { displayName } from './mentions.ts';
import { periodLabel, shortDate } from './vietnamese.ts';

const POSITIONS = { GK: 'Thủ môn', DF: 'Hậu vệ', MF: 'Tiền vệ', FW: 'Tiền đạo' };
const RESULTS = { WIN: 'Thắng', DRAW: 'Hòa', LOSS: 'Thua' };
const MEDALS = ['🥇', '🥈', '🥉'];
const TOP_SIZE = 5;

type Roster = Pick<Player, 'id' | 'name' | 'nickname' | 'number' | 'position' | 'isGuest' | 'note'>[];

const newestFirst = (matches: Match[]) => [...matches].sort((a, b) =>
  `${b.date} ${b.time ?? ''}`.localeCompare(`${a.date} ${a.time ?? ''}`));

const inPeriod = (matches: Match[], period: string | undefined) =>
  period ? matches.filter(match => match.date.startsWith(period)) : matches;

export function answerPlayerStats(call: ToolCall, playerIds: string[], roster: Roster, matches: Match[]): Answer {
  const stats = computePlayerStats(roster, inPeriod(newestFirst(matches), call.period))
    .filter(entry => playerIds.includes(entry.player.id));
  const when = call.period ? ` (${periodLabel(call.period)})` : '';

  const blocks = stats.map(entry => {
    const { player } = entry;
    const title = `⚽ **${displayName(player)}** – số ${player.number}, ${POSITIONS[player.position ?? 'FW']}${when}`;
    if (entry.matchesPlayed === 0) return `${title}\nChưa có trận nào được ghi nhận.`;
    const cards = entry.yellowCards + entry.redCards > 0
      ? `\n• Thẻ: ${entry.yellowCards} vàng, ${entry.redCards} đỏ` : '';
    const recent = entry.matchHistory.slice(0, 3)
      .map(m => `${m.rating.toFixed(1)} (gặp ${m.opponent})`).join(', ');
    return `${title}\n`
      + `• Ra sân: **${entry.matchesPlayed}** trận\n`
      + `• Bàn thắng: **${entry.totalGoals}** – Kiến tạo: **${entry.totalAssists}**\n`
      + `• Điểm trung bình: **${entry.avgRating.toFixed(2)}** – MOTM: **${entry.motmCount}** lần${cards}\n`
      + `• Gần đây: ${recent}`;
  });
  return {
    text: blocks.join('\n\n'),
    suggestions: stats.length === 1
      ? [`Số dư của ${displayName(stats[0]!.player)}`, 'Ai ghi nhiều bàn nhất?']
      : ['Ai ghi nhiều bàn nhất?'],
    tab: 'awards'
  };
}

export function answerLeaderboard(call: ToolCall, roster: Roster, matches: Match[]): Answer {
  const stats = computePlayerStats(roster.filter(p => !isGuestPlayer(p)), inPeriod(matches, call.period));
  const ranks = rankPlayerStats(stats);
  const cards = (entry: PlayerStatsEntry) => entry.yellowCards + entry.redCards;
  const boards: Record<Metric, { title: string; rows: PlayerStatsEntry[]; value: (entry: PlayerStatsEntry) => string }> = {
    goals: { title: 'Vua phá lưới', rows: ranks.topScorers, value: e => `${e.totalGoals} bàn` },
    assists: { title: 'Kiến tạo nhiều nhất', rows: ranks.topAssists, value: e => `${e.totalAssists} kiến tạo` },
    rating: {
      title: 'Điểm trung bình cao nhất', rows: ranks.topRatings,
      value: e => `${e.avgRating.toFixed(2)} điểm / ${e.matchesPlayed} trận`
    },
    motm: { title: 'Nhiều lần MOTM nhất', rows: ranks.topMotm, value: e => `${e.motmCount} lần` },
    appearances: { title: 'Ra sân nhiều nhất', rows: ranks.topAppearances, value: e => `${e.matchesPlayed} trận` },
    cards: {
      title: 'Nhận nhiều thẻ nhất',
      rows: stats.filter(e => cards(e) > 0).sort((a, b) => cards(b) - cards(a)),
      value: e => `${e.yellowCards} vàng, ${e.redCards} đỏ`
    }
  };
  const { title, rows, value } = boards[call.metric ?? 'goals'];
  const when = periodLabel(call.period);
  if (rows.length === 0) return { text: `Chưa có số liệu "${title.toLowerCase()}" ${when}.`, tab: 'awards' };
  return {
    text: `🏆 **${title}** (${when}):\n${
      rows.slice(0, TOP_SIZE).map((e, i) => `${MEDALS[i] ?? `${i + 1}.`} **${displayName(e.player)}**: ${value(e)}`).join('\n')}`,
    suggestions: [
      `Thống kê của ${displayName(rows[0]!.player)}`,
      call.metric === 'assists' ? 'Ai ghi nhiều bàn nhất?' : 'Ai kiến tạo nhiều nhất?'
    ],
    tab: 'awards'
  };
}

function describeMatch(match: Match, roster: Roster): string {
  const nameOf = (id: string) => {
    const player = roster.find(p => p.id === id);
    return player ? displayName(player) : 'Cầu thủ đã xóa';
  };
  const stats = match.playerStats ?? [];
  const list = (field: 'goals' | 'assists') => stats.filter(ps => (ps[field] ?? 0) > 0)
    .map(ps => `${nameOf(ps.playerId)}${ps[field]! > 1 ? ` x${ps[field]}` : ''}`).join(', ');
  const motm = computePlayerStats(roster, [match]).filter(e => e.motmCount > 0)
    .map(e => `${displayName(e.player)} (${(e.totalRating).toFixed(1)})`).join(', ');
  return [
    `📅 ${shortDate(match.date)}${match.time ? ` lúc ${match.time}` : ''} – ${match.venue ?? ''}`,
    ...(list('goals') ? [`⚽ Ghi bàn: ${list('goals')}`] : []),
    ...(list('assists') ? [`👟 Kiến tạo: ${list('assists')}`] : []),
    ...(motm ? [`👑 MOTM: **${motm}**`] : [])
  ].join('\n');
}

export function answerMatches(call: ToolCall, roster: Roster, matches: Match[]): Answer {
  const found = newestFirst(inPeriod(matches, call.period)).filter(m => !call.opponent || m.opponent === call.opponent);
  const scope = `${call.opponent ? ` gặp ${call.opponent}` : ''}${call.period ? `, ${periodLabel(call.period)}` : ''}`;
  if (found.length === 0) return { text: `Chưa có trận nào được ghi nhận${scope}.`, tab: 'matches' };

  const line = (m: Match) => `**${RESULTS[m.result ?? 'DRAW']} ${m.homeScore ?? 0} - ${m.awayScore ?? 0}** gặp ${m.opponent}`;
  if (call.limit === 1) {
    return {
      text: `${line(found[0]!)}\n${describeMatch(found[0]!, roster)}`,
      suggestions: ['5 trận gần đây thế nào?', 'Ai ghi nhiều bàn nhất?'],
      tab: 'matches'
    };
  }
  const total = (key: 'homeScore' | 'awayScore') => found.reduce((sum, m) => sum + (m[key] ?? 0), 0);
  const count = (result: Match['result']) => found.filter(m => (m.result ?? 'DRAW') === result).length;
  const shown = found.slice(0, call.limit ?? 5);
  return {
    text: `📊 **${found.length} trận**${scope}: thắng **${count('WIN')}**, hòa **${count('DRAW')}**, thua **${count('LOSS')}**. `
      + `Ghi ${total('homeScore')} bàn, thủng lưới ${total('awayScore')} bàn.\n`
      + `${shown.length < found.length ? `${shown.length} trận gần nhất:\n` : ''}`
      + shown.map(m => `• ${shortDate(m.date)}: ${line(m)}`).join('\n'),
    suggestions: ['Trận gần nhất ai ghi bàn?', 'Ai có điểm trung bình cao nhất?'],
    tab: 'matches'
  };
}
