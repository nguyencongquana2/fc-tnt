/**
 * Bản chụp chỉ-đọc cho lúc mất kết nối MongoDB.
 * Mỗi lần đọc thành công sẽ làm mới bản chụp. Không bao giờ ghi nghiệp vụ vào đây:
 * thao tác ghi khi mất kết nối bị requireDatabase từ chối bằng mã 503.
 */

import { INITIAL_MOMENTS, OFFICIAL_PLAYERS, OFFICIAL_TACTICS } from '../shared/shared-utils.ts';
import type { Match, Moment, Player, Tactic } from '../shared/types.ts';
import { isDatabaseConnected } from './connection.ts';

export interface TeamInfo {
  name: string;
  slogan: string;
  badge: string;
  formation: string;
}

export interface Snapshot {
  teamInfo: TeamInfo;
  players: Player[];
  matches: Match[];
  moments: Moment[];
  tactics: Tactic[];
}

export const DEFAULT_TEAM: TeamInfo = {
  name: 'FC TNT',
  slogan: 'Đá hết mình - Thắng cùng mừng, Thua cùng uống',
  badge: '⚽',
  formation: '3-1-2'
};

const snapshot: Snapshot = {
  teamInfo: DEFAULT_TEAM,
  players: OFFICIAL_PLAYERS,
  matches: [],
  moments: INITIAL_MOMENTS,
  tactics: OFFICIAL_TACTICS
};

export async function readWithSnapshot<K extends keyof Snapshot>(
  key: K,
  load: () => Promise<Snapshot[K]>
): Promise<Snapshot[K]> {
  if (!isDatabaseConnected()) return snapshot[key];
  try {
    const fresh = await load();
    snapshot[key] = fresh;
    return fresh;
  } catch (err) {
    if (isDatabaseConnected()) throw err;
    console.warn(`[Snapshot] Mất kết nối khi đọc "${key}", dùng bản chụp gần nhất:`, (err as Error).message);
    return snapshot[key];
  }
}

export function snapshotOf<K extends keyof Snapshot>(key: K): Snapshot[K] {
  return snapshot[key];
}
