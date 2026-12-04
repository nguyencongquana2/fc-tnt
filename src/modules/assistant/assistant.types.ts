/**
 * Hợp đồng giữa bước "hiểu câu hỏi" và bước "lấy số liệu".
 *
 * Hiểu câu hỏi = chọn một ToolCall. Bộ luật (understand.ts) hay mô hình ngôn ngữ (llm-planner.ts) đều trả về đúng dạng
 * này, nên thay mô hình không ảnh hưởng tới số liệu: số dư, thống kê và thời tiết luôn do mã nguồn đọc trực tiếp.
 */

export const TOOLS = [
  'weather', 'player_stats', 'leaderboard', 'matches', 'fund_balance', 'fund_history', 'help'
] as const;
export const METRICS = ['goals', 'assists', 'rating', 'motm', 'appearances', 'cards'] as const;
export const FOCUSES = ['best_day', 'boots', 'storm'] as const;
export const SLOTS = ['slot_1', 'slot_2'] as const;
export const SCOPES = ['team', 'debtors'] as const;
export const KINDS = ['in', 'out'] as const;

export type Tool = typeof TOOLS[number];
export type Metric = typeof METRICS[number];

/** Người đang hỏi ("tôi", "mình"), khác với một cầu thủ được gọi tên. */
export const ME = 'me';

export interface ToolCall {
  tool: Tool;
  /** ME hoặc id cầu thủ. */
  players?: string[];
  metric?: Metric;
  /** Cả đội, hoặc chỉ những người đang âm quỹ. */
  scope?: typeof SCOPES[number];
  /** Tiền vào hay tiền ra khỏi ví. */
  kind?: typeof KINDS[number];
  /** 'YYYY-MM' hoặc 'YYYY'; không có = từ trước đến nay. */
  period?: string;
  opponent?: string;
  limit?: number;
  /** 'YYYY-MM-DD' */
  days?: string[];
  slot?: typeof SLOTS[number];
  focus?: typeof FOCUSES[number];
}

export interface Answer {
  /** Chỉ dùng **đậm** và xuống dòng; client tự thoát HTML. */
  text: string;
  suggestions?: string[];
  /** Trang liên quan để mở tiếp. */
  tab?: 'weather' | 'awards' | 'matches' | 'funds' | 'players';
  /** Cần đăng nhập tài khoản cầu thủ mới trả lời được. */
  login?: boolean;
}
