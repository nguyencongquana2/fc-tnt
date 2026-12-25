/**
 * FC TNT - Thanh tab dưới đáy trên điện thoại (js/mobile-nav.js)
 * - Nút "Thêm" (#tab-more-toggle) mở danh sách các tab phụ (.tab-btn-more); chọn một tab, bấm ra ngoài hoặc Esc thì đóng.
 * - Nút Đăng xuất trên điện thoại cũng nằm trong danh sách này (#more-logout-btn).
 * - Đang ở một tab phụ thì nút "Thêm" sáng lên để biết mình đang ở đâu.
 * - Cuộn xuống thì ẩn nút trợ lý cho đỡ che nội dung, cuộn lên thì hiện lại (body.is-scrolling-down, css/ux.css).
 * Giao diện nằm ở css/ux.css; trên máy tính nút "Thêm" bị ẩn và các tab phụ vẫn nằm trên thanh menu như cũ.
 */

(function (root) {
  'use strict';

  function init() {
    const tabs = document.querySelector('.nav-tabs');
    const toggle = document.getElementById('tab-more-toggle');
    if (!tabs || !toggle) return;

    const moreTabs = [...tabs.querySelectorAll('.tab-btn-more[data-tab]')].map(btn => btn.dataset.tab);
    const setOpen = open => {
      tabs.classList.toggle('is-more-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    const markCurrent = tab => toggle.classList.toggle('active', moreTabs.includes(tab));

    toggle.addEventListener('click', event => {
      event.stopPropagation();
      setOpen(!tabs.classList.contains('is-more-open'));
    });
    tabs.querySelectorAll('.tab-btn-more').forEach(btn => btn.addEventListener('click', () => setOpen(false)));
    // Đăng xuất nằm trong menu "Thêm" cho thanh trên đủ một hàng; dùng lại xử lý của nút trên máy tính
    document.getElementById('more-logout-btn')?.addEventListener('click', () => document.getElementById('auth-logout-btn')?.click());
    document.addEventListener('click', event => {
      if (tabs.classList.contains('is-more-open') && !event.target.closest('.tab-btn-more')) setOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !tabs.classList.contains('is-more-open')) return;
      event.stopImmediatePropagation(); // Esc chỉ đóng menu "Thêm", không đóng thêm cửa sổ bên dưới
      setOpen(false);
    }, true);

    root.TNT.events.on('tab:changed', tab => {
      setOpen(false);
      markCurrent(tab);
    });
    markCurrent(root.appModule?.currentTab);

    // Ẩn nút trợ lý khi cuộn xuống, hiện lại khi cuộn lên hoặc về gần đầu trang
    let lastY = root.scrollY;
    root.addEventListener('scroll', () => {
      const y = root.scrollY;
      if (Math.abs(y - lastY) < 8) return;
      document.body.classList.toggle('is-scrolling-down', y > lastY && y > 120);
      lastY = y;
    }, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
