/**
 * FC TNT - Finance Sync Submodule (js/finance/finance-sync.js)
 * Giữ modal tiền sân khớp với máy chủ: lưu cấu hình, ghi nhận nộp tiền và nhận thay đổi từ thiết bị khác
 */

(function (root) {
  'use strict';

  const FinanceSyncMixin = {
    /** Trạng thái đã nộp luôn lấy từ bản máy chủ đã ghi nhận; người ứng tiền mặc định là đã nộp. */
    paymentStatusOf(playerId, payerPlayerId) {
      const PAYER_NOTE = 'Đã ứng tiền sân';
      const saved = window.stateManager.getMatchById(this.currentMatchId)?.finance?.payments?.find(p => p.playerId === playerId);
      const recorded = saved?.isPaid && saved.note !== PAYER_NOTE ? saved : null;
      if (recorded) return { isPaid: true, paidAt: recorded.paidAt, note: recorded.note };
      return playerId === payerPlayerId
        ? { isPaid: true, paidAt: new Date().toISOString(), note: PAYER_NOTE }
        : { isPaid: false, paidAt: null, note: '' };
    },

    /** Dữ liệu trận vừa đổi (người khác bấm, ngân hàng báo có tiền): cập nhật modal đang mở, giữ phần đang sửa dở. */
    syncOpenFinance() {
      if (!this.currentMatchId || !this.currentFinanceData) return;
      const match = window.stateManager.getMatchById(this.currentMatchId);
      if (!match) {
        this.closeFinanceModal();
        return;
      }
      const configOf = fin => JSON.stringify({ ...fin, payments: fin.payments.map(p => [p.playerId, p.amount]) });
      const before = configOf(this.currentFinanceData);

      if (this.hasUnsavedConfig) {
        const { payments, payerPlayerId } = this.currentFinanceData;
        payments.forEach(p => Object.assign(p, this.paymentStatusOf(p.playerId, payerPlayerId)));
      } else if (match.finance?.payments?.length > 0) {
        this.currentFinanceData = JSON.parse(JSON.stringify(match.finance));
      }

      if (configOf(this.currentFinanceData) === before) {
        this.updateQRAndStatsDisplay();
        this.renderChecklistTable();
      } else {
        this.renderFinanceModal(match);
      }
    },

    /**
     * Thực hiện một thay đổi tiền sân trên máy chủ. Bấm liên tiếp thì các thay đổi được gửi lần lượt.
     * Cấu hình đang sửa dở được lưu trước để máy chủ ghi nhận trên đúng danh sách người dùng đang nhìn thấy.
     */
    changeFinance(action, successMessage = '') {
      const matchId = this.currentMatchId;
      const run = () => this._runFinanceChange(matchId, action, successMessage);
      this._saveQueue = this._saveQueue.then(run);
      return this._saveQueue;
    },

    async _runFinanceChange(matchId, action, successMessage) {
      const done = await root.TNT.ui.attempt(async () => {
        if (this.hasUnsavedConfig && this.currentMatchId === matchId) {
          const config = this.currentFinanceData;
          await window.stateManager.saveMatchFinance(matchId, config);
          // Người dùng gõ tiếp trong lúc đang lưu thì vẫn còn phần chưa lưu.
          if (this.currentFinanceData === config) this.hasUnsavedConfig = false;
        }
        await action?.(matchId);
      }, successMessage);
      this.syncOpenFinance();
      return done;
    },

    // Lưu thông tin tài chính trận đấu
    async saveCurrentFinance() {
      this.hasUnsavedConfig = true;
      await this.changeFinance(null, '✅ Đã lưu cấu hình tiền sân và danh sách đóng tiền thành công!');
    }
  };

  root.TNTFinanceMixins = root.TNTFinanceMixins || {};
  root.TNTFinanceMixins.sync = FinanceSyncMixin;

})(typeof window !== 'undefined' ? window : this);
