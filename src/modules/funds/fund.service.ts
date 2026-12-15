import type { ClientSession } from 'mongoose';
import { withTransaction } from '../../db/connection.ts';
import { FundTransactionModel, MatchModel, PlayerModel } from '../../db/models.ts';
import { badRequest, conflict, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isGuestPlayer } from '../../shared/shared-utils.ts';
import type { FundTransaction, TransactionType } from '../../shared/types.ts';
import { integer, isSafeId, record, requireId, text } from '../../shared/validate.ts';
import { markUnpaid } from '../matches/match-finance.ts';
import { financeOf, toMatchView } from '../matches/match.presenter.ts';
import { coveredPlayerId, newTransactionId, refundIdOf, reversedIds } from './fund-ledger.ts';

const MIN_AMOUNT = 1_000;
const MAX_AMOUNT = 50_000_000;
const MIN_BALANCE = -20_000_000;
export const MAX_ITEMS = 100;
const TYPES: TransactionType[] = ['TOPUP', 'MATCH_DEDUCT', 'ADJUSTMENT', 'REFUND'];

export const vnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

export function requireAmount(value: unknown, label: string): number {
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw badRequest(`${label} phải là số nguyên từ ${vnd(MIN_AMOUNT)} đến ${vnd(MAX_AMOUNT)}!`);
  }
  return amount;
}

export interface LedgerEntry {
  id?: string;
  playerId: string;
  amount: number;
  type: TransactionType;
  note: string;
  matchId?: string;
  matchOpponent?: string;
}

/**
 * Cộng/trừ ví và ghi sổ. Đây là nơi DUY NHẤT được thay đổi fundBalance.
 * Luôn gọi bên trong withTransaction để số dư và sổ cái không bao giờ lệch nhau.
 */
export async function postEntry(entry: LedgerEntry, session: ClientSession | undefined): Promise<FundTransaction> {
  const player = await PlayerModel.findOneAndUpdate(
    { id: entry.playerId },
    { $inc: { fundBalance: entry.amount } },
    { returnDocument: 'after', session: session ?? null }
  ).select('id name fundBalance').lean();
  if (!player) throw notFound('Không tìm thấy cầu thủ để ghi sổ quỹ!');

  const balanceAfter = player.fundBalance ?? 0;
  const [created] = await FundTransactionModel.create([{
    ...entry,
    id: entry.id ?? newTransactionId(),
    playerName: player.name,
    balanceBefore: balanceAfter - entry.amount,
    balanceAfter,
    createdBy: 'Thủ quỹ'
  }], session ? { session } : {});
  return created!.toObject();
}

export async function listBalances() {
  const players = (await PlayerModel.find({ isGuest: { $ne: true } })
    .select('-_id id name nickname number position avatar fundBalance isGuest invitedBy jerseyColor note')
    .sort({ number: 1 })
    .lean()).filter(p => !isGuestPlayer(p)).map(p => ({ ...p, fundBalance: p.fundBalance ?? 0 }));

  const summary = { totalFund: 0, positiveFund: 0, negativeFund: 0, playerCount: players.length };
  for (const { fundBalance } of players) {
    summary.totalFund += fundBalance;
    if (fundBalance >= 0) summary.positiveFund += fundBalance;
    else summary.negativeFund -= fundBalance;
  }
  return { success: true, summary, players };
}

export async function listTransactions(query: Record<string, unknown>) {
  const filter: { playerId?: string; type?: TransactionType } = {};
  const playerId = text(query.playerId, 120);
  const type = TYPES.find(t => t === query.type);
  if (playerId) filter.playerId = playerId;
  if (type) filter.type = type;

  const limit = integer(query.limit, { min: 1, max: 200, fallback: 50 });
  const page = integer(query.page, { min: 1, max: 100_000, fallback: 1 });

  const [transactions, groups] = await Promise.all([
    FundTransactionModel.find(filter)
      .sort({ createdAt: -1, _id: -1 }) // _id để các giao dịch cùng thời điểm không lặp hoặc sót giữa hai trang
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-_id -__v')
      .lean(),
    FundTransactionModel.aggregate<{ _id: TransactionType; count: number }>([
      { $match: playerId ? { playerId } : {} },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ])
  ]);
  const reversed = await reversedIds(transactions.map(tx => tx.id));
  const counts: Record<string, number> = { all: 0 };
  for (const { _id, count } of groups) {
    counts[_id] = count;
    counts.all! += count;
  }
  return {
    success: true,
    transactions: transactions.map(tx => ({ ...tx, isReversed: reversed.has(tx.id) })),
    counts // Số giao dịch theo từng loại, không phụ thuộc bộ lọc type và trang
  };
}

/**
 * Tóm tắt tiền vào/ra ví trong một kỳ ('YYYY-MM' hoặc 'YYYY', tính theo giờ Việt Nam).
 * Bút toán hoàn tác không được liệt kê riêng: giao dịch gốc được đánh dấu isReversed và không tính vào tổng.
 */
