/**
 * FC TNT - Finance Module (js/finance.js - Facade Pattern)
 * Tiền sân từng trận: nhập chi phí, chia đều cho người ra sân và trừ thẳng vào quỹ.
 * - js/finance/finance-modal.js: Giao diện Modal, nhập liệu chi phí & tính toán chia tiền
 * - js/finance/finance-checklist.js: Danh sách chia tiền, trừ quỹ & xuất báo cáo Zalo
 * - js/finance/finance-sync.js: Lưu cấu hình, ghi nhận thay đổi & cập nhật modal đang mở
 */

(function (root) {
  'use strict';

  class FinanceModule {
    constructor() {
      this.currentMatchId = null;
      this.currentFinanceData = null;
      this.hasUnsavedConfig = false;
      this.isFinanceEdited = false; // Người dùng đã đổi gì đó mà chưa lưu: đóng modal thì hỏi lại
      this._saveQueue = Promise.resolve();

      root.stateManager.subscribe((_data, types) => {
        if (types.includes('matches') || types.includes('auth')) this.syncOpenFinance();
      });
      root.TNT.bus.on('auth:treasurer_changed', () => {
        const match = root.stateManager.getMatchById(this.currentMatchId);
        if (match) this.renderFinanceModal(match);
      });
    }
  }

  // Hợp nhất các mixins vào FinanceModule prototype (Facade Pattern)
  if (typeof window !== 'undefined' && window.TNTFinanceMixins) {
    Object.assign(
      FinanceModule.prototype,
      window.TNTFinanceMixins.modal,
      window.TNTFinanceMixins.checklist,
      window.TNTFinanceMixins.sync
    );
  }

  const financeModule = new FinanceModule();

  if (root.TNT) {
    root.TNT.register('finance', financeModule);
  }

  root.FinanceModule = FinanceModule;
  root.financeModule = financeModule;

})(typeof window !== 'undefined' ? window : this);
