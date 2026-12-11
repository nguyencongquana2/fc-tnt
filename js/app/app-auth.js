/**
 * FC TNT - Application Authentication & Role State Submodule (js/app/app-auth.js)
 * Quản lý sự kiện đăng nhập Admin PIN, Thủ Quỹ, Cầu Thủ, đổi mật khẩu & cập nhật thanh điều hướng
 */

(function (root) {
  'use strict';

  const AppAuthMixin = {
    bindAuth() {
      const loginBtn = document.getElementById('auth-login-btn');
      const playerLoginBtn = document.getElementById('auth-player-login-btn');
      const logoutBtn = document.getElementById('auth-logout-btn');
      const pinForm = document.getElementById('admin-pin-form');
      const togglePinBtn = document.getElementById('toggle-pin-visibility-btn');
      const pinInput = document.getElementById('admin-pin-input');

      // Nút Đăng Nhập mở Modal Đăng Nhập Hợp Nhất (Cầu thủ ở trên + Mã PIN ở dưới)
      if (loginBtn) {
        loginBtn.addEventListener('click', () => this.openPlayerLoginModal());
      }

      if (playerLoginBtn) {
        playerLoginBtn.addEventListener('click', () => this.openPlayerLoginModal());
      }

      // Nút Sổ Quỹ Đội chuyển sang Tab Sổ Quỹ Đội
      const fundsBtn = document.getElementById('btn-open-funds');
      if (fundsBtn) {
        fundsBtn.addEventListener('click', (e) => {
          e.preventDefault();
          this.switchTab('funds');
        });
      }

      this.bindFundViewerPinModal();

      // Xử lý mã PIN Quản trị & Quỹ Đội trong Modal Đăng Nhập Hợp Nhất
      const mgmtPinInput = document.getElementById('management-pin-input');
      const toggleMgmtPinBtn = document.getElementById('toggle-management-pin-btn');
      const submitMgmtPinBtn = document.getElementById('submit-management-pin-btn');
      const mgmtPinError = document.getElementById('management-pin-error');

      if (toggleMgmtPinBtn && mgmtPinInput) {
        toggleMgmtPinBtn.addEventListener('click', () => {
          if (mgmtPinInput.type === 'password') {
            mgmtPinInput.type = 'text';
            toggleMgmtPinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye-off"/></svg>';
          } else {
            mgmtPinInput.type = 'password';
            toggleMgmtPinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';
          }
        });
      }

      const handleMgmtPinSubmit = async () => {
        if (!mgmtPinInput) return;
        const pin = mgmtPinInput.value.trim();
        if (mgmtPinError) mgmtPinError.innerText = '';
        if (!pin) {
          if (mgmtPinError) mgmtPinError.innerText = 'Vui lòng nhập mã PIN!';
          mgmtPinInput.focus();
          return;
        }

        if (submitMgmtPinBtn) {
          submitMgmtPinBtn.disabled = true;
          submitMgmtPinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang kiểm tra...';
        }

        const res = await window.stateManager.loginManagementPin(pin);

        if (submitMgmtPinBtn) {
          submitMgmtPinBtn.disabled = false;
          submitMgmtPinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-lock-open"/></svg> Mở Khóa';
        }

        if (res.success) {
          this.closePlayerLoginModal();
          this.updateAuthUI();
          if (res.role === 'admin') {
            window.showToast('👑 Đăng nhập Quản trị viên thành công! Bạn có toàn quyền quản lý đội bóng.');
          } else if (res.role === 'treasurer') {
            window.showToast('💰 Đăng nhập Thủ Quỹ thành công! Đã mở quyền quản lý quỹ đội.');
            this.switchTab('funds');
          } else if (res.role === 'viewer') {
            window.showToast('👀 Đã mở sổ quỹ ở chế độ chỉ xem.');
            this.switchTab('funds');
          }
          if (window.matchesModule) window.matchesModule.renderMatches();
          if (window.playersModule) window.playersModule.renderPlayers();
        } else {
          if (mgmtPinError) mgmtPinError.innerText = res.error || 'Mã PIN không đúng!';
          mgmtPinInput.focus();
        }
      };

      if (submitMgmtPinBtn) {
        submitMgmtPinBtn.addEventListener('click', handleMgmtPinSubmit);
      }
      if (mgmtPinInput) {
        mgmtPinInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleMgmtPinSubmit();
          }
        });
      }

      // Logout Button (quản lý cả Admin, Thủ Quỹ, Cầu thủ lẫn Xem quỹ)
      if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
          if (window.stateManager.isAdmin) {
            window.stateManager.logoutAdmin();
            window.showToast('🚪 Đã đăng xuất quyền Quản trị viên.', 'info');
          } else if (window.stateManager.isTreasurer) {
            window.stateManager.logoutTreasurer();
            window.showToast('🚪 Đã đăng xuất quyền Thủ Quỹ.', 'info');
          } else if (window.stateManager.isPlayerLoggedIn()) {
            this.handlePlayerLogout();
          } else if (window.stateManager.isFundViewer) {
            window.stateManager.logoutFundViewer();
            window.showToast('🚪 Đã thoát chế độ xem quỹ.', 'info');
          }
          this.updateAuthUI();
          if (window.matchesModule) window.matchesModule.renderMatches();
          if (window.playersModule) window.playersModule.renderPlayers();
        });
      }

      // Toggle PIN visibility
      if (togglePinBtn && pinInput) {
        togglePinBtn.addEventListener('click', () => {
          if (pinInput.type === 'password') {
            pinInput.type = 'text';
            togglePinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye-off"/></svg>';
          } else {
            pinInput.type = 'password';
            togglePinBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';
          }
        });
      }

      // Admin PIN Form submit
      if (pinForm) {
        pinForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const pin = pinInput.value.trim();
          const errorEl = document.getElementById('admin-pin-error');
          if (errorEl) errorEl.innerText = '';

          if (!pin) {
            if (errorEl) errorEl.innerText = 'Vui lòng nhập mã PIN!';
            return;
          }

          const submitBtn = pinForm.querySelector('button[type="submit"]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang xác thực...';
          }

          const res = await window.stateManager.loginAdmin(pin);

          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-key"/></svg> Xác Nhận Mở Khóa';
          }

          if (res.success) {
            this.closeAdminModal();
            window.showToast('🎉 Đăng nhập Quản trị viên thành công! Bạn có toàn quyền quản lý đội bóng.');
            this.updateAuthUI();
            if (window.matchesModule) window.matchesModule.renderMatches();
            if (window.playersModule) window.playersModule.renderPlayers();
          } else {
            if (errorEl) errorEl.innerText = res.error || 'Mã PIN không đúng!';
            pinInput.focus();
          }
        });
      }

      // Toggle Player Password visibility
      const togglePlayerPassBtn = document.getElementById('toggle-player-pass-btn');
      const playerPassInput = document.getElementById('player-login-pass');
      if (togglePlayerPassBtn && playerPassInput) {
        togglePlayerPassBtn.addEventListener('click', () => {
          if (playerPassInput.type === 'password') {
            playerPassInput.type = 'text';
            togglePlayerPassBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye-off"/></svg>';
          } else {
            playerPassInput.type = 'password';
            togglePlayerPassBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';
          }
        });
      }

      // Player Login Form Submit
      const playerLoginForm = document.getElementById('player-login-form');
      if (playerLoginForm) {
        playerLoginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const userInput = document.getElementById('player-login-user');
          const passInput = document.getElementById('player-login-pass');
          const rememberInput = document.getElementById('player-login-remember');
          const errorEl = document.getElementById('player-login-error');
          if (errorEl) errorEl.innerText = '';

          const username = userInput.value.trim();
          const password = passInput.value;
          const remember = rememberInput ? rememberInput.checked : true;

          if (!username || !password) {
            if (errorEl) errorEl.innerText = 'Vui lòng nhập tên đăng nhập và mật khẩu!';
            return;
          }

          const submitBtn = playerLoginForm.querySelector('button[type="submit"]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang vào sân...';
          }

          const res = await window.stateManager.loginPlayer(username, password, remember);

          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> Vào Sân Ngay';
          }

          if (res.success) {
            this.closePlayerLoginModal();
            this.updateAuthUI();

            if (res.mustChangePassword) {
              window.showToast('⚠️ Mật khẩu của bạn là mật khẩu tạm thời. Vui lòng đổi mật khẩu mới!', 'warning');
              this.openPlayerChangePasswordModal(true);
            } else {
              window.showToast('🎉 ' + (res.message || 'Đăng nhập thành công!'));
            }

            if (window.playersModule) window.playersModule.renderPlayers();
            if (window.matchesModule) window.matchesModule.renderMatches();
          } else {
            if (errorEl) errorEl.innerText = res.error || 'Đăng nhập thất bại!';
            passInput.focus();
          }
        });
      }

      // Player Change Password Form Submit
      const changePassForm = document.getElementById('player-change-password-form');
      if (changePassForm) {
        changePassForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const currPass = document.getElementById('player-current-pass')?.value || '';
          const newPass = document.getElementById('player-new-pass')?.value || '';
          const confPass = document.getElementById('player-confirm-pass')?.value || '';
          const errorEl = document.getElementById('player-change-pass-error');
          if (errorEl) errorEl.innerText = '';

          if (newPass.length < 6) {
            if (errorEl) errorEl.innerText = 'Mật khẩu mới phải có tối thiểu 6 ký tự!';
            return;
          }

          if (newPass !== confPass) {
            if (errorEl) errorEl.innerText = 'Xác nhận mật khẩu không khớp!';
            return;
          }

          const submitBtn = document.getElementById('player-change-pass-submit-btn');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang đổi...';
          }

          const res = await window.stateManager.changePlayerPassword(currPass, newPass);

          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = '✓ Cập Nhật Mật Khẩu';
          }

          if (res.success) {
            window.showToast('🎉 Đổi mật khẩu thành công! Hãy ghi nhớ mật khẩu mới nhé.');
            this.closePlayerChangePasswordModal();
            this.updateAuthUI();
          } else {
            if (errorEl) errorEl.innerText = res.error || 'Đổi mật khẩu thất bại!';
          }
        });
      }
    },

    // =========================================================================
    // MODAL CẬP NHẬT MÃ "XEM QUỸ" (QUẢN TRỊ VIÊN)
    // =========================================================================
    bindFundViewerPinModal() {
      const modal = document.getElementById('fund-viewer-pin-modal');
      if (!modal) return;
      const form = document.getElementById('fund-viewer-pin-form');
      const input = document.getElementById('fund-viewer-pin-input');
      const count = document.getElementById('fund-viewer-pin-count');
      const errorEl = document.getElementById('fund-viewer-pin-error');

      document.getElementById('set-fund-viewer-pin-btn')
        ?.addEventListener('click', () => this.openFundViewerPinModal());
      modal.querySelectorAll('[data-fvp-close]').forEach(btn => {
        btn.addEventListener('click', () => this.closeFundViewerPinModal());
      });
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeFundViewerPinModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) this.closeFundViewerPinModal();
      });

      input.addEventListener('input', () => {
        count.textContent = `${input.value.trim().length}/12`;
        errorEl.textContent = '';
        input.classList.remove('is-invalid');
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pin = input.value.trim();
        // Ô nhập mã PIN ở cửa sổ đăng nhập chỉ nhận tối đa 12 ký tự
        if (pin.length < 4 || pin.length > 12) {
          this._fundViewerPinError('Mã phải có từ 4 đến 12 ký tự.');
          return;
        }
        const submitBtn = document.getElementById('fund-viewer-pin-submit');
        const label = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang lưu...';
        const res = await window.stateManager.setFundViewerPin(pin);
        submitBtn.disabled = false;
        submitBtn.innerHTML = label;
        if (!res.success) {
          this._fundViewerPinError(res.error || 'Không lưu được mã mới, vui lòng thử lại!');
          return;
        }
        this._showFundViewerPinDone(pin);
      });

      document.getElementById('fund-viewer-pin-copy').addEventListener('click', () => {
        const text = document.getElementById('fund-viewer-pin-share').value;
        window.TNT.utils.copyToClipboard(text, '📋 Đã sao chép, dán vào nhóm Zalo là xong!').catch(() => {
          document.getElementById('fund-viewer-pin-share').select();
        });
      });
    },

    openFundViewerPinModal() {
      if (!window.stateManager.isAdmin) {
        window.showToast('Chỉ Quản trị viên mới đổi được mã Xem quỹ!', 'error');
        return;
      }
      const modal = document.getElementById('fund-viewer-pin-modal');
      const input = document.getElementById('fund-viewer-pin-input');
      document.getElementById('fund-viewer-pin-form').hidden = false;
      document.getElementById('fund-viewer-pin-done').hidden = true;
      document.getElementById('fund-viewer-pin-error').textContent = '';
      document.getElementById('fund-viewer-pin-count').textContent = '0/12';
      input.value = '';
      input.classList.remove('is-invalid');
      modal.classList.add('active');
      setTimeout(() => input.focus(), 150);
    },

    closeFundViewerPinModal() {
      document.getElementById('fund-viewer-pin-modal')?.classList.remove('active');
    },

    _fundViewerPinError(message) {
      const input = document.getElementById('fund-viewer-pin-input');
      document.getElementById('fund-viewer-pin-error').textContent = message;
      input.classList.add('is-invalid');
      input.focus();
    },

    _showFundViewerPinDone(pin) {
      const teamName = window.stateManager.data.teamInfo?.name || 'FC TNT';
      document.getElementById('fund-viewer-pin-code').textContent = pin;
      document.getElementById('fund-viewer-pin-share').value =
        `💰 Mã xem quỹ ${teamName}: ${pin}\n` +
        `Vào ${window.location.origin} → Đăng Nhập → tab "Mã PIN" → nhập mã để xem số dư và lịch sử quỹ.`;
      document.getElementById('fund-viewer-pin-form').hidden = true;
      document.getElementById('fund-viewer-pin-done').hidden = false;
    },

    openAdminModal() {
      const modal = document.getElementById('admin-pin-modal');
      const pinInput = document.getElementById('admin-pin-input');
      const errorEl = document.getElementById('admin-pin-error');
      if (errorEl) errorEl.innerText = '';
      if (pinInput) {
        pinInput.value = '';
        pinInput.type = 'password';
      }
      const toggleBtn = document.getElementById('toggle-pin-visibility-btn');
      if (toggleBtn) toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';

      if (modal) {
        modal.classList.add('active');
        setTimeout(() => pinInput && pinInput.focus(), 150);
      }
    },

    closeAdminModal() {
      const modal = document.getElementById('admin-pin-modal');
      if (modal) modal.classList.remove('active');
    },

    openPlayerLoginModal(defaultTab = 'player') {
      const modal = document.getElementById('player-login-modal');
      const userInput = document.getElementById('player-login-user');
      const passInput = document.getElementById('player-login-pass');
      const mgmtPinInput = document.getElementById('management-pin-input');
      const errorEl = document.getElementById('player-login-error');
      const mgmtPinError = document.getElementById('management-pin-error');

      if (errorEl) errorEl.innerText = '';
      if (mgmtPinError) mgmtPinError.innerText = '';
      if (userInput) userInput.value = '';
      if (passInput) {
        passInput.value = '';
        passInput.type = 'password';
      }
      if (mgmtPinInput) {
        mgmtPinInput.value = '';
        mgmtPinInput.type = 'password';
      }
      const toggleBtn = document.getElementById('toggle-player-pass-btn');
      if (toggleBtn) toggleBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';
      const toggleMgmtBtn = document.getElementById('toggle-management-pin-btn');
      if (toggleMgmtBtn) toggleMgmtBtn.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>';

      this.switchLoginTab(defaultTab);

      if (modal) {
        modal.classList.add('active');
        if (defaultTab === 'pin') {
          setTimeout(() => mgmtPinInput && mgmtPinInput.focus(), 150);
        } else {
          setTimeout(() => userInput && userInput.focus(), 150);
        }
      }
    },

    switchLoginTab(tab = 'player') {
      const tabPlayerBtn = document.getElementById('login-tab-player');
      const tabPinBtn = document.getElementById('login-tab-pin');
      const panelPlayer = document.getElementById('login-panel-player');
      const panelPin = document.getElementById('login-panel-pin');
      const userInput = document.getElementById('player-login-user');
      const mgmtPinInput = document.getElementById('management-pin-input');
      const errorEl = document.getElementById('player-login-error');
      const mgmtPinError = document.getElementById('management-pin-error');

      if (errorEl) errorEl.innerText = '';
      if (mgmtPinError) mgmtPinError.innerText = '';

      if (tab === 'pin') {
        if (tabPlayerBtn) tabPlayerBtn.classList.remove('active');
        if (tabPinBtn) tabPinBtn.classList.add('active');
        if (panelPlayer) panelPlayer.style.display = 'none';
        if (panelPin) panelPin.style.display = 'block';
        setTimeout(() => mgmtPinInput && mgmtPinInput.focus(), 100);
      } else {
        if (tabPinBtn) tabPinBtn.classList.remove('active');
        if (tabPlayerBtn) tabPlayerBtn.classList.add('active');
        if (panelPin) panelPin.style.display = 'none';
        if (panelPlayer) panelPlayer.style.display = 'block';
        setTimeout(() => userInput && userInput.focus(), 100);
      }
    },

    closePlayerLoginModal() {
      const modal = document.getElementById('player-login-modal');
      if (modal) modal.classList.remove('active');
    },

    openPlayerChangePasswordModal(isFirstTime = false) {
      const modal = document.getElementById('player-change-password-modal');
      const alertBox = document.getElementById('must-change-password-alert');
      const currPass = document.getElementById('player-current-pass');
      const newPass = document.getElementById('player-new-pass');
      const confPass = document.getElementById('player-confirm-pass');
      const err = document.getElementById('player-change-pass-error');

      if (err) err.innerText = '';
      if (currPass) currPass.value = '';
      if (newPass) newPass.value = '';
      if (confPass) confPass.value = '';

      if (alertBox) {
        alertBox.style.display = isFirstTime ? 'block' : 'none';
      }

      if (modal) {
        modal.classList.add('active');
        setTimeout(() => currPass && currPass.focus(), 150);
      }
    },

    closePlayerChangePasswordModal() {
      const modal = document.getElementById('player-change-password-modal');
      if (modal) modal.classList.remove('active');
    },

    handlePlayerLogout() {
      if (window.stateManager && typeof window.stateManager.logoutPlayer === 'function') {
        window.stateManager.logoutPlayer();
      }
      window.showToast('🚪 Đã đăng xuất khỏi tài khoản thành viên.', 'info');
      this.closeMyProfileModal();
      this.updateAuthUI();
      if (window.playersModule) window.playersModule.renderPlayers();
    },

    updateAuthUI() {
      const isAdmin = window.stateManager ? window.stateManager.isAdmin : false;
      const isTreasurer = window.stateManager ? window.stateManager.isTreasurer : false;
      const isPlayer = window.stateManager && typeof window.stateManager.isPlayerLoggedIn === 'function'
        ? window.stateManager.isPlayerLoggedIn()
        : false;
      const isFundViewer = window.stateManager ? Boolean(window.stateManager.isFundViewer) : false;
      const currentPlayer = window.stateManager ? window.stateManager.currentPlayer : null;

      const badge = document.getElementById('auth-role-badge');
      const loginBtn = document.getElementById('auth-login-btn');
      const playerLoginBtn = document.getElementById('auth-player-login-btn');
      const fundsBtn = document.getElementById('btn-open-funds');
      const logoutBtn = document.getElementById('auth-logout-btn');

      const isLoggedIn = isAdmin || isTreasurer || isPlayer || isFundViewer;

      if (badge) {
        if (isAdmin) {
          badge.style.display = 'inline-flex';
          badge.className = 'auth-role-badge admin';
          badge.style.background = '';
          badge.style.color = '';
          badge.style.fontWeight = '';
          badge.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg> <span>Quản Trị</span>';
          badge.onclick = null;
          badge.title = 'Bạn đang đăng nhập với quyền Quản trị viên FC TNT';
        } else if (isTreasurer) {
          badge.style.display = 'none';
          badge.onclick = null;
        } else if (isPlayer && currentPlayer) {
          badge.style.display = 'inline-flex';
          badge.className = 'auth-role-badge player';
          badge.style.background = '';
          badge.style.color = '';
          badge.style.fontWeight = '';
          const name = window.escapeHtml(currentPlayer.nickname || currentPlayer.name);
          badge.innerHTML = '<img src="' + window.escapeHtml(currentPlayer.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80') + '" style="width: 20px; height: 20px; border-radius: 50%; object-fit: cover; border: 1px solid #10b981;"> <span>' + name + '</span>';
          badge.onclick = () => this.openMyProfileModal();
          badge.title = 'Bấm để xem & chỉnh sửa hồ sơ của bạn';
        } else if (isFundViewer) {
          // Đã có nút "Sổ Quỹ Đội" bên cạnh, không cần thêm nhãn vai trò
          badge.style.display = 'none';
          badge.onclick = null;
        } else {
          badge.style.display = 'inline-flex';
          badge.className = 'auth-role-badge viewer';
          badge.style.background = '';
          badge.style.color = '';
          badge.style.fontWeight = '';
          badge.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg> <span>Khách</span>';
          badge.onclick = null;
          badge.title = 'Chế độ chỉ xem cho khách';
        }
      }

      if (loginBtn) {
        loginBtn.style.display = isLoggedIn ? 'none' : 'inline-flex';
      }

      if (playerLoginBtn) {
        playerLoginBtn.style.display = 'none';
      }

      if (fundsBtn) {
        fundsBtn.style.display = isTreasurer || isFundViewer ? 'inline-flex' : 'none';
      }

      if (logoutBtn) {
        logoutBtn.style.display = isLoggedIn ? 'inline-flex' : 'none';
      }

      document.querySelectorAll('.admin-only').forEach(el => {
        el.style.display = isAdmin ? '' : 'none';
      });
    }
  };

  root.TNTAppMixins = root.TNTAppMixins || {};
  root.TNTAppMixins.auth = AppAuthMixin;

})(typeof window !== 'undefined' ? window : this);
