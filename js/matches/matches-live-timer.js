/**
 * Matches Module - Live Pitch Timer, Screen Wake Lock & Roster Attendance
 * Quản lý đồng hồ thi đấu, điểm danh cầu thủ ra sân và giữ sáng màn hình
 */
window.matchesModule = window.matchesModule || {};

const MAX_TIMER_SECONDS = 2 * 60 * 60; // Bằng giới hạn phía máy chủ

Object.assign(window.matchesModule, {
  // =========================================================================
  // ROSTER ATTENDANCE (ĐIỂM DANH CẦU THỦ CÓ MẶT THI ĐẤU)
  // =========================================================================
  initLiveRoster() {
    const allPlayers = window.stateManager.getPlayers();
    if (!Array.isArray(this.livePitchState.registeredPlayerIds) || this.livePitchState.registeredPlayerIds.length === 0) {
      // Mặc định lấy 7 cầu thủ đầu tiên (đá chính)
      this.livePitchState.registeredPlayerIds = allPlayers.slice(0, Math.min(allPlayers.length, 7)).map(p => p.id);
    }
  },

  updateRosterPreview() {
    const countBadge = document.getElementById('live-roster-count-badge');
    const previewEl = document.getElementById('live-roster-names-preview');
    const regIds = this.livePitchState.registeredPlayerIds || [];

    if (countBadge) countBadge.innerText = regIds.length;

    if (previewEl) {
      if (regIds.length === 0) {
        previewEl.innerText = 'Chưa chọn cầu thủ có mặt. Hãy bấm để điểm danh.';
        previewEl.style.color = 'var(--text-red)';
      } else {
        const names = regIds.map(id => {
          const p = window.stateManager.getPlayerById(id);
          if (!p) return null;
          return (p.nickname && p.nickname.trim()) ? p.nickname.trim() : p.name;
        }).filter(Boolean);

        previewEl.innerText = names.join(', ');
        previewEl.style.color = 'var(--text-main)';
      }
    }
  },

  // Modal Điểm Danh Đội Hình
  openLiveRosterModal() {
    const allPlayers = window.stateManager.getPlayers();
    this.livePitchState.tempRosterSelection = [...(this.livePitchState.registeredPlayerIds || [])];

    // Nếu rỗng, mặc định chọn 7 người đầu
    if (this.livePitchState.tempRosterSelection.length === 0) {
      this.livePitchState.tempRosterSelection = allPlayers.slice(0, 7).map(p => p.id);
    }

    this.renderRosterGrid();
    const modal = document.getElementById('live-roster-modal');
    if (modal) modal.style.display = 'flex';
  },

  closeLiveRosterModal() {
    const modal = document.getElementById('live-roster-modal');
    if (modal) modal.style.display = 'none';
  },

  renderRosterGrid() {
    const grid = document.getElementById('live-roster-player-grid');
    if (!grid) return;

    const allPlayers = window.stateManager.getPlayers();
    const selectedSet = new Set(this.livePitchState.tempRosterSelection);

    grid.innerHTML = allPlayers.map(p => {
      const isSelected = selectedSet.has(p.id);
      const displayName = (p.nickname && p.nickname.trim()) ? p.nickname.trim() : p.name;
      return `
        <div class="live-roster-card ${isSelected ? 'active' : ''}" role="button" tabindex="0" aria-pressed="${isSelected}" onclick="window.matchesModule.togglePlayerInRoster('${p.id}')">
          <img class="live-roster-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(p))}" alt="${window.escapeHtml(displayName)}">
          <div class="live-roster-card-info">
            <div class="live-roster-card-name">${window.escapeHtml(displayName)}</div>
            <div class="live-roster-card-sub">#${Number(p.number) || 0} • ${window.escapeHtml(p.position)}</div>
          </div>
          <div class="live-roster-check-icon" aria-hidden="true">✓</div>
        </div>
      `;
    }).join('');

    const countSelected = document.getElementById('live-roster-selected-count');
    const countConfirm = document.getElementById('live-roster-confirm-count');
    if (countSelected) countSelected.innerText = selectedSet.size;
    if (countConfirm) countConfirm.innerText = selectedSet.size;
  },

  togglePlayerInRoster(playerId) {
    const sel = this.livePitchState.tempRosterSelection;
    const idx = sel.indexOf(playerId);
    if (idx >= 0) {
      sel.splice(idx, 1);
    } else {
      sel.push(playerId);
    }
    this.renderRosterGrid();
  },

  selectRosterPreset(type) {
    const allPlayers = window.stateManager.getPlayers();
    if (type === 'all') {
      this.livePitchState.tempRosterSelection = allPlayers.map(p => p.id);
    } else if (type === 'starters') {
      this.livePitchState.tempRosterSelection = allPlayers.slice(0, Math.min(allPlayers.length, 7)).map(p => p.id);
    } else if (type === 'clear') {
      this.livePitchState.tempRosterSelection = [];
    }
    this.renderRosterGrid();
  },

  async saveLiveRosterSelection() {
    if (this.livePitchState.tempRosterSelection.length === 0) {
      if (!await window.TNT.ui.confirm('Bạn chưa chọn cầu thủ nào đi đá hôm nay. Bạn có chắc muốn tiếp tục không?')) {
        return;
      }
    }

    this.livePitchState.registeredPlayerIds = [...this.livePitchState.tempRosterSelection];
    this.updateRosterPreview();
    this.saveLiveDraft();
    this.closeLiveRosterModal();
    window.showToast(`Đã lưu danh sách ${this.livePitchState.registeredPlayerIds.length} cầu thủ có mặt hôm nay.`);
  },

  // =========================================================================
  // SCREEN WAKE LOCK (GIỮ SÁNG MÀN HÌNH NGOÀI SÂN)
  // =========================================================================
  async toggleScreenWakeLock() {
    if (this.livePitchState.wakeLockSentinel) {
      this.releaseWakeLock();
      window.showToast('Đã tắt chế độ giữ sáng màn hình');
    } else {
      await this.acquireWakeLock();
      if (this.livePitchState.wakeLockSentinel) {
        window.showToast('Đã bật giữ sáng màn hình ngoài sân bóng.');
      }
    }
  },

  async acquireWakeLock() {
    if ('wakeLock' in navigator) {
      try {
        this.livePitchState.wakeLockSentinel = await navigator.wakeLock.request('screen');
        this.livePitchState.isScreenWakeOn = true;
        const btn = document.getElementById('live-wakelock-toggle');
        const text = document.getElementById('live-wakelock-text');
        if (btn) btn.classList.add('active');
        if (text) text.innerText = 'Giữ sáng: BẬT';

        this.livePitchState.wakeLockSentinel.addEventListener('release', () => {
          this.livePitchState.wakeLockSentinel = null;
          this.livePitchState.isScreenWakeOn = false;
          if (btn) btn.classList.remove('active');
          if (text) text.innerText = 'Giữ sáng: TẮT';
        });
      } catch (err) {
        console.warn('Wake Lock request failed:', err);
      }
    }
  },

  releaseWakeLock() {
    if (this.livePitchState.wakeLockSentinel) {
      this.livePitchState.wakeLockSentinel.release();
      this.livePitchState.wakeLockSentinel = null;
    }
    this.livePitchState.isScreenWakeOn = false;
    const btn = document.getElementById('live-wakelock-toggle');
    const text = document.getElementById('live-wakelock-text');
    if (btn) btn.classList.remove('active');
    if (text) text.innerText = 'Giữ sáng: TẮT';
  },

  // =========================================================================
  // MATCH TIMER (ĐỒNG HỒ BẤM GIỜ LIỀN MẠCH SÂN PHỦI)
  // =========================================================================
  toggleLiveTimer() {
    const live = this.livePitchState;
    if (live.isTimerRunning) this.pauseLiveTimer();
    else this.runLiveTimer(Date.now() - live.timerSeconds * 1000);
    this.saveLiveDraft();
  },

  /** Đếm theo giờ thật chứ không cộng từng giây: màn hình khóa hay tải lại trang thì đồng hồ vẫn đúng. */
  runLiveTimer(startedAt) {
    const live = this.livePitchState;
    const tick = () => {
      live.timerSeconds = Math.max(0, Math.floor((Date.now() - live.timerStartedAt) / 1000));
      this.updateTimerDisplay();
    };
    clearInterval(live.timerInterval);
    live.timerStartedAt = startedAt;
    live.isTimerRunning = true;
    live.timerInterval = setInterval(tick, 1000);
    tick();
    this.renderLiveTimerControls();
  },

  pauseLiveTimer() {
    const live = this.livePitchState;
    if (live.timerStartedAt) live.timerSeconds = Math.max(0, Math.floor((Date.now() - live.timerStartedAt) / 1000));
    clearInterval(live.timerInterval);
    live.timerInterval = null;
    live.timerStartedAt = null;
    live.isTimerRunning = false;
    this.renderLiveTimerControls();
  },

  /** Số giây của một bản nháp tại thời điểm này. Để quên đồng hồ chạy quá 2 giờ thì lấy mốc đã lưu cuối cùng. */
  getDraftSeconds(draft) {
    const saved = Number(draft.timerSeconds) || 0;
    if (!draft.timerRunning || !draft.timerStartedAt) return saved;
    const elapsed = Math.floor((Date.now() - draft.timerStartedAt) / 1000);
    return elapsed >= 0 && elapsed <= MAX_TIMER_SECONDS ? elapsed : saved;
  },

  restoreLiveTimer(draft) {
    const live = this.livePitchState;
    live.timerStartedAt = null;
    live.timerSeconds = this.getDraftSeconds(draft);
    const isFresh = draft.timerStartedAt && Date.now() - draft.timerStartedAt <= MAX_TIMER_SECONDS * 1000;
    if (draft.timerRunning && isFresh) this.runLiveTimer(draft.timerStartedAt);
    else this.pauseLiveTimer();
  },

  renderLiveTimerControls() {
    const live = this.livePitchState;
    const btn = document.getElementById('live-timer-toggle-btn');
    const periodBadge = document.getElementById('live-timer-period');
    const [label, badge, color, background] = live.isTimerRunning
      ? ['<svg class="icon" aria-hidden="true"><use href="#i-player-pause"/></svg> Tạm Dừng', '<svg class="icon icon-fill" aria-hidden="true"><use href="#i-point-f"/></svg> ĐANG THI ĐẤU', 'var(--accent-emerald)', 'rgba(16, 185, 129, 0.15)']
      : live.timerSeconds > 0
        ? ['<svg class="icon" aria-hidden="true"><use href="#i-player-play"/></svg> Tiếp Tục', '<svg class="icon" aria-hidden="true"><use href="#i-player-pause"/></svg> TẠM DỪNG', '#fbbf24', 'rgba(245, 158, 11, 0.15)']
        : ['<svg class="icon" aria-hidden="true"><use href="#i-player-play"/></svg> Bắt Đầu', '<svg class="icon" aria-hidden="true"><use href="#i-stopwatch"/></svg> CHƯA BẮT ĐẦU', 'var(--accent-gold)', 'rgba(245, 158, 11, 0.15)'];

    if (btn) {
      btn.innerHTML = label; // nhãn tĩnh trong mã, an toàn
      btn.style.background = live.isTimerRunning ? 'rgba(239, 68, 68, 0.25)' : 'rgba(16, 185, 129, 0.2)';
    }
    if (periodBadge) {
      periodBadge.innerHTML = badge;
      periodBadge.style.color = color;
      periodBadge.style.background = background;
    }
  },

  async finishLiveMatchTime() {
    if (this.livePitchState.isTimerRunning) {
      this.toggleLiveTimer();
    }
    const periodBadge = document.getElementById('live-timer-period');
    if (periodBadge) {
      periodBadge.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-flag"/></svg> ĐÃ KẾT THÚC';
      periodBadge.style.color = 'var(--text-red)';
      periodBadge.style.background = 'rgba(239, 68, 68, 0.15)';
    }
    const mins = Math.floor(this.livePitchState.timerSeconds / 60);
    this.recordLiveEvent('NOTE', null, null, `🏁 Trọng tài / Hai đội kết thúc trận đấu (Tổng thời gian: ${mins} phút)`);
    this.saveLiveDraft();

    if (await window.TNT.ui.confirm(`🏁 Hết giờ thi đấu (${mins} phút)!\n\nBạn có muốn chuyển sang AI Chấm Điểm và lưu trận ngay bây giờ không?`)) {
      this.finishAndGenerateAiRatings();
    } else {
      window.showToast(`Đã ghi nhận kết thúc (${mins} phút). Bạn có thể bấm "🤖 AI Chấm Điểm" hoặc "💾 Hoàn Tất & Lưu".`);
    }
  },

  async resetLiveTimer() {
    if (await window.TNT.ui.confirm('Bạn có chắc muốn đặt lại đồng hồ bấm giờ về 00:00?', { title: 'Đặt lại đồng hồ', okText: 'Đặt lại', danger: true })) {
      this.pauseLiveTimer();
      this.livePitchState.timerSeconds = 0;
      this.renderLiveTimerControls();
      this.updateTimerDisplay();
      this.saveLiveDraft();
    }
  },

  updateTimerDisplay() {
    const display = document.getElementById('live-timer-display');
    if (!display) return;
    const mins = Math.floor(this.livePitchState.timerSeconds / 60);
    const secs = this.livePitchState.timerSeconds % 60;
    display.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  },

  getCurrentMatchMinute() {
    if (this.livePitchState.timerSeconds > 0) {
      return Math.floor(this.livePitchState.timerSeconds / 60) + 1;
    }
    return 1;
  },

  // =========================================================================
  // SCORE STEPPER & SYNC
  // =========================================================================
  adjustLiveScore(team, delta) {
    if (team === 'home') {
      this.livePitchState.homeScore = Math.max(0, this.livePitchState.homeScore + delta);
      const el = document.getElementById('live-home-score');
      if (el) el.innerText = this.livePitchState.homeScore;
    } else {
      this.livePitchState.awayScore = Math.max(0, this.livePitchState.awayScore + delta);
      const el = document.getElementById('live-away-score');
      if (el) el.innerText = this.livePitchState.awayScore;
    }
    this.saveLiveDraft();
  }
});
