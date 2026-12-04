import { badRequest } from '../../shared/errors.ts';
import { isValidMediaUrl } from '../../shared/shared-utils.ts';
import type { MediaItem, Moment } from '../../shared/types.ts';
import { isSafeId, record, text } from '../../shared/validate.ts';
import { resolveRef } from './embedded-media.ts';

const TEXT_FIELDS = { title: 200, location: 200, description: 5000, category: 20 } as const;
const MAX_MEDIA = 50;
/** MongoDB giới hạn 16MB mỗi document; chừa chỗ cho bình luận và cảm xúc về sau. */
const MAX_EMBEDDED_CHARS = 13 * 1024 * 1024;

const isDataUri = (url: string) => url.startsWith('data:');

function mediaUrl(value: unknown, stored: Moment | null, required: boolean): string {
  const url = typeof value === 'string' ? resolveRef(value.trim(), stored) : '';
  if (!url && !required) return '';
  if (!isValidMediaUrl(url)) {
    throw badRequest(url.startsWith('blob:')
      ? 'Video quá lớn để lưu trực tiếp. Vui lòng dán link video hoặc cấu hình Cloudinary!'
      : 'Đường dẫn ảnh hoặc video không hợp lệ (cần bắt đầu bằng http:// hoặc https://)!');
  }
  return url;
}

function parseMediaItem(value: unknown, stored: Moment | null): MediaItem {
  const item = record(value);
  const size = (n: unknown) => Number(n) > 0 ? Math.trunc(Number(n)) : null;
  return {
    type: item.type === 'video' ? 'video' : 'image',
    url: mediaUrl(item.url, stored, true),
    thumbnail: mediaUrl(item.thumbnail, stored, false),
    duration: text(item.duration, 20),
    width: size(item.width),
    height: size(item.height)
  };
}

/** Lọc dữ liệu bài đăng. Tác giả, cảm xúc và bình luận không bao giờ lấy từ body. */
export function pickMomentFields(body: Record<string, unknown>, stored: Moment | null): Partial<Moment> {
  const fields: Partial<Moment> = {};
  for (const [field, maxLength] of Object.entries(TEXT_FIELDS) as [keyof typeof TEXT_FIELDS, number][]) {
    if (body[field] !== undefined) fields[field] = text(body[field], maxLength);
  }
  if (body.date !== undefined) fields.date = text(body.date, 30);
  if (fields.title === '' || fields.date === '') throw badRequest('Tiêu đề và ngày diễn ra kỷ niệm là bắt buộc!');

  if (body.taggedPlayerIds !== undefined) {
    if (!Array.isArray(body.taggedPlayerIds)) throw badRequest('Danh sách gắn thẻ không hợp lệ!');
    fields.taggedPlayerIds = body.taggedPlayerIds.filter(isSafeId).slice(0, 100);
  }
  for (const field of ['media', 'images'] as const) {
    if (body[field] !== undefined && (!Array.isArray(body[field]) || body[field].length > MAX_MEDIA)) {
      throw badRequest(`Mỗi bài đăng tối đa ${MAX_MEDIA} ảnh/video!`);
    }
  }
  if (body.media !== undefined) fields.media = (body.media as unknown[]).map(item => parseMediaItem(item, stored));
  if (body.images !== undefined) fields.images = (body.images as unknown[]).map(url => mediaUrl(url, stored, true));
  if (body.videoUrl !== undefined) fields.videoUrl = mediaUrl(body.videoUrl, stored, false);

  // "media" đã chứa đủ tệp; không lưu thêm bản base64 thứ hai trong images/videoUrl.
  if (fields.media?.length) {
    if (fields.images) fields.images = fields.images.filter(url => !isDataUri(url));
    if (fields.videoUrl && isDataUri(fields.videoUrl)) fields.videoUrl = '';
  }

  const embedded = [
    ...(fields.media ?? []).flatMap(m => [m.url, m.thumbnail ?? '']), ...(fields.images ?? []), fields.videoUrl ?? ''
  ].reduce((total, url) => total + (isDataUri(url) ? url.length : 0), 0);
  if (embedded > MAX_EMBEDDED_CHARS) {
    throw badRequest('Tổng dung lượng ảnh/video của bài đăng quá lớn! Vui lòng bớt tệp hoặc dán link video.');
  }
  return fields;
}
