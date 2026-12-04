/**
 * Quy tắc tiền sân của một trận (hàm thuần, không truy cập database).
 *
 * Nguyên tắc: cấu hình chia tiền do client gửi lên, còn trạng thái ĐÃ NỘP do server giữ.
 * Màn hình mở từ trước có thể đang hiển thị dữ liệu cũ; nếu tin vào isPaid của client thì lưu cấu hình
 * sẽ xóa mất khoản vừa được webhook ngân hàng hoặc trừ ví ghi nhận.
 */

import { badRequest } from '../../shared/errors.ts';
import type { MatchFinance, Payment } from '../../shared/types.ts';
import { integer, isSafeId, record, text } from '../../shared/validate.ts';

export const PAYER_NOTE = 'Đã ứng tiền sân';
export const WALLET_NOTE = 'Trừ vào ví quỹ đội';

const MAX_AMOUNT = 1_000_000_000;
const MAX_PAYMENTS = 100;

const money = (value: unknown) => integer(value, { min: 0, max: MAX_AMOUNT, fallback: 0 });

export function markUnpaid(payment: Payment): void {
  payment.isPaid = false;
  payment.paidAt = null;
  payment.note = '';
}

export function markPaid(payment: Payment, note = payment.note ?? ''): void {
  payment.isPaid = true;
  payment.paidAt = new Date();
  payment.note = note;
}

/** Người ứng tiền luôn ở trạng thái đã nộp; người từng ứng tiền mà bị đổi thì trở lại chưa nộp. */
function applyPayerRule(payment: Payment, payerPlayerId: string): void {
  const isPayer = payment.playerId === payerPlayerId;
  if (isPayer && !payment.isPaid) markPaid(payment, PAYER_NOTE);
  else if (!isPayer && payment.isPaid && payment.note === PAYER_NOTE) markUnpaid(payment);
}

export function mergeFinance(current: MatchFinance, input: unknown): MatchFinance {
  const body = record(input);
  const has = (field: string) => body[field] !== undefined;
  const merged: MatchFinance = {
    totalAmount: has('totalAmount') ? money(body.totalAmount) : current.totalAmount,
    pitchFee: has('pitchFee') ? money(body.pitchFee) : current.pitchFee,
    waterFee: has('waterFee') ? money(body.waterFee) : current.waterFee,
    otherFee: has('otherFee') ? money(body.otherFee) : current.otherFee,
    payerPlayerId: has('payerPlayerId') ? text(body.payerPlayerId, 80) : current.payerPlayerId,
    payerName: has('payerName') ? text(body.payerName, 100) : current.payerName,
    payerBankCode: has('payerBankCode') ? text(body.payerBankCode, 20).replace(/\W/g, '') : current.payerBankCode,
    payerAccountNumber: has('payerAccountNumber')
      ? text(body.payerAccountNumber, 40).replace(/[^\w.-]/g, '')
      : current.payerAccountNumber,
    payerAccountName: has('payerAccountName') ? text(body.payerAccountName, 100) : current.payerAccountName,
    splitAmountPerPerson: has('splitAmountPerPerson') ? money(body.splitAmountPerPerson) : current.splitAmountPerPerson,
    note: has('note') ? text(body.note, 1000) : current.note,
    payments: current.payments
  };

  if (has('payments')) {
    if (!Array.isArray(body.payments) || body.payments.length > MAX_PAYMENTS) {
      throw badRequest('Danh sách đóng tiền không hợp lệ!');
    }
    const recorded = new Map(current.payments.map(p => [p.playerId, p]));
    const payments = new Map<string, Payment>();
    for (const item of body.payments.map(record)) {
      if (!isSafeId(item.playerId)) throw badRequest('ID cầu thủ trong danh sách đóng tiền không hợp lệ!');
      const previous = recorded.get(item.playerId);
      payments.set(item.playerId, {
        playerId: item.playerId,
        playerName: text(item.playerName, 100) || previous?.playerName || '',
        amount: money(item.amount),
        isPaid: previous?.isPaid ?? false,
        paidAt: previous?.paidAt ?? null,
        note: previous?.note ?? ''
      });
    }
    merged.payments = [...payments.values()];
  }

  for (const payment of merged.payments) applyPayerRule(payment, merged.payerPlayerId);
  return merged;
}
