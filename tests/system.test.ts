import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import mongoose from 'mongoose';
import { seedInitialData } from '../src/db/seed.ts';
import { FundTransactionModel, MatchModel, MomentModel, PlayerModel, TacticModel } from '../src/db/models.ts';
import { getVisitReport, recordVisit } from '../src/modules/system/visit.service.ts';
import { addMatch, addMember, addPlayer, balanceOf, owes, paymentOf, useTestApp } from './helpers.ts';

const { call, login } = useTestApp();

test('/api/health cho biết commit đang chạy để CI xác nhận đã triển khai', async () => {
  const before = process.env.RENDER_GIT_COMMIT;
  try {
    process.env.RENDER_GIT_COMMIT = 'abc123';
    assert.equal((await call('GET', '/api/health')).body.version, 'abc123');
    delete process.env.RENDER_GIT_COMMIT;
    assert.equal((await call('GET', '/api/health')).body.version, null);
  } finally {
    if (before !== undefined) process.env.RENDER_GIT_COMMIT = before;
  }
});

describe('Sao lưu và khôi phục', () => {
  let admin: Record<string, string>;
  let backup: Record<string, unknown>;
  const restore = (data: unknown) => call('POST', '/api/backup/restore', data, admin);

  beforeEach(async () => {
    admin = await login('admin');
    const treasurer = await login('treasurer');
    await addMember('p_1', 'cauthu1', { phone: '0900000001' });
    await addPlayer('p_2', { fundBalance: 0 });
    await addMatch('m_1', [owes('p_1'), owes('p_2')]);
    await MomentModel.create({
      id: 'mo_1', title: 'Kỷ niệm', date: '2026-09-10', media: [{ url: 'data:image/png;base64,AAAA' }],
      comments: [{ id: 'c_1', authorName: 'Giang', content: 'Hay quá' }], reactions: { heart: 2 }
    });
    await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_2', amount: 50_000 }] }, treasurer);
    await call('PATCH', '/api/matches/m_1/finance/toggle-payment', { playerId: 'p_2', isPaid: true }, admin);
    backup = (await call('GET', '/api/backup/export', undefined, admin)).body;
  });

  test('khôi phục không ghi đè mật khẩu, số dư và tiền đã nộp sau khi sao lưu', async () => {
    const treasurer = await login('treasurer');
    await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 70_000 }] }, treasurer);
    await call('PATCH', '/api/matches/m_1/finance/toggle-payment', { playerId: 'p_1', isPaid: true }, admin);
    await addPlayer('p_9');
    await call('PUT', '/api/players/p_1', { nickname: 'Sửa nhầm' }, admin);

    const reply = await restore(backup);
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    assert.deepEqual(reply.body.skipped, []);
    assert.equal((await PlayerModel.findOne({ id: 'p_1' }).lean())?.nickname, '');
    assert.equal(await balanceOf('p_1'), 70_000);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
    assert.ok(await PlayerModel.exists({ id: 'p_9' }), 'cầu thủ thêm sau bản sao lưu vẫn còn');
    await login('player');
  });

  test('tạo lại đầy đủ dữ liệu đã mất', async () => {
    await PlayerModel.deleteMany({});
    await MatchModel.deleteMany({});
    await MomentModel.deleteMany({});
    await FundTransactionModel.deleteMany({});

    const denied = await restore(backup);
    assert.equal(denied.status, 403, 'số dư lấy từ file cần thêm quyền Thủ quỹ');
    assert.equal(await PlayerModel.countDocuments(), 0);
    assert.equal(await MatchModel.countDocuments(), 0);

    const both = { ...admin, ...await login('treasurer') };
    const reply = await call('POST', '/api/backup/restore', backup, both);
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    assert.equal(await balanceOf('p_2'), 50_000);
    assert.equal(await FundTransactionModel.countDocuments(), 1);
    assert.equal((await paymentOf('m_1', 'p_2'))?.isPaid, true);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, false);
    const moment = await MomentModel.findOne({ id: 'mo_1' }).lean();
    assert.equal(moment?.media?.[0]?.url, 'data:image/png;base64,AAAA');
    assert.equal(moment?.comments?.[0]?.content, 'Hay quá');
    assert.equal(moment?.reactions?.heart, 2);

    await restore(backup);
    assert.equal(await balanceOf('p_2'), 50_000, 'khôi phục hai lần cho cùng kết quả');
    assert.equal(await FundTransactionModel.countDocuments(), 1);
  });

  test('file rỗng hoặc hỏng bị từ chối, dữ liệu còn nguyên', async () => {
    for (const data of [{}, { players: [] }, { players: 'x' }, { players: [{ id: 'p_1' }] }]) {
      assert.equal((await restore(data)).status, 400, JSON.stringify(data));
    }
    assert.equal(await PlayerModel.countDocuments(), 2);
    const partial = await restore({ players: [{ id: 'p_5', name: 'Năm', number: 5 }, { id: '<x>', name: 'Hỏng', number: 1 }] });
    assert.equal(partial.body.restored.players, 1);
    assert.equal(partial.body.skipped.length, 1);
  });

  test('chỉ quản trị viên được sao lưu và khôi phục', async () => {
    const treasurer = await login('treasurer');
    assert.equal((await call('GET', '/api/backup/export', undefined, treasurer)).status, 401);
    assert.equal((await call('POST', '/api/backup/restore', backup, treasurer)).status, 401);
  });
});

