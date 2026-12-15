/**
 * Sao lưu và khôi phục.
 *
 * Khôi phục KHÔNG xóa gì: bản ghi còn tồn tại được cập nhật nội dung, bản ghi đã mất được tạo lại.
 * Mật khẩu, vai trò, số dư ví và trạng thái nộp tiền đang có trên máy chủ luôn được giữ nguyên, vì file sao lưu
 * cũ hơn thực tế. Số dư và lịch sử quỹ chỉ lấy từ file cho những cầu thủ không còn trong database, và vì file
 * có thể bị sửa nên phải có thêm quyền Thủ quỹ.
 */

import { withTransaction } from '../../db/connection.ts';
import {
  FundTransactionModel, MatchModel, MomentModel, PlayerModel, TacticModel, TeamModel
} from '../../db/models.ts';
import { badRequest, forbidden, HttpError } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isValidHttpUrl } from '../../shared/shared-utils.ts';
import type { Comment, FundTransaction, Match, Moment, Payment, Player, Reactions, Tactic } from '../../shared/types.ts';
import { isSafeId, record, text } from '../../shared/validate.ts';
import type { Viewer } from '../auth/auth.middleware.ts';
import { mergeFinance } from '../matches/match-finance.ts';
import { pickMatchFields } from '../matches/match.input.ts';
import { financeOf } from '../matches/match.presenter.ts';
import { pickMomentFields } from '../moments/moment.input.ts';
import { pickProfileFields } from '../players/player.service.ts';
import { pickTacticFields } from '../tactics/tactic.service.ts';
import { getTeamInfo, pickTeamFields } from './team.service.ts';

const LEDGER_ID = /^[\w.-]{1,250}$/;
const TRANSACTION_TYPES = ['TOPUP', 'MATCH_DEDUCT', 'ADJUSTMENT', 'REFUND'];
const REACTION_TYPES = ['heart', 'football', 'beer', 'fire'] as const;

export async function exportBackup() {
  const hidden = '-_id -__v';
  const [teamInfo, players, matches, moments, tactics, fundTransactions] = await Promise.all([
    getTeamInfo(),
    PlayerModel.find().select(`${hidden} -passwordHash`).sort({ number: 1 }).lean(),
    MatchModel.find().select(hidden).sort({ date: -1 }).lean(),
    MomentModel.find().select(hidden).lean(),
    TacticModel.find().select(hidden).lean(),
    FundTransactionModel.find().select(hidden).sort({ createdAt: 1 }).lean()
  ]);
  return { version: 2, exportedAt: new Date().toISOString(), teamInfo, players, matches, moments, tactics, fundTransactions };
}

const date = (value: unknown, fallback = new Date()) => {
  const parsed = new Date(typeof value === 'string' || typeof value === 'number' ? value : Number.NaN);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
};
const money = (value: unknown) => Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;
const records = (value: unknown) => Array.isArray(value) ? value.map(record) : [];

/** Một bản ghi cần lưu: `update` áp dụng cho cả bản cũ và mới, `create` chỉ dùng khi phải tạo lại. */
interface Restorable<T> {
  id: string;
  update: Partial<T>;
  create: Partial<T>;
}

type Parser<T> = (item: Record<string, unknown>, id: string) => Promise<Omit<Restorable<T>, 'id'>> | Omit<Restorable<T>, 'id'>;

const parsePlayer: Parser<Player> = item => {
  const update = pickProfileFields(item);
  if (!update.name || update.number === undefined) throw badRequest('thiếu tên hoặc số áo');
  return { update, create: { fundBalance: money(item.fundBalance), role: 'player', accountStatus: 'unprovisioned' } };
};

const parseMatch: Parser<Match> = item => {
  const update = pickMatchFields(item);
  if (!update.opponent || !update.date) throw badRequest('thiếu đối thủ hoặc ngày thi đấu');
  const finance = record(item.finance);
  const recorded: Payment[] = records(finance.payments).filter(p => isSafeId(p.playerId)).map(p => ({
    playerId: p.playerId as string,
    isPaid: p.isPaid === true,
    paidAt: p.isPaid === true ? date(p.paidAt) : null,
    note: text(p.note, 500)
  }));
  return { update, create: { finance: mergeFinance({ ...financeOf({}), payments: recorded }, finance) } };
};

function parseComments(value: unknown): Comment[] {
  return records(value).filter(c => isSafeId(c.id) && text(c.content, 1000)).map(c => ({
    id: c.id as string,
    authorId: text(c.authorId, 80),
    authorName: text(c.authorName, 60) || 'Khách / CĐV FC TNT',
    avatar: isValidHttpUrl(c.avatar) ? c.avatar as string : '',
    content: text(c.content, 1000),
    createdAt: date(c.createdAt)
  }));
}

function parseReactions(value: unknown): Reactions {
  const raw = record(value);
  const userReactions = records(raw.userReactions)
    .filter(r => REACTION_TYPES.some(type => type === r.reactionType))
    .map(r => ({ userKey: text(r.userKey, 80), reactionType: r.reactionType as string }));
  const count = (type: string) => Math.max(0, money(raw[type]));
  return { heart: count('heart'), football: count('football'), beer: count('beer'), fire: count('fire'), userReactions };
}

const parseMoment: Parser<Moment> = async (item, id) => {
  const update = pickMomentFields(item, await MomentModel.findOne({ id }).lean());
  if (!update.title || !update.date) throw badRequest('thiếu tiêu đề hoặc ngày');
  return {
    update,
    create: {
      authorId: text(item.authorId, 80),
      authorName: text(item.authorName, 80),
      comments: parseComments(item.comments),
      reactions: parseReactions(item.reactions)
    }
  };
};

