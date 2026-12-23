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

    const allPlayers = window.stateManager.getPlayers();
    const matchDateTime = new Date();
    const opponent = (this.livePitchState.opponent || 'FC Đối Thủ').trim();
    const homeScore = Number(this.livePitchState.homeScore) || 0;
    const awayScore = Number(this.livePitchState.awayScore) || 0;
    const result = homeScore > awayScore ? 'WIN' : homeScore < awayScore ? 'LOSS' : 'DRAW';

    const events = this.livePitchState.events || [];
    const eventStats = window.TNTMatchRating.countEventStats(events);
    const scored = Object.values(eventStats).reduce((sum, stats) => sum + stats.goals, 0);
    const ownGoals = events.filter(event => event.type === 'OWN_GOAL').length;
    if ((scored > homeScore || ownGoals > awayScore) && !await window.TNT.ui.confirm(
      `Tỉ số ${homeScore} - ${awayScore} thấp hơn số bàn đã ghi trong diễn biến `
      + `(${scored} bàn của đội nhà, ${ownGoals} bàn phản lưới).\n\nBạn vẫn muốn lưu với tỉ số này?`)) {
      return null;
    }

    if (this.livePitchState.isTimerRunning) this.toggleLiveTimer();

    // Người có mặt theo thứ tự điểm danh; ai có sự kiện mà bị bỏ khỏi điểm danh vẫn được tính
    const attendingPlayerIds = new Set(this.livePitchState.registeredPlayerIds);
    events.forEach(event => {
      if (event.playerId) attendingPlayerIds.add(event.playerId);
      if (event.assistPlayerId) attendingPlayerIds.add(event.assistPlayerId);
    });
    if (attendingPlayerIds.size === 0) allPlayers.slice(0, 7).forEach(player => attendingPlayerIds.add(player.id));

    const attendingPlayers = [...attendingPlayerIds]
      .map(id => allPlayers.find(player => player.id === id))
      .filter(Boolean);
    const playerStatsMap = {};
    attendingPlayers.forEach((player, index) => {
      playerStatsMap[player.id] = {
        playerId: player.id,
        isStarter: index < 7,
        rating: 7.0,
        goals: eventStats[player.id]?.goals || 0,
        assists: eventStats[player.id]?.assists || 0,
        yellowCards: 0,
        redCards: 0,
        note: events.find(event => event.playerId === player.id && event.note)?.note || ''
      };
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
      note: `Ghi nhận trực tiếp ngoài sân (${attendingPlayers.length} cầu thủ có mặt • ${events.length} sự kiện)`,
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

      this.keepLiveEventLog(savedMatch.id, events);
      window.TNT.pager.reset('matches'); // Trận mới nằm ở trang đầu
      this.clearLiveDraft();
      this.renderMatches(); // Gỡ thẻ "đang diễn ra"

      if (showSuccessToast) {
        window.showToast('🎉 MongoDB đã xác nhận lưu trận đấu thành công!');
        this.closeLiveCompanionModal(false);
        this.openMatchDetailModal(savedMatch.id);
      }
      return savedMatch;
    } catch (error) {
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
