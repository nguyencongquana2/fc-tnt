import { PlayerModel } from '../../db/models.ts';
import { badRequest, forbidden, HttpError, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isValidAvatar } from '../../shared/shared-utils.ts';
import type { Player } from '../../shared/types.ts';
import { integer, text } from '../../shared/validate.ts';
import { toMemberView } from '../players/player.presenter.ts';
import { birthdayOf } from '../players/player.service.ts';
import { issuePlayerToken } from './player-session.ts';
import { hashSecret, verifySecret } from './secrets.ts';

export async function loginPlayer(rawUsername: unknown, rawPassword: unknown) {
  const username = text(rawUsername, 100);
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (!username || !password) {
    throw badRequest('Vui lòng nhập tên đăng nhập (hoặc số điện thoại) và mật khẩu!');
  }

  const player = await PlayerModel.findOne({ $or: [{ username: username.toLowerCase() }, { phone: username }] });
  if (!player) {
    throw new HttpError(401, 'Tài khoản không tồn tại! Vui lòng kiểm tra lại tên đăng nhập hoặc liên hệ Đội trưởng.');
  }
  if (player.accountStatus === 'unprovisioned' || !player.passwordHash) {
    throw forbidden('Tài khoản của bạn chưa được cấp mật khẩu khởi tạo! Vui lòng liên hệ Đội trưởng để nhận tài khoản.');
  }
  if (player.accountStatus === 'locked') {
    throw forbidden('Tài khoản này đang tạm thời bị khóa. Vui lòng liên hệ Đội trưởng!');
  }
  if (!await verifySecret(password, player.passwordHash)) {
    throw new HttpError(401, 'Mật khẩu không chính xác! Vui lòng kiểm tra lại.');
  }

  player.lastLogin = new Date();
  await player.save();

  return {
    success: true,
    token: issuePlayerToken(player),
    player: toMemberView(player.toObject()),
    mustChangePassword: Boolean(player.mustChangePassword),
    message: `Chào mừng ${player.nickname || player.name} quay trở lại sân cỏ!`
  };
}

export async function changePlayerPassword(playerId: string, currentPassword: unknown, newPassword: unknown) {
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    throw badRequest('Mật khẩu mới phải có độ dài tối thiểu 6 ký tự!');
  }
  const player = await PlayerModel.findOne({ id: playerId });
  if (!player) throw notFound('Không tìm thấy hồ sơ cầu thủ!');

  if (player.passwordHash) {
    if (typeof currentPassword !== 'string' || !currentPassword) {
      throw badRequest('Vui lòng nhập mật khẩu hiện tại của bạn!');
    }
    // Không dùng 401: client hiểu 401 là phiên đã hết hạn.
    if (!await verifySecret(currentPassword, player.passwordHash)) throw badRequest('Mật khẩu hiện tại không chính xác!');
  }

  player.passwordHash = await hashSecret(newPassword);
  player.mustChangePassword = false;
  player.accountStatus = 'active';
  await player.save();
  return { success: true, message: 'Đổi mật khẩu thành công! Bạn hãy ghi nhớ mật khẩu mới để đăng nhập các lần sau.' };
}

export async function provisionAccount(body: Record<string, unknown>) {
  const playerId = text(body.playerId, 120);
  const username = text(body.username, 60).toLowerCase();
  const password = text(body.tempPassword, 100);
  if (!playerId || !username || !password) {
    throw badRequest('Vui lòng cung cấp đầy đủ: ID cầu thủ, tên đăng nhập và mật khẩu khởi tạo!');
  }
  if (username.length < 3) throw badRequest('Tên đăng nhập phải có ít nhất 3 ký tự!');
  if (password.length < 4) throw badRequest('Mật khẩu phải có ít nhất 4 ký tự!');

  const taken = await PlayerModel.findOne({ username, id: { $ne: playerId } }).select('name').lean();
  if (taken) {
    throw badRequest(`Tên đăng nhập "${username}" đã được cấp cho cầu thủ "${taken.name}". Vui lòng chọn tên khác!`);
  }
  const player = await PlayerModel.findOne({ id: playerId });
  if (!player) throw notFound('Không tìm thấy cầu thủ cần cấp tài khoản!');

  const isReset = Boolean(player.username && player.passwordHash && player.accountStatus !== 'unprovisioned');
  player.username = username;
  player.passwordHash = await hashSecret(password);
  player.mustChangePassword = true;
  player.accountStatus = 'active';
  await player.save();

  broadcastDataUpdate('players', isReset
    ? `🔑 Mật khẩu tài khoản của cầu thủ "${player.name}" vừa được Ban Quản Trị đặt lại!`
    : `🔑 Cầu thủ "${player.name}" vừa được cấp tài khoản thành viên!`);

  return {
    success: true,
    player: toMemberView(player.toObject()),
    shareText: shareText(player, username, password, isReset),
    isReset,
    message: isReset
      ? `Đã đặt lại mật khẩu tạm thời thành công cho cầu thủ "${player.name}"!`
      : `Đã cấp tài khoản thành công cho cầu thủ "${player.name}"!`
  };
}

