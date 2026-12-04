/**
 * FC TNT - Funds Module Facade (js/finance-funds.js)
 * Tạo module quỹ đội từ js/funds/ và đăng ký qua Service Locator window.TNT.funds:
 * - funds-core.js: Dữ liệu ví, bảng số dư, cập nhật realtime
 * - funds-topup.js: Modal Nạp Quỹ / Thu tiền (#modal-funds-topup)
 * - funds-adjust.js: Mã PIN Thủ Quỹ, điều chỉnh số dư, báo cáo Zalo
 * - funds-history.js: Modal Lịch Sử Biến Động (#modal-funds-history), hoàn tác giao dịch
 */

(function (root) {
  'use strict';

  root.fundsModule = root.TNT.register('funds', new root.FundsModule());

})(typeof window !== 'undefined' ? window : this);
