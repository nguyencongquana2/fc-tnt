# Kiến Trúc Dự Án FC TNT (Architecture Overview)

Tài liệu tóm tắt cấu trúc kỹ thuật và định hướng tra cứu mã nguồn của dự án FC TNT.

---

## 1. Mục Đích Dự Án & Tech Stack

- **Mục đích**: Ứng dụng web của đội bóng đá phủi **FC TNT**: danh sách cầu thủ, sơ đồ trận sân 7 (3-1-2) kiểu Sofascore, ghi trận trực tiếp (Live Match), chấm điểm, bảng vinh danh, quỹ đội và trừ tiền sân từng trận, sa bàn chiến thuật, khoảnh khắc (Moments), dự báo thời tiết sân đấu và Trợ lý trả lời câu hỏi.
- **Tech Stack**:
  - **Backend**: Node.js 22.18+ chạy trực tiếp TypeScript (không cần build), Express.js, MongoDB (Mongoose ODM).
  - **Realtime Sync**: Socket.IO (đồng bộ dữ liệu tức thì giữa các thiết bị khi có thay đổi).
  - **Frontend**: Vanilla HTML5, CSS3, JavaScript (ES modules), mô hình Single-Page Application (SPA) không dùng framework. Vite gộp và nén khi build production.
  - **Kiểm tra tự động**: ESLint, TypeScript, `node:test` trên MongoDB trong bộ nhớ, GitHub Actions (`npm run check`).
  - **Dịch vụ tích hợp**: AI chấm điểm trận (Gemini), Trợ lý FC TNT (bộ luật, thêm Gemini hoặc mô hình tự cài khi cần), Open-Meteo.

---

## 2. Cấu Trúc Thư Mục

