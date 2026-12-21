/**
 * Kiểu dữ liệu dùng chung của backend.
 * Phản ánh đúng các schema trong models/ (không định nghĩa lại hay thay đổi schema).
 */

export type Position = 'GK' | 'DF' | 'MF' | 'FW';

export interface Player {
  id: string;
  name: string;
  nickname?: string;
  number: number;
  position?: Position;
  avatar?: string;
  phone?: string;
  bankCode?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  note?: string;
  isGuest?: boolean;
  invitedBy?: string;
  jerseyColor?: string;
  username?: string;
  passwordHash?: string;
  mustChangePassword?: boolean;
  role?: 'player' | 'admin' | 'treasurer';
  fundBalance?: number;
  accountStatus?: 'unprovisioned' | 'active' | 'locked';
  preferredFoot?: 'L' | 'R' | 'both';
  height?: number;
  weight?: number;
  bio?: string;
  /** Ngày và tháng sinh "MM-DD", không có năm. */
  birthday?: string;
  lastLogin?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Payment {
  playerId: string;
  playerName?: string;
  amount?: number;
  isPaid?: boolean;
  paidAt?: Date | null;
  note?: string;
}

export interface MatchFinance {
  totalAmount: number;
  pitchFee: number;
  waterFee: number;
  otherFee: number;
  payerPlayerId: string;
  payerName: string;
  splitAmountPerPerson: number;
  note: string;
  payments: Payment[];
}

export interface PlayerStat {
  playerId: string;
  isStarter?: boolean;
  pitchSlot?: string | null;
  rating?: number;
  goals?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
  note?: string;
}

export interface Match {
  id: string;
  date: string;
  time?: string;
  opponent: string;
  venue?: string;
  type?: string;
  formation?: string;
  homeScore?: number;
  awayScore?: number;
  result?: 'WIN' | 'DRAW' | 'LOSS';
  note?: string;
  playerStats?: PlayerStat[];
  finance?: Partial<MatchFinance>;
  createdAt?: Date;
  updatedAt?: Date;
}

export type TransactionType = 'TOPUP' | 'MATCH_DEDUCT' | 'ADJUSTMENT' | 'REFUND';

export interface FundTransaction {
  id: string;
  playerId: string;
  playerName?: string;
  /** Dương (+) là tiền vào ví, âm (-) là tiền ra khỏi ví. */
  amount: number;
  balanceBefore?: number;
  balanceAfter: number;
  type: TransactionType;
  matchId?: string;
  matchOpponent?: string;
  note?: string;
  createdBy?: string;
  createdAt?: Date;
}

export interface Comment {
  id: string;
  authorId?: string;
  authorName: string;
  avatar?: string;
  content: string;
  createdAt?: Date;
}

export interface MediaItem {
  type?: 'image' | 'video';
  url: string;
  thumbnail?: string;
  duration?: string;
  width?: number | null;
  height?: number | null;
}

export type ReactionType = 'heart' | 'football' | 'beer' | 'fire';

export interface Reactions {
  heart?: number;
  football?: number;
  beer?: number;
  fire?: number;
  userReactions?: { userKey?: string; reactionType?: string }[];
}

export interface Moment {
  id: string;
  authorId?: string;
  authorName?: string;
  title: string;
  date: string;
  location?: string;
  category?: string;
  description?: string;
  media?: MediaItem[];
  images?: string[];
  videoUrl?: string;
  taggedPlayerIds?: string[];
  reactions?: Reactions;
  comments?: Comment[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface TacticComment {
  id: string;
  playerId?: string;
  authorName: string;
  avatar?: string;
  content: string;
  createdAt?: Date;
}

export interface TacticPiece {
  id: string;
  team: 'home' | 'away' | 'ball';
  number?: string | number;
  name?: string;
  role?: string;
  x: number;
  y: number;
}

export interface TacticDrawing {
  id: string;
  type: string;
  points: { x: number; y: number }[];
  color: string;
  width: number;
  text?: string;
}

export interface Tactic {
  id: string;
  title: string;
  category?: string;
  description?: string;
  author?: { id?: string; name?: string; role?: string; avatar?: string };
  formationHome?: string;
  formationAway?: string;
  pieces?: TacticPiece[];
  drawings?: TacticDrawing[];
  comments?: TacticComment[];
  likes?: string[];
  isPreset?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Team {
  name?: string;
  slogan?: string;
  logo?: string;
  adminPin?: string;
  adminPinHash?: string;
  treasurerPin?: string;
  treasurerPinHash?: string;
  fundViewerPin?: string;
  fundViewerPinHash?: string;
}

export interface Visit {
  day: string;
  deviceId: string;
  count: number;
  lastAt: Date;
}

export interface LiveMatchDraft {
  id: string;
  status: 'active' | 'idle' | 'finished';
  opponent: string;
  venue: string;
  homeScore: number;
  awayScore: number;
  timerSeconds: number;
  timerRunning: boolean;
  timerStartedAt: number | null;
  period: number;
  events: unknown[];
  registeredPlayerIds: unknown[];
  matchId: string | null;
  updatedAt: Date;
}
