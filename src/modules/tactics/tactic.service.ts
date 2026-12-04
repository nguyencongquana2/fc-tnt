import crypto from 'node:crypto';
import { TacticModel } from '../../db/models.ts';
import { readWithSnapshot } from '../../db/read-snapshot.ts';
import { badRequest, forbidden, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate, emitToRoom } from '../../shared/realtime.ts';
import { validateCommentInput } from '../../shared/shared-utils.ts';
import type { Tactic, TacticComment } from '../../shared/types.ts';
import { isSafeId, record, text } from '../../shared/validate.ts';
import type { Viewer } from '../auth/auth.middleware.ts';
import { commentAuthorOf } from '../players/comment-author.ts';
import { parseDrawings, parsePieces } from './board-input.ts';
import { TACTICS_ROOM } from './tactics-room.ts';

const CATEGORIES = ['corner', 'throw_in', 'pressing_escape', 'freekick', 'defense', 'attack', 'custom'];
const NOT_FOUND = 'Không tìm thấy bài chiến thuật!';

const anonymousKey = (raw: string) => `anon_${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16)}`;

/** Bản ghi cũ có thể chứa token hoặc IP trong "likes" nên phải che trước khi trả về. */
function toTacticView(tactic: Tactic & { _id?: unknown; __v?: unknown }): Tactic {
  const { _id, __v, ...rest } = tactic;
  return {
    category: 'custom', description: '', formationHome: '3-1-2', formationAway: '3-2-1', isPreset: false,
    ...rest,
    pieces: rest.pieces ?? [],
    drawings: rest.drawings ?? [],
    likes: (rest.likes ?? []).map(key => isSafeId(key) ? key : anonymousKey(key)),
    comments: (rest.comments ?? []).map(c => ({ ...c, avatar: c.avatar?.startsWith('data:') ? '' : c.avatar ?? '' }))
  };
}

export async function listTactics(): Promise<Tactic[]> {
  const tactics = await readWithSnapshot('tactics', () => TacticModel.find().sort({ updatedAt: -1, createdAt: -1 }).lean());
  return tactics.map(toTacticView);
}

async function findTactic(id: string): Promise<Tactic> {
  const tactic = await TacticModel.findOne({ id }).lean();
  if (!tactic) throw notFound(NOT_FOUND);
  return tactic;
}

export const getTactic = async (id: string) => toTacticView(await findTactic(id));

export function pickTacticFields(body: Record<string, unknown>): Partial<Tactic> {
  const fields: Partial<Tactic> = {};
  if (body.title !== undefined) fields.title = text(body.title, 200);
  if (fields.title === '') throw badRequest('Vui lòng nhập tên bài chiến thuật!');
  if (body.category !== undefined) fields.category = CATEGORIES.includes(body.category as string) ? body.category as string : 'custom';
  if (body.description !== undefined) fields.description = text(body.description, 5000);
  if (body.formationHome !== undefined) fields.formationHome = text(body.formationHome, 40);
  if (body.formationAway !== undefined) fields.formationAway = text(body.formationAway, 40);
  if (Array.isArray(body.pieces)) fields.pieces = parsePieces(body.pieces);
  if (Array.isArray(body.drawings)) fields.drawings = parseDrawings(body.drawings);
  return fields;
}

export async function createTactic(body: Record<string, unknown>, viewer: Viewer): Promise<Tactic> {
  const fields = pickTacticFields(body);
  if (!fields.title) throw badRequest('Vui lòng nhập tên bài chiến thuật!');
  const { id, name, avatar } = await commentAuthorOf(viewer);
  const author = viewer.isAdmin
    ? { id, name: 'Đội Trưởng / BHL', role: 'admin', avatar }
    : { id, name, role: 'player', avatar };

  const created = await TacticModel.create({ ...fields, author, id: `tactic_${Date.now()}_${crypto.randomBytes(3).toString('hex')}` });
  broadcastDataUpdate('tactics', `📋 Chiến thuật mới "${created.title}" vừa được thêm bởi ${author.name}!`);
  return toTacticView(created.toObject());
}

