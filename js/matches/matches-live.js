/**
 * Matches Module - Live Pitch Companion Orchestrator
 * Điều phối chính modal Trợ lý Sân Cỏ, đồng bộ đám mây realtime đa thiết bị và xuất dữ liệu trận
 */
window.matchesModule = window.matchesModule || {};

Object.assign(window.matchesModule, {
  // =========================================================================
  // 🏟️ LIVE PITCH COMPANION (TRỢ LÝ SÂN CỎ TRỰC TIẾP & REALTIME SYNC)
  // =========================================================================
  livePitchState: {
    matchId: null,
    opponent: 'FC Đối Thủ',
    venue: 'Sân bóng Tân Triều',
    homeScore: 0,
    awayScore: 0,
    timerSeconds: 0,
    timerStartedAt: null, // Mốc để đồng hồ = hiện tại - mốc; chỉ có khi đang chạy
    timerInterval: null,
    isTimerRunning: false,
    period: 1, // 1: H1, 2: H2, 3: Full-time
    events: [],
    registeredPlayerIds: [], // Danh sách ID cầu thủ có mặt đi đá hôm nay
    tempRosterSelection: [], // State tạm khi đang mở modal điểm danh
    currentAction: null,
    pendingGoalPlayerId: null,
    wakeLockSentinel: null,
    isScreenWakeOn: false,
    speechRecognition: null,
    isRecordingVoice: false
  },

  async openLiveCompanionModal() {
    if (!window.stateManager.isAdmin) {
      window.showToast('🔒 Hãy đăng nhập Quản trị viên để ghi nhận trực tiếp trên sân!', 'info');
      return;
    }

    const modal = document.getElementById('live-companion-modal');
    if (!modal) return;

    const localNow = new Date();
    this.livePitchState.date = [
      localNow.getFullYear(),
      String(localNow.getMonth() + 1).padStart(2, '0'),
      String(localNow.getDate()).padStart(2, '0')
    ].join('-');

    // Đọc bản nháp từ Cloud/Local để tiếp tục trận đấu dở dang ngoài sân (nếu có)
    await this.loadLiveDraft();

    // Khởi tạo danh sách cầu thủ có mặt nếu chưa có
    this.initLiveRoster();

    // Cập nhật giao diện
    this.updateLiveCompanionUI();

    // Tự động bật giữ sáng màn hình
    this.acquireWakeLock();

    modal.classList.add('active');
  },

  closeLiveCompanionModal(shouldSaveDraft = true) {
    const modal = document.getElementById('live-companion-modal');
    if (modal) modal.classList.remove('active');
    if (typeof this.closeLivePlayerPicker === 'function') {
      this.closeLivePlayerPicker();
    }
    if (typeof this.closeLiveRosterModal === 'function') {
      this.closeLiveRosterModal();
    }
    if (shouldSaveDraft) {
      this.saveLiveDraft();
      this.renderMatches(); // Thẻ "đang diễn ra" theo đúng tỉ số vừa ghi
    }
  },

  updateLiveCompanionUI() {
    const teamInfo = window.stateManager?.data?.teamInfo;
    const homeNameEl = document.getElementById('live-home-team-name');
    if (homeNameEl) homeNameEl.innerText = teamInfo?.name || 'FC TNT';

    const opponentLabel = document.getElementById('live-match-opponent-label');
    if (opponentLabel) opponentLabel.innerText = 'vs ' + (this.livePitchState.opponent || 'FC Đối Thủ');

    const awayInput = document.getElementById('live-away-team-input');
    if (awayInput) {
      // Không ghi đè chữ đang gõ khi máy khác đồng bộ sang
      if (document.activeElement !== awayInput) awayInput.value = this.livePitchState.opponent || 'FC Đối Thủ';
      // Lưu ngay khi gõ: trên điện thoại, bấm nút Lưu không phải lúc nào cũng làm ô nhập mất tiêu điểm
      awayInput.oninput = (e) => {
        this.livePitchState.opponent = e.target.value.trim() || 'FC Đối Thủ';
        if (opponentLabel) opponentLabel.innerText = 'vs ' + this.livePitchState.opponent;
        this.saveLiveDraft();
      };
      awayInput.onfocus = () => awayInput.select();
      awayInput.onblur = () => { awayInput.value = this.livePitchState.opponent; };
    }

    const homeScoreEl = document.getElementById('live-home-score');
    if (homeScoreEl) homeScoreEl.innerText = this.livePitchState.homeScore;

    const awayScoreEl = document.getElementById('live-away-score');
    if (awayScoreEl) awayScoreEl.innerText = this.livePitchState.awayScore;

    if (typeof this.updateTimerDisplay === 'function') this.updateTimerDisplay();
    if (typeof this.updateRosterPreview === 'function') this.updateRosterPreview();
    if (typeof this.renderLiveTimeline === 'function') this.renderLiveTimeline();
  },

  handleRemoteLiveMatchSync(draftData) {
    if (!draftData) return;
    const modal = document.getElementById('live-companion-modal');
    const isModalActive = modal && modal.classList.contains('active');

    // Cập nhật state nội bộ
    this.applyLiveDraftData(draftData);
    // Máy quản trị khác thấy thẻ "đang diễn ra" để vào ghi nhận tiếp
    if (window.stateManager.isAdmin) {
      this.rememberLiveDraft(draftData);
      this.renderMatches();
    }

    if (isModalActive) {
      window.showToast('📡 Đã nhận đồng bộ trực tiếp từ thiết bị khác!', 'info');
    }
  },

  handleRemoteLiveMatchClear() {
    this.resetLiveState();
    this.initLiveRoster();
    this.updateLiveCompanionUI();
    this.renderMatches();
  },

  rememberLiveDraft(draft) {
    const savedAt = new Date(draft.updatedAt).getTime() || Date.now();
    localStorage.setItem('fctnt_live_pitch_draft', JSON.stringify({ ...draft, savedAt, pendingSync: false }));
  },

  // =========================================================================
  // AUTO-SAVE & MULTI-DEVICE CLOUD DRAFT SYNC
  // =========================================================================
  saveLiveDraft() {
    try {
      const draft = {
        opponent: this.livePitchState.opponent || 'FC Đối Thủ',
        venue: this.livePitchState.venue || 'Sân bóng',
        homeScore: Number(this.livePitchState.homeScore) || 0,
        awayScore: Number(this.livePitchState.awayScore) || 0,
        timerSeconds: Number(this.livePitchState.timerSeconds) || 0,
        timerRunning: Boolean(this.livePitchState.isTimerRunning),
        timerStartedAt: this.livePitchState.timerStartedAt,
        period: Number(this.livePitchState.period) || 1,
        events: Array.isArray(this.livePitchState.events) ? this.livePitchState.events : [],
        registeredPlayerIds: Array.isArray(this.livePitchState.registeredPlayerIds) ? this.livePitchState.registeredPlayerIds : [],
        matchId: this.livePitchState.matchId || null,
        savedAt: Date.now(),
        pendingSync: true
      };

      // 1. Lưu tức thời tại Local Storage của thiết bị hiện tại
      localStorage.setItem('fctnt_live_pitch_draft', JSON.stringify(draft));

      // 2. Đồng bộ lên Cloud Server cho các thiết bị khác (yêu cầu token Admin)
      if (this._syncDebounceTimer) clearTimeout(this._syncDebounceTimer);
      this._syncDebounceTimer = setTimeout(() => {
        window.TNT.api.post('/live-match/sync', { ...draft, socketId: window.stateManager.socket?.id }).then(result => {
          if (!result.ok) {
            console.warn('[LiveMatch] Cloud draft sync rejected:', result.error);
            return;
          }
          const local = this.readLocalDraft();
          if (local?.savedAt === draft.savedAt) {
            localStorage.setItem('fctnt_live_pitch_draft', JSON.stringify({ ...local, pendingSync: false }));
          }
        });
      }, 250);

    } catch (e) {
      console.warn('Draft save error:', e);
    }
  },

  readLocalDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem('fctnt_live_pitch_draft'));
      return draft && Date.now() - (draft.savedAt || 0) < 12 * 3600 * 1000 ? draft : null;
    } catch (err) {
      console.warn('[LiveMatch] Bản nháp trên máy bị hỏng:', err);
      return null;
    }
  },

  async loadLiveDraft() {
    const local = this.readLocalDraft();

    // Máy này còn thay đổi chưa gửi được (mất sóng, tải lại trang ngay sau khi ghi): giữ và gửi tiếp
    if (local?.pendingSync) {
      this.applyLiveDraftData(local);
      this.saveLiveDraft();
      return;
    }

    const current = await window.TNT.api.get('/live-match/current');
    if (current.ok && current.data.active && current.data.draft) {
      this.applyLiveDraftData(current.data.draft);
      this.rememberLiveDraft(current.data.draft);
    } else if (current.ok && current.data.cleared) {
      this.resetLiveState(); // Máy khác đã lưu xong trận này
    } else if (local) {
      this.applyLiveDraftData(local);
    }
  },

  applyLiveDraftData(draft) {
    if (!draft) return;
    this.livePitchState.opponent = draft.opponent || 'FC Đối Thủ';
    this.livePitchState.venue = draft.venue || 'Sân bóng';
    this.livePitchState.homeScore = Number(draft.homeScore) || 0;
    this.livePitchState.awayScore = Number(draft.awayScore) || 0;
    this.restoreLiveTimer(draft);
    this.livePitchState.period = Number(draft.period) || 1;
    this.livePitchState.matchId = draft.matchId || null;
    this.livePitchState.events = Array.isArray(draft.events) ? draft.events : [];
    if (Array.isArray(draft.registeredPlayerIds) && draft.registeredPlayerIds.length > 0) {
      this.livePitchState.registeredPlayerIds = draft.registeredPlayerIds;
    } else if (!this.livePitchState.registeredPlayerIds || this.livePitchState.registeredPlayerIds.length === 0) {
      if (typeof this.initLiveRoster === 'function') this.initLiveRoster();
    }
    this.updateLiveCompanionUI();
  },

  /** Bỏ hẳn trận đang ghi nháp mà không lưu vào lịch sử. Chỉ xóa trên máy này sau khi máy chủ đã xóa xong. */
  async discardLiveMatch() {
    const draft = this.readLocalDraft() || this.livePitchState;
    const opponent = draft.opponent || 'FC Đối Thủ';
    if (!await window.TNT.ui.confirm(
      `Hủy trận đang ghi nháp với ${opponent}?

`
      + `Tỉ số ${draft.homeScore} - ${draft.awayScore} và ${(draft.events || []).length} sự kiện sẽ bị xóa trên mọi thiết bị, không lấy lại được.
`
      + 'Các trận đã lưu không bị ảnh hưởng.',
      { title: 'Hủy trận đang ghi', okText: 'Hủy trận', cancelText: 'Quay lại', danger: true }
    )) return;

    clearTimeout(this._syncDebounceTimer); // Không để lượt đồng bộ đang chờ tạo lại bản nháp vừa xóa
    const result = await window.TNT.api.post('/live-match/clear');
    if (!result.ok) {
      this.saveLiveDraft();
      window.showToast(`Chưa hủy được trận nháp: ${result.error}`, 'error');
      return;
    }
    this.resetLiveState();
    this.initLiveRoster();
    this.updateLiveCompanionUI();
    this.closeLiveCompanionModal(false);
    this.renderMatches();
    window.showToast('🗑️ Đã hủy trận nháp. Không có gì được lưu vào lịch sử.', 'success');
  },

  clearLiveDraft() {
    this.resetLiveState();
    window.TNT.api.post('/live-match/clear').then(result => {
      if (!result.ok) console.warn('[LiveMatch] Chưa xóa được bản nháp trên máy chủ:', result.error);
    });
  },

  /** Đưa trợ lý sân cỏ trên máy này về trạng thái chưa có trận nào. */
  resetLiveState() {
    if (this._syncDebounceTimer) {
      clearTimeout(this._syncDebounceTimer);
      this._syncDebounceTimer = null;
    }
    localStorage.removeItem('fctnt_live_pitch_draft');
    if (this.livePitchState.timerInterval) {
      clearInterval(this.livePitchState.timerInterval);
      this.livePitchState.timerInterval = null;
    }
    this.livePitchState.isTimerRunning = false;
    this.livePitchState.timerStartedAt = null;
    this.livePitchState.events = [];
    this.livePitchState.registeredPlayerIds = [];
    this.livePitchState.opponent = 'FC Đối Thủ';
    this.livePitchState.homeScore = 0;
    this.livePitchState.awayScore = 0;
    this.livePitchState.timerSeconds = 0;
    this.livePitchState.period = 1;
    this.livePitchState.matchId = null;

    this.renderLiveTimerControls();
    if (typeof this.updateTimerDisplay === 'function') this.updateTimerDisplay();
  }
});
