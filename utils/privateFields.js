/**
 * FC TNT - Trường riêng tư của cầu thủ (SSOT)
 * Server không gửi các trường này cho người vào bằng Mã đội; client xóa chúng khỏi bộ nhớ khi không còn phiên thành viên.
 * Số dư ví (fundBalance) không nằm ở đây: ai vào được web cũng xem được sổ quỹ.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) root.TNTPrivateFields = api; // Trình duyệt
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const PRIVATE_FIELDS = [
    'phone', 'bankCode', 'bankAccountNumber', 'bankAccountName',
    'username', 'role', 'mustChangePassword', 'accountStatus', 'lastLogin'
  ];

  /** Bản sao của cầu thủ không còn thông tin riêng tư. */
  function withoutPrivateFields(player) {
    const copy = { ...player };
    PRIVATE_FIELDS.forEach(field => delete copy[field]);
    return copy;
  }

  return { PRIVATE_FIELDS, withoutPrivateFields };
});
