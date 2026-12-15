/**
 * FC TNT - State Submodule: Server Sync & Realtime (state-sync.js)
 * Tải lại đúng nhóm dữ liệu vừa thay đổi, ghi lên máy chủ và nhận tín hiệu thời gian thực
 */

(function (root) {
  'use strict';

  const REFRESH_DELAY_MS = 150;
  const RECONNECT_DELAY_MS = 10_000;
  const MOMENTS_PAGE = 20;
  const MOMENTS_MAX_PAGE = 100;

  // Một giao dịch quỹ làm đổi cả số dư (players) lẫn trạng thái nộp tiền sân (matches).
  const GROUPS = {
    players: ['players'], matches: ['matches'], moments: ['moments'],
    tactics: ['tactics'], team: ['team'], funds: ['players', 'matches']
  };

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.sync = {
    // =========================================================================
    // GHI DỮ LIỆU
    // =========================================================================

    /** Gửi một thao tác ghi. Trong lúc ghi, mọi lần tải lại đều được hoãn để không ghi đè dữ liệu mới. */
    async write(method, path, body) {
      this._writesInFlight = (this._writesInFlight || 0) + 1;
      this.markChanged();
      const result = await root.TNT.api.request(method, path, body);
      this._writesInFlight -= 1;
      this.markChanged();
      // Phiên hết hạn: /data cho biết token nào không còn hiệu lực để đăng xuất đúng phiên đó.
      if (result.requireAuth) this.refresh('all');
      return result;
    },

    /** Ném lỗi khi máy chủ chưa xác nhận đã lưu. */
    assertSaved(result) {
      if (result.ok) return;
      const error = new Error(result.error);
      error.status = result.status;
      error.requireAuth = result.requireAuth;
      error.retryable = result.retryable;
      throw error;
    },

    /** Đánh dấu dữ liệu trong trình duyệt vừa đổi; kết quả tải về từ trước thời điểm này sẽ bị bỏ. */
    markChanged() {
      this._dataVersion = (this._dataVersion || 0) + 1;
    },

    // =========================================================================
    // TẢI LẠI DỮ LIỆU
    // =========================================================================

    /** Tải lại một nhóm dữ liệu. Nhiều lần gọi sát nhau được gộp thành một lượt. */
    refresh(type = 'all') {
      this._pendingGroups = this._pendingGroups || new Set();
      (GROUPS[type] || ['all']).forEach(group => this._pendingGroups.add(group));
      if (!this._refreshing) {
        this._refreshing = this._runRefresh().finally(() => { this._refreshing = null; });
      }
      return this._refreshing;
    },

    async _runRefresh() {
      while (this._pendingGroups.size > 0) {
        await pause(REFRESH_DELAY_MS);
        if (this._writesInFlight > 0) continue;

        const groups = this._pendingGroups.has('all') ? ['all'] : [...this._pendingGroups];
        this._pendingGroups.clear();
        const version = this._dataVersion;
        const loaded = await Promise.all(groups.map(group => this._load(group)));
        if (version !== this._dataVersion) {
          groups.forEach(group => this._pendingGroups.add(group));
          continue;
        }
        const changed = loaded.flatMap(apply => (apply ? apply() : []));
        if (changed.length > 0) this.commit(...changed);
      }
    },

    /** Tải một nhóm và trả về hàm áp dụng kết quả (null nếu tải lỗi, giữ nguyên dữ liệu đang có). */
    async _load(group) {
      const { api } = root.TNT;
      if (group === 'moments') return this._loadMoments();

      const result = await api.get({ all: '/data', team: '/team' }[group] || `/${group}`);
      this._lastLoadFailed = !result.ok;
      if (!result.ok) return null;

      if (group === 'all') {
        const applyMoments = this.data.moments.length > MOMENTS_PAGE ? await this._loadMoments() : null;
        return () => this._applyAll(result.data, applyMoments);
      }
      return () => {
        this.data[group === 'team' ? 'teamInfo' : group] = result.data;
        if (group === 'players') this.syncCurrentPlayer();
        return [group];
      };
    },

    _applyAll(server, applyMoments) {
      // Máy chủ mất kết nối database và chưa kịp có bản sao: dữ liệu trong trình duyệt mới hơn.
      if (!server.databaseConnected && server.matches.length === 0 && this.data.matches.length > 0) return [];

      const { teamInfo, players, matches, moments, tactics, playerAliases, momentsTotal } = server;
      this.data = { teamInfo, players, matches, moments: applyMoments ? this.data.moments : moments, tactics, playerAliases };
      root.setKnownAliases(playerAliases);
      this.momentsTotal = momentsTotal;
      if (applyMoments) applyMoments();
      this.isServerSynced = true;
      if (server.databaseConnected) this.dropExpiredSessions(server.viewer);
      this.syncCurrentPlayer();
      return ['players', 'matches', 'moments', 'tactics', 'team', 'auth'];
    },

    /** Tải lại đúng số bài người dùng đã xem tới, để bảng tin không bị co lại. */
    async _loadMoments() {
      const wanted = Math.max(MOMENTS_PAGE, this.data.moments.length);
      const limit = Math.min(wanted, MOMENTS_MAX_PAGE);
      const pages = Array.from({ length: Math.ceil(wanted / limit) }, (_, i) => i + 1);
      const results = await Promise.all(pages.map(page => root.TNT.api.get(`/moments?page=${page}&limit=${limit}`)));
      if (results.some(result => !result.ok)) return null;
      return () => {
        this.data.moments = results.flatMap(result => result.data);
        this.momentsTotal = Number(results[0].headers.get('X-Total-Count')) || this.data.moments.length;
        return ['moments'];
      };
    },

    async loadMoreMoments() {
      const page = Math.floor(this.data.moments.length / MOMENTS_PAGE) + 1;
      const result = await root.TNT.api.get(`/moments?page=${page}&limit=${MOMENTS_PAGE}`);
      this.assertSaved(result);
      const known = new Set(this.data.moments.map(m => m.id));
      const older = result.data.filter(m => !known.has(m.id));
      this.markChanged();
      this.data.moments.push(...older);
      // Không còn bài mới nào: ngừng hiện nút "Xem thêm" dù số đếm có lệch.
      this.momentsTotal = older.length > 0
        ? Number(result.headers.get('X-Total-Count')) || this.data.moments.length
        : this.data.moments.length;
      this.commit('moments');
    },

    // =========================================================================
    // THỜI GIAN THỰC
    // =========================================================================

    initRealtimeSocket() {
      if (typeof root.io !== 'function') return;
      this.socket = root.io({
        auth: send => send(root.TNT.api.tokens.headers()), // Đọc lại token ở mỗi lần kết nối
        transports: ['websocket', 'polling'],
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000
      });

      let wasConnected = false;
      this.socket.on('connect', () => {
        this.updateRealtimeIndicator(true);
        this.joinManagersRoom();
        // Các tín hiệu phát ra trong lúc mất mạng (tắt màn hình điện thoại) đã bị lỡ.
        if (wasConnected || this._lastLoadFailed) this.refresh('all');
        wasConnected = true;
      });
      this.socket.on('disconnect', reason => {
        this.updateRealtimeIndicator(false);
        // Máy chủ ngắt để kiểm tra lại phiên (vừa đổi mã PIN); thư viện không tự nối lại trường hợp này.
        if (reason === 'io server disconnect') this._reconnectLater(500);
      });
      this.socket.on('connect_error', () => {
        this.updateRealtimeIndicator(false);
        if (this.socket.active) return; // Mất mạng: thư viện tự thử lại
        // Máy chủ từ chối phiên: /data cho biết đã hết hạn thật (về trang giới thiệu) hay chỉ là database đang lỗi.
        this.refresh('all');
        this._reconnectLater(RECONNECT_DELAY_MS);
      });

      this.socket.on('data_updated', payload => this.onDataUpdated(payload || {}));

      this.socket.on('live_match_synced', draft => root.matchesModule?.handleRemoteLiveMatchSync?.(draft));
      this.socket.on('live_match_cleared', () => root.matchesModule?.handleRemoteLiveMatchClear?.());
    },

    _reconnectLater(delay) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = setTimeout(() => this.socket.connect(), delay);
    },

    onDataUpdated(payload) {
      if (!this.applyRemoteMomentChange(payload)) this.refresh(payload.type);
      root.dispatchEvent(new CustomEvent('tnt:data_updated', { detail: payload }));
      // Máy đang thao tác đã có thông báo kết quả của riêng mình.
      if (payload.message && !this._writesInFlight) root.showToast(payload.message, 'info');
    },

    /** Quản trị viên và thủ quỹ vào phòng riêng để nhận cảnh báo chuyển khoản cần đối soát. */
    joinManagersRoom() {
      if (!this.socket?.connected) return;
      this.socket.emit('join_managers', {
        adminToken: this.getAdminToken(),
        treasurerToken: this.getTreasurerToken()
      });
    },

    updateRealtimeIndicator(isOnline) {
      const indicator = document.getElementById('realtime-live-indicator');
      if (!indicator) return;
      indicator.classList.toggle('offline', !isOnline);
      indicator.title = isOnline
        ? '🟢 Đang đồng bộ thời gian thực (Real-time Live)'
        : '⚪ Đang chạy chế độ ngoại tuyến (Offline cache)';
    }
  };
})(typeof self !== 'undefined' ? self : this);
