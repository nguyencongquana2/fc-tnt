/** Bộ luật hiểu câu hỏi của Trợ lý, kiểm tra trên danh sách cầu thủ thật của đội. */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { ToolCall } from '../src/modules/assistant/assistant.types.ts';
import { sanitizeCall, withRuleDates } from '../src/modules/assistant/llm-planner.ts';
import { displayName, findDays, findPeriod } from '../src/modules/assistant/mentions.ts';
import { isWorldFootball, understand } from '../src/modules/assistant/understand.ts';
import { addDays, parseQuestion, todayInVietnam } from '../src/modules/assistant/vietnamese.ts';
import { OFFICIAL_PLAYERS } from '../src/shared/shared-utils.ts';

const known = { players: OFFICIAL_PLAYERS, opponents: ['FC Anh Em', 'Hà Đông United', 'FC Sao Mai'] };
const id = (name: string) => {
  const player = OFFICIAL_PLAYERS.find(p => displayName(p) === name || p.name === name);
  assert.ok(player, `Không có cầu thủ ${name}`);
  return player.id;
};
const today = todayInVietnam();
const thisMonth = today.slice(0, 7);

const check = (cases: [string, ToolCall | null][], previous?: ToolCall) => {
  for (const [question, expected] of cases) {
    assert.deepEqual(understand(question, known, previous).call, expected, question);
  }
};

test('Hiểu câu hỏi về thời tiết', () => {
  check([
    ['Tối nay đá được không?', { tool: 'weather', days: [today] }],
    ['toi nay co mua khong', { tool: 'weather', days: [today] }],
    ['Mai slot 22h15 có mưa không', { tool: 'weather', days: [addDays(today, 1)], slot: 'slot_2' }],
    ['Tuần này ngày nào đá đẹp nhất?', { tool: 'weather', focus: 'best_day' }],
    ['Nên đi giày gì?', { tool: 'weather', focus: 'boots' }],
    ['Thời tiết tại sân thế nào', { tool: 'weather' }],
    ['thoi tiet tai san the nao', { tool: 'weather' }],
    ['Trời quang không anh em ơi', { tool: 'weather' }],
    ['Tối nay có dông sét không?', { tool: 'weather', days: [today], focus: 'storm' }]
  ]);
});

test('Hiểu câu hỏi về cầu thủ và không nhầm từ thông dụng thành tên người', () => {
  check([
    ['Quân Kun ghi mấy bàn?', { tool: 'player_stats', players: [id('Quân Kun')] }],
    ['thong ke cua quan kun', { tool: 'player_stats', players: [id('Quân Kun')] }],
    ['Thống kê của tôi', { tool: 'player_stats', players: ['me'] }],
    ['tôi ghi được mấy bàn tháng này', { tool: 'player_stats', players: ['me'], period: thisMonth }],
    ['Ai ghi nhiều bàn nhất?', { tool: 'leaderboard', metric: 'goals' }],
    ['ai ghi nhieu ban nhat', { tool: 'leaderboard', metric: 'goals' }],
    ['Vua phá lưới là ai', { tool: 'leaderboard', metric: 'goals' }],
    ['Ai kiến tạo nhiều nhất tháng này?', { tool: 'leaderboard', metric: 'assists', period: thisMonth }],
    ['Ai có điểm trung bình cao nhất?', { tool: 'leaderboard', metric: 'rating' }],
    ['Ai ra sân nhiều nhất', { tool: 'leaderboard', metric: 'appearances' }],
    ['Phong độ của Thắng', { tool: 'player_stats', players: [id('Công Thắng')] }],
    ['còn Tài thì ghi mấy bàn', { tool: 'player_stats', players: [id('Tài Thọ')] }],
    ['số 10 ghi mấy bàn', { tool: 'player_stats', players: [id('Hùng Sứt')] }],
    ['So sánh phong độ Quân Kun với Đức Bắc', { tool: 'player_stats', players: [id('Quân Kun'), id('Đức Bắc')] }],
    ['Đội mình thắng bao nhiêu trận?', { tool: 'matches' }],
    ['Trận gần nhất ai ghi bàn?', { tool: 'matches', limit: 1 }],
    ['doi minh thang bao nhieu tran', { tool: 'matches' }],
    ['Tháng 11/2025 anh em đá mấy trận', { tool: 'matches', period: '2025-11' }],
    ['Trận gặp Anh Em kết quả sao', { tool: 'matches', opponent: 'FC Anh Em' }],
    ['Bảng xếp hạng', { tool: 'leaderboard', metric: 'rating' }],
    ['5 trận gần đây thế nào?', { tool: 'matches', limit: 5 }],
    ['Kết quả gặp Hà Đông United', { tool: 'matches', opponent: 'Hà Đông United' }]
  ]);
});