/** Tin nhắn mẫu để đội trưởng gửi qua Zalo / Messenger. */
function shareText(player: Player, username: string, password: string, isReset: boolean): string {
  return isReset
    ? [
        '⚽ THÔNG BÁO ĐẶT LẠI MẬT KHẨU FC TNT:',
        `👤 Cầu thủ: ${player.name} (#${player.number})`,
        `🔑 Tên đăng nhập: ${username}`,
        `🔒 Mật khẩu tạm mới: ${password}`,
        '👉 Mật khẩu của bạn vừa được Ban Quản Trị đặt lại tạm thời. Vui lòng đăng nhập website FC TNT và đổi mật khẩu mới nhé anh em!'
      ].join('\n')
    : [
        '⚽ TÀI KHOẢN FC TNT CỦA BẠN:',
        `👤 Cầu thủ: ${player.name} (#${player.number})`,
        `🔑 Tên đăng nhập: ${username}`,
        `🔒 Mật khẩu khởi tạo: ${password}`,
        '👉 Truy cập website FC TNT để đăng nhập và đổi mật khẩu cá nhân nhé anh em!'
      ].join('\n');
}

export async function getOwnProfile(playerId: string) {
  const player = await PlayerModel.findOne({ id: playerId }).lean();
  if (!player) throw notFound('Không tìm thấy hồ sơ cầu thủ!');
  return { success: true, player: toMemberView(player), mustChangePassword: Boolean(player.mustChangePassword) };
}

export async function updateOwnProfile(playerId: string, body: Record<string, unknown>) {
  if (body.avatar && !isValidAvatar(body.avatar)) {
    throw badRequest('Ảnh đại diện không hợp lệ! Vui lòng chọn ảnh định dạng hợp lệ (tối đa 2.5MB).');
  }
  const player = await PlayerModel.findOne({ id: playerId });
  if (!player) throw notFound('Không tìm thấy cầu thủ!');

  if (body.avatar) player.avatar = String(body.avatar).trim();
  if (body.nickname !== undefined) player.nickname = text(body.nickname, 60);
  if (body.number !== undefined) player.number = integer(body.number, { min: 0, max: 999, fallback: player.number });
  if (['GK', 'DF', 'MF', 'FW'].includes(body.position as string)) player.position = body.position as Player['position'];
  if (['L', 'R', 'both'].includes(body.preferredFoot as string)) {
    player.preferredFoot = body.preferredFoot as Player['preferredFoot'];
  }
  if (body.height !== undefined) player.height = integer(body.height, { min: 0, max: 250, fallback: 0 });
  if (body.weight !== undefined) player.weight = integer(body.weight, { min: 0, max: 250, fallback: 0 });
  if (body.bio !== undefined) player.bio = text(body.bio, 500);
  if (body.birthday !== undefined) player.birthday = birthdayOf(body.birthday);
  if (body.phone !== undefined) player.phone = text(body.phone, 30);
  if (body.bankCode !== undefined) player.bankCode = text(body.bankCode, 20);
  if (body.bankAccountNumber !== undefined) player.bankAccountNumber = text(body.bankAccountNumber, 40);
  if (body.bankAccountName !== undefined) player.bankAccountName = text(body.bankAccountName, 100);
  await player.save();

  broadcastDataUpdate('players', `👤 Cầu thủ "${player.name}" vừa cập nhật hồ sơ cá nhân!`);
  return { success: true, player: toMemberView(player.toObject()), message: 'Đã cập nhật hồ sơ cá nhân thành công!' };
}
