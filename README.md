# ⚽ FC TNT - Nền Tảng Quản Trị Đội Bóng Phong Trào Toàn Diện

<p align="center">
  <img src="./assets/images/logo-512.png" alt="FC TNT Logo" width="140" height="140" style="border-radius: 50%; box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);">
</p>

<p align="center">
  <strong>"Đá hết mình – Thắng cùng mừng, Thua cùng uống"</strong>
</p>

<p align="center">
  <a href="https://fc-tnt.onrender.com/"><img src="https://img.shields.io/badge/🌐_Website_Live-fc--tnt.onrender.com-10b981?style=for-the-badge" alt="Website Live"></a>
  <img src="https://img.shields.io/badge/Node.js-22.18+-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB">
  <img src="https://img.shields.io/badge/Socket.IO-Realtime_Sync-010101?style=for-the-badge&logo=socket.io&logoColor=white" alt="Socket.IO">
  <img src="https://img.shields.io/badge/AI-Google_Gemini-4285F4?style=for-the-badge&logo=google&logoColor=white" alt="Gemini AI">
</p>

---

## 📖 Giới Thiệu (Overview)

**FC TNT** là ứng dụng web quản lý bóng đá phong trào (phủi) hiện đại, chuyên nghiệp, tối ưu cho sân bóng 7 người. Ứng dụng giải quyết toàn bộ các bài toán thường nhật của một đội bóng phong trào: từ xếp đội hình chiến thuật, chấm điểm phong độ bằng AI, đồng bộ diễn biến trận đấu trực tiếp liên thiết bị, chia tiền sân nhanh với VietQR, đến dự báo thời tiết sân đấu và lưu giữ kỷ niệm anh em.

Ứng dụng hoạt động theo kiến trúc **Single-Page Application (SPA)** nhẹ, mượt mà trên cả trình duyệt máy tính lẫn điện thoại di động (hỗ trợ PWA).

---

## ✨ Tính Năng Nổi Bật (Key Features)

### 1. 📋 Sơ Đồ Chiến Thuật Sân 7 Chuẩn Phong Cách Sofascore (3-1-2)
- Trực quan hóa sân bóng cỏ nhân tạo với đầy đủ các vị trí: Thủ môn (GK), Trung vệ thòng (CB), 2 Hậu vệ cánh dập (LB/RB), Tiền vệ trung tâm cầm nhịp (CM) và 2 Tiền đạo cánh (LF/RF).
- Đổi vị trí linh hoạt, chọn cầu thủ đá chính / dự bị chỉ bằng 1 chạm.
- Tự động hiển thị huy hiệu thẻ phạt, bàn thắng, kiến tạo và điểm rating trực tiếp trên sơ đồ.

### 2. 🤖 Chấm Điểm Trận Đấu Bằng Trí Tuệ Nhân Tạo (AI Match Rating)
- Tích hợp **Google Gemini AI Flash & Smart NLP Rule Engine** am hiểu văn hóa bóng đá phủi Việt Nam.
- Tự động nhận diện biệt danh phủi (vd: *Quân Kun, Vinh Lê, ToDiu, Quang Voi, Hùng Sứt, Tài Thọ...*).
- Chấm điểm khắt khe, công tâm theo thang điểm 10 chuẩn Sofascore (4.0 -> 9.9), phát hiện siêu phẩm, kiến tạo, bọc lót, pha cứu thua xuất thần, tình huống bỏ lỡ và cả các pha "tấu hài" sân cỏ.

### 3. 📡 Đồng Bộ Trận Đấu Trực Tiếp Đa Thiết Bị (Live Match Sync)
- Quản lý trận đấu đang diễn ra theo thời gian thực (đồng hồ trận đấu, hiệp 1 / hiệp 2, tỉ số, sự kiện thẻ/bàn thắng/thay người).
- Công nghệ **Socket.IO Real-time Sync**: Đội trưởng bấm sự kiện trên sân, mọi thành viên khác mở web đều cập nhật tức thì mà không cần tải lại trang.

