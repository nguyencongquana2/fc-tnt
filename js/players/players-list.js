/**
 * FC TNT - Players List Submodule (js/players/players-list.js)
 * Chuyên trách render danh sách thẻ cầu thủ chuẩn phong cách thẻ FIFA (#players-grid-container)
 * Hiển thị số áo, vị trí, số dư ví quỹ, thống kê trận/bàn/kiến tạo và phân quyền Admin/Thành viên
 */

(function (root) {
  'use strict';

  const escapeHtml = root.escapeHtml || (str => (str == null ? '' : String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')));

  function formatMoney(amount) {
    if (root.TNT && root.TNT.utils && typeof root.TNT.utils.formatMoney === 'function') {
      return root.TNT.utils.formatMoney(amount);
    }
    if (typeof root.formatMoney === 'function') {
      return root.formatMoney(amount);
    }
    return (Number(amount) || 0).toLocaleString('vi-VN') + 'đ';
  }

  const PlayersListMixin = {
    currentFilter: 'official', // 'official', 'guest', 'all'

    setPlayerFilter(filter) {
      this.currentFilter = filter || 'official';
      const pills = document.querySelectorAll('.players-filter-pill');
      pills.forEach(p => {
        p.classList.toggle('active', p.getAttribute('data-filter') === this.currentFilter);
      });
      this.renderPlayers();
    },

    renderPlayers() {
      const container = document.getElementById('players-grid-container');
      if (!container) return;

      const isAdmin = window.stateManager ? window.stateManager.isAdmin : false;
      const allPlayers = window.stateManager ? window.stateManager.getPlayers() : [];
      const statsList = (window.stateManager && typeof window.stateManager.getPlayerOverallStats === 'function') 
        ? window.stateManager.getPlayerOverallStats() 
        : [];
      const statsMap = {};
      statsList.forEach(s => {
        if (s && s.player) statsMap[s.player.id] = s;
      });

      // Kiểm tra khách mời qua SSOT helper
      const isGuestCheck = (p) => {
        if (root.TNTGuestJersey && typeof root.TNTGuestJersey.isGuestPlayer === 'function') {
          return root.TNTGuestJersey.isGuestPlayer(p);
        }
        return Boolean(p.isGuest);
      };

      // Đếm số lượng theo nhóm
      const officialCount = allPlayers.filter(p => !isGuestCheck(p)).length;
      const guestCount = allPlayers.filter(p => isGuestCheck(p)).length;
      const totalCount = allPlayers.length;

      const countOfficialEl = document.getElementById('count-official-players');
      const countGuestEl = document.getElementById('count-guest-players');
      const countAllEl = document.getElementById('count-all-players');
      if (countOfficialEl) countOfficialEl.textContent = officialCount;
      if (countGuestEl) countGuestEl.textContent = guestCount;
      if (countAllEl) countAllEl.textContent = totalCount;

      // Lọc danh sách hiển thị theo tab
      let players = allPlayers;
      if (this.currentFilter === 'official') {
        players = allPlayers.filter(p => !isGuestCheck(p));
      } else if (this.currentFilter === 'guest') {
        players = allPlayers.filter(p => isGuestCheck(p));
      }

      const view = root.TNT.pager.slice('players', players, { size: 12, filter: this.currentFilter });
      root.TNT.pager.show(container, view, { noun: 'cầu thủ', onChange: () => this.renderPlayers() });

      if (players.length === 0) {
        const emptyMsg = this.currentFilter === 'guest'
          ? 'Chưa có cầu thủ khách mời nào. Bấm "+ Thêm Khách / Viện Binh" khi có bạn bè đi đá cùng.'
          : 'Chưa có cầu thủ nào trong danh sách.';
        container.innerHTML = `
          <div style="grid-column: 1/-1; text-align: center; padding: 3rem; background: var(--bg-card); border-radius: var(--radius-xl);">
            <div style="font-size: 3rem; margin-bottom: 1rem;">${this.currentFilter === 'guest' ? '<svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg>' : '<svg class="icon" aria-hidden="true"><use href="#i-run"/></svg>'}</div>
            <h3>${this.currentFilter === 'guest' ? 'Không có viện binh nào' : 'Chưa có cầu thủ nào trong đội'}</h3>
            <p style="color: var(--text-muted); margin-bottom: 1.5rem;">${emptyMsg}</p>
            ${isAdmin && this.currentFilter === 'guest' ? `
              <button class="btn btn-secondary" onclick="window.matchesModule ? window.matchesModule.openQuickAddGuestModal('players') : null" style="color: var(--accent-gold); border-color: rgba(245, 158, 11, 0.4);">
                <svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> + Thêm Khách / Viện Binh
              </button>
            ` : (isAdmin ? `
              <button class="btn btn-primary" onclick="window.playersModule.openPlayerModal()">+ Thêm Cầu Thủ Đầu Tiên</button>
            ` : '')}
          </div>
        `;
        return;
      }

      container.innerHTML = view.items.map(p => {
        const stats = statsMap[p.id] || { matchesPlayed: 0, avgRating: 0, totalGoals: 0, totalAssists: 0, motmCount: 0 };
        const canEditAvatar = window.stateManager ? window.stateManager.canEditPlayerAvatar(p.id) : false;
        const isGuest = isGuestCheck(p);
        const posClass = `pos-${(p.position || 'FW').toLowerCase()}`;
        const primaryDisplayName = escapeHtml((p.nickname && p.nickname.trim()) ? p.nickname.trim() : p.name);
        const secondaryRealName = escapeHtml((p.name && p.name.trim() && p.name.trim().toLowerCase() !== primaryDisplayName.toLowerCase()) ? p.name.trim() : '');
        
        const hasFund = !isGuest && (p.fundBalance !== undefined && p.fundBalance !== null);
        const bal = Number(p.fundBalance) || 0;
        const fundState = window.fundStatus(bal);
        const fundBadgeClass = { debt: 'fund-neg', low: 'fund-warn', empty: 'fund-empty', good: 'fund-pos' }[fundState.key];
        const fundIcon = bal < 0 ? '<svg class="icon" aria-hidden="true"><use href="#i-alert-triangle"/></svg>' : '<svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg>';
        // Ghi rõ là số dư quỹ: "Quỹ +120k", "Quỹ 0đ", "Quỹ -30k"
        const fundValText = bal === 0 ? 'Quỹ 0đ' : `Quỹ ${bal > 0 ? '+' : ''}${Math.round(bal / 1000)}k`;

        // Avatar fallback: Nếu là khách và có jerseyColor, dùng avatar áo đấu SVG
        let avatarSrc = p.avatar;
        if ((!avatarSrc || avatarSrc.includes('unsplash')) && isGuest && root.TNTGuestJersey) {
          avatarSrc = root.TNTGuestJersey.generateJerseyDataUri(p.jerseyColor || 'white', p.number || 'K', p.invitedBy);
        }
        if (!avatarSrc) avatarSrc = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
        
        return `
          <div class="player-fifa-card ${isGuest ? 'is-guest' : ''}" onclick="window.playersModule.viewPlayerProfile('${p.id}')">
            <div class="player-card-bg-number">${p.number || ''}</div>
            
            <div class="player-card-top">
              <div class="player-rating-badge" title="Điểm trung bình qua ${stats.matchesPlayed} trận">
                <span class="player-overall-num" style="color: ${this.getRatingColor(stats.avgRating)}">
                  ${stats.matchesPlayed > 0 ? stats.avgRating : '--'}
                </span>
                <span class="player-rating-caption">Điểm TB</span>
                <span class="pos-tag ${posClass}">${p.position || 'FW'}</span>
              </div>
              
              <div class="player-card-header-badge">
                ${isGuest ? `
                  <span class="player-guest-badge" title="Cầu thủ viện binh / khách mời đi đá cùng">
                    <svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> KHÁCH
                  </span>
                ` : (hasFund ? `
                  <span class="player-fund-pill ${fundBadgeClass}" title="Số dư ví quỹ: ${formatMoney(p.fundBalance)} (${fundState.label})">
                    <span class="fund-pill-icon">${fundIcon}</span>
                    <span class="fund-pill-val">${fundValText}</span>
                  </span>
                ` : '')}
              </div>

              ${canEditAvatar ? `
                <div style="position: relative; cursor: pointer;" onclick="window.playersModule.quickUploadAvatar('${p.id}', event)" title="Bấm để tải ảnh đại diện từ điện thoại/máy tính">
                  <img class="player-avatar-large" src="${escapeHtml(avatarSrc)}" alt="${primaryDisplayName}" onerror="this.src='https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'">
                  <div style="position: absolute; bottom: -2px; right: -2px; background: var(--accent-emerald); color: var(--on-accent); font-size: max(0.65rem, var(--text-min)); border-radius: 50%; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center; border: 2px solid #111; box-shadow: 0 2px 4px rgba(0,0,0,0.6);">
                    <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg>
                  </div>
                </div>
              ` : `
                <div style="position: relative;">
                  <img class="player-avatar-large" src="${escapeHtml(avatarSrc)}" alt="${primaryDisplayName}" onerror="this.src='https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'">
                </div>
              `}
            </div>

            <div class="player-jersey-section">
              <div class="player-jersey-name" title="${primaryDisplayName}" ${isAdmin ? 'role="button" tabindex="0"' : ''}>${primaryDisplayName}</div>
              ${secondaryRealName ? `<div class="player-card-realname-sub" title="Họ và tên: ${secondaryRealName}">${secondaryRealName}</div>` : ''}
              ${isGuest && p.invitedBy ? `<div class="player-guest-sponsor">Bảo lãnh: ${escapeHtml(p.invitedBy)}</div>` : ''}
              ${isGuest && p.note && !p.note.startsWith('Khách của') && p.note !== 'Khách mời' ? `
                <div style="font-size: max(0.68rem, var(--text-min)); color: var(--text-sky); max-width: 140px; margin: 3px auto 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600;" title="Nhận diện: ${escapeHtml(p.note)}">
                  <svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg> ${escapeHtml(p.note)}
                </div>
              ` : ''}
              <div class="player-jersey-number">${p.number !== undefined && p.number !== null ? p.number : '-'}</div>
            </div>

            <div class="player-mini-stats">
              <div class="mini-stat-item">
                <div class="mini-stat-label">Trận</div>
                <div class="mini-stat-val">${stats.matchesPlayed}</div>
              </div>
              <div class="mini-stat-item">
                <div class="mini-stat-label">Bàn</div>
                <div class="mini-stat-val" style="color: var(--accent-ruby);">${stats.totalGoals}</div>
              </div>
              <div class="mini-stat-item">
                <div class="mini-stat-label">Kiến tạo</div>
                <div class="mini-stat-val" style="color: var(--accent-cyan);">${stats.totalAssists}</div>
              </div>
            </div>

            ${isAdmin ? `
              <!-- Quản trị viên: nút Sửa luôn hiện, các thao tác khác gom vào menu "⋯" (js/menu.js) -->
              <div class="player-card-footer player-card-footer-admin" onclick="event.stopPropagation()">
                <button class="btn btn-secondary btn-sm player-footer-btn-edit" onclick="${isGuest ? `(window.matchesModule ? window.matchesModule.openEditGuestModal('${p.id}') : window.playersModule.openPlayerModal('${p.id}'))` : `window.playersModule.openPlayerModal('${p.id}')`}" title="${isGuest ? 'Chỉnh sửa thông tin khách mời' : 'Chỉnh sửa thông tin'}">
                  <svg class="icon" aria-hidden="true"><use href="#i-pencil"/></svg> <span class="btn-label">Sửa</span>
                </button>
                <div class="tnt-menu">
                  <button type="button" class="btn btn-secondary btn-sm tnt-menu-trigger" aria-haspopup="menu" aria-expanded="false" aria-label="Thao tác khác với ${primaryDisplayName}" title="Thao tác khác">
                    <svg class="icon" aria-hidden="true"><use href="#i-dots"/></svg>
                  </button>
                  <div class="tnt-menu-list" role="menu">
                    ${isGuest ? `
                      <button type="button" class="tnt-menu-item" role="menuitem" onclick="window.playersModule.promotePlayer('${p.id}', event)">
                        <svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg> Thăng hạng thành viên chính thức
                      </button>
                    ` : `
                      <button type="button" class="tnt-menu-item" role="menuitem" onclick="window.playersModule.quickUploadAvatar('${p.id}', event)">
                        <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg> Đổi ảnh đại diện
                      </button>
                      <button type="button" class="tnt-menu-item" role="menuitem" onclick="window.playersModule.openProvisionModal('${p.id}')">
                        <svg class="icon" aria-hidden="true"><use href="#i-key"/></svg> ${p.username ? 'Đổi mật khẩu / tài khoản' : 'Cấp tài khoản đăng nhập'}
                      </button>
                    `}
                    <div class="tnt-menu-divider"></div>
                    <button type="button" class="tnt-menu-item is-danger" role="menuitem" onclick="window.playersModule.deletePlayer('${p.id}')">
                      <svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg> Xóa cầu thủ…
                    </button>
                  </div>
                </div>
              </div>
            ` : (canEditAvatar ? `
              <div class="player-card-footer" onclick="event.stopPropagation()">
                <button class="btn btn-secondary btn-sm player-footer-btn-photo" onclick="window.playersModule.quickUploadAvatar('${p.id}', event)" title="Tải ảnh đại diện mới của bạn" style="color: var(--accent-emerald);">
                  <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg> <span class="btn-label">Đổi Ảnh</span>
                </button>
                <button class="btn btn-secondary btn-sm player-footer-btn-view" onclick="window.playersModule.viewPlayerProfile('${p.id}')">
                  <svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg> Chi Tiết
                </button>
              </div>
            ` : `
              <div class="player-card-footer" onclick="event.stopPropagation()">
                <button class="btn btn-secondary btn-sm player-footer-btn-view" style="width: 100%;" onclick="window.playersModule.viewPlayerProfile('${p.id}')">
                  <svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg> Xem Chi Tiết
                </button>
              </div>
            `)}
          </div>
        `;
      }).join('');
    },

    async promotePlayer(id, event) {
      if (event) event.stopPropagation();
      if (!window.stateManager || !window.stateManager.isAdmin) {
        if (typeof root.showToast === 'function') root.showToast('Chỉ Quản trị viên mới có quyền thăng hạng cầu thủ!', 'error');
        return;
      }
      const player = window.stateManager.getPlayerById(id);
      if (!player) return;

      const confirmMsg = `Xác nhận chuyển "${player.nickname || player.name}" thành Thành Viên Chính Thức của FC TNT?\n(Toàn bộ số trận, bàn thắng, kiến tạo trước đó sẽ được giữ nguyên!)`;
      if (!await window.TNT.ui.confirm(confirmMsg)) return;

      await root.TNT.ui.attempt(
        () => window.stateManager.promotePlayer(id, {}),
        `🎉 Chúc mừng ${player.name} đã trở thành Thành Viên Chính Thức của FC TNT!`
      );
    }
  };

  root.TNTPlayersMixins = root.TNTPlayersMixins || {};
  root.TNTPlayersMixins.list = PlayersListMixin;

})(typeof window !== 'undefined' ? window : this);
