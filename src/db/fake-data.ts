/**
 * Tìm và dọn dữ liệu mẫu bịa mà các bản cũ từng tự thêm vào database: 2 bài khoảnh khắc và 6 bài chiến thuật,
 * kèm bình luận, lượt thích, cảm xúc giả. Lệnh chạy nằm ở clean-fake-data.ts.
 *
 * Nội dung người thật viết không bao giờ bị xóa: bài đã có người sửa hoặc có bình luận thật thì được giữ,
 * chỉ gỡ phần giả bên trong.
 */

import { createHash } from 'node:crypto';
import type { ClientSession } from 'mongoose';
import type { Moment, Tactic } from '../shared/types.ts';
import { withTransaction } from './connection.ts';
import { MomentModel, TacticModel } from './models.ts';

/** Vân tay nội dung gốc của từng bài. Khác vân tay nghĩa là đã có người sửa bài. */
const FAKE_MOMENTS: Record<string, string> = {
  moment_1: 'd33903c20f43fb0e',
  moment_2: '67ae3a8304f9dce7'
};

const FAKE_TACTICS: Record<string, { print: string; likes: string[] }> = {
  preset_corner_1: { print: '01185965b19adccd', likes: ['p_1', 'p_2', 'p_3'] },
  preset_escape_pressing_2: { print: '1e2e755b87403c3b', likes: ['p_1', 'p_4'] },
  preset_throwin_3: { print: 'e1cc3f9be831c052', likes: ['p_2'] },
  preset_freekick_4: { print: '6d9d8ad00bb071c4', likes: ['p_1', 'p_3'] },
  preset_counter_5: { print: '04da25dcf38c082c', likes: ['p_1', 'p_2', 'p_5'] },
  preset_defense_6: { print: '707cdb6a17e86550', likes: ['p_1', 'p_4', 'p_6'] }
};

/** Bài mẫu bản mới dùng lại đúng các mã trên nhưng ghi tác giả là "Bài mẫu", nên tên này chỉ có ở bản cũ. */
const OLD_PRESET_AUTHOR = 'Ban Huấn Luyện FC TNT';

/** Mã viết tay trong dữ liệu mẫu. Bình luận thật luôn mang mã có thời gian (c_1757..., tc_1757...). */
const FAKE_COMMENTS = ['c_1', 'c_2', 'c_3', 'cm_preset_1', 'cm_preset_2', 'cm_preset_4', 'cm_preset_5', 'cm_preset_6'];

const REACTION_TYPES = ['heart', 'football', 'beer', 'fire'] as const;

export interface FakePost {
  kind: 'moment' | 'tactic';
  id: string;
  title: string;
  /** Lý do giữ bài lại và chỉ gỡ phần giả; để trống nghĩa là xóa cả bài. */
  keepBecause: string;
  fakeComments: number;
  /** Lượt thích hoặc cảm xúc giả. */
  fakeVotes: number;
  /** Lượt thích hoặc cảm xúc của người thật, sẽ mất theo nếu xóa cả bài. */
  realVotes: number;
}

const hash = (content: unknown) => createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 16);

export const momentPrint = (m: Moment) => hash([
  m.title, m.date, m.location, m.category, m.description, m.images, m.videoUrl, m.media?.length ?? 0, m.taggedPlayerIds
]);

export const tacticPrint = (t: Tactic) => hash([
  t.title, t.category, t.description, t.formationHome, t.formationAway,
  t.pieces?.map(p => [p.id, p.number, p.name, p.x, p.y]),
  t.drawings?.map(d => [d.type, d.color, d.text ?? '', d.points?.map(p => [p.x, p.y])])
]);

function keepReason(isEdited: boolean, comments: { id: string }[]): string {
  const real = comments.filter(c => !FAKE_COMMENTS.includes(c.id)).length;
  return [isEdited && 'đã có người sửa bài', real > 0 && `có ${real} bình luận thật`].filter(Boolean).join(', ');
}

const countFake = (comments: { id: string }[]) => comments.filter(c => FAKE_COMMENTS.includes(c.id)).length;

