export interface MatchRatingInput {
  matchInfo: Record<string, unknown>;
  playerList: Record<string, unknown>[];
  matchNarration: string;
  liveEvents: Record<string, unknown>[];
}

export interface MatchRatingResult {
  matchHeadline: string;
  matchSummary: string;
  motmPlayerId: string | null;
  ratings: Record<string, unknown>[];
  source: string;
  /** Lời báo cho người chấm khi có khóa Gemini mà phải dùng bộ luật thay thế. */
  notice?: string;
}
