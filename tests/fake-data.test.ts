/** Dọn dữ liệu mẫu bịa của bản cũ: xóa đúng phần giả, không đụng nội dung người thật viết. */

import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { findFakeData, removeFakeData } from '../src/db/fake-data.ts';
import { MomentModel, TacticModel } from '../src/db/models.ts';
import { seedInitialData } from '../src/db/seed.ts';
import { useTestApp } from './helpers.ts';

useTestApp();

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&auto=format&fit=crop&q=80`;

/** Một bài mỗi loại, chép nguyên văn từ dữ liệu khởi tạo cũ. */
const OLD_MOMENT = {
  id: 'moment_2',
  title: 'Ra mắt mẫu áo đấu sân nhà mùa giải mới',
  date: '2026-09-01',
  location: 'Sân bóng PVV - Trần Thái Tông',
  category: 'jersey',
  description: 'Chính thức trình làng bộ trang phục thi đấu mới cực chiến của FC TNT. Chúc toàn đội luôn giữ vững phong độ và tinh thần đoàn kết!',
  images: [photo('1508098682722-e99c43a406b2'), photo('1574629810360-7efbbe195018')],
  videoUrl: '',
  taggedPlayerIds: ['p_1', 'p_2', 'p_4', 'p_5', 'p_7', 'p_12'],
  reactions: { heart: 12, football: 18, beer: 6, fire: 20, userReactions: [] },
  comments: [{ id: 'c_3', authorName: 'Người bịa', content: 'Bình luận bịa' }]
};

const piece = (id: string, number: number | string, name: string, x: number, y: number) =>
  ({ id, team: id.split('_')[0] as 'home' | 'away' | 'ball', number, name, x, y });

const OLD_TACTIC = {
  id: 'preset_throwin_3',
  title: 'Ném Biên Biến Ảo: Giả Chạy Sâu Nhả Lại Tuyến Hai Dứt Điểm',
  category: 'throw_in',
  description: 'Ném biên tầm 1/3 sân đối phương. Tiền đạo giả vờ bứt tốc về đáy biên kéo trung vệ đi theo, bóng ném nhả lại cho Tiền vệ trung tâm xoay người cứa lòng vào góc xa.',
  isPreset: true,
  author: { id: 'system', name: 'Ban Huấn Luyện FC TNT', role: 'admin' },
  pieces: [
    piece('home_gk', 1, 'GK Văn Thọ', 5, 50), piece('home_df_c', 4, 'Thòng Văn Quân', 45, 50),
    piece('home_df_l', 3, 'Hậu vệ Tài (Ném biên)', 68, 2), piece('home_df_r', 5, 'Hậu vệ Long', 40, 78),
    piece('home_mf', 8, 'TV Tuấn Anh', 62, 35), piece('home_fw_1', 9, 'TĐ Chiến', 78, 24), piece('home_fw_2', 10, 'TĐ Đức', 82, 62),
    piece('away_gk', 'GK', 'GK Đối thủ', 93, 50), piece('away_df_1', 2, 'HV Bạn 1', 80, 32),
    piece('away_df_2', 3, 'HV Bạn 2', 84, 50), piece('away_df_3', 4, 'HV Bạn 3', 74, 64),
    piece('away_mf_1', 6, 'TV Bạn 1', 64, 48), piece('away_mf_2', 7, 'TV Bạn 2', 55, 25), piece('away_fw', 9, 'TĐ Bạn', 50, 50),
    piece('ball', '⚽', 'Bóng', 68, 4)
  ],
  drawings: [
    { id: 'd_t1', type: 'arrow', color: '#ef4444', width: 3, points: [{ x: 78, y: 24 }, { x: 90, y: 15 }] },
    { id: 'd_t2', type: 'pass_arrow', color: '#f59e0b', width: 3, points: [{ x: 68, y: 4 }, { x: 65, y: 34 }] },
    { id: 'd_t3', type: 'arrow', color: '#10b981', width: 4, points: [{ x: 65, y: 34 }, { x: 76, y: 45 }] }
  ],
  likes: ['p_2']
};

const momentOf = (id: string) => MomentModel.findOne({ id }).lean();
const tacticOf = (id: string) => TacticModel.findOne({ id }).lean();

describe('Dọn dữ liệu mẫu bịa', () => {
  beforeEach(async () => {
    await MomentModel.create(OLD_MOMENT);
    await TacticModel.create(OLD_TACTIC);
  });

  test('liệt kê đúng bài giả mà không thay đổi gì', async () => {
    const posts = await findFakeData();
    assert.deepEqual(posts.map(p => [p.id, p.keepBecause, p.fakeComments, p.fakeVotes]),
      [['moment_2', '', 1, 56], ['preset_throwin_3', '', 0, 1]]);
    assert.equal((await momentOf('moment_2'))!.comments!.length, 1);
    assert.deepEqual((await tacticOf('preset_throwin_3'))!.likes, ['p_2']);
  });

  test('xóa bài giả còn nguyên, giữ bài của người thật, chạy lại không làm gì thêm', async () => {
    await MomentModel.create({ id: 'moment_1790000000000_ab12cd', title: 'Bài thật', date: '2026-10-01' });
    await TacticModel.create({ id: 'tactic_1790000000000_ab12cd', title: 'Bài thật', likes: ['p_2'] });
    assert.equal((await removeFakeData()).length, 2);
    assert.deepEqual((await MomentModel.find().lean()).map(m => m.title), ['Bài thật']);
    assert.deepEqual((await TacticModel.find().lean()).map(t => [t.title, t.likes]), [['Bài thật', ['p_2']]]);
    assert.deepEqual(await removeFakeData(), []);
  });

  test('bài có bình luận thật được giữ, chỉ gỡ phần giả', async () => {
    const real = { id: 'c_1790000000000_ab12cd', authorName: 'Giang', content: 'Áo đẹp' };
    await MomentModel.updateOne({ id: 'moment_2' }, {
      $push: { comments: real, 'reactions.userReactions': { userKey: 'p_9', reactionType: 'fire' } }, $inc: { 'reactions.fire': 1 }
    });
    await TacticModel.updateOne({ id: 'preset_throwin_3' }, { $push: { comments: { ...real, id: 'tc_1790000000000_ab12cd' }, likes: 'p_9' } });

    assert.deepEqual((await removeFakeData()).map(p => p.keepBecause), ['có 1 bình luận thật', 'có 1 bình luận thật']);
    const moment = (await momentOf('moment_2'))!;
    assert.deepEqual(moment.comments!.map(c => c.authorName), ['Giang']);
    const { heart, football, beer, fire } = moment.reactions!;
    assert.deepEqual([heart, football, beer, fire], [0, 0, 0, 1]);
    const tactic = (await tacticOf('preset_throwin_3'))!;
    assert.deepEqual([tactic.comments!.length, tactic.likes], [1, ['p_9']]);
  });

  test('bài đã có người sửa được giữ', async () => {
    await MomentModel.updateOne({ id: 'moment_2' }, { title: 'Áo mới của đội' });
    await TacticModel.updateOne({ id: 'preset_throwin_3' }, { $set: { 'pieces.4.x': 60 } });
    assert.deepEqual((await removeFakeData()).map(p => p.keepBecause), ['đã có người sửa bài', 'đã có người sửa bài']);
    assert.equal((await momentOf('moment_2'))!.title, 'Áo mới của đội');
    assert.ok(await tacticOf('preset_throwin_3'));
  });

  test('không đụng bài chiến thuật mẫu của bản mới dù trùng mã', async () => {
    await Promise.all([MomentModel.deleteMany({}), TacticModel.deleteMany({})]);
    await seedInitialData();
    await TacticModel.updateMany({}, { $push: { likes: 'p_1' } });
    const before = await TacticModel.countDocuments();
    assert.deepEqual(await removeFakeData(), []);
    assert.equal(await TacticModel.countDocuments({ likes: 'p_1' }), before);
  });
});
