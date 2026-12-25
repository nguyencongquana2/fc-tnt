/**
 * FC TNT - Menu "⋯" gom các thao tác phụ (js/menu.js)
 * Đánh dấu trong HTML, không cần gọi gì thêm:
 *   <div class="tnt-menu">
 *     <button type="button" class="tnt-menu-trigger" aria-haspopup="menu" aria-expanded="false">⋯</button>
 *     <div class="tnt-menu-list" role="menu"><button class="tnt-menu-item" role="menuitem" onclick="...">...</button></div>
 *   </div>
 * Bấm nút thì mở/đóng; chọn một mục, bấm ra ngoài, cuộn trang hoặc Esc thì đóng.
 * Lúc mở, danh sách được chuyển ra body và đặt vị trí cố định cạnh nút, nên không bị khung cha (overflow: hidden,
 * transform) cắt mất; đóng thì trả về chỗ cũ. Dùng chung bộ lắng nghe trên document nên menu vẽ lại bằng innerHTML vẫn chạy.
 */

(function (root) {
  'use strict';

  const OPEN = 'is-open';
  const GAP = 6;
  const EDGE = 8;
  let current = null; // { menu, list, trigger }

  function close({ restoreFocus = false } = {}) {
    if (!current) return;
    const { menu, list, trigger } = current;
    current = null;
    list.classList.remove('is-floating');
    list.style.left = list.style.top = '';
    if (menu.isConnected) menu.appendChild(list);
    else list.remove(); // Menu đã bị vẽ lại trong lúc mở
    menu.classList.remove(OPEN);
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger.isConnected) trigger.focus();
  }

  /** Đặt danh sách cạnh nút: canh phải theo nút, mở xuống; gần đáy màn hình thì mở lên. */
  function place(list, trigger) {
    // Trang có thể đang thu nhỏ (zoom của body): toạ độ màn hình chia cho zoom mới ra giá trị CSS
    const zoom = parseFloat(getComputedStyle(document.body).zoom) || 1;
    const anchor = trigger.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    const left = Math.min(Math.max(EDGE, anchor.right - box.width), root.innerWidth - box.width - EDGE);
    const below = anchor.bottom + GAP;
    const top = below + box.height > root.innerHeight - EDGE ? Math.max(EDGE, anchor.top - GAP - box.height) : below;
    list.style.left = `${left / zoom}px`;
    list.style.top = `${top / zoom}px`;
  }

  function open(menu) {
    close();
    const trigger = menu.querySelector('.tnt-menu-trigger');
    const list = menu.querySelector('.tnt-menu-list');
    if (!trigger || !list) return;
    current = { menu, list, trigger };
    menu.classList.add(OPEN);
    trigger.setAttribute('aria-expanded', 'true');
    list.classList.add('is-floating');
    document.body.appendChild(list);
    place(list, trigger);
    list.querySelector('.tnt-menu-item')?.focus({ preventScroll: true });
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('.tnt-menu-trigger');
    if (trigger) {
      event.stopPropagation();
      const menu = trigger.closest('.tnt-menu');
      if (current?.menu === menu) close();
      else open(menu);
      return;
    }
    // Chọn một mục hoặc bấm ra ngoài: đóng menu (mục vẫn chạy onclick của nó).
    // Chọn mục thì focus về nút "⋯", để cửa sổ mục đó mở ra biết chỗ quay lại khi đóng.
    close({ restoreFocus: Boolean(event.target.closest('.tnt-menu-item')) });
  }, true);

  document.addEventListener('keydown', event => {
    if (!current) return;
    if (event.key === 'Escape') {
      event.stopImmediatePropagation(); // Esc chỉ đóng menu, không đóng cửa sổ bên dưới
      close({ restoreFocus: true });
    } else if (event.key === 'Tab') {
      close({ restoreFocus: true }); // Rồi trình duyệt đi tiếp từ nút "⋯"
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const items = [...current.list.querySelectorAll('.tnt-menu-item')];
      const index = items.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? index + 1 : index - 1;
      items[(next + items.length) % items.length]?.focus();
    }
  }, true);

  // Cuộn trang hoặc đổi cỡ cửa sổ thì vị trí cũ không còn đúng: đóng menu
  root.addEventListener('scroll', event => {
    if (current && !current.list.contains(event.target)) close();
  }, true);
  root.addEventListener('resize', () => close());
})(typeof window !== 'undefined' ? window : this);
