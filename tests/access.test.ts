import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { PlayerModel, TeamModel } from '../src/db/models.ts';
import { hashSecret } from '../src/modules/auth/secrets.ts';
import { OFFICIAL_PLAYERS } from '../src/shared/shared-utils.ts';
import { addMatch, addMember, addPlayer, PASSWORD, useTestApp } from './helpers.ts';

const { call, login } = useTestApp();

describe('Quyền riêng tư', () => {
  beforeEach(() => addMember('p_1', 'cauthu1', {
    phone: '0900000001', bankAccountNumber: '123456', fundBalance: 77_000
  }));

  test('người vào bằng Mã đội không thấy điện thoại, ngân hàng, tài khoản', async () => {
    const { body } = await call('GET', '/api/data', undefined, await login('viewer'));
    assert.equal(body.scope, 'public');
    assert.equal(body.players[0].name, 'Cầu Thủ 1');
    for (const field of ['phone', 'bankAccountNumber', 'username', 'passwordHash', 'lastLogin']) {
      assert.ok(!(field in body.players[0]), field);
    }
    // Số dư ví vẫn có, khớp với sổ quỹ mà Mã đội được xem
    assert.equal(body.players[0].fundBalance, 77_000);
  });

  test('thành viên thấy đầy đủ nhưng không ai thấy mã băm mật khẩu', async () => {
    const headers = await login('player');
    const { body } = await call('GET', '/api/data', undefined, headers);
    assert.equal(body.scope, 'member');
    assert.equal(body.players[0].phone, '0900000001');
    assert.equal(body.players[0].fundBalance, 77_000);

    const everything = await Promise.all([
      call('GET', '/api/data', undefined, headers),
      call('GET', '/api/players', undefined, await login('admin')),
      call('GET', '/api/auth/player/me', undefined, headers),
      call('GET', '/api/funds/balances', undefined, headers),
      call('GET', '/api/backup/export', undefined, await login('admin'))
    ]);
    for (const reply of everything) {
      assert.equal(reply.status, 200);
      assert.ok(!JSON.stringify(reply.body).includes('passwordHash'));
    }
  });

  test('tài khoản bị khóa mất hiệu lực ngay', async () => {
    const headers = await login('player');
    await PlayerModel.updateOne({ id: 'p_1' }, { accountStatus: 'locked' });
    assert.equal((await call('GET', '/api/auth/player/me', undefined, headers)).status, 401);
  });
});

describe('Đăng nhập', () => {
  test('không lách được giới hạn bằng cách giả X-Forwarded-For', async () => {
    const statuses = [];
    for (let i = 0; i < 7; i++) {
      const spoofed = { 'x-forwarded-for': `10.0.0.${i}, 203.0.113.9` };
      statuses.push((await call('POST', '/api/auth/login', { pin: 'sai' }, spoofed)).status);
    }
    assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429, 429]);
  });

  test('đăng nhập đúng không bị tính vào giới hạn', async () => {
    for (let i = 0; i < 8; i++) await login('admin');
  });

  test('token giả hoặc sai vai trò bị từ chối', async () => {
    const treasurer = await login('treasurer');
    const forged = [
      { 'x-admin-token': 'fc_tnt_v2.e30.abc' }, { 'x-admin-token': 'rac' }, { 'x-admin-token': treasurer['x-treasurer-token']! }, {}
    ];
    for (const headers of forged) {
      assert.equal((await call('PUT', '/api/team', { name: 'Hack' }, headers as Record<string, string>)).status, 401);
    }
  });

  test('PIN đặt bằng biến môi trường thì không đổi được trong ứng dụng', async () => {
    const reply = await call('POST', '/api/auth/change-pin', { newPin: '999999' }, await login('admin'));
    assert.equal(reply.status, 409);
  });

  test('PIN lưu trong database: đổi PIN thu hồi phiên cũ', async t => {
    const original = process.env.ADMIN_PIN;
    t.after(() => { process.env.ADMIN_PIN = original; });
    delete process.env.ADMIN_PIN;
    await TeamModel.create({ name: 'FC TNT', adminPinHash: await hashSecret('cu1234') });

    const old = await call('POST', '/api/auth/login', { pin: 'cu1234' });
    const headers = { 'x-admin-token': old.body.token };
    const changed = await call('POST', '/api/auth/change-pin', { newPin: 'moi567' }, headers);
    assert.equal(changed.status, 200);
    assert.equal((await call('GET', '/api/auth/check', undefined, headers)).body.isAdmin, false);
    assert.equal((await call('GET', '/api/auth/check', undefined, { 'x-admin-token': changed.body.token })).body.isAdmin, true);
    assert.equal((await call('POST', '/api/auth/login', { pin: 'cu1234' })).status, 401);
  });

  test('sai mật khẩu hiện tại khi đổi mật khẩu không làm mất phiên', async () => {
    await addMember('p_1', 'cauthu1');
    const headers = await login('player');
    const wrong = await call('POST', '/api/auth/player/change-password', { currentPassword: 'sai', newPassword: 'moi123456' }, headers);
    assert.equal(wrong.status, 400);
    const ok = await call('POST', '/api/auth/player/change-password', { currentPassword: PASSWORD, newPassword: 'moi123456' }, headers);
    assert.equal(ok.status, 200);
  });

  test('truyền object vào ô đăng nhập không thành truy vấn MongoDB', async () => {
    await addMember('p_1', 'cauthu1');
    const reply = await call('POST', '/api/auth/player/login', { username: { $ne: '' }, password: PASSWORD });
    assert.equal(reply.status, 400);
  });
});

