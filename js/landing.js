/**
 * FC TNT - Trang giới thiệu (js/landing.js)
 * Màn hình duy nhất của người chưa đăng nhập: khẩu hiệu, vài con số chung và nút Đăng Nhập.
 * Phần còn lại của ứng dụng chỉ khởi động sau khi đăng nhập (appModule.start trong js/app.js).
 */

(function (root) {
  'use strict';

  const NOTICE_KEY = 'tnt_landing_notice'; // js/state/state-auth.js ghi khi phiên bị thu hồi

  function setText(id, text) {
    document.getElementById(id).textContent = text;
  }

  function showNotice() {
    const notice = sessionStorage.getItem(NOTICE_KEY);
    if (!notice) return;
    sessionStorage.removeItem(NOTICE_KEY);
    setText('landing-notice', notice);
    document.getElementById('landing-notice').hidden = false;
  }

  async function loadInfo() {
    const result = await root.TNT.api.get('/landing');
    if (!result.ok) return; // Giữ khẩu hiệu có sẵn, không hiện số liệu
    const { slogan, matches, winRate, members } = result.data;
    if (slogan) setText('landing-slogan', slogan.replace(/\s+[-–]\s+/g, '\n').replace(/,\s+/g, ',\n'));
    if (matches === 0) return;
    setText('landing-matches', matches);
    setText('landing-win-rate', `${winRate}%`);
    setText('landing-members', members);
    document.getElementById('landing-stats').hidden = false;
  }

  root.TNT.register('landing', {
    show() {
      document.documentElement.classList.add('is-locked');
      document.getElementById('landing-login-btn')
        .addEventListener('click', () => root.appModule.openPlayerLoginModal('pin'));
      showNotice();
      loadInfo();
    },

    hide() {
      document.documentElement.classList.remove('is-locked');
    }
  });
})(typeof window !== 'undefined' ? window : this);
