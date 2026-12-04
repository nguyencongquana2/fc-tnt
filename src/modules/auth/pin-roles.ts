/**
 * Hai vai trò đăng nhập bằng mã PIN: Quản trị viên và Thủ quỹ.
 *
 * Nguồn mã PIN: biến môi trường (nếu có) luôn được ưu tiên, sau đó mới tới mã băm trong collection Team.
 * Khóa ký token phụ thuộc mã PIN đang hiệu lực nên đổi PIN sẽ thu hồi mọi phiên cũ của vai trò đó.
 */

import { isDatabaseConnected } from '../../db/connection.ts';
import { TeamModel } from '../../db/models.ts';
import { HttpError } from '../../shared/errors.ts';
import { hashSecret, safeEqual, verifySecret } from './secrets.ts';
import { deriveKey, issueToken, readToken } from './tokens.ts';

export type PinRole = 'admin' | 'treasurer';

const ROLES = {
  admin: {
    tokenPrefix: 'fc_tnt_v2',
    envPin: 'ADMIN_PIN',
    hashField: 'adminPinHash',
    plainField: 'adminPin',
    keySalt: 'fc_tnt_auth_salt_2026',
    secretNames: ['JWT_SECRET', 'ADMIN_SECRET']
  },
  treasurer: {
    tokenPrefix: 'fc_tnt_treasurer_v1',
    envPin: 'TREASURER_PIN',
    hashField: 'treasurerPinHash',
    plainField: 'treasurerPin',
    keySalt: 'fc_tnt_treasurer_salt_2026',
    secretNames: ['JWT_SECRET', 'TREASURER_SECRET', 'ADMIN_SECRET']
  }
} as const;

function envPin(role: PinRole): string {
  return (process.env[ROLES[role].envPin] ?? '').trim();
}

/** Mã PIN đang hiệu lực (từ môi trường) hoặc mã băm đã lưu; rỗng nếu chưa thiết lập. */
async function storedCredential(role: PinRole): Promise<{ source: 'env' | 'hash' | 'plain'; value: string } | null> {
  const fromEnv = envPin(role);
  if (fromEnv) return { source: 'env', value: fromEnv };
  if (!isDatabaseConnected()) return null;

  const { hashField, plainField } = ROLES[role];
  const team = await TeamModel.findOne().select([hashField, plainField]).lean();
  if (team?.[hashField]) return { source: 'hash', value: team[hashField] };
  const plain = team?.[plainField]?.trim();
  return plain ? { source: 'plain', value: plain } : null;
}

function signingKey(role: PinRole, credential: string): string {
  return deriveKey([...ROLES[role].secretNames], `${ROLES[role].keySalt}::${credential}`);
}

/** Trả về token nếu mã PIN đúng, ngược lại trả về null. */
export async function loginWithPin(role: PinRole, pin: string): Promise<string | null> {
  const credential = await storedCredential(role);
  if (!credential || !pin) return null;

  const isValid = credential.source === 'hash' || credential.value.includes(':')
    ? await verifySecret(pin, credential.value)
    : safeEqual(pin, credential.value);
  return isValid ? issueToken(ROLES[role].tokenPrefix, { role }, signingKey(role, credential.value)) : null;
}

export async function verifyPinToken(role: PinRole, token: unknown): Promise<boolean> {
  if (typeof token !== 'string' || !token.startsWith(`${ROLES[role].tokenPrefix}.`)) return false;
  const credential = await storedCredential(role);
  if (!credential) return false;
  return readToken(ROLES[role].tokenPrefix, token, signingKey(role, credential.value))?.role === role;
}

/** Đổi mã PIN lưu trong database và trả về token mới. */
export async function changePin(role: PinRole, newPin: string): Promise<string> {
  const { envPin: envName, hashField, plainField, tokenPrefix } = ROLES[role];
  if (envPin(role)) {
    throw new HttpError(409,
      `Mã PIN này đang được đặt bằng biến môi trường ${envName} trên máy chủ. ` +
      `Hãy đổi giá trị ${envName} trong trang quản trị hosting (Render → Environment).`);
  }
  const hash = await hashSecret(newPin);
  await TeamModel.updateOne({}, { $set: { [hashField]: hash }, $unset: { [plainField]: 1 } }, { upsert: true });
  return issueToken(tokenPrefix, { role }, signingKey(role, hash));
}
