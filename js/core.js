/**
 * FC TNT - Core Application Registry, Event Bus & Shared Utilities (js/core.js)
 * Cung cấp Service Locator (window.TNT), Event Hub (TNT.bus), Tiện ích dùng chung (TNT.utils) và Hệ thống UI Toast (TNT.ui)
 * Giải quyết triệt để vấn đề Tight Coupling và ô nhiễm biến toàn cục
 */

(function (root) {
  'use strict';

  const TNT = {
    version: '5.0',
    modules: {},

    /**
     * Đăng ký một module dịch vụ vào Application Container
     * @param {string} name - Tên định danh module (vd: 'state', 'players', 'matches', 'funds')
     * @param {object} instance - Thể hiện của module
     * @returns {object} Thể hiện đã đăng ký
     */
    register(name, instance) {
      if (!name) return instance;
      this.modules[name] = instance;
      this[name] = instance; // Truy cập nhanh: TNT.state, TNT.matches, TNT.funds...
      return instance;
    },

    /**
     * Lấy module đã đăng ký với kiểm tra an toàn
     * @param {string} name 
     * @returns {object|null}
     */
    get(name) {
      return this.modules[name] || null;
    },

    /**
     * Event Bus nội bộ giúp các module giao tiếp lỏng (Loose Coupling)
     * Tránh việc module A gọi cứng trực tiếp các hàm của module B
     */
    events: {
      _listeners: {},

      /**
       * Đăng ký lắng nghe sự kiện
       * @param {string} event - Tên sự kiện (vd: 'state:updated', 'funds:updated', 'toast:show')
       * @param {Function} handler - Hàm xử lý
       */
      on(event, handler) {
        if (!event || typeof handler !== 'function') return;
        (this._listeners[event] = this._listeners[event] || []).push(handler);
      },

      /**
       * Hủy đăng ký lắng nghe
       */
      off(event, handler) {
        if (!this._listeners[event]) return;
        this._listeners[event] = this._listeners[event].filter(h => h !== handler);
      },

      /**
       * Phát sự kiện tới tất cả các subscriber
       */
      emit(event, payload) {
        if (!this._listeners[event]) return;
        this._listeners[event].forEach(handler => {
          try {
            handler(payload);
          } catch (err) {
            console.error(`[TNT Event: ${event}] Lỗi xử lý callback:`, err);
          }
        });
      }
    },

    /**
     * Tiện ích dùng chung chuẩn hóa toàn hệ thống (Single Source of Truth)
     */
    utils: {
      /**
       * Escape HTML an toàn chống Cross-Site Scripting (XSS)
       */
      escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      },

      /**
       * Format tiền tệ Việt Nam Đồng (VND) thống nhất
       * @param {number|string} amount 
       * @returns {string} vd: "100.000đ"
       */
      formatMoney(amount) {
        const num = Number(amount) || 0;
        return num.toLocaleString('vi-VN') + 'đ';
      },

      /**
       * Trạng thái ví quỹ của một thành viên, dùng chung cho Sổ quỹ, bộ lọc, hồ sơ và báo cáo
       * @param {number} balance - Số dư (đồng)
       * @returns {{ key: 'good'|'low'|'empty'|'debt', label: string, badgeClass: string, tone: string }}
       */
      fundStatus(balance) {
        const bal = Number(balance) || 0;
        if (bal < 0) return { key: 'debt', label: 'Đang nợ quỹ', badgeClass: 'badge-red', tone: 'tone-red' };
        if (bal === 0) return { key: 'empty', label: 'Hết quỹ', badgeClass: 'badge-silver', tone: 'tone-silver' };
        if (bal <= TNT.utils.FUND_LOW_LIMIT) return { key: 'low', label: 'Sắp hết', badgeClass: 'badge-yellow', tone: 'tone-yellow' };
        return { key: 'good', label: 'Dồi dào', badgeClass: 'badge-green', tone: 'tone-green' };
      },

      /** Số dư từ 1đ tới mức này là "Sắp hết" */
      FUND_LOW_LIMIT: 50000,

      /**
       * Ngày dạng "YYYY-MM-DD" (cách lưu trận đấu, khoảnh khắc) → "DD/MM/YYYY"; sai dạng thì giữ nguyên
       * @param {string} date
       * @returns {string} vd: "23/12/2026"
       */
      formatDay(date) {
        const match = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : String(date || '');
      },

      /**
       * Format ngày giờ chuẩn Việt Nam
       * @param {Date|string|number} date 
       * @param {object} options 
       * @returns {string} vd: "10/10/2026, 14:30"
       */
      formatDate(date, options = {}) {
        if (!date) return '';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        const defaultOpts = {
          day: '2-digit', month: '2-digit', year: 'numeric',
          hour: '2-digit', minute: '2-digit'
        };
        return d.toLocaleString('vi-VN', { ...defaultOpts, ...options });
      },

      /**
       * Sao chép nội dung vào Clipboard an toàn kèm thông báo Toast
       * @param {string} text 
       * @param {string} successMsg 
       */
      copyToClipboard(text, successMsg = '📋 Đã sao chép vào bộ nhớ tạm!') {
        if (!text) return Promise.reject(new Error('Nội dung sao chép trống!'));
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          return navigator.clipboard.writeText(text).then(() => {
            TNT.ui.showToast(successMsg, 'success');
            return true;
          }).catch(err => {
            console.warn('[TNT.utils] Lỗi clipboard API:', err.message);
            TNT.ui.showToast('Không thể tự động sao chép. Vui lòng copy thủ công!', 'error');
            throw err;
          });
        }
        return Promise.reject(new Error('Clipboard API không được hỗ trợ trên trình duyệt này'));
      }
    },

    /**
     * Hệ thống Giao diện & Toast Notifications tập trung
     */
    ui: {
      /**
       * Hiển thị thông báo Toast nổi góc màn hình
       * @param {string} msg - Nội dung thông báo
       * @param {string} type - 'success' | 'error' | 'info' | 'warning'
       */
      showToast(msg, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) {
          console.log(`[Toast ${type}]: ${msg}`);
          return;
        }

        const toast = document.createElement('div');
        toast.className = 'toast';
        // Icon theo loại thông báo đã nói lên trạng thái, nên bỏ emoji ở đầu câu
        const cleanMsg = TNT.utils.escapeHtml(String(msg).replace(/^(?:\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*\s*)+/u, ''));

        if (type === 'error') {
          toast.style.borderColor = '#ef4444';
          toast.innerHTML = `<svg class="icon tone-red" aria-hidden="true"><use href="#i-alert-triangle"/></svg> <span>${cleanMsg}</span>`;
        } else if (type === 'info') {
          toast.style.borderColor = '#06b6d4';
          toast.innerHTML = `<svg class="icon tone-blue" aria-hidden="true"><use href="#i-info-circle"/></svg> <span>${cleanMsg}</span>`;
        } else if (type === 'warning') {
          toast.style.borderColor = '#f59e0b';
          toast.innerHTML = `<svg class="icon tone-yellow" aria-hidden="true"><use href="#i-bell"/></svg> <span>${cleanMsg}</span>`;
        } else {
          toast.innerHTML = `<svg class="icon tone-green" aria-hidden="true"><use href="#i-circle-check"/></svg> <span>${cleanMsg}</span>`;
        }

        container.appendChild(toast);

        setTimeout(() => {
          toast.style.opacity = '0';
          toast.style.transform = 'translateX(100%)';
          toast.style.transition = 'all 0.3s ease';
          setTimeout(() => toast.remove(), 300);
        }, 3200);
      },

      /**
       * Hộp thoại hỏi lại của web (thay window.confirm): cùng giao diện với trang, đọc được trên điện thoại.
       * Esc hoặc bấm ra ngoài = Hủy; Enter = Đồng ý. Đóng xong trả focus về chỗ cũ.
       * @param {string} message - Nội dung, xuống dòng bằng \n
       * @param {{ title?: string, okText?: string, cancelText?: string, danger?: boolean }} options
       * @returns {Promise<boolean>} true nếu người dùng đồng ý
       */
      confirm(message, options = {}) {
        return TNT.ui._dialog(message, { title: 'Xác nhận', okText: 'Đồng ý', cancelText: 'Hủy', ...options });
      },

      /**
       * Thông báo cần người dùng đọc rồi bấm Đã hiểu (thay window.alert)
       * @param {string} message
       * @param {{ title?: string, okText?: string }} options
       * @returns {Promise<void>}
       */
      async alert(message, options = {}) {
        await TNT.ui._dialog(message, { title: 'Thông báo', okText: 'Đã hiểu', ...options, cancelText: '' });
      },

      _dialog(message, { title, okText, cancelText, danger = false }) {
        return new Promise(resolve => {
          const previousFocus = document.activeElement;
          const overlay = document.createElement('div');
          overlay.className = 'tnt-dialog-overlay';
          const titleId = `tnt-dialog-title-${Date.now()}`;
          overlay.innerHTML = `
            <div class="tnt-dialog" role="${cancelText ? 'alertdialog' : 'dialog'}" aria-modal="true" aria-labelledby="${titleId}">
              <h3 class="tnt-dialog-title" id="${titleId}"></h3>
              <p class="tnt-dialog-message"></p>
              <div class="tnt-dialog-actions">
                ${cancelText ? '<button type="button" class="btn btn-secondary" data-answer="no"></button>' : ''}
                <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-answer="yes"></button>
              </div>
            </div>`;
          // Gán bằng textContent: nội dung có thể chứa tên cầu thủ, ghi chú do người dùng nhập
          overlay.querySelector('.tnt-dialog-title').textContent = title;
          overlay.querySelector('.tnt-dialog-message').textContent = String(message ?? '');
          overlay.querySelector('[data-answer="yes"]').textContent = okText;
          if (cancelText) overlay.querySelector('[data-answer="no"]').textContent = cancelText;

          const close = answer => {
            document.removeEventListener('keydown', onKey, true);
            overlay.remove();
            if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus({ preventScroll: true });
            resolve(answer);
          };
          const onKey = event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopImmediatePropagation();
              close(false);
            } else if (event.key === 'Tab') {
              // Giữ focus trong hộp thoại
              const buttons = [...overlay.querySelectorAll('button')];
              const index = buttons.indexOf(document.activeElement);
              const next = event.shiftKey ? index - 1 : index + 1;
              event.preventDefault();
              buttons[(next + buttons.length) % buttons.length].focus();
            }
          };
          overlay.addEventListener('click', event => {
            const button = event.target.closest('[data-answer]');
            if (button) close(button.dataset.answer === 'yes');
            else if (event.target === overlay) close(false);
          });
          document.addEventListener('keydown', onKey, true);
          // Trình duyệt chỉ vẽ phần tử đang toàn màn hình (sa bàn), nên hộp thoại phải nằm bên trong nó
          (document.fullscreenElement || document.body).appendChild(overlay);
          // Hỏi lại thao tác nguy hiểm thì để focus ở nút Hủy, tránh lỡ Enter là xóa
          overlay.querySelector(danger && cancelText ? '[data-answer="no"]' : '[data-answer="yes"]').focus();
        });
      },

      /**
       * Chạy một thao tác ghi: chỉ báo thành công khi máy chủ đã xác nhận, hiện lý do nếu thất bại
       * @param {Function} action - Hàm async, ném lỗi khi thất bại
       * @param {string} successMessage
       * @param {string} type - Kiểu toast khi thành công
       * @returns {Promise<boolean>} true nếu thành công
       */
      async attempt(action, successMessage = '', type = 'success') {
        try {
          await action();
        } catch (err) {
          console.warn('[TNT.ui] Thao tác thất bại:', err);
          TNT.ui.showToast(err.message || 'Có lỗi xảy ra, vui lòng thử lại!', 'error');
          return false;
        }
        if (successMessage) TNT.ui.showToast(successMessage, type);
        return true;
      }
    }
  };

  // Alias chuẩn Event Bus theo quy chuẩn coding-standards.md (TNT.bus.emit / TNT.bus.on)
  TNT.bus = TNT.events;

  // Lắng nghe sự kiện phát sinh Toast từ Event Bus
  TNT.bus.on('toast:show', (payload) => {
    if (typeof payload === 'string') TNT.ui.showToast(payload);
    else if (payload && payload.msg) TNT.ui.showToast(payload.msg, payload.type || 'success');
  });
  TNT.bus.on('toast:error', (msg) => TNT.ui.showToast(msg, 'error'));
  TNT.bus.on('toast:success', (msg) => TNT.ui.showToast(msg, 'success'));
  TNT.bus.on('toast:info', (msg) => TNT.ui.showToast(msg, 'info'));

  // Đăng ký các alias tương thích ngược 100% cho mã nguồn cũ
  root.TNT = TNT;
  root.escapeHtml = TNT.utils.escapeHtml;
  root.formatMoney = TNT.utils.formatMoney;
  root.formatDay = TNT.utils.formatDay;
  root.fundStatus = TNT.utils.fundStatus;
  root.showToast = TNT.ui.showToast;

})(typeof self !== 'undefined' ? self : this);
