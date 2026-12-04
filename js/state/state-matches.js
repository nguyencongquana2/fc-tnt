/**
 * FC TNT - State Submodule: Matches & Team Overview (state-matches.js)
 * Quản lý lịch sử trận đấu, ghi nhận kết quả và tính toán phong độ toàn đội
 */

(function (root) {
  'use strict';

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.matches = {
    getMatches() {
      return [...this.data.matches].sort((a, b) => new Date(b.date) - new Date(a.date));
    },

    getMatchById(id) {
      return (this.data.matches || []).find(m => m.id === id);
    },

    /** Nhận bản trận đấu máy chủ vừa trả về. */
    adoptMatch(match) {
      const index = this.data.matches.findIndex(m => m.id === match.id);
      if (index === -1) this.data.matches.unshift(match);
      else this.data.matches[index] = match;
      this.commit('matches');
      return match;
    },

    async addMatch(match) {
      // Mã cố định: bấm lưu lại sau khi mất phản hồi mạng thì máy chủ nhận ra trận đã lưu, không tạo trùng.
      const newMatch = { ...match, id: match.id || `m_${Date.now()}` };
      let result = await this.write('POST', '/matches', newMatch);
      if (result.status === 0) result = await this.write('POST', '/matches', newMatch);
      this.assertSaved(result);
      return this.adoptMatch(result.data);
    },

    /**
     * Sửa trận: hiển thị ngay, gửi đúng các trường vừa đổi, hoàn lại nếu máy chủ từ chối.
     * Các lần sửa liên tiếp của một trận được gửi lần lượt để bản cũ không ghi đè bản mới.
     */
    async updateMatch(id, changes) {
      const current = this.getMatchById(id);
      if (!current) throw new Error('Không tìm thấy trận đấu!');

      this._matchEdits = this._matchEdits || new Map();
      const edits = this._matchEdits.get(id) || { confirmed: current, queue: Promise.resolve() };
      this._matchEdits.set(id, edits);

      this.markChanged();
      this.adoptMatch({ ...current, ...changes });

      const request = edits.queue.then(() => this.write('PUT', `/matches/${encodeURIComponent(id)}`, changes));
      edits.queue = request;
      const result = await request;

      if (result.ok) edits.confirmed = result.data;
      if (edits.queue === request) {
        this._matchEdits.delete(id);
        this.adoptMatch(edits.confirmed);
      }
      this.assertSaved(result);
      return result.data;
    },

    async deleteMatch(id) {
      const result = await this.write('DELETE', `/matches/${encodeURIComponent(id)}`);
      this.assertSaved(result);
      this.data.matches = this.data.matches.filter(m => m.id !== id);
      this.commit('matches');
    },

    async clearAllMatches() {
      const result = await this.write('DELETE', '/matches');
      this.assertSaved(result);
      this.data.matches = [];
      this.commit('matches');
    },

    // =========================================================================
    // TIỀN SÂN: trạng thái "đã nộp" do máy chủ giữ, client chỉ gửi đúng thay đổi của mình
    // =========================================================================

    async _changeFinance(method, id, action, body) {
      const result = await this.write(method, `/matches/${encodeURIComponent(id)}/finance${action}`, body);
      this.assertSaved(result);
      return this.adoptMatch(result.data);
    },

    saveMatchFinance(id, finance) {
      return this._changeFinance('PUT', id, '', finance);
    },

    setMatchPayment(id, playerId, isPaid) {
      return this._changeFinance('PATCH', id, '/toggle-payment', { playerId, isPaid });
    },

    setAllMatchPayments(id, isPaid) {
      return this._changeFinance('PATCH', id, '/payments', { isPaid });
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
