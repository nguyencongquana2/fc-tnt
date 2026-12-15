/**
 * FC TNT - State Submodule: Players & Performance Stats (state-players.js)
 * Quản lý danh sách cầu thủ, avatar, tính toán thống kê phong độ & bảng vinh danh (Top Goals, Assists, MOTM)
 */

(function (root) {
  'use strict';

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.players = {
    getPlayers() {
      return this.data.players || [];
    },

    /**
     * Thay {p_1} bằng biệt danh và {#p_1} bằng số áo, để mã nguồn gửi xuống trình duyệt không chứa tên thật.
     * Trả về null nếu có cầu thủ không còn trong đội.
     */
    fillPlayerNames(template) {
      let isMissing = false;
      const text = template.replace(/\{(#?)(p_\d+)\}/g, (_match, hash, id) => {
        const player = this.getPlayerById(id);
        if (!player) isMissing = true;
        return hash ? player?.number : player?.nickname || player?.name;
      });
      return isMissing ? null : text;
    },

    getPlayerById(id) {
      return (this.data.players || []).find(p => p.id === id);
    },

    /** Ghép dữ liệu cầu thủ máy chủ vừa trả về vào danh sách đang có. */
    adoptPlayers(players) {
      (players || []).forEach(player => {
        const index = this.data.players.findIndex(p => p.id === player.id);
        if (index === -1 && player.name) this.data.players.push(player);
        else if (index !== -1) this.data.players[index] = { ...this.data.players[index], ...player };
      });
      this.syncCurrentPlayer();
      this.commit('players');
    },

    async addPlayer(player) {
      const result = await this.write('POST', '/players', player);
      this.assertSaved(result);
      this.adoptPlayers([result.data]);
      return result.data;
    },

    /** Chỉ gửi các trường cần đổi để không ghi đè phần người khác vừa sửa. */
    async updatePlayer(id, changes) {
      const result = await this.write('PUT', `/players/${encodeURIComponent(id)}`, changes);
      this.assertSaved(result);
      this.adoptPlayers([result.data]);
      return result.data;
    },

    async promotePlayer(id, changes) {
      const result = await this.write('POST', `/players/${encodeURIComponent(id)}/promote`, changes);
      this.assertSaved(result);
      this.adoptPlayers([result.data]);
      return result.data;
    },

    canEditPlayerAvatar(playerId) {
      return this.isAdmin || (this.isPlayerLoggedIn() && this.currentPlayer.id === playerId);
    },

    async updatePlayerAvatar(id, avatar) {
      const result = await this.write('PUT', `/players/${encodeURIComponent(id)}/avatar`, { avatar });
      this.assertSaved(result);
      this.adoptPlayers([{ id, avatar }]);
      return this.getPlayerById(id);
    },

    async deletePlayer(id) {
      const result = await this.write('DELETE', `/players/${encodeURIComponent(id)}`);
      this.assertSaved(result);
      this.data.players = this.data.players.filter(p => p.id !== id);
      this.commit('players');
    },

    // --- STATS & COMPUTATIONS ---
    getPlayerOverallStats(matches = this.getMatches()) {
      return root.TNTPlayerStats.computePlayerStats(this.getPlayers(), matches);
    },

    /** Kỳ tổng kết: 'all', 'YYYY' hoặc 'YYYY-MM' (xem utils/playerStats.js). */
    getLeaderboards(includeGuests = false, period = 'all') {
      const matches = root.TNTPlayerStats.filterMatchesByPeriod(this.getMatches(), period);
      const stats = this.getPlayerOverallStats(matches);
      return root.TNTPlayerStats.rankPlayerStats(
        includeGuests ? stats : stats.filter(s => !root.TNTGuestJersey.isGuestPlayer(s.player))
      );
    }
  };
})(typeof self !== 'undefined' ? self : this);
