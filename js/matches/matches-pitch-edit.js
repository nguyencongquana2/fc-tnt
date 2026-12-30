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
          <div class="quick-edit-card quick-edit-view">
            <div class="label-split quick-edit-head">
              <div class="media-row">
                <img class="quick-edit-avatar" src="${escapeHtml(root.TNTGuestJersey.avatarOf(p))}" alt="">
                <div>
                  <div class="fw-heavy text-strong quick-edit-name">${escapeHtml(displayName)} (#${p.number})</div>
                  <div class="text-emerald quick-edit-sub">
                    ${ps.isStarter !== false ? 'Đang đá chính (Sân 3-1-2)' : 'Đang ngồi dự bị'}
                  </div>
                </div>
              </div>
              <button class="btn btn-secondary btn-sm quick-edit-close" onclick="window.matchesModule.closeQuickEdit()" aria-label="Đóng phần chấm điểm">&times;</button>
            </div>

            <div class="quick-edit-stats">
              <div class="text-center">
                <div class="stat-caption">Điểm Trận</div>
                <div class="text-emerald quick-edit-stat">${Number(ps.rating || 7.0).toFixed(1)} <svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg></div>
              </div>
              <div class="text-center">
                <div class="stat-caption">Bàn Thắng</div>
                <div class="text-ruby quick-edit-stat">${ps.goals || 0} <svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg></div>
              </div>
              <div class="text-center">
                <div class="stat-caption">Kiến Tạo</div>
                <div class="text-cyan quick-edit-stat">${ps.assists || 0} <svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg></div>
              </div>
            </div>

            ${ps.note ? `<div class="quick-edit-comment"><svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg> "${escapeHtml(ps.note)}"</div>` : ''}

            <div class="quick-edit-hint">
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
          <div class="label-split quick-edit-head">
            <div class="media-row">
              <img class="quick-edit-avatar-sm" src="${escapeHtml(root.TNTGuestJersey.avatarOf(p))}" alt="">
              <div>
                <div class="fw-heavy text-strong quick-edit-name">${escapeHtml(displayName)} (#${p.number})</div>
                <div class="text-emerald quick-edit-sub">
                  ${ps.isStarter !== false ? 'Đang đá chính (Sân 3-1-2)' : 'Đang ngồi dự bị'}
                </div>
              </div>
            </div>
            <button class="btn btn-secondary btn-sm quick-edit-close" onclick="window.matchesModule.closeQuickEdit()" aria-label="Đóng phần chấm điểm">&times;</button>
          </div>

          <div class="mb-md">
            <div class="quick-edit-rating-row">
              <label class="fw-bold text-muted quick-edit-label" for="quick-rating-slider">CHẤM ĐIỂM (1 - 10):</label>
              <span class="text-emerald quick-edit-rating" id="quick-rating-val">${Number(ps.rating || 7.0).toFixed(1)}/10</span>
            </div>
            <input type="range" class="rating-slider" min="1.0" max="10.0" step="0.1" value="${ps.rating || 7.0}" 
              oninput="document.getElementById('quick-rating-val').innerText = Number(this.value).toFixed(1) + '/10'" id="quick-rating-slider">
          </div>

          <div class="action-row quick-edit-steppers">
            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> Bàn:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt bàn thắng">-</button>
              <span class="stat-stepper-value text-ruby" id="quick-goals">${ps.goals || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm bàn thắng">+</button>
            </div>

            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> Kiến tạo:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt kiến tạo">-</button>
              <span class="stat-stepper-value text-cyan" id="quick-assists">${ps.assists || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm kiến tạo">+</button>
            </div>

            <div class="stat-stepper">
              <span class="stat-stepper-label"><svg class="icon icon-fill tone-yellow" aria-hidden="true"><use href="#i-rectangle-vertical-f"/></svg> Thẻ:</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, -1)" aria-label="Bớt thẻ vàng">-</button>
              <span class="stat-stepper-value text-amber" id="quick-yellow">${ps.yellowCards || 0}</span>
              <button type="button" class="stat-stepper-btn" onclick="window.matchesModule.stepStat(this, 1)" aria-label="Thêm thẻ vàng">+</button>
            </div>
          </div>

          <div class="quick-edit-note-field">
            <input type="text" class="form-control quick-edit-note-input" id="quick-note" aria-label="Nhận xét" placeholder="Nhận xét màn trình diễn..." value="${escapeHtml(ps.note || '')}">
          </div>

          <div class="quick-edit-actions">
            <button class="btn btn-secondary btn-sm fs-sm" onclick="window.matchesModule.toggleStarter('${playerId}')">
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
