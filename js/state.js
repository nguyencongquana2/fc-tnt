/**
 * FC TNT - State Management & Data Layer (js/state.js - Facade Pattern)
 * Giữ bản sao dữ liệu của máy chủ trong trình duyệt và báo cho giao diện khi có thay đổi.
 * - js/state/state-sync.js: tải lại đúng nhóm dữ liệu vừa đổi, cập nhật thời gian thực qua Socket.IO
 * - js/state/state-auth.js: phiên Quản trị viên, Thủ quỹ, Cầu thủ, Mã đội. Chưa có phiên nào thì không tải gì cả
 * - js/state/state-players.js: cầu thủ, thống kê phong độ & bảng vinh danh
 * - js/state/state-matches.js: trận đấu, tiền sân và tổng quan đội
 * - js/state/state-social.js: khoảnh khắc (Moments) & sa bàn chiến thuật (Tactics)
 *
 * Quy ước: các hàm ghi dữ liệu chờ máy chủ xác nhận. Hàm trả về { success, error } thì kiểm tra success,
 * các hàm còn lại ném lỗi khi thất bại. Chỉ báo "thành công" sau khi hàm chạy xong.
 */

const STORAGE_KEY = 'fc_tnt_data_v4';
const CACHED_MOMENTS = 20;

const DEFAULT_DATA = {
  teamInfo: {
    name: 'FC TNT',
    slogan: 'Đá hết mình - Thắng cùng mừng, Thua cùng uống',
    badge: '⚽',
    formation: '3-1-2'
  },
  players: [],
  matches: [],
  moments: [],
  tactics: [],
  playerAliases: [] // Bảng biệt danh, để nhận ra tên khi đọc giọng nói và lời kể trận đấu
};

class StateManager {
  constructor() {
    this.listeners = [];
    this.isServerSynced = false;
    this.socket = null;
    this.momentsTotal = 0;

    this.restoreSessions();
    this.data = this.loadData();
    window.setKnownAliases(this.data.playerAliases);
    this.watchSessions();
    if (this.hasAccess()) {
      this.initRealtimeSocket();
      this.refresh('all');
    }
  }

  loadData() {
    const data = JSON.parse(JSON.stringify(DEFAULT_DATA));
    if (!this.hasAccess()) {
      this.clearCache();
      return data;
    }
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (cached) {
        Object.keys(data).forEach(key => {
          if (cached[key]) data[key] = cached[key];
        });
      }
    } catch (e) {
      console.warn('[State] Bộ nhớ đệm bị hỏng, dùng dữ liệu mặc định:', e.message);
    }
    // Bộ nhớ đệm của bản cũ có thể chứa số điện thoại và tài khoản ngân hàng.
    if (!this.hasSession()) data.players = data.players.map(window.TNTPrivateFields.withoutPrivateFields);
    return data;
  }

  /** Không để lại dữ liệu của đội trên máy đã đăng xuất. */
  clearCache() {
    localStorage.removeItem(STORAGE_KEY);
  }

  /** Lưu bộ nhớ đệm để lần mở sau hiển thị ngay, rồi báo cho giao diện nhóm dữ liệu vừa đổi. */
  commit(...types) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        ...this.data,
        moments: this.data.moments.slice(0, CACHED_MOMENTS)
      }));
    } catch (e) {
      // Vượt hạn mức bộ nhớ: bỏ bản cũ để lần mở sau không hiển thị dữ liệu lỗi thời.
      console.warn('[State] Không lưu được bộ nhớ đệm:', e.message);
      localStorage.removeItem(STORAGE_KEY);
    }
    this.notify(types);
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /** @param {string[]} types nhóm vừa đổi: players, matches, moments, tactics, team, auth */
  notify(types) {
    this.listeners.forEach(listener => {
      try {
        listener(this.data, types);
      } catch (err) {
        console.error('[State] Lỗi khi làm mới giao diện:', err);
      }
    });
    window.TNT.bus.emit('state:updated', this.data);
  }

  async updateTeamInfo(info) {
    const result = await this.write('PUT', '/team', info);
    this.assertSaved(result);
    this.data.teamInfo = { ...this.data.teamInfo, ...result.data };
    this.commit('team');
    return this.data.teamInfo;
  }

  /** Bản sao lưu đầy đủ lấy trực tiếp từ máy chủ (gồm lịch sử quỹ), không lấy từ bộ nhớ trình duyệt. */
  async exportBackup() {
    const result = await window.TNT.api.get('/backup/export');
    this.assertSaved(result);
    return JSON.stringify(result.data, null, 2);
  }

  async importBackup(jsonString) {
    let backup;
    try {
      backup = JSON.parse(jsonString);
    } catch (e) {
      throw new Error('File không phải định dạng JSON hợp lệ!', { cause: e });
    }
    const result = await this.write('POST', '/backup/restore', backup);
    this.assertSaved(result);
    await this.refresh('all');
    return result.data;
  }
}

Object.assign(
  StateManager.prototype,
  window.TNTStateMixins.sync,
  window.TNTStateMixins.auth,
  window.TNTStateMixins.players,
  window.TNTStateMixins.matches,
  window.TNTStateMixins.social
);

window.stateManager = window.TNT.register('state', new StateManager());
window.TNT.utils.getPlayerAliases = window.getPlayerAliases;