export async function summarizeTransactions(
  { playerId, kind, period, limit }: { playerId?: string; kind?: 'in' | 'out'; period?: string; limit: number }
) {
  const filter: Record<string, unknown> = { type: { $ne: 'REFUND' } };
  if (playerId) filter.playerId = playerId;
  if (kind) filter.amount = kind === 'in' ? { $gt: 0 } : { $lt: 0 };
  if (period) {
    const [year, month] = period.split('-').map(Number) as [number, number | undefined];
    const start = (y: number, m: number) => new Date(Date.UTC(y, m, 1) - 7 * 60 * 60 * 1000);
    filter.createdAt = month
      ? { $gte: start(year, month - 1), $lt: start(year, month) }
      : { $gte: start(year, 0), $lt: start(year + 1, 0) };
  }
  const all = await FundTransactionModel.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .select('-_id id playerName amount note matchOpponent createdAt')
    .lean();
  const reversed = await reversedIds(all.map(tx => tx.id));
  const sum = (sign: 1 | -1) => all
    .filter(tx => tx.amount * sign > 0 && !reversed.has(tx.id))
    .reduce((total, tx) => total + tx.amount * sign, 0);
  return {
    transactions: all.slice(0, limit).map(tx => ({ ...tx, isReversed: reversed.has(tx.id) })),
    count: all.length, totalIn: sum(1), totalOut: sum(-1)
  };
}

/** Khoản nạp mang mã này đã được ghi trước đó (gửi lại vì mất phản hồi mạng). */
async function findRecordedTopUp(entries: LedgerEntry[], session: ClientSession | undefined) {
  const options = { session: session ?? null };
  const first = await FundTransactionModel.findOne({ id: entries[0]!.id! }, {}, options).lean();
  if (!first) return null;
  const recorded = new Map((await FundTransactionModel
    .find({ id: { $in: entries.map(e => e.id!) } }, {}, options).lean()).map(tx => [tx.id, tx]));
  const transactions = entries.map(e => recorded.get(e.id!));
  if (entries.some((e, i) => transactions[i]?.playerId !== e.playerId || transactions[i]?.amount !== e.amount)) {
    throw conflict('Lần nạp trước đó đã được ghi vào sổ. Hãy kiểm tra Lịch sử giao dịch rồi chỉ nạp phần còn thiếu!');
  }
  return transactions as FundTransaction[];
}

/**
 * Nạp quỹ cho một hoặc nhiều người: nạp được cho tất cả, hoặc không nạp cho ai.
 * `requestId` do client sinh cho mỗi lần nạp: gửi lại cùng mã thì trả về khoản đã ghi, không cộng tiền lần nữa.
 */
export async function topUp(body: Record<string, unknown>) {
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) {
    throw badRequest(`Danh sách nạp quỹ không hợp lệ (tối đa ${MAX_ITEMS} người/lần)!`);
  }
  const bulkNote = text(body.bulkNote, 200) || 'Nạp quỹ đội bóng';
  if (body.requestId !== undefined && !isSafeId(body.requestId)) throw badRequest('Mã lần nạp quỹ không hợp lệ!');
  const requestId = body.requestId;
  const entries: LedgerEntry[] = body.items.map(record).map((item, index) => ({
    ...(requestId ? { id: `ft_${requestId}_${index}` } : {}),
    playerId: requireId(item.playerId, 'Danh sách nạp quỹ có cầu thủ không hợp lệ!'),
    amount: requireAmount(item.amount, 'Số tiền nạp'),
    type: 'TOPUP',
    note: text(item.note, 200) || bulkNote
  }));

  const { transactions, alreadyRecorded } = await withTransaction(async session => {
    const recorded = requestId ? await findRecordedTopUp(entries, session) : null;
    if (recorded) return { transactions: recorded, alreadyRecorded: true };
    const posted: FundTransaction[] = [];
    for (const entry of entries) posted.push(await postEntry(entry, session));
    return { transactions: posted, alreadyRecorded: false };
  });

  if (!alreadyRecorded) {
    broadcastDataUpdate('funds', `💰 Đã nạp quỹ cho ${transactions.length} thành viên!`, { count: transactions.length });
  }
  return {
    success: true,
    alreadyRecorded,
    message: alreadyRecorded
      ? `Khoản nạp cho ${transactions.length} thành viên đã được ghi từ lần bấm trước, không cộng thêm lần nữa.`
      : `Đã nạp quỹ thành công cho ${transactions.length} thành viên!`,
    updatedCount: transactions.length,
    updatedPlayers: transactions.map(tx => ({
      playerId: tx.playerId, name: tx.playerName, amount: tx.amount, balanceAfter: tx.balanceAfter
    })),
    transactions
  };
}

