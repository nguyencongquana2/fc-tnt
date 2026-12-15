/** Vài con số cho trang giới thiệu. Ai cũng xem được nên chỉ trả số tổng, không có tên người hay tên đối thủ. */

import { isGuestPlayer } from '../../shared/shared-utils.ts';
import { listMatches } from '../matches/match.service.ts';
import { listPlayers } from '../players/player.service.ts';
import { getTeamInfo } from './team.service.ts';

export async function getLandingInfo() {
  const [team, matches, players] = await Promise.all([getTeamInfo(), listMatches(), listPlayers(false)]);
  const wins = matches.filter(m => (Number(m.homeScore) || 0) > (Number(m.awayScore) || 0)).length;
  return {
    name: team.name,
    slogan: team.slogan,
    matches: matches.length,
    winRate: matches.length > 0 ? Math.round((wins / matches.length) * 100) : 0,
    members: players.filter(p => !isGuestPlayer(p)).length
  };
}
