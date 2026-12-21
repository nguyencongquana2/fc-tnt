import { readWithSnapshot } from '../../db/read-snapshot.ts';
import { PlayerModel } from '../../db/models.ts';
import { badRequest, conflict, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isGuestPlayer, isValidAvatar, isValidManagedAvatar, normalizeBirthday } from '../../shared/shared-utils.ts';
import type { Player } from '../../shared/types.ts';
import { isSafeId, text } from '../../shared/validate.ts';
import { toMemberView, toPublicView } from './player.presenter.ts';
import type { PublicPlayer } from './player.presenter.ts';

const TEXT_FIELDS = {
  name: 80, nickname: 60, phone: 30, bankCode: 20, bankAccountNumber: 40, bankAccountName: 100,
  note: 500, bio: 500, invitedBy: 100, jerseyColor: 30
} as const;
const NUMBER_FIELDS = ['number', 'height', 'weight'] as const;

const GUEST_NUMBER_MIN = 91;
const GUEST_NUMBER_MAX = 99;

export async function listPlayers(canSeePrivate: boolean): Promise<PublicPlayer[]> {
  const players = await readWithSnapshot('players', () =>
    PlayerModel.find().select('-passwordHash').sort({ number: 1 }).lean());
  return players.map(canSeePrivate ? toMemberView : toPublicView);
}

/** Ngày sinh hợp lệ dạng "MM-DD" (hoặc rỗng để xóa); sai định dạng thì báo lỗi thay vì lặng lẽ bỏ qua. */
export function birthdayOf(value: unknown): string {
  const birthday = normalizeBirthday(value);
  if (birthday === null) throw badRequest('Ngày sinh không hợp lệ! Nhập theo dạng ngày/tháng, ví dụ 25/12.');
  return birthday;
}

/** Chỉ nhận các trường hồ sơ. Số dư, vai trò và tài khoản có luồng riêng, không sửa được ở đây. */
export function pickProfileFields(body: Record<string, unknown>): Partial<Player> {
  const fields: Partial<Player> = {};
  for (const [field, maxLength] of Object.entries(TEXT_FIELDS) as [keyof typeof TEXT_FIELDS, number][]) {
    if (body[field] !== undefined) fields[field] = text(body[field], maxLength);
  }
  for (const field of NUMBER_FIELDS) {
    if (body[field] === undefined || body[field] === null || body[field] === '') continue;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0 || value > 999) throw badRequest('Số áo, chiều cao hoặc cân nặng không hợp lệ!');
    fields[field] = value;
  }
  if (body.position !== undefined) fields.position = body.position as Player['position'];
  if (body.preferredFoot !== undefined) fields.preferredFoot = body.preferredFoot as Player['preferredFoot'];
  if (body.birthday !== undefined) fields.birthday = birthdayOf(body.birthday);
  if (body.isGuest !== undefined) fields.isGuest = body.isGuest === true || body.isGuest === 'true';
  if (body.avatar !== undefined) {
    if (!isValidManagedAvatar(body.avatar)) throw badRequest('Ảnh đại diện không hợp lệ!');
    fields.avatar = String(body.avatar).trim();
  }
  if (fields.name === '') throw badRequest('Tên cầu thủ là bắt buộc!');
  return fields;
}

/** Khách chưa có số áo được cấp số phụ 91-99. */
async function nextGuestNumber(): Promise<number> {
  const highest = await PlayerModel.findOne({ number: { $gte: GUEST_NUMBER_MIN } }).sort({ number: -1 }).select('number').lean();
  return highest ? Math.min(GUEST_NUMBER_MAX, highest.number + 1) : GUEST_NUMBER_MIN;
}

export async function createPlayer(body: Record<string, unknown>): Promise<PublicPlayer> {
  const profile = pickProfileFields(body);
  if (!profile.name) throw badRequest('Tên cầu thủ là bắt buộc!');
  if (body.id !== undefined && !isSafeId(body.id)) throw badRequest('ID cầu thủ không hợp lệ!');

  const isGuest = Boolean(profile.isGuest) || isGuestPlayer(profile);
  if (profile.number === undefined) {
    if (!isGuest) throw badRequest('Tên và số áo cầu thủ là bắt buộc!');
    profile.number = await nextGuestNumber();
  }

  const created = await PlayerModel.create({
    ...profile,
    id: body.id ?? `p_${Date.now()}`,
    isGuest,
    fundBalance: 0,
    role: 'player',
    accountStatus: 'unprovisioned'
  });
  broadcastDataUpdate('players', isGuest
    ? `🤝 Viện binh/Khách mời "${created.name}" vừa được thêm vào trận!`
    : `👥 Cầu thủ mới "${created.name}" vừa được thêm vào đội hình!`);
  return toMemberView(created.toObject());
}

async function applyUpdate(id: string, updates: Partial<Player>): Promise<PublicPlayer> {
  const updated = await PlayerModel
    .findOneAndUpdate({ id }, { $set: updates }, { returnDocument: 'after', runValidators: true })
    .lean();
  if (!updated) throw notFound('Không tìm thấy cầu thủ!');
  return toMemberView(updated);
}

export async function updatePlayer(id: string, body: Record<string, unknown>): Promise<PublicPlayer> {
  const player = await applyUpdate(id, pickProfileFields(body));
  broadcastDataUpdate('players', `👤 Thông tin cầu thủ ${player.name} vừa được cập nhật!`);
  return player;
}

export async function promoteGuest(id: string, body: Record<string, unknown>): Promise<PublicPlayer> {
  const { number, position } = pickProfileFields({ number: body.number, position: body.position || undefined });
  const player = await applyUpdate(id, {
    isGuest: false,
    invitedBy: '',
    jerseyColor: '', // Còn màu áo khách thì isGuestPlayer() vẫn coi là khách
    ...(number === undefined ? {} : { number }),
    ...(position === undefined ? {} : { position })
  });
  broadcastDataUpdate('players', `⭐ Chúc mừng ${player.name} đã trở thành thành viên chính thức của FC TNT!`);
  return player;
}

export async function updateAvatar(id: string, avatar: unknown): Promise<PublicPlayer> {
  if (!isValidAvatar(avatar)) {
    throw badRequest('Ảnh đại diện không hợp lệ! Vui lòng chọn ảnh định dạng JPEG, PNG, WEBP, GIF (tối đa 2.5MB) hoặc đường link ảnh web hợp lệ.');
  }
  const player = await applyUpdate(id, { avatar: (avatar as string).trim() });
  broadcastDataUpdate('players', `📸 Cầu thủ ${player.name} vừa cập nhật avatar mới!`);
  return player;
}

export async function deletePlayer(id: string): Promise<void> {
  // Điều kiện số dư nằm ngay trong lệnh xóa để khoản vừa nạp không bị mất theo.
  const deleted = await PlayerModel.findOneAndDelete({ id, fundBalance: { $in: [0, null] } }).select('name').lean();
  if (!deleted) {
    const player = await PlayerModel.findOne({ id }).select('name fundBalance').lean();
    if (!player) throw notFound('Không tìm thấy cầu thủ!');
    throw conflict(`Chưa xóa được: ví của ${player.name} đang có số dư ${(player.fundBalance ?? 0).toLocaleString('vi-VN')}đ. `
      + 'Nhờ Thủ quỹ điều chỉnh về 0đ trước đã!');
  }
  broadcastDataUpdate('players', `👥 Cầu thủ ${deleted.name} đã được xóa khỏi đội.`);
}
