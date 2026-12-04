/** Trừ tiền sân vào ví: mỗi thành viên trả suất của mình, khách được bảo lãnh thì trừ ví người bảo lãnh. */

import { withTransaction } from '../../db/connection.ts';
import { MatchModel, PlayerModel } from '../../db/models.ts';
import { badRequest, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isGuestPlayer } from '../../shared/shared-utils.ts';
import type { FundTransaction, MatchFinance, Payment, Player } from '../../shared/types.ts';
import { isSafeId, record, requireId, text } from '../../shared/validate.ts';
import { markPaid, WALLET_NOTE } from '../matches/match-finance.ts';
import { financeOf, toMatchView } from '../matches/match.presenter.ts';
import { newTransactionId, walletPaidPlayerIds } from './fund-ledger.ts';
import { MAX_ITEMS, postEntry, requireAmount } from './fund.service.ts';

interface Share {
  /** Suất của ai trong danh sách đóng tiền. */
  coveredId: string;
  /** Trừ vào ví của ai. */
  walletId: string;
}

function parseShares(body: Record<string, unknown>): Share[] {
  const shares = new Map<string, Share>();
  for (const id of Array.isArray(body.participantIds) ? body.participantIds : []) {
    if (isSafeId(id)) shares.set(id, { coveredId: id, walletId: id });
  }
  for (const item of (Array.isArray(body.sponsoredGuests) ? body.sponsoredGuests : []).map(record)) {
    if (isSafeId(item.guestPlayerId) && isSafeId(item.sponsorPlayerId)) {
      shares.set(item.guestPlayerId, { coveredId: item.guestPlayerId, walletId: item.sponsorPlayerId });
    }
  }
  if (shares.size === 0) throw badRequest('Danh sách cầu thủ trừ tiền không được để trống!');
  if (shares.size > MAX_ITEMS) throw badRequest(`Tổng số người trừ ví không được vượt quá ${MAX_ITEMS} người/lần!`);
  return [...shares.values()];
}

function paymentFor(finance: MatchFinance, player: Player, amount: number): Payment {
  let payment = finance.payments.find(p => p.playerId === player.id);
  if (!payment) {
    payment = { playerId: player.id, playerName: player.name, amount, isPaid: false, paidAt: null, note: '' };
    finance.payments.push(payment);
  }
  return payment;
}

export async function deductMatch(body: Record<string, unknown>) {
  const matchId = requireId(body.matchId, 'Vui lòng chọn trận đấu cần trừ tiền sân!');
  const amount = requireAmount(body.splitAmount, 'Số tiền chia mỗi người');
  const shares = parseShares(body);

  const { transactions, match, guestCount } = await withTransaction(async session => {
    const options = { session: session ?? null };
    // Đọc lại trong transaction: hai lần bấm đồng thời thì lần sau sẽ thấy mọi người đã nộp.
    const current = await MatchModel.findOne({ id: matchId }, {}, options).lean();
    if (!current) throw notFound('Không tìm thấy trận đấu! Vui lòng lưu trận trước khi trừ tiền sân.');

    const finance = financeOf(current);
    const ids = shares.flatMap(s => [s.coveredId, s.walletId]);
    const players = new Map((await PlayerModel.find({ id: { $in: ids } }, {}, options)
      .select('id name nickname number avatar note isGuest invitedBy jerseyColor').lean()).map(p => [p.id, p]));
    const alreadyDeducted = await walletPaidPlayerIds(matchId, finance.payments, session);
    const note = text(body.note, 160) || `Tiền sân trận vs ${current.opponent}`;

    const posted: FundTransaction[] = [];
    let guests = 0;
    let changed = false;
    for (const { coveredId, walletId } of shares) {
      const covered = players.get(coveredId);
      const wallet = players.get(walletId);
      if (!covered || !wallet || isGuestPlayer(wallet)) continue; // Khách không có ví
      if (coveredId === finance.payerPlayerId) continue;
      if (finance.payments.some(p => p.playerId === coveredId && p.isPaid)) continue;

      const isSponsored = coveredId !== walletId;
      if (!alreadyDeducted.has(coveredId)) {
        posted.push(await postEntry({
          id: newTransactionId(isSponsored ? coveredId : undefined),
          playerId: walletId,
          amount: -amount,
          type: 'MATCH_DEDUCT',
          note: isSponsored ? `${note} (Bảo lãnh cho khách ${covered.name})`.slice(0, 200) : note,
          matchId,
          matchOpponent: current.opponent
        }, session));
        if (isSponsored) guests++;
      }
      markPaid(paymentFor(finance, covered, amount), isSponsored
        ? `Trừ vào ví người bảo lãnh (${wallet.nickname || wallet.name})`
        : WALLET_NOTE);
      changed = true;
    }

    const updated = changed
      ? await MatchModel.findOneAndUpdate({ id: matchId }, { $set: { finance } }, { ...options, returnDocument: 'after' }).lean()
      : current;
    return { transactions: posted, match: toMatchView(updated!), guestCount: guests };
  });

  const wallets = new Map<string, { playerId: string; name: string; deducted: number; balanceAfter: number }>();
  for (const tx of transactions) {
    wallets.set(tx.playerId, {
      playerId: tx.playerId,
      name: tx.playerName ?? '',
      deducted: (wallets.get(tx.playerId)?.deducted ?? 0) - tx.amount,
      balanceAfter: tx.balanceAfter
    });
  }
  const updatedPlayers = [...wallets.values()];
  const summary = `${updatedPlayers.length} thành viên (${guestCount} suất khách bảo lãnh)`;

  if (transactions.length > 0) {
    broadcastDataUpdate('funds', `⚽ Đã trừ tiền sân vào ví quỹ cho ${summary}!`, {
      count: updatedPlayers.length, sponsoredGuestsCount: guestCount, matchId
    });
  }
  return {
    success: true,
    message: transactions.length > 0
      ? `Đã trừ tiền sân vào ví quỹ thành công cho ${summary}!`
      : 'Không có thành viên hay khách có bảo lãnh nào cần trừ ví (tất cả đã nộp)!',
    count: updatedPlayers.length,
    sponsoredGuestsCount: guestCount,
    updatedPlayers,
    transactions,
    match
  };
}