test('Hiểu câu hỏi về quỹ', () => {
  check([
    ['Số dư của tôi', { tool: 'fund_balance', players: ['me'] }],
    ['so du cua toi', { tool: 'fund_balance', players: ['me'] }],
    ['Tôi còn bao nhiêu tiền?', { tool: 'fund_balance', players: ['me'] }],
    ['số dư Quân Kun', { tool: 'fund_balance', players: [id('Quân Kun')] }],
    ['Quỹ đội còn bao nhiêu?', { tool: 'fund_balance', scope: 'team' }],
    ['quy doi con bao nhieu', { tool: 'fund_balance', scope: 'team' }],
    ['Ai đang nợ quỹ?', { tool: 'fund_balance', scope: 'debtors' }],
    ['Lịch sử trừ tiền của tôi', { tool: 'fund_history', players: ['me'], kind: 'out' }],
    ['lich su tru tien cua toi', { tool: 'fund_history', players: ['me'], kind: 'out' }],
    ['Tháng này tôi bị trừ bao nhiêu?', { tool: 'fund_history', players: ['me'], kind: 'out', period: thisMonth }],
    ['thang nay toi bi tru tien may lan', { tool: 'fund_history', players: ['me'], kind: 'out', period: thisMonth }],
    ['Quân Kun đã nạp bao nhiêu?', { tool: 'fund_history', players: [id('Quân Kun')], kind: 'in' }],
    ['Lịch sử trừ tiền của cả đội', { tool: 'fund_history', scope: 'team', kind: 'out' }],
    ['Lịch sử giao dịch', { tool: 'fund_history' }]
  ]);
});

test('Tên mà bot tự gợi ý luôn được hiểu đúng người', () => {
  for (const player of OFFICIAL_PLAYERS) {
    for (const question of [`Số dư của ${displayName(player)}`, `Thống kê của ${displayName(player)}`]) {
      const { call } = understand(question, known);
      assert.deepEqual(call?.players, [player.id], question);
    }
  }
});

test('Tên trùng nhiều người thì hỏi lại', () => {
  const { call, ambiguous } = understand('Nam ghi mấy bàn?', known);
  assert.equal(call?.players, undefined);
  assert.ok(ambiguous.length >= 2);
  for (const player of ambiguous) {
    const picked = understand(`${displayName(player)} (số ${player.number})`, known, call);
    assert.deepEqual(picked.call, { tool: 'player_stats', players: [player.id] });
  }
});

test('Hiểu câu hỏi nối tiếp theo câu trước', () => {
  const balance: ToolCall = { tool: 'fund_balance', players: ['me'] };
  check([['Còn Quân Kun thì sao?', { tool: 'fund_balance', players: [id('Quân Kun')] }]], balance);
  check([['Còn tháng này?', { tool: 'fund_history', players: ['me'], kind: 'out', period: thisMonth }]],
    { tool: 'fund_history', players: ['me'], kind: 'out' });
  check([['còn ngày mai?', { tool: 'weather', days: [addDays(today, 1)], slot: 'slot_2' }]],
    { tool: 'weather', days: [today], slot: 'slot_2' });
});

test('Câu ngoài phạm vi thì không đoán bừa', () => {
  check([['Kể chuyện cười đi', null], ['Đội hình tối nay', null], ['Cách nạp tiền vào quỹ', null], ['asdfgh', null], ['Messi bao nhiêu tuổi', null]]);
});

test('Đổi mốc thời gian đúng ở ranh giới năm và thứ trong tuần', () => {
  const period = (question: string, date: string) => findPeriod(parseQuestion(question), date);
  assert.equal(period('tháng trước', '2026-01-05'), '2025-12');
  assert.equal(period('tháng 12 tôi đá mấy trận', '2026-03-01'), '2025-12');
  assert.equal(period('thang 2 nam 2025 the nao', '2026-03-01'), '2025-02');
  assert.equal(period('năm ngoái', '2026-03-01'), '2025');
  const days = (question: string, date: string) => findDays(parseQuestion(question), date);
  assert.deepEqual(days('thứ 6 với chủ nhật', '2026-12-04'), ['2026-12-04', '2026-12-06']); // 4/12/2026 là thứ Sáu
  assert.deepEqual(days('cuối tuần đá được không', '2026-12-04'), ['2026-12-05', '2026-12-06']);
  assert.deepEqual(days('1/1 có mưa không', '2026-12-30'), ['2027-01-01']);
  assert.deepEqual(days('tháng này', '2026-12-04'), []);
});

