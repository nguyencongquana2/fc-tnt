/** Tìm trong câu hỏi: cầu thủ nào, ngày nào, tháng nào. */

import { getPlayerAliases } from '../../shared/shared-utils.ts';
import type { Player } from '../../shared/types.ts';
import { ME } from './assistant.types.ts';
import { addDays, has, stripAccents, todayInVietnam, weekdayOf, without } from './vietnamese.ts';
import type { Question } from './vietnamese.ts';

export type Named = Pick<Player, 'id' | 'name' | 'nickname' | 'number' | 'position'>;

export const displayName = (player: Pick<Player, 'name' | 'nickname'>) => player.nickname?.trim() || player.name;

// Tên trùng với từ thông dụng: chỉ coi là tên khi viết hoa giữa câu hoặc đứng cạnh từ gợi ý.
const COMMON_WORDS = new Set([
  'anh', 'thang', 'hoan', 'chien', 'quang', 'tien', 'nam', 'to', 'tai', 'voi', 'dung', 'ct', 'cao', 'thap', 'tho', 'le', 'cong'
]);
const BEFORE_NAME = new Set(['cua', 'thu', 'anh', 'ong', 'ban', 'du', 'ke', 'do', 'con', 'cho', 've', 'va', 'xem']);
const AFTER_NAME = new Set(['ghi', 'da', 'dang', 'con', 'bi', 'no', 'kien', 'choi', 'thi', 'the', 'va', 'may', 'bao', 'nap']);

const NOT_NAMES = [
  'anh em', 'các anh', 'mấy anh', 'anh ơi', 'việt nam',
  'chiến thắng', 'trận thắng', 'đội thắng', 'mình thắng', 'ta thắng', 'thắng thua', 'thắng bao nhiêu', 'thắng mấy',
  'lệ thắng', 'thắng trận', 'chuỗi thắng', 'thắng hay', 'hoàn tiền', 'hoàn trả', 'hoàn tác', 'đã hoàn',
  'chiến thuật', 'chiến tích', 'trời quang', 'quang đãng', 'tiến bộ', 'slot số', 'ca số'
];
// Chỉ lẫn với tên khi gõ không dấu
const NOT_NAMES_PLAIN = [
  'thang nay', 'thang truoc', 'thang vua', 'thang roi', 'nam nay', 'nam ngoai', 'nam truoc',
  'nhieu tien', 'con tien', 'tien san', 'tien quy', 'tien con', 'tru tien', 'nap tien', 'tai san', 'tai khoan', 'dung khong'
];
const OUR_TEAM = ['đội mình', 'bọn mình', 'tụi mình', 'chúng mình', 'chúng tôi', 'bên mình', 'team mình', 'sân mình', 'anh em'];

export interface Mentions {
  players: string[];
  /** Tên gọi ứng với nhiều người, ví dụ "Nam". */
  ambiguous: Named[];
}

export function findPlayers(question: Question, players: Named[]): Mentions {
  const owners = new Map<string, Named[]>();
  for (const player of players) {
    for (const alias of getPlayerAliases(player)) owners.set(alias, [...owners.get(alias) ?? [], player]);
  }
  // Nhiều người cùng tên gọi thì ưu tiên người đang hiển thị trên trang đúng bằng tên đó.
  for (const [alias, who] of owners) {
    const exact = who.filter(player => displayName(player).toLowerCase() === alias);
    if (exact.length === 1) owners.set(alias, exact);
  }

  let rest = without(question, NOT_NAMES);
  if (!question.accented) {
    rest = without(rest, NOT_NAMES_PLAIN);
    rest = { ...rest, plain: rest.plain.replace(/ (thang|nam) \d+(?= )/g, ' _') };
  }
  const capitalized = new Set(question.raw.normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(1)
    .filter(word => /^\p{Lu}\p{Ll}/u.test(word)).map(word => word.toLowerCase()));

  const isName = (alias: string, source: string, needle: string): boolean => {
    const plain = stripAccents(alias);
    // "bạn" luôn là đại từ ("bạn là ai"), kể cả khi có người tên gọi "Bạn ct": muốn hỏi người đó thì gõ đủ tên.
    if (plain === 'ban') return false;
    if (alias.includes(' ') || (question.accented && !COMMON_WORDS.has(plain)) || capitalized.has(alias)) return true;
    const words = source.trim().split(' ');
    const at = words.indexOf(needle.trim());
    if (words.length === 1) return true;
    if (plain === 'anh') return false; // Gần như luôn là đại từ
    return BEFORE_NAME.has(stripAccents(words[at - 1] ?? '')) || AFTER_NAME.has(stripAccents(words[at + 1] ?? ''));
  };

  const found: { at: number; who: Named[] }[] = [];
  for (const alias of [...owners.keys()].sort((a, b) => b.length - a.length)) {
    // Câu có dấu thì tên cũng phải đúng dấu, để "tại sân" không thành Tài.
    const source = question.accented ? rest.text : rest.plain;
    const needle = ` ${question.accented ? alias : stripAccents(alias)} `;
    const at = source.indexOf(needle);
    if (at === -1 || !isName(alias, source, needle)) continue;
    const blanked = source.replaceAll(needle, ` ${'_'.repeat(needle.length - 2)} `); // Giữ nguyên vị trí các từ còn lại
    rest = question.accented ? { ...rest, text: blanked } : { ...rest, plain: blanked };
    found.push({ at, who: owners.get(alias)! });
  }
  found.sort((a, b) => a.at - b.at);
  return {
    players: [...new Set(found.filter(f => f.who.length === 1).map(f => f.who[0]!.id))].slice(0, 3),
    ambiguous: found.find(f => f.who.length > 1)?.who ?? []
  };
}

