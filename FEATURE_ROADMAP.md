# Tính năng của FC TNT

Phần đầu là những gì đang chạy trong ứng dụng. Phần sau là những việc chưa làm. Cách tổ chức mã nguồn nằm ở [ARCHITECTURE.md](./ARCHITECTURE.md).

## Đã có

### Trận đấu

- Sơ đồ sân 7 theo đội hình 3-1-2: kéo thả để đổi vị trí, thay người với băng ghế dự bị. Mỗi cầu thủ hiện điểm, bàn thắng, kiến tạo và thẻ phạt.
- Lịch sử trận đấu: tỉ số, cầu thủ xuất sắc nhất và nhận xét từng người.
- Khách mời đá thay: nhập tên, người bảo lãnh, màu áo. Ảnh đại diện là chiếc áo đúng màu đó.

### Ghi trận trực tiếp

Dành cho Quản trị viên.

- Đồng hồ trận, tỉ số, điểm danh người có mặt.
- 18 nút sự kiện như bàn thắng, kiến tạo, cứu thua, chọc khe, sai lầm thủ môn. Màn hình không tự tắt khi đang ghi.
- Ghi bằng giọng nói tiếng Việt, mỗi lần một câu. Trình duyệt không hỗ trợ thì gõ câu đó vào.
- Bản nháp nằm trên máy chủ, đồng bộ giữa các máy đang đăng nhập Quản trị viên, nên đổi máy vẫn ghi tiếp được. Bỏ quên quá 12 giờ thì không mở lại nữa.
- Hết giờ thì sao chép tóm tắt gửi Zalo, hoặc chuyển thẳng sang chấm điểm.

### Chấm điểm trận

- Gemini đọc diễn biến và chấm từng người từ 4.0 đến 9.9, kèm nhận xét. Hiểu biệt danh trong đội.
- Không có khóa Gemini, hoặc Gemini lỗi, thì chấm bằng bộ luật có sẵn. Kết quả ghi rõ điểm đến từ đâu.
- Bàn thắng và kiến tạo đã lưu luôn được giữ, AI không sửa được.

### Vinh danh và thống kê

- Ba bảng xếp hạng: điểm trung bình, ghi bàn, kiến tạo. Xem theo tháng, năm hoặc toàn bộ.
- Hồ sơ từng cầu thủ: số trận, bàn thắng, kiến tạo, điểm trung bình và lịch sử chấm điểm.

### Tiền sân và quỹ đội

- Nhập tiền sân, tiền nước, chi phí khác; ứng dụng chia đều cho người ra sân.
- Thủ quỹ bấm một nút là trừ vào ví mọi người ra sân. Khách có người bảo lãnh thì trừ vào ví người đó, khách không có thì ghi nhận tiền mặt.
- Mỗi thành viên một ví: nạp quỹ, điều chỉnh có lý do, xem lịch sử. Hoàn tác bằng một giao dịch ngược, không xóa lịch sử.
- Báo cáo tiền sân và báo cáo quỹ soạn sẵn để dán vào Zalo.

### Sa bàn chiến thuật

- 14 quân cờ và bóng, ba sơ đồ có sẵn: 3-1-2, 2-3-1, 3-2-1.
- Vẽ đường chạy, đường chuyền, đường cong, khoanh vùng và ghi chữ. Có hoàn tác, làm lại và xóa hết nét vẽ.
- Lưu bài phối hợp vào kho chung, bình luận, thả tim.
- Phòng họp trực tiếp: một người kéo quân, các máy khác trong phòng thấy theo.
- Xem toàn màn hình, tự xoay ngang trên điện thoại.

### Khoảnh khắc

- Bài đăng nhiều ảnh và video, hoặc dán liên kết YouTube, Facebook, TikTok. Gắn thẻ người có mặt.
- Thả cảm xúc 🍻 ❤️ ⚽ 🔥, bình luận, lọc theo danh mục.
- Trên màn hình rộng có thêm tìm kiếm, dòng thời gian, ngày này năm xưa, sinh nhật sắp tới và tường ảnh.

