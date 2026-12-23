/**
 * FC TNT Moments - Sidebars Submodule (js/moments/moments-sidebar.js)
 * Hai cột hai bên bảng tin trên màn hình rộng (từ 1200px):
 * - Trái: tìm kiếm, danh mục kèm số bài, dòng thời gian theo năm/tháng
 * - Phải: ngày này năm xưa, sinh nhật sắp tới, trận gần nhất, tường ảnh, nổi bật
 * Bảng tin chỉ tải từng trang 20 bài, nên các cột này dùng bản tóm tắt mọi bài từ GET /api/moments/overview.
 */

window.momentsModule = window.momentsModule || {};

(function (moments) {
  'use strict';

  const WIDE_QUERY = '(min-width: 1200px)'; // Khớp với css/moments.css
  const DAY_MS = 24 * 60 * 60 * 1000;
  const CATEGORIES = ['party', 'match', 'trip', 'jersey', 'birthday'];
  const MONTH_NAMES = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
    'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

  const esc = value => moments.escapeHtml(value);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const state = () => window.stateManager;

  /** Bỏ dấu tiếng Việt để tìm "sinh nhat" vẫn ra "Sinh nhật". */
  const plain = value => String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

  const todayStart = () => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  };
  const parseDate = value => {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
  };
  const toIsoDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  /** Cách nhau bao nhiêu ngày nếu bỏ qua năm (28/12 và 02/01 cách nhau 5 ngày). */
  function daysApartIgnoringYear(date, today) {
    return Math.min(...[-1, 0, 1].map(shift => {
      const sameYear = new Date(today.getFullYear() + shift, date.getMonth(), date.getDate());
      return Math.abs(Math.round((sameYear - today) / DAY_MS));
    }));
  }

  const canPost = () => Boolean(state().isAdmin || state().isPlayerLoggedIn());
  const isGuest = player => (window.TNTGuestJersey && window.TNTGuestJersey.isGuestPlayer
    ? window.TNTGuestJersey.isGuestPlayer(player)
    : Boolean(player && (player.isGuest || player.invitedBy)));
  const playerName = player => player.nickname || player.name;
  const DEFAULT_AVATAR = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';

  Object.assign(moments, {
    overview: null, // null: chưa tải
    overviewKey: '',
    searchQuery: '',
    openYears: null,

    isWideLayout() {
      return window.matchMedia(WIDE_QUERY).matches;
    },

    bindSidebars() {
      if (this._sidebarsBound) return;
      this._sidebarsBound = true;
      const search = document.getElementById('moments-search-input');
      if (search) {
        search.addEventListener('input', () => {
          this.searchQuery = search.value;
          this.renderSearchResults();
        });
      }
      // Kéo cửa sổ rộng ra: tải dữ liệu cho hai cột lần đầu
      window.matchMedia(WIDE_QUERY).addEventListener('change', () => this.renderSidebars());
    },

    /** Gọi mỗi lần bảng tin vẽ lại: chỉ tải lại bản tóm tắt khi bài, cảm xúc hoặc bình luận thay đổi. */
    renderSidebars() {
      this.bindSidebars();
      if (!this.isWideLayout()) return;
      this.refreshOverview();
      if (!this.overview) return;
      this.renderCategoryList();
      this.renderTimeline();
      this.renderSearchResults();
      this.renderRightSidebar();
    },

    refreshOverview() {
      const s = state();
      const key = JSON.stringify([s.momentsTotal, s.data.moments.map(m => {
        const r = m.reactions || {};
        return [m.id, m.updatedAt, (r.heart || 0) + (r.football || 0) + (r.beer || 0) + (r.fire || 0), (m.comments || []).length];
      })]);
      if (key === this.overviewKey) return;
      this.overviewKey = key;
      clearTimeout(this._overviewTimer);
      // Nhiều thay đổi liên tiếp (thả cảm xúc, bình luận) chỉ gọi máy chủ một lần
      this._overviewTimer = setTimeout(async () => {
        const result = await window.TNT.api.get('/moments/overview');
        if (!result.ok || !Array.isArray(result.data)) return;
        this.overview = result.data;
        this.renderSidebars();
      }, this.overview ? 800 : 0);
    },

    // =========================================================================
    // CỘT TRÁI: DANH MỤC, DÒNG THỜI GIAN, TÌM KIẾM
    // =========================================================================

    renderCategoryList() {
      const container = document.getElementById('moments-side-categories');
      if (!container) return;
      const counts = {};
      this.overview.forEach(m => { counts[m.category] = (counts[m.category] || 0) + 1; });
      const row = (category, label, emoji, count) => `
        <button type="button" class="side-category ${this.currentCategory === category ? 'active' : ''}"
          onclick="window.momentsModule.setCategory('${category}')">
          <span class="side-category-label">${emoji} ${esc(label)}</span>
          <span class="side-count">${count}</span>
        </button>`;
      container.innerHTML = row('all', 'Tất cả', icon('star'), this.overview.length) + CATEGORIES.map(category => {
        const meta = this.getCategoryMeta(category);
        return row(category, meta.label, meta.emoji, counts[category] || 0);
      }).join('');
    },

    /** Chọn danh mục; tải thêm trang cũ nếu các bài đang có chưa đủ để thấy bài của danh mục đó. */
    async setCategory(category) {
      this.currentCategory = category;
      document.querySelectorAll('.moment-category-pill').forEach(pill => {
        pill.classList.toggle('active', pill.getAttribute('data-category') === category);
      });
      this.renderMoments();
      if (category === 'all' || !this.overview) return;
      const wanted = Math.min(5, this.overview.filter(m => m.category === category).length);
      const s = state();
      while (s.getMoments(category).length < wanted && s.hasMoreMoments() && this.currentCategory === category) {
        const before = s.data.moments.length;
        if (!await window.TNT.ui.attempt(() => s.loadMoreMoments()) || s.data.moments.length === before) break;
      }
    },

    renderTimeline() {
      const container = document.getElementById('moments-side-timeline');
      if (!container) return;
      const years = new Map();
      this.overview.forEach(m => {
        const date = parseDate(m.date);
        if (!date) return;
        const year = date.getFullYear();
        if (!years.has(year)) years.set(year, new Map());
        const months = years.get(year);
        // Bài mới nhất của tháng (danh sách đã xếp mới nhất trước) là nơi nhảy tới
        if (!months.has(date.getMonth())) months.set(date.getMonth(), { firstId: m.id, count: 0 });
        months.get(date.getMonth()).count += 1;
      });
      if (years.size === 0) {
        container.innerHTML = '<p class="side-empty">Chưa có bài nào.</p>';
        return;
      }
      if (!this.openYears) this.openYears = new Set([Math.max(...years.keys())]);

      container.innerHTML = [...years.entries()].sort((a, b) => b[0] - a[0]).map(([year, months]) => {
        const total = [...months.values()].reduce((sum, m) => sum + m.count, 0);
        const isOpen = this.openYears.has(year);
        return `
          <div class="side-year ${isOpen ? 'is-open' : ''}">
            <button type="button" class="side-year-toggle" onclick="window.momentsModule.toggleYear(${year})" aria-expanded="${isOpen}">
              <span>${icon('chevron-down')} Năm ${year}</span>
              <span class="side-count">${total}</span>
            </button>
            ${isOpen ? `<div class="side-months">${[...months.entries()].sort((a, b) => b[0] - a[0]).map(([month, info]) => `
              <button type="button" class="side-month" onclick="window.momentsModule.focusMoment('${esc(info.firstId)}')">
                <span>${MONTH_NAMES[month]}</span>
                <span class="side-count">${info.count}</span>
              </button>`).join('')}</div>` : ''}
          </div>`;
      }).join('');
    },

    toggleYear(year) {
      if (this.openYears.has(year)) this.openYears.delete(year);
      else this.openYears.add(year);
      this.renderTimeline();
    },

    renderSearchResults() {
      const container = document.getElementById('moments-search-results');
      if (!container) return;
      const query = plain(this.searchQuery).trim();
      if (!query || !this.overview) {
        container.innerHTML = '';
        return;
      }
      const s = state();
      const found = this.overview.filter(m => {
        const tagged = m.taggedPlayerIds.map(id => s.getPlayerById(id)).filter(Boolean)
          .map(p => `${p.name} ${p.nickname || ''}`).join(' ');
        const text = [m.title, m.location, m.authorName, tagged, this.getCategoryMeta(m.category).label,
          this.formatMomentDate(m.date)].join(' ');
        return plain(text).includes(query);
      });
      container.innerHTML = found.length === 0
        ? '<p class="side-empty">Không tìm thấy bài nào.</p>'
        : `<p class="side-result-count">${found.length} bài</p>` + found.slice(0, 8).map(m => this.renderMomentLink(m)).join('')
          + (found.length > 8 ? '<p class="side-empty">Gõ cụ thể hơn để thu hẹp kết quả.</p>' : '');
    },

    /** Một dòng bài viết nhỏ: ảnh bìa, tiêu đề, ngày. Bấm để nhảy tới bài trong bảng tin. */
    renderMomentLink(m, subtitle = '') {
      const cover = m.cover
        ? `<img src="${esc(this.mediaSrc(m.cover.url, 160))}" alt="" loading="lazy">`
        : `<span class="side-link-cover-icon">${this.getCategoryMeta(m.category).emoji}</span>`;
      return `
        <button type="button" class="side-moment-link" onclick="window.momentsModule.focusMoment('${esc(m.id)}')">
          <span class="side-link-cover">${cover}</span>
          <span class="side-link-text">
            <span class="side-link-title">${esc(m.title)}</span>
            <span class="side-link-sub">${esc(subtitle || this.formatMomentDate(m.date))}</span>
          </span>
        </button>`;
    },

    /** Cuộn tới một bài; bài cũ chưa tải thì tải thêm từng trang cho tới khi có. */
    async focusMoment(id) {
      const s = state();
      const summary = this.overview && this.overview.find(m => m.id === id);
      if (this.currentCategory !== 'all' && summary && summary.category !== this.currentCategory) {
        this.currentCategory = 'all';
        document.querySelectorAll('.moment-category-pill').forEach(pill => {
          pill.classList.toggle('active', pill.getAttribute('data-category') === 'all');
        });
      }
      while (!s.getMomentById(id) && s.hasMoreMoments()) {
        const before = s.data.moments.length;
        if (!await window.TNT.ui.attempt(() => s.loadMoreMoments()) || s.data.moments.length === before) break;
      }
      this.renderMoments();
      const card = document.getElementById(`moment-card-${id}`);
      if (!card) {
        window.showToast('Không tìm thấy bài viết này, có thể bài đã bị xóa.', 'warning');
        return;
      }
      // Tự tính vị trí: scrollIntoView dừng lệch vì trang đang thu nhỏ (zoom của body) và thanh menu dính trên cùng
      const navbar = document.querySelector('.navbar');
      const gap = () => card.getBoundingClientRect().top - (navbar ? navbar.getBoundingClientRect().bottom : 0) - 16;
      window.scrollTo({ top: window.scrollY + gap(), behavior: 'smooth' });
      // Ảnh bài cũ (chưa lưu kích thước) phía trên tải xong trong lúc cuộn sẽ nới khung và đẩy bài xuống: chỉnh lại một lần
      const settle = () => {
        if (Math.abs(gap()) > 4) window.scrollTo({ top: window.scrollY + gap() });
      };
      if ('onscrollend' in window) window.addEventListener('scrollend', settle, { once: true });
      else setTimeout(settle, 1000);
      card.classList.remove('is-focused');
      void card.offsetWidth; // Chạy lại hiệu ứng khi bấm cùng một bài hai lần
      card.classList.add('is-focused');
    },

    // =========================================================================
    // CỘT PHẢI
    // =========================================================================

    renderRightSidebar() {
      const container = document.getElementById('moments-sidebar-right');
      if (!container) return;
      const card = (className, title, body) => body ? `
        <section class="side-card ${className}">
          <h3 class="side-card-title">${title}</h3>
          ${body}
        </section>` : '';
      container.innerHTML = [
        card('side-on-this-day', ...this.onThisDayCard()),
        card('side-birthdays', `${icon('cake')} Sinh nhật sắp tới`, this.birthdaysBody()),
        card('side-latest-match', `${icon('ball-football')} Trận gần nhất`, this.latestMatchBody()),
        card('side-photo-wall', `${icon('camera')} Tường ảnh`, this.photoWallBody()),
        card('side-highlights', `${icon('flame')} Nổi bật`, this.highlightsBody())
      ].join('');
    },

    /** Bài cùng ngày các năm trước; không có thì lấy bài trong vòng 7 ngày quanh hôm nay. */
    onThisDayCard() {
      const today = todayStart();
      const past = this.overview
        .map(m => ({ m, date: parseDate(m.date) }))
        .filter(({ date }) => date && date.getFullYear() < today.getFullYear());
      const exact = past.filter(({ date }) => date.getMonth() === today.getMonth() && date.getDate() === today.getDate());
      const near = exact.length > 0 ? exact : past
        .map(entry => ({ ...entry, gap: daysApartIgnoringYear(entry.date, today) }))
        .filter(entry => entry.gap <= 7)
        .sort((a, b) => a.gap - b.gap);
      if (near.length === 0) return ['', ''];
      const title = `${icon('sparkles')} ${exact.length > 0 ? 'Ngày này năm xưa' : 'Tuần này năm xưa'}`;
      const body = near.slice(0, 3).map(({ m, date }) => {
        const years = today.getFullYear() - date.getFullYear();
        return this.renderMomentLink(m, `${years} năm trước · ${this.formatMomentDate(m.date)}`);
      }).join('');
      return [title, body];
    },

    birthdaysBody() {
      const birthday = window.TNTBirthday;
      if (!birthday) return '';
      const s = state();
      const upcoming = s.getPlayers()
        .filter(p => !isGuest(p) && p.birthday)
        .map(p => ({ p, days: birthday.daysUntilBirthday(p.birthday) }))
        .filter(({ days }) => days !== null && days <= 45)
        .sort((a, b) => a.days - b.days)
        .slice(0, 5);

      const me = s.isPlayerLoggedIn() ? s.getPlayerById(s.currentPlayer.id) : null;
      const prompt = me && !me.birthday ? `
        <button type="button" class="side-text-btn" onclick="window.appModule.openMyProfileModal()">
          ${icon('plus')} Thêm ngày sinh của bạn để cả đội cùng chúc mừng
        </button>` : '';
      if (upcoming.length === 0) return prompt ? `<p class="side-empty">Chưa có sinh nhật nào trong 45 ngày tới.</p>${prompt}` : '';

      return upcoming.map(({ p, days }) => {
        const when = days === 0 ? '<strong class="side-today">Hôm nay</strong>' : days === 1 ? 'Ngày mai' : `Còn ${days} ngày`;
        const next = new Date(todayStart().getTime() + days * DAY_MS);
        const wish = days === 0 && canPost() ? `
          <button type="button" class="btn btn-primary btn-sm side-wish-btn" onclick="window.momentsModule.wishBirthday('${esc(p.id)}', '${toIsoDate(next)}')">
            ${icon('confetti')} Chúc mừng
          </button>` : '';
        return `
          <div class="side-person ${days === 0 ? 'is-today' : ''}">
            <img src="${esc(p.avatar || DEFAULT_AVATAR)}" alt="" class="side-avatar" loading="lazy">
            <span class="side-person-text">
              <span class="side-person-name">${esc(playerName(p))}</span>
              <span class="side-link-sub">${birthday.formatBirthday(p.birthday)} · ${when}</span>
            </span>
            ${wish}
          </div>`;
      }).join('') + prompt;
    },

    wishBirthday(playerId, date) {
      const player = state().getPlayerById(playerId);
      if (!player) return;
      this.openCreateMomentModal(null, {
        title: `Mừng sinh nhật ${playerName(player)}`, date, category: 'birthday', taggedPlayerIds: [playerId]
      });
    },

    /** Trận có ngày gần nhất tính tới hôm nay, kèm nút đăng ảnh (hoặc xem bài nếu đã có người đăng). */
    latestMatchBody() {
      const today = toIsoDate(todayStart());
      const match = state().getMatches()
        .filter(m => m.date && m.date <= today)
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      if (!match) return '';
      const resultText = { WIN: 'Thắng', DRAW: 'Hòa', LOSS: 'Thua' }[match.result] || '';
      const posted = this.overview.find(m => m.category === 'match' && m.date === match.date);
      const action = posted
        ? `<button type="button" class="btn btn-secondary btn-sm side-full-btn" onclick="window.momentsModule.focusMoment('${esc(posted.id)}')">${icon('camera')} Xem ảnh trận này</button>`
        : canPost()
          ? `<button type="button" class="btn btn-primary btn-sm side-full-btn" onclick="window.momentsModule.postMatchPhotos('${esc(match.id)}')">${icon('camera')} Đăng ảnh trận này</button>`
          : '';
      return `
        <div class="side-match">
          <div class="side-match-score">
            <span class="side-match-team">FC TNT</span>
            <span class="side-match-result">${Number(match.homeScore) || 0} - ${Number(match.awayScore) || 0}</span>
            <span class="side-match-team">${esc(match.opponent)}</span>
          </div>
          <div class="side-link-sub side-match-meta">
            ${resultText ? `<span class="side-match-badge result-${(match.result || '').toLowerCase()}">${resultText}</span>` : ''}
            ${esc(this.formatMomentDate(match.date))}${match.venue ? ` · ${esc(match.venue)}` : ''}
          </div>
          ${action}
        </div>`;
    },

    postMatchPhotos(matchId) {
      const match = state().getMatches().find(m => m.id === matchId);
      if (!match) return;
      this.openCreateMomentModal(null, {
        title: `Sau trận gặp ${match.opponent}`,
        date: match.date,
        location: match.venue || '',
        category: 'match',
        taggedPlayerIds: (match.playerStats || []).map(stat => stat.playerId)
      });
    },

    /** 9 ảnh mới nhất của cả đội; bấm để xem lớn và lướt qua cả 9 ảnh. */
    photoWallBody() {
      this.wallPhotos = this.overview.flatMap(m => m.photos.map(photo => ({ ...photo, momentId: m.id }))).slice(0, 9);
      if (this.wallPhotos.length === 0) return '';
      return `<div class="side-photo-grid">${this.wallPhotos.map((photo, i) => `
        <button type="button" class="side-photo" onclick="window.momentsModule.openWallPhoto(${i})" aria-label="Xem ảnh ${i + 1}">
          <img src="${esc(this.mediaSrc(photo.url, 240))}" alt="" loading="lazy" decoding="async">
        </button>`).join('')}</div>`;
    },

    openWallPhoto(index) {
      this.openLightbox(this.wallPhotos.map(photo => ({ type: 'image', url: photo.url, width: photo.width, height: photo.height })), index);
    },

    /** Bài được yêu thích nhất 30 ngày qua (không có thì mọi thời điểm) và người được gắn thẻ nhiều nhất. */
    highlightsBody() {
      const score = m => m.reactionCount + m.commentCount;
      const monthAgo = toIsoDate(new Date(todayStart().getTime() - 30 * DAY_MS));
      const liked = list => list.filter(m => score(m) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3);
      const recent = liked(this.overview.filter(m => m.date >= monthAgo));
      const top = recent.length > 0 ? recent : liked(this.overview);
      const topHtml = top.length === 0 ? '' : `
        <h4 class="side-subtitle">${icon('heart-f')} Được yêu thích nhất${recent.length > 0 ? ' 30 ngày qua' : ''}</h4>
        ${top.map(m => this.renderMomentLink(m, `${m.reactionCount} cảm xúc · ${m.commentCount} bình luận`)).join('')}`;

      const counts = new Map();
      this.overview.forEach(m => m.taggedPlayerIds.forEach(id => counts.set(id, (counts.get(id) || 0) + 1)));
      const s = state();
      const faces = [...counts.entries()]
        .map(([id, count]) => ({ p: s.getPlayerById(id), count }))
        .filter(({ p }) => p)
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      const facesHtml = faces.length === 0 ? '' : `
        <h4 class="side-subtitle">${icon('users')} Xuất hiện nhiều nhất</h4>
        ${faces.map(({ p, count }) => `
          <button type="button" class="side-person side-person-btn" data-name="${esc(playerName(p))}"
            onclick="window.momentsModule.searchFor(this.dataset.name)" title="Xem các bài có ${esc(playerName(p))}">
            <img src="${esc(p.avatar || DEFAULT_AVATAR)}" alt="" class="side-avatar" loading="lazy">
            <span class="side-person-text">
              <span class="side-person-name">${esc(playerName(p))}</span>
            </span>
            <span class="side-count">${count} bài</span>
          </button>`).join('')}`;
      return topHtml + facesHtml;
    },

    /** Điền ô tìm kiếm ở cột trái (bấm vào một người trong mục Nổi bật). */
    searchFor(text) {
      const input = document.getElementById('moments-search-input');
      if (!input) return;
      input.value = text;
      this.searchQuery = text;
      this.renderSearchResults();
      input.focus({ preventScroll: true });
    }
  });
})(window.momentsModule);
