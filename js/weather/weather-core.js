/**
 * FC TNT - Weather Core Submodule (js/weather/weather-core.js)
 * Tải dự báo, vẽ thẻ 7 ngày và khung thời tiết ở trang Tổng quan. Cách tính điểm nằm ở utils/forecast.js.
 */

(function (root) {
  'use strict';

  function showToast(msg, type = 'info') {
    if (root.TNT && root.TNT.ui && typeof root.TNT.ui.showToast === 'function') {
      root.TNT.ui.showToast(msg, type);
    } else if (typeof root.showToast === 'function') {
      root.showToast(msg, type);
    }
  }

  const svgIcon = (id, tone) => `<svg class="icon tone-${tone}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const ICONS = {
    clear: svgIcon('sun', 'gold'),
    'clear-night': svgIcon('moon-stars', 'gold'),
    cloudy: svgIcon('cloud', 'silver'),
    rain: svgIcon('cloud-rain', 'blue'),
    storm: svgIcon('cloud-storm', 'purple')
  };
  const WeatherCoreMixin = {
    forecastData: null,
    selectedDate: null,
    selectedSlot: 'slot_1',
    init() {
      this.bindEvents();
      this.fetchForecast();
    },

    bindEvents() {
      // Refresh weather button
      const refreshBtn = document.getElementById('weather-refresh-btn');
      if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
          this.fetchForecast(true);
        });
      }
    },

    async fetchForecast(isManualRefresh = false) {
      const container = document.getElementById('weather-days-grid');
      if (container && !this.forecastData) {
        container.innerHTML = `
          <div class="weather-loading-box">
            <div class="weather-spinner"></div>
            <p>Đang tải dự báo thời tiết sân AKKA...</p>
          </div>
        `;
      }

      let forecast;
      try {
        const result = await root.TNT.api.get('/weather/forecast');
        forecast = result.ok ? result.data : await this.fetchFromOpenMeteo();
      } catch (err) {
        console.error('[Weather] Không tải được dự báo:', err);
        this.showLoadError(container);
        return;
      }

      this.forecastData = forecast;
      this.selectedDate = this.selectedDate || forecast.days[0].date;
      this.render7DayCards();
      this.renderDayDetail();
      this.renderDashboardWidget();

      if (isManualRefresh) {
        const time = new Date(forecast.updatedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        showToast(`Đang xem dự báo lấy lúc ${time}`, 'success');
      }
    },

    /** Máy chủ không lấy được dự báo thì máy người xem tự hỏi Open-Meteo, vẫn tính điểm bằng cùng một công thức. */
    async fetchFromOpenMeteo() {
      const { FORECAST_URL, buildForecast } = root.TNTForecast;
      const response = await fetch(FORECAST_URL);
      if (!response.ok) throw new Error(`Open-Meteo trả về HTTP ${response.status}`);
      return { days: buildForecast(await response.json()), updatedAt: new Date().toISOString() };
    },

    showLoadError(container) {
      // Đang có dự báo trên màn hình thì giữ lại, chỉ báo là chưa làm mới được
      if (this.forecastData) {
        showToast('Chưa tải được dự báo mới, vui lòng thử lại sau.', 'error');
        return;
      }
      if (!container) return;
      container.innerHTML = `
        <div class="empty-state-box" style="padding: 2rem;">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;"><svg class="icon" aria-hidden="true"><use href="#i-alert-triangle"/></svg></div>
          <p style="color: var(--text-muted);">Không thể tải dữ liệu thời tiết. Vui lòng kiểm tra kết nối mạng.</p>
          <button class="btn btn-secondary btn-sm" onclick="window.weatherModule.fetchForecast(true)"><svg class="icon" aria-hidden="true"><use href="#i-refresh"/></svg> Thử Lại</button>
        </div>
      `;
    },

    weatherSvg(icon) {
      return ICONS[icon];
    },

    dayLabel(day) {
      if (day.isToday) return `Hôm nay (${day.dayNameVi})`;
      return day.isTomorrow ? `Ngày mai (${day.dayNameVi})` : day.dayNameVi;
    },

    selectDate(dateStr) {
      this.selectedDate = dateStr;
      this.render7DayCards();
      this.renderDayDetail();
    },

    selectSlot(slotId) {
      this.selectedSlot = slotId;
      this.renderDayDetail();
    },

    render7DayCards() {
      const container = document.getElementById('weather-days-grid');
      if (!container || !this.forecastData?.days) return;

      let html = '';
      this.forecastData.days.forEach((day) => {
        const isSelected = day.date === this.selectedDate;
        const s1 = day.slots.slot_1;
        const s2 = day.slots.slot_2;
        html += `
          <div class="weather-day-card ${isSelected ? 'active' : ''}" role="button" tabindex="0" aria-pressed="${isSelected}" onclick="window.weatherModule.selectDate('${day.date}')">
            <div class="weather-card-header">
              <span class="weather-day-name">${day.isToday ? 'Hôm nay' : day.isTomorrow ? 'Ngày mai' : day.dayNameVi}</span>
              <span class="weather-date-sub">${day.date.split('-').slice(1).reverse().join('/')}</span>
            </div>

            <div class="weather-card-center">
              <span class="weather-main-icon">${this.weatherSvg(day.weatherIcon)}</span>
              <div class="weather-card-temp">
                <span class="temp-max">${day.tempMax}°</span>
                <span class="temp-divider">/</span>
                <span class="temp-min">${day.tempMin}°C</span>
              </div>
              <div class="weather-card-desc">${day.weatherLabel}</div>
            </div>

            <!-- 2 Slot Badges -->
            <div class="weather-card-slots">
              <div class="slot-mini-pill badge-${s1.status}">
                <span class="slot-time">20h45</span>
                <span class="slot-score">${s1.score}/100</span>
              </div>
              <div class="slot-mini-pill badge-${s2.status}">
                <span class="slot-time">22h15</span>
                <span class="slot-score">${s2.score}/100</span>
              </div>
            </div>

            <div class="weather-card-footer">
              <span class="rain-prob"><svg class="icon" aria-hidden="true"><use href="#i-droplet"/></svg> Khả năng mưa ${day.rainProbability}%</span>
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    },

    // Render widget mini trên tab Dashboard
    renderDashboardWidget() {
      const widgetEl = document.getElementById('dash-weather-summary-widget');
      if (!widgetEl || !this.forecastData?.days || this.forecastData.days.length === 0) return;

      const today = this.forecastData.days[0];
      const s1 = today.slots.slot_1;
      const s2 = today.slots.slot_2;

      widgetEl.innerHTML = `
        <div class="dash-weather-banner" onclick="window.appModule.switchTab('weather')">
          <div class="weather-banner-left">
            <div class="weather-live-badge">DỰ BÁO SÂN AKKA</div>
            <div class="weather-banner-headline">
              <span class="weather-big-icon">${this.weatherSvg(s1.weatherIcon)}</span>
              <div>
                <div class="weather-venue-name">Sân Bóng AKKA • 68 ĐL Chu Văn An</div>
                <div class="weather-headline-desc">
                  Tối nay: <strong>${s1.temperature}°C</strong> • ${s1.weatherLabel} • Khả năng mưa <strong>${s1.rainProbability}%</strong>
                </div>
              </div>
            </div>
          </div>

          <div class="weather-banner-right">
            <div class="slot-summary-badge badge-${s1.status}">
              <span class="slot-label">20h45:</span>
              <span class="slot-val">${s1.score}/100 • ${s1.statusText}</span>
            </div>
            <div class="slot-summary-badge badge-${s2.status}">
              <span class="slot-label">22h15:</span>
              <span class="slot-val">${s2.score}/100 • ${s2.statusText}</span>
            </div>
            <span class="btn btn-sm btn-secondary weather-cta-btn" role="button" tabindex="0"><svg class="icon" aria-hidden="true"><use href="#i-cloud-rain"/></svg> Xem Dự Báo 7 Ngày &rarr;</span>
          </div>
        </div>
      `;

      if (root.tntEffects && root.tntEffects.applyWeatherParticles) {
        const banner = widgetEl.querySelector('.dash-weather-banner');
        if (banner) {
          root.tntEffects.applyWeatherParticles(banner, s1.weatherCode, s1.rainProbability);
        }
      }
    }
  };

  root.TNTWeatherMixins = root.TNTWeatherMixins || {};
  root.TNTWeatherMixins.core = WeatherCoreMixin;

})(typeof window !== 'undefined' ? window : this);
