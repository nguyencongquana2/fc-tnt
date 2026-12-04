import type { Match, MatchFinance } from '../../shared/types.ts';

const EMPTY_FINANCE: MatchFinance = {
  totalAmount: 0, pitchFee: 0, waterFee: 0, otherFee: 0,
  payerPlayerId: '', payerName: '', payerBankCode: 'MB', payerAccountNumber: '', payerAccountName: '',
  splitAmountPerPerson: 0, note: '', payments: []
};

export function financeOf(match: Pick<Match, 'finance'>): MatchFinance {
  return { ...EMPTY_FINANCE, ...match.finance, payments: match.finance?.payments ?? [] };
}

/** Đọc bằng .lean() không có giá trị mặc định của Mongoose nên bổ sung tại đây. */
export function toMatchView(match: Match & { _id?: unknown; __v?: unknown }): Match {
  const { _id, __v, ...rest } = match;
  return {
    time: '19:30', venue: 'Sân bóng', type: '7', formation: '3-1-2',
    homeScore: 0, awayScore: 0, result: 'DRAW', note: '',
    ...rest,
    playerStats: rest.playerStats ?? [],
    finance: financeOf(rest)
  };
}
