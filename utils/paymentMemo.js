/**
 * FC TNT - Nội dung chuyển khoản tiền sân (SSOT)
 * Client dùng để tạo nội dung trong mã QR, server dùng để đọc lại khi nhận webhook ngân hàng.
 * Hai phía phải dùng chung file này, nếu không tiền sẽ bị ghi cho nhầm người.
 *
 * Cú pháp hiện hành:  TNT M<mã trận> ID<mã cầu thủ>     vd: TNT M1789460208086 ID3
 * Cú pháp cũ:         TNT M<mã trận> P<số áo>           vd: TNT M1789460208086 P8
 * Tin nhắn báo nợ:    TNT <Tên> Tran <yyyymmdd>         vd: TNT Truong Giang Tran 20260910
 * Nhập tay tối giản:  TNT <Tên> hoặc TNT <số áo>
 */

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; // Node.js
  if (root) root.TNTPaymentMemo = api; // Trình duyệt
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function matchCodeOf(matchId) {
    return String(matchId || '').replace(/^(match_|m_)/, '');
  }

  function playerCodeOf(playerId) {
    return String(playerId || '').replace(/^p_/, '');
  }

  /** Tạo nội dung chuyển khoản; bỏ trống playerId để tạo mã chung của trận. */
  function buildPaymentMemo(matchId, playerId) {
    const memo = `TNT M${matchCodeOf(matchId)}`;
    return playerId ? `${memo} ID${playerCodeOf(playerId)}` : memo;
  }

  /** Bỏ dấu, viết hoa, gom khoảng trắng: ngân hàng thường tự bỏ dấu nội dung. */
  function normalizeName(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[đĐ]/g, 'D')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, ' ')
      .trim();
  }

  /** Đọc nội dung chuyển khoản. Trả về null nếu không phải khoản tiền sân của FC TNT. */
  function parsePaymentMemo(description) {
    const clean = normalizeName(description);
    const start = clean.match(/(?:^|[^A-Z])TNT(?![A-LN-Z]) ?/);
    if (!start) return null;

    let rest = clean.slice(start.index + start[0].length);
    if (/\bNOP QUY\b/.test(rest)) return null; // Nạp quỹ do thủ quỹ ghi sổ riêng

    const memo = { matchCode: null, matchDate: null, jerseyNumber: null, playerCode: null, nameWords: [] };

    const date = rest.match(/\bTRAN ?(20\d{6})(?!\d)/);
    if (date) {
      memo.matchDate = `${date[1].slice(0, 4)}-${date[1].slice(4, 6)}-${date[1].slice(6, 8)}`;
      rest = `${rest.slice(0, date.index)} `;
    } else {
      const match = rest.match(/^(?:MATCH|TRAN|M) ?(\d{1,20})(?!\d)/);
      if (match) {
        memo.matchCode = match[1];
        rest = rest.slice(match[0].length);
      }
    }
    rest = rest.trim();

    const byId = rest.match(/^ID ?(\d{1,20})(?!\d)/);
    const byNumber = rest.match(/^(?:CAUTHU|CAU THU|SO AO|SO|P)? ?(\d{1,3})(?![0-9A-Z])/);
    if (byId) memo.playerCode = byId[1];
    else if (byNumber) memo.jerseyNumber = Number(byNumber[1]);
    else if (rest) memo.nameWords = rest.split(' ').slice(0, 8);

    return memo;
  }

  function longestNameMatch(player, words, exact) {
    let best = 0;
    for (const raw of [player.name, player.nickname, player.username]) {
      const name = normalizeName(raw);
      if (name.length < 2) continue;
      const nameWords = name.split(' ');
      const isPrefix = nameWords.every((word, i) => word === words[i]);
      if (isPrefix && (!exact || nameWords.length === words.length)) best = Math.max(best, nameWords.length);
    }
    return best;
  }

  /**
   * Tìm đúng MỘT cầu thủ khớp nội dung. Hai người cùng số áo hoặc cùng tên thì trả về AMBIGUOUS:
   * thà để thủ quỹ xác nhận tay còn hơn ghi tiền cho nhầm người.
   */
  function findPlayerByMemo(memo, players) {
    let found = [];
    if (memo.playerCode) {
      found = players.filter(p => playerCodeOf(p.id) === memo.playerCode);
    } else if (memo.jerseyNumber !== null) {
      found = players.filter(p => Number(p.number) === memo.jerseyNumber);
    } else if (memo.nameWords.length > 0) {
      // Không có mốc "Tran ..." thì ngân hàng có thể nối thêm mã giao dịch sau tên.
      const exact = memo.matchDate !== null;
      const scored = players.map(p => ({ p, score: longestNameMatch(p, memo.nameWords, exact) }));
      const best = Math.max(0, ...scored.map(s => s.score));
      if (best > 0) found = scored.filter(s => s.score === best).map(s => s.p);
    }
    if (found.length === 1) return { player: found[0], reason: null };
    return { player: null, reason: found.length > 1 ? 'AMBIGUOUS' : 'NOT_FOUND' };
  }

  return { buildPaymentMemo, findPlayerByMemo, matchCodeOf, normalizeName, parsePaymentMemo, playerCodeOf };
});
