/** Token phiên có chữ ký HMAC-SHA256: "<prefix>.<payload base64url>.<chữ ký>". */

import crypto from 'node:crypto';
import { safeEqual } from './secrets.ts';

const TOKEN_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

/** Chưa đặt JWT_SECRET thì dùng khóa ngẫu nhiên: an toàn, nhưng mọi phiên mất hiệu lực khi khởi động lại. */
const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

export function deriveKey(secretNames: string[], suffix: string): string {
  const base = secretNames.map(name => process.env[name]).find(Boolean) ?? RUNTIME_FALLBACK_SECRET;
  return crypto.createHash('sha256').update(`${base}::${suffix}`).digest('hex');
}

function sign(payload: string, key: string): string {
  return crypto.createHmac('sha256', key).update(payload).digest('base64url');
}

export function issueToken(prefix: string, claims: Record<string, unknown>, key: string): string {
  const now = Date.now();
  const payload = Buffer.from(JSON.stringify({ ...claims, iat: now, exp: now + TOKEN_LIFETIME_MS })).toString('base64url');
  return `${prefix}.${payload}.${sign(payload, key)}`;
}

/** Trả về nội dung token nếu chữ ký đúng và còn hạn, ngược lại trả về null. */
export function readToken(prefix: string, token: unknown, key: string): Record<string, unknown> | null {
  if (typeof token !== 'string') return null;
  const [tokenPrefix, payload, signature, ...extra] = token.split('.');
  if (tokenPrefix !== prefix || !payload || !signature || extra.length > 0) return null;
  if (!safeEqual(sign(payload, key), signature)) return null;

  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
  return typeof claims.exp === 'number' && Date.now() <= claims.exp ? claims : null;
}
