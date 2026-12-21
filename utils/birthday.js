/**
 * FC TNT - Ngày sinh cầu thủ (SSOT cho máy chủ và trình duyệt)
 * Chỉ lưu ngày và tháng dạng "MM-DD": đủ để nhắc sinh nhật, không lộ tuổi khi Mã đội dùng chung bị lọt ra ngoài.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) root.TNTBirthday = api; // Trình duyệt
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const DAY_MS = 24 * 60 * 60 * 1000;

  /**
   * Nhận "DD/MM" (người dùng gõ, chấp nhận cả "D/M" và dấu chấm) hoặc "MM-DD" (đã lưu).
   * Trả về "MM-DD", chuỗi rỗng nếu bỏ trống, null nếu không phải ngày có thật.
   */
  function normalizeBirthday(value) {
    const raw = typeof value === 'string' ? value.trim() : '';
    if (!raw) return '';
    const stored = raw.match(/^(\d{2})-(\d{2})$/);
    const typed = raw.match(/^(\d{1,2})[/.](\d{1,2})$/);
    if (!stored && !typed) return null;
    const month = Number(stored ? stored[1] : typed[2]);
    const day = Number(stored ? stored[2] : typed[1]);
    if (month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null;
    return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  /** "MM-DD" → "DD/MM" để hiển thị và điền vào ô nhập. */
  function formatBirthday(value) {
    const normalized = normalizeBirthday(value);
    if (!normalized) return '';
    const [month, day] = normalized.split('-');
    return `${day}/${month}`;
  }

  /** Còn bao nhiêu ngày tới sinh nhật (0 là hôm nay). Sinh ngày 29/02 thì năm thường tính vào 28/02. */
  function daysUntilBirthday(value, today = new Date()) {
    const normalized = normalizeBirthday(value);
    if (!normalized) return null;
    const [month, day] = normalized.split('-').map(Number);
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const dateIn = year => {
      const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return new Date(year, month - 1, month === 2 && day === 29 && !isLeap ? 28 : day);
    };
    let next = dateIn(start.getFullYear());
    if (next < start) next = dateIn(start.getFullYear() + 1);
    return Math.round((next - start) / DAY_MS);
  }

  return { normalizeBirthday, formatBirthday, daysUntilBirthday };
});