```
FC-TNT/
├── css/                  # Giao diện, mỗi nhóm một file
│   ├── base.css          # Design system, CSS variables, typography, navbar, modal base
│   ├── icons.css         # Icon SVG Tabler (sprite trong index.html), màu tone-*
│   ├── landing.css       # Trang giới thiệu cho người chưa đăng nhập
│   ├── pitch-bg.css      # Hình nền sân cỏ đêm (sọc cỏ, đường kẻ sân tự vẽ, vệt đèn)
│   ├── pager.css         # Thanh phân trang dùng chung
│   ├── matches.css       # Sơ đồ sân 7 Sofascore, thẻ cầu thủ & AI rating modal
│   ├── live.css          # Trợ lý sân cỏ Live Companion & Voice Logger
│   ├── moments.css       # Bảng tin khoảnh khắc, photo grid Facebook & lightbox
│   ├── finance.css       # Modal tiền sân & danh sách chia tiền
│   ├── funds.css         # Sổ quỹ đội bóng, modal nạp quỹ & bảng số dư ví
│   ├── weather.css       # Thời tiết: thẻ 7 ngày, chi tiết giờ đá & hiệu ứng mưa, sấm chớp
│   ├── assistant.css     # Robot nổi & khung trò chuyện của Trợ lý FC TNT
│   ├── tactics.css       # Bảng sa bàn sân 7, quân cờ kéo thả, thanh công cụ vẽ & playbook
│   ├── players.css       # Hồ sơ & form cầu thủ, cấp tài khoản, bảng xếp hạng
│   ├── match-detail.css  # Cửa sổ chi tiết trận, chấm điểm, sửa nhanh trên sân
│   ├── match-form.css    # Form trận đấu & khách mời
│   ├── account.css       # Đăng nhập, mã PIN, hồ sơ cá nhân, đổi mật khẩu
│   ├── effects.css       # Cửa sổ xuất poster, vương miện & bục hạng nhất, gợn sóng khi bấm nút
│   ├── responsive.css    # Bố cục trên điện thoại & máy tính bảng
│   ├── ux.css            # Thanh tab dưới đáy, hộp thoại & menu "⋯" dùng chung, chữ không bị cắt
│   ├── utilities.css     # Class dùng chung, mỗi class một việc nhỏ
│   └── accessibility.css # Lớp truy cập nạp cuối: focus bàn phím, giảm chuyển động, chữ số thẳng cột
├── js/                   # Module logic phía Client (SPA)
│   ├── main.js           # Điểm vào: danh sách DUY NHẤT các module và thứ tự nạp (Vite đọc file này)
│   ├── core.js           # [Decoupling] Service Locator & Event Bus trung tâm (window.TNT)
│   ├── api.js            # Cổng gọi API duy nhất (TNT.api): gắn token, chuẩn hóa kết quả, không ném lỗi
│   ├── theme.js          # Nút đổi giao diện sáng/tối, lưu lựa chọn trên máy (tnt_theme)
│   ├── pager.js          # Phân trang dùng chung (TNT.pager), giữ trang khi realtime vẽ lại
│   ├── menu.js           # Menu "⋯" gom thao tác phụ: chỉ cần đánh dấu HTML .tnt-menu
│   ├── app.js            # [Facade] Khởi động ứng dụng & trang Tổng quan
│   ├── app/              # [Mô-đun hoá] Phân tách nghiệp vụ xác thực & hồ sơ cá nhân
│   │   ├── app-auth.js       # Quản lý PIN Admin, Thủ Quỹ, Đăng nhập Cầu thủ, Đổi mật khẩu & Header UI
│   │   └── app-profile.js    # Modal hồ sơ cá nhân (My Profile Hub), cập nhật avatar & liên kết ví quỹ
│   ├── state.js          # [Facade] StateManager: dữ liệu dùng chung, thông báo thay đổi theo nhóm, sao lưu
│   ├── state/            # [Mô-đun hoá] Phân tách nghiệp vụ State
│   │   ├── state-sync.js      # Ghi lên máy chủ, tải lại đúng nhóm vừa đổi, tín hiệu Socket.IO
│   │   ├── state-auth.js      # Quản lý PIN Admin, Token Thủ Quỹ, Token PBKDF2 Cầu thủ & Session
│   │   ├── state-players.js   # Quản lý danh sách cầu thủ, avatar, thống kê phong độ & Leaderboards
│   │   ├── state-matches.js   # Lịch sử trận đấu, kết quả, chi phí quỹ và tổng quan phong độ đội
│   │   └── state-social.js    # Khoảnh khắc (Moments), cảm xúc, bình luận & kịch bản sa bàn (Tactics)
│   ├── tactics/          # [Mô-đun hoá] Phân tách nghiệp vụ sa bàn sân 7
│   │   ├── tactics-screen.js      # Toàn màn hình (Fullscreen) & tự động xoay ngang 90° trên Mobile
│   │   ├── tactics-canvas.js      # Nét vẽ trên canvas: mũi tên, đường cong, vùng, nhãn chữ
│   │   ├── tactics-pieces.js      # Quản lý 14 quân cờ, ma trận sơ đồ (3-1-2, 2-3-1, 3-2-1), kéo thả cảm ứng
│   │   ├── tactics-playbook.js    # Kho bài tập mẫu, bộ lọc danh mục, thảo luận & lưu kịch bản
│   │   └── tactics-realtime.js    # Điều phối phòng họp Socket.IO trực tiếp
│   ├── matches.js        # Bộ điều phối trung tâm (Facade) module trận đấu
│   ├── matches/          # [Mô-đun hoá] Phân tách nghiệp vụ trận đấu chi tiết
│   │   ├── matches-list.js        # Render thẻ danh sách trận & banner Live Match
│   │   ├── matches-detail.js      # Modal chi tiết trận (#match-detail-modal), đội hình sân 7 & reviews
│   │   ├── matches-form.js        # Modal tạo/sửa trận (#match-form-modal), chọn đội hình & PIN bảo mật
│   │   ├── matches-guest.js       # Thêm nhanh viện binh/khách (#quick-add-guest-modal), áo đấu & tích hợp đội hình
│   │   ├── matches-pitch-dnd.js   # Kéo-thả (Drag & Drop) hoán đổi vị trí & thay người ghế dự bị
│   │   ├── matches-pitch-edit.js  # Thẻ chấm điểm nhanh (Quick Edit Card), thanh trượt & steppers
│   │   ├── matches-pitch.js       # Render sa bàn sân 7 Sofascore (3-1-2), huy hiệu sự kiện & MOTM
│   │   ├── matches-ai-review.js   # Bảng nhận xét phong độ, mở rộng/thu gọn & bộ lọc
│   │   ├── matches-ai.js          # Modal chấm điểm AI (#ai-match-rating-modal), API Gemini & áp dụng rating
│   │   ├── matches-live.js        # Trợ lý sân cỏ Live Companion (Orchestrator & Sync)
│   │   ├── matches-live-save.js   # Lưu trận Live có xác nhận MongoDB & giữ draft khi lỗi
│   │   ├── matches-live-report.js # Nhật ký sự kiện theo trận, tóm tắt Zalo & chuyển sang AI chấm điểm
│   │   ├── matches-live-timer.js  # Đồng hồ thi đấu, Screen Wake Lock & điểm danh Roster
│   │   ├── matches-live-events.js # Bộ chọn cầu thủ sự kiện nhanh & Timeline trực tiếp
│   │   └── matches-live-voice.js  # Ghi sự kiện bằng giọng nói: nhận chữ rồi dò tên & từ khóa
│   ├── players.js        # [Facade] Bộ điều phối trung tâm module cầu thủ
│   ├── players/          # [Mô-đun hoá] Phân tách nghiệp vụ quản lý cầu thủ & tài khoản
│   │   ├── players-list.js      # Render lưới thẻ FIFA cầu thủ (#players-grid-container) & ví quỹ
│   │   ├── players-form.js      # Modal thêm/sửa (#player-modal), form submit & xóa cầu thủ
│   │   ├── players-provision.js # Modal cấp tài khoản & đặt lại mật khẩu (#admin-provision-modal)
│   │   └── players-profile.js   # Modal chi tiết hồ sơ (#player-profile-modal) & nén ảnh Canvas
│   ├── finance.js        # [Facade] Bộ điều phối trung tâm chia tiền sân
│   ├── finance/          # [Mô-đun hoá] Phân tách nghiệp vụ chia tiền sân
│   │   ├── finance-modal.js      # Giao diện Modal (#match-finance-modal), form chi phí & tính toán
│   │   ├── finance-checklist.js  # Danh sách chia tiền, trừ quỹ & xuất báo cáo Zalo
│   │   └── finance-sync.js       # Lưu cấu hình, ghi nhận trừ quỹ & cập nhật modal đang mở khi máy khác thay đổi
│   ├── finance-funds.js  # Bộ điều phối trung tâm (Facade) phân hệ Sổ Quỹ Đội & Ví Thành Viên
│   ├── funds/            # [Mô-đun hoá] Phân tách nghiệp vụ sổ quỹ chi tiết
│   │   ├── funds-core.js     # Trạng thái số dư, render bảng chính & thanh chỉ số an toàn
│   │   ├── funds-topup.js    # Modal nạp quỹ (#modal-funds-topup), bulk inputs & tính tổng tức thì
│   │   ├── funds-history.js  # Modal lịch sử (#modal-funds-history), bộ lọc Filter Pills & bảng giao dịch
│   │   └── funds-adjust.js   # Quyền Thủ Quỹ (PIN), điều chỉnh số dư thủ công & xuất báo cáo Zalo
│   ├── awards.js         # Bảng vinh danh & danh hiệu
│   ├── poster.js         # [Facade] Bộ điều phối trung tâm tạo poster ảnh
│   ├── poster/           # [Mô-đun hoá] Phân tách nghiệp vụ kết xuất đồ họa Canvas & xuất file
│   │   ├── poster-core.js     # Quản lý modal, lựa chọn (1:1 / 9:16, 4 bộ màu) & điều phối vẽ
│   │   ├── poster-draw.js     # Bộ màu, mặt sân, tỉ số, chỉnh cỡ chữ & ngắt dòng
│   │   ├── poster-elements.js # Phần thông tin: cầu thủ xuất sắc, ghi bàn, kiến tạo, đội hình
│   │   └── poster-export.js   # Tải ảnh PNG, sao chép ảnh vào Clipboard & Web Share API
│   ├── moments.js        # [Facade] Bộ điều phối trung tâm module khoảnh khắc
│   ├── moments/          # [Mô-đun hoá] Phân tách nghiệp vụ khoảnh khắc chi tiết
│   │   ├── moments-feed.js        # Bảng tin khoảnh khắc, photo grid Facebook & thả cảm xúc
│   │   ├── moments-comments.js    # Quản lý gửi/xóa bình luận an toàn & realtime Socket.IO
│   │   ├── moments-lightbox.js    # Xem ảnh/video toàn màn hình (Modal Lightbox)
│   │   ├── moments-upload.js      # Trích xuất metadata video, nén ảnh canvas & upload Cloudinary CDN
│   │   ├── moments-modal.js       # Form đăng bài (#moment-form-modal), quản lý hàng đợi media & submit
│   │   └── moments-sidebar.js     # Hai cột bên bảng tin (từ 1200px): tìm kiếm, danh mục, dòng thời gian, ngày này năm xưa, sinh nhật, tường ảnh
│   ├── weather.js        # [Facade] Bộ điều phối trung tâm module thời tiết
│   ├── weather/          # [Mô-đun hoá] Phân tách nghiệp vụ thời tiết
│   │   ├── weather-core.js   # Tải dự báo, thẻ 7 ngày & khung ở trang Tổng quan
│   │   └── weather-radar.js  # Chi tiết ngày, 2 slot thi đấu & diễn biến 17h-24h
│   ├── assistant.js      # [Facade] Trợ lý FC TNT: robot nổi ở góc phải mọi trang
│   ├── assistant/        # Giao diện trợ lý
│   │   ├── assistant-store.js # Lịch sử trò chuyện trên thiết bị, tự xóa khi đăng xuất
│   │   └── assistant-view.js  # Robot, khung trò chuyện, danh sách lịch sử
│   ├── landing.js        # Trang giới thiệu cho người chưa đăng nhập
│   ├── a11y.js           # Bàn phím và trình đọc màn hình: focus trong cửa sổ, thẻ bấm được bằng Enter/Space
│   ├── navigation.js     # Nút Back và phím Esc: đóng cửa sổ đang mở, hoặc về tab trước
│   ├── mobile-nav.js     # Điện thoại: nút "Thêm" của thanh tab dưới đáy, ẩn nút trợ lý khi cuộn xuống
│   ├── visits.js         # Lượt truy cập: báo mỗi lần mở web, cửa sổ xem số của Quản trị viên
│   ├── effects.js        # Số chạy tăng dần, mưa ở khung thời tiết, biểu tượng bay khi thả cảm xúc
├── models/               # Mongoose Schemas (MongoDB)
│   ├── Player.js         # Hồ sơ cầu thủ & số dư quỹ (fundBalance)
│   ├── FundTransaction.js # Lịch sử biến động số dư ví thành viên (Top-up, Match deduct, Adjust)
│   ├── Match.js          # Lịch sử trận đấu & đội hình
│   ├── LiveMatchDraft.js # Bản nháp trận đấu Live đồng bộ realtime
│   ├── Moment.js         # Bài đăng khoảnh khắc & bình luận
│   ├── Tactic.js         # Kịch bản sa bàn chiến thuật & bình luận trao đổi
│   ├── Visit.js          # Lượt truy cập theo ngày và theo máy (không có tên người)
│   └── Team.js           # Thông tin đội bóng, mã PIN Admin & Thủ Quỹ (PBKDF2-SHA512 + 16 bytes salt)
├── src/                  # Backend TypeScript (ES modules)
│   ├── server.ts         # Đọc .env, mở cổng, kết nối MongoDB, tắt an toàn khi Render deploy
│   ├── app.ts            # createApp(): middleware và danh sách router (test dùng lại đúng hàm này)
│   ├── realtime-server.ts # Gắn Socket.IO, phòng quản lý, phòng sa bàn
│   ├── modules/          # Mỗi nghiệp vụ một thư mục: *.routes (HTTP) -> *.service (xử lý) -> *.presenter (dữ liệu trả về)
│   │   ├── auth/         # PIN Quản trị/Thủ quỹ/Mã đội (pin-roles), phiên cầu thủ, token HMAC, middleware phân quyền
│   │   ├── players/      # Cầu thủ, ẩn thông tin riêng tư với khách, tác giả bình luận
│   │   ├── matches/      # Trận đấu, danh sách nộp tiền sân (match-finance)
│   │   ├── funds/        # Sổ quỹ: fund.service (nạp, điều chỉnh, hoàn tác), match-deduction (trừ ví), fund-ledger
│   │   ├── moments/      # Khoảnh khắc có phân trang; ảnh base64 cũ được phục vụ qua đường dẫn riêng
│   │   ├── tactics/      # Kịch bản sa bàn, thảo luận, phòng họp Socket.IO (tactics-room)
│   │   ├── live-match/   # Bản nháp trận đang đá đồng bộ nhiều máy
│   │   ├── system/       # /api/data, thông tin đội, lượt truy cập, sao lưu và khôi phục
│   │   ├── ai/           # Chấm điểm trận: Gemini và bộ quy tắc nội bộ (còn là .js, có .d.ts)
│   │   ├── weather/      # Lấy dự báo Open-Meteo, giữ bản gần nhất khi bị từ chối
│   │   ├── assistant/    # Trợ lý FC TNT: understand (hiểu câu hỏi) -> *-answers (lấy số liệu thật, trả lời)
│   │   └── upload/       # Chữ ký tải ảnh/video lên Cloudinary
│   ├── db/               # models.ts (kiểu cho models/), connection (databaseUri, withTransaction), seed, read-snapshot;
│   │                     #   clean-fake-data (lệnh dọn dữ liệu mẫu bịa của bản cũ, phần xử lý ở fake-data)
│   ├── middlewares/      # rate-limiter, security-headers, require-database (503 khi mất DB), error-handler
│   ├── shared/           # types, validate, errors, realtime, gemini, llm (Gemini/mô hình tự cài), cors, client-ip, shared-utils (nạp utils/)
│   └── web/static.ts     # Phục vụ dist/ ở production hoặc mã nguồn khi phát triển (danh sách thư mục cho phép)
├── tests/                # node:test: access, assistant, avatar, fake-data, funds, payments, social, system (helpers.ts dựng MongoDB trong bộ nhớ)
│   └── ui/               # Mở web bằng Chrome thật (browser.ts) và các ca kiểm thử giao diện (ui.test.ts). Chạy bằng npm run test:ui
├── utils/                # [DRY - Shared Logic] Mô-đun dùng chung giữa Backend & Frontend (UMD)
│   ├── officialPlayers.js # Nguồn sự thật duy nhất (SSOT) cho 15 cầu thủ mặc định ban đầu
│   ├── guestJersey.js    # Nhận diện khách mời (SSOT), chọn ảnh đại diện để hiển thị (avatarOf), sinh Áo Đấu SVG
│   ├── officialTactics.js # Bài chiến thuật mẫu sân 7, chỉ thêm khi database chưa có bài nào
│   ├── tacticsPieces.js  # 15 quân cờ sân 7 mặc định & bóng dùng chung Server/Client (SSOT)
│   ├── officialAliases.js # Bảng biệt danh của anh em, chỉ máy chủ nạp
│   ├── playerAliases.js   # Các cách gọi tên cầu thủ, dùng khi chấm điểm & ghi bằng giọng nói
│   ├── forecast.js        # Dự báo sân AKKA: đọc đúng giờ mưa, điểm nên đá, gợi ý giày
│   ├── matchRating.js     # Bộ chấm điểm theo luật; giữ bàn thắng, kiến tạo đã lưu khi AI chấm
│   ├── playerStats.js     # Thống kê cầu thủ & bảng xếp hạng (trang Vinh danh và Trợ lý dùng chung)
│   ├── privateFields.js  # Các trường cầu thủ không gửi cho khách
│   ├── birthday.js       # Ngày sinh cầu thủ "MM-DD" (không lưu năm): đọc, hiển thị, đếm ngày tới sinh nhật
│   └── validators.js      # Bộ kiểm chuẩn dữ liệu đầu vào (URL Scheme an toàn, Avatar, Comment, Reactions) dùng chung UMD
├── .env                  # Biến môi trường (MONGODB_URI, GEMINI_API_KEY, ADMIN_PIN)
├── .gitignore
├── index.html            # Khung giao diện Single-Page Application
├── manifest.json         # Cấu hình Progressive Web App (PWA)
├── package.json          # Dependencies và lệnh start, dev, build, lint, typecheck, test, test:ui, check
├── vite.config.mjs, eslint.config.mjs, tsconfig.json, .node-version
├── Dockerfile, .dockerignore # Chạy web bằng Docker (tùy chọn). Thêm thư mục máy chủ cần thì thêm COPY; đổi .node-version thì đổi cả 2 dòng FROM
├── .github/workflows/ci.yml # Pull request: lint, typecheck, test, build, test giao diện, build thử Docker. Gộp vào main: kiểm tra đạt thì triển khai lên Render
├── robots.txt            # Chỉ thị SEO cho Googlebot & chặn bot cào ngốn băng thông
├── server.js             # Điểm vào của npm start: kiểm tra phiên bản Node rồi nạp src/server.ts
└── sitemap.xml           # Sơ đồ trang web phục vụ SEO
```

