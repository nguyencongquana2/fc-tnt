/**
 * FC TNT - Official Team Roster Seed Data (SSOT)
 * Danh sách 15 cầu thủ mặc định, chỉ máy chủ dùng khi database còn trống hoặc đang mất kết nối.
 * KHÔNG ghi số điện thoại, tài khoản ngân hàng vào mã nguồn: các thông tin này chỉ nằm trong database.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) { // Trình duyệt
    root.OFFICIAL_PLAYERS = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  return [
    { id: 'p_1', name: 'Quân Kun', nickname: 'Quân Kun', number: 5, position: 'DF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Hậu vệ cánh trái', fundBalance: 0 },
    { id: 'p_2', name: 'Vinh Lê', nickname: 'Vinh Lê', number: 6, position: 'MF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền vệ trung tâm điều tiết', fundBalance: 0 },
    { id: 'p_3', name: 'ToDiu', nickname: 'ToDiu', number: 24, position: 'GK', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Thủ môn bắt chính', fundBalance: 0 },
    { id: 'p_4', name: 'Tài Thọ', nickname: 'Tài Thọ', number: 7, position: 'FW', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền đạo cánh phải bứt tốc', fundBalance: 0 },
    { id: 'p_5', name: 'Công Thắng', nickname: 'ct', number: 11, position: 'MF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Kỹ thuật lắt léo', fundBalance: 0 },
    { id: 'p_6', name: 'Quang', nickname: 'Voi', number: 69, position: 'DF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Trung vệ thòng không chiến', fundBalance: 0 },
    { id: 'p_7', name: 'Trường Giang', nickname: 'Trường Giang', number: 8, position: 'MF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền vệ năng động', fundBalance: 0 },
    { id: 'p_8', name: 'Bùi Tiến', nickname: 'Tiến', number: 31, position: 'DF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Hậu vệ bọc lót', fundBalance: 0 },
    { id: 'p_9', name: 'Công Tiến', nickname: 'Tiếnn', number: 22, position: 'MF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền vệ cánh tốc độ', fundBalance: 0 },
    { id: 'p_10', name: 'Đức Bắc', nickname: 'Đức Bắc', number: 4, position: 'DF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Hậu vệ cánh phải dập khỏe', fundBalance: 0 },
    { id: 'p_11', name: 'Đình Chiến', nickname: 'Đình Chiến', number: 19, position: 'MF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tạt bóng chuẩn xác', fundBalance: 0 },
    { id: 'p_12', name: 'Hùng Sứt', nickname: 'Hùng Sứt', number: 10, position: 'FW', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền đạo cánh trái sát thủ', fundBalance: 0 },
    { id: 'p_13', name: 'Đình Anh', nickname: 'Đình Anh', number: 67, position: 'DF', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Hậu vệ tranh chấp tốt', fundBalance: 0 },
    { id: 'p_14', name: 'Thành Nam', nickname: 'Nam Cao', number: 88, position: 'FW', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Tiền đạo đánh đầu', fundBalance: 0 },
    { id: 'p_15', name: 'Sỹ Nam', nickname: 'Nam Thấp', number: 12, position: 'GK', avatar: '', phone: '', joinDate: '2025-01-01', note: 'Thủ môn phản xạ', fundBalance: 0 }
  ];
});
