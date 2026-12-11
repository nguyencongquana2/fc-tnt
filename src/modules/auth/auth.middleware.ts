/** Nhận diện người gọi và chặn theo quyền. Mọi module dùng chung file này. */

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isDatabaseConnected } from '../../db/connection.ts';
import { PlayerModel } from '../../db/models.ts';
import { HttpError, unauthorized } from '../../shared/errors.ts';
import { verifyPinToken } from './pin-roles.ts';
import { readPlayerToken } from './player-session.ts';
import type { PlayerSession } from './player-session.ts';

export interface Viewer {
  isAdmin: boolean;
  isTreasurer: boolean;
  /** Đăng nhập bằng mã "Xem quỹ" chung của đội: chỉ đọc sổ quỹ, không phải thành viên. */
  isFundViewer: boolean;
  player: PlayerSession | null;
}

const viewers = new WeakMap<Request, Promise<Viewer>>();

async function activePlayerSession(token: unknown): Promise<PlayerSession | null> {
  const session = readPlayerToken(token);
  if (!session || !isDatabaseConnected()) return session;
  // Tài khoản bị khóa hoặc bị xóa thì token cũ hết tác dụng ngay, không phải đợi hết hạn.
  const active = await PlayerModel.exists({ id: session.playerId, accountStatus: { $ne: 'locked' } });
  return active ? session : null;
}

/** Danh tính của người gọi; chỉ kiểm tra token một lần cho mỗi request. */
export function viewerOf(req: Request): Promise<Viewer> {
  let viewer = viewers.get(req);
  if (!viewer) {
    viewer = Promise.all([
      verifyPinToken('admin', req.headers['x-admin-token']),
      verifyPinToken('treasurer', req.headers['x-treasurer-token']),
      verifyPinToken('viewer', req.headers['x-fund-viewer-token']),
      activePlayerSession(req.headers['x-player-token'])
    ]).then(([isAdmin, isTreasurer, isFundViewer, player]) => ({ isAdmin, isTreasurer, isFundViewer, player }));
    viewers.set(req, viewer);
  }
  return viewer;
}

/** Thành viên thấy thông tin riêng của đội. Mã "Xem quỹ" cố ý không tính, vì mã chung dễ lọt ra ngoài. */
export function isMember(viewer: Viewer): boolean {
  return viewer.isAdmin || viewer.isTreasurer || viewer.player !== null;
}

/** Đọc số dư và lịch sử quỹ: thành viên, hoặc người có mã "Xem quỹ". */
export function canReadFunds(viewer: Viewer): boolean {
  return isMember(viewer) || viewer.isFundViewer;
}

function guard(allowed: (viewer: Viewer) => boolean, denied: () => HttpError): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    viewerOf(req).then(viewer => next(allowed(viewer) ? undefined : denied()), next);
  };
}

export const requireAdmin = guard(
  viewer => viewer.isAdmin,
  () => unauthorized('Yêu cầu quyền Quản trị viên! Vui lòng đăng nhập mã PIN để thực hiện thao tác này.')
);

export const requireTreasurer = guard(
  viewer => viewer.isTreasurer,
  () => unauthorized('Yêu cầu quyền Thủ Quỹ độc quyền! Quản trị viên thông thường không có quyền can thiệp quỹ.',
    { requireTreasurerAuth: true })
);

export const requireAdminOrTreasurer = guard(
  viewer => viewer.isAdmin || viewer.isTreasurer,
  () => unauthorized('Yêu cầu quyền Quản trị viên hoặc Thủ quỹ để thực hiện thao tác này!')
);

export const requireAdminOrPlayer = guard(
  viewer => viewer.isAdmin || viewer.player !== null,
  () => unauthorized('Vui lòng đăng nhập (mã PIN Quản trị viên hoặc Tài khoản Cầu thủ) để thực hiện thao tác này!')
);

export const requirePlayer = guard(
  viewer => viewer.player !== null,
  () => unauthorized('Phiên đăng nhập thành viên đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại!',
    { requirePlayerLogin: true })
);

/** Phiên cầu thủ của request đã đi qua requirePlayer. */
export async function playerSessionOf(req: Request): Promise<PlayerSession> {
  return (await viewerOf(req)).player!;
}