### `src/modules/` (API Backend)
Mỗi nghiệp vụ tách ba lớp: `*.routes.ts` chỉ nhận request và kiểm tra quyền, `*.service.ts` chứa quy tắc và gọi MongoDB, `*.presenter.ts` / `*.input.ts` quyết định dữ liệu được trả ra và được phép ghi vào. Các quy tắc quan trọng:

- **Tiền chỉ đổi qua một cửa**: `postEntry()` trong `funds/fund.service.ts` là nơi duy nhất thay đổi `fundBalance`, luôn kèm một dòng `FundTransaction` trong cùng transaction. `PUT /players` và khôi phục sao lưu không sửa được số dư.
- **Hoàn tác không xóa lịch sử**: ghi một bút toán `REFUND` ngược dấu, mỗi giao dịch chỉ hoàn tác được một lần; suất tiền sân tương ứng trở lại chưa nộp.
- **Trạng thái nộp tiền do máy chủ giữ**: client gửi cấu hình chi phí (`PUT /matches/:id/finance`) hoặc từng thay đổi (`PATCH .../toggle-payment`, `PATCH .../payments`), không gửi cả danh sách đã nộp.
- **Tiền sân trừ thẳng vào quỹ**: `POST /funds/deduct-match` trừ suất của từng người (khách có bảo lãnh thì trừ ví người bảo lãnh). Khách không có bảo lãnh thì ghi nhận đã thu tiền mặt bằng `PATCH .../toggle-payment`.
- **Quyền**: `requireAdmin`, `requireTreasurer`, `requireAdminOrTreasurer` trong `auth/auth.middleware.ts`. Đổi PIN hoặc mật khẩu thu hồi các phiên cũ.
- **Thông tin riêng tư** (SĐT, số tài khoản, số dư) chỉ trả cho người đã đăng nhập; danh sách trường ở `utils/privateFields.js`.
- **Mất kết nối MongoDB**: đọc từ bản chụp gần nhất, mọi thao tác ghi trả 503 để người dùng biết chưa lưu.

