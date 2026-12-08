/** Hiểu câu hỏi bằng luật: nhanh, miễn phí, chạy cả khi không có mô hình ngôn ngữ nào. */

import { ME } from './assistant.types.ts';
import type { Metric, ToolCall } from './assistant.types.ts';
import { findDays, findPeriod, findSubjects } from './mentions.ts';
import type { Named } from './mentions.ts';
import { has, parseQuestion, stripAccents, todayInVietnam, without } from './vietnamese.ts';
import type { Question } from './vietnamese.ts';

export interface KnownNames {
  players: Named[];
  opponents: string[];
}

const WEATHER = [
  'thời tiết', 'dự báo', 'mưa', 'nắng', 'dông', 'giông', 'sét', 'sấm', 'bão', 'trời', 'nhiệt độ', 'bao nhiêu độ', 'mấy độ', 'lạnh', 'nóng',
  'giày', 'đinh', 'tf', 'mặt sân', 'sân ướt', 'sân khô', 'trơn', 'róc nước', 'đá được', 'nên đá', 'slot', 'lên kèo', 'chốt kèo',
  'ngày nào đẹp', 'hôm nào đẹp', 'ngày đẹp', 'ngày nào đá', 'hôm nào đá', 'mua', 'giay', 'troi'
];
const HISTORY = [
  'lịch sử', 'giao dịch', 'sao kê', 'biến động', 'thu chi', 'trừ tiền', 'bị trừ', 'trừ bao nhiêu', 'đã trừ', 'khoản trừ', 'trừ quỹ',
  'trừ những', 'trừ mấy', 'nạp', 'đã đóng', 'đóng bao nhiêu', 'đóng quỹ', 'nộp', 'tiền sân', 'hết bao nhiêu tiền', 'tốn bao nhiêu'
];
// Hỏi cách làm chứ không hỏi số liệu
const HOW_TO_PAY = ['cách nạp', 'cách đóng', 'cách nộp', 'nạp thế nào', 'nạp như thế nào', 'nạp kiểu gì', 'nạp ở đâu', 'đóng ở đâu'];
const DEBTORS = [
  'ai nợ', 'ai đang nợ', 'ai còn nợ', 'ai âm', 'ai đang âm', 'ai bị âm', 'những ai nợ', 'nợ quỹ', 'âm quỹ', 'đang âm', 'danh sách nợ',
  'người nợ', 'ai thiếu', 'ai còn thiếu', 'ai chưa đóng', 'ai chưa nộp'
];
const BALANCE = [
  'số dư', 'quỹ', 'ví', 'nợ', 'còn bao nhiêu tiền', 'còn tiền', 'tiền còn', 'còn mấy đồng', 'bao nhiêu tiền', 'tài khoản còn',
  'quỹ đội', 'quỹ còn', 'quỹ hiện', 'tổng quỹ'
];
const WHOLE_TEAM = [
  'quỹ đội', 'quỹ chung', 'tổng quỹ', 'quỹ của đội', 'cả đội', 'toàn đội', 'mọi người', 'anh em', 'đội còn', 'quỹ còn', 'quỹ hiện'
];
const ONE_MATCH = [
  'trận gần nhất', 'trận gần đây nhất', 'trận vừa rồi', 'trận vừa qua', 'trận trước', 'trận cuối', 'trận mới nhất', 'trận hôm trước',
  'trận hôm qua'
];
const MATCHES = [
  'kết quả', 'trận gần đây', 'trận đấu', 'tỉ số', 'tỷ số', 'thành tích', 'đối đầu', 'lịch sử đấu', 'lịch sử trận', 'thắng', 'thua', 'hòa', 'hoà',
  'bao nhiêu trận', 'mấy trận', 'trận nào', 'gặp đội', 'đá với'
];
const RANKING = [
  'ai', 'top', 'xếp hạng', 'vua phá lưới', 'nhiều nhất', 'cao nhất', 'tốt nhất', 'hay nhất', 'dẫn đầu', 'mvp', 'nhất đội', 'ghi nhiều'
];
// Thứ tự có ý nghĩa: "điểm" và "bàn" chung chung nên đứng sau
const METRIC_WORDS: [Metric, string[]][] = [
  ['assists', ['kiến tạo', 'đường chuyền']],
  ['motm', ['motm', 'mvp', 'xuất sắc nhất']],
  ['cards', ['thẻ vàng', 'thẻ đỏ', 'thẻ phạt', 'thẻ']],
  ['goals', ['bàn', 'phá lưới', 'ghi bàn', 'làm bàn', 'ghi nhiều', 'ban thang', 'may ban']],
  ['appearances', ['ra sân', 'đá nhiều', 'nhiều trận', 'chăm', 'đi đá']],
  ['rating', ['điểm', 'phong độ', 'hay nhất', 'tốt nhất']]
];
const STATS = ['thống kê', 'chỉ số', 'bao nhiêu trận', 'mấy trận', 'mấy điểm', 'mấy bàn', 'thế nào', 'ra sao'];
const GREETINGS = ['giúp', 'trợ giúp', 'hướng dẫn', 'hỏi gì', 'xin chào', 'chào', 'hello', 'hi', 'alo', 'help'];
// Hỏi về chính trợ lý: luôn giới thiệu, kể cả khi câu dài
const ABOUT_ME = [
  'bạn là ai', 'bạn là gì', 'bạn tên gì', 'bạn tên là gì', 'bạn làm gì', 'bạn đang làm gì', 'bạn làm được gì', 'làm được gì',
  'bạn biết gì', 'bạn giúp được gì', 'giới thiệu', 'guardrail', 'guardrails', 'giới hạn của bạn', 'quy tắc của bạn',
  'bạn có thể làm', 'bot là ai', 'trợ lý là ai', 'who are you'
];
// Bóng đá thế giới: ngoài phạm vi, trả lời luôn chứ không để mô hình đoán thành bảng xếp hạng của đội
const WORLD_FOOTBALL = [
  'messi', 'ronaldo', 'cr7', 'neymar', 'mbappe', 'haaland', 'pele', 'maradona', 'premier league', 'ngoại hạng anh', 'champions league',
  'cúp c1', 'world cup', 'euro', 'la liga', 'serie a', 'real madrid', 'barcelona', 'barca', 'man city', 'man united', 'manchester', 'liverpool',
  'arsenal', 'chelsea', 'quang hải', 'công phượng', 'tuyển việt nam', 'đội tuyển'
];

