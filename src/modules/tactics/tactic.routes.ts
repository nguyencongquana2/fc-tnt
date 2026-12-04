import { Router } from 'express';
import { commentRateLimiter, reactionRateLimiter, tacticRateLimiter } from '../../middlewares/rate-limiter.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { clientIp } from '../../shared/client-ip.ts';
import { route } from '../../shared/errors.ts';
import { record, requireId } from '../../shared/validate.ts';
import { requireAdminOrPlayer, viewerOf } from '../auth/auth.middleware.ts';
import {
  addComment, createTactic, deleteComment, deleteTactic, getTactic, listTactics, toggleLike, updateTactic
} from './tactic.service.ts';

const tacticId = (value: unknown) => requireId(value, 'ID bài chiến thuật không hợp lệ!');

export function createTacticsRouter(): Router {
  const router = Router();

  router.get('/', route(async (_req, res) => res.json(await listTactics())));
  router.use(requireDatabase);

  router.get('/:id', route(async (req, res) => res.json(await getTactic(tacticId(req.params.id)))));
  router.post('/', tacticRateLimiter, requireAdminOrPlayer, route(async (req, res) => {
    res.status(201).json(await createTactic(record(req.body), await viewerOf(req)));
  }));
  router.put('/:id', tacticRateLimiter, requireAdminOrPlayer, route(async (req, res) => {
    res.json(await updateTactic(tacticId(req.params.id), record(req.body), await viewerOf(req)));
  }));
  router.delete('/:id', requireAdminOrPlayer, route(async (req, res) => {
    await deleteTactic(tacticId(req.params.id), await viewerOf(req));
    res.json({ success: true, message: 'Đã xóa bài chiến thuật thành công!' });
  }));

  router.post('/:id/comments', commentRateLimiter, route(async (req, res) => {
    res.status(201).json(await addComment(tacticId(req.params.id), req.body, await viewerOf(req)));
  }));
  router.delete('/:id/comments/:commentId', requireAdminOrPlayer, route(async (req, res) => {
    const commentId = requireId(req.params.commentId, 'ID bình luận không hợp lệ!');
    await deleteComment(tacticId(req.params.id), commentId, await viewerOf(req));
    res.json({ success: true, message: 'Đã xóa bình luận thành công!' });
  }));
  router.post('/:id/like', reactionRateLimiter, route(async (req, res) => {
    res.json(await toggleLike(tacticId(req.params.id), await viewerOf(req), req.body?.userId, clientIp(req)));
  }));

  return router;
}
