<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/images/tnt-logo.webp">
  <img src="./assets/images/tnt-logo-black.webp" alt="Logo FC TNT" width="360">
</picture>

# FC TNT

**Ứng dụng web quản lý đội bóng phủi sân 7: đội hình, trận đấu, quỹ đội và kỷ niệm.**

*"Đá hết mình – Thắng cùng mừng, Thua cùng uống"*

[![Kiểm tra và triển khai](https://github.com/nguyencongquana2/fc-tnt/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyencongquana2/fc-tnt/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22.18+-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/Backend-TypeScript-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-realtime-010101?logo=socket.io&logoColor=white)

### [Mở ứng dụng → fc-tnt.onrender.com](https://fc-tnt.onrender.com/)

[Tính năng](#tính-năng) · [Chạy trên máy](#chạy-trên-máy) · [Biến môi trường](#biến-môi-trường) · [Triển khai](#triển-khai-lên-render) · [Kiến trúc](./ARCHITECTURE.md)

</div>

---

## Giới thiệu

FC TNT gom những việc quen thuộc của một đội bóng phong trào vào một chỗ: xếp đội hình, ghi diễn biến trận, chấm điểm cầu thủ, chia tiền sân, xem thời tiết trước giờ đá và lưu ảnh kỷ niệm.

Ứng dụng chạy trên trình duyệt máy tính lẫn điện thoại, có thể thêm vào màn hình chính như một ứng dụng (vẫn cần mạng để dùng). Khi một người cập nhật dữ liệu, các máy khác đang mở web cũng thấy ngay.

## Tính năng

| | Tính năng | Làm được gì |
| :---: | :--- | :--- |
| 📋 | **Đội hình sân 7** | Sơ đồ 3-1-2 kiểu Sofascore, kéo thả để đổi vị trí hoặc thay người; hiện điểm, bàn thắng, kiến tạo và thẻ phạt ngay trên sân |
| 📡 | **Trận đấu trực tiếp** | Đồng hồ trận, tỉ số, ghi sự kiện bằng nút bấm hoặc giọng nói, đồng bộ giữa các máy của Quản trị viên |
| 🤖 | **Chấm điểm trận** | Gemini đọc diễn biến trận (hiểu cả biệt danh trong đội) rồi chấm từng người từ 4.0 đến 9.9; không có Gemini thì chấm bằng bộ luật có sẵn |
| 🏆 | **Bảng vinh danh** | Xếp hạng điểm trung bình, Vua phá lưới và Vua kiến tạo |
| 🧠 | **Sa bàn chiến thuật** | Kéo quân cờ, vẽ đường chạy, lưu bài phối hợp và cùng xem trực tiếp |
| 💰 | **Quỹ đội** | Nạp quỹ, chia đều tiền sân và nước, trừ vào ví mọi người ra sân bằng một nút; trừ nhầm thì hoàn tác được. Khách có người bảo lãnh thì trừ vào người bảo lãnh |
| 🌦️ | **Thời tiết sân AKKA** | Dự báo 7 ngày cho hai khung giờ 20h45 và 22h15, điểm nên đá từ 0 đến 100, mưa theo giờ và gợi ý giày |
| 💬 | **Trợ lý FC TNT** | Hỏi bằng tiếng Việt về thời tiết, thống kê, kết quả trận và quỹ. Không cần khóa API |
| 📸 | **Khoảnh khắc** | Đăng album ảnh giữ đúng tỉ lệ, thả cảm xúc 🍻 ❤️ ⚽ 🔥 và bình luận; tìm kiếm, dòng thời gian, "ngày này năm xưa", sinh nhật sắp tới và tường ảnh |
| 🎨 | **Poster kết quả** | Xuất ảnh vuông 1:1 hoặc dọc 9:16 với 4 bộ màu để chia sẻ lên Facebook, Zalo |

## Công nghệ

| Phần | Sử dụng |
| :--- | :--- |
| Giao diện | HTML, CSS, JavaScript thuần (ES modules), đóng gói bằng Vite |
| Máy chủ | Node.js chạy trực tiếp TypeScript, Express, Socket.IO |
| Dữ liệu | MongoDB qua Mongoose; ảnh có thể lưu trên Cloudinary |
| Dịch vụ ngoài | Google Gemini, Open-Meteo |
| Kiểm tra | ESLint, TypeScript, `node:test`, GitHub Actions |

## Chạy trên máy

**Cần có:** Node.js 22.18 trở lên (dự án dùng bản trong [`.node-version`](./.node-version)) và MongoDB cài trên máy hoặc MongoDB Atlas.

```bash
git clone https://github.com/nguyencongquana2/fc-tnt.git
cd fc-tnt
npm install
cp .env.example .env
```

Mở `.env`, đặt ít nhất `MONGODB_URI` và `ADMIN_PIN`, rồi chạy:

```bash
npm run dev
```

Truy cập **http://localhost:3000**. Sửa giao diện xong chỉ cần tải lại trang, không phải build.

### Các lệnh

| Lệnh | Tác dụng |
| :--- | :--- |
| `npm run dev` | Chạy máy chủ, tự khởi động lại khi sửa code |
| `npm start` | Chạy máy chủ bình thường |
| `npm run build` | Đóng gói giao diện vào `dist/` |
| `npm test` | Chạy test trên MongoDB trong bộ nhớ, không chạm dữ liệu thật |
| `npm run test:ui` | Build rồi mở web bằng Chrome để kiểm tra giao diện trên máy tính và điện thoại. Cần cài sẵn Chrome |
| `npm run check` | Lint, kiểm tra kiểu, test, build và test giao diện. Nên chạy trước khi đẩy code |
| `node src/db/clean-fake-data.ts` | Liệt kê bài đăng, bình luận, lượt thích bịa mà bản cũ từng thêm vào database trong `.env`. Thêm `--delete` để xóa thật, chỉ dùng sau khi web đã chạy bản mới |

Lần chạy test đầu tiên sẽ tải MongoDB về máy nên lâu hơn những lần sau.

### Chạy bằng Docker

Không bắt buộc, Render vẫn chạy thẳng bằng Node. Cách này chạy bản production mà không cần cài Node, chỉ cần Docker và file `.env`. Từng dòng được giải thích ngay trong [`Dockerfile`](./Dockerfile).

```bash
docker build -t fc-tnt .
docker run --rm --name fc-tnt -p 3000:3000 --env-file .env -e NODE_ENV=production -e PORT=3000 fc-tnt
```

Mở `http://localhost:3000`. Dừng bằng `docker stop fc-tnt`.

- Container dùng đúng database ghi trong `.env`. Nếu đó là database thật thì mọi thao tác trên web đều là thật.
- Trong container, `localhost` là chính container. MongoDB hoặc mô hình AI chạy trên máy bạn thì đổi `localhost`, `127.0.0.1` trong `.env` thành `host.docker.internal`.
- Docker đọc `.env` nguyên văn: không đặt giá trị trong dấu nháy, không ghi chú thích cùng dòng.

## Biến môi trường

Mẫu đầy đủ kèm giải thích nằm trong [`.env.example`](./.env.example).

| Biến | Cần thiết | Ý nghĩa |
| :--- | :---: | :--- |
| `MONGODB_URI` | **Có** | Chuỗi kết nối MongoDB |
| `ADMIN_PIN` | **Có** | Mã PIN Quản trị viên, nên từ 6 ký tự |
| `JWT_SECRET` | Nên có | Khóa ký phiên đăng nhập. Để trống thì mọi người phải đăng nhập lại sau mỗi lần deploy |
| `TREASURER_PIN` | Tùy chọn | Mã PIN Thủ quỹ |
| `FUND_VIEWER_PIN` | Tùy chọn | Mã đội: mã chung để anh em vào web và xem quỹ. Để trống thì Quản trị viên đặt trong ứng dụng |
| `GEMINI_API_KEY` | Tùy chọn | Khóa Gemini để chấm điểm trận và giúp Trợ lý hiểu câu hỏi khó |
| `GEMINI_MODELS` | Tùy chọn | Danh sách model Gemini, thử lần lượt |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` | Tùy chọn | Mô hình tự cài cho Trợ lý theo chuẩn API OpenAI, được hỏi trước Gemini |
| `CLOUDINARY_*` | Tùy chọn | Lưu ảnh lên Cloudinary |
| `ALLOWED_ORIGINS` | Tùy chọn | Các tên miền được gọi API, cách nhau bằng dấu phẩy |
| `PORT` | Tùy chọn | Cổng máy chủ, mặc định `3000` |
| `TRUST_PROXY_HOPS` | Tùy chọn | Số lớp proxy phía trước máy chủ, mặc định `1` |

> [!IMPORTANT]
> Không đưa file `.env` lên GitHub. Khi deploy, khai báo các biến trong phần cài đặt của nhà cung cấp.

## Đăng nhập và bảo mật

Người chưa đăng nhập chỉ thấy trang giới thiệu; máy chủ cũng từ chối mọi API khác. Mỗi máy chỉ cần đăng nhập một lần. Quyền được chia như sau:

| Vai trò | Đăng nhập bằng | Quyền chính |
| :--- | :--- | :--- |
| Quản trị viên | Mã PIN | Quản lý cầu thủ, trận đấu, tiền sân từng trận và dữ liệu; xem sổ quỹ nhưng không ghi sổ |
| Thủ quỹ | Mã PIN | Người duy nhất ghi sổ quỹ: nạp quỹ, trừ tiền sân, điều chỉnh, hoàn tác |
| Cầu thủ | Tài khoản riêng | Hồ sơ cá nhân, xem sổ quỹ, đăng bài |
| Anh em trong đội | Mã đội dùng chung | Xem toàn bộ web và sổ quỹ, không thấy số điện thoại và tài khoản ngân hàng |

Mật khẩu và mã PIN lưu trong database được băm bằng PBKDF2 kèm salt. Việc đăng nhập bị giới hạn số lần thử sai, và đổi mã PIN sẽ thu hồi các phiên cũ của vai trò đó.

## Cấu trúc thư mục

```text
fc-tnt/
├── index.html      Khung giao diện
├── js/, css/       Giao diện, chia theo tính năng
├── src/            Máy chủ TypeScript
│   ├── modules/    auth, players, matches, funds, tactics, assistant...
│   ├── db/         Kết nối và dữ liệu ban đầu
│   └── shared/     Kiểu dữ liệu và hàm dùng chung
├── models/         Mongoose schema
├── utils/          Quy tắc dùng chung cho máy chủ và giao diện
├── tests/          Test tự động
├── finetune/       Huấn luyện mô hình riêng cho Trợ lý
└── assets/         Logo, icon, hình ảnh
```

## Triển khai lên Render

1. Tạo **Web Service** trên [Render](https://render.com/) và kết nối repository này.
2. Đặt **Build Command**: `npm install --include=dev && npm run build`
3. Đặt **Start Command**: `node server.js`
4. Khai báo `NODE_ENV=production`, `MONGODB_URI`, `ADMIN_PIN`, `JWT_SECRET` và các biến tùy chọn cần dùng.

### Tự động triển khai

Mỗi lần gộp vào `main`, [GitHub Actions](./.github/workflows/ci.yml) chạy lint, kiểm tra kiểu, test, build và test giao diện. Đạt hết thì mới yêu cầu Render triển khai đúng commit đó, rồi đợi tới khi web chạy bản mới. Cài đặt một lần:

1. Trên Render, mở Web Service, vào **Settings → Deploy Hook** và sao chép địa chỉ. Đây là thông tin bí mật: ai có nó cũng triển khai được.
2. Trên GitHub, vào **Settings → Secrets and variables → Actions → New repository secret**, đặt tên `RENDER_DEPLOY_HOOK_URL` và dán địa chỉ vào.
3. Trên Render, đổi **Auto-Deploy** thành **Off** để không triển khai hai lần.

Chưa có secret thì bước triển khai được bỏ qua và Render vẫn hoạt động theo cài đặt Auto-Deploy của nó.

## Tài liệu thêm

- [ARCHITECTURE.md](./ARCHITECTURE.md): kiến trúc và nơi tìm từng phần mã nguồn
- [FEATURE_ROADMAP.md](./FEATURE_ROADMAP.md): tính năng đã có, giới hạn hiện tại và việc chưa làm
- [finetune/README.md](./finetune/README.md): cách huấn luyện mô hình cho Trợ lý

---

<div align="center">

Dự án của **FC TNT Club**. Góp ý xin gửi Ban cán sự đội bóng.

</div>