describe('Hồ sơ cầu thủ', () => {
  beforeEach(async () => {
    await addMember('p_1', 'cauthu1', { fundBalance: 10_000 });
    await addPlayer('p_2');
  });

  test('sửa hồ sơ không thay được số dư, vai trò hay mật khẩu', async () => {
    const reply = await call('PUT', '/api/players/p_1', {
      nickname: 'Mới', fundBalance: 9_999_999, role: 'admin', passwordHash: 'x', accountStatus: 'locked'
    }, await login('admin'));
    assert.equal(reply.status, 200);
    const stored = await PlayerModel.findOne({ id: 'p_1' }).lean();
    assert.equal(stored?.nickname, 'Mới');
    assert.equal(stored?.fundBalance, 10_000);
    assert.equal(stored?.role, 'player');
    assert.equal(stored?.accountStatus, 'active');
    assert.notEqual(stored?.passwordHash, 'x');
  });

  test('cầu thủ chỉ đổi được ảnh của chính mình', async () => {
    const headers = await login('player');
    const avatar = 'data:image/png;base64,iVBORw0KGgo=';
    assert.equal((await call('PUT', '/api/players/p_1/avatar', { avatar }, headers)).status, 200);
    assert.equal((await call('PUT', '/api/players/p_2/avatar', { avatar }, headers)).status, 403);
    assert.equal((await call('PUT', '/api/players/p_1/avatar', { avatar: 'https://a.vn/x" onerror="alert(1)' }, headers)).status, 400);
  });
});

describe('Cổng đăng nhập', () => {
  test('chưa đăng nhập thì không đọc được gì của đội', async () => {
    await addMember('p_1', 'cauthu1');
    const paths = [
      '/data', '/players', '/matches', '/moments', '/tactics', '/team', '/funds/balances', '/funds/transactions',
      '/live-match/current', '/weather/forecast', '/upload/config', '/khong-co', '/Data', '//data', '/auth/../data',
      '/moments/mo_1/media/image/0', '/moments/mo_1/media/image/0?v=1&s=gia-mao'
    ];
    for (const headers of [{}, { 'x-fund-viewer-token': 'fc_tnt_fund_viewer_v1.e30.abc' }, { 'x-player-token': 'rac' }]) {
      for (const path of paths) {
        const reply = await call('GET', `/api${path}`, undefined, headers as Record<string, string>);
        assert.equal(reply.status, 401, path);
      }
    }
    const refused = await call('GET', '/api/data');
    assert.equal(refused.body.requireTeamLogin, true);
    assert.equal((await call('POST', '/api/assistant/chat', { question: 'Quỹ đội còn bao nhiêu?' })).status, 401);
    assert.equal((await call('POST', '/api/moments/mo_1/react', { reactionType: 'heart' })).status, 401);
  });

  test('trang giới thiệu chỉ có số tổng, không có tên người hay tên đối thủ', async () => {
    await addMember('p_1', 'cauthu1', { name: 'Nguyễn Văn Kín', phone: '0900000001' });
    await addPlayer('g_1', { name: 'Khách Một', number: 91, isGuest: true });
    await addMatch('m_1', [], { opponent: 'FC Đối Thủ', homeScore: 3, awayScore: 1 });
    await addMatch('m_2', [], { opponent: 'FC Đối Thủ', homeScore: 0, awayScore: 1 });
    const { status, body } = await call('GET', '/api/landing');
    assert.equal(status, 200);
    assert.deepEqual({ matches: body.matches, winRate: body.winRate, members: body.members }, { matches: 2, winRate: 50, members: 1 });
    assert.deepEqual(Object.keys(body).sort(), ['matches', 'members', 'name', 'slogan', 'winRate']);
    assert.equal((await call('GET', '/api/health')).status, 200);
  });

  test('tên thật và thông tin liên hệ của cầu thủ không nằm trong tệp gửi xuống trình duyệt', async () => {
    const { body } = await call('GET', '/js/main.js');
    assert.doesNotMatch(body, /utils\/official/);
    for (const file of ['officialPlayers', 'officialAliases', 'officialTactics', 'initialMoments']) {
      assert.equal((await call('GET', `/utils/${file}.js`)).status, 404, file);
    }
    assert.ok(OFFICIAL_PLAYERS.every(p => !p.phone && !p.bankAccountNumber), 'SĐT và STK chỉ được nằm trong database');
    assert.ok((await call('GET', '/api/data', undefined, await login('viewer'))).body.playerAliases.length > 0);
  });
});

