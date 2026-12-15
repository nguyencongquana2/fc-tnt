import type { ClientSession } from 'mongoose';
import { withTransaction } from '../../db/connection.ts';
import { MatchModel } from '../../db/models.ts';
import { readWithSnapshot } from '../../db/read-snapshot.ts';
import { badRequest, conflict, forbidden, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import type { Match, MatchFinance } from '../../shared/types.ts';
import { isSafeId } from '../../shared/validate.ts';
import type { Viewer } from '../auth/auth.middleware.ts';
import { assertNoWalletDeductions, walletPaidPlayerIds } from '../funds/fund-ledger.ts';
import { markPaid, markUnpaid, mergeFinance } from './match-finance.ts';
import { pickMatchFields } from './match.input.ts';
import { financeOf, toMatchView } from './match.presenter.ts';

const MATCH_NOT_FOUND = 'Không tìm thấy trận đấu!';

export async function listMatches(): Promise<Match[]> {
  const matches = await readWithSnapshot('matches', () => MatchModel.find().sort({ createdAt: -1 }).lean());
  return matches.map(toMatchView);
}

/** Tạo trận. Gửi lại cùng một id (do mất phản hồi mạng) sẽ trả về trận đã lưu, không tạo trùng. */
export async function createMatch(body: Record<string, unknown>): Promise<Match> {
  const fields = pickMatchFields(body);
  if (!fields.opponent || !fields.date) throw badRequest('Tên đối thủ và ngày thi đấu là bắt buộc!');
  if (body.id !== undefined && !isSafeId(body.id)) throw badRequest('ID trận đấu không hợp lệ!');

  const id = (body.id as string | undefined) ?? `m_${Date.now()}`;
  const finance = body.finance === undefined ? {} : { finance: mergeFinance(financeOf({}), body.finance) };
  const match = await MatchModel.findOneAndUpdate(
    { id },
    { $setOnInsert: { ...fields, ...finance } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  ).lean();
  broadcastDataUpdate('matches', `⚽ Trận đấu mới gặp "${fields.opponent}" vừa được thêm!`);
  return toMatchView(match!);
}

/** Đọc - sửa - ghi phần tài chính trong một transaction để không ghi đè khoản vừa được nộp. */
async function editFinance(
  id: string,
  edit: (finance: MatchFinance, session: ClientSession | undefined) => MatchFinance | Promise<MatchFinance>,
  fields: Partial<Match> = {}
): Promise<Match> {
  return withTransaction(async session => {
    const current = await MatchModel.findOne({ id }, {}, { session: session ?? null }).lean();
    if (!current) throw notFound(MATCH_NOT_FOUND);
    const finance = await edit(financeOf(current), session);
    const updated = await MatchModel.findOneAndUpdate(
      { id },
      { $set: { ...fields, finance } },
      { returnDocument: 'after', runValidators: true, session: session ?? null }
    ).lean();
    return toMatchView(updated!);
  });
}

export async function updateMatch(id: string, body: Record<string, unknown>, viewer: Viewer): Promise<Match> {
  if (!viewer.isAdmin && body.finance === undefined) {
    throw forbidden('Thủ quỹ chỉ có quyền cập nhật dữ liệu tài chính của trận đấu!');
  }
  const fields = viewer.isAdmin ? pickMatchFields(body) : {};

  let match: Match;
  if (body.finance !== undefined) {
    match = await editFinance(id, finance => mergeFinance(finance, body.finance), fields);
  } else {
    const updated = await MatchModel
      .findOneAndUpdate({ id }, { $set: fields }, { returnDocument: 'after', runValidators: true })
      .lean();
    if (!updated) throw notFound(MATCH_NOT_FOUND);
    match = toMatchView(updated);
  }
  broadcastDataUpdate('matches', `⭐ Thông tin trận gặp "${match.opponent}" vừa được cập nhật!`);
  return match;
}

export async function saveFinance(id: string, body: Record<string, unknown>): Promise<Match> {
  const match = await editFinance(id, finance => mergeFinance(finance, body));
  broadcastDataUpdate('matches', '💰 Tiền sân trận đấu vừa được cập nhật!');
  return match;
}

/** Ghi nhận hoặc hủy trạng thái đã nộp của một người. */
export async function setPaymentStatus(id: string, playerId: string, isPaid: boolean): Promise<Match> {
  const match = await editFinance(id, async (finance, session) => {
    const payment = finance.payments.find(p => p.playerId === playerId);
    if (!payment) throw notFound('Cầu thủ này không có trong danh sách đóng tiền của trận!');
    if (Boolean(payment.isPaid) === isPaid) return finance;

    if (isPaid) {
      markPaid(payment);
    } else {
      if (playerId === finance.payerPlayerId) throw conflict('Người ứng tiền sân luôn ở trạng thái đã nộp!');
      if ((await walletPaidPlayerIds(id, finance.payments, session)).has(playerId)) {
        throw conflict('Khoản này đã trừ vào ví quỹ. Hãy hoàn tác giao dịch trong Lịch sử quỹ để tiền được trả lại ví!');
      }
      markUnpaid(payment);
    }
    return finance;
  });
  broadcastDataUpdate('matches', isPaid ? '💳 Đã ghi nhận nộp tiền sân thành công!' : '💳 Đã hủy trạng thái nộp tiền sân.');
  return match;
}

/** Đánh dấu cả danh sách. Khi đặt lại "chưa nộp", người ứng tiền và các khoản đã trừ ví được giữ nguyên. */
export async function setAllPaymentStatuses(id: string, isPaid: boolean): Promise<Match> {
  const match = await editFinance(id, async (finance, session) => {
    const walletPaid = isPaid ? new Set<string>() : await walletPaidPlayerIds(id, finance.payments, session);
    for (const payment of finance.payments) {
      if (isPaid && !payment.isPaid) markPaid(payment);
      else if (!isPaid && payment.playerId !== finance.payerPlayerId && !walletPaid.has(payment.playerId)) {
        markUnpaid(payment);
      }
    }
    return finance;
  });
  broadcastDataUpdate('matches', isPaid ? '💳 Đã đánh dấu cả đội nộp đủ tiền sân!' : '💳 Đã đặt lại trạng thái nộp tiền sân.');
  return match;
}

export async function deleteMatch(id: string): Promise<void> {
  await withTransaction(async session => {
    const options = session ? { session } : {};
    if (!await MatchModel.exists({ id }).session(session ?? null)) throw notFound(MATCH_NOT_FOUND);
    await assertNoWalletDeductions([id], session);
    await MatchModel.deleteOne({ id }, options);
  });
  broadcastDataUpdate('matches', '🗑️ Một trận đấu vừa được xóa khỏi lịch sử.');
}

export async function deleteAllMatches(): Promise<void> {
  await withTransaction(async session => {
    const ids = (await MatchModel.find({}, { id: 1 }, { session: session ?? null }).lean()).map(m => m.id);
    await assertNoWalletDeductions(ids, session);
    await MatchModel.deleteMany({ id: { $in: ids } }, session ? { session } : {});
  });
  broadcastDataUpdate('matches', '🗑️ Danh sách trận đấu đã được làm mới.');
}
