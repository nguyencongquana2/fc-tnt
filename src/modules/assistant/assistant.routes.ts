import { Router } from 'express';
import { assistantRateLimiter, createQuota } from '../../middlewares/rate-limiter.ts';
import { clientIp } from '../../shared/client-ip.ts';
import { badRequest, route } from '../../shared/errors.ts';
import { text } from '../../shared/validate.ts';
import { viewerOf } from '../auth/auth.middleware.ts';
import { ask } from './assistant.service.ts';

const MAX_QUESTION = 300;

export function createAssistantRouter(): Router {
  const router = Router();
  const llmQuota = createQuota({ windowMs: 10 * 60_000, max: 12 });

  // Máy chủ không lưu hội thoại: lịch sử trò chuyện chỉ nằm trên thiết bị của người dùng.
  router.post('/chat', assistantRateLimiter, route(async (req, res) => {
    const question = text(req.body?.question, MAX_QUESTION);
    if (!question) throw badRequest('Bạn chưa nhập câu hỏi!');
    res.json({
      success: true,
      ...await ask({
        question,
        previous: req.body?.previous,
        viewer: await viewerOf(req),
        takeLlmTurn: () => llmQuota.allow(clientIp(req))
      })
    });
  }));

  return router;
}
