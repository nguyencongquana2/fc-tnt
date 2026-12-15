/**
 * FC TNT - Assistant Store Submodule (js/assistant/assistant-store.js)
 * Các cuộc trò chuyện với Trợ lý, chỉ lưu trên thiết bị này.
 * Câu trả lời có thể chứa số dư quỹ nên toàn bộ bị xóa ngay khi một phiên đăng nhập đã dùng để hỏi không còn nữa.
 */

(function (root) {
  'use strict';

  const STORAGE_KEY = 'fctnt_assistant_chats_v1';
  const MAX_CHATS = 10;
  const MAX_MESSAGES = 60;

  /** Các phiên đang đăng nhập trên máy này. */
  function currentSessions() {
    const state = root.stateManager;
    return [
      ...(state.isPlayerLoggedIn() ? [`player:${state.currentPlayer.id}`] : []),
      ...(state.isAdmin ? ['admin'] : []),
      ...(state.isTreasurer ? ['treasurer'] : []),
      ...(state.isFundViewer ? ['viewer'] : [])
    ];
  }

  root.TNTAssistantMixins = root.TNTAssistantMixins || {};

  root.TNTAssistantMixins.store = {
    chats: [],
    sessions: [],
    chat: null, // Cuộc trò chuyện đang mở

    loadChats() {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        this.chats = Array.isArray(saved?.chats) ? saved.chats.filter(c => Array.isArray(c?.messages)) : [];
        this.sessions = Array.isArray(saved?.sessions) ? saved.sessions : [];
      } catch (err) {
        console.warn('[Assistant] Lịch sử trò chuyện bị hỏng, bắt đầu lại:', err.message);
        this.chats = [];
      }
      this.syncSessions();
      this.chat = this.chats[0] || this.createChat();
    },

    /** Gọi khi đăng nhập/đăng xuất. Trả về true nếu lịch sử vừa bị xóa. */
    syncSessions() {
      const now = currentSessions();
      const isGone = this.sessions.some(session => !now.includes(session));
      const changed = isGone || now.length !== this.sessions.length;
      this.sessions = now;
      if (isGone) {
        this.chats = [];
        this.chat = this.createChat();
      }
      if (changed) this.saveChats();
      return isGone;
    },

    saveChats() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessions: this.sessions, chats: this.chats }));
      } catch (err) {
        console.warn('[Assistant] Không lưu được lịch sử trò chuyện:', err.message);
        localStorage.removeItem(STORAGE_KEY); // Không để lại bản cũ của người khác
      }
    },

    createChat() {
      return { id: `chat_${Date.now()}`, title: '', updatedAt: Date.now(), messages: [] };
    },

    addMessage(chat, message) {
      chat.messages.push(message);
      if (chat.messages.length > MAX_MESSAGES) chat.messages.splice(0, chat.messages.length - MAX_MESSAGES);
      if (!chat.title && message.from === 'user') chat.title = message.text.slice(0, 80);
      chat.updatedAt = Date.now();
      // Cuộc trò chuyện chỉ vào lịch sử khi đã có tin nhắn; cuộc mới nhất đứng đầu
      this.chats = [chat, ...this.chats.filter(c => c !== chat)].slice(0, MAX_CHATS);
      this.saveChats();
    },

    deleteChat(id) {
      this.chats = this.chats.filter(c => c.id !== id);
      if (this.chat.id === id) this.chat = this.createChat();
      this.saveChats();
    }
  };
})(typeof window !== 'undefined' ? window : this);