describe('Vận hành', () => {
  test('/api/data cho biết phiên nào còn hiệu lực và không bị lưu ở cache dùng chung', async () => {
    await addMember('p_1', 'cauthu1');
    const guest = await call('GET', '/api/data', undefined, await login('viewer'));
    assert.equal(guest.body.databaseConnected, true);
    assert.deepEqual(guest.body.viewer, { isAdmin: false, isTreasurer: false, isFundViewer: true, playerId: null });
    assert.equal(guest.headers.get('cache-control'), 'private, no-cache');

    const headers = { ...await login('treasurer'), ...await login('player'), 'x-admin-token': 'token-gia' };
    const member = await call('GET', '/api/data', undefined, headers);
    assert.deepEqual(member.body.viewer, { isAdmin: false, isTreasurer: true, isFundViewer: false, playerId: 'p_1' });
  });

  test('dữ liệu khởi tạo hợp lệ và không ghi đè khi chạy lại', async () => {
    await seedInitialData();
    const tactics = await TacticModel.countDocuments();
    assert.ok(tactics > 0);
    await PlayerModel.updateOne({ id: 'p_1' }, { bankAccountNumber: '111' });
    await seedInitialData();
    assert.equal(await TacticModel.countDocuments(), tactics);
    assert.equal((await PlayerModel.findOne({ id: 'p_1' }).lean())?.bankAccountNumber, '111');
  });

  test('dữ liệu khởi tạo không có bài đăng, bình luận, lượt thích hay ảnh người lạ', async () => {
    await seedInitialData();
    assert.equal(await MomentModel.countDocuments(), 0);
    for (const tactic of await TacticModel.find().lean()) {
      assert.deepEqual([tactic.comments?.length ?? 0, tactic.likes?.length ?? 0], [0, 0], tactic.title);
    }
    assert.equal(await PlayerModel.countDocuments({ avatar: /unsplash/ }), 0);
  });

  test('bài chiến thuật mẫu đã xóa không quay lại khi máy chủ khởi động', async () => {
    await seedInitialData();
    const removed = (await TacticModel.findOne().lean())!.id;
    await TacticModel.deleteOne({ id: removed });
    await seedInitialData();
    assert.equal(await TacticModel.countDocuments({ id: removed }), 0);
  });

  test('gửi lại yêu cầu tạo trận không tạo trùng', async () => {
    const admin = await login('admin');
    const body = { id: 'm_5', date: '2026-09-10', opponent: 'FC Mạng Yếu', homeScore: 2 };
    const replies = await Promise.all([1, 2].map(() => call('POST', '/api/matches', body, admin)));
    assert.ok(replies.some(r => r.status === 201));
    assert.equal((await call('POST', '/api/matches', body, admin)).body.homeScore, 2);
    assert.equal(await MatchModel.countDocuments(), 1);
  });

  test('trận đang đá đồng bộ giữa các máy', async () => {
    const admin = await login('admin');
    assert.equal((await call('POST', '/api/live-match/sync', { homeScore: 1 })).status, 401);
    await call('POST', '/api/live-match/sync', { opponent: 'FC A', homeScore: 200, events: [{ id: 1 }] }, admin);
    const { body } = await call('GET', '/api/live-match/current', undefined, admin);
    assert.equal(body.active, true);
    assert.equal(body.draft.homeScore, 99);
    assert.equal(body.draft.events.length, 1);
    await call('POST', '/api/live-match/clear', {}, admin);
    const after = (await call('GET', '/api/live-match/current', undefined, admin)).body;
    assert.equal(after.active, false);
    assert.equal(after.cleared, true, 'máy khác biết bản nháp đã xong để không mở lại');
  });

  test('AI chấm điểm chạy được khi không có khóa Gemini', async () => {
    const reply = await call('POST', '/api/ai/rate-match', {
      matchInfo: { opponent: 'FC A', homeScore: 2, awayScore: 1 },
      playerList: [{ id: 'p_1', name: 'Trường Giang', nickname: 'Giang', number: 8, position: 'FW' }],
      matchNarration: 'Giang ghi 2 bàn rất đẹp, cả đội chơi tốt.'
    }, await login('admin'));
    assert.equal(reply.status, 200, JSON.stringify(reply.body));
    assert.equal(reply.body.ratings[0].playerId, 'p_1');
    assert.equal(reply.body.ratings[0].goals, 2);
  });

  test('không có Gemini thì nói rõ là chấm theo luật và không tự nghĩ ra lời khen', async () => {
    const { body } = await call('POST', '/api/ai/rate-match', {
      matchInfo: { opponent: 'FC A', homeScore: 3, awayScore: 0, result: 'WIN' },
      playerList: [
        { id: 'p_1', name: 'Trường Giang', nickname: 'Giang', number: 8, position: 'FW' },
        { id: 'p_3', name: 'Đức Bắc', nickname: 'Bắc', number: 4, position: 'DF' }
      ],
      matchNarration: 'Giang ghi 2 bàn.'
    }, await login('admin'));
    assert.match(body.source, /không dùng AI/);
    const notes = new Map(body.ratings.map((r: { playerId: string; note: string }) => [r.playerId, r.note]));
    assert.equal(notes.get('p_3'), '', 'không ai nhắc tới Bắc nên để trống');
    assert.doesNotMatch(body.matchSummary, /Bắc/);
  });

  test('AI chấm điểm không làm mất bàn thắng, kiến tạo đã lưu', async () => {
    const saved = (goals: number, assists: number) => ({ rating: 7, goals, assists, yellowCards: 0, redCards: 0, note: '' });
    const playerList = [
      { id: 'p_1', name: 'Trường Giang', nickname: 'Giang', number: 8, position: 'FW', currentStats: saved(2, 0) },
      { id: 'p_2', name: 'Duy Vinh', nickname: 'Vinh Lê', number: 6, position: 'MF', currentStats: saved(0, 1) },
      { id: 'p_3', name: 'Đức Bắc', nickname: 'Bắc', number: 4, position: 'DF', currentStats: saved(0, 0) }
    ];
    const rate = async (matchNarration: string, liveEvents: object[] | null) => {
      const reply = await call('POST', '/api/ai/rate-match', {
        matchInfo: { opponent: 'FC A', homeScore: 2, awayScore: 1, result: 'WIN' }, playerList, matchNarration, liveEvents
      }, await login('admin'));
      assert.equal(reply.status, 200, JSON.stringify(reply.body));
      return new Map<string, { goals: number; assists: number; rating: number; note: string }>(
        reply.body.ratings.map((r: { playerId: string }) => [r.playerId, r]));
    };

    const withoutEvents = await rate('Ghi nhận trực tiếp ngoài sân', null);
    assert.equal(withoutEvents.get('p_1')!.goals, 2);
    assert.equal(withoutEvents.get('p_2')!.assists, 1);
    assert.ok(withoutEvents.get('p_1')!.rating > withoutEvents.get('p_3')!.rating, 'người ghi bàn được điểm cao hơn');

    const events = [
      { type: 'GOAL', minute: 5, playerId: 'p_1', playerName: 'Giang', assistPlayerId: 'p_2' },
      { type: 'GOAL', minute: 9, playerId: 'p_1', playerName: 'Giang' },
      { type: 'SAVE', minute: 12, playerId: 'p_3', playerName: 'Bắc' }
    ];
    const log = [
      "- Phút 9': [⚽ Bàn Thắng] Giang",
      "- Phút 12': [🧤 Cứu Thua] Bắc - Bắc cản phá",
      '',
      'NHẬN XÉT THÊM:',
      'Vinh Lê thi đấu xuất sắc'
    ].join(String.fromCharCode(10));
    const withEvents = await rate(log, events);
    assert.equal(withEvents.get('p_1')!.goals, 2);
    assert.equal(withEvents.get('p_2')!.assists, 1);
    assert.doesNotMatch(withEvents.get('p_1')!.note, /cản phá/i, 'không nhận nhầm công của người ghi ở dòng sau');
    assert.match(withEvents.get('p_2')!.note, /xuất sắc/, 'vẫn đọc phần nhận xét thêm');
  });

  test('không lộ mã nguồn và tệp cấu hình', async () => {
    for (const path of ['/.env', '/server.js', '/package.json', '/src/app.ts', '/models/Player.js', '/js/../server.js', '/js/%2e%2e/.env', '/.git/config', '/tests/helpers.ts']) {
      const reply = await call('GET', path);
      assert.equal(reply.status, 404, path);
    }
    assert.equal((await call('GET', '/')).status, 200);
    assert.equal((await call('GET', '/js/state.js')).status, 200);
    assert.equal((await call('GET', '/favicon.ico')).status, 200);
    assert.equal((await call('GET', '/api/khong-co', undefined, await login('admin'))).status, 404);
    assert.equal((await call('POST', '/api/auth/login', '{hỏng')).status, 400);
  });

  test('mất kết nối database: vẫn đọc được, thao tác ghi báo lỗi rõ ràng', async () => {
    await addPlayer('p_7', { name: 'Còn Trong Bản Chụp' });
    const admin = await login('admin');
    const viewer = await login('viewer');
    await call('GET', '/api/data', undefined, admin);
    const { hosts, replicaSet } = mongoose.connection.getClient().options;
    await mongoose.disconnect();
    try {
      assert.equal((await call('GET', '/api/data', undefined, viewer)).status, 503, 'chưa xác minh được Mã đội thì không đăng xuất');
      assert.equal((await call('GET', '/api/data')).status, 401);
      const { body } = await call('GET', '/api/data', undefined, admin);
      assert.equal(body.players[0].name, 'Còn Trong Bản Chụp');
      const write = await call('PUT', '/api/players/p_7', { nickname: 'x' }, admin);
      assert.equal(write.status, 503);
      assert.equal(write.body.code, 'DATABASE_UNAVAILABLE');
    } finally {
      await mongoose.connect(`mongodb://${hosts[0]}/fc_tnt_test?replicaSet=${replicaSet}`);
    }
  });
});

