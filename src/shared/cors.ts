import type { CorsOptions } from 'cors';

/** Trên production chỉ cho phép các domain trong ALLOWED_ORIGINS (nếu có khai báo). */
export function corsOptions(): CorsOptions {
  const allowed = (process.env.ALLOWED_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const isOpen = process.env.NODE_ENV !== 'production' || allowed.length === 0;
  return {
    origin: (origin, callback) => callback(null, !origin || isOpen || allowed.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    exposedHeaders: ['X-Total-Count'],
    credentials: true
  };
}
