import type { NextFunction, Request, Response } from 'express';

// Giao diện còn dùng thuộc tính onclick="" nên script-src cần 'unsafe-inline'.
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' ws: wss: https:",
  // Khoảnh khắc nhúng được video YouTube, Facebook, Google Drive và Vimeo (js/moments/moments-feed.js).
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.facebook.com " +
    'https://drive.google.com https://player.vimeo.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'"
].join('; ');

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.set({
    'Content-Security-Policy': CONTENT_SECURITY_POLICY,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    // Microphone dùng cho ghi sự kiện bằng giọng nói ở Live Match.
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), display-capture=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
  });
  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  next();
}
