/**
 * FC TNT - Funds Submodule: Top-up Modal (js/funds/funds-topup.js)
 * Quản lý Modal Nạp Quỹ / Thu Tiền (#modal-funds-topup), thiết lập nhanh, tìm kiếm và tính tổng tiền
 */

(function (root) {
  'use strict';

  root.TNTFundsMixins = root.TNTFundsMixins || {};

  root.TNTFundsMixins.topup = {
    // =========================================================================
    // MODAL NẠP QUỸ LINH HOẠT (BULK & INDIVIDUAL TOP-UP)
    // =========================================================================
    closeTopupModal() {
      const modal = document.getElementById('modal-funds-topup');
      if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
      }
      this.topupSearchQuery = '';
      document.body.classList.remove('no-scroll');
    },

    openTopupModal(preSelectedPlayerId = null) {
      if (!this.isTreasurer()) {
        this.promptTreasurerLogin(() => this.openTopupModal(preSelectedPlayerId));
        return;
      }

      let modal = document.getElementById('modal-funds-topup');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-funds-topup';
        modal.className = 'modal-backdrop modal-funds-overlay';
        modal.addEventListener('click', (e) => {
          if (e.target === modal) this.closeTopupModal();
        });
        document.body.appendChild(modal);
      } else if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
      }

      const esc = window.escapeHtml || (s => s);
      const defaultAmount = 100000;
      this.topupSearchQuery = '';

      modal.innerHTML = `
        <div class="modal-card modal-funds-card modal-funds-card-topup">
          <div class="modal-sheet-drag-handle"></div>

          <!-- 1. MODAL HEADER (CỐ ĐỊNH Ở TRÊN) -->
          <div class="modal-header funds-modal-header">
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <span style="font-size: 1.4rem;"><svg class="icon" aria-hidden="true"><use href="#i-plus"/></svg></span>
              <div>
                <h3 id="modal-funds-topup-title" style="margin: 0; font-size: 1.15rem; color: var(--text-strong); font-weight: 800;">Nạp Quỹ Đội Bóng</h3>
                <span style="font-size: max(0.76rem, var(--text-min)); color: var(--text-dim, #94a3b8);">Nạp số dư ví cá nhân để tự động trừ tiền sân sau trận</span>
              </div>
            </div>
            <button type="button" class="modal-close-btn" aria-label="Đóng" onclick="window.TNT.funds.closeTopupModal()">&times;</button>
          </div>

          <!-- 2. MODAL BODY (CUỘN ĐỘC LẬP BÊN TRONG) -->
          <div class="modal-body funds-modal-body">
            <!-- THANH THIẾT LẬP NHANH -->
            <div class="topup-config-box">
              <div class="topup-config-row">
                <label class="topup-config-label" for="topup-default-amount">Số tiền mặc định:</label>
                <input type="number" id="topup-default-amount" value="${defaultAmount}" step="10000" class="form-control topup-default-input" oninput="window.TNT.funds.onDefaultAmountChange(this.value)">
                <div class="topup-amount-chips">
                  <button type="button" class="topup-chip-btn" onclick="window.TNT.funds.setDefaultAmount(50000)">+50k</button>
                  <button type="button" class="topup-chip-btn" onclick="window.TNT.funds.setDefaultAmount(100000)">+100k</button>
                  <button type="button" class="topup-chip-btn" onclick="window.TNT.funds.setDefaultAmount(200000)">+200k</button>
                  <button type="button" class="topup-chip-btn" onclick="window.TNT.funds.setDefaultAmount(500000)">+500k</button>
                </div>
              </div>
              <div class="topup-config-row">
                <label class="topup-config-label" for="topup-bulk-note">Nội dung thu:</label>
                <input type="text" id="topup-bulk-note" class="form-control topup-note-input" placeholder="VD: Nạp quỹ tháng 10" value="Nạp quỹ tháng ${new Date().getMonth() + 1}">
              </div>
            </div>

            <!-- THANH CÔNG CỤ TÌM KIẾM & CHỌN NHANH -->
            <div class="topup-select-toolbar">
              <div class="topup-search-box">
                <span class="topup-search-icon"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg></span>
                <input type="text" class="topup-search-input" aria-label="Tìm nhanh cầu thủ" placeholder="Tìm nhanh cầu thủ để tick..." oninput="window.TNT.funds.onTopupSearch(this.value)">
              </div>
              <div class="topup-select-actions">
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.TNT.funds.toggleSelectAllTopup(true)">✓ Chọn tất cả</button>
                <button type="button" class="btn btn-secondary btn-sm" onclick="window.TNT.funds.toggleSelectAllTopup(false)">✗ Bỏ chọn</button>
              </div>
            </div>

            <!-- DANH SÁCH CẦU THỦ CÓ CHECKBOX -->
            <div class="topup-players-list">
              ${this.playersBalances.map(p => {
                const isPre = preSelectedPlayerId && p.id === preSelectedPlayerId;
                const bal = Number(p.fundBalance) || 0;
                const balClass = bal >= 0 ? 'text-positive' : 'text-danger';
                const balPrefix = bal >= 0 ? '+' : '';
                return `
                  <div class="topup-player-row ${isPre ? 'active' : ''}" id="topup-row-${esc(p.id)}" data-name="${esc(p.name)}" data-nickname="${esc(p.nickname || '')}" data-number="${esc(p.number || '')}">
                    <div class="topup-player-info">
                      <input type="checkbox" value="${esc(p.id)}" class="topup-chk" id="chk-topup-${esc(p.id)}" aria-label="Nạp quỹ cho ${esc(p.name)}" ${isPre ? 'checked' : ''} onchange="window.TNT.funds.onTopupCheckboxChange(this)">
                      <span class="fund-player-number-badge topup-number-badge">${esc(p.number || '-')}</span>
                      <img src="${esc(p.avatar || 'assets/images/default-avatar.png')}" alt="" class="fin-table-avatar topup-avatar" onerror="this.src='assets/images/default-avatar.png'">
                      <div class="topup-player-details">
                        <strong class="topup-player-name">
                          ${esc(p.name)} ${p.nickname ? `<span class="topup-player-nickname">(${esc(p.nickname)})</span>` : ''}
                        </strong>
                        <span class="topup-player-bal">
                          Dư: <strong class="${balClass}">${balPrefix}${this.formatMoney(bal)}</strong>
                        </span>
                      </div>
                    </div>
                    <div class="topup-amount-field">
                      <span class="topup-amount-label">Nạp:</span>
                      <input type="number" class="form-control topup-amount-input" data-player-id="${esc(p.id)}" aria-label="Số tiền nạp cho ${esc(p.name)}" value="${defaultAmount}" step="10000" oninput="window.TNT.funds.updateTopupSummary()">
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <!-- 3. STICKY FOOTER Ở ĐÁY MODAL (LUÔN DÍNH CHẶT DƯỚI ĐÁY) -->
          <div class="funds-modal-footer topup-modal-footer">
            <div class="topup-footer-summary">
              <span>Đang chọn: <strong id="topup-summary-count" style="color: var(--text-sky);">0 người</strong></span>
              <span class="topup-footer-divider">|</span>
              <span>Tổng tiền: <strong id="topup-summary-total" style="color: var(--accent-gold, #f59e0b);">0đ</strong></span>
            </div>
            <button type="button" class="btn btn-submit-topup" id="btn-submit-topup" onclick="window.TNT.funds.submitTopup()">
              <svg class="icon" aria-hidden="true"><use href="#i-bolt"/></svg> Xác Nhận Nạp Quỹ
            </button>
          </div>
        </div>
      `;

      modal.className = 'modal-backdrop modal-funds-overlay active';
      modal.style.display = 'flex';
      document.body.classList.add('no-scroll');
      this.updateTopupSummary();
    },

    onTopupSearch(val) {
      const q = (val || '').trim().toLowerCase();
      this.topupSearchQuery = q;
      document.querySelectorAll('.topup-player-row').forEach(row => {
        const name = (row.getAttribute('data-name') || '').toLowerCase();
        const nick = (row.getAttribute('data-nickname') || '').toLowerCase();
        const num = (row.getAttribute('data-number') || '').toLowerCase();
        if (!q || name.includes(q) || nick.includes(q) || num.includes(q)) {
          row.style.display = 'flex';
        } else {
          row.style.display = 'none';
        }
      });
    },

    openIndividualTopup(playerId) {
      this.openTopupModal(playerId);
    },

    setDefaultAmount(amount) {
      const input = document.getElementById('topup-default-amount');
      if (input) {
        input.value = amount;
        this.onDefaultAmountChange(amount);
      }
    },

    onDefaultAmountChange(val) {
      const num = Number(val) || 0;
      document.querySelectorAll('.topup-chk:checked').forEach(chk => {
        const pId = chk.value;
        const amountInput = document.querySelector(`.topup-amount-input[data-player-id="${pId}"]`);
        if (amountInput) amountInput.value = num;
      });
      this.updateTopupSummary();
    },

    toggleSelectAllTopup(selectAll) {
      const defaultAmount = Number(document.getElementById('topup-default-amount')?.value) || 100000;
      document.querySelectorAll('.topup-player-row').forEach(row => {
        if (row.style.display === 'none') return;
        const chk = row.querySelector('.topup-chk');
        if (chk) {
          chk.checked = selectAll;
          row.classList.toggle('active', selectAll);
          const amountInput = document.querySelector(`.topup-amount-input[data-player-id="${chk.value}"]`);
          if (amountInput && selectAll && !amountInput.value) {
            amountInput.value = defaultAmount;
          }
        }
      });
      this.updateTopupSummary();
    },

    onTopupCheckboxChange(chk) {
      const row = document.getElementById(`topup-row-${chk.value}`);
      if (row) row.classList.toggle('active', chk.checked);
      if (chk.checked) {
        const defaultAmount = Number(document.getElementById('topup-default-amount')?.value) || 100000;
        const amountInput = document.querySelector(`.topup-amount-input[data-player-id="${chk.value}"]`);
        if (amountInput && (!amountInput.value || Number(amountInput.value) <= 0)) {
          amountInput.value = defaultAmount;
        }
      }
      this.updateTopupSummary();
    },

    updateTopupSummary() {
      let count = 0;
      let total = 0;
      document.querySelectorAll('.topup-chk:checked').forEach(chk => {
        count++;
        const amountInput = document.querySelector(`.topup-amount-input[data-player-id="${chk.value}"]`);
        if (amountInput) {
          total += (Number(amountInput.value) || 0);
        }
      });

      const countEl = document.getElementById('topup-summary-count');
      const totalEl = document.getElementById('topup-summary-total');
      if (countEl) countEl.textContent = `${count} người`;
      if (totalEl) totalEl.textContent = this.formatMoney(total);
    },

    async submitTopup() {
      const checkedBoxes = Array.from(document.querySelectorAll('.topup-chk:checked'));
      if (checkedBoxes.length === 0) {
        window.TNT.ui.alert('Vui lòng tích chọn ít nhất 1 thành viên để nạp quỹ!');
        return;
      }

      const bulkNote = document.getElementById('topup-bulk-note')?.value || 'Nạp quỹ đội bóng';
      const items = [];

      for (const chk of checkedBoxes) {
        const pId = chk.value;
        const amountInput = document.querySelector(`.topup-amount-input[data-player-id="${pId}"]`);
        const amount = Number(amountInput?.value) || 0;
        if (!Number.isInteger(amount) || amount < 1000 || amount > 50000000) {
          window.TNT.ui.alert(`Số tiền nạp của cầu thủ không hợp lệ (từ 1.000đ đến 50.000.000đ)!`);
          return;
        }
        items.push({ playerId: pId, amount, note: bulkNote });
      }

      const btn = document.getElementById('btn-submit-topup');
      btn.disabled = true;
      btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang nạp quỹ...';

      // Giữ nguyên mã khi chưa rõ lần trước đã ghi hay chưa, để bấm lại không bị cộng tiền hai lần.
      this._topupRequestId = this._topupRequestId || `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      const result = await window.stateManager.write('POST', '/funds/topup', {
        items, bulkNote, requestId: this._topupRequestId
      });
      if (result.ok || result.status === 409) this._topupRequestId = null;
      if (result.ok) {
        const repeated = result.data.alreadyRecorded;
        window.showToast(`${repeated ? 'ℹ️' : '🎉'} ${result.data.message}`, repeated ? 'info' : 'success');
        this.closeTopupModal();
        await this.afterLedgerChange();
      } else {
        window.TNT.ui.alert(result.status === 0
          ? `${result.error}\n\nChưa rõ khoản nạp đã được ghi hay chưa. Đừng tải lại trang, có mạng thì bấm Xác Nhận lần nữa: nếu đã ghi rồi thì tiền không bị cộng lần hai.`
          : result.error);
      }
      btn.disabled = false;
      btn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-bolt"/></svg> Xác Nhận Nạp Quỹ';
    }
  };

})(typeof window !== 'undefined' ? window : this);