### 4. 🌦️ Radar Thời Tiết 7 Ngày & Thẩm Định Sân AKKA
- Dự báo thời tiết tại **Sân bóng đá AKKA (68 Đại Lộ Chu Văn An, Hà Nội)** từ Open-Meteo API.
- Tự động lọc 2 khung giờ thi đấu vàng: **Slot 1 (20h45 - 22h15)** và **Slot 2 (22h15 - 23h45)**.
- Chỉ số khả năng thi đấu (MPI 0 - 100%), radar mưa theo giờ, tình trạng mặt sân và gợi ý loại giày đinh TF chống trơn trượt.
- **Trợ lý FC TNT**: robot ở góc phải mọi trang, trả lời về thời tiết tại sân, thống kê cầu thủ, kết quả trận đấu, số dư và lịch sử trừ tiền (quỹ chỉ hiện với thành viên đã đăng nhập). Chạy được ngay không cần khóa API.

### 5. 💰 Sổ Quỹ & Chia Tiền Sân Tự Động (VietQR Payment)
- Nhập tổng tiền sân và nước uống -> Hệ thống tự động chia đều cho các thành viên tham gia thi đấu.
- Tạo mã **VietQR** chuyển khoản tức thì kèm cú pháp nộp tiền chuẩn xác.
- Theo dõi trạng thái đã đóng / chưa đóng tiền của từng người. Tích hợp Casso Webhook tự động đối soát giao dịch nộp tiền.

### 6. 🏆 Bảng Vinh Danh & Thống Kê Phong Độ (Hall of Fame)
- Đồng bộ trực quan 3 bảng xếp hạng: **Điểm trung bình (MVP)**, **Vua phá lưới (Chiếc Giày Vàng)** và **Vua kiến tạo (Nhạc Trưởng)**.
- Hiệu ứng vinh danh đặc trưng với huy hiệu bục nhận thưởng và vòng hào quang avatar.

### 7. 📸 Bảng Tin Khoảnh Khắc (FC TNT Moments)
- Đăng album ảnh kỷ niệm (liên hoan, ra mắt áo đấu, tiệc sinh nhật).
- Thả cảm xúc phong cách phủi: Bia, Tim, Bóng, Lửa (🍻, ❤️, ⚽, 🔥).
- Khung bình luận "chém gió" vui vẻ giữa các thành viên.

### 8. 🎨 Xuất Poster Trận Đấu 1-Chạm (Shareable Match Cards)
- Tạo ảnh poster đồ họa chất lượng cao kết quả trận đấu kèm logo, tỉ số và danh hiệu MOTM.
- 4 phong cách thiết kế: Cyber Neon, Gold Champion, Emerald Pitch, Crimson Fire sẵn sàng để chia sẻ lên Facebook, Zalo, Story.

---

## 🏗️ Cấu Trúc Dự Án (Project Structure)

Dự án được tổ chức theo kiến trúc **Modular Monolith** phân tách trách nhiệm rõ ràng:

```
FC-TNT/
├── assets/
│   ├── icons/            # Bộ icon favicon, apple-touch-icon, PWA icons
│   └── images/           # Logo CLB, logo.svg, hình ảnh nền
├── css/                  # [Mô-đun hoá] Giao diện phân tầng (base, matches, live, moments, finance, weather, effects, responsive)
│   └── style.css         # Master Stylesheet Hub tích hợp toàn bộ module
├── js/                   # Giao diện Single-Page App (ES modules, build bằng Vite)
│   ├── main.js           # Điểm vào: danh sách module theo thứ tự nạp
│   ├── core.js, api.js   # Service Locator window.TNT, Event Bus và cổng gọi API duy nhất
│   ├── state.js, state/  # Dữ liệu dùng chung, đồng bộ realtime, phiên đăng nhập
│   └── <tính năng>.js, <tính năng>/  # players, matches, finance, funds, moments, tactics, weather, poster...
├── models/               # Mongoose Schemas (MongoDB)
├── src/                  # Backend TypeScript, Node chạy trực tiếp không cần build
│   ├── server.ts, app.ts # Khởi động, kết nối MongoDB, gắn các router
│   ├── modules/          # auth, players, matches, funds, payments, moments, tactics, live-match, ai, weather...
│   ├── db/               # Kết nối, transaction, dữ liệu ban đầu, bản chụp chỉ-đọc khi mất kết nối
│   ├── middlewares/      # Giới hạn tần suất, HTTP headers, chặn ghi khi mất database, xử lý lỗi
│   └── shared/           # Kiểu dữ liệu, kiểm tra đầu vào, lỗi HTTP, realtime
├── tests/                # Test tự động chạy trên MongoDB trong bộ nhớ
├── utils/                # Quy tắc và dữ liệu dùng chung Backend & Frontend (UMD)
├── scripts/              # Công cụ tiện ích
│   └── generate_favicons.py # Script Python tự động sinh bộ favicon & logo
├── .env.example          # Mẫu biến môi trường (an toàn, không chứa secret)
├── index.html            # Khung giao diện chính SPA
├── manifest.json         # Cấu hình PWA
├── package.json          # Dependencies & npm scripts
├── server.js             # Điểm vào của npm start, nạp src/server.ts
├── vite.config.mjs, eslint.config.mjs, tsconfig.json
├── ARCHITECTURE.md       # Tài liệu chi tiết kiến trúc kỹ thuật
└── FEATURE_ROADMAP.md    # Lộ trình nâng cấp tính năng tương lai
```

