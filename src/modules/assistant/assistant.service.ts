/** Trợ lý FC TNT: hiểu câu hỏi → kiểm tra quyền → lấy số liệu thật → viết câu trả lời. */

import { isDatabaseConnected } from '../../db/connection.ts';
import { HttpError } from '../../shared/errors.ts';
import { isLlmConfigured } from '../../shared/llm.ts';
import { canReadFunds } from '../auth/auth.middleware.ts';
import type { Viewer } from '../auth/auth.middleware.ts';
import { listMatches } from '../matches/match.service.ts';
import { areFundBalancesPublic } from '../players/player.presenter.ts';
import { listPlayers } from '../players/player.service.ts';
import { ME } from './assistant.types.ts';
import type { Answer, ToolCall } from './assistant.types.ts';
import { answerBalance, answerHistory } from './fund-answers.ts';
import { planWithLlm, sanitizeCall } from './llm-planner.ts';
import { displayName } from './mentions.ts';
import { answerLeaderboard, answerMatches, answerPlayerStats } from './stats-answers.ts';
import { isWorldFootball, understand } from './understand.ts';
import type { KnownNames } from './understand.ts';
import { has, parseQuestion } from './vietnamese.ts';
import { answerWeather } from './weather-answers.ts';

const EXAMPLES = ['Tối nay đá được không?', 'Ai ghi nhiều bàn nhất?', 'Số dư của tôi', 'Lịch sử trừ tiền của tôi'];

const HELP: Answer = {
  text: 'Chào bạn 👋 Mình là trợ lý của FC TNT. Mình trả lời được về:\n'
    + '• 🌤️ **Thời tiết tại sân**: "Thứ 5 slot 22h15 đá được không?"\n'
    + '• ⚽ **Thống kê cầu thủ**: "Quân ghi mấy bàn?", "Ai kiến tạo nhiều nhất tháng này?"\n'
    + '• 📊 **Kết quả trận đấu**: "Trận gần nhất thế nào?"\n'
    + '• 💰 **Quỹ đội** (cần đăng nhập): "Số dư của tôi", "Tháng trước tôi bị trừ bao nhiêu?"\n'
    + '🔒 Mình chỉ đọc số liệu thật của đội, không sửa hay xóa được gì, không tự đoán số và không bàn chuyện ngoài đội.',
  suggestions: EXAMPLES
};

export interface AssistantReply {
  answer: Answer;
  /** Câu hỏi đã được hiểu thế nào; client gửi lại ở câu sau để hỏi nối tiếp được. */
  call: ToolCall | null;
  /** Tên mô hình nếu phải nhờ mô hình ngôn ngữ, null nếu bộ luật tự hiểu. */
  model: string | null;
}

interface Asking {
  question: string;
  previous: unknown;
  viewer: Viewer;
  /** Còn lượt gọi mô hình ngôn ngữ không; chỉ trừ lượt khi thật sự cần gọi. */
  takeLlmTurn: () => boolean;
}

export async function ask({ question, previous, viewer, takeLlmTurn }: Asking): Promise<AssistantReply> {
  // Chỉ cần tên và số áo nên luôn đọc bản công khai, kể cả khi người hỏi là thành viên.
  const [players, matches] = await Promise.all([listPlayers(false), listMatches()]);
  const known: KnownNames = { players, opponents: [...new Set(matches.map(m => m.opponent).filter(Boolean))] };
  const context = sanitizeCall(previous, known);

  const understood = understand(question, known, context);
  let { call } = understood;
  let model: string | null = null;
  if (call && !call.players && understood.ambiguous.length > 0) {
    const names = understood.ambiguous.map(p => `${displayName(p)} (số ${p.number})`);
    return {
      answer: { text: `Đội có ${names.length} người tên như vậy. Bạn hỏi ai?`, suggestions: names.slice(0, 4) },
      call, model
    };
  }
  if (!call && has(parseQuestion(question), 'cảm ơn', 'cám ơn', 'thanks', 'thank you', 'tks')) {
    return { answer: { text: 'Không có gì! Chúc anh em đá hay ⚽' }, call: context, model };
  }
  if (!call && isWorldFootball(question)) {
    return { answer: { text: 'Mình chỉ theo dõi số liệu của FC TNT thôi, chuyện bóng đá thế giới thì chịu nha ⚽', suggestions: EXAMPLES }, call: null, model };
  }
  // Bộ luật không hiểu, hoặc chỉ đoán từ một dấu hiệu yếu: hỏi mô hình. Mô hình lỗi thì vẫn còn kết quả của bộ luật.
  if ((!call || !understood.sure) && isLlmConfigured() && takeLlmTurn()) {
    const plan = await planWithLlm(question, known, context);
    if (plan?.reply) return { answer: { text: plan.reply }, call: null, model: plan.model };
    if (plan?.call) ({ call, model } = plan);
  }
  if (!call) {
    return {
      answer: { text: 'Mình chưa hiểu câu này. Bạn thử hỏi theo một trong các mẫu sau nhé:', suggestions: EXAMPLES },
      call: null, model
    };
  }

  const me = viewer.player?.playerId;
  const asksMe = call.players?.includes(ME) ?? false;
  const playerIds = (call.players ?? []).flatMap(id => id !== ME ? [id] : me ? [me] : []);
  const needsLogin = (text: string): AssistantReply => ({ answer: { text, login: true }, call, model });
  const reply = (answer: Answer): AssistantReply => ({ answer, call, model });

  switch (call.tool) {
    case 'weather': return reply(await answerWeather(call));
    case 'leaderboard': return reply(answerLeaderboard(call, players, matches));
    case 'matches': return reply(answerMatches(call, players, matches));
    case 'help': return reply(HELP);
    case 'player_stats':
      if (asksMe && !me) return needsLogin('Bạn đăng nhập tài khoản cầu thủ để mình biết bạn là ai nhé!');
      if (playerIds.length === 0) return reply({ text: 'Bạn muốn xem thống kê của ai?', suggestions: ['Ai ghi nhiều bàn nhất?'] });
      return reply(answerPlayerStats(call, playerIds, players, matches));
    case 'fund_balance':
    case 'fund_history': {
      if (!areFundBalancesPublic() && !canReadFunds(viewer)) {
        return needsLogin('Số dư và lịch sử quỹ chỉ dành cho thành viên đội. Bạn đăng nhập rồi hỏi lại mình nhé!');
      }
      if (asksMe && !me) return needsLogin('Bạn đăng nhập tài khoản cầu thủ để mình xem đúng ví của bạn nhé!');
      if (!isDatabaseConnected()) throw new HttpError(503, 'Chưa kết nối được sổ quỹ. Vui lòng thử lại sau!');
      // Hỏi trống không thì cầu thủ hiểu là ví của mình, quản trị viên và thủ quỹ hiểu là cả đội.
      const ids = playerIds.length > 0 || call.scope || !me ? playerIds : [me];
      if (call.tool === 'fund_balance') return reply(await answerBalance(call, ids));
      const player = players.find(p => p.id === ids[0]);
      return reply(await answerHistory(call, player ? { id: player.id, name: displayName(player) } : null));
    }
  }
}
