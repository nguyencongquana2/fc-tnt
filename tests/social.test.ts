import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { MomentModel, TacticModel } from '../src/db/models.ts';
import { addMember, useTestApp } from './helpers.ts';

const { call, login } = useTestApp();
const PNG = `data:image/png;base64,${Buffer.alloc(3000, 7).toString('base64')}`;

describe('Khoảnh khắc', () => {
  let player: Record<string, string>;
  let viewer: Record<string, string>;
  const post = async (fields: object = {}) => {
    const reply = await call('POST', '/api/moments', { title: 'Đá giao hữu', date: '2026-09-10', ...fields }, player);
    assert.equal(reply.status, 201);
    return reply.body;
  };

  beforeEach(async () => {
    await addMember('p_1', 'cauthu1');
    await addMember('p_2', 'cauthu2');
    player = await login('player');
    viewer = await login('viewer');
  });

  test('danh sách không chứa base64, ảnh tải riêng và sửa bài không mất ảnh', async () => {
    const created = await post({ media: [{ type: 'image', url: PNG }, { type: 'image', url: 'https://a.vn/b.jpg' }] });
    const list = await call('GET', '/api/moments', undefined, viewer);
    assert.equal(list.headers.get('x-total-count'), '1');
    assert.ok(!JSON.stringify(list.body).includes('base64'));

    const { url } = list.body[0].media[0];
    const file = await call('GET', url);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('content-type'), 'image/png');
    assert.equal(file.headers.get('content-length'), '3000');
    assert.equal((await call('GET', url.replace('/media/0', '/media/1'))).status, 401, 'chữ ký chỉ dùng cho đúng một tệp');
    const part = await call('GET', url, undefined, { range: 'bytes=0-99' });
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-range'), 'bytes 0-99/3000');

    const edited = await call('PUT', `/api/moments/${created.id}`, { title: 'Tên mới', media: created.media }, player);
    assert.equal(edited.status, 200);
    const stored = await MomentModel.findOne({ id: created.id }).lean();
    assert.equal(stored?.title, 'Tên mới');
    assert.equal(stored?.media?.[0]?.url, PNG);
    assert.equal(stored?.media?.[1]?.url, 'https://a.vn/b.jpg');
  });

  test('phân trang đủ bài, không trùng', async () => {
    await MomentModel.insertMany(Array.from({ length: 25 }, (_, i) => ({ id: `mo_${i}`, title: `Bài ${i}`, date: '2026-09-10' })));
    const { body } = await call('GET', '/api/data', undefined, viewer);
    assert.equal(body.moments.length, 20);
    assert.equal(body.momentsTotal, 25);
    const second = await call('GET', '/api/moments?page=2', undefined, viewer);
    assert.equal(new Set([...body.moments, ...second.body].map(m => m.id)).size, 25);
  });

  test('chỉ tác giả hoặc quản trị viên được sửa, xóa', async () => {
    const { id } = await post();
    const other = await login('player', 'cauthu2');
    assert.equal((await call('PUT', `/api/moments/${id}`, { title: 'x' }, other)).status, 403);
    assert.equal((await call('DELETE', `/api/moments/${id}`, undefined, other)).status, 403);
    assert.equal((await call('DELETE', `/api/moments/${id}`, undefined, await login('admin'))).status, 200);
  });

  test('thả cảm xúc cùng lúc được đếm đủ, khách không giả được cầu thủ', async () => {
    const { id } = await post();
    const react = (userKey: string) => call('POST', `/api/moments/${id}/react`, { reactionType: 'heart', userKey }, viewer);
    await Promise.all(['viewer_a', 'viewer_b', 'viewer_c'].map(react));
    const { body } = await react('p_2');
    assert.equal(body.reactions.heart, 4);
    assert.ok(body.reactions.userReactions.every((r: { userKey: string }) => r.userKey.startsWith('viewer_')));
    assert.equal((await react('viewer_a')).body.reactions.heart, 3);
  });

  test('bình luận lấy tên từ phiên đăng nhập và chỉ chủ nhân được xóa', async () => {
    const { id } = await post();
    const fake = { content: 'Chào', authorName: 'Ban Quản Trị', authorId: 'admin' };
    const asGuest = await call('POST', `/api/moments/${id}/comments`, fake, viewer);
    assert.equal(asGuest.body.comment.authorName, 'Khách / CĐV FC TNT');
    const { body: { comment } } = await call('POST', `/api/moments/${id}/comments`, fake, player);
    assert.equal(comment.authorId, 'p_1');

    const remove = (headers: Record<string, string>) =>
      call('DELETE', `/api/moments/${id}/comments/${comment.id}`, undefined, headers);
    assert.equal((await remove(await login('player', 'cauthu2'))).status, 403);
    assert.equal((await remove(player)).status, 200);
  });

  test('từ chối đường dẫn media nguy hiểm', async () => {
    for (const url of ['javascript:alert(1)', 'data:text/html;base64,AAAA', 'https://a.vn/"onerror=alert(1)', 'blob:https://a']) {
      const reply = await call('POST', '/api/moments', { title: 'a', date: '2026-01-01', media: [{ url }] }, player);
      assert.equal(reply.status, 400, url);
    }
  });

  test('tóm tắt mọi bài cho cột bên: ảnh bìa, kích thước, số cảm xúc và bình luận', async () => {
    const older = await post({
      title: 'Liên hoan cuối năm', date: '2025-12-20', category: 'party', taggedPlayerIds: ['p_2'],
      media: [{ type: 'image', url: PNG, width: 1200, height: 1600 }, { type: 'image', url: 'https://a.vn/b.jpg' }]
    });
    await post({ title: 'Video trận', date: '2026-09-10', media: [{ type: 'video', url: 'https://a.vn/v.mp4', thumbnail: 'https://a.vn/v.jpg' }] });
    await call('POST', `/api/moments/${older.id}/react`, { reactionType: 'heart' }, player);
    await call('POST', `/api/moments/${older.id}/comments`, { content: 'Vui quá' }, player);

    const { status, body } = await call('GET', '/api/moments/overview', undefined, viewer);
    assert.equal(status, 200);
    assert.deepEqual(body.map((m: { title: string }) => m.title), ['Video trận', 'Liên hoan cuối năm'], 'mới nhất trước');
    assert.ok(!JSON.stringify(body).includes('base64'), 'không gửi kèm ảnh base64');
    assert.ok(!JSON.stringify(body).includes('Vui quá'), 'không gửi nội dung bình luận');

    const [video, party] = body;
    assert.deepEqual(video.cover, { index: 0, url: 'https://a.vn/v.jpg', width: null, height: null });
    assert.deepEqual(video.photos, [], 'ảnh bìa video không lên tường ảnh');
    assert.equal(party.reactionCount, 1);
    assert.equal(party.commentCount, 1);
    assert.equal(party.mediaCount, 2);
    assert.deepEqual(party.taggedPlayerIds, ['p_2']);
    assert.equal(party.photos.length, 2);
    assert.equal(party.photos[0].width, 1200);
    assert.equal((await call('GET', party.photos[0].url)).status, 200, 'ảnh nhúng tải được qua đường dẫn có chữ ký');
  });

  test('sửa bài chỉ còn "media": ảnh cũ trong images không hiện lại', async () => {
    const created = await post({ images: ['https://a.vn/cu.jpg'] });
    const reply = await call('PUT', `/api/moments/${created.id}`, { media: [], images: [], videoUrl: '' }, player);
    assert.equal(reply.status, 200);
    assert.deepEqual(reply.body.images, []);
    assert.deepEqual(reply.body.media, []);
  });
});

