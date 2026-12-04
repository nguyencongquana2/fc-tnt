import { Router } from 'express';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { route } from '../../shared/errors.ts';
import { record, requireId } from '../../shared/validate.ts';
import { requireAdmin, requireAdminOrTreasurer, viewerOf } from '../auth/auth.middleware.ts';
import {
  createMatch, deleteAllMatches, deleteMatch, listMatches,
  saveFinance, setAllPaymentStatuses, setPaymentStatus, updateMatch
} from './match.service.ts';

const matchId = (value: unknown) => requireId(value, 'ID trận đấu không hợp lệ!');

export function createMatchesRouter(): Router {
  const router = Router();

  router.get('/', route(async (_req, res) => res.json(await listMatches())));

  router.post('/', requireAdmin, requireDatabase, route(async (req, res) => {
    res.status(201).json(await createMatch(record(req.body)));
  }));
  router.put('/:id', requireAdminOrTreasurer, requireDatabase, route(async (req, res) => {
    res.json(await updateMatch(matchId(req.params.id), record(req.body), await viewerOf(req)));
  }));
  router.delete('/:id', requireAdmin, requireDatabase, route(async (req, res) => {
    await deleteMatch(matchId(req.params.id));
    res.json({ success: true, message: 'Match deleted' });
  }));
  router.delete('/', requireAdmin, requireDatabase, route(async (_req, res) => {
    await deleteAllMatches();
    res.json({ success: true, message: 'All matches deleted' });
  }));

  router.put('/:id/finance', requireAdminOrTreasurer, requireDatabase, route(async (req, res) => {
    res.json(await saveFinance(matchId(req.params.id), record(req.body)));
  }));
  router.patch('/:id/finance/toggle-payment', requireAdminOrTreasurer, requireDatabase, route(async (req, res) => {
    const playerId = requireId(req.body?.playerId, 'ID cầu thủ không hợp lệ!');
    res.json(await setPaymentStatus(matchId(req.params.id), playerId, req.body?.isPaid === true));
  }));
  router.patch('/:id/finance/payments', requireAdminOrTreasurer, requireDatabase, route(async (req, res) => {
    res.json(await setAllPaymentStatuses(matchId(req.params.id), req.body?.isPaid === true));
  }));

  return router;
}
