import { Router } from 'express';
import { route } from '../../shared/errors.ts';
import { loadForecast } from './weather.service.ts';

/** Hỏi đáp về thời tiết nằm ở modules/assistant. */
export function createWeatherRouter(): Router {
  const router = Router();
  router.get('/forecast', route(async (_req, res) => res.json({ success: true, ...await loadForecast() })));
  return router;
}
