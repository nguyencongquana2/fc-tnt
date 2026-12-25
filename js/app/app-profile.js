/**
 * FC TNT - Player Profile Hub Submodule (js/app/app-profile.js)
 * Quản lý Modal hồ sơ cá nhân, cập nhật avatar, thông số thống kê & liên kết ví số dư quỹ
 */

(function (root) {
  'use strict';

  function formatMoney(amount) {
    if (root.TNT && root.TNT.utils && typeof root.TNT.utils.formatMoney === 'function') {
      return root.TNT.utils.formatMoney(amount);
    }
    if (typeof root.formatMoney === 'function') {
      return root.formatMoney(amount);
    }
    const num = Number(amount) || 0;
    return num.toLocaleString('vi-VN') + 'đ';
  }

  const AppProfileMixin = {
    bindProfileEvents() {
      // Avatar upload trong My Profile
      const myProfileAvatarFile = document.getElementById('my-profile-avatar-file');
      if (myProfileAvatarFile) {
        myProfileAvatarFile.addEventListener('change', async (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;

          if (file.size > 10 * 1024 * 1024) {
            window.showToast('Vui lòng chọn ảnh dung lượng dưới 10MB!', 'warning');
            myProfileAvatarFile.value = '';
            return;
          }

          try {
            let base64 = '';
            if (window.playersModule && typeof window.playersModule.processImageUpload === 'function') {
              base64 = await window.playersModule.processImageUpload(file);
            } else {
              base64 = await new Promise((resolve, reject) => {
                const r = new FileReader();
                r.onload = ev => resolve(ev.target.result);
                r.onerror = reject;
                r.readAsDataURL(file);
              });
            }
            const prev = document.getElementById('my-profile-avatar-preview');
            const inp = document.getElementById('my-profile-avatar-input');
            if (prev) prev.src = base64;
            if (inp) inp.value = base64;
            window.showToast('📸 Đã nạp ảnh đại diện mới! Hãy bấm "Lưu Hồ Sơ" để hoàn tất.');
          } catch (err) {
            console.warn('[Profile] Avatar upload failed:', err.message);
            window.showToast('Lỗi khi đọc file ảnh!', 'error');
          }
        });
      }

      // My Profile Form Submit
      const myProfileForm = document.getElementById('my-profile-edit-form');
      if (myProfileForm) {
        myProfileForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const errorEl = document.getElementById('my-profile-error');
          if (errorEl) errorEl.innerText = '';

          const birthday = window.TNTBirthday.normalizeBirthday(document.getElementById('my-profile-birthday')?.value);
          if (birthday === null) {
            if (errorEl) errorEl.innerText = 'Ngày sinh không hợp lệ! Nhập theo dạng ngày/tháng, ví dụ 25/12.';
            return;
          }

          const updates = {
            birthday,
            nickname: document.getElementById('my-profile-nickname')?.value || '',
            number: parseInt(document.getElementById('my-profile-number')?.value) || 0,
            position: document.getElementById('my-profile-position')?.value || 'FW',
            preferredFoot: document.getElementById('my-profile-foot')?.value || 'R',
            height: parseInt(document.getElementById('my-profile-height')?.value) || 0,
            weight: parseInt(document.getElementById('my-profile-weight')?.value) || 0,
            phone: document.getElementById('my-profile-phone')?.value || '',
            bio: document.getElementById('my-profile-bio')?.value || '',
            bankCode: document.getElementById('my-profile-bank-code')?.value || '',
            bankAccountNumber: document.getElementById('my-profile-bank-acc-num')?.value || '',
            bankAccountName: document.getElementById('my-profile-bank-acc-name')?.value || ''
          };

          const avatarInput = document.getElementById('my-profile-avatar-input');
          if (avatarInput && avatarInput.value) {
            updates.avatar = avatarInput.value;
          }

          const saveBtn = document.getElementById('my-profile-save-btn');
          if (saveBtn) {
            saveBtn.disabled = true;
            saveBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang lưu...';
          }

          const res = await window.stateManager.updatePlayerProfile(updates);

          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-device-floppy"/></svg> Lưu Hồ Sơ';
          }

          if (res.success) {
            window.showToast('✅ Đã lưu cập nhật thông tin cá nhân!');
            this.closeMyProfileModal();
            this.updateAuthUI();
            if (window.playersModule) window.playersModule.renderPlayers();
          } else {
            if (errorEl) errorEl.innerText = res.error || 'Cập nhật thất bại!';
          }
        });
      }
    },

    /** Tổng quan: số dư quỹ và điểm trận gần nhất của cầu thủ đang đăng nhập (ẩn với các vai trò khác). */
    renderMySummary() {
      const box = document.getElementById('dash-my-summary');
      if (!box) return;
      const state = window.stateManager;
      const me = state.isPlayerLoggedIn() ? { ...state.currentPlayer, ...state.getPlayerById(state.currentPlayer.id) } : null;
      if (!me) {
        box.innerHTML = '';
        return;
      }

      const esc = window.escapeHtml;
      const balance = Number(me.fundBalance) || 0;
      const fund = window.fundStatus(balance);
      const statOf = match => (match.playerStats || []).find(stat => stat.playerId === me.id);
      const match = state.getMatches().find(statOf);
      const rating = match ? Number(statOf(match).rating) || 0 : 0;
      const outcome = match && (match.homeScore > match.awayScore ? 'Thắng' : match.homeScore === match.awayScore ? 'Hòa' : 'Thua');

      box.innerHTML = `
        <div class="my-summary">
          <button type="button" class="my-summary-item my-summary-me" onclick="window.appModule.openMyProfileModal()" title="Xem và sửa hồ sơ của bạn">
            <img src="${esc(me.avatar)}" alt="">
            <span class="my-summary-text"><small>Chào bạn</small><strong>${esc(me.nickname || me.name)}</strong></span>
          </button>
          <button type="button" class="my-summary-item" onclick="window.TNT.funds.openHistoryModal('${esc(me.id)}')" title="Xem lịch sử nạp và trừ quỹ của bạn">
            <span class="my-summary-text"><small>Số dư quỹ của bạn</small><strong class="${balance < 0 ? 'is-debt' : 'is-ok'}">${balance > 0 ? '+' : ''}${formatMoney(balance)}</strong></span>
            <span class="fund-status-badge ${fund.badgeClass}"><svg class="icon icon-fill ${fund.tone}" aria-hidden="true"><use href="#i-point-f"/></svg> ${fund.label}</span>
          </button>
          ${match ? `
          <button type="button" class="my-summary-item" onclick="window.matchesModule.openMatchDetailModal('${esc(match.id)}')" title="Xem chi tiết trận này">
            <span class="my-summary-text"><small>Trận gần nhất bạn đá • ${esc(window.formatDay(match.date))}</small><strong>${outcome} ${Number(match.homeScore) || 0}-${Number(match.awayScore) || 0} vs ${esc(match.opponent)}</strong></span>
            ${rating > 0
              ? `<span class="sofa-rating-box ${window.matchesModule.getRatingClass(rating)}" title="Điểm của bạn">${rating.toFixed(1)}</span>`
              : '<span class="my-summary-none">Chưa chấm điểm</span>'}
          </button>` : `
          <div class="my-summary-item"><span class="my-summary-text"><small>Trận gần nhất bạn đá</small><strong>Chưa có trận nào</strong></span></div>`}
        </div>
      `;
    },

    openMyProfileModal() {
      const player = window.stateManager ? window.stateManager.currentPlayer : null;
      if (!player) {
        this.openPlayerLoginModal();
        return;
      }

      const modal = document.getElementById('my-profile-modal');
      if (!modal) return;

      // Lấy thông số từ statsMap
      const statsList = window.stateManager && typeof window.stateManager.getPlayerOverallStats === 'function'
        ? window.stateManager.getPlayerOverallStats()
        : [];
      const stats = statsList.find(s => s.player.id === player.id) || {
        matchesPlayed: 0,
        avgRating: 0,
        totalGoals: 0,
        totalAssists: 0
      };

      // Header info
      const prev = document.getElementById('my-profile-avatar-preview');
      if (prev) prev.src = player.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
      const avatarInp = document.getElementById('my-profile-avatar-input');
      if (avatarInp) avatarInp.value = '';

      const nameEl = document.getElementById('my-profile-display-name');
      if (nameEl) nameEl.innerText = player.nickname || player.name;

      const roleBadge = document.getElementById('my-profile-role-badge');
      if (roleBadge) {
        roleBadge.className = 'pos-tag pos-' + (player.position || 'fw').toLowerCase();
        roleBadge.innerText = player.position || 'FW';
      }

      const userTag = document.getElementById('my-profile-username-tag');
      if (userTag) userTag.innerText = player.username ? ('@' + player.username) : '@chưa_cấp';

      const subTitle = document.getElementById('my-profile-sub-title');
      if (subTitle) subTitle.innerText = 'Họ tên: ' + player.name + ' • Áo số #' + (player.number !== undefined ? player.number : '-');

      // Stats
      const rEl = document.getElementById('my-profile-stat-rating');
      if (rEl) rEl.innerText = stats.matchesPlayed > 0 ? stats.avgRating : '--';
      const mEl = document.getElementById('my-profile-stat-matches');
      if (mEl) mEl.innerText = stats.matchesPlayed;
      const gEl = document.getElementById('my-profile-stat-goals');
      if (gEl) gEl.innerText = stats.totalGoals;
      const aEl = document.getElementById('my-profile-stat-assists');
      if (aEl) aEl.innerText = stats.totalAssists;

      // Fill form
      const nickInp = document.getElementById('my-profile-nickname');
      if (nickInp) nickInp.value = player.nickname || '';
      const numInp = document.getElementById('my-profile-number');
      if (numInp) numInp.value = player.number !== undefined ? player.number : '';
      const posInp = document.getElementById('my-profile-position');
      if (posInp) posInp.value = player.position || 'FW';
      const footInp = document.getElementById('my-profile-foot');
      if (footInp) footInp.value = player.preferredFoot || 'R';
      const hInp = document.getElementById('my-profile-height');
      if (hInp) hInp.value = player.height || '';
      const wInp = document.getElementById('my-profile-weight');
      if (wInp) wInp.value = player.weight || '';
      const pInp = document.getElementById('my-profile-phone');
      if (pInp) pInp.value = player.phone || '';
      const bioInp = document.getElementById('my-profile-bio');
      if (bioInp) bioInp.value = player.bio || '';
      const birthdayInp = document.getElementById('my-profile-birthday');
      if (birthdayInp) birthdayInp.value = window.TNTBirthday.formatBirthday(player.birthday);

      // Bank
      const bCode = document.getElementById('my-profile-bank-code');
      if (bCode) bCode.value = player.bankCode || '';
      const bNum = document.getElementById('my-profile-bank-acc-num');
      if (bNum) bNum.value = player.bankAccountNumber || '';
      const bName = document.getElementById('my-profile-bank-acc-name');
      if (bName) bName.value = player.bankAccountName || '';

      // Cập nhật số dư Ví Quỹ Thành Viên & Lịch Sử Giao Dịch
      const fundBalEl = document.getElementById('my-profile-fund-balance');
      const fundStatusEl = document.getElementById('my-profile-fund-status');
      const fundHistBtn = document.getElementById('my-profile-view-fund-history-btn');
      
      let curFundBal = Number(player.fundBalance) || 0;
      if (window.stateManager && window.stateManager.data && Array.isArray(window.stateManager.data.players)) {
        const liveP = window.stateManager.data.players.find(p => p.id === player.id);
        if (liveP && liveP.fundBalance !== undefined) {
          curFundBal = Number(liveP.fundBalance) || 0;
        }
      }

      if (fundBalEl) {
        const formatted = formatMoney(curFundBal);
        fundBalEl.innerText = (curFundBal >= 0 ? '+' : '') + formatted;
        fundBalEl.style.color = curFundBal >= 0 ? 'var(--accent-emerald)' : 'var(--text-red)';
      }

      if (fundStatusEl) {
        const status = window.fundStatus(curFundBal);
        fundStatusEl.className = `fund-status-badge ${status.badgeClass}`;
        fundStatusEl.innerHTML = `<svg class="icon icon-fill ${status.tone}" aria-hidden="true"><use href="#i-point-f"/></svg> ${status.label}`;
      }

      if (fundHistBtn) {
        fundHistBtn.onclick = () => {
          if (window.TNT && window.TNT.funds && typeof window.TNT.funds.openHistoryModal === 'function') {
            window.TNT.funds.openHistoryModal(player.id);
          }
        };
      }

      const err = document.getElementById('my-profile-error');
      if (err) err.innerText = '';

      modal.classList.add('active');
    },

    closeMyProfileModal() {
      const modal = document.getElementById('my-profile-modal');
      if (modal) modal.classList.remove('active');
    }
  };

  root.TNTAppMixins = root.TNTAppMixins || {};
  root.TNTAppMixins.profile = AppProfileMixin;

})(typeof window !== 'undefined' ? window : this);
