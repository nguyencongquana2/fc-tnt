/** Dự báo sân AKKA: đọc đúng giờ mưa, không báo nhẹ hơn thực tế, và dùng tạm bản cũ khi Open-Meteo từ chối. */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test } from 'node:test';
import { addDays } from '../src/modules/assistant/vietnamese.ts';
import { loadForecast, resetForecast } from '../src/modules/weather/weather.service.ts';
import type { RawForecast } from '../src/modules/weather/weather.types.ts';
import { buildForecast } from '../src/shared/shared-utils.ts';

const TODAY = '2026-12-15';
const NOON = Date.parse(`${TODAY}T12:00:00+07:00`);
const MINUTE = 60_000;

interface Mark { rain?: number; chance?: number; code?: number; temperature?: number }

/** Trời khô 22°C cả 8 ngày, trừ các mốc giờ khai báo trong `marks` (tính từ 0h hôm nay, 24 là 0h ngày mai). */
function rawForecast(marks: Record<number, Mark> = {}): RawForecast {
  const dates = Array.from({ length: 8 }, (_, i) => addDays(TODAY, i));
  const hourly = (value: (mark: Mark) => number) => Array.from({ length: 8 * 24 }, (_, i) => value(marks[i] ?? {}));
  return {
    hourly: {
      time: dates.flatMap(date => Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`)),
      temperature_2m: hourly(mark => mark.temperature ?? 22),
      apparent_temperature: hourly(mark => mark.temperature ?? 22),
      precipitation: hourly(mark => mark.rain ?? 0),
      precipitation_probability: hourly(mark => mark.chance ?? 0),
      weather_code: hourly(mark => mark.code ?? 0),
      is_day: Array.from({ length: 8 * 24 }, (_, i) => Number(i % 24 >= 6 && i % 24 <= 17)) // mặt trời lặn lúc 17h30
    },
    daily: {
      time: dates, weather_code: dates.map(() => 0), temperature_2m_max: dates.map(() => 27),
      temperature_2m_min: dates.map(() => 18), precipitation_probability_max: dates.map(() => 0)
    }
  };
}

const tonight = (marks: Record<number, Mark>) => buildForecast(rawForecast(marks), NOON)[0]!;

describe('Điểm nên đá', () => {
  test('mưa ở mốc giờ nào là của một tiếng trước mốc đó', () => {
    const affected = (mark: number) => {
      const { slots } = tonight({ [mark]: { rain: 4 } });
      return Object.entries(slots).filter(([, slot]) => slot.rainMm > 0).map(([id]) => id);
    };
    assert.deepEqual(affected(20), [], 'mưa 19h-20h: chưa tới giờ đá');
    assert.deepEqual(affected(21), ['slot_1']);
    assert.deepEqual(affected(22), ['slot_1']);
    assert.deepEqual(affected(23), ['slot_1', 'slot_2']);
    assert.deepEqual(affected(24), ['slot_2'], 'mưa 23h-24h nằm ở mốc 0h hôm sau');
    assert.deepEqual(affected(25), []);
    assert.equal(tonight({ 24: { rain: 4 } }).eveningTimeline.at(-1)!.rainMm, 4);
  });

  test('dông sét luôn là nguy cơ hủy, kể cả khi chiều đã mưa và giờ đá chưa mưa', () => {
    const { slot_1: slot } = tonight({ 18: { rain: 1 }, 19: { rain: 1 }, 20: { rain: 1 }, 22: { code: 95 } }).slots;
    assert.equal(slot.status, 'cancel');
    assert.match(slot.statusText, /dông sét/);
  });

  test('xếp mức theo mưa trong giờ đá và mưa trước đó', () => {
    const rate = (marks: Record<number, Mark>) => {
      const { status, score } = tonight(marks).slots.slot_1;
      return [status, score];
    };
    assert.deepEqual(rate({}), ['ideal', 100]);
    assert.deepEqual(rate({ 22: { rain: 0.2, chance: 40 } }), ['playable', 75]);
    assert.deepEqual(rate({ 22: { chance: 75 } }), ['caution', 55]);
    assert.deepEqual(rate({ 22: { rain: 1.6, chance: 85 } }), ['cancel', 35]);
    assert.deepEqual(rate({ 19: { rain: 2.5 } }), ['playable', 80]);
    assert.deepEqual(rate({ 19: { rain: 3.5 }, 22: { rain: 0.2 } }), ['cancel', 38]);
    assert.deepEqual(rate({ 21: { temperature: 12 } }), ['ideal', 90]);
  });

  test('trời quang thì ban ngày vẽ mặt trời, tối vẽ mặt trăng', () => {
    const { weatherIcon, slots, eveningTimeline } = tonight({});
    assert.equal(weatherIcon, 'clear', 'thẻ cả ngày');
    assert.deepEqual([slots.slot_1.weatherIcon, slots.slot_2.weatherIcon], ['clear-night', 'clear-night']);
    assert.deepEqual(eveningTimeline.map(hour => hour.weatherIcon), ['clear', ...Array.from({ length: 6 }, () => 'clear-night')]);
    assert.equal(tonight({ 22: { code: 61 } }).slots.slot_1.weatherIcon, 'rain');
  });

  test('đủ 7 ngày từ hôm nay, dữ liệu tải từ hôm qua thì bỏ ngày đã qua', () => {
    assert.deepEqual(buildForecast(rawForecast(), NOON).map(day => day.date), Array.from({ length: 7 }, (_, i) => addDays(TODAY, i)));
    const [first, second] = buildForecast(rawForecast(), Date.parse('2026-12-16T00:10:00+07:00'));
    assert.deepEqual([first!.date, first!.isToday, first!.dayNameVi], ['2026-12-16', true, 'Thứ Tư']);
    assert.equal(second!.isTomorrow, true);
  });
});

describe('Lấy dự báo từ Open-Meteo', () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  let reply: () => Response;

  beforeEach(() => {
    resetForecast();
    calls = 0;
    reply = () => Response.json(rawForecast());
    globalThis.fetch = async () => { calls += 1; return reply(); };
  });
  afterEach(() => { globalThis.fetch = realFetch; });

  test('nhiều người mở web cùng lúc chỉ hỏi một lần', async () => {
    await Promise.all(Array.from({ length: 5 }, () => loadForecast(NOON)));
    await loadForecast(NOON + 9 * MINUTE);
    assert.equal(calls, 1);
    await loadForecast(NOON + 11 * MINUTE);
    assert.equal(calls, 2);
  });

  test('bị từ chối thì dùng dự báo gần nhất và chờ 5 phút mới hỏi lại', async () => {
    const { updatedAt } = await loadForecast(NOON);
    reply = () => new Response('', { status: 429 });
    for (const minutes of [20, 21, 24]) assert.equal((await loadForecast(NOON + minutes * MINUTE)).updatedAt, updatedAt);
    assert.equal(calls, 2);
    await loadForecast(NOON + 26 * MINUTE);
    assert.equal(calls, 3);
    await assert.rejects(loadForecast(NOON + 181 * MINUTE), /Chưa lấy được dữ liệu thời tiết/);
  });

  test('chưa từng lấy được thì báo lỗi, không hỏi dồn dập', async () => {
    reply = () => new Response('', { status: 429 });
    for (const seconds of [0, 1, 30]) await assert.rejects(loadForecast(NOON + seconds * 1000), /Open-Meteo/);
    assert.equal(calls, 1);
  });
});
