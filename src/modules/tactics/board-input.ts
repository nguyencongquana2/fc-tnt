/** Làm sạch quân cờ và nét vẽ. Dùng chung cho API lưu bài và cho phòng sa bàn thời gian thực. */

import type { TacticDrawing, TacticPiece } from '../../shared/types.ts';
import { record, text } from '../../shared/validate.ts';

const DRAWING_TYPES = ['arrow', 'curve', 'pass', 'pass_arrow', 'zone', 'text', 'freehand'];
const COLOR_PATTERN = /^(?:#[0-9a-f]{3,8}|[a-z]{3,20}|(?:rgb|hsl)a?\([\d.,%\s/]+\))$/i;

export const MAX_PIECES = 30;
export const MAX_DRAWINGS = 150;
const MAX_POINTS = 300;

/** Tọa độ theo phần trăm mặt sân. */
export function percent(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 100) / 100)) : 0;
}

export const pieceId = (value: unknown) => text(value, 50).replace(/[^\w-]/g, '');

function parsePiece(value: unknown): TacticPiece {
  const piece = record(value);
  return {
    id: pieceId(piece.id),
    team: piece.team === 'away' || piece.team === 'ball' ? piece.team : 'home',
    number: typeof piece.number === 'number' ? piece.number : text(piece.number, 10),
    name: text(piece.name, 40),
    role: text(piece.role, 15),
    x: percent(piece.x),
    y: percent(piece.y)
  };
}

export function parsePieces(value: unknown): TacticPiece[] {
  return Array.isArray(value) ? value.slice(0, MAX_PIECES).map(parsePiece).filter(p => p.id) : [];
}

export function parseDrawing(value: unknown): TacticDrawing | null {
  const drawing = record(value);
  const id = pieceId(drawing.id);
  if (!id) return null;
  const color = text(drawing.color, 40);
  const width = Number(drawing.width);
  return {
    id,
    type: DRAWING_TYPES.includes(drawing.type as string) ? drawing.type as string : 'arrow',
    points: Array.isArray(drawing.points)
      ? drawing.points.slice(0, MAX_POINTS).map(record).map(p => ({ x: percent(p.x), y: percent(p.y) }))
      : [],
    color: COLOR_PATTERN.test(color) ? color : '#10b981',
    width: Number.isFinite(width) ? Math.min(12, Math.max(1, width)) : 3,
    text: text(drawing.text, 80)
  };
}

export function parseDrawings(value: unknown): TacticDrawing[] {
  return Array.isArray(value) ? value.slice(0, MAX_DRAWINGS).map(parseDrawing).filter(d => d !== null) : [];
}
