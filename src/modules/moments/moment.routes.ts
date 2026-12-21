import { Router } from 'express';
import type { Request, Response } from 'express';
import { commentRateLimiter, reactionRateLimiter } from '../../middlewares/rate-limiter.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { isDatabaseConnected } from '../../db/connection.ts';
import { notFound, route } from '../../shared/errors.ts';
import { integer, record, requireId, text } from '../../shared/validate.ts';
import { requireAdminOrPlayer, viewerOf } from '../auth/auth.middleware.ts';
import { loadMediaFile, MEDIA_KINDS } from './embedded-media.ts';
import type { MediaFile } from './embedded-media.ts';
import {
  addComment, countMoments, createMoment, deleteComment, deleteMoment, getMomentsOverview, listMoments,
  PAGE_SIZE, reactionKeyOf, toggleReaction, updateMoment
} from './moment.service.ts';

const momentId = (value: unknown) => requireId(value, 'ID khoảnh khắc không hợp lệ!');

/** Trình duyệt (nhất là Safari) chỉ phát được video khi máy chủ hỗ trợ tải từng đoạn. */
function sendFile(req: Request, res: Response, { body, contentType }: MediaFile): void {
  res.set({
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': req.query.v ? 'private, max-age=31536000, immutable' : 'private, max-age=300'
  });
  const ranges = req.range(body.length);
  if (ranges === -1) {
    res.status(416).set('Content-Range', `bytes */${body.length}`).end();
    return;
  }
  const range = Array.isArray(ranges) && ranges.length === 1 ? ranges[0] : undefined;
  if (!range) {
    res.send(body);
    return;
  }
  res.status(206)
    .set('Content-Range', `bytes ${range.start}-${range.end}/${body.length}`)
    .send(body.subarray(range.start, range.end + 1));
}

export function createMomentsRouter(): Router {
  const router = Router();

  // Phân trang: ?page=2&limit=20. Tổng số bài nằm trong header X-Total-Count.
  router.get('/', route(async (req, res) => {
    const page = integer(req.query.page, { min: 1, max: 10_000, fallback: 1 });
    const limit = integer(req.query.limit, { min: 1, max: 100, fallback: PAGE_SIZE });
    const moments = await listMoments(page, limit);
    res.set('X-Total-Count', String(isDatabaseConnected() ? await countMoments() : moments.length));
    res.json(moments);
  }));

  // Tóm tắt mọi bài cho dòng thời gian, tìm kiếm và các cột bên cạnh bảng tin.
  router.get('/overview', requireDatabase, route(async (_req, res) => res.json(await getMomentsOverview())));

  router.get('/:id/media/:kind/:index', requireDatabase, route(async (req, res) => {
    const kind = MEDIA_KINDS.find(k => k === req.params.kind);
    const index = integer(req.params.index, { min: 0, max: 1000, fallback: 0 });
    const file = kind && await loadMediaFile(momentId(req.params.id), kind, index, text(req.query.v, 80));
    if (!file) throw notFound('Không tìm thấy tệp ảnh hoặc video!');
    sendFile(req, res, file);
  }));

  router.post('/', requireAdminOrPlayer, requireDatabase, route(async (req, res) => {
    res.status(201).json(await createMoment(record(req.body), await viewerOf(req)));
  }));
  router.put('/:id', requireAdminOrPlayer, requireDatabase, route(async (req, res) => {
    res.json(await updateMoment(momentId(req.params.id), record(req.body), await viewerOf(req)));
  }));
  router.delete('/:id', requireAdminOrPlayer, requireDatabase, route(async (req, res) => {
    const id = momentId(req.params.id);
    await deleteMoment(id, await viewerOf(req));
    res.json({ success: true, id });
  }));

  router.post('/:id/react', reactionRateLimiter, requireDatabase, route(async (req, res) => {
    const userKey = reactionKeyOf(await viewerOf(req), req.body?.userKey);
    const reactions = await toggleReaction(momentId(req.params.id), req.body?.reactionType, userKey);
    res.json({ success: true, reactions });
  }));
  router.post('/:id/comments', commentRateLimiter, requireDatabase, route(async (req, res) => {
    const comment = await addComment(momentId(req.params.id), req.body ?? {}, await viewerOf(req));
    res.status(201).json({ success: true, comment });
  }));
  router.delete('/:id/comments/:commentId', requireAdminOrPlayer, requireDatabase, route(async (req, res) => {
    const commentId = requireId(req.params.commentId, 'ID bình luận không hợp lệ!');
    await deleteComment(momentId(req.params.id), commentId, await viewerOf(req));
    res.json({ success: true });
  }));

  return router;
}
