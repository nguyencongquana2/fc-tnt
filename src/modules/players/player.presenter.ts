/** Quyết định ai được xem trường nào của cầu thủ. passwordHash không bao giờ rời khỏi máy chủ. */

import { isGuestPlayer, PRIVATE_FIELDS } from '../../shared/shared-utils.ts';
import type { Player } from '../../shared/types.ts';

type Stored = Player & { _id?: unknown; __v?: unknown };

export type PublicPlayer = Omit<Player, 'passwordHash'>;

/** Bản đầy đủ. Đọc bằng .lean() không có giá trị mặc định của Mongoose nên bổ sung tại đây. */
export function toMemberView(player: Stored): PublicPlayer {
  const { passwordHash: _hash, _id, __v, ...rest } = player;
  return {
    nickname: '', position: 'FW', avatar: '', phone: '',
    bankCode: '', bankAccountNumber: '', bankAccountName: '', note: '',
    invitedBy: '', jerseyColor: '', username: '', mustChangePassword: false, role: 'player',
    fundBalance: 0, accountStatus: 'unprovisioned', preferredFoot: 'R', height: 0, weight: 0, bio: '',
    ...rest,
    isGuest: rest.isGuest ?? isGuestPlayer(rest)
  };
}

export function areFundBalancesPublic(): boolean {
  return process.env.PUBLIC_FUND_BALANCES === 'true';
}

export function toPublicView(player: Stored): PublicPlayer {
  const view = toMemberView(player);
  for (const field of PRIVATE_FIELDS) {
    if (field === 'fundBalance' && areFundBalancesPublic()) continue;
    delete view[field];
  }
  return view;
}
