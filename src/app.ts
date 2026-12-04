/** Lắp ráp ứng dụng Express. Không kết nối database, không mở cổng: việc đó thuộc về server.ts. */

import compression from 'compression';
import cors from 'cors';
import express from 'express';
import type { Express } from 'express';
import { errorHandler } from './middlewares/error-handler.ts';
import { globalRateLimiter, mediaRateLimiter } from './middlewares/rate-limiter.ts';
import { securityHeaders } from './middlewares/security-headers.ts';
import { createAiRouter } from './modules/ai/ai.routes.ts';
import { createAssistantRouter } from './modules/assistant/assistant.routes.ts';
import { requireAdmin } from './modules/auth/auth.middleware.ts';
import { createAuthRouter } from './modules/auth/auth.routes.ts';
import { createFundsRouter } from './modules/funds/fund.routes.ts';
import { createLiveMatchRouter } from './modules/live-match/live-match.routes.ts';
import { createMatchesRouter } from './modules/matches/match.routes.ts';
import { createMomentsRouter } from './modules/moments/moment.routes.ts';
import { createPaymentsRouter } from './modules/payments/payment.routes.ts';
import { createPlayersRouter } from './modules/players/player.routes.ts';
import { createSystemRouter } from './modules/system/system.routes.ts';
import { createTacticsRouter } from './modules/tactics/tactic.routes.ts';
import { createUploadRouter } from './modules/upload/upload.routes.ts';
import { createWeatherRouter } from './modules/weather/weather.routes.ts';
import { corsOptions } from './shared/cors.ts';
import { serveWeb } from './web/static.ts';

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.disable('x-powered-by');

  app.use(compression());
  app.use(securityHeaders);
  app.use(cors(corsOptions()));

  // Cùng một địa chỉ API trả kết quả khác nhau tùy người đăng nhập nên không được lưu ở bộ nhớ đệm chung.
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'private, no-cache');
    next();
  });

  const isMediaFile = /^\/moments\/[^/]+\/media\//;
  app.use('/api', (req, res, next) =>
    (req.method === 'GET' && isMediaFile.test(req.path) ? mediaRateLimiter : globalRateLimiter)(req, res, next));

  // File sao lưu chứa cả ảnh nên lớn hơn giới hạn chung; chỉ đọc body sau khi đã xác thực.
  app.use('/api/backup/restore', requireAdmin, express.json({ limit: '50mb' }));
  app.use(express.json({ limit: '10mb' }));

  app.use('/api', createSystemRouter());
  app.use('/api/auth', createAuthRouter());
  app.use('/api/players', createPlayersRouter());
  app.use('/api/matches', createMatchesRouter());
  app.use('/api/funds', createFundsRouter());
  app.use('/api/payments', createPaymentsRouter());
  app.use('/api/moments', createMomentsRouter());
  app.use('/api/tactics', createTacticsRouter());
  app.use('/api/live-match', createLiveMatchRouter());
  app.use('/api/upload', createUploadRouter());
  app.use('/api/ai', createAiRouter());
  app.use('/api/weather', createWeatherRouter());
  app.use('/api/assistant', createAssistantRouter());
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint API không tồn tại' });
  });

  serveWeb(app);
  app.use(errorHandler);
  return app;
}
