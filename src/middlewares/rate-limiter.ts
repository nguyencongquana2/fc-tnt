/** Giới hạn tần suất dạng cửa sổ trượt, lưu trong RAM (đủ cho một instance). */

import type { NextFunction, Request, Response } from 'express';
import { clientIp } from '../shared/client-ip.ts';

interface LimiterOptions {
  windowMs: number;
  max: number;
  message: string;
  /** Chỉ tính những lượt thất bại (dùng cho đăng nhập để không khóa người nhập đúng). */
  onlyFailures?: boolean;
}

const allStores: Map<string, number[]>[] = [];

function createStore(windowMs: number): Map<string, number[]> {
  const store = new Map<string, number[]>();
  allStores.push(store);
  setInterval(() => {
    const now = Date.now();
    for (const [key, hits] of store) {
      if (hits.every(t => now - t >= windowMs)) store.delete(key);
    }
  }, Math.max(windowMs, 60_000)).unref();
  return store;
}

export function createRateLimiter({ windowMs, max, message, onlyFailures = false }: LimiterOptions) {
  const store = createStore(windowMs);

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = clientIp(req);
    const now = Date.now();
    const hits = (store.get(key) ?? []).filter(t => now - t < windowMs);

    if (hits.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((windowMs - (now - hits[0]!)) / 1000));
      res.set('Retry-After', String(retryAfter));
      res.status(429).json({ success: false, error: message, retryAfter });
      return;
    }

    hits.push(now);
    store.set(key, hits);

    if (onlyFailures) {
      res.on('finish', () => {
        if (res.statusCode >= 400) return;
        const current = store.get(key);
        const index = current?.indexOf(now) ?? -1;
        if (index !== -1) current!.splice(index, 1);
      });
    }
    next();
  };
}

/** Chỉ dùng trong test để các ca kiểm thử không ảnh hưởng nhau. */
export function resetRateLimiters(): void {
  for (const store of allStores) store.clear();
}

const MINUTE = 60_000;

export const globalRateLimiter = createRateLimiter({
  windowMs: MINUTE, max: 150,
  message: 'Bạn đang gửi quá nhiều yêu cầu tới hệ thống. Vui lòng chờ một chút trước khi thử lại.'
});
/** Ảnh và video của khoảnh khắc: một trang có nhiều tệp, video còn được tải thành nhiều đoạn. */
export const mediaRateLimiter = createRateLimiter({
  windowMs: MINUTE, max: 600,
  message: 'Bạn đang tải quá nhiều ảnh và video. Vui lòng chờ một chút trước khi thử lại.'
});
export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * MINUTE, max: 5, onlyFailures: true,
  message: 'Bạn đã đăng nhập sai quá 5 lần! Để bảo mật hệ thống, vui lòng chờ 15 phút trước khi thử lại.'
});
export const aiRateLimiter = createRateLimiter({
  windowMs: 10 * MINUTE, max: 12,
  message: 'Bạn đã gửi quá nhiều yêu cầu AI liên tiếp. Vui lòng đợi vài phút để hệ thống xử lý.'
});
/** Trợ lý trả lời phần lớn câu hỏi bằng luật nên rộng hơn; lượt gọi mô hình ngôn ngữ có hạn mức riêng. */
export const assistantRateLimiter = createRateLimiter({
  windowMs: MINUTE, max: 30,
  message: 'Bạn hỏi nhanh quá! Vui lòng chờ một phút rồi hỏi tiếp.'
});
export const commentRateLimiter = createRateLimiter({
  windowMs: 2 * MINUTE, max: 10,
  message: 'Bạn đang gửi bình luận quá nhanh! Vui lòng thử lại sau 2 phút.'
});
export const reactionRateLimiter = createRateLimiter({
  windowMs: MINUTE, max: 40,
  message: 'Bạn đang thả cảm xúc quá nhanh! Vui lòng chờ một lát.'
});
export const avatarRateLimiter = createRateLimiter({
  windowMs: 10 * MINUTE, max: 10,
  message: 'Bạn đã cập nhật ảnh đại diện quá nhiều lần liên tiếp! Vui lòng thử lại sau 10 phút.'
});
export const tacticRateLimiter = createRateLimiter({
  windowMs: 5 * MINUTE, max: 15,
  message: 'Bạn đã lưu quá nhiều bài chiến thuật liên tiếp! Vui lòng chờ ít phút.'
});
export const uploadRateLimiter = createRateLimiter({
  windowMs: 5 * MINUTE, max: 20,
  message: 'Bạn đã tải lên quá nhiều tệp liên tiếp! Vui lòng thử lại sau 5 phút.'
});
export const paymentWebhookLimiter = createRateLimiter({
  windowMs: MINUTE, max: 60,
  message: 'Quá nhiều request webhook gửi tới, vui lòng thử lại sau.'
});

/** Hạn mức theo khóa bất kỳ (mã socket, địa chỉ IP), dùng khi không phải cả request bị giới hạn. */
export function createQuota({ windowMs, max }: { windowMs: number; max: number }) {
  const store = createStore(windowMs);
  return {
    allow(key: string): boolean {
      const now = Date.now();
      const hits = (store.get(key) ?? []).filter(t => now - t < windowMs);
      if (hits.length >= max) return false;
      hits.push(now);
      store.set(key, hits);
      return true;
    },
    remove(key: string): void {
      store.delete(key);
    }
  };
}
