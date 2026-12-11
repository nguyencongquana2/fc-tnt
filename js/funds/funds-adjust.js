/**
 * FC TNT - Funds Submodule: Treasurer Auth & Balance Adjuster (js/funds/funds-adjust.js)
 * Quản lý xác thực quyền Thủ Quỹ (Treasurer PIN), điều chỉnh số dư thủ công và xuất báo cáo Zalo
 */

(function (root) {
  'use strict';

  root.TNTFundsMixins = root.TNTFundsMixins || {};

  root.TNTFundsMixins.adjust = {
    // =========================================================================
    // XÁC THỰC MÃ PIN THỦ QUỸ
    // =========================================================================
    promptTreasurerLogin(callback = null) {
      const pin = prompt('🔐 Nhập Mã PIN Thủ Quỹ (Chỉ Thủ Quỹ mới có quyền can thiệp số dư):');
      if (!pin) return;
      this.loginTreasurer(pin, callback);
    },

    async loginTreasurer(pin, callback = null) {
      const result = await window.stateManager.loginTreasurer(pin);
      if (!result.success) {
        window.showToast(result.error, 'error');
        return;
      }
      window.showToast('🔓 Đã mở khóa quyền Thủ Quỹ thành công!', 'success');
      await this.fetchBalances();
      callback?.();
    },

    logoutTreasurer() {
      window.stateManager.logoutTreasurer();
      window.showToast('🔒 Đã khóa quyền Thủ Quỹ.', 'info');
    },

    isTreasurer() {
      return Boolean(window.stateManager.isTreasurer);
    },

    // =========================================================================
    // MÃ "XEM QUỸ" CHUNG CỦA ĐỘI (CHỈ XEM SỐ DƯ & LỊCH SỬ)
    // =========================================================================
    /** Đang xem bằng mã chung, không phải thành viên hay thủ quỹ. */
    isFundViewerOnly() {
      const state = window.stateManager;
      return Boolean(state.isFundViewer) && !state.isTreasurer && !state.isAdmin && !state.isPlayerLoggedIn();
    },

    async submitViewerPin(form) {
      const input = form.elements.pin;
      const errorEl = form.querySelector('.funds-viewer-error');
      const button = form.querySelector('button[type="submit"]');
      errorEl.textContent = '';
      button.disabled = true;
      const result = await window.stateManager.loginFundViewer(input.value);
      button.disabled = false;
      if (!result.success) {
        errorEl.textContent = result.error || 'Mã Xem quỹ không đúng!';
        input.focus();
        return;
      }
      window.appModule?.updateAuthUI();
      window.showToast('👀 Đã mở sổ quỹ ở chế độ chỉ xem.', 'success');
    },

    logoutFundViewer() {
      window.stateManager.logoutFundViewer();
      window.appModule?.updateAuthUI();
      window.showToast('🚪 Đã thoát chế độ xem quỹ.', 'info');
    },

    // =========================================================================
    // ĐIỀU CHỈNH SỐ DƯ CÁ NHÂN THỦ CÔNG (ADJUST MODAL)
    // =========================================================================
    async openAdjustModal(playerId) {
      if (!this.isTreasurer()) {
        this.promptTreasurerLogin(() => this.openAdjustModal(playerId));
        return;
      }

      const player = (this.playersBalances || []).find(p => p.id === playerId);
      if (!player) {
        alert('Không tìm thấy thông tin cầu thủ!');
        return;
      }

      const currentBal = Number(player.fundBalance) || 0;
      const input = prompt(
        `⚙️ ĐIỀU CHỈNH SỐ DƯ QUỸ:\nCầu thủ: ${player.name} (#${player.number || '?'})\nSố dư hiện tại: ${this.formatMoney(currentBal)}\n\nNhập số dư mới mong muốn (VNĐ):`,
        currentBal
      );

      if (input === null) return;
      const cleanNum = parseInt(String(input).replace(/[^0-9-]/g, ''), 10);
      if (isNaN(cleanNum) || cleanNum < -20000000 || cleanNum > 50000000) {
        alert('Số tiền không hợp lệ! Vui lòng nhập số nguyên từ -20.000.000đ đến 50.000.000đ.');
        return;
      }

      const reason = prompt('Lý do điều chỉnh số dư (nhật ký giao dịch):', 'Điều chỉnh số dư quỹ thủ công');
      if (reason === null) return;

      const result = await window.stateManager.write('POST', '/funds/adjust', {
        playerId,
        newBalance: cleanNum,
        reason: reason.trim() || 'Điều chỉnh thủ công'
      });
      window.showToast(result.ok ? `✅ ${result.data.message}` : result.error, result.ok ? 'success' : 'error');
      if (result.ok) await this.afterLedgerChange();
    },

    // =========================================================================
    // SAO CHÉP BÁO CÁO ZALO 1 CHẠM
    // =========================================================================
    copyZaloReport() {
      if (this.playersBalances.length === 0) {
        window.showToast(this.accessError || 'Chưa có dữ liệu quỹ để báo cáo!', 'error');
        return;
      }
      const now = new Date();
      const monthStr = `${now.getMonth() + 1}/${now.getFullYear()}`;
      
      const goodList = [];
      const lowList = [];
      const debtList = [];

      this.playersBalances.forEach(p => {
        const bal = Number(p.fundBalance) || 0;
        const line = `- #${p.number} ${p.name}: ${bal >= 0 ? '+' : ''}${this.formatMoney(bal)}`;
        if (bal < 0) debtList.push(line);
        else if (bal <= 50000) lowList.push(line);
        else goodList.push(line);
      });

      let report = `⚽ FC TNT - BÁO CÁO QUỸ ĐỘI BÓNG (Tháng ${monthStr})\n`;
      report += `💰 Tổng quỹ hiện có: ${this.formatMoney(this.summary.totalFund)}\n`;
      report += `------------------------------------\n`;

      if (debtList.length > 0) {
        report += `🔴 NỢ QUỸ / CẦN NỘP THÊM:\n${debtList.join('\n')}\n\n`;
      }

      if (lowList.length > 0) {
        report += `🟡 SẮP HẾT QUỸ (< 50k):\n${lowList.join('\n')}\n\n`;
      }

      if (goodList.length > 0) {
        report += `🟢 SỐ DƯ TỐT:\n${goodList.join('\n')}\n\n`;
      }

      report += `------------------------------------\n`;
      report += `💳 STK Quỹ: VCB 9392139587 - NGUYEN CONG QUAN\n`;
      report += `📝 Cú pháp: TNT [Tên bạn] nop quy`;

      root.TNT.utils.copyToClipboard(report, '📋 Đã sao chép báo cáo Zalo vào Clipboard!')
        .catch(() => window.prompt('Sao chép báo cáo quỹ:', report));
    }
  };

})(typeof window !== 'undefined' ? window : this);