describe('Ngày sinh cầu thủ', () => {
  test('chỉ lưu ngày/tháng, nhận "25/12" và từ chối ngày không có thật', async () => {
    await addMember('p_1', 'cauthu1');
    const player = await login('player');
    const save = (birthday: string) => call('PUT', '/api/auth/player/profile', { birthday }, player);

    assert.equal((await save('25/12')).body.player.birthday, '12-25');
    assert.equal((await save('29/2')).body.player.birthday, '02-29');
    for (const wrong of ['31/04', '12/13', '1990-12-25', 'abc']) {
      assert.equal((await save(wrong)).status, 400, wrong);
    }
    assert.equal((await save('')).body.player.birthday, '', 'để trống là xóa');

    const admin = await login('admin');
    assert.equal((await call('PUT', '/api/players/p_1', { birthday: '1/5' }, admin)).body.birthday, '05-01');
    assert.equal((await call('PUT', '/api/players/p_1', { birthday: '30/02' }, admin)).status, 400);
  });
});

describe('Chiến thuật', () => {
  beforeEach(() => addMember('p_1', 'cauthu1'));

  test('lượt thích không lưu token hay IP', async () => {
    const player = await login('player');
    const { body: tactic } = await call('POST', '/api/tactics', { title: 'Phạt góc' }, player);
    const liked = await call('POST', `/api/tactics/${tactic.id}/like`, {}, player);
    assert.deepEqual(liked.body.likes, ['p_1']);
    const guest = await call('POST', `/api/tactics/${tactic.id}/like`, {}, await login('viewer'));
    assert.equal(guest.body.likesCount, 2);
    const stored = await TacticModel.findOne({ id: tactic.id }).lean();
    assert.ok(stored?.likes?.every(key => /^(p_1|anon_[0-9a-f]{16})$/.test(key)));
    assert.equal((await call('POST', `/api/tactics/${tactic.id}/like`, {}, player)).body.isLiked, false);
  });
});
