/**
 * FC TNT - Universal Validation Utilities (SSOT)
 * Chuẩn hóa và kiểm tra tính hợp lệ của dữ liệu đầu vào cho cả Client và Server (UMD pattern)
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) { // Trình duyệt
    root.TNTValidators = api;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  /**
   * Kiểm tra định dạng Avatar hợp lệ (URL web http/https hoặc Image Data URI)
   * Giới hạn dung lượng tối đa (mặc định 2.5MB cho base64)
   * Phòng chống DoS và ReDoS bằng thuật toán quét tuyến tính không backtracking
   */
  function isValidAvatar(avatar, maxSizeBytes = 2.5 * 1024 * 1024) {
    if (!avatar || typeof avatar !== 'string') return false;
    const trimmed = avatar.trim();
    if (!trimmed || trimmed.length > maxSizeBytes) return false;

    // Link ảnh web HTTP/HTTPS
    if (/^https?:\/\//i.test(trimmed)) return isValidHttpUrl(trimmed);

    // Hỗ trợ Data URI ảnh base64 chuẩn: PNG, JPEG, WEBP, GIF
    const match = trimmed.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,(.*)$/i);
    if (match) {
      const base64Data = match[2];
      if (!base64Data || base64Data.length === 0) return false;
      // Quét an toàn O(N) không backtracking: kiểm tra đầu mẫu và không chứa ký tự cấm
      return /^[A-Za-z0-9+/=]+$/.test(base64Data.slice(0, 100)) && !/[^A-Za-z0-9+/=\r\n]/.test(base64Data);
    }

    return false;
  }

  /**
   * Avatar do Quản trị viên nhập: thêm ảnh nội bộ và áo đấu SVG của khách mời (utils/guestJersey.js).
   * SVG trong thẻ <img> không chạy được script; phần dữ liệu chỉ gồm ký tự do encodeURIComponent sinh ra.
   */
  function isValidManagedAvatar(avatar) {
    if (avatar === '') return true;
    if (typeof avatar !== 'string') return false;
    const trimmed = avatar.trim();
    if (isLocalAsset(trimmed)) return true;
    if (/^data:image\/svg\+xml;utf8,[A-Za-z0-9%_.!~*'()-]+$/.test(trimmed)) return trimmed.length <= 20000;
    return isValidAvatar(trimmed);
  }

  function isLocalAsset(url) {
    return /^\/?assets\/[\w./-]+$/.test(url) && !url.includes('..');
  }

  /** Ảnh hoặc video của bài đăng: link web, ảnh nội bộ hoặc tệp base64 đúng định dạng. */
  function isValidMediaUrl(url) {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (isLocalAsset(trimmed) || isValidHttpUrl(trimmed)) return true;
    const head = trimmed.slice(0, 60).match(/^data:(?:image\/(?:jpeg|jpg|png|webp|gif)|video\/(?:mp4|webm|quicktime));base64,/i);
    return Boolean(head) && trimmed.length > head[0].length && !/[^A-Za-z0-9+/=]/.test(trimmed.slice(head[0].length));
  }

  /**
   * Danh sách loại cảm xúc hợp lệ
   */
  const VALID_REACTION_TYPES = ['heart', 'football', 'beer', 'fire'];

  function isValidReaction(reactionType) {
    return typeof reactionType === 'string' && VALID_REACTION_TYPES.includes(reactionType);
  }

  /**
   * Kiểm tra và làm sạch dữ liệu bình luận bài viết
   */
  function validateCommentInput(payload = {}) {
    const errors = [];
    const { authorName, content, avatar } = payload;

    if (!content || typeof content !== 'string' || !content.trim()) {
      errors.push('Nội dung bình luận không được để trống.');
    } else if (content.trim().length > 1000) {
      errors.push('Nội dung bình luận tối đa 1.000 ký tự.');
    }

    let cleanAuthor = 'Anh Em Phủi';
    if (authorName && typeof authorName === 'string' && authorName.trim()) {
      cleanAuthor = authorName.trim().slice(0, 60);
    }

    let cleanAvatar = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80';
    if (avatar && typeof avatar === 'string') {
      const trimmedAvatar = avatar.trim();
      // Avatar comment giới hạn 500KB
      if (isValidAvatar(trimmedAvatar, 500 * 1024)) {
        cleanAvatar = trimmedAvatar;
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      sanitized: {
        authorName: cleanAuthor,
        content: content && typeof content === 'string' ? content.trim() : '',
        avatar: cleanAvatar
      }
    };
  }

  /**
   * Kiểm tra tính hợp lệ và an toàn của URL (Web link, Video Cloudinary/YouTube, ảnh...)
   * Chỉ cho phép giao thức http: hoặc https:
   * Chống XSS qua các giao thức nguy hiểm (javascript:, vbscript:, data:text/html, file:, blob:...)
   */
  function isValidHttpUrl(urlStr, maxLength = 2048) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    const trimmed = urlStr.trim();
    if (!trimmed || trimmed.length > maxLength) return false;
    if (/[\s"'<>\\`]/.test(trimmed)) return false; // Các ký tự có thể thoát khỏi thuộc tính HTML
    if (/^(javascript|vbscript|data|file|about|blob):/i.test(trimmed)) return false;
    return /^https?:\/\/[a-z0-9]/i.test(trimmed);
  }

  return {
    isValidAvatar,
    isValidHttpUrl,
    isValidManagedAvatar,
    isValidMediaUrl,
    isValidReaction,
    validateCommentInput,
    VALID_REACTION_TYPES
  };
});
