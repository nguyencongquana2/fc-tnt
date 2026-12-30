/**
 * FC TNT - Thống kê cầu thủ và bảng xếp hạng từ lịch sử trận đấu
 * Dùng chung giữa trang Vinh danh, hồ sơ cầu thủ (trình duyệt) và Trợ lý FC TNT (máy chủ) để mọi nơi ra cùng con số.
 */

(function (root, factory) {
  const api = factory();
  // Ưu tiên window: khi build, Vite cũng cung cấp sẵn biến module
  if (root) root.TNTPlayerStats = api;
  else if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : null, function () {
  const MOTM_MIN_RATING = 7;

  /** Cầu thủ xuất sắc nhất trận: điểm cao nhất, từ 7.0 trở lên. Bằng điểm thì tính tất cả. Mọi nơi hiện MOTM đều dùng hàm này. */
  function motmPlayerIds(match) {
    const stats = match.playerStats || [];
    const highest = Math.max(0, ...stats.map(ps => Number(ps.rating) || 0));
    if (highest < MOTM_MIN_RATING) return [];
    return stats.filter(ps => Number(ps.rating) === highest).map(ps => ps.playerId);
  }

  function computePlayerStats(players, matches) {
    const byId = new Map(players.map(player => [player.id, {
      player,
      matchesPlayed: 0, totalRating: 0, avgRating: 0,
      totalGoals: 0, totalAssists: 0, goalContributions: 0,
      motmCount: 0, yellowCards: 0, redCards: 0,
      matchHistory: []
    }]));

    for (const match of matches) {
      const motm = motmPlayerIds(match);
      for (const ps of match.playerStats || []) {
        const entry = byId.get(ps.playerId);
        if (!entry) continue;
        const rating = Number(ps.rating) || 0;
        const goals = Number(ps.goals) || 0;
        const assists = Number(ps.assists) || 0;

        entry.matchesPlayed += 1;
        entry.totalRating += rating;
        entry.totalGoals += goals;
        entry.totalAssists += assists;
        entry.yellowCards += Number(ps.yellowCards) || 0;
        entry.redCards += Number(ps.redCards) || 0;
        if (motm.includes(ps.playerId)) entry.motmCount += 1;
        entry.matchHistory.push({
          matchId: match.id, date: match.date, opponent: match.opponent, result: match.result,
          score: `${match.homeScore} - ${match.awayScore}`,
          rating, goals, assists, note: ps.note || ''
        });
      }
    }

    return [...byId.values()].map(entry => {
      entry.avgRating = entry.matchesPlayed > 0 ? Number((entry.totalRating / entry.matchesPlayed).toFixed(2)) : 0;
      entry.goalContributions = entry.totalGoals + entry.totalAssists;
      return entry;
    });
  }

  /** Xếp hạng theo từng hạng mục; người chưa có số liệu ở hạng mục nào thì không có trong bảng đó. */
  function rankPlayerStats(stats) {
    const rank = (qualifies, ...keys) => stats.filter(qualifies).sort((a, b) => {
      for (const key of keys) if (a[key] !== b[key]) return b[key] - a[key];
      return 0;
    });
    const played = s => s.matchesPlayed > 0;
    return {
      topScorers: rank(s => s.totalGoals > 0, 'totalGoals', 'totalAssists', 'avgRating'),
      topAssists: rank(s => s.totalAssists > 0, 'totalAssists', 'totalGoals', 'avgRating'),
      topRatings: rank(played, 'avgRating', 'matchesPlayed', 'goalContributions'),
      topAppearances: rank(played, 'matchesPlayed', 'avgRating'),
      topMotm: rank(s => s.motmCount > 0, 'motmCount', 'avgRating'),
      allStats: stats
    };
  }

  /**
   * Kỳ tổng kết: 'all' (mọi trận), 'YYYY' (một năm) hoặc 'YYYY-MM' (một tháng).
   * Ngày trận lưu dạng 'YYYY-MM-DD' nên chỉ cần so tiền tố.
   */
  function filterMatchesByPeriod(matches, period = 'all') {
    if (!period || period === 'all') return matches;
    return matches.filter(match => String(match.date || '').startsWith(period + '-'));
  }

  /** Các tháng và năm có trận đã chấm điểm, mới nhất trước, kèm số trận của từng kỳ. */
  function listMatchPeriods(matches) {
    const months = new Map();
    const years = new Map();
    for (const match of matches) {
      const found = /^(\d{4})-(\d{2})-\d{2}/.exec(String(match.date || ''));
      if (!found || !(match.playerStats || []).length) continue;
      const [, year, month] = found;
      months.set(year + '-' + month, (months.get(year + '-' + month) || 0) + 1);
      years.set(year, (years.get(year) || 0) + 1);
    }
    const newestFirst = map => [...map].sort((a, b) => b[0].localeCompare(a[0])).map(([key, count]) => ({ key, count }));
    return { months: newestFirst(months), years: newestFirst(years) };
  }

  return { motmPlayerIds, computePlayerStats, rankPlayerStats, filterMatchesByPeriod, listMatchPeriods };
});
