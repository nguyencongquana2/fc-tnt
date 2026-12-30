/** Tổng kết Vinh danh theo kỳ (lọc trận theo tháng / năm, liệt kê các kỳ có dữ liệu) và cách chọn cầu thủ xuất sắc nhất trận. */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

const require = createRequire(import.meta.url);

type PeriodMatch = { id: string; date: string; playerStats?: { playerId: string; rating?: number; goals?: number }[] };

const { motmPlayerIds, computePlayerStats, filterMatchesByPeriod, listMatchPeriods } = require('../utils/playerStats.js') as {
  motmPlayerIds(match: PeriodMatch): string[];
  computePlayerStats(players: { id: string }[], matches: PeriodMatch[]): { player: { id: string }; matchesPlayed: number; totalGoals: number; motmCount: number }[];
  filterMatchesByPeriod(matches: PeriodMatch[], period?: string): PeriodMatch[];
  listMatchPeriods(matches: PeriodMatch[]): Record<'months' | 'years', { key: string; count: number }[]>;
};

const played = (id: string, date: string, goals = 0): PeriodMatch =>
  ({ id, date, playerStats: [{ playerId: 'p_1', rating: 7, goals }] });

const matches = [
  played('m1', '2025-12-28', 1),
  played('m2', '2026-01-04', 2),
  played('m3', '2026-12-03', 3),
  played('m4', '2026-12-07', 4),
  { id: 'm5', date: '2026-12-20' } // trận chưa đá: chưa có điểm
];

describe('tổng kết theo kỳ', () => {
  test('lọc đúng tháng và năm, "all" giữ nguyên mọi trận', () => {
    assert.deepEqual(filterMatchesByPeriod(matches, '2026-12').map(m => m.id), ['m3', 'm4', 'm5']);
    assert.deepEqual(filterMatchesByPeriod(matches, '2026').map(m => m.id), ['m2', 'm3', 'm4', 'm5']);
    assert.equal(filterMatchesByPeriod(matches, 'all').length, matches.length);
    assert.equal(filterMatchesByPeriod(matches).length, matches.length);
  });

  test('tháng 1 không lẫn sang tháng 10, 11, 12', () => {
    assert.deepEqual(filterMatchesByPeriod(matches, '2026-01').map(m => m.id), ['m2']);
  });

  test('chỉ liệt kê kỳ có trận đã chấm điểm, mới nhất trước', () => {
    assert.deepEqual(listMatchPeriods(matches), {
      months: [{ key: '2026-12', count: 2 }, { key: '2026-01', count: 1 }, { key: '2025-12', count: 1 }],
      years: [{ key: '2026', count: 3 }, { key: '2025', count: 1 }]
    });
  });

  test('số liệu cầu thủ chỉ tính trong kỳ đã chọn', () => {
    const [entry] = computePlayerStats([{ id: 'p_1' }], filterMatchesByPeriod(matches, '2026-12'));
    assert.equal(entry.matchesPlayed, 2);
    assert.equal(entry.totalGoals, 7);
  });
});

describe('cầu thủ xuất sắc nhất trận', () => {
  const rated = (...ratings: (number | undefined)[]): PeriodMatch =>
    ({ id: 'm', date: '2026-12-03', playerStats: ratings.map((rating, i) => ({ playerId: `p_${i + 1}`, rating })) });

  test('là người điểm cao nhất, từ 7 trở lên', () => {
    assert.deepEqual(motmPlayerIds(rated(6.5, 8.2, 7.9)), ['p_2']);
    assert.deepEqual(motmPlayerIds(rated(7, 6)), ['p_1']);
    assert.deepEqual(motmPlayerIds(rated(6.9, 6.5)), []);
  });

  test('bằng điểm thì tính tất cả, và hồ sơ của từng người đều được cộng', () => {
    const match = rated(8, 7.5, 8);
    assert.deepEqual(motmPlayerIds(match), ['p_1', 'p_3']);
    const stats = computePlayerStats([{ id: 'p_1' }, { id: 'p_2' }, { id: 'p_3' }], [match]);
    assert.deepEqual(stats.map(s => s.motmCount), [1, 0, 1]);
  });

  test('trận chưa chấm điểm thì không có ai', () => {
    assert.deepEqual(motmPlayerIds({ id: 'm', date: '2026-12-20' }), []);
    assert.deepEqual(motmPlayerIds(rated(undefined, undefined)), []);
  });
});
