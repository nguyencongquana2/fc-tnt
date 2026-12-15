/**
 * FC TNT - API Client (js/api.js)
 * Nơi duy nhất gửi request tới /api và lưu token đăng nhập.
 * Mọi hàm gửi đều trả về { ok, status, data, error, requireAuth, retryable, headers } và không bao giờ ném lỗi,
 * vì vậy nơi gọi phải kiểm tra result.ok trước khi báo thành công cho người dùng.
 */

(function (root) {
  'use strict';

  const TOKEN_KEYS = {
    admin: 'fc_tnt_admin_token',
    treasurer: 'fc_tnt_treasurer_token',
    fundViewer: 'fc_tnt_fund_viewer_token',
    player: 'fc_tnt_player_token_v1'
  };
  const TOKEN_HEADERS = {
    admin: 'x-admin-token',
    treasurer: 'x-treasurer-token',
    fundViewer: 'x-fund-viewer-token',
    player: 'x-player-token'
  };

  const tokens = {
    get(role) {
      return sessionStorage.getItem(TOKEN_KEYS[role]) || localStorage.getItem(TOKEN_KEYS[role]) || '';
    },
    /** remember = false: token mất khi đóng trình duyệt. */
    set(role, token, remember = true) {
      this.clear(role);
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEYS[role], token);
    },
    clearAll() {
      Object.keys(TOKEN_KEYS).forEach(role => this.clear(role));
    },
    clear(role) {
      sessionStorage.removeItem(TOKEN_KEYS[role]);
      localStorage.removeItem(TOKEN_KEYS[role]);
    },
    isRemembered(role) {
      return Boolean(localStorage.getItem(TOKEN_KEYS[role]));
    },
    hasAny(roles = Object.keys(TOKEN_KEYS)) {
      return roles.some(role => this.get(role));
    },
    headers() {
      const headers = {};
      Object.keys(TOKEN_HEADERS).forEach(role => {
        const token = this.get(role);
        if (token) headers[TOKEN_HEADERS[role]] = token;
      });
      return headers;
    }
  };

  function parseBody(raw, path) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (err) {
      // Trang lỗi HTML của proxy khi máy chủ đang khởi động lại
      console.warn(`[API] ${path} trả về nội dung không phải JSON:`, err.message);
      return null;
    }
  }

  async function request(method, path, body) {
    const sentTokens = tokens.headers();
    const headers = { Accept: 'application/json', ...sentTokens };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    try {
      const response = await fetch(`/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const data = parseBody(await response.text(), path);
      const ok = response.ok && data !== null;
      // Không token nào đã gửi còn hiệu lực (hết hạn, đổi Mã đội, khóa tài khoản): về trang giới thiệu.
      if (data?.requireTeamLogin && Object.keys(sentTokens).length > 0) root.TNT.bus.emit('access:denied');
      return {
        ok,
        status: response.status,
        data,
        error: ok ? '' : (data?.error || data?.message || `Máy chủ gặp sự cố (HTTP ${response.status}), vui lòng thử lại!`),
        requireAuth: response.status === 401,
        retryable: !ok && (response.ok || response.status >= 500),
        headers: response.headers
      };
    } catch (err) {
      console.warn(`[API] Không gửi được ${method} ${path}:`, err.message);
      return {
        ok: false, status: 0, data: null, error: 'Không thể kết nối máy chủ!',
        requireAuth: false, retryable: true, headers: new Headers()
      };
    }
  }

  root.TNT.register('api', {
    tokens,
    request,
    get: path => request('GET', path),
    post: (path, body = {}) => request('POST', path, body),
    put: (path, body = {}) => request('PUT', path, body),
    patch: (path, body = {}) => request('PATCH', path, body),
    delete: path => request('DELETE', path)
  });
})(typeof self !== 'undefined' ? self : this);
