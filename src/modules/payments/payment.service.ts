/**
 * Đối soát tiền sân tự động từ webhook biến động số dư (Casso).
 * Chỉ ghi nhận khi xác định được DUY NHẤT một người, đúng trận và đủ tiền.
 * Mọi trường hợp mơ hồ được báo cho quản trị viên / thủ quỹ xác nhận tay.
 */

import { withTransaction } from '../../db/connection.ts';
import { MatchModel, PlayerModel, ProcessedPaymentModel } from '../../db/models.ts';
import { broadcastDataUpdate, emit, emitToRoom, MANAGERS_ROOM } from '../../shared/realtime.ts';
import { findPlayerByMemo, parsePaymentMemo } from '../../shared/shared-utils.ts';
import type { ParsedMemo } from '../../shared/shared-utils.ts';
import type { Match, Player } from '../../shared/types.ts';
import { record, text } from '../../shared/validate.ts';
import { markPaid } from '../matches/match-finance.ts';
import { financeOf } from '../matches/match.presenter.ts';

export interface BankTransfer {
  transactionId: string;
  amount: number;
  description: string;
  paidAt: Date;
}

export type ReconcileResult =
  | { status: 'PAID'; matchId: string; playerId: string; playerName: string; amount: number }
  | { status: 'DUPLICATE' | 'NOT_OURS' }
  | { status: 'NEEDS_REVIEW'; reason: string };

const RECENT_MATCHES = 10;

/** Ngân hàng gửi "2026-09-10 20:15:00" theo giờ Việt Nam và không kèm múi giờ. */
function parseBankTime(value: unknown): Date {
  const raw = text(value, 40);
  if (!raw) return new Date();
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(raw);
  const date = new Date(hasZone ? raw : `${raw.replace(' ', 'T')}${raw.length > 10 ? '+07:00' : ''}`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function parseTransfer(value: unknown): BankTransfer | null {
  const item = record(value);
  const amount = Math.trunc(Number(item.amount));
  const description = text(item.description, 500);
  if (!(amount > 0) || !description) return null; // Bỏ qua tiền ra và giao dịch không có nội dung
  return {
    transactionId: text(item.tid, 120) || text(item.id, 120),
    amount,
    description,
    paidAt: parseBankTime(item.when)
  };
}

const unpaidIds = (match: Match) =>
  new Set(financeOf(match).payments.filter(p => !p.isPaid).map(p => p.playerId));

async function candidateMatches(memo: ParsedMemo): Promise<Match[]> {
  if (memo.matchCode) {
    const ids = [memo.matchCode, `m_${memo.matchCode}`, `match_${memo.matchCode}`];
    return MatchModel.find({ id: { $in: ids } }).lean();
  }
  if (memo.matchDate) return MatchModel.find({ date: memo.matchDate }).lean();
  return MatchModel.find().sort({ date: -1, createdAt: -1 }).limit(RECENT_MATCHES).lean();
}

/** Trùng số áo hoặc trùng tên thì chỉ xét những người còn nợ trong các trận đang xét. */
function identifyPlayer(memo: ParsedMemo, players: Player[], matches: Match[]): Player | null {
  const first = findPlayerByMemo(memo, players);
  if (first.player || first.reason === 'NOT_FOUND') return first.player;
  const owing = new Set(matches.flatMap(m => [...unpaidIds(m)]));
  return findPlayerByMemo(memo, players.filter(p => owing.has(p.id))).player;
}

export async function reconcileTransfer(transfer: BankTransfer): Promise<ReconcileResult> {
  const memo = parsePaymentMemo(transfer.description);
  if (!memo) return { status: 'NOT_OURS' };
  if (transfer.transactionId && await ProcessedPaymentModel.exists({ transactionId: transfer.transactionId })) {
    return { status: 'DUPLICATE' };
  }

  const [players, matches] = await Promise.all([
    PlayerModel.find().select('id name nickname username number').lean(),
    candidateMatches(memo)
  ]);
  if (matches.length === 0) return review(transfer, 'Không tìm thấy trận đấu theo nội dung chuyển khoản');

  const player = identifyPlayer(memo, players, matches);
  if (!player) return review(transfer, 'Không xác định được duy nhất một cầu thủ từ nội dung chuyển khoản');

  // Ghi rõ mã trận thì đúng trận đó; không ghi thì lấy trận gần nhất mà người này còn nợ.
  const match = memo.matchCode ? matches[0]! : matches.find(m => unpaidIds(m).has(player.id));
  if (!match) return review(transfer, `${player.name} không còn khoản tiền sân nào chưa nộp`);

  const problem = await recordPayment(transfer, match.id, player);
  if (problem === 'DUPLICATE') return { status: 'DUPLICATE' };
  if (problem) return review(transfer, problem);

  const result = { matchId: match.id, playerId: player.id, playerName: player.name, amount: transfer.amount };
  emit('payment_received', { ...result, timestamp: new Date().toISOString() });
  broadcastDataUpdate('matches',
    `💰 Cầu thủ "${player.name}" vừa nộp tiền sân (${transfer.amount.toLocaleString('vi-VN')}đ)!`, result);
  return { status: 'PAID', ...result };
}

/** Ghi "đã nộp" và "đã xử lý giao dịch" cùng lúc. Trả về lý do nếu không ghi nhận được. */
async function recordPayment(transfer: BankTransfer, matchId: string, player: Player): Promise<string | null> {
  try {
    return await withTransaction(async session => {
      const options = { session: session ?? null };
      const { transactionId } = transfer;
      if (transactionId && await ProcessedPaymentModel.findOne({ transactionId }, {}, options).lean()) return 'DUPLICATE';
      const match = await MatchModel.findOne({ id: matchId }, {}, options).lean();
      if (!match) return 'Trận đấu đã bị xóa';

      const finance = financeOf(match);
      let payment = finance.payments.find(p => p.playerId === player.id);
      if (payment?.isPaid) return `${player.name} đã nộp tiền trận này trước đó`;

      const owed = payment?.amount || finance.splitAmountPerPerson;
      if (!owed) return 'Trận đấu chưa được thiết lập tiền sân';
      if (transfer.amount < owed) {
        return `${player.name} chuyển thiếu: ${transfer.amount.toLocaleString('vi-VN')}đ / ${owed.toLocaleString('vi-VN')}đ`;
      }
      if (!payment) {
        payment = { playerId: player.id, playerName: player.name, amount: owed };
        finance.payments.push(payment);
      }
      markPaid(payment, [payment.note, `Auto Casso${transfer.transactionId ? ` TID: ${transfer.transactionId}` : ''}`]
        .filter(Boolean).join(' • '));
      payment.paidAt = transfer.paidAt;

      if (transfer.transactionId) {
        await ProcessedPaymentModel.create([{
          transactionId: transfer.transactionId, amount: transfer.amount, description: transfer.description
        }], session ? { session } : {});
      }
      await MatchModel.updateOne({ id: matchId }, { $set: { finance } }, session ? { session } : {});
      return null;
    });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) return 'DUPLICATE'; // Webhook gửi trùng cùng lúc
    throw err;
  }
}

function review(transfer: BankTransfer, reason: string): ReconcileResult {
  console.warn(`[Payments] Cần xác nhận tay: ${reason} (giao dịch ${transfer.transactionId || 'không có mã'})`);
  emitToRoom(MANAGERS_ROOM, 'payment_needs_review', {
    reason, amount: transfer.amount, description: transfer.description, timestamp: new Date().toISOString()
  });
  return { status: 'NEEDS_REVIEW', reason };
}
