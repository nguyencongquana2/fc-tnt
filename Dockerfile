# Đóng gói web FC TNT thành một image Docker.
#   Image     = bản đóng gói chỉ đọc: hệ điều hành + Node + thư viện + mã nguồn
#   Container = một bản đang chạy của image
# Mỗi lệnh bên dưới tạo một lớp (layer). Docker giữ lại các lớp không đổi, nên lần build sau chỉ làm lại từ chỗ có thay đổi.
# Cách build và chạy: xem mục "Chạy bằng Docker" trong README.md.

# ---------- Giai đoạn 1: build giao diện (chỉ dùng tạm, không nằm trong image cuối) ----------

# Bắt đầu từ image Node chính thức. "slim" là bản Debian rút gọn. Số phiên bản phải khớp với file .node-version.
# "AS build" đặt tên cho giai đoạn này để giai đoạn 2 lấy kết quả.
FROM node:24.14.1-slim AS build

# Mọi lệnh sau đó chạy trong thư mục /app của image (chưa có thì Docker tự tạo).
WORKDIR /app

# Chép riêng 2 file khai báo thư viện trước. Sửa code mà không đổi thư viện thì Docker dùng lại lớp "npm ci" bên dưới.
COPY package.json package-lock.json ./

# Cài đúng phiên bản ghi trong package-lock.json, gồm cả công cụ phát triển vì cần Vite để build.
RUN npm ci

# Chép những gì Vite cần: trang HTML, cấu hình, ảnh, CSS, JS và phần dùng chung với máy chủ.
COPY index.html vite.config.mjs ./
COPY assets ./assets
COPY css ./css
COPY js ./js
COPY utils ./utils

# Đóng gói giao diện vào /app/dist.
RUN npm run build

# ---------- Giai đoạn 2: image cuối cùng, chỉ giữ những gì cần để chạy ----------

# Bắt đầu lại từ image sạch: Vite, TypeScript, ESLint... ở giai đoạn 1 không đi theo.
FROM node:24.14.1-slim

WORKDIR /app

# Chế độ production: máy chủ phục vụ giao diện đã build trong dist/ thay vì mã nguồn (src/web/static.ts).
ENV NODE_ENV=production

# Lại chép file khai báo thư viện trước để tận dụng lớp đã lưu.
COPY package.json package-lock.json ./

# --omit=dev: chỉ cài thư viện lúc chạy. Xóa luôn bộ nhớ đệm của npm trong cùng lệnh để lớp này không phình to.
RUN npm ci --omit=dev && npm cache clean --force

# Điểm khởi động và các file máy chủ trả về trực tiếp.
COPY server.js manifest.json robots.txt sitemap.xml ./

# Ảnh, schema MongoDB, quy tắc dùng chung và mã nguồn máy chủ (Node chạy thẳng TypeScript, không cần biên dịch).
COPY assets ./assets
COPY models ./models
COPY utils ./utils
COPY src ./src

# Lấy giao diện đã build từ giai đoạn 1.
COPY --from=build /app/dist ./dist

# Chạy bằng người dùng thường có sẵn trong image thay vì root. Kẻ xấu chiếm được ứng dụng cũng bị hạn chế quyền.
USER node

# Ghi chú rằng ứng dụng nghe ở cổng 3000. Dòng này không tự mở cổng, khi chạy vẫn cần "-p 3000:3000".
EXPOSE 3000

# Cứ 30 giây hỏi /api/health một lần, cho 20 giây đầu để khởi động. Hỏng 3 lần liên tiếp thì container bị đánh dấu "unhealthy".
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Lệnh chạy khi container khởi động. Gọi thẳng node, không qua "npm start", để node nhận được tín hiệu dừng và tắt an toàn (src/server.ts).
CMD ["node", "server.js"]