test('Lời gọi từ mô hình hoặc trình duyệt được kiểm tra lại từng trường', () => {
  assert.equal(sanitizeCall({ tool: 'delete_all' }, known), null);
  assert.equal(sanitizeCall('weather', known), null);
  assert.deepEqual(sanitizeCall({
    tool: 'fund_history', players: ['Quân Kun', 'me', { $ne: null }, 'Người Lạ'], kind: 'steal', period: '2026-13', limit: 9999,
    opponent: 'Đội Bịa', days: ['hôm nay', '2026-12-04'], scope: { $gt: '' }
  }, known), { tool: 'fund_history', players: [id('Quân Kun'), 'me'], limit: 10, days: ['2026-12-04'] });
});

test('Ngày, tháng đọc được bằng luật thì thay cho kết quả của mô hình', () => {
  const day = '2026-12-07'; // Thứ Hai
  assert.deepEqual(withRuleDates({ tool: 'weather', days: ['2026-12-31'] }, 'thứ 5 có mưa không', day), { tool: 'weather', days: ['2026-12-10'] });
  assert.deepEqual(withRuleDates({ tool: 'weather', days: ['2026-12-08'] }, 'trời có đẹp không', day), { tool: 'weather', days: ['2026-12-08'] });
  assert.deepEqual(withRuleDates({ tool: 'fund_history', period: '2026-12' }, 'thang truoc toi bi tru bao nhieu', day),
    { tool: 'fund_history', period: '2026-11' });
  assert.deepEqual(withRuleDates({ tool: 'help' }, 'tháng này bạn làm được gì', day), { tool: 'help' });
});

test('"bạn" là đại từ, câu hỏi về chính trợ lý thì giới thiệu', () => {
  const guests = [9, 10, 11].map(n => ({ id: `guest_${n}`, name: `Khách ${n}`, nickname: 'Bạn ct', number: 90 + n, position: 'MF' }));
  const withGuests = { ...known, players: [...OFFICIAL_PLAYERS, ...guests] } as typeof known;
  const fund: ToolCall = { tool: 'fund_history', players: ['me'] };
  for (const question of ['Bạn là ai', 'BẠn đang làm gì', 'Tôi đang muốn biết về các guardrails của bạn?', 'bạn làm được gì']) {
    for (const previous of [undefined, fund]) {
      const { call, ambiguous } = understand(question, withGuests, previous);
      assert.deepEqual(call, { tool: 'help' }, question);
      assert.equal(ambiguous.length, 0, question);
    }
  }
  assert.deepEqual(understand('Số dư của Bạn ct', withGuests).ambiguous.length, 3);
});

test('Chỉ nhắc "tôi" trong câu dài thì không coi là hỏi nối tiếp', () => {
  const fund: ToolCall = { tool: 'fund_balance', players: ['me'] };
  assert.deepEqual(understand('Còn tôi thì sao?', known, fund).call, fund);
  assert.equal(understand('tôi đang tính rủ thêm mấy đứa bạn cùng công ty', known, fund).call, null);
});

test('Đoán từ dấu hiệu yếu thì đánh dấu không chắc để hỏi mô hình', () => {
  assert.equal(understand('Ai ghi nhiều bàn nhất?', known).sure, true);
  assert.equal(understand('bàn', known).sure, false);
  assert.equal(understand('hello', known).sure, true);
  assert.equal(understand('hello mọi người cuối tuần này có ai rảnh không', known).sure, false);
});

test('Bóng đá thế giới thì không đoán thành số liệu của đội', () => {
  for (const question of ['Messi và Ronaldo ai giỏi hơn?', 'Arsenal đá với Chelsea tối nay', 'CR7 ghi bao nhiêu bàn']) {
    assert.ok(isWorldFootball(question), question);
  }
  assert.equal(isWorldFootball('Ai ghi nhiều bàn nhất?'), false);
  assert.equal(isWorldFootball('trời mù sương có đá được không'), false);
});

test('Câu dài chỉ nhắc tên người thì không coi là hỏi nối tiếp', () => {
  const fund: ToolCall = { tool: 'fund_history', players: ['me'] };
  assert.deepEqual(understand('hôm qua Quân Kun đi đâu mà không thấy', known, fund).call, { tool: 'player_stats', players: [id('Quân Kun')] });
});
