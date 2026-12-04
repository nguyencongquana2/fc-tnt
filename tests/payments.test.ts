import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ProcessedPaymentModel } from '../src/db/models.ts';
import { addMatch, addPlayer, owes, paymentOf, useTestApp } from './helpers.ts';

const { call } = useTestApp();

let nextId = 1;
const send = async (description: string, amount = 100_000, tid = `T${nextId++}`) => {
  const reply = await call('POST', '/api/payments/casso-webhook',
    { error: 0, data: [{ id: nextId, tid, description, amount, when: '2026-09-10 20:15:00' }] },
    { 'secure-token': 'casso-test-token' });
  assert.equal(reply.status, 200);
  return reply.body.results[0];
};

describe('Webhook ngân hàng', () => {
  beforeEach(async () => {
    // Số áo và mã cầu thủ cố tình chéo nhau.
    await addPlayer('p_3', { name: 'Trường Giang', number: 8 });
    await addPlayer('p_8', { name: 'Văn Minh', number: 3 });
    await addMatch('m_100', [owes('p_3'), owes('p_8')]);
  });

  test('từ chối token sai', async () => {
    const body = { data: [{ tid: 'x', description: 'TNT M100 ID3', amount: 100_000 }] };
    assert.equal((await call('POST', '/api/payments/casso-webhook', body, { 'secure-token': 'sai' })).status, 401);
    assert.equal((await call('POST', '/api/payments/casso-webhook', body)).status, 401);
    assert.equal((await paymentOf('m_100', 'p_3'))?.isPaid, false);
  });

  test('phân biệt mã cầu thủ (ID) với số áo (P)', async () => {
    assert.equal((await send('MBVCB.123 TNT M100 ID3 GD 999')).playerId, 'p_3');
    assert.equal((await send('TNT M100 P3')).playerId, 'p_8');
  });

  test('nhận tên có dấu hoặc không dấu kèm ngày trận', async () => {
    const result = await send('TNT Truong Giang Tran 20260910');
    assert.equal(result.status, 'PAID');
    assert.equal(result.playerId, 'p_3');
    const paid = await paymentOf('m_100', 'p_3');
    assert.equal(paid?.paidAt?.toISOString(), '2026-09-10T13:15:00.000Z', 'giờ ngân hàng là giờ Việt Nam');
  });

  test('chuyển thiếu thì chờ xác nhận tay', async () => {
    assert.equal((await send('TNT M100 ID3', 50_000)).status, 'NEEDS_REVIEW');
    assert.equal((await paymentOf('m_100', 'p_3'))?.isPaid, false);
    assert.equal(await ProcessedPaymentModel.countDocuments(), 0);
  });

  test('gửi lại cùng giao dịch không ghi nhận hai lần', async () => {
    const results = await Promise.all([1, 2, 3].map(() => send('TNT M100 ID3', 100_000, 'TRUNG')));
    assert.equal(results.filter(r => r.status === 'PAID').length, 1);
    assert.equal((await send('TNT M100 ID3', 100_000, 'TRUNG')).status, 'DUPLICATE');
    assert.equal(await ProcessedPaymentModel.countDocuments(), 1);
  });

  test('trùng số áo hoặc trùng tên thì không đoán', async () => {
    await addPlayer('p_20', { name: 'Trường Giang', number: 8 });
    await addMatch('m_200', [owes('p_3'), owes('p_20')]);
    assert.equal((await send('TNT M200 P8')).status, 'NEEDS_REVIEW');
    assert.equal((await send('TNT M200 Truong Giang')).status, 'NEEDS_REVIEW');
    assert.equal((await send('TNT M200 ID20')).playerId, 'p_20');
  });

  test('bỏ qua giao dịch không liên quan và tiền nạp quỹ', async () => {
    assert.equal((await send('Nguyen Van A chuyen tien an trua')).status, 'NOT_OURS');
    assert.equal((await send('TNT NOP QUY Truong Giang')).status, 'NOT_OURS');
  });
});
