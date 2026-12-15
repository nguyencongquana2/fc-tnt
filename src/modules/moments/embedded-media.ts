/**
 * Ảnh/video base64 nằm ngay trong document của khoảnh khắc (khi chưa cấu hình Cloudinary).
 *
 * Trả nguyên khối base64 trong danh sách khiến mỗi lần đồng bộ tải hàng chục MB. Vì vậy danh sách chỉ chứa
 * đường dẫn "/api/moments/<id>/media/<kind>/<index>?v=<dấu vết>&s=<chữ ký>", trình duyệt tự tải và lưu cache từng tệp.
 * Dữ liệu trong database giữ nguyên; khi sửa bài, đường dẫn được đổi ngược lại thành base64 gốc.
 */

import { MomentModel } from '../../db/models.ts';
import { badRequest } from '../../shared/errors.ts';
import type { Moment } from '../../shared/types.ts';
import { signMedia } from './media-signature.ts';

export const MEDIA_KINDS = ['media', 'thumb', 'image', 'video'] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

const MARKER = 'embedded:';
const REF_PATTERN = /^\/api\/moments\/([\w-]+)\/media\/(media|thumb|image|video)\/(\d+)(?:\?|$)/;
const DATA_URI_PATTERN = /^data:((?:image\/(?:jpeg|jpg|png|webp|gif))|(?:video\/(?:mp4|webm|quicktime)));base64,/i;

/** Biểu thức MongoDB: thay chuỗi base64 bằng "embedded:<độ dài>:<16 ký tự cuối>" ngay tại database. */
function withoutBase64(field: string) {
  const value = { $ifNull: [field, ''] };
  return {
    $cond: [
      { $eq: [{ $indexOfBytes: [value, 'data:'] }, 0] },
      {
        $concat: [
          MARKER,
          { $toString: { $strLenCP: value } },
          ':',
          { $substrCP: [value, { $max: [0, { $subtract: [{ $strLenCP: value }, 16] }] }, 16] }
        ]
      },
      value
    ]
  };
}

const map = (input: string, as: string, expression: unknown) => ({
  $map: { input: { $ifNull: [input, []] }, as, in: expression }
});

/** Bước $project dùng cho mọi truy vấn đọc khoảnh khắc. */
export const LIGHT_PROJECTION = {
  _id: 0, id: 1, authorId: 1, authorName: 1, title: 1, date: 1, location: 1, category: 1, description: 1,
  taggedPlayerIds: 1, reactions: 1, createdAt: 1, updatedAt: 1,
  videoUrl: withoutBase64('$videoUrl'),
  images: map('$images', 'image', withoutBase64('$$image')),
  media: map('$media', 'item', {
    $mergeObjects: ['$$item', { url: withoutBase64('$$item.url'), thumbnail: withoutBase64('$$item.thumbnail') }]
  }),
  // Client tự lấy avatar theo id cầu thủ nên không cần gửi lại ảnh base64 trong từng bình luận.
  comments: map('$comments', 'comment', {
    $mergeObjects: ['$$comment', {
      avatar: {
        $cond: [{ $eq: [{ $indexOfBytes: [{ $ifNull: ['$$comment.avatar', ''] }, 'data:'] }, 0] }, '', '$$comment.avatar']
      }
    }]
  })
};

function toRef(momentId: string, kind: MediaKind, index: number, value: string): string {
  if (!value.startsWith(MARKER)) return value;
  const version = value.slice(MARKER.length);
  const id = encodeURIComponent(momentId);
  return `/api/moments/${id}/media/${kind}/${index}?v=${encodeURIComponent(version)}&s=${signMedia(id, kind, index, version)}`;
}

/** Đổi dấu hiệu "embedded:" thành đường dẫn tải tệp và bổ sung giá trị mặc định. */
export function toMomentView(moment: Moment): Moment {
  const { id } = moment;
  return {
    authorId: '', authorName: '', location: '', category: 'party', description: '', taggedPlayerIds: [],
    ...moment,
    reactions: { heart: 0, football: 0, beer: 0, fire: 0, userReactions: [], ...moment.reactions },
    comments: moment.comments ?? [],
    videoUrl: toRef(id, 'video', 0, moment.videoUrl ?? ''),
    images: (moment.images ?? []).map((url, i) => toRef(id, 'image', i, url)),
    media: (moment.media ?? []).map((item, i) => ({
      ...item,
      url: toRef(id, 'media', i, item.url),
      thumbnail: toRef(id, 'thumb', i, item.thumbnail ?? '')
    }))
  };
}

/** Đổi đường dẫn do toMomentView sinh ra trở lại thành dữ liệu gốc, nếu không sửa bài sẽ làm mất ảnh. */
export function resolveRef(url: string, stored: Moment | null): string {
  const ref = url.match(REF_PATTERN);
  if (!ref) return url;
  const [, momentId, kind, rawIndex] = ref;
  const index = Number(rawIndex);
  const original = stored?.id !== momentId ? undefined : {
    media: stored?.media?.[index]?.url,
    thumb: stored?.media?.[index]?.thumbnail,
    image: stored?.images?.[index],
    video: stored?.videoUrl
  }[kind as MediaKind];
  if (!original) throw badRequest('Ảnh hoặc video của bài viết đã thay đổi. Vui lòng tải lại trang rồi sửa lại!');
  return original;
}

export interface MediaFile {
  contentType: string;
  body: Buffer;
}

const CACHE_LIMIT_BYTES = 40 * 1024 * 1024;
const cache = new Map<string, MediaFile>();
let cacheSize = 0;

function remember(key: string, file: MediaFile): void {
  if (cache.has(key) || file.body.length > CACHE_LIMIT_BYTES / 2) return;
  cache.set(key, file);
  cacheSize += file.body.length;
  for (const [oldestKey, oldest] of cache) {
    if (cacheSize <= CACHE_LIMIT_BYTES) break;
    cache.delete(oldestKey);
    cacheSize -= oldest.body.length;
  }
}

/** Đọc một tệp nhúng. `version` nằm trong khóa cache nên nội dung mới không bao giờ lẫn với nội dung cũ. */
export async function loadMediaFile(
  id: string, kind: MediaKind, index: number, version: string
): Promise<MediaFile | null> {
  const key = `${id}/${kind}/${index}/${version}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const field = {
    media: { $arrayElemAt: ['$media.url', index] },
    thumb: { $arrayElemAt: ['$media.thumbnail', index] },
    image: { $arrayElemAt: ['$images', index] },
    video: '$videoUrl'
  }[kind];
  const [found] = await MomentModel.aggregate<{ value?: string }>([
    { $match: { id } }, { $project: { _id: 0, value: field } }
  ]);
  const header = found?.value?.slice(0, 60).match(DATA_URI_PATTERN);
  if (!found?.value || !header) return null;

  const file = {
    contentType: header[1]!.toLowerCase().replace('image/jpg', 'image/jpeg'),
    body: Buffer.from(found.value.slice(header[0].length), 'base64')
  };
  if (version) remember(key, file);
  return file;
}
