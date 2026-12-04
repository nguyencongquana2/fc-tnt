import { TeamModel } from '../../db/models.ts';
import { DEFAULT_TEAM, readWithSnapshot } from '../../db/read-snapshot.ts';
import type { TeamInfo } from '../../db/read-snapshot.ts';
import { badRequest } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import type { Team } from '../../shared/types.ts';
import { text } from '../../shared/validate.ts';

const toTeamInfo = (team: Team | null): TeamInfo => ({
  name: team?.name || DEFAULT_TEAM.name,
  slogan: team?.slogan ?? DEFAULT_TEAM.slogan,
  badge: team?.logo || DEFAULT_TEAM.badge,
  formation: DEFAULT_TEAM.formation
});

export function getTeamInfo(): Promise<TeamInfo> {
  return readWithSnapshot('teamInfo', async () =>
    toTeamInfo(await TeamModel.findOne().select('name slogan logo').lean()));
}

/** Chỉ lấy tên, khẩu hiệu, logo. Mã PIN cũng nằm trong collection này nên không bao giờ nhận cả body. */
export function pickTeamFields(body: Record<string, unknown>): Partial<Team> {
  const name = text(body.name, 80);
  const logo = text(body.logo, 500);
  return {
    ...(name ? { name } : {}),
    ...(body.slogan === undefined ? {} : { slogan: text(body.slogan, 200) }),
    ...(logo ? { logo } : {})
  };
}

export async function updateTeam(body: Record<string, unknown>): Promise<TeamInfo> {
  const fields = pickTeamFields(body);
  if (Object.keys(fields).length === 0) throw badRequest('Không có thông tin nào để cập nhật!');
  const team = await TeamModel
    .findOneAndUpdate({}, { $set: fields }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
    .select('name slogan logo').lean();
  const info = toTeamInfo(team);
  broadcastDataUpdate('team', `🛡️ Thông tin đội bóng "${info.name}" vừa được cập nhật!`);
  return info;
}
