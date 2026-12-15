/** Đếm lượt truy cập. Anh em vào bằng Mã đội chung nên chỉ biết số lượt và số máy, không biết là ai. */

import { VisitModel } from '../../db/models.ts';
import { badRequest } from '../../shared/errors.ts';
import { addDays, todayInVietnam } from '../assistant/vietnamese.ts';

/** Mở lại web trong khoảng này vẫn là lượt cũ: tải lại trang, chuyển qua Zalo rồi quay lại. */
const SAME_VISIT_MS = 30 * 60 * 1000;
const REPORT_DAYS = 7;
const DEVICE_ID = /^[a-f0-9]{32}$/;

export async function recordVisit(deviceId: unknown, now = Date.now()): Promise<void> {
  if (typeof deviceId !== 'string' || !DEVICE_ID.test(deviceId)) throw badRequest('Mã thiết bị không hợp lệ!');
  const visit = { day: todayInVietnam(now), deviceId };
  const lastAt = new Date(now);

  const returned = await VisitModel.updateOne(
    { ...visit, lastAt: { $lt: new Date(now - SAME_VISIT_MS) } }, { $set: { lastAt }, $inc: { count: 1 } }
  );
  if (returned.matchedCount > 0) return;
  try {
    await VisitModel.updateOne(visit, { $max: { lastAt }, $setOnInsert: { count: 1 } }, { upsert: true });
  } catch (err) {
    // Hai tab của cùng một máy mở cùng lúc: tab kia đã ghi lượt này rồi.
    if ((err as { code?: number }).code !== 11000) throw err;
  }
}

/** Các ngày gần đây, mới nhất trước. Không trả về những ngày trước khi web bắt đầu đếm. */
export async function getVisitReport(now = Date.now()) {
  const today = todayInVietnam(now);
  const [first, totals] = await Promise.all([
    VisitModel.findOne().sort({ day: 1 }).select('day').lean(),
    VisitModel.aggregate<{ _id: string; visits: number; devices: number }>([
      { $match: { day: { $gt: addDays(today, -REPORT_DAYS) } } },
      { $group: { _id: '$day', visits: { $sum: '$count' }, devices: { $sum: 1 } } }
    ])
  ]);
  const firstDay = first?.day ?? today;
  const days = Array.from({ length: REPORT_DAYS }, (_, i) => addDays(today, -i))
    .filter(day => day === today || day >= firstDay)
    .map(day => {
      const total = totals.find(({ _id }) => _id === day);
      return { day, visits: total?.visits ?? 0, devices: total?.devices ?? 0 };
    });
  return { days };
}
