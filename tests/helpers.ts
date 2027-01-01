/** Khởi động ứng dụng thật trên MongoDB trong bộ nhớ. Không bao giờ đọc .env nên không thể chạm vào database thật. */

import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach } from 'node:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import type { Server } from 'socket.io';
import { createApp } from '../src/app.ts';
import { FundTransactionModel, MatchModel, PlayerModel, TeamModel } from '../src/db/models.ts';
import { resetRateLimiters } from '../src/middlewares/rate-limiter.ts';
import { hashSecret } from '../src/modules/auth/secrets.ts';
import { attachRealtime } from '../src/realtime-server.ts';
import type { Match, Payment, Player } from '../src/shared/types.ts';

Object.assign(process.env, {
  NODE_ENV: 'test',
  ADMIN_PIN: 'admin-test-pin',
  TREASURER_PIN: 'treasurer-test-pin',
  JWT_SECRET: 'test-secret'
});
for (const name of ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'RENDER', 'ALLOWED_ORIGINS']) {
  delete process.env[name];
}

export const PASSWORD = 'matkhau123';
export const TEAM_CODE = 'ma-doi-test';

export interface Reply {
  status: number;
  headers: Headers;
  // Phản hồi JSON được kiểm tra bằng assert ngay trong từng ca kiểm thử.
  body: any;
}

/** "viewer" là người vào bằng Mã đội dùng chung. */
type Role = 'admin' | 'treasurer' | 'player' | 'viewer';
const HEADER: Record<Role, string> = {
  admin: 'x-admin-token', treasurer: 'x-treasurer-token', player: 'x-player-token', viewer: 'x-fund-viewer-token'
};

/** Đăng ký vòng đời cho một file test và trả về công cụ gọi API. `realtime`: bật thêm Socket.IO như khi chạy thật. */
export function useTestApp({ realtime = false } = {}) {
  let mongo: MongoMemoryReplSet;
  let server: http.Server;
  let io: Server | undefined;
  let baseUrl = '';

  async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply> {
    const response = await fetch(baseUrl + path, {
      method,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
    });
    const raw = await response.text();
    const isJson = response.headers.get('content-type')?.includes('application/json');
    return { status: response.status, headers: response.headers, body: isJson ? JSON.parse(raw) : raw };
  }

  async function login(role: Role, username = 'cauthu1'): Promise<Record<string, string>> {
    if (role === 'viewer') await TeamModel.updateOne({}, { fundViewerPin: TEAM_CODE }, { upsert: true });
    const path = {
      admin: '/api/auth/login', treasurer: '/api/auth/treasurer/login',
      player: '/api/auth/player/login', viewer: '/api/auth/fund-viewer/login'
    }[role];
    const credentials = {
      admin: { pin: process.env.ADMIN_PIN },
      treasurer: { pin: process.env.TREASURER_PIN },
      player: { username, password: PASSWORD },
      viewer: { pin: TEAM_CODE }
    }[role];
    const { status, body } = await call('POST', path, credentials);
    if (status !== 200) throw new Error(`Đăng nhập ${role} thất bại: ${JSON.stringify(body)}`);
    return { [HEADER[role]]: body.token };
  }

  before(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(mongo.getUri('fc_tnt_test'));
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
    server = http.createServer(createApp());
    if (realtime) io = attachRealtime(server);
    await new Promise<void>(resolve => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }, { timeout: 600_000 });

  after(async () => {
    await (io ? io.close() : new Promise(resolve => server?.close(resolve)));
    await mongoose.disconnect();
    await mongo?.stop();
  });

  beforeEach(async () => {
    resetRateLimiters();
    await Promise.all(Object.values(mongoose.models).map(model => model.deleteMany({})));
  });

  return { call, login, url: () => baseUrl };
}

export async function addPlayer(id: string, fields: Partial<Player> = {}): Promise<void> {
  const number = Number(id.replace(/\D/g, '')) || 1;
  await PlayerModel.create({ id, name: `Cầu Thủ ${number}`, number, fundBalance: 0, ...fields });
}

export async function addMember(id: string, username: string, fields: Partial<Player> = {}): Promise<void> {
  await addPlayer(id, { username, passwordHash: await hashSecret(PASSWORD), accountStatus: 'active', ...fields });
}

export async function addMatch(id: string, payments: Payment[] = [], fields: Partial<Match> = {}): Promise<void> {
  await MatchModel.create({
    id, date: '2026-09-10', opponent: 'FC Test',
    finance: { totalAmount: 100_000 * payments.length, splitAmountPerPerson: 100_000, payments },
    ...fields
  });
}

export const owes = (playerId: string, playerName = ''): Payment => ({ playerId, playerName, amount: 100_000, isPaid: false });

export const balanceOf = async (id: string) => (await PlayerModel.findOne({ id }).lean())?.fundBalance;

export async function paymentOf(matchId: string, playerId: string): Promise<Payment | undefined> {
  return (await MatchModel.findOne({ id: matchId }).lean())?.finance?.payments?.find(p => p.playerId === playerId);
}

export const ledgerOf = (playerId: string) => FundTransactionModel.find({ playerId }).sort({ createdAt: 1 }).lean();
