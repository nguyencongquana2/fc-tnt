import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { route, unauthorized } from '../../shared/errors.ts';
import { record, requireId } from '../../shared/validate.ts';
import { canReadFunds, requireTreasurer, viewerOf } from '../auth/auth.middleware.ts';
import { areFundBalancesPublic } from '../players/player.presenter.ts';
import { adjustBalance, listBalances, listTransactions, reverseTransaction, topUp } from './fund.service.ts';
import { deductMatch } from './match-deduction.service.ts';

/**
 * Sổ quỹ dành cho thành viên và người có mã "Xem quỹ", trừ khi đội chủ động mở công khai bằng PUBLIC_FUND_BALANCES=true.
 * Mọi thao tác ghi sổ bên dưới đều chỉ dành cho Thủ quỹ.
 */
function requireFundReader(req: Request, _res: Response, next: NextFunction): void {
  viewerOf(req).then(viewer => {
    next(areFundBalancesPublic() || canReadFunds(viewer)
      ? undefined
      : unauthorized('Vui lòng đăng nhập tài khoản thành viên hoặc nhập mã Xem quỹ để xem sổ quỹ đội!',
        { requirePlayerLogin: true }));
  }, next);
}

export function createFundsRouter(): Router {
  const router = Router();
  router.use(requireDatabase);

  router.get('/balances', requireFundReader, route(async (_req, res) => res.json(await listBalances())));
  router.get('/transactions', requireFundReader, route(async (req, res) => res.json(await listTransactions(req.query))));

  router.post('/topup', requireTreasurer, route(async (req, res) => res.json(await topUp(record(req.body)))));
  router.post('/adjust', requireTreasurer, route(async (req, res) => res.json(await adjustBalance(record(req.body)))));
  router.post('/deduct-match', requireTreasurer, route(async (req, res) => res.json(await deductMatch(record(req.body)))));

  // Giữ đường dẫn DELETE cũ để tương thích; thực chất là ghi bút toán đảo chứ không xóa lịch sử.
  router.delete('/transaction/:id', requireTreasurer, route(async (req, res) => {
    res.json(await reverseTransaction(requireId(req.params.id, 'ID giao dịch không hợp lệ!')));
  }));

  return router;
}
