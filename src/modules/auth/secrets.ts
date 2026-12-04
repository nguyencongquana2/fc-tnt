/** Băm và đối soát mật khẩu / mã PIN (PBKDF2-SHA512, giữ nguyên định dạng "salt:hash" đã lưu). */

import crypto from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2 = promisify(crypto.pbkdf2);

const ITERATIONS = 10_000;
const KEY_LENGTH = 64;

export async function hashSecret(secret: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await pbkdf2(secret, salt, ITERATIONS, KEY_LENGTH, 'sha512');
  return `${salt}:${hash.toString('hex')}`;
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export async function verifySecret(secret: string, stored: string | undefined): Promise<boolean> {
  if (!secret || !stored) return false;
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const computed = await pbkdf2(secret, salt, ITERATIONS, KEY_LENGTH, 'sha512');
  return safeEqual(computed.toString('hex'), expected);
}