### `models/` (Dữ liệu & Mongoose Schemas)
Chứa các định nghĩa Schema cấu trúc dữ liệu lưu trong MongoDB:
- `Player.js`: Hồ sơ cầu thủ (họ tên, biệt danh, số áo, vị trí, ảnh đại diện, thông tin ngân hàng, trạng thái khách mời `isGuest`) và hệ thống tài khoản thành viên (`username`, `passwordHash` PBKDF2, `mustChangePassword`, `role`, `fundBalance`, `accountStatus`, `preferredFoot`, `height`, `weight`, `bio`, `birthday` (chỉ ngày/tháng "MM-DD"), `lastLogin`).
- `Match.js`: Chi tiết trận đấu (ngày giờ, đối thủ, sân đấu, sơ đồ sân 7, bàn thắng, kiến tạo, điểm rating, MOTM, chi phí trận).
- `FundTransaction.js`: Nhật ký giao dịch biến động số dư quỹ (nạp quỹ `TOPUP`, trừ tiền sân sau trận `MATCH_DEDUCT`, điều chỉnh `ADJUSTMENT`, hoàn quỹ `REFUND`).
- `LiveMatchDraft.js`: Lưu trữ trạng thái tạm thời của trận đấu đang live/chưa kết thúc để đồng bộ thời gian thực.
- `Moment.js`: Dữ liệu bài đăng kỷ niệm đội bóng (tiêu đề, hình ảnh, video, danh sách gắn thẻ, biểu cảm reactions, bình luận). `media` là nguồn duy nhất cho ảnh/video, mỗi mục kèm `width`/`height` để chọn bố cục lưới và giữ chỗ trước khi ảnh tải; `images`/`videoUrl` chỉ còn ở bài cũ, sửa bài sẽ xóa trống hai trường này.
- `Tactic.js`: Lưu trữ bài tập sa bàn chiến thuật (tọa độ x/y 14 quân cờ sân 7 + bóng, các nét vẽ mũi tên/vùng highlight, sơ đồ đội hình, tác giả và danh sách bình luận góp ý).
- `Team.js`: Thông tin chung của đội và cấu hình mã PIN quản trị (Admin PIN).

### `js/` (Logic Xử Lý Phía Client)
Chứa toàn bộ logic giao diện, nghiệp vụ và tương tác dữ liệu:
- `core.js`: Không gian tên chung `window.TNT` (Service Locator) và Event Bus nội bộ (`TNT.bus` / `TNT.events`). Tiện ích dùng chung (`TNT.utils.escapeHtml`, `TNT.utils.formatMoney`, `TNT.utils.formatDate`, `TNT.utils.formatDay` cho ngày "DD/MM/YYYY", `TNT.utils.fundStatus` chia ví quỹ thành Dồi dào / Sắp hết / Hết quỹ / Đang nợ, `TNT.utils.copyToClipboard`), hộp thoại của web thay `alert`/`confirm` của trình duyệt (`await TNT.ui.confirm(nội dung, { title, okText, danger })` trả về true/false, `TNT.ui.alert`) và thông báo toast (`TNT.ui.showToast`, tự động lắng nghe sự kiện `toast:show`, `toast:error`, `toast:success`, `toast:info`). Các tên cũ trên `window` (`escapeHtml`, `formatMoney`, `formatDay`, `fundStatus`, `showToast`) vẫn dùng được. Không dùng `alert()`/`confirm()` của trình duyệt trong mã mới.
- `main.js`: Điểm vào. Thêm file JS mới thì thêm một dòng `import` ở đây, đúng thứ tự (mixin trước, file ghép sau). Mọi file chạy ở chế độ ES module nên biến dùng chung phải đi qua `window` / `window.TNT`.
- `api.js`: `TNT.api.get/post/put/patch/delete(path)` trả về `{ ok, status, data, error }`, tự gắn token của các phiên đang đăng nhập. Không gọi `fetch('/api/...')` trực tiếp ở nơi khác.
- `menu.js`: Menu "⋯" gom các thao tác phụ hoặc nguy hiểm (ví dụ Xóa tất cả trận, thao tác trên thẻ cầu thủ, cài đặt Quản trị ở Tổng quan). Chỉ cần đánh dấu `.tnt-menu` > `.tnt-menu-trigger` + `.tnt-menu-list` > `.tnt-menu-item`. Lúc mở, danh sách được chuyển ra `body` và đặt vị trí cố định cạnh nút (tính cả zoom của trang) nên không bị khung `overflow: hidden` cắt; Esc, bấm ra ngoài, cuộn trang thì đóng; phím mũi tên chọn mục.
- `pager.js`: `TNT.pager.slice(tên, danh sách, { size, filter })` lấy phần của trang đang xem, `TNT.pager.show(phần tử, view, { noun, onChange })` vẽ thanh phân trang ngay sau phần tử đó. Đổi `filter` thì về trang 1; danh sách ngắn lại thì lùi về trang cuối còn dữ liệu. Danh sách máy chủ phân trang (lịch sử quỹ) dùng `TNT.pager.current` và `TNT.pager.view`.
- `state.js` & `state/`: [Mô-đun hoá] `window.stateManager` giữ dữ liệu dùng chung. Thao tác ghi ném lỗi nếu máy chủ chưa xác nhận, nên giao diện bọc bằng `TNT.ui.attempt(action, 'thông báo thành công')`. Phân tách thành 5 submodule:
  - `state/state-sync.js`: `write()` gửi thao tác ghi, `refresh(nhóm)` chỉ tải lại nhóm vừa đổi, bỏ kết quả tải cũ hơn thao tác ghi, tải lại toàn bộ khi có mạng trở lại.
  - `state/state-auth.js`: Quản lý mã PIN Quản trị viên, xác thực tài khoản thành viên PBKDF2 Token, đổi mật khẩu và cấp tài khoản.
  - `state/state-players.js`: Quản lý danh sách cầu thủ, avatar, tính thống kê phong độ & bảng vinh danh.
  - `state/state-matches.js`: Quản lý lịch sử trận đấu, kết quả, chi phí quỹ và tổng quan phong độ toàn đội.
  - `state/state-social.js`: Quản lý bài đăng khoảnh khắc (Moments), cảm xúc reactions, bình luận và kịch bản sa bàn chiến thuật (Tactics).
- `app.js` & `app/`: [Mô-đun hoá] Khởi động ứng dụng & trang Tổng quan, kèm 2 submodule:
  - `app/app-auth.js`: Quản lý sự kiện đăng nhập PIN Quản trị, quyền Thủ Quỹ, đăng nhập thành viên (2 tab: Cầu thủ / Ban quản trị), đổi mật khẩu và cập nhật trạng thái huy hiệu header.
  - `app/app-profile.js`: Quản lý Modal hồ sơ cá nhân, xem/sửa thông số phong độ, tải ảnh đại diện & kiểm tra số dư ví quỹ.
- `tactics.js` & `tactics/`: [Mô-đun hoá] Sa bàn chiến thuật sân 7, gồm 5 submodule:
  - `tactics/tactics-screen.js`: Bộ điều khiển toàn màn hình (Fullscreen) và tự động xoay ngang 90° trên điện thoại.
  - `tactics/tactics-canvas.js`: Nét vẽ trên canvas (mũi tên, đường chuyền nét đứt, đường cong Bézier, khoanh vùng, nhãn chữ), hoàn tác và làm lại. Vẽ lại qua `requestAnimationFrame`, tối đa một lần mỗi khung hình.
  - `tactics/tactics-pieces.js`: Quản lý 14 quân cờ sân 7 + bóng, sơ đồ (3-1-2, 2-3-1, 3-2-1), kéo thả bằng chuột và cảm ứng (có xử lý `touchcancel`), modal đổi tên/số áo.
  - `tactics/tactics-playbook.js`: Kho kịch bản bài tập mẫu, bộ lọc danh mục, thảo luận góp ý, thả tim và modal lưu bài tập mới.
  - `tactics/tactics-realtime.js`: Điều phối phòng họp chiến thuật trực tiếp qua Socket.IO, tự vào/rời phòng khi mở/rời tab.
