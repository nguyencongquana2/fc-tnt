/**
 * Matches Module - Pitch Quick Rating Editor & Performance Modal
 * js/matches/matches-pitch-edit.js
 * 
 * Thẻ chấm điểm nhanh (Quick Edit Card), thanh trượt Rating, bộ đếm Bàn thắng / Kiến tạo / Thẻ phạt
 * và lưu điểm toàn bộ trận đấu
 */

(function (root) {
  'use strict';

  root.matchesModule = root.matchesModule || {};

  function showToast(msg, type = 'info') {
    if (root.TNT && root.TNT.ui && typeof root.TNT.ui.showToast === 'function') {
      root.TNT.ui.showToast(msg, type);
    } else if (typeof root.showToast === 'function') {
      root.showToast(msg, type);
    }
  }

  const escapeHtml = root.escapeHtml || (str => (str == null ? '' : String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')));

  Object.assign(root.matchesModule, {
    // =========================================================================
    // QUICK EDIT CARD & PLAYER RATINGS
    // =========================================================================
    openQuickEdit(playerId) {
      if (this.dragState && this.dragState.isDragging) return;
      const m = window.stateManager ? window.stateManager.getMatchById(this.currentMatchId) : null;
      if (!m) return;

      const p = window.stateManager ? window.stateManager.getPlayerById(playerId) : null;
      if (!p) return;

      const ps = (m.playerStats || []).find(s => s.playerId === playerId) || {
        rating: 7.0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        note: ''
      };

      const container = document.getElementById('quick-edit-container');
      if (!container) return;
      this.quickEditPlayerId = playerId;

      const displayName = (p.nickname && p.nickname.trim()) ? p.nickname.trim() : p.name;
      if (!window.stateManager || !window.stateManager.isAdmin) {
        container.innerHTML = `
          <div class="quick-edit-card" style="border-color: var(--border-subtle);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem;">
              <div style="display: flex; align-items: center; gap: 0.65rem;">
                <img src="${escapeHtml(root.TNTGuestJersey.avatarOf(p))}" alt="" style="width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 2px solid var(--accent-emerald);">
                <div>
                  <div style="font-weight: 800; font-size: 1rem; color: var(--text-strong);">${escapeHtml(displayName)} (#${p.number})</div>
                  <div style="font-size: max(0.75rem, var(--text-min)); color: var(--accent-emerald); font-weight: 600;">
                    ${ps.isStarter !== false ? 'Đang đá chính (Sân 3-1-2)' : 'Đang ngồi dự bị'}
                  </div>
                </div>
              </div>
              <button class="btn btn-secondary btn-sm" onclick="window.matchesModule.closeQuickEdit()" style="padding: 0.2rem 0.6rem;" aria-label="Đóng phần chấm điểm">&times;</button>
            </div>

            <div style="display: flex; justify-content: space-around; background: var(--bg-inset); padding: 0.75rem; border-radius: var(--radius-md); margin-bottom: 0.85rem;">
              <div style="text-align: center;">
                <div style="font-size: max(0.7rem, var(--text-min)); color: var(--text-muted); text-transform: uppercase;">Điểm Trận</div>
                <div style="font-family: var(--font-display); font-size: 1.4rem; font-weight: 900; color: var(--accent-emerald);">${Number(ps.rating || 7.0).toFixed(1)} <svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg></div>
              </div>
              <div style="text-align: center;">
                <div style="font-size: max(0.7rem, var(--text-min)); color: var(--text-muted); text-transform: uppercase;">Bàn Thắng</div>
                <div style="font-family: var(--font-display); font-size: 1.4rem; font-weight: 900; color: var(--accent-ruby);">${ps.goals || 0} <svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg></div>
              </div>
              <div style="text-align: center;">
                <div style="font-size: max(0.7rem, var(--text-min)); color: var(--text-muted); text-transform: uppercase;">Kiến Tạo</div>
                <div style="font-family: var(--font-display); font-size: 1.4rem; font-weight: 900; color: var(--accent-cyan);">${ps.assists || 0} <svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg></div>
              </div>
            </div>

            ${ps.note ? `<div style="font-size: max(0.82rem, var(--text-min)); color: var(--text-main); font-style: italic; background: var(--tint); padding: 0.5rem 0.75rem; border-radius: var(--radius-sm); margin-bottom: 0.85rem;"><svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg> "${escapeHtml(ps.note)}"</div>` : ''}

            <div style="text-align: center; font-size: max(0.78rem, var(--text-min)); color: var(--text-dim); padding-top: 0.4rem; border-top: 1px dashed var(--border-subtle);">
              <svg class="icon" aria-hidden="true"><use href="#i-lock"/></svg> <em>Đăng nhập Quản trị viên để chấm điểm & điều chỉnh.</em>
            </div>
          </div>
        `;
        container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        container.querySelector('button').focus({ preventScroll: true });
        return;
      }

      container.innerHTML = `
        <div class="quick-edit-card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.85rem;">
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <img src="${escapeHtml(root.TNTGuestJersey.avatarOf(p))}" alt="" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid var(--accent-emerald);">
              <div>
                <div style="font-weight: 800; font-size: 1rem; color: var(--text-strong);">${escapeHtml(displayName)} (#${p.number})</div>
                <div style="font-size: max(0.75rem, var(--text-min)); color: var(--accent-emerald); font-weight: 600;">
                  ${ps.isStarter !== false ? 'Đang đá chính (Sân 3-1-2)' : 'Đang ngồi dự bị'}
                </div>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="window.matchesModule.closeQuickEdit()" style="padding: 0.2rem 0.6rem;" aria-label="Đóng phần chấm điểm">&times;</button>
          </div>

          <div style="margin-bottom: 1rem;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
              <label for="quick-rating-slider" style="font-size: max(0.8rem, var(--text-min)); font-weight: 700; color: var(--text-muted);">CHẤM ĐIỂM (1 - 10):</label>
              <span style="font-family: var(--font-display); font-size: 1.25rem; font-weight: 900; color: var(--accent-emerald);" id="quick-rating-val">${Number(ps.rating || 7.0).toFixed(1)}/10</span>
            </div>
            <input type="range" class="rating-slider" min="1.0" max="10.0" step="0.1" value="${ps.rating || 7.0}" 
              oninput="document.getElementById('quick-rating-val').innerText = Number(this.value).toFixed(1) + '/10'" id="quick-rating-slider">
          </div>

          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.85rem;">
            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> Bàn:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt bàn thắng">-</button>
              <span class="stat-stepper-value" id="quick-goals" style="color: var(--accent-ruby);">${ps.goals || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm bàn thắng">+</button>
            </div>

            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> Kiến tạo:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt kiến tạo">-</button>
              <span class="stat-stepper-value" id="quick-assists" style="color: var(--accent-cyan);">${ps.assists || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm kiến tạo">+</button>
            </div>

            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon icon-fill tone-yellow" aria-hidden="true"><use href="#i-rectangle-vertical-f"/></svg> Thẻ:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt thẻ vàng">-</button>
              <span class="stat-stepper-value" id="quick-yellow" style="color: var(--text-amber);">${ps.yellowCards || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm thẻ vàng">+</button>
            </div>
          </div>

          <div style="margin-bottom: 0.85rem;">
            <input type="text" class="form-control" id="quick-note" aria-label="Nhận xét" placeholder="Nhận xét màn trình diễn..." value="${escapeHtml(ps.note || '')}" style="font-size: max(0.82rem, var(--text-min)); padding: 0.5rem 0.75rem;">
          </div>

          <div style="display: flex; justify-content: space-between; gap: 0.5rem;">
            <button class="btn btn-secondary btn-sm" onclick="window.matchesModule.toggleStarter('${playerId}')" style="font-size: max(0.78rem, var(--text-min));">
              ${ps.isStarter !== false ? 'Chuyển Dự Bị <svg class="icon" aria-hidden="true"><use href="#i-refresh"/></svg>' : 'Đưa Vào Sân <svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg>'}
            </button>
            <button class="btn btn-primary btn-sm" onclick="window.matchesModule.saveQuickEdit('${playerId}')">
              <svg class="icon" aria-hidden="true"><use href="#i-device-floppy"/></svg> Lưu Điểm
            </button>
          </div>
        </div>
      `;

      container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      document.getElementById('quick-rating-slider').focus({ preventScroll: true });
    },

    /** Đóng thẻ chấm điểm nhanh, focus về cầu thủ vừa chọn trên sân hoặc ghế dự bị. */
    closeQuickEdit() {
      document.getElementById('quick-edit-container').innerHTML = '';
      const id = this.quickEditPlayerId;
      (document.getElementById(`pitch-player-${id}`) || document.getElementById(`player-card-${id}`))?.focus({ preventScroll: true });
    },

    toggleStarter(playerId) {
      const m = window.stateManager.getMatchById(this.currentMatchId);
      if (!m) return;

      const stats = this.copyPlayerStats(m);
      const ps = stats.find(s => s.playerId === playerId);
      if (!ps) return;
      ps.isStarter = ps.isStarter === false;
      if (!ps.isStarter) ps.pitchSlot = null;
      this.savePlayerStats(stats, 'Đã đổi vị trí đá chính / dự bị');
    },

    /** Lưu thẻ chấm điểm nhanh đang mở. Trả về true khi máy chủ đã xác nhận. */
    async saveQuickEdit(playerId) {
      const m = window.stateManager.getMatchById(this.currentMatchId);
      if (!m) return false;

      const readCount = id => parseInt(document.getElementById(id)?.innerText, 10) || 0;
      const changes = {
        rating: parseFloat(document.getElementById('quick-rating-slider')?.value) || 7.0,
        goals: readCount('quick-goals'),
        assists: readCount('quick-assists'),
        yellowCards: readCount('quick-yellow'),
        note: document.getElementById('quick-note')?.value.trim() || ''
      };

      const stats = this.copyPlayerStats(m);
      const existing = stats.find(s => s.playerId === playerId);
      if (existing) Object.assign(existing, changes);
      else stats.push({ playerId, isStarter: true, redCards: 0, ...changes });
      return this.savePlayerStats(stats, 'Đã cập nhật điểm thành công.');
    },

    stepStat(btn, delta) {
      const container = btn.parentElement;
      if (!container) return;
      const valueSpan = container.querySelector('.stat-stepper-value');
      if (!valueSpan) return;
      let current = parseInt(valueSpan.innerText) || 0;
      current = Math.max(0, current + delta);
      valueSpan.innerText = current;
    },

    /** Mỗi thao tác trên sa bàn đã tự lưu; nút này lưu nốt thẻ chấm điểm còn đang mở rồi đóng trận. */
    async handleSaveRatings() {
      if (!this.currentMatchId) return;
      const isEditing = Boolean(document.getElementById('quick-rating-slider'));
      if (isEditing && !(await this.saveQuickEdit(this.quickEditPlayerId))) return;
      if (!isEditing) showToast('Điểm số của trận đấu đã được lưu.', 'success');
      this.closeMatchDetailModal();
    }
  });

})(typeof window !== 'undefined' ? window : this);
