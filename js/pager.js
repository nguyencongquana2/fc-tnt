/**
 * FC TNT - Phân trang dùng chung (js/pager.js)
 * Giữ số trang của từng danh sách nên vẽ lại do realtime không nhảy về trang đầu.
 * Cách dùng:
 *   const view = TNT.pager.slice('matches', matches, { size: 6 });
 *   container.innerHTML = view.items.map(...).join('');
 *   TNT.pager.show(container, view, { noun: 'trận', onChange: () => this.renderMatches() });
 */

(function (root) {
  'use strict';

  const state = new Map(); // tên danh sách -> { page, filter }

  /** Các số trang hiện ra: trang đầu, trang cuối, quanh trang đang xem; null là dấu "…". */
  function pageNumbers(page, pageCount) {
    const shown = [...new Set([1, page - 1, page, page + 1, pageCount])].filter(n => n >= 1 && n <= pageCount).sort((a, b) => a - b);
    return shown.flatMap((n, i) => {
      const gap = i === 0 ? 0 : n - shown[i - 1];
      if (gap === 2) return [n - 1, n];
      return gap > 2 ? [null, n] : [n];
    });
  }

  root.TNT.pager = {
    /** Trang đang xem. Đổi bộ lọc, từ khóa hay cách sắp xếp thì về trang 1. */
    current(key, filter = '') {
      const saved = state.get(key);
      return saved && saved.filter === filter ? saved.page : 1;
    },

    reset(key) {
      state.delete(key);
    },

    /** Vị trí trang trong tổng số `total` mục; danh sách ngắn lại thì lùi về trang cuối còn dữ liệu. */
    view(key, total, { size, filter = '' }) {
      const pageCount = Math.max(1, Math.ceil(total / size));
      const page = Math.min(this.current(key, filter), pageCount);
      state.set(key, { page, filter });
      return { key, filter, page, pageCount, total, offset: (page - 1) * size, to: Math.min(page * size, total) };
    },

    slice(key, items, options) {
      const view = this.view(key, items.length, options);
      return { ...view, items: items.slice(view.offset, view.to) };
    },

    /** Vẽ thanh phân trang ngay sau `anchor`; chỉ có một trang thì ẩn. */
    show(anchor, view, { noun = 'mục', onChange }) {
      const { key, filter, page, pageCount, total, offset, to } = view;
      let nav = anchor.nextElementSibling;
      if (nav?.dataset.pager !== key) {
        nav = document.createElement('nav');
        nav.className = 'pager';
        nav.dataset.pager = key;
        nav.setAttribute('aria-label', `Phân trang danh sách ${noun}`);
        anchor.after(nav);
        anchor.classList.add('pager-anchor');
      }
      const hadFocus = nav.contains(document.activeElement);
      nav.hidden = pageCount <= 1;
      nav.replaceChildren();
      if (nav.hidden) return;

      const button = (label, target, title) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pager-btn';
        el.textContent = label;
        el.setAttribute('aria-label', title);
        el.disabled = target < 1 || target > pageCount;
        if (target === page) {
          el.classList.add('active');
          el.setAttribute('aria-current', 'page');
        }
        el.addEventListener('click', async () => {
          if (target === page) return;
          state.set(key, { page: target, filter });
          await onChange();
          if (anchor.getBoundingClientRect().top < 0) anchor.scrollIntoView({ block: 'start' });
        });
        return el;
      };

      const pages = document.createElement('div');
      pages.className = 'pager-pages';
      pages.append(
        button('‹', page - 1, 'Trang trước'),
        ...pageNumbers(page, pageCount).map(n => {
          if (n !== null) return button(String(n), n, `Trang ${n}`);
          const dots = document.createElement('span');
          dots.className = 'pager-dots';
          dots.textContent = '…';
          return dots;
        }),
        button('›', page + 1, 'Trang sau')
      );
      const info = document.createElement('span');
      info.className = 'pager-info';
      info.textContent = `${offset + 1}–${to} / ${total} ${noun}`;
      nav.append(pages, info);
      if (hadFocus) nav.querySelector('.active').focus({ preventScroll: true });
    }
  };
})(typeof window !== 'undefined' ? window : this);
