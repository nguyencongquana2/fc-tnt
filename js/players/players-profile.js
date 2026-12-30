/**
 * FC TNT - Players Profile Submodule (js/players/players-profile.js)
 * Quản lý Modal hồ sơ chi tiết (#player-profile-modal), xem lịch sử phong độ
 * và nén ảnh đại diện trước khi gửi lên
 */

(function (root) {
  'use strict';

  function showToast(msg, type = 'info') {
    if (root.TNT && root.TNT.ui && typeof root.TNT.ui.showToast === 'function') {
      root.TNT.ui.showToast(msg, type);
    } else if (typeof root.showToast === 'function') {
      root.showToast(msg, type);
    }
  }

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

  const PlayersProfileMixin = {
    quickUploadPlayerId: null,

    bindProfileEvents() {
      // Xử lý upload ảnh từ máy tính / điện thoại trong form thêm/sửa
      const avatarFileInput = document.getElementById('player-avatar-file-input');
      if (avatarFileInput) {
        avatarFileInput.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;

          if (file.size > 10 * 1024 * 1024) {
            showToast('Vui lòng chọn ảnh dung lượng dưới 10MB.', 'warning');
            avatarFileInput.value = '';
            return;
          }

          try {
            const base64 = await this.processImageUpload(file);
            const preview = document.getElementById('player-avatar-preview');
            const customInput = document.getElementById('player-avatar-custom');
            if (preview) preview.src = base64;
            if (customInput) customInput.value = base64;
            showToast('Đã tải ảnh avatar lên thành công.', 'success');
          } catch (err) {
            console.error('[Players] Lỗi nén file ảnh:', err);
            showToast('Lỗi khi đọc file ảnh.', 'error');
          }
        });
      }

      // Xử lý upload ảnh toàn cục (nhanh từ hồ sơ cầu thủ)
      const globalFileInput = document.getElementById('global-player-avatar-file');
      if (globalFileInput) {
        globalFileInput.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file || !this.quickUploadPlayerId) return;

          if (file.size > 10 * 1024 * 1024) {
            showToast('Vui lòng chọn ảnh dung lượng dưới 10MB.', 'warning');
            globalFileInput.value = '';
            return;
          }

          try {
            const base64 = await this.processImageUpload(file);
            const p = window.stateManager ? window.stateManager.getPlayerById(this.quickUploadPlayerId) : null;
            if (p) {
              await window.stateManager.updatePlayerAvatar(this.quickUploadPlayerId, base64);
              showToast(`Đã cập nhật ảnh đại diện cho ${p.name}.`, 'success');

              const profileModal = document.getElementById('player-profile-modal');
              if (profileModal && profileModal.classList.contains('active')) this.viewPlayerProfile(p.id);
              if (window.matchesModule.currentMatchId) window.matchesModule.renderDetailBody();
            }
          } catch (err) {
            console.error('[Players] Lỗi cập nhật avatar nhanh:', err);
            showToast(err.message || 'Lỗi khi tải ảnh.', 'error');
          } finally {
            this.quickUploadPlayerId = null;
            globalFileInput.value = '';
          }
        });
      }

      // Dán link ảnh hoặc đổi số áo thì ảnh xem trước đổi theo
      ['player-avatar-custom', 'player-number'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => this.refreshAvatarPreview());
      });
    },

    /** Ảnh xem trước trong form thêm/sửa: ảnh đã chọn, chưa có thì áo đấu mang số đang nhập. */
    refreshAvatarPreview() {
      const preview = document.getElementById('player-avatar-preview');
      if (!preview) return;
      preview.src = root.TNTGuestJersey.avatarOf({
        avatar: document.getElementById('player-avatar-custom')?.value,
        number: document.getElementById('player-number')?.value
      });
    },

    processImageUpload(file, maxWidth = 300, maxHeight = 300, quality = 0.88) {
      return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) {
          reject(new Error('File không phải là hình ảnh'));
          return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            // Giữ tỷ lệ và scale về tối đa 300x300
            if (width > height) {
              if (width > maxWidth) {
                height = Math.round((height * maxWidth) / width);
                width = maxWidth;
              }
            } else {
              if (height > maxHeight) {
                width = Math.round((width * maxHeight) / height);
                height = maxHeight;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.onerror = () => reject(new Error('Lỗi load ảnh'));
          img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('Lỗi đọc file'));
        reader.readAsDataURL(file);
      });
    },

    quickUploadAvatar(playerId, e = null) {
      if (e) e.stopPropagation();
      if (!window.stateManager || !window.stateManager.canEditPlayerAvatar(playerId)) {
        showToast('Bạn chỉ có thể đổi ảnh đại diện của chính mình hoặc cần quyền Quản trị viên.', 'warning');
        return;
      }
      this.quickUploadPlayerId = playerId;
      const fileInput = document.getElementById('global-player-avatar-file');
      if (fileInput) {
        fileInput.click();
      }
    },

    getRatingColor(rating) {
      if (!rating || rating === 0) return 'var(--text-muted)';
      if (rating >= 8.5) return 'var(--accent-emerald)'; // Green
      if (rating >= 7.5) return 'var(--accent-cyan)'; // Cyan
      if (rating >= 6.5) return 'var(--accent-gold)'; // Gold
      return 'var(--accent-ruby)'; // Red
    },

    viewPlayerProfile(id) {
      const player = window.stateManager ? window.stateManager.getPlayerById(id) : null;
      if (!player) return;

      const statsList = window.stateManager.getPlayerOverallStats ? window.stateManager.getPlayerOverallStats() : [];
      const stats = statsList.find(s => s.player.id === id) || {
        matchesPlayed: 0,
        avgRating: 0,
        totalGoals: 0,
        totalAssists: 0,
        motmCount: 0,
        matchHistory: []
      };

      const modal = document.getElementById('player-profile-modal');
      const content = document.getElementById('player-profile-content');
      if (!modal || !content) return;

      const isAdmin = window.stateManager.isAdmin;
      const canEditProfileAvatar = window.stateManager.canEditPlayerAvatar(player.id);

      const primaryDisplayName = escapeHtml((player.nickname && player.nickname.trim()) ? player.nickname.trim() : player.name);
      const secondaryRealName = escapeHtml((player.name && player.name.trim() && player.name.trim().toLowerCase() !== primaryDisplayName.toLowerCase()) ? player.name.trim() : '');
      const isGuestCheck = (root.TNTGuestJersey && typeof root.TNTGuestJersey.isGuestPlayer === 'function')
        ? root.TNTGuestJersey.isGuestPlayer
        : (p => Boolean(p && p.isGuest));
      const isGuest = isGuestCheck(player);

      content.innerHTML = `
        <div class="profile-head">
          ${canEditProfileAvatar ? `
            <div class="avatar-edit" onclick="window.playersModule.quickUploadAvatar('${player.id}')" title="Bấm để tải ảnh đại diện từ điện thoại/máy tính">
              <img src="${escapeHtml(root.TNTGuestJersey.avatarOf(player))}" alt="Ảnh của ${primaryDisplayName}" class="profile-avatar${isGuest ? ' is-guest' : ''}">
              <div class="profile-avatar-badge">
                <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg>
              </div>
            </div>
          ` : `
            <div class="relative">
              <img src="${escapeHtml(root.TNTGuestJersey.avatarOf(player))}" alt="Ảnh của ${primaryDisplayName}" class="profile-avatar${isGuest ? ' is-guest' : ''}">
            </div>
          `}
          <div>
            <div class="action-row-center">
              <h2 class="profile-name">${primaryDisplayName}</h2>
              <span class="pos-tag pos-${(player.position || 'FW').toLowerCase()}">${player.position}</span>
              ${canEditProfileAvatar ? `
                <button class="btn btn-secondary btn-sm btn-xs profile-edit-btn" onclick="window.playersModule.quickUploadAvatar('${player.id}')">
                  <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg> ${isAdmin ? 'Đổi Ảnh' : 'Đổi Ảnh Của Tôi'}
                </button>
              ` : ''}
              ${isAdmin ? `
                ${isGuest ? `
                  <button class="btn btn-secondary btn-sm btn-xs text-gold" onclick="window.playersModule.promotePlayer('${player.id}', event)" title="Thăng hạng lên thành viên chính thức">
                    <svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg> Thăng Hạng
                  </button>
                ` : `
                  <button class="btn btn-secondary btn-sm btn-xs text-gold" onclick="window.playersModule.openProvisionModal('${player.id}')">
                    <svg class="icon" aria-hidden="true"><use href="#i-key"/></svg> ${player.username ? 'Đổi Mật Khẩu TK' : 'Cấp Tài Khoản'}
                  </button>
                `}
                <button class="btn btn-secondary btn-sm btn-xs" onclick="window.playersModule.closeProfileModal(); window.playersModule.openPlayerModal('${player.id}')">
                  <svg class="icon" aria-hidden="true"><use href="#i-pencil"/></svg> Sửa Thông Tin
                </button>
                <button class="btn btn-danger btn-sm btn-xs" onclick="window.playersModule.closeProfileModal(); window.playersModule.deletePlayer('${player.id}')">
                  <svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg> Xóa Cầu Thủ
                </button>
              ` : ''}
            </div>
            <p class="profile-position">
              #${player.number} ${secondaryRealName ? `• Họ tên: "${secondaryRealName}"` : ''}
              ${isGuest 
                ? `<span class="text-gold fw-bold profile-tag profile-tag-guest"><svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> KHÁCH MỜI</span>` 
                : `<span class="text-emerald fw-bold profile-tag profile-tag-official"><svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg> THÀNH VIÊN CHÍNH THỨC</span>`
              }
            </p>
            ${isGuest ? `
              <div class="profile-guest">
                ${player.invitedBy ? `
                  <div class="text-gold profile-sponsor">
                    <span><svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg></span> <span>Người bảo lãnh: <strong>${escapeHtml(player.invitedBy)}</strong></span>
                  </div>
                ` : ''}
                <div class="profile-guest-note">
                  <span><svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg></span> <span><strong>Đặc điểm nhận diện:</strong> ${escapeHtml(player.note || 'Chưa có ghi chú đặc điểm (VD: Đeo kính, người cao...)')}</span>
                </div>
              </div>
            ` : `
              <p class="note-dim profile-contact">${escapeHtml(player.note || 'Chưa có ghi chú đặc biệt')}</p>
            `}
            ${player.bankAccountNumber ? `
              <div class="profile-bank">
                <svg class="icon" aria-hidden="true"><use href="#i-credit-card"/></svg> <strong>${escapeHtml(player.bankCode || 'NH')}:</strong> ${escapeHtml(player.bankAccountNumber)} ${player.bankAccountName ? `(${escapeHtml(player.bankAccountName)})` : ''}
              </div>
            ` : ''}
            ${(player.fundBalance !== undefined) ? `
              <div class="profile-fund">
                <span><svg class="icon" aria-hidden="true"><use href="#i-wallet"/></svg> Ví: <strong class="${player.fundBalance >= 0 ? 'text-emerald' : 'text-debt'}">${player.fundBalance >= 0 ? '+' : ''}${formatMoney(player.fundBalance)}</strong></span>
                <button class="btn btn-secondary btn-xs" onclick="window.TNT.funds.openHistoryModal('${player.id}')" title="Xem lịch sử biến động số dư"><svg class="icon" aria-hidden="true"><use href="#i-script"/></svg> Lịch sử</button>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="profile-stats">
          <div class="profile-stat">
            <div class="stat-caption">Điểm TB</div>
            <div class="profile-stat-value" style="color: ${this.getRatingColor(stats.avgRating)}">${stats.avgRating || '--'}</div>
          </div>
          <div class="profile-stat">
            <div class="stat-caption">Số Trận</div>
            <div class="text-strong profile-stat-value">${stats.matchesPlayed}</div>
          </div>
          <div class="profile-stat">
            <div class="stat-caption">Bàn Thắng</div>
            <div class="text-ruby profile-stat-value">${stats.totalGoals}</div>
          </div>
          <div class="profile-stat">
            <div class="stat-caption">Kiến Tạo</div>
            <div class="text-cyan profile-stat-value">${stats.totalAssists}</div>
          </div>
          <div class="profile-stat">
            <div class="stat-caption">Cầu thủ hay nhất</div>
            <div class="text-gold profile-stat-value">${stats.motmCount} <svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg></div>
          </div>
        </div>

        <h3 class="profile-history-title">Lịch Sử Chấm Điểm Từng Trận</h3>
        <div class="profile-history" id="profile-match-history"></div>
      `;

      root.TNT.pager.reset('profile-history');
      this.renderMatchHistory(stats.matchHistory || []);
      modal.classList.add('active');
    },

    renderMatchHistory(history) {
      const list = document.getElementById('profile-match-history');
      const view = root.TNT.pager.slice('profile-history', history, { size: 5 });
      root.TNT.pager.show(list, view, { noun: 'trận', onChange: () => this.renderMatchHistory(history) });
      if (history.length === 0) {
        list.innerHTML = '<p class="profile-empty">Cầu thủ này chưa tham gia trận đấu nào.</p>';
        return;
      }
      list.innerHTML = view.items.map(mh => `
        <div class="profile-match">
          <div>
            <div class="fw-bold text-strong">vs ${escapeHtml(mh.opponent)} <span class="profile-match-score">(${mh.score})</span></div>
            <div class="caption-dim">${escapeHtml(window.formatDay(mh.date))} • ${escapeHtml(mh.note || 'Thi đấu tròn vai')}</div>
          </div>
          <div class="profile-match-side">
            <div class="fs-md">
              ${mh.goals > 0 ? `<span class="fw-bold text-ruby"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> ${mh.goals}</span> ` : ''}
              ${mh.assists > 0 ? `<span class="fw-bold text-cyan"><svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> ${mh.assists}</span>` : ''}
            </div>
            <div class="profile-match-rating" style="color: ${this.getRatingColor(mh.rating)}">
              ${mh.rating}/10
            </div>
          </div>
        </div>
      `).join('');
    },

    closeProfileModal() {
      const modal = document.getElementById('player-profile-modal');
      if (modal) modal.classList.remove('active');
    }
  };

  root.TNTPlayersMixins = root.TNTPlayersMixins || {};
  root.TNTPlayersMixins.profile = PlayersProfileMixin;

})(typeof window !== 'undefined' ? window : this);
