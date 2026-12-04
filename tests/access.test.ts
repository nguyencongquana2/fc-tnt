import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { PlayerModel, TeamModel } from '../src/db/models.ts';
import { hashSecret } from '../src/modules/auth/secrets.ts';
import { addMember, addPlayer, PASSWORD, useTestApp } from './helpers.ts';

const { call, login } = useTestApp();

describe('Quyền riêng tư', () => {
  beforeEach(() => addMember('p_1', 'cauthu1', {
    phone: '0900000001', bankAccountNumber: '123456', fundBalance: 77_000
  }));

  test('khách không thấy điện thoại, ngân hàng, tài khoản và số dư', async () => {
    const { body } = await call('GET', '/api/data');
    assert.equal(body.scope, 'public');
    assert.equal(body.players[0].name, 'Cầu Thủ 1');
    for (const field of ['phone', 'bankAccountNumber', 'username', 'fundBalance', 'passwordHash', 'lastLogin']) {
      assert.ok(!(field in body.players[0]), field);
    }
    assert.equal((await call('GET', '/api/funds/balances')).status, 401);
    assert.equal((await call('GET', '/api/funds/transactions')).status, 401);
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
