/** Ép kiểu đầu vào chưa tin cậy về giá trị nguyên thủy (chặn luôn NoSQL injection). */

import { badRequest } from './errors.ts';

const ID_PATTERN = /^[\w-]{1,80}$/;

export function text(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).trim().slice(0, maxLength);
}

export function integer(value: unknown, { min, max, fallback }: { min: number; max: number; fallback: number }): number {
  const parsed = Math.trunc(Number(value));
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/** ID được chèn vào thuộc tính HTML ở client nên chỉ nhận chữ, số, "_" và "-". */
export function isSafeId(value: unknown): value is string {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

export function requireId(value: unknown, message: string): string {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.length > 120) throw badRequest(message);
  return id;
}

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
