/** Điểm khởi động: nạp cấu hình, mở cổng và kết nối MongoDB. */

import 'dotenv/config';
import dns from 'node:dns';
import http from 'node:http';
import mongoose from 'mongoose';
import { createApp } from './app.ts';
import { watchConnection } from './db/connection.ts';
import { seedInitialData } from './db/seed.ts';
import { attachRealtime } from './realtime-server.ts';

const PORT = Number(process.env.PORT) || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/fc_ntn';
const RETRY_MS = 15_000;

// Một số nhà mạng không phân giải được bản ghi SRV của MongoDB Atlas.
if (MONGODB_URI.startsWith('mongodb+srv://')) {
  try {
    dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  } catch (err) {
    console.warn('Không đặt được máy chủ DNS:', (err as Error).message);
  }
}

/** Mongoose chỉ tự kết nối lại sau khi đã kết nối thành công lần đầu, nên lần đầu phải tự thử lại. */
async function connectDatabase(): Promise<void> {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    console.warn(`⚠️ Chưa kết nối được MongoDB (${(err as Error).message}). Thử lại sau ${RETRY_MS / 1000} giây.`);
    setTimeout(connectDatabase, RETRY_MS);
    return;
  }
  try {
    await seedInitialData();
  } catch (err) {
    console.error('❌ Lỗi khi tạo dữ liệu ban đầu:', err);
  }
}

watchConnection();
const server = http.createServer(createApp());
const io = attachRealtime(server);

server.listen(PORT, () => {
  console.log(`🚀 FC TNT đang chạy tại http://localhost:${PORT}`);
  console.log(`🌿 Database: ${MONGODB_URI.replace(/\/\/[^@/]+@/, '//***:***@')}`);
});
void connectDatabase();

// Render gửi SIGTERM trước mỗi lần deploy: làm nốt việc đang dở rồi mới tắt.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    setTimeout(() => process.exit(0), 10_000).unref();
    void io.close(() => void mongoose.disconnect().finally(() => process.exit(0)));
  });
}