### Poster kết quả

- Ảnh vuông 1:1 hoặc dọc 9:16, bốn bộ màu, chọn phần nào được hiện.
- Tải ảnh PNG, sao chép hoặc chia sẻ thẳng từ điện thoại.

### Thời tiết sân AKKA

- Dự báo 7 ngày từ Open-Meteo cho hai khung giờ 20h45 và 22h15.
- Điểm nên đá từ 0 đến 100, gợi ý giày, diễn biến từng giờ từ 17h đến 24h. Điểm tính bằng công thức cố định, không dùng AI.

### Trợ lý FC TNT

- Trả lời bằng tiếng Việt về thời tiết, thống kê, kết quả trận và quỹ. Số liệu luôn lấy từ dữ liệu của đội.
- Chạy bằng bộ luật nên không cần khóa API. Có thể nối thêm Gemini hoặc mô hình tự cài để hiểu câu khó.

### Tài khoản và phân quyền

- Bốn cách vào: PIN Quản trị viên, PIN Thủ quỹ, tài khoản cầu thủ, Mã đội dùng chung. Chưa đăng nhập thì chỉ thấy trang giới thiệu.
- Quản trị viên cấp tài khoản với mật khẩu tạm, sao chép để gửi riêng cho từng người.
- Cầu thủ tự sửa ảnh, biệt danh, số áo, vị trí, chân thuận, chiều cao, cân nặng, ngày sinh, số điện thoại và tài khoản ngân hàng.
- Mật khẩu và PIN lưu trong database được băm bằng PBKDF2-SHA512 kèm salt. Sai 5 lần trong 15 phút thì phải chờ.

### Khác

- Giao diện sáng và tối, dùng được bằng bàn phím và trình đọc màn hình.
- Thêm vào màn hình chính điện thoại như một ứng dụng.
- Sao lưu và khôi phục dữ liệu bằng file. Khôi phục không xóa dữ liệu đang có.

## Giới hạn hiện tại

- Phải có mạng mới dùng được. Khi máy chủ mất kết nối database thì chỉ xem được, không lưu được.
- Lần đầu đăng nhập, cầu thủ được nhắc đổi mật khẩu tạm nhưng không bị bắt buộc.
- Người xem chưa theo dõi được tỉ số lúc trận đang đá, chỉ thấy khi trận đã lưu.
- Chưa cấu hình Cloudinary thì mỗi video tối đa 7MB.
- Ứng dụng không nối với ngân hàng. Thủ quỹ nhận tiền xong rồi tự ghi vào quỹ.
- Chỉ lưu trận theo sơ đồ 3-1-2. Các sơ đồ khác chỉ có trong sa bàn.

## Chưa làm

Chưa mục nào có ngày hoàn thành.

### Dự định

| Việc | Nội dung |
| :--- | :--- |
| Điểm danh trước trận | Mỗi người báo đi được, đến muộn hoặc nghỉ; báo cho đội trưởng khi chưa đủ 7 người |
| Quỹ tháng | Ai đã đóng, ai còn thiếu của từng tháng |
| Chi tiêu ngoài trận | Ghi các khoản mua bóng, in áo, liên hoan |
| Kỷ lục đội | Trận thắng đậm nhất, chuỗi bất bại dài nhất, nhiều bàn nhất trong một trận, các giải đã dự |

### Ý tưởng, chưa chắc làm

| Việc | Nội dung |
| :--- | :--- |
| Bot Zalo hoặc Telegram | Nhắc lịch đá, gửi kết quả và poster vào nhóm |
| Kho video kỹ năng | Video theo vị trí và bài phối hợp sân 7 |
| AI viết bài tường thuật | Viết lại trận đấu từ diễn biến đã ghi |
| Chia đội đá tập | Chia hai đội cân sức theo điểm trung bình |
| Gợi ý lời viết cho ảnh | Gợi ý khi đăng bài khoảnh khắc |

Cập nhật: 30/12/2026
