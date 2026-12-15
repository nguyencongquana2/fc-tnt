import { Router } from 'express';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { route } from '../../shared/errors.ts';
import { record, requireId } from '../../shared/validate.ts';
import { requireTreasurer } from '../auth/auth.middleware.ts';
import { adjustBalance, listBalances, listTransactions, reverseTransaction, topUp } from './fund.service.ts';
import { deductMatch } from './match-deduction.service.ts';

/** Đọc sổ quỹ: ai đã vào được web, kể cả bằng Mã đội (cổng requireTeamAccess ở app.ts). Ghi sổ: chỉ Thủ quỹ. */
export function createFundsRouter(): Router {
  const router = Router();
  router.use(requireDatabase);

  router.get('/balances', route(async (_req, res) => res.json(await listBalances())));
  router.get('/transactions', route(async (req, res) => res.json(await listTransactions(req.query))));

  router.post('/topup', requireTreasurer, route(async (req, res) => res.json(await topUp(record(req.body)))));
  router.post('/adjust', requireTreasurer, route(async (req, res) => res.json(await adjustBalance(record(req.body)))));
  router.post('/deduct-match', requireTreasurer, route(async (req, res) => res.json(await deductMatch(record(req.body)))));

  // Giữ đường dẫn DELETE cũ để tương thích; thực chất là ghi bút toán đảo chứ không xóa lịch sử.
  router.delete('/transaction/:id', requireTreasurer, route(async (req, res) => {
    res.json(await reverseTransaction(requireId(req.params.id, 'ID giao dịch không hợp lệ!')));
  }));

  return router;
}