/**
 * Đặt số dư về một con số cụ thể; phần chênh lệch được ghi vào sổ.
 * `expectedBalance` là số dư Thủ quỹ đang nhìn thấy: khác thực tế thì từ chối để không ghi đè khoản vừa phát sinh.
 */
export async function adjustBalance(body: Record<string, unknown>) {
  const playerId = requireId(body.playerId, 'Thông tin cầu thủ không hợp lệ!');
  const target = body.newBalance === '' || body.newBalance === null ? NaN : Number(body.newBalance);
  if (!Number.isInteger(target) || target < MIN_BALANCE || target > MAX_AMOUNT) {
    throw badRequest(`Số dư phải là số nguyên từ ${vnd(MIN_BALANCE)} đến ${vnd(MAX_AMOUNT)}!`);
  }
  const expected = body.expectedBalance === undefined ? null : Number(body.expectedBalance);
  const note = text(body.reason, 200) || 'Điều chỉnh số dư thủ công';

  const tx = await withTransaction(async session => {
    const player = await PlayerModel.findOne({ id: playerId }, { fundBalance: 1 }, { session: session ?? null }).lean();
    if (!player) throw notFound('Không tìm thấy cầu thủ!');
    const current = player.fundBalance ?? 0;
    if (expected !== null && expected !== current) {
      throw conflict(`Số dư vừa thay đổi thành ${vnd(current)} trong lúc bạn nhập. Hãy kiểm tra rồi điều chỉnh lại!`);
    }
    const diff = target - current;
    return diff === 0 ? null : postEntry({ playerId, amount: diff, type: 'ADJUSTMENT', note }, session);
  });
  if (!tx) return { success: true, message: 'Số dư không thay đổi.', balanceBefore: target, balanceAfter: target, diff: 0 };

  broadcastDataUpdate('funds', `⚖️ Số dư quỹ của "${tx.playerName}" vừa được điều chỉnh!`);
  return {
    success: true,
    message: `Đã cập nhật số dư của ${tx.playerName} thành ${vnd(tx.balanceAfter)}`,
    balanceBefore: tx.balanceBefore,
    balanceAfter: tx.balanceAfter,
    diff: tx.amount
  };
}

/** Hoàn tác một giao dịch bằng bút toán đảo. Giao dịch gốc vẫn còn trong lịch sử. */
export async function reverseTransaction(id: string) {
  const { refund, match } = await withTransaction(async session => {
    const original = await FundTransactionModel.findOne({ id }, {}, { session: session ?? null }).lean();
    if (!original) throw notFound('Không tìm thấy giao dịch!');
    if (original.type === 'REFUND') throw conflict('Không thể hoàn tác một giao dịch hoàn tiền!');
    if ((await reversedIds([id], session)).has(id)) throw conflict('Giao dịch này đã được hoàn tác trước đó!');

    const refundTx = await postEntry({
      id: refundIdOf(id),
      playerId: original.playerId,
      amount: -original.amount,
      type: 'REFUND',
      note: `Hoàn tác: ${original.note || original.type}`.slice(0, 200),
      matchId: original.matchId ?? '',
      matchOpponent: original.matchOpponent ?? ''
    }, session);
    return {
      refund: refundTx,
      match: original.type === 'MATCH_DEDUCT' ? await reopenPayment(original, session) : null
    };
  });

  broadcastDataUpdate('funds', `↩️ Đã hoàn tác một giao dịch của ${refund.playerName || 'thành viên'}!`,
    match ? { matchId: match.id } : {});
  return {
    success: true,
    message: `Đã hoàn tác giao dịch! Số dư hiện tại của ${refund.playerName || 'cầu thủ'}: ${vnd(refund.balanceAfter)}`,
    newBalance: refund.balanceAfter,
    reversedTransactionId: id,
    refund,
    match
  };
}

/** Tiền đã trả lại ví thì suất tương ứng của trận trở lại chưa nộp (kể cả suất khách được bảo lãnh). */
async function reopenPayment(deduction: FundTransaction, session: ClientSession | undefined) {
  if (!deduction.matchId) return null;
  const match = await MatchModel.findOne({ id: deduction.matchId }, {}, { session: session ?? null }).lean();
  if (!match) return null;

  const finance = financeOf(match);
  const covered = coveredPlayerId(deduction, finance.payments);
  const payment = finance.payments.find(p => p.playerId === covered);
  // Chỉ mở lại khoản do trừ ví tạo ra; khoản đã được nộp bằng cách khác thì giữ nguyên.
  if (!payment?.isPaid || !payment.note?.startsWith('Trừ vào ví')) return null;

  markUnpaid(payment);
  const updated = await MatchModel.findOneAndUpdate(
    { id: match.id }, { $set: { finance } }, { returnDocument: 'after', session: session ?? null }
  ).lean();
  return toMatchView(updated!);
}
