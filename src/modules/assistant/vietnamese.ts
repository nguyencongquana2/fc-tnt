/** So khớp câu hỏi tiếng Việt, kể cả khi người dùng gõ không dấu. */

const DAY_MS = 24 * 60 * 60 * 1000;

export const stripAccents = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

const toWords = (value: string) =>
  value.normalize('NFC').toLowerCase().replace(/#(?=\d)/g, 'số ').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export interface Question {
  raw: string;
  /** Các từ viết thường, cách nhau một dấu cách, có dấu cách ở hai đầu để so khớp nguyên từ. */
  text: string;
  plain: string;
  accented: boolean;
}

export function parseQuestion(raw: string): Question {
  const text = ` ${toWords(raw).join(' ')} `;
  const plain = stripAccents(text);
  return { raw, text, plain, accented: plain !== text };
}

/**
 * Câu hỏi có chứa một trong các cụm từ không. Cụm nhiều từ được nhận cả khi người dùng gõ cụm đó không dấu;
 * từ đơn phải khớp chính xác vì bỏ dấu sẽ lẫn nghĩa (tháng/Thắng, tiền/Tiến, bão/bao).
 */
export function has(question: Question, ...phrases: string[]): boolean {
  return phrases.some(phrase => question.text.includes(` ${phrase} `)
    || (phrase.includes(' ') && question.text.includes(` ${stripAccents(phrase)} `)));
}

/** Xóa các cụm từ khỏi câu hỏi để phần còn lại không bị hiểu nhầm. */
export function without(question: Question, phrases: string[]): Question {
  let { text, plain } = question;
  for (const phrase of phrases) {
    text = text.replaceAll(` ${phrase} `, ' _ ');
    plain = plain.replaceAll(` ${stripAccents(phrase)} `, ' _ ');
  }
  return { ...question, text, plain };
}

/** Ngày hiện tại ở Việt Nam, dạng YYYY-MM-DD, không phụ thuộc múi giờ máy chủ. */
export function todayInVietnam(now = Date.now()): string {
  return new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Chủ Nhật. */
export const weekdayOf = (date: string) => new Date(date).getUTCDay();

export const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const shortDate = (date: string) => date.split('-').reverse().join('/');

/** 'YYYY-MM' → "tháng 11/2026"; 'YYYY' → "năm 2026"; không có → "từ trước đến nay". */
export function periodLabel(period: string | undefined): string {
  if (!period) return 'từ trước đến nay';
  const [year, month] = period.split('-');
  return month ? `tháng ${Number(month)}/${year}` : `năm ${year}`;
}
