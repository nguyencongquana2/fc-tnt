/**
 * FC TNT - Poster Core Submodule (js/poster/poster-core.js)
 * Quản lý trạng thái poster (tỉ lệ 1:1 / 9:16, bộ màu, tùy chọn hiển thị),
 * mở/đóng Modal (#poster-generator-modal), tải trước ảnh và chia chỗ giữa mặt sân với phần thông tin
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

  const PosterCoreMixin = {
    currentMatchId: null,
    aspectRatio: '1:1', // '1:1' (1080x1080) | '9:16' (1080x1920)
    theme: 'green',     // 'green' | 'gold' | 'red' | 'night'
    options: {
      showMotm: true,
      showScorers: true,
      showAssists: true,
      showLineup: true,
      showSlogan: true
    },
    cachedImages: new Map(),
    renderTurn: 0,

    bindEvents() {
      // Ratio buttons
      document.querySelectorAll('.poster-ratio-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.poster-ratio-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.aspectRatio = btn.getAttribute('data-ratio') || '1:1';
          this.renderPoster();
        });
      });

      // Theme buttons
      document.querySelectorAll('.poster-theme-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.poster-theme-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.theme = btn.getAttribute('data-theme');
          this.renderPoster();
        });
      });

      // Option checkboxes
      const optionKeys = ['showMotm', 'showScorers', 'showAssists', 'showLineup', 'showSlogan'];
      optionKeys.forEach(key => {
        const el = document.getElementById(`poster-opt-${key}`);
        if (el) {
          el.addEventListener('change', (e) => {
            this.options[key] = e.target.checked;
            this.renderPoster();
          });
        }
      });
    },

    openPosterModal(matchId) {
      this.currentMatchId = matchId;
      const match = window.stateManager ? window.stateManager.getMatchById(matchId) : null;
      if (!match) {
        showToast('Không tìm thấy dữ liệu trận đấu.', 'error');
        return;
      }

      const modal = document.getElementById('poster-generator-modal');
      if (modal) {
        modal.classList.add('active');
        // Đồng bộ trạng thái controls
        document.querySelectorAll('.poster-ratio-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-ratio') === this.aspectRatio);
        });
        document.querySelectorAll('.poster-theme-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-theme') === this.theme);
        });
        
        const optionKeys = ['showMotm', 'showScorers', 'showAssists', 'showLineup', 'showSlogan'];
        optionKeys.forEach(key => {
          const el = document.getElementById(`poster-opt-${key}`);
          if (el) el.checked = Boolean(this.options[key]);
        });

        this.renderPoster();
      }
    },

    closePosterModal() {
      const modal = document.getElementById('poster-generator-modal');
      if (modal) modal.classList.remove('active');
    },

    async preloadImage(url) {
      if (!url) return null;
      if (this.cachedImages.has(url)) return this.cachedImages.get(url);

      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.cachedImages.set(url, img);
          resolve(img);
        };
        img.onerror = () => {
          resolve(null);
        };
        img.src = url;
      });
    },

    /** Ảnh của cầu thủ; chưa có hoặc tải lỗi thì dùng áo đấu mang số của người đó. */
    async loadPlayerImage(player) {
      const { avatarOf } = root.TNTGuestJersey;
      return await this.preloadImage(avatarOf(player)) || this.preloadImage(avatarOf({ ...player, avatar: '' }));
    },

    /** Số liệu cả đội trong trận và các cầu thủ xuất sắc nhất (bằng điểm thì có nhiều người). */
    readMatchPlayers(match) {
      const players = (match.playerStats || []).map(ps => {
        const player = window.stateManager.getPlayerById(ps.playerId);
        return {
          id: ps.playerId,
          player,
          name: player?.name || 'Cầu thủ',
          rating: Number(ps.rating) || 0,
          goals: Number(ps.goals) || 0,
          assists: Number(ps.assists) || 0
        };
      });
      const motmIds = root.TNTPlayerStats.motmPlayerIds(match);
      return { players, motm: players.filter(p => motmIds.includes(p.id)) };
    },

    async renderPoster() {
      const canvas = document.getElementById('poster-canvas');
      const match = window.stateManager.getMatchById(this.currentMatchId);
      if (!canvas || !match) return;

      const turn = ++this.renderTurn;
      const teamInfo = window.stateManager.data?.teamInfo || {};
      const teamName = teamInfo.name || 'FC TNT';
      const { players, motm } = this.readMatchPlayers(match);
      const colors = this.themeColors();
      const isStory = this.aspectRatio === '9:16';

      const letters = [teamName, teamInfo.slogan, match.opponent, match.venue, ...players.map(p => p.name)].join('');
      const [logo, motmImages] = await Promise.all([
        this.preloadImage(`/assets/images/${colors.logo}.webp`),
        Promise.all(motm.slice(0, 2).map(p => this.loadPlayerImage(p.player))),
        this.loadFonts(`${letters}Xuất sắc nhất trận điểm bàn Ghi Kiến tạo Đội hình 0123456789`)
      ]);
      if (turn !== this.renderTurn) return; // người dùng đã đổi lựa chọn trong lúc tải ảnh

      const width = 1080;
      const height = isStory ? 1920 : 1080;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      // Story bị giao diện của Facebook, TikTok che ở đầu và cuối ảnh nên chừa nhiều hơn
      const headerY = isStory ? 130 : 56;
      const bottomSpace = isStory ? 150 : 52;
      const minPitch = isStory ? 760 : 510;
      const content = { players, motm, motmImages, slogan: teamInfo.slogan, isStory };
      const sheet = this.layoutSheet(ctx, content, colors, isStory ? 1.2 : 1, height - bottomSpace - minPitch);
      const pitchHeight = height - bottomSpace - sheet.height;

      ctx.fillStyle = colors.sheet;
      ctx.fillRect(0, 0, width, height);
      this.drawPitch(ctx, width, pitchHeight, colors);
      const headerBottom = this.drawHeader(ctx, width, headerY, match, logo, colors);
      this.drawScore(ctx, width, headerBottom + 40, pitchHeight - 64, match, teamName, colors);
      sheet.blocks.forEach(block => block.draw(pitchHeight + block.top));
    }
  };

  root.TNTPosterMixins = root.TNTPosterMixins || {};
  root.TNTPosterMixins.core = PosterCoreMixin;

})(typeof window !== 'undefined' ? window : this);
