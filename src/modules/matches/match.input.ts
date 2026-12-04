/** Lọc và chuẩn hóa dữ liệu trận đấu từ client (trừ phần tài chính, xem match-finance.ts). */

import { badRequest } from '../../shared/errors.ts';
import type { Match, PlayerStat } from '../../shared/types.ts';
import { integer, isSafeId, record, text } from '../../shared/validate.ts';

const TEXT_FIELDS = { time: 20, opponent: 120, venue: 200, type: 20, formation: 40, note: 5000 } as const;
const MAX_PLAYERS = 60;

function parsePlayerStat(value: unknown): PlayerStat {
  const stat = record(value);
  if (!isSafeId(stat.playerId)) throw badRequest('ID cầu thủ trong đội hình không hợp lệ!');
  const count = (n: unknown) => integer(n, { min: 0, max: 99, fallback: 0 });
  const rating = Number(stat.rating ?? 7);
  return {
    playerId: stat.playerId,
    isStarter: stat.isStarter !== false,
    pitchSlot: text(stat.pitchSlot, 30) || null,
    rating: Number.isFinite(rating) ? Math.min(10, Math.max(0, rating)) : 7,
    goals: count(stat.goals),
    assists: count(stat.assists),
    yellowCards: count(stat.yellowCards),
    redCards: count(stat.redCards),
    note: text(stat.note, 1000)
  };
}

export function pickMatchFields(body: Record<string, unknown>): Partial<Match> {
  const fields: Partial<Match> = {};
  for (const [field, maxLength] of Object.entries(TEXT_FIELDS) as [keyof typeof TEXT_FIELDS, number][]) {
    if (body[field] !== undefined) fields[field] = text(body[field], maxLength);
  }
  if (fields.opponent === '') throw badRequest('Tên đối thủ là bắt buộc!');

  if (body.date !== undefined) {
    const date = text(body.date, 30).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('Ngày thi đấu không hợp lệ!');
    fields.date = date;
  }
  for (const field of ['homeScore', 'awayScore'] as const) {
    if (body[field] !== undefined) fields[field] = integer(body[field], { min: 0, max: 99, fallback: 0 });
  }
  if (['WIN', 'DRAW', 'LOSS'].includes(body.result as string)) fields.result = body.result as Match['result'];

  if (body.playerStats !== undefined) {
    if (!Array.isArray(body.playerStats) || body.playerStats.length > MAX_PLAYERS) {
      throw badRequest('Danh sách cầu thủ của trận không hợp lệ!');
    }
    fields.playerStats = body.playerStats.map(parsePlayerStat);
  }
  return fields;
}
