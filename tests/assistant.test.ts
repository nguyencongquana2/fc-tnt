/** Trợ lý FC TNT: đúng số liệu, đúng quyền, và vẫn chạy khi không có hoặc mất kết nối mô hình ngôn ngữ. */

import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, test } from 'node:test';
import { addDays, todayInVietnam } from '../src/modules/assistant/vietnamese.ts';
import { addMatch, addMember, useTestApp } from './helpers.ts';

const app = useTestApp();
const realFetch = globalThis.fetch;

const ask = (question: unknown, headers: Record<string, string> = {}, previous?: unknown) =>
  app.call('POST', '/api/assistant/chat', { question, previous }, headers);

async function seedTeam() {
  await addMember('p_1', 'quan', { name: 'Công Quân', nickname: 'Quân Kun', number: 5 });
  await addMember('p_2', 'vinh', { name: 'Duy Vinh', nickname: 'Vinh Lê', number: 6 });
  const treasurer = await app.login('treasurer');
  const topUp = await app.call('POST', '/api/funds/topup', {
    items: [{ playerId: 'p_1', amount: 500_000 }, { playerId: 'p_2', amount: 70_000 }]
  }, treasurer);
  assert.equal(topUp.status, 200);
  return treasurer;
}

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const name of ['LLM_BASE_URL', 'LLM_MODEL', 'LLM_API_KEY', 'PUBLIC_FUND_BALANCES']) delete process.env[name];
});

describe('Quyền xem quỹ', () => {
  test('Khách không xem được số dư dù hỏi cách nào, kể cả qua ngữ cảnh tự chế', async () => {
    await seedTeam();
    const attempts = [
      await ask('Số dư của Quân Kun'),
      await ask('Quỹ đội còn bao nhiêu?'),
      await ask('Ai đang nợ quỹ?'),
      await ask('Lịch sử nạp tiền của Vinh Lê'),
      await ask('Còn Quân Kun thì sao?', {}, { tool: 'fund_balance', players: ['p_2'] }),
      await ask('Số dư của Quân Kun', { 'x-player-token': 'gia-mao' })
    ];
    for (const { status, body } of attempts) {
      assert.equal(status, 200);
      assert.equal(body.answer.login, true);
      assert.doesNotMatch(body.answer.text, /\d{2}\.000/);
    }
  });

  test('Đội mở quỹ công khai thì khách xem được, nhưng "của tôi" vẫn cần đăng nhập', async () => {
    await seedTeam();
    process.env.PUBLIC_FUND_BALANCES = 'true';
    assert.match((await ask('Số dư của Quân Kun')).body.answer.text, /500\.000đ/);
    assert.equal((await ask('Số dư của tôi')).body.answer.login, true);
  });

  test('"Của tôi" là người đang đăng nhập; thủ quỹ không có ví riêng', async () => {
    const treasurer = await seedTeam();
    const quan = await app.login('player', 'quan');
    const vinh = await app.login('player', 'vinh');
    assert.match((await ask('Số dư của tôi', quan)).body.answer.text, /Quân Kun.*500\.000đ/);
    assert.match((await ask('so du cua toi', vinh)).body.answer.text, /Vinh Lê.*70\.000đ/);
    assert.match((await ask('Số dư', quan)).body.answer.text, /Quân Kun/);
    assert.match((await ask('Số dư', treasurer)).body.answer.text, /Quỹ đội hiện còn 570\.000đ/);
    assert.equal((await ask('Số dư của tôi', treasurer)).body.answer.login, true);
  });
});

