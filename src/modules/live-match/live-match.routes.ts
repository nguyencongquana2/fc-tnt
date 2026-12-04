/** Bản nháp trận đang đá, đồng bộ giữa các thiết bị. Dữ liệu tạm nên được phép chỉ nằm trong RAM. */

import { Router } from 'express';
import { isDatabaseConnected } from '../../db/connection.ts';
import { LiveMatchDraftModel } from '../../db/models.ts';
import { route } from '../../shared/errors.ts';
import { emit, emitToOthers } from '../../shared/realtime.ts';
import type { LiveMatchDraft } from '../../shared/types.ts';
import { integer, isSafeId, record, text } from '../../shared/validate.ts';
import { requireAdmin } from '../auth/auth.middleware.ts';

const DRAFT_ID = 'current_live_match_draft';
const EXPIRES_AFTER_MS = 12 * 60 * 60 * 1000;

let memoryDraft: LiveMatchDraft | null = null;

function parseDraft(body: Record<string, unknown>): LiveMatchDraft {
  const startedAt = Number(body.timerStartedAt);
  return {
    id: DRAFT_ID,
    status: 'active',
    opponent: text(body.opponent, 100) || 'FC Đối Thủ',
    venue: text(body.venue, 100) || 'Sân bóng',
    homeScore: integer(body.homeScore, { min: 0, max: 99, fallback: 0 }),
    awayScore: integer(body.awayScore, { min: 0, max: 99, fallback: 0 }),
    timerSeconds: integer(body.timerSeconds, { min: 0, max: 7200, fallback: 0 }),
    timerRunning: body.timerRunning === true,
    timerStartedAt: startedAt > 0 ? startedAt : null,
    period: integer(body.period, { min: 1, max: 4, fallback: 1 }),
    events: Array.isArray(body.events) ? body.events.slice(0, 200) : [],
    registeredPlayerIds: Array.isArray(body.registeredPlayerIds) ? body.registeredPlayerIds.filter(isSafeId).slice(0, 60) : [],
    matchId: isSafeId(body.matchId) ? body.matchId : null,
    updatedAt: new Date()
  };
}

export function createLiveMatchRouter(): Router {
  const router = Router();

  router.get('/current', route(async (_req, res) => {
    const draft = isDatabaseConnected()
      ? await LiveMatchDraftModel.findOne({ id: DRAFT_ID }).select('-_id -__v').lean()
      : memoryDraft;
    const active = draft?.status === 'active' && Date.now() - new Date(draft.updatedAt).getTime() <= EXPIRES_AFTER_MS;
    // cleared: trận đã được lưu hoặc hủy ở một máy khác, khác với việc máy chủ chưa từng có bản nháp
    res.json({ success: true, active, cleared: draft?.status === 'idle', draft: active ? draft : null });
  }));

  router.post('/sync', requireAdmin, route(async (req, res) => {
    const draft = parseDraft(record(req.body));
    memoryDraft = draft;
    if (isDatabaseConnected()) {
      await LiveMatchDraftModel.updateOne({ id: DRAFT_ID }, { $set: draft }, { upsert: true });
    }
    emitToOthers(text(req.body?.socketId, 60), 'live_match_synced', draft);
    res.json({ success: true, draft });
  }));

  router.post('/clear', requireAdmin, route(async (_req, res) => {
    memoryDraft = null;
    if (isDatabaseConnected()) {
      await LiveMatchDraftModel.updateOne({ id: DRAFT_ID },
        { $set: { status: 'idle', events: [], homeScore: 0, awayScore: 0, timerSeconds: 0, updatedAt: new Date() } });
    }
    emit('live_match_cleared');
    res.json({ success: true });
  }));

  return router;
}
