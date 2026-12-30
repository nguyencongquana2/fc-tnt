/** Tạo dữ liệu ban đầu cho database còn trống. Không ghi đè dữ liệu đã có. */

import { OFFICIAL_PLAYERS, OFFICIAL_TACTICS } from '../shared/shared-utils.ts';
import { PlayerModel, TacticModel, TeamModel } from './models.ts';
import { DEFAULT_TEAM } from './read-snapshot.ts';

export async function seedInitialData(): Promise<void> {
  if (await PlayerModel.countDocuments() === 0) {
    await PlayerModel.insertMany(OFFICIAL_PLAYERS);
    console.log(`🌱 Đã tạo ${OFFICIAL_PLAYERS.length} cầu thủ ban đầu`);
  }

  if (await TeamModel.countDocuments() === 0) {
    await TeamModel.create({ name: DEFAULT_TEAM.name, slogan: DEFAULT_TEAM.slogan, logo: DEFAULT_TEAM.badge });
    console.log('🌱 Đã tạo thông tin đội bóng ban đầu');
  }

  if (await TacticModel.countDocuments() === 0) {
    await TacticModel.insertMany(OFFICIAL_TACTICS);
    console.log(`🌱 Đã tạo ${OFFICIAL_TACTICS.length} bài chiến thuật mẫu`);
  }
}
