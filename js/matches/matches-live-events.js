/**
 * Matches Module - Live Pitch Events, Quick Touch Matrix & Timeline
 * Quản lý bộ chọn cầu thủ sự kiện nhanh, ghi nhận diễn biến và dòng thời gian trực tiếp
 */
window.matchesModule = window.matchesModule || {};

Object.assign(window.matchesModule, {
  // =========================================================================
  // QUICK TOUCH ACTION MATRIX & PLAYER PICKER
  // =========================================================================
  openLivePlayerPicker(actionType) {
    this.livePitchState.currentAction = actionType;
    this.livePitchState.pendingGoalPlayerId = null;

    const overlay = document.getElementById('live-player-picker-overlay');
    const tagEl = document.getElementById('live-picker-action-tag');
    const titleEl = document.getElementById('live-picker-title');
    const assistBox = document.getElementById('live-assist-prompt-box');

    if (assistBox) assistBox.style.display = 'none';

    const actionConfig = {
      GOAL: { tag: '⚽ BÀN THẮNG (+1)', title: 'Ai là người ghi bàn?', color: '#ef4444' },
      OWN_GOAL: { tag: '🤦‍♂️ PHẢN LƯỚI NHÀ (OG)', title: 'Ai phản lưới nhà (+1 cho đội bạn)?', color: '#f87171' },
      ASSIST: { tag: '👟 KIẾN TẠO (+1)', title: 'Ai là người kiến tạo?', color: '#06b6d4' },
      SAVE: { tag: '🧤 CỨU THUA', title: 'Ai cứu thua?', color: '#f59e0b' },
      GK_BLUNDER: { tag: '🧤❌ SAI LẦM THỦ MÔN', title: 'Thủ môn nào bắt bóng lỗi?', color: '#fb7185' },
      WONDERGOAL: { tag: '🌟 SIÊU PHẨM / SOLO', title: 'Ai ghi siêu phẩm?', color: '#fbbf24' },
      LONG_SHOT: { tag: '🚀 SÚT XA', title: 'Ai sút xa?', color: '#f97316' },
      WOODWORK: { tag: '🪵 SÚT XÀ / CỘT DỌC', title: 'Ai sút trúng xà hoặc cột?', color: '#d97706' },
      MISS: { tag: '💨 BỎ LỠ', title: 'Ai bỏ lỡ cơ hội?', color: '#94a3b8' },
      KEYPASS: { tag: '🎯 CHỌC KHE', title: 'Ai chọc khe?', color: '#38bdf8' },
      PRESSING_ESCAPE: { tag: '🌪️ THOÁT PRESSING', title: 'Ai thoát pressing?', color: '#a78bfa' },
      INTERCEPT: { tag: '🧲 ĐÁNH CHẶN TRỤC GIỮA', title: 'Ai đánh chặn?', color: '#2dd4bf' },
      DEFENSE: { tag: '🧱 BỌC LÓT / CẮT BÓNG', title: 'Ai bọc lót, cắt bóng?', color: '#10b981' },
      TACKLE: { tag: '💥 TRANH CHẤP / XOẠC', title: 'Ai tranh chấp, xoạc được bóng?', color: '#eab308' },
      TACTICAL_FOUL: { tag: '🛑 PHẠM LỖI CHIẾN THUẬT', title: 'Ai phạm lỗi chiến thuật?', color: '#fb923c' },
      WON_FOUL: { tag: '🤕 KIẾM ĐÁ PHẠT / PEN', title: 'Ai kiếm được đá phạt?', color: '#34d399' },
      TURNOVER: { tag: '⚠️ MẤT BÓNG NGUY HIỂM', title: 'Ai để mất bóng?', color: '#f43f5e' },
      FUNNY: { tag: '😂 PHA TẤU HÀI', title: 'Ai có pha tấu hài?', color: '#c084fc' }
    };

    const cfg = actionConfig[actionType] || { tag: '⚡ SỰ KIỆN', title: 'Chọn cầu thủ liên quan:', color: '#fff' };
    if (tagEl) {
      tagEl.innerText = cfg.tag;
      tagEl.style.color = `color-mix(in srgb, ${cfg.color} var(--event-color-strength), black)`;
    }
    if (titleEl) titleEl.innerText = cfg.title;

    this.renderLivePickerGrid();
    if (overlay) overlay.style.display = 'flex';
  },

  /** Danh sách chọn: người đã điểm danh, hoặc cả đội nếu chưa điểm danh ai. */
  renderLivePickerGrid(excludedId = null) {
    const grid = document.getElementById('live-picker-player-grid');
    if (!grid) return;
    const allPlayers = window.stateManager.getPlayers();
    const present = allPlayers.filter(p => (this.livePitchState.registeredPlayerIds || []).includes(p.id));
    grid.innerHTML = (present.length > 0 ? present : allPlayers).filter(p => p.id !== excludedId).map(p => {
      const displayName = window.escapeHtml(this.getPlayerShortName(p));
      return `
        <div class="live-picker-card" role="button" tabindex="0" onclick="window.matchesModule.selectPlayerForLiveAction('${window.escapeHtml(p.id)}')">
          <img class="live-picker-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(p))}" alt="${displayName}">
          <div style="overflow: hidden;">
            <div class="live-picker-name">${displayName}</div>
            <div class="live-picker-sub">#${Number(p.number) || 0} • ${window.escapeHtml(p.position)}</div>
          </div>
        </div>
      `;
    }).join('');
  },

  closeLivePlayerPicker() {
    const overlay = document.getElementById('live-player-picker-overlay');
    if (overlay) overlay.style.display = 'none';
    this.livePitchState.currentAction = null;
    this.livePitchState.pendingGoalPlayerId = null;
  },

  selectPlayerForLiveAction(playerId) {
    const p = window.stateManager.getPlayerById(playerId);
    if (!p) return;
    const pShort = this.getPlayerShortName(p);

    if (this.livePitchState.currentAction === 'GOAL') {
      if (!this.livePitchState.pendingGoalPlayerId) {
        // Bước 1: Đã chọn người ghi bàn -> chuyển sang chọn người kiến tạo
        this.livePitchState.pendingGoalPlayerId = playerId;
        const tagEl = document.getElementById('live-picker-action-tag');
        const titleEl = document.getElementById('live-picker-title');
        const assistBox = document.getElementById('live-assist-prompt-box');

        if (tagEl) {
          tagEl.innerText = `BÀN THẮNG: ${pShort}`;
          tagEl.style.color = 'var(--text-red)';
        }
        if (titleEl) titleEl.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> Ai là người kiến tạo?';
        if (assistBox) assistBox.style.display = 'block';

        this.renderLivePickerGrid(playerId); // Người ghi bàn không tự kiến tạo cho mình
        return;
      } else {
        // Bước 2: Đã chọn người kiến tạo
        const scorer = window.stateManager.getPlayerById(this.livePitchState.pendingGoalPlayerId);
        const scorerShort = this.getPlayerShortName(scorer);
        this.recordLiveEvent('GOAL', scorer.id, p.id, `${scorerShort} ghi bàn (Người kiến tạo: ${pShort})`);
        this.adjustLiveScore('home', 1);
        window.showToast(`+1 bàn cho ${scorerShort} (kiến tạo: ${pShort})`);
        this.closeLivePlayerPicker();
        return;
      }
    }

    // Các sự kiện khác
    const action = this.livePitchState.currentAction;
    if (action === 'WONDERGOAL') {
      this.recordLiveEvent('WONDERGOAL', p.id, null, `${pShort} ghi siêu phẩm`);
      this.adjustLiveScore('home', 1);
      window.showToast(`+1 siêu phẩm cho ${pShort}`);
    } else if (action === 'OWN_GOAL') {
      this.recordLiveEvent('OWN_GOAL', p.id, null, `${pShort} phản lưới nhà`);
      this.adjustLiveScore('away', 1);
      window.showToast(`${pShort} phản lưới nhà, +1 bàn cho đối thủ`, 'warning');
    } else if (action === 'ASSIST') {
      this.recordLiveEvent('ASSIST', p.id, null, `${pShort} kiến tạo`);
      window.showToast(`+1 kiến tạo cho ${pShort}`);
    } else if (action === 'SAVE') {
      this.recordLiveEvent('SAVE', p.id, null, `${pShort} cứu thua`);
      window.showToast(`Đã ghi cứu thua: ${pShort}`);
    } else if (action === 'GK_BLUNDER') {
      this.recordLiveEvent('GK_BLUNDER', p.id, null, `${pShort} bắt bóng lỗi`);
      window.showToast(`Đã ghi lỗi thủ môn: ${pShort}`, 'warning');
    } else if (action === 'LONG_SHOT') {
      this.recordLiveEvent('LONG_SHOT', p.id, null, `${pShort} sút xa`);
      window.showToast(`Đã ghi sút xa: ${pShort}`);
    } else if (action === 'WOODWORK') {
      this.recordLiveEvent('WOODWORK', p.id, null, `${pShort} sút trúng xà/cột`);
      window.showToast(`Đã ghi sút trúng xà/cột: ${pShort}`);
    } else if (action === 'MISS') {
      this.recordLiveEvent('MISS', p.id, null, `${pShort} bỏ lỡ cơ hội`);
      window.showToast(`Đã ghi bỏ lỡ: ${pShort}`);
    } else if (action === 'KEYPASS') {
      this.recordLiveEvent('KEYPASS', p.id, null, `${pShort} chọc khe`);
      window.showToast(`Đã ghi chọc khe: ${pShort}`);
    } else if (action === 'PRESSING_ESCAPE') {
      this.recordLiveEvent('PRESSING_ESCAPE', p.id, null, `${pShort} thoát pressing`);
      window.showToast(`Đã ghi thoát pressing: ${pShort}`);
    } else if (action === 'INTERCEPT') {
      this.recordLiveEvent('INTERCEPT', p.id, null, `${pShort} đánh chặn`);
      window.showToast(`Đã ghi đánh chặn: ${pShort}`);
    } else if (action === 'DEFENSE') {
      this.recordLiveEvent('DEFENSE', p.id, null, `${pShort} bọc lót, cắt bóng`);
      window.showToast(`Đã ghi bọc lót, cắt bóng: ${pShort}`);
    } else if (action === 'TACKLE') {
      this.recordLiveEvent('TACKLE', p.id, null, `${pShort} tranh chấp được bóng`);
      window.showToast(`Đã ghi tranh chấp: ${pShort}`);
    } else if (action === 'TACTICAL_FOUL') {
      this.recordLiveEvent('TACTICAL_FOUL', p.id, null, `${pShort} phạm lỗi chiến thuật`);
      window.showToast(`Đã ghi phạm lỗi chiến thuật: ${pShort}`);
    } else if (action === 'WON_FOUL') {
      this.recordLiveEvent('WON_FOUL', p.id, null, `${pShort} kiếm được đá phạt`);
      window.showToast(`Đã ghi kiếm đá phạt: ${pShort}`);
    } else if (action === 'TURNOVER') {
      this.recordLiveEvent('TURNOVER', p.id, null, `${pShort} để mất bóng nguy hiểm`);
      window.showToast(`Đã ghi mất bóng: ${pShort}`, 'warning');
    } else if (action === 'FUNNY') {
      this.recordLiveEvent('FUNNY', p.id, null, `${pShort} có pha tấu hài`);
      window.showToast(`Đã ghi pha tấu hài: ${pShort}`);
    }

    this.closeLivePlayerPicker();
  },

  skipAssistSelection() {
    if (this.livePitchState.pendingGoalPlayerId) {
      const scorer = window.stateManager.getPlayerById(this.livePitchState.pendingGoalPlayerId);
      if (scorer) {
        const scorerShort = this.getPlayerShortName(scorer);
        this.recordLiveEvent('GOAL', scorer.id, null, `${scorerShort} ghi bàn, không có kiến tạo`);
        this.adjustLiveScore('home', 1);
        window.showToast(`+1 bàn cho ${scorerShort} (không có kiến tạo)`);
      }
    }
    this.closeLivePlayerPicker();
  },

  recordLiveEvent(type, playerId, assistId = null, extraNote = '') {
    const minute = this.getCurrentMatchMinute();
    const p = playerId ? window.stateManager.getPlayerById(playerId) : null;
    const assistP = assistId ? window.stateManager.getPlayerById(assistId) : null;

    const typeConfig = {
      GOAL: { label: '⚽ Bàn Thắng', badgeColor: '#ef4444' },
      OWN_GOAL: { label: '🤦‍♂️ Phản Lưới', badgeColor: '#f87171' },
      ASSIST: { label: '👟 Kiến Tạo', badgeColor: '#06b6d4' },
      SAVE: { label: '🧤 Cứu Thua', badgeColor: '#f59e0b' },
      GK_BLUNDER: { label: '🧤❌ Lỗi Thủ Môn', badgeColor: '#fb7185' },
      WONDERGOAL: { label: '🌟 Siêu Phẩm', badgeColor: '#fbbf24' },
      LONG_SHOT: { label: '🚀 Sút Xa', badgeColor: '#f97316' },
      WOODWORK: { label: '🪵 Xà/Cột', badgeColor: '#d97706' },
      MISS: { label: '💨 Bỏ Lỡ', badgeColor: '#94a3b8' },
      KEYPASS: { label: '🎯 Chọc Khe', badgeColor: '#38bdf8' },
      PRESSING_ESCAPE: { label: '🌪️ Thoát Press', badgeColor: '#a78bfa' },
      INTERCEPT: { label: '🧲 Đánh Chặn', badgeColor: '#2dd4bf' },
      DEFENSE: { label: '🧱 Bọc Lót', badgeColor: '#10b981' },
      TACKLE: { label: '💥 Tranh Chấp', badgeColor: '#eab308' },
      TACTICAL_FOUL: { label: '🛑 Phạm Lỗi', badgeColor: '#fb923c' },
      WON_FOUL: { label: '🤕 Kiếm Phạt', badgeColor: '#34d399' },
      TURNOVER: { label: '⚠️ Mất Bóng', badgeColor: '#f43f5e' },
      FUNNY: { label: '😂 Tấu Hài', badgeColor: '#c084fc' },
      NOTE: { label: '📝 Ghi Chú', badgeColor: '#64748b' }
    };

    const cfg = typeConfig[type] || { label: '⚡ Sự kiện', badgeColor: '#fff' };

    const newEvent = {
      id: 'evt_' + Date.now() + Math.random(),
      minute,
      type,
      typeLabel: cfg.label,
      badgeColor: cfg.badgeColor,
      playerId: p ? p.id : null,
      playerName: p ? this.getPlayerShortName(p) : null,
      playerAvatar: p ? window.TNTGuestJersey.avatarOf(p) : null,
      assistPlayerId: assistP ? assistP.id : null,
      assistPlayerName: assistP ? this.getPlayerShortName(assistP) : null,
      note: extraNote,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    this.livePitchState.events.unshift(newEvent);
    this.renderLiveTimeline();
    this.saveLiveDraft();
  },

  renderLiveTimeline() {
    const list = document.getElementById('live-timeline-events-list');
    const countEl = document.getElementById('live-event-count');
    if (countEl) countEl.innerText = this.livePitchState.events.length;
    if (!list) return;

    if (this.livePitchState.events.length === 0) {
      list.innerHTML = `
        <div class="live-empty-timeline" id="live-empty-timeline">
          <svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Chưa có sự kiện nào. Bấm nút sự kiện bên trên hoặc chạm mic để nói.
        </div>
      `;
      return;
    }

    list.innerHTML = this.livePitchState.events.map((evt, idx) => `
      <div class="live-event-card">
        <span class="live-event-minute">${evt.minute}'</span>
        <div class="live-event-body">
          <span class="live-event-badge" style="background: ${evt.badgeColor}22; color: color-mix(in srgb, ${evt.badgeColor} var(--event-color-strength), black); border: 1px solid ${evt.badgeColor}44;">
            ${window.escapeHtml(evt.typeLabel)}
          </span>
          ${evt.playerAvatar ? `<img src="${window.escapeHtml(evt.playerAvatar)}" style="width: 22px; height: 22px; border-radius: 50%; object-fit: cover;">` : ''}
          <span style="font-weight: 700; color: var(--text-strong);">${window.escapeHtml(evt.playerName || '')}</span>
          ${evt.assistPlayerName ? `<span style="font-size: max(0.76rem, var(--text-min)); color: var(--accent-cyan);">(<svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> ${window.escapeHtml(evt.assistPlayerName)})</span>` : ''}
          ${evt.note && evt.note !== `${evt.playerName} ghi bàn` ? `<span style="font-size: max(0.78rem, var(--text-min)); color: var(--text-muted); font-style: italic;">• ${window.escapeHtml(evt.note)}</span>` : ''}
        </div>
        <button type="button" class="live-event-del-btn" onclick="window.matchesModule.deleteLiveEvent(${idx})" title="Xóa sự kiện">&times;</button>
      </div>
    `).join('');
  },

  async deleteLiveEvent(index) {
    const evt = this.livePitchState.events[index];
    if (!evt) return;

    if (evt.type === 'GOAL' || evt.type === 'WONDERGOAL') {
      if (await window.TNT.ui.confirm(`Sự kiện này là bàn thắng của ${evt.playerName || 'cầu thủ'}. Bạn có muốn giảm 1 bàn của đội nhà trên bảng tỉ số không?`)) {
        this.adjustLiveScore('home', -1);
      }
    } else if (evt.type === 'OWN_GOAL') {
      if (await window.TNT.ui.confirm(`Sự kiện này là bàn phản lưới của ${evt.playerName || 'cầu thủ'}. Bạn có muốn giảm 1 bàn của đối thủ trên bảng tỉ số không?`)) {
        this.adjustLiveScore('away', -1);
      }
    }

    // Trong lúc hộp thoại mở có thể đã thêm sự kiện mới: tìm lại vị trí theo chính sự kiện đó
    const currentIndex = this.livePitchState.events.indexOf(evt);
    if (currentIndex < 0) return;
    this.livePitchState.events.splice(currentIndex, 1);
    this.renderLiveTimeline();
    this.saveLiveDraft();
  },

  addCustomNotePrompt() {
    const note = prompt('Nhập diễn biến / ghi chú trực tiếp trên sân:', '');
    if (note && note.trim()) {
      this.recordLiveEvent('NOTE', null, null, note.trim());
      window.showToast('Đã lưu ghi chú diễn biến.');
    }
  }
});
