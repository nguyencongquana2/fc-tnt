/**
 * FC TNT - Assistant View Submodule (js/assistant/assistant-view.js)
 * Robot nổi ở góc phải, khung trò chuyện, danh sách lịch sử
 */

(function (root) {
  'use strict';

  // Robot Trợ lý: bản đầy đủ có hào quang cho nút nổi, bản cắt sát cho ảnh đại diện nhỏ
  const ROBOT = '/assets/images/assistant-robot.webp';
  const ROBOT_AVATAR = '/assets/images/assistant-avatar.webp';
  const TAB_LABELS = {
    weather: 'Mở trang Thời tiết', awards: 'Mở trang Vinh danh', matches: 'Mở trang Trận đấu', funds: 'Mở Sổ quỹ'
  };

  const icon = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    history: icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>'),
    add: icon('<path d="M12 5v14M5 12h14"/>'),
    expand: icon('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
    close: icon('<path d="M18 6 6 18M6 6l12 12"/>'),
    chevron: icon('<path d="m9 6 6 6-6 6"/>'),
    send: icon('<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>'),
    trash: icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    weather: icon('<path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.6 1.5A3.3 3.3 0 0 1 17.5 18z"/>'),
    stats: icon('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    wallet: icon('<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z"/><path d="M17 14.5h.01"/>'),
    receipt: icon('<path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3z"/><path d="M9 8h6M9 12h6"/>')
  };

  const escape = (value) => root.escapeHtml(value);
  const toHtml = (text) => escape(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
  const avatar = `<img class="assistant-avatar" src="${ROBOT_AVATAR}" alt="" width="34" height="32">`;
  const headerButton = (action, label, extra = '') =>
    `<button type="button" class="assistant-icon-btn" data-do="${action}" aria-label="${label}" title="${label}" ${extra}>${ICONS[action]}</button>`;

  root.TNTAssistantMixins = root.TNTAssistantMixins || {};

  root.TNTAssistantMixins.view = {
    buildPanel() {
      const host = document.createElement('div');
      host.className = 'assistant';
      host.innerHTML = `
        <button type="button" class="assistant-robot" aria-haspopup="dialog" aria-expanded="false" aria-controls="assistant-panel"
          aria-label="Mở Trợ lý FC TNT" title="Hỏi Trợ lý FC TNT">
          <img src="${ROBOT}" alt="" width="112" height="87">
        </button>
        <section class="assistant-panel" id="assistant-panel" role="dialog" aria-labelledby="assistant-title" hidden>
          <header class="assistant-header">
            <img src="${ROBOT_AVATAR}" alt="" width="40" height="38">
            <div class="assistant-heading">
              <h2 id="assistant-title">Trợ lý FC TNT</h2>
              <p class="assistant-status">Sẵn sàng hỗ trợ</p>
            </div>
            ${headerButton('history', 'Lịch sử trò chuyện', 'aria-pressed="false"')}
            ${headerButton('add', 'Cuộc trò chuyện mới')}
            ${headerButton('expand', 'Phóng to khung', 'aria-pressed="false"')}
            ${headerButton('close', 'Đóng')}
          </header>
          <div class="assistant-body" role="log" aria-live="polite" tabindex="0" aria-label="Nội dung trò chuyện"></div>
          <form class="assistant-form">
            <div class="assistant-input-row">
              <input type="text" class="assistant-input" maxlength="300" autocomplete="off" enterkeyhint="send"
                placeholder="Nhập câu hỏi của bạn..." aria-label="Câu hỏi của bạn">
              <button type="submit" class="assistant-send" aria-label="Gửi">${ICONS.send}</button>
            </div>
            <p class="assistant-note">Hội thoại chỉ lưu trên thiết bị này và tự xóa khi bạn đăng xuất</p>
          </form>
        </section>`;
      document.body.appendChild(host);

      const find = (selector) => host.querySelector(selector);
      this.el = {
        robot: find('.assistant-robot'), panel: find('.assistant-panel'), body: find('.assistant-body'),
        form: find('.assistant-form'), input: find('.assistant-input'), send: find('.assistant-send'),
        status: find('.assistant-status'), expand: find('[data-do="expand"]'), history: find('[data-do="history"]')
      };
    },

    topics() {
      const state = root.stateManager;
      const isManagerOnly = (state.isAdmin || state.isTreasurer) && !state.isPlayerLoggedIn();
      return [
        { icon: 'weather', label: 'Thời tiết tại sân', question: 'Tối nay đá được không?' },
        { icon: 'stats', label: 'Thống kê cầu thủ', question: 'Ai ghi nhiều bàn nhất?' },
        { icon: 'wallet', label: 'Số dư quỹ', question: isManagerOnly ? 'Quỹ đội còn bao nhiêu?' : 'Số dư của tôi' },
        { icon: 'receipt', label: 'Lịch sử trừ tiền', question: `Lịch sử trừ tiền của ${isManagerOnly ? 'cả đội' : 'tôi'}` }
      ];
    },

    greetingHtml() {
      const player = root.stateManager.isPlayerLoggedIn() ? root.stateManager.currentPlayer : null;
      const name = player ? ` ${escape(player.nickname?.trim() || player.name)}` : '';
      return `
        <div class="assistant-row">
          ${avatar}
          <div class="assistant-bubble">Xin chào${name}! <svg class="icon" aria-hidden="true"><use href="#i-hand-stop"/></svg><br>Tôi là trợ lý của FC TNT.<br>Tôi có thể giúp bạn:</div>
        </div>
        <div class="assistant-topics">
          ${this.topics().map(topic => `
            <button type="button" class="assistant-topic" data-ask="${escape(topic.question)}">
              ${ICONS[topic.icon]}<span>${topic.label}</span>${ICONS.chevron}
            </button>`).join('')}
        </div>`;
    },

    messageHtml(message, isLast) {
      if (message.from === 'user') {
        return `<div class="assistant-row is-user"><div class="assistant-bubble">${escape(message.text)}</div></div>`;
      }
      const askChip = (question, label = question, style = '') =>
        `<button type="button" class="assistant-chip ${style}" data-ask="${escape(question)}">${escape(label)}</button>`;
      const chips = [
        ...(message.login ? ['<button type="button" class="assistant-chip is-primary" data-do="login">Đăng nhập</button>'] : []),
        ...(message.retry ? [askChip(message.retry, 'Thử lại', 'is-primary')] : []),
        ...(TAB_LABELS[message.tab]
          ? [`<button type="button" class="assistant-chip is-primary" data-tab-open="${message.tab}">${TAB_LABELS[message.tab]}</button>`] : []),
        ...(isLast ? (message.suggestions || []).map(question => askChip(question)) : []) // Câu cũ thì gợi ý đã hết tác dụng
      ];
      return `
        <div class="assistant-row${message.retry ? ' is-error' : ''}">
          ${avatar}
          <div class="assistant-reply">
            <div class="assistant-bubble">${toHtml(message.text)}</div>
            ${message.model ? `<p class="assistant-model">Hiểu câu hỏi bằng mô hình ${escape(message.model)}</p>` : ''}
            ${chips.length > 0 ? `<div class="assistant-chips">${chips.join('')}</div>` : ''}
          </div>
        </div>`;
    },

    historyHtml() {
      if (this.chats.length === 0) {
        return '<p class="assistant-empty">Chưa có cuộc trò chuyện nào được lưu trên thiết bị này.</p>';
      }
      const two = (value) => String(value).padStart(2, '0');
      const timeOf = (ms) => {
        const at = new Date(ms);
        return `${two(at.getHours())}:${two(at.getMinutes())} ngày ${two(at.getDate())}/${two(at.getMonth() + 1)}`;
      };
      return `
        <h3 class="assistant-history-title">Lịch sử trò chuyện</h3>
        <ul class="assistant-history">
          ${this.chats.map(chat => `
            <li>
              <button type="button" class="assistant-history-open" data-chat="${escape(chat.id)}"
                ${chat === this.chat ? 'aria-current="true"' : ''}>
                <span>${escape(chat.title || 'Cuộc trò chuyện')}</span>
                <small>${timeOf(chat.updatedAt)} · ${chat.messages.length} tin nhắn</small>
              </button>
              <button type="button" class="assistant-icon-btn" data-chat-delete="${escape(chat.id)}"
                aria-label="Xóa cuộc trò chuyện: ${escape(chat.title)}" title="Xóa">${ICONS.trash}</button>
            </li>`).join('')}
        </ul>`;
    },

    renderAssistant() {
      const { body, send, status, history } = this.el;
      const isWaiting = this.waitingChat === this.chat;
      history.setAttribute('aria-pressed', String(this.isShowingHistory));
      send.disabled = Boolean(this.waitingChat);
      status.textContent = this.waitingChat ? 'Đang tìm câu trả lời...' : 'Sẵn sàng hỗ trợ';
      status.classList.toggle('is-busy', Boolean(this.waitingChat));

      if (this.isShowingHistory) {
        body.innerHTML = this.historyHtml();
        body.scrollTop = 0;
        return;
      }
      const { messages } = this.chat;
      body.innerHTML = this.greetingHtml()
        + messages.map((message, i) => this.messageHtml(message, !isWaiting && i === messages.length - 1)).join('')
        + (isWaiting ? `
          <div class="assistant-row">
            ${avatar}
            <div class="assistant-bubble assistant-typing" aria-label="Đang trả lời"><i></i><i></i><i></i></div>
          </div>` : '');
      // Câu trả lời dài cần được đọc từ đầu nên đưa câu hỏi cuối lên đầu khung, không cuộn xuống đáy
      const lastQuestion = [...body.querySelectorAll('.is-user')].at(-1);
      body.scrollTop = lastQuestion ? lastQuestion.offsetTop - 12 : 0;
    }
  };
})(typeof window !== 'undefined' ? window : this);