/** Câu hỏi về bóng đá thế giới, không phải về FC TNT. */
export function isWorldFootball(raw: string): boolean {
  const question = parseQuestion(raw);
  return WORLD_FOOTBALL.some(phrase => question.plain.includes(` ${stripAccents(phrase)} `));
}

function metricOf(question: Question): Metric | undefined {
  const rest = without(question, ['bao nhiêu trận']); // Gõ không dấu thì lẫn với "nhiều trận"
  return METRIC_WORDS.find(([, words]) => has(rest, ...words))?.[0] ?? (has(question, 'xếp hạng') ? 'rating' : undefined);
}

function findOpponent(question: Question, opponents: string[]): string | undefined {
  return opponents.find(name => {
    const core = stripAccents(name.toLowerCase()).replace(/\bfc\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    if (core === 'anh em') return / (gap|voi|fc) anh em /.test(question.plain); // Thường là cách gọi cả đội
    return core.length >= 3 && question.plain.includes(` ${core} `);
  });
}

function findSlot(question: Question): ToolCall['slot'] {
  if (has(question, '22h15', '22 15', '10h15', 'slot 2', 'ca 2', 'ca muộn', 'đá muộn')) return 'slot_2';
  if (has(question, '20h45', '20 45', '8h45', 'slot 1', 'ca 1', 'ca sớm', 'đá sớm')) return 'slot_1';
  return undefined;
}

function findFocus(question: Question): ToolCall['focus'] {
  if (has(question, 'dông', 'giông', 'sét', 'sấm')) return 'storm';
  if (has(question, 'giày', 'đinh', 'tf', 'giay')) return 'boots';
  if (has(question, 'ngày nào', 'hôm nào', 'ngày đẹp', 'đẹp nhất')) return 'best_day';
  return undefined;
}

/** Bỏ các trường không có giá trị để lời gọi gọn và dễ so sánh. */
export function compact(call: ToolCall): ToolCall {
  return Object.fromEntries(Object.entries(call)
    .filter(([, value]) => value !== undefined && !(Array.isArray(value) && value.length === 0))) as unknown as ToolCall;
}

export interface Understanding {
  call: ToolCall | null;
  /** false: bộ luật chỉ đoán từ một dấu hiệu yếu, nên hỏi mô hình trước rồi mới dùng kết quả này. */
  sure: boolean;
  /** Tên gọi ứng với nhiều người: cần hỏi lại. */
  ambiguous: Named[];
}

/**
 * previous: lời gọi của câu trả lời trước, để hiểu "còn Quân thì sao?", "thế tháng trước?".
 * today: chỉ đổi khi chấm điểm trên dữ liệu có ngày giả định (finetune/eval.ts).
 */
export function understand(raw: string, known: KnownNames, previous?: ToolCall | null, today = todayInVietnam()): Understanding {
  const question = parseQuestion(raw);
  const { players, ambiguous } = findSubjects(question, known.players);
  const period = findPeriod(question, today);
  const days = findDays(question, today);
  const slot = findSlot(question);
  const opponent = findOpponent(question, known.opponents);
  const metric = metricOf(question);
  const words = question.text.trim().split(' ').length;
  const result = (call: ToolCall | null, sure = true): Understanding => ({ call: call && compact(call), sure: sure && call !== null, ambiguous });

  if (players.every(id => id === ME) && ambiguous.length === 0 && has(question, ...ABOUT_ME)) return result({ tool: 'help' });

  if (has(question, ...HOW_TO_PAY)) return result(null);
  if (has(question, ...DEBTORS) && players.length === 0) return result({ tool: 'fund_balance', scope: 'debtors' });
  if (has(question, 'lịch sử đấu', 'lịch sử trận', 'lịch sử đối đầu')) return result({ tool: 'matches', period, opponent });
  if (has(question, ...HISTORY)) {
    const isIn = has(question, 'nạp', 'đã đóng', 'đóng bao nhiêu', 'đóng quỹ', 'nộp');
    const isOut = has(question, 'trừ', 'bị trừ', 'trừ tiền', 'đã trừ', 'tiền sân', 'hết bao nhiêu tiền', 'tốn bao nhiêu');
    return result({
      tool: 'fund_history', players, period,
      scope: players.length === 0 && has(question, ...WHOLE_TEAM) ? 'team' : undefined,
      kind: isIn === isOut ? undefined : isIn ? 'in' : 'out'
    });
  }
  if (has(question, ...BALANCE)) {
    return result({
      tool: 'fund_balance', players,
      scope: players.length === 0 && has(question, ...WHOLE_TEAM) ? 'team' : undefined
    });
  }
  if (has(question, ...WEATHER)) return result({ tool: 'weather', days, slot, focus: findFocus(question) });
  if (players.length === 0 && ambiguous.length === 0) {
    if (has(question, ...ONE_MATCH)) return result({ tool: 'matches', limit: 1, opponent });
    if (has(question, ...RANKING) && metric) return result({ tool: 'leaderboard', metric, period });
  }

  const asksStats = Boolean(metric) || has(question, ...STATS);
  if (players.length > 0 || ambiguous.length > 0) {
    // Hỏi nối tiếp thường ngắn ("còn Quân thì sao?"); câu dài chỉ nhắc tên người thì chưa chắc đã nối tiếp
    const soundsLikeFollowUp = words <= 6 || has(question, 'còn', 'thì sao', 'thế còn', 'vậy còn');
    const isFollowUp = previous && soundsLikeFollowUp && !metric && !has(question, 'thống kê', 'chỉ số', 'phong độ')
      && ['player_stats', 'fund_balance', 'fund_history'].includes(previous.tool);
    if (isFollowUp) return result({ ...previous, scope: undefined, players, period: period ?? previous.period });
    // Nhắc tên cầu thủ mà không rõ hỏi gì ("Tiến có đang gánh team không") thì gần như luôn là xem thống kê
    if (asksStats || players.some(id => id !== ME) || ambiguous.length > 0) return result({ tool: 'player_stats', players, period });
  }
  if (metric && has(question, 'bảng', 'đội', 'cả đội')) return result({ tool: 'leaderboard', metric, period });
  if (opponent || has(question, ...MATCHES)) {
    const limit = Number(question.plain.match(/ (\d{1,2}) tran /)?.[1]) || undefined;
    return result({ tool: 'matches', limit, period, opponent });
  }
  if (period && previous && ['player_stats', 'fund_history', 'leaderboard', 'matches'].includes(previous.tool)) {
    return result({ ...previous, period });
  }
  const asksAboutDay = previous?.tool === 'weather' || question.text.trim().split(' ').length <= 3
    || has(question, 'đá', 'kèo', 'thế nào', 'sao', 'nên', 'da duoc');
  if (slot || (days.length > 0 && asksAboutDay)) {
    return result(previous?.tool === 'weather'
      ? { ...previous, focus: undefined, days: days.length > 0 ? days : previous.days, slot: slot ?? previous.slot }
      : { tool: 'weather', days, slot });
  }
  if (metric) return result({ tool: 'leaderboard', metric, period }, false); // Chỉ có một từ như "bàn", "điểm"
  if (has(question, ...GREETINGS)) return result({ tool: 'help' }, words <= 5);
  return result(null);
}
