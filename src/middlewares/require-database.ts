import type { NextFunction, Request, Response } from 'express';
import { isDatabaseConnected } from '../db/connection.ts';

/** Không nhận thao tác ghi khi mất kết nối: báo "đã lưu" rồi mất dữ liệu còn tệ hơn báo lỗi. */
export function requireDatabase(_req: Request, res: Response, next: NextFunction): void {
  if (isDatabaseConnected()) {
    next();
    return;
  }
  res.status(503).json({
    success: false,
    error: 'Cơ sở dữ liệu đang tạm mất kết nối. Thay đổi CHƯA được lưu, vui lòng thử lại sau ít phút.',
    code: 'DATABASE_UNAVAILABLE',
    retryable: true
  });
}
