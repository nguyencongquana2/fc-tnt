/**
 * FC TNT - Kết thúc trận Live: tóm tắt gửi Zalo, nhật ký sự kiện và chuyển sang AI chấm điểm
 * Nhật ký sự kiện giữ trên máy theo từng trận, nhờ vậy có thể lưu trận trước rồi chấm điểm sau.
 */

window.matchesModule = window.matchesModule || {};

const EVENT_LOG_KEY = 'fctnt_live_event_logs';
const KEPT_LOGS = 10;

Object.assign(window.matchesModule, {
  copyLiveSummaryToZalo() {
    const teamInfo = window.stateManager?.data?.teamInfo;
    const teamName = teamInfo?.name || 'FC TNT';
    const opponent = this.livePitchState.opponent;
    const homeScore = this.livePitchState.homeScore;
    const awayScore = this.livePitchState.awayScore;
    const dateStr = new Date().toLocaleDateString('vi-VN');

    // Gom bàn thắng & siêu phẩm
    const goals = this.livePitchState.events.filter(e => e.type === 'GOAL' || e.type === 'WONDERGOAL');
    const saves = this.livePitchState.events.filter(e => e.type === 'SAVE');
    const funny = this.livePitchState.events.filter(e => e.type === 'FUNNY');

    let text = `🔥 [KẾT QUẢ TRẬN ĐẤU ${teamName.toUpperCase()}] 🔥\n`;
    text += `⚽ ${teamName} ${homeScore} - ${awayScore} ${opponent}\n`;
    text += `📅 Ngày: ${dateStr} • 📍 Sân: ${this.livePitchState.venue}\n\n`;

    if (goals.length > 0) {
      text += `⚽ Bàn thắng & Highlight:\n`;
      goals.forEach(g => {
        text += `• ${g.minute}' - ${g.type === 'WONDERGOAL' ? '🌟 ' : ''}${g.playerName || 'Đội nhà'}${g.assistPlayerName ? ` (Kiến tạo: ${g.assistPlayerName})` : ''}\n`;
      });
      text += `\n`;
    }

    if (saves.length > 0) {
      text += `🧤 Cứu thua xuất thần: ${saves.map(s => s.playerName).filter(Boolean).join(', ')}\n`;
    }

    if (funny.length > 0) {
      text += `😂 Khoảnh khắc tấu hài: ${funny.map(f => `${f.playerName || 'Đội nhà'} (${f.note || ''})`).join('; ')}\n`;
    }

    text += `\n👉 Xem sơ đồ sân & chi tiết điểm số: ${window.location.origin}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        window.showToast('📋 Đã copy tóm tắt trận đấu! Dán ngay vào nhóm Zalo nhé.');
      }).catch(() => {
        prompt('Copy nội dung gửi Zalo:', text);
      });
    } else {
      prompt('Copy nội dung gửi Zalo:', text);
    }
  },

  // =========================================================================
  // NHẬT KÝ SỰ KIỆN THEO TRẬN
  // =========================================================================
  readLiveEventLogs() {
    try {
      const logs = JSON.parse(localStorage.getItem(EVENT_LOG_KEY));
      return Array.isArray(logs) ? logs : [];
    } catch (err) {
      console.warn('[LiveMatch] Nhật ký sự kiện trên máy bị hỏng:', err);
      return [];
    }
  },

  keepLiveEventLog(matchId, events) {
    const logs = this.readLiveEventLogs().filter(log => log.matchId !== matchId);
    if (events.length > 0) logs.unshift({ matchId, events });
    try {
      localStorage.setItem(EVENT_LOG_KEY, JSON.stringify(logs.slice(0, KEPT_LOGS)));
    } catch (err) {
      // Không chặn việc lưu trận: bàn thắng, kiến tạo đã nằm trong trận, chỉ thiếu diễn biến chi tiết cho AI.
      console.warn('[LiveMatch] Không giữ được nhật ký sự kiện trên máy:', err);
    }
  },

  getLiveEventLog(matchId) {
    return this.readLiveEventLogs().find(log => log.matchId === matchId)?.events || null;
  },

  /** Diễn biến cho AI đọc; người dùng viết thêm nhận xét ở cuối. */
  buildLiveNarration(match, events) {
    const teamName = window.stateManager?.data?.teamInfo?.name || 'FC TNT';
    const result = { WIN: 'Thắng', LOSS: 'Thua' }[match.result] || 'Hòa';
    const lines = [...events]
      .reverse() // Danh sách ngoài sân xếp mới nhất lên đầu
      .sort((a, b) => (a.minute || 0) - (b.minute || 0))
      .map(event => {
        const isGoal = event.type === 'GOAL' || event.type === 'WONDERGOAL';
        const assist = event.assistPlayerName
          ? ` (Người kiến tạo: ${event.assistPlayerName})`
          : (isGoal ? ' (Không có kiến tạo)' : '');
        return `- Phút ${event.minute || 1}': [${event.typeLabel || event.type}] ${event.playerName || 'Đội bóng'}${assist}${event.note ? ` - ${event.note}` : ''}`;
      });

    return [
      `Trận đấu giữa ${teamName} và ${match.opponent} (${result} ${match.homeScore} - ${match.awayScore}).`,
      '',
      'DIỄN BIẾN GHI TRỰC TIẾP TRÊN SÂN:',
      ...lines,
      '',
      window.TNTMatchRating.EXTRA_COMMENT_MARKER,
      ''
    ].join('\n');
  },

  async finishAndGenerateAiRatings() {
    if (this.livePitchState.events.length === 0
      && !await window.TNT.ui.confirm('Chưa có sự kiện nào được ghi nhận trực tiếp trên sân. Bạn vẫn muốn AI chấm điểm dựa trên kết quả tỉ số chứ?')) {
      return;
    }

    // Chờ MongoDB xác nhận lưu trận trước khi chuyển sang AI.
    const savedMatch = await this.saveAndPublishLiveMatch(false);
    if (!savedMatch) return; // Lý do đã được báo khi lưu

    this.closeLiveCompanionModal(false);
    this.openAiRatingModal(savedMatch.id);
    window.showToast('🤖 AI đang phân tích toàn bộ diễn biến sân cỏ và tự động chấm điểm...', 'info');
    await this.executeAiRating();
  }
});
