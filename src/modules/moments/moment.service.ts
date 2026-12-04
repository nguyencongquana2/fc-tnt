import crypto from 'node:crypto';
import { MomentModel } from '../../db/models.ts';
import { readWithSnapshot } from '../../db/read-snapshot.ts';
import { badRequest, forbidden, notFound } from '../../shared/errors.ts';
import { broadcastDataUpdate } from '../../shared/realtime.ts';
import { isValidReaction, validateCommentInput } from '../../shared/shared-utils.ts';
import type { Comment, Moment, ReactionType, Reactions } from '../../shared/types.ts';
import type { Viewer } from '../auth/auth.middleware.ts';
import { commentAuthorOf } from '../players/comment-author.ts';
import { LIGHT_PROJECTION, toMomentView } from './embedded-media.ts';
import { pickMomentFields } from './moment.input.ts';

export const PAGE_SIZE = 20;
const NOT_FOUND = 'Không tìm thấy khoảnh khắc';

async function fetchPage(page: number, limit: number): Promise<Moment[]> {
  // Sắp xếp trên vài trường nhỏ trước, sau đó mới đọc nội dung của đúng trang cần lấy.
  const ids = (await MomentModel.aggregate<{ id: string }>([
    { $project: { _id: 0, id: 1, date: 1, createdAt: 1 } },
    { $sort: { date: -1, createdAt: -1, id: 1 } },
    { $skip: (page - 1) * limit },
    { $limit: limit }
  ])).map(m => m.id);
  const found = await MomentModel.aggregate<Moment>([{ $match: { id: { $in: ids } } }, { $project: LIGHT_PROJECTION }]);
  const byId = new Map(found.map(m => [m.id, toMomentView(m)]));
  return ids.flatMap(id => byId.get(id) ?? []);
}

export async function listMoments(page = 1, limit = PAGE_SIZE): Promise<Moment[]> {
  if (page === 1 && limit === PAGE_SIZE) return readWithSnapshot('moments', () => fetchPage(1, PAGE_SIZE));
  return fetchPage(page, limit);
}

export const countMoments = () => MomentModel.estimatedDocumentCount();

async function getMoment(id: string): Promise<Moment> {
  const [moment] = await MomentModel.aggregate<Moment>([{ $match: { id } }, { $project: LIGHT_PROJECTION }]);
  if (!moment) throw notFound(NOT_FOUND);
  return toMomentView(moment);
}

