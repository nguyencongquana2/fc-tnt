import mongoose from 'mongoose';
import type { ClientSession } from 'mongoose';

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function watchConnection(): void {
  mongoose.connection.on('connected', () => console.log('🌿 MongoDB: đã kết nối'));
  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️ MongoDB: mất kết nối! Chỉ phục vụ đọc từ bản chụp gần nhất, tạm từ chối ghi.');
  });
  mongoose.connection.on('reconnected', () => console.log('🔄 MongoDB: đã kết nối lại'));
  mongoose.connection.on('error', (err: Error) => console.error('❌ MongoDB:', err.message));
}

let warnedStandalone = false;

function isStandaloneError(err: unknown): boolean {
  const e = err as { code?: number; message?: string };
  return e?.code === 20 || /Transaction numbers are only allowed on a replica set/i.test(e?.message ?? '');
}

/**
 * Chạy các lệnh ghi liên quan tới nhau trong một transaction: hoặc lưu hết, hoặc không lưu gì.
 * MongoDB Atlas luôn là replica set nên hỗ trợ sẵn. Với MongoDB cài lẻ trên máy dev, lệnh đầu tiên
 * bị từ chối trước khi ghi bất cứ thứ gì, nên chạy lại không có session là an toàn.
 *
 * `work` có thể được gọi lại khi xung đột ghi: không được gây tác dụng phụ ngoài database.
 */
export async function withTransaction<T>(work: (session: ClientSession | undefined) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (err) {
    if (!isStandaloneError(err)) throw err;
    if (!warnedStandalone) {
      warnedStandalone = true;
      console.warn('⚠️ MongoDB này không phải replica set nên không hỗ trợ transaction (chỉ chấp nhận khi phát triển).');
    }
    return await work(undefined);
  } finally {
    await session.endSession();
  }
}
