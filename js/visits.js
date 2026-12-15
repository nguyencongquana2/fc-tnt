/**
 * FC TNT - Lượt truy cập (js/visits.js)
 * Báo cho máy chủ mỗi khi web được mở hoặc quay lại màn hình, và cửa sổ xem số lượt của Quản trị viên.
 * Máy chủ quyết định lần nào tính là lượt mới (src/modules/system/visit.service.ts).
 */

(function (root) {
  'use strict';

  const DEVICE_KEY = 'tnt_device_id';

  /** Mã ngẫu nhiên để không đếm trùng một máy, không gắn với người dùng nào. */
  function deviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  }

  function report() {
    if (document.visibilityState === 'visible') root.TNT.api.post('/visits', { deviceId: deviceId() });
  }

  function dayLabel(day) {
    return new Date(`${day}T00:00:00Z`)
      .toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  }

  function reportHtml([today, ...earlier]) {
    const rows = earlier.map(({ day, visits, devices }) => `
      <li><span>${dayLabel(day)}</span><span><strong>${visits}</strong> lượt · ${devices} máy</span></li>`);
    return `
      <div class="visits-today"><strong>${today.visits}</strong> lượt hôm nay<span>từ ${today.devices} máy</span></div>
      ${rows.length ? `<ul class="visits-days">${rows.join('')}</ul>` : ''}`;
  }

  async function open() {
    const body = document.getElementById('visits-report');
    body.textContent = 'Đang tải...';
    document.getElementById('visits-modal').classList.add('active');
    const result = await root.TNT.api.get('/visits');
    if (result.ok) body.innerHTML = reportHtml(result.data.days);
    else body.textContent = result.error;
  }

  function close() {
    document.getElementById('visits-modal').classList.remove('active');
  }

  root.TNT.register('visits', {
    start() {
      const modal = document.getElementById('visits-modal');
      document.getElementById('open-visits-btn').addEventListener('click', open);
      modal.querySelector('.modal-close-btn').addEventListener('click', close);
      modal.addEventListener('click', event => { if (event.target === modal) close(); });
      document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
      document.addEventListener('visibilitychange', report);
      report();
    }
  });
})(typeof window !== 'undefined' ? window : this);
