/**
 * Cầu nối có kiểu tới các Mongoose model trong models/ (CommonJS).
 * Schema là nguồn sự thật duy nhất và KHÔNG được định nghĩa lại ở đây.
 */

import { createRequire } from 'node:module';
import type { Model } from 'mongoose';
import type {
  FundTransaction, LiveMatchDraft, Match, Moment, Player, ProcessedPayment, Tactic, Team
} from '../shared/types.ts';

const require = createRequire(import.meta.url);

export const PlayerModel = require('../../models/Player.js') as Model<Player>;
export const MatchModel = require('../../models/Match.js') as Model<Match>;
export const TeamModel = require('../../models/Team.js') as Model<Team>;
export const MomentModel = require('../../models/Moment.js') as Model<Moment>;
export const TacticModel = require('../../models/Tactic.js') as Model<Tactic>;
export const LiveMatchDraftModel = require('../../models/LiveMatchDraft.js') as Model<LiveMatchDraft>;
export const FundTransactionModel = require('../../models/FundTransaction.js') as Model<FundTransaction>;
export const ProcessedPaymentModel = require('../../models/ProcessedPayment.js') as Model<ProcessedPayment>;
