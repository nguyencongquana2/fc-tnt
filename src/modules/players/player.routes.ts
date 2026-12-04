import { Router } from 'express';
import { avatarRateLimiter } from '../../middlewares/rate-limiter.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { forbidden, route } from '../../shared/errors.ts';
import { record, requireId } from '../../shared/validate.ts';
import { isMember, requireAdmin, viewerOf } from '../auth/auth.middleware.ts';
import {
  createPlayer, deletePlayer, listPlayers, promoteGuest, updateAvatar, updatePlayer
} from './player.service.ts';

const playerId = (value: unknown) => requireId(value, 'ID cầu thủ không hợp lệ!');

export function createPlayersRouter(): Router {
  const router = Router();

  router.get('/', route(async (req, res) => {
    res.json(await listPlayers(isMember(await viewerOf(req))));
  }));
  router.post('/', requireAdmin, requireDatabase, route(async (req, res) => {
    res.status(201).json(await createPlayer(record(req.body)));
  }));
  router.post('/:id/promote', requireAdmin, requireDatabase, route(async (req, res) => {
    res.json(await promoteGuest(playerId(req.params.id), record(req.body)));
  }));
  router.put('/:id/avatar', avatarRateLimiter, requireDatabase, route(async (req, res) => {
    const id = playerId(req.params.id);
    const viewer = await viewerOf(req);
    if (!viewer.isAdmin && viewer.player?.playerId !== id) {
      throw forbidden('Bạn chỉ có quyền đổi ảnh đại diện của chính mình hoặc cần quyền Quản trị viên!');
    }
    res.json(await updateAvatar(id, req.body?.avatar));
  }));
  router.put('/:id', requireAdmin, requireDatabase, route(async (req, res) => {
    res.json(await updatePlayer(playerId(req.params.id), record(req.body)));
  }));
  router.delete('/:id', requireAdmin, requireDatabase, route(async (req, res) => {
    await deletePlayer(playerId(req.params.id));
    res.json({ success: true, message: 'Player deleted' });
  }));

  return router;
}
