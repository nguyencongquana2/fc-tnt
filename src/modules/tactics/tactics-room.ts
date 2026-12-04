/** Phòng họp sa bàn thời gian thực. Trạng thái chỉ nằm trong RAM và mất khi máy chủ khởi động lại. */

import type { Server } from 'socket.io';
import { createQuota } from '../../middlewares/rate-limiter.ts';
import { getDefaultTacticsPieces } from '../../shared/shared-utils.ts';
import type { TacticDrawing, TacticPiece } from '../../shared/types.ts';
import { record, text } from '../../shared/validate.ts';
import { MAX_DRAWINGS, parseDrawing, parseDrawings, parsePieces, percent, pieceId } from './board-input.ts';

export const TACTICS_ROOM = 'tactics_room';

export function registerTacticsRoom(io: Server): void {
  const limits = {
    move: createQuota({ windowMs: 1000, max: 40 }),
    draw: createQuota({ windowMs: 2000, max: 20 }),
    reset: createQuota({ windowMs: 5000, max: 4 }),
    edit: createQuota({ windowMs: 5000, max: 10 })
  };
  const board: { pieces: TacticPiece[]; drawings: TacticDrawing[]; isCustom: boolean } = {
    pieces: getDefaultTacticsPieces(), drawings: [], isCustom: false
  };

  io.on('connection', socket => {
    const others = () => socket.to(TACTICS_ROOM);

    socket.on('join_tactics_room', () => {
      void socket.join(TACTICS_ROOM);
      if (board.isCustom) socket.emit('tactics_room_snapshot', { pieces: board.pieces, drawings: board.drawings });
    });
    socket.on('leave_tactics_room', () => void socket.leave(TACTICS_ROOM));

    socket.on('tactics_piece_move', (data: unknown) => {
      if (!limits.move.allow(socket.id)) return;
      const move = record(data);
      const piece = board.pieces.find(p => p.id === pieceId(move.id));
      if (!piece) return;
      piece.x = percent(move.x);
      piece.y = percent(move.y);
      board.isCustom = true;
      others().emit('tactics_piece_moved', { id: piece.id, x: piece.x, y: piece.y });
    });

    socket.on('tactics_piece_edit', (data: unknown) => {
      if (!limits.edit.allow(socket.id)) return;
      const edit = record(data);
      const piece = board.pieces.find(p => p.id === pieceId(edit.id));
      const name = text(edit.name, 40);
      if (!piece || !name) return;
      piece.name = name;
      piece.number = text(edit.number, 10);
      board.isCustom = true;
      others().emit('tactics_piece_edited', { id: piece.id, name: piece.name, number: piece.number });
    });

    const addDrawing = (event: string) => (data: unknown) => {
      if (!limits.draw.allow(socket.id)) return;
      const drawing = parseDrawing(data);
      if (!drawing) return;
      board.drawings.push(drawing);
      if (board.drawings.length > MAX_DRAWINGS) board.drawings.shift();
      board.isCustom = true;
      others().emit(event, drawing);
    };
    socket.on('tactics_draw_add', addDrawing('tactics_draw_added'));
    socket.on('tactics_draw_redo', addDrawing('tactics_draw_redone'));

    socket.on('tactics_draw_undo', () => {
      if (!limits.draw.allow(socket.id)) return;
      if (board.drawings.pop()) board.isCustom = true;
      others().emit('tactics_draw_undone');
    });
    socket.on('tactics_draw_clear', () => {
      if (!limits.reset.allow(socket.id)) return;
      board.drawings = [];
      board.isCustom = true;
      others().emit('tactics_draw_cleared');
    });

    socket.on('tactics_board_reset', (data: unknown) => {
      if (!limits.reset.allow(socket.id)) return;
      const pieces = parsePieces(record(data).pieces);
      board.isCustom = pieces.length > 0;
      board.pieces = board.isCustom ? pieces : getDefaultTacticsPieces();
      board.drawings = board.isCustom ? parseDrawings(record(data).drawings) : [];
      others().emit('tactics_board_resetted', board.isCustom ? { pieces: board.pieces, drawings: board.drawings } : null);
    });

    socket.on('disconnect', () => Object.values(limits).forEach(limit => limit.remove(socket.id)));
  });
}