> Chi tiết kỹ thuật vui lòng tham khảo [ARCHITECTURE.md](./ARCHITECTURE.md).

---

## 🚀 Cài Đặt & Chạy Dưới Local (Getting Started)

### 1. Yêu cầu môi trường
- **Node.js**: Phiên bản 22.18 trở lên (dự án dùng 24, xem `.node-version`)
- **MongoDB**: Đã cài cục bộ hoặc có tài khoản MongoDB Atlas (Cloud)

### 2. Clone mã nguồn & Cài đặt thư viện
```bash
# Clone repository
git clone https://github.com/nguyencongquana2/fc-tnt.git
cd fc-tnt

# Cài đặt các gói phụ thuộc
npm install
```

### 3. Cấu hình biến môi trường (`.env`)

Sao chép file cấu hình mẫu `.env.example` để tạo file cấu hình cục bộ:
```bash
cp .env.example .env
```

Mở file `.env` và thiết lập các giá trị phù hợp với môi trường của bạn:
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/fc_ntn
ADMIN_PIN=your_custom_admin_pin_here
GEMINI_API_KEY=your_gemini_api_key_here
```

#### Bảng tra cứu các biến môi trường:

| Biến môi trường | Bắt buộc | Mặc định / Ví dụ | Mục đích sử dụng |
| :--- | :---: | :--- | :--- |
| `PORT` | Không | `3000` | Cổng HTTP mà server lắng nghe |
| `MONGODB_URI` | **Có** | `mongodb://localhost:27017/fc_ntn` | Chuỗi kết nối MongoDB (Local hoặc MongoDB Atlas) |
| `ADMIN_PIN` | **Có** | `your_custom_admin_pin_here` | Mã PIN quyền Quản trị viên (Khuyến nghị: Tối thiểu 6 ký tự bí mật) |
| `GEMINI_API_KEY` | Tùy chọn | `your_gemini_api_key_here` | API Key Google Gemini (AI chấm điểm trận, giúp Trợ lý hiểu câu hỏi khó) |
| `TREASURER_PIN` | Tùy chọn | `your_treasurer_pin_here` | Mã PIN phân quyền Thủ quỹ (chỉ thao tác thu/chi quỹ đội) |
| `JWT_SECRET` | Nên có | `your_super_secret_jwt_key` | Khóa ký token phiên. Để trống thì mọi người phải đăng nhập lại sau mỗi lần deploy |
| `PUBLIC_FUND_BALANCES` | Tùy chọn | `false` | Đặt `true` để khách chưa đăng nhập cũng xem được sổ quỹ |
| `GEMINI_MODELS` | Tùy chọn | `gemini-flash-latest,...` | Danh sách model Gemini thử lần lượt |
| `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` | Tùy chọn | `http://localhost:11434/v1`, `tnt-assistant` | Mô hình tự cài cho Trợ lý theo chuẩn API OpenAI (Ollama, vLLM...), được hỏi trước Gemini |
| `TRUST_PROXY_HOPS` | Tùy chọn | `1` | Số lớp proxy phía trước máy chủ, dùng để lấy đúng IP người gọi |
| `CASSO_WEBHOOK_TOKEN`| Tùy chọn | `your_casso_webhook_token` | Token bảo mật đối soát tự động giao dịch nộp tiền VietQR |

