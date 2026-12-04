/**
 * Cầu nối có kiểu tới các module UMD trong utils/ (dùng chung với trình duyệt).
 */

import { createRequire } from 'node:module';
import type { MatchRatingInput, MatchRatingResult } from '../modules/ai/ai.types.ts';
import type { Match, Moment, Player, Tactic, TacticPiece } from './types.ts';

const require = createRequire(import.meta.url);

export const OFFICIAL_PLAYERS = require('../../utils/officialPlayers.js') as Player[];
export const OFFICIAL_TACTICS = require('../../utils/officialTactics.js') as Tactic[];
export const INITIAL_MOMENTS = require('../../utils/initialMoments.js') as Moment[];

export const { getDefaultTacticsPieces } = require('../../utils/tacticsPieces.js') as {
  getDefaultTacticsPieces(): TacticPiece[];
};

export const { getPlayerAliases } = require('../../utils/playerAliases.js') as {
  getPlayerAliases(player: Partial<Player>): string[];
};

export const { analyzeMatchWithNLP } = require('../../utils/matchRating.js') as {
  analyzeMatchWithNLP(input: MatchRatingInput): MatchRatingResult;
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

export interface ParsedMemo {
  matchCode: string | null;
  matchDate: string | null;
  jerseyNumber: number | null;
  playerCode: string | null;
  nameWords: string[];
}

export const { parsePaymentMemo, matchCodeOf, findPlayerByMemo } = require('../../utils/paymentMemo.js') as {
  parsePaymentMemo(description: unknown): ParsedMemo | null;
  matchCodeOf(matchId: string): string;
  findPlayerByMemo(memo: ParsedMemo, players: Player[]):
    | { player: Player; reason: null }
    | { player: null; reason: 'NOT_FOUND' | 'AMBIGUOUS' };
};
