/**
 * FC TNT - Hiệu ứng giao diện
 * Số chạy tăng dần, mưa và sấm chớp ở khung thời tiết, biểu tượng bay khi thả cảm xúc, gợn sóng khi bấm nút.
 */

(function () {
  'use strict';

  // ==========================================
  // 1. SỐ CHẠY TĂNG DẦN
  // ==========================================
  function animateNumber(element, start, end, duration = 1200, decimals = 0) {
    if (!element) return;
    const startTime = performance.now();

    function update(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Ease out cubic
      const ease = 1 - Math.pow(1 - progress, 3);
      const currentVal = start + (end - start) * ease;

      if (decimals) {
        element.textContent = currentVal.toFixed(decimals);
      } else {
        element.textContent = Math.floor(currentVal).toLocaleString('vi-VN');
      }

      if (progress < 1) {
        requestAnimationFrame(update);
      } else {
        if (decimals) {
          element.textContent = end.toFixed(decimals);
        } else {
          element.textContent = end.toLocaleString('vi-VN');
        }
      }
    }

    requestAnimationFrame(update);
  }

  function triggerStatsCounter() {
    // Tìm các phần tử điểm số và thống kê để chạy hiệu ứng nhảy số
    const numElements = document.querySelectorAll('.hero-stat-num, .stat-value, .podium-player-stat, .mini-stat-val, .player-overall-num');
    numElements.forEach((el) => {
      if (el.dataset.animated === 'true') return;
      const rawText = el.textContent.trim().replace(/[^0-9.]/g, '');
      const num = parseFloat(rawText);
      if (!isNaN(num) && num > 0) {
        el.dataset.animated = 'true';
        const decimals = rawText.split('.')[1]?.length || 0; // giữ đúng số chữ số lẻ: 7.32 không thành 7.3
        animateNumber(el, 0, num, 900, decimals);
      }
    });
  }

  // ==========================================
  // 2. MƯA, SẤM CHỚP VÀ MÂY Ở KHUNG THỜI TIẾT
  // ==========================================
  function applyWeatherParticles(container, weatherCode = 0, rainProb = 0) {
    if (!container) return;
    
    // Xóa overlay cũ nếu có
    const existing = container.querySelector('.weather-particles-overlay');
    if (existing) existing.remove();

    const isThunder = weatherCode >= 95;
    const isRainy = (weatherCode >= 50 && weatherCode <= 82) || rainProb >= 45 || isThunder;
    // Giờ đá là buổi tối nên trời quang thì để yên, không vẽ gì
    if (!isRainy && weatherCode <= 1) return;

    const overlay = document.createElement('div');
    overlay.className = 'weather-particles-overlay';

    if (isThunder) {
      const flash = document.createElement('div');
      flash.className = 'weather-lightning-flash';
      overlay.appendChild(flash);
    }

    if (isRainy) {
      const dropCount = isThunder ? 32 : 20;
      for (let i = 0; i < dropCount; i++) {
        const drop = document.createElement('div');
        drop.className = 'weather-rain-drop';
        drop.style.left = `${Math.random() * 100}%`;
        drop.style.animationDelay = `${(Math.random() * 0.8).toFixed(2)}s`;
        drop.style.animationDuration = `${(0.5 + Math.random() * 0.4).toFixed(2)}s`;
        overlay.appendChild(drop);
      }

      // Tạo 4 vòng sóng gợn nước ở đáy
      for (let j = 0; j < 4; j++) {
        const ripple = document.createElement('div');
        ripple.className = 'weather-rain-ripple';
        ripple.style.left = `${15 + j * 22 + Math.random() * 8}%`;
        ripple.style.animationDelay = `${(j * 0.28).toFixed(2)}s`;
        overlay.appendChild(ripple);
      }
    } else {
      // Mây nhẹ / mát mẻ
      const mist = document.createElement('div');
      mist.className = 'weather-cloud-mist';
      overlay.appendChild(mist);
    }

    container.appendChild(overlay);
  }

  // ==========================================
  // 3. BIỂU TƯỢNG BAY KHI THẢ CẢM XÚC
  // ==========================================
  function spawnFloatingReaction(originElement, reactionType) {
    if (!originElement) return;
    const rect = originElement.getBoundingClientRect();
    const emojis = {
      beer: ['🍻', '🍺', '🥂', '✨'],
      heart: ['❤️', '💖', '🔥', '✨'],
      football: ['⚽', '🥅', '🎯', '⚡'],
      fire: ['🔥', '💥', '⚡', '💣']
    };

    const pool = emojis[reactionType] || ['⭐', '✨', '🎉'];
    const count = 7;

    for (let i = 0; i < count; i++) {
      const em = document.createElement('div');
      em.className = 'floating-reaction-bubble';
      em.textContent = pool[Math.floor(Math.random() * pool.length)];

      const startX = rect.left + rect.width / 2 + (Math.random() * 20 - 10);
      const startY = rect.top + rect.height / 2;

      em.style.left = `${startX}px`;
      em.style.top = `${startY}px`;
      em.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 110}px`);
      em.style.setProperty('--scale-val', `${(0.8 + Math.random() * 0.7).toFixed(2)}`);
      em.style.animationDelay = `${(i * 0.08).toFixed(2)}s`;

      document.body.appendChild(em);
      setTimeout(() => em.remove(), 1500);
    }
  }

  // ==========================================
  // 4. GỢN SÓNG KHI BẤM NÚT
  // ==========================================
  function initGlobalRippleEffect() {
    const rippleSelectors = '.btn, .tab-btn, .reaction-btn, .slot-toggle-btn, .moment-category-pill, .review-filter-btn';

    document.addEventListener('click', (e) => {
      const target = e.target.closest(rippleSelectors);
      if (!target) return;

      const rect = target.getBoundingClientRect();
      const circle = document.createElement('span');
      const diameter = Math.max(rect.width, rect.height);
      const radius = diameter / 2;

      circle.style.width = circle.style.height = `${diameter}px`;
      circle.style.left = `${e.clientX - rect.left - radius}px`;
      circle.style.top = `${e.clientY - rect.top - radius}px`;
      circle.classList.add('neon-ripple-wave');

      const existingRipple = target.querySelector('.neon-ripple-wave');
      if (existingRipple) existingRipple.remove();

      target.appendChild(circle);
      setTimeout(() => circle.remove(), 600);
    });
  }

  // ==========================================
  // KHỞI ĐỘNG
  // ==========================================
  function initEffects() {
    initGlobalRippleEffect();

    // Lắng nghe sự kiện chuyển Tab để chạy lại hiệu ứng nhảy số
    window.addEventListener('tabChanged', () => {
      setTimeout(() => {
        document.querySelectorAll('[data-animated="true"]').forEach(el => el.removeAttribute('data-animated'));
        triggerStatsCounter();
      }, 100);
    });

    // Kích hoạt lần đầu sau khi load
    setTimeout(triggerStatsCounter, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEffects);
  } else {
    initEffects();
  }

  const tntEffects = {
    animateNumber,
    triggerStatsCounter,
    applyWeatherParticles,
    spawnFloatingReaction
  };

  if (window.TNT) {
    window.TNT.register('effects', tntEffects);
  }
  window.tntEffects = tntEffects;
})();
