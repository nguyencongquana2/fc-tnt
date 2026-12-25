/**
 * Matches Module - AI Match Rating & Review Coordinator (js/matches/matches-ai.js)
 * Quản lý Modal Chấm Điểm AI (#ai-match-rating-modal), kết nối Gemini API & áp dụng rating vào trận đấu
 * - utils/matchRating.js: bộ chấm điểm theo luật, dùng chung với máy chủ (chạy ngay trên máy khi mất kết nối)
 * - js/matches/matches-ai-review.js: Điều khiển UI bảng nhận xét phong độ từng cầu thủ
 */

(function (root) {
  'use strict';

  root.matchesModule = root.matchesModule || {};

  function showToast(msg, type = 'info') {
    if (root.TNT && root.TNT.ui && typeof root.TNT.ui.showToast === 'function') {
      root.TNT.ui.showToast(msg, type);
    } else if (typeof root.showToast === 'function') {
      root.showToast(msg, type);
    }
  }

  const escapeHtml = root.escapeHtml || (str => (str == null ? '' : String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')));

  Object.assign(root.matchesModule, {
    currentAiRatingData: null,

    openAiRatingModal(matchId) {
      if (!window.stateManager || !window.stateManager.isAdmin) {
        showToast('🔒 Hãy đăng nhập Quản trị viên để sử dụng AI chấm điểm!', 'info');
        return;
      }

      const m = window.stateManager ? window.stateManager.getMatchById(matchId || this.currentMatchId) : null;
      if (!m) return;
      this.currentMatchId = m.id;

      const modal = document.getElementById('ai-match-rating-modal');
      if (!modal) return;

      // Hiển thị pill tóm tắt thông tin trận
      const contextPill = document.getElementById('ai-match-context-pill');
      const teamInfo = window.stateManager?.data?.teamInfo;
      const playerStats = m.playerStats || [];
      const startersCount = playerStats.filter(ps => ps.isStarter !== false).length;
      const subsCount = playerStats.filter(ps => ps.isStarter === false).length;

      if (contextPill) {
        contextPill.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
            <div>
              <span style="font-weight: 800; color: var(--text-strong); font-size: 1.05rem;">
                ${window.escapeHtml(teamInfo?.name || 'FC TNT')} <span style="color: var(--accent-emerald);">${m.homeScore}</span> - <span style="color: var(--text-red);">${m.awayScore}</span> ${window.escapeHtml(m.opponent)}
              </span>
              <span style="font-size: max(0.8rem, var(--text-min)); color: var(--text-dim); margin-left: 0.5rem;">
                <svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg> ${window.escapeHtml(window.formatDay(m.date))} • Sơ đồ 3-1-2 • ${startersCount} đá chính • ${subsCount} dự bị
              </span>
            </div>
            <div style="font-size: max(0.78rem, var(--text-min)); background: var(--tint-strong); padding: 0.2rem 0.6rem; border-radius: 999px; color: var(--accent-gold);">
              ${m.result === 'WIN' ? '<svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg> Thắng' : m.result === 'LOSS' ? '<svg class="icon" aria-hidden="true"><use href="#i-heart-broken"/></svg> Thua' : '<svg class="icon" aria-hidden="true"><use href="#i-heart-handshake"/></svg> Hòa'}
            </div>
          </div>
        `;
      }

      // Load saved API Key if any
      const savedKey = localStorage.getItem('gemini_api_key') || '';
      const keyInput = document.getElementById('ai-user-gemini-key');
      if (keyInput) keyInput.value = savedKey;

      // Reset Steps
      const inputStep = document.getElementById('ai-rating-input-step');
      const loadingState = document.getElementById('ai-rating-loading-state');
      const resultStep = document.getElementById('ai-rating-result-step');
      const btnApply = document.getElementById('btn-apply-ai-ratings');

      if (inputStep) inputStep.style.display = 'block';
      if (loadingState) loadingState.style.display = 'none';
      if (resultStep) resultStep.style.display = 'none';
      if (btnApply) btnApply.style.display = 'none';

      // Giữ nội dung đang viết dở của chính trận này; trận khác thì bắt đầu lại từ diễn biến của trận đó
      const textarea = document.getElementById('ai-match-narration-input');
      if (textarea && (this.aiNarrationMatchId !== m.id || !textarea.value.trim())) {
        const events = this.getLiveEventLog(m.id);
        textarea.value = events ? this.buildLiveNarration(m, events) : (m.note || '');
        this.aiNarrationMatchId = m.id;
      }

      modal.classList.add('active');
    },

    closeAiRatingModal() {
      const modal = document.getElementById('ai-match-rating-modal');
      if (modal) modal.classList.remove('active');
      this.currentAiRatingData = null;
      this.aiRatingRequest = null;
    },

    saveGeminiKey() {
      const keyInput = document.getElementById('ai-user-gemini-key');
      const val = (keyInput ? keyInput.value : '').trim();
      if (val) {
        localStorage.setItem('gemini_api_key', val);
        showToast('✅ Đã lưu Gemini API Key trên trình duyệt của bạn!', 'success');
      } else {
        localStorage.removeItem('gemini_api_key');
        showToast('Đã xóa Gemini API Key (Hệ thống sẽ dùng AI mặc định)', 'info');
      }
    },

    insertAiSample(type) {
      const textarea = document.getElementById('ai-match-narration-input');
      if (!textarea) return;

      if (type === 'clear') {
        textarea.value = '';
        return;
      }

      const m = window.stateManager ? window.stateManager.getMatchById(this.currentMatchId) : null;
      const opponent = m ? m.opponent : 'đối thủ';

      let sample = '';
      if (type === 'win') {
        sample = `Hôm nay FC TNT có chiến thắng tưng bừng trước ${opponent}. 
{p_3} bắt rất chắc tay, cản phá 3 pha đối mặt xuất sắc giữ vững thế trận.
{p_1} leo biên dẻo, tạt bóng như đặt có 1 kiến tạo và phòng ngự bọc lót chắc chắn.
{p_6} đá thòng cực hay, không chiến và tranh chấp dũng mãnh.
{p_2} cầm nhịp tuyến giữa xuất sắc, chia bài đỉnh cao và có 2 kiến tạo.
{p_4} bứt tốc cánh phải lập cú đúp siêu phẩm, quấy phá hàng thủ đối phương.
{p_12} vào sân thay người đá năng nổ ghi 1 bàn ấn định chiến thắng.
Toàn đội đá pressing rực lửa, phối hợp ăn ý và tinh thần đoàn kết tuyệt vời!`;
      } else if (type === 'comeback') {
        sample = `Trận cầu kịch tính nghẹt thở trước ${opponent}.
Hiệp 1 đội bị dẫn trước do hàng thủ thoáng mất tập trung.
Sang hiệp 2 toàn đội vùng lên rực lửa:
{p_2} làm chủ hoàn toàn tuyến giữa, chọc khe cho {p_4} bứt tốc ghi bàn rút ngắn tỉ số.
Tiếp đó {p_1} tạt bóng chuẩn xác để {p_14} đánh đầu gỡ hòa.
Phút cuối, {p_12} tung cú sút sấm sét ấn định màn lội ngược dòng cảm xúc.
{p_3} có 2 pha cứu thua mười mươi trong hiệp 2 giúp toàn đội giữ vững chiến thắng!`;
      } else if (type === 'draw') {
        sample = `Trận đấu giằng co kịch tính từng phút trước ${opponent}.
{p_4} mở tỉ số từ pha bứt tốc dứt điểm góc hẹp hiểm hóc.
{p_2} điều tiết nhịp độ và hỗ trợ phòng ngự tốt.
{p_1} và {p_10} tranh chấp quyết liệt ở 2 hành lang cánh.
{p_3} có nhiều pha bay người cản phá ấn tượng.
Cuối trận đối thủ ép sân và gỡ hòa đáng tiếc, hai đội chia điểm sau màn rượt đuổi tỉ số hấp dẫn.`;
      }
      // Dòng nhắc tới người không còn trong đội thì bỏ
      textarea.value = sample.split('\n').map(line => window.stateManager.fillPlayerNames(line)).filter(Boolean).join('\n');
    },

    editAiInput() {
      const inputStep = document.getElementById('ai-rating-input-step');
      const loadingState = document.getElementById('ai-rating-loading-state');
      const resultStep = document.getElementById('ai-rating-result-step');
      const btnApply = document.getElementById('btn-apply-ai-ratings');

      if (inputStep) inputStep.style.display = 'block';
      if (loadingState) loadingState.style.display = 'none';
      if (resultStep) resultStep.style.display = 'none';
      if (btnApply) btnApply.style.display = 'none';
    },

    async executeAiRating() {
      const m = window.stateManager ? window.stateManager.getMatchById(this.currentMatchId) : null;
      if (!m) return;

      const textarea = document.getElementById('ai-match-narration-input');
      const narration = (textarea ? textarea.value : '').trim();

      const playerStats = m.playerStats || [];
      if (playerStats.length === 0) {
        showToast('⚠️ Trận đấu chưa có danh sách cầu thủ ra sân để chấm điểm!', 'info');
        return;
      }

      const liveEvents = this.getLiveEventLog(m.id);

      // Prepare player list with details
      const playerList = playerStats.map(ps => {
        const p = window.stateManager ? window.stateManager.getPlayerById(ps.playerId) : null;
        return {
          id: ps.playerId,
          name: p ? p.name : ps.playerId,
          nickname: p ? p.nickname : '',
          number: p ? p.number : 0,
          position: p ? p.position : 'MF',
          isStarter: ps.isStarter !== false,
          pitchSlot: ps.pitchSlot,
          currentStats: {
            rating: ps.rating || 7.0,
            goals: ps.goals || 0,
            assists: ps.assists || 0,
            yellowCards: ps.yellowCards || 0,
            redCards: ps.redCards || 0,
            note: ps.note || ''
          }
        };
      });

      const apiKey = localStorage.getItem('gemini_api_key') || '';

      // Switch to Loading View
      const inputStep = document.getElementById('ai-rating-input-step');
      const loadingState = document.getElementById('ai-rating-loading-state');
      const resultStep = document.getElementById('ai-rating-result-step');
      const btnApply = document.getElementById('btn-apply-ai-ratings');

      if (inputStep) inputStep.style.display = 'none';
      if (loadingState) loadingState.style.display = 'block';
      if (resultStep) resultStep.style.display = 'none';
      if (btnApply) btnApply.style.display = 'none';

      const input = {
        matchInfo: {
          opponent: m.opponent,
          homeScore: m.homeScore,
          awayScore: m.awayScore,
          date: m.date,
          venue: m.venue,
          result: m.result
        },
        playerList,
        matchNarration: narration,
        liveEvents
      };
      const request = { matchId: m.id };
      this.aiRatingRequest = request;

      const result = await root.TNT.api.post('/ai/rate-match', { ...input, apiKey });
      if (this.aiRatingRequest !== request) return; // Đã đóng hoặc chuyển sang trận khác trong lúc chờ

      if (result.ok) {
        this.currentAiRatingData = { ...result.data, matchId: m.id };
      } else {
        console.warn('[Matches AI] Máy chủ không chấm được, dùng bộ chấm điểm trên máy:', result.error);
        showToast(`⚠️ ${result.error || 'Không kết nối được máy chủ'}. Đang dùng bộ chấm điểm có sẵn trên máy.`, 'info');
        this.currentAiRatingData = { ...root.TNTMatchRating.analyzeMatchWithNLP(input), matchId: m.id };
      }
      this.renderAiResultPreview(this.currentAiRatingData);
    },

    renderAiResultPreview(data) {
      const loadingState = document.getElementById('ai-rating-loading-state');
      const resultStep = document.getElementById('ai-rating-result-step');
      const btnApply = document.getElementById('btn-apply-ai-ratings');
      const btnEdit = document.getElementById('btn-edit-ai-narration');

      if (loadingState) loadingState.style.display = 'none';
      if (resultStep) resultStep.style.display = 'block';
      if (btnApply) btnApply.style.display = 'inline-flex';
      if (btnEdit) btnEdit.style.display = 'inline-flex';

      // Set Headline & Summary
      const headlineEl = document.getElementById('ai-result-headline');
      const summaryEl = document.getElementById('ai-result-summary');
      const sourceEl = document.getElementById('ai-source-label');

      if (headlineEl) headlineEl.innerText = data.matchHeadline || 'Tổng Quan Màn Trình Diễn';
      if (summaryEl) summaryEl.innerText = data.matchSummary || '';
      if (sourceEl) sourceEl.innerText = `Engine: ${data.source || 'FC TNT AI Intelligence'}`;

      // MOTM Spotlight
      const motmBox = document.getElementById('ai-result-motm-box');
      if (motmBox) {
        if (data.motmPlayerId) {
          const motmPlayer = window.stateManager ? window.stateManager.getPlayerById(data.motmPlayerId) : null;
          const motmRating = data.ratings?.find(r => r.playerId === data.motmPlayerId);
          if (motmPlayer && motmRating) {
            motmBox.innerHTML = `
              <div class="ai-motm-card">
                <div class="ai-motm-crown"><svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg> CẦU THỦ XUẤT SẮC NHẤT TRẬN (MOTM)</div>
                <div style="display: flex; align-items: center; gap: 0.75rem; margin-top: 0.35rem;">
                  <img src="${escapeHtml(motmPlayer.avatar)}" style="width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--accent-gold); object-fit: cover;">
                  <div>
                    <div style="font-weight: 800; font-size: 1.05rem; color: var(--text-strong);">${escapeHtml(motmPlayer.name)} #${motmPlayer.number}</div>
                    <div style="font-size: max(0.78rem, var(--text-min)); color: var(--accent-gold);">${motmPlayer.position} • "${escapeHtml(motmRating.note)}"</div>
                  </div>
                  <div style="margin-left: auto; font-family: var(--font-display); font-size: 1.6rem; font-weight: 900; color: var(--accent-gold);">
                    ${Number(motmRating.rating).toFixed(1)} <svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg>
                  </div>
                </div>
              </div>
            `;
          } else {
            motmBox.innerHTML = '';
          }
        } else {
          motmBox.innerHTML = '';
        }
      }

      // Player Ratings Preview List
      const previewContainer = document.getElementById('ai-rating-preview-list');
      const ratings = data.ratings || [];

      if (previewContainer) {
        previewContainer.innerHTML = ratings.map(r => {
          const p = window.stateManager ? window.stateManager.getPlayerById(r.playerId) : null;
          if (!p) return '';

          const ratingClass = typeof this.getRatingClass === 'function' ? this.getRatingClass(r.rating) : '';
          return `
            <div class="ai-player-row">
              <div style="display: flex; align-items: center; gap: 0.5rem; flex: 1.2; min-width: 150px;">
                <img src="${escapeHtml(p.avatar)}" style="width: 34px; height: 34px; border-radius: 50%; object-fit: cover;">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem; color: var(--text-strong);">${escapeHtml(p.name)} #${p.number}</div>
                  <div style="display: flex; align-items: center; gap: 0.35rem; margin-top: 0.1rem;">
                    <span style="font-size: max(0.7rem, var(--text-min)); color: var(--text-dim);">${p.position}</span>
                    ${r.tag ? `<span class="ai-role-tag-pill">${escapeHtml(r.tag)}</span>` : ''}
                  </div>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 0.5rem;">
                ${r.goals > 0 ? `<span class="ai-stat-badge stat-badge-goal"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> ${r.goals}</span>` : ''}
                ${r.assists > 0 ? `<span class="ai-stat-badge stat-badge-assist"><svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> ${r.assists}</span>` : ''}
                ${r.yellowCards > 0 ? `<span class="ai-stat-badge stat-badge-card" style="background: rgba(245,158,11,0.2); color: var(--text-amber);"><svg class="icon icon-fill tone-yellow" aria-hidden="true"><use href="#i-rectangle-vertical-f"/></svg> ${r.yellowCards}</span>` : ''}
                ${r.redCards > 0 ? `<span class="ai-stat-badge stat-badge-card" style="background: rgba(239,68,68,0.2); color: var(--text-red);"><svg class="icon icon-fill tone-red" aria-hidden="true"><use href="#i-rectangle-vertical-f"/></svg> ${r.redCards}</span>` : ''}
                
                <span class="sofa-rating-box ${ratingClass}" style="min-width: 38px; text-align: center; font-size: 0.88rem; font-weight: 900; padding: 0.2rem 0.45rem;">
                  ${Number(r.rating).toFixed(1)}
                </span>
              </div>

              <div class="ai-note-text" title="${escapeHtml(r.note)}">
                <svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg> ${escapeHtml(r.note)}
              </div>
            </div>
          `;
        }).join('');
      }
    },

    async applyAiRatingsToMatch() {
      if (!this.currentAiRatingData) return;

      const { matchId } = this.currentAiRatingData;
      const m = window.stateManager ? window.stateManager.getMatchById(matchId) : null;
      if (!m) return;

      const aiRatings = this.currentAiRatingData.ratings || [];
      const existingStats = m.playerStats || [];

      // Merge AI generated values into player stats
      const updatedStats = existingStats.map(ps => {
        const aiStat = aiRatings.find(r => r.playerId === ps.playerId);
        if (aiStat) {
          return {
            ...ps,
            rating: Number(aiStat.rating) || ps.rating || 7.0,
            goals: aiStat.goals !== undefined ? (Number(aiStat.goals) || 0) : (ps.goals || 0),
            assists: aiStat.assists !== undefined ? (Number(aiStat.assists) || 0) : (ps.assists || 0),
            yellowCards: aiStat.yellowCards !== undefined ? (Number(aiStat.yellowCards) || 0) : (ps.yellowCards || 0),
            redCards: aiStat.redCards !== undefined ? (Number(aiStat.redCards) || 0) : (ps.redCards || 0),
            note: aiStat.note || ps.note || ''
          };
        }
        return ps;
      });

      // Update match note with AI commentary if match note was empty
      const updatedNote = m.note || this.currentAiRatingData.matchHeadline || '';

      const saved = await root.TNT.ui.attempt(
        () => window.stateManager.updateMatch(matchId, { playerStats: updatedStats, note: updatedNote }),
        '🎉 Đã áp dụng toàn bộ điểm số & nhận xét AI vào sơ đồ sân 3-1-2!'
      );
      if (!saved) return;
      this.closeAiRatingModal();
      this.openMatchDetailModal(matchId); // Chấm ngay sau trận Live thì trang chi tiết chưa mở
    }
  });

})(typeof window !== 'undefined' ? window : this);
