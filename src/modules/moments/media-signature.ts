/**
 * Chữ ký cho đường dẫn ảnh, video nhúng. Chỉ người đã đăng nhập mới nhận được đường dẫn có chữ ký đúng,
 * nên không đoán được đường dẫn để tải ảnh của đội từ bên ngoài.
 */

import crypto from 'node:crypto';
import { deriveKey } from '../auth/tokens.ts';
import { safeEqual } from '../auth/secrets.ts';

const MEDIA_PATH = /^\/moments\/([^/]+)\/media\/(media|thumb|image|video)\/(\d+)$/;

export function signMedia(momentId: string, kind: string, index: number | string, version: string): string {
  return crypto.createHmac('sha256', deriveKey(['JWT_SECRET', 'ADMIN_SECRET'], 'fc_tnt_moment_media'))
    .update([momentId, kind, index, version].join('\n')).digest('base64url').slice(0, 24);
}

/** `path` tính từ /api, ví dụ "/moments/mo_1/media/image/0". */
export function isSignedMediaPath(path: string, query: Record<string, unknown>): boolean {
  const found = path.match(MEDIA_PATH);
  if (!found || typeof query.s !== 'string' || typeof query.v !== 'string') return false;
  const [, id, kind, index] = found;
  return safeEqual(query.s, signMedia(id!, kind!, index!, query.v));
}
