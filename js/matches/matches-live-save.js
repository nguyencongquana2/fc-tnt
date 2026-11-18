/**
 * FC TNT - Live Match Confirmed Persistence
 * Tạo payload trận Live, chờ MongoDB xác nhận và chỉ xóa draft sau khi lưu thành công.
 */

window.matchesModule = window.matchesModule || {};

Object.assign(window.matchesModule, {
  async saveAndPublishLiveMatch(showSuccessToast = true) {
    if (this.isSavingLiveMatch) {
      window.showToast('⏳ Trận đấu đang được lưu, vui lòng chờ...', 'info');
      return null;
    }

    if (this.livePitchState.isTimerRunning && typeof this.toggleLiveTimer === 'function') {
      this.toggleLiveTimer();
    }

    const allPlayers = window.stateManager.getPlayers();
    const matchDateTime = new Date();
    const opponent = (this.livePitchState.opponent || 'FC Đối Thủ').trim();
    const homeScore = Number(this.livePitchState.homeScore) || 0;
    const awayScore = Number(this.livePitchState.awayScore) || 0;
    const result = homeScore > awayScore ? 'WIN' : homeScore < awayScore ? 'LOSS' : 'DRAW';

    let attendingPlayerIds = this.livePitchState.registeredPlayerIds;
    if (!Array.isArray(attendingPlayerIds) || attendingPlayerIds.length === 0) {
      const activeFromEvents = new Set();
      (this.livePitchState.events || []).forEach(event => {
        if (event.playerId) activeFromEvents.add(event.playerId);
        if (event.assistPlayerId) activeFromEvents.add(event.assistPlayerId);
      });
      attendingPlayerIds = activeFromEvents.size > 0
        ? Array.from(activeFromEvents)
        : allPlayers.slice(0, Math.min(allPlayers.length, 7)).map(player => player.id);
    }

    const attendingPlayers = allPlayers.filter(player => attendingPlayerIds.includes(player.id));
    const playerStatsMap = {};
    attendingPlayers.forEach((player, index) => {
      playerStatsMap[player.id] = {
        playerId: player.id,
        isStarter: index < 7,
        rating: 7.0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        note: ''
      };
    });

    (this.livePitchState.events || []).forEach(event => {
      if (event.playerId && playerStatsMap[event.playerId]) {
        if (event.type === 'GOAL' || event.type === 'WONDERGOAL') playerStatsMap[event.playerId].goals += 1;
        if (event.type === 'ASSIST') playerStatsMap[event.playerId].assists += 1;
        if (event.note && !playerStatsMap[event.playerId].note) playerStatsMap[event.playerId].note = event.note;
      }
      if (event.assistPlayerId && playerStatsMap[event.assistPlayerId]) {
        playerStatsMap[event.assistPlayerId].assists += 1;
      }
    });

    const localDate = [
      matchDateTime.getFullYear(),
      String(matchDateTime.getMonth() + 1).padStart(2, '0'),
      String(matchDateTime.getDate()).padStart(2, '0')
    ].join('-');
    const matchId = this.livePitchState.matchId || ('m_' + matchDateTime.getTime());
    this.livePitchState.matchId = matchId;

    const matchPayload = {
      id: matchId,
      date: localDate,
      time: matchDateTime.toTimeString().slice(0, 5),
      opponent,
      venue: this.livePitchState.venue || 'Sân bóng Tân Triều',
      type: '7',
      formation: '3-1-2',
      homeScore,
      awayScore,
      result,
      note: `Ghi nhận trực tiếp ngoài sân (${attendingPlayers.length} cầu thủ có mặt • ${(this.livePitchState.events || []).length} sự kiện)`,
      playerStats: Object.values(playerStatsMap)
    };

    // Ghi bản nháp mới nhất và hủy request debounce có thể chạy sau thao tác clear.
    this.saveLiveDraft();
    if (this._syncDebounceTimer) {
      clearTimeout(this._syncDebounceTimer);
      this._syncDebounceTimer = null;
    }

    const actionButtons = [
      document.getElementById('live-ai-finish-btn'),
      document.getElementById('live-save-match-btn')
    ].filter(Boolean);
    this.isSavingLiveMatch = true;
    actionButtons.forEach(button => { button.disabled = true; });

    try {
      const savedMatch = await window.stateManager.addMatch(matchPayload);
      if (!savedMatch?.id) throw new Error('Máy chủ không trả về xác nhận trận đã lưu.');

      this.clearLiveDraft();
      this.renderMatches();
      if (window.awardsModule) window.awardsModule.renderAwards();
      if (window.appModule) window.appModule.renderDashboard();

      if (showSuccessToast) {
        window.showToast('🎉 MongoDB đã xác nhận lưu trận đấu thành công!');
        this.closeLiveCompanionModal(false);
        this.openMatchDetailModal(savedMatch.id);
      }
      return savedMatch;
    } catch (error) {
      if (error?.requireAuth && window.stateManager?.logoutAdmin) window.stateManager.logoutAdmin();
      const message = error?.requireAuth
        ? 'Phiên Quản trị trên điện thoại đã hết hạn. Hãy đăng nhập lại; toàn bộ tỉ số và sự kiện Live vẫn được giữ trên máy.'
        : `Chưa lưu được lên MongoDB (${error?.message || 'mất kết nối'}). Bản nháp Live vẫn được giữ, hãy bấm Lưu lại khi có mạng.`;
      window.showToast(`❌ ${message}`, 'error');
      return null;
    } finally {
      this.isSavingLiveMatch = false;
      actionButtons.forEach(button => { button.disabled = false; });
    }
  }
});
