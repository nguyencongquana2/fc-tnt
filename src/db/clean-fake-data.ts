/**
 * Dọn dữ liệu mẫu bịa khỏi database trong MONGODB_URI (.env). Chạy ở thư mục gốc của dự án:
 *
 *   node src/db/clean-fake-data.ts            chỉ liệt kê, không thay đổi gì
 *   node src/db/clean-fake-data.ts --delete   xóa thật
 *
 * Chỉ xóa sau khi máy chủ đã chạy bản không còn dữ liệu bịa: bản cũ thêm lại chúng mỗi lần khởi động.
 */

import 'dotenv/config';
import mongoose from 'mongoose';
import { databaseUri } from './connection.ts';
import { findFakeData, removeFakeData } from './fake-data.ts';
import type { FakePost } from './fake-data.ts';

const COMMAND = 'node src/db/clean-fake-data.ts';
const KIND = { moment: 'Khoảnh khắc', tactic: 'Chiến thuật' };

function describePost(post: FakePost): string {
  const votes = post.kind === 'moment' ? 'cảm xúc' : 'lượt thích';
  const details = [
    post.fakeComments > 0 && `${post.fakeComments} bình luận giả`,
    post.fakeVotes > 0 && `${post.fakeVotes} ${votes} giả`,
    !post.keepBecause && post.realVotes > 0 && `${post.realVotes} ${votes} thật mất theo bài`
  ].filter(Boolean).join(', ');
  return `  - [${KIND[post.kind]}] ${post.title}` + (details && `\n      ${details}`)
    + (post.keepBecause ? `\n      Giữ bài vì ${post.keepBecause}` : '');
}

function printGroup(heading: string, posts: FakePost[]): void {
  if (posts.length > 0) console.log(`\n${heading} (${posts.length}):\n${posts.map(describePost).join('\n')}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const isDelete = args.includes('--delete');
  if (args.some(arg => arg !== '--delete')) throw new Error(`Không hiểu "${args.join(' ')}". Dùng: ${COMMAND} [--delete]`);
  if (!process.env.MONGODB_URI) throw new Error('Chưa có MONGODB_URI. Hãy chạy ở thư mục gốc của dự án, nơi có file .env.');

  // Không tự tạo bảng hay chỉ mục: lệnh liệt kê phải thật sự chỉ đọc.
  await mongoose.connect(databaseUri(), { serverSelectionTimeoutMS: 10_000, autoIndex: false, autoCreate: false });
  console.log(`Database: ${mongoose.connection.name} tại ${mongoose.connection.host}`);

  const posts = isDelete ? await removeFakeData() : await findFakeData();
  if (posts.length === 0) return console.log('Không có dữ liệu mẫu bịa nào.');

  printGroup(isDelete ? 'ĐÃ XÓA CẢ BÀI' : 'SẼ XÓA CẢ BÀI', posts.filter(p => !p.keepBecause));
  printGroup(isDelete ? 'ĐÃ GỠ PHẦN GIẢ, GIỮ BÀI' : 'SẼ GỠ PHẦN GIẢ, GIỮ BÀI', posts.filter(p => p.keepBecause));
  console.log(isDelete
    ? '\nXong. Tải lại trang web để thấy thay đổi.'
    : `\nChưa thay đổi gì. Xóa rồi không khôi phục được; muốn xóa thì chạy: ${COMMAND} --delete`
      + '\nChỉ xóa sau khi web đã chạy bản mới, vì bản cũ thêm lại dữ liệu này mỗi lần khởi động.');
}

try {
  await main();
} catch (err) {
  console.error('❌', (err as Error).message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
