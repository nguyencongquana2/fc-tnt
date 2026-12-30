/**
 * FC TNT - Main Application Orchestrator & Dashboard (js/app.js - Facade)
 * Quản lý khởi tạo ứng dụng, điều hướng tab, trang chủ Dashboard & cấu hình hệ thống
 * Phân tách sub-modules chuyên biệt:
 * - js/app/app-auth.js: Quản lý đăng nhập PIN Admin, Thủ Quỹ, Cầu Thủ, đổi mật khẩu & cập nhật thanh header
 * - js/app/app-profile.js: Quản lý Modal hồ sơ cá nhân, cập nhật avatar, thông số thống kê & liên kết ví quỹ
 */

window.appModule = {
  currentTab: 'dashboard',

  /** Chưa đăng nhập thì chỉ có trang giới thiệu; các tính năng khởi động ngay khi có phiên đầu tiên. */
  init() {
    this.bindAuth();
    window.TNT.navigation.start();
    if (window.stateManager.hasAccess()) {
      this.start();
      return;
    }
    window.TNT.landing.show();
    window.TNT.bus.on('access:granted', () => this.start());
  },

  start() {
    window.TNT.landing.hide();
    this.bindNavigation();
    this.bindBackupRestore();
    this.bindTeamSettings();
    if (typeof this.bindProfileEvents === 'function') this.bindProfileEvents();
    if (typeof this.updateAuthUI === 'function') this.updateAuthUI();
    this.renderDashboard();

    // Initial render of sub-modules
    if (window.playersModule) window.playersModule.init();
    if (window.matchesModule) window.matchesModule.init();
    if (window.awardsModule) window.awardsModule.init();
    if (window.posterModule) window.posterModule.init();
    if (window.momentsModule) window.momentsModule.init();
    if (window.weatherModule) window.weatherModule.init();
    if (window.tacticsModule) window.tacticsModule.init();
    if (window.assistantModule) window.assistantModule.init();
    window.TNT.visits.start();

    window.stateManager.subscribe((_data, types) => this.onStateUpdated(types));

    // Khôi phục tab trước khi reload (Ưu tiên URL hash > LocalStorage > Dashboard)
    this.restoreActiveTab();
  },

  // Nhóm dữ liệu mà mỗi tab hiển thị. Tab đang ẩn không cần vẽ lại vì switchTab() sẽ vẽ khi mở.
  TAB_DATA: {
    dashboard: ['players', 'matches', 'team', 'auth'],
    players: ['players', 'matches', 'auth'],
    matches: ['players', 'matches', 'team', 'auth'],
    awards: ['players', 'matches'],
    moments: ['players', 'moments', 'auth'],
    tactics: ['tactics', 'auth']
  },

  onStateUpdated(types) {
    if (types.includes('auth') || types.includes('players')) this.updateAuthUI();
    if ((this.TAB_DATA[this.currentTab] || []).some(type => types.includes(type))) this.renderTab(this.currentTab);
  },

  renderTab(tabName) {
    if (tabName === 'dashboard') this.renderDashboard();
    if (tabName === 'awards') window.awardsModule.renderAwards();
    if (tabName === 'matches') window.matchesModule.renderMatches();
    if (tabName === 'players') window.playersModule.renderPlayers();
    if (tabName === 'moments') window.momentsModule.renderMoments();
    if (tabName === 'tactics') window.tacticsModule.renderPlaybookList();
  },

  restoreActiveTab() {
    // 1. Đọc từ URL hash (ví dụ: #moments hoặc #tab-moments)
    let initialTab = window.TNT.navigation.tabInUrl();

    // 2. Fallback đọc từ LocalStorage
    if (!initialTab) {
      try {
        const savedTab = localStorage.getItem('tnt_active_tab');
        if (savedTab && document.getElementById(`tab-${savedTab}`)) {
          initialTab = savedTab;
        }
      } catch (e) {
        console.warn('[App] Không thể đọc active tab từ LocalStorage:', e.message);
      }
    }

    // 3. Nếu có tab hợp lệ khác dashboard, kích hoạt ngay tab đó
    if (initialTab && initialTab !== 'dashboard') {
      this.switchTab(initialTab, { noScroll: true });
    }
  },

  bindNavigation() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        this.switchTab(targetTab);
      });
    });
  },

  switchTab(tabName, options = {}) {
    if (!tabName) return;
    this.currentTab = tabName;

    // Lưu tab vào LocalStorage để reload trang vẫn giữ nguyên
    try {
      localStorage.setItem('tnt_active_tab', tabName);
    } catch (e) {
      console.warn('[App] Không thể lưu active tab vào LocalStorage:', e.message);
    }

    // Ghi vào lịch sử trình duyệt để nút Back về được tab trước, và để bookmark, tải lại trang
    if (!options.skipHash) window.TNT.navigation.goToTab(tabName);

    // Update Tab Buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
      if (btn.getAttribute('data-tab') === tabName) {
        btn.classList.add('active');
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.classList.remove('active');
        btn.removeAttribute('aria-current');
      }
    });

    // Cập nhật trạng thái active cho nút Sổ Quỹ Đội trên thanh điều hướng
    const fundsNavBtn = document.getElementById('btn-open-funds');
    if (fundsNavBtn) {
      if (tabName === 'funds') {
        fundsNavBtn.classList.add('active');
        fundsNavBtn.style.boxShadow = '0 0 16px rgba(245, 158, 11, 0.6)';
      } else {
        fundsNavBtn.classList.remove('active');
        fundsNavBtn.style.boxShadow = '';
      }
    }

    // Update Tab Content Panels
    document.querySelectorAll('.tab-content').forEach(panel => {
      if (panel.id === `tab-${tabName}`) {
        panel.classList.add('active');
      } else {
        panel.classList.remove('active');
      }
    });

    // Refresh view data when switching
    this.renderTab(tabName);
    if (tabName === 'tactics') window.tacticsModule.initCanvas();
    if (tabName === 'weather' && window.weatherModule) {
      window.weatherModule.render7DayCards();
      window.weatherModule.renderDayDetail();
    }
    if (tabName === 'funds' && window.TNT && window.TNT.funds && typeof window.TNT.funds.renderFundsPage === 'function') {
      window.TNT.funds.renderFundsPage();
    }

    // Bắn sự kiện chuyển tab cho hệ thống hiệu ứng & animation
    window.dispatchEvent(new CustomEvent('tabChanged', { detail: { tab: tabName } }));
    if (window.TNT && window.TNT.events) {
      window.TNT.events.emit('tab:changed', tabName);
    }

    if (!options.noScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  renderDashboard() {
    if (!window.stateManager) return;
    const overview = window.stateManager.getTeamOverview();
    const leaderboards = window.stateManager.getLeaderboards();

    this.renderMySummary();
    if (window.weatherModule) {
      window.weatherModule.renderDashboardWidget();
    }

    // Update Team Hero Info
    const heroName = document.getElementById('hero-team-name-text');
    const heroSlogan = document.getElementById('hero-team-slogan-text');
    if (heroName) heroName.innerText = overview.teamName;
    if (heroSlogan) heroSlogan.innerText = `"${overview.slogan}"`;

    // Update Stat Cards
    const totalMatchesEl = document.getElementById('dash-total-matches');
    const winRateEl = document.getElementById('dash-win-rate');
    const totalGoalsEl = document.getElementById('dash-total-goals');
    const totalPlayersEl = document.getElementById('dash-total-players');

    if (totalMatchesEl) totalMatchesEl.innerText = overview.totalMatches;
    if (winRateEl) {
      winRateEl.innerHTML = `${overview.winRate}% <span class="stat-record">(${overview.wins}T-${overview.draws}H-${overview.losses}B)</span>`;
      winRateEl.title = `${overview.wins} thắng, ${overview.draws} hòa, ${overview.losses} thua`;
    }
    if (totalGoalsEl) totalGoalsEl.innerText = `${overview.goalsFor}`;
    const goalsDescEl = document.getElementById('dash-goals-desc');
    if (goalsDescEl) goalsDescEl.innerText = `Thủng lưới ${overview.goalsAgainst} bàn`;
    if (totalPlayersEl) totalPlayersEl.innerText = overview.totalPlayers;

    // Update Dashboard Mini Spotlight (Top MVP, Top Scorer, Top Assist)
    const mvpSpotlight = document.getElementById('dash-mvp-spotlight');
    const scorerSpotlight = document.getElementById('dash-scorer-spotlight');
    const assistSpotlight = document.getElementById('dash-assist-spotlight');

    const topMVP = leaderboards.topRatings[0];
    const topScorer = leaderboards.topScorers[0];
    const topAssist = leaderboards.topAssists[0];

    if (mvpSpotlight) {
      if (topMVP) {
        mvpSpotlight.innerHTML = `
          <div class="spotlight-player-row">
            <div class="spotlight-avatar-box wrap-mvp">
              <img src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(topMVP.player))}" alt="${window.escapeHtml(topMVP.player.name)}">
              <span class="spotlight-avatar-crown"><svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg></span>
            </div>
            <div class="spotlight-player-info">
              <div class="spotlight-player-name">${window.escapeHtml(topMVP.player.nickname || topMVP.player.name)}</div>
              <div class="spotlight-player-sub">${window.escapeHtml(topMVP.player.position || 'MF')} #${window.escapeHtml(topMVP.player.number || 0)} • ${topMVP.matchesPlayed} trận</div>
            </div>
            <div class="spotlight-stat-pill badge-mvp">
              <span class="stat-val">${topMVP.avgRating}</span>
              <span class="stat-icon"><svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg> Điểm</span>
            </div>
          </div>
        `;
      } else {
        mvpSpotlight.innerHTML = '<div class="spotlight-empty-hint">Chưa có dữ liệu chấm điểm trận đấu</div>';
      }
    }

    if (scorerSpotlight) {
      if (topScorer) {
        scorerSpotlight.innerHTML = `
          <div class="spotlight-player-row">
            <div class="spotlight-avatar-box wrap-scorer">
              <img src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(topScorer.player))}" alt="${window.escapeHtml(topScorer.player.name)}">
              <span class="spotlight-avatar-crown"><svg class="icon" aria-hidden="true"><use href="#i-flame"/></svg></span>
            </div>
            <div class="spotlight-player-info">
              <div class="spotlight-player-name">${window.escapeHtml(topScorer.player.nickname || topScorer.player.name)}</div>
              <div class="spotlight-player-sub">${window.escapeHtml(topScorer.player.position || 'FW')} #${window.escapeHtml(topScorer.player.number || 0)} • ${topScorer.matchesPlayed} trận</div>
            </div>
            <div class="spotlight-stat-pill badge-scorer">
              <span class="stat-val">${topScorer.totalGoals}</span>
              <span class="stat-icon"><svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> Bàn</span>
            </div>
          </div>
        `;
      } else {
        scorerSpotlight.innerHTML = '<div class="spotlight-empty-hint">Chưa có bàn thắng nào được ghi</div>';
      }
    }

    if (assistSpotlight) {
      if (topAssist) {
        assistSpotlight.innerHTML = `
          <div class="spotlight-player-row">
            <div class="spotlight-avatar-box wrap-assist">
              <img src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(topAssist.player))}" alt="${window.escapeHtml(topAssist.player.name)}">
              <span class="spotlight-avatar-crown"><svg class="icon" aria-hidden="true"><use href="#i-target"/></svg></span>
            </div>
            <div class="spotlight-player-info">
              <div class="spotlight-player-name">${window.escapeHtml(topAssist.player.nickname || topAssist.player.name)}</div>
              <div class="spotlight-player-sub">${window.escapeHtml(topAssist.player.position || 'MF')} #${window.escapeHtml(topAssist.player.number || 0)} • ${topAssist.matchesPlayed} trận</div>
            </div>
            <div class="spotlight-stat-pill badge-assist">
              <span class="stat-val">${topAssist.totalAssists}</span>
              <span class="stat-icon"><svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg> Kiến tạo</span>
            </div>
          </div>
        `;
      } else {
        assistSpotlight.innerHTML = '<div class="spotlight-empty-hint">Chưa có đường kiến tạo nào</div>';
      }
    }

    // Render Recent Matches preview on dashboard
    const recentMatchesContainer = document.getElementById('dash-recent-matches');
    if (recentMatchesContainer) {
      const recentMatches = window.stateManager.getMatches().slice(0, 2);
      if (recentMatches.length === 0) {
        recentMatchesContainer.innerHTML = '<p style="color: var(--text-dim);">Chưa có trận đấu nào gần đây.</p>';
      } else {
        // Kết quả ghi cả bằng chữ, không chỉ bằng màu
        const outcomeOf = m => m.homeScore > m.awayScore ? ['is-win', 'Thắng'] : m.homeScore === m.awayScore ? ['is-draw', 'Hòa'] : ['is-loss', 'Thua'];
        recentMatchesContainer.innerHTML = recentMatches.map(m => {
          const [outcomeClass, outcomeText] = outcomeOf(m);
          return `
          <div class="recent-match-row ${outcomeClass}" onclick="window.matchesModule.openMatchDetailModal('${window.escapeHtml(m.id)}')">
            <div class="recent-match-info">
              <div style="font-weight: 700; color: var(--text-strong);">vs ${window.escapeHtml(m.opponent)}</div>
              <div style="font-size: max(0.75rem, var(--text-min)); color: var(--text-dim);">${window.escapeHtml(window.formatDay(m.date))} • ${window.escapeHtml(m.venue)}</div>
            </div>
            <div class="recent-match-score">
              <span class="recent-match-result"><strong>${m.homeScore} - ${m.awayScore}</strong><small>${outcomeText}</small></span>
              <span class="btn btn-secondary btn-sm" role="button" tabindex="0" aria-label="${window.stateManager.isAdmin ? 'Chấm điểm' : 'Xem trận'} gặp ${window.escapeHtml(m.opponent)}">${window.stateManager.isAdmin ? 'Chấm điểm' : 'Xem trận'} →</span>
            </div>
          </div>
        `;
        }).join('');
      }
    }
  },

  bindBackupRestore() {
    const exportBtn = document.getElementById('export-data-btn');
    exportBtn?.addEventListener('click', async () => {
      exportBtn.disabled = true;
      await window.TNT.ui.attempt(async () => {
        const blob = new Blob([await window.stateManager.exportBackup()], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const teamName = (window.stateManager.data.teamInfo?.name || 'FC').replace(/\s+/g, '_');
        a.href = url;
        a.download = `FC_TNT_${teamName}_${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }, '📁 Đã xuất file sao lưu. File có số điện thoại và tài khoản ngân hàng của anh em, hãy giữ kín.');
      exportBtn.disabled = false;
    });

    const importInput = document.getElementById('import-file-input');
    const importBtn = document.getElementById('import-data-btn');
    if (!importBtn || !importInput) return;
    importBtn.addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
      const file = importInput.files[0];
      importInput.value = '';
      if (!file) return;
      if (!await window.TNT.ui.confirm(`Khôi phục dữ liệu từ "${file.name}"?\n\nHồ sơ cầu thủ, trận đấu, khoảnh khắc và chiến thuật có trong file sẽ trở về như lúc sao lưu. Mật khẩu, số dư quỹ và các khoản đã nộp hiện tại được giữ nguyên.\n\nNếu file có số dư của cầu thủ không còn trong đội thì cần mở khóa thêm quyền Thủ quỹ.`, { title: 'Khôi phục dữ liệu', okText: 'Khôi phục' })) return;

      importBtn.disabled = true;
      await window.TNT.ui.attempt(async () => {
        const { restored, skipped } = await window.stateManager.importBackup(await file.text());
        const summary = `${restored.players} cầu thủ, ${restored.matches} trận đấu, ${restored.moments} khoảnh khắc, ${restored.tactics} chiến thuật`;
        window.showToast(`Đã khôi phục ${summary}.`);
        if (skipped.length > 0) {
          console.warn('[App] Các mục không khôi phục được:', skipped);
          window.showToast(`Bỏ qua ${skipped.length} mục không hợp lệ trong file.`, 'warning');
        }
      });
      importBtn.disabled = false;
    });
  },

  bindTeamSettings() {
    const editTeamBtn = document.getElementById('edit-team-btn');
    const teamModal = document.getElementById('team-modal');
    const teamForm = document.getElementById('team-form');

    if (editTeamBtn && teamModal) {
      editTeamBtn.addEventListener('click', () => {
        if (!window.stateManager.isAdmin) {
          window.showToast('Chỉ Quản trị viên mới có quyền đổi thông tin đội.', 'error');
          return;
        }
        const info = window.stateManager.data.teamInfo;
        document.getElementById('team-name-input').value = info.name || '';
        document.getElementById('team-slogan-input').value = info.slogan || '';
        teamModal.classList.add('active');
      });
    }

    if (teamForm) {
      teamForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!window.stateManager.isAdmin) {
          window.showToast('Chỉ Quản trị viên mới có quyền đổi thông tin đội.', 'error');
          return;
        }
        const name = document.getElementById('team-name-input').value.trim();
        const slogan = document.getElementById('team-slogan-input').value.trim();
        if (!name) {
          window.showToast('Vui lòng nhập tên đội bóng.', 'error');
          return;
        }

        const saved = await window.TNT.ui.attempt(
          () => window.stateManager.updateTeamInfo({ name, slogan }), 'Đã lưu thông tin đội bóng.'
        );
        if (saved) document.getElementById('team-modal').classList.remove('active');
      });
    }
  }
};

// Hợp nhất các sub-modules vào appModule (Facade Pattern)
if (typeof window !== 'undefined' && window.TNTAppMixins) {
  Object.assign(
    window.appModule,
    window.TNTAppMixins.auth,
    window.TNTAppMixins.profile
  );
}

if (typeof window !== 'undefined' && window.TNT) {
  window.TNT.register('app', window.appModule);
}

// Start app on DOM Loaded
document.addEventListener('DOMContentLoaded', () => {
  if (window.TNT && !window.TNT.app) {
    window.TNT.register('app', window.appModule);
  }
  window.appModule.init();
});
