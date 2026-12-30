import { Router } from 'express';
import { aiRateLimiter } from '../../middlewares/rate-limiter.ts';
import { badRequest, route } from '../../shared/errors.ts';
import { analyzeMatchWithNLP } from '../../shared/shared-utils.ts';
import { record, text } from '../../shared/validate.ts';
import { requireAdmin } from '../auth/auth.middleware.ts';
import { evaluateWithGemini } from './match-rating-gemini.js';

const list = (value: unknown, max: number) => Array.isArray(value) ? value.slice(0, max).map(record) : [];

export function createAiRouter(): Router {
  const router = Router();

  router.post('/rate-match', requireAdmin, aiRateLimiter, route(async (req, res) => {
    const body = record(req.body);
    const input = {
      matchInfo: record(body.matchInfo),
      playerList: list(body.playerList, 60).filter(p => typeof p.id === 'string' && typeof p.name === 'string'),
      matchNarration: text(body.matchNarration, 10_000),
      liveEvents: list(body.liveEvents, 200)
    };
    if (input.playerList.length === 0) throw badRequest('Danh sách cầu thủ không hợp lệ.');

    const geminiKey = text(body.apiKey, 200) || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const byGemini = geminiKey ? await evaluateWithGemini({ ...input, geminiKey }) : null;
    const notice = geminiKey ? 'Gemini không chấm được trận này. Điểm dưới đây tính theo bộ luật có sẵn.' : '';
    res.json({ success: true, ...(byGemini ?? { ...analyzeMatchWithNLP(input), notice }) });
  }));

  return router;
}
