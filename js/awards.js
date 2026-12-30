/**
 * FC TNT - Vinh danh: bảng điểm trung bình, ghi bàn, kiến tạo theo tháng, năm hoặc tất cả
 */

window.awardsModule = {
  // Kỳ tổng kết đang xem: 'month' | 'year' | 'all'; periodKey là 'YYYY-MM' hoặc 'YYYY' (rỗng = kỳ mới nhất)
  periodType: 'all',
  periodKey: '',
  PERIOD_STORAGE_KEY: 'fc_tnt_awards_period',

  init() {
    this.restorePeriod();
    this.bindPeriodControls();
    this.renderAwards();
  },

  restorePeriod() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.PERIOD_STORAGE_KEY) || 'null');
      if (saved && ['month', 'year', 'all'].includes(saved.type)) {
        this.periodType = saved.type;
        this.periodKey = String(saved.key || '');
      }
    } catch { /* bỏ qua giá trị hỏng */ }
  },

  bindPeriodControls() {
    document.querySelectorAll('.awards-period-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.periodType === this.periodType) return;
        this.periodType = btn.dataset.periodType;
        this.periodKey = ''; // đổi loại kỳ thì xem kỳ mới nhất
        this.onPeriodChanged();
      });
    });
    // Danh sách tháng/năm: mở bằng nút, chọn bằng chuột hoặc phím mũi tên + Enter, Esc để đóng
    const trigger = document.getElementById('awards-period-trigger');
    const list = document.getElementById('awards-period-list');
    if (!trigger || !list) return;

    trigger.addEventListener('click', () => this.togglePeriodList(list.hidden));
    trigger.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.togglePeriodList(true);
      }
    });
    list.addEventListener('click', e => {
      const option = e.target.closest('[role="option"]');
      if (option) this.choosePeriodKey(option.dataset.key);
    });
    list.addEventListener('keydown', e => {
      const options = [...list.querySelectorAll('[role="option"]')];
      const index = options.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        options[(index + step + options.length) % options.length]?.focus();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        options[e.key === 'Home' ? 0 : options.length - 1]?.focus();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (index >= 0) this.choosePeriodKey(options[index].dataset.key);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.togglePeriodList(false);
        trigger.focus();
      } else if (e.key === 'Tab') {
        this.togglePeriodList(false);
      }
    });
    document.addEventListener('click', e => {
      if (!list.hidden && !e.target.closest('#awards-period-picker')) this.togglePeriodList(false);
    });
  },

  togglePeriodList(open) {
    const trigger = document.getElementById('awards-period-trigger');
    const list = document.getElementById('awards-period-list');
    if (!trigger || !list) return;
    list.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) (list.querySelector('[aria-selected="true"]') || list.querySelector('[role="option"]'))?.focus();
  },

  choosePeriodKey(key) {
    this.togglePeriodList(false);
    document.getElementById('awards-period-trigger')?.focus();
    if (!key || key === this.periodKey) return;
    this.periodKey = key;
    this.onPeriodChanged();
  },

  onPeriodChanged() {
    try {
      localStorage.setItem(this.PERIOD_STORAGE_KEY, JSON.stringify({ type: this.periodType, key: this.periodKey }));
    } catch { /* trình duyệt chặn lưu trữ */ }
    window.TNT.pager.reset('leaderboard');
    this.renderAwards();
  },

  periodLabel(key) {
    const [year, month] = String(key).split('-');
    if (month) return `Tháng ${Number(month)}/${year}`;
    return year ? `Năm ${year}` : 'Tất cả';
  },

  /** Đồng bộ nút chọn và danh sách tháng/năm với dữ liệu trận hiện có; trả về kỳ cần tính. */
  syncPeriodControls() {
    const periods = window.TNTPlayerStats.listMatchPeriods(window.stateManager.getMatches());
    const options = this.periodType === 'month' ? periods.months : this.periodType === 'year' ? periods.years : [];
    if (this.periodType !== 'all' && !options.some(o => o.key === this.periodKey)) {
      this.periodKey = options[0] ? options[0].key : '';
    }

    document.querySelectorAll('.awards-period-btn').forEach(btn => {
      const active = btn.dataset.periodType === this.periodType;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const current = options.find(o => o.key === this.periodKey);
    const picker = document.getElementById('awards-period-picker');
    const list = document.getElementById('awards-period-list');
    if (picker && list) {
      const wasOpen = !list.hidden;
      picker.hidden = options.length === 0;
      document.getElementById('awards-period-current').textContent = current ? this.periodLabel(current.key) : '';
      document.getElementById('awards-period-current-count').textContent = current ? `${current.count} trận` : '';
      // Khóa kỳ chỉ gồm chữ số và '-' (từ listMatchPeriods) nên chèn thẳng vào HTML an toàn
      list.innerHTML = options.map(o => {
        const selected = o.key === this.periodKey;
        return `
          <li role="option" tabindex="-1" data-key="${o.key}" aria-selected="${selected}" class="awards-period-option${selected ? ' is-selected' : ''}">
            <span class="awards-period-option-label">${this.periodLabel(o.key)}</span>
            <span class="awards-period-count">${o.count} trận</span>
            <svg class="icon awards-period-check" aria-hidden="true"><use href="#i-check"/></svg>
          </li>`;
      }).join('');
      // Dữ liệu cập nhật realtime lúc danh sách đang mở: giữ nguyên trạng thái mở
      this.togglePeriodList(wasOpen && options.length > 0);
    }

    return current ? { period: current.key, label: this.periodLabel(current.key), count: current.count } : { period: 'all' };
  },

  renderAwards() {
    const { period, label, count } = this.syncPeriodControls();
    const leaderboards = window.stateManager.getLeaderboards(false, period);

    const subtitle = document.getElementById('awards-period-subtitle');
    if (subtitle) {
      subtitle.textContent = period === 'all'
        ? 'Tính trên tất cả các trận đã chấm điểm'
        : `Tổng kết ${label} • ${count} trận đã chấm điểm`;
    }
    const tableSubtitle = document.getElementById('full-stats-subtitle');
    if (tableSubtitle) {
      tableSubtitle.textContent = period === 'all'
        ? 'Xếp theo điểm trung bình, bằng điểm thì ai nhiều bàn hơn đứng trên'
        : `Xếp theo điểm trung bình, bằng điểm thì ai nhiều bàn hơn đứng trên • ${label}`;
    }
    // Tổng kết theo kỳ chỉ liệt kê người có ra sân trong kỳ đó
    if (period !== 'all') leaderboards.allStats = leaderboards.allStats.filter(s => s.matchesPlayed > 0);

    // 1. Render MVP (Cầu Thủ Xuất Sắc Nhất - Điểm TB Cao Nhất)
    this.renderCategoryPodiumAndList(
      'mvp-container',
      leaderboards.topRatings,
      'avgRating',
      '<svg class="icon icon-fill tone-gold" aria-hidden="true"><use href="#i-star-f"/></svg>',
      'Điểm TB',
      'mvp'
    );

    // 2. Render Vua Phá Lưới (Top Bàn Thắng)
    this.renderCategoryPodiumAndList(
      'scorers-container',
      leaderboards.topScorers,
      'totalGoals',
      '<svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg>',
      'Bàn',
      'scorer'
    );

    // 3. Render Vua Kiến Tạo (Top Kiến Tạo)
    this.renderCategoryPodiumAndList(
      'assists-container',
      leaderboards.topAssists,
      'totalAssists',
      '<svg class="icon" aria-hidden="true"><use href="#i-shoe"/></svg>',
      'Kiến tạo',
      'assist'
    );

    // 4. Render All-Stars Full Leaderboard Table
    this.renderFullStatsTable(leaderboards.allStats);
  },

  renderCategoryPodiumAndList(containerId, list, statKey, statIcon, statLabel, categoryType) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!list || list.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-dim);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;"><svg class="icon" aria-hidden="true"><use href="#i-chart-bar"/></svg></div>
          Chưa có đủ dữ liệu trận đấu để trao giải danh mục này.
        </div>
      `;
      return;
    }

    const top1 = list[0] || null;
    const top2 = list[1] || null;
    const top3 = list[2] || null;
    const restList = list.slice(3, 10); // Positions 4 to 10

    const isMvp = categoryType === 'mvp';
    const isScorer = categoryType === 'scorer';
    const isAssist = categoryType === 'assist';
    const rank1Crown = isScorer ? '<svg class="icon" aria-hidden="true"><use href="#i-flame"/></svg>' : (isAssist ? '<svg class="icon" aria-hidden="true"><use href="#i-target"/></svg>' : '<svg class="icon" aria-hidden="true"><use href="#i-crown"/></svg>');
    const rank1BaseLabel = isScorer ? '<svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> 1' : (isAssist ? '<svg class="icon" aria-hidden="true"><use href="#i-target"/></svg> 1' : '<svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg> 1');
    const unitText = isMvp ? 'Điểm' : (isScorer ? 'Bàn' : 'Kiến tạo');

    let podiumHtml = `
      <div class="podium-wrapper category-${categoryType}">
        <!-- Rank 2 -->
        ${top2 ? `
          <div class="podium-step rank-2" role="button" tabindex="0" onclick="window.playersModule.viewPlayerProfile('${top2.player.id}')" style="cursor: pointer;">
            <div class="podium-player-card">
              <div class="podium-avatar-wrap">
                <img class="podium-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(top2.player))}" alt="${window.escapeHtml(top2.player.name)}">
                <div class="podium-rank-badge">2</div>
              </div>
              <div class="podium-player-name">${window.escapeHtml(top2.player.nickname || top2.player.name)}</div>
              <div class="podium-player-stat stat-pill-${categoryType}">
                <span>${top2[statKey]}</span> <span>${statIcon}</span>
              </div>
            </div>
            <div class="podium-base"><svg class="icon tone-silver" aria-hidden="true"><use href="#i-medal"/></svg> 2</div>
          </div>
        ` : '<div class="podium-step rank-2"><div class="podium-base">-</div></div>'}

        <!-- Rank 1 (Champion) -->
        ${top1 ? `
          <div class="podium-step rank-1" role="button" tabindex="0" onclick="window.playersModule.viewPlayerProfile('${top1.player.id}')" style="cursor: pointer;">
            <div class="podium-player-card">
              <span class="podium-crown">${rank1Crown}</span>
              <div class="podium-avatar-wrap">
                <img class="podium-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(top1.player))}" alt="${window.escapeHtml(top1.player.name)}">
                <div class="podium-rank-badge">1</div>
              </div>
              <div class="podium-player-name podium-name-rank1">${window.escapeHtml(top1.player.nickname || top1.player.name)}</div>
              <div class="podium-player-stat stat-pill-${categoryType} stat-pill-hero">
                <span class="stat-num">${top1[statKey]}</span> <span class="stat-unit">${statIcon} ${unitText}</span>
              </div>
            </div>
            <div class="podium-base">${rank1BaseLabel}</div>
          </div>
        ` : '<div class="podium-step rank-1"><div class="podium-base">-</div></div>'}

        <!-- Rank 3 -->
        ${top3 ? `
          <div class="podium-step rank-3" role="button" tabindex="0" onclick="window.playersModule.viewPlayerProfile('${top3.player.id}')" style="cursor: pointer;">
            <div class="podium-player-card">
              <div class="podium-avatar-wrap">
                <img class="podium-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(top3.player))}" alt="${window.escapeHtml(top3.player.name)}">
                <div class="podium-rank-badge">3</div>
              </div>
              <div class="podium-player-name">${window.escapeHtml(top3.player.nickname || top3.player.name)}</div>
              <div class="podium-player-stat stat-pill-${categoryType}">
                <span>${top3[statKey]}</span> <span>${statIcon}</span>
              </div>
            </div>
            <div class="podium-base"><svg class="icon tone-bronze" aria-hidden="true"><use href="#i-medal"/></svg> 3</div>
          </div>
        ` : '<div class="podium-step rank-3"><div class="podium-base">-</div></div>'}
      </div>
    `;

    // Leaderboard List 4th downwards
    let listHtml = '';
    if (restList.length > 0) {
      listHtml = `
        <div class="leaderboard-list category-${categoryType}">
          ${restList.map((item, idx) => `
            <div class="leaderboard-row row-${categoryType}" role="button" tabindex="0" onclick="window.playersModule.viewPlayerProfile('${item.player.id}')" style="cursor: pointer;">
              <div class="row-left">
                <span class="rank-num">#${idx + 4}</span>
                <img class="row-avatar" src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(item.player))}" alt="${window.escapeHtml(item.player.name)}">
                <div class="row-info">
                  <h3>${window.escapeHtml(item.player.nickname || item.player.name)}</h3>
                  <span>${item.player.position} #${item.player.number} • ${item.matchesPlayed} trận</span>
                </div>
              </div>
              <div class="row-stat-badge stat-badge-${categoryType}">
                <span>${item[statKey]}</span> <span>${statIcon}</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    container.innerHTML = podiumHtml + listHtml;
  },

  renderFullStatsTable(allStats) {
    const tableBody = document.getElementById('full-stats-table-body');
    if (!tableBody) return;

    // Sort by rating desc
    const sorted = [...allStats].sort((a, b) => b.avgRating - a.avgRating || b.totalGoals - a.totalGoals);

    const view = window.TNT.pager.slice('leaderboard', sorted, { size: 10 });
    window.TNT.pager.show(tableBody.closest('table').parentElement, view, {
      noun: 'cầu thủ', onChange: () => this.renderFullStatsTable(allStats)
    });

    if (sorted.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 2rem; color: var(--text-dim);">Chưa có dữ liệu thống kê cầu thủ</td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = view.items.map((st, indexInPage) => {
      const index = view.offset + indexInPage;
      let rankBadge = `#${index + 1}`;
      if (index === 0) rankBadge = '<svg class="icon tone-gold" aria-hidden="true"><use href="#i-medal"/></svg> Top 1';
      else if (index === 1) rankBadge = '<svg class="icon tone-silver" aria-hidden="true"><use href="#i-medal"/></svg> Top 2';
      else if (index === 2) rankBadge = '<svg class="icon tone-bronze" aria-hidden="true"><use href="#i-medal"/></svg> Top 3';

      const displayName = (st.player.nickname && st.player.nickname.trim()) ? st.player.nickname.trim() : st.player.name;
      const realName = (st.player.name && st.player.name.trim() && st.player.name.trim().toLowerCase() !== displayName.toLowerCase()) ? st.player.name.trim() : '';

      return `
        <tr style="border-bottom: 1px solid var(--border-subtle); transition: background 0.2s;" onmouseover="this.style.background='var(--tint)'" onmouseout="this.style.background='transparent'">
          <td style="padding: 1rem; font-weight: 800; font-family: var(--font-display); color: ${index < 3 ? 'var(--accent-gold)' : 'var(--text-dim)'};">${rankBadge}</td>
          <td style="padding: 1rem;">
            <div style="display: flex; align-items: center; gap: 0.75rem; cursor: pointer;" role="button" tabindex="0" onclick="window.playersModule.viewPlayerProfile('${st.player.id}')">
              <img src="${window.escapeHtml(window.TNTGuestJersey.avatarOf(st.player))}" alt="" style="width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 1px solid var(--border-subtle);">
              <div>
                <div style="font-weight: 700; color: var(--text-strong);">${window.escapeHtml(displayName)}</div>
                <div style="font-size: max(0.75rem, var(--text-min)); color: var(--text-dim);">#${st.player.number} ${realName ? `• ${window.escapeHtml(realName)}` : `• ${st.player.position}`}</div>
              </div>
            </div>
          </td>
          <td style="padding: 1rem; text-align: center;"><span class="pos-tag pos-${(st.player.position || 'FW').toLowerCase()}">${st.player.position}</span></td>
          <td style="padding: 1rem; text-align: center; font-weight: 700;">${st.matchesPlayed}</td>
          <td style="padding: 1rem; text-align: center; font-weight: 800; color: var(--accent-ruby);">${st.totalGoals}</td>
          <td style="padding: 1rem; text-align: center; font-weight: 800; color: var(--accent-cyan);">${st.totalAssists}</td>
          <td style="padding: 1rem; text-align: center; font-weight: 800; color: var(--accent-gold);">${st.motmCount} <svg class="icon" aria-hidden="true"><use href="#i-trophy"/></svg></td>
          <td style="padding: 1rem; text-align: center; font-family: var(--font-display); font-size: 1.15rem; font-weight: 900; color: ${window.playersModule ? window.playersModule.getRatingColor(st.avgRating) : 'var(--accent-emerald)'};">
            ${st.avgRating > 0 ? st.avgRating : '--'}
          </td>
        </tr>
      `;
    }).join('');
  }
};

if (window.TNT) {
  window.TNT.register('awards', window.awardsModule);
}

