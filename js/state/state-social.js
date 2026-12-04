/**
 * FC TNT - State Submodule: Moments & Tactics Playbook (state-social.js)
 * Quản lý bài đăng khoảnh khắc, cảm xúc reactions, bình luận và kịch bản sa bàn chiến thuật
 */

(function (root) {
  'use strict';

  const pathOf = (group, id) => `/${group}/${encodeURIComponent(id)}`;

  root.TNTStateMixins = root.TNTStateMixins || {};

  root.TNTStateMixins.social = {
    // =========================================================================
    // KHOẢNH KHẮC (MOMENTS)
    // =========================================================================
    getMoments(filterCategory = 'all') {
      const sorted = [...this.data.moments].sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
      return filterCategory === 'all' ? sorted : sorted.filter(m => m.category === filterCategory);
    },

    getMomentById(id) {
      return this.data.moments.find(m => m.id === id) || null;
    },

    hasMoreMoments() {
      return this.momentsTotal > this.data.moments.length;
    },

    async addMoment(moment) {
      const result = await this.write('POST', '/moments', moment);
      this.assertSaved(result);
      if (!this.getMomentById(result.data.id)) {
        this.data.moments.unshift(result.data);
        this.momentsTotal += 1;
      }
      this.commit('moments');
      return result.data;
    },

    async updateMoment(id, changes) {
      const result = await this.write('PUT', pathOf('moments', id), changes);
      this.assertSaved(result);
      this.data.moments = this.data.moments.map(m => (m.id === id ? result.data : m));
      this.commit('moments');
      return result.data;
    },

    async deleteMoment(id) {
      const result = await this.write('DELETE', pathOf('moments', id));
      this.assertSaved(result);
      if (this.getMomentById(id)) {
        this.data.moments = this.data.moments.filter(m => m.id !== id);
        this.momentsTotal = Math.max(0, this.momentsTotal - 1);
      }
      this.commit('moments');
    },

    /** Khóa nhận diện người thả cảm xúc: ID cầu thủ, hoặc mã ngẫu nhiên của trình duyệt đối với khách. */
    reactionKey() {
      if (this.isPlayerLoggedIn()) return this.currentPlayer.id;
      let key = localStorage.getItem('fc_user_guid');
      if (!key) {
        key = `viewer_${Math.random().toString(36).slice(2, 9)}`;
        localStorage.setItem('fc_user_guid', key);
      }
      return key;
    },

    async toggleReaction(momentId, reactionType) {
      const result = await this.write('POST', `${pathOf('moments', momentId)}/react`, {
        reactionType, userKey: this.reactionKey()
      });
      this.assertSaved(result);
      this._changeMoment(momentId, { reactions: result.data.reactions });
      return result.data.reactions;
    },

    async addComment(momentId, content) {
      const result = await this.write('POST', `${pathOf('moments', momentId)}/comments`, { content });
      this.assertSaved(result);
      this._addMomentComment(momentId, result.data.comment);
      return result.data.comment;
    },

    async deleteComment(momentId, commentId) {
      const result = await this.write('DELETE', `${pathOf('moments', momentId)}/comments/${encodeURIComponent(commentId)}`);
      if (!result.ok) return { success: false, error: result.error };
      this._removeMomentComment(momentId, commentId);
      return { success: true };
    },

    _changeMoment(momentId, changes) {
      this.markChanged();
      this.data.moments = this.data.moments.map(m => (m.id === momentId ? { ...m, ...changes } : m));
      this.commit('moments');
    },

    _addMomentComment(momentId, comment) {
      const comments = this.getMomentById(momentId)?.comments || [];
      if (comments.some(c => c.id === comment.id)) return; // Đã nhận qua tín hiệu thời gian thực
      this._changeMoment(momentId, { comments: [...comments, comment] });
    },

    _removeMomentComment(momentId, commentId) {
      const comments = this.getMomentById(momentId)?.comments || [];
      this._changeMoment(momentId, { comments: comments.filter(c => c.id !== commentId) });
    },

    /** Áp dụng bình luận / cảm xúc của người khác ngay từ tín hiệu, không tải lại cả bảng tin. */
    applyRemoteMomentChange({ type, momentId, action, reactions, comment, commentId }) {
      if (type !== 'moments' || !momentId) return false;
      if (action === 'react' && reactions) this._changeMoment(momentId, { reactions });
      else if (action === 'add_comment' && comment) this._addMomentComment(momentId, comment);
      else if (action === 'delete_comment' && commentId) this._removeMomentComment(momentId, commentId);
      else return false;
      return true;
    },

    // =========================================================================
    // BẢNG SA BÀN CHIẾN THUẬT & PLAYBOOK (TACTICS METHODS)
    // =========================================================================
    getTactics() {
      return this.data.tactics;
    },

    getTacticById(id) {
      return this.data.tactics.find(t => t.id === id);
    },

    _changeTactic(id, changes) {
      this.data.tactics = this.data.tactics.map(t => (t.id === id ? { ...t, ...changes } : t));
      this.commit('tactics');
    },

    async saveTactic(tactic) {
      const isUpdate = Boolean(tactic.id && this.getTacticById(tactic.id));
      const result = await this.write(isUpdate ? 'PUT' : 'POST', isUpdate ? pathOf('tactics', tactic.id) : '/tactics', tactic);
      if (!result.ok) return { success: false, error: result.error };
      if (isUpdate) {
        this._changeTactic(tactic.id, result.data);
      } else {
        this.data.tactics = [result.data, ...this.data.tactics.filter(t => t.id !== result.data.id)];
        this.commit('tactics');
      }
      return { success: true, tactic: result.data };
    },

    async deleteTactic(id) {
      const result = await this.write('DELETE', pathOf('tactics', id));
      if (!result.ok) return { success: false, error: result.error };
      this.data.tactics = this.data.tactics.filter(t => t.id !== id);
      this.commit('tactics');
      return { success: true };
    },

    async addTacticComment(tacticId, content) {
      const result = await this.write('POST', `${pathOf('tactics', tacticId)}/comments`, { content });
      if (!result.ok) return { success: false, error: result.error };
      this.applyTacticComment(tacticId, result.data);
      return { success: true, comment: result.data };
    },

    async deleteTacticComment(tacticId, commentId) {
      const result = await this.write('DELETE', `${pathOf('tactics', tacticId)}/comments/${encodeURIComponent(commentId)}`);
      if (!result.ok) return { success: false, error: result.error };
      this.removeTacticComment(tacticId, commentId);
      return { success: true };
    },

    applyTacticComment(tacticId, comment) {
      const comments = this.getTacticById(tacticId)?.comments || [];
      if (comments.some(c => c.id === comment.id)) return;
      this._changeTactic(tacticId, { comments: [...comments, comment] });
    },

    removeTacticComment(tacticId, commentId) {
      const comments = this.getTacticById(tacticId)?.comments || [];
      this._changeTactic(tacticId, { comments: comments.filter(c => c.id !== commentId) });
    },

    async toggleTacticLike(tacticId) {
      const result = await this.write('POST', `${pathOf('tactics', tacticId)}/like`, { userId: this.reactionKey() });
      if (!result.ok) return { success: false, error: result.error };
      this._changeTactic(tacticId, { likes: result.data.likes });
      return { success: true, isLiked: result.data.isLiked };
    }
  };
})(typeof self !== 'undefined' ? self : this);
