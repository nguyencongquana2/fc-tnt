/**
 * FC TNT - Assistant Module (js/assistant.js - Facade Pattern)
 * Trợ lý trò chuyện nổi ở mọi trang: thời tiết tại sân, thống kê cầu thủ, trận đấu, số dư và lịch sử quỹ.
 * - js/assistant/assistant-store.js: lịch sử trò chuyện trên thiết bị, tự xóa khi đăng xuất
 * - js/assistant/assistant-view.js: robot, khung trò chuyện, danh sách lịch sử
 * Câu trả lời do máy chủ soạn từ số liệu thật theo quyền của người hỏi (src/modules/assistant).
 */

(function (root) {
  'use strict';

  const isPhone = () => root.matchMedia('(max-width: 640px)').matches;

  const CONTROLS = 'button, a[href], input, select, textarea, summary, [role="button"]';
  // Hàng hoặc ô rộng hơn mức này thì robot chỉ đè một góc, phần còn lại vẫn bấm được
  const WIDE_CONTROL = 240;
  const SETTLE_MS = 150;

  const assistantModule = {
    ...root.TNTAssistantMixins.store,
    ...root.TNTAssistantMixins.view,

    isShowingHistory: false,
    waitingChat: null, // Cuộc trò chuyện đang chờ câu trả lời

    init() {
      this.loadChats();
      this.buildPanel();
      this.bindEvents();
      this.keepOffControls();
      root.stateManager.subscribe((_data, types) => {
        if (!types.includes('auth')) return;
        if (this.syncSessions()) {
          this.waitingChat = null;
          this.isShowingHistory = false;
        }
        if (this.isOpen()) this.renderAssistant();
      });
    },

    bindEvents() {
      const { robot, panel, form, input } = this.el;
      robot.addEventListener('click', () => this.open());
      panel.addEventListener('click', event => this.onPanelClick(event));
      form.addEventListener('submit', event => {
        event.preventDefault();
        const question = input.value.trim();
        if (this.waitingChat || !question) return;
        input.value = '';
        this.ask(question);
      });
      document.addEventListener('keydown', event => {
        // Hộp thoại khác đang mở phía trên thì phím Esc là của hộp thoại đó
        if (event.key === 'Escape' && this.isOpen() && !document.querySelector('.modal-overlay.active')) this.close();
      });
    },

    /** Dưới chỗ đứng của robot có nút nào không. Tính từ vị trí gốc, kể cả khi robot đang nép. */
    isRobotOverControl() {
      const { robot } = this.el;
      const { right, bottom } = getComputedStyle(robot);
      const { offsetWidth: width, offsetHeight: height } = robot;
      const left = document.documentElement.clientWidth - parseFloat(right) - width;
      const top = root.innerHeight - parseFloat(bottom) - height;
      const steps = [0.02, 0.26, 0.5, 0.74, 0.98]; // Dày hơn cạnh của nút nhỏ nhất
      return steps.some(x => steps.some(y => document.elementsFromPoint(left + x * width, top + y * height).some(element => {
        const control = element.closest(CONTROLS);
        return control && !control.closest('.assistant') && control.getBoundingClientRect().width < WIDE_CONTROL;
      })));
    },

    /** Robot nép vào mép phải khi sắp che một nút (css/assistant.css), hết che thì đứng lại như cũ. */
    keepOffControls() {
      let timer = 0;
      const check = () => {
        timer = 0;
        if (!this.isOpen()) this.el.robot.classList.toggle('is-tucked', this.isRobotOverControl());
      };
      // Đang cuộn thì chờ dừng hẳn, để robot không ra vào liên tục
      const checkWhenStill = () => {
        clearTimeout(timer);
        timer = setTimeout(check, SETTLE_MS);
      };
      root.addEventListener('scroll', checkWhenStill, { passive: true });
      root.addEventListener('resize', checkWhenStill);
      // Chuyển tab, vẽ lại danh sách
      new MutationObserver(() => { timer = timer || setTimeout(check, SETTLE_MS); })
        .observe(document.querySelector('.main-wrapper'), { subtree: true, childList: true, attributeFilter: ['class', 'style'] });
      checkWhenStill();
    },

    onPanelClick(event) {
      const button = event.target.closest('button');
      if (!button) return;
      const { ask, tabOpen, chat, chatDelete } = button.dataset;
      if (ask) this.ask(ask);
      else if (tabOpen) this.openTab(tabOpen);
      else if (chat) this.openChat(chat);
      else if (chatDelete) {
        this.deleteChat(chatDelete);
        this.renderAssistant();
      } else if (button.dataset.do) this.actions[button.dataset.do].call(this);
    },

    // Các nút data-do trong khung
    actions: {
      history() {
        this.isShowingHistory = !this.isShowingHistory;
        this.renderAssistant();
      },
      add() {
        this.chat = this.createChat();
        this.isShowingHistory = false;
        this.renderAssistant();
        this.focusInput();
      },
      expand() {
        const isExpanded = this.el.panel.classList.toggle('is-expanded');
        const label = isExpanded ? 'Thu nhỏ khung' : 'Phóng to khung';
        this.el.expand.setAttribute('aria-pressed', String(isExpanded));
        this.el.expand.setAttribute('aria-label', label);
        this.el.expand.title = label;
      },
      close() {
        this.close();
      },
      login() {
        root.appModule.openPlayerLoginModal();
      }
    },

    isOpen() {
      return !this.el.panel.hidden;
    },

    /** Khung chat không được che thanh menu: ghi lại mép dưới của thanh menu cho CSS (css/assistant.css). */
    fitBelowNavbar() {
      const bottom = document.querySelector('.navbar')?.getBoundingClientRect().bottom ?? 0;
      this.el.panel.style.setProperty('--navbar-bottom', `${Math.max(0, Math.round(bottom))}px`);
    },

    open() {
      this.fitBelowNavbar();
      if (!this._fitBound) {
        this._fitBound = true;
        root.addEventListener('resize', () => { if (this.isOpen()) this.fitBelowNavbar(); });
      }
      this.el.panel.hidden = false;
      this.el.robot.hidden = true;
      this.el.robot.setAttribute('aria-expanded', 'true');
      this.renderAssistant();
      this.focusInput();
    },

    close() {
      this.el.panel.hidden = true;
      this.el.robot.hidden = false;
      this.el.robot.setAttribute('aria-expanded', 'false');
      this.el.robot.focus({ preventScroll: true });
      this.el.robot.classList.toggle('is-tucked', this.isRobotOverControl());
    },

    /** Trên điện thoại, đặt con trỏ vào ô nhập sẽ bật bàn phím che mất nội dung nên chỉ làm khi dùng chuột. */
    focusInput() {
      if (root.matchMedia('(hover: hover) and (pointer: fine)').matches) this.el.input.focus({ preventScroll: true });
    },

    openTab(tab) {
      root.appModule.switchTab(tab);
      if (isPhone()) this.close(); // Khung chat che hết trang vừa mở
    },

    openChat(id) {
      this.chat = this.chats.find(c => c.id === id) || this.createChat();
      this.isShowingHistory = false;
      this.renderAssistant();
    },

    async ask(question) {
      if (this.waitingChat) return;
      const chat = this.chat;
      const previous = chat.messages.findLast(m => m.call)?.call;
      this.waitingChat = chat;
      this.isShowingHistory = false;
      this.addMessage(chat, { from: 'user', text: question });
      this.renderAssistant();

      const result = await root.TNT.api.post('/assistant/chat', { question, previous });
      if (this.waitingChat === chat) this.waitingChat = null;
      // Đã đăng xuất hoặc xóa cuộc trò chuyện trong lúc chờ thì bỏ câu trả lời, không ghi lại số dư vào máy
      if (this.chats.includes(chat)) {
        this.addMessage(chat, result.ok
          ? { from: 'bot', ...result.data.answer, call: result.data.call, model: result.data.model }
          : { from: 'bot', text: result.error, retry: question });
      }
      if (this.isOpen() && !this.isShowingHistory) this.renderAssistant();
    }
  };

  if (root.TNT && typeof root.TNT.register === 'function') root.TNT.register('assistant', assistantModule);
  root.assistantModule = assistantModule;
})(typeof window !== 'undefined' ? window : this);
