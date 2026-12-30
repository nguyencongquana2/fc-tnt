/** Ảnh đại diện hiển thị: ảnh thật của cầu thủ, chưa có thì áo đấu, không bao giờ là ảnh người lạ. */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

const require = createRequire(import.meta.url);

type AvatarPlayer = { name?: string; number?: number; avatar?: string; role?: string; isGuest?: boolean };

const { avatarOf, isGuestPlayer, ownPhoto } = require('../utils/guestJersey.js') as {
  avatarOf(player: AvatarPlayer | null | undefined): string;
  isGuestPlayer(player: AvatarPlayer): boolean;
  ownPhoto(avatar: unknown): string;
};

const STOCK = 'https://images.unsplash.com/photo-1500648767791?w=150';
const svgOf = (uri: string) => decodeURIComponent(uri);

describe('Ảnh đại diện', () => {
  test('ảnh cầu thủ tự đăng được giữ nguyên', () => {
    const photo = 'https://res.cloudinary.com/demo/a.jpg';
    assert.equal(ownPhoto(photo), photo);
    assert.equal(avatarOf({ number: 8, avatar: photo }), photo);
  });

  test('ảnh mẫu Unsplash bị bỏ qua, thay bằng áo đấu có số áo', () => {
    assert.equal(ownPhoto(STOCK), '');
    const uri = avatarOf({ name: 'Giang', number: 8, avatar: STOCK });
    assert.match(uri, /^data:image\/svg\+xml/);
    assert.match(svgOf(uri), />8<\/text>/);
  });

  test('áo của thành viên không bị nhận nhầm thành khách mời', () => {
    const uri = avatarOf({ name: 'Giang', number: 8 });
    assert.doesNotMatch(svgOf(uri), /KHÁCH|GUEST/);
    assert.equal(isGuestPlayer({ name: 'Giang', number: 8, avatar: uri }), false);
    assert.match(svgOf(avatarOf({ name: 'Bạn của Giang', isGuest: true })), /KHÁCH/);
  });

  test('thiếu dữ liệu vẫn ra ảnh', () => {
    assert.match(avatarOf(null), /^data:image\/svg\+xml/);
    assert.match(avatarOf({}), /^data:image\/svg\+xml/);
  });
});