describe('Lượt truy cập', () => {
  const phone = 'a'.repeat(32);
  const laptop = 'b'.repeat(32);
  const MINUTE = 60_000;
  const noon = Date.parse('2026-12-15T12:00:00+07:00');

  test('mở lại trong 30 phút vẫn là một lượt, để lâu hơn là lượt mới', async () => {
    for (const minutes of [0, 5, 30, 61]) await recordVisit(phone, noon + minutes * MINUTE);
    await recordVisit(laptop, noon);
    assert.deepEqual((await getVisitReport(noon)).days, [{ day: '2026-12-15', visits: 3, devices: 2 }]);
  });

  test('hai tab mở cùng lúc chỉ tính một lượt', async () => {
    await Promise.all(Array.from({ length: 5 }, () => recordVisit(phone, noon)));
    assert.deepEqual((await getVisitReport(noon)).days, [{ day: '2026-12-15', visits: 1, devices: 1 }]);
  });

  test('chia ngày theo giờ Việt Nam và không liệt kê ngày trước khi bắt đầu đếm', async () => {
    await recordVisit(phone, Date.parse('2026-12-13T23:50:00+07:00'));
    await recordVisit(phone, Date.parse('2026-12-14T00:10:00+07:00'));
    assert.deepEqual((await getVisitReport(noon)).days, [
      { day: '2026-12-15', visits: 0, devices: 0 },
      { day: '2026-12-14', visits: 1, devices: 1 },
      { day: '2026-12-13', visits: 1, devices: 1 }
    ]);
    assert.equal((await getVisitReport(noon + 30 * 24 * 60 * MINUTE)).days.length, 7);
  });

  test('đếm anh em vào bằng Mã đội, không đếm Quản trị viên; chỉ Quản trị viên xem được', async () => {
    const admin = await login('admin');
    const viewer = await login('viewer');
    assert.equal((await call('POST', '/api/visits', { deviceId: phone }, viewer)).status, 200);
    assert.equal((await call('POST', '/api/visits', { deviceId: laptop }, { ...admin, ...viewer })).status, 200);
    assert.equal((await call('POST', '/api/visits', { deviceId: 'x' }, viewer)).status, 400);
    assert.equal((await call('POST', '/api/visits', { deviceId: phone })).status, 401);

    const { body } = await call('GET', '/api/visits', undefined, admin);
    assert.equal(body.days[0].visits, 1);
    assert.equal((await call('GET', '/api/visits', undefined, viewer)).status, 401);
  });
});
