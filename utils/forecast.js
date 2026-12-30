/**
 * FC TNT - Dự báo sân AKKA (SSOT)
 * Biến dữ liệu thô của Open-Meteo thành dự báo 7 ngày, điểm nên đá của 2 khung giờ và gợi ý giày.
 * Máy chủ dùng cho trang Thời tiết và Trợ lý; trình duyệt tự tải bằng đúng file này khi máy chủ không lấy được dự báo.
 */

(function (root, factory) {
  // Xét trình duyệt trước: bản build của Vite cũng có sẵn "module"
  if (root) root.TNTForecast = factory();
  else module.exports = factory();
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const DAYS = 7;
  // Sân AKKA, 68 Đại lộ Chu Văn An. Lấy dư một ngày vì mưa từ 23h đến 24h nằm ở mốc 00:00 của ngày hôm sau.
  const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast?latitude=20.9752&longitude=105.8175'
    + '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,is_day'
    + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
    + `&timezone=Asia%2FBangkok&forecast_days=${DAYS + 1}`;

  const EVENING = [17, 18, 19, 20, 21, 22, 23];
  // hours: các giờ có phần nằm trong trận. 20 nghĩa là từ 20:00 đến 21:00.
  const SLOTS = {
    slot_1: { name: 'Slot 20h45 (20:45 - 22:15)', hours: [20, 21, 22], temperatureAt: 21 },
    slot_2: { name: 'Slot 22h15 (22:15 - 23:45)', hours: [22, 23], temperatureAt: 22 }
  };
  const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

  /** Mã thời tiết WMO, xem bảng ở https://open-meteo.com/en/docs. Trời tối mà quang mây thì vẽ mặt trăng. */
  function describeWeather(code, isDay) {
    const clear = isDay ? 'clear' : 'clear-night';
    if (code === 0) return { weatherLabel: 'Trời quang', weatherIcon: clear };
    if (code === 1 || code === 2) return { weatherLabel: 'Ít mây', weatherIcon: clear };
    if (code === 45 || code === 48) return { weatherLabel: 'Sương mù', weatherIcon: 'cloudy' };
    if (code >= 51 && code <= 57) return { weatherLabel: 'Mưa phùn', weatherIcon: 'rain' };
    if (code >= 61 && code <= 67) return { weatherLabel: 'Mưa', weatherIcon: 'rain' };
    if (code === 80) return { weatherLabel: 'Mưa rào nhẹ', weatherIcon: 'rain' };
    if (code === 81) return { weatherLabel: 'Mưa rào', weatherIcon: 'rain' };
    if (code === 82) return { weatherLabel: 'Mưa rào rất to', weatherIcon: 'rain' };
    if (code >= 95) return { weatherLabel: 'Dông sét', weatherIcon: 'storm' };
    return { weatherLabel: 'Nhiều mây', weatherIcon: 'cloudy' };
  }

  /** Mức nguy hiểm hơn được xét trước nên không bị mức nhẹ hơn ghi đè. */
  function judgePitch({ rainMm, rainProbability, weatherCode, rainBefore }) {
    if (weatherCode >= 95) {
      return {
        score: 35, status: 'cancel', statusText: 'Có dông sét - Nguy cơ hủy trận',
        pitchCondition: 'Sân trống rất nguy hiểm khi có sét, mưa to có thể ập xuống bất chợt',
        bootAdvice: 'Nên hoãn trận, không đá khi trời có sấm sét'
      };
    }
    if (rainMm >= 3 || (rainMm >= 1.5 && rainProbability >= 80)) {
      return {
        score: 35, status: 'cancel', statusText: 'Cảnh báo mưa to - Nguy cơ hủy trận',
        pitchCondition: 'Mặt sân ướt sũng / đọng nước, bóng lăn nặng và rất trơn',
        bootAdvice: 'Khuyên nên hoãn trận hoặc đi giày đinh TF gai sâu bám cao su'
      };
    }
    if (rainBefore >= 3 && rainMm > 0) {
      return {
        score: 38, status: 'cancel', statusText: 'Mưa dầm từ chiều - Sân ướt nặng',
        pitchCondition: 'Mặt cỏ bão hòa nước sau nhiều giờ mưa dầm, sân rất trơn',
        bootAdvice: 'Sân rất trơn, hạn chế xoạc bóng và mang giày đinh TF chống trượt'
      };
    }
    if (rainMm > 0.8 || rainProbability >= 70) {
      return {
        score: 55, status: 'caution', statusText: 'Có mưa - Sân trơn ướt',
        pitchCondition: 'Mặt cỏ ẩm ướt nhiều, dễ trượt trụ khi xoay người',
        bootAdvice: 'Giày đinh TF dăm cao su bám gót, cẩn thận tránh lật cổ chân'
      };
    }
    if (rainMm > 0 || rainProbability >= 35) {
      return {
        score: 75, status: 'playable', statusText: 'Mưa lất phất - Đá được',
        pitchCondition: 'Mặt sân ẩm nhẹ, bóng đi đầm chân',
        bootAdvice: 'Giày đinh TF có độ bám gót tốt'
      };
    }
    if (rainBefore >= 2) {
      return {
        score: 80, status: 'playable', statusText: 'Tạnh mưa - Sân đang róc nước',
        pitchCondition: 'Sân vừa tạnh, đang thoát nước nhanh, mặt cỏ mềm',
        bootAdvice: 'Đá êm chân, giày đinh TF dăm tiêu chuẩn'
      };
    }
    return {
      score: 100, status: 'ideal', statusText: 'Thời tiết lý tưởng để đá',
      pitchCondition: 'Mặt sân khô ráo, cỏ bám tốt',
      bootAdvice: 'Giày đinh dăm TF thường, form tốc độ hoặc kiểm soát bóng'
    };
  }

  function rateSlot(conditions) {
    const verdict = judgePitch(conditions);
    if (conditions.temperature > 35) return { ...verdict, score: verdict.score - 15, statusText: `${verdict.statusText} (Oi bức)` };
    if (conditions.temperature < 15) return { ...verdict, score: verdict.score - 10, statusText: `${verdict.statusText} (Trời lạnh)` };
    return verdict;
  }

  /** Thời tiết trong một giờ, tính từ `index` đến giờ kế tiếp. */
  function readHour(hourly, index) {
    // Open-Meteo ghi mưa của giờ vừa qua: mưa từ 20:00 đến 21:00 nằm ở mốc 21:00. Nhiệt độ thì đúng tại mốc giờ.
    const rainIndex = index + 1;
    return {
      temperature: Math.round(hourly.temperature_2m[index]),
      apparentTemperature: Math.round(hourly.apparent_temperature[index]),
      rainMm: hourly.precipitation[rainIndex] ?? 0,
      rainProbability: hourly.precipitation_probability[rainIndex] ?? 0,
      weatherCode: hourly.weather_code[rainIndex] ?? hourly.weather_code[index],
      isDay: hourly.is_day[index] === 1
    };
  }

  function pitchState(hour, rainMm, rainBefore) {
    if (rainMm > 2) return 'Ướt đọng';
    if (rainMm > 0) return 'Mưa nhẹ';
    return rainBefore > 0 && hour >= 20 ? 'Đang róc nước' : 'Khô ráo';
  }

  const sum = numbers => numbers.reduce((total, n) => total + n, 0);

  function buildDay({ hourly, daily }, index, today) {
    const date = daily.time[index];
    const midnight = hourly.time.indexOf(`${date}T00:00`);
    const hours = Object.fromEntries(EVENING.map(hour => [hour, readHour(hourly, midnight + hour)]));
    const rainBefore = hour => sum(EVENING.filter(h => h < hour).map(h => hours[h].rainMm));

    const slots = Object.fromEntries(Object.entries(SLOTS).map(([id, slot]) => {
      const playing = slot.hours.map(hour => hours[hour]);
      const worst = field => Math.max(...playing.map(hour => hour[field]));
      const { temperature, apparentTemperature, isDay } = hours[slot.temperatureAt];
      const conditions = {
        temperature, rainMm: worst('rainMm'), rainProbability: worst('rainProbability'), weatherCode: worst('weatherCode')
      };
      return [id, {
        name: slot.name, apparentTemperature, ...conditions, ...describeWeather(conditions.weatherCode, isDay),
        ...rateSlot({ ...conditions, rainBefore: rainBefore(slot.hours[0]) })
      }];
    }));

    const daysAhead = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
    const dayNameVi = WEEKDAYS[new Date(date).getUTCDay()];
    return {
      date,
      dayNameVi,
      isToday: daysAhead === 0,
      isTomorrow: daysAhead === 1,
      tempMax: Math.round(daily.temperature_2m_max[index]),
      tempMin: Math.round(daily.temperature_2m_min[index]),
      rainProbability: daily.precipitation_probability_max[index] ?? 0,
      ...describeWeather(daily.weather_code[index], true),
      slots,
      eveningTimeline: EVENING.map(hour => ({
        hour: `${hour}:00`,
        temperature: hours[hour].temperature,
        rainMm: hours[hour].rainMm,
        rainProbability: hours[hour].rainProbability,
        ...describeWeather(hours[hour].weatherCode, hours[hour].isDay),
        pitchState: pitchState(hour, hours[hour].rainMm, rainBefore(hour))
      }))
    };
  }

  /** Dự báo từ hôm nay (giờ Việt Nam). Dữ liệu tải từ hôm trước thì bỏ những ngày đã qua. */
  function buildForecast(raw, now = Date.now()) {
    const today = new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    return raw.daily.time
      .map((date, index) => ({ date, index }))
      .filter(({ date }) => date >= today)
      .slice(0, DAYS)
      .map(({ index }) => buildDay(raw, index, today));
  }

  return { FORECAST_URL, buildForecast };
});
