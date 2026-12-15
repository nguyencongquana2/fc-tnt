/**
 * Phục vụ giao diện. Production dùng bản đã build trong dist/ (npm run build); nếu chưa build hoặc đang phát triển
 * thì phục vụ thẳng mã nguồn dưới dạng ES module. Chỉ các thư mục liệt kê ở đây được công khai.
 */

import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Express, Response } from 'express';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIST = path.join(ROOT, 'dist');
const WEEK = 'public, max-age=604800';
const REVALIDATE = 'public, max-age=0, must-revalidate';

const LEGACY_ICONS = {
  '/favicon.ico': 'icons/favicon.ico',
  '/favicon.png': 'icons/favicon.png',
  '/favicon-48.png': 'icons/favicon-48.png',
  '/favicon.svg': 'icons/favicon.svg',
  '/apple-touch-icon.png': 'icons/apple-touch-icon.png',
  '/assets/favicon-192.png': 'icons/favicon-192.png',
  '/assets/logo-512.png': 'images/logo-512.png',
  '/assets/logo.png': 'images/logo.png',
  '/assets/logo.svg': 'images/logo.svg'
};

const cacheAs = (value: string) => ({ setHeaders: (res: Response) => void res.setHeader('Cache-Control', value) });

export function serveWeb(app: Express): void {
  const isProduction = process.env.NODE_ENV === 'production';
  const useDist = isProduction && existsSync(path.join(DIST, 'index.html'));
  const webRoot = useDist ? DIST : ROOT;
  if (isProduction && !useDist) {
    console.warn('⚠️ Chưa có bản build giao diện (dist/). Chạy "npm run build" để trang tải nhanh hơn.');
  }

  app.use('/assets', express.static(path.join(ROOT, 'assets'), cacheAs(isProduction ? WEEK : REVALIDATE)));
  if (useDist) {
    // Tên file chứa mã băm nội dung nên có thể lưu cache vĩnh viễn.
    app.use('/build', express.static(path.join(DIST, 'build'), cacheAs('public, max-age=31536000, immutable')));
  } else {
    // Dữ liệu ban đầu có tên thật của anh em: chỉ máy chủ dùng.
    app.get(/^\/utils\/(?:official|initial)/i, (_req, res) => void res.status(404).type('text').send('Not Found'));
    for (const folder of ['css', 'js', 'utils']) {
      app.use(`/${folder}`, express.static(path.join(ROOT, folder), cacheAs(REVALIDATE)));
    }
  }

  for (const [url, file] of Object.entries(LEGACY_ICONS)) {
    app.get(url, (_req, res) => {
      res.setHeader('Cache-Control', isProduction ? WEEK : REVALIDATE);
      res.sendFile(path.join(ROOT, 'assets', file));
    });
  }
  for (const file of ['manifest.json', 'robots.txt', 'sitemap.xml']) {
    app.get(`/${file}`, (_req, res) => res.sendFile(path.join(ROOT, file)));
  }

  // Mọi đường dẫn khác thuộc về SPA, trừ đường dẫn trỏ tới một tệp (vd: /server.js, /.env).
  app.get('*', (req, res) => {
    if (path.extname(req.path) || req.path.includes('/.')) {
      res.status(404).type('text').send('Not Found');
      return;
    }
    res.setHeader('Cache-Control', REVALIDATE);
    res.sendFile(path.join(webRoot, 'index.html'));
  });
}
