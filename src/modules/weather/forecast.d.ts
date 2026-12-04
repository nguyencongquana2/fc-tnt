export interface ForecastSlot {
  temperature: number;
  rainProbability: number;
  rainMm: number;
  weatherCode: number;
  weatherLabel: string;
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
  slots: { slot_1: ForecastSlot; slot_2: ForecastSlot };
  eveningTimeline: { hour: string; rainMm: number }[];
}
export interface Forecast {
  cached: boolean;
  venue: unknown;
  days: ForecastDay[];
  updatedAt: string;
}
export function fetchWeatherForecast(): Promise<Forecast>;
