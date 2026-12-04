import { HttpError } from '../../shared/errors.ts';
import { fetchWeatherForecast } from './forecast.js';
import type { Forecast } from './forecast.js';

export async function loadForecast(): Promise<Forecast> {
  try {
    return await fetchWeatherForecast();
  } catch (err) {
    console.warn('[Weather]', (err as Error).message);
    throw new HttpError(502, 'Chưa lấy được dữ liệu thời tiết từ Open-Meteo. Vui lòng thử lại sau!');
  }
}