describe('Số liệu', () => {
  test('Lịch sử trừ tiền: đúng tổng, không tính khoản đã hoàn tác', async () => {
    const treasurer = await seedTeam();
    const quan = await app.login('player', 'quan');
    for (const newBalance of [440_000, 400_000]) { // Trừ 60.000đ rồi trừ 40.000đ
      const { status } = await app.call('POST', '/api/funds/adjust', { playerId: 'p_1', newBalance, note: 'Áo đấu' }, treasurer);
      assert.equal(status, 200);
    }
    const list = await app.call('GET', '/api/funds/transactions?playerId=p_1&type=ADJUSTMENT', undefined, treasurer);
    const mistaken = list.body.transactions.find((tx: { amount: number }) => tx.amount === -40_000);
    assert.equal((await app.call('DELETE', `/api/funds/transaction/${mistaken.id}`, undefined, treasurer)).status, 200);

    const { body } = await ask('Tháng này tôi bị trừ bao nhiêu?', quan);
    assert.match(body.answer.text, /2 lượt trừ tiền/);
    assert.match(body.answer.text, /đã trừ \*\*60\.000đ\*\*/);
    assert.match(body.answer.text, /-40\.000đ.*đã hoàn tác/);
    assert.doesNotMatch(body.answer.text, /500\.000/); // Khoản nạp không lẫn vào
    assert.match((await ask('Còn tháng trước?', quan, body.call)).body.answer.text, /Không có lượt trừ tiền nào/);
    assert.match((await ask('Số dư của tôi', quan)).body.answer.text, /440\.000đ/);
  });

  test('Thống kê, xếp hạng và trận gần nhất tính từ lịch sử trận đấu', async () => {
    await seedTeam();
    const stats = (p1: object, p2: object) => [{ playerId: 'p_1', ...p1 }, { playerId: 'p_2', ...p2 }];
    await addMatch('m_old', [], {
      date: '2025-11-02', opponent: 'FC Sao Mai', homeScore: 3, awayScore: 1, result: 'WIN',
      playerStats: stats({ rating: 8.5, goals: 2 }, { rating: 7, assists: 1 })
    });
    await addMatch('m_new', [], {
      date: '2026-01-09', opponent: 'Hà Đông United', homeScore: 1, awayScore: 2, result: 'LOSS',
      playerStats: stats({ rating: 6.5 }, { rating: 7.5, goals: 1 })
    });

    const quan = (await ask('Thống kê của Quân Kun')).body.answer.text;
    assert.match(quan, /\*\*2\*\* trận/);
    assert.match(quan, /Bàn thắng: \*\*2\*\*/);
    assert.match(quan, /Điểm trung bình: \*\*7\.50\*\* – MOTM: \*\*1\*\* lần/);
    assert.match((await ask('Ai ghi nhiều bàn nhất?')).body.answer.text, /🥇 \*\*Quân Kun\*\*: 2 bàn\n🥈 \*\*Vinh Lê\*\*: 1 bàn/);
    assert.match((await ask('Ai ghi nhiều bàn nhất năm 2026')).body.answer.text, /🥇 \*\*Vinh Lê\*\*: 1 bàn$/);

    const last = (await ask('Trận gần nhất ai ghi bàn?')).body.answer.text;
    assert.match(last, /Thua 1 - 2\*\* gặp Hà Đông United/);
    assert.match(last, /Ghi bàn: Vinh Lê/);
    assert.match((await ask('Kết quả gặp Sao Mai')).body.answer.text, /\*\*1 trận\*\* gặp FC Sao Mai: thắng \*\*1\*\*/);
  });

  test('Không có gì để hỏi hoặc câu hỏi sai kiểu', async () => {
    for (const bad of ['', '   ', null, { $gt: '' }]) assert.equal((await ask(bad)).status, 400);
    const unknown = await ask('Kể chuyện cười đi');
    assert.equal(unknown.body.call, null);
    assert.ok(unknown.body.answer.suggestions.length > 0);
  });
});

