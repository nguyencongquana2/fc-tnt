import type { Player } from '../../shared/types.ts';
import { deriveKey, issueToken, readToken } from './tokens.ts';

const PREFIX = 'fc_tnt_p1';

export interface PlayerSession {
  playerId: string;
  name: string;
}

const key = () => deriveKey(['JWT_SECRET', 'ADMIN_SECRET'], 'fc_tnt_player_token_salt');

export function issuePlayerToken(player: Player): string {
  return issueToken(PREFIX, {
    playerId: player.id,
    username: player.username ?? '',
    name: player.name,
    role: player.role ?? 'player'
  }, key());
}

export function readPlayerToken(token: unknown): PlayerSession | null {
  const claims = readToken(PREFIX, token, key());
  if (!claims || typeof claims.playerId !== 'string' || !claims.playerId) return null;
  return { playerId: claims.playerId, name: typeof claims.name === 'string' ? claims.name : '' };
}