const parseTactic: Parser<Tactic> = item => {
  const update = pickTacticFields(item);
  if (!update.title) throw badRequest('thiếu tên bài chiến thuật');
  const author = record(item.author);
  return {
    update,
    create: {
      author: {
        id: text(author.id, 80), name: text(author.name, 80), role: text(author.role, 20),
        avatar: isValidHttpUrl(author.avatar) ? author.avatar as string : ''
      },
      isPreset: item.isPreset === true,
      likes: Array.isArray(item.likes) ? item.likes.filter(isSafeId) : [],
      comments: parseComments(item.comments).map(({ authorId, ...c }) => ({ ...c, playerId: authorId ?? '' }))
    }
  };
};

/** Kiểm tra từng bản ghi trước khi ghi bất cứ thứ gì. Bản ghi hỏng được liệt kê trong `skipped`. */
async function parseAll<T>(value: unknown, label: string, parse: Parser<T>, skipped: string[]): Promise<Restorable<T>[]> {
  const parsed = new Map<string, Restorable<T>>();
  for (const [index, item] of records(value).entries()) {
    const name = text(item.name ?? item.title ?? item.opponent ?? item.id, 80) || `#${index + 1}`;
    try {
      if (!isSafeId(item.id)) throw badRequest('ID không hợp lệ');
      parsed.set(item.id, { id: item.id, ...await parse(item, item.id) });
    } catch (err) {
      if (!(err instanceof HttpError)) throw err;
      skipped.push(`${label} "${name}": ${err.message}`);
    }
  }
  return [...parsed.values()];
}

function parseTransactions(value: unknown): FundTransaction[] {
  return records(value)
    .filter(tx => LEDGER_ID.test(String(tx.id)) && isSafeId(tx.playerId) && TRANSACTION_TYPES.includes(tx.type as string))
    .map(tx => ({
      id: String(tx.id),
      playerId: tx.playerId as string,
      playerName: text(tx.playerName, 100),
      amount: money(tx.amount),
      balanceBefore: money(tx.balanceBefore),
      balanceAfter: money(tx.balanceAfter),
      type: tx.type as FundTransaction['type'],
      matchId: text(tx.matchId, 80),
      matchOpponent: text(tx.matchOpponent, 120),
      note: text(tx.note, 500),
      createdBy: text(tx.createdBy, 80),
      createdAt: date(tx.createdAt)
    }));
}

export async function restoreBackup(body: Record<string, unknown>, viewer: Pick<Viewer, 'isTreasurer'>) {
  const skipped: string[] = [];
  const players = await parseAll(body.players, 'Cầu thủ', parsePlayer, skipped);
  const matches = await parseAll(body.matches, 'Trận', parseMatch, skipped);
  const moments = await parseAll(body.moments, 'Khoảnh khắc', parseMoment, skipped);
  const tactics = await parseAll(body.tactics, 'Chiến thuật', parseTactic, skipped);
  const transactions = parseTransactions(body.fundTransactions);
  const team = pickTeamFields(record(body.teamInfo));
  if (players.length + matches.length + moments.length + tactics.length === 0) {
    throw badRequest(skipped[0] ?? 'File sao lưu không có dữ liệu cầu thủ, trận đấu hay khoảnh khắc nào!');
  }

  const now = new Date();
  const toOperation = <T>({ id, update, create }: Restorable<T>) => ({
    updateOne: {
      filter: { id },
      update: { $set: { ...update, updatedAt: now }, $setOnInsert: { ...create, createdAt: now } },
      upsert: true, setDefaultsOnInsert: true, timestamps: false, runValidators: true
    }
  });

  await withTransaction(async session => {
    const options = session ? { session } : {};
    const existing = new Set((await PlayerModel.find({}, { id: 1 }, options).lean()).map(p => p.id));
    const lost = new Set(players.map(p => p.id).filter(id => !existing.has(id)));
    const lostLedger = transactions.filter(tx => lost.has(tx.playerId));
    const bringsMoney = lostLedger.length > 0 || players.some(p => lost.has(p.id) && p.create.fundBalance !== 0);
    if (bringsMoney && !viewer.isTreasurer) {
      throw forbidden('File có số dư quỹ của cầu thủ không còn trong đội. '
        + 'Hãy mở khóa thêm quyền Thủ quỹ trên máy này rồi khôi phục lại!');
    }

    // Model có kiểu khác nhau nên phải gọi riêng từng bulkWrite; mảng rỗng bị MongoDB từ chối.
    if (players.length) await PlayerModel.bulkWrite(players.map(toOperation) as never, options);
    if (matches.length) await MatchModel.bulkWrite(matches.map(toOperation) as never, options);
    if (moments.length) await MomentModel.bulkWrite(moments.map(toOperation) as never, options);
    if (tactics.length) await TacticModel.bulkWrite(tactics.map(toOperation) as never, options);
    if (lostLedger.length) {
      await FundTransactionModel.bulkWrite(lostLedger.map(tx => ({
        updateOne: { filter: { id: tx.id }, update: { $setOnInsert: tx }, upsert: true, timestamps: false }
      })), options);
    }
    if (Object.keys(team).length) await TeamModel.updateOne({}, { $set: team }, { ...options, upsert: true });
  });

  broadcastDataUpdate('all', '💾 Dữ liệu vừa được khôi phục từ bản sao lưu!');
  return {
    success: true,
    restored: { players: players.length, matches: matches.length, moments: moments.length, tactics: tactics.length },
    skipped
  };
}
