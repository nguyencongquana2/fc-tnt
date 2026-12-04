/** Trả lời về số dư và lịch sử quỹ. Chỉ được gọi sau khi đã kiểm tra quyền xem quỹ. */

import { listBalances, summarizeTransactions, vnd } from '../funds/fund.service.ts';
import type { Answer, ToolCall } from './assistant.types.ts';
import { displayName } from './mentions.ts';
import { periodLabel } from './vietnamese.ts';

const HISTORY_SIZE = 8;
const LIST_SIZE = 15;

const vnDate = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric'
});

const signed = (amount: number) => `${amount > 0 ? '+' : ''}${vnd(amount)}`;

export async function answerBalance(call: ToolCall, playerIds: string[]): Promise<Answer> {
  const { summary, players } = await listBalances();

  if (playerIds.length > 0) {
    const asked = players.filter(p => playerIds.includes(p.id));
    if (asked.length === 0) return { text: 'Người này là khách nên không có ví quỹ. Tiền sân của khách do người bảo lãnh trả.' };
    return {
      text: asked.map(p => `💰 Số dư của **${displayName(p)}**: **${vnd(p.fundBalance)}**${
        p.fundBalance < 0 ? ` – đang nợ quỹ ${vnd(-p.fundBalance)}` : ''}`).join('\n'),
      suggestions: asked.length === 1
        ? [`Lịch sử trừ tiền của ${displayName(asked[0]!)}`, `${displayName(asked[0]!)} đã nạp bao nhiêu?`]
        : [],
      tab: 'funds'
    };
  }

  const debtors = players.filter(p => p.fundBalance < 0).sort((a, b) => a.fundBalance - b.fundBalance);
  if (call.scope === 'debtors') {
    if (debtors.length === 0) return { text: '✅ Không có ai đang âm quỹ.', suggestions: ['Quỹ đội còn bao nhiêu?'], tab: 'funds' };
    const more = debtors.length > LIST_SIZE ? `\n… và ${debtors.length - LIST_SIZE} người nữa.` : '';
    return {
      text: `🔴 **${debtors.length} người đang âm quỹ**, tổng ${vnd(summary.negativeFund)}:\n${
        debtors.slice(0, LIST_SIZE).map(p => `• ${displayName(p)}: **${vnd(p.fundBalance)}**`).join('\n')}${more}`,
      suggestions: ['Quỹ đội còn bao nhiêu?'],
      tab: 'funds'
    };
  }
  return {
    text: `💰 **Quỹ đội hiện còn ${vnd(summary.totalFund)}**\n`
      + `• Tổng các ví còn tiền: ${vnd(summary.positiveFund)}\n`
      + `• Đang âm: ${vnd(summary.negativeFund)} (${debtors.length} người)\n`
      + `• Số thành viên có ví: ${summary.playerCount}`,
    suggestions: ['Ai đang nợ quỹ?', 'Lịch sử trừ tiền của cả đội'],
    tab: 'funds'
  };
}

export async function answerHistory(call: ToolCall, player: { id: string; name: string } | null): Promise<Answer> {
  const { transactions, count, totalIn, totalOut } = await summarizeTransactions({
    playerId: player?.id, kind: call.kind, period: call.period, limit: HISTORY_SIZE
  });
  const owner = player ? `của **${player.name}**` : 'của **cả đội**';
  const what = call.kind === 'out' ? 'trừ tiền' : call.kind === 'in' ? 'nạp tiền' : 'giao dịch';
  const when = periodLabel(call.period);
  const suggestions = [
    ...(player ? [`Số dư của ${player.name}`] : ['Quỹ đội còn bao nhiêu?']),
    ...(call.period ? [] : ['Còn tháng này?'])
  ];
  if (count === 0) return { text: `Không có lượt ${what} nào ${owner}, ${when}.`, suggestions, tab: 'funds' };

  const lines = transactions.map(tx => {
    const reason = tx.note || (tx.matchOpponent ? `Trận gặp ${tx.matchOpponent}` : '');
    return `• ${tx.createdAt ? vnDate.format(tx.createdAt) : '?'}: **${signed(tx.amount)}**`
      + `${player ? '' : ` – ${tx.playerName ?? ''}`}${reason ? ` – ${reason}` : ''}${tx.isReversed ? ' (đã hoàn tác)' : ''}`;
  });
  const totals = [
    ...(call.kind !== 'in' ? [`đã trừ **${vnd(totalOut)}**`] : []),
    ...(call.kind !== 'out' ? [`đã cộng **${vnd(totalIn)}**`] : [])
  ];
  return {
    text: `📒 **${count} lượt ${what}** ${owner}, ${when}: ${totals.join(', ')}.\n`
      + `${count > lines.length ? `${lines.length} lượt mới nhất:\n` : ''}${lines.join('\n')}`,
    suggestions,
    tab: 'funds'
  };
}
