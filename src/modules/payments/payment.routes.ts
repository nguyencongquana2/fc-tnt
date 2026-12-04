import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { paymentWebhookLimiter } from '../../middlewares/rate-limiter.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { HttpError, route } from '../../shared/errors.ts';
import { requireAdmin } from '../auth/auth.middleware.ts';
import { safeEqual } from '../auth/secrets.ts';
import { parseTransfer, reconcileTransfer } from './payment.service.ts';
import type { ReconcileResult } from './payment.service.ts';

const MAX_TRANSFERS = 200;

function requireCassoToken(req: Request, _res: Response, next: NextFunction): void {
  const expected = process.env.CASSO_WEBHOOK_TOKEN;
  const received = req.get('secure-token') ?? req.get('x-casso-token') ?? '';
  if (!expected) next(new HttpError(503, 'Dịch vụ Casso Webhook chưa được kích hoạt trên hệ thống'));
  else if (!safeEqual(received, expected)) next(new HttpError(401, 'Sai Secure-Token xác thực'));
  else next();
}

export function createPaymentsRouter(): Router {
  const router = Router();

  router.get('/config', requireAdmin, (req, res) => {
    const configured = Boolean(process.env.CASSO_WEBHOOK_TOKEN);
    res.json({
      configured,
      webhookUrl: `${req.protocol}://${req.get('host') ?? 'localhost:3000'}/api/payments/casso-webhook`,
      service: 'Casso.vn (Open Banking Free)',
      tokenHint: configured ? 'Đã thiết lập CASSO_WEBHOOK_TOKEN trong .env' : 'Chưa thiết lập CASSO_WEBHOOK_TOKEN'
    });
  });

  // Payload của Casso: { error: 0, data: [{ id, tid, description, amount, when }] }
  router.post('/casso-webhook', paymentWebhookLimiter, requireCassoToken, requireDatabase, route(async (req, res) => {
    const data: unknown[] = [req.body?.data ?? []].flat().slice(0, MAX_TRANSFERS);
    const results: ReconcileResult[] = [];
    for (const item of data) {
      const transfer = parseTransfer(item);
      if (transfer) results.push(await reconcileTransfer(transfer));
    }
    const paid = results.filter(r => r.status === 'PAID');
    res.json({ error: 0, message: `Đã đối soát thành công ${paid.length} khoản nộp tiền sân!`, results });
  }));

  return router;
}
