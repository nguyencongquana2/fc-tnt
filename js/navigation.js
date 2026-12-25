/**
 * FC TNT - Nút Back của trình duyệt và điện thoại (js/navigation.js)
 * - Đang mở cửa sổ (chi tiết trận, đăng nhập, xem ảnh...): Back đóng cửa sổ trên cùng.
 * - Không mở cửa sổ nào: Back về tab trước đó.
 *
 * - Phím Esc: đóng cửa sổ trên cùng, giống nút Back (mọi cửa sổ cùng một cách, không cần module tự bắt phím).
 *
 * Mỗi tab là một mục trong lịch sử trình duyệt, mỗi cửa sổ đang mở thêm một mục nữa (history.state.layers).
 * Nơi mở/đóng cửa sổ không phải gọi gì: file này tự theo dõi và giữ số mục khớp với số cửa sổ đang mở.
 */

(function (root) {
  'use strict';

  const clickClose = layer => layer.querySelector('.modal-close-btn, .lightbox-close-btn').click();
  const isPhone = () => root.matchMedia('(max-width: 640px)').matches;

  // Các lớp phủ lên trang và cách đóng. Cửa sổ mới dùng .modal-overlay và .modal-close-btn thì không cần khai báo thêm.
  const LAYERS = [
    { selector: '.modal-overlay, .modal-funds-overlay', close: clickClose },
    { selector: '#live-player-picker-overlay', close: () => root.matchesModule.closeLivePlayerPicker() },
    { selector: '#live-roster-modal', close: () => root.matchesModule.closeLiveRosterModal() },
    { selector: '.tactics-pitch-container.is-fullscreen', close: () => root.tacticsModule.toggleFullscreen(false) },
    // Trên máy tính khung chat chỉ nằm ở góc, không che trang
    { selector: '#assistant-panel', isLayer: isPhone, close: () => root.assistantModule.close() }
  ];
  const ANY_LAYER = `${LAYERS.map(layer => layer.selector).join(', ')}, .tactics-pitch-container`;

  let openLayers = []; // Theo thứ tự mở: cửa sổ trên cùng ở cuối
  let isReturning = false; // Đang chờ history.go() của chính file này
  let pendingTab = '';

  const isShown = element => element.getClientRects().length > 0;
  const layersInHistory = () => history.state?.layers || 0;

  function readOpenLayers() {
    const shown = LAYERS
      .filter(({ isLayer }) => !isLayer || isLayer())
      .flatMap(({ selector, close }) => [...document.querySelectorAll(selector)].filter(isShown)
        .map(element => ({ element, close: () => close(element) })));
    const isStillOpen = layer => shown.some(({ element }) => element === layer.element);
    const isNew = layer => !openLayers.some(({ element }) => element === layer.element);
    openLayers = [...openLayers.filter(isStillOpen), ...shown.filter(isNew)];
    root.TNT.a11y.setLayers(openLayers.map(({ element }) => element)); // Focus đi theo cửa sổ
  }

  /** Thêm hoặc bỏ bớt mục lịch sử cho khớp với số cửa sổ đang mở. */
  function syncHistory() {
    if (isReturning) return;
    readOpenLayers();
    for (let layers = layersInHistory() + 1; layers <= openLayers.length; layers++) {
      history.pushState({ layers }, '');
    }
    const extra = layersInHistory() - openLayers.length;
    if (extra > 0) {
      isReturning = true;
      history.go(-extra);
    }
  }

  function tabInUrl() {
    const tab = location.hash.replace(/^#\/?(tab-)?/, '').trim();
    return tab && document.getElementById(`tab-${tab}`) ? tab : '';
  }

  function onPopState() {
    if (isReturning) {
      isReturning = false;
      if (pendingTab) goToTab(pendingTab);
      pendingTab = '';
      syncHistory();
      return;
    }

    readOpenLayers();
    const tab = tabInUrl() || 'dashboard';
    const isLocked = document.documentElement.classList.contains('is-locked');
    const isOtherTab = !isLocked && tab !== root.appModule.currentTab;
    const keep = isOtherTab ? 0 : layersInHistory();
    openLayers.slice(keep).reverse().forEach(layer => layer.close());
    if (isOtherTab) root.appModule.switchTab(tab, { skipHash: true, noScroll: true });
    syncHistory();
  }

  /** Ghi tab vừa mở vào lịch sử. */
  function goToTab(tab) {
    if (isReturning) {
      pendingTab = tab;
      return;
    }
    if (tab === (tabInUrl() || 'dashboard')) return;
    // Chuyển tab từ trong một cửa sổ: tab mới thế chỗ mục của cửa sổ đó
    const write = layersInHistory() > 0 ? 'replaceState' : 'pushState';
    history[write]({ layers: 0 }, '', `#${tab}`);
  }

  /** Esc đóng cửa sổ trên cùng. Hộp thoại xác nhận và menu "⋯" tự xử lý Esc trước (chặn lan truyền). */
  function onEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
    readOpenLayers();
    const top = openLayers[openLayers.length - 1];
    if (!top) return;
    event.preventDefault();
    top.close();
  }

  root.TNT.register('navigation', {
    tabInUrl,
    goToTab,

    start() {
      root.addEventListener('popstate', onPopState);
      document.addEventListener('keydown', onEscape);
      new MutationObserver(changes => {
        if (changes.some(({ target }) => target.matches(ANY_LAYER))) syncHistory();
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      syncHistory(); // Tải lại trang lúc đang mở cửa sổ: bỏ mục của cửa sổ đó
    }
  });
})(typeof window !== 'undefined' ? window : this);
