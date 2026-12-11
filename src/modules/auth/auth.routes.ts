import { Router } from 'express';
import { loginRateLimiter } from '../../middlewares/rate-limiter.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { badRequest, HttpError, route } from '../../shared/errors.ts';
import { text } from '../../shared/validate.ts';
import {
  playerSessionOf, requireAdmin, requirePlayer, requireTreasurer, viewerOf
} from './auth.middleware.ts';
import {
  changePlayerPassword, getOwnProfile, loginPlayer, provisionAccount, updateOwnProfile
} from './auth.service.ts';
import { changePin, loginWithPin } from './pin-roles.ts';
import type { PinRole } from './pin-roles.ts';

const LOGIN_MESSAGES: Record<PinRole, string> = {
  admin: 'Đăng nhập Quản trị viên thành công! Bạn có toàn quyền quản lý đội bóng.',
  treasurer: 'Đăng nhập Thủ Quỹ thành công! Đã mở quyền quản lý sổ quỹ và số dư ví.',
  viewer: 'Đã mở sổ quỹ ở chế độ chỉ xem: số dư và lịch sử giao dịch của cả đội.'
};

/** Thử mã PIN lần lượt với các vai trò được phép của endpoint. */
const pinLogin = (roles: PinRole[]) => route(async (req, res) => {
  const pin = text(req.body?.pin, 100);
  if (!pin) throw badRequest('Vui lòng nhập mã PIN!');
  for (const role of roles) {
    const token = await loginWithPin(role, pin);
    if (token) return res.json({ success: true, role, token, message: LOGIN_MESSAGES[role] });
  }
  throw new HttpError(401, 'Mã PIN không chính xác! Vui lòng kiểm tra lại.');
});

function readNewPin(body: unknown): string {
  const newPin = text((body as { newPin?: unknown } | undefined)?.newPin, 100);
  if (newPin.length < 4) throw badRequest('Mã PIN mới phải có ít nhất 4 ký tự!');
  return newPin;
}

const pinChange = (role: PinRole) => route(async (req, res) => {
  const token = await changePin(role, readNewPin(req.body));
  res.json({ success: true, token, message: 'Đã đổi mã PIN thành công! Mã PIN đã được mã hóa an toàn.' });
});

export function createAuthRouter(): Router {
  const router = Router();

  router.post('/login', loginRateLimiter, pinLogin(['admin']));
  router.post('/treasurer/login', loginRateLimiter, pinLogin(['treasurer']));
  router.post('/fund-viewer/login', loginRateLimiter, pinLogin(['viewer']));
  router.post('/pin-login', loginRateLimiter, pinLogin(['admin', 'treasurer', 'viewer']));

  // Đổi PIN bị từ chối khi trùng PIN vai trò khác, nên cũng tính vào giới hạn sai như đăng nhập.
  router.post('/change-pin', loginRateLimiter, requireAdmin, requireDatabase, pinChange('admin'));
  router.post('/treasurer/change-pin', loginRateLimiter, requireTreasurer, requireDatabase, pinChange('treasurer'));
  // Mã "Xem quỹ" do Quản trị viên đặt cho cả đội. Đổi mã là mọi máy đang xem quỹ bằng mã cũ bị đăng xuất.
  router.post('/fund-viewer/change-pin', loginRateLimiter, requireAdmin, requireDatabase, route(async (req, res) => {
    await changePin('viewer', readNewPin(req.body));
    res.json({ success: true, message: 'Đã đặt mã Xem quỹ mới! Mọi máy đang dùng mã cũ sẽ phải nhập lại.' });
  }));

  router.get('/check', route(async (req, res) => res.json({ isAdmin: (await viewerOf(req)).isAdmin })));
  router.get('/treasurer/check', route(async (req, res) => res.json({ isTreasurer: (await viewerOf(req)).isTreasurer })));
  router.get('/fund-viewer/check', route(async (req, res) => res.json({ isFundViewer: (await viewerOf(req)).isFundViewer })));

  router.post('/player/login', loginRateLimiter, requireDatabase, route(async (req, res) => {
    res.json(await loginPlayer(req.body?.username, req.body?.password));
  }));
  router.post('/player/change-password', requirePlayer, requireDatabase, route(async (req, res) => {
    const { playerId } = await playerSessionOf(req);
    res.json(await changePlayerPassword(playerId, req.body?.currentPassword, req.body?.newPassword));
  }));
  router.post('/player/provision', requireAdmin, requireDatabase, route(async (req, res) => {
    res.json(await provisionAccount(req.body ?? {}));
  }));
  router.get('/player/me', requirePlayer, requireDatabase, route(async (req, res) => {
    res.json(await getOwnProfile((await playerSessionOf(req)).playerId));
  }));
  router.put('/player/profile', requirePlayer, requireDatabase, route(async (req, res) => {
    res.json(await updateOwnProfile((await playerSessionOf(req)).playerId, req.body ?? {}));
  }));

  return router;
}
