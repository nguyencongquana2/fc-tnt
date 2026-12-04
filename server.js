// Điểm vào của "npm start". Toàn bộ backend nằm trong src/ và được Node chạy trực tiếp từ TypeScript.

const [major, minor] = process.versions.node.split('.').map(Number);

if (major < 22 || (major === 22 && minor < 18)) {
  console.error(`❌ FC TNT cần Node.js 22.18 trở lên (đang dùng ${process.version}). Tải bản LTS tại https://nodejs.org`);
  process.exit(1);
}

import('./src/server.ts').catch(err => {
  console.error('❌ Không khởi động được máy chủ:', err);
  process.exit(1);
});
