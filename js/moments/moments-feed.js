/**
 * FC TNT Moments - Feed Submodule (js/moments/moments-feed.js)
 * Quản lý kết xuất bảng tin khoảnh khắc, thư viện ảnh/video Facebook grid và thả cảm xúc
 */

window.momentsModule = window.momentsModule || {};

Object.assign(window.momentsModule, {
  getCategoryMeta(cat) {
    switch (cat) {
      case 'party':
        return { label: 'Ăn Nhậu / Liên Hoan', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-beer"/></svg>', color: 'var(--accent-gold)', bg: 'rgba(245, 158, 11, 0.15)' };
      case 'match':
        return { label: 'Sau Trận Đấu', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg>', color: 'var(--accent-emerald)', bg: 'rgba(16, 185, 129, 0.15)' };
      case 'trip':
        return { label: 'Du Đấu / Du Lịch', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-car"/></svg>', color: 'var(--accent-cyan)', bg: 'rgba(6, 182, 212, 0.15)' };
      case 'jersey':
        return { label: 'Áo Đấu Mới', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-shirt-sport"/></svg>', color: 'light-dark(#6d28d9, #a78bfa)', bg: 'rgba(139, 92, 246, 0.15)' };
      case 'birthday':
        return { label: 'Sinh Nhật Thành Viên', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-cake"/></svg>', color: 'light-dark(#be123c, #fb7185)', bg: 'rgba(244, 63, 94, 0.15)' };
      default:
        return { label: 'Kỷ Niệm Đội Bóng', emoji: '<svg class="icon" aria-hidden="true"><use href="#i-star"/></svg>', color: 'var(--accent-silver)', bg: 'rgba(255, 255, 255, 0.1)' };
    }
  },

  renderMoments() {
    const container = document.getElementById('moments-feed-container');
    if (!container) return;
    this.renderSidebars();

    const state = window.stateManager;
    const { currentPlayer, isAdmin } = state;
    const moments = state.getMoments(this.currentCategory);
    const userKey = state.reactionKey();

    // Chỉ dựng lại toàn bộ khi bài viết, bộ lọc hoặc người xem thay đổi. Bình luận và cảm xúc được cập nhật tại chỗ
    // để không làm giật trang, ngắt video hay mất nội dung đang gõ.
    const structure = JSON.stringify([
      this.currentCategory, userKey, isAdmin, state.hasMoreMoments(), moments.map(m => [m.id, m.updatedAt])
    ]);
    if (container.dataset.structure === structure) {
      moments.forEach(m => this.updateMomentInPlace(m, userKey));
      return;
    }
    const isSameCategory = container.dataset.category === this.currentCategory;
    const isVideoPlaying = [...container.querySelectorAll('video')].some(v => !v.paused && !v.ended && v.currentTime > 0);
    if (isSameCategory && isVideoPlaying) return;

    container.dataset.structure = structure;
    container.dataset.category = this.currentCategory;

    if (moments.length === 0) {
      container.innerHTML = `
        <div class="empty-feed-card">
          <div style="font-size: 3.5rem; margin-bottom: 0.75rem;"><svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg></div>
          <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-strong); margin-bottom: 0.5rem;">Chưa có khoảnh khắc nào trong mục này</h3>
          <p style="color: var(--text-muted); font-size: 0.9rem; max-width: 420px; margin: 0 auto 1.25rem;">
            Hãy lưu lại những hình ảnh ăn uống, liên hoan, du đấu và kỷ niệm tuyệt vời của FC TNT ngay bây giờ!
          </p>
          <button class="btn btn-primary" onclick="window.momentsModule.openCreateMomentModal()">
            <svg class="icon" aria-hidden="true"><use href="#i-camera"/></svg> + Đăng Khoảnh Khắc Đầu Tiên
          </button>
        </div>
        ${this.renderLoadMoreHtml()}
      `;
      return;
    }
    const restoreCommentDrafts = this.captureCommentDrafts(container);

    // Build comment author UI based on login identity
    let commentAuthorBadgeHtml = '';
    let commentPlaceholder = 'Viết bình luận, chém gió...';

    if (isAdmin) { // Máy chủ ghi tên Ban Quản Trị khi người gửi có quyền quản trị
      commentPlaceholder = 'Bình luận với tư cách Ban Quản Trị...';
      commentAuthorBadgeHtml = `
        <div class="comment-user-badge admin-badge" title="Đang bình luận với tư cách: Ban Quản Trị">
          <span class="admin-icon-chip"><svg class="icon" aria-hidden="true"><use href="#i-shield"/></svg></span>
          <div class="comment-user-info">
            <span class="comment-user-name">Ban Quản Trị</span>
            <span class="comment-user-role">Admin</span>
          </div>
        </div>
      `;
    } else if (currentPlayer) {
      const playerName = this.escapeHtml(currentPlayer.nickname || currentPlayer.name);
      const avatarUrl = this.escapeHtml(currentPlayer.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80');
      const numBadge = currentPlayer.number ? `<span class="comment-user-num">#${this.escapeHtml(currentPlayer.number)}</span>` : '';
      commentPlaceholder = `Bình luận với tư cách ${playerName}...`;
      commentAuthorBadgeHtml = `
        <div class="comment-user-badge player-badge" title="Đang bình luận với tư cách: ${playerName}">
          <img src="${avatarUrl}" class="comment-user-avatar" alt="${playerName}">
          <div class="comment-user-info">
            <span class="comment-user-name">${playerName}</span>
            ${numBadge}
          </div>
        </div>
      `;
    } else {
      commentPlaceholder = 'Viết bình luận với tư cách CĐV FC TNT...';
      commentAuthorBadgeHtml = `
        <div class="comment-user-badge guest-badge" title="Bạn đang ở chế độ CĐV / Khách vãng lai">
          <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80" class="comment-user-avatar guest" alt="Khách">
          <div class="comment-user-info">
            <span class="comment-user-name">Khách / CĐV</span>
            <button type="button" class="btn-prompt-login" onclick="window.appModule && window.appModule.openPlayerLoginModal ? window.appModule.openPlayerLoginModal() : null" title="Đăng nhập để hiện tên và số áo">Đăng nhập <svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg></button>
          </div>
        </div>
      `;
    }

    container.innerHTML = moments.map(m => {
      const catMeta = this.getCategoryMeta(m.category);
      const taggedPlayers = (m.taggedPlayerIds || []).map(id => window.stateManager ? window.stateManager.getPlayerById(id) : null).filter(Boolean);
      const reactions = m.reactions || { heart: 0, football: 0, beer: 0, fire: 0, userReactions: [] };
      const comments = m.comments || [];

      return `
        <article class="moment-card" id="moment-card-${m.id}">
          <!-- Card Header -->
          <div class="moment-card-header">
            <div class="moment-header-left">
              <span class="moment-cat-badge" style="color: ${catMeta.color}; background: ${catMeta.bg}; border-color: ${catMeta.bg};">
                ${catMeta.emoji} ${catMeta.label}
              </span>
              <h2 class="moment-title">${this.escapeHtml(m.title)}</h2>
              <div class="moment-meta">
                ${this.renderAuthorHtml(m)}
                <span><svg class="icon" aria-hidden="true"><use href="#i-calendar"/></svg> ${this.escapeHtml(this.formatMomentDate(m.date))}</span>
                ${m.location ? `<span><svg class="icon" aria-hidden="true"><use href="#i-map-pin"/></svg> ${this.escapeHtml(m.location)}</span>` : ''}
              </div>
            </div>

            <div class="moment-header-right">
              ${isAdmin || (currentPlayer && m.authorId === currentPlayer.id) ? `
                <div class="moment-action-menu">
                  <button class="btn btn-secondary btn-sm" onclick="window.momentsModule.openCreateMomentModal('${m.id}')" title="Sửa bài viết">
                    <svg class="icon" aria-hidden="true"><use href="#i-pencil"/></svg> Sửa
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="window.momentsModule.deleteMoment('${m.id}')" title="Xóa bài viết">
                    <svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg> Xóa
                  </button>
                </div>
              ` : ''}
            </div>
          </div>

          <!-- Description Text -->
          ${m.description ? `
            <div class="moment-description">
              ${this.escapeHtml(m.description).replace(/\n/g, '<br>')}
            </div>
          ` : ''}

          <!-- Tagged Players -->
          ${taggedPlayers.length > 0 ? `
            <div class="moment-tagged-players">
              <span class="tagged-label"><svg class="icon" aria-hidden="true"><use href="#i-users"/></svg> Cùng tham gia:</span>
              <div class="tagged-chips-wrap">
                ${taggedPlayers.map(p => `
                  <div class="tagged-player-chip" title="${this.escapeHtml(p.name)} (#${this.escapeHtml(p.number || '')})">
                    <img src="${this.escapeHtml(p.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80')}" alt="${this.escapeHtml(p.name)}">
                    <span>${this.escapeHtml(p.name)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          <!-- Mixed Media Gallery -->
          ${this.renderMediaGallery(m.id, m)}

          <!-- Reactions & Interaction Bar -->
          <div class="moment-interaction-bar">
            <div class="reaction-buttons-group" id="reaction-group-${m.id}">
              ${this.renderReactionButtonsHtml(m.id, reactions, userKey)}
            </div>

            <button class="toggle-comments-btn" id="toggle-comments-btn-${m.id}" onclick="window.momentsModule.toggleComments('${m.id}')">
              <svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg> <span>${comments.length} bình luận</span>
            </button>
          </div>

          <!-- Comments Section -->
          <div class="moment-comments-section" id="comments-section-${m.id}">
            <!-- Comments List -->
            <div class="moment-comments-list" id="comments-list-${m.id}">
              ${this.renderCommentListHtml(m.id, comments)}
            </div>

            <!-- Comment Input Box -->
            <form class="moment-comment-form" onsubmit="window.momentsModule.handleCommentSubmit(event, '${m.id}')">
              <div class="comment-inputs-row">
                ${commentAuthorBadgeHtml}
                <input type="text" class="form-control comment-content-input" id="comment-content-${m.id}" aria-label="Viết bình luận" placeholder="${commentPlaceholder}" required autocomplete="off">
                <button type="submit" class="btn btn-primary btn-sm comment-submit-btn">Gửi <svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg></button>
              </div>
            </form>
          </div>
        </article>
      `;
    }).join('') + this.renderLoadMoreHtml();
    restoreCommentDrafts();
  },

  /** Người đăng: lấy tên và ảnh mới nhất theo id cầu thủ, tên lưu trong bài chỉ dùng khi không tìm thấy. */
  renderAuthorHtml(m) {
    const author = m.authorId ? window.stateManager.getPlayerById(m.authorId) : null;
    const name = author ? (author.nickname || author.name) : m.authorName;
    if (!name) return '';
    const avatar = author && author.avatar
      ? `<img src="${this.escapeHtml(author.avatar)}" alt="" class="moment-author-avatar">`
      : `<span class="moment-author-avatar is-icon"><svg class="icon" aria-hidden="true"><use href="#i-${m.authorId === 'admin' ? 'shield' : 'user'}"/></svg></span>`;
    return `<span class="moment-author" title="Người đăng">${avatar} ${this.escapeHtml(name)}</span>`;
  },

  /** "2026-12-21" → "21/12/2026"; giữ nguyên nếu không đúng dạng. */
  formatMomentDate(date) {
    return window.formatDay(date);
  },

  updateMomentInPlace(m, userKey) {
    const reactionGroup = document.getElementById(`reaction-group-${m.id}`);
    if (reactionGroup) reactionGroup.innerHTML = this.renderReactionButtonsHtml(m.id, m.reactions || {}, userKey);

    const comments = m.comments || [];
    const countEl = document.querySelector(`#toggle-comments-btn-${CSS.escape(m.id)} span`);
    if (countEl) countEl.textContent = `${comments.length} bình luận`;

    const listEl = document.getElementById(`comments-list-${m.id}`);
    if (!listEl) return;
    const shownIds = [...listEl.querySelectorAll('.moment-comment-item')].map(el => el.id);
    const isSame = shownIds.length === comments.length && comments.every((c, i) => shownIds[i] === `comment-${c.id}`);
    if (!isSame) listEl.innerHTML = this.renderCommentListHtml(m.id, comments);
  },

  renderCommentListHtml(momentId, comments) {
    return comments.length === 0
      ? '<div class="no-comments-text">Chưa có bình luận nào. Hãy là người đầu tiên "chém gió"! <svg class="icon" aria-hidden="true"><use href="#i-hand-finger-down"/></svg></div>'
      : comments.map(c => this.renderSingleCommentHtml(momentId, c)).join('');
  },

  /** Nhớ khung bình luận đang mở và nội dung đang gõ để trả lại sau khi dựng lại bảng tin. */
  captureCommentDrafts(container) {
    const openIds = [...container.querySelectorAll('.moment-comments-section.active')].map(el => el.id);
    const drafts = [...container.querySelectorAll('.comment-content-input')].filter(el => el.value).map(el => [el.id, el.value]);
    const focusedId = container.contains(document.activeElement) ? document.activeElement.id : '';
    return () => {
      openIds.forEach(id => document.getElementById(id)?.classList.add('active'));
      drafts.forEach(([id, value]) => {
        const input = document.getElementById(id);
        if (input) input.value = value;
      });
      if (focusedId) document.getElementById(focusedId)?.focus({ preventScroll: true });
    };
  },

  renderLoadMoreHtml() {
    if (!window.stateManager.hasMoreMoments()) return '';
    return `
      <div style="text-align: center; padding: 0.5rem 0 1.5rem;">
        <button type="button" class="btn btn-secondary" onclick="window.momentsModule.loadMore(this)"><svg class="icon" aria-hidden="true"><use href="#i-arrow-down"/></svg> Xem thêm kỷ niệm cũ hơn</button>
      </div>
    `;
  },

  async loadMore(button) {
    button.disabled = true;
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-hourglass"/></svg> Đang tải...';
    const loaded = await window.TNT.ui.attempt(() => window.stateManager.loadMoreMoments());
    if (loaded) return;
    button.disabled = false;
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-arrow-down"/></svg> Xem thêm kỷ niệm cũ hơn';
  },

  getNormalizedMedia(moment) {
    if (Array.isArray(moment.media) && moment.media.length > 0) {
      return moment.media;
    }
    const list = [];
    if (Array.isArray(moment.images)) {
      moment.images.forEach(img => {
        if (img) list.push({ type: 'image', url: img });
      });
    }
    if (moment.videoUrl || moment.video) {
      const vUrl = moment.videoUrl || moment.video;
      list.push({
        type: 'video',
        url: vUrl,
        thumbnail: '',
        duration: ''
      });
    }
    return list;
  },

  renderMediaGallery(momentId, moment) {
    const media = this.getNormalizedMedia(moment);
    if (!media || media.length === 0) return '';

    if (media.length === 1 && media[0].type === 'video') {
      const embedUrl = this.getEmbedUrl(media[0].url);
      if (embedUrl) {
        return this.renderVideoEmbed(media[0].url);
      }
    }

    return media.length === 1 ? this.renderSingleMedia(momentId, media[0]) : this.renderMediaGrid(momentId, media);
  },

  /** Tỉ lệ rộng/cao của một ảnh hoặc video; null nếu bài cũ chưa lưu kích thước. */
  mediaRatio(item) {
    const width = Number(item && item.width);
    const height = Number(item && item.height);
    return width > 0 && height > 0 ? width / height : null;
  },

  // Khung bài một ảnh: dọc nhất 4:5, ngang nhất 1.91:1 (như Instagram). Ảnh vượt khung không bị cắt
  // mà thu vừa khung, phần trống hai bên là nền mờ của chính ảnh đó.
  SINGLE_MIN_RATIO: 4 / 5,
  SINGLE_MAX_RATIO: 1.91,

  singleRatio(ratio) {
    return Math.min(this.SINGLE_MAX_RATIO, Math.max(this.SINGLE_MIN_RATIO, ratio || 4 / 3)).toFixed(4);
  },

  /** Bài cũ chưa lưu kích thước: đo khi ảnh/video tải xong rồi chỉnh khung cho khớp. */
  fitSingleMedia(element) {
    const width = element.naturalWidth || element.videoWidth;
    const height = element.naturalHeight || element.videoHeight;
    const frame = element.closest('.moment-single');
    if (frame && width && height) frame.style.aspectRatio = this.singleRatio(width / height);
  },

  /** Nội dung một ô ảnh/video; size là bề ngang ô (px) để chọn ảnh vừa đủ nét. */
  renderMediaTile(item, size, sizes, extraAttrs = '') {
    const esc = (value) => this.escapeHtml(value);
    if (item.type === 'video') {
      return `
        ${item.thumbnail ? `
          <img src="${esc(this.mediaSrc(item.thumbnail, size))}" alt="Ảnh bìa video" loading="lazy" decoding="async" ${extraAttrs}>
        ` : `
          <video src="${esc(item.url)}#t=0.5" muted playsinline preload="metadata" ${extraAttrs.replace('onload=', 'onloadedmetadata=')}></video>
        `}
        <div class="media-video-overlay">
          <div class="media-play-circle">
            <span class="media-play-triangle">▶</span>
          </div>
          ${item.duration ? `<span class="media-video-duration">${esc(item.duration)}</span>` : ''}
        </div>
      `;
    }
    const srcset = this.mediaSrcset(item.url);
    return `<img src="${esc(this.mediaSrc(item.url, size))}" ${srcset ? `srcset="${esc(srcset)}" sizes="${sizes}"` : ''}
      alt="Ảnh kỷ niệm FC TNT" loading="lazy" decoding="async" ${extraAttrs}>`;
  },

  renderSingleMedia(momentId, item) {
    const ratio = this.mediaRatio(item);
    const backdrop = item.type === 'video' ? item.thumbnail : item.url;
    const fitOnLoad = ratio ? '' : 'onload="window.momentsModule.fitSingleMedia(this)"';
    return `
      <div class="moment-photo-gallery photo-grid-1">
        <div class="moment-photo-item moment-single ${item.type === 'video' ? 'is-video-item' : ''}"
          style="aspect-ratio: ${this.singleRatio(ratio)};"
          role="button" tabindex="0" aria-label="${item.type === 'video' ? 'Xem video' : 'Xem ảnh'}"
          onclick="window.momentsModule.openMomentLightbox('${momentId}', 0)">
          ${backdrop ? `<img class="moment-single-backdrop" src="${this.escapeHtml(this.mediaSrc(backdrop, 120))}" alt="" aria-hidden="true" loading="lazy">` : ''}
          ${this.renderMediaTile(item, 1200, '(max-width: 640px) 100vw, 720px', `class="moment-single-media" ${fitOnLoad}`)}
        </div>
      </div>
    `;
  },

  /**
   * Chọn bố cục lưới theo tỉ lệ ảnh (nếu đã biết): 2 ảnh ngang thì xếp chồng, ảnh đầu ngang thì nằm hàng trên,
   * ảnh đầu dọc thì làm cột lớn bên trái.
   */
  gridLayoutOf(media) {
    const isWide = (item) => (this.mediaRatio(item) || 0) >= 1.2;
    const count = Math.min(media.length, 5);
    if (count === 2) return media.every(isWide) ? 'photo-grid-2 is-stacked' : 'photo-grid-2';
    if (count === 3) return isWide(media[0]) ? 'photo-grid-3 is-wide-first' : 'photo-grid-3';
    if (count === 4) return isWide(media[0]) ? 'photo-grid-4 is-wide-first' : 'photo-grid-4';
    return 'photo-grid-5';
  },

  renderMediaGrid(momentId, media) {
    const count = media.length;
    const layout = this.gridLayoutOf(media);
    return `
      <div class="moment-photo-gallery ${layout}">
        ${media.slice(0, 5).map((item, index) => {
          const isLastShown = count > 5 && index === 4;
          // Ô lớn (ảnh đầu ở bố cục có ô nổi bật) cần ảnh to hơn
          const isFeature = index === 0 && (count === 3 || /is-wide-first|is-stacked/.test(layout));
          return `
            <div class="moment-photo-item ${item.type === 'video' ? 'is-video-item' : ''}" role="button" tabindex="0"
              aria-label="${item.type === 'video' ? 'Xem video' : 'Xem ảnh'} ${index + 1} trên ${count}"
              onclick="window.momentsModule.openMomentLightbox('${momentId}', ${index})">
              ${this.renderMediaTile(item, isFeature ? 1200 : 800, isFeature ? '(max-width: 640px) 100vw, 720px' : '(max-width: 640px) 50vw, 360px')}
              ${isLastShown ? `
                <div class="photo-overlay-more">
                  <span>+${count - 4}</span>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  /** Shorts, Reels và TikTok là video dọc: dùng khung 9:16 thay vì 16:9. */
  isVerticalVideoUrl(url) {
    return /youtube\.com\/shorts\/|facebook\.com\/(?:.*\/)?reel|fb\.watch\/|tiktok\.com\//i.test(String(url || ''));
  },

  getEmbedUrl(url) {
    if (!url) return null;
    const trimmed = url.trim();
    const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1`;
    }
    if (trimmed.includes('facebook.com') && (trimmed.includes('/videos/') || trimmed.includes('/watch/') || trimmed.includes('/reel/'))) {
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=0&autoplay=1`;
    }
    const gdriveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (gdriveMatch && gdriveMatch[1]) {
      return `https://drive.google.com/file/d/${gdriveMatch[1]}/preview`;
    }
    const vimeoMatch = trimmed.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch && vimeoMatch[1]) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`;
    }
    return null;
  },

  renderVideoEmbed(url) {
    if (!url) return '';
    const trimmed = url.trim();
    const frameClass = `moment-video-container${this.isVerticalVideoUrl(trimmed) ? ' is-vertical' : ''}`;

    const ytMatch = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/|watch\?.+&v=))([\w-]{11})/);
    if (ytMatch && ytMatch[1]) {
      return `
        <div class="${frameClass}">
          <iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=0&rel=0&modestbranding=1" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
        </div>
      `;
    }

    if (trimmed.includes('facebook.com') && (trimmed.includes('/videos/') || trimmed.includes('/watch/') || trimmed.includes('/reel/'))) {
      const encodedFbUrl = encodeURIComponent(trimmed);
      return `
        <div class="${frameClass}">
          <iframe src="https://www.facebook.com/plugins/video.php?href=${encodedFbUrl}&show_text=0" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowfullscreen></iframe>
        </div>
      `;
    }

    const gdriveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (gdriveMatch && gdriveMatch[1]) {
      return `
        <div class="${frameClass}">
          <iframe src="https://drive.google.com/file/d/${gdriveMatch[1]}/preview" allow="autoplay" allowfullscreen></iframe>
        </div>
      `;
    }

    const vimeoMatch = trimmed.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch && vimeoMatch[1]) {
      return `
        <div class="${frameClass}">
          <iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
        </div>
      `;
    }

    return `
      <div class="moment-feed-video-wrap">
        <video controls preload="metadata" playsinline class="moment-feed-video">
          <source src="${this.escapeHtml(trimmed)}">
          Trình duyệt không hỗ trợ phát video trực tiếp.
        </video>
      </div>
    `;
  },

  renderReactionButtonsHtml(momentId, reactions, userKey) {
    const userReactions = reactions.userReactions || [];
    const legacyGuid = localStorage.getItem('fc_user_guid') || '';
    const isReacted = (type) => userReactions.some(ur => (ur.userKey === userKey || (legacyGuid && ur.userKey === legacyGuid)) && ur.reactionType === type);

    const hasHeart = isReacted('heart');
    const hasFootball = isReacted('football');
    const hasBeer = isReacted('beer');
    const hasFire = isReacted('fire');

    return `
      <button class="reaction-btn ${hasBeer ? 'active' : ''}" onclick="window.momentsModule.handleReaction('${momentId}', 'beer', event)" title="Cạn ly bia">
        <svg class="icon" aria-hidden="true"><use href="#i-beer"/></svg> <span class="reaction-count">${reactions.beer || 0}</span>
      </button>
      <button class="reaction-btn ${hasHeart ? 'active' : ''}" onclick="window.momentsModule.handleReaction('${momentId}', 'heart', event)" title="Thả tim">
        <svg class="icon icon-fill tone-red" aria-hidden="true"><use href="#i-heart-f"/></svg> <span class="reaction-count">${reactions.heart || 0}</span>
      </button>
      <button class="reaction-btn ${hasFootball ? 'active' : ''}" onclick="window.momentsModule.handleReaction('${momentId}', 'football', event)" title="Đam mê bóng đá">
        <svg class="icon" aria-hidden="true"><use href="#i-ball-football"/></svg> <span class="reaction-count">${reactions.football || 0}</span>
      </button>
      <button class="reaction-btn ${hasFire ? 'active' : ''}" onclick="window.momentsModule.handleReaction('${momentId}', 'fire', event)" title="Rực lửa">
        <svg class="icon" aria-hidden="true"><use href="#i-flame"/></svg> <span class="reaction-count">${reactions.fire || 0}</span>
      </button>
    `;
  },

  async handleReaction(momentId, reactionType, e = null) {
    if (e && e.target && window.tntEffects && window.tntEffects.spawnFloatingReaction) {
      const btn = e.target.closest('.reaction-btn') || e.target;
      window.tntEffects.spawnFloatingReaction(btn, reactionType);
    }
    const saved = await window.TNT.ui.attempt(() => window.stateManager.toggleReaction(momentId, reactionType));
    if (saved) window.navigator.vibrate?.(50);
  },

  async deleteMoment(id) {
    if (!await window.TNT.ui.confirm('Bạn có chắc chắn muốn xóa khoảnh khắc kỷ niệm này?', { title: 'Xóa khoảnh khắc', okText: 'Xóa', danger: true })) return;
    await window.TNT.ui.attempt(() => window.stateManager.deleteMoment(id), '🗑️ Đã xóa khoảnh khắc!', 'info');
  },

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  formatRelativeTime(dateInput) {
    if (!dateInput) return 'Vừa xong';
    const date = new Date(dateInput);
    const now = new Date();
    const diffSec = Math.floor((now - date) / 1000);

    if (diffSec < 60) return 'Vừa xong';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} ngày trước`;
    return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getFullYear()}`;
  }
});