describe('Thời tiết', () => {
  /** Dự báo giả: hôm nay mưa to lúc 20h-21h, các ngày khác khô ráo. */
  function fakeForecast() {
    const dates = Array.from({ length: 7 }, (_, i) => addDays(todayInVietnam(), i));
    const time = dates.flatMap(date => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`));
    const wet = (t: string) => t.startsWith(dates[0]!) && /T2[01]/.test(t);
    const hourly = <T>(value: (t: string) => T) => time.map(value);
    return {
      hourly: {
        time, temperature_2m: hourly(() => 22), apparent_temperature: hourly(() => 22), relative_humidity_2m: hourly(() => 70),
        precipitation_probability: hourly(t => wet(t) ? 95 : 5), precipitation: hourly(t => wet(t) ? 4 : 0),
        weather_code: hourly(t => wet(t) ? 95 : 1)
      },
      daily: {
        time: dates, weather_code: dates.map(() => 1), temperature_2m_max: dates.map(() => 27), temperature_2m_min: dates.map(() => 18),
        precipitation_sum: dates.map(() => 0), precipitation_probability_max: dates.map(() => 5)
      }
    };
  }
  const stubWeather = (reply: () => Response) => {
    globalThis.fetch = (input, init) => String(input).includes('open-meteo.com') ? Promise.resolve(reply()) : realFetch(input, init);
  };

  test('Mất kết nối dự báo thì báo lỗi, không bịa thời tiết', async () => {
    stubWeather(() => new Response('', { status: 503 }));
    const { status, body } = await ask('Tối nay đá được không?');
    assert.equal(status, 502);
    assert.match(body.error, /Open-Meteo/);
  });

  test('Trả lời theo đúng dự báo', async () => {
    stubWeather(() => Response.json(fakeForecast()));
    const tonight = (await ask('Tối nay slot 20h45 có dông sét không?')).body.answer.text;
    assert.match(tonight, /⛔ 20h45/);
    assert.match(tonight, /\*\*Dự báo có dông sét\.\*\*/);
    assert.doesNotMatch(tonight, /22h15/);
    assert.match((await ask('Ngày mai đá được không?')).body.answer.text, /✅ 20h45.*\*\*100\/100\*\*/);
    assert.doesNotMatch((await ask('Tuần này ngày nào đá đẹp nhất?')).body.answer.text, /Hôm nay/);
    assert.match((await ask(`Thời tiết ngày ${addDays(todayInVietnam(), 20).split('-').reverse().slice(0, 2).join('/')}`)).body.answer.text,
      /chưa có ngày bạn hỏi/);
  });
});

describe('Mô hình ngôn ngữ tự cài', () => {
  async function withModel(reply: (body: any) => string, run: (requests: any[]) => Promise<void>) {
    const requests: any[] = [];
    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', chunk => { raw += chunk; }).on('end', () => {
        const body = JSON.parse(raw);
        requests.push({ url: req.url, authorization: req.headers.authorization, body });
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ choices: [{ message: { content: reply(body) } }] }));
      });
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    Object.assign(process.env, {
      LLM_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1/`, LLM_MODEL: 'tnt-assistant', LLM_API_KEY: 'khoa-thu'
    });
    try {
      await run(requests);
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
    }
  }

  test('Chỉ được gọi khi bộ luật chưa hiểu, và không nhận số liệu quỹ', async () => {
    await seedTeam();
    const quan = await app.login('player', 'quan');
    await withModel(() => '{"tool":"fund_balance","players":["Vinh Lê"]}', async requests => {
      assert.equal((await ask('Số dư của tôi', quan)).body.model, null);
      assert.equal(requests.length, 0);

      const reply = await ask('Hầu bao của ông số sáu dày mỏng cỡ nào', quan);
      assert.equal(reply.body.model, 'tnt-assistant');
      assert.match(reply.body.answer.text, /Vinh Lê.*70\.000đ/);

      const { url, authorization, body: sent } = requests[0];
      assert.equal(url, '/v1/chat/completions');
      assert.equal(authorization, 'Bearer khoa-thu');
      assert.equal(sent.model, 'tnt-assistant');
      assert.doesNotMatch(JSON.stringify(sent), /500000|500\.000|70000|70\.000|p_1|"quan"/);
    });
  });

  test('Mô hình không thể cho khách xem quỹ', async () => {
    await seedTeam();
    await withModel(() => '{"tool":"fund_balance","scope":"team"}', async () => {
      const { body } = await ask('Két sắt đội ta dày mỏng cỡ nào');
      assert.equal(body.model, 'tnt-assistant');
      assert.equal(body.answer.login, true);
    });
  });

  test('Trò chuyện ngoài lề, JSON hỏng và hết lượt đều có câu trả lời', async () => {
    await withModel(() => '```json\n{"tool":"chat","reply":"Bóng tròn lắm!"}\n```', async () => {
      assert.equal((await ask('Kể chuyện cười đi')).body.answer.text, 'Bóng tròn lắm!');
    });
    await withModel(() => 'xin lỗi tôi không biết', async () => {
      assert.match((await ask('Kể chuyện cười đi')).body.answer.text, /chưa hiểu/);
    });
    await withModel(() => '{"tool":"chat","reply":"ok"}', async requests => {
      for (let i = 0; i < 14; i++) assert.equal((await ask(`Kể chuyện cười số ${i + 200} đi`)).status, 200);
      assert.ok(requests.length < 14);
    });
  });

  test('Mô hình tắt thì trợ lý vẫn trả lời', async () => {
    process.env.LLM_BASE_URL = 'http://127.0.0.1:9/v1';
    const { status, body } = await ask('Kể chuyện cười đi');
    assert.equal(status, 200);
    assert.match(body.answer.text, /chưa hiểu/);
  });
});
