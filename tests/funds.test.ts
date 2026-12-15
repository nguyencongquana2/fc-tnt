import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { addMatch, addPlayer, balanceOf, ledgerOf, owes, paymentOf, useTestApp } from './helpers.ts';

const { call, login } = useTestApp();

describe('Quỹ đội', () => {
  let treasurer: Record<string, string>;

  beforeEach(async () => {
    await addPlayer('p_1', { fundBalance: 200_000 });
    await addPlayer('p_2', { fundBalance: 50_000 });
    await addPlayer('g_1', { name: 'Khách Một', number: 91, isGuest: true });
    treasurer = await login('treasurer');
  });

  const deduct = (extra: object) =>
    call('POST', '/api/funds/deduct-match', { matchId: 'm_1', splitAmount: 100_000, ...extra }, treasurer);
  const undo = (id: string) => call('DELETE', `/api/funds/transaction/${id}`, undefined, treasurer);

  test('nạp quỹ là tất cả hoặc không gì cả', async () => {
    const item = (playerId: string) => ({ playerId, amount: 100_000 });
    const failed = await call('POST', '/api/funds/topup', { items: [item('p_1'), item('khong_co')] }, treasurer);
    assert.equal(failed.status, 404);
    assert.equal(await balanceOf('p_1'), 200_000);
    assert.equal((await ledgerOf('p_1')).length, 0);

    const ok = await call('POST', '/api/funds/topup', { items: [item('p_1'), item('p_2')] }, treasurer);
    assert.equal(ok.status, 200);
    assert.equal(await balanceOf('p_1'), 300_000);
    assert.equal(await balanceOf('p_2'), 150_000);
  });

  test('từ chối số tiền không hợp lệ', async () => {
    for (const amount of [0, -50_000, 1.5, 'abc', 60_000_000, null]) {
      const reply = await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount }] }, treasurer);
      assert.equal(reply.status, 400, String(amount));
    }
    assert.equal((await call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance: '' }, treasurer)).status, 400);
    assert.equal(await balanceOf('p_1'), 200_000);
  });

  test('quản trị viên không được động vào quỹ', async () => {
    const reply = await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 10_000 }] }, await login('admin'));
    assert.equal(reply.status, 401);
  });

  test('bấm trừ tiền sân nhiều lần cùng lúc chỉ trừ một lần', async () => {
    await addMatch('m_1', [owes('p_1'), owes('p_2')]);
    const replies = await Promise.all([1, 2, 3, 4].map(() => deduct({ participantIds: ['p_1', 'p_2'] })));
    assert.ok(replies.every(r => r.status === 200));
    assert.equal(await balanceOf('p_1'), 100_000);
    assert.equal(await balanceOf('p_2'), -50_000);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
  });

  test('hoàn tác giữ nguyên lịch sử, trả tiền và mở lại suất chưa nộp', async () => {
    await addMatch('m_1', [owes('p_1')]);
    const { body } = await deduct({ participantIds: ['p_1'] });
    const id = body.transactions[0].id;

    const reply = await undo(id);
    assert.equal(reply.status, 200);
    assert.equal(await balanceOf('p_1'), 200_000);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, false);
    assert.deepEqual((await ledgerOf('p_1')).map(tx => tx.type).sort(), ['MATCH_DEDUCT', 'REFUND']);

    assert.equal((await undo(id)).status, 409, 'không hoàn tác hai lần');
    assert.equal((await undo(`rf_${id}`)).status, 409, 'không hoàn tác giao dịch hoàn tiền');
    assert.equal(await balanceOf('p_1'), 200_000);

    const history = await call('GET', '/api/funds/transactions', undefined, treasurer);
    assert.equal(history.body.transactions.find((tx: { id: string }) => tx.id === id).isReversed, true);

    await deduct({ participantIds: ['p_1'] });
    assert.equal(await balanceOf('p_1'), 100_000, 'trừ lại được sau khi hoàn tác');
  });

  test('lịch sử giao dịch phân trang đủ, không trùng, đếm theo loại', async () => {
    const items = Array.from({ length: 25 }, () => ({ playerId: 'p_1', amount: 1_000 }));
    for (const item of items) await call('POST', '/api/funds/topup', { items: [item] }, treasurer);
    await call('POST', '/api/funds/adjust', { playerId: 'p_2', newBalance: 10_000 }, treasurer);

    const pageOf = async (query: string) => (await call('GET', `/api/funds/transactions?${query}`, undefined, treasurer)).body;
    const pages = [await pageOf('limit=10&page=1'), await pageOf('limit=10&page=2'), await pageOf('limit=10&page=3')];
    assert.deepEqual(pages.map(p => p.transactions.length), [10, 10, 6]);
    assert.equal(new Set(pages.flatMap(p => p.transactions.map((tx: { id: string }) => tx.id))).size, 26);
    assert.deepEqual(pages[0].counts, { all: 26, TOPUP: 25, ADJUSTMENT: 1 });

    const filtered = await pageOf('limit=10&page=3&type=TOPUP');
    assert.equal(filtered.transactions.length, 5);
    assert.equal(filtered.counts.all, 26, 'số đếm trên nút lọc không đổi theo bộ lọc');
    assert.deepEqual((await pageOf('playerId=p_2')).counts, { all: 1, ADJUSTMENT: 1 });
    assert.equal((await pageOf('page=-4&limit=10')).transactions.length, 10);
  });

  test('hoàn tác đồng thời chỉ trả tiền một lần', async () => {
    await addMatch('m_1', [owes('p_1')]);
    const { body } = await deduct({ participantIds: ['p_1'] });
    const replies = await Promise.all([1, 2, 3].map(() => undo(body.transactions[0].id)));
    assert.equal(replies.filter(r => r.status === 200).length, 1);
    assert.equal(await balanceOf('p_1'), 200_000);
  });

  test('hoàn tác suất khách được bảo lãnh mở lại đúng suất của khách', async () => {
    await addMatch('m_1', [owes('p_1'), owes('g_1', 'Khách Một')]);
    const { body } = await deduct({
      participantIds: ['p_1'], sponsoredGuests: [{ guestPlayerId: 'g_1', sponsorPlayerId: 'p_1' }]
    });
    assert.equal(await balanceOf('p_1'), 0);
    assert.equal(body.sponsoredGuestsCount, 1);

    const guestShare = body.transactions.find((tx: { id: string }) => tx.id.endsWith('.for.g_1'));
    assert.equal((await undo(guestShare.id)).status, 200);
    assert.equal(await balanceOf('p_1'), 100_000);
    assert.equal((await paymentOf('m_1', 'g_1'))?.isPaid, false);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true, 'suất của người bảo lãnh không bị ảnh hưởng');
  });

  test('hoàn tác điều chỉnh số dư đảo đúng phần chênh lệch', async () => {
    await call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance: 500_000 }, treasurer);
    await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 10_000 }] }, treasurer);
    const adjustment = (await ledgerOf('p_1')).find(tx => tx.type === 'ADJUSTMENT')!;
    assert.equal((await undo(adjustment.id)).status, 200);
    assert.equal(await balanceOf('p_1'), 210_000);
  });

  test('gửi lại cùng một lần nạp chỉ cộng tiền một lần', async () => {
    const send = (requestId: string, amount = 100_000) => call('POST', '/api/funds/topup', {
      requestId, items: [{ playerId: 'p_1', amount }, { playerId: 'p_2', amount }]
    }, treasurer);
    const replies = await Promise.all([send('lan_1'), send('lan_1'), send('lan_1')]);
    assert.deepEqual(replies.map(r => r.status), [200, 200, 200]);
    assert.equal(replies.filter(r => !r.body.alreadyRecorded).length, 1);
    assert.equal(await balanceOf('p_1'), 300_000);
    assert.equal(await balanceOf('p_2'), 150_000);

    assert.equal((await send('lan_1', 50_000)).status, 409, 'cùng mã nhưng số tiền khác');
    assert.equal((await send('mã xấu')).status, 400);
    assert.equal(await balanceOf('p_1'), 300_000);

    assert.equal((await send('lan_2')).status, 200);
    assert.equal(await balanceOf('p_1'), 400_000, 'lần nạp mới vẫn được cộng');
    const [first] = await ledgerOf('p_1');
    assert.equal((await undo(first!.id)).status, 200, 'vẫn hoàn tác được');
  });

  test('điều chỉnh không ghi đè khoản vừa nạp trong lúc đang nhập', async () => {
    const adjust = (expectedBalance: number) =>
      call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance: 0, expectedBalance }, treasurer);
    await call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 100_000 }] }, treasurer);
    assert.equal((await adjust(200_000)).status, 409);
    assert.equal(await balanceOf('p_1'), 300_000);
    assert.equal((await adjust(300_000)).status, 200);
    assert.equal(await balanceOf('p_1'), 0);
  });

  test('không xóa được trận đã trừ ví cho tới khi Thủ quỹ hoàn tác', async () => {
    const admin = await login('admin');
    await addMatch('m_1', [owes('p_1')]);
    await addMatch('m_2');
    const { body } = await deduct({ participantIds: ['p_1'] });
    const remove = (path: string) => call('DELETE', path, undefined, admin);

    assert.equal((await remove('/api/matches/m_1')).status, 409);
    assert.equal((await remove('/api/matches')).status, 409);
    assert.ok(await paymentOf('m_1', 'p_1'), 'trận vẫn còn');
    assert.equal((await remove('/api/matches/m_2')).status, 200, 'trận chưa trừ ví xóa bình thường');
    assert.equal((await remove('/api/matches/m_2')).status, 404);

    await undo(body.transactions[0].id);
    assert.equal((await remove('/api/matches')).status, 200);
    assert.equal(await paymentOf('m_1', 'p_1'), undefined);
    assert.equal(await balanceOf('p_1'), 200_000);
  });

  test('không xóa được cầu thủ khi ví còn tiền hoặc còn nợ', async () => {
    const admin = await login('admin');
    const remove = (id: string) => call('DELETE', `/api/players/${id}`, undefined, admin);
    const setBalance = (newBalance: number) => call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance }, treasurer);

    assert.equal((await remove('p_1')).status, 409);
    await setBalance(-10_000);
    assert.equal((await remove('p_1')).status, 409);
    await setBalance(0);
    assert.equal((await remove('p_1')).status, 200);
    assert.equal((await remove('p_1')).status, 404);
  });

  test('số dư luôn bằng tổng sổ cái', async () => {
    await addMatch('m_1', [owes('p_1'), owes('p_2')]);
    await Promise.all([
      call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 30_000 }] }, treasurer),
      deduct({ participantIds: ['p_1', 'p_2'] }),
      call('POST', '/api/funds/topup', { items: [{ playerId: 'p_1', amount: 70_000 }] }, treasurer)
    ]);
    const total = (await ledgerOf('p_1')).reduce((sum, tx) => sum + tx.amount, 200_000);
    assert.equal(await balanceOf('p_1'), total);
    assert.equal(total, 200_000);
  });
});

