import { PlayerModel } from '../../db/models.ts';
import { isValidHttpUrl } from '../../shared/shared-utils.ts';
import type { Viewer } from '../auth/auth.middleware.ts';

export interface CommentAuthor {
  id: string;
  name: string;
  avatar: string;
}

const ADMIN: CommentAuthor = {
  id: 'admin',
  name: 'Ban Quản Trị',
  avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'
};

/**
 * Tên người viết luôn lấy từ phiên đăng nhập, không lấy từ dữ liệu gửi lên, để không ai mạo danh được.
 * Ảnh base64 không được chép vào bình luận: client tự lấy avatar mới nhất theo id cầu thủ.
 */
export async function commentAuthorOf(viewer: Viewer): Promise<CommentAuthor> {
  if (viewer.isAdmin) return ADMIN;
  if (!viewer.player) return { id: '', name: 'Khách / CĐV FC TNT', avatar: '' };

  const player = await PlayerModel.findOne({ id: viewer.player.playerId }).select('name nickname avatar').lean();
  return {
    id: viewer.player.playerId,
    name: player?.nickname || player?.name || viewer.player.name || 'Cầu thủ FC TNT',
    avatar: isValidHttpUrl(player?.avatar) ? player!.avatar! : ''
  };
}