export async function createMoment(body: Record<string, unknown>, viewer: Viewer): Promise<Moment> {
  const fields = pickMomentFields(body, null);
  if (!fields.title || !fields.date) throw badRequest('Tiêu đề và ngày diễn ra kỷ niệm là bắt buộc!');

  const author = await commentAuthorOf(viewer);
  const id = `moment_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  await MomentModel.create({ ...fields, id, authorId: author.id, authorName: author.name });
  broadcastDataUpdate('moments', `📸 Có bài đăng kỷ niệm mới: "${fields.title}"!`);
  return getMoment(id);
}

function assertCanManage(moment: Pick<Moment, 'authorId'>, viewer: Viewer): void {
  const isAuthor = Boolean(moment.authorId) && moment.authorId === viewer.player?.playerId;
  if (!viewer.isAdmin && !isAuthor) {
    throw forbidden('Chỉ tác giả bài viết hoặc Quản trị viên mới có quyền sửa hoặc xóa bài này!');
  }
}

export async function updateMoment(id: string, body: Record<string, unknown>, viewer: Viewer): Promise<Moment> {
  const stored = await MomentModel.findOne({ id }).lean();
  if (!stored) throw notFound(NOT_FOUND);
  assertCanManage(stored, viewer);

  await MomentModel.updateOne({ id }, { $set: pickMomentFields(body, stored) }, { runValidators: true });
  const updated = await getMoment(id);
  broadcastDataUpdate('moments', `📸 Bài viết "${updated.title}" vừa được cập nhật!`);
  return updated;
}

export async function deleteMoment(id: string, viewer: Viewer): Promise<void> {
  const stored = await MomentModel.findOne({ id }).select('authorId').lean();
  if (!stored) throw notFound('Không tìm thấy khoảnh khắc để xóa');
  assertCanManage(stored, viewer);
  await MomentModel.deleteOne({ id });
  broadcastDataUpdate('moments', '📸 Một khoảnh khắc vừa được xóa.');
}

/** Khách dùng khóa do trình duyệt tự sinh; luôn mang tiền tố "viewer_" để không giả được cầu thủ. */
export function reactionKeyOf(viewer: Viewer, guestKey: unknown): string {
  if (viewer.player) return viewer.player.playerId;
  const key = typeof guestKey === 'string' ? guestKey.replace(/[^\w-]/g, '').slice(0, 60) : '';
  return key.startsWith('viewer_') ? key : `viewer_${key || 'anonymous'}`;
}

/** Bật/tắt một cảm xúc bằng lệnh nguyên tử: hai người bấm cùng lúc không ghi đè nhau. */
export async function toggleReaction(id: string, type: unknown, userKey: string): Promise<Reactions> {
  if (!isValidReaction(type)) throw badRequest('Loại cảm xúc không hợp lệ!');
  const reactionType = type as ReactionType;
  const mine = { userKey, reactionType };
  const list = 'reactions.userReactions';
  const counter = `reactions.${reactionType}`;

  const removed = await MomentModel.updateOne(
    { id, [list]: { $elemMatch: mine } }, { $pull: { [list]: mine }, $inc: { [counter]: -1 } }, { timestamps: false }
  );
  if (removed.matchedCount === 0) {
    const added = await MomentModel.updateOne(
      { id, [list]: { $not: { $elemMatch: mine } } }, { $push: { [list]: mine }, $inc: { [counter]: 1 } }, { timestamps: false }
    );
    if (added.matchedCount === 0) throw notFound(NOT_FOUND);
  }

  const { reactions } = toMomentView((await MomentModel.findOne({ id }).select('-_id id reactions').lean())!);
  broadcastDataUpdate('moments', '', { momentId: id, action: 'react', reactions });
  return reactions!;
}

export async function addComment(id: string, body: unknown, viewer: Viewer): Promise<Comment> {
  const { isValid, errors, sanitized } = validateCommentInput(body);
  if (!isValid) throw badRequest(errors[0] ?? 'Dữ liệu không hợp lệ!');

  const author = await commentAuthorOf(viewer);
  const comment: Comment = {
    id: `c_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    authorId: author.id,
    authorName: author.name,
    avatar: author.avatar,
    content: sanitized.content,
    createdAt: new Date()
  };
  const result = await MomentModel.updateOne({ id }, { $push: { comments: comment } }, { timestamps: false });
  if (result.matchedCount === 0) throw notFound(NOT_FOUND);

  broadcastDataUpdate('moments', `💬 ${author.name} vừa bình luận: "${comment.content.slice(0, 30)}..."`,
    { momentId: id, action: 'add_comment', comment });
  return comment;
}

export async function deleteComment(id: string, commentId: string, viewer: Viewer): Promise<void> {
  const moment = await MomentModel.findOne({ id }).select('comments.id comments.authorId').lean();
  if (!moment) throw notFound(NOT_FOUND);
  const comment = moment.comments?.find(c => c.id === commentId);
  if (!comment) throw notFound('Không tìm thấy bình luận');

  const isAuthor = Boolean(comment.authorId) && comment.authorId === viewer.player?.playerId;
  if (!viewer.isAdmin && !isAuthor) {
    throw forbidden('Chỉ tác giả bình luận hoặc Ban Quản Trị mới có quyền xóa bình luận này!');
  }
  await MomentModel.updateOne({ id }, { $pull: { comments: { id: commentId } } }, { timestamps: false });
  broadcastDataUpdate('moments', '💬 Bình luận đã được xóa.', { momentId: id, action: 'delete_comment', commentId });
}
