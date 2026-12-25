/**
 * FC TNT - Funds Submodule: Transaction History Modal (js/funds/funds-history.js)
 * Quản lý Modal Lịch Sử Biến Động Số Dư (#modal-funds-history), bộ lọc Filter Pills & bảng lịch sử
 */

(function (root) {
  'use strict';

  const HISTORY_PAGE_SIZE = 20;

  root.TNTFundsMixins = root.TNTFundsMixins || {};

  root.TNTFundsMixins.history = {
    // =========================================================================
    // MODAL XEM LỊCH SỬ BIẾN ĐỘNG SỐ DƯ (TRANSACTION HISTORY)
    // =========================================================================
    closeHistoryModal() {
      const modal = document.getElementById('modal-funds-history');
      if (!modal?.classList.contains('active')) return;
      modal.classList.remove('active');
      modal.style.display = 'none';
      this.historyFilterType = 'all';
      document.body.classList.remove('no-scroll');
    },

    async openHistoryModal(playerId = null) {
      let modal = document.getElementById('modal-funds-history');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modal-funds-history';
        modal.className = 'modal-backdrop modal-funds-overlay';
        modal.addEventListener('click', (e) => {
          if (e.target === modal) this.closeHistoryModal();
        });
        document.body.appendChild(modal);
      } else if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
      }

      this.historyFilterType = 'all';
      this.rawTransactions = [];
      this.historyCounts = {};
      root.TNT.pager.reset('fund-history');

      // Hiển thị khung chờ tải
      modal.className = 'modal-backdrop modal-funds-overlay active';
      modal.style.display = 'flex';
      document.body.classList.add('no-scroll');
      modal.innerHTML = `
        <div class="modal-card modal-funds-card modal-funds-card-history">
          <div class="modal-sheet-drag-handle"></div>
          <div class="modal-header funds-modal-header">
            <h3 id="modal-funds-history-title" style="margin: 0; font-size: 1.15rem; color: var(--text-strong); font-weight: 800;"><svg class="icon" aria-hidden="true"><use href="#i-script"/></svg> Đang tải lịch sử giao dịch...</h3>
            <button type="button" class="modal-close-btn" aria-label="Đóng" onclick="window.TNT.funds.closeHistoryModal()">&times;</button>
          </div>
          <div class="modal-body funds-modal-body" style="padding: 2.5rem; text-align: center; color: var(--text-dim, #94a3b8);">
            <svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang nạp danh sách biến động số dư từ máy chủ...
          </div>
        </div>
      `;

      this.historyPlayerId = playerId;
      const historyError = await this._loadTransactions();
      if (historyError) {
        this.closeHistoryModal();
        window.showToast(historyError, 'error');
        return;
      }

      modal.innerHTML = `
        <div class="modal-card modal-funds-card modal-funds-card-history">
          <div class="modal-sheet-drag-handle"></div>
          <!-- 1. MODAL HEADER Ở TRÊN CÙNG -->
          <div class="modal-header funds-modal-header">
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <span style="font-size: 1.4rem;"><svg class="icon" aria-hidden="true"><use href="#i-script"/></svg></span>
              <div>
                <h3 id="modal-funds-history-title" style="margin: 0; font-size: 1.15rem; color: var(--text-strong); font-weight: 800;">Lịch Sử Biến Động Số Dư</h3>
                <span style="font-size: max(0.76rem, var(--text-min)); color: var(--text-dim, #94a3b8);">Nhật ký thu chi & biến động ví toàn đội bóng</span>
              </div>
            </div>
            <button type="button" class="modal-close-btn" aria-label="Đóng" onclick="window.TNT.funds.closeHistoryModal()">&times;</button>
          </div>

          <!-- 2. MODAL BODY CUỘN ĐỘC LẬP BÊN TRONG -->
          <div class="modal-body funds-modal-body">
            <!-- THANH FILTER PILLS -->
            <div class="history-filter-pills">
              <button type="button" class="history-filter-pill active" data-type="all" onclick="window.TNT.funds.setHistoryFilter('all')">
                Tất cả (<span></span>)
              </button>
              <button type="button" class="history-filter-pill" data-type="TOPUP" onclick="window.TNT.funds.setHistoryFilter('TOPUP')">
                <svg class="icon icon-fill tone-green" aria-hidden="true"><use href="#i-point-f"/></svg> Nạp Quỹ (<span></span>)
              </button>
              <button type="button" class="history-filter-pill" data-type="MATCH_DEDUCT" onclick="window.TNT.funds.setHistoryFilter('MATCH_DEDUCT')">
                <svg class="icon icon-fill tone-red" aria-hidden="true"><use href="#i-point-f"/></svg> Tiền Sân (<span></span>)
              </button>
              <button type="button" class="history-filter-pill" data-type="ADJUSTMENT" onclick="window.TNT.funds.setHistoryFilter('ADJUSTMENT')">
                <svg class="icon icon-fill tone-yellow" aria-hidden="true"><use href="#i-point-f"/></svg> Điều Chỉnh (<span></span>)
              </button>
              <button type="button" class="history-filter-pill" data-type="REFUND" onclick="window.TNT.funds.setHistoryFilter('REFUND')">
                <svg class="icon" aria-hidden="true"><use href="#i-arrow-back-up"/></svg> Hoàn Tác (<span></span>)
              </button>
            </div>

            <!-- BẢNG LỊCH SỬ GIAO DỊCH -->
            <div class="history-table-container" role="region" aria-label="Danh sách giao dịch" tabindex="0">
              <table class="fin-table history-table">
                <thead>
                  <tr>
                    <th>Thời Gian</th>
                    <th>Cầu Thủ</th>
                    <th style="text-align: center;">Loại Giao Dịch</th>
                    <th style="text-align: right;">Biến Động</th>
                    <th style="text-align: right;">Số Dư Sau</th>
                    <th>Nội Dung</th>
                    ${this.isTreasurer() ? '<th style="text-align: center; width: 60px;">Thao Tác</th>' : ''}
                  </tr>
                </thead>
                <tbody id="history-table-tbody">
                  <!-- Render động qua _renderHistoryRows() -->
                </tbody>
              </table>
            </div>
          </div>

          <!-- 3. STICKY FOOTER Ở ĐÁY MODAL -->
          <div class="funds-modal-footer">
            <span style="font-size: max(0.8rem, var(--text-min)); color: var(--text-dim, #94a3b8);" id="history-footer-count">
            </span>
            <button type="button" class="btn btn-secondary btn-sm" onclick="window.TNT.funds.closeHistoryModal()">
              Đóng
            </button>
          </div>
        </div>
      `;

      modal.className = 'modal-backdrop modal-funds-overlay active';
      modal.style.display = 'flex';
      document.body.classList.add('no-scroll');
      this._renderHistoryRows();
    },

    /** Tải trang giao dịch đang xem; trả về lý do nếu không tải được. */
    async _loadTransactions() {
      const request = this._historyRequest = {};
      const type = this.historyFilterType || 'all';
      const query = new URLSearchParams({ page: root.TNT.pager.current('fund-history', type), limit: HISTORY_PAGE_SIZE });
      if (type !== 'all') query.set('type', type);
      if (this.historyPlayerId) query.set('playerId', this.historyPlayerId);

      const result = await root.TNT.api.get(`/funds/transactions?${query}`);
      if (request !== this._historyRequest) return ''; // Đã bấm sang trang hoặc bộ lọc khác
      if (!result.ok) return result.error;
      this.rawTransactions = result.data.transactions;
      this.historyCounts = result.data.counts;
      return '';
    },

    async _reloadHistory() {
      const error = await this._loadTransactions();
      if (error) window.showToast(error, 'error');
      else this._renderHistoryRows();
    },

    setHistoryFilter(type) {
      this.historyFilterType = type;
      document.querySelectorAll('.history-filter-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-type') === type);
      });
      return this._reloadHistory();
    },

    _renderHistoryRows() {
      const tbody = document.getElementById('history-table-tbody');
      if (!tbody) return;

      const esc = window.escapeHtml || (s => s);
      const filter = this.historyFilterType || 'all';
      const list = this.rawTransactions;
      const total = this.historyCounts[filter] || 0;

      document.querySelectorAll('.history-filter-pill').forEach(pill => {
        pill.querySelector('span').textContent = this.historyCounts[pill.dataset.type] || 0;
      });
      const footerCount = document.getElementById('history-footer-count');
      if (footerCount) footerCount.textContent = `${total} giao dịch`;

      const view = root.TNT.pager.view('fund-history', total, { size: HISTORY_PAGE_SIZE, filter });
      root.TNT.pager.show(tbody.closest('.history-table-container'), view, {
        noun: 'giao dịch', onChange: () => this._reloadHistory()
      });

      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="${this.isTreasurer() ? 7 : 6}" style="text-align: center; padding: 2.5rem 1rem; color: var(--text-dim, #94a3b8); font-size: 0.88rem;">
              <svg class="icon" aria-hidden="true"><use href="#i-search"/></svg> Không tìm thấy giao dịch nào phù hợp với bộ lọc hiện tại.
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = list.map(t => {
        const isPositive = Number(t.amount) > 0;
        const dateStr = new Date(t.createdAt).toLocaleString('vi-VN', {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        });

        let typeBadge = '<span class="fund-status-badge badge-green"><svg class="icon icon-fill tone-green" aria-hidden="true"><use href="#i-point-f"/></svg> Nạp quỹ</span>';
        if (t.type === 'MATCH_DEDUCT') typeBadge = '<span class="fund-status-badge badge-red"><svg class="icon icon-fill tone-red" aria-hidden="true"><use href="#i-point-f"/></svg> Tiền sân</span>';
        if (t.type === 'ADJUSTMENT') typeBadge = '<span class="fund-status-badge badge-yellow"><svg class="icon icon-fill tone-yellow" aria-hidden="true"><use href="#i-point-f"/></svg> Điều chỉnh</span>';
        if (t.type === 'REFUND') typeBadge = '<span class="fund-status-badge badge-yellow"><svg class="icon" aria-hidden="true"><use href="#i-arrow-back-up"/></svg> Hoàn tác</span>';
        const canReverse = t.type !== 'REFUND' && !t.isReversed;

        const player = (window.stateManager && typeof window.stateManager.getPlayerById === 'function' ? window.stateManager.getPlayerById(t.playerId) : null)
          || (Array.isArray(this.playersBalances) ? this.playersBalances.find(p => p.id === t.playerId) : null);
        const playerNum = (player && player.number !== undefined && player.number !== null && player.number !== '')
          ? player.number
          : (t.playerNumber !== undefined ? t.playerNumber : '');

        const pNumBadge = (playerNum !== '' && playerNum !== null)
          ? `<span class="fund-player-number-badge" style="width: 24px; height: 24px; font-size: max(0.74rem, var(--text-min));">${esc(playerNum)}</span>`
          : `<span class="fund-player-number-badge" style="width: 24px; height: 24px; font-size: max(0.74rem, var(--text-min)); opacity: 0.7;"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg></span>`;

        const noteRaw = t.note || '-';
        const sponsorMatch = noteRaw.match(/^(.*?)\s*\((Bảo\s*lãnh[^)]+)\)/i);
        let noteContentHtml = '';
        if (sponsorMatch) {
          const mainText = sponsorMatch[1].trim() || 'Tiền sân trận đấu';
          const sponsorText = sponsorMatch[2].trim();
          noteContentHtml = `
            <div class="history-note-main">${esc(mainText)}</div>
            <div class="history-note-badge" title="${esc(noteRaw)}"><svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> ${esc(sponsorText)}</div>
          `;
        } else {
          noteContentHtml = `<div class="history-note-main">${esc(noteRaw)}</div>`;
        }

        return `
          <tr${t.isReversed ? ' style="opacity: 0.55;" title="Giao dịch này đã được hoàn tác"' : ''}>
            <td style="font-size: max(0.76rem, var(--text-min)); color: var(--text-dim, #94a3b8); white-space: nowrap;">${dateStr}</td>
            <td>
              <div class="history-player-cell">
                ${pNumBadge}
                <strong style="color: var(--text-strong); font-size: 0.88rem;">${esc(t.playerName || player?.name || 'Thành viên')}</strong>
              </div>
            </td>
            <td style="text-align: center;">${typeBadge}</td>
            <td style="text-align: right; font-weight: 800; font-family: var(--font-display, monospace); color: ${isPositive ? 'var(--accent-emerald, #10b981)' : '#f87171'};">
              ${isPositive ? '+' : ''}${this.formatMoney(t.amount)}
            </td>
            <td style="text-align: right; color: var(--text-dim, #94a3b8); font-size: 0.85rem; font-family: monospace;">
              ${this.formatMoney(t.balanceAfter)}
            </td>
            <td class="history-note-col" title="${esc(noteRaw)}">
              ${noteContentHtml}
            </td>
            ${this.isTreasurer() ? `
              <td style="text-align: center; white-space: nowrap;">
                ${canReverse ? `
                  <button type="button" class="btn-history-delete" onclick="window.TNT.funds.reverseTransaction('${esc(t.id)}')" title="Hoàn tác giao dịch này (Chỉ Thủ Quỹ)">
                    <svg class="icon" aria-hidden="true"><use href="#i-arrow-back-up"/></svg>
                  </button>
                ` : (t.isReversed ? '<small>Đã hoàn tác</small>' : '')}
              </td>
            ` : ''}
          </tr>
        `;
      }).join('');
    },

    /** Hoàn tác bằng bút toán đảo: giao dịch gốc vẫn còn trong lịch sử. */
    async reverseTransaction(txId) {
      if (!this.isTreasurer()) {
        this.promptTreasurerLogin(() => this.reverseTransaction(txId));
        return;
      }
      const tx = this.rawTransactions.find(t => t.id === txId);
      if (!tx || this._isReversing) return;

      const signed = amount => `${amount > 0 ? '+' : ''}${this.formatMoney(amount)}`;
      const typeLabel = { TOPUP: 'Nạp quỹ', MATCH_DEDUCT: 'Trừ tiền sân', ADJUSTMENT: 'Điều chỉnh' }[tx.type];
      const confirmed = await window.TNT.ui.confirm(
        `⚠️ XÁC NHẬN HOÀN TÁC GIAO DỊCH:\n\n` +
        `- Cầu thủ: ${tx.playerName || 'Thành viên'}\n` +
        `- Loại: ${typeLabel} (${signed(tx.amount)})\n` +
        `- Nội dung: ${tx.note || '-'}\n\n` +
        `👉 Số dư của ${tx.playerName || 'cầu thủ'} sẽ thay đổi ${signed(-tx.amount)}` +
        `${tx.type === 'MATCH_DEDUCT' ? ' và suất tiền sân tương ứng trở lại Chưa nộp' : ''}.\n` +
        `Giao dịch gốc vẫn được giữ trong lịch sử, kèm một dòng "Hoàn tác".`
      );
      if (!confirmed) return;

      this._isReversing = true;
      const result = await window.stateManager.write('DELETE', `/funds/transaction/${encodeURIComponent(txId)}`);
      this._isReversing = false;
      window.showToast(result.ok ? `↩️ ${result.data.message}` : result.error, result.ok ? 'success' : 'error');
      if (!result.ok) return;

      if (result.data.match) window.stateManager.adoptMatch(result.data.match);
      await this._reloadHistory();
      await this.afterLedgerChange();
    }
  };

})(typeof window !== 'undefined' ? window : this);
