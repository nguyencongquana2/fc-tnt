/** Dự báo giả theo đúng định dạng của Open-Meteo, dùng chung cho test dự báo và test giao diện. */

import { addDays } from '../src/modules/assistant/vietnamese.ts';
import type { RawForecast } from '../src/modules/weather/weather.types.ts';

export interface Mark { rain?: number; chance?: number; code?: number; temperature?: number }

/** Trời khô 22°C cả 8 ngày, trừ các mốc giờ khai báo trong `marks` (tính từ 0h ngày `today`, 24 là 0h hôm sau). */
export function rawForecastFrom(today: string, marks: Record<number, Mark> = {}): RawForecast {
  const dates = Array.from({ length: 8 }, (_, i) => addDays(today, i));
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
