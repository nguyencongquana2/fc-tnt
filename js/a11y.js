/**
 * FC TNT - Dùng web bằng bàn phím và trình đọc màn hình (js/a11y.js)
 * - Cửa sổ: mở ra thì focus vào trong, Tab chỉ chạy trong cửa sổ trên cùng, đóng lại thì focus về nút đã mở nó.
 *   js/navigation.js theo dõi cửa sổ nào đang mở rồi gọi setLayers(), nên cửa sổ mới không phải khai báo gì thêm.
 * - Thẻ hoặc nhãn bấm được mà không phải <button>: thêm role="button" tabindex="0" là Tab tới được, Enter/Space chạy onclick.
 *   Thẻ có nút thật bên trong thì đặt ở một dòng chữ trong thẻ (tên, "Xem sơ đồ"), đừng đặt ở cả thẻ.
 * - Danh sách vẽ lại bằng innerHTML: nút đang focus bị thay bằng nút mới giống hệt thì focus sang nút mới.
 */

(function (root) {
  'use strict';

  const DIALOGS = '.modal-overlay, .modal-funds-overlay, #live-player-picker-overlay, #live-roster-modal';
  const FOCUSABLE = 'a[href], button, input, select, textarea, summary, iframe, [tabindex]';
  // Hộp thoại xác nhận và menu "⋯" nằm trên mọi cửa sổ, tự xử lý phím Tab
  const OWN_TAB_HANDLING = '.tnt-dialog-overlay, .tnt-menu-list.is-floating';

  let layers = []; // [{ element, opener }] theo thứ tự mở, cửa sổ trên cùng ở cuối
  let lastFocused = null;

  const topLayer = () => layers[layers.length - 1]?.element;
  const isShown = element => element.checkVisibility
    ? element.checkVisibility({ visibilityProperty: true })
    : element.getClientRects().length > 0;

  /** Nút này, hoặc nút giống hệt (cùng id hoặc cùng onclick) đã thay nó sau khi vẽ lại. */
  function currentVersionOf(button) {
    if (!button || button.isConnected) return button;
    if (button.id) return document.getElementById(button.id);
    const action = button.getAttribute('onclick') || button.closest('[onclick]')?.getAttribute('onclick');
    if (!action) return null;
    // Chỉ so lớp đầu tiên: các lớp sau là trạng thái (active...), có thể vừa đổi vì chính lần bấm này
    const isSame = element => element.tagName === button.tagName && element.classList[0] === button.classList[0];
    return [...(topLayer() || document).querySelectorAll('[onclick]')]
      .filter(element => element.getAttribute('onclick') === action)
      .flatMap(element => [element, ...element.querySelectorAll('[role="button"]')])
      .find(isSame);
  }

  function focusIfShown(element) {
    if (!element || !isShown(element)) return false;
    element.focus({ preventScroll: true });
    return document.activeElement === element;
  }

  function nameDialog(layer) {
    layer.dataset.layer = '';
    if (!layer.hasAttribute('tabindex')) layer.tabIndex = -1;
    if (!layer.matches(DIALOGS)) return;
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    if (layer.hasAttribute('aria-label')) return;
    const title = layer.querySelector('.modal-title, .live-picker-title, h3');
    if (!title) return;
    title.id = title.id || `${layer.id}-title`;
    layer.setAttribute('aria-labelledby', title.id);
  }

  function setLayers(elements) {
    const closed = layers.filter(({ element }) => !elements.includes(element));
    const opened = elements.filter(element => !layers.some(layer => layer.element === element));
    if (closed.length === 0 && opened.length === 0) return;

    const active = document.activeElement;
    const left = closed.find(({ element }) => element.contains(active));
    // Cửa sổ này đóng để mở cửa sổ khác: nút mở cửa sổ đầu vẫn là chỗ để quay về
    const opener = left ? left.opener : active === document.body ? null : active;
    layers = elements.map(element => layers.find(layer => layer.element === element) || { element, opener });

    if (opened.length > 0) {
      opened.forEach(nameDialog);
      // Focus vào cả cửa sổ, không vào ô nhập: trên điện thoại bàn phím sẽ không tự bật lên
      if (!topLayer().contains(active)) focusIfShown(topLayer());
    } else if (left || active === document.body) {
      focusIfShown(currentVersionOf(closed[0].opener)) || focusIfShown(topLayer());
    }
  }

  function keepTabInside(event) {
    const layer = topLayer();
    if (event.key !== 'Tab' || event.defaultPrevented || !layer || document.querySelector(OWN_TAB_HANDLING)) return;
    const items = [...layer.querySelectorAll(FOCUSABLE)]
      .filter(element => element.tabIndex >= 0 && !element.disabled && isShown(element));
    const first = items[0] || layer;
    const last = items[items.length - 1] || layer;
    const active = document.activeElement;
    const isLeaving = !layer.contains(active) || active === (event.shiftKey ? first : last)
      || (event.shiftKey && active === layer);
    if (!isLeaving) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }

  function pressLikeButton(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!event.target.matches('[role="button"]:not(button, a)')) return;
    event.preventDefault(); // Space không cuộn trang
    if (!event.repeat) event.target.click();
  }

  document.addEventListener('keydown', keepTabInside);
  document.addEventListener('keydown', pressLikeButton);

  document.addEventListener('focusin', event => {
    lastFocused = event.target.matches('button, a, [role="button"]') ? event.target : null;
  });
  document.addEventListener('pointerdown', () => { lastFocused = null; }, true);
  new MutationObserver(() => {
    if (!lastFocused || lastFocused.isConnected || document.activeElement !== document.body) return;
    const replacement = currentVersionOf(lastFocused);
    lastFocused = null;
    focusIfShown(replacement);
  }).observe(document.body, { subtree: true, childList: true });

  root.TNT.register('a11y', { setLayers });
})(typeof window !== 'undefined' ? window : this);
