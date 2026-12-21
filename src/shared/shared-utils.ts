/**
 * Cầu nối có kiểu tới các module UMD trong utils/ (dùng chung với trình duyệt).
 */

import { createRequire } from 'node:module';
import type { MatchRatingInput, MatchRatingResult } from '../modules/ai/ai.types.ts';
import type { ForecastDay, RawForecast } from '../modules/weather/weather.types.ts';
import type { Match, Moment, Player, Tactic, TacticPiece } from './types.ts';

const require = createRequire(import.meta.url);

export const OFFICIAL_PLAYERS = require('../../utils/officialPlayers.js') as Player[];
export const OFFICIAL_TACTICS = require('../../utils/officialTactics.js') as Tactic[];
export const INITIAL_MOMENTS = require('../../utils/initialMoments.js') as Moment[];

export const { getDefaultTacticsPieces } = require('../../utils/tacticsPieces.js') as {
  getDefaultTacticsPieces(): TacticPiece[];
};

export interface KnownAlias { match: string[]; aliases: string[]; position?: string }

export const OFFICIAL_ALIASES = require('../../utils/officialAliases.js') as KnownAlias[];

const aliasEngine = require('../../utils/playerAliases.js') as {
  getPlayerAliases(player: Partial<Player>): string[];
  setKnownAliases(list: KnownAlias[]): void;
};
aliasEngine.setKnownAliases(OFFICIAL_ALIASES);
export const { getPlayerAliases } = aliasEngine;

export const { analyzeMatchWithNLP } = require('../../utils/matchRating.js') as {
  analyzeMatchWithNLP(input: MatchRatingInput): MatchRatingResult;
};

export const { FORECAST_URL, buildForecast } = require('../../utils/forecast.js') as {
  FORECAST_URL: string;
  buildForecast(raw: RawForecast, now?: number): ForecastDay[];
};

type StatsPlayer = Pick<Player, 'id' | 'name' | 'nickname' | 'number' | 'position'>;

export interface PlayerStatsEntry {
  player: StatsPlayer;
  matchesPlayed: number;
  totalRating: number;
  avgRating: number;
  totalGoals: number;
  totalAssists: number;
  motmCount: number;
  yellowCards: number;
  redCards: number;
  matchHistory: { matchId: string; date: string; opponent: string; rating: number; goals: number; assists: number }[];
}

export const { computePlayerStats, rankPlayerStats } = require('../../utils/playerStats.js') as {
  computePlayerStats(players: StatsPlayer[], matches: Match[]): PlayerStatsEntry[];
  rankPlayerStats(stats: PlayerStatsEntry[]): Record<
    'topScorers' | 'topAssists' | 'topRatings' | 'topAppearances' | 'topMotm' | 'allStats', PlayerStatsEntry[]>;
};

export type PrivateField =
  | 'phone' | 'bankCode' | 'bankAccountNumber' | 'bankAccountName'
  | 'username' | 'role' | 'mustChangePassword' | 'accountStatus' | 'lastLogin' | 'fundBalance';

export const { PRIVATE_FIELDS } = require('../../utils/privateFields.js') as { PRIVATE_FIELDS: PrivateField[] };

export const { isGuestPlayer } = require('../../utils/guestJersey.js') as {
  isGuestPlayer(player: Partial<Player> | null | undefined): boolean;
};

export const { normalizeBirthday } = require('../../utils/birthday.js') as {
  /** "MM-DD", chuỗi rỗng nếu bỏ trống, null nếu không phải ngày có thật. */
  normalizeBirthday(value: unknown): string | null;
};

export const {
  isValidAvatar, isValidHttpUrl, isValidManagedAvatar, isValidMediaUrl, isValidReaction, validateCommentInput
} = require('../../utils/validators.js') as {
  isValidAvatar(avatar: unknown, maxSizeBytes?: number): boolean;
  isValidHttpUrl(url: unknown, maxLength?: number): boolean;
  isValidManagedAvatar(avatar: unknown): boolean;
  isValidMediaUrl(url: unknown): boolean;
  isValidReaction(type: unknown): boolean;
  validateCommentInput(payload: unknown): {
    isValid: boolean;
    errors: string[];
    sanitized: { authorName: string; content: string; avatar: string };
  };
};
