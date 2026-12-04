/**
 * Sổ cái quỹ: mã giao dịch và quan hệ giữa các giao dịch.
 *
 * Lịch sử không bao giờ bị xóa. Hoàn tác một giao dịch = ghi thêm giao dịch REFUND mang mã "rf_<mã gốc>";
 * chỉ mục unique trên "id" bảo đảm mỗi giao dịch chỉ hoàn tác được một lần.
 *
 * Khi trừ ví người bảo lãnh thay cho khách, mã giao dịch có hậu tố ".for.<id khách>" để biết chính xác
 * suất của ai đã được trả mà không phải thêm trường mới vào database.
 */

import crypto from 'node:crypto';
import type { ClientSession } from 'mongoose';
import { FundTransactionModel } from '../../db/models.ts';
import type { FundTransaction, Payment } from '../../shared/types.ts';

const COVERS = '.for.';
const REFUND_PREFIX = 'rf_';

export function newTransactionId(coveredPlayerId?: string): string {
  const id = `ft_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return coveredPlayerId ? `${id}${COVERS}${coveredPlayerId}` : id;
}

export const refundIdOf = (transactionId: string) => `${REFUND_PREFIX}${transactionId}`;

/**
 * Giao dịch trừ tiền sân này trả cho suất của ai trong danh sách đóng tiền?
 * Giao dịch cũ chưa có hậu tố thì dò theo tên khách trong ghi chú; không chắc chắn thì trả về null.
 */
export function coveredPlayerId(tx: FundTransaction, payments: Payment[]): string | null {
  const marker = tx.id.indexOf(COVERS);
  if (marker !== -1) return tx.id.slice(marker + COVERS.length);

  if (tx.note?.includes('(Bảo lãnh cho khách ')) {
    const guestName = tx.note.match(/\(Bảo lãnh cho khách (.+)\)$/)?.[1];
    const sameName = payments.filter(p => p.playerName === guestName);
    return sameName.length === 1 ? sameName[0]!.playerId : null;
  }
  return tx.playerId;
}

/** Trong các mã giao dịch đã cho, những mã nào đã được hoàn tác. */
export async function reversedIds(ids: string[], session?: ClientSession): Promise<Set<string>> {
  const refunds = await FundTransactionModel
    .find({ id: { $in: ids.map(refundIdOf) } }, { id: 1 }, { session: session ?? null })
    .lean();
  return new Set(refunds.map(r => r.id.slice(REFUND_PREFIX.length)));
}

/** Những suất của trận đã được trừ vào ví và chưa hoàn tác. */
export async function walletPaidPlayerIds(
  matchId: string, payments: Payment[], session?: ClientSession
): Promise<Set<string>> {
  const deductions = await FundTransactionModel
    .find({ matchId, type: 'MATCH_DEDUCT' }, {}, { session: session ?? null })
    .lean();
  const reversed = await reversedIds(deductions.map(tx => tx.id), session);
  const covered = deductions.filter(tx => !reversed.has(tx.id)).map(tx => coveredPlayerId(tx, payments));
  return new Set(covered.filter(id => id !== null));
}