function assertCanManage(tactic: Tactic, viewer: Viewer): void {
  const isAuthor = Boolean(tactic.author?.id) && tactic.author!.id === viewer.player?.playerId;
  if (!viewer.isAdmin && (!isAuthor || tactic.isPreset)) {
    throw forbidden('Bạn chỉ có quyền sửa hoặc xóa bài chiến thuật do chính mình tạo!');
  }
}

export async function updateTactic(id: string, body: Record<string, unknown>, viewer: Viewer): Promise<Tactic> {
  assertCanManage(await findTactic(id), viewer);
  const updated = await TacticModel.findOneAndUpdate(
    { id }, { $set: { ...pickTacticFields(body), updatedAt: new Date() } }, { returnDocument: 'after', runValidators: true }
  ).lean();
  if (!updated) throw notFound(NOT_FOUND);
  broadcastDataUpdate('tactics', `✏️ Chiến thuật "${updated.title}" vừa được cập nhật!`);
  return toTacticView(updated);
}

export async function deleteTactic(id: string, viewer: Viewer): Promise<void> {
  const tactic = await findTactic(id);
  assertCanManage(tactic, viewer);
  await TacticModel.deleteOne({ id });
  broadcastDataUpdate('tactics', `🗑️ Bài chiến thuật "${tactic.title}" đã được xóa.`);
}

export async function addComment(id: string, body: unknown, viewer: Viewer): Promise<TacticComment> {
  const { isValid, errors, sanitized } = validateCommentInput(record(body));
  if (!isValid) throw badRequest(errors[0] ?? 'Nội dung bình luận không hợp lệ!');

  const author = await commentAuthorOf(viewer);
  const comment: TacticComment = {
    id: `tc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    playerId: author.id,
    authorName: author.name,
    avatar: author.avatar,
    content: sanitized.content,
    createdAt: new Date()
  };
  const tactic = await TacticModel.findOneAndUpdate({ id }, { $push: { comments: comment } }).select('title').lean();
  if (!tactic) throw notFound(NOT_FOUND);

  emitToRoom(TACTICS_ROOM, 'tactics_comment_added', { tacticId: id, comment });
  broadcastDataUpdate('tactics', `💬 Bình luận mới về chiến thuật "${tactic.title}"!`);
  return comment;
}

export async function deleteComment(id: string, commentId: string, viewer: Viewer): Promise<void> {
  const tactic = await findTactic(id);
  const comment = tactic.comments?.find(c => c.id === commentId);
  if (!comment) throw notFound('Không tìm thấy bình luận!');
  const isAuthor = Boolean(comment.playerId) && comment.playerId === viewer.player?.playerId;
  if (!viewer.isAdmin && !isAuthor) throw forbidden('Chỉ tác giả hoặc Quản trị viên mới được xóa bình luận này!');

  await TacticModel.updateOne({ id }, { $pull: { comments: { id: commentId } } });
  emitToRoom(TACTICS_ROOM, 'tactics_comment_deleted', { tacticId: id, commentId });
  broadcastDataUpdate('tactics', '🗑️ Một bình luận chiến thuật đã được xóa.');
}

/** Không bao giờ lưu token hay IP vào "likes": khách được nhận diện bằng mã băm. */
export async function toggleLike(id: string, viewer: Viewer, guestKey: unknown, ip: string) {
  const key = viewer.player?.playerId ?? anonymousKey(text(guestKey, 100) || ip);
  const removed = await TacticModel.updateOne({ id, likes: key }, { $pull: { likes: key } });
  const isLiked = removed.matchedCount === 0;
  if (isLiked) {
    const added = await TacticModel.updateOne({ id }, { $addToSet: { likes: key } });
    if (added.matchedCount === 0) throw notFound(NOT_FOUND);
  }
  const { likes } = await getTactic(id);
  return { success: true, likesCount: likes!.length, isLiked, likes };
}
