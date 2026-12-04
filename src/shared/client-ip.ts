import { isIP } from 'node:net';
import type { Request } from 'express';

/**
 * IP thật của người gọi, dùng làm khóa giới hạn tần suất.
 *
 * KHÔNG đọc phần tử đầu của X-Forwarded-For: người gọi tự điền được giá trị đó.
 * Render đặt ứng dụng sau Cloudflare, và Cloudflare luôn ghi đè CF-Connecting-IP, nên chỉ tin
 * header này khi đang chạy trên Render. Nơi khác dùng req.ip theo cấu hình "trust proxy".
 */
export function clientIp(req: Request): string {
  if (process.env.RENDER) {
    const cloudflareIp = req.headers['cf-connecting-ip'];
    if (typeof cloudflareIp === 'string' && isIP(cloudflareIp.trim())) return cloudflareIp.trim();
  }
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}
