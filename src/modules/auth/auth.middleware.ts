/** Nhận diện người gọi và chặn theo quyền. Mọi module dùng chung file này. */

import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isDatabaseConnected } from '../../db/connection.ts';
import { PlayerModel } from '../../db/models.ts';
import { HttpError, unauthorized } from '../../shared/errors.ts';
import { isSignedMediaPath } from '../moments/media-signature.ts';
import { verifyPinToken } from './pin-roles.ts';
import { readPlayerToken } from './player-session.ts';
import type { PlayerSession } from './player-session.ts';

export interface Viewer {
  isAdmin: boolean;
  isTreasurer: boolean;
  /** Vào bằng Mã đội dùng chung: xem được web và sổ quỹ, nhưng không phải thành viên. */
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

/** Kiểm tra các token gửi kèm, từ header của request hoặc từ bước bắt tay của Socket.IO (cùng tên khóa). */
export async function identify(tokens: Record<string, unknown>): Promise<Viewer> {
  const [isAdmin, isTreasurer, isFundViewer, player] = await Promise.all([
    verifyPinToken('admin', tokens['x-admin-token']),
    verifyPinToken('treasurer', tokens['x-treasurer-token']),
    verifyPinToken('viewer', tokens['x-fund-viewer-token']),
    activePlayerSession(tokens['x-player-token'])
  ]);
  return { isAdmin, isTreasurer, isFundViewer, player };
}

/** Danh tính của người gọi; chỉ kiểm tra token một lần cho mỗi request. */
export function viewerOf(req: Request): Promise<Viewer> {
  let viewer = viewers.get(req);
  if (!viewer) {
    viewer = identify(req.headers);
    viewers.set(req, viewer);
  }
  return viewer;
}

/** Thành viên thấy thông tin riêng của đội. Mã đội cố ý không tính, vì mã chung dễ lọt ra ngoài. */
export function isMember(viewer: Viewer): boolean {
  return viewer.isAdmin || viewer.isTreasurer || viewer.player !== null;
}

/** Được vào web (gồm cả xem sổ quỹ): thành viên, hoặc người có Mã đội. */
export function hasTeamAccess(viewer: Viewer): boolean {
  return isMember(viewer) || viewer.isFundViewer;
}

/** Những gì người chưa đăng nhập gọi được: trang giới thiệu, đăng nhập, kiểm tra máy chủ. */
const PUBLIC_PATHS = /^\/(?:health|status|landing)$|^\/auth\//;
const PIN_HEADERS = ['x-admin-token', 'x-treasurer-token', 'x-fund-viewer-token'];

/** Cổng chung của /api: mặc định mọi đường dẫn đều cần đăng nhập, route mới thêm cũng tự được khóa. */
export function requireTeamAccess(req: Request, _res: Response, next: NextFunction): void {
  // Thẻ <img>/<video> không gửi được token nên ảnh, video dùng chữ ký nằm trong đường dẫn.
  if (PUBLIC_PATHS.test(req.path) || (req.method === 'GET' && isSignedMediaPath(req.path, req.query))) {
    next();
    return;
  }
  viewerOf(req).then(viewer => {
    if (hasTeamAccess(viewer)) return next();
    // Mã PIN lưu trong database: mất kết nối thì chưa kết luận được, không bắt cả đội đăng nhập lại.
    if (!isDatabaseConnected() && PIN_HEADERS.some(name => req.headers[name])) {
      return next(new HttpError(503, 'Chưa kiểm tra được phiên đăng nhập. Vui lòng thử lại sau!', { retryable: true }));
    }
    next(unauthorized('Vui lòng đăng nhập để vào trang của đội!', { requireAuth: true, requireTeamLogin: true }));
  }, next);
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
