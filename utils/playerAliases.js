/**
 * FC TNT - Shared Player Aliases & Nickname Matching Engine
 * Dùng chung giữa Backend (src/modules/ai) và Frontend (Live Companion & AI Rating)
 * Đảm bảo Single Source of Truth (SSOT) và tuân thủ nguyên tắc DRY
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) { // Trình duyệt
    root.getPlayerAliases = api.getPlayerAliases;
    root.setKnownAliases = api.setKnownAliases;
  }
})(typeof window !== 'undefined' ? window : null, function () {
  // Bảng biệt danh có tên thật nên không nằm trong file này (file này được gửi xuống trình duyệt).
  // Máy chủ nạp từ utils/officialAliases.js, trình duyệt nhận qua /api/data sau khi đăng nhập.
  let knownAliases = [];

  function setKnownAliases(list) {
    knownAliases = Array.isArray(list) ? list : [];
  }

  /**
   * Trích xuất danh sách tất cả các biến thể tên, biệt danh, số áo của cầu thủ
   * @param {Object} p - Cầu thủ
   * @returns {string[]} Danh sách các alias viết thường (độ dài >= 2)
   */
  function getPlayerAliases(p) {
    if (!p) return [];
    const aliases = new Set();
    const rawName = (p.name || '').toLowerCase().trim();
    const rawNick = (p.nickname || '').toLowerCase().trim();
    const numStr = String(p.number || '').trim();

    if (rawName) aliases.add(rawName);
    if (rawNick) aliases.add(rawNick);
    if (numStr) {
      aliases.add(`số ${numStr}`);
      aliases.add(`#${numStr}`);
    }

    const nameParts = rawName.split(/\s+/);
    if (nameParts.length > 1) {
      aliases.add(nameParts[nameParts.length - 1]);
    }
    const nickParts = rawNick.split(/\s+/);
    if (nickParts.length > 1) {
      aliases.add(nickParts[0]);
      aliases.add(nickParts[nickParts.length - 1]);
    }

    for (const item of knownAliases) {
      if (item.position && item.position !== p.position) continue;
      if (item.match.some(m => rawName.includes(m) || rawNick.includes(m))) {
        item.aliases.forEach(a => aliases.add(a));
      }
    }

    return Array.from(aliases).filter(a => a.length >= 2);
  }

  return {
    getPlayerAliases,
    setKnownAliases
  };
});