describe('Mã đội', () => {
  const PIN = 'xemquy2026';
  let admin: Record<string, string>;

  beforeEach(async () => {
    await addMember('p_1', 'cauthu1', { phone: '0900000001', fundBalance: 77_000 });
    admin = await login('admin');
    assert.equal((await call('POST', '/api/auth/fund-viewer/change-pin', { newPin: PIN }, admin)).status, 200);
  });

  async function loginViewer(pin = PIN): Promise<Record<string, string>> {
    const { status, body } = await call('POST', '/api/auth/pin-login', { pin });
    assert.equal(status, 200);
    assert.equal(body.role, 'viewer');
    return { 'x-fund-viewer-token': body.token };
  }

  test('xem được số dư và lịch sử nhưng không ghi được sổ', async () => {
    const viewer = await loginViewer();
    const balances = await call('GET', '/api/funds/balances', undefined, viewer);
    assert.equal(balances.status, 200);
    assert.equal(balances.body.players[0].fundBalance, 77_000);
    assert.equal((await call('GET', '/api/funds/transactions', undefined, viewer)).status, 200);

    const writes = [
      call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 10_000 }] }, viewer),
      call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance: 999_000 }, viewer),
      call('POST', '/api/funds/deduct-match', { matchId: 'm_1', splitAmount: 100_000, participantIds: ['p_1'] }, viewer),
      call('DELETE', '/api/funds/transaction/tx_1', undefined, viewer)
    ];
    for (const reply of await Promise.all(writes)) assert.equal(reply.status, 401);
    assert.equal((await PlayerModel.findOne({ id: 'p_1' }).lean())?.fundBalance, 77_000);
    assert.equal((await call('POST', '/api/auth/fund-viewer/login', { pin: process.env.ADMIN_PIN })).status, 401);
  });

  test('vào xem được web nhưng không có thông tin riêng hay quyền thành viên', async () => {
    const viewer = await loginViewer();
    const { body } = await call('GET', '/api/data', undefined, viewer);
    assert.equal(body.scope, 'public');
    assert.equal(body.viewer.isFundViewer, true);
    assert.ok(!('phone' in body.players[0]));
    assert.equal((await call('PUT', '/api/team', { name: 'Hack' }, viewer)).status, 401);
    assert.equal((await call('POST', '/api/moments', { caption: 'x' }, viewer)).status, 401);
    assert.equal((await call('GET', '/api/auth/player/me', undefined, viewer)).status, 401);
  });

  test('chỉ Quản trị viên đặt được mã, và mã không trùng PIN quản lý', async () => {
    const others = [await login('treasurer'), await login('player'), await loginViewer()];
    for (const headers of others) {
      assert.equal((await call('POST', '/api/auth/fund-viewer/change-pin', { newPin: 'khac1234' }, headers)).status, 401);
    }
    for (const pin of [process.env.ADMIN_PIN, process.env.TREASURER_PIN]) {
      const reply = await call('POST', '/api/auth/fund-viewer/change-pin', { newPin: pin }, admin);
      assert.equal(reply.status, 409);
      assert.ok(!/Quản trị|Thủ quỹ/i.test(reply.body.error), 'không lộ mã trùng với vai trò nào');
    }
    // Bị từ chối vì trùng PIN cũng tính là sai, nên không dò được PIN vai trò khác qua đây
    assert.equal((await call('POST', '/api/auth/fund-viewer/change-pin', { newPin: 'hoplệ123' }, admin)).status, 429);
  });

  test('đổi mã thì máy đang dùng mã cũ mất quyền xem', async () => {
    const viewer = await loginViewer();
    assert.equal((await call('POST', '/api/auth/fund-viewer/change-pin', { newPin: 'mamoi999' }, admin)).status, 200);
    assert.equal((await call('GET', '/api/funds/balances', undefined, viewer)).status, 401);
    assert.equal((await call('POST', '/api/auth/fund-viewer/login', { pin: PIN })).status, 401);
    assert.equal((await call('GET', '/api/funds/balances', undefined, await loginViewer('mamoi999'))).status, 200);
  });
});