export function mentionsMe(question: Question): boolean {
  const rest = without(question, OUR_TEAM);
  if (question.accented) return [' tôi ', ' mình ', ' tớ ', ' tao ', ' em '].some(word => rest.text.includes(word));
  return / (cua (toi|minh|em|tao)|(toi|minh|em|tao) (con|co|bi|da|dang|ghi|no|nap|duoc|choi)|du (toi|minh)) /.test(rest.plain)
    || / (toi|minh) $/.test(rest.plain);
}

/** "tháng này", "tháng trước", "tháng 11", "năm nay"... */
export function findPeriod(question: Question, today = todayInVietnam()): string | undefined {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const asMonth = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;

  if (has(question, 'tháng này')) return asMonth(year, month);
  if (has(question, 'tháng trước', 'tháng vừa rồi', 'tháng rồi')) return month === 1 ? asMonth(year - 1, 12) : asMonth(year, month - 1);
  const named = question.plain.match(/ thang (\d{1,2})(?: (?:nam )?(20\d\d))? /);
  if (named && Number(named[1]) >= 1 && Number(named[1]) <= 12) {
    const m = Number(named[1]);
    return asMonth(named[2] ? Number(named[2]) : m > month ? year - 1 : year, m);
  }
  if (has(question, 'năm nay')) return String(year);
  if (has(question, 'năm ngoái', 'năm trước')) return String(year - 1);
  return question.plain.match(/ nam (20\d\d) /)?.[1];
}

/** "tối nay", "mai", "thứ 5", "cuối tuần", "12/12"... → các ngày YYYY-MM-DD. */
export function findDays(question: Question, today = todayInVietnam()): string[] {
  const days = new Set<string>();
  const next = (weekday: number) => addDays(today, (weekday - weekdayOf(today) + 7) % 7);

  const current = without(question, ['tháng này', 'năm nay', 'trước nay', 'xưa nay', 'đến nay', 'tới nay', 'lâu nay']);
  if (has(current, 'hôm nay', 'tối nay', 'đêm nay', 'chiều nay', 'nay')) days.add(today);
  if (has(question, 'ngày mai', 'tối mai', 'mai')) days.add(addDays(today, 1));
  if (has(question, 'ngày kia', 'mốt')) days.add(addDays(today, 2));
  const names: [number, string[]][] = [
    [1, ['thứ 2', 'thứ hai', 't2']], [2, ['thứ 3', 'thứ ba', 't3']], [3, ['thứ 4', 'thứ tư', 't4']],
    [4, ['thứ 5', 'thứ năm', 't5']], [5, ['thứ 6', 'thứ sáu', 't6']], [6, ['thứ 7', 'thứ bảy', 't7', 'cuối tuần']],
    [0, ['chủ nhật', 'cn', 'cuối tuần']]
  ];
  for (const [weekday, phrases] of names) if (has(question, ...phrases)) days.add(next(weekday));

  for (const [, d, m] of question.raw.matchAll(/(?<!\d)(\d{1,2})[/-](\d{1,2})(?!\d)/g)) {
    const year = Number(today.slice(0, 4));
    const iso = (y: number) => `${y}-${m!.padStart(2, '0')}-${d!.padStart(2, '0')}`;
    const date = iso(year) < today ? iso(year + 1) : iso(year);
    if (!Number.isNaN(Date.parse(date))) days.add(date);
  }
  return [...days].sort().slice(0, 7);
}

/** Người được hỏi tới; ME đứng đầu nếu câu hỏi nói về chính người hỏi. */
export function findSubjects(question: Question, players: Named[]): Mentions {
  const named = findPlayers(question, players);
  return mentionsMe(question) ? { ...named, players: [ME, ...named.players].slice(0, 3) } : named;
}
