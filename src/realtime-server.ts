import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { createQuota } from './middlewares/rate-limiter.ts';
import { hasTeamAccess, identify } from './modules/auth/auth.middleware.ts';
import { verifyPinToken } from './modules/auth/pin-roles.ts';
import { registerTacticsRoom } from './modules/tactics/tactics-room.ts';
import { corsOptions } from './shared/cors.ts';
import { MANAGERS_ROOM, setRealtimeServer } from './shared/realtime.ts';
import { record } from './shared/validate.ts';

/** Quản trị viên và thủ quỹ vào phòng riêng để nhận cảnh báo chứa thông tin chuyển khoản. */
function registerManagersRoom(io: Server): void {
  const limit = createQuota({ windowMs: 60_000, max: 10 });
  io.on('connection', socket => {
    socket.on('join_managers', async (data: unknown) => {
      if (!limit.allow(socket.id)) return;
      try {
        const { adminToken, treasurerToken } = record(data);
        const allowed = await verifyPinToken('admin', adminToken) || await verifyPinToken('treasurer', treasurerToken);
        await (allowed ? socket.join(MANAGERS_ROOM) : socket.leave(MANAGERS_ROOM));
      } catch (err) {
        console.warn('[Realtime] Không xác thực được phiên quản lý:', (err as Error).message);
      }
    });
    socket.on('disconnect', () => limit.remove(socket.id));
  });
}

export function attachRealtime(httpServer: HttpServer): Server {
  const io = new Server(httpServer, { cors: corsOptions() });
  setRealtimeServer(io);
  // Tín hiệu đồng bộ có tên đối thủ, tên người và trận đang đá nên chỉ phát cho người đã đăng nhập.
  io.use((socket, next) => {
    identify(record(socket.handshake.auth)).then(
      viewer => next(hasTeamAccess(viewer) ? undefined : new Error('UNAUTHORIZED')),
      next
    );
  });
  registerTacticsRoom(io);
  registerManagersRoom(io);
  return io;
}
