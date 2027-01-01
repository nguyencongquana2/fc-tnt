import { Router } from 'express';
import { isDatabaseConnected } from '../../db/connection.ts';
import { requireDatabase } from '../../middlewares/require-database.ts';
import { route } from '../../shared/errors.ts';
import { record } from '../../shared/validate.ts';
import { isMember, requireAdmin, viewerOf } from '../auth/auth.middleware.ts';
import { listMatches } from '../matches/match.service.ts';
import { countMoments, listMoments } from '../moments/moment.service.ts';
import { listPlayers } from '../players/player.service.ts';
import { listTactics } from '../tactics/tactic.service.ts';
import { OFFICIAL_ALIASES } from '../../shared/shared-utils.ts';
import { exportBackup, restoreBackup } from './backup.service.ts';
import { getLandingInfo } from './landing.service.ts';
import { getTeamInfo, updateTeam } from './team.service.ts';
import { getVisitReport, recordVisit } from './visit.service.ts';

export function createSystemRouter(): Router {
  const router = Router();

  // Không đọc database, dùng cho công cụ giám sát uptime. "version" là commit đang chạy, do Render đặt sẵn:
  // .github/workflows/ci.yml dựa vào đó để biết bản mới đã lên web.
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()), version: process.env.RENDER_GIT_COMMIT ?? null });
  });
  router.get('/status', (_req, res) => {
    res.json({
      status: 'online',
      database: isDatabaseConnected() ? 'MongoDB Connected' : 'Local Fallback Mode',
      timestamp: new Date().toISOString()
    });
  });

  router.get('/landing', route(async (_req, res) => res.json(await getLandingInfo())));

  // Dữ liệu khởi tạo. "scope" cho client biết hồ sơ cầu thủ đang đầy đủ hay đã ẩn thông tin riêng tư,
  // "viewer" cho biết các phiên đăng nhập client gửi kèm còn hiệu lực hay không.
  router.get('/data', route(async (req, res) => {
    const viewer = await viewerOf(req);
    const canSeePrivate = isMember(viewer);
    const [teamInfo, players, matches, moments, tactics] = await Promise.all([
      getTeamInfo(), listPlayers(canSeePrivate), listMatches(), listMoments(), listTactics()
    ]);
    res.json({
      scope: canSeePrivate ? 'member' : 'public',
      databaseConnected: isDatabaseConnected(),
      viewer: {
        isAdmin: viewer.isAdmin, isTreasurer: viewer.isTreasurer, isFundViewer: viewer.isFundViewer,
        playerId: viewer.player?.playerId ?? null
      },
      teamInfo, players, matches, moments, tactics, playerAliases: OFFICIAL_ALIASES,
      momentsTotal: isDatabaseConnected() ? await countMoments() : moments.length
    });
  }));

  router.get('/team', route(async (_req, res) => res.json(await getTeamInfo())));
  router.put('/team', requireAdmin, requireDatabase, route(async (req, res) => {
    res.json(await updateTeam(record(req.body)));
  }));

  // Quản trị viên mở web liên tục để cập nhật nên không tính, số còn lại là của anh em.
  router.post('/visits', requireDatabase, route(async (req, res) => {
    if (!(await viewerOf(req)).isAdmin) await recordVisit(record(req.body).deviceId);
    res.json({ success: true });
  }));
  router.get('/visits', requireAdmin, requireDatabase, route(async (_req, res) => res.json(await getVisitReport())));

  router.get('/backup/export', requireAdmin, requireDatabase, route(async (_req, res) => {
    res.set('Cache-Control', 'no-store').json(await exportBackup());
  }));
  router.post('/backup/restore', requireAdmin, requireDatabase, route(async (req, res) => {
    res.json(await restoreBackup(record(req.body), await viewerOf(req)));
  }));

  return router;
}
