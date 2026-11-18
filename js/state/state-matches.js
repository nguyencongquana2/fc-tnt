/**
 * FC TNT - State Submodule: Matches & Team Overview (state-matches.js)
 * Quản lý lịch sử trận đấu, ghi nhận kết quả và tính toán phong độ toàn đội
 */

(function (root) {
  'use strict';

  const API_BASE = '/api';

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.matches = {
    getMatches() {
      return (this.data.matches || []).sort((a, b) => new Date(b.date) - new Date(a.date));
    },

    getMatchById(id) {
      return (this.data.matches || []).find(m => m.id === id);
    },

    async addMatch(match) {
      const newMatch = {
        ...match,
        id: match.id || ('m_' + Date.now()),
        playerStats: match.playerStats || []
      };
      if (!this.data.matches) this.data.matches = [];
      this.data.matches.unshift(newMatch);
      this.saveData();

      // Chỉ coi là thành công sau khi server xác nhận đã ghi bền vững.
      const syncResult = await this._syncToServer(`${API_BASE}/matches`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': this.getAdminToken()
        },
        body: JSON.stringify(newMatch)
      }, 'addMatch');

      if (!syncResult?.ok) {
        // Trường hợp hiếm: MongoDB đã ghi nhưng điện thoại mất response.
        // Kiểm tra theo id trước khi rollback để tránh báo lỗi/ghi trùng.
        if (!syncResult?.requireAuth) {
          const verification = await this._syncToServer(`${API_BASE}/matches`, {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
          }, 'verifyAddMatch');
          const verifiedMatch = verification?.ok && Array.isArray(verification.data)
            ? verification.data.find(item => item.id === newMatch.id)
            : null;

          if (verifiedMatch) {
            const verifiedIndex = (this.data.matches || []).findIndex(m => m.id === newMatch.id);
            if (verifiedIndex !== -1) this.data.matches[verifiedIndex] = verifiedMatch;
            else this.data.matches.unshift(verifiedMatch);
            this.saveData();
            return verifiedMatch;
          }
        }

        // Gỡ bản optimistic để nó không hiển thị như một bản đã lưu.
        // Caller Live vẫn giữ nguyên draft để người dùng thử lại.
        this.data.matches = (this.data.matches || []).filter(m => m.id !== newMatch.id);
        this.saveData();

        const error = new Error(syncResult?.error || 'Không thể lưu trận đấu lên máy chủ.');
        error.status = syncResult?.status || 0;
        error.requireAuth = Boolean(syncResult?.requireAuth);
        error.retryable = Boolean(syncResult?.retryable);
        throw error;
      }

      const persistedMatch = syncResult.data && syncResult.data.id
        ? syncResult.data
        : newMatch;
      const persistedIndex = (this.data.matches || []).findIndex(m => m.id === newMatch.id);
      if (persistedIndex !== -1) {
        this.data.matches[persistedIndex] = persistedMatch;
      } else {
        // WebSocket có thể đã thay state trong lúc chờ response.
        this.data.matches.unshift(persistedMatch);
      }
      this.saveData();

      return persistedMatch;
    },

    async updateMatch(id, updatedFields) {
      const index = (this.data.matches || []).findIndex(m => m.id === id);
      if (index !== -1) {
        this.data.matches[index] = { ...this.data.matches[index], ...updatedFields };
        this.saveData();

        const headers = { 'Content-Type': 'application/json' };
        const adminToken = (typeof this.getAdminToken === 'function') ? this.getAdminToken() : '';
        if (adminToken) headers['x-admin-token'] = adminToken;

        const treasurerToken = (typeof this.getTreasurerToken === 'function')
          ? this.getTreasurerToken()
          : (sessionStorage.getItem('fc_tnt_treasurer_token') || localStorage.getItem('fc_tnt_treasurer_token') || '');
        if (treasurerToken) headers['x-treasurer-token'] = treasurerToken;

        // Gửi API cập nhật lên server MongoDB
        this._syncToServer(`${API_BASE}/matches/${id}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify(this.data.matches[index])
        }, 'updateMatch');

        return this.data.matches[index];
      }
      return null;
    },

    async deleteMatch(id) {
      this.data.matches = (this.data.matches || []).filter(m => m.id !== id);
      this.saveData();

      // Gửi API xóa lên server MongoDB
      this._syncToServer(`${API_BASE}/matches/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': this.getAdminToken()
        }
      }, 'deleteMatch');
    },

    async clearAllMatches() {
      this.data.matches = [];
      this.saveData();

      // Gửi API xóa tất cả trận lên server MongoDB
      this._syncToServer(`${API_BASE}/matches`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': this.getAdminToken()
        }
      }, 'clearAllMatches');
    },

    getTeamOverview() {
      const matches = this.getMatches();
      const players = this.getPlayers ? this.getPlayers() : (this.data.players || []);

      let totalMatches = matches.length;
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let goalsFor = 0;
      let goalsAgainst = 0;

      matches.forEach(m => {
        const h = Number(m.homeScore) || 0;
        const a = Number(m.awayScore) || 0;
        goalsFor += h;
        goalsAgainst += a;

        if (h > a) wins++;
        else if (h === a) draws++;
        else losses++;
      });

      const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

      return {
        teamName: this.data.teamInfo?.name || 'FC TNT',
        slogan: this.data.teamInfo?.slogan || 'Đá hết mình - Thắng cùng mừng, Thua cùng uống',
        totalPlayers: players.length,
        totalMatches,
        wins,
        draws,
        losses,
        goalsFor,
        goalsAgainst,
        goalDifference: goalsFor - goalsAgainst,
        winRate
      };
    }
  };
})(typeof self !== 'undefined' ? self : this);
