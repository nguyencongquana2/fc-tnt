/**
 * FC TNT - Finance Modal & Calculations Submodule (js/finance/finance-modal.js)
 * Nhập chi phí trận, chọn người chia tiền và render Modal tiền sân
 */

(function (root) {
  'use strict';

  function formatMoney(amount) {
    if (root.TNT && root.TNT.utils && typeof root.TNT.utils.formatMoney === 'function') {
      return root.TNT.utils.formatMoney(amount);
    }
    if (typeof root.formatMoney === 'function') {
      return root.formatMoney(amount);
    }
    const num = Number(amount) || 0;
    return num.toLocaleString('vi-VN') + 'đ';
  }

  const FinanceModalMixin = {
    // Cập nhật số tiền chia và tiến độ trừ quỹ
    updateStatsDisplay() {
      const fin = this.currentFinanceData;
      if (!fin) return;
      const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
      };
      const paid = fin.payments.filter(p => p.isPaid);
      const collected = paid.reduce((sum, p) => sum + p.amount, 0);
      const total = fin.payments.length;
      const pct = total > 0 ? Math.round((paid.length / total) * 100) : 0;

      setText('fin-display-total', formatMoney(fin.totalAmount));
      setText('fin-display-split', formatMoney(fin.splitAmountPerPerson));
      setText('fin-display-count', String(total));
      setText('fin-paid-count-text', `${paid.length}/${total} người`);
      setText('fin-progress-percent', `${pct}%`);
      setText('fin-collected-amount-text', `Đã trừ: ${formatMoney(collected)} / ${formatMoney(fin.totalAmount)}`);
      const fill = document.getElementById('fin-progress-bar-fill');
      if (fill) fill.style.width = `${pct}%`;
    },

    // Mở Modal Quản Lý Tiền Sân
    openFinanceModal(matchId) {
      this.currentMatchId = matchId;
      const match = window.stateManager ? window.stateManager.getMatchById(matchId) : null;
      if (!match) {
        window.TNT.ui.alert('Không tìm thấy thông tin trận đấu.');
        return;
      }

      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];
      
      // Khởi tạo hoặc lấy cấu hình tài chính hiện tại
      let finance = match.finance;
      if (!finance || !finance.payments || finance.payments.length === 0) {
        // Lấy danh sách cầu thủ có trong trận (playerStats) hoặc tất cả nếu chưa có
        const participantIds = (match.playerStats && match.playerStats.length > 0)
          ? match.playerStats.map(ps => ps.playerId)
          : allPlayers.map(p => p.id);

        // Tìm người trả mặc định (p_1, người giữ quỹ, hoặc người đầu tiên)
        const firstPlayer = allPlayers.find(p => p.id === 'p_1') || allPlayers.find(p => p.id === participantIds[0]) || allPlayers[0];
        
        const defaultPitchFee = 600000;
        const defaultWaterFee = 50000;
        const defaultTotal = defaultPitchFee + defaultWaterFee;
        const count = Math.max(1, participantIds.length);
        const splitEach = Math.ceil((defaultTotal / count) / 1000) * 1000; // Làm tròn LÊN nghìn đồng

        finance = {
          pitchFee: defaultPitchFee,
          waterFee: defaultWaterFee,
          otherFee: 0,
          totalAmount: defaultTotal,
          payerPlayerId: firstPlayer ? firstPlayer.id : 'p_1',
          payerName: firstPlayer ? firstPlayer.name : 'Cầu thủ',
          splitAmountPerPerson: splitEach,
          note: '',
          payments: participantIds.map(pId => {
            const p = allPlayers.find(x => x.id === pId);
            const isPayer = (pId === (firstPlayer ? firstPlayer.id : ''));
            return {
              playerId: pId,
              playerName: p ? p.name : 'Cầu thủ',
              amount: splitEach,
              isPaid: isPayer, // Người ứng tiền luôn luôn là ĐÃ NỘP
              paidAt: isPayer ? new Date().toISOString() : null,
              note: isPayer ? 'Đã ứng tiền sân' : ''
            };
          })
        };
      }

      this.currentFinanceData = JSON.parse(JSON.stringify(finance));
      this.hasUnsavedConfig = finance !== match.finance;
      // Chỉ tính là sửa dở khi người dùng tự đổi gì đó (cấu hình mặc định chưa lưu thì đóng không cần hỏi)
      this.isFinanceEdited = false;
      this.renderFinanceModal(match);
      
      const modal = document.getElementById('match-finance-modal');
      if (modal) {
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
      }
    },

    /**
     * Đóng modal tiền sân. Còn thay đổi chưa lưu thì hỏi lại trước khi bỏ (nút Đóng, nút × và nút Back đều đi qua đây).
     * @param {{ force?: boolean }} options - force: đóng ngay, không hỏi (đã lưu xong hoặc trận vừa bị xóa)
     * @returns {Promise<boolean>} true nếu đã đóng
     */
    async closeFinanceModal({ force = false } = {}) {
      if (!force && this.isFinanceEdited
        && !await window.TNT.ui.confirm('Bạn có thay đổi tiền sân chưa lưu. Thoát mà không lưu?', { title: 'Thay đổi chưa lưu', okText: 'Thoát không lưu', cancelText: 'Ở lại', danger: true })) {
        return false;
      }
      const modal = document.getElementById('match-finance-modal');
      if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
      }
      this.currentMatchId = null;
      this.currentFinanceData = null;
      this.isFinanceEdited = false;
      return true;
    },

    // Tính lại chi phí khi thay đổi tiền sân, tiền nước, hoặc người tham gia
    recalculateAndRefresh() {
      const pitchFee = Math.max(0, parseInt(document.getElementById('fin-pitch-fee')?.value, 10) || 0);
      const waterFee = Math.max(0, parseInt(document.getElementById('fin-water-fee')?.value, 10) || 0);
      const otherFee = Math.max(0, parseInt(document.getElementById('fin-other-fee')?.value, 10) || 0);
      const totalAmount = pitchFee + waterFee + otherFee;

      const payerSelect = document.getElementById('fin-payer-select');
      const payerPlayerId = payerSelect ? payerSelect.value : '';
      const payerPlayer = window.stateManager ? window.stateManager.getPlayerById(payerPlayerId) : null;

      // Lấy danh sách checkbox người tham gia được chọn
      const checkedCheckboxes = document.querySelectorAll('.fin-participant-checkbox:checked');
      const selectedPlayerIds = Array.from(checkedCheckboxes).map(cb => cb.value);
      
      const count = Math.max(1, selectedPlayerIds.length);
      // Làm tròn LÊN đến hàng nghìn đồng
      const splitEach = Math.ceil((totalAmount / count) / 1000) * 1000;

      const allPlayers = window.stateManager.getPlayers();
      const newPayments = selectedPlayerIds.map(playerId => ({
        playerId,
        playerName: allPlayers.find(p => p.id === playerId)?.name || 'Cầu thủ',
        amount: splitEach,
        ...this.paymentStatusOf(playerId, payerPlayerId)
      }));

      this.hasUnsavedConfig = true;
      this.isFinanceEdited = true;
      this.currentFinanceData = {
        pitchFee,
        waterFee,
        otherFee,
        totalAmount,
        payerPlayerId,
        payerName: payerPlayer ? payerPlayer.name : '',
        splitAmountPerPerson: splitEach,
        note: document.getElementById('fin-note')?.value || '',
        payments: newPayments
      };

      this.updateStatsDisplay();
      this.renderChecklistTable();
    },

    // Render toàn bộ nội dung trong modal
    renderFinanceModal(match) {
      const { isAdmin, isTreasurer } = window.stateManager;
      const canManageFinance = isAdmin || isTreasurer;
      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];
      const fin = this.currentFinanceData;

      const modalBody = document.getElementById('match-finance-modal-body');
      if (!modalBody) return;

      const activeParticipantIds = new Set(fin.payments.map(p => p.playerId));

      let roleBadgeHTML = `<span class="auth-role-badge viewer fin-role"><svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg> Chế độ Thành Viên</span>`;
      if (isAdmin && isTreasurer) {
        roleBadgeHTML = `<span class="auth-role-badge admin fin-role fin-role-both"><svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg> Quản Trị & <svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> Thủ Quỹ</span>`;
      } else if (isAdmin) {
        roleBadgeHTML = `<span class="auth-role-badge admin fin-role"><svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg> Quyền Quản Trị</span>`;
      } else if (isTreasurer) {
        roleBadgeHTML = `<span class="auth-role-badge admin fin-role fin-role-admin"><svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> Quyền Thủ Quỹ</span>`;
      }

      modalBody.innerHTML = `
        <!-- Match Info Header -->
        <div class="fin-head">
          <div>
            <div class="fin-head-label"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> TRẬN ĐẤU</div>
            <h3 class="fin-head-title">FC TNT vs ${window.escapeHtml(match.opponent)}</h3>
            <div class="note-dim"><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg> ${window.escapeHtml(window.formatDay(match.date))} (${window.escapeHtml(match.time || '19:30')}) - <svg class="icon" aria-hidden="true"><use href="#i-building-stadium"/></svg> ${window.escapeHtml(match.venue || 'Sân bóng')}</div>
          </div>

          <div class="action-row-center">
            ${roleBadgeHTML}
            <button class="btn btn-gold btn-sm fw-bold fin-copy-btn" onclick="window.financeModule.copyMessengerReport()" id="btn-copy-messenger">
              <svg class="icon" aria-hidden="true"><use href="#i-clipboard-list"/></svg> Copy Báo Cáo Zalo
            </button>
          </div>
        </div>

        <div class="fin-layout-grid">
          <!-- CỘT TRÁI: CHI PHÍ TRẬN -->
          <div class="fin-left-col">
            <div class="fin-card">
              
              ${canManageFinance ? `
                <h4 class="fin-section-title"><svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> 1. Thiết Lập Chi Phí Trận</h4>
                
                <div class="fin-input-grid">
                  <div class="form-group">
                    <label for="fin-pitch-fee">Tiền sân (VNĐ):</label>
                    <input type="number" id="fin-pitch-fee" value="${fin.pitchFee}" step="10000" oninput="window.financeModule.recalculateAndRefresh()" class="form-control">
                  </div>

                  <div class="form-group">
                    <label for="fin-water-fee">Tiền nước & đá (VNĐ):</label>
                    <input type="number" id="fin-water-fee" value="${fin.waterFee}" step="5000" oninput="window.financeModule.recalculateAndRefresh()" class="form-control">
                  </div>

                  <div class="form-group span-2">
                    <label for="fin-other-fee">Chi phí khác (nếu có):</label>
                    <input type="number" id="fin-other-fee" value="${fin.otherFee || 0}" step="5000" oninput="window.financeModule.recalculateAndRefresh()" class="form-control">
                  </div>
                </div>

                <div class="fin-payer">
                  <h4 class="fin-section-title fin-payer-title"><svg class="icon" aria-hidden="true"><use href="#i-credit-card"/></svg> 2. Người Ứng Tiền Sân</h4>
                  <div class="form-group mb-0">
                    <label for="fin-payer-select">Ai đã trả tiền sân trước (không bị trừ quỹ trận này):</label>
                    <select id="fin-payer-select" class="form-control" onchange="window.financeModule.recalculateAndRefresh()">
                      <option value="" ${fin.payerPlayerId ? '' : 'selected'}>Không có, lấy thẳng từ quỹ</option>
                      ${allPlayers.map(p => `
                        <option value="${p.id}" ${p.id === fin.payerPlayerId ? 'selected' : ''}>#${p.number} - ${window.escapeHtml(p.name)}</option>
                      `).join('')}
                    </select>
                  </div>
                </div>
              ` : `
                <h4 class="fin-section-title"><svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> Chi Phí Trận</h4>
                <div class="fin-bill">
                  <div class="fin-bill-row">
                    <span class="note-dim">Tiền sân:</span>
                    <strong class="text-strong">${formatMoney(fin.pitchFee)}</strong>
                  </div>
                  <div class="fin-bill-row">
                    <span class="note-dim">Nước & đá:</span>
                    <strong class="text-strong">${formatMoney(fin.waterFee)}</strong>
                  </div>
                  ${fin.otherFee ? `
                    <div class="fin-bill-row">
                      <span class="note-dim">Chi phí khác:</span>
                      <strong class="text-strong">${formatMoney(fin.otherFee)}</strong>
                    </div>
                  ` : ''}
                  ${fin.payerName ? `
                    <div class="fin-bill-total">
                      <span class="note-dim">Người ứng tiền sân:</span>
                      <strong class="text-gold">${window.escapeHtml(fin.payerName)}</strong>
                    </div>
                  ` : ''}
                </div>
              `}

              <!-- Tổng kết chia tiền -->
              <div class="fin-summary">
                <div>
                  <div class="fin-summary-label">Tổng chi</div>
                  <strong class="text-strong fin-summary-value" id="fin-display-total">0đ</strong>
                </div>
                <div>
                  <div class="fin-summary-label">Mỗi người</div>
                  <strong class="text-gold fin-summary-value" id="fin-display-split">0đ</strong>
                </div>
                <div class="caption-dim span-2">Chia đều cho người ra sân, làm tròn lên hàng nghìn</div>
              </div>

            </div>
          </div>

          <!-- CỘT PHẢI: DANH SÁCH CHIA TIỀN -->
          <div class="fin-right-col">
            <div class="fin-card">
              
              <!-- Tiến độ thu tiền -->
              <div class="fin-progress-box">
                <div class="label-split mb-xs">
                  <span class="fin-progress-title">Đã Trừ Quỹ</span>
                  <span class="text-emerald fw-heavy" id="fin-paid-count-text">0/0 người</span>
                </div>

                <div class="fin-progress-track">
                  <div id="fin-progress-bar-fill" class="fin-progress-fill"></div>
                </div>

                <div class="label-split fs-md fin-progress-foot">
                  <span class="text-dim" id="fin-collected-amount-text">Đã trừ: 0đ</span>
                  <span class="fw-bold text-cyan" id="fin-progress-percent">0%</span>
                </div>
              </div>

              <!-- Header danh sách chia tiền -->
              <div class="split-row mb-sm">
                <h4 class="fin-section-title m-0"><svg class="icon" aria-hidden="true"><use href="#i-users"/></svg> 3. Danh Sách Chia Tiền (<span id="fin-display-count">${fin.payments.length}</span>)</h4>
                
                ${canManageFinance ? `
                  <button type="button" class="btn btn-gold btn-sm fw-bold" onclick="window.financeModule.deductFromMemberFunds()" id="btn-deduct-fund" title="Trừ phần tiền sân của từng người vào ví quỹ">
                    <svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> Trừ Quỹ
                  </button>
                ` : ''}
              </div>

              ${canManageFinance ? `
                <!-- Accordion chọn danh sách cầu thủ tham gia -->
                <details class="fin-picker">
                  <summary class="fin-picker-summary">
                    <svg class="icon" aria-hidden="true"><use href="#i-settings"/></svg> Tùy chỉnh danh sách người chia (Bấm để thêm/bớt cầu thủ)
                  </summary>
                  <div class="fin-picker-grid">
                    ${allPlayers.map(p => {
                      const isGuestCheck = (root.TNTGuestJersey && typeof root.TNTGuestJersey.isGuestPlayer === 'function')
                        ? root.TNTGuestJersey.isGuestPlayer
                        : (pl => Boolean(pl && (pl.isGuest || pl.invitedBy)));
                      const isGuest = isGuestCheck(p);
                      return `
                      <label class="fin-picker-item" title="${isGuest ? 'Cầu thủ Khách / Viện binh' : 'Thành viên chính thức'}">
                        <input type="checkbox" class="fin-participant-checkbox" value="${p.id}" ${activeParticipantIds.has(p.id) ? 'checked' : ''} onchange="window.financeModule.recalculateAndRefresh()">
                        <span class="ellipsis">${isGuest ? '<svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> ' : ''}${window.escapeHtml(p.name)}</span>
                      </label>
                    `;
                    }).join('')}
                  </div>
                </details>
              ` : ''}

              <!-- Bảng Checklist -->
              <div class="fin-table-wrapper" role="region" aria-label="Danh sách đóng tiền" tabindex="0">
                <table class="fin-table">
                  <thead>
                    <tr>
                      <th class="text-center fin-col-index">#</th>
                      <th>Cầu Thủ</th>
                      <th>Số Tiền</th>
                      <th class="text-right">Trạng Thái</th>
                    </tr>
                  </thead>
                  <tbody id="fin-checklist-tbody">
                    <!-- Rendered dynamically -->
                  </tbody>
                </table>
              </div>

            </div>
          </div>
        </div>

        <!-- Action Footer -->
        <div class="fin-footer">
          <div class="note-dim">
            ${canManageFinance ? `
              <svg class="icon" aria-hidden="true"><use href="#i-bulb"/></svg> <em>Nhập chi phí, chọn người ra sân rồi bấm Trừ Quỹ. Trừ nhầm thì hoàn tác trong Lịch sử quỹ.</em>
            ` : `
              <svg class="icon" aria-hidden="true"><use href="#i-bulb"/></svg> <em>Tiền sân được trừ thẳng vào quỹ của mỗi người. Xem số dư ở mục Quỹ đội.</em>
            `}
          </div>

          <div class="fin-footer-actions">
            <button type="button" class="btn btn-secondary" onclick="window.financeModule.closeFinanceModal()">Đóng</button>
            ${canManageFinance ? `
              <button type="button" class="btn btn-primary" onclick="window.financeModule.saveCurrentFinance(true)"><svg class="icon" aria-hidden="true"><use href="#i-device-floppy"/></svg> Lưu Cấu Hình</button>
            ` : ''}
          </div>
        </div>
      `;

      this.updateStatsDisplay();
      this.renderChecklistTable();
    }
  };

  root.TNTFinanceMixins = root.TNTFinanceMixins || {};
  root.TNTFinanceMixins.modal = FinanceModalMixin;

})(typeof window !== 'undefined' ? window : this);