describe('Trạng thái đóng tiền của trận', () => {
  let admin: Record<string, string>;
  let treasurer: Record<string, string>;

  beforeEach(async () => {
    await addPlayer('p_1', { fundBalance: 200_000 });
    await addPlayer('p_2');
    await addMatch('m_1', [owes('p_1'), owes('p_2')]);
    admin = await login('admin');
    treasurer = await login('treasurer');
  });

  const toggle = (playerId: string, isPaid: boolean) =>
    call('PATCH', '/api/matches/m_1/finance/toggle-payment', { playerId, isPaid }, admin);

  test('lưu cấu hình từ màn hình cũ không xóa khoản vừa nộp', async () => {
    await toggle('p_1', true);
    const reply = await call('PUT', '/api/matches/m_1/finance', {
      totalAmount: 300_000, payments: [owes('p_1'), owes('p_2')]
    }, admin);
    assert.equal(reply.status, 200);
    assert.equal(reply.body.finance.totalAmount, 300_000);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
  });

  test('client không tự đánh dấu "đã nộp" qua API sửa trận', async () => {
    await call('PUT', '/api/matches/m_1', { finance: { payments: [{ ...owes('p_1'), isPaid: true }] } }, admin);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, false);
  });

  test('sửa tỷ số không làm mất dữ liệu tài chính', async () => {
    await toggle('p_1', true);
    await call('PUT', '/api/matches/m_1', { homeScore: 5 }, admin);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
  });

  test('khoản trừ ví phải hoàn tác ở sổ quỹ, không bỏ tích được', async () => {
    await call('POST', '/api/funds/deduct-match', { matchId: 'm_1', splitAmount: 100_000, participantIds: ['p_1'] }, treasurer);
    assert.equal((await toggle('p_1', false)).status, 409);

    await toggle('p_2', true);
    await call('PATCH', '/api/matches/m_1/finance/payments', { isPaid: false }, admin);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
    assert.equal((await paymentOf('m_1', 'p_2'))?.isPaid, false);
  });

  test('hai người tích cùng lúc không ghi đè nhau', async () => {
    await Promise.all([toggle('p_1', true), toggle('p_2', true)]);
    assert.equal((await paymentOf('m_1', 'p_1'))?.isPaid, true);
    assert.equal((await paymentOf('m_1', 'p_2'))?.isPaid, true);
  });

  test('thủ quỹ chỉ sửa được phần tài chính', async () => {
    assert.equal((await call('PUT', '/api/matches/m_1', { homeScore: 9 }, treasurer)).status, 403);
    const reply = await call('PUT', '/api/matches/m_1', { homeScore: 9, finance: { note: 'ok' } }, treasurer);
    assert.equal(reply.body.homeScore, 0);
    assert.equal(reply.body.finance.note, 'ok');
  });
});
