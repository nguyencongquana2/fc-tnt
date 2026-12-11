/**
 * FC TNT - State Submodule: Auth & Member Session (state-auth.js)
 * Quản lý phiên Quản trị viên, Thủ quỹ, Xem quỹ, Cầu thủ; cập nhật hồ sơ & cấp tài khoản
 */

(function (root) {
  'use strict';

  const PLAYER_PROFILE_KEY = 'fc_tnt_player_profile_v1';
  const { tokens, post } = root.TNT.api;
  // Mã "Xem quỹ" chỉ mở sổ quỹ, không phải phiên thành viên nên không được xem thông tin riêng của đội
  const MEMBER_ROLES = ['admin', 'treasurer', 'player'];

  function readSavedProfile() {
    try {
      return JSON.parse(localStorage.getItem(PLAYER_PROFILE_KEY) || sessionStorage.getItem(PLAYER_PROFILE_KEY) || 'null');
    } catch (e) {
      console.warn('[State] Không thể nạp hồ sơ cầu thủ từ bộ nhớ tạm:', e.message);
      return null;
    }
  }

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.auth = {
    getAdminToken: () => tokens.get('admin'),
    getTreasurerToken: () => tokens.get('treasurer'),
    getPlayerToken: () => tokens.get('player'),
    hasSession: () => tokens.hasAny(MEMBER_ROLES),

    isPlayerLoggedIn() {
      return Boolean(this.currentPlayer && this.playerToken);
    },

    /** Nạp lại các phiên đã lưu khi mở trang; máy chủ sẽ xác nhận trong lần đồng bộ đầu tiên. */
    restoreSessions() {
      this._readRoles();
      this.currentPlayer = this.playerToken ? readSavedProfile() : null;
    },

    _readRoles() {
      this.isAdmin = Boolean(tokens.get('admin'));
      this.isTreasurer = Boolean(tokens.get('treasurer'));
      this.isFundViewer = Boolean(tokens.get('fundViewer'));
      this.playerToken = tokens.get('player');
    },

    // =========================================================================
    // THAY ĐỔI PHIÊN ĐĂNG NHẬP
    // =========================================================================

    /** Áp dụng phiên vừa đổi: quyền, phòng thông báo và mức độ chi tiết của dữ liệu cầu thủ. */
    _sessionChanged() {
      const before = { isAdmin: this.isAdmin, isTreasurer: this.isTreasurer };
      this._readRoles();
      this.markChanged();
      if (!this.hasSession()) {
        this.data.players = this.data.players.map(root.TNTPrivateFields.withoutPrivateFields);
      }
      if (before.isAdmin !== this.isAdmin) {
        root.TNT.bus.emit('auth:admin_changed', { isAdmin: this.isAdmin });
      }
      if (before.isTreasurer !== this.isTreasurer) {
        root.TNT.bus.emit('auth:treasurer_changed', { isTreasurer: this.isTreasurer });
      }
      this.joinManagersRoom();
      this.commit('auth');
    },

    _login(role, token, remember, profile = null) {
      tokens.set(role, token, remember);
      if (profile) this._saveProfile(profile);
      this._sessionChanged();
      this.refresh('all'); // Thành viên xem được nhiều thông tin hơn khách
    },

    _logout(role) {
      tokens.clear(role);
      if (role === 'player') this._saveProfile(null);
      this._sessionChanged();
    },

    /** Máy chủ cho biết token nào không còn hiệu lực (hết hạn, đổi PIN, khóa tài khoản). */
    dropExpiredSessions(viewer) {
      if (this.isAdmin && !viewer.isAdmin) this.logoutAdmin();
      if (this.isTreasurer && !viewer.isTreasurer) this.logoutTreasurer();
      if (this.isFundViewer && !viewer.isFundViewer) this.logoutFundViewer();
      if (this.playerToken && !viewer.playerId) this.logoutPlayer();
    },

    async _loginWithPin(path, pin, remember) {
      const result = await post(path, { pin: String(pin || '').trim() });
      if (!result.ok) return { success: false, error: result.error };
      const { role, token, message } = result.data;
      this._login(role === 'viewer' ? 'fundViewer' : role, token, remember);
      return { success: true, role, message };
    },

    loginAdmin(pin, remember = true) {
      return this._loginWithPin('/auth/login', pin, remember);
    },

    loginTreasurer(pin, remember = true) {
      return this._loginWithPin('/auth/treasurer/login', pin, remember);
    },

    /** Mã "Xem quỹ" chung của đội: chỉ đọc số dư và lịch sử quỹ. */
    loginFundViewer(pin, remember = true) {
      return this._loginWithPin('/auth/fund-viewer/login', pin, remember);
    },

    /** Đăng nhập mã PIN hợp nhất: máy chủ tự nhận diện quyền Quản trị, Thủ Quỹ hoặc Xem quỹ. */
    loginManagementPin(pin, remember = true) {
      return this._loginWithPin('/auth/pin-login', pin, remember);
    },

    logoutAdmin() {
      this._logout('admin');
    },

    logoutTreasurer() {
      this._logout('treasurer');
    },

    logoutFundViewer() {
      this._logout('fundViewer');
    },

    /** Quản trị viên đặt mã "Xem quỹ" mới; máy nào đang dùng mã cũ sẽ phải nhập lại. */
    async setFundViewerPin(newPin) {
      const result = await post('/auth/fund-viewer/change-pin', { newPin: String(newPin || '').trim() });
      return result.ok ? { success: true, message: result.data.message } : { success: false, error: result.error };
    },

    // =========================================================================
    // TÀI KHOẢN CẦU THỦ
    // =========================================================================

    _saveProfile(player) {
      this.currentPlayer = player;
      localStorage.removeItem(PLAYER_PROFILE_KEY);
      sessionStorage.removeItem(PLAYER_PROFILE_KEY);
      if (!player) return;
      const storage = tokens.isRemembered('player') ? localStorage : sessionStorage;
      try {
        storage.setItem(PLAYER_PROFILE_KEY, JSON.stringify(player));
      } catch (e) {
        console.warn('[State] Không lưu được hồ sơ cầu thủ vào bộ nhớ tạm:', e.message);
      }
    },

    /** Hồ sơ của người đang đăng nhập luôn lấy theo danh sách cầu thủ mới nhất. */
    syncCurrentPlayer() {
      if (!this.currentPlayer) return;
      const latest = this.getPlayerById(this.currentPlayer.id);
      if (latest) this._saveProfile({ ...this.currentPlayer, ...latest });
    },

    async loginPlayer(username, password, remember = true) {
      const result = await post('/auth/player/login', { username, password });
      if (!result.ok) return { success: false, error: result.error };
      const { token, player, mustChangePassword, message } = result.data;
      this._login('player', token, remember, player);
      return { success: true, player, mustChangePassword: Boolean(mustChangePassword), message };
    },

    logoutPlayer() {
      this._logout('player');
    },

    async changePlayerPassword(currentPassword, newPassword) {
      const result = await post('/auth/player/change-password', { currentPassword, newPassword });
      if (!result.ok) return { success: false, error: result.error };
      if (this.currentPlayer) this._saveProfile({ ...this.currentPlayer, mustChangePassword: false });
      this.markChanged();
      this.commit('auth');
      return { success: true, message: result.data.message };
    },

    async updatePlayerProfile(updates) {
      const result = await this.write('PUT', '/auth/player/profile', updates);
      if (!result.ok) return { success: false, error: result.error };
      const { player, message } = result.data;
      this._saveProfile(player);
      this.adoptPlayers([player]);
      return { success: true, player, message };
    },

    async provisionPlayer(playerId, username, tempPassword) {
      const result = await this.write('POST', '/auth/player/provision', { playerId, username, tempPassword });
      if (!result.ok) return { success: false, error: result.error };
      const { player, shareText, message } = result.data;
      this.adoptPlayers([player]);
      return { success: true, player, shareText, message };
    }
  };
})(typeof self !== 'undefined' ? self : this);
