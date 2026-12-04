import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Lỗi nghiệp vụ có mã HTTP; errorHandler sẽ trả nguyên message cho client. */
export class HttpError extends Error {
  readonly status: number;
  readonly extra: Record<string, unknown>;

  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.extra = extra;
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const forbidden = (message: string) => new HttpError(403, message);
export const notFound = (message: string) => new HttpError(404, message);
export const conflict = (message: string) => new HttpError(409, message);
export const unauthorized = (message: string, extra: Record<string, unknown> = { requireAuth: true }) =>
  new HttpError(401, message, extra);

/** Express 4 không tự bắt lỗi của handler async nên mọi route đều bọc qua hàm này. */
export function route(handler: (req: Request, res: Response) => Promise<unknown> | unknown): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve().then(() => handler(req, res)).catch(next);
  };
}