> [!IMPORTANT]
> **Quy chuẩn bảo mật dự án:**
> - Tuyệt đối không commit file `.env` lên GitHub (đã được cấu hình chặn bởi `.gitignore`).
> - Luôn thay thế `ADMIN_PIN` bằng mã số bí mật của riêng bạn trước khi triển khai thực tế.
> - Trên môi trường Production (như Render), khai báo các biến này qua mục **Environment Variables** trên Dashboard quản lý.

### 4. Khởi động ứng dụng
```bash
# Chế độ phát triển (Tự động tải lại khi sửa code)
npm run dev

# Hoặc khởi động bình thường
npm start
```
Mở trình duyệt và truy cập: **`http://localhost:3000`**

Khi phát triển, trình duyệt nạp thẳng mã nguồn nên sửa file rồi tải lại trang là thấy ngay, không cần build.

### 5. Kiểm tra trước khi đẩy code
```bash
npm run check   # lint + kiểm tra kiểu + test + build
```
Có thể chạy riêng từng bước: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Test tự dựng MongoDB trong bộ nhớ (lần đầu sẽ tải MongoDB về máy) và không bao giờ đọc `.env`, nên không chạm vào dữ liệu thật. GitHub Actions chạy đúng các bước này cho mỗi lần push.

---

## 🔐 Xác Thực & Quản Trị (Admin Access)

- Hệ thống bảo vệ các tính năng quan trọng (Thêm/Sửa/Xóa cầu thủ, tạo trận đấu mới, quản lý quỹ đội) thông qua **Mã PIN bảo mật** cấu hình tại biến môi trường `ADMIN_PIN`.
- Để đăng nhập: Nhấn vào nút **"Đăng nhập Quản trị viên"** ở góc phải thanh điều hướng và nhập mã PIN của bạn.
- Các cơ chế bảo mật chuyên sâu đi kèm:
  - **Mã hóa PBKDF2**: Lưu trữ băm bảo mật kèm salt ngẫu nhiên cho mã PIN trong cơ sở dữ liệu.
  - **Chống Timing Attack**: Sử dụng `crypto.timingSafeEqual` để loại trừ khả năng tấn công phân tích thời gian phản hồi.
  - **Rate Limiting chống Brute-Force**: Giới hạn số lần thử mã PIN sai để chống việc dò quét tự động.
  - **HMAC SHA-256 Token**: Cấp quyền phiên an toàn cho trình duyệt với cơ chế tự hủy token sau khi hết hạn.

---

## 🌐 Triển Khai (Deployment)

Dự án được cấu hình sẵn để triển khai dễ dàng lên các nền tảng đám mây:

### Triển khai trên Render.com
1. Tạo một **Web Service** mới trên [Render.com](https://render.com/).
2. Kết nối với GitHub Repository của dự án.
3. Cấu hình thông tin:
   - **Environment**: `Node`
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `node server.js`
4. Khai báo các **Environment Variables**:
   - `MONGODB_URI`: Chuỗi kết nối tới MongoDB Atlas (kèm username/password).
   - `ADMIN_PIN`: Mã PIN bảo mật cho Quản trị viên (đặt chuỗi bảo mật riêng của bạn).
   - `GEMINI_API_KEY`: API Key lấy từ Google AI Studio.
   - `JWT_SECRET`: Chuỗi ngẫu nhiên dài, để phiên đăng nhập còn hiệu lực sau mỗi lần deploy.
   - `NODE_ENV`: `production`

---

## 🗺️ Lộ Trình Phát Triển (Roadmap)

Xem kế hoạch phát triển các tính năng tiếp theo (Tích hợp Bot thông báo Zalo, Sổ quỹ nâng cao, Điểm danh trận đấu...) tại tài liệu:
👉 **[FEATURE_ROADMAP.md](./FEATURE_ROADMAP.md)**

---

## 📄 Bản Quyền (License)

Dự án được phát triển và sở hữu bởi **FC TNT Club**.  
Mọi đóng góp và ý tưởng xin vui lòng liên hệ Ban cán sự đội bóng.
