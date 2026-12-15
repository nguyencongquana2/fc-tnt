import type { Server } from 'socket.io';

export type UpdateType = 'players' | 'matches' | 'moments' | 'tactics' | 'funds' | 'team' | 'all';

/** Phòng chỉ có quản trị viên và thủ quỹ đã xác thực. */
export const MANAGERS_ROOM = 'managers';

let io: Server | null = null;

export function setRealtimeServer(server: Server | null): void {
  io = server;
}

export function emit(event: string, payload?: unknown): void {
  io?.emit(event, payload);
}

/** Gửi cho mọi máy trừ máy vừa thao tác, để bản của chính nó không quay về ghi đè thao tác mới hơn. */
export function emitToOthers(senderSocketId: string, event: string, payload?: unknown): void {
  if (senderSocketId) io?.except(senderSocketId).emit(event, payload);
  else io?.emit(event, payload);
}

/** Ngắt mọi kết nối để từng máy phải xác thực lại, dùng khi đổi mã PIN. Máy còn quyền sẽ tự nối lại. */
export function recheckSessions(): void {
  io?.disconnectSockets();
}

export function emitToRoom(room: string, event: string, payload?: unknown): void {
  io?.to(room).emit(event, payload);
}

/** Báo cho mọi client biết nhóm dữ liệu nào vừa đổi để chỉ tải lại đúng phần đó. */
export function broadcastDataUpdate(type: UpdateType, message: string, extra: Record<string, unknown> = {}): void {
  emit('data_updated', { type, message, timestamp: new Date().toISOString(), ...extra });
}
