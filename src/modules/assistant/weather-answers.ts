/** Trả lời về thời tiết tại sân, chỉ dựa trên dự báo đã tính điểm trong modules/weather/forecast.js. */

import type { ForecastDay, ForecastSlot } from '../weather/forecast.js';
import { loadForecast } from '../weather/weather.service.ts';
import { SLOTS } from './assistant.types.ts';
import type { Answer, ToolCall } from './assistant.types.ts';
import { shortDate } from './vietnamese.ts';

const SLOT_NAMES = { slot_1: '20h45', slot_2: '22h15' };
const STATUS_ICONS: Record<ForecastSlot['status'], string> = { ideal: '✅', playable: '👌', caution: '⚠️', cancel: '⛔' };

const dayName = (day: ForecastDay) =>
  `${day.isToday ? 'Hôm nay' : day.isTomorrow ? 'Ngày mai' : day.dayNameVi} (${shortDate(day.date).slice(0, 5)})`;

const slotLine = (key: keyof typeof SLOT_NAMES, slot: ForecastSlot) =>
  `${STATUS_ICONS[slot.status]} ${SLOT_NAMES[key]}: ${slot.weatherLabel.toLowerCase()}, ${slot.temperature}°C, `
  + `khả năng mưa ${slot.rainProbability}%${slot.rainMm > 0 ? ` (${slot.rainMm}mm)` : ''} – **${slot.score}/100** điểm, ${slot.statusText.toLowerCase()}`;

function eveningRain(day: ForecastDay): string {
  const rainy = day.eveningTimeline.filter(hour => hour.rainMm > 0).map(hour => `${hour.hour.replace(':00', 'h')} (${hour.rainMm}mm)`);
  return rainy.length > 0 ? `🌧️ Dự báo có mưa lúc ${rainy.join(', ')}.` : '☀️ Từ 17h đến 23h không có giờ nào dự báo mưa.';
}

export async function answerWeather(call: ToolCall): Promise<Answer> {
  const { days: forecast } = await loadForecast();
  const keys = call.slot ? [call.slot] : [...SLOTS];
  const average = (day: ForecastDay) => keys.reduce((sum, key) => sum + day.slots[key].score, 0) / keys.length;
  const suggestions = ['Tuần này ngày nào đá đẹp nhất?', 'Ngày mai đá được không?', 'Nên đi giày gì?'];

  if (call.focus === 'best_day' && !call.days?.length) {
    const best = [...forecast].sort((a, b) => average(b) - average(a)).slice(0, 3);
    return {
      text: `🏆 **Ngày đá đẹp nhất trong 7 ngày tới**${call.slot ? ` (${SLOT_NAMES[call.slot]})` : ''}:\n${
        best.map((day, i) => `${i + 1}. **${dayName(day)}** – ${Math.round(average(day))}/100 điểm: ${
          day.slots[keys[0]!].weatherLabel.toLowerCase()}, ${day.slots[keys[0]!].temperature}°C, khả năng mưa ${
          Math.max(...keys.map(key => day.slots[key].rainProbability))}%`).join('\n')}`,
      suggestions: ['Tối nay đá được không?', 'Nên đi giày gì?'],
      tab: 'weather'
    };
  }

  const wanted = call.days?.length ? call.days : [forecast[0]!.date];
  const days = forecast.filter(day => wanted.includes(day.date));
  if (days.length === 0) {
    return {
      text: `Dự báo chỉ có từ ${shortDate(forecast[0]!.date)} đến ${shortDate(forecast.at(-1)!.date)}, chưa có ngày bạn hỏi.`,
      suggestions, tab: 'weather'
    };
  }

  const blocks = days.map(day => {
    const slots = keys.map(key => day.slots[key]);
    const lines = [`📍 **${dayName(day)} tại sân AKKA**`, ...keys.map(key => slotLine(key, day.slots[key]))];
    if (call.focus === 'storm') {
      lines.push(slots.some(slot => slot.weatherCode >= 95)
        ? '⛈️ **Dự báo có dông sét.** Không nên đá khi trời có sấm sét.'
        : '⚡ Dự báo không có dông sét trong giờ đá.');
    }
    if (call.focus === 'boots') {
      lines.push(...keys.map(key => `👟 ${SLOT_NAMES[key]}: ${day.slots[key].bootAdvice}.`));
    } else if (days.length === 1) {
      lines.push(eveningRain(day), `🌱 ${slots[0]!.pitchCondition}.`);
    }
    return lines.join('\n');
  });
  return { text: blocks.join('\n\n'), suggestions, tab: 'weather' };
}
