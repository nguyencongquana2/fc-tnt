/**
 * FC TNT - Điểm vào của giao diện (js/main.js)
 * Danh sách DUY NHẤT các module chạy trên trình duyệt. Thứ tự có ý nghĩa: lõi -> lớp dữ liệu -> từng tính năng -> app,
 * trong mỗi tính năng thì các mixin đứng trước file ghép chúng lại.
 * Vite đọc file này để build (npm run build); khi chưa build, trình duyệt nạp trực tiếp dưới dạng ES module.
 */

// Dữ liệu và quy tắc dùng chung với máy chủ
import '../utils/guestJersey.js';
import '../utils/playerAliases.js';
import '../utils/matchRating.js';
import '../utils/forecast.js';
import '../utils/playerStats.js';
import '../utils/validators.js';
import '../utils/tacticsPieces.js';
import '../utils/privateFields.js';
import '../utils/birthday.js';

// Lõi và lớp dữ liệu
import './core.js';
import './api.js';
import './pager.js';
import './menu.js';
import './theme.js';
import './state/state-sync.js';
import './state/state-auth.js';
import './state/state-players.js';
import './state/state-matches.js';
import './state/state-social.js';
import './state.js';

// Cầu thủ
import './players/players-form.js';
import './players/players-provision.js';
import './players/players-profile.js';
import './players/players-list.js';
import './players.js';

// Trận đấu
import './matches/matches-list.js';
import './matches/matches-detail.js';
import './matches/matches-form.js';
import './matches/matches-guest.js';
import './matches/matches-pitch-dnd.js';
import './matches/matches-pitch-edit.js';
import './matches/matches-pitch.js';
import './matches/matches-ai-review.js';
import './matches/matches-ai.js';
import './matches/matches-live.js';
import './matches/matches-live-save.js';
import './matches/matches-live-report.js';
import './matches/matches-live-timer.js';
import './matches/matches-live-events.js';
import './matches/matches-live-voice.js';
import './matches.js';

// Tiền sân
import './finance/finance-modal.js';
import './finance/finance-checklist.js';
import './finance/finance-sync.js';
import './finance.js';

// Quỹ đội
import './funds/funds-topup.js';
import './funds/funds-history.js';
import './funds/funds-adjust.js';
import './funds/funds-core.js';
import './finance-funds.js';

// Vinh danh
import './awards.js';

// Poster
import './poster/poster-draw.js';
import './poster/poster-elements.js';
import './poster/poster-export.js';
import './poster/poster-core.js';
import './poster.js';

// Khoảnh khắc
import './moments/moments-feed.js';
import './moments/moments-comments.js';
import './moments/moments-lightbox.js';
import './moments/moments-upload.js';
import './moments/moments-modal.js';
import './moments/moments-sidebar.js';
import './moments.js';

// Sa bàn
import './tactics/tactics-screen.js';
import './tactics/tactics-canvas.js';
import './tactics/tactics-pieces.js';
import './tactics/tactics-playbook.js';
import './tactics/tactics-realtime.js';
import './tactics.js';

// Thời tiết
import './weather/weather-core.js';
import './weather/weather-radar.js';
import './weather.js';

// Trợ lý FC TNT (chatbot nổi)
import './assistant/assistant-store.js';
import './assistant/assistant-view.js';
import './assistant.js';

// Hiệu ứng
import './landing.js';
import './effects.js';

// Khởi động ứng dụng
import './a11y.js';
import './navigation.js';
import './visits.js';
import './app/app-auth.js';
import './app/app-profile.js';
import './app.js';
import './mobile-nav.js';