/** Số cảm xúc thật: mỗi lần bấm đều được ghi tên trong userReactions, còn số giả thì chỉ có con số. */
const realReactions = (moment: Moment) => Object.fromEntries(REACTION_TYPES.map(type =>
  [type, moment.reactions?.userReactions?.filter(r => r.reactionType === type).length ?? 0]));

const total = (counts: Partial<Record<string, unknown>>) =>
  REACTION_TYPES.reduce((sum, type) => sum + (Number(counts[type]) || 0), 0);

async function load(session?: ClientSession): Promise<{ moments: Moment[]; tactics: Tactic[] }> {
  const options = session ? { session } : {};
  return {
    moments: await MomentModel.find({ id: { $in: Object.keys(FAKE_MOMENTS) } }, null, options).sort({ id: 1 }).lean(),
    tactics: await TacticModel.find(
      { id: { $in: Object.keys(FAKE_TACTICS) }, 'author.name': OLD_PRESET_AUTHOR }, null, options
    ).sort({ id: 1 }).lean()
  };
}

function inspectMoment(moment: Moment): FakePost {
  const comments = moment.comments ?? [];
  const realVotes = total(realReactions(moment));
  return {
    kind: 'moment',
    id: moment.id,
    title: moment.title,
    keepBecause: keepReason(momentPrint(moment) !== FAKE_MOMENTS[moment.id], comments),
    fakeComments: countFake(comments),
    fakeVotes: Math.max(0, total({ ...moment.reactions }) - realVotes),
    realVotes
  };
}

/** Lượt thích giả mang mã cầu thủ thật, nên không phân biệt được với việc chính người đó bấm lại. */
function inspectTactic(tactic: Tactic): FakePost {
  const comments = tactic.comments ?? [];
  const { print, likes: fakeLikes } = FAKE_TACTICS[tactic.id]!;
  const fakeVotes = tactic.likes?.filter(key => fakeLikes.includes(key)).length ?? 0;
  return {
    kind: 'tactic',
    id: tactic.id,
    title: tactic.title,
    keepBecause: keepReason(tacticPrint(tactic) !== print, comments),
    fakeComments: countFake(comments),
    fakeVotes,
    realVotes: (tactic.likes?.length ?? 0) - fakeVotes
  };
}

/** Bài được giữ lại mà không còn gì giả bên trong thì không cần nhắc tới nữa. */
const inspect = ({ moments, tactics }: Awaited<ReturnType<typeof load>>): FakePost[] =>
  [...moments.map(inspectMoment), ...tactics.map(inspectTactic)]
    .filter(post => !post.keepBecause || post.fakeComments + post.fakeVotes > 0);

/** Chỉ đọc, không thay đổi gì. */
export const findFakeData = async (): Promise<FakePost[]> => inspect(await load());

/** Xét lại ngay trong transaction: có người bình luận hay sửa bài đúng lúc này thì bài đó được giữ. */
export async function removeFakeData(): Promise<FakePost[]> {
  return withTransaction(async session => {
    const options = session ? { session } : {};
    const found = await load(session);
    const posts = inspect(found);
    const fakeComments = { comments: { id: { $in: FAKE_COMMENTS } } };

    for (const { kind, id, keepBecause } of posts) {
      if (kind === 'moment') {
        const moment = found.moments.find(m => m.id === id)!;
        const reactions = Object.entries(realReactions(moment)).map(([type, count]) => [`reactions.${type}`, count]);
        if (!keepBecause) await MomentModel.deleteOne({ id }, options);
        else await MomentModel.updateOne(
          { id }, { $pull: fakeComments, $set: Object.fromEntries(reactions) }, { ...options, timestamps: false }
        );
      } else if (!keepBecause) {
        await TacticModel.deleteOne({ id }, options);
      } else {
        await TacticModel.updateOne({ id }, { $pull: { ...fakeComments, likes: { $in: FAKE_TACTICS[id]!.likes } } }, options);
      }
    }
    return posts;
  });
}
