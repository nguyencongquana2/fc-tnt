/**
 * Lấy dự báo từ Open-Meteo và giữ lại bản gần nhất.
 * Open-Meteo hay từ chối máy chủ Render (lỗi 429), nên khi lỗi thì dùng bản đang có và chờ một lúc mới hỏi lại.
 */

import { HttpError } from '../../shared/errors.ts';
import { buildForecast, FORECAST_URL } from '../../shared/shared-utils.ts';
import type { ForecastDay, RawForecast } from './weather.types.ts';

const MINUTE = 60_000;
const FRESH_MS = 10 * MINUTE;
const RETRY_MS = 5 * MINUTE;
/** Dự báo cũ hơn thì thà báo lỗi: trời có thể đã đổi. */
const USABLE_MS = 3 * 60 * MINUTE;

let latest: { raw: RawForecast; fetchedAt: number } | null = null;
let failedAt = -Infinity;
let fetching: Promise<void> | null = null;

async function refresh(now: number): Promise<void> {
  try {
    const response = await fetch(FORECAST_URL, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`Open-Meteo trả về HTTP ${response.status}`);
    const raw = await response.json() as RawForecast;
    if (!raw.hourly || !raw.daily) throw new Error('Open-Meteo trả về dữ liệu không hợp lệ');
    latest = { raw, fetchedAt: now };
    failedAt = -Infinity;
  } catch (err) {
    failedAt = now;
    console.warn('[Weather]', (err as Error).message);
  }
}

export async function loadForecast(now = Date.now()): Promise<{ days: ForecastDay[]; updatedAt: string }> {
  const isFresh = latest !== null && now - latest.fetchedAt < FRESH_MS;
  if (!isFresh && now - failedAt >= RETRY_MS) {
    // Nhiều người mở web cùng lúc thì chỉ hỏi Open-Meteo một lần.
    fetching ??= refresh(now).finally(() => { fetching = null; });
    await fetching;
  }
  if (!latest || now - latest.fetchedAt >= USABLE_MS) {
    throw new HttpError(502, 'Chưa lấy được dữ liệu thời tiết từ Open-Meteo. Vui lòng thử lại sau!');
  }
  return { days: buildForecast(latest.raw, now), updatedAt: new Date(latest.fetchedAt).toISOString() };
}

/** Chỉ dùng trong test để các ca kiểm thử không ảnh hưởng nhau. */
export function resetForecast(): void {
  latest = null;
  failedAt = -Infinity;
}