- `matches.js` & `matches/`: [Mô-đun hoá] Quản lý toàn bộ nghiệp vụ trận đấu, được điều phối qua facade `matches.js` và phân tách thành các submodule:
  - `matches/matches-list.js`: Render thẻ danh sách trận đấu trực quan và thẻ banner Live Match đang diễn ra.
  - `matches/matches-detail.js`: Quản lý Modal chi tiết trận (#match-detail-modal), dựng sa bàn sân 7 (3-1-2), danh sách dự bị & bộ lọc nhận xét phong độ cá nhân.
  - `matches/matches-form.js`: Quản lý Form tạo/sửa trận đấu (#match-form-modal), chọn danh sách tham gia, lưu trận & modal xác thực mã PIN an toàn khi sửa/xóa trận.
  - `matches/matches-guest.js`: Quản lý Thêm nhanh & Sửa thông tin Khách mời / Viện binh (#quick-add-guest-modal), tối giản biểu mẫu (họ tên, tên gọi, người bảo lãnh, vị trí, màu áo, đặc điểm nhận diện/mô tả), tự động sinh avatar Áo Đấu SVG theo màu & đưa ngay vào danh sách đăng ký ra sân.
  - `matches/matches-pitch-dnd.js`: Kéo-thả vị trí cầu thủ trên sân và cơ chế thay người vào/ra băng ghế dự bị.
  - `matches/matches-pitch-edit.js`: Thẻ Quick Edit chấm điểm cá nhân (1 - 10), bộ đếm bàn thắng/kiến tạo/thẻ phạt và lưu điểm toàn đội.
  - `matches/matches-pitch.js`: Vẽ các vị trí trên sân 3-1-2, huy hiệu sự kiện (⚽, 👟, 🟨, 🟥) và màu theo mức điểm.
  - `matches/matches-ai-review.js`: Bảng nhận xét từng cầu thủ: thu gọn/mở rộng và bộ lọc.
  - `matches/matches-ai.js`: Quản lý Modal chấm điểm AI (#ai-match-rating-modal), gọi endpoint Gemini API, xem trước kết quả và áp dụng điểm số vào sơ đồ trận đấu.
  - `matches/matches-live.js`: Mở/đóng modal ghi trận trực tiếp, đồng bộ bản nháp giữa các máy Quản trị viên qua Socket.IO.
  - `matches/matches-live-save.js`: Tạo payload và lưu trận Live; chỉ xóa bản nháp sau khi MongoDB xác nhận, giữ nguyên dữ liệu khi mất mạng/token hết hạn.
  - `matches/matches-live-report.js`: Giữ nhật ký sự kiện của 10 trận gần nhất trên máy (localStorage, không thêm trường vào database) để lưu trận trước rồi chấm điểm sau; tóm tắt gửi Zalo; nút "Hết Giờ ➔ AI Chấm Điểm".
  - `matches/matches-live-timer.js`: Quản lý đồng hồ thi đấu sân phủi, giữ sáng màn hình ngoài trời (Screen Wake Lock) và điểm danh đội hình.
  - `matches/matches-live-events.js`: Ma trận nút chọn cầu thủ sự kiện nhanh, ghi nhận diễn biến và hiển thị dòng thời gian (Timeline).
  - `matches/matches-live-voice.js`: Ghi sự kiện bằng giọng nói tiếng Việt: Web Speech API đổi thành chữ, sau đó dò tên cầu thủ và từ khóa.
- `players.js` & `players/`: [Mô-đun hoá] Quản lý cầu thủ, tài khoản & hồ sơ cá nhân, gồm 4 submodule:
  - `players/players-list.js`: Render lưới thẻ cầu thủ phong cách thẻ FIFA, hiển thị số áo, vị trí, số dư ví quỹ, đặc điểm nhận diện khách và bộ chỉ số phong độ.
  - `players/players-form.js`: Quản lý Modal thêm/sửa thông tin cầu thủ chính thức (#player-modal), tự động chuyển hướng sang modal sửa khách gọn nhẹ (#quick-add-guest-modal) khi chỉnh sửa viện binh/khách mời.
  - `players/players-provision.js`: Quản lý Modal cấp tài khoản thành viên (#admin-provision-modal), tạo mật khẩu ngẫu nhiên, gợi ý username & sao chép thông tin gửi Zalo.
  - `players/players-profile.js`: Quản lý Modal hồ sơ chi tiết (#player-profile-modal), hiển thị huy hiệu Khách mời, người bảo lãnh, thẻ nổi bật đặc điểm nhận diện (VD: Đeo kính, người cao), lịch sử chấm điểm từng trận và nén ảnh đại diện trước khi gửi lên.
- `finance.js` & `finance/`: [Mô-đun hoá] Tính tiền sân & chia tiền, gồm 3 submodule:
  - `finance/finance-modal.js`: Giao diện Modal (#match-finance-modal), nhập liệu chi phí, tự động tính chia đầu người & làm tròn. Hỗ trợ phân quyền liên thông cho cả Quản trị viên (Admin) và Thủ Quỹ (Treasurer).
  - `finance/finance-checklist.js`: Danh sách chia tiền (Đã trừ / Chưa trừ / Đã ứng tiền), nút Trừ Quỹ (trừ ví người bảo lãnh cho khách), ghi nhận tiền mặt cho khách không có bảo lãnh & xuất báo cáo Zalo.
  - `finance/finance-sync.js`: Gửi lần lượt các thay đổi tiền sân và cập nhật modal đang mở khi máy khác ghi nhận, vẫn giữ phần đang sửa dở.
- `finance-funds.js` & `funds/`: [Mô-đun hoá] Sổ Quỹ Đội & Ví Thành Viên, gồm 4 submodule:
  - `funds/funds-core.js`: Quản lý trạng thái số dư, render bảng danh sách ví, thanh chỉ số an toàn quỹ đội (Coverage Bar), bộ lọc trạng thái và sắp xếp (bấm tiêu đề cột số dư / số áo trên máy tính, hộp chọn trên điện thoại). Chỉ hiện thành viên chính thức, không có khách mời.
  - `funds/funds-topup.js`: Quản lý Modal Nạp Quỹ / Thu Tiền (#modal-funds-topup), nhập số tiền cho nhiều người một lượt và tính tổng.
  - `funds/funds-history.js`: Quản lý Modal Lịch Sử Biến Động (#modal-funds-history), lọc loại giao dịch (nạp quỹ, trừ tiền sân, điều chỉnh), nhật ký chi tiết. Riêng Thủ Quỹ được hoàn tác giao dịch bằng bút toán đảo (giao dịch gốc vẫn còn trong lịch sử), số dư trên mọi màn hình cập nhật ngay.
  - `funds/funds-adjust.js`: Xác thực mã PIN Thủ Quỹ, điều chỉnh số dư ví cá nhân thủ công kèm lý do và sao chép báo cáo quỹ để gửi Zalo.
- `awards.js`: Ba bảng xếp hạng: điểm trung bình, ghi bàn, kiến tạo. Chọn kỳ tổng kết theo tháng, năm hoặc tất cả; kỳ đang xem lưu ở `localStorage` (`fc_tnt_awards_period`).
- `poster.js` & `poster/`: [Mô-đun hoá] Tạo poster kết quả trận, gồm 4 submodule:
  - `poster/poster-core.js`: Quản lý trạng thái poster, mở/đóng Modal (#poster-generator-modal), tải trước ảnh và font rồi mới vẽ theo 2 tỉ lệ (1:1 / 9:16).
  - `poster/poster-draw.js`: Bốn bộ màu `THEMES` (ô màu trên nút chọn nằm ở `.swatch-*` trong `effects.css`, đổi thì đổi cả hai), mặt sân có tỉ số lớn: mỗi đội một nửa sân, đội thua mờ hơn.
  - `poster/poster-elements.js`: Phần thông tin dưới mặt sân. Mỗi khối trả về chiều cao trước rồi mới vẽ; phần còn lại của ảnh dành cho mặt sân nên không có khoảng trống, nhiều người ghi bàn quá thì chữ tự nhỏ lại.
  - `poster/poster-export.js`: Tải ảnh PNG, sao chép ảnh vào Clipboard để dán vào Zalo/Facebook, chia sẻ qua Web Share API trên điện thoại.
- `moments.js` & `moments/`: [Mô-đun hoá] Bảng tin khoảnh khắc, gồm 6 submodule:
  - `moments/moments-feed.js`: Hiển thị bảng tin & thả cảm xúc reactions (❤️, 🍺, ⚽, 🔥). Bài một ảnh: khung theo tỉ lệ ảnh (4:5 đến 1.91:1), ảnh vượt khung thu vừa và nền mờ lấp chỗ trống, không cắt. Bài nhiều ảnh: chọn bố cục lưới theo tỉ lệ ảnh đầu. Video Shorts/Reels/TikTok dùng khung 9:16.
  - `moments/moments-comments.js`: Gửi/xóa bình luận (nội dung luôn qua `escapeHtml`) & cập nhật realtime qua Socket.IO.
  - `moments/moments-lightbox.js`: Xem ảnh/video toàn màn hình (Modal Lightbox), chuyển ảnh trước/sau và hỗ trợ phím mũi tên.
  - `moments/moments-upload.js`: Xử lý ảnh và video trước khi đăng: đọc kích thước, thời lượng và ảnh bìa video (giữ tỉ lệ), nén ảnh client-side qua HTML5 Canvas & tải lên Cloudinary CDN có chữ ký số (ảnh trên 10MB gửi bản nén, ảnh HEIC đổi sang JPG). `mediaSrc(url, width)` / `mediaSrcset(url)` thêm `f_auto,q_auto,w_…` để ảnh Cloudinary vừa đủ nét mà nhẹ.
  - `moments/moments-modal.js`: Điều khiển Modal tạo/sửa bài (#moment-form-modal), gắn thẻ cầu thủ tham gia, quản lý hàng đợi sắp xếp media và gửi bài viết. `openCreateMomentModal(null, preset)` mở bài mới điền sẵn (đăng ảnh trận, chúc sinh nhật).
  - `moments/moments-sidebar.js`: Hai cột bên bảng tin trên màn hình từ 1200px. Bảng tin chỉ tải từng trang nên các cột dùng `GET /api/moments/overview` (tóm tắt mọi bài: ảnh bìa, vài ảnh đầu, số cảm xúc/bình luận, người được gắn thẻ). `focusMoment(id)` tải thêm trang cũ cho tới khi có bài rồi cuộn tới.
- `weather.js` & `weather/`: [Mô-đun hoá] Thời tiết sân AKKA. Cách đọc giờ mưa, điểm nên đá và gợi ý giày chỉ nằm ở `utils/forecast.js`, máy chủ và trình duyệt dùng chung. Phân tách thành 2 submodule:
  - `weather/weather-core.js`: Tải dự báo từ máy chủ (máy chủ không có thì tự hỏi Open-Meteo), lưới thẻ 7 ngày và khung thời tiết ở trang Tổng quan.
  - `weather/weather-radar.js`: Hiển thị chi tiết ngày thi đấu, 2 khung giờ 20h45 & 22h15, dự đoán mặt sân và diễn biến theo giờ (17:00 – 24:00).
- `assistant.js` & `assistant/`: Trợ lý FC TNT, robot nổi ở góc phải mọi trang. Dưới robot có nút (trên điện thoại tính cả chữ) thì robot tự nép vào mép phải (`keepOutOfTheWay`), còn chạm chữ thì thu nhỏ cho vừa lề trang, hết che thì đứng lại như cũ. Client chỉ gửi câu hỏi và vẽ câu trả lời; lịch sử trò chuyện nằm ở `localStorage`, bị xóa ngay khi một phiên đăng nhập đã dùng để hỏi không còn nữa vì câu trả lời có thể chứa số dư.
- `landing.js`: Trang giới thiệu, màn hình duy nhất khi chưa đăng nhập. `appModule.start()` chỉ chạy khi đã có phiên; mất phiên cuối cùng thì xóa dữ liệu trên máy và mở lại trang. Máy chủ chặn bằng `requireTeamAccess` (mọi `/api` trừ `landing`, `auth`, `health`, `status`), Socket.IO kiểm tra token khi bắt tay, ảnh khoảnh khắc dùng đường dẫn có chữ ký.
- `a11y.js`: Dùng web bằng bàn phím và trình đọc màn hình. Cửa sổ mở ra thì nhận focus, phím Tab chỉ chạy trong cửa sổ trên cùng, đóng lại thì focus về nút đã mở nó; `role="dialog"` và tên cửa sổ (lấy từ `.modal-title` hoặc `aria-label`) cũng gắn ở đây, nên cửa sổ mới dùng `.modal-overlay` không phải làm gì thêm. Thẻ hoặc nhãn bấm được mà không phải `<button>` thì viết thêm `role="button" tabindex="0"`; thẻ có nút thật bên trong thì đặt ở một dòng chữ trong thẻ, không đặt ở cả thẻ. Nút chỉ có ký hiệu (×, ◀) cần `aria-label`, ô nhập cần `<label for>` hoặc `aria-label`.
- `navigation.js`: Giữ lịch sử trình duyệt khớp với tab và số cửa sổ đang mở. Nút Back đóng cửa sổ trên cùng trước, hết cửa sổ mới về tab trước. Phím Esc cũng đóng cửa sổ trên cùng theo cùng cách (bấm nút đóng của cửa sổ đó), nên module không tự bắt Esc nữa; hộp thoại xác nhận và menu "⋯" xử lý Esc trước để không đóng lan xuống cửa sổ bên dưới.
- `mobile-nav.js`: Trên điện thoại (≤ 768px) thanh tab nằm dưới đáy với 4 tab chính và nút "Thêm" mở các tab phụ (đánh dấu `.tab-btn-more`: Giải Thưởng, Sa Bàn, Thời Tiết); đang ở tab phụ thì nút "Thêm" sáng lên. Cuộn xuống thì ẩn nút trợ lý cho khỏi che nội dung.
- `visits.js`: Đếm lượt truy cập. Mỗi máy có một mã ngẫu nhiên trong `localStorage`; mở lại sau 30 phút là lượt mới, máy đang đăng nhập Quản trị viên không tính. Cả đội dùng chung Mã đội nên chỉ có số lượt và số máy, không có tên.
- `effects.js`: Số thống kê chạy tăng dần khi mở tab, mưa và sấm chớp ở khung thời tiết (trời quang thì không vẽ gì), biểu tượng bay khi thả cảm xúc, gợn sóng khi bấm nút.

### `css/` (Giao Diện)
Mỗi nhóm giao diện một file:
- Không viết `style="..."` trong HTML/JS, trừ biến CSS riêng của từng thẻ (`--draw-delay`), giá trị lấy từ dữ liệu (màu theo điểm, độ rộng thanh tiến độ) và `display: none` do JS bật tắt.
- `!important` chỉ còn ở `accessibility.css`, nút Đăng xuất trên điện thoại (JS ghi `display` thẳng lên thẻ) và cỡ chữ 16px của ô nhập trên điện thoại (để iPhone không tự phóng to trang).
- Cỡ chữ lấy từ 12 bậc `--fs-xs` đến `--fs-7xl` khai báo ở `body` trong `base.css`.
- `base.css`: Design system, biến màu sắc (`:root`), typography, nút bấm, navbar, modal base, xác thực PIN và footer. Trên máy tính trang thu nhỏ bằng `zoom` của body: 90% ở 1024–1599px, 100% từ 1600px; mức này nằm trong biến `--page-zoom`, các độ dài `vh`/`vw` bên trong trang (cột bên Khoảnh khắc, lightbox, trợ lý, trang giới thiệu) chia cho biến này để ra đúng kích thước màn hình.
- `icons.css`: Kiểu cho icon SVG. Bộ Tabler Icons (MIT) nhúng dạng sprite `<symbol id="i-...">` ngay sau `<body>` trong `index.html`; dùng `<svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg>`, icon đặc thêm `icon-fill` và id hậu tố `-f`, màu có nghĩa dùng lớp `tone-*`.
- `pitch-bg.css`: Hình nền "Sân cỏ đêm" cho khối `.pitch-bg` ngay đầu `<body>`. Đường kẻ sân tự vẽ một lần khi mở trang; vệt đèn quét chậm chỉ dùng `transform`; tắt hiệu ứng khi người dùng bật giảm chuyển động.
- `pager.css`: Thanh phân trang dùng chung của `js/pager.js`.
- `matches.css`: Sơ đồ chiến thuật sân 7 Sofascore (3-1-2), bố cục modal 2 cột, thẻ cầu thủ, kéo thả và AI rating reviews.
- `live.css`: Giao diện Trợ lý sân cỏ Live Match, đồng hồ bấm giờ, ma trận nút bấm sự kiện và bảng điểm danh đội hình.
- `moments.css`: Bảng tin khoảnh khắc, lưới ảnh Facebook, biểu cảm cảm xúc, bình luận và lightbox xem ảnh.
- `finance.css`: Modal tiền sân và danh sách chia tiền.
- `weather.css`: Thẻ dự báo 7 ngày, chi tiết khung giờ đá và hiệu ứng mưa, sấm chớp.
- `assistant.css`: Robot và khung trò chuyện của Trợ lý; z-index nằm dưới mọi `.modal-overlay`.
- `players.css`: Hồ sơ cầu thủ, form thêm/sửa cầu thủ, cấp tài khoản, danh sách trống và bảng xếp hạng ở trang Vinh danh.
- `match-detail.css`: Cửa sổ chi tiết trận, thẻ sửa nhanh trên sân, chấm điểm và chọn người ra sân.
- `match-form.css`: Form thêm/sửa trận và cửa sổ khách mời.
- `account.css`: Cửa sổ đăng nhập, mã PIN, hồ sơ cá nhân, đổi mật khẩu và khung chung của các form.
- `effects.css`: Cửa sổ xuất poster, vương miện và bục hạng nhất, gợn sóng khi bấm nút.
- `responsive.css`: Bố cục trên điện thoại và máy tính bảng, thanh điều hướng dưới, vùng chạm.
- `ux.css`: Nạp sau `responsive.css`: thanh tab dưới đáy trên điện thoại (bỏ `backdrop-filter` của thanh menu vì nó làm phần tử `fixed` bên trong không xuống được đáy), nút trợ lý nhỏ lại, hộp thoại `TNT.ui.confirm`, menu `.tnt-menu`, chữ trên thẻ trận được xuống 2 dòng thay vì bị cắt, kết quả trận ghi bằng chữ, nút thao tác Sổ quỹ có chữ trên máy tính.
- `utilities.css`: Class dùng chung (`.text-gold`, `.row-sm`, `.mb-2`...), nạp sau các file khác để ghi đè được.
- `accessibility.css`: Lớp truy cập nạp sau cùng: viền `:focus-visible`, tôn trọng `prefers-reduced-motion`, màu vùng chọn chữ, `caret-color` và `tabular-nums` cho tỉ số, điểm, số tiền.

### `assets/` (Tài Nguyên Đồ Họa)
Được phân cấp rõ ràng:
- `assets/icons/`: Bộ icon favicon đa kích cỡ (`favicon.ico`, `favicon-48.png`, `favicon-192.png`, `favicon.png`, `favicon.svg`, `apple-touch-icon.png`).
- `assets/images/`: Logo đội `tnt-logo.webp` (chữ trắng cho nền tối: thanh menu, trang Tổng quan) và `tnt-logo-black.webp` (chữ đen cho nền sáng: README), robot Trợ lý `assistant-robot.webp` (nút nổi) và `assistant-avatar.webp` (ảnh đại diện nhỏ), ảnh nền khung trò chuyện `assistant-bg.webp` (khung thường) và `assistant-bg-expanded.jpg` (khung phóng to), cùng `logo.png`, `logo-512.png`.
- Ảnh gốc nằm ở thư mục `Bong_Da/Logo/` (ngoài dự án). Favicon, `apple-touch-icon.png`, logo PNG và các bản WebP đều cắt viền rồi thu nhỏ từ đó. Logo hiện tại lấy từ `logonew.png`; favicon và logo PNG đặt chữ đen trên nền trắng. `logo.svg` và `favicon.svg` chỉ bọc ảnh logo để các đường dẫn cũ vẫn hiện đúng logo.

### `utils/` (Mô-đun Dùng Chung - Nguyên Tắc DRY)
Áp dụng mẫu Universal Module Definition (UMD) để tái sử dụng mã nguồn đồng thời trên cả Node.js Backend (`module.exports`) và Trình duyệt Frontend (`window` global) mà không phụ thuộc vào bundler. Backend nạp chúng qua `src/shared/shared-utils.ts`:
- `officialPlayers.js`: Nguồn sự thật duy nhất (Single Source of Truth - SSOT) cho danh sách 15 cầu thủ chính thức mặc định. Có thông tin riêng nên chỉ máy chủ dùng, không gửi xuống trình duyệt.
- `guestJersey.js`: Nguồn sự thật duy nhất (SSOT) cho phân hệ Khách Mời / Viện Binh: bảng màu áo thi đấu (Trắng, Đỏ, Xanh, Vàng, Bra, Arg...), tự động sinh Vector SVG Avatar áo đấu theo màu sắc kèm ký hiệu/số áo, nhận diện `isGuestPlayer` và tìm người bảo lãnh `resolveGuestSponsor` dùng chung Client/Server (hỗ trợ tự động trừ ví người bảo lãnh). Mọi chỗ hiện ảnh cầu thủ đều gọi `avatarOf(player)`: ảnh thật của người đó, chưa có thì áo đấu mang số áo; không gán ảnh người lạ. `ownPhoto(url)` bỏ qua ảnh mẫu Unsplash còn lưu trong database cũ.
- `officialTactics.js`: Kịch bản các bài tập chiến thuật sân 7 chuẩn mẫu (phạt góc, ném biên, thoát pressing), chỉ máy chủ dùng để tạo dữ liệu ban đầu. Không kèm bình luận hay lượt thích; chỉ thêm khi chưa có bài nào nên bài đã xóa không quay lại.
- `tacticsPieces.js`: Nguồn sự thật duy nhất (SSOT) cho 15 quân cờ sân 7 và bóng mặc định, dùng chung giữa `src/modules/tactics/` và `js/tactics/tactics-pieces.js`.
- `officialAliases.js`: Bảng biệt danh phủi. Có tên thật nên chỉ máy chủ nạp; trình duyệt nhận qua `/api/data` sau khi đăng nhập.
- `playerAliases.js`: Các cách gọi tên một cầu thủ (`getPlayerAliases`): họ tên, biệt danh, số áo. Dùng khi ghi sự kiện bằng giọng nói và khi chấm điểm trận.
- `forecast.js`: Biến dữ liệu Open-Meteo thành dự báo 7 ngày và điểm nên đá của 2 khung giờ. Open-Meteo ghi mưa từ 20h đến 21h ở mốc 21h, nên giờ `H` phải đọc ở mốc `H + 1`. Trời quang mà đã tối (`is_day` của Open-Meteo) thì icon là `clear-night`, mặt trăng.
- `matchRating.js`: Bộ chấm điểm theo luật (`analyzeMatchWithNLP`), đếm bàn thắng và kiến tạo từ sự kiện Live (`countEventStats`), quy tắc số liệu cuối cùng (`reconcileStats`): AI không được làm mất bàn thắng, kiến tạo đã lưu. Máy chủ dùng khi không có Gemini, trình duyệt dùng khi mất kết nối. Kết quả ghi rõ `source` là bộ luật hay Gemini, kèm `notice` khi Gemini lỗi phải dùng bộ luật; cầu thủ không được nhắc tới thì nhận xét để trống.
- `playerStats.js`: `motmPlayerIds` (cầu thủ xuất sắc nhất trận: điểm cao nhất, từ 7 trở lên, bằng điểm thì tính tất cả), `computePlayerStats`, `rankPlayerStats`, cùng `filterMatchesByPeriod` / `listMatchPeriods` để tổng kết theo kỳ (`all`, `YYYY`, `YYYY-MM`). Trang Vinh danh, hồ sơ cầu thủ và Trợ lý dùng chung nên luôn ra cùng con số.
- `privateFields.js`: Danh sách trường cầu thủ chỉ dành cho người đã đăng nhập.
- `validators.js`: Bộ kiểm chuẩn dữ liệu đầu vào (URL Scheme an toàn chống javascript:/vbscript:/data:, Avatar 2.5MB, Comment, Reactions) dùng chung UMD.

---

## 3. Luồng Xử Lý Chính (Data Flow)

```
[Mở trang]   index.html -> js/main.js -> stateManager.loadData() hiện dữ liệu lưu trong máy
             -> GET /api/data (đội, cầu thủ, trận, chiến thuật, 20 khoảnh khắc mới nhất, phiên nào còn hiệu lực)
             -> commit('players', 'matches', ...) -> module nào dùng nhóm đó thì vẽ lại

[Thao tác]   Nút bấm -> stateManager.<hành động>() -> TNT.api (chỉ gửi trường vừa đổi)
             -> src/modules/*/*.routes -> service -> MongoDB
             -> trả về bản ghi đã lưu -> commit -> thông báo thành công (hoặc hoàn lại và hiện lý do)

[Máy khác]   service -> broadcastDataUpdate('matches') -> Socket.IO 'data_updated'
             -> stateManager.refresh('matches') chỉ tải lại GET /api/matches
```

### Build và chạy
- `npm run dev` / `npm start` không cần build: trình duyệt nạp thẳng `js/main.js`.
- `npm run build` tạo `dist/` (một file JS, một file CSS có mã băm). Khi `NODE_ENV=production` và có `dist/index.html`, `src/web/static.ts` phục vụ bản này và cho lưu cache vĩnh viễn.
- Không cần tăng số phiên bản `?v=` trong `index.html` nữa.

---

## 4. Bảng Tra Cứu Nhanh Khi Cần Chỉnh Sửa

Muốn sửa tính năng nào thì mở file ở cột giữa:

| Nội dung cần sửa đổi | File / Thư mục đích | Ghi chú |
| :--- | :--- | :--- |
| **Khởi động server, danh sách router, trang tĩnh** | [src/server.ts](src/server.ts), [src/app.ts](src/app.ts), [src/web/static.ts](src/web/static.ts) | Kết nối MongoDB, middleware chung, phục vụ giao diện |
| **Xác thực PIN, phân quyền Admin & Thủ Quỹ** | [src/modules/auth/](src/modules/auth/) | `pin-roles.ts`, `player-session.ts`, `auth.middleware.ts` |
| **API Cầu thủ & Upload Avatar** | [src/modules/players/](src/modules/players/) | Quản lý danh sách và hồ sơ cầu thủ |
| **API Trận đấu, Tiền sân, Live Match, AI Rating** | [matches/](src/modules/matches/), [live-match/](src/modules/live-match/), [ai/](src/modules/ai/) | Lịch sử trận, chia tiền, live draft, AI chấm điểm |
| **API Sổ Quỹ Đội, Nạp Quỹ & Ví Thành Viên** | [src/modules/funds/](src/modules/funds/) | Mọi thay đổi số dư đi qua `postEntry()` |
| **API Sa bàn chiến thuật, Playbook mẫu** | [src/modules/tactics/](src/modules/tactics/) | Kịch bản sa bàn, thảo luận & bài tập mẫu |
| **Realtime Whiteboard Socket sa bàn** | [src/modules/tactics/tactics-room.ts](src/modules/tactics/tactics-room.ts) | Điều phối phòng họp chiến thuật trực tiếp |
| **API Khoảnh khắc, Cảm xúc, Bình luận** | [src/modules/moments/](src/modules/moments/) | Feed khoảnh khắc, tương tác |
| **API Thời tiết Sân AKKA** | [src/modules/weather/](src/modules/weather/) | Lấy và giữ dự báo Open-Meteo. Cách tính điểm ở [utils/forecast.js](utils/forecast.js) |
| **Trợ lý FC TNT: thêm câu hỏi, đổi mô hình** | [src/modules/assistant/](src/modules/assistant/), [src/shared/llm.ts](src/shared/llm.ts) | Xem mục "Trợ lý FC TNT" bên dưới |
| **Cấu trúc trường dữ liệu MongoDB** | [models/](models/) | Mở model tương ứng (`Match.js`, `Player.js`, `FundTransaction.js`...) |
| **Gọi API từ client, State chung, Socket.IO** | [js/api.js](js/api.js), [js/state.js](js/state.js), [js/state/](js/state/) | `TNT.api`, `stateManager.write/refresh/commit` |
| **Giao diện sân 7 Sofascore, Live Match** | [js/matches.js](js/matches.js) | Giao diện pitch Sofascore & live match |
| **Chia tiền trận & trừ quỹ** | [js/finance.js](js/finance.js), [js/finance/](js/finance/), [src/modules/funds/](src/modules/funds/) | Công thức chia tiền, trừ quỹ từng người |
| **Danh sách cầu thủ phía giao diện** | [js/players.js](js/players.js) | Render danh sách và modal cầu thủ |
| **Bảng vinh danh, tính toán danh hiệu** | [js/awards.js](js/awards.js) | Điểm trung bình, ghi bàn, kiến tạo. Cách tính ở [utils/playerStats.js](utils/playerStats.js) |
| **Bài đăng kỷ niệm, bình luận phía Client** | [js/moments.js](js/moments.js) | Feed giao diện và tương tác |
| **Dự báo thời tiết phía Client** | [js/weather.js](js/weather.js) | Giao diện dự báo thời tiết |
| **Robot và khung trò chuyện** | [js/assistant.js](js/assistant.js), [css/assistant.css](css/assistant.css) | Giao diện Trợ lý FC TNT |
| **Xuất ảnh đồ hoạ / Poster trận** | [js/poster.js](js/poster.js) | Vẽ trực tiếp trên canvas |
| **Cấu trúc khung HTML, thẻ tab, modal popup** | [index.html](index.html) | Tìm theo `id="tab-..."` hoặc `id="modal-..."` |
| **Màu sắc, kích thước, hiệu ứng CSS, responsive** | [css/](css/) | Mỗi nhóm giao diện một file, nạp từ `index.html` |
| **Logo, robot Trợ lý** | [assets/images/](assets/images/) | Xuất lại từ ảnh gốc trong `Bong_Da/Logo/` khi đổi hình. Ảnh nền khung trò chuyện `assistant-bg*` đặt trong `css/assistant.css` |
| **Test tự động, CI/CD** | [tests/](tests/), [.github/workflows/ci.yml](.github/workflows/ci.yml) | Thêm ca kiểm thử khi sửa quy tắc về tiền hoặc phân quyền. Trang mới thì thêm vào `TABS` trong `tests/ui/ui.test.ts`. Job `deploy` dựa vào `version` của `/api/health` để biết bản mới đã lên web |

### Trợ lý FC TNT hoạt động thế nào
`POST /api/assistant/chat` đi qua ba bước:
1. **Hiểu câu hỏi** thành một `ToolCall`, ví dụ `{"tool":"fund_history","players":["me"],"kind":"out","period":"2026-11"}` (định nghĩa ở `assistant.types.ts`). Bộ luật `understand.ts` làm trước; chỉ khi nó không hiểu mới nhờ mô hình ngôn ngữ (`llm-planner.ts`), và kết quả của mô hình được kiểm tra lại từng trường bằng `sanitizeCall()`.
2. **Kiểm tra quyền** trong `assistant.service.ts`: chỉ trả lời người đã đăng nhập (cổng `requireTeamAccess`), "của tôi" là người đang đăng nhập.
3. **Trả lời** bằng số liệu thật từ database hoặc Open-Meteo (`fund-answers.ts`, `stats-answers.ts`, `weather-answers.ts`).

Mô hình ngôn ngữ không bao giờ nhận số dư, lịch sử quỹ hay số liệu trận đấu. Nó chỉ được tự viết câu trả lời cho chuyện ngoài lề (tool `chat`), với yêu cầu không nêu số liệu. Thêm loại câu hỏi mới = thêm tool vào `TOOLS`, luật nhận biết, hàm trả lời và ca kiểm thử trong `tests/assistant*.test.ts`. Đặt `LLM_BASE_URL` và `LLM_MODEL` để dùng mô hình tự fine-tune.
