export interface ForecastSlot {
  name: string;
  temperature: number;
  apparentTemperature: number;
  rainProbability: number;
  rainMm: number;
  weatherCode: number;
  weatherLabel: string;
  weatherIcon: 'clear' | 'clear-night' | 'cloudy' | 'rain' | 'storm';
  score: number;
  status: 'ideal' | 'playable' | 'caution' | 'cancel';
  statusText: string;
  pitchCondition: string;
  bootAdvice: string;
}

export interface ForecastDay {
  date: string;
  dayNameVi: string;
  isToday: boolean;
  isTomorrow: boolean;
  tempMax: number;
  tempMin: number;
  rainProbability: number;
  weatherLabel: string;
  weatherIcon: ForecastSlot['weatherIcon'];
  slots: { slot_1: ForecastSlot; slot_2: ForecastSlot };
  eveningTimeline: {
    hour: string; temperature: number; rainMm: number; rainProbability: number; pitchState: string;
    weatherIcon: ForecastSlot['weatherIcon'];
  }[];
}

/** Phần dùng đến trong phản hồi của Open-Meteo. */
export interface RawForecast {
  hourly: { time: string[] } & Record<
    'temperature_2m' | 'apparent_temperature' | 'precipitation_probability' | 'precipitation' | 'weather_code' | 'is_day', number[]>;
  daily: { time: string[] } & Record<
    'weather_code' | 'temperature_2m_max' | 'temperature_2m_min' | 'precipitation_probability_max', number[]>;
}
