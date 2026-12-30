/**
 * FC TNT Moments - Comments Submodule (js/moments/moments-comments.js)
 * Quản lý gửi bình luận, xóa bình luận an toàn và đồng bộ Socket.IO thời gian thực
 */

window.momentsModule = window.momentsModule || {};

Object.assign(window.momentsModule, {
  renderSingleCommentHtml(momentId, c) {
    const currentPlayer = window.stateManager ? window.stateManager.currentPlayer : null;
    const isAdmin = window.stateManager ? window.stateManager.isAdmin : false;
    const cAuthorId = c.authorId ? String(c.authorId) : '';
    const myId = currentPlayer && currentPlayer.id ? String(currentPlayer.id) : '';

    const isOwner = Boolean(
      currentPlayer && cAuthorId && myId && cAuthorId === myId
    );
    const canDelete = isAdmin || isOwner;

    // Bình luận không lưu ảnh tải từ máy; lấy ảnh hiện tại của cầu thủ để luôn đúng. Người không phải cầu thủ dùng icon.
    const author = window.stateManager.getPlayerById(cAuthorId);
    const avatar = author ? window.TNTGuestJersey.avatarOf(author) : window.TNTGuestJersey.ownPhoto(c.avatar);
    const avatarHtml = /^(https?:\/\/|data:image\/)/.test(avatar)
      ? `<img class="comment-avatar" src="${this.escapeHtml(avatar)}" alt="${this.escapeHtml(c.authorName)}">`
      : `<span class="comment-avatar is-icon"><svg class="icon" aria-hidden="true"><use href="#i-${cAuthorId === 'admin' ? 'shield' : 'user'}"/></svg></span>`;

    return `
      <div class="moment-comment-item ${isOwner ? 'own-comment' : ''}" id="comment-${c.id}">
        ${avatarHtml}
        <div class="comment-bubble">
          <div class="comment-bubble-header">
            <span class="comment-author">${this.escapeHtml(c.authorName)}</span>
            ${isOwner ? '<span class="comment-own-badge">Bạn</span>' : ''}
            <span class="comment-time">${this.formatRelativeTime(c.createdAt)}</span>
            ${canDelete ? `
              <button class="comment-delete-btn" onclick="window.momentsModule.promptDeleteComment('${momentId}', '${c.id}')" title="${isOwner ? 'Xóa bình luận của bạn' : 'Xóa bình luận (Admin)'}">✕ <span class="del-label">Xóa</span></button>
            ` : ''}
          </div>
          <div class="comment-text">${this.escapeHtml(c.content)}</div>
        </div>
      </div>
    `;
  },

  toggleComments(momentId) {
    const sec = document.getElementById(`comments-section-${momentId}`);
    if (sec) {
      sec.classList.toggle('active');
    }
  },

  async handleCommentSubmit(e, momentId) {
    e.preventDefault();
    const form = e.target;
    const contentInput = document.getElementById(`comment-content-${momentId}`);
    const submitBtn = form ? form.querySelector('.comment-submit-btn') : null;
    if (!contentInput) return;
    const content = contentInput.value.trim();

    if (!content) {
      if (window.showToast) {
        window.showToast('Vui lòng nhập nội dung bình luận.', 'warning');
      }
      return;
    }

    if (content.length > 1000) {
      if (window.showToast) {
        window.showToast('Nội dung bình luận tối đa 1.000 ký tự.', 'warning');
      }
      return;
    }

    // Khóa nút để chống double-click / spam
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Đang gửi...';
    }
    contentInput.disabled = true;

    try {
      await window.stateManager.addComment(momentId, content);
      contentInput.value = '';

      const listEl = document.getElementById(`comments-list-${momentId}`);
      if (listEl) listEl.scrollTop = listEl.scrollHeight;
      document.getElementById(`comments-section-${momentId}`)?.classList.add('active');
    } catch (err) {
      console.warn('[Moments] Comment submission error:', err);
      window.showToast(err.message || 'Không thể gửi bình luận, vui lòng thử lại.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Gửi <svg class="icon" aria-hidden="true"><use href="#i-message-circle"/></svg>';
      }
      contentInput.disabled = false;
      contentInput.focus();
    }
  },

  promptDeleteComment(momentId, commentId) {
    this.pendingDeleteComment = { momentId, commentId };
    const modal = document.getElementById('comment-delete-confirm-modal');
    if (!modal) {
      this.executeDeleteComment(momentId, commentId);
      return;
    }

    const moment = window.stateManager ? window.stateManager.getMomentById(momentId) : null;
    const comment = moment && moment.comments ? moment.comments.find(c => String(c.id) === String(commentId)) : null;

    const previewBox = document.getElementById('delete-comment-preview-box');
    const authorEl = document.getElementById('delete-comment-preview-author');
    const textEl = document.getElementById('delete-comment-preview-text');

    if (previewBox && authorEl && textEl && comment) {
      authorEl.textContent = comment.authorName || 'Bình luận';
      textEl.textContent = `"${comment.content}"`;
      previewBox.style.display = 'block';
    } else if (previewBox) {
      previewBox.style.display = 'none';
    }

    const executeBtn = document.getElementById('delete-comment-execute-btn');
    if (executeBtn) {
      executeBtn.disabled = false;
      executeBtn.innerHTML = '<span>Xóa vĩnh viễn</span>';
    }

    modal.classList.add('active');
  },

  closeDeleteCommentModal() {
    this.pendingDeleteComment = null;
    const modal = document.getElementById('comment-delete-confirm-modal');
    if (modal) modal.classList.remove('active');
  },

  async confirmExecuteDeleteComment() {
    if (!this.pendingDeleteComment) return;
    const { momentId, commentId } = this.pendingDeleteComment;
    const executeBtn = document.getElementById('delete-comment-execute-btn');
    if (executeBtn) {
      executeBtn.disabled = true;
      executeBtn.innerHTML = '<span>Đang xóa...</span>';
    }

    await this.executeDeleteComment(momentId, commentId);
    this.closeDeleteCommentModal();
  },

  async deleteComment(momentId, commentId) {
    this.promptDeleteComment(momentId, commentId);
  },

  async executeDeleteComment(momentId, commentId) {
    const res = await window.stateManager.deleteComment(momentId, commentId);
    if (res.success) window.showToast('Đã xóa bình luận thành công.', 'success');
    else window.showToast(res.error || 'Không thể xóa bình luận.', 'error');
  }
});
