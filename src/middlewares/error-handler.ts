import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../shared/errors.ts';

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ success: false, error: err.message, ...err.extra });
    return;
  }

  const e = err as { type?: string; limit?: number; code?: number; name?: string; message?: string };

  if (e.type === 'entity.too.large') {
    res.status(413).json({
      success: false,
      error: `Dung lượng dữ liệu gửi lên quá lớn (tối đa ${Math.round((e.limit ?? 0) / 1024 / 1024)}MB)! ` +
        'Vui lòng nén bớt ảnh hoặc dán link video ngoài.',
      code: 'PAYLOAD_TOO_LARGE'
    });
    return;
  }
  if (e.type === 'entity.parse.failed') {
    res.status(400).json({ success: false, error: 'Dữ liệu JSON gửi lên máy chủ không đúng định dạng!', code: 'INVALID_JSON' });
    return;
  }
  if (e.name === 'ValidationError' || e.name === 'CastError') {
    res.status(400).json({ success: false, error: `Dữ liệu không hợp lệ: ${e.message}` });
    return;
  }

  if (e.code === 11000) {
    res.status(409).json({ success: false, error: 'Dữ liệu này đã tồn tại trong hệ thống!' });
    return;
  }

  console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ success: false, error: 'Máy chủ gặp lỗi khi xử lý. Vui lòng thử lại!', retryable: true });
}
